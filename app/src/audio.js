// audio.js — ambient "hospital noise" loop + one-shot panel audio.
//
// IMPORTANT: no audio asset ships with the project yet (the storyboard only notes
// "Need hospital noise"). This manager therefore treats every source as OPTIONAL and
// fails silently if a file is missing, so the experience never breaks for lack of audio.
// Drop a file at ../audio/hospital-ambience.mp3 to enable the ambient bed; add per-panel
// clips at ../audio/panels/<id>.mp3 to enable panel narration.

const AMBIENT_SRC = 'audio/hospital-ambience.mp3';
const PANEL_DIR = 'audio/panels/';

export function createAudio() {
  let enabled = true;
  let ambient = null;   // HTMLAudioElement for the looping bed
  let panel = null;     // HTMLAudioElement for the current one-shot

  function tryPlay(el) {
    // Browsers block autoplay until a user gesture; swallow the rejection.
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  function ensureAmbient() {
    if (ambient) return ambient;
    ambient = new Audio(encodeURI(AMBIENT_SRC));
    ambient.loop = true;
    ambient.volume = 0.35;
    ambient.addEventListener('error', () => { /* file absent — stay silent */ });
    return ambient;
  }

  return {
    // Start/stop the looping ambient bed for scenes that want hospital noise.
    setAmbient(on) {
      if (!enabled) return;
      const el = ensureAmbient();
      if (on) tryPlay(el);
      else el.pause();
    },
    // Play a short clip for a media panel, if a matching file exists.
    playPanel(panelId) {
      if (!enabled) return;
      if (panel) { panel.pause(); panel = null; }
      panel = new Audio(encodeURI(PANEL_DIR + panelId + '.mp3'));
      panel.volume = 0.9;
      panel.addEventListener('error', () => {});
      tryPlay(panel);
    },
    stopPanel() {
      if (panel) { panel.pause(); panel = null; }
    },
    setEnabled(on) {
      enabled = on;
      if (!on) {
        if (ambient) ambient.pause();
        if (panel) panel.pause();
      }
    },
    isEnabled() { return enabled; },
  };
}
