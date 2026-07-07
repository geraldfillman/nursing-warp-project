# Dedicated LAN server option for live sessions

**Context.** ADR 0004 put the Node control server on the ICE control PC because the venue must
work offline and the class cannot depend on a cloud host. That remains valid. The next operational
need is to run the same self-contained bundle on a separate room server so the ICE PC can focus on
projection and GPU work.

**Decision.** A dedicated wired LAN server is a supported live-session host. It runs the same
`C:\NursingSim\` bundle, the same Node control server, and the same NSSM service. ICE points its
WebView at `http://<lan-server>:8080/app/index.html?igloo=1`; the Tablet points at
`http://<lan-server>:8080/tablet/`.

**Why.**
- Keeps the offline, low-latency, room-local properties that ADR 0004 protected.
- Moves control-server ownership off the projection PC without introducing a cloud dependency.
- Reuses `deploy/setup.ps1`, `deploy/assets.manifest.json`, `/command`, `/state`, and `/events`
  unchanged.

**Fallback.** The ICE control PC install remains the rollback path. If the LAN server is down or
network routing is suspect, start the local `NursingSim` service on the ICE PC and switch ICE and
Tablet URLs back to `localhost:8080` / the ICE PC LAN IP.

**Consequences.**
- The LAN server needs a stable IP address or DNS name, a wired connection, and inbound TCP 8080
  allowed from the ICE PC and Tablet subnet.
- Go-live checks must include `http://<lan-server>:8080/diagnostics`, not just the WebView and
  Tablet pages.
- Static/cloud hosts remain unsupported for live sessions because they cannot provide the long-lived
  Node process and SSE routes.
