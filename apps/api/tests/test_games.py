import asyncio
from types import SimpleNamespace
import pytest
from fastapi import HTTPException
import main
import games
from test_workspace import Collection, set_body

HTML = '<!doctype html><html><body><canvas></canvas><script>let score=0;</script></body></html>'

def test_generation_masks_prompt_and_rejects_truncated_code(monkeypatch):
    received=[]
    async def chat(provider,messages,**kw):
        received.extend(messages)
        return {'ok':True,'text':'<html><script>','model':'test'}
    monkeypatch.setattr(games.providers,'chat',chat)
    with pytest.raises(HTTPException):
        asyncio.run(games.generate('Email student@example.com'))
    assert 'student@example.com' not in str(received)

def test_game_cannot_edit_another_account(monkeypatch):
    assets=Collection()
    set_body(monkeypatch,{'id':'other','prompt':'Make it blue'})
    with pytest.raises(HTTPException) as e:
        asyncio.run(main.generate_game(None,(SimpleNamespace(assets=assets),'owner-one')))
    assert e.value.status_code==404
    assert assets.query=={'_id':'other','owner':'owner-one','kind':'game'}

def test_update_keeps_bounded_versions(monkeypatch):
    assets=Collection(found={'_id':'mine','owner':'one','kind':'game','name':'Snake','html':HTML,'createdAt':'today','versions':[{'html':HTML}]*5})
    set_body(monkeypatch,{'id':'mine','prompt':'Make it blue'})
    async def no_limit(*a,**kw):pass
    async def generate(*a,**kw):return HTML,'test'
    monkeypatch.setattr(main,'limit',no_limit)
    monkeypatch.setattr(games,'generate',generate)
    asyncio.run(main.generate_game(None,(SimpleNamespace(assets=assets),'one')))
    query,update=assets.updates[0]
    assert query['owner']=='one'
    assert len(update['$set']['versions'])==5

def test_undo_is_owner_scoped_and_persisted():
    assets=Collection(found={'_id':'mine','name':'Snake','kind':'game','owner':'one','html':'new','versions':[{'html':HTML,'model':'test'}]})
    asyncio.run(main.undo_game('mine',(SimpleNamespace(assets=assets),'one')))
    query,update=assets.updates[0]
    assert query=={'_id':'mine','owner':'one','kind':'game'}
    assert update['$set']['html']==HTML and update['$set']['versions']==[]

def test_explicit_model_reviews_code_and_rejects_wrong_game(monkeypatch):
    calls=[]
    async def chat(provider,messages,**kw):
        calls.append((provider,messages))
        return {'ok':True,'text':HTML.replace('<body>','<head><title>Pong</title></head><body>'),'model':'test'}
    monkeypatch.setattr(games.providers,'chat',chat)
    with pytest.raises(HTTPException) as e:
        asyncio.run(games.generate('Create Snake','groq'))
    assert e.value.status_code==502 and 'different game' in str(e.value.detail)
    assert len(calls)==2 and all(c[0]=='groq' for c in calls)
    assert 'Review and repair' in calls[1][1][0]['content']

def test_auto_prefers_primary_reasoning_model(monkeypatch):
    calls=[]
    async def catalog():return [{'id':'groq','configured':True},{'id':'google','configured':True}]
    async def chat(provider,messages,**kw):
        calls.append(provider)
        return {'ok':True,'text':HTML.replace('<body>','<head><title>Pong</title></head><body>'),'model':'primary'}
    monkeypatch.setattr(games.providers,'model_catalog',catalog)
    monkeypatch.setattr(games.providers,'chat',chat)
    _,model=asyncio.run(games.generate('Create Pong'))
    assert model=='primary' and calls==['groq','groq']

def test_create_never_reuses_previous_id(monkeypatch):
    assets=Collection()
    set_body(monkeypatch,{'id':'previous-game','operation':'create','prompt':'Create Pong'})
    async def no_limit(*a,**kw):pass
    async def generate(*a,**kw):
        assert a[2] is None
        return HTML.replace('<body>','<head><title>Pong</title></head><body>'),'test'
    monkeypatch.setattr(main,'limit',no_limit)
    monkeypatch.setattr(games,'generate',generate)
    asyncio.run(main.generate_game(None,(SimpleNamespace(assets=assets),'one')))
    query,update=assets.updates[0]
    assert query['_id']!='previous-game'
    assert update['$set']['name']=='Pong'

def test_revision_requires_saved_game(monkeypatch):
    set_body(monkeypatch,{'operation':'revise','prompt':'Change colour'})
    with pytest.raises(HTTPException) as e:
        asyncio.run(main.generate_game(None,(SimpleNamespace(assets=Collection()),'one')))
    assert e.value.status_code==400
