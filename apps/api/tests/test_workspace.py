import asyncio
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
import main

class Collection:
    def __init__(self, found=None, matched=1):
        self.found, self.matched, self.updates, self.inserts = found, matched, [], []
    async def find_one(self, query, *args):
        self.query = query
        return self.found
    async def update_one(self, query, update, **kwargs):
        self.updates.append((query, update))
        return SimpleNamespace(matched_count=self.matched)
    async def count_documents(self, query):
        return 0
    async def insert_one(self, record):
        self.inserts.append(record)

def set_body(monkeypatch, data):
    async def body(request):
        return data
    monkeypatch.setattr(main, "body", body)

def test_rename_is_owner_scoped_and_masked(monkeypatch):
    conversations = Collection()
    set_body(monkeypatch, {"title": "Contact student@example.com"})
    result = asyncio.run(main.rename_conversation("chat-1", None, (SimpleNamespace(conversations=conversations), "account:one")))
    query, update = conversations.updates[0]
    assert query == {"id": "chat-1", "owner": "account:one"}
    assert "student@example.com" not in result["title"]
    assert update["$set"]["title"] == result["title"]

def test_cannot_rename_another_owners_conversation(monkeypatch):
    set_body(monkeypatch, {"title": "New title"})
    with pytest.raises(HTTPException) as error:
        asyncio.run(main.rename_conversation("chat-1", None, (SimpleNamespace(conversations=Collection(matched=0)), "account:two")))
    assert error.value.status_code == 404

def test_followup_save_does_not_overwrite_a_custom_title(monkeypatch):
    conversations = Collection(found={"_id": "existing"})
    db = SimpleNamespace(conversations=conversations, audit=Collection())
    set_body(monkeypatch, {"conversationId": "11111111-1111-4111-8111-111111111111", "messages": [{"role": "user", "text": "Original question"}, {"role": "assistant", "text": "First answer"}, {"role": "user", "text": "Follow up"}]})
    async def limit(*args, **kwargs):
        pass
    async def chat(*args, **kwargs):
        return {"ok": True, "text": "Answer", "provider": "test", "model": "test"}
    monkeypatch.setattr(main, "limit", limit)
    monkeypatch.setattr(main.providers, "chat", chat)
    asyncio.run(main.chat(None, (db, "account:one")))
    query, update = conversations.updates[0]
    assert "title" not in update["$set"]
    assert "title" in update["$setOnInsert"]
    assert query["owner"] == "account:one"

def test_project_cannot_reference_another_owners_asset(monkeypatch):
    documents = Collection(found=None)
    projects = Collection()
    set_body(monkeypatch, {"kind": "document", "id": "other-document"})
    db = SimpleNamespace(projects=projects, documents=documents, images=Collection(), assets=Collection())
    with pytest.raises(HTTPException) as error:
        asyncio.run(main.add_project_item("project-1", None, (db, "account:one")))
    assert error.value.status_code == 404
    assert documents.query["owner"] == "account:one"
    assert projects.updates == []

def test_website_generation_redacts_brief_and_saves_private_asset(monkeypatch):
    assets, captured = Collection(), []
    set_body(monkeypatch, {"prompt": "Portfolio for student@example.com"})
    async def limit(*args, **kwargs):
        pass
    async def chat(provider, messages, **kwargs):
        captured.append((messages, kwargs))
        return {"ok": True, "text": "<html><body><main>Portfolio</main></body></html>"}
    monkeypatch.setattr(main, "limit", limit)
    monkeypatch.setattr(main.providers, "chat", chat)
    result = asyncio.run(main.generate_website(None, (SimpleNamespace(assets=assets), "account:one")))
    assert result.status_code == 201
    assert assets.inserts[0]["owner"] == "account:one"
    assert "owner" not in json.loads(result.body)["asset"]
    assert "student@example.com" not in json.dumps(captured)
    assert captured[0][1]["max_tokens"] == 5000
