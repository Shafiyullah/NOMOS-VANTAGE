from dataclasses import dataclass
from typing import List

@dataclass
class SecurityAxiom:
    id: str
    name: str
    description: str
    violation_message: str

AXIOM_1 = SecurityAxiom(
    id="AXIOM_1",
    name="Production Isolation",
    description="A resource tagged 'Production' or 'Prod' cannot have an action state of 'Make Public' or 'Delete'.",
    violation_message="CRITICAL: Action blocked. Mathematical proof indicates violation of Axiom 1 (Production Isolation)."
)

AXIOM_2 = SecurityAxiom(
    id="AXIOM_2",
    name="IAM Least Privilege",
    description="An IAM role cannot be granted 'AdministratorAccess' unless the user's current view is 'Break-Glass Terminal'.",
    violation_message="CRITICAL: Action blocked. Mathematical proof indicates violation of Axiom 2 (IAM Least Privilege)."
)

AXIOM_3 = SecurityAxiom(
    id="AXIOM_3",
    name="Database Encryption",
    description="A database configuration cannot be saved if 'Encryption at Rest' is toggled to 'Off'.",
    violation_message="CRITICAL: Action blocked. Mathematical proof indicates violation of Axiom 3 (Database Encryption)."
)

ACTIVE_AXIOMS: List[SecurityAxiom] = [AXIOM_1, AXIOM_2, AXIOM_3]
