# Proposal implementation status

Updated 2026-10-31. This matrix distinguishes implemented software from completed FYP research and infrastructure validation.

| Proposal requirement | Implementation | Remaining validation or work |
|---|---|---|
| Web platform, persistence, multi-model interface | Deployed on Vercel; MongoDB; guest and account data | Wider device/browser testing |
| 15+ models | Live-catalog discovery, selection, batched comparison | Not all catalog-listed models are inference-tested; quotas vary |
| Adaptive selection | Explicit weighted task prior, observed completion success, latency and available catalog cost | Representative accuracy labels, held-out tuning/evaluation, billing reconciliation |
| Verification | AI claim extraction, supplied-source review with exact quotes, deterministic arithmetic, conflict analysis | Independent evidence acquisition, labelled precision/recall and calibrated confidence |
| Privacy | Common PII/secret masking, scoped queries, scrypt passwords, private sessions, audit metadata | Contextual NER, leakage study, application encryption, recovery/email verification, external security review |
| Knowledge base | PDF/text/Markdown, approved embeddings, cosine + keyword retrieval, cited Q&A | OCR, large-document scaling, source-entailment evaluation |
| Analytics | CSV, descriptive statistics, three chart types, AI aggregate commentary, image/data/report export | Wider datasets, additional statistical workflows, user testing |
| Voice | Browser dictation and deterministic English/Urdu/Roman Urdu command grammar | Real microphone tests across accents, Urdu/Roman Urdu test corpus |
| 3D | Three.js WebGL scenes, transforms, animation, AI schema generation, persistence | Wider scene types and usability testing |
| VR | WebXR session entry and immersive rendering path | Physical headset tests and immersive interaction evaluation |
| Browser Linux | FastAPI/Docker gateway source, template launcher and integration contract | Dedicated host, HTTPS domain, configuration, actual desktop/isolation tests |
| Research | Three-strategy pilot runner, export, operational metrics, SUS questionnaire | Fixed representative dataset, held-out study, calibration, valid participant study |
| Stack | Main API remains Node; UI remains JavaScript; desktop gateway is FastAPI | React/Next.js + FastAPI main-stack migration or approved proposal revision |
| Deliverables | Source, hosted app, CI, API/architecture/evaluation documentation and actual test records | Final academic report, validated results, slides, demo video and supervisor review |

## Demonstration checklist

1. Create an account, upload an approved source, and log in from another browser to demonstrate account-scoped persistence.
2. In Knowledge base, approve embeddings, upload a small text document, ask a grounded question, and expand citations. Upload a text-based PDF separately to demonstrate page extraction.
3. Compare selected models, inspect measured latency and explicit failures, and review disagreements without treating agreement as proof.
4. In Answer verification, supply a source reference and an answer containing `17 * 23 = 392`; inspect the arithmetic mismatch and evidence coverage limitations.
5. Upload a CSV, switch charts, type `line chart banao`, request aggregate commentary, export a chart/report, and transfer the data to 3D bars.
6. In the 3D studio, add geometry, generate a scene from text, issue `cube ka rang laal karo`, save/load the scene, and use Enter VR on a compatible headset when available.
7. In Research & evaluation, run a labelled case or the five-case smoke pilot. Export observed results. Explain why the small pilot is not a research conclusion.
8. Inspect audit events and the honest unconfigured Linux-host state. Only claim real desktops after the gateway is hosted and tested.
