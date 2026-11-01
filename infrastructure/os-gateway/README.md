# Linux desktop gateway: separate host required

This FastAPI/Docker service provisions Ubuntu XFCE and Alpine XFCE desktop containers. It is deployment source, **not a claim that desktop sessions have been deployed or tested on a Linux host**. Vercel runs the main application; desktop containers require a dedicated Linux VM with Docker, a domain, and ports 80/443.

1. Allocate a dedicated Linux host with at least 2 vCPU and 6 GB RAM for two desktops. Keep unrelated workloads and credentials off this host.
2. Point a desktop hostname at it. Copy `.env.example` to `.env` and set `DESKTOP_HOST` and a cryptographically random `OS_GATEWAY_TOKEN` of at least 32 characters. Never commit this file.
3. Pre-pull approved images: `docker pull lscr.io/linuxserver/webtop:ubuntu-xfce` and `docker pull lscr.io/linuxserver/webtop:latest` (the documented Alpine XFCE tag). For a production installation, pin the resulting image digests in `gateway.py` after validation.
4. Run `docker compose up --build -d`. Caddy obtains HTTPS certificates. The gateway API itself has no host port exposed.
5. Configure `OS_GATEWAY_URL=https://your-desktop-host` and the same `OS_GATEWAY_TOKEN` as server-only Vercel variables, then redeploy the app.
6. Validate desktop startup, rendering, terminal use, browser WebSocket behavior, expiration, host restart, cross-session network isolation, and resource limits before enabling it for friends.

Each session has its own internal Docker network, 2 GB RAM limit, one CPU, PID limit, no host mounts, no published desktop ports, and a one-hour expiry. The gateway's capability URL grants access until expiry. Cookies and original authorization headers are not forwarded to desktops. Containers have no internet access by default. Desktop files are ephemeral. The Docker socket is mounted only in the trusted gateway, and makes that service highly privileged; it must be protected and patched. Disk quotas and hostile-code VM isolation need host-level configuration before public untrusted use.

References: [LinuxServer webtop](https://docs.linuxserver.io/images/docker-webtop/), [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/).

## Temporary Windows laptop demo

The laptop configuration uses Docker Desktop's Linux engine and a Cloudflare Quick Tunnel. It does not require opening router ports or purchasing hosting. It supports two concurrent isolated one-hour sessions. Only images already downloaded on the host are enabled in PrismAI. The current demo has Ubuntu XFCE; Alpine stays disabled until its image is available.

Keep Docker Desktop, `prism-os-gateway`, and `prism-os-tunnel` running, and keep the laptop awake and online. The manually launched `prism-linux-demo` container is separate from friend sessions. Friends use **OS environments → Launch desktop** at the public PrismAI site; the desktop opens in a new tab. **End session** destroys that workspace and its temporary files. Internet access inside desktops is disabled.

Local gateway settings live in the ignored `.env.laptop` file. Never commit or share this file. `OS_GATEWAY_URL` and the matching `OS_GATEWAY_TOKEN` must also be server-only production environment variables in Vercel. The quick tunnel address can change when the tunnel process restarts; update both `PUBLIC_ORIGIN` in `.env.laptop` and `OS_GATEWAY_URL` in Vercel, then recreate the gateway and redeploy the app. [Quick Tunnels are temporary development endpoints](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

To stop external demo access without affecting the manual local desktop:

```powershell
docker stop prism-os-tunnel
```

To rebuild or restart the gateway with the existing private configuration, run from the repository root:

```powershell
docker compose -f infrastructure/os-gateway/compose.laptop.yaml up --build -d
```

Stopping the gateway does not immediately delete existing desktop containers. End active sessions from PrismAI first; expired desktops are removed when the gateway is running. Container isolation is appropriate for this trusted friend demo; use a hardened dedicated host for broader public use.
