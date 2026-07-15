# Deploying to the Igloo space

How to run the Nursing Prioritization Simulation on the **Igloo control PC** for live
sessions â€” off your dev laptop, offline, and as an always-on service. See
[ADR 0004](docs/adr/0004-deploy-on-ice-pc-as-service.md) for *why* it's shaped this way.

## What actually ships

The runtime is just **Node.js + this folder** â€” no `npm install`, no internet:

- The control server (`app/server.mjs`) uses only Node built-ins and serves the Igloo, tablet, student, and instructor pages.
- Three.js is **vendored** (`app/vendor/three.module.js`); `node_modules` is **not** needed
  at runtime (the `three` / `ffmpeg-static` npm deps are build-time only).
- Interactive room and bedside backgrounds are Git-tracked JPEG stills in `images/scenes/`.
  The original room/patient videos are build-time sources, not runtime dependencies. Linear
  opening/report/credits clips remain ICE-native ([ADR 0001](docs/adr/0001-webview-owns-challenge-only.md)).

> âš  **Do not** host this on GitHub Pages / Netlify / Live Server. Those are static-only and
> can't serve `/command` `/state` `/events`, so tablet control dies silently. Offline venue +
> Node server is the supported path.

## 1. One-time prep (on an online machine)

1. Confirm the six Git-tracked equirectangular JPEGs exist in `images/scenes/`, including
   `patient-d-inspect-vitals.jpg` with the vitals display visible.
2. **Generate the content-hash manifest:** `node deploy/make-manifest.mjs` â€” records SHA-256 +
   size of the runtime-critical assets into `deploy/assets.manifest.json`. Re-run this every
   time you rebuild the bundle, so the hashes match what you ship.
3. Tag the release so the deployed build is reproducible: `git tag v1.0-igloo`.
4. Build the deploy bundle (excludes `node_modules` and the giant source videos; **includes**
   `app/`, `tablet/`, `student/`, `instructor/`, `vendor/`, `images/`, `video/web/`, and `deploy/assets.manifest.json`).
5. Download **NSSM** once (https://nssm.cc/download) and drop `nssm.exe` into `deploy/`.

## 2. Install on the control PC

1. Install **Node.js LTS** (msi). No other dependencies.
2. Unzip the bundle to a fixed path, e.g. `C:\NursingSim\`.
3. Open an **elevated** PowerShell in that folder and run:
   ```powershell
   .\deploy\setup.ps1
   ```
   This (re)creates the asset junctions, **verifies every runtime asset against
   `assets.manifest.json` (SHA-256)** â€” aborting if a scene still or any file is missing or
   truncated â€” then installs + starts the `NursingSim` service and prints the
   cylinder/tablet/student/instructor/diagnostic URLs.

## 3. ICE (Igloo Core Engine) setup

1. Add a **WebView** layer â†’ URL `http://localhost:8080/app/index.html?igloo=1`.
2. **Resolution 8192 Ã— 4096** (2:1), **Dynamic Browser Resolution = OFF**, effect
   **TruePerspective only**. Fall back to 4096 Ã— 2048 if the perf gate (below) stutters.
3. Verify the wrap in the **3D View** tab, then **save as a Session** + add a **Launchpad
   tile** for one-click start.
4. Pin ICE's Chromium to the high-perf NVIDIA GPU (NVIDIA Control Panel â†’ Manage 3D Settings
   â†’ Program Settings â†’ the ICE executable â†’ high-performance processor).

## 4. Tablet, student, and instructor dashboards

Open `http://<control-pc-LAN-IP>:8080/tablet/` (the IP `setup.ps1` printed). It should show "Connected". The learner prompt page is `http://<control-pc-LAN-IP>:8080/student/`, and the embedded operations dashboard is `http://<control-pc-LAN-IP>:8080/instructor/`.

## 5. Go-live verification (do this on the cylinder)

- Load `â€¦/app/index.html?igloo=1&debug=1`. The readout must show a healthy **fps** and a
  `gpu:` line naming the **NVIDIA** card â€” **not** "SOFTWARE RENDERER".
- Seam check at the Â±180Â° wrap (behind the viewer); tune `PATIENT_YAWS` in
  `app/src/sceneGraph.js` if hotspots aren't on the beds, then reload the WebView.
- Tablet drives select / submit / reset; the score screen matches the answer key.
- Reload the WebView mid-pick â€” the session should **recover** (server-restore), not reset.

## 6. Operations

| Task | Command / action |
|---|---|
| Restart server | `nssm restart NursingSim` (elevated) |
| Stop / start | `nssm stop NursingSim` / `nssm start NursingSim` |
| View logs | `C:\NursingSim\logs\server.out.log` / `server.err.log` |
| Open instructor dashboard | `http://localhost:8080/instructor/` on the control PC |
| Update to new version | drop the new tagged bundle at the same path, re-run `deploy\setup.ps1` |
| Reset between groups | **Reset** on the tablet dashboard |

The embedded instructor page is served by the NursingSim service; if the service is stopped, start it with NSSM or Windows Services before opening `/instructor/`.

If the junctions are ever lost (folder moved/copied without them), just re-run
`deploy\setup.ps1` â€” it recreates them.
