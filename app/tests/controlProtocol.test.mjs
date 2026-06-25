import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeCommand,
  normalizeState,
  commandToAction,
} from '../src/controlProtocol.js';

test('normalizes valid tablet commands', () => {
  assert.deepEqual(normalizeCommand({ type: 'select', patient: 'C' }), {
    type: 'select',
    patient: 'C',
  });
  assert.deepEqual(normalizeCommand({ type: 'submit' }), { type: 'submit' });
  assert.deepEqual(normalizeCommand({ type: 'reset' }), { type: 'reset' });
});

test('rejects invalid tablet commands', () => {
  assert.throws(() => normalizeCommand({ type: 'select' }), /patient is required/);
  assert.throws(() => normalizeCommand({ type: 'select', patient: 'Z' }), /unknown patient/);
  assert.throws(() => normalizeCommand({ type: 'dance' }), /unknown command/);
  assert.throws(() => normalizeCommand(null), /command must be an object/);
});

test('maps normalized commands to existing app actions', () => {
  assert.deepEqual(commandToAction({ type: 'select', patient: 'A' }), {
    type: 'select',
    patient: 'A',
  });
  assert.deepEqual(commandToAction({ type: 'submit' }), { type: 'submit' });
  assert.deepEqual(commandToAction({ type: 'reset' }), { type: 'reset' });
});

test('normalizes scenario state for LAN clients', () => {
  assert.deepEqual(normalizeState({ sceneId: 'challenge', picks: ['E'], pending: 'C' }), {
    sceneId: 'challenge',
    picks: ['E'],
    pending: 'C',
  });
  assert.deepEqual(normalizeState({ sceneId: 'score', picks: ['E', 'C', 'D', 'B', 'A'] }), {
    sceneId: 'score',
    picks: ['E', 'C', 'D', 'B', 'A'],
    pending: null,
  });
  assert.throws(() => normalizeState({ sceneId: 'challenge', picks: ['E', 'E'] }), /duplicate patient/);
});

test('normalizes the advance (start next challenge) command', () => {
  assert.deepEqual(normalizeCommand({ type: 'advance' }), { type: 'advance' });
  assert.deepEqual(commandToAction({ type: 'advance' }), { type: 'advance' });
});

test('normalizes the reveal (show answer key) command', () => {
  assert.deepEqual(normalizeCommand({ type: 'reveal' }), { type: 'reveal' });
  assert.deepEqual(commandToAction({ type: 'reveal' }), { type: 'reveal' });
});

test('round-trips the revealed flag on the score scene, omitting it until revealed', () => {
  const picks = ['E', 'C', 'D', 'B', 'A'];
  // Before the facilitator reveals: the score scene carries no `revealed` (the "review before
  // answers" hold), so the pre-reveal state shape is unchanged across the wire.
  assert.equal('revealed' in normalizeState({ sceneId: 'score', picks, pending: null, pass: 2 }), false);
  // After reveal: the flag rides across the wire.
  assert.deepEqual(
    normalizeState({ sceneId: 'score', picks, pending: null, pass: 2, revealed: true }),
    { sceneId: 'score', picks, pending: null, pass: 2, revealed: true },
  );
});

test('round-trips the challenge pass, omitting it on the baseline (default 1)', () => {
  // The scored second pass carries pass: 2 across the wire.
  assert.deepEqual(
    normalizeState({ sceneId: 'challenge', picks: [], pending: null, pass: 2 }),
    { sceneId: 'challenge', picks: [], pending: null, pass: 2 },
  );
  // The review interlude is a valid scene and also carries the pass.
  assert.deepEqual(
    normalizeState({ sceneId: 'review', picks: ['E', 'C', 'D', 'B', 'A'], pending: null, pass: 1 }),
    { sceneId: 'review', picks: ['E', 'C', 'D', 'B', 'A'], pending: null },
  );
  // Baseline pass (1, or absent) is omitted so the default state shape is unchanged.
  assert.equal('pass' in normalizeState({ sceneId: 'challenge', picks: [], pending: null }), false);
  assert.equal('pass' in normalizeState({ sceneId: 'challenge', picks: [], pending: null, pass: 1 }), false);
});

test('normalizes the clip (play/stop review video) command', () => {
  // With a patient: play that patient's review clip on the cylinder.
  assert.deepEqual(normalizeCommand({ type: 'clip', patient: 'A' }), { type: 'clip', patient: 'A' });
  assert.deepEqual(commandToAction({ type: 'clip', patient: 'A' }), { type: 'clip', patient: 'A' });
  // Without a patient: stop/close the overlay.
  assert.deepEqual(normalizeCommand({ type: 'clip' }), { type: 'clip', patient: null });
  assert.deepEqual(commandToAction({ type: 'clip' }), { type: 'clip', patient: null });
  // Invalid patient is rejected.
  assert.throws(() => normalizeCommand({ type: 'clip', patient: 'Z' }), /unknown patient/);
});

test('round-trips the clip (playing review video) state, omitted when none', () => {
  assert.deepEqual(
    normalizeState({ sceneId: 'inspect', picks: [], pending: null, inspect: 'A', clip: 'A' }),
    { sceneId: 'inspect', picks: [], pending: null, inspect: 'A', clip: 'A' },
  );
  // Omitted when no clip is playing, so the default state shape is unchanged across the wire.
  assert.equal('clip' in normalizeState({ sceneId: 'challenge', picks: [], pending: null }), false);
  // A clip must name a valid patient.
  assert.throws(() => normalizeState({ sceneId: 'inspect', picks: [], pending: null, inspect: 'A', clip: 'Z' }), /unknown patient/);
});

