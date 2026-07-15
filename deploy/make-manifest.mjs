// make-manifest.mjs â€” run on the build machine during deploy prep, BEFORE zipping the bundle.
//
//   cd "Nursing Warp Project" && node deploy/make-manifest.mjs
//
// Computes SHA-256 + byte size of the runtime-critical assets and writes
// deploy/assets.manifest.json. setup.ps1 re-verifies these on the control PC, so a missing or
// truncated scene image fails the deploy loudly instead of
// surfacing as a black cylinder mid-session.

import { createHash } from 'node:crypto';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Relative to the project root. The scene stills and vendored Three.js are the assets most likely
// to be truncated or forgotten in a hand-assembled offline bundle; the entrypoints confirm the
// bundle has the expected shape.
const ASSETS = [
  'images/scenes/room-prioritization.jpg',
  'images/scenes/patient-a-inspect.jpg',
  'images/scenes/patient-b-inspect.jpg',
  'images/scenes/patient-c-inspect.jpg',
  'images/scenes/patient-d-inspect-vitals.jpg',
  'images/scenes/patient-e-inspect.jpg',
  'app/vendor/three.module.js',
  'app/index.html',
  'app/server.mjs',
  'app/src/controlProtocol.js',
  'app/src/controlServer.js',
  'app/src/main.js',
  'app/src/sceneGraph.js',
  'student/index.html',
  'student/style.css',
  'student/app.js',
  'tablet/index.html',
  'tablet/app.js',
  'tablet/style.css',
  'tablet/data.js',
];

async function sha256(file) {
  return createHash('sha256').update(await readFile(file)).digest('hex');
}

const assets = {};
const missing = [];
for (const rel of ASSETS) {
  const abs = path.join(ROOT, rel);
  try {
    const info = await stat(abs);
    assets[rel] = { sha256: await sha256(abs), bytes: info.size };
  } catch {
    missing.push(rel);
  }
}

if (missing.length) {
  console.error('Cannot build manifest â€” missing asset(s):');
  for (const m of missing) console.error('  - ' + m);
  console.error('Restore the missing Git-tracked scene image(s) before deploying.');
  process.exit(1);
}

const out = path.join(ROOT, 'deploy', 'assets.manifest.json');
await writeFile(out, JSON.stringify({ version: 1, assets }, null, 2) + '\n');
console.log(`Wrote ${path.relative(ROOT, out)} â€” ${Object.keys(assets).length} assets:`);
for (const [rel, m] of Object.entries(assets)) {
  console.log(`  ${m.sha256.slice(0, 12)}â€¦  ${String(m.bytes).padStart(10)}  ${rel}`);
}
