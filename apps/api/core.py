"""Shared Python services. Existing MongoDB IDs, sessions and password hashes are preserved."""
import ast
import hashlib
import hmac
import json
import math
import os
import re
import secrets
from privacy import normalize, protect
from datetime import datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv
from fastapi import HTTPException, Request, Response
from pymongo import AsyncMongoClient, ReturnDocument

load_dotenv(Path(__file__).resolve().parents[2] / '.env')
UTC = timezone.utc
client = None
initialized = False

def now():
    return datetime.now(UTC)

def fail(status, message):
    raise HTTPException(status_code=status, detail=message)

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

async def database():
    global client, initialized
    uri = os.getenv('MONGODB_URI', '')
    if not uri or '<' in uri:
        fail(503, 'Database is not configured.')
    if client is None:
        client = AsyncMongoClient(uri, serverSelectionTimeoutMS=15000, connectTimeoutMS=10000, maxPoolSize=10, tz_aware=True)
    db = client[os.getenv('MONGODB_DB', 'prismai')]
    if not initialized:
        await db.sessions.create_index('expiresAt', expireAfterSeconds=0)
        await db.limits.create_index('expiresAt', expireAfterSeconds=0)
        await db.users.create_index('email', unique=True)
        await db.conversations.create_index([('owner', 1), ('updatedAt', -1)])
        await db.documents.create_index([('owner', 1), ('createdAt', -1)])
        await db.chunks.create_index([('owner', 1), ('documentId', 1)])
        await db.audit.create_index('expiresAt', expireAfterSeconds=0)
        await db.projects.create_index([('owner', 1), ('createdAt', -1)])
        await db.assets.create_index([('owner', 1), ('createdAt', -1)])
        await db.conversations.create_index([('owner', 1), ('id', 1)])
        initialized = True
    return db

def cookie(response: Response, token, age=2592000):
    response.set_cookie('prism_session', token, max_age=age, httponly=True, secure=bool(os.getenv('VERCEL') or os.getenv('NODE_ENV') == 'production'), samesite='strict', path='/')

async def current(request: Request, db):
    token = request.cookies.get('prism_session', '')
    if not re.fullmatch('[a-f0-9]{64}', token):
        return None
    return await db.sessions.find_one({'_id': digest(token), 'expiresAt': {'$gt': now()}})

async def workspace(request: Request):
    db = await database()
    row = await current(request, db)
    if not row:
        fail(401, 'SESSION_REQUIRED')
    return db, row.get('owner', row['_id'])

async def issue(request, response, db, owner=None, user_id=None):
    token = secrets.token_hex(32)
    row = {'_id': digest(token), 'createdAt': now(), 'expiresAt': now() + timedelta(days=30)}
    if owner:
        row['owner'] = owner
    if user_id:
        row['userId'] = user_id
    await db.sessions.insert_one(row)
    old = request.cookies.get('prism_session')
    if old:
        await db.sessions.delete_one({'_id': digest(old)})
    cookie(response, token)
    return row

def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    # Node's original scrypt received the hex salt as an ASCII string, not decoded bytes.
    key = hashlib.scrypt(password.encode(), salt=salt.encode(), n=131072, r=8, p=1, dklen=64, maxmem=256 * 1024 * 1024)
    return salt + ':' + key.hex()

def password_matches(password, encoded):
    if not re.fullmatch('[a-f0-9]{32}:[a-f0-9]{128}', encoded or ''):
        return False
    salt, expected = encoded.split(':')
    return hmac.compare_digest(password_hash(password, salt).split(':')[1], expected)

async def limit(db, owner, units=1, auth=False):
    period = 900 if auth else 3600
    maximum = 12 if auth else 60
    key = f'{"auth:" if auth else ""}{owner}:{int(now().timestamp()) // period}'
    await db.limits.update_one({'_id': key}, {'$setOnInsert': {'used': 0, 'expiresAt': now() + timedelta(seconds=period * 2)}}, upsert=True)
    row = await db.limits.find_one_and_update({'_id': key, 'used': {'$lte': maximum - units}}, {'$inc': {'used': units}}, return_document=ReturnDocument.AFTER)
    if row is None:
        fail(429, 'Too many sign-in attempts. Retry in 15 minutes.' if auth else 'Hourly limit reached. Try again later.')

async def audit(db, owner, event, details=None):
    await db.audit.insert_one({'owner': owner, 'event': event, 'details': details or {}, 'at': now(), 'expiresAt': now() + timedelta(days=90)})

