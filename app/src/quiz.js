// quiz.js — ranking state + scoring for the 1–5 priority challenge.
// Pure, immutable: every mutator returns a NEW ranking object (coding-style rule).

import { CORRECT_ORDER, PATIENTS, PATIENT_IDS } from './sceneGraph.js';

// A ranking is an ordered list of patient ids: index 0 = the user's 1st priority, etc.
export function createRanking() {
  return Object.freeze({ picks: Object.freeze([]) });
}

// Record a pick for the next open priority slot. Ignores patients already ranked
// and ignores picks once all five slots are filled.
export function recordPick(ranking, patientId) {
  if (!PATIENT_IDS.includes(patientId)) throw new Error(`Unknown patient: ${patientId}`);
  if (ranking.picks.includes(patientId)) return ranking;
  if (isComplete(ranking)) return ranking;
  return Object.freeze({ picks: Object.freeze([...ranking.picks, patientId]) });
}

export function isComplete(ranking) {
  return ranking.picks.length >= PATIENT_IDS.length;
}

// 1-based index of the priority slot currently being chosen (1..5).
export function currentPriorityIndex(ranking) {
  return ranking.picks.length + 1;
}

export function isPicked(ranking, patientId) {
  return ranking.picks.includes(patientId);
}

// Score the user's ranking against the recommended order.
// Returns { correct, total, rows: [{priority, correctPatient, userPatient, correct}] }.
export function score(ranking) {
  let correct = 0;
  const rows = CORRECT_ORDER.map((pid, i) => {
    const userPatient = ranking.picks[i] || null;
    const ok = userPatient === pid;
    if (ok) correct += 1;
    return Object.freeze({ priority: i + 1, correctPatient: pid, userPatient, correct: ok });
  });
  return Object.freeze({ correct, total: CORRECT_ORDER.length, rows: Object.freeze(rows) });
}

// The recommended order as display rows: [{priority, patient:{id,name,condition}}].
export function correctReveal() {
  return CORRECT_ORDER.map((pid, i) => Object.freeze({ priority: i + 1, patient: PATIENTS[pid] }));
}
