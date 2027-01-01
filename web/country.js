// The open land, where there's no file to build: woods, ponds, kitchen gardens and the footpaths to them,
// thicker by the streets and thinning out to plain grass; and the edge of the water, which is a stone quay
// where a street runs along it and a beach where the grass comes down to it. None of it stands for anything
// in the repository, so none of it is a building, and it's there before the first file is.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rowboat } from './boats.js';

// what there is to walk over: a block or its street, open land, water, a beach somebody laid out
export const BUILT = 0, OPEN = 1, WET = 2, SANDS = 3;

const TREES = 2200; // at most, on all of it
// where it's all sand, or the fields are somebody's data, nobody has a garden
const NO_GARDENS = new Set(['desert', 'farm', 'themepark', 'resort', 'mountain']);
const BEDS = ['#93bf62', '#3d6b36', '#c9df8f', '#93bf62', '#e8833a', '#3d6b36'];

const inPoly = (x, z, poly) => {
  let c = false;
  for (let k = 0, m = poly.length - 1; k < poly.length; m = k++) {
    const [xa, za] = poly[k], [xb, zb] = poly[m];
    if ((za > z) !== (zb > z) && x < xa + (z - za) / (zb - za) * (xb - xa)) c = !c;
  }
  return c;
};
// the same, asked of these shapes over and over: each one's sides are kept by how far along z they are, and
// only those level with a place are looked at (a river can have hundreds)
const insideAny = polys => {
  const BANDS = 64, kept = polys.map(poly => {
    const zs = poly.map(p => p[1]), z0 = Math.min(...zs), deep = (Math.max(...zs) - z0) / BANDS || 1, bands = Array.from({ length: BANDS }, () => []);
    poly.forEach(([xa, za], k) => {
      const [xb, zb] = poly[(k || poly.length) - 1], at = z => Math.max(0, Math.min(BANDS - 1, Math.floor((z - z0) / deep)));
      if (za !== zb) for (let b = at(Math.min(za, zb)); b <= at(Math.max(za, zb)); b++) bands[b].push(xa, za, xb, zb);
    });
    return { z0, deep, bands };
  });
  return (x, z) => kept.some(({ z0, deep, bands }) => {
    const e = bands[Math.floor((z - z0) / deep)];
    let c = false;
    if (e) for (let k = 0; k < e.length; k += 4) if ((e[k + 1] > z) !== (e[k + 3] > z) && x < e[k] + (z - e[k + 1]) / (e[k + 3] - e[k + 1]) * (e[k + 2] - e[k])) c = !c;
    return c;
  });
};
const toSegment = (x, z, [ax, az], [bx, bz]) => {
  const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
  return Math.hypot(ax + ex * t - x, az + ez * t - z);
};

