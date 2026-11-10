"""Dedicated-host Linux desktop gateway. Not a Vercel Function.

Desktop URLs are time-limited bearer capabilities. Docker access is restricted to
this trusted gateway; never mount the socket into a desktop container.
"""
import asyncio
import base64
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import hashlib
import hmac
import os
import secrets
import sqlite3
import time
import uuid

import docker
import httpx
import websockets
from fastapi import FastAPI, HTTPException, Request, WebSocket
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from session_presence import SessionPresence

TOKEN = os.environ.get("OS_GATEWAY_TOKEN", "")
ORIGIN = os.environ.get("PUBLIC_ORIGIN", "").rstrip("/")
if len(TOKEN) < 32 or TOKEN.startswith("replace-") or not ORIGIN.startswith("https://"):
    raise RuntimeError("Configure a strong OS_GATEWAY_TOKEN and HTTPS PUBLIC_ORIGIN")
IMAGES = {"ubuntu": os.environ.get("UBUNTU_IMAGE", "lscr.io/linuxserver/webtop:ubuntu-xfce"), "alpine": os.environ.get("ALPINE_IMAGE", "lscr.io/linuxserver/webtop:latest")}
LIMIT = min(10, max(1, int(os.environ.get("MAX_SESSIONS", "2"))))
MEMORY_MB = min(8192, max(512, int(os.environ.get("SESSION_MEMORY_MB", "1024"))))
SESSION_MINUTES = min(120, max(10, int(os.environ.get("SESSION_MINUTES", "30"))))
client = docker.from_env()
os.makedirs("/state", exist_ok=True)
state = sqlite3.connect("/state/sessions.sqlite", check_same_thread=False)
state.row_factory = sqlite3.Row
state.execute("CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, owner TEXT, capability_hash TEXT, password TEXT, container TEXT, network TEXT, expires REAL)")
state.commit()
lock = asyncio.Lock()

async def end_disconnected(sid):
    async with lock:
        if presence.connections.get(sid):
            return
        row = state.execute('SELECT * FROM sessions WHERE id = ?', (sid,)).fetchone()
        if row:
            await asyncio.to_thread(remove, row)

presence = SessionPresence(end_disconnected, grace=20)


def remove(row):
    try:
        client.containers.get(row["container"]).remove(force=True, v=True)
    except docker.errors.NotFound:
        pass
    try:
        network = client.networks.get(row["network"])
        try:
            network.disconnect(os.environ.get("GATEWAY_CONTAINER", "prism-os-gateway"), force=True)
        except docker.errors.APIError:
            pass
        network.remove()
    except docker.errors.NotFound:
        pass
    state.execute("DELETE FROM sessions WHERE id = ?", (row["id"],))
    state.commit()


def cleanup():
    for row in state.execute("SELECT * FROM sessions WHERE expires <= ?", (time.time(),)).fetchall():
        remove(row)


async def reaper():
    while True:
        async with lock:
            try:
                await asyncio.to_thread(cleanup)
            except docker.errors.APIError:
                pass
        await asyncio.sleep(30)


@asynccontextmanager
async def lifespan(app):
    for row in state.execute("SELECT * FROM sessions WHERE expires > ?", (time.time(),)).fetchall():
        presence.watch(row['id'], delay=90)
        try:
            client.networks.get(row["network"]).connect(os.environ.get("GATEWAY_CONTAINER", "prism-os-gateway"))
        except docker.errors.APIError:
            pass
    task = asyncio.create_task(reaper())
    yield
    task.cancel()
    await presence.close()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)


@app.get("/status")
async def status(request: Request):
    if not hmac.compare_digest(request.headers.get("authorization", ""), "Bearer " + TOKEN):
        raise HTTPException(401, "Unauthorized")
    async with lock:
        await asyncio.to_thread(cleanup)
        available = []
        for template, image in IMAGES.items():
            try:
                await asyncio.to_thread(client.images.get, image)
                available.append(template)
            except docker.errors.ImageNotFound:
                pass
        result = {"templates": available, "capacity": LIMIT, "active": state.execute("SELECT COUNT(*) FROM sessions").fetchone()[0], "memoryMB": MEMORY_MB, "cpus": 1, "sessionMinutes": SESSION_MINUTES, "disconnectGraceSeconds": 20}
        owner = request.query_params.get('owner')
        if owner:
            result['ownSessionActive'] = bool(state.execute('SELECT 1 FROM sessions WHERE owner = ? AND expires > ?', (owner,time.time())).fetchone())
        return result


