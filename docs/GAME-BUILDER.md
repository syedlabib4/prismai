# Game Builder

Generate small single-file 2D browser games through existing text providers. This is not a Unity/Unreal, multiplayer, or server-game generator. Generated mechanics, accessibility and optimization remain model-dependent and should be play-tested.

The UI provides example prompts, model selection, follow-up revisions, explicit Play/Restart/Stop, full-screen, desktop/mobile preview widths, HTML download, a saved-game selector, undo, deletion, Library and Project integration. Generation auto-saves; five previous versions are retained. Owners can store 30 games. Source is bounded to 100 KB per version. The API charges generation against existing request limits. Requests can be stopped client-side, but a server request already in flight may still finish saving.

Source never runs on the API or in the parent DOM. Preview uses `sandbox="allow-scripts"` without same-origin, popup, form, download, or top-navigation permissions. Its prepended CSP blocks network resource connections, frames, workers and external scripts. Remote resource attributes, embedded frames, forms, meta tags and inline event handlers are removed; classic inline scripts receive a per-document nonce. Exports receive the same resource policy. These controls are not a formal security guarantee for arbitrary hostile JavaScript: iframe self-navigation and browser CPU exhaustion are not completely prevented by CSP. Do not add same-origin permission or run source on the server.

Stop unmounts the iframe, discarding its timers and game state. Games are not auto-executed on load or update. Generation prompts request bounded animation loops, delta time, visibility pausing, keyboard/touch controls and reduced motion; generated compliance needs validation. No localStorage is required in the opaque-origin frame. Scores are per play session.

Tests cover incomplete output, prompt masking, owner-scoped editing, bounded revisions and persisted undo. A browser test generated a real Pong game, loaded its frame, verified parent DOM and fetch access were blocked, removed the frame with Stop, and checked mobile overflow. Backend and build checks must pass before release.
