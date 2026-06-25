# Two-pass prioritization: baseline Challenge 1 → review → scored Challenge 2

**Context.** The full simulation (see [docs/scene-media-map.md](../scene-media-map.md), from the
client outline) runs the ranking **twice**: an unscored **Challenge 1** to capture the group's
first instinct, then an ICE-native **Review** (answer clips + safety panels), then a scored
**Challenge 2** whose result drives the Correct Order Reveal. The WebView previously modelled a
single `challenge` scene that went straight to `score` on the 5th lock — no baseline pass, no
interlude.

**Decision.** The cylinder-authoritative state ([ADR 0002](0002-cylinder-authoritative-state.md))
gains a **`pass`** field (`1` = baseline, `2` = scored; default `1`, omitted from the wire when
`1` so existing state shapes are unchanged — same convention as `inspect`/`zoom`/`head`). A new
**`review` holding scene** sits between the two passes. The flow is:

```
challenge (pass 1) ─5 locks─▶ review ─advance─▶ challenge (pass 2) ─5 locks─▶ score (held) ─reveal─▶ score (answer key)
```

- On the 5th lock the resting scene is resolved by a pure helper
  `restingScene(complete, pass)` (`app/src/challengeFlow.js`): complete + pass 1 → `review`;
  complete + pass 2 → `score`; otherwise `challenge`.
- A new **`advance`** command/action (facilitator-triggered from the tablet or operator bar)
  leaves `review`, **clears the baseline ranking**, and starts `challenge` at pass 2.
- The score scene gates the answer key behind a **`revealed`** flag (default `false`, omitted on
  the wire until set). Completing pass 2 lands on the score scene *unrevealed* — the
  "Review Before Answers" hold showing only the group's locked-in ranking — and a new **`reveal`**
  command (facilitator-triggered) shows the recommended order. This is outline scenes 101 → 46 as
  two states of one scene, not two scenes (so `inspect`→`room` from a revealed score stays
  revealed rather than bouncing back to the hold).
- `reset` returns to a fresh pass-1 challenge for the next group.

**Why a holding scene, not review media in the WebView.** Per
[ADR 0001](0001-webview-owns-challenge-only.md) and the
[scene map decision](../scene-media-map.md) (2026-06-24), the Review's answer clips + hazard
panels are **ICE-native media**. The WebView's `review` scene is only a *gate*: it parks the
cylinder on the room with a "Start Challenge 2" control while the facilitator runs the ICE review.
No clips are authored into the web app.

**Why discard the baseline ranking.** Challenge 1 is a discussion prompt, not a scored artifact;
the debrief comparison (first vs. final) is owned by the facilitator/ICE. Persisting it is YAGNI
until a "compare your two rankings" feature is actually requested — the `pass` field leaves room
to add it without a reshape.

**Consequences.**
- `SCENE_IDS` gains `review`; `normalizeState` round-trips `pass`; `normalizeCommand` accepts
  `advance`. The default (pass 1, no review) wire shape is byte-identical to before.
- The facilitator runsheet (ADR 0001) gains a step: after Challenge 1, switch to ICE review, then
  tap **Start Challenge 2**.
- Reversing to a single-challenge flow is trivial (ignore `pass`, route `review`→`score`).
