// Tower cranes for the last page of a year in review: they stand on buildings put up in it, go up with them
// as the year's work is done once more, and set to work. Those buildings aren't finished yet: each crane
// swings out, lets its hook down to the street for a load, winds it up, swings back and sets it down on the
// deck, and the building is a few floors higher for it. (The city's own cranes, one on each of its
// most-edited files, are part of its buildings: see buildings.js.)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CRANES = 8; // at most: a skyline of them, not a thicket

const YELLOW = '#f2c14e', SHADE = '#c98a2b', RED = '#c0413b', STEEL = '#4a4458', GLASS = '#86bfd9', PAPER = '#f2efe9';
const LOADS = [RED, GLASS, PAPER, '#e8833a'].map(c => new THREE.Color(c));
const LIT = new THREE.Color('#ff6a4a'), UNLIT = new THREE.Color('#7a2a35');
const JIB = 0.86, NEAR = 0.36, FAR = 0.84, ROUND = 5; // how high the jib is; how near and how far out the hook runs on it; how long a load takes, in seconds

const part = (w, h, d, x, y, z, hex) => {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) col.set([c.r, c.g, c.b], k * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(col, 3));
};
// a stay, from one point down to another along the jib
const stay = (x0, y0, x1, y1, hex) => part(Math.hypot(x1 - x0, y1 - y0), 0.03, 0.03, 0, -0.015, 0, hex).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
// one crane, its mast a unit high, its jib along x. Built in lengths, light and dark by turns, as a
// lattice looks from here
function model() {
  // (thick, for a crane: the pixel pass inks the outline of whatever stands before something farther off,
  // and a mast two art pixels wide would be nothing but outline)
  const mast = Array.from({ length: 6 }, (_, k) => part(0.12, 0.8 / 6, 0.12, 0, k * 0.8 / 6, 0, k % 2 ? SHADE : YELLOW));
  const jib = Array.from({ length: 6 }, (_, k) => part(0.15, 0.1, 0.11, 0.135 + k * 0.15, JIB, 0, k === 5 ? RED : k % 2 ? SHADE : YELLOW));
  return mergeGeometries([
    part(0.26, 0.07, 0.26, 0, 0, 0, STEEL), ...mast,                                             // foot, mast
    part(0.2, 0.15, 0.2, 0.02, 0.7, 0, RED), part(0.06, 0.07, 0.21, 0.1, 0.75, 0, GLASS),         // cab, its window
    part(0.11, 0.26, 0.11, 0, JIB, 0, YELLOW),                                                   // peak
    stay(0, JIB + 0.25, 0.62, JIB + 0.1, STEEL), stay(0, JIB + 0.25, -0.32, JIB + 0.1, STEEL),
    ...jib, part(0.34, 0.1, 0.11, -0.2, JIB, 0, YELLOW), part(0.2, 0.22, 0.2, -0.32, 0.7, 0, STEEL), // jib, and the weight behind
  ]);
}
const LOW = 0.5, TOP = 0.93, LOTS = 6; // how much of a building there is to begin with, at the least; how far it gets; in how many loads
const ease = k => k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, ramp = (p, a, b) => ease(Math.min(1, Math.max(0, (p - a) / (b - a))));
const some = (k, n) => { const x = Math.sin(k * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); }; // (0..1, always the same for the same two)

