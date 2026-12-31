// Footbridges between neighbours that import each other. Two files that each need the other can't be
// taken apart, which is worth knowing, and most of a city's pairs like that stand far apart: only the ones
// next door or across the street, with nothing in between, are joined, so there are a few bridges, not a
// web of them. (Not houses: they stand so close that a bridge is lost between their roofs.)
//
// planFootbridges works on the finished lots and specs and returns plain numbers; buildings.js draws them.

// what a bridge can lead into: a building with walls all round and a floor above the street
const JOINS = new Set(['slab', 'tower', 'setback', 'podium', 'mega', 'factory', 'warehouse', 'hotel', 'lab', 'datacenter']);
const NEAR = 2.6, WIDE = 0.26; // (in the city's units)

// [{ a, b (files; b is the later built, and the bridge goes up with it), x, z (its middle), y, h, len, wide,
//    rot, into (how much further each end goes, to the middle of its building: walls stand back from their lots) }]
export function planFootbridges({ files, B, specs, unit }) {
  const out = [], stands = i => !files[i].gone && B[i].w > 0.01 && JOINS.has(specs[i].form);
  for (let i = 0; i < files.length; i++) for (const j of new Set(files[i].imp)) {
    if (j <= i || !files[j].imp.includes(i) || !stands(i) || !stands(j)) continue;
    const way = across(B[i], B[j], unit);
    if (!way) continue;
    // at a height both have a wall at, well up, where it can be seen over the rest
    const ground = Math.max(B[i].y, B[j].y), wall = Math.min(B[i].y + specs[i].h, B[j].y + specs[j].h) - ground;
    const h = Math.min(unit * 0.24, wall * 0.26), y = ground + wall * 0.42 + Math.max(0, wall - unit * 2) * 0.12;
    if (y - ground < unit * 0.16) continue;
    if (B.some((c, k) => k !== i && k !== j && c.w > 0.01 && c.y + specs[k].h > y && blocks(c, way))) continue;
    const [a, b] = B[i].born > B[j].born ? [j, i] : [i, j];
    out.push({ a, b, ...way, y, h });
  }
  return out;
}

// the way over from one lot to another, from wall to wall: straight across when they face each other. Lots
// that only meet at a corner aren't next door; ones turned differently (round a square) go middle to middle
function across(p, q, unit) {
  const dx = q.x - p.x, dz = q.z - p.z, c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0), wide = unit * WIDE;
  const reach = Math.hypot(dx, dz) - Math.min(p.w, p.d) / 2 - Math.min(q.w, q.d) / 2;
  if (reach > unit * NEAR * 3) return null; // (most pairs: nowhere near)
  // (into p's own frame: a building's x axis points along (cos, -sin))
  const lx = dx * c - dz * s, lz = dx * s + dz * c, turned = Math.abs(Math.sin((q.rot || 0) - (p.rot || 0)));
  const back = (x, z) => [p.x + x * c + z * s, p.z - x * s + z * c];
  if (turned < 0.02) {
    for (const [u, v, pu, pv, qu, qv, turn] of [[lx, lz, p.w, p.d, q.w, q.d, 0], [lz, lx, p.d, p.w, q.d, q.w, Math.PI / 2]]) {
      const lo = Math.max(-pv / 2, v - qv / 2), hi = Math.min(pv / 2, v + qv / 2), gap = Math.abs(u) - pu / 2 - qu / 2;
      if (hi - lo < wide * 1.3 || gap < unit * 0.08 || gap > unit * NEAR) continue;
      const mid = Math.sign(u) * (pu / 2 + gap / 2), along = (lo + hi) / 2, [x, z] = turn ? back(along, mid) : back(mid, along);
      return { x, z, len: gap, wide, rot: (p.rot || 0) + turn, into: (turn ? u < 0 : u > 0) ? [pu / 2, qu / 2] : [qu / 2, pu / 2] };
    }
    return null;
  }
  const L = Math.hypot(dx, dz), edge = b => { const cc = Math.cos(b.rot || 0), ss = Math.sin(b.rot || 0), ax = Math.abs(dx * cc - dz * ss) / L, az = Math.abs(dx * ss + dz * cc) / L; return Math.min(b.w / 2 / (ax || 1e-9), b.d / 2 / (az || 1e-9)); };
  const ep = edge(p), eq = edge(q), gap = L - ep - eq;
  if (gap < unit * 0.08 || gap > unit * NEAR) return null;
  const m = (ep + gap / 2) / L;
  return { x: p.x + dx * m, z: p.z + dz * m, len: gap, wide, rot: Math.atan2(-dz, dx), into: [ep, eq] };
}

// whether a building stands in the way
function blocks(b, { x, z, len, wide, rot }) {
  const far = (b.w + b.d + len) / 2;
  if (Math.abs(b.x - x) > far || Math.abs(b.z - z) > far) return false;
  const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0);
  for (let k = -4; k <= 4; k++) for (const e of [-0.5, 0, 0.5]) {
    const u = len * k / 8, v = wide * e, px = x + u * Math.cos(rot) + v * Math.sin(rot) - b.x, pz = z - u * Math.sin(rot) + v * Math.cos(rot) - b.z;
    if (Math.abs(px * c - pz * s) < b.w / 2 && Math.abs(px * s + pz * c) < b.d / 2) return true;
  }
  return false;
}
