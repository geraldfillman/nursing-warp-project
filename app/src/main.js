// main.js — player/orchestrator for the WebView experience.
//
// Flow: a room-static scene with 5 patient hotspots. The participant ranks 1→5. Each pick is
// two steps — click a patient to SELECT (pending), then SUBMIT to LOCK it. There are no second
// attempts: a locked pick cannot be changed. After 5 locks, a score screen compares the answers
// to the key (E, C, D, B, A). A free-look Inspection mode can swap the scene to any patient's
// close-up 360 bedside video (spot what's unsafe) and return to the room with progress intact.
// Igloo mode (?igloo=1) outputs equirect for the cylinder; the tablet drives it over the LAN.

import * as THREE from 'three';
import { SCENES, START_SCENE, getScene, PATIENTS, PATIENT_IDS, PATIENT_YAWS, PATIENT_PITCH, INSPECT_VIDEOS, INSPECT_PATIENT_IDS, infoVideoEmbedUrl } from './sceneGraph.js';
import { createRanking, recordPick, isComplete, isPicked, currentPriorityIndex, score } from './quiz.js';
import { createAudio } from './audio.js';
import { makeHotspotSprite, makeTextPlane, hitTest, SPHERE_RADIUS } from './hotspots.js';
import { createIglooRenderer } from './iglooCubemap.js';
import { createSync } from './sync.js';
import { commandToAction, ZOOM_MIN, ZOOM_MAX } from './controlProtocol.js';
import { restingScene } from './challengeFlow.js';
import { clampHead, isHeadCentred, eyeMetresToScene } from './iglooPerspective.js';

const params = new URLSearchParams(location.search);
const IS_IGLOO = params.get('igloo') === '1';
const IS_DEBUG = params.get('debug') === '1';
// Gain applied to the (dark) room video. MeshBasicMaterial multiplies the texture by `color`,
// so >1 lifts the midtones while highlights clamp. Tunable live on the cylinder with ?bright=1.5.
const SCENE_BRIGHTNESS = Number(params.get('bright')) || 1.5;

// --- Renderer / canvas ----------------------------------------------------------------
const canvas = document.getElementById('view');
const debugReadout = document.getElementById('debug-readout');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_IGLOO ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

// The actual GPU driving WebGL. On the dual-GPU cylinder server this must read as the real
// NVIDIA adapter, NOT "SwiftShader"/software — software rendering at 8192x4096 is a slideshow.
// Surfaced in the ?debug=1 readout so the perf gate is measurable, not a guess.
function readGlRenderer() {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'unknown';
  } catch { return 'unknown'; }
}
const GL_RENDERER = readGlRenderer();

const scene = new THREE.Scene();

const video = document.createElement('video');
video.crossOrigin = 'anonymous';
video.playsInline = true;
video.muted = true;            // unmuted on first user gesture (autoplay policy)
video.preload = 'auto';
const videoTexture = new THREE.VideoTexture(video);
videoTexture.colorSpace = THREE.SRGBColorSpace;
const sphereGeo = new THREE.SphereGeometry(SPHERE_RADIUS, 96, 64);
sphereGeo.scale(-1, 1, 1);
const sphere = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ map: videoTexture, toneMapped: false, color: new THREE.Color().setScalar(SCENE_BRIGHTNESS) }));
scene.add(sphere);

const content = new THREE.Group();
scene.add(content);
const debugContent = new THREE.Group();
scene.add(debugContent);

// --- Cameras --------------------------------------------------------------------------
const BASE_FOV = 75;   // operator preview FOV at 1x; the magnifier divides this by the zoom level
const previewCam = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 1100);
let lon = 0, lat = 0;
const iglooRenderer = IS_IGLOO ? createIglooRenderer(renderer, scene, { faceSize: 2048, contentRadius: SPHERE_RADIUS }) : null;

