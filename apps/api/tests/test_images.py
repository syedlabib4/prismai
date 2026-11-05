import asyncio
import httpx
import pytest
from fastapi import HTTPException
import images

@pytest.mark.parametrize('prompt,expected', [
    ('create a sun image', True), ('generate an image of the sun', True),
    ('draw a sunset', True), ('suraj ki tasveer banao', True),
    ('How do I generate an image?', False), ('What color is the sun?', False),
    ('write code to create an image', False),
])
def test_image_routing(prompt, expected):
    assert images.image_intent(prompt) is expected

def test_image_permission_error_is_actionable(monkeypatch):
    monkeypatch.setenv('CLOUDFLARE_ACCOUNT_ID', 'test')
    monkeypatch.setenv('CLOUDFLARE_API_TOKEN', 'private-test-token')
    class Client:
        def __init__(self, **kwargs): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def post(self, *args, **kwargs): return httpx.Response(403)
    monkeypatch.setattr(images.httpx, 'AsyncClient', Client)
    with pytest.raises(HTTPException) as error:
        asyncio.run(images.generate('A golden sun'))
    assert error.value.status_code == 503
    assert 'Workers AI permission' in error.value.detail
    assert 'private-test-token' not in error.value.detail
