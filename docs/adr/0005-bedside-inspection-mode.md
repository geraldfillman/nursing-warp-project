# Add a free-look bedside Inspection mode (amends ADR 0001)

**Context.** [ADR 0001](0001-webview-owns-challenge-only.md) scoped the WebView to the scored
challenge only. A new teaching need arose: let the group examine each patient's bedside up
close to notice what is unsafe or out of place (side rail down, call bell out of reach,
tourniquet left on, food on a commode, bed too high…). The per-patient `*.mov` captures are
full 360° equirectangular (5760×2880), so they drop onto the same sphere as the room scene.

**Decision.** The WebView gains an **`inspect` scene**: it swaps the sphere to a chosen
patient's close-up 360 bedside video for **free-look observation** (look around to spot
hazards; the class discusses). It is **facilitator-switched** from the tablet's new *Inspect*
tab or the operator bar, and **Back to room** returns to the challenge with ranking intact.
The cylinder-authoritative state ([ADR 0002](0002-cylinder-authoritative-state.md)) gains an
`inspect` field, omitted on non-inspection scenes so existing state shapes are unchanged.

**Why free-look (not interactive hazard markers / scoring).** Observation + discussion meets
the need now; clickable/scored hazards would require authoring the actual hazards and their
positions per patient — deferred until that content exists.

**Content gap.** Only **A, B, D, E** have bedside captures. **Patient C has no `.mov`** (C/D/E
came from a combined "CtoE" capture whose MP4 exports are byte-duplicates), so C is excluded
from inspection (`INSPECT_VIDEOS` / `INSPECT_IDS` omit it; the tablet says so). D and E proxies
were regenerated from their distinct `.mov` files (`Patient_D/E_Static.mp4`).

**Consequences.**
- Amends ADR 0001's "challenge only" boundary; opening/report/credits remain ICE-native.
- The inspection video's **default facing is untuned** — switching may land on a dark wall;
  on the cylinder the group turns to find the patient. A per-patient default-yaw (like
  `PATIENT_YAWS`) could be added during the cylinder tuning pass.
- `INSPECT_IDS` is duplicated in `tablet/data.js` per [ADR 0003](0003-tablet-self-contained.md),
  guarded by the content-consistency test.
- If a real bedside capture for C is produced, add it to `INSPECT_VIDEOS` + `INSPECT_IDS`.
