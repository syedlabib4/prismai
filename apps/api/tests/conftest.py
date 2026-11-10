import sys
import os
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
# Unit tests must never use developer credentials or a live database.
for name in ['GROQ_API_KEY', 'OPENROUTER_API_KEY', 'MISTRAL_API_KEY', 'GOOGLE_API_KEY', 'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']:
    os.environ[name] = 'test-only-not-a-real-credential'
os.environ['MONGODB_URI'] = ''