// --- Review-clip overlay (2D YouTube layer) -------------------------------------------
// YouTube can't be a WebGL VideoTexture (cross-origin iframe), so a patient's review clip plays
// as a flat iframe over the canvas. z-index sits below #ops (10) so operator controls stay live.
const clipOverlay = document.createElement('div');
clipOverlay.id = 'clip-overlay';
clipOverlay.style.cssText = 'position:fixed; inset:0; z-index:9; background:#000; display:none;';
const clipFrame = document.createElement('iframe');
clipFrame.style.cssText = 'width:100%; height:100%; border:0;';
clipFrame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
clipOverlay.appendChild(clipFrame);
document.body.appendChild(clipOverlay);

function syncClipOverlay() {
  const url = state.clip ? infoVideoEmbedUrl(state.clip) : null;
  if (url) {
    if (clipFrame.src !== url) clipFrame.src = url;        // (re)load only on change → autoplay fires once
    clipOverlay.style.display = 'block';
  } else {
    if (clipFrame.src && clipFrame.src !== 'about:blank') clipFrame.src = 'about:blank';  // stop playback
    clipOverlay.style.display = 'none';
  }
}

// --- App state ------------------------------------------------------------------------
// pending = a patient selected but not yet submitted for the current priority slot.
const audio = createAudio();
// pass = which prioritization run this is: 1 = baseline (unscored), 2 = scored. See challengeFlow.js.
// revealed = whether the score scene has shown the answer key (gated behind the facilitator).
// clip = patient whose review clip is playing as a 2D YouTube overlay on the cylinder, or null.
let state = { sceneId: START_SCENE, ranking: createRanking(), pending: null, pass: 1, revealed: false, clip: null, inspect: null, zoom: 1, focus: { yaw: 0, pitch: 0 }, head: { x: 0, y: 0, z: 0 } };
let hotspotSprites = [];

const sync = createSync((remote) => applyRemote(remote), (command) => {
  try { activate(commandToAction(command)); } catch { /* ignore invalid remote commands */ }
});
function serialize(s) {
  const out = { sceneId: s.sceneId, picks: s.ranking.picks.slice(), pending: s.pending, inspect: s.inspect || null };
  if ((s.pass || 1) === 2) out.pass = 2;                      // scored pass; omitted on the baseline
  if (s.revealed) out.revealed = true;                        // answer key shown; omitted until revealed
  if (s.clip) out.clip = s.clip;                              // review clip playing; omitted when none
  if ((s.zoom || 1) > 1) { out.zoom = s.zoom; out.focus = s.focus || { yaw: 0, pitch: 0 }; }
  if (!isHeadCentred(s.head)) out.head = clampHead(s.head);   // true-perspective eye, omitted when centred
  return out;
}
// Identifies the scene CONTENT (not the magnifier view), so a pure zoom/focus update can skip
// the expensive scene rebuild and just adjust what the render loop draws.
function contentKey(s) {
  return [s.sceneId, s.pass || 1, s.revealed ? 'R' : '', s.clip || '', s.inspect || '', (s.ranking?.picks || []).join(''), s.pending || ''].join('|');
}
function applyRemote(remote) {
  if (!remote || !SCENES[remote.sceneId]) return;
  const next = {
    sceneId: remote.sceneId,
    ranking: { picks: Object.freeze((remote.picks || []).slice()) },
    pending: remote.pending || null,
    pass: remote.pass === 2 ? 2 : 1,
    revealed: remote.revealed === true,
    clip: remote.clip || null,
    inspect: remote.inspect || null,
    zoom: remote.zoom || 1,
    focus: remote.focus || { yaw: 0, pitch: 0 },
    head: clampHead(remote.head),
  };
  const viewOnly = contentKey(next) === contentKey(state);
  state = next;
  if (viewOnly) buildOperatorBar(getScene(state.sceneId));   // zoom/focus only — no scene rebuild
  else renderScene(false);
}
function setState(next, broadcast = true) { state = next; renderScene(broadcast); }
// View-only update (magnifier zoom/focus): refresh the operator bar + sync, no scene rebuild.
function setView(next, broadcast = true) {
  state = next;
  buildOperatorBar(getScene(state.sceneId));
  if (broadcast) sync.publish(serialize(state));
}

