import asyncio
import json
from types import SimpleNamespace

import httpx
import pytest
import main
import providers


def test_sse_chunks_arrive_before_completion_and_capture_usage():
    async def run():
        chunks = []
        async def delta(value):
            chunks.append(value)
        transport = httpx.MockTransport(lambda request: httpx.Response(200, text='data: {"choices":[{"delta":{"content":"Hello "}}]}\n\ndata: {"choices":[{"delta":{"content":"world"}}],"usage":{"total_tokens":4}}\n\ndata: [DONE]\n\n'))
        async with httpx.AsyncClient(transport=transport) as client:
            response = await providers.completion(client, 'https://example.test/chat/completions', {}, {}, delta)
        assert chunks == ['Hello ', 'world']
        assert response.json()['choices'][0]['message']['content'] == 'Hello world'
        assert response.json()['usage']['total_tokens'] == 4
    asyncio.run(run())


@pytest.mark.parametrize('status, expected', [(503, 2), (401, 1), (429, 1)])
def test_retries_only_transient_server_rejections(status, expected):
    async def run():
        attempts = []
        def handler(request):
            attempts.append(request)
            return httpx.Response(status, json={})
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            result = await providers.completion(client, 'https://example.test/chat', {}, {})
        assert result.status_code == status
        assert len(attempts) == expected
    asyncio.run(run())


def test_google_stream_uses_native_sse_endpoint():
    async def run():
        seen, chunks = [], []
        def handler(request):
            seen.append(str(request.url))
            return httpx.Response(200, text='data: {"candidates":[{"content":{"parts":[{"text":"Hi"}]}}]}\n\n')
        async def delta(value):
            chunks.append(value)
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            result = await providers.completion(client, 'https://example.test/model:generateContent', {}, {}, delta, google=True)
        assert seen == ['https://example.test/model:streamGenerateContent?alt=sse']
        assert chunks == ['Hi']
        assert result.json()['candidates'][0]['content']['parts'][0]['text'] == 'Hi'
    asyncio.run(run())


def test_api_stream_orders_delta_before_saved_result(monkeypatch):
    async def body(request):
        return {'messages': []}
    async def response(request, context, data=None, on_delta=None):
        await on_delta('First')
        return {'ok': True, 'text': 'First', 'saved': True}
    monkeypatch.setattr(main, 'body', body)
    monkeypatch.setattr(main, 'chat_response', response)
    async def run():
        result = await main.chat_stream(None, (None, 'owner'))
        events = [json.loads(value) async for value in result.body_iterator]
        assert [e['type'] for e in events] == ['delta', 'done']
        assert events[-1]['answer']['saved']
    asyncio.run(run())


def test_stream_disconnect_cancels_provider_task(monkeypatch):
    cancelled = []
    async def body(request):
        return {}
    async def response(request, context, data=None, on_delta=None):
        try:
            await on_delta('Started')
            await asyncio.sleep(60)
        finally:
            cancelled.append(True)
    monkeypatch.setattr(main, 'body', body)
    monkeypatch.setattr(main, 'chat_response', response)
    async def run():
        result = await main.chat_stream(None, (None, 'owner'))
        assert json.loads(await anext(result.body_iterator))['type'] == 'delta'
        await result.body_iterator.aclose()
        assert cancelled == [True]
    asyncio.run(run())
