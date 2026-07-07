# Dedicated LAN Server Runbook

Use this when the Nursing Prioritization Simulation runs from a separate room server instead of
the ICE control PC. This is still an offline/local deployment: no cloud host, no static host, and
no runtime `npm install`.

## Server Requirements

- Windows machine on the same wired LAN as the ICE control PC and Tablet.
- Static IP address or stable DNS name, for example `nursing-sim.local`.
- Node.js LTS installed.
- Inbound TCP `8080` allowed from the ICE PC and Tablet subnet.
- `nssm.exe` bundled in `deploy\` or available on `PATH`.

## Build The Bundle

Run these on an online/build machine from the project root:

```powershell
cd app
npm run sync:scenario
node scripts/make-proxies.mjs room
cd ..
node deploy\make-manifest.mjs
git tag v1.0-igloo
```

Package the runtime folder with `app/`, `tablet/`, `scenario/`, `images/`, `video/web/`,
`deploy/`, and the root docs needed by operators. Exclude `node_modules/` and the large source
video files outside `video/web/`.

## Install On The LAN Server

1. Unzip the bundle to `C:\NursingSim\`.
2. Open elevated PowerShell in `C:\NursingSim\`.
3. Run:

```powershell
.\deploy\setup.ps1 -Port 8080 -ServiceName NursingSim
```

The setup script recreates asset junctions, verifies the manifest with SHA-256 hashes, installs the
NSSM service, starts it, and prints the Tablet and cylinder URLs.

## Configure ICE And Tablet

- ICE WebView URL: `http://<lan-server>:8080/app/index.html?igloo=1`
- ICE debug URL: `http://<lan-server>:8080/app/index.html?igloo=1&debug=1`
- Tablet URL: `http://<lan-server>:8080/tablet/`
- Diagnostics URL: `http://<lan-server>:8080/diagnostics`

Keep ICE resolution at `8192 x 4096`, Dynamic Browser Resolution off, and TruePerspective as the
only ICE effect.

## Go-Live Checks

1. Open `/diagnostics`; confirm `ok: true`, `manifest.missing: []`, and the expected state URL.
2. Open the Tablet; confirm it shows connected.
3. Open the ICE debug URL; confirm healthy FPS and a hardware GPU readout.
4. Submit one test Priority from the Tablet and confirm the cylinder updates.
5. Reload the ICE WebView mid-pick and confirm the session state recovers.
6. Reset from the Tablet before the group enters.

## Rollback

If the LAN server or network is unreliable, run the same bundle on the ICE control PC and switch:

- ICE WebView: `http://localhost:8080/app/index.html?igloo=1`
- Tablet: `http://<ice-pc-lan-ip>:8080/tablet/`

The control routes stay unchanged: `/command`, `/state`, and `/events`.
