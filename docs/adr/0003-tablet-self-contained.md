# The Tablet dashboard is intentionally self-contained (content duplicated)

**Context.** The answer key, patient list, and scoring function exist in the cylinder app
(`app/src/sceneGraph.js`, `quiz.js`) and are *duplicated* in `tablet/data.js`. The obvious
instinct is to extract one shared module both import.

**Decision.** Keep the duplication. The `tablet/` folder is deliberately standalone so it
can be copied and hosted anywhere (a spare tablet, a phone, a different static host)
without dragging in the `app/` source. Portability is valued over DRY here.

**Why.** The tablet is the facilitator's control surface; being able to drop it onto any
device with a browser and a LAN route to the server is worth more than removing a few
duplicated constants.

**Consequences.**
- The two copies of the answer key MUST stay identical, or the cylinder score screen and
  the tablet Result tab will disagree mid-class.
- **Guard — DONE (2026-06-24):** `app/tests/contentConsistency.test.mjs` asserts
  `tablet/data.js` `CORRECT_ORDER` + patient conditions match `app/src/sceneGraph.js` (and
  that the app's `CORRECT_ORDER` agrees with each patient's `correctPriority`). Drift now
  fails the test suite instead of surfacing live.
- A future dev will likely try to "fix" this duplication — this ADR is the answer to
  "why isn't this shared?"