// Recover an in-progress session on cylinder startup. Prefer the server (it outlives an ICE
// WebView reload, which may wipe this window's localStorage), then fall back to a same-browser
// peer window. Without this, a mid-session reload silently resets the group to Priority 1.
async function restoreSession() {
  const remote = await sync.fetchServerState();
  if (remote) { applyRemote(remote); return; }
  const local = sync.readLast();
  if (local) applyRemote(local);
}

// --- Rendering ------------------------------------------------------------------------
function clearContent() {
  for (const obj of [...content.children]) {
    content.remove(obj);
    obj.material?.map?.dispose?.();
    obj.material?.dispose?.();
    obj.geometry?.dispose?.();
  }
  hotspotSprites = [];
}

function addHotspot(hotspot) {
  const sprite = makeHotspotSprite(hotspot);
  content.add(sprite);
  hotspotSprites.push(sprite);
}

function buildChallenge() {
  const slot = currentPriorityIndex(state.ranking);          // 1..5
  for (const pid of PATIENT_IDS) {
    if (isPicked(state.ranking, pid)) continue;              // locked patients are gone
    addHotspot({
      id: 'sel-' + pid, label: PATIENTS[pid].name, kind: 'patient',
      yaw: PATIENT_YAWS[pid], pitch: PATIENT_PITCH,
      selected: state.pending === pid,
      action: { type: 'select', patient: pid },
    });
  }
  if (state.pending) {
    addHotspot({ id: 'submit', label: `Submit Priority ${slot}`, kind: 'submit', yaw: 0, pitch: 22, action: { type: 'submit' } });
  }

  const lines = state.pending
    ? [`Selected: ${PATIENTS[state.pending].name}.`, 'Click SUBMIT to lock it in — this is final, no changes.']
    : [`Click the patient who is your #${slot} priority (1 = highest acuity).`, 'Confirm with Submit before it locks. No second attempts.'];
  content.add(makeTextPlane(lines, { yaw: 0, pitch: 14, angularWidth: 52, title: `Priority ${slot} of 5` }));

  const locked = state.ranking.picks.map((pid, i) => `${i + 1}: ${PATIENTS[pid].name}`).join('     ') || '(none locked yet)';
  content.add(makeTextPlane([locked], { yaw: 0, pitch: -24, angularWidth: 46, title: 'Locked priorities' }));
}

function buildScore() {
  // "Review Before Answers" — until the facilitator reveals, show only the group's locked-in
  // ranking so the cohort can discuss it before the recommended order appears.
  if (!state.revealed) {
    const locked = state.ranking.picks.map((pid, i) => `${i + 1}: ${PATIENTS[pid].name}`).join('     ') || '(none)';
    content.add(makeTextPlane([locked, '', 'Discuss your ranking. The facilitator will reveal the recommended order.'],
      { yaw: 0, pitch: 6, angularWidth: 64, accent: '#ffd23f', title: 'Your Final Ranking — review before the reveal' }));
    addHotspot({ id: 'reveal', label: 'Reveal recommended order', kind: 'next', yaw: 0, pitch: -26, action: { type: 'reveal' } });
    return;
  }
  const s = score(state.ranking);
  const rows = s.rows.map((r) => {
    const you = PATIENTS[r.userPatient]?.name ?? '—';
    const key = `${PATIENTS[r.correctPatient].name} (${PATIENTS[r.correctPatient].condition})`;
    return `${r.priority}.   You: ${you}      Key: ${key}   ${r.correct ? '✓' : '✗'}`;
  });
  content.add(makeTextPlane(rows, { yaw: 0, pitch: 4, angularWidth: 68, title: `Final Score:  ${s.correct} / ${s.total}` }));
  addHotspot({ id: 'reset', label: 'Reset for next group', kind: 'next', yaw: 0, pitch: -22, action: { type: 'reset' } });
}

