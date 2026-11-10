"""Bounded asynchronous provider calls; credentials never leave the Python backend."""
import asyncio
import json
import math
import os
import re
import time

import httpx
from research_quality import quality_scores
from core import database, mask, now

DEFINITIONS = {
    'groq': {'label': 'Groq · GPT-OSS', 'key': 'GROQ_API_KEY', 'model': 'openai/gpt-oss-120b', 'base': 'https://api.groq.com/openai/v1'},
    'openrouter': {'label': 'OpenRouter · Free router', 'key': 'OPENROUTER_API_KEY', 'model': 'openrouter/free', 'base': 'https://openrouter.ai/api/v1'},
    'mistral': {'label': 'Mistral Small', 'key': 'MISTRAL_API_KEY', 'model': 'mistral-small-latest', 'base': 'https://api.mistral.ai/v1'},
    'cloudflare': {'label': 'Cloudflare · Llama 3.3', 'key': 'CLOUDFLARE_API_TOKEN', 'model': '@cf/meta/llama-3.3-70b-instruct-fp8-fast'},
    'google': {'label': 'Google · Gemini Flash Lite', 'key': 'GOOGLE_API_KEY', 'model': 'gemini-3.5-flash-lite'},
}
_cache = None
_cooldowns = {}

def catalog():
    return [{'id': k, 'provider': k, 'label': v['label'], 'model': os.getenv(k.upper() + '_MODEL', v['model']), 'configured': bool(os.getenv(v['key']) and (k != 'cloudflare' or os.getenv('CLOUDFLARE_ACCOUNT_ID'))), 'pricing': None} for k, v in DEFINITIONS.items()]

async def model_catalog():
    global _cache
    if _cache and time.monotonic() - _cache[0] < 300:
        return _cache[1]
    defaults = catalog()
    async def discover(provider, url):
        if not os.getenv(DEFINITIONS[provider]['key']):
            return []
        try:
            async with httpx.AsyncClient(timeout=6) as client:
                response = await client.get(url, headers={'Authorization': 'Bearer ' + os.getenv(DEFINITIONS[provider]['key'], '')})
                response.raise_for_status()
                data = response.json()
            items = data.get('result', []) if provider == 'cloudflare' else data.get('data', [])
            output = []
            for item in items:
                if provider == 'cloudflare' and item.get('task', {}).get('name') != 'Text Generation':
                    continue
                model = item.get('name' if provider == 'cloudflare' else 'id', '')
                if not model or item.get('active') is False or re.search(r'guard|safety|whisper|audio|tts|orpheus|embedding|image|vision|compound|lora', model, re.I):
                    continue
                if provider == 'openrouter' and not (model.endswith(':free') or model == 'openrouter/free'):
                    continue
                price = item.get('pricing') or {}
                try:
                    pricing = {'input': float(price['prompt']), 'output': float(price['completion'])}
                    if not all(math.isfinite(p) and p >= 0 for p in pricing.values()):
                        pricing = None
                except (KeyError, ValueError, TypeError):
                    pricing = None
                output.append({'id': provider + '::' + model, 'provider': provider, 'label': provider + ' · ' + model.split('/')[-1], 'model': model, 'configured': True, 'pricing': pricing})
            return output[:12 if provider == 'openrouter' else 7 if provider == 'cloudflare' else 5]
        except (httpx.HTTPError, ValueError, TypeError):
            return []
    lists = await asyncio.gather(discover('groq', 'https://api.groq.com/openai/v1/models'), discover('openrouter', 'https://openrouter.ai/api/v1/models'), discover('cloudflare', f'https://api.cloudflare.com/client/v4/accounts/{os.getenv("CLOUDFLARE_ACCOUNT_ID", "")}/ai/models/search'))
    seen = {(x['provider'], x['model']) for x in defaults}
    for items in lists:
        for item in items:
            key = (item['provider'], item['model'])
            if key not in seen:
                seen.add(key)
                defaults.append(item)
    _cache = (time.monotonic(), defaults[:25])
    return _cache[1]

def provider_error(status):
    return {401: 'Provider rejected credentials or permissions.', 403: 'Provider rejected credentials or permissions.', 429: 'Provider quota or rate limit reached.', 402: 'Provider requires credits.', 400: 'Provider rejected the model or request configuration.', 404: 'Provider rejected the model or request configuration.'}.get(status, 'Provider unavailable. Please retry or select another model.')

