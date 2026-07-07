// sceneGraph.js - content adapter for the WebView experience.
//
// Scope: (1) the scored Prioritization Challenge, and (2) a free-look bedside Inspection mode
// (per-patient close-up 360 videos for spotting what's unsafe / out of place). The
// opening/report/closer-views and the clinical info media panels remain a separate native
// Igloo UI section, not here. See docs/adr/0001 and 0005.

import { NURSING_PRIORITIZATION_SCENARIO } from '../../scenario/nursing-prioritization.js';

const VW = 'video/web/'; // Chromium-friendly H.264 proxies via the app/video junction.
const scenario = NURSING_PRIORITIZATION_SCENARIO;

function mapByPatient(project) {
  return Object.freeze(Object.fromEntries(scenario.patients.map((patient) => [patient.id, project(patient)])));
}

// --- Patients --------------------------------------------------------------------------
// correctPriority: 1 = highest acuity / see first, 5 = lowest. Conditions are shown only
// on the score screen; the Challenge itself must not reveal them.
export const PATIENTS = mapByPatient((patient) => Object.freeze({
  id: patient.id,
  name: patient.name,
  condition: patient.condition,
  correctPriority: patient.correctPriority,
}));

export const PATIENT_IDS = Object.freeze(scenario.patients.map((patient) => patient.id));

// Answer Key, priority 1 -> 5.
export const CORRECT_ORDER = Object.freeze([...scenario.correctOrder]);

// Hotspot convention: yaw degrees (0 = front, +right, -180..180), pitch degrees (0 = horizon,
// + up). Tune patient yaws to match the actual room-static video on the cylinder.
export const PATIENT_YAWS = mapByPatient((patient) => patient.yaw);
export const PATIENT_PITCH = scenario.patientPitch;

// The Challenge background (the static room scene), as a fast proxy.
export const VIDEOS = Object.freeze({
  room: VW + scenario.videos.room,
});

// Per-patient close-up 360 bedside videos for the free-look Inspection mode.
export const INSPECT_VIDEOS = mapByPatient((patient) => VW + patient.inspectVideo);
export const INSPECT_PATIENT_IDS = Object.freeze(scenario.patients
  .filter((patient) => patient.inspectVideo)
  .map((patient) => patient.id));

// --- Scenes ----------------------------------------------------------------------------
// The interactive Challenge (run twice: baseline then scored), the review interlude between the
// two passes, the score reveal, and bedside Inspection mode. Challenge hotspots are generated
// per-state in main.js, so they are not listed statically here.
export const START_SCENE = 'challenge';

export const SCENES = Object.freeze({
  challenge: Object.freeze({
    id: 'challenge',
    title: 'Prioritization Challenge',
    type: 'challenge-rank',
    video: Object.freeze({ src: VIDEOS.room, loop: true }),
    ambientAudio: true,
  }),
  review: Object.freeze({
    id: 'review',
    title: 'Review & Discuss',
    type: 'holding',
    video: Object.freeze({ src: VIDEOS.room, loop: true }),
    ambientAudio: true,
  }),
  score: Object.freeze({
    id: 'score',
    title: 'Your Result',
    type: 'score',
    video: Object.freeze({ src: VIDEOS.room, loop: true }),
  }),
  inspect: Object.freeze({
    id: 'inspect',
    title: 'Bedside Safety Check',
    type: 'inspect',
    // The video src is chosen per-patient at render time from INSPECT_VIDEOS[state.inspect].
    ambientAudio: true,
  }),
});

export function getScene(id) {
  const scene = SCENES[id];
  if (!scene) throw new Error(`Unknown scene id: ${id}`);
  return scene;
}
