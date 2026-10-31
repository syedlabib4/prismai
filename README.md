# PrismAI interactive prototype

Run `node server.cjs` and open http://localhost:4173. No dependencies or API keys are needed.

Implemented: responsive workspace, local conversation history, illustrative model comparison, text/Markdown search with paragraph sources, quoted CSV parsing and chart export, CSS scene controls with JSON export, optional browser speech recognition, and sensitive-pattern masking.

This is a frontend prototype, not the complete production platform. Model answers are explicitly illustrative. Provider APIs, adaptive routing, independent verification, embeddings, authentication, durable document storage, WebXR rendering, and actual isolated Linux provisioning require backend implementation. Uploaded documents remain in page memory; conversations persist in localStorage. Voice recognition may use the browser provider's remote service. Google Fonts is optional and has system fallbacks.
