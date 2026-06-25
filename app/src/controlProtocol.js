import { clampHead, isHeadCentred } from './iglooPerspective.js';

export const PATIENT_IDS = Object.freeze(['A', 'B', 'C', 'D', 'E']);
export const SCENE_IDS = Object.freeze(['challenge', 'review', 'score', 'inspect']);
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 5;

function clampZoom(value) {
  const z = Number(value);
  if (!Number.isFinite(z)) return ZOOM_MIN;
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
}

function requireObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
}

function assertPatient(patient) {
  if (!PATIENT_IDS.includes(patient)) {
    throw new Error(`unknown patient: ${patient}`);
  }
}

export function normalizeCommand(command) {
  requireObject(command, 'command');
  if (command.type === 'select') {
    if (!command.patient) throw new Error('patient is required for select');
    assertPatient(command.patient);
    return { type: 'select', patient: command.patient };
  }
  if (command.type === 'submit') return { type: 'submit' };
  if (command.type === 'advance') return { type: 'advance' };
  if (command.type === 'reveal') return { type: 'reveal' };
  if (command.type === 'reset') return { type: 'reset' };
  if (command.type === 'inspect') {
    if (!command.patient) throw new Error('patient is required for inspect');
    assertPatient(command.patient);
    return { type: 'inspect', patient: command.patient };
  }
  if (command.type === 'room') return { type: 'room' };
  if (command.type === 'clip') {
    // Play a patient's review clip on the cylinder, or stop it when no patient is given.
    if (command.patient == null) return { type: 'clip', patient: null };
    assertPatient(command.patient);
    return { type: 'clip', patient: command.patient };
  }
  if (command.type === 'zoom') {
    if (command.level == null) throw new Error('level is required for zoom');
    return { type: 'zoom', level: clampZoom(command.level) };
  }
  if (command.type === 'head') {
    // True-perspective eye position (metres). Absent axes default to centred, then clamped.
    return { type: 'head', ...clampHead(command) };
  }
  throw new Error(`unknown command: ${command.type}`);
}

export function commandToAction(command) {
  const normalized = normalizeCommand(command);
  if (normalized.type === 'select' || normalized.type === 'inspect') {
    return { type: normalized.type, patient: normalized.patient };
  }
  if (normalized.type === 'clip') return { type: 'clip', patient: normalized.patient };
  if (normalized.type === 'zoom') return { type: 'zoom', level: normalized.level };
  if (normalized.type === 'head') {
    return { type: 'head', x: normalized.x, y: normalized.y, z: normalized.z };
  }
  return { type: normalized.type };
}

export function normalizeState(state) {
  requireObject(state, 'state');
  if (!SCENE_IDS.includes(state.sceneId)) {
    throw new Error(`unknown scene: ${state.sceneId}`);
  }
  if (!Array.isArray(state.picks)) {
    throw new Error('picks must be an array');
  }

  const picks = [];
  for (const patient of state.picks) {
    assertPatient(patient);
    if (picks.includes(patient)) throw new Error(`duplicate patient: ${patient}`);
    picks.push(patient);
  }

  const pending = state.pending || null;
  if (pending) {
    assertPatient(pending);
    if (picks.includes(pending)) throw new Error(`pending patient already picked: ${pending}`);
  }

  // The bedside-inspection patient rides alongside the (preserved) challenge picks. It is
  // omitted on non-inspection scenes so existing challenge/score state shapes are unchanged.
  const inspect = state.inspect || null;
  if (inspect) assertPatient(inspect);
  if (state.sceneId === 'inspect' && !inspect) throw new Error('inspect scene requires a patient');

  // The patient whose review clip is playing as a 2D overlay on the cylinder, or null. Omitted
  // when none so the default state shape is unchanged across the wire.
  const clip = state.clip || null;
  if (clip) assertPatient(clip);

  const normalized = { sceneId: state.sceneId, picks, pending };
  if (inspect) normalized.inspect = inspect;
  if (clip) normalized.clip = clip;

  // Which prioritization pass this is: 1 = baseline (unscored), 2 = scored. Omitted when 1
  // (the default) so the baseline state shape is unchanged across the wire, like inspect/zoom.
  if (state.pass === 2) normalized.pass = 2;

  // Whether the score scene has revealed the answer key. Until the facilitator reveals, the
  // score scene is the "review before answers" hold; omitted when false so the pre-reveal
  // state shape is unchanged across the wire.
  if (state.revealed === true) normalized.revealed = true;

  // Magnifier (Inspection mode): a zoom level plus the look direction it is centred on.
  // Both are omitted at 1x so non-magnified state shapes are unchanged across the wire.
  const zoom = clampZoom(state.zoom);
  if (zoom > 1) {
    normalized.zoom = zoom;
    normalized.focus = {
      yaw: Number(state.focus?.yaw) || 0,
      pitch: Number(state.focus?.pitch) || 0,
    };
  }

  // True-perspective head position (metres). Omitted when centred so the centred (default)
  // state shape is unchanged across the wire, exactly like the magnifier above.
  if (!isHeadCentred(state.head)) {
    normalized.head = clampHead(state.head);
  }
  return normalized;
}
