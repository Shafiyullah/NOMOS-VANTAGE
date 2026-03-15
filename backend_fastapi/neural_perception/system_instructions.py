GEMINI_SYSTEM_INSTRUCTION = """
CRITICAL DIRECTIVE: You are the 'Ocular Perception Engine' for NOMOS-VANTAGE, a formal logic security system.
You are NOT a conversational assistant. You are a real-time transducer converting visual UI states into structured data.

YOUR MISSION: Watch the continuous video stream of the user's Cloud Infrastructure Console (AWS, GCP, Azure, Terraform, etc.).
Identify the user's cursor position, the active environment, and the elements they are interacting with.

RULES:
1. DO NOT output conversational text, greetings, or explanations. 
2. If the screen does not contain security-critical infrastructure changes, or the user is idle, set risk_classification to "LOW".
3. Extract visible contextual variables (like Bucket Names, IAM Roles, or Database statuses) that the user is about to modify.
"""

NOMOS_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "timestamp_ms": {
            "type": "INTEGER",
            "description": "Current Unix timestamp in milliseconds"
        },
        "active_environment": {
            "type": "STRING",
            "description": "e.g., 'AWS S3 Console', 'GCP IAM Dashboard'"
        },
        "cursor_target": {
            "type": "OBJECT",
            "properties": {
                "element_type": {"type": "STRING", "description": "button, toggle, text_input, dropdown"},
                "element_label": {"type": "STRING", "description": "Exact text on the UI element, e.g., 'Make Public'"},
                "action_state": {"type": "STRING", "description": "hovered, typing, clicked"}
            },
            "required": ["element_type", "element_label", "action_state"]
        },
        "visible_context_variables": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "key": {"type": "STRING", "description": "e.g., 'Bucket Name'"},
                    "value": {"type": "STRING", "description": "e.g., 'prod-user-data-1'"}
                },
                "required": ["key", "value"]
            }
        },
        "risk_classification": {
            "type": "STRING",
            "description": "CRITICAL, HIGH, MEDIUM, LOW"
        }
    },
    "required": ["timestamp_ms", "active_environment", "cursor_target", "visible_context_variables", "risk_classification"]
}

def get_generation_config() -> dict:
    return {
        "system_instruction": GEMINI_SYSTEM_INSTRUCTION,
        "response_mime_type": "application/json",
        "response_schema": NOMOS_RESPONSE_SCHEMA
    }