def mask(text):
    text = normalize(text)
    # Contextual cues avoid treating every capitalized phrase as a person's name.
    text = re.sub(r'(?im)(\b(?:my name is|patient name|employee name|full name|name)\s*[:=]?\s+)[A-Z][a-z]+(?:[ \t]+[A-Z][a-z]+){0,3}', lambda m: m[1] + '[NAME REDACTED]', text)
    text = re.sub(r'(?i)(\b(?:mera naam|mera nam)\s+)[a-z]+(?:\s+[a-z]+){0,2}(?=\s+hai\b)', lambda m: m[1] + '[NAME REDACTED]', text)
    text = re.sub(r'[\w.+-]+@[\w.-]+\.[a-z]{2,}', '[EMAIL REDACTED]', str(text), flags=re.I)
    text = re.sub(r'\b\d{5}-\d{7}-\d\b', '[CNIC REDACTED]', text)
    text = re.sub(r'(?:\+92|0)3\d{2}[- ]?\d{7}\b', '[PHONE REDACTED]', text)
    text = re.sub(r'\b(?:gsk_|sk-or-v1-|mstrl_|cfut_)[A-Za-z0-9_-]{16,}', '[API KEY REDACTED]', text)
    text = re.sub(r'''\b(password|api[_ -]?key|secret|access[_ -]?token)\s*[:=]\s*["']?[^\s"']{6,}["']?''', lambda m: m[1] + '=[SECRET REDACTED]', text, flags=re.I)
    def card(m):
        digits = re.sub(r'\D', '', m[0])
        total = 0
        for i, value in enumerate(reversed(digits)):
            n = int(value) * (2 if i % 2 else 1)
            total += n - 9 if n > 9 else n
        return '[PAYMENT NUMBER REDACTED]' if total % 10 == 0 else m[0]
    return protect(re.sub(r'\b(?:\d[ -]?){12,18}\d\b', card, text))

def calculate(expression):
    if not isinstance(expression, str) or len(expression) > 120 or not re.fullmatch(r'[\d\s.+*/()%^-]+', expression) or re.search(r'\d{13}', expression) or '**' in expression or '//' in expression:
        raise ValueError('Only short arithmetic expressions are allowed.')
    tree = ast.parse(expression.replace('^', '**').strip(), mode='eval')
    if len(list(ast.walk(tree))) > 70:
        raise ValueError('Unsupported calculation.')
    def evaluate(node):
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            result = float(node.value)
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd)):
            result = evaluate(node.operand) * (-1 if isinstance(node.op, ast.USub) else 1)
        elif isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Add, ast.Sub, ast.Mult, ast.Div, ast.Mod, ast.Pow)):
            if isinstance(node.op, ast.Pow) and (not isinstance(node.right, ast.Constant) or abs(node.right.value) > 12):
                raise ValueError('Exponent exceeds limit.')
            a, b = evaluate(node.left), evaluate(node.right)
            if isinstance(node.op, ast.Add): result = a + b
            elif isinstance(node.op, ast.Sub): result = a - b
            elif isinstance(node.op, ast.Mult): result = a * b
            elif isinstance(node.op, ast.Div): result = a / b
            elif isinstance(node.op, ast.Mod): result = math.fmod(a, b)
            else: result = a ** b
        else:
            raise ValueError('Unsupported calculation.')
        if not isinstance(result, (int, float)) or not math.isfinite(result) or abs(result) > 1e100:
            raise ValueError('Calculation is outside supported bounds.')
        return result
    return evaluate(tree.body)

def calculations(text):
    output = []
    for match in list(re.finditer(r'(?<![\w])([\d().+*/%\s^-]{3,100})\s*=\s*(-?\d+(?:\.\d+)?)', text))[:12]:
        try:
            expression = re.split(r'\.\s+(?=[\d(+\-])', match[1].strip())[-1]
            actual, claimed = calculate(expression), float(match[2])
            output.append({'expression': expression, 'claimed': claimed, 'actual': actual, 'verdict': 'correct' if abs(actual - claimed) <= max(1e-9, abs(actual) * 1e-6) else 'incorrect'})
        except (ValueError, SyntaxError, ZeroDivisionError, OverflowError):
            pass
    return output

def parse_json(text):
    text = re.sub(r'^```(?:json)?\s*|\s*```$', '', text.strip())
    try:
        return json.loads(text)
    except ValueError:
        return json.loads(text[text.index('{'):text.rindex('}') + 1])

def validate_scene(scene):
    if not isinstance(scene, dict) or not isinstance(scene.get('objects'), list) or len(scene['objects']) > 30:
        raise ValueError('A scene can contain up to 30 objects.')
    colour = lambda v, fallback: v if isinstance(v, str) and re.fullmatch(r'#[0-9a-fA-F]{6}', v) else fallback
    def vector(v, default, lo, hi):
        if v is None:
            return default
        if not isinstance(v, list) or len(v) != 3 or any(type(x) not in (int, float) or not math.isfinite(x) or not lo <= x <= hi for x in v):
            raise ValueError('Transform outside supported bounds.')
        return v
    objects = []
    for i, obj in enumerate(scene['objects']):
        if not isinstance(obj, dict) or obj.get('type') not in ['box', 'sphere', 'cylinder', 'cone', 'torus']:
            raise ValueError('Unsupported object type.')
        objects.append({'id': 'object-' + str(i), 'type': obj['type'], 'color': colour(obj.get('color'), '#8874d8'), 'position': vector(obj.get('position'), [i * 1.5, .5, 0], -20, 20), 'scale': vector(obj.get('scale'), [1, 1, 1], .1, 8), 'rotation': vector(obj.get('rotation'), [0, 0, 0], -360, 360), 'animation': obj.get('animation') if obj.get('animation') in ['none', 'spin', 'bounce', 'orbit'] else 'none'})
    return {'name': str(scene.get('name', 'Untitled scene'))[:80], 'background': colour(scene.get('background'), '#f1eef9'), 'objects': objects}
