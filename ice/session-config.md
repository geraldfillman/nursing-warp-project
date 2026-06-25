# Igloo Core Engine — WebView deployment for the Nursing Simulation

**Scope:** this WebView is the **scored prioritization challenge only** — the room-static 360 scene
with 5 patient hotspots, a click→Submit→lock interaction (one attempt, no changes once locked), and
a final score vs. the answer key (E, C, D, B, A). The opening/report/closer-views and the clinical
**info cards are a separate native Igloo UI section**, not part of this WebView.

It deploys the *same way* WarpVR did: as a **WebView layer** that ICE warps onto the cylinder. The
app outputs **equirectangular**, so you apply only the **TruePerspective** effect (the documented
game-engine-layer path). No cube-face guessing.

## 1. Host the app (free, offline-capable)

Serve over HTTP — ES modules, video, and tablet sync need `http://`, not `file://`. Directory junctions
(`app/video`, `app/images`) make the asset paths resolve whether you serve the **project root**
or the **`app/` folder**. For tablet-driven sessions, use the Node control server:

```sh
cd "C:/Users/CaveUser/Desktop/Nursing Warp Project/app"
npm start
```

> If you ever move/clone the project and the junctions are lost, recreate them:
> `New-Item -ItemType Junction -Path app\video  -Target ..\video` (and likewise `images`).

App URLs:
- **Cylinder (display):** `http://<control-pc-ip>:8080/app/index.html?igloo=1`
- **Tablet (control):** `http://<control-pc-ip>:8080/tablet/`
- **Projection diagnostic:** `http://<control-pc-ip>:8080/app/index.html?igloo=1&debug=1`
- **Emergency operator preview:** `http://<control-pc-ip>:8080/app/index.html`

For a fully unattended kiosk, register the static server as a Windows service / startup task, or use
any free static host (VS Code Live Server). Online alternative: GitHub Pages (free).

## 2. Create the WebView layer in ICE

1. Add a **WebView** layer. URL = `http://<control-pc-ip>:8080/app/index.html?igloo=1`.
2. **Resolution = 2:1** (equirectangular). Recommended **8192 × 4096**; use 4096 × 2048 if the PC
   struggles. Set **Dynamic Browser Resolution = OFF** (required to pin the resolution/aspect).
3. Effects: add **TruePerspective** only.
   - (If you instead keep WarpVR's old chain, you would need a cubemap output; this app outputs
     equirectangular, so TruePerspective alone is correct.)
4. Verify in the **3D View** tab that the image wraps seamlessly around the cylinder.
5. Save as a **Session** and add a **Launchpad tile** for one-click start.

## 3. Interaction (tablet-driven)

Primary setup:

- Open `http://<control-pc-ip>:8080/tablet/` on the tablet.
- The tablet sends `select`, `submit`, and `reset` commands to the local Node server.
- The Igloo WebView listens for those commands and publishes its latest scenario state back to the tablet.

Fallbacks:

- **Emergency operator preview:** open the non-Igloo URL on the control PC and use the bottom control bar.
- **Single-window cast cursor:** on the cylinder WebView, use **Igloo Control Panel → Mouse → Start casting**
  to move the cursor, then click hotspots. Press **O** to reveal the on-canvas control bar.

## 4. Audio

- **Ambient hospital noise:** drop a loop at `app/audio/hospital-ambience.mp3`. The challenge plays
  it automatically; it stays silent if the file is absent.
- **Report narration** and any in-video sound play through the WebView; ICE mixes WebView audio like
  any other source. Browser autoplay unlocks on the first facilitator click ("Begin").

## 5. Tuning notes

- **Patient hotspot placement:** the 5 patient angles live in `PATIENT_YAWS` (and `PATIENT_PITCH`)
  in `app/src/sceneGraph.js`. Tune them to sit on the actual beds in `Room_Static_30s.mp4`, then
  refresh the WebView.
- **Answer key:** `CORRECT_ORDER` in `sceneGraph.js` = `['E','C','D','B','A']` (priority 1→5).
- **Performance / proxies:** the source videos are huge (one ≈3.3 GB) and `Room Static 30s.mov`
  is QuickTime (poor Chromium support). Generate fast H.264 proxies into `video/web/` with the
  bundled ffmpeg — no system install needed:
  `cd app && node scripts/make-proxies.mjs`  (or limit: `… opening room report`).
  `opening` and `room` already point at proxies in `sceneGraph.js`; after transcoding the rest,
  switch the remaining `VIDEOS` entries from `V + …` to `VW + …`. For the final high-res cylinder
  build, raise quality in the script (`-crf 22`, drop the `scale` filter).
