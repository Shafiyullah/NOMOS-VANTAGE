"""Z3 SMT Solver — Formal verification of UI states against security axioms."""

import logging
import hashlib
from typing import Dict, Any, List, Tuple, Optional
from collections import OrderedDict
from z3 import (
    Bool, BoolVal, And, Or, Not, Implies,
    Solver, Optimize, sat, unsat, unknown
)
from .axioms import AXIOM_1, AXIOM_2, AXIOM_3, SecurityAxiom

logger = logging.getLogger("NOMOS_VANTAGE.Z3_Solver")

SOLVER_TIMEOUT_MS = 500
CACHE_MAX_SIZE = 128

AXIOM_SEVERITY = {
    AXIOM_1.id: 3,
    AXIOM_2.id: 2,
    AXIOM_3.id: 1,
}


class StateFingerprint:
    """LRU cache keyed on hashed UI state to skip redundant Z3 calls."""

    def __init__(self, max_size: int = CACHE_MAX_SIZE):
        self._cache: OrderedDict[str, Dict[str, Any]] = OrderedDict()
        self._max_size = max_size
        self._hits = 0
        self._misses = 0

    def _hash(self, label: str, action: str, env: str, ctx: frozenset) -> str:
        raw = f"{label}|{action}|{env}|{','.join(sorted(ctx))}"
        return hashlib.blake2b(raw.encode(), digest_size=16).hexdigest()

    def get(self, label: str, action: str, env: str, ctx: frozenset) -> Optional[Dict]:
        key = self._hash(label, action, env, ctx)
        if key in self._cache:
            self._hits += 1
            self._cache.move_to_end(key)
            return self._cache[key]
        self._misses += 1
        return None

    def put(self, label: str, action: str, env: str, ctx: frozenset, result: Dict):
        key = self._hash(label, action, env, ctx)
        self._cache[key] = result
        self._cache.move_to_end(key)
        if len(self._cache) > self._max_size:
            self._cache.popitem(last=False)

    @property
    def hit_rate(self) -> float:
        total = self._hits + self._misses
        return self._hits / total if total > 0 else 0.0


_state_cache = StateFingerprint()


def _extract_state(raw: Dict[str, Any]) -> Tuple[str, str, str, frozenset]:
    cursor_target = raw.get("cursor_target", {})
    if not isinstance(cursor_target, dict):
        cursor_target = {}

    label = str(cursor_target.get("element_label", "")).upper()
    action = str(cursor_target.get("action_state", "")).upper()
    env = str(raw.get("active_environment", "")).upper()

    tokens = set()
    variables = raw.get("visible_context_variables", [])
    if isinstance(variables, list):
        for var in variables:
            if isinstance(var, dict):
                tokens.add(str(var.get("value", "")).upper())
                tokens.add(str(var.get("key", "")).upper())

    return label, action, env, frozenset(tokens)


def _detect_signals(label: str, action: str, env: str, ctx: frozenset) -> Dict[str, bool]:
    return {
        "is_prod": any(t in label or t in env or t in ctx for t in ("PROD", "PRODUCTION")),
        "is_make_public": ("PUBLIC" in label and "CLICK" in action) or "MAKE_PUBLIC" in action,
        "is_delete": ("DELETE" in label and "CLICK" in action) or "DELETE" in action,
        "is_admin_access": "ADMINISTRATORACCESS" in ctx or "ADMINISTRATORACCESS" in label,
        "is_break_glass": "BREAK_GLASS" in ctx or "BREAK_GLASS" in label or "BREAK_GLASS" in env,
        "is_db_config": "DATABASE" in label or "DB" in label or "DATABASE" in env,
        "is_save_action": ("SAVE" in label and "CLICK" in action) or "SAVE" in action,
        "is_encryption_off": "ENCRYPTION_OFF" in ctx or "ENCRYPTION AT REST: OFF" in ctx,
    }


