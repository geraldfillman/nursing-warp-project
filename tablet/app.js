import { PATIENTS, PRIORITY_LABELS, INSPECT_IDS, scoreRanking, byId, hazardsFor } from './data.js';

const root = document.getElementById('app');
const modalHost = document.getElementById('modal');
const STUDENT_DASHBOARD_URL = new URL('/student/', location.origin).href;

let state = {
  view: 'control',
  live: { sceneId: 'welcome', picks: [], pending: null },
  connected: false,
  message: 'Connecting to control server...',
};

// Inspect-mode team findings: free text the facilitator types per patient as the group identifies
// what's out of place. Kept on the tablet only (a discussion aid - not synced, not scored) and read
// by uncontrolled inputs, so typing saves without a re-render that would drop the cursor.
const FINDINGS_KEY = 'nursing.inspect.findings';
function loadFindings() {
  try { return JSON.parse(localStorage.getItem(FINDINGS_KEY)) || {}; } catch { return {}; }
}
let findings = loadFindings();
const findingFor = (pid, idx) => findings[pid]?.[idx] || '';
function saveFinding(pid, idx, value) {
  const pair = [findingFor(pid, 0), findingFor(pid, 1)];
  pair[idx] = value;
  findings = { ...findings, [pid]: pair };
  try { localStorage.setItem(FINDINGS_KEY, JSON.stringify(findings)); } catch { /* storage disabled/full */ }
}

function set(patch) {
  state = { ...state, ...patch };
  render();
}

function setLive(live) {
  state = { ...state, live: normalizeLive(live), connected: true, message: 'Connected' };
  render();
}

function normalizeLive(live) {
  return {
    sceneId: live?.sceneId || 'welcome',
    picks: Array.isArray(live?.picks) ? live.picks : [],
    pending: live?.pending || null,
    pass: Number(live?.pass) === 2 ? 2 : 1,
    revealed: live?.revealed === true,
    inspect: live?.inspect || null,
    zoom: Number(live?.zoom) || 1,
    head: {
      x: Number(live?.head?.x) || 0,
      y: Number(live?.head?.y) || 0,
      z: Number(live?.head?.z) || 0,
    },
  };
}

const ZOOM_STEP = 0.5;
const ZOOM_MIN = 1;
const ZOOM_MAX = 5;
const clampZoom = (z) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));

// True-perspective head travel (metres) - mirrors iglooPerspective.js HEAD_MAX_* limits.
const HEAD_MAX_XZ = 1.5;
const HEAD_MAX_Y = 0.8;
const clampAxis = (v, lim) => Math.max(-lim, Math.min(lim, Number(v) || 0));

// Send the full {x,y,z} eye position with one axis replaced (the server clamps again).
function sendHead(axis, value) {
  const h = state.live.head;
  const lim = axis === 'y' ? HEAD_MAX_Y : HEAD_MAX_XZ;
  sendCommand({ type: 'head', x: h.x, y: h.y, z: h.z, [axis]: clampAxis(value, lim) });
}

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null) continue;
    e.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return e;
}

function navBar() {
  const tab = (id, label) => h('button', {
    class: `tab${state.view === id ? ' active' : ''}`,
    onclick: () => set({ view: id }),
  }, label);
  return h('header', { class: 'nav' },
    h('div', {},
      h('div', { class: 'brand' }, 'Patient Prioritization'),
      h('div', { class: `status ${state.connected ? 'ok' : 'warn'}` }, state.message),
    ),
    h('nav', {}, tab('control', 'Control'), tab('inspect', 'Inspect'), tab('review', 'Review'), tab('result', 'Result')),
  );
}

