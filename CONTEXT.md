# Nursing Prioritization Simulation

A facilitator-led training exercise for nursing students, displayed on an Igloo
immersive cylinder. A group ranks five patients by clinical urgency; the system scores
their ranking against a fixed answer key. Originally a WarpVR scenario, now rebuilt as a
free, self-hosted Three.js web app because the WarpVR licence expires 2026-07-01.

## Domain language

**Prioritization Challenge**:
The scored exercise — rank the five patients 1→5, submit each pick (one attempt), then
see a score against the answer key. This is the *entire* scope of the WebView app.
_Avoid_: quiz, game, scenario (use "Challenge").

**Patient**:
One of five simulated patients (**A–E**) the group must rank. Each has a clinical
condition that determines its correct priority.

**Priority**:
A rank slot 1→5. **Priority 1 = highest acuity** (most urgent), Priority 5 = lowest.
_Avoid_: rank, position, place (use "Priority").

**Acuity**:
The clinical urgency of a patient's condition — the basis for the correct ordering.

**Answer Key**:
The fixed correct ordering of patients by priority: **1=E, 2=C, 3=D, 4=B, 5=A**
(`CORRECT_ORDER = ['E','C','D','B','A']`). A group's score is the count of priorities
that match the key. **Faculty-validated clinical content — do not change without clinical
sign-off.** Currently duplicated in `app/src/sceneGraph.js` and `tablet/data.js`; the two
copies must stay identical.
_Avoid_: solution, correct answer (use "Answer Key").

**Submit / Lock**:
Committing the current pick to a priority. **One attempt** — once submitted a priority
cannot be changed. After the 5th submit the score appears.

**Facilitator**:
The instructor running the session. Drives the Challenge from the Tablet; the group never
touches the controls directly.

**Inspection mode (Bedside Safety Check)**:
A free-look mode that swaps the cylinder to a single patient's close-up 360° bedside video so
the group can look around and spot what is unsafe or out of place. Facilitator-switched; "Back
to room" returns to the Challenge with ranking intact. Only **A, B, D, E** are inspectable —
**Patient C has no bedside capture**. Distinct from the scored Challenge (no ranking, no score).
_Avoid_: "patient view", "camera view" (use "Inspection mode" / "Bedside Safety Check").

**Magnifier**:
A 1×–5× zoom used within Inspection mode to read small hazards (rail latch, label, clamp). The
**zoom level** comes from the Tablet; the **focus** (where it magnifies) comes from the operator
dragging the preview. On the cylinder the whole image magnifies into the focused region; 1×
restores the normal free-look. Only active in Inspection mode.

## Platform language

**Igloo / ICE (Igloo Core Engine)**:
The immersive cylinder display and its driving software. ICE warps a flat source image
onto the curved cylinder.

**WebView**:
The ICE layer that hosts this web app and warps its output onto the cylinder.

**Igloo mode**:
The app rendering path used on the cylinder (`?igloo=1`). Outputs a full
**equirectangular (2:1)** frame; ICE applies only the **TruePerspective** effect.
_Avoid_: "cubemap" — the file `iglooCubemap.js` is a misnomer; the output is equirectangular,
chosen deliberately to avoid WarpVR's cube-face-order ambiguity.

**Hotspot**:
A clickable patient marker placed in the 360° scene by yaw/pitch angle (`PATIENT_YAWS`),
tuned to sit on the actual bed in the room video.

**Tablet**:
The facilitator's control dashboard (`/tablet/`), a separate web page that drives the
cylinder over the local LAN via the Node control server.
