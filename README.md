# PrismAI

Live app: https://prismai-studio.vercel.app

PrismAI is a deployed multi-model workspace implementing the main interactive modules from the FYP proposal. The main application uses a JavaScript frontend and Node.js API on Vercel, with MongoDB Atlas persistence. The proposal's React/Next.js and FastAPI main-stack migration has not been performed.

## Implemented

- Guest workspaces and email/password accounts with cross-device access, salted scrypt hashes, session rotation, and scoped data.
- 15+ live-catalog model choices across five providers, side-by-side batched comparison, measured routing, latency/token statistics, and known price estimates. Availability and quotas vary; Mistral previously returned 429.
- Claim extraction and source-supported review, exact-quote checks, deterministic arithmetic verification, and disagreement review. Evidence coverage is explicitly not calibrated truth confidence.
- Text/Markdown/PDF extraction, approved semantic embeddings, hybrid retrieval, and document Q&A with traceable excerpts and citation numbers. No OCR.
- Browser-local CSV analysis, bar/line/pie charts, descriptive statistics, AI commentary on aggregates, chart PNG, CSV and HTML report exports, and browser PDF printing.
- English/Urdu/Roman Urdu typed commands and browser speech commands for charts and objects. Speech recognition depends on the browser and needs real microphone/language QA.
- Real Three.js geometry, multiple objects, transforms, animations, validated AI scene generation, scene save/load/import/export, and WebXR entry on supported devices. No physical headset testing has been completed.
- Metadata-only audit history and masking of common personal-data patterns, labelled secrets, API key patterns and Luhn-valid payment numbers.
- Pilot single/fixed/adaptive evaluation, operational metrics, result export, SUS form and scoring, unit tests and GitHub CI.
- A separate FastAPI/Docker Linux desktop gateway implementation under `infrastructure/os-gateway`. It is not hosted or runtime-validated yet.

## Run locally

Use Node 24. Run `npm ci --ignore-scripts`, copy `.env.example` to `.env`, configure server-only variables, run `node build.cjs`, then `npm start`. Open http://localhost:4173. Never copy credentials into browser assets or GitHub. MongoDB's hosted connection was restored after the Atlas access-list update; `GET /api/health` reports current readiness.

## Limits and unfinished requirements

- Main-stack migration to React/Next.js + FastAPI, or supervisor-approved methodology revision.
- Dedicated Linux container host, domain and gateway configuration before real desktop sessions can launch. Local Docker's Linux engine was not running during implementation.
- A representative independently labelled dataset, held-out comparison study, verification precision/recall, confidence calibration, privacy-leakage tests, performance studies, participant usability evaluation, physical headset tests, final academic report and presentation.
- Email verification, password recovery, application-level document encryption, broader contextual PII/NER, and external security review.

The prototype does not train foundational models. A catalog-listed model is not guaranteed available. Model agreement is not truth. The evaluation pilot does not establish that the adaptive router is more accurate or cheaper.

## Documentation and verification

- `docs/ARCHITECTURE.md`: architecture, endpoints, data boundaries, limits and routing method.
- `docs/EVALUATION.md`: reproducible evaluation plan and known measurement limitations.
- `docs/FYP-STATUS.md`: requirement-by-requirement implementation status and demo checklist.
- `output/proposal-checks.json`: observed temporary-account integration results, not fabricated research data.
- `npm test`: unit tests; `node build.cjs`: public asset build with local Three.js assets and licensing.
- `node --env-file=.env backend/check-proposal.cjs`: current live integration test using the available local bundled browser runtime. Creates and deletes its own account data and makes bounded AI calls. Set `PRISM_TEST_URL` for a different deployment.

The original `backend/check-live.cjs` targets the earlier UI. `.github/workflows/ci.yml` runs the current unit suite and build without live credentials.