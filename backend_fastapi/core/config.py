import os
import logging
from dotenv import load_dotenv

# Load variables from .env if present (local dev)
load_dotenv()

class Settings:
    PROJECT_NAME: str = "NOMOS-VANTAGE"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEMO_MODE: bool = os.getenv("DEMO_MODE", "True").lower() == "true"
    
    # Required for the Live API
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY")

settings = Settings()

if not settings.GEMINI_API_KEY and not settings.DEMO_MODE:
    logging.warning("GEMINI_API_KEY is not set. Ensure DEMO_MODE is True or set the key.")
