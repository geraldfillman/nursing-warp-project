import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CYLINDER,
  HEAD_MAX_XZ,
  HEAD_MAX_Y,
  clampHead,
  isHeadCentred,
  eyeMetresToScene,
} from '../src/iglooPerspective.js';

// Mirror of the equirect fragment shader's direction math (iglooCubemap.js FRAG), so we can
// assert the true-perspective reprojection in plain JS: content point P = R*dir0, viewed from
// the moved eye along normalize(P - eye).
function sampleDir(lon, lat, eye, contentR) {
  const cl = Math.cos(lat);
  const dir0 = [cl * Math.sin(lon), Math.sin(lat), -cl * Math.cos(lon)];
  const p = [contentR * dir0[0] - eye.x, contentR * dir0[1] - eye.y, contentR * dir0[2] - eye.z];
  const len = Math.hypot(p[0], p[1], p[2]);
  return { dir: [p[0] / len, p[1] / len, p[2] / len], dir0 };
}

test('clampHead clamps to the cylinder travel box and defaults non-numbers', () => {
  assert.deepEqual(clampHead({ x: 99, y: 99, z: -99 }), { x: HEAD_MAX_XZ, y: HEAD_MAX_Y, z: -HEAD_MAX_XZ });
  assert.deepEqual(clampHead({ x: 0.5, y: -0.2, z: 1 }), { x: 0.5, y: -0.2, z: 1 });
  assert.deepEqual(clampHead({ x: 'nope' }), { x: 0, y: 0, z: 0 });
  assert.deepEqual(clampHead(null), { x: 0, y: 0, z: 0 });
});

test('isHeadCentred is true only at the origin', () => {
  assert.equal(isHeadCentred({ x: 0, y: 0, z: 0 }), true);
  assert.equal(isHeadCentred(null), true);
  assert.equal(isHeadCentred({ x: 0.1, y: 0, z: 0 }), false);
});

test('eyeMetresToScene scales by sphereRadius / cylinder radius', () => {
  const sphereR = 500;
  const scale = sphereR / CYLINDER.radius;   // 500 / 3
  assert.deepEqual(eyeMetresToScene({ x: 1, y: 0, z: -0.5 }, sphereR), { x: scale, y: 0, z: -0.5 * scale });
  // Out-of-range metres are clamped before scaling.
  assert.deepEqual(eyeMetresToScene({ x: 99, y: 0, z: 0 }, sphereR), { x: HEAD_MAX_XZ * scale, y: 0, z: 0 });
});

test('true-perspective reprojection is the identity at the centred eye', () => {
  const eye = { x: 0, y: 0, z: 0 };
  for (const [lon, lat] of [[0, 0], [1.2, -0.4], [-2.5, 0.7]]) {
    const { dir, dir0 } = sampleDir(lon, lat, eye, 500);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(dir[i] - dir0[i]) < 1e-9, `axis ${i} unchanged at centre`);
  }
});

test('moving the eye produces correct parallax (content shifts opposite to the head)', () => {
  const contentR = 500;
  // Looking straight ahead (lon=lat=0 -> dir0 = (0,0,-1)); move the eye to the right (+x).
  const { dir } = sampleDir(0, 0, eyeMetresToScene({ x: 1, y: 0, z: 0 }, contentR), contentR);
  // The forward content point should now appear to the LEFT of centre (dir.x < 0).
  assert.ok(dir[0] < 0, `expected leftward shift, got dir.x=${dir[0]}`);
  // Raising the eye (+y) should push the forward point downward (dir.y < 0).
  const { dir: up } = sampleDir(0, 0, eyeMetresToScene({ x: 0, y: 0.5, z: 0 }, contentR), contentR);
  assert.ok(up[1] < 0, `expected downward shift, got dir.y=${up[1]}`);
});
