# Deploying To The Igloo Space

How to run the Nursing Prioritization Simulation for live sessions: off a dev laptop, offline, and
as an always-on Windows service. The supported live-session hosts are:

- **Dedicated LAN server**: preferred when the room has a stable wired server. See
  [ADR 0009](docs/adr/0009-dedicated-lan-server-option.md).
- **ICE control PC**: supported rollback and original deployment path. See
  [ADR 0004](docs/adr/0004-deploy-on-ice-pc-as-service.md).

Do not host live sessions on GitHub Pages, Netlify, VS Code Live Server, or any static-only host.
The Tablet depends on `/command`, `/state`, and `/events`, which require the Node control server.

For instructor-led local runs without installing the service, use
[the Instructor Dashboard](docs/instructor-dashboard.md).

## What Actually Ships

The runtime is **Node.js + this folder**. There is no runtime `npm install` and no internet
dependency for the Challenge control path.

- The control server (`app/server.mjs`) uses only Node built-ins.
- Three.js is vendored (`app/vendor/three.module.js`).
- Runtime Scenario content lives in `scenario/nursing-prioritization.js`.
- Tablet portability is preserved by the generated `tablet/scenario.js` copy.
- The web app serves the proxy video `video/web/Room_Static_30s_high.mp4`; source videos and
  ICE-native opening/report/credits media are not served by the app.

## 1. One-Time Prep On An Online Machine

```powershell
cd app
npm run sync:scenario
node scripts/make-proxies.mjs room
cd ..
node deploy\make-manifest.mjs
git tag v1.0-igloo
```

Build a deploy bundle that includes `app/`, `tablet/`, `scenario/`, `images/`, `video/web/`,
`deploy/assets.manifest.json`, and `deploy/setup.ps1`. Exclude `node_modules/` and the giant source
videos outside `video/web/`.

Download NSSM once and place `nssm.exe` in `deploy/`.

## 2. Install On The Host

Use either the dedicated LAN server or the ICE control PC.

1. Install Node.js LTS.
2. Unzip the bundle to `C:\NursingSim\`.
3. Open elevated PowerShell in `C:\NursingSim\`.
4. Run:

```powershell
.\deploy\setup.ps1 -Port 8080 -ServiceName NursingSim
```

The script recreates asset junctions, verifies every manifest asset by SHA-256, installs the NSSM
service, starts it, and prints the cylinder, Tablet, and diagnostics URLs.

## 3. ICE Setup

For the dedicated LAN server:

```text
http://<lan-server>:8080/app/index.html?igloo=1
```

For ICE-PC rollback:

```text
http://localhost:8080/app/index.html?igloo=1
```

Set ICE WebView resolution to `8192 x 4096`, Dynamic Browser Resolution off, and TruePerspective as
the only ICE effect. Fall back to `4096 x 2048` if the performance gate stutters.

## 4. Tablet

For the dedicated LAN server:

```text
http://<lan-server>:8080/tablet/
```

For ICE-PC rollback:

```text
http://<ice-pc-lan-ip>:8080/tablet/
```

The Tablet should show connected.

## 5. Go-Live Verification

- Open `http://<host>:8080/diagnostics`; confirm `ok: true`, no missing manifest assets, and the
  expected URLs.
- Load `http://<host>:8080/app/index.html?igloo=1&debug=1`; confirm healthy FPS and a hardware GPU
  readout, not "SOFTWARE RENDERER".
- Use the Tablet to select, submit, reveal, inspect, magnify, and reset.
- Reload the WebView mid-pick and confirm the session recovers from the server state.
- Reset between groups from the Tablet dashboard.

## 6. Operations

| Task | Command / action |
|---|---|
| Restart server | `nssm restart NursingSim` (elevated) |
| Stop / start | `nssm stop NursingSim` / `nssm start NursingSim` |
| View logs | `C:\NursingSim\logs\server.out.log` / `server.err.log` |
| Update version | Drop the new tagged bundle at the same path, re-run `deploy\setup.ps1` |
| Check readiness | Open `http://<host>:8080/diagnostics` |
| Reset between groups | **Reset** on the Tablet dashboard |

If the junctions are ever lost, re-run `deploy\setup.ps1`; it recreates them.
