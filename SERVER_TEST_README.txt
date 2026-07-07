NursingSim igloo server test bundle

Quick test without installing a Windows service:
1. Install Node.js LTS on the server.
2. Extract this ZIP to D:\NursingSim.
3. Open PowerShell in D:\NursingSim.
4. Run: powershell -ExecutionPolicy Bypass -File .\tools\validate-server-package.ps1 -Root D:\NursingSim -AllowMissingNssm -ServerIp <server-ip>
5. Double-click instructor-dashboard.cmd.
6. Open http://localhost:8090/ and click Start Server.
7. Check http://localhost:8080/diagnostics.
8. Open http://localhost:8080/app/index.html?igloo=1 and http://localhost:8080/tablet/.

For service installation:
1. Place nssm.exe in D:\NursingSim\deploy\ unless NSSM is already on PATH.
2. Open elevated PowerShell in D:\NursingSim.
3. Run: .\deploy\setup.ps1 -Port 8080 -ServiceName NursingSim

Read DEPLOY.md and docs\igloo-server-package-checklist-2026-07-07.md before the room review.
