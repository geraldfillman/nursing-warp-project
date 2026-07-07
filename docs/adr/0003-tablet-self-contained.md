# The Tablet dashboard keeps a portable Scenario copy

**Context.** The Tablet needs Patient, Answer Key, Inspection mode, and safety-item content, but it
also needs to remain easy to copy as a standalone folder for facilitator devices. A runtime import
from the cylinder app would make the Tablet less portable.

**Decision.** Keep `tablet/` self-contained, but do not hand-maintain duplicate clinical facts. The
authoritative Scenario lives in `scenario/nursing-prioritization.js`; `tablet/scenario.js` is a
generated local copy produced by `cd app && npm run sync:scenario`. `tablet/data.js` adapts that
local copy for the dashboard.

**Why.**
- The Tablet stays portable: copying `tablet/` still brings the data it needs.
- Clinical facts have one edit point, reducing drift risk around the Answer Key and safety items.
- The generated copy is easy to verify in tests and easy to regenerate before packaging.

**Consequences.**
- Scenario edits start in `scenario/nursing-prioritization.js`, then regenerate
  `tablet/scenario.js`.
- `app/tests/scenarioContent.test.mjs` asserts the generated Tablet copy matches the authoritative
  Scenario.
- `app/tests/contentConsistency.test.mjs` still guards the app and Tablet adapter outputs so the
  cylinder score screen and Tablet Result tab cannot drift silently.
