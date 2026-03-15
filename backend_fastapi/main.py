import asyncio
import logging
import sys
from concurrent.futures import ThreadPoolExecutor
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from core.live_api_client import GeminiLiveClient
from services.firestore_logger import batch_writer

# Platform-agnostic performance loop (Windows does not support uvloop)
if sys.platform != "win32":
    try:
        import uvloop
        uvloop.install()
    except ImportError:
        pass

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("NOMOS_VANTAGE.Router")

BOUNDED_THREAD_POOL = ThreadPoolExecutor(max_workers=4)

@app.on_event("startup")
async def startup_event():
    batch_writer.start()

app = FastAPI(title="NOMOS-VANTAGE Logic Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.websocket("/ws")
async def active_agent_endpoint(websocket: WebSocket):
    await websocket.accept()
    logger.info("Connected to visual stream.")

    client = GeminiLiveClient(websocket, BOUNDED_THREAD_POOL)
    session_task = asyncio.create_task(client.start_session())

    try:
        while True:
            data = await websocket.receive_text()
            await client.send_frame(data)

    except WebSocketDisconnect:
        logger.info("Agent disconnected.")
    except Exception as e:
        logger.error(f"WebSocket Error: {e}")
    finally:
        await client.close_session()
        session_task.cancel()

@app.get("/")
async def root():
    return {"status": "ok"}

@app.on_event("shutdown")
async def shutdown_event():
    BOUNDED_THREAD_POOL.shutdown(wait=False)
    await batch_writer.stop()
    logger.info("BoundedThreadPool and Firestore Batcher drained.")
