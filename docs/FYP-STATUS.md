# Proposal implementation status

Updated 2026-11-01 after rereading the proposal and reviewing the current code. This matrix distinguishes implemented software from completed FYP research and infrastructure validation. The main stack has been migrated to React/Next.js and Python FastAPI. Ubuntu launches have been validated through the temporary laptop gateway; permanent VPS hosting remains deferred.

| Proposal requirement | Implementation | Remaining validation or work |
|---|---|---|
| Web platform, persistence, multi-model interface | Deployed on Vercel; MongoDB; guest and account data | Wider device/browser testing |
| 15+ models | Live-catalog discovery, selection, batched comparison | Not all catalog-listed models are inference-tested; quotas vary |
| Adaptive selection | Explicit weighted task prior, observed completion success, latency and available catalog cost | Representative accuracy labels, held-out tuning/evaluation, billing reconciliation |
| Verification | AI claim extraction, supplied-source review with exact quotes, deterministic arithmetic, conflict analysis | Independent evidence acquisition, labelled precision/recall and calibrated confidence |
| Privacy | Common PII/secret masking, scoped queries, scrypt passwords, private sessions, audit metadata | Contextual NER, leakage study, application encryption, recovery/email verification, external security review |
| Knowledge base | PDF/text/Markdown, approved embeddings, cosine + keyword retrieval, cited Q&A | OCR, large-document scaling, source-entailment evaluation |
| Analytics | CSV/TSV/JSON/Excel, typed columns, grouping, filters, paged charts, AI aggregate commentary and image/data/report export | Wider datasets, additional statistical workflows, user testing |
| Voice | Browser dictation and deterministic English/Urdu/Roman Urdu command grammar | Real microphone tests across accents, Urdu/Roman Urdu test corpus |
| 3D | Three.js WebGL scenes, transforms, animation, AI schema generation, persistence | Wider scene types and usability testing |
| VR | WebXR session entry and immersive rendering path | Physical headset tests and immersive interaction evaluation |
| Browser Linux | One-click Ubuntu through authenticated laptop gateway/tunnel, desktop stream and explicit cleanup | Permanent host later, additional agreed templates, wider isolation/load tests |
| Research | Three-strategy pilot runner, export, operational metrics, SUS questionnaire | Fixed representative dataset, held-out study, calibration, valid participant study |
| Stack | React/Next.js frontend and Python FastAPI main API; retained MongoDB/session/password compatibility | Keep architecture and deployment checks current |
| Deliverables | Source, hosted app, CI, API/architecture/evaluation documentation and actual test records | Final academic report, validated results, slides, demo video and supervisor review |

## Demonstration checklist

## Additional evidence and tooling

- `evaluation/dataset-v1.json`: 43 synthetic answer fixtures and 20 verification fixtures, with fixed development/held-out splits. These are reproducible development data, not a representative research corpus.
- `scripts/run-evaluation.cjs`: bounded real-provider single/fixed/adaptive evaluation on held-out arithmetic fixtures. Actual results are written to `output/evaluation-report.json`; unknown cost remains unknown.
- `backend/calibration.cjs` and `scripts/calibrate.cjs`: isotonic calibration with held-out Brier score and expected calibration error. Requires independently labelled predictions; not automatically applied to production evidence coverage.
- `output/security-checks.json`: actual hosted checks for unauthenticated access, forged cookies, origin validation, cookie attributes and invalid executable inputs. This is not a full penetration test.

The main-stack migration is implemented. Wider evidence verification, representative empirical evaluation, real voice/headset tests, full privacy/security review, and academic submission deliverables remain open. None are marked complete merely because a UI or script exists.

1. Create an account, upload an approved source, and log in from another browser to demonstrate account-scoped persistence.
2. In Knowledge base, approve embeddings, upload a small text document, ask a grounded question, and expand citations. Upload a text-based PDF separately to demonstrate page extraction.
3. Compare selected models, inspect measured latency and explicit failures, and review disagreements without treating agreement as proof.
4. In Answer verification, supply a source reference and an answer containing `17 * 23 = 392`; inspect the arithmetic mismatch and evidence coverage limitations.
5. Upload a CSV, switch charts, type `line chart banao`, request aggregate commentary, export a chart/report, and transfer the data to 3D bars.
6. In the 3D studio, add geometry, generate a scene from text, issue `cube ka rang laal karo`, save/load the scene, and use Enter VR on a compatible headset when available.
7. In Research & evaluation, run a labelled case or the five-case smoke pilot. Export observed results. Explain why the small pilot is not a research conclusion.
8. Launch Ubuntu while the laptop gateway/tunnel is online, verify a terminal task and End session. Permanent hosting and broader isolation/load studies remain future work.

## November 5 completion pass

- Added bounded DOCX ingestion and source indexing (including table paragraphs), with archive expansion/entity rejection.
- Added contextual English/Roman Urdu personal-name masking; broader multilingual NER remains a measured limitation.
- Added reviewed development-accuracy routing input, with duplicate-case exclusion and held-out split rejection. No reviewed dataset is invented; the artifact is deliberately empty until independently labelled.
- Added final acceptance/research/security/device/SUS protocol and academic report working draft.
- Regression evidence: 19 Python tests passed; optimized Next.js build passed.
- Image generation, private history and downloads are deployed using Cloudflare FLUX.

Unfinished requirements remain physical tests, independently labelled representative evaluation, calibrated confidence, broader logical verification, final approved academic artifacts and permanent hosting (deferred). An acceptance checklist is not proof that those studies passed.
