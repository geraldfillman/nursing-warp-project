// iglooPerspective.js — true-perspective "custom head position", ported from the Igloo Vision
// IglooCamera template (igloo_demo_templates/Igloo Camera/src/IglooCamera.ts, True Perspective
// XML v2). That template models the viewer's eye {x,y,z} inside a cylinder of a given radius and
// height; moving the eye is what Igloo calls "true perspective".
//
// Here the cylinder geometry is used only to keep the eye offset PHYSICAL: a head move of N
// metres is scaled into scene units against the content sphere so the resulting parallax matches
// what the same move would produce in the real 3 m Igloo (see eyeMetresToScene). The actual
// reprojection (content point -> direction from the moved eye) happens in the equirect shader
// (iglooCubemap.js) and in the operator preview camera (main.js). At eye=(0,0,0) every path
// collapses to the unchanged centred view, so the default cylinder deployment is untouched.

// Ported from DEFAULT_IGLOO_CONFIG.cylinder (True Perspective XML v2).
export const CYLINDER = Object.freeze({ radius: 3.0, height: 2.2, thetaRange: 360, thetaOffset: 0 });

// Head-position travel limits (metres), kept inside the cylinder with margin so the eye never
// reaches the wall/ceiling/floor: about half the radius horizontally, ~0.8 m vertically.
export const HEAD_MAX_XZ = 1.5;
export const HEAD_MAX_Y = 0.8;

const ORIGIN = Object.freeze({ x: 0, y: 0, z: 0 });

function clampAxis(value, limit) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-limit, Math.min(limit, n));
}

// Clamp a raw {x,y,z} head position (metres) into the safe travel box.
export function clampHead(head) {
  if (!head || typeof head !== 'object') return { ...ORIGIN };
  return {
    x: clampAxis(head.x, HEAD_MAX_XZ),
    y: clampAxis(head.y, HEAD_MAX_Y),
    z: clampAxis(head.z, HEAD_MAX_XZ),
  };
}

// True when the head is at the cylinder centre (the unchanged, centred view).
export function isHeadCentred(head) {
  return !head || (!head.x && !head.y && !head.z);
}

// Convert a head position in metres to scene units, scaled so 1 m of travel yields the same
// parallax (offset / content distance) it would in a real cylinder of radius CYLINDER.radius.
// With sphereRadius = content distance, parallax ≈ headMetres / CYLINDER.radius, matching the
// physical Igloo regardless of the scene's absolute scale.
export function eyeMetresToScene(head, sphereRadius) {
  const h = clampHead(head);
  const scale = sphereRadius / CYLINDER.radius;
  return { x: h.x * scale, y: h.y * scale, z: h.z * scale };
}
