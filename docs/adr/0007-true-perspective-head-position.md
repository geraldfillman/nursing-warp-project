# True perspective — custom head position via content-sphere parallax, tablet-driven

**Context.** Igloo Vision's *true perspective* renders the scene from the viewer's actual eye
position `{x,y,z}` inside the cylinder, so the projection stays geometrically correct from where
someone stands rather than only from the dead centre. The `IglooCamera` template in the Igloo
projects (`igloo_demo_templates/Igloo Camera`, True Perspective XML v2) models this as a cylinder
(radius 3.0 m, height 2.2 m) plus an `eye` offset. We want that control on the **tablet dashboard**,
alongside — not replacing — the bedside magnifier ([ADR 0006](0006-bedside-magnifier.md)).

The user picked **port the IglooCamera math into the app** over driving the proprietary Igloo Core
Engine (ports 10000/10002), whose control API is not available in the repos, and over the
audience-interaction bridge (orientation only). So the WebView owns the head-position warp.

**Key limitation surfaced first.** Our content is a **cubemap environment** (the video sphere, at
effectively infinite distance). Moving the eye therefore gives **parallax/perspective correction,
not magnification** — you cannot "lean in" to enlarge a bedside detail. Head position and the
magnifier are *orthogonal*, so the magnifier is kept; both compose in the render.

**Decision.** Treat the scene content as living on a sphere of radius `D` (the real
`SPHERE_RADIUS = 500`). For each output pixel the centred direction `dir0` maps to a content point
`P = D · dir0`; from a moved eye that point is seen along `normalize(P − eye)`.
- At `eye = (0,0,0)` this is **exactly `dir0`** — byte-identical to the previous output — so the
  default cylinder deployment (neutral equirect → ICE TruePerspective) is unchanged.
- A head position in **metres** is scaled to scene units by `SPHERE_RADIUS / 3.0 m`
  (`eyeMetresToScene`, ported cylinder radius), so a 1 m move yields the same ~19° parallax it
  would in the real 3 m Igloo, independent of scene scale.
- The warp is applied in the **equirect conversion shader** (`uEye`/`uContentR` in
  `iglooCubemap.js`) on the cylinder, and by **physically moving the preview camera** on the
  operator window — real parallax in both paths.
- The **tablet** sets the eye with X/Y/Z sliders (`head` command); travel is clamped to a safe box
  inside the cylinder (`±1.5 m` lateral/depth, `±0.8 m` vertical) in `iglooPerspective.js`.
- `head` is a **view-only, per-bedside calibration** field: omitted when centred (wire shape
  unchanged) and not part of `contentKey()` (no scene rebuild). It sticks while the same patient
  view stays up, but **any scene/patient change re-centres it** (entering/switching/leaving a
  bedside, submit, reset) — mirroring the magnifier's reset-to-1× on the same transitions, so
  students who move away from a patient always start the next view from the default eye.

**Relationship to [ADR 0001](0001-webview-owns-challenge-only.md).** That ADR keeps projection in
ICE and challenge logic in the WebView. This extends the boundary: the WebView now also bakes the
*eye-offset* into the emitted equirect. There is no double-warp — ICE's TruePerspective still maps
the (now parallax-shifted) equirect onto the physical cylinder for a centred viewer; our offset
lives in the content, not in a second cylinder warp. When `eye = 0` the emitted frame is identical
to before, so existing ICE configuration needs no change.

**Alternatives rejected.**
- **Drive the Igloo Core Engine eye API** — no documented control surface in the repos; would
  couple the demo to a proprietary binary.
- **Replace the magnifier with head 'forward' = zoom** — conflates two physically distinct
  controls; with content at infinity a head move cannot magnify, so it would mislead.

**Consequences.**
- Head position gives correct *perspective/parallax*, never magnification — the magnifier remains
  the tool for fine bedside detail.
- Parallax is exact only for content on the `SPHERE_RADIUS` sphere (the video) and approximate for
  overlays at other radii (hotspots/text) — acceptable for the demo.
- `head` rides through `normalizeState`/`serialize`, joining `zoom`/`focus` as the view-only fields
  the Node relay preserves and `contentKey()` ignores.