// Interlude between the baseline Challenge 1 and the scored Challenge 2. The room video keeps
// looping; the only control starts the scored pass (the facilitator runs the ICE review first).
function buildReview() {
  content.add(makeTextPlane(
    ['Your first ranking is locked in.', 'Review the patients, then start the scored challenge.'],
    { yaw: 0, pitch: 16, angularWidth: 58, accent: '#ffd23f', title: 'Review & Discuss' },
  ));
  addHotspot({ id: 'advance', label: 'Start Challenge 2 (scored)', kind: 'next', yaw: 0, pitch: -10, action: { type: 'advance' } });
}

// Free-look bedside inspection. The 360 video IS the content (look around to spot hazards), so
// the only overlays are a small prompt up high and a Back-to-room control down low, kept off
// the horizon where the bed and equipment sit.
function buildInspect() {
  const p = PATIENTS[state.inspect];
  content.add(makeTextPlane(
    ['Look around the bedside.', "What's unsafe or out of place?"],
    { yaw: 0, pitch: 32, angularWidth: 54, accent: '#4fd1c5', title: `Bedside Safety Check — ${p ? p.name : 'Patient'}` },
  ));
  addHotspot({ id: 'room', label: 'Back to room', kind: 'next', yaw: 0, pitch: -30, action: { type: 'room' } });
}

function renderScene(broadcast = true) {
  // Self-heal an inspection state that names a patient with no bedside video (e.g. C).
  if (state.sceneId === 'inspect' && !INSPECT_VIDEOS[state.inspect]) {
    state = { ...state, sceneId: restingScene(isComplete(state.ranking), state.pass), inspect: null };
  }
  const sceneDef = getScene(state.sceneId);
  clearContent();

  const src = state.sceneId === 'inspect' ? INSPECT_VIDEOS[state.inspect] : sceneDef.video?.src;
  if (src) {
    const target = encodeURI(src);
    if (!video.src.endsWith(target.split('/').pop())) { video.src = target; video.load(); }
    video.loop = state.sceneId === 'inspect' ? true : !!sceneDef.video.loop;
    video.play().catch(() => {});
  }
  audio.setAmbient(!!sceneDef.ambientAudio);

  if (sceneDef.type === 'challenge-rank') buildChallenge();
  else if (sceneDef.type === 'holding') buildReview();
  else if (sceneDef.type === 'score') buildScore();
  else if (sceneDef.type === 'inspect') buildInspect();

  buildOperatorBar(sceneDef);
  syncClipOverlay();
  if (broadcast) sync.publish(serialize(state));
}

function buildDebugGuides() {
  if (!IS_DEBUG) return;
  const matHorizon = new THREE.LineBasicMaterial({ color: 0xffd23f, depthTest: false });
  const matCenter = new THREE.LineBasicMaterial({ color: 0x34d399, depthTest: false });
  const horizon = [];
  for (let yaw = -180; yaw <= 180; yaw += 5) horizon.push(yawPitchDebugVector(yaw, 0));
  const center = [];
  for (let pitch = -70; pitch <= 70; pitch += 5) center.push(yawPitchDebugVector(0, pitch));
  debugContent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(horizon), matHorizon));
  debugContent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(center), matCenter));
  for (const yaw of [-180, -90, 0, 90, 180]) {
    debugContent.add(makeTextPlane([`yaw ${yaw}`], { yaw, pitch: -12, angularWidth: 18, title: yaw === 0 ? 'CENTER' : '' }));
  }
  debugContent.add(makeTextPlane([
    'IGLOO DEBUG: equirect 2:1 canvas',
    'ICE: fixed 8192x4096 or 4096x2048, Dynamic Resolution OFF, TruePerspective only',
  ], { yaw: 0, pitch: 32, angularWidth: 70, title: 'Projection Check' }));
}

function yawPitchDebugVector(yawDeg, pitchDeg) {
  const yaw = THREE.MathUtils.degToRad(yawDeg);
  const pitch = THREE.MathUtils.degToRad(pitchDeg);
  return new THREE.Vector3(
    Math.cos(pitch) * Math.sin(yaw),
    Math.sin(pitch),
    -Math.cos(pitch) * Math.cos(yaw),
  ).multiplyScalar(SPHERE_RADIUS * 0.82);
}