// streets.ground(x, z) says what's there, as far as the streets' own map goes (-1 past its edge)
export function planCountry({ layout, streets, B, SIZE }) {
  const u = layout.unit, E = SIZE * 0.85, big = Math.max(u * 1.5, SIZE * 0.03), reach = Math.max(u * 3, SIZE * 0.22);
  let seed = B.length * 7919 + layout.kind.length * 31 + 1;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // (past the streets' own map there's only what's big enough to reach there: a river, another shore)
  const edge = streets.edge, beyond = polys => insideAny(polys.filter(p => p.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) > edge)));
  const rivers = beyond(layout.water), shores = beyond([...layout.land, ...layout.shore]);
  const on = (x, z) => {
    const g = streets.ground(x, z);
    if (g !== -1) return g;
    if (rivers(x, z)) return WET;
    return !layout.groundIsWater || shores(x, z) ? OPEN : WET;
  };

  const plan = { trees: [], woods: [], ponds: [], gardens: [], paths: [], roads: [], benches: [], beach: [], quay: [], jetties: [] };
  const taken = []; // [x, z, r]: what's been laid out so far

  // --- roads: a bridge that lands on grass has one on from it, to the next bridge along or away over the land
  const heads = [];
  for (const b of layout.bridges) if (!b.high) for (const [from, to] of [[b.a, b.b], [b.b, b.a]]) {
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, d = [(to[0] - from[0]) / L, (to[1] - from[1]) / L];
    if ([0.3, 0.8, 1.4, 2, 2.6].every(t => on(to[0] + d[0] * u * t, to[1] + d[1] * u * t) === OPEN)) heads.push({ at: to, d, w: b.w, in: [to[0] + d[0] * u * 2, to[1] + d[1] * u * 2] });
  }
  const clearWay = (a, b) => { const m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (u * 0.3)); for (let k = 0; k <= m; k++) if (on(a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m) !== OPEN) return false; return true; };
  const corner = (a, b, c, r) => { // (from a to c round b)
    const ab = Math.hypot(a[0] - b[0], a[1] - b[1]), cb = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, ab * 0.5, cb * 0.5);
    const p = [b[0] + (a[0] - b[0]) / ab * q, b[1] + (a[1] - b[1]) / ab * q], s = [b[0] + (c[0] - b[0]) / cb * q, b[1] + (c[1] - b[1]) / cb * q];
    return Array.from({ length: 7 }, (_, k) => { const t = k / 6, i = 1 - t; return [i * i * p[0] + 2 * i * t * b[0] + t * t * s[0], i * i * p[1] + 2 * i * t * b[1] + t * t * s[1]]; });
  };
  const roadTo = (pts, w, to) => { plan.roads.push({ pts, w, near: to }); for (let k = 1; k < pts.length; k++) { const [a, b] = [pts[k - 1], pts[k]], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / w); for (let i = 0; i <= m; i++) taken.push([a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m, w * 0.8]); } };
  while (heads.length) {
    const h = heads.pop(), k = heads.findIndex(o => o.d[0] * h.d[0] + o.d[1] * h.d[1] > 0.9 && Math.hypot(o.in[0] - h.in[0], o.in[1] - h.in[1]) > u * 1.5 && clearWay(o.in, h.in));
    if (k >= 0) { const [o] = heads.splice(k, 1); roadTo([h.at, ...corner(h.at, h.in, o.in, u), ...corner(h.in, o.in, o.at, u), o.at], Math.min(h.w, o.w), h.at); continue; }
    let L = u * 2.6;
    while (L < SIZE * 1.6 && on(h.at[0] + h.d[0] * (L + u * 0.1), h.at[1] + h.d[1] * (L + u * 0.1)) === OPEN) L += u * 0.1;
    // (where that's another shore, there's a landing stage at the end of it)
    if (L < SIZE * 1.6) plan.jetties.push({ x: h.at[0] + h.d[0] * L, z: h.at[1] + h.d[1] * L, ox: h.d[0], oz: h.d[1], boats: 2 });
    roadTo([h.at, [h.at[0] + h.d[0] * L, h.at[1] + h.d[1] * L]], h.w, h.at);
  }

  // --- how much room there is at a place, and how far it is from a street: on a coarse grid
  const n = Math.min(280, Math.ceil(2 * E / (u * 0.45))), cell = 2 * E / n, INF = 1e9;
  const room = new Float32Array(n * n).fill(INF), away = new Float32Array(n * n).fill(INF);
  const block = (x, z, r) => { // (nothing grows within r of here)
    for (let j = Math.max(0, Math.floor((z - r + E) / cell)); j <= Math.min(n - 1, Math.floor((z + r + E) / cell)); j++)
      for (let i = Math.max(0, Math.floor((x - r + E) / cell)); i <= Math.min(n - 1, Math.floor((x + r + E) / cell)); i++) room[j * n + i] = 0;
  };
  // (behind the city, as it's first seen, is where the page has its name and its links: hardly anything grows there)
  // (a pixel city's seen from between +x and +z: see frontAz in layouts.js)
  const behind = (x, z) => -(x + z) * Math.SQRT1_2;
  // (and an island has only so much land, with the city all round it: there's more on it)
  const island = layout.groundIsWater;
  let open = 0, back = -Infinity;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const g = on((i + 0.5) * cell - E, (j + 0.5) * cell - E), p = j * n + i;
    if (g === OPEN) open++; else room[p] = 0;
    if (g === BUILT) { away[p] = 0; back = Math.max(back, behind((i + 0.5) * cell - E, (j + 0.5) * cell - E)); }
  }
  for (const b of B) if (b.w > 0.01 && on(b.x, b.z) === OPEN) block(b.x, b.z, Math.hypot(b.w, b.d) / 2);
  for (const h of layout.hills) block(h.x, h.z, h.r);
  for (const d of layout.decor) block(d.x, d.z, Math.max(d.w, d.d) / 2);
  const along = (a, b, r) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(L / cell) || 1; for (let k = 0; k <= m; k++) block(a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m, r); };
  for (const r of layout.roads) along(r.a, r.b, r.w / 2);
  for (const r of layout.rails) r.pts.forEach((p, k) => { if (k || r.closed) along(r.pts.at(k - 1), p, u * 0.4); });
  for (const b of layout.bridges) along(b.a, b.b, b.w / 2);
  for (const t of taken) { const i = Math.floor((t[0] + E) / cell), j = Math.floor((t[1] + E) / cell); if (i >= 0 && j >= 0 && i < n && j < n) away[j * n + i] = 0; }
  for (const f of [room, away]) for (const s of [1, -1]) { // (two passes, straight steps and diagonal ones)
    const from = s > 0 ? 0 : n - 1, to = s > 0 ? n : -1;
    for (let j = from; j !== to; j += s) for (let i = from; i !== to; i += s) {
      const p = j * n + i; let v = f[p];
      if (i !== from) v = Math.min(v, f[p - s] + 1);
      if (j !== from) { v = Math.min(v, f[p - s * n] + 1); if (i !== from) v = Math.min(v, f[p - s * n - s] + 1.414); if (i !== to - s) v = Math.min(v, f[p - s * n + s] + 1.414); }
      f[p] = v;
    }
  }
  const look = (f, x, z) => { const i = Math.floor((x + E) / cell), j = Math.floor((z + E) / cell); return i < 0 || j < 0 || i >= n || j >= n ? 0 : f[j * n + i] * cell; };
  const free = (x, z, r) => look(room, x, z) >= r + cell * 1.5 && taken.every(([a, b, q]) => (x - a) ** 2 + (z - b) ** 2 > (r + q) ** 2);

  const blob = (x, z, r, rough = 0.16) => {
    const a = rnd() * 6.28, b = rnd() * 6.28, long = 1 + rnd() * 0.25, turn = rnd() * 3.14, m = 22;
    return Array.from({ length: m }, (_, k) => { const t = k / m * Math.PI * 2, q = r / (1 + 2 * rough) * (1 + rough * Math.sin(t * 2 + a) + rough * Math.sin(t * 3 + b)), px = Math.cos(t) * q, pz = Math.sin(t) * q / long; return [x + px * Math.cos(turn) - pz * Math.sin(turn), z + px * Math.sin(turn) + pz * Math.cos(turn)]; });
  };
  const somewhere = () => [(rnd() * 2 - 1) * E, (rnd() * 2 - 1) * E];
  // (thinning out from the streets)
  const near = (x, z) => rnd() < Math.max(0, 1 - look(away, x, z) / reach) * Math.max(island ? 0.3 : 0, Math.min(1, (back - behind(x, z)) / (SIZE * 0.35)));

  // --- ponds, in the roomiest places
  const wanted = Math.min(5, Math.round(open * cell * cell / (big * big * 220) + 0.6));
  const spots = [];
  for (let k = 0; k < 900; k++) { const [x, z] = somewhere(), r = look(room, x, z), a = look(away, x, z); if (r > u * 1.3 && a < reach * 0.8 && behind(x, z) < back - SIZE * 0.15) spots.push([x, z, Math.min(r, big * 3) * (1 - a / reach * 0.6)]); }
  spots.sort((a, b) => b[2] - a[2]);
  for (const [x, z] of spots) {
    if (plan.ponds.length >= wanted) break;
    const r = Math.min(look(room, x, z) * 0.45, big * (0.75 + rnd() * 0.6));
    if (!free(x, z, r * 1.5) || plan.ponds.some(p => Math.hypot(p.x - x, p.z - z) < big * 7)) continue;
    plan.ponds.push({ x, z, r, poly: blob(x, z, r) });
    taken.push([x, z, r * 1.12]);
  }

  // --- footpaths: round from each pond to the nearest streets, and from a bridge that lands on a lawn
  const wide = Math.max(u * 0.17, SIZE * 0.0022);
  const walk = (x, z, from, spread, most) => {
    const ways = [];
    for (let k = 0; k < 24; k++) {
      const a = k / 24 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), step = Math.max(u * 0.2, cell * 0.5);
      if (spread && dx * spread[0] + dz * spread[1] < 0.3) continue;
      let t = from, g = OPEN;
      while (t < SIZE * 0.6 && (g = on(x + dx * t, z + dz * t)) === OPEN && look(room, x + dx * t, z + dz * t) > 0) t += step;
      if (g === BUILT) ways.push({ dx, dz, a, t: t + u * 0.05 });
    }
    ways.sort((p, q) => p.t - q.t);
    const got = [];
    for (const w of ways) {
      if (got.length >= most) break;
      if (got.some(o => Math.cos(o.a - w.a) > 0.1)) continue;
      const bend = (rnd() - 0.5) * Math.min(w.t * 0.28, u * 2.5), m = Math.max(4, Math.ceil(w.t / (u * 0.5))), pts = [];
      for (let k = 0; k <= m; k++) { const t = from + (w.t - from) * k / m, s = Math.sin(k / m * Math.PI * 2) * bend; pts.push([x + w.dx * t - w.dz * s, z + w.dz * t + w.dx * s]); }
      if (pts.slice(0, -1).some(([a, b], k) => on(a, b) !== OPEN && k < m - 1 || taken.some(([p, q, r]) => k > 1 && (p !== x || q !== z) && Math.hypot(a - p, b - q) < r))) continue;
      got.push(w);
      plan.paths.push({ pts, w: wide, near: pts.at(-1) });
    }
  };
  for (const p of plan.ponds) {
    walk(p.x, p.z, p.r * 0.86, null, 3);
    for (let k = 0; k < 2; k++) { const a = rnd() * 6.28, r = p.r * 1.2; plan.benches.push({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, face: Math.atan2(-Math.cos(a), -Math.sin(a)) }); }
  }
  for (const b of layout.bridges) if (b.high) for (const [from, to] of [[b.a, b.b], [b.b, b.a]]) {
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    if (on(to[0], to[1]) === OPEN) walk(to[0], to[1], 0, [(to[0] - from[0]) / L, (to[1] - from[1]) / L], 1);
  }
  for (const p of plan.paths) for (const [x, z] of p.pts) taken.push([x, z, p.w * 1.2]);

  // --- kitchen gardens: a few beds side by side, by the streets
  const gardens = NO_GARDENS.has(layout.kind) || layout.sand ? 0 : Math.min(16, Math.round(open * cell * cell / (big * big * 60)));
  for (let k = 0; k < 500 && plan.gardens.length < gardens; k++) {
    const [x, z] = somewhere(), a = look(away, x, z), s = Math.max(u * 0.5, big * 0.2), nx = 2 + Math.floor(rnd() * 3), nz = 1 + Math.floor(rnd() * 2), r = Math.hypot(nx, nz * 1.5) * s / 2;
    if (a > reach * 0.35 || behind(x, z) > back - SIZE * 0.1 || !free(x, z, r)) continue;
    const beds = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) beds.push({ x: x + (i + 0.5 - nx / 2) * s, z: z + (j + 0.5 - nz / 2) * s * 1.5, w: s * 0.86, d: s * 1.32, color: BEDS[Math.floor(rnd() * BEDS.length)], rows: rnd() < 0.5 ? 'x' : 'z' });
    plan.gardens.push({ x, z, r, beds });
    taken.push([x, z, r]);
  }

  // --- woods, their trees as thick as there's enough of them for; then trees on their own
  const woods = Math.min(36, Math.round(open * cell * cell / (big * big * (island ? 15 : 38))));
  for (let k = 0; k < 2500 && plan.woods.length < woods; k++) {
    const [x, z] = somewhere();
    if (!near(x, z)) continue;
    const r = Math.min(big * (0.6 + rnd() * rnd() * 1.5), look(room, x, z) * 0.95 - cell * 1.5);
    if (r < Math.max(u * 0.5, big * 0.35) || !free(x, z, r)) continue;
    plan.woods.push({ x, z, r, poly: blob(x, z, r, 0.13) });
    taken.push([x, z, r * 0.95]);
  }
  const area = plan.woods.reduce((s, w) => s + w.r * w.r * 2.2, 0), apart = Math.max(u * 0.5, Math.sqrt(area / (TREES * 0.72)));
  for (const w of plan.woods) for (let x = w.x - w.r; x < w.x + w.r; x += apart) for (let z = w.z - w.r; z < w.z + w.r; z += apart) {
    const a = x + (rnd() - 0.5) * apart * 0.8, b = z + (rnd() - 0.5) * apart * 0.8;
    if (inPoly(a, b, w.poly)) plan.trees.push({ x: a, z: b, s: apart * (1.15 + rnd() * 0.3) });
  }
  for (let k = 0, lone = Math.min(TREES * 0.2, open * cell * cell / (big * big * (island ? 3 : 6))); k < 3000 && lone > 0; k++) {
    const [x, z] = somewhere();
    if (!near(x, z) || !free(x, z, u * 0.15)) continue;
    lone--;
    plan.trees.push({ x, z, s: Math.max(u * 0.55, apart) * (0.9 + rnd() * 0.4) });
  }
  if (plan.trees.length > TREES) plan.trees.length = TREES;

  // --- the water's edge, a step at a time
  const step = u * 0.4, edges = layout.groundIsWater ? [...layout.land, ...layout.shore, ...layout.water] : layout.water;
  const ends = layout.bridges.flatMap(b => [{ at: b.a, w: b.w }, { at: b.b, w: b.w }]);
  const landings = [];
  for (const poly of edges) {
    const pts = [];
    poly.forEach((a, k) => {
      const b = poly[(k + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(L / step));
      if (L > 1e-6) for (let i = 0; i < m; i++) pts.push({ x: a[0] + (b[0] - a[0]) * i / m, z: a[1] + (b[1] - a[1]) * i / m, nx: (b[1] - a[1]) / L, nz: -(b[0] - a[0]) / L });
    });
    // (at a corner, the way out is halfway between its two sides')
    const out = pts.map((p, k) => { const q = pts[(k - 1 + pts.length) % pts.length], x = p.nx + q.nx, z = p.nz + q.nz, L = Math.hypot(x, z) || 1; return [x / L, z / L]; });
    pts.forEach((p, k) => {
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > SIZE * 1.3) return;
      const at = d => on(p.x + out[k][0] * d, p.z + out[k][1] * d);
      let s = 0;
      if (at(u * 0.22) === WET && at(-u * 0.22) !== WET) s = 1;
      else if (at(-u * 0.22) === WET && at(u * 0.22) !== WET) s = -1;
      if (!s) return;
      const land = at(-s * u * 0.22);
      if (land === SANDS) return;
      Object.assign(p, { ox: out[k][0] * s, oz: out[k][1] * s, kind: land === OPEN ? 'beach' : 'quay' });
      if (p.kind === 'quay' && ends.some(e => Math.hypot(e.at[0] - p.x, e.at[1] - p.z) < e.w / 2 + u * 0.45) || layout.bridges.some(b => toSegment(p.x, p.z, b.a, b.b) < b.w / 2 + u * 0.05) && p.kind === 'quay') p.kind = null;
    });
    // the runs of one kind, all the way round
    const m = pts.length, start = Math.max(0, pts.findIndex((p, k) => p.kind !== pts[(k - 1 + m) % m].kind));
    for (let k = 0; k < m;) {
      const p = pts[(start + k) % m]; let L = 1;
      while (k + L < m && pts[(start + k + L) % m].kind === p.kind) L++;
      if (p.kind) {
        // (one step more, to the start of the next, where there's no corner to go round)
        const run = Array.from({ length: L }, (_, i) => pts[(start + k + i) % m]), next = pts[(start + k + L) % m];
        const whole = L === m;
        if (whole) run.push(run[0]); else if (next.kind) run.push({ ...next });
        if (run.length > 2) {
          plan[p.kind].push({ whole, pts: run });
          run.forEach((q, i) => { if (i > 3 && i < run.length - 4) landings.push(q); });
        }
      }
      k += L;
    }
  }
  // --- landing stages with a boat tied up, clear of the bridges, the ships and the boats going round
  const most = layout.ships.length ? 0 : Math.min(10, Math.ceil(landings.length * step / (SIZE * 0.35)));
  for (let k = 0; k < 400 && plan.jetties.length < most && landings.length; k++) {
    const p = landings[Math.floor(rnd() * landings.length)], at = d => [p.x + p.ox * d, p.z + p.oz * d];
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) > SIZE * 0.7 || ![0.3, 0.6, 0.9, 1.2, 1.6].every(t => [-0.4, 0, 0.4].every(s => on(p.x + (p.ox * t - p.oz * s) * u, p.z + (p.oz * t + p.ox * s) * u) === WET))) continue;
    const mid = at(u * 0.5);
    if (layout.bridges.some(b => toSegment(...mid, b.a, b.b) < u * 1.2 + b.w / 2) || plan.jetties.some(j => Math.hypot(j.x - p.x, j.z - p.z) < SIZE * 0.1)) continue;
    plan.jetties.push({ x: p.x, z: p.z, ox: p.ox, oz: p.oz, boats: 1 + Math.floor(rnd() * 2) });
  }
  return plan;
}

