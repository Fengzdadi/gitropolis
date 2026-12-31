#!/usr/bin/env node
// The buildings themselves (web/buildings.js), without drawing any: every form in every language's style
// stands on its own lot, is whole and isn't too much to draw; tests and docs live in houses of their own
// kinds; and a language with a style gets it.
// Run: node test/buildings.mjs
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
const { buildingGeometry, FORMS, STYLES, ERAS } = await import('../web/buildings.js');
const { buildingSpecs } = await import('../web/architecture.js');

const wrong = new Set();
let built = 0;
// what's drawn of a building: how far it reaches over its lot (0: not at all), its top, its triangles
const look = spec => {
  const g = buildingGeometry(spec), p = g.attributes.position.array, c = g.attributes.color.array;
  let out = 0, top = 0, low = 0;
  for (let i = 0; i < p.length; i += 3) {
    out = Math.max(out, Math.abs(p[i]) - spec.w / 2, Math.abs(p[i + 2]) - spec.d / 2);
    top = Math.max(top, p[i + 1]); low = Math.min(low, p[i + 1]);
  }
  built++;
  return { out: out / Math.min(spec.w, spec.d), top: top / spec.h, low, tris: p.length / 9, whole: p.length > 0 && p.every(Number.isFinite) && c.every(v => v >= 0 && v <= 1), p, c };
};
const LOTS = [[6, 5], [5, 6], [3, 9], [14, 4]];

for (const style of STYLES) for (const era of ERAS) {
  for (const form of FORMS) {
    const a = look({ form, style, era, seed: 5, w: 9, d: 7, h: 12 });
    if (!a.whole || a.low < -1e-3) wrong.add(`${style} ${form}: not whole`);
  }
  for (const roof of ['gable', 'hip', 'mansard']) for (const use of ['test', 'docs']) for (const [w, d] of LOTS) for (const row of [0, 1, 2, 4, 6]) for (let seed = 1; seed <= 6; seed++) {
    const a = look({ form: 'house', style, era, roof, use, row, seed, w, d, h: 5 }), who = `a ${style} house for ${use}${row > 1 ? ` (${row} in a row)` : ''}, ${roof} roof, ${w}×${d}`;
    if (!a.whole || a.low < -1e-3) wrong.add(`${who}: not whole`);
    if (a.out > 0.125) // (the hood over a front door is 0.12)
      wrong.add(`${who}: ${(a.out * 100).toFixed(0)}% over its lot`);
    if (a.top > 1.2) wrong.add(`${who}: ${a.top.toFixed(2)} of its height`);
    if (a.tris > (row > 1 ? 60 + 40 * row : 130)) wrong.add(`${who}: ${a.tris} triangles`);
  }
}
// the blocks source is in, with everything on the roof and in the street: still on their own lots
for (const style of STYLES) for (const era of ERAS) for (const form of ['slab', 'tower', 'setback', 'podium']) for (const [w, d, h] of [[6, 5, 12], [4, 9, 20], [12, 4, 6]]) {
  const plain = { form, style, era, seed: 9, cu: 0.6, w, d, h }, a = look({ ...plain, shops: 4, top: { units: 4, garden: true, solar: true } }), b = look({ ...plain, shops: 0, top: { units: 0 } }), was = look(plain);
  const who = `a ${style} ${form}, ${era}, ${w}×${d}×${h}`;
  if (!a.whole || !b.whole || a.low < -1e-3) wrong.add(`${who}: not whole with its shops`);
  if (a.out > Math.max(0.03, was.out + 0.02)) wrong.add(`${who}: its shops are ${(a.out * 100).toFixed(0)}% over its lot`);
  if (a.tris - was.tris > 260) wrong.add(`${who}: ${a.tris - was.tris} triangles of detail`);
  // (a door, and a floor more or less: the block is a little smaller)
  if (b.tris - was.tris > 80) wrong.add(`${who}: ${b.tris - was.tris} triangles with nothing to show`);
}
// a few kinds each, and the same one for the same file every time
const shapes = use => new Set(Array.from({ length: 40 }, (_, seed) => look({ form: 'house', roof: 'gable', era: 'mid', use, seed, w: 6, d: 5, h: 5 }).p.join()));
const [tests, docs] = [shapes('test'), shapes('docs')], spec = { form: 'house', roof: 'gable', use: 'docs', seed: 7, w: 6, d: 5, h: 5 };
if (tests.size < 6 || docs.size < 6) wrong.add(`the houses are much alike: ${tests.size} shapes for tests, ${docs.size} for docs`);
if ([...tests].some(t => docs.has(t))) wrong.add('a test and a doc can live in the same house');
const [one, two] = [look(spec), look(spec)];
if (one.p.join() !== two.p.join() || one.c.join() !== two.c.join()) wrong.add('a house isn\'t the same twice');

// from files: a test in each language gets its language's house, a long one is a row, and source isn't either
const LANGS = { rs: 'rust', c: 'c', cpp: 'cpp', go: 'go', py: 'python', js: 'js', ts: 'ts', java: 'java', kt: 'java', rb: 'ruby', php: 'php', sh: 'shell', dart: 'dart', swift: 'swift', lua: 'lua', cs: 'csharp' };
for (const [lang, style] of Object.entries(LANGS)) {
  const file = (p, r, loc) => ({ p, lang, loc, imp: [], churn: 1, born: 0, last: 0, s: [], a: { r } });
  const files = [file('src/hub', 'source', 900), file('test/a', 'test', 50), file('test/long', 'test', 700), file('docs/a', 'docs', 50), file('src/b', 'source', 10)];
  const B = files.map((_, i) => ({ x: 0, y: 0, z: 0, w: i === 2 ? 5 : 1, d: 1, h: 1 }));
  const s = buildingSpecs({ files, B, inDeg: files.map(() => 0), hub: 0, unit: 1, kind: 'la', t01: () => 0 });
  if (s.some(x => x.style !== style)) wrong.add(`${lang} is built as ${s.map(x => x.style)}, not ${style}`);
  if (s[1].use !== 'test' || s[3].use !== 'docs' || s[4].use) wrong.add(`${lang}: a house isn't for what its file is`);
  if (!(s[2].row > 1) || s[1].row > 1) wrong.add(`${lang}: the long test is ${s[2].row} houses, the small one ${s[1].row}`);
}

// what a file exports has shops, what it does is on the roof, and one nobody's touched for a year has a garden
{
  const YEAR = 365 * 86400, file = (p, x, f, last) => ({ p, lang: 'ts', loc: 200, imp: [], churn: 1, born: 0, last, s: [], a: { r: 'source', x, f, c: 0 } });
  const files = [file('hub', 9, 9, 3 * YEAR), file('open', 15, 40, 3 * YEAR), file('shut', 0, 0, YEAR)];
  const s = buildingSpecs({ files, B: files.map(() => ({ x: 0, y: 0, z: 0, w: 1, d: 1, h: 2 })), inDeg: [9, 0, 0], hub: 0, unit: 1, kind: 'la', t01: () => 0 });
  if (s[1].shops !== 4 || !(s[1].top?.units > 2) || s[1].top.garden) wrong.add(`a file with much to offer: ${JSON.stringify([s[1].shops, s[1].top])}`);
  if (s[2].shops !== 0 || s[2].top?.units || !s[2].top?.garden) wrong.add(`a file that keeps to itself: ${JSON.stringify([s[2].shops, s[2].top])}`);
}

if (wrong.size) { console.log([...wrong].slice(0, 30).map(w => `✗ ${w}`).join('\n')); process.exitCode = 1; }
else console.log(`buildings: ${built} built, in ${STYLES.length} styles`);
