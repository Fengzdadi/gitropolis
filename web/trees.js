// Trees: six low-poly species, instanced, planted where a city would have them — woods in parks,
// scattered on lawns, rows along the wider streets, one in each suburban yard. Each city plants its
// own mix (palms in LA, cherry blossom in Tokyo, cypresses in Venice…). The ones that aren't evergreen go
// round the year with the timeline (seasons.js): the cherries flower in spring, the maples turn in autumn.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const hash = n => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

// a coloured, flat-shaded piece; models live in a unit box: base at y=0, height ~1
function piece(geo, hex) {
  const g = geo.toNonIndexed();
  const c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) col.set([c.r, c.g, c.b], k * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
const TRUNK = '#5a3b26';
const trunk = (h = 0.38, r = 0.045) => piece(new THREE.CylinderGeometry(r * 0.8, r, h, 5).translate(0, h / 2, 0), TRUNK);
const blob = (r, y, hex, sx = 1, sy = 0.85) => piece(new THREE.IcosahedronGeometry(r, 0).scale(sx, sy, sx).translate(0, y, 0), hex);

// a tree that isn't evergreen: its crown is white, and takes the season's colours in the shader (aLeaf: which)
const leafy = () => {
  const parts = [trunk(), blob(0.32, 0.6, '#ffffff'), blob(0.2, 0.82, '#ffffff')];
  parts.forEach((g, k) => g.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)));
  return mergeGeometries(parts);
};
// the crown, and the lit top of it, in spring, summer, autumn and winter
const LEAVES = {
  round: [['#61944a', '#93bf62'], ['#3d6b36', '#4f8a3f'], ['#c98a2e', '#f2c14e'], ['#7a5238', '#b08a5e']],
  blossom: [['#e8a0b8', '#f4c4d4'], ['#3d6b36', '#61944a'], ['#b8684e', '#d9926a'], ['#7a5238', '#b08a5e']],
  autumn: [['#61944a', '#93bf62'], ['#3d6b36', '#4f8a3f'], ['#d9732f', '#f2b14e'], ['#8c4a3c', '#b8684e']],
};

const SPECIES = {
  round: leafy,
  blossom: leafy,
  autumn: leafy,
  conifer: () => mergeGeometries([
    trunk(0.2),
    piece(new THREE.ConeGeometry(0.3, 0.42, 6).translate(0, 0.36, 0), '#24402a'),
    piece(new THREE.ConeGeometry(0.22, 0.36, 6).translate(0, 0.6, 0), '#2e5534'),
    piece(new THREE.ConeGeometry(0.13, 0.28, 6).translate(0, 0.82, 0), '#3d6b36'),
  ]),
  cypress: () => mergeGeometries([trunk(0.12, 0.04), blob(0.2, 0.55, '#24402a', 0.55, 2.4)]),
  palm: () => {
    const fronds = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      fronds.push(piece(new THREE.BoxGeometry(0.38, 0.03, 0.09).translate(0.19, 0, 0).rotateZ(-0.35).rotateY(a).translate(0, 0.95, 0), k % 2 ? '#3d6b36' : '#61944a'));
    }
    return mergeGeometries([piece(new THREE.CylinderGeometry(0.03, 0.045, 0.95, 5).translate(0, 0.475, 0), '#8a6a45'), ...fronds]);
  },
};

// which trees each city grows, by weight
const MIX = {
  paris: { round: 1 },
  manhattan: { round: 3, conifer: 1 },
  tokyo: { round: 2, blossom: 2, conifer: 1 },
  la: { palm: 3, round: 1 },
  venice: { cypress: 3, round: 1 },
  hongkong: { round: 3, palm: 1 },
  barcelona: { round: 3, palm: 1 },
  smalltown: { round: 3, conifer: 2, autumn: 2 },
  port: { conifer: 2, round: 1 },
  university: { round: 3, autumn: 2, conifer: 1, blossom: 1 },
  mountain: { conifer: 3, round: 2, blossom: 1 },
  capital: { round: 3, palm: 1 },
  desert: { palm: 1 },
  shenzhen: { round: 3, palm: 2 },
  farm: { round: 2, autumn: 2, conifer: 1 },
  industrial: { round: 1, conifer: 1 },
  science: { round: 3, blossom: 1, conifer: 1 },
  themepark: { round: 2, blossom: 2, palm: 1 },
  resort: { palm: 4, round: 1 },
};

function pickSpecies(kind, seed) {
  const mix = MIX[kind] || { round: 1 };
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  let r = hash(seed) * total;
  for (const [sp, w] of Object.entries(mix)) { r -= w; if (r <= 0) return sp; }
  return 'round';
}

function inPoly(x, z, poly) {
  let inside = false;
  for (let k = 0, m = poly.length - 1; k < poly.length; m = k++) {
    const [xa, za] = poly[k], [xb, zb] = poly[m];
    if ((za > z) !== (zb > z) && x < xa + (z - za) / (zb - za) * (xb - xa)) inside = !inside;
  }
  return inside;
}