test('normalizes inspection commands', () => {
  assert.deepEqual(normalizeCommand({ type: 'inspect', patient: 'D' }), { type: 'inspect', patient: 'D' });
  assert.deepEqual(normalizeCommand({ type: 'room' }), { type: 'room' });
  assert.throws(() => normalizeCommand({ type: 'inspect' }), /patient is required/);
  assert.throws(() => normalizeCommand({ type: 'inspect', patient: 'Z' }), /unknown patient/);
});

test('maps inspection commands to actions', () => {
  assert.deepEqual(commandToAction({ type: 'inspect', patient: 'B' }), { type: 'inspect', patient: 'B' });
  assert.deepEqual(commandToAction({ type: 'room' }), { type: 'room' });
});

test('normalizes + clamps zoom commands', () => {
  assert.deepEqual(normalizeCommand({ type: 'zoom', level: 2.5 }), { type: 'zoom', level: 2.5 });
  assert.deepEqual(normalizeCommand({ type: 'zoom', level: 99 }), { type: 'zoom', level: 5 });   // clamp max
  assert.deepEqual(normalizeCommand({ type: 'zoom', level: 0.1 }), { type: 'zoom', level: 1 });  // clamp min
  assert.deepEqual(commandToAction({ type: 'zoom', level: 3 }), { type: 'zoom', level: 3 });
  assert.throws(() => normalizeCommand({ type: 'zoom' }), /level is required/);
});

test('normalizes + clamps head (true-perspective) commands', () => {
  // A centred head normalizes to the origin triple.
  assert.deepEqual(normalizeCommand({ type: 'head' }), { type: 'head', x: 0, y: 0, z: 0 });
  // In-range values pass through; commandToAction carries the same {x,y,z}.
  assert.deepEqual(normalizeCommand({ type: 'head', x: 1, y: -0.5, z: 0.25 }), { type: 'head', x: 1, y: -0.5, z: 0.25 });
  assert.deepEqual(commandToAction({ type: 'head', x: 1, y: -0.5, z: 0.25 }), { type: 'head', x: 1, y: -0.5, z: 0.25 });
  // Out-of-range axes clamp to the cylinder travel box (±1.5 x/z, ±0.8 y).
  assert.deepEqual(normalizeCommand({ type: 'head', x: 9, y: 9, z: -9 }), { type: 'head', x: 1.5, y: 0.8, z: -1.5 });
  // Non-numeric axes fall back to centred rather than NaN.
  assert.deepEqual(normalizeCommand({ type: 'head', x: 'nope' }), { type: 'head', x: 0, y: 0, z: 0 });
});

test('normalizes head state, omitted when centred', () => {
  assert.deepEqual(
    normalizeState({ sceneId: 'inspect', picks: [], pending: null, inspect: 'A', head: { x: 1, y: 0, z: -0.4 } }),
    { sceneId: 'inspect', picks: [], pending: null, inspect: 'A', head: { x: 1, y: 0, z: -0.4 } },
  );
  // Out-of-range head clamps in state too.
  assert.deepEqual(
    normalizeState({ sceneId: 'inspect', picks: [], pending: null, inspect: 'A', head: { x: 99, y: -99, z: 0 } }).head,
    { x: 1.5, y: -0.8, z: 0 },
  );
  // Centred (or absent) head is omitted so the default state shape is unchanged across the wire.
  assert.equal('head' in normalizeState({ sceneId: 'challenge', picks: [], pending: null }), false);
  assert.equal('head' in normalizeState({ sceneId: 'inspect', picks: [], pending: null, inspect: 'A', head: { x: 0, y: 0, z: 0 } }), false);
});

test('normalizes magnifier state (zoom + focus), omitted at 1x', () => {
  assert.deepEqual(
    normalizeState({ sceneId: 'inspect', picks: [], pending: null, inspect: 'A', zoom: 2, focus: { yaw: 1.2, pitch: -0.3 } }),
    { sceneId: 'inspect', picks: [], pending: null, inspect: 'A', zoom: 2, focus: { yaw: 1.2, pitch: -0.3 } },
  );
  // At 1x (default), zoom + focus are omitted so existing state shapes are unchanged.
  assert.equal('zoom' in normalizeState({ sceneId: 'challenge', picks: [], pending: null }), false);
  assert.equal('focus' in normalizeState({ sceneId: 'challenge', picks: [], pending: null }), false);
});

test('normalizes inspection state and preserves ranking underneath', () => {
  // The inspected patient rides alongside the (preserved) challenge picks.
  assert.deepEqual(normalizeState({ sceneId: 'inspect', picks: ['E'], pending: null, inspect: 'A' }), {
    sceneId: 'inspect',
    picks: ['E'],
    pending: null,
    inspect: 'A',
  });
  // `inspect` is omitted (not null) on non-inspection scenes, so existing state shapes are unchanged.
  assert.equal('inspect' in normalizeState({ sceneId: 'challenge', picks: [], pending: null }), false);
  // An inspection scene must name a valid patient.
  assert.throws(() => normalizeState({ sceneId: 'inspect', picks: [], pending: null }), /inspect/);
  assert.throws(() => normalizeState({ sceneId: 'inspect', picks: [], pending: null, inspect: 'Z' }), /unknown patient/);
});
