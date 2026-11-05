# PrismAI final report working draft

## Abstract
PrismAI is a deployed Next.js/React and Python FastAPI application integrating multi-model inference, bounded adaptive routing, source-based answer review, private document retrieval, analytics, browser voice commands, Three.js/WebXR scenes and isolated Linux desktop sessions. MongoDB stores account-scoped records. Cloudflare FLUX also provides image generation. This draft describes implemented behavior; research superiority, calibrated truth confidence and hardware usability are not established by implementation alone.

## Architecture
```mermaid
flowchart LR
 Browser[React / Next.js] --> API[Python FastAPI]
 API --> DB[(MongoDB)]
 API --> Privacy[PII masking]
 Privacy --> Providers[Groq / OpenRouter / Mistral / Google / Cloudflare]
 API --> Retrieval[Document chunks and embeddings]
 API --> Review[Arithmetic and quoted-evidence review]
 API --> Gateway[Authenticated desktop gateway]
 Gateway --> Linux[Isolated Docker desktops]
 Browser --> WebXR[Three.js / WebXR]
```

## Implementation
Authentication uses private HttpOnly sessions and salted scrypt hashes. API requests are scoped to an owner. Cross-origin writes are rejected. Outgoing document embeddings are masked and require consent. Personal names use contextual cues; this is a bounded heuristic rather than complete entity recognition.

Routing balances task prior, observed completion reliability, latency and known estimated cost. An independently reviewed development-label artifact can contribute smoothed measured accuracy. Models without eligible labels use a neutral accuracy prior. Labelled held-out results are excluded from training.

Knowledge ingestion accepts text-based PDF, DOCX, text and Markdown. DOCX processing bounds compressed and expanded archive sizes and rejects XML entity declarations. Retrieval combines keyword overlap and optional embedding cosine similarity. Citation quotations are validated; exact quotations alone do not establish semantic entailment.

Verification extracts bounded factual claims with an AI reviewer, checks exact reference excerpts, independently checks arithmetic and flags direct conflicts. It reports evidence coverage separately from truth confidence. General logical proof and calibrated truth probability remain unestablished.

Analytics imports CSV, TSV, JSON and XLSX; supports grouping, filtering, paged charts, descriptive statistics and export. Aggregate-only AI commentary does not expose source rows. Voice commands use a defined multilingual grammar and browser-dependent speech recognition. WebXR requires compatible hardware and browser support.

Linux desktops run on a separate authenticated Docker gateway. Laptop hosting requires an active tunnel and remains temporary. Sessions have bounded duration and resources; container isolation does not replace a hardened host for untrusted public execution.

## Evaluation method
Follow FINAL-ACCEPTANCE.md. Freeze task categories, reviewer rubrics, model IDs and development/held-out splits. Compare single-model, fixed multi-model and adaptive strategies using identical cases. Report accuracy, verification precision/recall, cost coverage, latency median/p95 and failure rate. Collect consented real SUS responses. Do not train routing or calibrators on the held-out set.

## Results currently available
The API regression suite passes 19 tests, including existing password compatibility, arithmetic safety, origin rejection, image routing, DOCX extraction, malformed DOCX rejection, contextual masking and reviewed-label split isolation. The optimized Next.js build passes. A real Cloudflare image call generated a JPEG. These establish bounded engineering checks, not representative research effectiveness.

## Results still required
Representative labelled benchmark results; confidence calibration; independent privacy/security and Linux isolation/load validation; physical headset tests; real microphone/accent trials; participant usability outcomes. Insert actual observations, sample sizes, raw result links and limitations when performed. No participant or hardware outcome has been fabricated.

## Submission preparation
Adapt this draft to the university report format, add literature review and verified references, requirements traceability, data design, algorithm pseudocode, observed evaluation tables and supervisor feedback. Record a demo showing a cited document answer, model comparison, arithmetic error detection, dataset charts, multilingual scene edit, generated image and Linux terminal task. Permanent VPS hosting remains deferred by the user.
