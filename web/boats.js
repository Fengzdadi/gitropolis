// The boats, in a box a boat's length long: bow towards +x, afloat at y 0 (height in lengths, width in
// beams, as for the cars in streets.js). Each trails its own wake.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) col.set([c.r, c.g, c.b], k * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
};
const box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y + h / 2, z), hex);
const faces = (tris, hex) => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3)); g.computeVertexNormals(); return paint(g, hex); };

// a hull that comes to a point at the bow, narrower at the water than at the deck; its sides in one colour
// and the deck in another. stern, bow: how much higher than amidships its ends turn up
function hull(high, side, deck, { x0 = -0.5, x1 = 0.5, square = 0.36, bow = 0.03, stern = 0, tuck = 0.75 } = {}) {
  const L = x1 - x0, ring = [[x0, square, stern], [x0 + L * 0.3, 0.5, 0], [x0 + L * 0.65, 0.42, 0], [x1, 0, bow]];
  const round = [...ring, ...ring.slice(0, -1).reverse().map(([x, z, y]) => [x, -z, y])];
  const up = round.map(([x, z, y]) => [x, high + y, z]), low = round.map(([x, z]) => [x0 + (x - x0) * 0.94, 0, z * tuck]);
  const sides = [], top = [];
  for (let k = 0; k < up.length; k++) { const n = (k + 1) % up.length; sides.push([low[k], low[n], up[n]], [low[k], up[n], up[k]]); }
  for (let k = 0; k < 3; k++) { const [a, b, c, d] = [up[k], up[k + 1], up[up.length - 1 - k - 1] ?? up[3], up[up.length - 1 - k]]; top.push([a, b, d]); if (k < 2) top.push([b, c, d]); }
  return [faces(sides, side), faces(top, deck)];
}
// two lines of foam spreading out behind, and the churned water between them close to the stern
const wake = (long = 0.9) => [
  ...[-1, 1].map(s => faces([[[-0.42, 0.012, s * 0.4], [-0.5 - long, 0.012, s * 1.05], [-0.42 - long * 0.9, 0.012, s * 0.86]]], '#c4e4ee')),
  faces([[[-0.45, 0.01, -0.3], [-0.75, 0.01, 0], [-0.45, 0.01, 0.3]]], '#86bfd9'),
].map(up);
// (whichever way round it was given: water's seen from above)
function up(g) {
  const p = g.attributes.position, n = g.attributes.normal;
  if (n.getY(0) < 0) { for (let k = 0; k < p.count; k += 3) { const a = [p.getX(k), p.getY(k), p.getZ(k)]; p.setXYZ(k, p.getX(k + 1), p.getY(k + 1), p.getZ(k + 1)); p.setXYZ(k + 1, ...a); } g.computeVertexNormals(); }
  return g;
}

export const BOATS = {
  // the water bus: a long cabin with windows all the way along
  launch: () => mergeGeometries([
    ...hull(0.1, '#f2efe9', '#bdb293'), ...wake(),
    box(0.52, 0.045, 0.56, -0.12, 0.1, 0, '#f2efe9'), box(0.5, 0.05, 0.54, -0.12, 0.145, 0, '#1f3d5a'), box(0.56, 0.025, 0.64, -0.12, 0.195, 0, '#c0413b'),
  ]),
  // a fishing boat: a blue hull, the wheelhouse aft, a mast with its boom
  trawler: () => mergeGeometries([
    ...hull(0.12, '#2f6188', '#cdc8d2', { bow: 0.07 }), ...wake(0.7),
    box(0.2, 0.13, 0.5, -0.22, 0.12, 0, '#f2efe9'), box(0.21, 0.04, 0.51, -0.21, 0.18, 0, '#1f3d5a'), box(0.25, 0.02, 0.58, -0.22, 0.25, 0, '#2f6188'),
    box(0.02, 0.24, 0.05, 0.06, 0.12, 0, '#5a2e2a'), box(0.12, 0.05, 0.34, 0.2, 0.12, 0, '#e8833a'),
  ]),
  // a lighter low in the water, crates on its deck
  barge: () => mergeGeometries([
    ...hull(0.09, '#5a2e2a', '#8c4a3c', { square: 0.46, bow: 0.02 }), ...wake(0.6),
    box(0.17, 0.09, 0.56, 0.12, 0.09, 0, '#e8833a'), box(0.17, 0.08, 0.56, -0.08, 0.09, 0, '#3d6b36'), box(0.14, 0.14, 0.44, -0.33, 0.09, 0, '#e0d7b8'), box(0.15, 0.035, 0.46, -0.32, 0.16, 0, '#1f3d5a'),
  ]),
  // a gondola: black, turned up at both ends, somebody standing at the oar
  gondola: () => mergeGeometries([
    ...hull(0.05, '#14121c', '#7a2a35', { square: 0.1, bow: 0.13, stern: 0.1, tuck: 0.6 }),
    box(0.1, 0.05, 0.6, -0.02, 0.05, 0, '#f2c14e'), box(0.05, 0.12, 0.3, -0.3, 0.07, 0, '#f2efe9'), box(0.045, 0.045, 0.28, -0.3, 0.19, 0, '#d9926a'), box(0.07, 0.015, 0.42, -0.3, 0.235, 0, '#e0d7b8'),
  ]),
  // a sailing boat (too tall for the bridges over a lagoon, so there are none there)
  sail: () => mergeGeometries([
    ...hull(0.09, '#8c4a3c', '#d9926a', { square: 0.26 }), ...wake(0.5),
    box(0.02, 0.85, 0.05, 0.06, 0.09, 0, '#5a2e2a'),
    ...[1, -1].map(s => faces([s > 0 ? [[0.045, 0.16, 0.012], [0.045, 0.92, 0.012], [-0.42, 0.18, 0.1]] : [[0.045, 0.16, 0.012], [-0.42, 0.18, 0.1], [0.045, 0.92, 0.012]]], '#f2efe9')),
    ...[1, -1].map(s => faces([s > 0 ? [[0.45, 0.13, 0], [0.09, 0.78, 0], [0.09, 0.17, 0.06]] : [[0.45, 0.13, 0], [0.09, 0.17, 0.06], [0.09, 0.78, 0]]], '#c0413b')),
  ]),
};
// one tied up, with nobody in it: a hull and two thwarts
export const rowboat = hex => mergeGeometries([...hull(0.14, hex, '#8c4a3c', { square: 0.3, bow: 0.04 }), ...[-0.2, 0.1].map(x => box(0.07, 0.03, 0.7, x, 0.13, 0, '#e0d7b8'))]);
// what sails here
export const boatOf = (id, city) => city === 'venice' ? ['launch', 'gondola', 'trawler', 'gondola', 'launch', 'barge'][id % 6] : ['sail', 'launch', 'trawler', 'sail', 'barge'][id % 5];
