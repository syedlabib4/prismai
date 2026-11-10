"""Track live display connections; allow reloads before reclaiming a desktop."""
import asyncio

class SessionPresence:
    def __init__(self, on_idle, grace=20):
        self.on_idle, self.grace = on_idle, grace
        self.connections, self.pending = {}, {}

    def connected(self, sid):
        self.connections[sid] = self.connections.get(sid, 0) + 1
        task = self.pending.pop(sid, None)
        if task:
            task.cancel()

    def disconnected(self, sid):
        self.connections[sid] = max(0, self.connections.get(sid, 0) - 1)
        if not self.connections[sid]:
            self.watch(sid, self.grace)

    def watch(self, sid, delay=90):
        if self.connections.get(sid):
            return
        previous = self.pending.pop(sid, None)
        if previous:
            previous.cancel()
        async def expire():
            try:
                await asyncio.sleep(delay)
                if not self.connections.get(sid):
                    await self.on_idle(sid)
            finally:
                if self.pending.get(sid) is asyncio.current_task():
                    self.pending.pop(sid, None)
                    if not self.connections.get(sid):
                        self.connections.pop(sid, None)
        self.pending[sid] = asyncio.create_task(expire())

    async def close(self):
        tasks = list(self.pending.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
