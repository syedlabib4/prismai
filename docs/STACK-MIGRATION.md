# React / Next.js and FastAPI migration

## Runtime ownership

- `apps/web/app`: Next.js App Router layout, metadata, server-rendered page shell and hydration.
- `apps/web/components`: React state, forms, accounts, chat/comparison, knowledge base, analytics, Three.js controls, voice, privacy, evaluation and Linux launcher.
- `apps/api/main.py`: all production application endpoints implemented in Python FastAPI. `/api/docs` and `/api/openapi.json` expose the contract. Responses carry `X-PrismAI-Backend: FastAPI`.
- `apps/api/core.py`: async MongoDB access, owner-scoped sessions, password hashing, rate limits, audit metadata, masking, arithmetic and scene validation.
- `apps/api/providers.py`, `knowledge.py`, `review.py`: Python provider adapters, bounded weighted routing, PDF extraction, approved embeddings, hybrid retrieval, citations and evidence checks.
- `infrastructure/os-gateway`: separate authenticated FastAPI/Docker Linux host. The Vercel migration does not move desktop containers to Vercel.

`vercel.json` uses Vercel Services (beta): `/api/*` reaches the Python service and other requests reach Next.js. The retained `backend` and `dist` directories provide historical implementation, regression fixtures, styles and pure chart/data/scene helpers. The migrated app does not invoke the Node API or load the old DOM application.

## Saved-data compatibility

Collection names, string IDs, ownership fields, existing session-cookie hashes, document chunks, model metrics and scrypt hashes are retained. Deployment does not rewrite existing records. Python scrypt uses `N=131072, r=8, p=1`, 64-byte keys, and the original ASCII hexadecimal salt representation. A test compares the resulting hash directly with Node's `crypto.scryptSync`.

Same-origin write checks, HttpOnly/SameSite cookies, server-only provider credentials, bounded model fan-out, data scoping and aggregate-only analytics commentary remain in place. Markdown is sanitized in the React renderer. PDF extraction now uses Python `pypdf`, with the same limits: text-based PDFs up to 1 MB and 25 pages, 64 indexed chunks per document; no OCR.

## Local setup

Use Node 24 and Python 3.12. Configure the ignored root `.env` using `.env.example`.

```powershell
npm ci --ignore-scripts
uv venv .venv --python 3.12
uv pip install --python .venv/Scripts/python.exe -r apps/api/requirements.txt
npm run dev
```

On Linux, install into `.venv/bin/python`. Open http://127.0.0.1:4183; the API runs on port 8002. Override `PORT` and `API_PORT` if needed. Next.js proxies local `/api` requests to FastAPI; production service routing performs that function on Vercel. The dev helper reads an existing ignored `.env.laptop` only for the Python process. Frontend code never receives gateway credentials.

`npm run build` prepares shared styles/assets and compiles Next.js. `npm run dev:legacy` is retained only for rollback comparison; it is not the production stack.

## Checks

- `npm test`: retained pure-helper/legacy unit regressions.
- `npm run test:api`: Python hashing compatibility, masking, safe arithmetic, scene bounds, API schema and origin rejection.
- `npm run build`: optimized Next.js production build.
- `node --env-file=.env scripts/check-migration.cjs`: browser → FastAPI → MongoDB checks using a temporary account, then explicit cleanup. Requires installed Edge and the `playwright-core` dev dependency. Set `PRISM_TEST_URL` for a deployment, `LIVE_AI=1` for bounded provider checks. Evidence goes to `output/stack-migration-checks.json`.
- GitHub CI installs Python 3.12 and Node 24, runs both test suites and builds without live secrets.

This migration does not establish research accuracy, calibrate truth confidence, provide OCR/email recovery, or substitute for a physical VR/headset, voice-accent, isolation/load or participant study.
