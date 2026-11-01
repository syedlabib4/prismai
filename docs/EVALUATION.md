# Evaluation plan and reproducibility

## Reproducible added tools

Run `node scripts/prepare-evaluation.cjs` to regenerate version 1 synthetic fixtures. Run `node scripts/run-evaluation.cjs 3` for three real-provider held-out arithmetic cases across the three strategies. This consumes provider quota/credits and does not establish representative quality. Run `node scripts/check-security.cjs` for hosted access/origin checks and `node scripts/check-privacy.cjs` for synthetic masking/leakage fixtures, including deliberately documented contextual-name/address gaps.

Calibration input is a JSON array of `{id, split, score, label}` rows. `split` must be `development` or `heldout`, `score` is an uncalibrated probability-like score in [0,1], and `label` is independently established correctness (0 or 1). Run `node scripts/calibrate.cjs predictions.json`. It fits only on development labels and reports held-out Brier/ECE before and after. It rejects insufficient or overlapping IDs and does not deploy its model automatically. Do not label predictions with the same reviewer whose confidence is being calibrated.

## Available pilot

The Research & evaluation screen runs identical short-answer tasks through a selected single model, a fixed set (Groq + Cloudflare + Google), and the adaptive router. It stores model outputs, failure states, elapsed time, tokens, and known cost estimates. Fixed selection uses normalized majority output with deterministic first-model tie breaking; it does not use the labelled answer to choose an output. The score is normalized exact match, which can mark valid paraphrases as incorrect. The built-in five-case dataset is a software smoke test, not a representative benchmark.

The usability form implements the ten SUS items and conventional alternating-item scoring. Results are individual respondent scores, not percentages and not evidence of general usability without a suitable participant study.

## Required FYP study

1. Freeze a versioned, independently labelled dataset covering factual questions, calculations, retrieval questions, unsupported claims, conflicting outputs, and English/Urdu/Roman Urdu tasks.
2. Split development and held-out evaluation data before tuning routing weights, thresholds, or prompts. Do not score on examples used to tune the router.
3. Define and record model IDs, provider settings, quotas, input/output bounds, and evidence sources. Repeat under comparable conditions; report failures rather than dropping them.
4. Evaluate accuracy, unsupported-claim detection precision/recall, conflict detection, evidence/citation correctness, calibration, cost, latency distribution, failure rate, and privacy leakage. Confidence needs calibration against labelled outcomes; evidence coverage is insufficient.
5. Use human review for paraphrases, ambiguous labels, multilingual commands, and source entailment. Record inter-rater disagreements.
6. Run headset and desktop gateway tests on real infrastructure. Recruit selected test users, collect informed usability feedback, and report sample size and limitations.
7. Export raw records and prepare the final report, result tables, presentation, and demo video from observed results. Do not invent missing experiments or user responses.

## Checks included

`npm test`: database placeholder handling, safe arithmetic, scene schema rejection, retrieval helpers, and salted password hashing.

`node --env-file=.env backend/check-proposal.cjs`: temporary-account browser/API integration checks. Requires the installed local browser runtime path shown in the script, real MongoDB and provider keys, and an isolated test workspace. It creates and removes its own records. It makes bounded live model calls and writes `output/proposal-checks.json` with actual results. This is not a portable CI integration test; CI runs the unit suite and build only.

`backend/check-live.cjs` and the original `check.cjs` predate the advanced UI and are retained as historical checks; their selectors may need updating. The current implementation check is `backend/check-proposal.cjs`.
