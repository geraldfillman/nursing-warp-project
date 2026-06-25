// hotspots.js — 3D scene objects (hotspot markers, text banners, image panels) and
// camera-independent angular hit-testing. Everything here is built in 3D so it is
// captured by the CubeCamera and therefore visible on the cylinder, not just in preview.

import * as THREE from 'three';

const DEG = Math.PI / 180;
export const SPHERE_RADIUS = 500;

// Convert (yaw,pitch) in degrees to a unit direction. Convention: yaw 0 looks toward -Z
// (front), +yaw rotates right (+X), +pitch tilts up (+Y). Matches the equirect shader.
export function yawPitchToVector(yawDeg, pitchDeg) {
  const yaw = yawDeg * DEG;
  const pitch = pitchDeg * DEG;
  return new THREE.Vector3(
    Math.cos(pitch) * Math.sin(yaw),
    Math.sin(pitch),
    -Math.cos(pitch) * Math.cos(yaw),
  ).normalize();
}

// --- Canvas helpers -------------------------------------------------------------------
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Build a pill-shaped marker texture with a label. Returns a CanvasTexture.
function markerTexture(label, { fg = '#ffffff', bg = 'rgba(20,40,70,0.85)', accent = '#ffd23f' } = {}) {
  const w = 512, h = 160;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = bg;
  roundRect(ctx, 8, 8, w - 16, h - 16, 40); ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = accent; ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = 'bold 56px system-ui, Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2, w - 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Accent colour per hotspot kind/state. Selected (pending) picks glow green; the Submit
// confirm is amber so it reads as the deliberate "lock it in" action.
function accentFor(hotspot) {
  if (hotspot.selected) return '#34d399';
  if (hotspot.kind === 'submit') return '#f59e0b';
  if (hotspot.kind === 'patient') return '#4fd1c5';
  return '#ffd23f';
}

// A hotspot marker: a sprite at (yaw,pitch) carrying its hotspot data for hit-testing.
export function makeHotspotSprite(hotspot) {
  const label = hotspot.selected ? '✓ ' + hotspot.label : hotspot.label;
  const tex = markerTexture(label, { accent: accentFor(hotspot) });
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  const dir = yawPitchToVector(hotspot.yaw, hotspot.pitch);
  sprite.position.copy(dir.multiplyScalar(SPHERE_RADIUS * 0.6));
  const s = SPHERE_RADIUS * 0.16;
  sprite.scale.set(s, s * (160 / 512), 1);
  sprite.renderOrder = 10;
  sprite.userData.hotspot = hotspot;
  sprite.userData.direction = yawPitchToVector(hotspot.yaw, hotspot.pitch);
  return sprite;
}

// Multi-line text banner as a flat plane placed at (yaw,pitch). Good for prompts/score.
//
// Formatting is "measure then fit": fonts shrink until the longest line fits the box width,
// the canvas height grows to the real line count, and text is NEVER squished by a maxWidth
// or clipped by a fixed height — the failure mode seen on the overflowing info card.
const TXT_FONT = 'system-ui, Arial, sans-serif';
export function makeTextPlane(lines, { yaw = 0, pitch = 6, angularWidth = 50, accent = '#ffd23f', title = '' } = {}) {
  const cw = 2048, pad = 90;
  const innerW = cw - pad * 2;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const fits = (size, bold, text) => { ctx.font = `${bold ? 'bold ' : ''}${size}px ${TXT_FONT}`; return ctx.measureText(text).width <= innerW; };
  const shrinkToFit = (start, min, bold, texts) => {
    let s = start;
    while (s > min && texts.some((t) => !fits(s, bold, t))) s -= 2;
    return s;
  };

  // Pick the largest readable sizes that fit (no horizontal squishing).
  const bodySize = lines.length ? shrinkToFit(58, 26, false, lines) : 58;
  const titleSize = title ? shrinkToFit(80, 34, true, [title]) : 0;
  const lineH = Math.round(bodySize * 1.5);
  const titleH = title ? Math.round(titleSize * 1.7) : 0;
  const ch = pad * 2 + titleH + lines.length * lineH;   // grows to fit — no clipping

  c.width = cw; c.height = ch;                            // resize clears + resets the context
  ctx.fillStyle = 'rgba(10,20,35,0.86)';
  roundRect(ctx, 0, 0, cw, ch, 40); ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = accent; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  let y = pad;
  if (title) {
    ctx.fillStyle = accent; ctx.font = `bold ${titleSize}px ${TXT_FONT}`;
    ctx.fillText(title, cw / 2, y); y += titleH;
  }
  ctx.fillStyle = '#f2f6ff'; ctx.font = `${bodySize}px ${TXT_FONT}`;
  for (const line of lines) { ctx.fillText(line, cw / 2, y); y += lineH; }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false });
  // Size by ANGULAR width so the panel never dominates the field of view (the "too close /
  // huge" problem). A panel at distance D subtends `angularWidth`° horizontally.
  const D = SPHERE_RADIUS * 0.72;
  const planeW = 2 * D * Math.tan(THREE.MathUtils.degToRad(angularWidth) / 2);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeW * (ch / cw)), mat);
  mesh.position.copy(yawPitchToVector(yaw, pitch).multiplyScalar(D));
  mesh.lookAt(0, 0, 0);
  mesh.renderOrder = 9;
  return mesh;
}

// A large image panel (the clinical info cards) placed at the front.
export function makeImagePlane(url, { yaw = 0, pitch = 4, width = 900 } = {}) {
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, opacity: 0 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.6), mat);
  new THREE.TextureLoader().load(encodeURI(url), (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    mat.map = tex; mat.opacity = 1;
    const img = tex.image;
    if (img && img.width) {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.PlaneGeometry(width, width * (img.height / img.width));
    }
    mat.needsUpdate = true;
  });
  const dir = yawPitchToVector(yaw, pitch);
  mesh.position.copy(dir.clone().multiplyScalar(SPHERE_RADIUS * 0.5));
  mesh.lookAt(0, 0, 0);
  mesh.renderOrder = 12;
  return mesh;
}

// Camera-independent hit test: pick the hotspot whose direction is closest to `dir`
// and within `maxAngleDeg`. `sprites` is an array of hotspot sprites.
export function hitTest(dir, sprites, maxAngleDeg = 12) {
  const cosMax = Math.cos(maxAngleDeg * DEG);
  let best = null, bestDot = cosMax;
  for (const s of sprites) {
    if (!s.visible || !s.userData.hotspot) continue;
    const d = s.userData.direction;
    const dot = dir.x * d.x + dir.y * d.y + dir.z * d.z;
    if (dot > bestDot) { bestDot = dot; best = s; }
  }
  return best ? best.userData.hotspot : null;
}
