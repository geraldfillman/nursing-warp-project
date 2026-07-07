# Nursing Prioritization Simulation

A facilitator-led training exercise for nursing students, displayed on an Igloo immersive
cylinder. A group assigns five Patients to Priorities by clinical urgency; the system scores
their ordering against a fixed Answer Key. Originally a WarpVR scenario, now rebuilt as a free,
self-hosted Three.js web app because the WarpVR licence expires 2026-07-01.

## Domain Language

**Prioritization Challenge**:
The scored exercise: assign the five Patients to Priorities 1-5, submit each pick once, then see a
score against the Answer Key. This is the entire scored scope of the WebView app.
_Avoid_: quiz, game, scenario (use "Challenge").

**Patient**:
One of five simulated Patients (A-E) the group must prioritize. Each has a clinical condition that
determines its correct Priority.

**Priority**:
A rank slot 1-5. **Priority 1 = highest acuity** (most urgent), Priority 5 = lowest.
_Avoid_: rank, position, place (use "Priority").

**Acuity**:
The clinical urgency of a Patient's condition, and the basis for the correct ordering.

**Answer Key**:
The fixed correct ordering of Patients by Priority: **1=E, 2=C, 3=D, 4=B, 5=A**
(`CORRECT_ORDER = ['E','C','D','B','A']`). A group's score is the count of Priorities that match
the key. **Faculty-validated clinical content: do not change without clinical sign-off.** The
authoritative copy lives in the Scenario source; the Tablet copy is generated from it so the
clinical facts do not drift.
_Avoid_: solution, correct answer (use "Answer Key").

**Scenario**:
The authoritative content package for this simulation: Patients, Answer Key, hotspot yaw/pitch,
Inspection mode media, and safety-item mappings. Edit `scenario/nursing-prioritization.js` first,
then regenerate the Tablet copy with `cd app && npm run sync:scenario`.
_Avoid_: scenario as a synonym for the scored Challenge.

**Submit / Lock**:
Committing the current pick to a Priority. One attempt: once submitted, a Priority cannot be
changed. After the fifth Submit, the next resting scene appears.

**Facilitator**:
The instructor running the session. Drives the Challenge from the Tablet; the group never touches
the controls directly.

**Inspection mode (Bedside Safety Check)**:
A free-look mode that swaps the cylinder to a single Patient's close-up 360-degree bedside video so
the group can look around and spot what is unsafe or out of place. Facilitator-switched; "Back to
room" returns to the Challenge with ranking intact. **All five Patients (A-E)** are inspectable.
Distinct from the scored Challenge (no ranking, no score).
_Avoid_: "patient view", "camera view" (use "Inspection mode" / "Bedside Safety Check").

**Magnifier**:
A 1x-5x zoom used within Inspection mode to read small hazards (rail latch, label, clamp). The
zoom level comes from the Tablet; the focus comes from the operator dragging the preview. On the
cylinder the whole image magnifies into the focused region; 1x restores the normal free-look. Only
active in Inspection mode.

## Platform Language

**Igloo / ICE (Igloo Core Engine)**:
The immersive cylinder display and its driving software. ICE warps a flat source image onto the
curved cylinder.

**WebView**:
The ICE layer that hosts this web app and warps its output onto the cylinder.

**Igloo mode**:
The app rendering path used on the cylinder (`?igloo=1`). Outputs a full **equirectangular (2:1)**
frame; ICE applies only the **TruePerspective** effect.
_Avoid_: "cubemap" - the file `iglooCubemap.js` is a misnomer; the output is equirectangular,
chosen deliberately to avoid WarpVR's cube-face-order ambiguity.

**Hotspot**:
A clickable Patient marker placed in the 360-degree scene by yaw/pitch angle (`PATIENT_YAWS`),
tuned to sit on the actual bed in the room video.

**Tablet**:
The Facilitator's control dashboard (`/tablet/`), a separate web page that drives the cylinder
over the local LAN via the Node control server.
