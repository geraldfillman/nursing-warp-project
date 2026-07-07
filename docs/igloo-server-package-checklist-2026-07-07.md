# Igloo Server Package Checklist - 2026-07-07

Use this for today's NursingSim review in the igloo environment.

## Target

- Install root: `D:\NursingSim`
- Service name: `NursingSim`
- Control port: `8080`
- Server IP to confirm on site from the scanner:
  - `IGV-875` at `192.168.1.51`
  - `NUC` at `192.168.1.12`
  - `igloo` at `192.168.1.116`

## Package Contents

Required folders under `D:\NursingSim`:

- `app\`
- `app\video\web\`
- `tablet\`
- `tablet\images\`
- `scenario\`
- `images\`
- `video\web\`
- `deploy\`
- `docs\`
- `tools\`

Required root files:

- `DEPLOY.md`
- `CONTEXT.md`
- `SERVER_TEST_README.txt`
- `instructor-dashboard.cmd`

Required deploy files:

- `deploy\setup.ps1`
- `deploy\assets.manifest.json`
- `deploy\nssm.exe`

Required runtime assets:

- `video\web\Room_Static_30s_high.mp4`
- all entries listed in `deploy\assets.manifest.json`

The package should not include `node_modules\`, `.mov` files, or large source videos outside
`video\web\`.

## Server Setup

1. Install Node.js LTS on the server.
2. Extract the package to `D:\NursingSim`.
3. Add `nssm.exe` to `D:\NursingSim\deploy\` if it is not already present.
4. Open elevated PowerShell in `D:\NursingSim`.
5. Validate the folder before installing the service:

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\validate-server-package.ps1 -Root D:\NursingSim -ServerIp <server-ip>
```

6. Install or refresh the service:

```powershell
.\deploy\setup.ps1 -Port 8080 -ServiceName NursingSim
```

## Acceptance Tests

- Diagnostics: `http://<server-ip>:8080/diagnostics`
  - Expect `ok: true`
  - Expect no missing manifest assets
- ICE WebView: `http://<server-ip>:8080/app/index.html?igloo=1`
- ICE debug: `http://<server-ip>:8080/app/index.html?igloo=1&debug=1`
  - Confirm healthy FPS
  - Confirm hardware GPU, not a software renderer
- Tablet: `http://<server-ip>:8080/tablet/`
  - Confirm connected state
  - Submit, reveal, inspect, magnify, and reset
- Reload the ICE WebView mid-pick and confirm it recovers from server state.

## Logs

After service install, confirm these paths exist and update during launch:

- `D:\NursingSim\logs\server.out.log`
- `D:\NursingSim\logs\server.err.log`