function welcomeControlView() {
  return h('main', { class: 'view control welcome-control' },
    h('section', { class: 'stage' },
      h('div', {},
        h('p', { class: 'eyebrow' }, 'Ready screen'),
        h('h1', {}, 'Play the nursing note, provide the reference document, then start'),
      ),
      h('button', { class: 'btn primary', onclick: () => sendCommand({ type: 'start' }) }, 'Start Patient Prioritization'),
    ),
    h('section', { class: 'welcome-card' },
      h('h2', {}, 'Student dashboard'),
      h('p', { class: 'pending' }, 'Learners scan the QR for team prompts, notes, and reminders after they listen to the nursing note and receive the reference document.'),
      h('a', { class: 'btn link-btn', href: STUDENT_DASHBOARD_URL, target: '_blank', rel: 'noreferrer' }, STUDENT_DASHBOARD_URL),
    ),
    h('section', { class: 'welcome-grid' },
      h('div', { class: 'mini-card' }, h('strong', {}, '1. Brief'), h('span', {}, 'Students first listen to the nursing note for all five patients.')),
      h('div', { class: 'mini-card' }, h('strong', {}, '2. Lock picks'), h('span', {}, 'After the note, give students the reference document for the scenario.')),
      h('div', { class: 'mini-card' }, h('strong', {}, '3. Debrief'), h('span', {}, 'Then start prioritization; each submitted priority is final.')),
    ),
  );
}
// Interlude between the baseline Challenge 1 and the scored Challenge 2: the group has locked in
// its first ranking; the facilitator runs the ICE review, then starts the scored pass (which
// clears the baseline). See docs/adr/0008-two-challenge-flow.md.
function reviewInterludeView() {
  return h('main', { class: 'view control' },
    h('section', { class: 'stage' },
      h('div', {},
        h('p', { class: 'eyebrow' }, 'Challenge 1 complete'),
        h('h1', {}, 'Review, then start the scored challenge'),
      ),
      h('button', { class: 'btn danger', onclick: () => confirmReset() }, 'Reset'),
    ),
    h('p', { class: 'pending' }, 'The group has locked in their first ranking. Run the review discussion on the Igloo. When ready, start the scored Challenge 2 - this clears the first ranking.'),
    h('section', { class: 'actions' },
      h('button', { class: 'btn primary', onclick: () => sendCommand({ type: 'advance' }) }, 'Start Challenge 2 (scored)'),
    ),
  );
}

function controlView() {
  const live = state.live;
  if (live.sceneId === 'welcome') return welcomeControlView();
  if (live.sceneId === 'review') return reviewInterludeView();
  const priority = Math.min(live.picks.length + 1, 5);
  const complete = live.sceneId === 'score' || live.picks.length >= 5;
  const awaitingReveal = live.sceneId === 'score' && !live.revealed;   // "review before answers" hold
  const remaining = PATIENTS.filter((patient) => !live.picks.includes(patient.id));

  return h('main', { class: 'view control' },
    h('section', { class: 'stage' },
      h('div', {},
        h('p', { class: 'eyebrow' }, awaitingReveal ? 'Review before answers' : complete ? 'Scenario complete' : `Challenge ${live.pass} - Priority ${priority} of 5`),
        h('h1', {}, awaitingReveal ? 'Reveal when the group is ready' : complete ? 'Final result is on the Igloo' : 'Choose the next patient'),
      ),
      awaitingReveal ? h('button', { class: 'btn primary', onclick: () => sendCommand({ type: 'reveal' }) }, 'Reveal recommended order') : null,
      h('button', { class: 'btn danger', onclick: () => confirmReset() }, 'Reset'),
    ),
    h('section', { class: 'slots' }, PRIORITY_LABELS.map((label, index) => {
      const patientId = live.picks[index];
      const active = !complete && index === live.picks.length;
      return h('div', { class: `slot${patientId ? ' filled' : ''}${active ? ' active' : ''}` },
        h('span', { class: 'slot-num' }, String(index + 1)),
        h('span', { class: 'slot-label' }, patientId ? byId(patientId).name : label),
      );
    })),
    h('section', { class: 'patient-grid' }, remaining.map((patient) => {
      const selected = live.pending === patient.id;
      return h('button', {
        class: `patient-button${selected ? ' selected' : ''}`,
        disabled: complete ? 'disabled' : null,
        onclick: () => sendCommand({ type: 'select', patient: patient.id }),
      },
        h('strong', {}, patient.id),
        h('span', {}, patient.name),
        h('small', {}, patient.condition),
      );
    })),
    h('section', { class: 'actions' },
      h('div', { class: 'pending' }, live.pending ? `Selected: ${byId(live.pending).name}` : 'No patient selected'),
      h('button', {
        class: 'btn primary',
        disabled: live.pending && !complete ? null : 'disabled',
        onclick: () => sendCommand({ type: 'submit' }),
      }, `Submit Priority ${priority}`),
    ),
  );
}

