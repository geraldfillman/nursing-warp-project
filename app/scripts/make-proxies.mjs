// make-proxies.mjs — generate small, fast-loading, Chromium-friendly H.264 proxies of the
// large 360° source videos into video/web/. Run with no args to transcode everything, or
// pass keys to limit, e.g.:  node scripts/make-proxies.mjs opening room
//
// Uses the bundled static ffmpeg (npm: ffmpeg-static) — no system install needed.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../');          // project root
const outDir = path.join(root, 'video', 'web');
mkdirSync(outDir, { recursive: true });

const JOBS = [
  { key: 'opening', src: 'video/Opening_Scene_Loop.mp4', out: 'Opening_Scene_Loop.mp4' },
  { key: 'room', src: 'video/Room Static 30s.mov', out: 'Room_Static_30s.mp4', height: 1920, crf: 28, preset: 'veryfast' },
  { key: 'roomHigh', src: 'video/Room Static 30s.mov', out: 'Room_Static_30s_high.mp4', height: 4096, crf: 20, preset: 'slow' },
  { key: 'report', src: 'video/Report_ToStudents_1.mp4', out: 'Report_ToStudents_1.mp4' },
  // Bedside Inspection proxies — one per patient. A and B have individual MP4 sources; C, D and E
  // come from their own .mov captures (the combined CtoE MP4s are byte-duplicates and unused).
  // Patient C uses the "Bright" capture (the only distinct C bedside source).
  { key: 'patientA', src: 'video/Patient_A_Static.mp4', out: 'Patient_A_Static.mp4', height: 1920, crf: 24 },
  { key: 'patientB', src: 'video/Patient_B_Static.mp4', out: 'Patient_B_Static.mp4', height: 1920, crf: 24 },
  { key: 'patientC', src: 'video/Patient C Static Bright.mov', out: 'Patient_C_Static.mp4', height: 1920, crf: 24 },
  { key: 'patientD', src: 'video/Patient D Static.mov', out: 'Patient_D_Static.mp4', height: 1920, crf: 24 },
  { key: 'patientE', src: 'video/Patient E Static.mov', out: 'Patient_E_Static.mp4', height: 1920, crf: 24 },
  { key: 'credits', src: 'video/Credits.mp4', out: 'Credits.mp4' },
];

const filter = process.argv.slice(2);
const jobs = filter.length ? JOBS.filter((j) => filter.includes(j.key)) : JOBS;
const mb = (p) => (statSync(p).size / 1048576).toFixed(1) + ' MB';

for (const j of jobs) {
  const src = path.join(root, j.src);
  const out = path.join(outDir, j.out);
  if (!existsSync(src)) { console.log(`SKIP (missing source): ${j.src}`); continue; }
  process.stdout.write(`transcoding ${j.key} … `);
  const r = spawnSync(ffmpeg, [
    '-y', '-i', src,
    '-vf', `scale=-2:${j.height || 1920}`,         // cap height (equirect), keep aspect
    '-c:v', 'libx264', '-preset', j.preset || 'veryfast', '-crf', String(j.crf || 28), '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
    out,
  ], { stdio: ['ignore', 'ignore', 'ignore'] });
  console.log(r.status === 0 ? `ok  (${mb(out)}  ${j.src.split('/').pop()})` : `FAILED (exit ${r.status})`);
}
console.log('proxies written to video/web/');