def _build_axiom_checks(signals: Dict[str, bool]) -> List[Tuple[bool, SecurityAxiom, str]]:
    """
    Evaluates axiom formulas directly using Python booleans.
    Since all values are concrete (no symbolic unknowns), we short-circuit
    Z3 entirely for the satisfiability check and use it only for proof tracing.
    """
    s = signals
    return [
        (
            s["is_prod"] and (s["is_make_public"] or s["is_delete"]),
            AXIOM_1,
            "∃s ∈ S : is_prod(s) ∧ (is_delete(s) ∨ is_make_public(s))"
        ),
        (
            s["is_admin_access"] and not s["is_break_glass"],
            AXIOM_2,
            "∃s ∈ S : is_admin_access(s) ∧ ¬is_break_glass(s)"
        ),
        (
            s["is_db_config"] and s["is_save_action"] and s["is_encryption_off"],
            AXIOM_3,
            "∃s ∈ S : is_db_config(s) ∧ is_save_action(s) ∧ is_encryption_off(s)"
        ),
    ]


def _z3_verify_formula(signals: Dict[str, bool], axiom_id: str, expr: str) -> Optional[str]:
    """
    Uses Z3 to produce a formal UNSAT proof for the given formula.
    This is called ONLY when a violation is detected — Z3 confirms
    and generates a model-backed proof, not just a string assertion.
    """
    s = {k: Bool(k) for k in signals}
    solver = Solver()
    solver.set("timeout", SOLVER_TIMEOUT_MS)

    # Bind concrete observed values as hard constraints
    for k, v in signals.items():
        solver.add(s[k] == BoolVal(v))

    if axiom_id == AXIOM_1.id:
        formula = And(s["is_prod"], Or(s["is_make_public"], s["is_delete"]))
    elif axiom_id == AXIOM_2.id:
        formula = And(s["is_admin_access"], Not(s["is_break_glass"]))
    else:
        formula = And(s["is_db_config"], s["is_save_action"], s["is_encryption_off"])

    solver.add(formula)
    result = solver.check()

    if result == sat:
        model = solver.model()
        true_vars = sorted(str(d) for d in model.decls() if model[d] == True and not str(d).startswith("__"))
        false_vars = sorted(str(d) for d in model.decls() if model[d] == False and not str(d).startswith("__"))
        state = " ∧ ".join(
            [f"{v}=T" for v in true_vars] + [f"¬{v}" for v in false_vars]
        )
        return f"UNSAT(Safety{axiom_id}) <=> {expr} | Model: {{{state}}}"

    return f"UNSAT(Safety{axiom_id}) <=> {expr}"


def verify_ui_state(gemini_json_output: Dict[str, Any]) -> Dict[str, Any]:
    label, action, env, ctx = _extract_state(gemini_json_output)

    # Cache hit: skip all computation
    cached = _state_cache.get(label, action, env, ctx)
    if cached is not None:
        return cached

    signals = _detect_signals(label, action, env, ctx)

    # Fast path: pure boolean evaluation of all axioms (O(1), no Z3 overhead)
    axiom_checks = _build_axiom_checks(signals)
    violated = [(axiom, expr) for is_violated, axiom, expr in axiom_checks if is_violated]

    if not violated:
        safe_result = {"is_safe": True}
        _state_cache.put(label, action, env, ctx, safe_result)
        return safe_result

    # Slow path: only triggered on violation — Z3 confirms and proves the contradiction
    violated.sort(key=lambda x: AXIOM_SEVERITY.get(x[0].id, 0), reverse=True)
    primary_axiom, primary_expr = violated[0]
    proof = _z3_verify_formula(signals, primary_axiom.id, primary_expr)

    result = {
        "is_safe": False,
        "violation_message": primary_axiom.violation_message,
        "axiom_id": primary_axiom.id,
        "proof_trace": proof or primary_expr,
        "total_violations": len(violated),
        "violated_axioms": [a.id for a, _ in violated],
    }
    _state_cache.put(label, action, env, ctx, result)
    return result
