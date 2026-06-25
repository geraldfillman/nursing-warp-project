# Scene & Media Map — Igloo Clinical Safety & Prioritization Challenge

Maps the full simulation outline (source: `docs/source-outline.txt`, from the client docx)
onto the two delivery surfaces:

- **WebView** — the Three.js immersive app at `/app/` (hotspots, scoring, free-look). Owns
  anything that needs **real-time logic**.
- **ICE** — Igloo Core Engine native media layers/scenes, switched by the facilitator. Owns
  **linear video / static graphics** (no logic).
- **Tablet** — facilitator control + 2D reference (Review tab info cards, Inspect tab).

This division follows [ADR 0001](adr/0001-webview-owns-challenge-only.md) (WebView owns the
challenge; ICE plays the rest) as amended by [ADR 0005](adr/0005-bedside-inspection-mode.md)
(WebView also hosts free-look bedside Inspection).

Numbers in parentheses are the original WarpVR/ICE scene node IDs from the outline.

---

## Master map

| # | Outline scene | Media placeholder | Owner | Status |
|---|---------------|-------------------|-------|--------|
| 92 | Opening Scene / loop | `Opening_Loop_Scene.mp4` (360 splash) | **ICE** | ✅ asset exists, ICE-native |
| 3 | Report to Students (handoff) | `Report_ToStudents_1.mp4` | **ICE** (+ Tablet ref `REPORT_VIDEO`) | ✅ exists |
| 61 | Main Navigation Hub ("See patients / Start") | `Room Static 30s.mov` + patient hotspots | **WebView** (`challenge` room) | ✅ room + hotspots exist |
| 63/10 | Patient A deep-dive | `Patient_A_Static.mp4` | **WebView** `inspect` | ✅ A built |
| 64 | Patient B deep-dive | `Patient_B_Static.mp4` | **WebView** `inspect` | ✅ B built |
| 65 | Patient C deep-dive | `Patient_C_Static` | **WebView** `inspect` | ⚠️ **GAP — no C capture** |
| 66 | Patient D deep-dive | `Patient_D_Static` | **WebView** `inspect` | ✅ D built |
| 67 | Patient E deep-dive | `Patient_E_Static` | **WebView** `inspect` | ✅ E built |
| — | **Challenge 1** (baseline, unscored) | room hold | **WebView** `challenge` pass 1 | ✅ **built (ADR 0008)** |
| — | Patient Info answer clips | `Patient A–E Info.mov` (5) | **ICE** review media | ✅ decided ICE-native |
| — | Environmental/Safety hazard panels | `Room Static 30s.mov` + 2D pop-ups (10 hazards) | **ICE** panels (+ Tablet `INFO_CARDS`) | 🟡 Tablet cards ✅; immersive panels = ICE |
| 95 | Consensus & Facilitator Trigger | `Room Static 30s.mov` holding graphic | **WebView** `review` interlude | ✅ **built (ADR 0008)** |
| 96–100 | **Challenge 2** sequential ranking (scored) | room hold | **WebView** `challenge` pass 2 | ✅ **built (ADR 0008)** |
| 101 | Review Before Answers | locked-ranking summary screen | **WebView** `score` (unrevealed) | ✅ **built (ADR 0008)** |
| 46 | Correct Order Reveal + diagnoses | answer-key infographic | **WebView** `score` (revealed) | ✅ exists + facilitator-gated |
| 44 | Thank You / conclusion | `Room Static 30s.mov` outro | **ICE** | ✅ ICE-native |

---

## What to ADD to the web project

1. ~~**Two-challenge flow.**~~ ✅ **Built** ([ADR 0008](adr/0008-two-challenge-flow.md)): a `pass`
   field (1 baseline / 2 scored), a `review` interlude between passes (`advance` command), and a
   facilitator-gated answer reveal on the score scene (`revealed` flag + `reveal` command). State
   stays cylinder-authoritative ([ADR 0002](adr/0002-cylinder-authoritative-state.md)). Covers
   outline Challenge 1, Consensus (95), Challenge 2, Review-Before-Answers (101), and the
   facilitator-triggered Correct Order Reveal (46).
2. **Patient C bedside capture** — close the `INSPECT_VIDEOS`/`INSPECT_IDS` gap once a real C
   `.mov` exists (see ADR 0005 content gap). *Blocked on the asset — nothing to build until it
   exists.*

> **Decided (2026-06-24):** The Review step's **answer clips (5) + hazard pop-ups (10)** are
> **ICE-native media**, with the Tablet Review tab as the 2D reference. The WebView's `review` and
> unrevealed-`score` scenes are facilitator **gates/holds** (no clips authored into the web app),
> so this stays consistent with ADR 0001's "interactive surfaces only" scope.

## What ICE (Igloo Core Engine) shows

- Opening loop (92), Report to Students (3) — linear 360 video.
- Immersive hazard **media panels** (2D pop-ups over `Room Static`) and **Patient Info answer
  clips** — the home for the "Review with videos + 2D images" step (decided ICE-native).
- The Thank You outro (44). (Holds 95/101 are now WebView gates — see ADR 0008.)
- Facilitator switches ICE media ↔ WebView per the runsheet (ADR 0001 consequence).

## Media placeholder manifest (for asset collection)

360 video: `Opening_Loop_Scene`, `Report_ToStudents_1`, `Room_Static_30s`,
`Patient_{A,B,C,D,E}_Static`. Review clips: `Patient_{A,B,C,D,E}_Info`. Hazard 2D panels (10):
A=Bed Pan+Call Bell, B=Medication+Food on Commode, C=Side Rail Down+Tourniquet, D=Vital Signs+
Nasal Cannula, E=Bed too High+Foley. Static graphics: Consensus hold, Review-Before-Answers,
Correct-Order infographic, Thank You.
