# Cylinder WebView is authoritative for session state; server is a relay

**Context.** Three surfaces share one session: the cylinder WebView (display), the
facilitator Tablet (control), and a Node server on the LAN. Something has to own the game
logic (which patient is pending, which priorities are locked, the score).

**Decision.** The **cylinder WebView owns the logic** (`quiz.js`): it receives `command`
events, applies them, and publishes the resulting state. The **Node server is a dumb
relay** — it stores `latestState` and fans out `command`/`state` over SSE, but never
applies a command itself. The Tablet is a thin remote that renders whatever state the
cylinder publishes. The one-attempt lock is enforced only client-side (acceptable: one
trusted facilitator-led group, no adversarial input).

**Why.** The cylinder is the only surface that must render the canonical experience, so
making it the brain avoids a second logic implementation on the server. Good enough for a
single-room, single-group exercise.

**Consequences / known gaps.**
- **Reload resilience — DONE (2026-06-24):** on cylinder startup `restoreSession()` now
  prefers `GET /state` from the server, then falls back to localStorage
  (`sync.fetchServerState()` → `sync.readLast()`). An ICE WebView reload mid-session
  recovers the in-progress group instead of resetting to Priority 1. Verified in-browser:
  a seeded server state of 2 locked + 1 pending restores to "Priority 3/5" on `?igloo=1`.
- **Legacy transport:** BroadcastChannel + localStorage in `sync.js` only bridge the same
  browser; across machines (the real deployment) only the server SSE/POST path works. The
  same-browser path is effectively dead weight on the cylinder/tablet split.
- **Deferred:** a server-authoritative refactor (server applies commands, owns state,
  both screens become pure views) would be more robust and would remove the logic
  duplicated between `quiz.js` and `tablet/data.js`. Out of scope before the deadline.