// The ground it's all on, as [geometry, colour, surface] for the terrain (surface: see surfaces.js).
// when(x, z): when the street near there opens; always: there from the start
export function countryGround(plan, { layout, plateStep: p, landTop, when, always, S }) {
  const u = layout.unit, out = [], c = new THREE.Color();
  const sheet = () => {
    const pos = [], col = [], grow = [];
    const tri = (a, b, d, hex, t) => { // (whichever way they were given, it faces up)
      const up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) >= 0;
      for (const v of up ? [a, b, d] : [a, d, b]) pos.push(...v);
      c.set(hex);
      for (let k = 0; k < 3; k++) { col.push(c.r, c.g, c.b); grow.push(t, 0); }
    };
    const quad = (a, b, d, e, hex, t) => { tri(a, b, d, hex, t); tri(a, d, e, hex, t); };
    return {
      tri, quad,
      fan(poly, y, hex, k = 1) { const x = poly.reduce((s, q) => s + q[0], 0) / poly.length, z = poly.reduce((s, q) => s + q[1], 0) / poly.length, P = poly.map(q => [x + (q[0] - x) * k, y, z + (q[1] - z) * k]); P.forEach((a, i) => tri([x, y, z], a, P[(i + 1) % P.length], hex, always)); },
      ribbon(pts, w, y, hex, t) {
        const side = pts.map((a, k) => { const b = pts[Math.min(pts.length - 1, k + 1)], q = pts[Math.max(0, k - 1)], L = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1; return [-(b[1] - q[1]) / L * w / 2, (b[0] - q[0]) / L * w / 2]; });
        for (let k = 1; k < pts.length; k++) { const [a, b, s, r] = [pts[k - 1], pts[k], side[k - 1], side[k]]; quad([a[0] - s[0], y, a[1] - s[1]], [b[0] - r[0], y, b[1] - r[1]], [b[0] + r[0], y, b[1] + r[1]], [a[0] + s[0], y, a[1] + s[1]], hex, t); }
      },
      add(color, surface) {
        if (!pos.length) return;
        const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aGrow', new THREE.Float32BufferAttribute(grow, 2));
        g.computeVertexNormals();
        out.push([g, color, surface]);
      },
    };
  };
  const Y = k => landTop + p * k;
  const grass = sheet(), plain = sheet(), water = sheet(), beds = sheet();
  const floor = layout.sand ? S.lawn : S.park, strand = S.sand;
  for (const w of plan.woods) if (!layout.sand) grass.fan(w.poly, Y(0.05), floor);
  for (const q of plan.ponds) { plain.fan(q.poly, Y(0.13), layout.sand ? '#61944a' : strand, 1.14); water.fan(q.poly, Y(0.2), S.water); }
  for (const g of plan.gardens) for (const b of g.beds) { // (dug over, and what's coming up in rows)
    const P = (a, c, y) => b.rows === 'x' ? [b.x + a * b.w, Y(y), b.z + c * b.d] : [b.x + c * b.w, Y(y), b.z + a * b.d], n = 4;
    beds.quad(P(-0.5, -0.5, 0.14), P(0.5, -0.5, 0.14), P(0.5, 0.5, 0.14), P(-0.5, 0.5, 0.14), '#6b6250', always);
    for (let k = 0; k < n; k++) {
      const c = (k + 0.5) / n - 0.5, w = 0.3 / n;
      for (const d of [-w, w]) plain.quad(P(-0.45, c + d, 0.2), P(0.45, c + d, 0.2), P(0.45, c, 1.1), P(-0.45, c, 1.1), b.color, always);
    }
  }
  for (const w of plan.paths) plain.ribbon(w.pts, w.w, Y(0.09), layout.paths === true ? S.plaza : strand, when(...w.near));
  for (const r of plan.roads) {
    const t = when(...r.near);
    plain.ribbon(r.pts, r.w, Y(0.16), S.road, t);
    for (let k = 1, left = 0; k < r.pts.length; k++) { // (dashes down the middle, as on the streets)
      const [a, b] = [r.pts[k - 1], r.pts[k]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = q => [a[0] + (b[0] - a[0]) * q / L, a[1] + (b[1] - a[1]) * q / L];
      let q = left;
      for (; q + u * 0.14 < L; q += u * 0.28) plain.ribbon([at(q), at(q + u * 0.14)], u * 0.035, Y(0.24), S.plaza, t);
      left = Math.max(0, q - L);
    }
  }
  // (a river lies on the land; the sea's lower than it)
  const sea = layout.groundIsWater, low = sea ? 0 : p * 0.05;
  for (const { pts, whole } of plan.beach) {
    // (as wide as it likes, and nothing at either end)
    const at = pts.map((q, k) => { const i = whole && k === pts.length - 1 ? 0 : k, s = Math.sin(i * 0.47) * 0.5 + Math.sin(i * 0.19 + 1) * 0.5, end = whole ? 1 : Math.min(1, k / 3, (pts.length - 1 - k) / 3); return [q, u * (0.2 + 0.1 * s) * end, u * (0.13 + 0.04 * s) * end, u * (0.34 + 0.07 * s) * end]; });
    for (let k = 1; k < at.length; k++) {
      const [[a, i0, o0, w0], [b, i1, o1, w1]] = [at[k - 1], at[k]], P = (q, d, y) => [q.x + q.ox * d, y, q.z + q.oz * d];
      if (!layout.sand) {
        plain.quad(P(a, -i0, Y(0.1)), P(b, -i1, Y(0.1)), P(b, 0, Y(0.1)), P(a, 0, Y(0.1)), strand, always);
        plain.quad(P(a, 0, Y(0.1)), P(b, 0, Y(0.1)), P(b, o1, low + p * 0.07), P(a, o0, low + p * 0.07), strand, always);
      }
      plain.quad(P(a, 0, low + p * 0.04), P(b, 0, low + p * 0.04), P(b, w1, low + p * 0.04), P(a, w0, low + p * 0.04), '#4d8db5', always);
    }
  }
  // the quay: a stone kerb standing in the water, a little higher than the street
  const top = landTop + p * 1.1, thick = u * 0.045, walls = [];
  for (const { pts } of plan.quay) for (let k = 1; k < pts.length; k++) {
    const [a, b] = [pts[k - 1], pts[k]], P = (q, d, y) => [q.x + q.ox * d, y, q.z + q.oz * d], t = when((a.x + b.x) / 2 - a.ox * u * 0.3, (a.z + b.z) / 2 - a.oz * u * 0.3);
    plain.quad(P(a, -thick, top), P(b, -thick, top), P(b, thick, top), P(a, thick, top), '#e0d7b8', t);
    for (const s of [1, -1]) walls.push([P(a, s * thick, 0), P(b, s * thick, 0), P(b, s * thick, top), P(a, s * thick, top), t]);
  }
  grass.add('#ffffff', 'grass'); water.add('#ffffff', 'water'); beds.add('#ffffff', 'earth'); plain.add('#ffffff');
  if (walls.length) out.push([wallGeometry(walls), '#bdb293', 'ashlar']);
  const wood = plan.jetties.flatMap(j => jetty(j, u, landTop + p * 0.9, low).map(g => { const m = g.attributes.position.count, t = when(j.x - j.ox * u * 0.3, j.z - j.oz * u * 0.3); return g.setAttribute('aGrow', new THREE.BufferAttribute(Float32Array.from({ length: m * 2 }, (_, k) => k % 2 ? 0 : t), 2)); }));
  if (wood.length) out.push([mergeGeometries(wood), '#ffffff']);
  return out;
}

