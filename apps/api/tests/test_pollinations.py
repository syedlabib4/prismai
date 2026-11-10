import asyncio
import httpx
import pytest
from fastapi import HTTPException
import images


@pytest.mark.parametrize('paid,status,expected', [(True, 200, 400), (False, 402, 429), (False, 200, None)])
def test_quest_model_guard_and_generation(monkeypatch, paid, status, expected):
    monkeypatch.setenv('POLLINATIONS_API_KEY', 'test-only')
    calls = []
    def handle(request):
        calls.append(request)
        assert request.headers['authorization'] == 'Bearer test-only'
        if request.url.path.endswith('/models'):
            return httpx.Response(200, json=[{'name': 'tongyi-mai/z-image-turbo', 'paid_only': paid}])
        return httpx.Response(status, content=b'\xff\xd8\xffimage')
    original = httpx.AsyncClient
    monkeypatch.setattr(images.httpx, 'AsyncClient', lambda **kw: original(transport=httpx.MockTransport(handle)))
    if expected:
        with pytest.raises(HTTPException) as error:
            asyncio.run(images.generate('A blue boat', 'pollinations-zimage'))
        assert error.value.status_code == expected
    else:
        raw, mime = asyncio.run(images.generate('A blue boat', 'pollinations-zimage'))
        assert mime == 'image/jpeg' and raw.startswith(b'\xff\xd8\xff')
    if paid:
        assert len(calls) == 1
