#!/usr/bin/env node
// Bridges and boats (web/bridges.js, web/boats.js and the lagoon in web/layouts.js): every kind of bridge is
// whole and on its own two banks, a boat fits under the ones it goes under, and in a lagoon a bridge crosses
// the water between two islands and nothing else, yet leads everywhere the imports do.
// Run: node test/bridges.mjs
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

// (three comes through index.html's import map, as in test/layout.mjs)
const web = new URL('../web/', import.meta.url);
const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(readFileSync(new URL('index.html', web), 'utf8'))[1]).imports;
register('data:text/javascript,' + encodeURIComponent(`
  const map = ${JSON.stringify(map)}, base = ${JSON.stringify(web.href)};
  export async function resolve(spec, ctx, next) {
    const key = Object.keys(map).find(k => spec === k || (k.endsWith('/') && spec.startsWith(k)));
    return key ? { url: new URL((map[key] + spec.slice(key.length)).replace(/^\\//, './'), base).href, shortCircuit: true } : next(spec, ctx);
  }`), pathToFileURL('./'));
const { bridgeGeometry, bridgeKind, bridgeLamps, deckAt, planBridges } = await import('../web/bridges.js');
const { BOATS, boatOf } = await import('../web/boats.js');
const { buildLayout } = await import('../web/layouts.js');

const wrong = new Set(), unit = 10, top = unit * 0.1;
const box = g => { g.computeBoundingBox(); return g.boundingBox; };
const whole = g => ['position', 'normal', 'color'].every(k => g.attributes[k].array.length && g.attributes[k].array.every(Number.isFinite));

// each kind, short and long, narrow and wide
for (const kind of ['stone', 'jetty', 'girder', 'hung']) for (const high of kind === 'stone' ? [false, true] : [false]) for (const far of [0.8, 1.9, 5, 12, 60]) for (const w of [0.2, 0.6]) {
  const b = { kind, high, L: far * unit, w: w * unit, wet: [far * unit * 0.2, far * unit * 0.8] }, g = bridgeGeometry(b, { unit, top }), at = box(g), who = `a ${kind} bridge, ${far}×${w}`;
  if (!whole(g)) wrong.add(`${who}: not whole`);
  if (at.min.x < -0.01 || at.max.x > b.L + 0.01 || at.min.y < -0.01) wrong.add(`${who}: past its ends, or under the water`);
  if (Math.max(-at.min.z, at.max.z) > b.w / 2 + unit * 0.06) wrong.add(`${who}: wider than its road`);
  if (at.max.y > top + unit * 2) wrong.add(`${who}: ${(at.max.y / unit).toFixed(1)} high`);
  if (g.attributes.position.count / 3 > 400 + far * 200) wrong.add(`${who}: ${g.attributes.position.count / 3} triangles`);
  for (const l of bridgeLamps({ ...b, x: 5, z: -3, rot: 0.7 }, unit, top)) { // (a lamp stands on the road)
    const dx = l.x - 5, dz = l.z + 3, x = dx * Math.cos(0.7) - dz * Math.sin(0.7), z = dx * Math.sin(0.7) + dz * Math.cos(0.7);
    if (x < 0 || x > b.L || Math.abs(z) > b.w / 2 || Math.abs(l.y - deckAt(b, unit, top)(x)) > 1e-6) wrong.add(`${who}: a lamp in the water`);
  }
}
// every boat's whole and afloat, and those of a lagoon fit under its bridges
const under = deckAt({ high: true, L: unit * 1.9 }, unit, top)(unit * 0.95) - unit * 0.07;
for (const [name, make] of Object.entries(BOATS)) {
  const g = make(), at = box(g);
  if (!whole(g) || at.min.y < 0 || at.max.x > 0.51 || at.min.x < -1.5) wrong.add(`${name}: not whole, or not afloat`);
  if (g.attributes.position.count / 3 > 220) wrong.add(`${name}: ${g.attributes.position.count / 3} triangles`);
}
for (let id = 0; id < 30; id++) {
  if (!BOATS[boatOf(id, 'venice')] || !BOATS[boatOf(id, 'port')]) wrong.add('a boat nobody has built');
  const g = BOATS[boatOf(id, 'venice')](), high = box(g).max.y * unit * 0.6;
  if (high > under) wrong.add(`a ${boatOf(id, 'venice')} doesn't fit under a bridge (${high.toFixed(2)} > ${under.toFixed(2)})`);
}
if (bridgeKind({ L: 50, open: true }, 'shenzhen', unit) !== 'jetty' || bridgeKind({ L: 600, open: true }, 'shenzhen', unit) !== 'hung' || bridgeKind({ L: 48 }, 'manhattan', unit) !== 'hung' || bridgeKind({ L: 24 }, 'industrial', unit) !== 'girder' || bridgeKind({ L: 26 }, 'paris', unit) !== 'stone') wrong.add('a city has another city\'s bridges');

