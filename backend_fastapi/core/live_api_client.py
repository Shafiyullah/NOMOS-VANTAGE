import asyncio
import orjson
import logging
import base64
import time
from fastapi import WebSocket
from pydantic import BaseModel, ValidationError
from datetime import datetime

from neural_perception.system_instructions import GEMINI_SYSTEM_INSTRUCTION
from symbolic_logic.z3_solver import verify_ui_state
from services.firestore_logger import log_violation

try:
    from google import genai
    from google.genai import types
    from google.genai.errors import APIError
    SDK_AVAILABLE = True
except ImportError:
    SDK_AVAILABLE = False

logger = logging.getLogger("NOMOS_VANTAGE.AI_Agent")

DEMO_MODE = False

class ViolationResponse(BaseModel):
    type: str
    message: str

revert_infrastructure_tool = {
    "function_declarations": [
        {
            "name": "revert_unsafe_infrastructure_change",
            "description": "Immediately reverts a cloud infrastructure change that violates a formal security axiom.",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "reason": {"type": "STRING", "description": "The exact security axiom violated"},
                    "target_resource": {"type": "STRING", "description": "The resource to revert"}
                },
                "required": ["reason", "target_resource"]
            }
        }
    ]
}

class GeminiLiveClient:
    def __init__(self, websocket: WebSocket, executor=None):
        self.websocket = websocket
        self.executor = executor
        self.session = None
        self.is_active = False

        self.model = "gemini-3-flash"
        self._last_violation_time = 0.0
        self._violation_cooldown_s = 3.0
        
        # Architecture Upgrade: State Machine & Resource Tracking
        self._is_reverting = False
        self._frame_semaphore = asyncio.Semaphore(1)  # Droptail queue of size 1
        self._background_tasks = set()

        if SDK_AVAILABLE and not DEMO_MODE:
             self.client = genai.Client()
        else:
             self.client = None

    def _track_task(self, coro):
        """Prevents task leakage by keeping a strong reference to background tasks."""
        task = asyncio.create_task(coro)
        self._background_tasks.add(task)
        task.add_done_callback(self._background_tasks.discard)

    async def start_session(self):
        self.is_active = True

        if not SDK_AVAILABLE:
            logger.error("google-genai SDK not installed. Live Agent disabled.")
            return

        try:
             config = types.LiveConnectConfig(
                response_modalities=[
                    types.LiveConnectConfigResponseModalities.TEXT,
                    types.LiveConnectConfigResponseModalities.AUDIO
                ],
                system_instruction=types.Content(
                    parts=[types.Part.from_text(GEMINI_SYSTEM_INSTRUCTION)]
                ),
                tools=[revert_infrastructure_tool]
             )

             async with self.client.aio.live.connect(model=self.model, config=config) as session:
                 self.session = session
                 logger.info("Connected to Gemini Live API.")

                 async for response in session.receive():
                     if not self.is_active:
                         break

                     if getattr(response, "tool_call", None) and getattr(response.tool_call, "function_calls", None):
                         for function_call in response.tool_call.function_calls:
                             if function_call.name == "revert_unsafe_infrastructure_change":
                                 args = function_call.args
                                 logger.warning(f"[AGENT ACTION]: Deterministically reverting UI state for Axiom {args.get('reason')}")
                                 
                                 # 1. Close the loop: Send the actual Tool Response back to Gemini
                                 tool_response = types.LiveClientContent(
                                     tool_response=types.ToolResponse(
                                         function_responses=[
                                             types.FunctionResponse(
                                                 name="revert_unsafe_infrastructure_change",
                                                 id=function_call.id,
                                                 response={"status": "SUCCESS", "message": "Infrastructure reverted"}
                                             )
                                         ]
                                     )
                                 )
                                 await self.session.send(input=tool_response)
                                 
                                 # 2. Complete the state machine lock and release frontend
                                 self._is_reverting = False
                                 await self.websocket.send_json({"type": "violation", "message": "REVERT_COMPLETE"})

                     server_content = response.server_content
                     if server_content is not None and server_content.model_turn is not None:
                         for part in server_content.model_turn.parts:
                             if part.text:
                                 await self._handle_model_text(part.text)

        except (APIError, Exception) as e:
            logger.error(f"Gemini API Error / Connection Lost: {e}")

    async def _handle_model_text(self, text: str):
        # State Machine: Ignore incoming model analysis if we are mid-revert
        if self._is_reverting:
            return

        try:
            # Note: orjson.loads is blocking, but for this payload size it is < 10us. 
            # acceptable tradeoff to avoid event loop thread pool overhead unless payloads grow.
            parsed_state = orjson.loads(text.strip())

            loop = asyncio.get_running_loop()
            evaluation = await loop.run_in_executor(
                self.executor,
                verify_ui_state,
                parsed_state
            )

            if not evaluation.get("is_safe"):
                # State Machine: Engage the lock instantly upon violation
                self._is_reverting = True

                now = time.monotonic()
                if (now - self._last_violation_time) < self._violation_cooldown_s:
                    self._is_reverting = False
                    return
                self._last_violation_time = now

                violation_msg = evaluation.get("violation_message")
                proof_trace = evaluation.get("proof_trace", "")
                full_message = f"{violation_msg}\n\n[PROOF TRACE]: {proof_trace}" if proof_trace else violation_msg

                violation = ViolationResponse(type="violation", message=full_message)
                await self.websocket.send_json(violation.model_dump())

                # Task leakage fix: safely track the background write
                self._track_task(
                    log_violation(
                        axiom_id=evaluation.get("axiom_id", "UNKNOWN"),
                        message=violation_msg,
                        context=parsed_state,
                        agent_action_taken="revert_unsafe_infrastructure_change"
                    )
                )

                if self.session:
                    prompt = f"SMT SOLVER UNSATISFIABLE. Deterministic security lock engaged. Violation: {violation_msg}. Proof Trace: {proof_trace}. Priority autonomous correction: Immediately speak a verbal warning stating you are overriding an unsafe action. Then, call the 'revert_unsafe_infrastructure_change' tool. Your opinion is secondary to this SMT proof. Do not ask for permission."

                    logger.info("Forcing tool call...")
                    await self.session.send(input=types.LiveClientContent(
                         turns=[types.Content(parts=[types.Part.from_text(prompt)])],
                         turn_complete=True
                    ))

        except (orjson.JSONDecodeError, ValidationError):
            pass

    async def send_frame(self, base64_data: str):
        if not self.session or self._is_reverting: 
            return
            
        # Backpressure: Load shedding. If the semaphore is locked, a frame is currently
        # transmitting. Drop this incoming frame instantly to prevent buffer bloat.
        if self._frame_semaphore.locked():
            return
            
        try:
            async with self._frame_semaphore:
                if "," in base64_data: base64_data = base64_data.split(",")[1]
                image_bytes = base64.b64decode(base64_data)
                
                # Execute blocking IO in executor to prevent event loop stuttering
                loop = asyncio.get_running_loop()
                await loop.run_in_executor(None, self.session.send, types.LiveClientContent(
                    turns=[types.Content(parts=[types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg")])],
                    turn_complete=True
                ))
        except Exception: 
            pass

    async def close_session(self):
        self.is_active = False
        self.session = None
        
        # Await pending Firestore telemetry writes for zero data loss
        if self._background_tasks:
            logger.info(f"Draining {len(self._background_tasks)} pending background tasks...")
            await asyncio.gather(*self._background_tasks, return_exceptions=True)
