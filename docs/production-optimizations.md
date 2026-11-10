# Local production optimisation pass

These changes are local; they have not been deployed to Vercel or the Linux host.

1. **Chat delivery:** `/api/chat/stream` forwards real provider deltas as NDJSON. Stop aborts the browser request; a disconnected stream cancels its provider task. Images still arrive as a completed image result. Interrupted responses are not saved as completed answers.
2. **Provider reliability:** retries are bounded to one retry for explicit 502/503/504 rejections. Credentials and quota failures are not retried. Auto tries up to three configured models and never switches after emitting partial text. Provider reads have a 40-second timeout; streaming requests have a 120-second overall deadline.
3. **Isolation:** existing owner filters remain in place. Chat unmount aborts its request and ignores late callbacks. New-chat state is cleared. Document questions require explicit source selection in the UI, and uploads abort on unmount. Saved documents remain available in the owner's Library; clearing a chat does not delete them.
4. **Uploads:** document transfer has byte progress, cancellation, indexing feedback, format/size validation, masked text previews, and existing remove controls. Document lists exclude full extracted text. Dataset parsing stays in the browser with its existing limits.
5. **Loading:** analytics and slide editors now load dynamically with loading feedback. New illustrations are transparent, optimised WebP assets. No new animation library was added.
6. **Security:** existing mandatory masking, origin checks, owner queries, HTTP-only/SameSite cookies, bounded document extraction, and persisted rate limits remain. Added guest-session issuance and document upload limits, privacy-related response headers, request timeouts, and production HSTS. No universal sensitive-identifier detection claim is made.
7. **Linux:** the existing gateway already reaps expired sessions every 30 seconds, serialises launches under a lock, enforces capacity and container CPU/memory limits, and rejects unauthorised status requests. The client now displays remaining minutes and clears expired local links. Gateway infrastructure was not redeployed.
8. **Accessibility:** native modal keyboard containment, visible input labels, progress semantics, status feedback, decorative image alt text, timer semantics, and reduced-motion support are preserved. Browser checks cover keyboard focus and several widths; this is not a certification of WCAG conformance.
9. **Monitoring:** API logs emit request IDs, route templates, status and header latency. Provider completion logs emit success, latency, token usage and estimated cost where available. Existing MongoDB model metrics retain aggregate usage and cost estimates. No prompts, credentials, raw provider payloads, user IDs, or filenames are added to these logs. Header latency is not full stream duration; provider latency measures generation. Costs are estimates and may be unavailable. External alerting/retention services are not provisioned.

## Verification

- `npm run build`
- `.venv/Scripts/python.exe -m pytest apps/api/tests -q`
- `node scripts/check-production-optimizations.cjs`
- Real local provider test: HTTP 200, multiple network chunks, delta events, final saved-history confirmation.

New backend tests cover OpenAI-compatible and native Google SSE parsing, usage preservation, bounded transient retries, event ordering, and disconnect cancellation. Existing suites cover privacy and owner-scoped access. Test credentials are isolated from real environment credentials.

## Live checks

Groq, OpenRouter, Cloudflare, and Google completed a minimal provider request. Mistral returned a quota/rate-limit error. Provider availability remains external to the app; retries cannot replenish quota. Rejected selections cool down for 60 seconds per running API process.

A real document upload was visible to its creating browser session, hidden from a second session, and protected against deletion by that second session. The temporary document was removed by its owner after the check.

Stream completion, rejection, cancellation, timeout, and failure are logged with request IDs and full stream duration, separately from HTTP header latency.

## Deployment follow-up

When deployment is authorised, check streaming through the deployed proxy (buffering and function limits can differ), exercise each configured provider, and inspect production metrics. Load testing and a full independent security/accessibility audit remain separate work.