class Launch(BaseModel):
    owner: str = Field(min_length=16, max_length=100, pattern=r"^[a-zA-Z0-9:-]+$")
    template: str


@app.post("/sessions/stop")
async def stop(data: Launch, request: Request):
    if not hmac.compare_digest(request.headers.get("authorization", ""), "Bearer " + TOKEN):
        raise HTTPException(401, "Unauthorized")
    async with lock:
        row = state.execute("SELECT * FROM sessions WHERE owner = ?", (data.owner,)).fetchone()
        if row:
            await asyncio.to_thread(remove, row)
    return {"ok": True}


@app.post("/sessions")
async def launch(data: Launch, request: Request):
    supplied = request.headers.get("authorization", "")
    if not hmac.compare_digest(supplied, "Bearer " + TOKEN):
        raise HTTPException(401, "Unauthorized")
    if data.template not in IMAGES:
        raise HTTPException(400, "Unsupported template")
    async with lock:
        await asyncio.to_thread(cleanup)
        if state.execute("SELECT 1 FROM sessions WHERE owner = ? AND expires > ?", (data.owner, time.time())).fetchone():
            raise HTTPException(409, "An active session already exists for this workspace. Wait for it to expire.")
        if state.execute("SELECT COUNT(*) FROM sessions").fetchone()[0] >= LIMIT:
            raise HTTPException(429, "Desktop capacity reached")
        try:
            await asyncio.to_thread(client.images.get, IMAGES[data.template])
        except docker.errors.ImageNotFound:
            raise HTTPException(503, "Pre-pull the approved desktop image on the host")
        sid = uuid.uuid4().hex
        capability = secrets.token_urlsafe(32)
        password = secrets.token_urlsafe(32)
        prefix = f"/desktop/{sid}/{capability}/"
        network = await asyncio.to_thread(client.networks.create, "prism-" + sid, driver="bridge", internal=True, labels={"prismai.managed": "true"})
        container = None
        try:
            await asyncio.to_thread(network.connect, os.environ.get("GATEWAY_CONTAINER", "prism-os-gateway"))
            container = await asyncio.to_thread(
                client.containers.run, IMAGES[data.template], detach=True, name="prism-desktop-" + sid,
                network=network.name, mem_limit=f"{MEMORY_MB}m", memswap_limit=f"{MEMORY_MB}m", nano_cpus=1_000_000_000,
                pids_limit=512, shm_size="512m", cap_drop=["ALL"],
                log_config=docker.types.LogConfig(type="json-file", config={"max-size": "10m", "max-file": "2"}),
                cap_add=["CHOWN", "SETUID", "SETGID", "DAC_OVERRIDE", "FOWNER", "KILL"],
                security_opt=["no-new-privileges:true"],
                environment={"PUID": "1000", "PGID": "1000", "TZ": "UTC", "SUBFOLDER": prefix, "CUSTOM_USER": "prism", "PASSWORD": password, "TITLE": "PrismAI isolated desktop"},
                labels={"prismai.managed": "true", "prismai.expires": str(time.time() + SESSION_MINUTES * 60)},
            )
            expires = time.time() + SESSION_MINUTES * 60
            state.execute("INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?, ?)", (sid, data.owner, hashlib.sha256(capability.encode()).hexdigest(), password, container.name, network.name, expires))
            state.commit()
        except Exception:
            if container is not None:
                await asyncio.to_thread(container.remove, force=True, v=True)
            try:
                await asyncio.to_thread(network.disconnect, os.environ.get("GATEWAY_CONTAINER", "prism-os-gateway"), force=True)
                await asyncio.to_thread(network.remove)
            except docker.errors.APIError:
                pass
            raise HTTPException(503, "Desktop could not be started")
    # Wait for the web server, without restarting or creating duplicate containers.
    async with httpx.AsyncClient(timeout=2) as http:
        for _ in range(40):
            try:
                response = await http.get(f"http://{container.name}:3000{prefix}", auth=("prism", password))
                if response.status_code < 500:
                    break
            except httpx.HTTPError:
                pass
            await asyncio.sleep(1)
    presence.watch(sid, delay=90)
    return {"url": ORIGIN + prefix, "expiresAt": datetime.fromtimestamp(expires, timezone.utc).isoformat()}


