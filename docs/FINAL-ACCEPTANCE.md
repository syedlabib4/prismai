# Final acceptance and evidence register

## Freeze the supported scope

Record the exact provider/model IDs that successfully answer requests, supported input formats (CSV, TSV, JSON, XLSX; knowledge PDF, DOCX, TXT, MD), supported scene primitives, browser versions and Linux images. Catalog availability alone does not establish inference support. Ubuntu is the active laptop template; Alpine must be downloaded and tested before it is claimed.

## Research protocol

1. Prepare independently reviewed cases covering arithmetic, factual recall with references, coding, document retrieval, contradictory claims, unsupported claims, privacy and multilingual commands. Record question, reference, expected answer, rubric, task type and reviewer. Do not include real personal information.
2. Assign development and held-out splits before running. Use development cases for routing weights and confidence calibration only. Never train on held-out cases.
3. Freeze model versions, prompts, generation settings and single/fixed/adaptive strategies. Run the same cases for each strategy and record failures as failures. Repeat under comparable conditions.
4. Report task-level accuracy with sample sizes and confidence intervals, verification precision/recall, latency median/p95, failure rate, tokens and actual or explicitly estimated cost. Unknown prices remain unknown.
5. Fit confidence calibration only on reviewed development labels. Evaluate Brier score and expected calibration error on untouched held-out labels. Do not interpret evidence coverage as calibrated probability.
6. Populate `apps/api/reviewed-quality.json` only after review. Require reviewer attribution, development split and unique case IDs. Five reviewed cases per provider are the minimum to activate a smoothed accuracy signal, not a claim of research sufficiency.

## Device acceptance tests (results pending until performed)

| Flow | Procedure | Evidence to save |
|---|---|---|
| English/Urdu microphone | At least 10 commands per language across multiple speakers; compare recognized intent to expected action | Consent, browser, accent, transcript, success/error and timing |
| Roman Urdu | Type varied synonyms for charts, colors and transforms; include unsupported commands | Input, expected intent, actual result |
| VR | Enter WebXR on a physical compatible headset; inspect bars/scenes, motion, controller and exit | Device/browser, recording, result and discomfort feedback |
| Linux | Two users launch isolated sessions; create files, inspect network reachability, expire/end and restart host | Container IDs, resource limits, no host access, cleanup evidence |
| Browser/mobile | Sign-in, history, documents, chart import/export, image generation and scene editing | Browser/device matrix and screenshots |

## Security and privacy acceptance

Use synthetic identities, emails, phones, CNICs, payment numbers and secrets. Inspect every outgoing provider path including embeddings, image generation, verification and comparisons. Measure missed and overmasked entities; contextual name heuristics are not complete NER. Test cross-account document/image/scene access, invalid sessions, cross-origin writes, prompt injection in documents, malformed DOCX archives, executable inputs, concurrent requests and quota errors. Record scope and findings. Do not call these checks a penetration test.

## Usability study

Recruit consenting real participants. Give everyone the same chat/comparison, document, analytics, scene and OS tasks. Record task completion, time, errors and optional feedback. Collect ten SUS answers per participant, anonymize results, report participant count and limitations. Do not create participants or responses artificially.

## Submission checklist

- Requirements and traceability matrix linked to proposal pages and implemented routes.
- Architecture, database, sequence and deployment diagrams reflecting Next.js/FastAPI.
- Algorithms and explicit limitations: routing accuracy prior, evidence checks, privacy heuristics, scene grammar and browser-dependent dictation.
- Reproducible evaluation dataset, scripts, raw observations and analysis.
- Functional/integration/security/performance test records.
- Actual SUS and hardware results or clearly identified untested requirements.
- Final academic report, slides, demo recording and supervisor approval.

Permanent VPS hosting remains deferred by the user. Laptop hosting is a temporary demo and requires the laptop, Docker and tunnel to stay running. A tunnel restart requires updating both origins and redeployment.
