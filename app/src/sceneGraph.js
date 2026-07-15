// sceneGraph.js - content model for the WebView experience.
//
// Scope: (1) the scored prioritization challenge, and (2) a free-look bedside Inspection mode
// (per-patient close-up 360 stills for spotting what's unsafe / out of place). The
// opening/report/closer-views and the clinical info "media panels" remain a separate native
// Igloo UI section, NOT here. (See docs/adr/0001 + 0005.)
//
// Hotspot convention: yaw degrees (0 = front, +right, -180..180), pitch degrees (0 = horizon,
// + up). Tune patient yaws to match the room panorama on the cylinder.

const I = '../images/scenes/';   // Git-tracked equirectangular stills at the project root

// --- Patients --------------------------------------------------------------------------
// correctPriority: 1 = highest acuity / see first ... 5 = lowest. Conditions are shown only
// on the score screen (the challenge itself must not reveal them).
export const PATIENTS = Object.freeze({
  A: Object.freeze({ id: 'A', name: 'Patient A', condition: 'Back Surgery', correctPriority: 5 }),
  B: Object.freeze({ id: 'B', name: 'Patient B', condition: 'GI Bleed / Ulcer', correctPriority: 4 }),
  C: Object.freeze({ id: 'C', name: 'Patient C', condition: 'Hip Fracture / Blood Clot', correctPriority: 2 }),
  D: Object.freeze({ id: 'D', name: 'Patient D', condition: 'Hysterectomy / Fibroids', correctPriority: 3 }),
  E: Object.freeze({ id: 'E', name: 'Patient E', condition: 'Pneumonia', correctPriority: 1 }),
});

export const PATIENT_IDS = Object.freeze(['A', 'B', 'C', 'D', 'E']);

// Answer key, priority 1 -> 5:  E, C, D, B, A.
export const CORRECT_ORDER = Object.freeze(['E', 'C', 'D', 'B', 'A']);

// Where each patient hotspot sits in the room-static 360 video.
// Tuned from the labeled equirect screenshot "PAtient Locations.png".
export const PATIENT_YAWS = Object.freeze({ A: -33, B: 2, C: 36, D: 150, E: -170 });
export const PATIENT_PITCH = -9;

// The challenge background: a full-resolution equirectangular still from the room capture.
export const SCENE_IMAGES = Object.freeze({
  room: I + 'room-prioritization.jpg',
});

// Per-patient close-up 360 bedside stills for Inspection mode. Patient D's selected frame
// intentionally keeps the bedside vitals display visible.
export const INSPECT_IMAGES = Object.freeze({
  A: I + 'patient-a-inspect.jpg',
  B: I + 'patient-b-inspect.jpg',
  C: I + 'patient-c-inspect.jpg',
  D: I + 'patient-d-inspect-vitals.jpg',
  E: I + 'patient-e-inspect.jpg',
});
export const INSPECT_PATIENT_IDS = Object.freeze(['A', 'B', 'C', 'D', 'E']);

// --- Scenes ----------------------------------------------------------------------------
// The interactive challenge (run twice - baseline then scored, see challengeFlow.js), the
// review interlude between the two passes, the score reveal, and the bedside inspect mode.
// Challenge hotspots are generated per-state in main.js (they depend on which patients are
// still selectable and on the pending selection), so they are not listed statically here.
export const START_SCENE = 'welcome';

export const SCENES = Object.freeze({
  welcome: Object.freeze({
    id: 'welcome',
    title: 'Welcome',
    type: 'welcome',
    image: Object.freeze({ src: SCENE_IMAGES.room }),
    ambientAudio: true,
  }),
  challenge: Object.freeze({
    id: 'challenge',
    title: 'Prioritization Challenge',
    type: 'challenge-rank',
    image: Object.freeze({ src: SCENE_IMAGES.room }),
    ambientAudio: true,
  }),
  // Interlude between the baseline Challenge 1 and the scored Challenge 2. The cylinder parks on
  // the room while the facilitator runs the ICE-native review and safety-panel discussion;
  // the only control is "Start Challenge 2". See docs/adr/0008-two-challenge-flow.md.
  review: Object.freeze({
    id: 'review',
    title: 'Review & Discuss',
    type: 'holding',
    image: Object.freeze({ src: SCENE_IMAGES.room }),
    ambientAudio: true,
  }),
  score: Object.freeze({
    id: 'score',
    title: 'Your Result',
    type: 'score',
    image: Object.freeze({ src: SCENE_IMAGES.room }),
  }),
  inspect: Object.freeze({
    id: 'inspect',
    title: 'Bedside Safety Check',
    type: 'inspect',
    // The image src is chosen per-patient at render time from INSPECT_IMAGES[state.inspect].
    ambientAudio: true,
  }),
});

export function getScene(id) {
  const scene = SCENES[id];
  if (!scene) throw new Error(`Unknown scene id: ${id}`);
  return scene;
}
