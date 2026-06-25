// challengeFlow.js — pure scene-resolution for the two-pass prioritization flow.
//
// The ranking runs twice (see docs/adr/0008-two-challenge-flow.md):
//   pass 1 (baseline, unscored) → on completion, the ICE-native Review interlude
//   pass 2 (scored)             → on completion, the score reveal
// Kept pure + dependency-free so the routing rule is unit-testable away from the
// THREE/DOM-coupled player in main.js.

export const CHALLENGE_PASSES = Object.freeze({ BASELINE: 1, SCORED: 2 });

// Is this the scored second pass? Anything other than 2 (incl. undefined) is the baseline.
export function isScoredPass(pass) {
  return pass === CHALLENGE_PASSES.SCORED;
}

// The resting (non-inspection) scene given ranking completion + which pass we're on.
// Incomplete → keep ranking. Complete → score on the scored pass, else the review interlude.
export function restingScene(complete, pass) {
  if (!complete) return 'challenge';
  return isScoredPass(pass) ? 'score' : 'review';
}
