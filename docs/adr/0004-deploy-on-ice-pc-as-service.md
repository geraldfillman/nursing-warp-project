# Deploy on the ICE control PC as an offline Windows service

**Context.** The simulation must run at an offline venue with a hard WarpVR cutover
(2026-07-01). We had to choose where the control server runs and how it starts.

**Decision.** The Node control server runs **on the ICE control PC itself** (cylinder uses
`localhost:8080`, tablet uses the PC's LAN IP) and is installed as an **always-on Windows
service via NSSM** (auto-start at boot, auto-restart on crash, logs to file). The app is
deployed as a **fixed-path, self-contained folder** (`C:\NursingSim\`) cut from a git tag,
so deploys are reproducible. See `DEPLOY.md` + `deploy/setup.ps1`.

**Why.**
- **No install needed at runtime.** The server uses only Node built-ins; Three.js is
  vendored (`app/vendor/three.module.js`). The `three`/`ffmpeg-static` npm deps are
  build-time only. So the runtime is just *Node + the folder* — no `npm install`, no
  internet.
- One machine to manage, fully offline, and the dual-GPU server easily runs Node alongside
  ICE.
- A service means the facilitator never babysits a console — they just launch the ICE
  Session.

**Explicit NO: no static/cloud host.** GitHub Pages, Netlify, VS Code Live Server, or any
static host cannot serve the `/command` `/state` `/events` SSE endpoints, so tablet control
would silently break (same failure class as the removed Python:8081 launch config). The
venue is offline regardless.

**Consequences.**
- The asset **junctions are runtime-critical** (the cylinder requests `/app/video/...`, the
  tablet `/tablet/images/...`), so `setup.ps1` must (re)create them on every deploy.
- `nssm.exe` must be fetched once on an online machine and bundled into `deploy/`.
- Updating = drop a new tagged bundle at the same path and re-run `setup.ps1` (idempotent).