// Free-text "what did your team find?" for the patient on the cylinder. Two blanks (each bedside
// has exactly two items out of place). The answer cards live on the Review tab.
function findingsPanel(pid) {
  const p = byId(pid);
  const blank = (idx) => h('label', { class: 'finding-blank' },
    h('span', { class: 'finding-num' }, `Item ${idx + 1}`),
    h('input', {
      type: 'text',
      value: findingFor(pid, idx),
      placeholder: 'What did your team spot?',
      oninput: (event) => saveFinding(pid, idx, event.target.value),
    }),
  );
  return h('section', { class: 'findings' },
    h('div', { class: 'findings-head' },
      h('strong', {}, `What did your team find at ${p.name}'s bedside?`),
    ),
    h('p', { class: 'pending' }, 'Two things are out of place. Discuss as a team and type what you spotted, then use the Review tab to check.'),
    h('div', { class: 'finding-blanks' }, blank(0), blank(1)),
  );
}

function inspectView() {
  const live = state.live;
  const current = live.sceneId === 'inspect' ? live.inspect : null;
  return h('main', { class: 'view inspect' },
    h('section', { class: 'stage' },
      h('div', {},
        h('p', { class: 'eyebrow' }, 'Bedside safety check'),
        h('h1', {}, current ? `Inspecting ${byId(current).name}` : 'Pick a bedside to inspect'),
      ),
      current ? h('button', { class: 'btn', onclick: () => sendCommand({ type: 'room' }) }, 'Back to room') : null,
    ),
h('p', { class: 'pending' }, "Switch the cylinder to a patient's close-up view; the group looks around to spot what's unsafe or out of place."),
    current ? findingsPanel(current) : null,
    current ? h('section', { class: 'actions' },
      h('div', { class: 'pending' }, `Magnifier: ${live.zoom.toFixed(1)}x - aim by dragging the operator preview`),
      h('button', { class: 'btn', disabled: live.zoom <= ZOOM_MIN ? 'disabled' : null, onclick: () => sendCommand({ type: 'zoom', level: clampZoom(live.zoom - ZOOM_STEP) }) }, '- Zoom out'),
      h('button', { class: 'btn primary', disabled: live.zoom >= ZOOM_MAX ? 'disabled' : null, onclick: () => sendCommand({ type: 'zoom', level: clampZoom(live.zoom + ZOOM_STEP) }) }, '+ Zoom in'),
      h('button', { class: 'btn', disabled: live.zoom <= ZOOM_MIN ? 'disabled' : null, onclick: () => sendCommand({ type: 'zoom', level: 1 }) }, 'Reset'),
    ) : null,
    current ? headControls(live.head) : null,
    h('section', { class: 'patient-grid' }, INSPECT_IDS.map((pid) => {
      const p = byId(pid);
      const active = current === pid;
      return h('button', {
        class: `patient-button${active ? ' selected' : ''}`,
        onclick: () => sendCommand({ type: 'inspect', patient: pid }),
      },
        h('strong', {}, pid),
        h('span', {}, p.name),
        h('small', {}, active ? 'On the cylinder now' : 'Tap to view'),
      );
    })),
  );
}

// True-perspective head position: sliders for the viewer's eye {x,y,z} (metres) in the dome.
// Replaces "get closer" guesswork with the real Igloo eye offset - re-warps the perspective so
// the scene stays geometrically correct from where the viewer actually stands. Works together
// with the magnifier above (perspective vs. magnification are independent controls).
function headControls(head) {
  const centred = !head.x && !head.y && !head.z;
  const axisRow = (axis, label, lim) => h('label', { class: 'head-axis' },
    h('span', { class: 'head-label' }, label),
    h('input', {
      type: 'range', min: String(-lim), max: String(lim), step: '0.1',
      value: String(head[axis]),
      oninput: (event) => sendHead(axis, event.target.value),
    }),
    h('span', { class: 'head-val' }, `${head[axis].toFixed(1)} m`),
  );
  return h('section', { class: 'actions head-controls' },
h('div', { class: 'pending' }, "True perspective - set the viewer's head position in the dome"),
    axisRow('x', '<-> Side', HEAD_MAX_XZ),
    axisRow('y', '<-> Height', HEAD_MAX_Y),
    axisRow('z', 'Depth', HEAD_MAX_XZ),
    h('button', { class: 'btn', disabled: centred ? 'disabled' : null, onclick: () => sendCommand({ type: 'head', x: 0, y: 0, z: 0 }) }, 'Center head'),
  );
}

