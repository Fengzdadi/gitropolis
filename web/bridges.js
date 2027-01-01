// The bridges over the water. What one looks like goes by the city and by how far it has to go: between the
// islands of a lagoon, where nobody drives, stone arches high enough for a boat to pass under; along an old
// city's river low stone with a parapet; over a works' canal iron girders; and where there's a wide water to
// cross, red towers with the road hung between them. One that ends in the water is a jetty.
import * as THREE from 'three';

const STONE = '#e0d7b8', SHADE = '#bdb293', ROAD = '#9c97a8', RED = '#c0413b', IRON = '#4a4458', PLANK = '#b8684e', POST = '#5a2e2a';

export function bridgeKind({ L, high, open }, city, unit) {
  const far = L / unit;
  if (open && far < 15) return 'jetty';
  if (high || city === 'paris' || city === 'themepark') return 'stone';
  if (city === 'resort') return 'jetty';
  return far > 4 ? 'hung' : 'girder';
}

// How high the road is, x along it: over a lagoon it climbs from either bank to let the boats under
const RISE = 0.34;
export function deckAt(b, unit, top) {
  if (!b.high) return () => top;
  const ramp = Math.min(b.L / 2, unit * 1.2), up = Math.min(RISE * unit, b.L * 0.17);
  return x => { const t = Math.min(1, Math.max(0, Math.min(x, b.L - x) / ramp)); return top + up * t * t * (3 - 2 * t); };
}

