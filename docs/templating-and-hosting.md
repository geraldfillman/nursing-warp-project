# Turning this into a reusable template — and where to host it

This project is already structured as **engine + content + control surface**. That separation is
what makes it templatable, and it's why hosting it as a *web app* (locally or in the cloud) beats
authoring the whole experience inside the Igloo Core Engine. This doc describes (1) how to make it
a clean running template, (2) how to expand it, and (3) the hosting trade-offs.

---

## 1. What's already reusable vs. what's scenario-specific

| Layer | Files | Reusable? |
|-------|-------|-----------|
| **Engine** (renderer, 360 sphere, equirect output, hotspots, magnifier, true-perspective) | `app/src/main.js`, `iglooCubemap.js`, `hotspots.js`, `iglooPerspective.js` | ✅ scenario-agnostic |
| **Control plane** (commands, cylinder-authoritative state, SSE sync) | `app/src/controlProtocol.js`, `controlServer.js`, `sync.js`, `app/server.mjs` | ✅ scenario-agnostic |
| **Flow logic** (two-pass challenge, scoring) | `app/src/challengeFlow.js`, `quiz.js` | ◑ mostly generic |
| **Content** (patients, answer key, hotspability angles, videos, hazards, review clips) | `app/src/sceneGraph.js`, `tablet/data.js` | ❌ scenario-specific |
| **Control surface** (facilitator tablet UI) | `tablet/app.js`, `style.css` | ◑ generic shell, scenario data |
| **Deploy** (Windows service, asset junctions, hash manifest) | `deploy/setup.ps1`, `make-manifest.mjs` | ✅ reusable as-is |

The engine and control plane never need to change to build a *different* prioritization sim — only
the content does.

## 2. Making it a clean template

The one structural change that turns this from "a nursing sim" into "a scenario engine": **collapse
the two duplicated content sources into a single scenario file.** Today the answer key, patient set,
and hazard mapping live in *both* `app/src/sceneGraph.js` and `tablet/data.js`, kept in sync only by
`contentConsistency.test.mjs` + `hazards.test.mjs`.

**Steps:**
1. Define a `scenarios/<name>.json` schema: `{ patients[], correctOrder[], patientYaws, videos, inspectVideos, infoVideoIds, hazards, sceneText }`.
2. Have `sceneGraph.js` and `tablet/data.js` both *import/fetch* the active scenario (env var or `?scenario=` query) instead of hard-coding it. One source of truth → the consistency tests become a schema validation instead of a drift guard.
3. Add a tiny authoring checklist (`docs/authoring-a-scenario.md`): write the JSON, drop the 360 videos in `video/`, run `make-proxies.mjs`, run `make-manifest.mjs`, `npm test`. No engine edits.
4. Keep the 39-test suite green — it already pins the contract (protocol shape, bijection of hazards, answer-key/`correctPriority` agreement). Tests are the template's guardrail.

Result: a new immersive ranking exercise (triage, lab safety, equipment checks, any "rank/identify"
domain) ships as **one data file + a video folder**, fully version-controlled and testable.

## 3. How it can be expanded

- **Multiple scenarios** selectable from the tablet (the schema above enables this directly).
- **New scene types** beyond `challenge`/`review`/`score`/`inspect` — the scene dispatch in
  `main.js` + `SCENE_IDS` in `controlProtocol.js` are the extension points (e.g. a timed scene, a
  branching scene, a multi-step procedure).
- **Richer assessment**: the dismissed-but-scoped ideas — separate Challenge 1 / Challenge 2 tabs,
  an interactive image↔patient matching activity, and an **exportable score sheet** (print-to-PDF /
  PNG / CSV) — all live in the tablet + a `clip`/`revealed`-style state field.
- **Rosters & results**: add auth + per-cohort result capture (the control server already holds
  authoritative state; persist it to a DB instead of memory).
- **Analytics**: log every command/state transition (already flowing through one protocol) for
  debrief heatmaps and item-difficulty stats.
- **Accessibility / i18n**: scene text is centralized → straightforward to localize and to add
  captions/transcripts.
- **Multi-display**: the cylinder is just one `?igloo=1` client; additional displays or a student
  "second screen" are new SSE subscribers.

## 4. Hosting: local vs. cloud vs. all-in-ICE

The core architectural decision (ADR 0001): **ICE does projection + heavy 360 media playback; the
web app owns all interactivity** (state, scoring, hotspots, tablet control). Hosting is about *where
that web app runs* — independent of ICE still doing the warp.

### Option A — Author everything inside ICE (the old WarpVR way)
Hand-build every interaction as ICE/WarpVR scene nodes.
- ➖ No version control, no automated tests, no real logic (scoring/state/branching are painful),
  no LAN tablet control, brittle to edit, **vendor lock-in + licence cost** (the WarpVR licence
  expiring **2026-07-01** is the reason this rebuild exists).
- ➕ Nothing to host; one tool. Fine for *linear media*, wrong for *interactive logic*.

### Option B — Self-host the web app locally (current model, ADR 0004)
Node service on the ICE control PC (or a small LAN box), ICE WebView points at `localhost:8080`.
- ➕ **Works fully offline**; lowest latency for tablet↔cylinder; **student data stays on-prem**
  (privacy/FERPA-friendly); **zero recurring cost**; full control; survives venues with no/poor
  internet. Runs as an always-on Windows service.
- ➖ You maintain the PC/service; updates are manual tagged-bundle drops; single venue per install.

### Option C — Cloud-host the web app (Render/Fly/Railway/a container, **not** static hosts)
- ➕ Central content updates + CI/CD from the private repo; multi-site / multi-room from one
  deploy; accessible anywhere for authoring, demos, and remote facilitation; easy collaboration.
- ➖ **Requires reliable internet at the dome**; adds latency + an uptime dependency on live
  classes; recurring cost; **student data leaves premises**. Must be a host that supports a
  **long-lived Node process + Server-Sent Events** — static hosts (GitHub Pages/Netlify/Live
  Server) **cannot** serve `/command` `/state` `/events`, so tablet control dies silently
  (see `DEPLOY.md`).

### Recommendation — hybrid
- **Live sessions → local (B).** Reliability, latency, privacy, and offline operation matter most
  in the room.
- **Dev / authoring / demos / multi-site → cloud (C).** Iterate and review in the cloud (the repo
  is already on GitHub), then ship a tagged bundle to the local PC for go-live.
- **Never all-in-ICE for the interactivity (A).** Keep ICE for what it's best at — warping the
  image and playing big 360 media — and keep the logic in this versioned, tested web app. That
  decoupling is the whole point: portable, free, testable, and not locked to one display vendor.

> Net benefit of "web app + ICE WebView" over "everything in ICE": the experience becomes
> **software** — diffable, testable (39 tests today), reviewable, swappable in content, runnable on
> any browser/display, and free of per-seat licence risk — while ICE still does the projection it's
> uniquely good at.