// lagoons of all sizes, imports every which way between their islands
let seed = 3, laid = 0;
const rand = n => { seed = Math.imul(seed, 1103515245) + 12345 >>> 0; return (seed >>> 8) % n; };
for (let round = 0; round < 40; round++) {
  const isles = 2 + rand(14), files = [];
  for (let k = 0; k < isles; k++) for (let n = 3 + rand(round % 3 ? 12 : 60); n > 0; n--) files.push({ p: `packages/p${k}/src/f${n}.ts`, lang: 'ts', loc: 20 + rand(400), imp: [], churn: 1, born: 0, last: 1, s: [], a: { r: 'source' } });
  const of = i => files[i].p.split('/')[1];
  files.forEach((f, i) => { for (let n = rand(3); n > 0; n--) { const j = rand(files.length); if (j !== i) f.imp.push(j); } });
  const inDeg = files.map((_, i) => files.filter(f => f.imp.includes(i)).length);
  const L = buildLayout('venice', { files, inDeg, hub: 0, SIZE: 1000, frontAz: 45 }), plan = planBridges(L), who = `lagoon ${round}, ${L.land.length} islands`;
  laid += plan.length;
  const middle = L.land.map(p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]), size = L.land.map((p, k) => Math.hypot(p[0][0] - middle[k][0], p[0][1] - middle[k][1]));
  const on = ([x, z], slack = 0) => middle.findIndex(([a, b], k) => Math.hypot(x - a, z - b) < size[k] + slack);
  const group = L.land.map((_, k) => k), find = k => group[k] === k ? k : find(group[k]), pairs = new Set();
  L.bridges.forEach((b, n) => {
    const [i, j] = [on(b.a), on(b.b)], key = [i, j].sort((p, q) => p - q).join();
    if (i < 0 || j < 0 || i === j) return wrong.add(`${who}: a bridge that doesn't join two islands`);
    if (pairs.has(key)) wrong.add(`${who}: two bridges between the same two`);
    pairs.add(key); group[find(i)] = find(j);
    for (let t = 0; t <= 1; t += 0.01) { const k = on([b.a[0] + (b.b[0] - b.a[0]) * t, b.a[1] + (b.b[1] - b.a[1]) * t], -L.unit * 0.1); if (k >= 0 && k !== i && k !== j) { wrong.add(`${who}: a bridge over a third island`); break; } }
    if (plan[n].kind !== 'stone' || !plan[n].high) wrong.add(`${who}: no way under a bridge`);
  });
  // (which island a file's on: where its lot is)
  const home = files.map((_, i) => on([L.lots[i].x, L.lots[i].z], L.unit * 0.2)), links = new Map();
  files.forEach((f, i) => f.imp.forEach(j => { if (home[i] >= 0 && home[j] >= 0 && home[i] !== home[j]) { const k = [home[i], home[j]].sort((p, q) => p - q).join(); links.set(k, (links.get(k) ?? 0) + 1); } }));
  if (links.size <= 40) for (const k of links.keys()) { const [i, j] = k.split(',').map(Number); if (find(i) !== find(j)) wrong.add(`${who}: no way between two islands that import each other`); }
}

if (wrong.size) { for (const w of [...wrong].slice(0, 25)) console.log(`✗ ${w}`); console.log(`${wrong.size} wrong`); process.exitCode = 1; }
else console.log(`bridges: 4 kinds and ${Object.keys(BOATS).length} boats; ${laid} bridges in 40 lagoons, each from one island to the next`);
