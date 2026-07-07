// data.js - content adapter for the Tablet dashboard.
//
// The clinical facts come from tablet/scenario.js, a generated local copy of the authoritative
// Scenario source. That keeps tablet/ portable while avoiding hand-maintained duplicate content.

import { NURSING_PRIORITIZATION_SCENARIO } from './scenario.js';

const scenario = NURSING_PRIORITIZATION_SCENARIO;

// Paths resolve via the tablet/images and tablet/video junctions, so they work whether the
// server is rooted at the project folder or at tablet/.
const imagePath = (file) => `images/${file}`;
const videoPath = (file) => `video/web/${file}`;

export const PATIENTS = scenario.patients.map(({ id, name, condition }) => ({ id, name, condition }));

// Answer Key, priority 1 -> 5.
export const CORRECT_ORDER = [...scenario.correctOrder];

export const PRIORITY_LABELS = ['1st (highest acuity)', '2nd', '3rd', '4th', '5th (lowest)'];

// Patients with a close-up 360 bedside video for Inspection mode.
export const INSPECT_IDS = scenario.patients
  .filter((patient) => patient.inspectVideo)
  .map((patient) => patient.id);

// The 10 clinical reference cards (tap to view the full image).
export const INFO_CARDS = scenario.infoCards.map(({ id, label, image }) => ({
  id,
  label,
  image: imagePath(image),
}));

// The two out-of-place / unsafe items at each patient's bedside, as INFO_CARDS ids.
export const PATIENT_HAZARDS = Object.fromEntries(
  scenario.patients.map((patient) => [patient.id, [...patient.hazards]]),
);

// The INFO_CARD objects for a patient's two safety items, in order. Unknown patient -> [].
export function hazardsFor(patientId) {
  const ids = PATIENT_HAZARDS[patientId] || [];
  return ids.map((id) => INFO_CARDS.find((card) => card.id === id)).filter(Boolean);
}

// Optional: the shift-report video (web proxy). It is a 360-degree equirectangular clip, so it
// looks distorted on a flat screen; the value here is the spoken report. Set to '' to hide it.
export const REPORT_VIDEO = videoPath(scenario.videos.report);

export function scoreRanking(ranking) {
  let correct = 0;
  const rows = CORRECT_ORDER.map((pid, i) => {
    const you = ranking[i] || null;
    const ok = you === pid;
    if (ok) correct += 1;
    return { priority: i + 1, you, correctId: pid, ok };
  });
  return { correct, total: CORRECT_ORDER.length, rows };
}

export const byId = (pid) => PATIENTS.find((patient) => patient.id === pid);