// --- Actions --------------------------------------------------------------------------
function activate(action) {
  if (!action) return;
  switch (action.type) {
    case 'select':
      if (isComplete(state.ranking) || isPicked(state.ranking, action.patient)) break;
      setState({ ...state, pending: action.patient });       // selection is changeable until submit
      break;
    case 'submit': {
      if (!state.pending) break;
      const ranking = recordPick(state.ranking, state.pending);   // lock — no undo
      // Baseline pass parks on the review interlude at 5/5; the scored pass goes to the score
      // scene, which opens unrevealed (the "review before answers" hold).
      setState({ sceneId: restingScene(isComplete(ranking), state.pass), ranking, pending: null, pass: state.pass, revealed: false, clip: null, inspect: null, zoom: 1, focus: { yaw: 0, pitch: 0 }, head: { x: 0, y: 0, z: 0 } });
      break;
    }
    case 'advance':                                               // leave the review interlude → scored Challenge 2
      if (state.sceneId !== 'review') break;
      setState({ sceneId: 'challenge', ranking: createRanking(), pending: null, pass: 2, revealed: false, clip: null, inspect: null, zoom: 1, focus: { yaw: 0, pitch: 0 }, head: { x: 0, y: 0, z: 0 } });
      break;
    case 'reveal':                                                // show the answer key on the score scene
      if (state.sceneId !== 'score' || state.revealed) break;
      setState({ ...state, revealed: true });
      break;
    case 'reset':                                                 // next group: back to a fresh baseline pass
      setState({ sceneId: 'challenge', ranking: createRanking(), pending: null, pass: 1, revealed: false, clip: null, inspect: null, zoom: 1, focus: { yaw: 0, pitch: 0 }, head: { x: 0, y: 0, z: 0 } });
      break;
    case 'inspect':                                              // enter bedside view; keep ranking
      if (!INSPECT_VIDEOS[action.patient]) break;                // guard: patient with no bedside proxy
      // Each bedside starts at the default eye — moving to/between patients re-centres the head
      // and closes any open review clip.
      setState({ ...state, sceneId: 'inspect', inspect: action.patient, clip: null, zoom: 1, focus: { yaw: 0, pitch: 0 }, head: { x: 0, y: 0, z: 0 } });
      break;
    case 'room':                                                 // leave inspection; resume the current pass
      // Moving away from a patient view returns the head to default (matches the zoom reset).
      setState({ ...state, sceneId: restingScene(isComplete(state.ranking), state.pass), inspect: null, clip: null, zoom: 1, focus: { yaw: 0, pitch: 0 }, head: { x: 0, y: 0, z: 0 } });
      break;
    case 'clip':                                                 // play/stop a patient's review clip overlay
      if (action.patient && !infoVideoEmbedUrl(action.patient)) break;
      setState({ ...state, clip: action.patient || null });
      break;
    case 'zoom': {                                               // magnifier — Inspection mode only
      if (state.sceneId !== 'inspect') break;
      const zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Number(action.level) || 1));
      // The operator window centres the magnifier on wherever it is looking; the cylinder keeps
      // the focus it was given (it has no look direction of its own).
      const focus = (!IS_IGLOO && zoom > 1)
        ? { yaw: THREE.MathUtils.degToRad(lon), pitch: THREE.MathUtils.degToRad(lat) }
        : state.focus;
      setView({ ...state, zoom, focus });
      break;
    }
    case 'head': {                                              // true perspective — viewer eye in metres
      // A view-only calibration tied to the current bedside: it sticks while that view stays up,
      // but any scene/patient change (inspect/room/submit/reset) re-centres it to the default eye.
      setView({ ...state, head: clampHead(action) });
      break;
    }
    default: break;
  }
}

