import test from 'node:test';
import assert from 'node:assert/strict';

import { restingScene, isScoredPass, CHALLENGE_PASSES } from '../src/challengeFlow.js';

test('an incomplete ranking always rests on the challenge, regardless of pass', () => {
  assert.equal(restingScene(false, CHALLENGE_PASSES.BASELINE), 'challenge');
  assert.equal(restingScene(false, CHALLENGE_PASSES.SCORED), 'challenge');
});

test('completing the baseline pass routes to the review interlude, not the score', () => {
  assert.equal(restingScene(true, CHALLENGE_PASSES.BASELINE), 'review');
});

test('completing the scored pass routes to the score reveal', () => {
  assert.equal(restingScene(true, CHALLENGE_PASSES.SCORED), 'score');
});

test('an unknown/absent pass is treated as the baseline (default 1)', () => {
  assert.equal(restingScene(true, undefined), 'review');
  assert.equal(isScoredPass(undefined), false);
  assert.equal(isScoredPass(1), false);
  assert.equal(isScoredPass(2), true);
});
