// What stands along the kerb: lamps between the street trees, benches (in the parks too), and a shelter
// where the buses run. It's for looking at close up. From farther off a lamp post is thinner than an art
// pixel and only makes the street look dirty, so none of it is there until an art pixel is small enough;
// then it comes up out of the pavement as you go nearer. Nothing's built until somebody has.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NIGHT_AT } from './pixel.js';

// how many art pixels to a unit there have to be before any of it's there, and for all of it
const FROM = 34, FULL = 46;
const CAP = 5000; // of each kind

const IRON = '#2b2737', WOOD = '#b8684e', PALE = '#cdc8d2', PANE = '#86bfd9', RED = '#c0413b', BULB = '#f2efe9';
// (in units, standing on the ground at 0 with the street on the +z side. lit: it's a lamp, on by night)
function box(w, h, d, x, y, z, hex, lit = 0) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), n = g.attributes.position.count, c = new THREE.Color(hex);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, k) => [c.r, c.g, c.b][k % 3]), 3));
  g.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(n).fill(lit), 1));
  g.deleteAttribute('uv');
  return g;
}
const MODELS = {
  lamp: () => [box(0.05, 0.03, 0.05, 0, 0, 0, IRON), box(0.022, 0.4, 0.022, 0, 0, 0, IRON), box(0.022, 0.022, 0.12, 0, 0.4, 0.05, IRON), box(0.05, 0.03, 0.06, 0, 0.375, 0.1, BULB, 1)],
  bench: () => [box(0.2, 0.02, 0.07, 0, 0.055, 0, WOOD), box(0.2, 0.06, 0.018, 0, 0.075, -0.035, WOOD), ...[-0.075, 0.075].map(x => box(0.02, 0.055, 0.06, x, 0, 0, IRON))],
  stop: () => [
    box(0.42, 0.025, 0.17, 0, 0.23, 0, RED), box(0.4, 0.17, 0.012, 0, 0.05, -0.07, PANE), box(0.26, 0.02, 0.05, -0.05, 0.055, -0.035, WOOD),
    ...[-0.2, 0.2].map(x => box(0.02, 0.23, 0.02, x, 0, -0.07, IRON)), box(0.012, 0.17, 0.12, -0.2, 0.05, -0.005, PALE, 0.7), // (the poster at the end of it, lit from inside)
    box(0.018, 0.34, 0.018, 0.27, 0, 0.05, IRON), box(0.08, 0.08, 0.02, 0.27, 0.32, 0.05, '#f2c14e'), // the sign the bus stops at
  ],
};

// spots: { lamp, bench, stop }, each a list of { x, y, z, face (the way to the street), born }
export function buildCurbside({ spots, unit, shared }) {
  const group = new THREE.Group();
  let built = false;
  const build = () => {
    built = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3().setScalar(unit);
    for (const kind of Object.keys(MODELS)) {
      // (too many are thinned out evenly, or the last streets would have none)
      const all = spots[kind], list = all.length > CAP ? Array.from({ length: CAP }, (_, k) => all[Math.floor(k * all.length / CAP)]) : all;
      if (!list.length) continue;
      const geo = mergeGeometries(MODELS[kind]()), mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      geo.setAttribute('aBorn', new THREE.InstancedBufferAttribute(Float32Array.from(list, s => s.born), 1));
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, { uLand: shared.uLand, uPx: shared.uPx, uNight: shared.uNight, uTurn: shared.uTurn });
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>\nattribute float aBorn, aLit; uniform float uLand, uPx, uNight, uTurn; varying float vLit;\n${NIGHT_AT}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            float up = smoothstep(aBorn, aBorn + 0.015, uLand) * smoothstep(${FROM.toFixed(1)}, ${FULL.toFixed(1)}, ${unit} / uPx);
            transformed.y *= up;
            if (up < 0.001) transformed *= 0.0;`)
          .replace('#include <project_vertex>', `#include <project_vertex>
            vLit = aLit > 0.0 && uNight > 0.0 && nightAt(gl_Position.xy * 0.5 + 0.5) > 0.4 ? aLit : 0.0;`);
        // (how bright a light is goes to the pixel pass in the alpha: see pixel.js)
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vLit;')
          .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 1.0 - vLit;');
      };
      mat.customProgramCacheKey = () => `curbside-${unit}`;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((s, k) => mesh.setMatrixAt(k, m.compose(at.set(s.x, s.y, s.z), q.setFromAxisAngle(UP, s.face), size)));
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
  };
  group.visible = false;
  // before each picture is drawn: is it near enough for any of this?
  group.userData.look = () => {
    group.visible = unit / shared.uPx.value > FROM;
    if (group.visible && !built) build();
  };
  return group;
}
