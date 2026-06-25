// data.js — content + answer key for the tablet dashboard. Self-contained on purpose so the
// whole tablet/ folder can be copied and hosted anywhere. Keep the answer key in sync with
// the cylinder app (app/src/sceneGraph.js → CORRECT_ORDER).

// Paths resolve via the tablet/images and tablet/video junctions, so they work whether the
// server is rooted at the project folder or at tablet/.

export const PATIENTS = [
  { id: 'A', name: 'Patient A', condition: 'Back Surgery' },
  { id: 'B', name: 'Patient B', condition: 'GI Bleed / Ulcer' },
  { id: 'C', name: 'Patient C', condition: 'Hip Fracture / Blood Clot' },
  { id: 'D', name: 'Patient D', condition: 'Hysterectomy / Fibroids' },
  { id: 'E', name: 'Patient E', condition: 'Pneumonia' },
];

// Answer key, priority 1 → 5.
export const CORRECT_ORDER = ['E', 'C', 'D', 'B', 'A'];

export const PRIORITY_LABELS = ['1st (highest acuity)', '2nd', '3rd', '4th', '5th (lowest)'];

// Patients with a close-up 360 bedside video for the Inspection mode. All five are inspectable.
// Keep in sync with app/src/sceneGraph.js → INSPECT_VIDEOS / INSPECT_PATIENT_IDS.
export const INSPECT_IDS = ['A', 'B', 'C', 'D', 'E'];

// The 10 clinical reference cards (tap to view the full image).
export const INFO_CARDS = [
  { id: 'callBell', label: 'Call Bell', image: 'images/Call Bell Info.jpg' },
  { id: 'bedPan', label: 'Bed Pan', image: 'images/Bed Pan Info.jpg' },
  { id: 'medication', label: 'Medication', image: 'images/Medication Info.jpg' },
  { id: 'foodCommode', label: 'Food on Commode', image: 'images/Food on Commode Info.jpg' },
  { id: 'tourniquet', label: 'Tourniquet', image: 'images/Tourniquet Info.jpg' },
  { id: 'sideRail', label: 'Side Rail', image: 'images/Side Rail Info.jpg' },
  { id: 'vitalSigns', label: 'Vital Signs', image: 'images/VS Info.jpg' },
  { id: 'nasalCannula', label: 'Nasal Cannula', image: 'images/Nasal Cannula Info.jpg' },
  { id: 'bedHigh', label: 'Bed High', image: 'images/Bed High Info.jpg' },
  { id: 'foley', label: 'Foley Catheter', image: 'images/Foley Info.jpg' },
];

// The two out-of-place / unsafe items at each patient's bedside, as INFO_CARDS ids. Drives the
// Inspect-tab fill-in self-check and the Review tab's by-patient grouping. Source:
// docs/source-outline.txt (Environmental & Safety Risk Identification). Guarded by hazards.test.mjs.
export const PATIENT_HAZARDS = {
  A: ['bedPan', 'callBell'],
  B: ['medication', 'foodCommode'],
  C: ['sideRail', 'tourniquet'],
  D: ['vitalSigns', 'nasalCannula'],
  E: ['bedHigh', 'foley'],
};

// The INFO_CARD objects for a patient's two safety items, in order. Unknown patient -> [].
export function hazardsFor(patientId) {
  const ids = PATIENT_HAZARDS[patientId] || [];
  return ids.map((id) => INFO_CARDS.find((c) => c.id === id)).filter(Boolean);
}

// Optional: the shift-report video (web proxy). It is a 360° equirectangular clip, so it looks
// distorted on a flat screen — the value here is the spoken report. Set to '' to hide it.
export const REPORT_VIDEO = 'video/web/Report_ToStudents_1.mp4';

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

export const byId = (pid) => PATIENTS.find((p) => p.id === pid);
