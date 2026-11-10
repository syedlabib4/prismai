import asyncio
import json
import subprocess
from pathlib import Path

import pytest
from fastapi import HTTPException
from content_policy import validate_urls, attachments
import knowledge

BLOCKED = [
    'https://127.0.0.1/admin', 'http://localhost:8000', 'https://10.0.0.1',
    'https://[::1]/', 'https://2130706433/', 'https://user:secret@example.com',
    'javascript:alert(1)', 'data:text/html,hello', 'file:///etc/passwd',
    'https://example.com/download.exe', 'https://bit.ly/hidden',
    'https://xn--pple-43d.com', 'https://example.com/?next=javascript%3Aalert(1)',
    'https://169.254.169.254/latest/meta-data', 'https://example.com/tool.sh',
]
ALLOWED = ['https://example.com/path?q=hello', 'https://docs.python.org/3/',
           'See https://github.com/openai and https://example.org/report.pdf',
           'https://example.com/images/photo.png', 'A normal message without links.']

@pytest.mark.parametrize('value', BLOCKED)
def test_suspicious_links_rejected(value):
    with pytest.raises(HTTPException) as error:
        validate_urls(value)
    assert error.value.status_code == 400

@pytest.mark.parametrize('value', ALLOWED)
def test_ordinary_public_links_allowed(value):
    validate_urls(value)

def test_browser_and_server_link_decisions_agree():
    root = Path(__file__).resolve().parents[3]
    code = "const {blockedLink}=require('./dist/url-safety.js');let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',()=>console.log(JSON.stringify(JSON.parse(s).map(blockedLink))));"
    result = subprocess.check_output(['node','-e',code],input=json.dumps(BLOCKED+ALLOWED),text=True,cwd=root)
    assert json.loads(result) == [True]*len(BLOCKED)+[False]*len(ALLOWED)

def test_five_distinct_attachments_allowed():
    assert attachments(['a','b','c','d','e']) == ['a','b','c','d','e']

@pytest.mark.parametrize('value', [['a']*6, ['a','a'], ['a','b','c','d','e','f'], 'a', [None]])
def test_invalid_or_excess_attachments_rejected(value):
    with pytest.raises(HTTPException):
        attachments(value)

def test_document_question_cannot_bypass_limit(monkeypatch):
    async def retrieve(*args):
        raise AssertionError('Retrieval must not run for excess attachments')
    monkeypatch.setattr(knowledge,'retrieve',retrieve)
    with pytest.raises(HTTPException):
        asyncio.run(knowledge.ask(None,'owner',{'question':'Summarise','consent':True,'documents':['a','b','c','d','e','f']}))

@pytest.mark.parametrize('documents', [None, []])
def test_implicit_workspace_search_cannot_bypass_limit(documents):
    with pytest.raises(HTTPException):
        asyncio.run(knowledge.ask(None,'owner',{'question':'Summarise','consent':True,'documents':documents}))
