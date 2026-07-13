# Instructor Dashboard Links And Walkthrough

## Quick Links

| Purpose | URL | Notes |
|---|---|---|
| Instructor system dashboard | http://127.0.0.1:8080/instructor/ | Embedded NursingSim dashboard for system health, links, and service controls. If the NursingSim service is stopped, restart it from Windows service tools or elevated PowerShell. |
| Instructor dashboard on LAN | http://192.168.1.51:8080/instructor/ | Available when the NursingSim service is reachable on the LAN. |
| Igloo WebView | http://192.168.1.51:8080/app/?igloo=1 | Use this URL in ICE WebView for the cylinder display. |
| Igloo WebView debug | http://192.168.1.51:8080/app/?igloo=1&debug=1 | Shows FPS/GPU/projection diagnostics for setup checks. |
| Facilitator tablet dashboard | http://192.168.1.51:8080/tablet/ | Instructor control surface for Start, patient picks, inspect mode, review, reveal, and reset. |
| Student dashboard | http://192.168.1.51:8080/student/ | Read-only learner prompts and team notes. Use manually created QR codes for this and any other dashboard links. |
| Igloo Core control panel | http://localhost:800/ | Local Igloo core service interface on the control PC. |
| Igloo Core HTTPS | https://localhost:801/ | Local HTTPS endpoint if needed by Igloo tooling. |
| Open Stage Control | http://localhost:802/ | Local Open Stage Control interface launched by Igloo core. |

## Server Control

Preferred control path:

1. Open `http://127.0.0.1:8080/instructor/` on the Igloo control PC.
2. Check system health first.
3. Use **Start Server** or **Stop Server** for the `NursingSim` server.

If the embedded dashboard is unavailable because NursingSim is stopped, use elevated PowerShell:

```powershell
& 'D:\NursingSim\deploy\nssm.exe' start NursingSim
```

Fallback service commands from elevated Administrator PowerShell:

```powershell
& 'D:\NursingSim\deploy\nssm.exe' start NursingSim
& 'D:\NursingSim\deploy\nssm.exe' stop NursingSim
& 'D:\NursingSim\deploy\nssm.exe' restart NursingSim
```

Manual process fallback, only when the Windows service cannot be controlled:

```powershell
cd D:\NursingSim\app
$env:PORT='8080'
node server.mjs
```

## Pre-Session Checklist

1. Confirm the Igloo PC is on the intended network and reachable at `192.168.1.51`.
2. Open the instructor system dashboard and run a health check.
3. Confirm `8080` routes respond: Igloo WebView, tablet dashboard, student dashboard, and instructor dashboard.
4. Open `http://192.168.1.51:8080/app/?igloo=1&debug=1` and verify the GPU/FPS readout before going live.
5. In ICE, load the WebView URL `http://192.168.1.51:8080/app/?igloo=1`.
6. Confirm the cylinder shows the Welcome screen.
7. Confirm the facilitator tablet opens `http://192.168.1.51:8080/tablet/` and shows Connected.
8. Confirm the manually placed QR codes point to the intended dashboards.

## Instructor Walkthrough

1. Welcome the group while the Igloo cylinder is on the Welcome screen.
2. Direct students to scan the manually placed QR code for the student dashboard if used.
3. Play the nursing note for all five patients, then give learners the reference document.
4. On the tablet dashboard, press **Start Patient Prioritization**.
5. Facilitate Challenge 1: guide the group discussion and submit each priority once the team agrees.
6. After Challenge 1 completes, pause for review and discussion.
7. Use Inspect mode for bedside safety checks as needed; capture findings and discuss what is unsafe or out of place.
8. Press **Start Challenge 2 (scored)** when ready.
9. Facilitate the scored ranking with the same one-submit-per-priority rule.
10. At the final ranking review, discuss the submitted order before pressing **Reveal recommended order**.
11. Debrief the score, recommended priorities, safety findings, and clinical rationale.
12. Press **Reset** to return to the Welcome screen for the next group.

## Recovery Notes

- If the tablet says disconnected, verify the NursingSim server is listening on port `8080` and reload the tablet page.
- If the Igloo WebView is stale, reload the ICE WebView after confirming `/state` is reachable.
- If embedded service controls fail, use an elevated Administrator PowerShell or Windows Services to manage `NursingSim`.
- If the NursingSim Windows service is stopped but cannot be controlled from this session, use an elevated Administrator PowerShell.
- The active simulation and embedded instructor dashboard files now live in `D:\NursingSim`.
