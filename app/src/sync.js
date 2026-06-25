// sync.js — share experience state across the surfaces of a session.
//
// Cross-machine (the real Igloo deployment: cylinder WebView + tablet on the LAN):
// the Node control server, via SSE ('/events') in and POST '/state' out. This is the path
// that actually bridges different machines.
// Same-browser fallback (operator + cylinder windows on one PC, no server): BroadcastChannel,
// then localStorage 'storage' events. If neither bridges the setup, the app stays fully
// operable single-window (press "O").

const CHANNEL = 'nursing-sim';
const LS_KEY = 'nursing-sim-state';

export function createSync(onState, onCommand = () => {}) {
  let bc = null;
  try { bc = new BroadcastChannel(CHANNEL); } catch { bc = null; }

  if (bc) bc.onmessage = (e) => { if (e.data && e.data.type === 'state') onState(e.data.state); };

  window.addEventListener('storage', (e) => {
    if (e.key === LS_KEY && e.newValue) {
      try { onState(JSON.parse(e.newValue)); } catch { /* ignore malformed */ }
    }
  });

  try {
    const events = new EventSource('/events');
    events.addEventListener('state', (event) => {
      try { onState(JSON.parse(event.data)); } catch { /* ignore malformed */ }
    });
    events.addEventListener('command', (event) => {
      try { onCommand(JSON.parse(event.data)); } catch { /* ignore malformed */ }
    });
  } catch { /* server sync is optional */ }

  return {
    publish(state) {
      if (bc) { try { bc.postMessage({ type: 'state', state }); } catch { /* ignore */ } }
      try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch { /* ignore */ }
      try {
        fetch('/state', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(state),
          keepalive: true,
        }).catch(() => {});
      } catch { /* server sync is optional */ }
    },
    // Read any state persisted by a prior/peer window (used on cylinder startup).
    readLast() {
      try { const v = localStorage.getItem(LS_KEY); return v ? JSON.parse(v) : null; } catch { return null; }
    },
    // Fetch the server's authoritative state. Used on cylinder startup so an ICE WebView
    // reload recovers an in-progress session (the server outlives the WebView's own
    // localStorage, which a reload may wipe). Returns null if no control server is reachable.
    async fetchServerState() {
      try {
        const res = await fetch('/state', { cache: 'no-store' });
        if (!res.ok) return null;
        return await res.json();
      } catch { return null; }
    },
  };
}
