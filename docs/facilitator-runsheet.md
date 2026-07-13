# Facilitator Runsheet — Igloo Clinical Safety & Prioritization Challenge

How to run one cohort through the full simulation, switching the cylinder between **ICE-native
media** (linear video / graphics) and the **WebView** (the interactive challenge). This is a
go-live dependency, not optional polish (see [ADR 0001](adr/0001-webview-owns-challenge-only.md)
and [ADR 0008](adr/0008-two-challenge-flow.md)). Scene ownership is defined in
[scene-media-map.md](scene-media-map.md).

> **Two surfaces, one cylinder.** ICE plays the linear media; the WebView renders the interactive
> challenge. You switch the cylinder between them at the marked steps. The **tablet** drives the
> WebView over the LAN — it has no effect while ICE media is on screen.

---

## Before the session (setup)

1. **Server PC:** start the control server (`node app/server.mjs`). Note the URLs it prints:
   - Cylinder / WebView: `http://<pc-ip>:8080/app/?igloo=1`  ← **mind the trailing slash on `/app/`**
   - Tablet: `http://<pc-ip>:8080/tablet/`
   - Student: `http://<pc-ip>:8080/student/`
   - Instructor operations: `http://<pc-ip>:8080/instructor/`
2. **Cylinder:** load the WebView URL in the ICE WebView layer; confirm the room renders and the
   `#ops` bar appears (press **O** to hide it for a clean image). Have the ICE media scenes
   (opening, report, review clips, hazard panels, thank-you) loaded as switchable layers.
3. **Tablet:** open the tablet URL; confirm the status reads **Connected**.
4. **Smoke check:** on the tablet Control tab, select a patient and Submit; confirm the cylinder
   updates, then **Reset** before the cohort arrives.

---

## Run order

| # | Phase | On the cylinder | You do | Tablet |
|---|-------|-----------------|--------|--------|
| 1 | **Pre-brief / Opening** | **ICE** `Opening_Loop_Scene` | Welcome the group | — |
| 2 | **Nursing Note + Reference Document** | **ICE** `Report_ToStudents_1` | First play the nursing note for all five patients; then give learners the reference document before any prioritization choices | Review tab has the report video as backup |
| 3 | **Patient Observation** | **WebView** (switch the cylinder to the WebView) | Let the group look around; visit bedsides | **Inspect** tab → tap A / B / D / E to move the cylinder to a bedside; "Back to room" to return. *(Patient C has no bedside capture.)* |
| 4 | **Challenge 1 (baseline)** | **WebView** `challenge` (bar reads "Challenge 1") | Group agrees a ranking by consensus | **Control** tab → for each priority: tap the patient (Select) then **Submit**. ×5. |
| 5 | **— auto —** | **WebView** `review` ("Review & Discuss") | The 5th submit parks here automatically | Control tab shows **"Review, then start the scored challenge"** |
| 6 | **Review** | **ICE** review media (switch to ICE) | Walk the 10 hazard panels and discuss the recommended order | **Review** tab → tap the 10 info cards as a 2D reference |
| 7 | **Challenge 2 (scored)** | **WebView** (switch back) → `challenge` (bar reads "Challenge 2") | Group re-ranks after the review | **Control** tab → tap **Start Challenge 2 (scored)** (clears the first ranking), then Select + **Submit** ×5 |
| 8 | **Review Before Answers** | **WebView** `score` (held) | The 5th submit parks on the locked-in ranking — discuss it | Control tab shows **"Review before answers"** + a **Reveal recommended order** button |
| 9 | **Correct Order Reveal** | **WebView** `score` (revealed) | When ready, reveal the answer key | Tap **Reveal recommended order** → cylinder shows E, C, D, B, A + diagnoses |
| 10 | **Debrief** | **WebView** `score` (revealed) | Discuss matches vs. the recommended order | Result tab mirrors the score table |
| 11 | **Conclusion** | **ICE** `Thank You` (switch to ICE) | Close out + evaluation | — |
| 12 | **Next group** | **WebView** | — | Control tab → **Reset** (returns to a fresh Challenge 1) |

---

## Quick reference — tablet controls → effect

- **Select + Submit** — lock the next priority slot (no undo within a pass).
- **Start Challenge 2 (scored)** — leaves the review interlude, **clears** the baseline ranking,
  begins the scored pass. Only appears after Challenge 1 is complete.
- **Reveal recommended order** — shows the answer key. Only appears on the held score scene.
- **Reset** — back to a fresh baseline Challenge 1 for the next cohort. Clears everything.
- **Inspect A/B/D/E** — move the cylinder to a bedside close-up; **Back to room** returns.

## If something goes wrong

- **Black screen / empty `#ops` bar on the cylinder:** the WebView URL was opened without the
  trailing slash. Use `/app/?igloo=1`. (The server now 301-redirects `/app` → `/app/`, but
  confirm the address bar shows the slash.)
- **Tablet says "Reconnecting…":** check Wi-Fi / the server PC; the cylinder keeps its state. The
  tablet re-syncs automatically when the connection returns.
- **Cylinder reloaded mid-session:** state is recovered from the server, so the group resumes at
  the same priority/pass — you do not restart from Challenge 1.
- **Reset by accident:** there is no undo; re-run from Challenge 1 (the baseline pass is quick).
