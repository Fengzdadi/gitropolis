#!/usr/bin/env node
// The open land and the water's edge (web/country.js), for every kind of city: nothing stands on a block, in
// a street or in the water that shouldn't; a path leads to a street; there's never too much of it; the same
// city always has the same woods; and what's drawn of it is whole and lies face up.
// Run: node test/country.mjs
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
const { buildLayout, CITY_KINDS } = await import('../web/layouts.js');
const { buildStreets } = await import('../web/streets.js');
const { planCountry, countryGround, BUILT, OPEN, WET } = await import('../web/country.js');

const S = { park: '#3d6b36', lawn: '#93bf62', sand: '#dccfa4', plaza: '#e0d7b8', water: '#2f6188', road: '#6e6880' };
const wrong = new Set(), SIZE = 1000, totals = {};
let seed = 5;
const rand = n => { seed = Math.imul(seed, 1103515245) + 12345 >>> 0; return (seed >>> 8) % n; };
for (const kind of CITY_KINDS) for (const N of [3, 40, 420]) {
  const files = Array.from({ length: N }, (_, n) => ({ p: `packages/p${rand(1 + N / 12 | 0)}/f${n}.ts`, lang: 'ts', loc: 10 + rand(500), imp: n ? [rand(n)] : [], churn: 1, born: 0, last: 1, s: [], a: { r: ['source', 'source', 'test', 'docs'][rand(4)] } }));
  const inDeg = files.map((_, i) => files.filter(f => f.imp.includes(i)).length), who = `${kind}, ${N} files`;
  const layout = buildLayout(kind, { files, inDeg, hub: 0, SIZE, frontAz: 45 }), u = layout.unit;
  const B = layout.lots.map((l, i) => ({ ...l, h: layout.heights[i] }));
  const streets = buildStreets({ layout, B, files, inDeg, SIZE, t01: () => 0 }), plan = planCountry({ layout, streets, B, SIZE });
  const on = (x, z) => streets.ground(x, z), open = (x, z) => [OPEN, -1].includes(on(x, z)); // (-1: past the streets' own map)
  for (const [k, v] of Object.entries(plan)) totals[k] = (totals[k] ?? 0) + v.length;

  if (plan.trees.some(t => !open(t.x, t.z))) wrong.add(`${who}: a tree in the street, on a block or in the water`);
  for (const b of B) if (b.w > 0.01 && plan.trees.some(t => Math.abs(t.x - b.x) < Math.min(b.w, b.d) / 2 && Math.abs(t.z - b.z) < Math.min(b.w, b.d) / 2)) wrong.add(`${who}: a tree in a building`);
  for (const p of [...plan.ponds, ...plan.woods]) if (p.poly.some(([x, z]) => !open(x, z))) wrong.add(`${who}: a pond or a wood over a street or a bank`);
  for (const g of plan.gardens) for (const b of g.beds) if ([-0.5, 0.5].some(i => [-0.5, 0.5].some(j => !open(b.x + b.w * i, b.z + b.d * j)))) wrong.add(`${who}: a garden in the street`);
  for (const p of plan.paths) {
    if (on(...p.near) !== BUILT) wrong.add(`${who}: a path that leads to no street`);
    if (p.pts.slice(0, -2).some(([x, z]) => !open(x, z))) wrong.add(`${who}: a path through a block or the water`);
  }
  for (const r of plan.roads) if (r.pts.slice(1, -1).some(([x, z]) => !open(x, z))) wrong.add(`${who}: a road from a bridge through something`);
  for (const q of plan.ponds) for (const o of [...plan.woods, ...plan.gardens]) if (Math.hypot(q.x - o.x, q.z - o.z) < (q.r + o.r) * 0.8) wrong.add(`${who}: a wood or a garden in a pond`);
  for (const j of plan.jetties) if (on(j.x + j.ox * u * 0.5, j.z + j.oz * u * 0.5) === BUILT || on(j.x + j.ox * u * 0.5, j.z + j.oz * u * 0.5) === OPEN) wrong.add(`${who}: a landing stage on dry land`);
  for (const e of [...plan.beach, ...plan.quay]) for (const p of e.pts) if (Math.abs(Math.hypot(p.ox, p.oz) - 1) > 1e-6 || [BUILT, OPEN].includes(on(p.x + p.ox * u * 0.22, p.z + p.oz * u * 0.22)) && p.kind) wrong.add(`${who}: a bank that faces away from the water`);
  if (plan.trees.length > 2200 || plan.woods.length > 36 || plan.ponds.length > 5 || plan.jetties.length > 12) wrong.add(`${who}: too much of it (${plan.trees.length} trees)`);
  if (JSON.stringify(planCountry({ layout, streets, B, SIZE })) !== JSON.stringify(plan)) wrong.add(`${who}: not the same woods the second time`);

  let tris = 0;
  for (const [g] of countryGround(plan, { layout, plateStep: 2, landTop: layout.groundIsWater ? 1.6 : 0, when: () => 0, always: 0, S })) {
    const p = g.attributes.position, n = g.attributes.normal;
    tris += p.count / 3;
    if (!p.count || g.attributes.aGrow.count !== p.count || !p.array.every(Number.isFinite) || !n.array.every(Number.isFinite)) wrong.add(`${who}: not whole`);
  }
  if (tris > 45000) wrong.add(`${who}: ${tris} triangles`);
  totals.most = Math.max(totals.most ?? 0, tris);
}
for (const k of ['woods', 'ponds', 'paths', 'gardens', 'roads', 'beach', 'quay', 'jetties']) if (!totals[k]) wrong.add(`no ${k} in any city`);

if (wrong.size) { for (const w of [...wrong].slice(0, 25)) console.log(`✗ ${w}`); console.log(`${wrong.size} wrong`); process.exitCode = 1; }
else console.log(`country: ${CITY_KINDS.length} kinds of city, with ${totals.woods} woods, ${totals.ponds} ponds, ${totals.paths} paths, ${totals.gardens} gardens and ${totals.jetties} landing stages; ${totals.most} triangles at most`);