async def record(answer, usage=None, pricing=None):
    usage = usage or {}
    inputs, outputs = usage.get('prompt_tokens', 0), usage.get('completion_tokens', 0)
    cost = inputs * pricing['input'] + outputs * pricing['output'] if pricing else None
    try:
        db = await database()
        increments = {'attempts': 1, 'successes': int(answer['ok']), 'totalLatencyMs': answer.get('latencyMs', 0), 'inputTokens': inputs, 'outputTokens': outputs}
        if cost is not None:
            increments['estimatedCostUSD'] = cost
        await db.model_metrics.update_one({'_id': answer.get('selection', answer['provider'])}, {'$inc': increments, '$set': {'provider': answer['provider'], 'model': answer.get('model'), 'updatedAt': now()}}, upsert=True)
    except Exception:
        pass
    return cost

async def completion(client, url, headers, body, on_delta=None, google=False):
    emitted = False
    async def forward(delta):
        nonlocal emitted
        emitted = True
        await on_delta(delta)
    for attempt in range(2):
        response = await request_completion(client, url, headers, body, forward if on_delta else None, google)
        if emitted or response.status_code not in [502, 503, 504] or attempt:
            return response
        await asyncio.sleep(.5)

async def request_completion(client, url, headers, body, on_delta=None, google=False):
    if on_delta is None:
        return await client.post(url, headers=headers, json=body)
    if google:
        url = url.replace(':generateContent', ':streamGenerateContent?alt=sse')
    else:
        body = {**body, 'stream': True, 'stream_options': {'include_usage': True}}
    pieces, usage = [], {}
    async with client.stream('POST', url, headers=headers, json=body) as response:
        if not response.is_success:
            return httpx.Response(response.status_code, content=b'{}')
        async for line in response.aiter_lines():
            if not line.startswith('data:') or line[5:].strip() == '[DONE]':
                continue
            data = json.loads(line[5:])
            if google:
                delta = ''.join(p.get('text', '') for c in data.get('candidates', [])[:1] for p in c.get('content', {}).get('parts', []) if not p.get('thought'))
                usage = data.get('usageMetadata') or usage
            else:
                delta = ''.join(c.get('delta', {}).get('content') or '' for c in data.get('choices', [])[:1])
                usage = data.get('usage') or usage
            if delta:
                pieces.append(delta)
                await on_delta(delta)
    result = {'candidates': [{'content': {'parts': [{'text': ''.join(pieces)}]}}], 'usageMetadata': usage} if google else {'choices': [{'message': {'content': ''.join(pieces)}}], 'usage': usage}
    return httpx.Response(200, json=result)

async def generate(selection, messages, max_tokens=1200, on_delta=None):
    messages = [{**message, "content": mask(message["content"])} for message in messages]
    models = await model_catalog()
    entry = next((m for m in models if m['id'] == selection), None)
    if not entry or not entry['configured']:
        return {'ok': False, 'provider': selection, 'error': 'Provider is not configured.'}
    if _cooldowns.get(selection, 0) > time.monotonic():
        return {'ok': False, 'selection': selection, 'provider': entry['provider'], 'model': entry['model'], 'error': 'Provider is temporarily cooling down after a quota or availability error. Try another model.'}
    provider, started = entry['provider'], time.monotonic()
    definition = DEFINITIONS[provider]
    answer = {'selection': selection, 'provider': provider, 'model': entry['model'], 'ok': False}
    usage = {}
    try:
        async with httpx.AsyncClient(timeout=40) as client:
            if provider == 'google':
                systems = '\n\n'.join(m['content'] for m in messages if m['role'] == 'system')
                body = {'contents': [{'role': 'model' if m['role'] == 'assistant' else 'user', 'parts': [{'text': m['content']}]} for m in messages if m['role'] != 'system'], 'generationConfig': {'maxOutputTokens': max_tokens}}
                if systems:
                    body['systemInstruction'] = {'parts': [{'text': systems}]}
                response = await completion(client, f'https://generativelanguage.googleapis.com/v1beta/models/{entry["model"]}:generateContent', {'x-goog-api-key': os.getenv(definition['key'], '')}, body, on_delta, google=True)
            else:
                base = definition.get('base') or f'https://api.cloudflare.com/client/v4/accounts/{os.getenv("CLOUDFLARE_ACCOUNT_ID", "")}/ai/v1'
                body = {'model': entry['model'], 'messages': messages, 'max_completion_tokens' if provider == 'groq' else 'max_tokens': max_tokens}
                response = await completion(client, base + '/chat/completions', {'Authorization': 'Bearer ' + os.getenv(definition['key'], '')}, body, on_delta)
            if not response.is_success:
                answer['error'] = provider_error(response.status_code)
                if response.status_code in [401, 402, 403, 429, 502, 503, 504]:
                    _cooldowns[selection] = time.monotonic() + 60
            else:
                data = response.json()
                if provider == 'google':
                    text = ''.join(p.get('text', '') for c in data.get('candidates', [])[:1] for p in c.get('content', {}).get('parts', []) if not p.get('thought'))
                    meta = data.get('usageMetadata', {})
                    usage = {'prompt_tokens': meta.get('promptTokenCount', 0), 'completion_tokens': meta.get('candidatesTokenCount', 0), 'total_tokens': meta.get('totalTokenCount', 0)}
                else:
                    text = data.get('choices', [{}])[0].get('message', {}).get('content') or ''
                    usage = data.get('usage') or {}
                answer.update({'ok': bool(text.strip()), 'text': text, 'tokens': usage.get('total_tokens')})
                if not answer['ok']:
                    answer['error'] = 'Provider returned no text.'
    except httpx.TimeoutException:
        answer['error'] = 'Provider response timed out.'
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
        answer['error'] = 'Provider unavailable. Please retry or select another model.'
    answer['latencyMs'] = round((time.monotonic() - started) * 1000)
    answer['estimatedCostUSD'] = await record(answer, usage, entry['pricing'])
    print(json.dumps({'event': 'model_completed', 'provider': provider, 'ok': answer['ok'], 'latencyMs': answer['latencyMs'], 'tokens': usage.get('total_tokens'), 'estimatedCostUSD': answer['estimatedCostUSD']}))
    return answer

