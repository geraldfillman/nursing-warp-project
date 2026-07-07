# Instructor Dashboard

Use this for local facilitation when the server is not installed as a Windows service.

## Start The Dashboard

Double-click:

```text
instructor-dashboard.cmd
```

This opens the Instructor Dashboard at:

```text
http://localhost:8090/
```

## Start The Simulation Server

Click **Start Server**. The dashboard launches the simulation control server on port `8080`.

The **System Health** panel refreshes automatically and flags:

- server not listening on port `8080`;
- diagnostics or manifest failures;
- no connected Tablet/Igloo views;
- high system memory.

Then use:

- **Open Tablet** for the facilitator controls.
- **Open Igloo** for the cylinder WebView.
- **Open Debug View** for GPU/FPS checks.
- **Open Diagnostics** to confirm manifest and server readiness.

## Stop The Simulation Server

Click **Stop Server** before closing the dashboard.

Logs are written under:

```text
logs\instructor-server.out.log
logs\instructor-server.err.log
```

For installed live-room deployments, prefer the NSSM service in `deploy/setup.ps1`.
