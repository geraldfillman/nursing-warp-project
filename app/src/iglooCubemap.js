// iglooCubemap.js — "Igloo mode" output.
//
// Despite the name, it outputs a full EQUIRECTANGULAR frame (2:1). The scene is captured
// with a CubeCamera into a cube render target, then a fullscreen pass converts the cube to
// equirectangular. On the Igloo, set the WebView to a 2:1 resolution and apply the
// TruePerspective effect (the documented game-engine-layer path) — no Cubemap→Equirect
// effect needed, because the conversion happens here, with standard unambiguous math.
//
// (If you prefer to reuse WarpVR's exact 6×1 cubemap + Cubemap→Equirect chain, that is a
//  future option; equirect is chosen here to remove cube-face-order ambiguity.)

import * as THREE from 'three';

const PI = Math.PI;

const VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Equirect uv -> direction -> sample cube. Matches yawPitchToVector():
// front = -Z, +x right, +y up. lon spans -PI..PI, lat spans -PI/2..PI/2.
//
// Magnifier: uZoom narrows the angular window mapped across the full 2:1 frame, centred on
// uCenter (yaw, pitch in radians). At uZoom=1, uCenter=0 the window is the full sphere
// (unchanged); at uZoom=N it shows a 1/N slice, enlarged N×, so ICE warps a magnified region
// around the cylinder.
//
// True perspective (custom head position): uEye is the viewer's eye in scene units. The scene
// content is treated as living on a sphere of radius uContentR (the video sphere), so each pixel's
// centred direction `dir0` corresponds to a content point P = uContentR * dir0; from a moved eye
// that point is seen along normalize(P - uEye). At uEye=0 this is exactly dir0 — byte-identical to
// the centred output — and any offset produces geometrically correct parallax against the content.
const FRAG = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform samplerCube tCube;
  uniform float uZoom;
  uniform vec2 uCenter;
  uniform vec3 uEye;
  uniform float uContentR;
  const float PI = 3.141592653589793;
  void main() {
    float lon = uCenter.x + (vUv.x - 0.5) * (2.0 * PI / uZoom);
    float lat = uCenter.y + (vUv.y - 0.5) * (PI / uZoom);
    float cl = cos(lat);
    vec3 dir0 = vec3(cl * sin(lon), sin(lat), -cl * cos(lon));
    vec3 dir = normalize(uContentR * dir0 - uEye);
    gl_FragColor = textureCube(tCube, dir);
  }
`;

export function createIglooRenderer(renderer, scene, { faceSize = 1024, contentRadius = 500 } = {}) {
  const cubeRT = new THREE.WebGLCubeRenderTarget(faceSize, {
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const cubeCamera = new THREE.CubeCamera(1, 2000, cubeRT);

  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tCube: { value: cubeRT.texture },
      uZoom: { value: 1 },
      uCenter: { value: new THREE.Vector2(0, 0) },
      uEye: { value: new THREE.Vector3(0, 0, 0) },
      uContentR: { value: contentRadius },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quadScene.add(quad);

  // Current magnifier window, mirrored here so pointerToDirection inverts the same mapping.
  let curZoom = 1;
  let curYaw = 0;
  let curPitch = 0;

  return {
    // Render one equirect frame to the canvas. zoom>1 magnifies a 1/zoom window centred on
    // focus {yaw, pitch} (radians); pitch is clamped so the window stays within the poles.
    // eye {x,y,z} (scene units) offsets the viewer for true perspective; null/origin = centred.
    render(zoom = 1, focus = null, eye = null) {
      curZoom = Math.max(1, Number(zoom) || 1);
      const maxPitch = (PI / 2) * (1 - 1 / curZoom);   // keep the lat window inside [-PI/2, PI/2]
      curYaw = focus ? (Number(focus.yaw) || 0) : 0;
      curPitch = focus ? Math.max(-maxPitch, Math.min(maxPitch, Number(focus.pitch) || 0)) : 0;
      material.uniforms.uZoom.value = curZoom;
      material.uniforms.uCenter.value.set(curYaw, curPitch);
      material.uniforms.uEye.value.set(Number(eye?.x) || 0, Number(eye?.y) || 0, Number(eye?.z) || 0);
      cubeCamera.update(renderer, scene);
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCam);
    },
    // Inverse of the equirect mapping (incl. the current magnifier window): canvas pixel -> dir.
    // py is measured from the TOP of the canvas (standard pointer event coords).
    pointerToDirection(px, py, width, height) {
      const u = px / width;
      const v = 1 - py / height;
      const lon = curYaw + (u - 0.5) * (2 * PI / curZoom);
      const lat = curPitch + (v - 0.5) * (PI / curZoom);
      const cl = Math.cos(lat);
      return new THREE.Vector3(cl * Math.sin(lon), Math.sin(lat), -cl * Math.cos(lon)).normalize();
    },
    dispose() {
      cubeRT.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
