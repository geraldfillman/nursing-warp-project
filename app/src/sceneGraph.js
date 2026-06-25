// sceneGraph.js — content model for the WebView experience.
//
// Scope: (1) the scored prioritization challenge, and (2) a free-look bedside Inspection mode
// (per-patient close-up 360 videos for spotting what's unsafe / out of place). The
// opening/report/closer-views and the clinical info "media panels" remain a separate native
// Igloo UI section, NOT here. (See docs/adr/0001 + 0005.)
//
// Hotspot convention: yaw degrees (0 = front, +right, -180..180), pitch degrees (0 = horizon,
// + up). Tune patient yaws to match the actual room-static video on the cylinder.

const VW = 'video/web/';   // Chromium-friendly H.264 proxies (resolves via the app/video junction)

// --- Patients --------------------------------------------------------------------------
// correctPriority: 1 = highest acuity / see first … 5 = lowest. Conditions are shown only
// on the score screen (the challenge itself must not reveal them).
export const PATIENTS = Object.freeze({
  A: Object.freeze({ id: 'A', name: 'Patient A', condition: 'Back Surgery', correctPriority: 5 }),
  B: Object.freeze({ id: 'B', name: 'Patient B', condition: 'GI Bleed / Ulcer', correctPriority: 4 }),
  C: Object.freeze({ id: 'C', name: 'Patient C', condition: 'Hip Fracture / Blood Clot', correctPriority: 2 }),
  D: Object.freeze({ id: 'D', name: 'Patient D', condition: 'Hysterectomy / Fibroids', correctPriority: 3 }),
  E: Object.freeze({ id: 'E', name: 'Patient E', condition: 'Pneumonia', correctPriority: 1 }),
});

export const PATIENT_IDS = Object.freeze(['A', 'B', 'C', 'D', 'E']);

// Answer key, priority 1 → 5:  E, C, D, B, A.
export const CORRECT_ORDER = Object.freeze(['E', 'C', 'D', 'B', 'A']);

// Where each patient hotspot sits in the room-static 360 video.
// Tuned from the labeled equirect screenshot "PAtient Locations.png".
export const PATIENT_YAWS = Object.freeze({ A: -33, B: 2, C: 36, D: 150, E: -170 });
export const PATIENT_PITCH = -9;

// The challenge background (the static room scene), as a fast proxy.
export const VIDEOS = Object.freeze({
  room: VW + 'Room_Static_30s_high.mp4',
});

// Per-patient close-up 360 bedside videos for the free-look Inspection mode. All five patients
// are inspectable; C uses its "Bright" capture (see make-proxies.mjs + ADR 0005).
export const INSPECT_VIDEOS = Object.freeze({
  A: VW + 'Patient_A_Static.mp4',
  B: VW + 'Patient_B_Static.mp4',
  C: VW + 'Patient_C_Static.mp4',
  D: VW + 'Patient_D_Static.mp4',
  E: VW + 'Patient_E_Static.mp4',
});
export const INSPECT_PATIENT_IDS = Object.freeze(['A', 'B', 'C', 'D', 'E']);

// Per-patient review/answer clips, played as a 2D YouTube overlay on the cylinder when the
// facilitator taps "Play review on Igloo" during inspection (see controlProtocol `clip` command +
// the overlay in main.js). YouTube can't texture the 360 sphere, so these are a flat iframe layer.
// NOTE: requires internet on the cylinder PC, and embedding must be enabled on each video.
export const INFO_VIDEO_IDS = Object.freeze({
  A: 'ipO3U61hang',
  B: 'Li2qtU0DQ7Y',
  C: 'YlpS3ui62RM',
  D: 'zfWz54T-Cq4',
  E: 'Xdrs6ohVNso',
});

export function infoVideoEmbedUrl(patientId) {
  const id = INFO_VIDEO_IDS[patientId];
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1` : null;
}

// --- Scenes ----------------------------------------------------------------------------
// The interactive challenge (run twice — baseline then scored, see challengeFlow.js), the
// review interlude between the two passes, the score reveal, and the bedside inspect mode.
// Challenge hotspots are generated per-state in main.js (they depend on which patients are
// still selectable and on the pending selection), so they are not listed statically here.
export const START_SCENE = 'challenge';

export const SCENES = Object.freeze({
  challenge: Object.freeze({
    id: 'challenge',
    title: 'Prioritization Challenge',
    type: 'challenge-rank',
    video: Object.freeze({ src: VIDEOS.room, loop: true }),
    ambientAudio: true,
  }),
  // Interlude between the baseline Challenge 1 and the scored Challenge 2. The cylinder parks on
  // the room while the facilitator runs the ICE-native review (answer clips + safety panels);
  // the only control is "Start Challenge 2". See docs/adr/0008-two-challenge-flow.md.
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
