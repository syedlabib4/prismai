# Link and attachment restrictions

URL checks run on API JSON text fields, extracted documents, and incoming chat text before provider dispatch. The browser provides early feedback and removes clickable destinations from suspicious links in formatted AI answers. No URL is fetched by these checks.

Blocked rules include non-web schemes, credentials in URLs, local/private/reserved IP destinations, localhost/internal names, encoded unsafe schemes, executable download paths, IDN/punycode hostnames, and selected shorteners that obscure the destination. These conservative rules can reject legitimate links; use a direct public URL. This is not a malware scanner or a live phishing reputation feed. An allowed domain is not certified safe, and DNS rebinding or a public domain resolving to a private address is not checked. The app does not fetch submitted URLs as part of this policy.

At most five distinct documents may be selected for a document question. The browser prevents selecting a sixth and rejects upload batches exceeding the current selection's remaining capacity. The API requires one to five explicit document IDs for document Q&A, so an empty selection cannot implicitly search the full Library. General chat requests also validate declared attachment lists. Existing per-owner Library document limits remain separate.

Verification: `apps/api/tests/test_content_policy.py` and `scripts/check-content-policy.cjs` cover URL rules, browser/server decisions, blocked output links, allowed links, five-file selection, and bypass attempts.
