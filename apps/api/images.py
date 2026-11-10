"""Server-only Cloudflare image adapter; no text-art fallback."""
import base64
import binascii
import os
import re
from urllib.parse import quote

import httpx
from core import fail, mask

MODEL = '@cf/black-forest-labs/flux-1-schnell'
POLLINATIONS_MODELS = {'pollinations-zimage': 'tongyi-mai/z-image-turbo', 'pollinations-flux': 'black-forest-labs/flux.1.1-pro'}

async def generate_pollinations(prompt, selected):
    token = os.getenv('POLLINATIONS_API_KEY', '')
    if not token:
        fail(503, 'Pollinations is not configured.')
    model = POLLINATIONS_MODELS[selected]
    try:
        async with httpx.AsyncClient(timeout=110) as client:
            headers = {'Authorization': 'Bearer ' + token}
            catalog = await client.get('https://gen.pollinations.ai/image/models', headers=headers)
            if not catalog.is_success:
                fail(503, 'Pollinations model access is unavailable.')
            if not any(m.get('name') == model and m.get('paid_only') is False for m in catalog.json()):
                fail(400, 'This model is not available with Quest credits.')
            response = await client.get('https://gen.pollinations.ai/image/' + quote(prompt, safe=''), headers=headers,
                params={'model': model, 'width': 1024, 'height': 1024, 'safe': 'true'})
            if response.status_code == 402:
                fail(429, 'Pollinations Quest credits are exhausted. Claim free Quest credits or choose Cloudflare.')
            if response.status_code in (401, 403):
                fail(503, 'Pollinations key is invalid or lacks image generation permission.')
            if response.status_code == 429:
                fail(429, 'Pollinations is rate limited. Please try again later.')
            if not response.is_success:
                fail(502, 'Pollinations could not generate this image. Please retry later.')
            raw = response.content
            mime = 'image/jpeg' if raw.startswith(b'\xff\xd8\xff') else 'image/png' if raw.startswith(b'\x89PNG\r\n\x1a\n') else 'image/webp' if raw[:4] == b'RIFF' and raw[8:12] == b'WEBP' else None
            if not mime or len(raw) > 4000000:
                fail(502, 'Pollinations returned an unsupported image.')
            return raw, mime
    except (httpx.HTTPError, ValueError):
        fail(502, 'Pollinations image generation is temporarily unavailable.')

def image_intent(prompt):
    value = prompt.lower().strip()
    if re.match(r'^(?:how|why|explain|write (?:code|a tutorial))\b', value):
        return False
    return bool(re.search(r'\b(?:generate|create|draw|make|design)\b.{0,100}\b(?:image|picture|photo|illustration|artwork|logo|wallpaper)\b', value)
                or re.match(r'^draw\b', value)
                or re.search(r'(?:تصویر|tasveer|tasvir).{0,60}(?:بنا|bana)', value))

async def generate(prompt, selected='cloudflare'):
    prompt = mask(prompt)
    if len(prompt) > 2048:
        fail(400, 'Image prompts must be 2,048 characters or fewer.')
    if selected in POLLINATIONS_MODELS:
        return await generate_pollinations(prompt, selected)
    if selected != 'cloudflare':
        fail(400, 'Unknown image model.')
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
