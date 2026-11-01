# PrismAI architecture and API

```mermaid
flowchart LR
  Browser[React / Next.js workspace] --> API[Python FastAPI service]
  API --> Auth[Guest or account sessions]
  Auth --> DB[(MongoDB Atlas)]
  API --> Router[Weighted model router]
  Router --> AI[Groq / OpenRouter / Google / Mistral / Cloudflare]
  API --> Retrieval[Scoped retrieval and source excerpts]
  Retrieval --> Embeddings[Cloudflare embeddings]
  Retrieval --> DB
  API --> Review[Claim review and arithmetic validation]
  API --> Gateway[Optional FastAPI desktop gateway]
  Gateway --> Linux[Isolated Docker desktops]
  Browser --> WebGL[Three.js and WebXR]
```

The main UI is implemented as React components in Next.js App Router (`apps/web`). The main API is Python FastAPI (`apps/api`). Vercel Services (beta) routes `/api/*` to Python and other requests to Next.js. Shared pure chart/data helpers and the Three.js engine are reused; legacy DOM rendering and Node API handlers are not used by the migrated app. Existing MongoDB records, cookies and scrypt hashes remain compatible. See `STACK-MIGRATION.md` for setup and verification.

## Identity and records

Guest cookies contain 256-bit random tokens; only token hashes are stored. Accounts use salted scrypt hashes (`N=131072, r=8, p=1`) and rotate sessions on sign-in/registration. Cookies are HttpOnly, SameSite=Strict, and Secure on the deployed host. Registration attaches the active guest's records to the new account. Signing into an existing account does not merge a guest workspace. There is no email verification or password recovery yet.

Data collections: sessions, users, conversations, documents, chunks, audit, limits, model_metrics, scenes, experiments, and surveys. User-owned queries include a server-derived owner. Audit entries contain event metadata rather than prompts, document contents, passwords, or provider credentials. Sessions have a 30-day TTL; audit records have a 90-day TTL. Account data has no automatic deletion deadline in this version.

## API

All writes require same-origin JSON requests. Except provider metadata, health, and account sign-in/registration, APIs require a valid private session. There is no permissive cross-origin API.

| Endpoint | Purpose |
|---|---|
| `GET /api/health`, `GET /api/providers` | Readiness and catalog-listed models |
| `POST /api/session` | Establish guest session |
| `POST /api/auth/register`, `/login`, `/logout`; `GET /api/auth/me` | Accounts |
| `GET, DELETE /api/conversations`; `POST /api/chat` | Chat and history |
| `POST /api/compare`, `/api/disagreements` | Up to five models per batch and conflict review |
| `GET, POST /api/documents`; `DELETE /api/documents/:id` | Text/Markdown/PDF ingestion |
| `POST /api/knowledge/index`, `/api/knowledge/ask` | Approved semantic indexing and cited answers |
| `POST /api/verify`, `/api/calculate` | Reference-supported claim review and arithmetic |
| `GET /api/audit` | Scoped metadata history |
| `POST /api/analytics/insights` | Commentary on computed aggregates only |
| `POST /api/scene/generate`; `GET, POST /api/scenes`; `DELETE /api/scenes/:id` | Schema-validated 3D scenes |
| `GET /api/research`; `POST /api/research/evaluate`, `/api/research/survey` | Operational metrics, pilot experiments and SUS |
| `GET, POST /api/environments` | Optional desktop gateway |

## Model routing and verification

Catalog entries come from the providers' live model APIs, filtered for text generation. Catalog presence is not an inference-availability guarantee. Scores combine a task prior (0.10), beta-smoothed observed completion success (0.45), latency utility (0.25), and available catalog price estimates (0.20). Unknown prices use an explicit neutral prior, not zero cost. Token estimates are rough inputs to routing, not billed costs. Up to two candidates are tried. No model is trained. Factual quality must be evaluated against independently labelled tasks; receiving text is not accuracy.

The reviewer extracts up to eight claims and classifies them against supplied evidence. Supported/contradicted labels require an exact reference quote. Semantic entailment is AI-reviewed and can still be wrong. Evidence coverage is not calibrated probability. Arithmetic uses a restricted AST: numeric constants, bounded operators, and parentheses; no functions, identifiers, assignments, imports, or arbitrary code. Conflict analysis requires exact excerpts from the compared answers and does not use agreement as proof.

## Knowledge and rendering limits

PDFs: 1 MB, first 25 pages, text extraction only; no OCR. Text/Markdown: 2 MB. Up to 20 documents, with 64 overlapping 1,000-character chunks per document indexed. Original approved text is stored; masked text is used for externally generated embeddings. Reindexing preserves existing page/chunk metadata. Retrieval combines cosine similarity and keyword coverage, scoped to the current owner and optional selected source IDs. Q&A exposes source excerpts and validates citation numbers, but does not prove every sentence is entailed.

CSV ingestion is browser-local, up to 10,000 rows and 60 displayed chart points. Statistics include mean, median, range, population standard deviation, and simple outlier counts. AI receives only aggregates, not raw rows. Three.js renders schema-validated geometry; no model-generated JavaScript is executed. WebXR runs the same scene on supported devices; physical headset QA remains required.