async def chat(provider, messages, max_tokens=1200, on_delta=None):
    if provider != 'adaptive':
        return await generate(provider, messages, max_tokens, on_delta=on_delta) if on_delta else await generate(provider, messages, max_tokens)
    models = await model_catalog()
    task = ['mistral', 'groq', 'google', 'openrouter', 'cloudflare'] if re.search(r'code|debug|function|algorithm', messages[-1]['content'], re.I) else ['groq', 'google', 'mistral', 'openrouter', 'cloudflare']
    order = task + [m['id'] for m in models if m['id'] not in task]
    observed = {}
    quality = quality_scores()
    try:
        db = await database()
        rows = await db.model_metrics.find({'_id': {'$in': order}}).to_list(length=30)
        observed = {r['_id']: r for r in rows}
    except Exception:
        pass
    def rank(item):
        i, name = item
        row = observed.get(name)
        reliability = (row.get('successes', 0) + 1) / (row['attempts'] + 2) if row else .5
        latency = 1 / (1 + row.get('totalLatencyMs', 0) / max(row.get('attempts', 1), 1) / 3000) if row else .4
        pricing = next((m['pricing'] for m in models if m['id'] == name), None)
        estimated = math_cost(messages[-1]['content'], pricing) if pricing else None
        cost = 1 / (1 + estimated / .001) if estimated is not None else .4
        base = .45 * reliability + .25 * latency + .2 * cost + .1 * (len(order) - i) / len(order)
        measured = quality.get(name)
        return .65 * base + .35 * measured['accuracy'] if measured else .65 * base + .35 * .5
    attempts = []
    for _, name in sorted(enumerate(order), key=rank, reverse=True):
        if not any(m['id'] == name and m['configured'] for m in models):
            continue
        emitted = False
        async def forward(delta):
            nonlocal emitted
            emitted = True
            await on_delta(delta)
        answer = await generate(name, messages, max_tokens, on_delta=forward) if on_delta else await generate(name, messages, max_tokens)
        attempts.append({'provider': name, 'ok': answer['ok'], 'error': answer.get('error')})
        if answer['ok']:
            return {**answer, 'routing': 'Weighted task prior, completion reliability, latency, estimated cost, and reviewed development accuracy when available. Unlabelled models use a neutral accuracy prior.', 'qualitySamples': quality.get(name, {}).get('samples', 0), 'attempts': attempts}
        if emitted or len(attempts) >= 3:
            break
    return {'ok': False, 'error': 'No selected provider completed the request.', 'attempts': attempts}

def math_cost(text, pricing):
    return ((len(text) + 3) // 4) * pricing['input'] + 500 * pricing['output']

async def embeddings(values):
    if not os.getenv('CLOUDFLARE_API_TOKEN') or not os.getenv('CLOUDFLARE_ACCOUNT_ID'):
        raise ValueError('Embeddings are not configured.')
    async with httpx.AsyncClient(timeout=45) as client:
        response = await client.post(f'https://api.cloudflare.com/client/v4/accounts/{os.environ["CLOUDFLARE_ACCOUNT_ID"]}/ai/v1/embeddings', headers={'Authorization': 'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN']}, json={'model': '@cf/qwen/qwen3-embedding-0.6b', 'input': [mask(v) for v in values]})
        response.raise_for_status()
        data = sorted(response.json()['data'], key=lambda v: v.get('index', 0))
        vectors = [d['embedding'] for d in data]
        if len(vectors) != len(values) or any(not isinstance(v, list) or not v or any(type(n) not in (int, float) or not math.isfinite(n) for n in v) for v in vectors):
            raise ValueError('Invalid embedding response.')
        return vectors