def session(sid, capability):
    row = state.execute("SELECT * FROM sessions WHERE id = ?", (sid,)).fetchone()
    if not row or row["expires"] <= time.time() or not hmac.compare_digest(row["capability_hash"], hashlib.sha256(capability.encode()).hexdigest()):
        raise HTTPException(404, "Session unavailable or expired")
    return row


@app.api_route("/desktop/{sid}/{capability}/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
async def desktop(sid: str, capability: str, path: str, request: Request):
    row = session(sid, capability)
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > 10 * 1024 * 1024:
            raise HTTPException(413, "Desktop request too large")
    target = f"http://{row['container']}:3000/desktop/{sid}/{capability}/{path}"
    if request.url.query:
        target += "?" + request.url.query
    headers = {k: v for k, v in request.headers.items() if k.lower() not in {"host", "authorization", "cookie", "connection", "content-length"}}
    headers["Authorization"] = "Basic " + base64.b64encode(("prism:" + row["password"]).encode()).decode()
    http = httpx.AsyncClient(timeout=60, follow_redirects=False)
    try:
        upstream = await http.send(http.build_request(request.method, target, headers=headers, content=bytes(body)), stream=True)
    except httpx.HTTPError:
        await http.aclose()
        raise HTTPException(502, "Desktop is starting or unavailable")
    response_headers = {k: v for k, v in upstream.headers.items() if k.lower() not in {"connection", "transfer-encoding", "set-cookie"}}
    response_headers.update({"Referrer-Policy": "no-referrer", "Cache-Control": "no-store"})
    async def stream():
        try:
            async for data in upstream.aiter_raw():
                yield data
        finally:
            await upstream.aclose()
            await http.aclose()
    return StreamingResponse(stream(), status_code=upstream.status_code, headers=response_headers)


@app.websocket("/desktop/{sid}/{capability}/{path:path}")
async def desktop_socket(sid: str, capability: str, path: str, socket: WebSocket):
    try:
        row = session(sid, capability)
    except HTTPException:
        await socket.close(code=1008)
        return
    if socket.headers.get("origin") != ORIGIN:
        await socket.close(code=1008)
        return
    target = f"ws://{row['container']}:3000/desktop/{sid}/{capability}/{path}"
    if socket.url.query:
        target += "?" + socket.url.query
    auth = "Basic " + base64.b64encode(("prism:" + row["password"]).encode()).decode()
    protocols = [p.strip() for p in socket.headers.get("sec-websocket-protocol", "").split(",") if p.strip()]
    tracked = False
    try:
        async with websockets.connect(target, additional_headers={"Authorization": auth}, origin=ORIGIN, subprotocols=protocols or None, max_size=8388608) as upstream:
            await socket.accept(subprotocol=upstream.subprotocol)
            presence.connected(sid)
            tracked = True
            async def inbound():
                while time.time() < row["expires"]:
                    message = await socket.receive()
                    if message["type"] == "websocket.disconnect":
                        break
                    await upstream.send(message.get("text") if message.get("text") is not None else message.get("bytes", b""))
            async def outbound():
                async for message in upstream:
                    if time.time() >= row["expires"]:
                        break
                    if isinstance(message, str):
                        await socket.send_text(message)
                    else:
                        await socket.send_bytes(message)
            tasks = [asyncio.create_task(inbound()), asyncio.create_task(outbound())]
            done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for task in pending:
                task.cancel()
            for task in done:
                task.exception()
    except (OSError, websockets.WebSocketException, RuntimeError):
        try:
            await socket.close(code=1011)
        except RuntimeError:
            pass
    finally:
        if tracked:
            presence.disconnected(sid)
