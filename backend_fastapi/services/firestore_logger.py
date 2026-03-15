import asyncio
import logging
from datetime import datetime
from typing import Dict, Any, Optional
from google.cloud import firestore
from tenacity import retry, wait_exponential, stop_after_attempt, retry_if_exception_type

logger = logging.getLogger("NOMOS_VANTAGE.FirestoreLogger")

# Enterprise Resilience Config
MAX_BATCH_SIZE = 100
BATCH_FLUSH_INTERVAL_SEC = 2.0
MAX_QUEUE_SIZE = 5000

try:
    db = firestore.AsyncClient()
    FIRESTORE_ENABLED = True
except Exception as e:
    logger.warning(f"Firestore init failed: {e}. Audit logging securely disabled offline.")
    db = None
    FIRESTORE_ENABLED = False


class AsyncFirestoreBatcher:
    """
    High-throughput enterprise telemetry writer.
    Buffers incoming violations into memory and flush-writes them via batch APIs
    to prevent connection exhaustion and quota limits during burst events.
    """
    def __init__(self):
        self._queue: asyncio.Queue[Dict[str, Any]] = asyncio.Queue(maxsize=MAX_QUEUE_SIZE)
        self._worker_task: Optional[asyncio.Task] = None
        self._is_running = False

    def start(self):
        if not FIRESTORE_ENABLED or self._is_running:
            return
        self._is_running = True
        self._worker_task = asyncio.create_task(self._flush_loop())
        logger.info("Firestore AsyncBatchWriter started.")

    async def stop(self):
        if not self._is_running:
            return
        self._is_running = False
        if self._worker_task:
            self._worker_task.cancel()
            try:
                await self._worker_task
            except asyncio.CancelledError:
                pass
        
        # Final safety drain on shutdown
        await self._flush_current_batch()
        logger.info("Firestore AsyncBatchWriter cleanly stopped.")

    def enqueue_violation(self, record: Dict[str, Any]):
        if not self._is_running:
            return
        try:
            self._queue.put_nowait(record)
        except asyncio.QueueFull:
            logger.error("CRITICAL: Firestore Telemetry Queue full. Dropping audit record under extreme load.")

    async def _flush_loop(self):
        while self._is_running:
            await asyncio.sleep(BATCH_FLUSH_INTERVAL_SEC)
            await self._flush_current_batch()

    # Jittered exponential backoff: 2s -> 4s -> 8s (max 5 tries)
    @retry(
        wait=wait_exponential(multiplier=2, min=2, max=10),
        stop=stop_after_attempt(5),
        retry=retry_if_exception_type(Exception),
        before_sleep=lambda rs: logger.warning(f"Firestore batch write failed. Retrying... ({rs.attempt_number}/5)")
    )
    async def _execute_batch_write(self, batch, records: list):
        if not FIRESTORE_ENABLED or not db:
            return
            
        for record in records:
            doc_ref = db.collection('nomos_interventions').document()
            batch.set(doc_ref, record)
            
        await batch.commit()
        logger.info(f"Successfully committed {len(records)} batched violations to GCP.")

    async def _flush_current_batch(self):
        if self._queue.empty() or not FIRESTORE_ENABLED or not db:
            return

        records = []
        while not self._queue.empty() and len(records) < MAX_BATCH_SIZE:
            records.append(self._queue.get_nowait())

        if not records:
            return

        batch = db.batch()
        try:
            await self._execute_batch_write(batch, records)
        except Exception as e:
            logger.error(f"CRITICAL: Firestore batch write permanently failed after 5 retries. {len(records)} audit logs dropped. Error: {e}")

# Global singleton
batch_writer = AsyncFirestoreBatcher()

# The wrapper method maintaining the original API interface for the rest of the app
async def log_violation(axiom_id: str, message: str, context: dict, agent_action_taken: str = "NONE"):
    if not FIRESTORE_ENABLED:
        return

    record = {
        'timestamp': datetime.utcnow().isoformat(),
        'severity': 'CRITICAL',
        'axiom_id': axiom_id,
        'violation_message': message,
        'agent_context': context,
        'intervention_type': 'AR_BLOCK_ENFORCED',
        'agent_action_taken': agent_action_taken
    }
    
    batch_writer.enqueue_violation(record)