// --- Input: pointer -> direction -> hotspot -------------------------------------------
const raycaster = new THREE.Raycaster();
let downXY = null;
canvas.addEventListener('pointerdown', (e) => { downXY = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  unmuteOnce();
  const moved = downXY && (Math.abs(e.clientX - downXY[0]) + Math.abs(e.clientY - downXY[1]) > 6);
  downXY = null;
  if (moved) return;                                          // drag-look, not a click
  const hit = hitTest(pointerDirection(e.clientX, e.clientY), hotspotSprites);
  if (hit) activate(hit.action);
});

function pointerDirection(clientX, clientY) {
  if (IS_IGLOO) return iglooRenderer.pointerToDirection(clientX, clientY, canvas.clientWidth, canvas.clientHeight);
  const ndc = new THREE.Vector2((clientX / canvas.clientWidth) * 2 - 1, -(clientY / canvas.clientHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, previewCam);
  return raycaster.ray.direction.clone().normalize();
}

let unmuted = false;
function unmuteOnce() { if (!unmuted) { unmuted = true; video.muted = false; video.play().catch(() => {}); } }

// --- Preview drag-look (operator window only) -----------------------------------------
// While magnifying an inspection, dragging also re-aims the shared magnifier: the operator's
// look direction is published (throttled) as the focus the cylinder centres its zoom on.
if (!IS_IGLOO) {
  let dragging = false, px = 0, py = 0, lastFocusPublish = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; px = e.clientX; py = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    lon -= (e.clientX - px) * 0.12; px = e.clientX;
    lat = THREE.MathUtils.clamp(lat + (e.clientY - py) * 0.12, -80, 80); py = e.clientY;
    if (state.sceneId === 'inspect' && (state.zoom || 1) > 1) {
      const now = performance.now();
      if (now - lastFocusPublish > 100) {                     // throttle the aim broadcast to ~10/s
        lastFocusPublish = now;
        state = { ...state, focus: { yaw: THREE.MathUtils.degToRad(lon), pitch: THREE.MathUtils.degToRad(lat) } };
        sync.publish(serialize(state));
      }
    }
  });
}

// --- Operator control bar (DOM) -------------------------------------------------------
const ops = document.getElementById('ops');
let controlsVisible = !IS_IGLOO;
function syncOpsVisibility() { ops.style.display = controlsVisible ? 'flex' : 'none'; }
window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'o') { controlsVisible = !controlsVisible; syncOpsVisibility(); } });

function button(label, onClick, primary = false) {
  const b = document.createElement('button');
  b.textContent = label;
  if (primary) b.className = 'primary';
  b.addEventListener('click', () => { unmuteOnce(); onClick(); });
  return b;
}

function buildOperatorBar(sceneDef) {
  ops.innerHTML = '';
  const title = document.createElement('span');
  title.className = 'ops-title';
  title.textContent = sceneDef.type === 'challenge-rank'
    ? `${sceneDef.title} ${state.pass || 1} — Priority ${currentPriorityIndex(state.ranking)}/5`
    : sceneDef.title;
  ops.appendChild(title);

  for (const h of hotspotSprites.map((s) => s.userData.hotspot)) {
    const label = h.selected ? `✓ ${h.label}` : (h.kind === 'submit' ? `✅ ${h.label}` : h.label);
    ops.appendChild(button(label, () => activate(h.action), h.kind === 'submit' || h.kind === 'next'));
  }

  // Inspection switcher — jump the cylinder to any patient's bedside, or back to the room.
  const inspectLabel = document.createElement('span');
  inspectLabel.className = 'ops-title'; inspectLabel.style.marginLeft = '10px'; inspectLabel.textContent = '👁 Inspect:';
  ops.appendChild(inspectLabel);
  for (const pid of INSPECT_PATIENT_IDS) {
    const active = state.sceneId === 'inspect' && state.inspect === pid;
    ops.appendChild(button(active ? `✓ ${pid}` : pid, () => activate({ type: 'inspect', patient: pid }), active));
  }
  if (state.sceneId === 'inspect') {
    ops.appendChild(button('⬅ Room', () => activate({ type: 'room' }), true));
    const z = state.zoom || 1;
    ops.appendChild(button('🔍 −', () => activate({ type: 'zoom', level: (state.zoom || 1) - 0.5 })));
    const zlabel = document.createElement('span');
    zlabel.className = 'ops-title'; zlabel.textContent = `${z.toFixed(1)}×`;
    ops.appendChild(zlabel);
    ops.appendChild(button('🔍 +', () => activate({ type: 'zoom', level: (state.zoom || 1) + 0.5 })));
    if (z > 1) ops.appendChild(button('Reset', () => activate({ type: 'zoom', level: 1 })));
  }

  if (state.clip) ops.appendChild(button('⏹ Stop review video', () => activate({ type: 'clip', patient: null }), true));

  const spacer = document.createElement('span'); spacer.style.flex = '1'; ops.appendChild(spacer);
  ops.appendChild(button(audio.isEnabled() ? '🔊 Audio' : '🔇 Muted', () => { audio.setEnabled(!audio.isEnabled()); buildOperatorBar(sceneDef); }));
  ops.appendChild(button('Restart', () => activate({ type: 'reset' })));
  syncOpsVisibility();
}

