import asyncio
import json
from types import SimpleNamespace
import pytest
from fastapi import HTTPException
import main
import slides
from test_workspace import Collection, set_body

def test_deck_rejects_unbounded_slides():
    with pytest.raises(HTTPException):
        slides.clean_deck({'slides':[{}]*16})

def test_generate_masks_brief_and_rejects_wrong_slide_count(monkeypatch):
    captured=[]
    async def chat(provider,messages,**kwargs):
        captured.append(messages)
        return {'ok':True,'text':json.dumps({'title':'Deck','slides':[{'title':'First','bullets':[]}]})}
    monkeypatch.setattr(slides.providers,'chat',chat)
    with pytest.raises(HTTPException):
        asyncio.run(slides.generate('Contact student@example.com','Students','Professional',3,'adaptive'))
    assert 'student@example.com' not in json.dumps(captured)

def test_save_masks_content_and_scopes_update_to_owner(monkeypatch):
    assets=Collection()
    set_body(monkeypatch,{'id':'deck1','deck':{'title':'Email student@example.com','slides':[{'title':'Hello','bullets':['password: abcDEF12345!']}]}})
    result=asyncio.run(main.save_slides(None,(SimpleNamespace(assets=assets),'account:one')))
    query,update=assets.updates[0]
    assert query=={'_id':'deck1','owner':'account:one','kind':'slides'}
    assert 'student@example.com' not in json.dumps(update, default=str)
    assert result['id']=='deck1'

def test_save_cannot_overwrite_other_owner(monkeypatch):
    set_body(monkeypatch,{'id':'other','deck':{'slides':[{'title':'Test'}]}})
    with pytest.raises(HTTPException) as error:
        asyncio.run(main.save_slides(None,(SimpleNamespace(assets=Collection(matched=0)),'account:two')))
    assert error.value.status_code==404