// (what else stands along the kerb is found a place here too, between the trees: spots, see curbside.js)
export function buildTrees({ layout, B, streets, unit, plateStep, shared, country }) {
  const kind = layout.kind;
  // keep trees off buildings: a coarse spatial hash of building footprints
  const cell = unit, grid = new Map();
  const key = (i, j) => i * 73856093 ^ j * 19349663;
  B.forEach(b => {
    if (!(b.w > 0.01)) return;
    const r = Math.hypot(b.w, b.d) / 2;
    for (let i = Math.floor((b.x - r) / cell); i <= Math.floor((b.x + r) / cell); i++)
      for (let j = Math.floor((b.z - r) / cell); j <= Math.floor((b.z + r) / cell); j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(b);
      }
  });
  const clear = (x, z, pad) => {
    const list = grid.get(key(Math.floor(x / cell), Math.floor(z / cell))) || [];
    return !list.some(b => {
      // test in the building's own frame (it may be rotated)
      const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0), dx = x - b.x, dz = z - b.z;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      return Math.abs(lx) < b.w / 2 + pad && Math.abs(lz) < b.d / 2 + pad;
    });
  };

  // terraces: is there a higher block over this point (a terrace nested inside this one)?
  // A mountain has a terrace for every folder, thousands in a big repo, and every tree asks: so they're
  // kept by where they are (each in the cells its bounds touch), and a tree asks only the ones near it
  const raised = layout.blocks.filter(b => b.h > 0).map(o => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of o.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return { o, x0, x1, z0, z1 };
  });
  const wide = raised.reduce((m, r) => Math.max(m, r.x1 - r.x0, r.z1 - r.z0), 0);
  const tcell = Math.max(unit * 2, wide / 128), terraces = new Map(); // (the widest terrace touches 128 × 128 cells at most)
  for (const r of raised) {
    for (let i = Math.floor(r.x0 / tcell); i <= Math.floor(r.x1 / tcell); i++)
      for (let j = Math.floor(r.z0 / tcell); j <= Math.floor(r.z1 / tcell); j++) {
        const k = key(i, j);
        if (!terraces.has(k)) terraces.set(k, []);
        terraces.get(k).push(r);
      }
  }
  const higher = (x, z, b) => (terraces.get(key(Math.floor(x / tcell), Math.floor(z / tcell))) || [])
    .some(r => r.o !== b && r.o.h > b.h && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && inPoly(x, z, r.o.poly));
  const trees = []; // { x, z, y, s, sp, rot }
  // each tree is planted a moment after the land it stands on opens
  const plant = (x, z, y, size, seed, born = 0) => trees.push({ x, z, y, s: size * (0.8 + hash(seed + 3) * 0.45), sp: pickSpecies(kind, seed), rot: hash(seed + 7) * Math.PI * 2, born: Math.min(1, born + 0.01 + hash(seed + 9) * 0.02) });
  const blockBorn = streets?.blockBorn;
  const landTop = layout.groundIsWater ? plateStep * 0.8 : 0;
  let seed = 1;
  const spots = { lamp: [], bench: [], stop: [] };

  // woods in parks, a sprinkle on lawns (lawns are where tests, docs and examples live)
  for (const [bi, b] of layout.blocks.entries()) {
    if (b.type !== 'park' && b.type !== 'lawn') continue;
    const opens = blockBorn ? blockBorn[bi] : 0;
    const dense = b.type === 'park';
    const step = unit * (dense ? 0.42 : 0.9);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of b.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const top = landTop + plateStep * (dense ? 1.4 : 1) + (b.h || 0);
    for (let x = x0 + step / 2; x < x1; x += step) {
      for (let z = z0 + step / 2; z < z1; z += step) {
        const s = seed++;
        if (!dense && hash(s + 11) > 0.45) continue;
        const px = x + (hash(s) - 0.5) * step * 0.8, pz = z + (hash(s + 1) - 0.5) * step * 0.8;
        if (!inPoly(px, pz, b.poly) || !clear(px, pz, unit * 0.12) || (b.h && higher(px, pz, b))) continue;
        if (dense && hash(s + 21) < 0.07) spots.bench.push({ x: px, y: top, z: pz, face: hash(s + 22) * Math.PI * 2, born: opens });
        else plant(px, pz, top, unit * 0.6, s, opens);
      }
    }
  }

  // street trees along the wider streets (not in narrow alleys, never in water)
  if (streets?.curbs && kind !== 'venice') {
    const spacing = unit * 0.7;
    for (const c of streets.curbs) {
      if (c.half < unit * 0.22) continue;
      const pts = c.pts;
      // (a busy block has a bus stop, on its longest side)
      const long = c.busy > 0.3 && !layout.paths ? pts.reduce((m, p, k) => { const q = pts[(k + 1) % pts.length], L = c.bare[k] ? 0 : Math.hypot(q[0] - p[0], q[1] - p[1]); return L > m[1] ? [k, L] : m; }, [-1, unit * 1.5])[0] : -1;
      let since = 0; // (along a curve, whose sides are each too short for a tree, how far since the last lamp)
      for (let k = 0; k < pts.length; k++) {
        if (c.bare[k]) continue;
        const a = pts[k], b = pts[(k + 1) % pts.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let t = spacing * 0.6; t < L - spacing * 0.6; t += spacing) {
          const x = a[0] + (b[0] - a[0]) * t / L, z = a[1] + (b[1] - a[1]) * t / L;
          if (streets.drivable(x, z) && clear(x, z, unit * 0.05)) plant(x, z, landTop, unit * 0.45, seed++, c.born ?? 0);
        }
        const nx = c.out * (b[1] - a[1]) / L, nz = -c.out * (b[0] - a[0]) / L, stop = k === long ? Math.floor((L / spacing - 1.2) / 2) : -1;
        const stand = (t, kind) => {
          const x = a[0] + (b[0] - a[0]) * t / L, z = a[1] + (b[1] - a[1]) * t / L;
          if (streets.drivable(x, z) && clear(x, z, unit * 0.1)) spots[kind].push({ x, y: landTop, z, face: Math.atan2(nx, nz), born: c.born ?? 0 });
        };
        if (L < spacing * 1.9) {
          since += L;
          if (since > spacing * 2) { since = 0; stand(L / 2, seed++ % 3 ? 'lamp' : 'bench'); }
        } else for (let n = 0, t = spacing * 1.1; t < L - spacing * 0.8; t += spacing, n++) stand(t, n === stop ? 'stop' : n % 4 === 1 ? 'bench' : 'lamp');
      }
    }
  }

  // a tree in every suburban yard
  if (kind === 'la' || kind === 'smalltown') {
    B.forEach((b, i) => {
      if (!(b.w > 0.01) || b.h > unit * 1.6) return;
      const side = hash(i + 5) > 0.5 ? 1 : -1;
      const off = Math.max(b.w, b.d) * 0.5 + unit * 0.22;
      const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0);
      const x = b.x + c * off * side, z = b.z - s * off * side;
      if (clear(x, z, unit * 0.05)) plant(x, z, b.y, unit * 0.55, 1000 + i, b.born);
    });
  }

  // one instanced mesh per species. A big city has more trees than it can show, and the ones it keeps
  // come from all over it (shuffled, the same way every time): the list used to be cut short instead,
  // which left the last lawns bare and not one tree on a street or in a yard, those being planted last
  const CAP = 8000;
  if (trees.length > CAP) {
    for (let k = trees.length - 1; k > 0; k--) { const j = Math.floor(hash(k * 7 + 2) * (k + 1)); [trees[k], trees[j]] = [trees[j], trees[k]]; }
    trees.length = CAP;
  }
  // and those of the open land, which were there first
  for (const t of country?.trees ?? []) plant(t.x, t.z, landTop, t.s, seed++, -0.08);
  for (const b of country?.benches ?? []) spots.bench.push({ ...b, y: landTop, born: 0 });
  const group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (const sp of Object.keys(SPECIES)) {
    const list = trees.filter(t => t.sp === sp);
    if (!list.length) continue;
    const geo = SPECIES[sp]();
    // (when it's planted, and how early or late in the season it turns: up to two weeks either way)
    geo.setAttribute('aBorn', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(t => [t.born, (hash(t.rot) - 0.5) * 0.08])), 2));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    // a tree grows up from its base when it's planted (before that it isn't there at all)
    const grow = sh => {
      sh.uniforms.uLand = shared.uLand;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aBorn; uniform float uLand;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat gTree = smoothstep(aBorn.x, aBorn.x + 0.015, uLand); transformed *= gTree; if (gTree < 0.001) transformed.y -= 1e5;');
    };
    const leaves = LEAVES[sp] && { value: LEAVES[sp].flat().map(hex => new THREE.Color(hex)) };
    // (the year from March: a season keeps its colours most of the way, then turns, one tree after another)
    const turn = sh => {
      grow(sh);
      if (!leaves) return;
      Object.assign(sh.uniforms, { uYear: shared.uYear, uLeaves: leaves });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aLeaf; uniform float uYear; uniform vec3 uLeaves[8];')
        .replace('#include <color_vertex>', `#include <color_vertex>
          if (aLeaf > 0.5) {
            float s = fract(uYear - 0.16 + aBorn.y) * 4.0;
            int k = int(s) % 4, top = aLeaf > 1.5 ? 1 : 0;
            vColor.rgb *= mix(uLeaves[k * 2 + top], uLeaves[(k + 1) % 4 * 2 + top], smoothstep(0.8, 1.0, fract(s)));
          }`);
    };
    if (shared) { mat.onBeforeCompile = turn; mat.customProgramCacheKey = () => leaves ? 'tree-turn' : 'tree-grow'; }
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    if (shared) {
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      mesh.customDepthMaterial.onBeforeCompile = grow;
      mesh.customDepthMaterial.customProgramCacheKey = () => 'tree-grow-depth';
    }
    list.forEach((t, k) => {
      q.setFromAxisAngle(UP, t.rot);
      mesh.setMatrixAt(k, m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s, t.s)));
      const v = 0.88 + hash(k * 3 + 1) * 0.24; // a little variation in shade
      mesh.setColorAt(k, c.setRGB(v, v, v));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  group.userData.count = trees.length;
  group.userData.spots = spots;
  return group;
}
