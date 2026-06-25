# Deploying to the Igloo space

How to run the Nursing Prioritization Simulation on the **Igloo control PC** for live
sessions — off your dev laptop, offline, and as an always-on service. See
[ADR 0004](docs/adr/0004-deploy-on-ice-pc-as-service.md) for *why* it's shaped this way.

## What actually ships

The runtime is just **Node.js + this folder** — no `npm install`, no internet:

- The control server (`app/server.mjs`) uses only Node built-ins.
- Three.js is **vendored** (`app/vendor/three.module.js`); `node_modules` is **not** needed
  at runtime (the `three` / `ffmpeg-static` npm deps are build-time only).
- The web app serves one video — `video/web/Room_Static_30s_high.mp4`. The multi-GB source
  videos and the opening/report/credits clips are **not** served by the app; ICE plays those
  natively ([ADR 0001](docs/adr/0001-webview-owns-challenge-only.md)).

> ⚠ **Do not** host this on GitHub Pages / Netlify / Live Server. Those are static-only and
> can't serve `/command` `/state` `/events`, so tablet control dies silently. Offline venue +
> Node server is the supported path.

## 1. One-time prep (on an online machine)

1. Make sure the room proxy exists: `cd app && node scripts/make-proxies.mjs room`
   (creates `video/web/Room_Static_30s_high.mp4`).
2. **Generate the content-hash manifest:** `node deploy/make-manifest.mjs` — records SHA-256 +
   size of the runtime-critical assets into `deploy/assets.manifest.json`. Re-run this every
   time you rebuild the bundle, so the hashes match what you ship.
3. Tag the release so the deployed build is reproducible: `git tag v1.0-igloo`.
4. Build the deploy bundle (excludes `node_modules` and the giant source videos; **includes**
   `app/`, `tablet/`, `vendor/`, `images/`, `video/web/`, and `deploy/assets.manifest.json`).
5. Download **NSSM** once (https://nssm.cc/download) and drop `nssm.exe` into `deploy/`.

## 2. Install on the control PC

1. Install **Node.js LTS** (msi). No other dependencies.
2. Unzip the bundle to a fixed path, e.g. `C:\NursingSim\`.
3. Open an **elevated** PowerShell in that folder and run:
   ```powershell
   .\deploy\setup.ps1
   ```
   This (re)creates the asset junctions, **verifies every runtime asset against
   `assets.manifest.json` (SHA-256)** — aborting if the room proxy or any file is missing or
   truncated — then installs + starts the `NursingSim` service and prints the
   cylinder/tablet/diagnostic URLs.

## 3. ICE (Igloo Core Engine) setup

1. Add a **WebView** layer → URL `http://localhost:8080/app/index.html?igloo=1`.
2. **Resolution 8192 × 4096** (2:1), **Dynamic Browser Resolution = OFF**, effect
   **TruePerspective only**. Fall back to 4096 × 2048 if the perf gate (below) stutters.
3. Verify the wrap in the **3D View** tab, then **save as a Session** + add a **Launchpad
   tile** for one-click start.
4. Pin ICE's Chromium to the high-perf NVIDIA GPU (NVIDIA Control Panel → Manage 3D Settings
   → Program Settings → the ICE executable → high-performance processor).

## 4. Tablet

Open `http://<control-pc-LAN-IP>:8080/tablet/` (the IP `setup.ps1` printed). It should show
"Connected".

## 5. Go-live verification (do this on the cylinder)

- Load `…/app/index.html?igloo=1&debug=1`. The readout must show a healthy **fps** and a
  `gpu:` line naming the **NVIDIA** card — **not** "SOFTWARE RENDERER".
- Seam check at the ±180° wrap (behind the viewer); tune `PATIENT_YAWS` in
  `app/src/sceneGraph.js` if hotspots aren't on the beds, then reload the WebView.
- Tablet drives select / submit / reset; the score screen matches the answer key.
- Reload the WebView mid-pick — the session should **recover** (server-restore), not reset.

## 6. Operations

| Task | Command / action |
|---|---|
| Restart server | `nssm restart NursingSim` (elevated) |
| Stop / start | `nssm stop NursingSim` / `nssm start NursingSim` |
| View logs | `C:\NursingSim\logs\server.out.log` / `server.err.log` |
| Update to new version | drop the new tagged bundle at the same path, re-run `deploy\setup.ps1` |
| Reset between groups | **Reset** on the tablet dashboard |

If the junctions are ever lost (folder moved/copied without them), just re-run
`deploy\setup.ps1` — it recreates them.
