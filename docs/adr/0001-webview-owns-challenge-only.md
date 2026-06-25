# WebView owns the Challenge only; ICE plays the rest as native media

> **Amended by [ADR 0005](0005-bedside-inspection-mode.md) (2026-06-24):** the WebView now
> also hosts a free-look bedside Inspection mode. The opening/report/credits boundary below
> still holds — those remain ICE-native.

**Context.** The full teaching session is: opening loop → nurse "Report to Students" →
the scored Prioritization Challenge → clinical info cards → closing credits. WarpVR used
to host the whole flow. In the rebuild we had a choice: build the entire session into the
Three.js WebView, or keep the WebView minimal.

**Decision.** The WebView app renders **only the scored Challenge and its score reveal**
(`SCENES = { challenge, score }`, `VIDEOS = { room }`). The opening loop, the nurse
Report-to-Students, the info cards, and the closing credits are played by **Igloo Core
Engine as native media layers/scenes**, switched by the facilitator. The
`Opening_Scene_Loop`, `Report_ToStudents_1`, info-card images, and `Credits` assets in the
repo are **ICE media assets, not app assets**.

**Why.** Keeping the WebView to just the interactive challenge removes the parts that don't
need real-time logic (linear video playback) from the fragile path (a live-rendered
equirect WebView), and lets ICE do what it already does well — play and warp video. The
challenge is the only piece that needs hotspots, scoring, and tablet control.

**Consequences.**
- A **facilitator runsheet** for ICE scene-switching (media ↔ WebView) is a go-live
  dependency, not optional polish.
- The info cards also appear on the Tablet's **Review** tab as facilitator reference; the
  *immersive* info cards are ICE's responsibility.
- Reversing this (folding the full session back into the WebView) is a meaningful rebuild.