export function buildCranes(unit) {
  const lambert = more => new THREE.MeshLambertMaterial({ flatShading: true, ...more });
  const many = (g, m) => { const mesh = new THREE.InstancedMesh(g, m, CRANES); mesh.frustumCulled = false; mesh.count = 0; return mesh; };
  const frames = many(model(), lambert({ vertexColors: true }));
  const ropes = many(part(0.045, 1, 0.045, 0, -1, 0, STEEL), lambert({ vertexColors: true })); // (a unit down from the jib)
  const hooks = many(part(0.11, 0.08, 0.11, 0, -0.08, 0, STEEL), lambert({ vertexColors: true }));
  const loads = many(new THREE.BoxGeometry(0.26, 0.15, 0.2).translate(0, -0.15, 0), lambert());
  const lamps = many(new THREE.BoxGeometry(0.1, 0.09, 0.1).translate(0, JIB + 0.3, 0), new THREE.MeshBasicMaterial());
  // the columns of the next floor, up from the deck at its corners
  const posts = many(mergeGeometries([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(0.2, 1, 0.2, x * 0.5, 0, z * 0.5, '#968a6e'))), lambert({ vertexColors: true }));
  const mesh = new THREE.Group(), all = [frames, ropes, hooks, loads, lamps, posts];
  mesh.add(...all); mesh.visible = false;
  for (let k = 0; k < CRANES; k++) { loads.setColorAt(k, LOADS[0]); lamps.setColorAt(k, UNLIT); }
  const m = new THREE.Matrix4(), base = new THREE.Matrix4(), q = new THREE.Quaternion(), none = new THREE.Quaternion(), lean = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  let on = [];
  // Where crane k has got to: a round fetches a load, the next one sets it down. (Worked out from the time
  // alone, so a picture taken now shows what's on the screen now)
  function at(k, time, deep, deck) {
    const r = time / ROUND + k * 0.37, n = Math.floor(r), p = r - n, full = n % 2 !== 0; // (full: it sets off with one on the hook)
    // (what it brings goes onto the deck, close by the mast; what it fetches is anywhere down in the street)
    // (it starts out over the street in front, where it's seen, and goes no farther round than a third)
    const way = n => k * 2.4 + (n % 2 ? 1 : -1) * (0.45 + 0.6 * some(k, n)), out = n => n % 2 ? deck : NEAR + (FAR - NEAR) * some(k + 9, n);
    const go = ramp(p, 0, 0.42), down = ramp(p, 0.4, 0.62) - ramp(p, 0.72, 0.95);
    // (what hangs from it falls behind as it swings, and comes to rest after it)
    const late = ramp(p - 0.05, 0, 0.42), lag = (late - go) * (way(n) - way(n - 1));
    return { turn: way(n - 1) + (way(n) - way(n - 1)) * go, out: out(n - 1) + (out(n) - out(n - 1)) * go, drop: 0.2 + ((full ? JIB - 0.24 : deep) - 0.2) * down, lag,
      load: (p < 0.67) === full, which: Math.floor(n / 2) + k };
  }
  // how many loads crane k has set down by then, the last of them turning into floors as it's counted
  const brought = (k, time) => { const x = (time / ROUND + k * 0.37 + 0.33) / 2, n = Math.floor(x); return n - 1 + ramp(x - n, 0, 0.12); };
  return {
    mesh,
    // where they stand: [{ x, z, y (the building's foot), h (its height), w, d, rot, i }], or none. (And from
    // the first update on, top: how high the building has got)
    get on() { return on; },
    set(list) { on = (list ?? []).slice(0, CRANES); for (const a of all) a.count = on.length; mesh.visible = !!on.length; },
    // px: an art pixel's size (they're never so small that they can't be made out);
    // rise: how far up a building is (1: all the way, and a little over as it settles)
    update(time, px, rise = () => 1) {
      on.forEach((c, k) => {
        c.since ??= time;
        const from = LOW + 0.2 * some(k, 3);
        c.top = c.h * (from + (TOP - from) * Math.min(1, Math.max(0, brought(k, time) - brought(k, c.since)) / LOTS));
        // (it's put up on the first floors, and springs a little past its height)
        const up = Math.max(0, rise(c.i)), b = Math.min(1, up * 1.6), s = Math.max(unit * 1.5, px * 40) * Math.max(0, 1 + 2.2 * (b - 1) ** 3 + 1.2 * (b - 1) ** 2);
        const deck = Math.min(c.h * up, c.top), wide = Math.min(c.w, c.d), foot = c.y + deck;
        const w = at(k, time, s ? Math.min(1.3, Math.max(0.5, (deck * 0.7) / s + 0.5)) : 0.2, s ? Math.min(NEAR, Math.max(0.2, wide * 0.3 / s)) : 0.2);
        base.compose(pos.set(c.x, foot, c.z), q.setFromAxisAngle(UP, w.turn), scl.set(s, s, s));
        frames.setMatrixAt(k, base); lamps.setMatrixAt(k, base);
        posts.setMatrixAt(k, m.compose(pos.set(c.x, foot, c.z), lean.setFromAxisAngle(UP, c.rot), scl.set(c.w * 0.6, s * 0.12 * b, c.d * 0.6)));
        const z = -w.lag * w.out * Math.min(1, w.drop + 0.3) * 0.6;
        ropes.setMatrixAt(k, m.compose(pos.set(w.out, JIB, 0), lean.setFromAxisAngle(SIDE, -Math.atan2(z, w.drop)), scl.set(1, Math.hypot(z, w.drop), 1)).premultiply(base));
        hooks.setMatrixAt(k, m.compose(pos.set(w.out, JIB - w.drop, z), none, scl.set(1, 1, 1)).premultiply(base));
        const l = w.load ? 1 : 0;
        loads.setMatrixAt(k, m.compose(pos.set(w.out, JIB - w.drop - 0.07, z), none, scl.set(l, l, l)).premultiply(base));
        loads.setColorAt(k, LOADS[w.which % LOADS.length]);
        lamps.setColorAt(k, (time * 0.8 + k * 0.31) % 1 < 0.45 ? LIT : UNLIT);
      });
      for (const a of all) a.instanceMatrix.needsUpdate = true;
      loads.instanceColor.needsUpdate = lamps.instanceColor.needsUpdate = true;
    },
  };
}
