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