// --- Resize + render loop -------------------------------------------------------------
// FPS (smoothed) + GPU readout for the ?debug=1 perf gate. FPS holding near display refresh
// at the target resolution = headroom; a low number or "SOFTWARE" GPU = fix before go-live.
let fpsEma = 0, lastFrameTs = 0, lastReadoutTs = 0;

function updateDebugReadout() {
  if (!IS_DEBUG || !debugReadout) return;
  debugReadout.style.display = 'block';
  const software = /swiftshader|software|llvmpipe|basic render/i.test(GL_RENDERER);
  debugReadout.textContent = [
    `mode: ${IS_IGLOO ? 'igloo equirect' : 'preview'}`,
    `canvas: ${window.innerWidth}x${window.innerHeight}`,
    `aspect: ${(window.innerWidth / window.innerHeight).toFixed(3)} (target 2.000)`,
    `fps: ${fpsEma ? fpsEma.toFixed(0) : '—'}`,
    `gpu: ${GL_RENDERER}${software ? '  ⚠ SOFTWARE RENDERER — enable GPU accel' : ''}`,
    'effect: TruePerspective only',
  ].join('\n');
}

function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  previewCam.aspect = window.innerWidth / window.innerHeight;
  previewCam.updateProjectionMatrix();
  updateDebugReadout();
}
window.addEventListener('resize', onResize);
onResize();

function trackFps() {
  const now = performance.now();
  if (lastFrameTs) {
    const fps = 1000 / Math.max(1, now - lastFrameTs);
    fpsEma = fpsEma ? fpsEma * 0.9 + fps * 0.1 : fps;
  }
  lastFrameTs = now;
  if (now - lastReadoutTs > 500) { updateDebugReadout(); lastReadoutTs = now; }
}

function loop() {
  requestAnimationFrame(loop);
  const zoom = state.zoom || 1;
  const eye = eyeMetresToScene(state.head, SPHERE_RADIUS);    // true-perspective viewer offset, scene units
  if (IS_IGLOO) {
    iglooRenderer.render(zoom, state.focus, eye);
  } else {
    const fov = BASE_FOV / zoom;                              // magnifier = telephoto on the preview
    if (Math.abs(previewCam.fov - fov) > 0.01) { previewCam.fov = fov; previewCam.updateProjectionMatrix(); }
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon);
    // Physically move the eye, then look along the same direction — real parallax in the preview.
    previewCam.position.set(eye.x, eye.y, eye.z);
    previewCam.lookAt(eye.x + Math.sin(phi) * Math.sin(theta), eye.y + Math.cos(phi), eye.z - Math.sin(phi) * Math.cos(theta));
    renderer.setRenderTarget(null);
    renderer.render(scene, previewCam);
  }
  if (IS_DEBUG) trackFps();
}

buildDebugGuides();
renderScene(false);     // show the start state immediately, then recover any in-progress session
loop();
if (IS_IGLOO) restoreSession();