// b: { L, w, high, kind, wet: [from, to] (where along it the water is) }, going out along x from 0, its
// middle on z = 0; top: how high the road is on the bank. Vertex colours; standing in the water at y 0
export function bridgeGeometry(b, { unit: u, top }) {
  const pos = [], col = [], c = new THREE.Color(), { L, w } = b, half = w / 2, deck = deckAt(b, u, top);
  // (a, b, c, d round the outside; whichever way they were given, it faces the way of n)
  const quad = (p, q, r, s, n, hex) => {
    const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], f = [s[0] - p[0], s[1] - p[1], s[2] - p[2]];
    const out = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2];
    for (const v of out >= 0 ? [p, q, r, p, r, s] : [p, r, q, p, s, r]) pos.push(...v);
    c.set(hex);
    for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
  };
  // a bar from (x0, y0) to (x1, y1), t high and d deep, about z
  const bar = (x0, y0, x1, y1, z, t, d, hex) => {
    const [z0, z1] = [z - d / 2, z + d / 2], h = t / 2;
    quad([x0, y0 + h, z0], [x1, y1 + h, z0], [x1, y1 + h, z1], [x0, y0 + h, z1], [0, 1, 0], hex);
    quad([x0, y0 - h, z0], [x1, y1 - h, z0], [x1, y1 - h, z1], [x0, y0 - h, z1], [0, -1, 0], hex);
    for (const [zz, s] of [[z0, -1], [z1, 1]]) quad([x0, y0 - h, zz], [x1, y1 - h, zz], [x1, y1 + h, zz], [x0, y0 + h, zz], [0, 0, s], hex);
  };
  const box = (x0, x1, y0, y1, z0, z1, hex) => {
    bar(x0, (y0 + y1) / 2, x1, (y0 + y1) / 2, (z0 + z1) / 2, y1 - y0, z1 - z0, hex);
    for (const [x, s] of [[x0, -1], [x1, 1]]) quad([x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1], [s, 0, 0], hex);
  };
  const [from, to] = b.wet, over = to - from;

  if (b.kind === 'stone') {
    const wall = Math.min(u * 0.05, w * 0.14), rail = u * 0.07, thick = Math.min(u * 0.07, top * 0.6);
    const n = Math.max(1, Math.round(over / (u * 1.35))), one = over / n, pier = Math.min(u * 0.09, one * 0.12);
    // the arch over x: how high its underside is (0: it's standing on something)
    const under = x => {
      const t = (x - from) / one, k = Math.floor(t);
      if (x <= from || x >= to) return 0;
      const s = (t - k - 0.5) * one / (one / 2 - pier);
      return Math.abs(s) >= 1 ? 0 : Math.max(0, deck(x) - thick) * Math.sqrt(1 - s * s);
    };
    const xs = [0, L];
    for (let k = 0; k < n; k++) for (let j = 0; j <= 8; j++) xs.push(from + one * (k + 0.5) - Math.cos(j * Math.PI / 8) * (one / 2 - pier));
    if (b.high) { const ramp = Math.min(L / 2, u * 1.2); for (let j = 1; j <= 5; j++) xs.push(ramp * j / 5, L - ramp * j / 5); }
    xs.sort((p, q) => p - q);
    const at = xs.filter((x, k) => !k || x - xs[k - 1] > u * 0.002);
    for (let k = 0; k + 1 < at.length; k++) {
      const [x0, x1] = [at[k], at[k + 1]], [y0, y1] = [deck(x0), deck(x1)], [a0, a1] = [under(x0), under(x1)];
      quad([x0, y0, wall - half], [x1, y1, wall - half], [x1, y1, half - wall], [x0, y0, half - wall], [0, 1, 0], ROAD);
      if (a0 || a1) quad([x0, a0, -half], [x1, a1, -half], [x1, a1, half], [x0, a0, half], [0, -1, 0], SHADE);
      for (const s of [-1, 1]) {
        const o = s * half, i = s * (half - wall);
        quad([x0, a0, o], [x1, a1, o], [x1, y1 + rail, o], [x0, y0 + rail, o], [0, 0, s], STONE);
        quad([x0, y0, i], [x1, y1, i], [x1, y1 + rail, i], [x0, y0 + rail, i], [0, 0, -s], SHADE);
        quad([x0, y0 + rail, i], [x1, y1 + rail, i], [x1, y1 + rail, o], [x0, y0 + rail, o], [0, 1, 0], STONE);
      }
    }
    // a post at either end, and a buttress up every pier between two arches
    const p = wall * 0.9;
    for (const s of [-1, 1]) {
      for (const x of [p, L - p]) box(x - p, x + p, 0, deck(x) + rail * 1.9, s * half - p, s * half + p, STONE);
      for (let k = 1; k < n; k++) { const x = from + one * k; box(x - pier * 0.7, x + pier * 0.7, 0, deck(x) + rail * 1.25, s * (half + p * 0.3) - p, s * (half + p * 0.3) + p, STONE); }
    }
  } else if (b.kind === 'jetty') {
    const n = Math.max(2, Math.round(L / (u * 0.16))), t = u * 0.025;
    for (let k = 0; k < n; k++) box(L * k / n, L * (k + 1) / n, top - t, top, -half, half, k % 2 ? PLANK : '#d9926a');
    const m = Math.max(1, Math.round(L / (u * 0.55)));
    for (let k = 0; k <= m; k++) for (const s of [-1, 1]) { const x = Math.min(L - t, Math.max(t, L * k / m)); box(x - t, x + t, 0, top + u * 0.09, s * half - t, s * half + t, POST); }
  } else {
    const hung = b.kind === 'hung', edge = u * 0.035, t = u * 0.045;
    box(0, L, Math.max(0, top - u * 0.05), top, -half, half, ROAD);
    for (const s of [-1, 1]) box(0, L, top - u * 0.05, top + edge, s * half - edge / 2, s * half + edge / 2, hung ? RED : IRON);
    if (hung) {
      // towers standing in the water, every so far on a very long one; the cable goes over their tops
      const n = Math.max(2, Math.ceil(over / (u * 7))), at = Array.from({ length: n }, (_, k) => from + over * (n === 2 ? 0.2 + 0.6 * k : (k + 0.5) / n));
      const span = at[1] - at[0], tall = top + Math.min(u * 1.5, Math.max(u * 0.7, span * 0.26)), low = top + u * 0.1;
      const cable = (x0, y0, x1, y1, sag) => { // (sag: how far below the straight line between its ends it hangs)
        const m = Math.max(2, Math.round((x1 - x0) / (u * 0.42))), y = q => y0 + (y1 - y0) * q - sag * 4 * q * (1 - q);
        for (let k = 0; k < m; k++) for (const s of [-1, 1]) {
          const [q0, q1] = [k / m, (k + 1) / m], x = x0 + (x1 - x0) * q0;
          bar(x, y(q0), x0 + (x1 - x0) * q1, y(q1), s * half, u * 0.035, u * 0.03, RED);
          if (k && y(q0) - top > u * 0.08) box(x - u * 0.009, x + u * 0.009, top, y(q0), s * half - u * 0.009, s * half + u * 0.009, RED);
        }
      };
      for (const x of at) {
        for (const s of [-1, 1]) box(x - t, x + t, 0, tall + t, s * half - t * 0.8, s * half + t * 0.8, RED);
        for (const y of [tall - t * 2, top + (tall - top) * 0.45]) box(x - t * 0.7, x + t * 0.7, y, y + t * 1.6, -half, half, RED);
      }
      cable(Math.max(0, at[0] - span * 0.55), top, at[0], tall, 0);
      for (let k = 0; k + 1 < n; k++) cable(at[k], tall, at[k + 1], tall, tall - low);
      cable(at[n - 1], tall, Math.min(L, at[n - 1] + span * 0.55), top, 0);
    } else {
      // girders: a frame up either side, braced one way and then the other
      const [x0, x1] = [Math.max(0, from - u * 0.1), Math.min(L, to + u * 0.1)], m = Math.max(2, 2 * Math.round((x1 - x0) / (u * 0.7))), high = top + u * 0.3, d = (x1 - x0) / m, z = u * 0.03;
      for (const s of [-1, 1]) {
        bar(x0 + d, high, x1 - d, high, s * half, t * 0.8, z, IRON);
        for (let k = 0; k < m; k++) bar(x0 + d * k, k % 2 ? high : top, x0 + d * (k + 1), k % 2 ? top : high, s * half, t * 0.8, z, IRON);
        for (let k = 1; k < m; k++) box(x0 + d * k - t * 0.3, x0 + d * k + t * 0.3, top, high, s * half - z / 2, s * half + z / 2, IRON);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const inside = (x, z, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > z) !== (poly[j][1] > z) && x < (poly[j][0] - poly[i][0]) * (z - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c;
  return c;
};
// every bridge of a city, ready to build: how long it is, where along it the water is, and what kind it is
export function planBridges(layout) {
  const land = [...(layout.land ?? []), ...(layout.shore ?? [])], u = layout.unit;
  const isWet = (x, z) => layout.water.some(p => inside(x, z, p)) || (layout.groundIsWater && !land.some(p => inside(x, z, p)));
  return layout.bridges.map(b => {
    const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1], L = Math.hypot(dx, dz), n = Math.max(8, Math.ceil(L / (u * 0.05)));
    let from = Infinity, to = 0;
    for (let k = 0; k <= n; k++) if (isWet(b.a[0] + dx * k / n, b.a[1] + dz * k / n)) { from = Math.min(from, L * k / n); to = L * k / n; }
    const one = { x: b.a[0], z: b.a[1], rot: -Math.atan2(dz, dx), L, w: b.w, high: !!b.high, wet: from < to ? [from, to] : [L * 0.1, L * 0.9], open: layout.groundIsWater && (isWet(...b.b) || isWet(...b.a)) };
    return { ...one, kind: bridgeKind(one, layout.kind, u) };
  });
}
// where lamps stand on it, by turns on one side and the other: { x, y, z, face }
export function bridgeLamps(b, unit, top) {
  if (b.kind === 'jetty' || b.kind === 'girder' || b.L < unit * 1.5) return [];
  const n = Math.max(1, Math.round((b.wet[1] - b.wet[0]) / (unit * 1.35))), one = (b.wet[1] - b.wet[0]) / n, deck = deckAt(b, unit, top), c = Math.cos(b.rot), s = Math.sin(b.rot);
  return Array.from({ length: n + 1 }, (_, k) => {
    const x = Math.min(b.L - unit * 0.1, Math.max(unit * 0.1, b.wet[0] + one * k)), side = k % 2 ? 1 : -1, z = side * (b.w / 2 - unit * 0.075);
    return { x: b.x + x * c + z * s, y: deck(x), z: b.z - x * s + z * c, face: b.rot + (side > 0 ? Math.PI : 0) };
  });
}
