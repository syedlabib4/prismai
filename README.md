# PrismAI

Live app: https://prismai-studio.vercel.app

PrismAI implements the main interactive FYP modules using **React 19 + Next.js 16** for the frontend and **Python FastAPI** for the main API, with MongoDB Atlas persistence. Vercel Services (beta) composes both runtimes under the existing address. See [stack migration and setup](docs/STACK-MIGRATION.md) for current run commands, compatibility and verification.

## Implemented

- Guest workspaces and email/password accounts with cross-device access, salted scrypt hashes, session rotation, and scoped data.
- 15+ live-catalog model choices across five providers, side-by-side batched comparison, measured routing, latency/token statistics, and known price estimates. Availability and quotas vary; Mistral previously returned 429.
- Claim extraction and source-supported review, exact-quote checks, deterministic arithmetic verification, and disagreement review. Evidence coverage is explicitly not calibrated truth confidence.
- Text/Markdown/PDF extraction, approved semantic embeddings, hybrid retrieval, and document Q&A with traceable excerpts and citation numbers. No OCR.
- Browser-local CSV/TSV/JSON/Excel analysis, column typing, grouping, filters, paged charts, descriptive statistics, AI commentary on aggregates, PNG/CSV/HTML exports and browser PDF printing.
- English/Urdu/Roman Urdu typed commands and browser speech commands for charts and objects. Speech recognition depends on the browser and needs real microphone/language QA.
- Real Three.js geometry, multiple objects, transforms, animations, validated AI scene generation, scene save/load/import/export, and WebXR entry on supported devices. No physical headset testing has been completed.
- Metadata-only audit history and masking of common personal-data patterns, labelled secrets, API key patterns and Luhn-valid payment numbers.
- Pilot single/fixed/adaptive evaluation, operational metrics, result export, SUS form and scoring, unit tests and GitHub CI.
- One-click isolated Ubuntu sessions through the authenticated laptop-hosted FastAPI/Docker gateway. Desktop rendering and explicit session cleanup have been tested. Permanent VPS hosting remains deferred.

## Run locally

Use Node 24 and Python 3.12. Run `npm ci --ignore-scripts`, create `.venv`, install `apps/api/requirements.txt`, and configure server-only values in the ignored root `.env`. Run `npm run dev` and open http://127.0.0.1:4183. The helper starts Next.js and FastAPI together. Never copy credentials into browser assets or GitHub. See [setup commands](docs/STACK-MIGRATION.md). `GET /api/health` reports readiness and the backend runtime.

## Limits and unfinished requirements

- Permanent Linux hosting and broader isolation/load validation; the temporary laptop demo is functional.
- A representative independently labelled dataset, held-out comparison study, verification precision/recall, confidence calibration, privacy-leakage tests, performance studies, participant usability evaluation, physical headset tests, final academic report and presentation.
- Email verification, password recovery, application-level document encryption, broader contextual PII/NER, and external security review.

The prototype does not train foundational models. A catalog-listed model is not guaranteed available. Model agreement is not truth. The evaluation pilot does not establish that the adaptive router is more accurate or cheaper.

## Documentation and verification

- `docs/ARCHITECTURE.md`: architecture, endpoints, data boundaries, limits and routing method.
- `docs/EVALUATION.md`: reproducible evaluation plan and known measurement limitations.
- `docs/FYP-STATUS.md`: requirement-by-requirement implementation status and demo checklist.
- `output/proposal-checks.json`: observed temporary-account integration results, not fabricated research data.
- `npm test`: retained pure-helper regressions; `npm run test:api`: Python compatibility/security tests; `npm run build`: Next.js production build.
- `node --env-file=.env scripts/check-migration.cjs`: current browser/API integration checks with temporary account cleanup. Set `PRISM_TEST_URL` for a deployment and `LIVE_AI=1` for bounded real-provider checks. Results are written to `output/stack-migration-checks.json`.

The older `backend/check-live.cjs` and `backend/check-proposal.cjs` target earlier UI selectors. GitHub CI runs the Node and Python tests and Next.js build without live credentials.
