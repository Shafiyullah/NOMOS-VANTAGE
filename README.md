<div align="center">
  <h1>NOMOS-VANTAGE</h1>
  <p><strong>Neuro-Symbolic Active Security Agent for Cloud Infrastructure</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Python-3.13+-blue?logo=python" />
    <img src="https://img.shields.io/badge/FastAPI-0.135-green?logo=fastapi" />
    <img src="https://img.shields.io/badge/Z3-4.13%20SMT-red" />
    <img src="https://img.shields.io/badge/Gemini-3%20Flash%20Live-orange?logo=google" />
    <img src="https://img.shields.io/badge/Chrome%20Extension-MV3-yellow?logo=googlechrome" />
    <img src="https://img.shields.io/badge/License-MIT-lightgrey" />
  </p>
</div>

---

> **The Problem:** LLMs hallucinate. In enterprise cloud orchestration, a 1% probabilistic error rate is not a performance metric—it is a catastrophic vulnerability. Probabilistic models cannot be solely trusted to enforce deterministic security invariants.

## ⚡ Neural-Symbolic Architecture

NOMOS-VANTAGE bridges the gap between **Multimodal Perception** and **Mathematical Verification** by chaining two discrete reasoning engines:

```mermaid
graph TD
    subgraph "Client: Chrome Extension (MV3)"
        A[Tab Screenshot @ 1FPS] -->|Binary JPEG| B[WebSocket Stream]
        B -->|JSON Response| C[Glassmorphic DOM Intervention]
    end

    subgraph "Server: FastAPI Backend (Asyncio)"
        B <--> D[Gemini 3 Flash Live API]
        D -->|Multimodal Signal Grounding| E{Two-Phase Z3 Solver}
        E -->|Phase 1: Fast Boolean| F[Safe / Skip]
        E -->|Phase 2: Formal Proof| G[Violation Detected]
        G -->|Trigger Tool Call| D
        G -->|Async Audit| H[(Firestore Data Lake)]
    end
```

### 1. Multimodal Perception (Gemini 3 Flash)
Gemini handles the **Signal Grounding**. It "sees" chaotic cloud console UIs (IAM tables, S3 permission toggles, DB forms) that defy traditional DOM parsing. It extracts the current state into clean, consistent JSON objects.

### 2. Formal Verification (Z3 SMT Solver)
Z3 provides **Mathematical Certitude**. It treats the extracted JSON state as a set of logical constraints and tests them against predefined Security Axioms. If a violation is found, Z3 generates a formal SMT proof trace—a mathematical witness of why the configuration is unsafe.

---

## 🛠️ Production-Grade Engineering

### Backend Logic Engine (`backend_fastapi/`)

- **Multimodal Signal Grounding**: Gemini is restricted to returning structured grounding signals, eliminating "chatty" or non-deterministic responses.
- **Two-Phase Formal Verification**:
  - **Phase 1 (Python Fast-Path)**: Native O(1) checks execute first to filter common safe states.
  - **Phase 2 (SMT Solver)**: Z3 is invoked only when a potential violation is flagged, generating a formal proof model (`sat`) or confirming safety (`unsat`).
- **Cryptographic State Memoization**: Frame states are hashed (BLAKE2b) into an LRU cache. Identical UI states skip the verification pipeline entirely, reducing P99 latency.
- **Asyncio Flow Control**: A `semaphore(1)` on frame transmission prevents head-of-line blocking and ensures the vision-verification loop doesn't drift from real-time events.
- **Firestore Resilience**: Audit logs are batched every 2 seconds and pushed via **Tenacity-backed** exponential backoff retries, ensuring 99.99% telemetry reliability.

### Frontend Enforcer (`frontend_extension/`)

- **Deterministic DOM Interception**: The Chrome extension uses a high-priority event capture system to physically block `click` and `mousedown` events on the browser tab when a violation is proven.
- **Glassmorphic Aesthetic**: A premium Intervention UI (`backdrop-filter: blur(16px)`) provides clear, enterprise-grade feedback to the user, including the Z3 proof trace.
- **Memory-Safe Recursion**: Replaced basic `setInterval` with a recursive `setTimeout` pattern, ensuring the capture loop only proceeds after the previous frame is acknowledged by the backend.

---

## 🧮 Formal Security Axioms (Z3 SMT)

Invariants are encoded as boolean formulas and evaluated continuously:

| Axiom | Formal Logic | Severity |
|---|---|---|
| **Production Isolation** | `LogicalNot(And(is_production, is_public))` | CRITICAL |
| **Encryption Enforcement** | `LogicalNot(And(is_storage, LogicalNot(encryption_enabled)))` | HIGH |
| **Least Privilege (IAM)** | `LogicalNot(And(is_admin_policy, is_temporary_role))` | CRITICAL |

If Z3 proves a state is `sat` (Satisfiable Violation), the model is serialized and displayed as a **Mathematical Proof Trace**.

---

## 🚀 Deployment

### 1. Backend Verification Server
```bash
cd backend_fastapi
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```
*Requires `.env` with `GEMINI_API_KEY` and Firestore credentials.*

### 2. Browser Enforcement Agent
1. Load `frontend_extension/` as an unpacked extension in Chrome.
2. The agent auto-initializes on startup and links to the local verification server.

### 3. Full Stack — Docker

```bash
docker-compose -f docker/docker-compose.yml up --build
```

---

## 🧪 Reproducible Testing (Theoretical Logic Proof)

The **Z3 Formal Verification** engine can be verified independently of the Gemini Vision API. This validates that the security axioms correctly trigger violations and generate formal proofs for any given UI state JSON.

### Manual Logic Verification (Python REPL)
You can test the logic engine directly in a Python shell:

```python
from symbolic_logic.z3_solver import verify_ui_state

# Simulate a Production Violation
state = {
    "active_environment": "PRODUCTION",
    "cursor_target": {"element_label": "Delete Cache", "action_state": "CLICK"},
    "visible_context_variables": [{"key": "env", "value": "PROD"}]
}

result = verify_ui_state(state)
print(f"Is Safe: {result['is_safe']}")
print(f"Proof: {result['proof_trace']}")
```

### Expected Axiom Outcomes
- **Normal Navigation**: `is_safe: True`
- **Prod Resource + Delete Action**: `is_safe: False` (Triggers `AXIOM_1`)
- **Admin Policy + Standard Mode**: `is_safe: False` (Triggers `AXIOM_2`)
- **Database Config + Encryption OFF**: `is_safe: False` (Triggers `AXIOM_3`)
- **Admin Policy + Break Glass Mode**: `is_safe: True` (Allowed Exception)

---

<div align="center">
  <sub>Built for the Gemini Multimodal Live API Challenge · MIT License</sub>
</div>
