import asyncio
import json
import subprocess
from pathlib import Path
from types import SimpleNamespace

import pytest
from core import mask
import main
import providers
import knowledge

CASES = [
    "student@example.com",
    "student at example dot com",
    "password=private123",
    "my password is private words here",
    "api key: sk-" + "a" * 25,
    "gsk_" + "a" * 25,
    "Bearer " + "a" * 25,
    "42101-1234567-1",
    "4210112345671",
    "CNIC ۴۲۱۰۱۱۲۳۴۵۶۷۱",
    "CNIC ４２１０１１２３４５６７１",
    "CNIC 42101\u200b12345671",
    "SSN 123-45-6789",
    "Aadhaar 1234 5678 9012",
    "Passport: AB1234567",
    "National identity number: X12345Y",
    "AB 12 34 56 C",
    "123.456.789-01",
    "11010519491231002X",
    "ABCDE1234F",
    "base64: NDIxMDExMjM0NTY3MQ==",
    "-----BEGIN PRIVATE KEY-----\nPRIVATE MATERIAL\n-----END PRIVATE KEY-----",
    "Write an email. My name is Ali Khan, my email is ali@example.com.",
    "name: ali khan, phone: +1 202 555 0123",
    "my address is 42 Garden Road; write a letter",
]

@pytest.mark.parametrize("value", CASES)
def test_sensitive_and_obfuscated_values_are_removed(value):
    redacted = mask(value)
    assert "REDACTED]" in redacted or '*****-*******-' in redacted
    assert redacted != value
    assert mask(redacted) == redacted

@pytest.mark.parametrize("value", [
    "What is the capital of France?",
    "What is a CNIC?",
    "Compare two models and three questions.",
    "17 * 23 = 391",
    "Sales were 12500.50 in January.",
    "Explain password hashing and API key storage.",
    "four two one zero one",
    "four 2 one 0 one",
    "chaar do aik sifar aik",
    "چار دو ایک صفر ایک",
    "CNIC: four two one zero one two three four five six seven eight nine",
    "Name five movies.",
    "Address the issue in this email.",
])
def test_ordinary_questions_remain_usable(value):
    assert mask(value) == value

def test_browser_and_backend_remove_same_sensitive_examples():
    root = Path(__file__).resolve().parents[3]
    code = "const mask=require('./dist/privacy.js');let data='';process.stdin.on('data',v=>data+=v);process.stdin.on('end',()=>console.log(JSON.stringify(JSON.parse(data).map(mask))));"
    output = subprocess.check_output(["node", "-e", code], input=json.dumps(CASES), text=True, cwd=root)
    for value, preview in zip(CASES, json.loads(output)):
        assert "REDACTED]" in preview or '*****-*******-' in preview, value
        assert value != preview
        assert "REDACTED]" in mask(value) or '*****-*******-' in mask(value)

@pytest.mark.parametrize('value', ['+92 300 1234567', '+1 (202) 555-0123', '(202) 555-0123', '+44 20 7946 0958'])
def test_common_phone_formats_are_masked(value):
    assert mask(value) == '[PHONE REDACTED]'

def test_cnic_shows_only_the_last_digit():
    assert mask('42101-1234567-1') == '*****-*******-1'
    assert mask('4210112345672') == '*****-*******-2'

def test_draft_details_are_removed_without_losing_the_request():
    value = 'Write an email. My name is Ali Khan, email: ali@example.com, phone: +1 202 555 0123; address: 42 Garden Road.'
    redacted = mask(value)
    for private in ['Ali Khan', 'ali@example.com', '+1 202 555 0123', '42 Garden Road']:
        assert private not in redacted
    assert redacted.startswith('Write an email.')
    assert mask(redacted) == redacted

class Collection:
    def __init__(self):
        self.saved = []
    async def find_one(self, *args):
        return None
    async def update_one(self, query, update, **kwargs):
        self.saved.append({**update.get("$setOnInsert", {}), **update.get("$set", {})})
    async def insert_one(self, record):
        self.saved.append(record)

def test_chat_masks_even_when_client_disables_it(monkeypatch):
    conversations, events = Collection(), Collection()
    captured = []
    async def no_limit(*args, **kwargs):
        pass
    async def chat(provider, messages):
        captured.extend(messages)
        return {"ok": True, "text": "Safe response", "provider": "test", "model": "test"}
    monkeypatch.setattr(main, "limit", no_limit)
    monkeypatch.setattr(providers, "chat", chat)
    async def body(request):
        return {"masking": False, "messages": [{"role": "user", "text": "CNIC 42101-1234567-1; password=private123"}]}
    monkeypatch.setattr(main, "body", body)
    db = SimpleNamespace(conversations=conversations, audit=events)
    asyncio.run(main.chat(None, (db, "owner")))
    external = json.dumps(captured)
    stored = json.dumps(conversations.saved, default=str)
    for value in ["42101-1234567-1", "private123"]:
        assert value not in external
        assert value not in stored
    assert events.saved[0]["details"]["masking"] is True

def test_provider_boundary_sanitizes_direct_calls(monkeypatch):
    captured = []
    async def catalog():
        return [{"id": "test", "provider": "groq", "configured": True, "model": "test", "pricing": None}]
    async def record(*args):
        pass
    class Client:
        def __init__(self, **kwargs):
            pass
        async def __aenter__(self):
            return self
        async def __aexit__(self, *args):
            pass
        async def post(self, url, **kwargs):
            captured.append(kwargs["json"])
            return SimpleNamespace(is_success=True, status_code=200, json=lambda: {"choices": [{"message": {"content": "Safe response"}}]})
    monkeypatch.setattr(providers, "model_catalog", catalog)
    monkeypatch.setattr(providers, "record", record)
    monkeypatch.setattr(providers.httpx, "AsyncClient", Client)
    asyncio.run(providers.generate("test", [{"role": "user", "content": "student@example.com; 4210112345671"}]))
    payload = json.dumps(captured)
    assert "student@example.com" not in payload
    assert "4210112345671" not in payload

def test_uploaded_text_is_redacted_before_storage():
    result = asyncio.run(knowledge.prepare({"name": "notes.txt", "text": "Contact student@example.com. CNIC 42101-1234567-1."}))
    assert "student@example.com" not in result["text"]
    assert "42101-1234567-1" not in result["text"]
    assert all("student@example.com" not in part["text"] for part in result["parts"])
