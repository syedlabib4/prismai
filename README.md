# PrismAI interactive prototype

Live deployment: https://prismai-studio.vercel.app

For a friend review, test responsive navigation, CSV upload/chart/export, privacy masking, and 3D scene controls. Chat, model comparison, and saved documents additionally require the hosted MongoDB connection to be healthy. The app displays a connection notice when those features are unavailable. No API keys are required in the browser.

Run `npm install`, copy `.env.example` to `.env` and configure the server-only MongoDB URI, then run `npm start` and open http://localhost:4173. Without database configuration the frontend still works as a local prototype. `GET /api/health` reports database readiness without exposing credentials and returns 503 until a connection can be verified.

The original Sites preview is static and does not execute this Node server. The Vercel deployment supports the API with `api/index.js`; configure the server-only variables listed in `.env.example` through Vercel project settings. `node build.cjs` copies only four explicit public assets, excluding credentials and backend files.

Implemented: responsive workspace, real chat and side-by-side comparison through Groq, OpenRouter, Mistral, Cloudflare Workers AI, and Google adapters; MongoDB conversation and document persistence; exact-term document search with paragraph sources; quoted CSV parsing and export; CSS scene controls; optional browser speech recognition; server-side sensitive-pattern masking.

An HttpOnly, SameSite=Strict browser session scopes database operations. It expires after 30 days. It is not a cross-device user account. Clearing cookies loses access to saved records. Production cookies require HTTPS. Writes require a matching Origin; AI requests have input/output bounds, provider timeouts, zero automatic retries, and a MongoDB-backed per-session limit of 30 requests/hour. Each comparison can call up to five providers. Public production use still needs account-based quotas and abuse controls.

Adaptive routing is an explicit task heuristic with up to one availability fallback, not a learned accuracy/cost optimizer. Model responses are not independently verified. Document search is exact-term retrieval, not embedding-based RAG. Evidence verification, generative 3D, immersive WebXR, Linux provisioning, and full account authentication remain future work.

Connection checks on 2026-10-31: MongoDB connected locally; Groq GPT-OSS, OpenRouter free routing, Cloudflare Llama 3.3, and Google Gemini 3.5 Flash Lite returned live responses. Mistral returned HTTP 429. Provider errors are shown rather than replaced with fabricated answers. Model IDs can be changed with the optional environment overrides.

Hosted connection blocker: Vercel can serve the backend and load all provider configuration, but Atlas connections fail with `MongoNetworkError` / `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` on all replica members. The same credentials and driver connect locally. Node 24, explicit IPv4, longer timeouts, and a certificate-validated TLS 1.2 compatibility check did not resolve it. The user reports Atlas access from anywhere is already enabled. No certificate checks were disabled. Further diagnosis needs Atlas-side connection/network diagnostics or hosting support; do not assume credentials or IP allowlisting are the cause. Chat, comparison and persistence fail closed until MongoDB connectivity is restored.

Validation: `npm test` checks database configuration; `node --env-file=.env backend/smoke.cjs` makes short provider calls. `backend/check-live.cjs` uses the local bundled browser to test real chat, persistence after reload, upload/search/delete, cross-session isolation, unauthenticated access rejection, comparison, and mobile overflow. This live integration check makes real model calls and creates/deletes test records.

Voice recognition may use the browser provider's remote service. Google Fonts is optional and has system fallbacks. Secrets are stored only in ignored `.env` locally or the deployment host's server-side environment settings.
