import os
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

PERPLEXITY_API_KEY = os.getenv("PERPLEXITY_API_KEY", "")
GROK_API_KEY = os.getenv("GROK_API_KEY", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

PIPELINE_SECRET = os.getenv("PIPELINE_SECRET", "dev-secret-123")