function wallGeometry(walls) {
  const pos = [], grow = [];
  for (const [a, b, c, d, t] of walls) { pos.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c); for (let k = 0; k < 12; k++) grow.push(t, 0); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('aGrow', new THREE.Float32BufferAttribute(grow, 2));
  g.computeVertexNormals();
  return g;
}

// planks out over the water on posts, and who's tied up beside them
function jetty({ x, z, ox, oz, boats }, u, top, low) {
  const box = (w, h, d, a, y, b, hex) => {
    const g = new THREE.BoxGeometry(w * u, h, d * u).toNonIndexed().translate(a * u, y + h / 2, b * u), c = new THREE.Color(hex), n = g.attributes.position.count;
    g.deleteAttribute('uv');
    return g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, k) => [c.r, c.g, c.b][k % 3]), 3));
  };
  const parts = [box(0.72, u * 0.025, 0.15, 0.22, top, 0, '#b8684e')];
  for (const a of [0.2, 0.55]) for (const s of [-1, 1]) parts.push(box(0.03, top + u * 0.07, 0.03, a, 0, s * 0.085, '#5a2e2a'));
  for (let k = 0; k < boats; k++) parts.push(rowboat(k ? '#2f6188' : '#c0413b').scale(u * 0.34, u * 0.34, u * 0.15).translate(u * 0.36, low, u * (k ? -0.19 : 0.19)));
  return parts.map(g => g.rotateY(-Math.atan2(oz, ox)).translate(x, 0, z));
}
