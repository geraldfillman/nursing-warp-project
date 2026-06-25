# Bedside magnifier — shared cylinder zoom via equirect windowing, operator-aimed

**Context.** The bedside Inspection mode ([ADR 0005](0005-bedside-inspection-mode.md)) needs to
resolve small hazards (a side-rail latch, a clamp, a label) that are hard to read at proxy
resolution even on the big cylinder. Two constraints shape the magnifier: the cylinder shows
the *whole* 360° with **no cursor/look direction**, and a full-frame zoom **warps the immersive
space** while active.

**Decision.** A **zoom level (1×–5×)** magnifies a `1/zoom` angular window of the equirect,
centred on a **focus** point. Because the cylinder has no look direction, the **operator preview
window** supplies the focus — it publishes its drag-look direction (throttled ~10/s) as
`state.focus` while zoomed; the cylinder centres its zoom there. The **tablet** sets the zoom
level via a `zoom` command. The operator preview itself zooms by **narrowing its camera FOV**
(telephoto); the cylinder zooms in the **equirect conversion shader** (`uZoom`/`uCenter`
uniforms in `iglooCubemap.js`). Zoom + focus are **view-only state** (omitted at 1×) that adjust
the render each frame without rebuilding the scene, and **reset to 1× on entering/leaving
inspection** and on submit/reset.

**Alternatives rejected.**
- **Loupe panel** (a floating magnified inset; less disorienting) — more render work for a
  second pass; deferred.
- **Operator-screen-only zoom** — the group on the cylinder wouldn't see the magnified detail,
  defeating a shared review.

**Consequences.**
- While zoomed, the immersive 360 is intentionally warped into a magnified slice; 1× restores
  the normal free-look.
- Re-aiming requires an **operator preview window** open on the control PC (the tablet sets the
  level; aiming is by drag). With no operator window, zoom centres on the front (yaw 0).
- `zoom`/`focus` ride through `normalizeState` so the Node relay preserves them; they are the
  first **view-only** fields, distinguished from content by `contentKey()` in `main.js`.