// The safety items grouped under the patient each belongs to (the two out-of-place things at that
// bedside), so the cohort reviews them per patient rather than as a flat list of ten cards.
function reviewView() {
  return h('main', { class: 'view review-by-patient' },
    h('h2', {}, 'Safety items by patient'),
    h('p', { class: 'pending' }, 'The two items out of place at each bedside. Tap any card to enlarge.'),
    PATIENTS.map((p) => h('section', { class: 'review-patient' },
      h('header', { class: 'review-patient-head' },
        h('div', { class: 'pid' }, p.id),
        h('div', {}, h('strong', {}, p.name), h('span', { class: 'cond' }, p.condition)),
      ),
      h('div', { class: 'review-grid infos' }, hazardsFor(p.id).map((card) => h('button', {
        class: 'card info',
        onclick: () => openImage(card),
      },
        h('img', { src: encodeURI(card.image), alt: card.label, loading: 'lazy' }),
        h('span', {}, card.label),
      ))),
    )),
  );
}

function resultView() {
  const result = scoreRanking(state.live.picks);
  return h('main', { class: 'view' },
    h('div', { class: 'score-banner' },
      h('strong', {}, `${result.correct} / ${result.total}`),
      h('span', {}, 'recommended-priority matches'),
    ),
    h('table', { class: 'result' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Priority'), h('th', {}, 'Submitted'), h('th', {}, 'Recommended'), h('th', {}, ''))),
      h('tbody', {}, result.rows.map((row) => h('tr', { class: row.ok ? 'ok' : 'no' },
        h('td', {}, String(row.priority)),
        h('td', {}, row.you ? byId(row.you).name : '-'),
        h('td', {}, byId(row.correctId).name),
        h('td', {}, row.ok ? 'OK' : 'Review'),
      ))),
    ),
  );
}

async function sendCommand(command) {
  try {
    const response = await fetch('/command', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(command),
    });
    if (!response.ok) throw new Error(await response.text());
    set({ message: `Sent ${command.type}`, connected: true });
  } catch {
    set({ message: 'Command failed - check server and Wi-Fi', connected: false });
  }
}

function showModal(node) {
  modalHost.innerHTML = '';
  const overlay = h('div', { class: 'overlay', onclick: (event) => { if (event.target === overlay) closeModal(); } }, node);
  modalHost.append(overlay);
}

function closeModal() {
  modalHost.innerHTML = '';
}

function openImage(card) {
  showModal(h('div', { class: 'modal image' },
    h('div', { class: 'modal-head' }, h('span', {}, card.label), h('button', { class: 'btn', onclick: closeModal }, 'Close')),
    h('img', { src: encodeURI(card.image), alt: card.label }),
  ));
}

function confirmReset() {
  showModal(h('div', { class: 'modal confirm' },
    h('h3', {}, 'Reset scenario?'),
    h('p', {}, 'This clears the projected ranking and starts the next group.'),
    h('div', { class: 'actions' },
      h('button', { class: 'btn', onclick: closeModal }, 'Cancel'),
      h('button', { class: 'btn danger', onclick: () => { closeModal(); sendCommand({ type: 'reset' }); } }, 'Reset'),
    ),
  ));
}

async function loadInitialState() {
  try {
    const response = await fetch('/state');
    if (!response.ok) throw new Error('state unavailable');
    setLive(await response.json());
  } catch {
    set({ connected: false, message: 'Waiting for control server' });
  }
}

function connectEvents() {
  try {
    const events = new EventSource('/events');
    events.addEventListener('open', () => set({ connected: true, message: 'Connected' }));
    events.addEventListener('state', (event) => setLive(JSON.parse(event.data)));
    events.addEventListener('error', () => set({ connected: false, message: 'Reconnecting...' }));
  } catch {
    set({ connected: false, message: 'Live sync unavailable' });
  }
}

function render() {
  root.innerHTML = '';
  root.append(navBar());
  if (state.view === 'inspect') root.append(inspectView());
  else if (state.view === 'review') root.append(reviewView());
  else if (state.view === 'result') root.append(resultView());
  else root.append(controlView());
}

render();
loadInitialState();
connectEvents();
