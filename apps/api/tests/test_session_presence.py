import asyncio
import importlib.util
from pathlib import Path

path = Path(__file__).resolve().parents[3] / 'infrastructure/os-gateway/session_presence.py'
spec = importlib.util.spec_from_file_location('session_presence', path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

def test_last_connection_closing_ends_session():
    async def run():
        ended=[]
        async def end(sid):ended.append(sid)
        tracker=module.SessionPresence(end,grace=.02)
        tracker.connected('one');tracker.connected('one')
        tracker.disconnected('one');await asyncio.sleep(.04)
        assert ended==[]
        tracker.disconnected('one');await asyncio.sleep(.04)
        assert ended==['one']
        await tracker.close()
    asyncio.run(run())

def test_refresh_cancels_pending_termination():
    async def run():
        ended=[]
        async def end(sid):ended.append(sid)
        tracker=module.SessionPresence(end,grace=.04)
        tracker.connected('one');tracker.disconnected('one')
        await asyncio.sleep(.01);tracker.connected('one');await asyncio.sleep(.06)
        assert ended==[]
        await tracker.close()
    asyncio.run(run())

def test_never_opened_desktop_is_reclaimed():
    async def run():
        ended=[]
        async def end(sid):ended.append(sid)
        tracker=module.SessionPresence(end)
        tracker.watch('one',delay=.02);await asyncio.sleep(.04)
        assert ended==['one']
        await tracker.close()
    asyncio.run(run())
