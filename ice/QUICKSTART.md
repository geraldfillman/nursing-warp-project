# Facilitator Quick-Start — Prioritization Challenge

One page. The WebView is **only the scored challenge** (room scene + 5 patient hotspots).
Info cards live in the separate Igloo UI section.

## Before the session (once)

1. Start the local server (no internet needed):
   - Open a terminal in `…/Nursing Warp Project/app` and run: `npm start`
   - Note the printed `Tablet URL` and `Igloo URL`; use the address that starts with the control PC's LAN IP.
2. In Igloo Core Engine, load the saved **WebView session** (or add a WebView layer →
   URL `http://<control-pc-ip>:8080/app/index.html?igloo=1`, resolution **8192 × 4096**,
   Dynamic Resolution **OFF**, effect **TruePerspective**).
3. On the tablet, open the printed **Tablet URL**:
   `http://<control-pc-ip>:8080/tablet/`.

> The tablet dashboard drives the cylinder over the local LAN. If they ever fall out of sync,
> tap **Reset** on the tablet dashboard.

## Run a group

1. The cylinder shows **Priority 1 of 5** and the five patients.
2. Ask the group for their #1 priority. On the tablet, tap that patient → it highlights on the
   tablet and the cylinder.
   - Changed their mind? Just click a different patient — the selection moves. Nothing is
     locked until you Submit.
3. Click **Submit** to lock it. The patient disappears and it advances to Priority 2.
   - ⚠️ **One attempt:** a locked priority cannot be changed.
4. Repeat for priorities 2–5. After the 5th Submit, the **score screen** appears on the cylinder
   and the tablet Result tab.

## Read the score

- Header shows **Score: X / 5**.
- Each row: **You:** the group's pick · **Key:** the correct patient + condition · ✓ or ✗.
- Answer key: **1 = E, 2 = C, 3 = D, 4 = B, 5 = A**.

## Reset for the next group

- Tap **Reset** on the tablet dashboard.

## If something looks wrong

| Symptom | Fix |
|---|---|
| Black / no image | Server not running, or wrong URL — confirm `npm start` is running and the WebView URL uses the control PC IP and ends in `?igloo=1`. |
| Tablet says reconnecting | Tablet is not on the same LAN, the wrong IP was used, or the control server stopped. Reopen the printed Tablet URL. |
| Image distorted / cropped | Test `http://<control-pc-ip>:8080/app/index.html?igloo=1&debug=1`; confirm 2:1 resolution, Dynamic Resolution OFF, and TruePerspective only. |
| Can't see controls on the cylinder | That's intended (clean image). Drive from the tablet, or press **O** on the cylinder window to toggle the emergency control bar. |
| No hotspot reacts to the cast cursor | Use the tablet dashboard. If using cast cursor as backup, Igloo Control Panel → Mouse → **Start casting**; click again. |
| Hotspots not on the right beds | Tune `PATIENT_YAWS` in `app/src/sceneGraph.js`, then refresh the WebView. |
| No ambient sound | Optional — drop a loop at `app/audio/hospital-ambience.mp3`. |

## Keys (either window)

- **O** — show/hide the emergency control bar  ·  drag — look around in the non-Igloo preview URL
