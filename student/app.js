const connection = document.querySelector('#connection');
const phaseTitle = document.querySelector('#phaseTitle');
const phaseText = document.querySelector('#phaseText');
const notes = document.querySelector('#notes');
const clearNotes = document.querySelector('#clearNotes');

const NOTES_KEY = 'nursing.student.notes';
notes.value = localStorage.getItem(NOTES_KEY) || '';
notes.addEventListener('input', () => localStorage.setItem(NOTES_KEY, notes.value));
clearNotes.addEventListener('click', () => {
  notes.value = '';
  localStorage.removeItem(NOTES_KEY);
});

function setConnection(ok, text) {
  connection.textContent = text;
  connection.className = `status ${ok ? 'ok' : 'warn'}`;
}

function phaseFor(state) {
  const pass = Number(state?.pass) === 2 ? 2 : 1;
  const picks = Array.isArray(state?.picks) ? state.picks.length : 0;
  if (!state || state.sceneId === 'welcome') {
    return ['Welcome', 'First listen to the nursing note for all five patients. After that, use the reference document you receive before prioritizing.'];
  }
  if (state.sceneId === 'challenge') {
    return [`Challenge ${pass}: Priority ${Math.min(picks + 1, 5)} of 5`, 'Discuss assessment cues and agree before the facilitator locks the next priority.'];
  }
  if (state.sceneId === 'inspect') {
    return ['Bedside Safety Check', 'Look closely for unsafe or out-of-place items and capture your rationale in the notes.'];
  }
  if (state.sceneId === 'review') {
    return ['Review Discussion', 'Compare your first ranking with the bedside findings before starting the scored challenge.'];
  }
  if (state.sceneId === 'score' && !state.revealed) {
    return ['Final Ranking Review', 'Review your locked ranking as a team before the recommended order is revealed.'];
  }
  if (state.sceneId === 'score') {
    return ['Debrief', 'Connect the recommended order to acuity, safety findings, and nursing priorities.'];
  }
  return ['Simulation Active', 'Follow the facilitator prompts on the Igloo display.'];
}

function applyState(state) {
  const [title, text] = phaseFor(state);
  phaseTitle.textContent = title;
  phaseText.textContent = text;
}

async function loadInitialState() {
  try {
    const response = await fetch('/state', { cache: 'no-store' });
    if (!response.ok) throw new Error('state unavailable');
    applyState(await response.json());
    setConnection(true, 'Connected');
  } catch {
    setConnection(false, 'Waiting');
  }
}

function connectEvents() {
  try {
    const events = new EventSource('/events');
    events.addEventListener('open', () => setConnection(true, 'Connected'));
    events.addEventListener('state', (event) => applyState(JSON.parse(event.data)));
    events.addEventListener('error', () => setConnection(false, 'Reconnecting'));
  } catch {
    setConnection(false, 'Offline');
  }
}

loadInitialState();
connectEvents();
