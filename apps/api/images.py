"""Server-only Cloudflare image adapter; no text-art fallback."""
import base64
import binascii
import os
import re

import httpx
from core import fail, mask

MODEL = '@cf/black-forest-labs/flux-1-schnell'

def image_intent(prompt):
    value = prompt.lower().strip()
    if re.match(r'^(?:how|why|explain|write (?:code|a tutorial))\b', value):
        return False
    return bool(re.search(r'\b(?:generate|create|draw|make|design)\b.{0,100}\b(?:image|picture|photo|illustration|artwork|logo|wallpaper)\b', value)
                or re.match(r'^draw\b', value)
                or re.search(r'(?:تصویر|tasveer|tasvir).{0,60}(?:بنا|bana)', value))

async def generate(prompt):
    prompt = mask(prompt)
    if len(prompt) > 2048:
        fail(400, 'Image prompts must be 2,048 characters or fewer.')
    account, token = os.getenv('CLOUDFLARE_ACCOUNT_ID', ''), os.getenv('CLOUDFLARE_API_TOKEN', '')
    if not account or not token:
        fail(503, 'Image generation is not configured. Add Cloudflare Workers AI credentials.')
    try:
        async with httpx.AsyncClient(timeout=110) as client:
            response = await client.post(f'https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{MODEL}',
                headers={'Authorization': 'Bearer ' + token}, json={'prompt': prompt, 'steps': 4})
        if response.status_code in (401, 403):
            fail(503, 'Cloudflare image access was denied. Check the token’s Workers AI permission.')
        if response.status_code in (402, 429):
            fail(429, 'Cloudflare image quota or rate limit reached. Try again later or check Workers AI usage.')
        if not response.is_success:
            fail(502, 'The image provider could not generate this image. Try a different prompt or retry later.')
        data = response.json()
        encoded = data.get('result', {}).get('image', '')
        if not data.get('success') or not isinstance(encoded, str) or len(encoded) > 5500000:
            fail(502, 'The image provider returned an invalid image.')
        raw = base64.b64decode(encoded, validate=True)
        mime = 'image/jpeg' if raw.startswith(b'\xff\xd8\xff') else 'image/png' if raw.startswith(b'\x89PNG\r\n\x1a\n') else None
        if not mime or len(raw) > 4000000:
            fail(502, 'The image provider returned an unsupported image.')
        return raw, mime
    except (httpx.HTTPError, ValueError, binascii.Error):
        fail(502, 'Image generation is temporarily unavailable. Please retry.')
