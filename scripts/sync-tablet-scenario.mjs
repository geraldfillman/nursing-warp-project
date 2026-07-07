// Regenerate tablet/scenario.js from the authoritative Scenario source.

import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { NURSING_PRIORITIZATION_SCENARIO } from '../scenario/nursing-prioritization.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tablet', 'scenario.js');

const body = JSON.stringify(NURSING_PRIORITIZATION_SCENARIO, null, 2)
  .replace(/\n/g, '\n');

await writeFile(
  OUT,
  [
    '// Generated from scenario/nursing-prioritization.js by scripts/sync-tablet-scenario.mjs.',
    '// Edit the authoritative Scenario source, then regenerate this portable Tablet copy.',
    '',
    `export const NURSING_PRIORITIZATION_SCENARIO = Object.freeze(${body});`,
    '',
  ].join('\n'),
);

console.log(`Wrote ${path.relative(ROOT, OUT)}`);
