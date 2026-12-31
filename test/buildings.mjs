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
const { buildingGeometry, FORMS, STYLES, ERAS, PARTS } = await import('../web/buildings.js');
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
  if (b.tris - was.tris > 100) wrong.add(`${who}: ${b.tris - was.tris} triangles with nothing to show`);
}
// a stylesheet's studio and a short source file's corner shop, whichever way their lots lie
for (const style of STYLES) for (const era of ERAS) for (const [w, d] of LOTS) for (let seed = 1; seed <= 4; seed++) {
  for (const spec of [{ form: 'studio', hues: seed + 2 }, ...['flat', 'gable', 'hip', 'mansard'].map(roof => ({ form: 'house', use: 'corner', roof }))]) {
    const a = look({ ...spec, style, era, seed, w, d, h: 5 }), who = `a ${style} ${spec.use ? `corner shop, ${spec.roof} roof` : 'studio'}, ${w}×${d}`;
    if (!a.whole || a.low < -1e-3) wrong.add(`${who}: not whole`);
    if (a.out > 0.07) // (eaves)
      wrong.add(`${who}: ${(a.out * 100).toFixed(0)}% over its lot`);
    if (a.top > 1.2) wrong.add(`${who}: ${a.top.toFixed(2)} of its height`);
    if (a.tris > 130) wrong.add(`${who}: ${a.tris} triangles`);
  }
}
// a long wall or a tall one has more windows, not wider or taller ones
for (const style of ['rust', 'c', 'python', 'js', 'ruby', 'php', 'dart', 'csharp']) for (const era of ERAS) for (let seed = 1; seed <= 6; seed++) for (const [w, d, h] of [[4, 18, 5], [18, 4, 5], [4, 4, 30]]) {
  const g = buildingGeometry({ form: 'slab', style, era, seed, cu: 4 * 0.13, w, d, h }), p = g.attributes.position.array, k = g.attributes.part.array;
  let wide = 0, tall = 0;
  for (let i = 0; i < k.length; i += 3) if (k[i] === PARTS.window) { // (a triangle is as wide and as tall as its pane)
    const of = j => Math.max(p[i * 3 + j], p[i * 3 + 3 + j], p[i * 3 + 6 + j]) - Math.min(p[i * 3 + j], p[i * 3 + 3 + j], p[i * 3 + 6 + j]);
    wide = Math.max(wide, of(0), of(2)); tall = Math.max(tall, of(1));
  }
  if (!wide || wide > 4 * 0.42 || tall > 4 * 0.62) wrong.add(`a ${style} slab, ${era}, ${w}×${d}×${h}: a pane of ${wide.toFixed(1)}×${tall.toFixed(1)}`);
}
// a building site at each stage, in every shape of lot
for (const stage of [0, 1, 2]) for (const [w, d] of LOTS) for (let seed = 1; seed <= 12; seed++) for (const works of [false, true]) {
  const a = look({ form: 'site', stage, style: 'ts', seed, w, d, h: 5, props: { works } }), who = `a building site, stage ${stage}, ${w}×${d}`;
  if (!a.whole || a.low < -1e-3) wrong.add(`${who}: not whole`);
  if (a.out > 0.5) wrong.add(`${who}: ${(a.out * 100).toFixed(0)}% over its lot`); // (a crane's arm swings over the street)
  if (a.tris > 400) wrong.add(`${who}: ${a.tris} triangles`);
}
// a few kinds each, and the same one for the same file every time
const shapes = use => new Set(Array.from({ length: 40 }, (_, seed) => look({ form: 'house', roof: 'gable', era: 'mid', use, seed, w: 6, d: 5, h: 5 }).p.join()));
const [tests, docs] = [shapes('test'), shapes('docs')], spec = { form: 'house', roof: 'gable', use: 'docs', seed: 7, w: 6, d: 5, h: 5 };
if (tests.size < 6 || docs.size < 6) wrong.add(`the houses are much alike: ${tests.size} shapes for tests, ${docs.size} for docs`);
if ([...tests].some(t => docs.has(t))) wrong.add('a test and a doc can live in the same house');
const [one, two] = [look(spec), look(spec)];
if (one.p.join() !== two.p.join() || one.c.join() !== two.c.join()) wrong.add('a house isn\'t the same twice');

// from files: a test in each language gets its language's house, a long one is a row, and a short source file is a corner shop
const LANGS = { rs: 'rust', c: 'c', cpp: 'cpp', go: 'go', py: 'python', js: 'js', ts: 'ts', java: 'java', kt: 'java', rb: 'ruby', php: 'php', sh: 'shell', dart: 'dart', swift: 'swift', lua: 'lua', cs: 'csharp' };
for (const [lang, style] of Object.entries(LANGS)) {
  const file = (p, r, loc) => ({ p, lang, loc, imp: [], churn: 1, born: 0, last: 0, s: [], a: { r } });
  const files = [file('src/hub', 'source', 900), file('test/a', 'test', 50), file('test/long', 'test', 700), file('docs/a', 'docs', 50), file('src/b', 'source', 10)];
  const B = files.map((_, i) => ({ x: 0, y: 0, z: 0, w: i === 2 ? 5 : 1, d: 1, h: 1 }));
  const s = buildingSpecs({ files, B, inDeg: files.map(() => 0), hub: 0, unit: 1, kind: 'la', t01: () => 0 });
  if (s.some(x => x.style !== style)) wrong.add(`${lang} is built as ${s.map(x => x.style)}, not ${style}`);
  if (s[1].use !== 'test' || s[3].use !== 'docs' || s[4].use !== 'corner') wrong.add(`${lang}: a house isn't for what its file is`);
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

// a new file's building site is further along the more of it is written, and once it's been back to
{
  const file = (p, loc, churn, s) => ({ p, lang: 'js', loc, imp: [], churn, born: s ? 9 : 0, last: 9, s: s ? ['new'] : [], a: { r: 'source', x: 0, f: 0, c: 0 } });
  const files = [file('hub', 200, 1), ...Array.from({ length: 397 }, (_, i) => file(`f${i}`, 200, 1)), file('short', 20, 1, true), file('some', 200, 1, true), file('long', 900, 1, true), file('again', 20, 2, true)];
  const s = buildingSpecs({ files, B: files.map(() => ({ x: 0, y: 0, z: 0, w: 1, d: 1, h: 2 })), inDeg: files.map((_, i) => i ? 0 : 9), hub: 0, unit: 1, kind: 'la', t01: () => 0 }).slice(-4);
  if (s.map(x => x.form + x.stage).join() !== 'site0,site1,site2,site1') wrong.add(`new files are at ${s.map(x => x.form + x.stage)}`);
}
// a stylesheet is a studio, with more colours the longer it is, unless the city makes everything its own way
{
  const file = (p, lang, r, loc) => ({ p, lang, loc, imp: [], churn: 1, born: 0, last: 0, s: [], a: { r, x: 0, f: 0, c: 0 } });
  const files = [file('hub.js', 'js', 'source', 300), file('a.css', 'css', 'style', 3), file('b.scss', 'css', 'style', 900), file('c.js', 'js', 'source', 200)];
  const s = kind => buildingSpecs({ files, B: files.map(() => ({ x: 0, y: 0, z: 0, w: 1, d: 1, h: 2 })), inDeg: [9, 0, 0, 0], hub: 0, unit: 1, kind, t01: () => 0 });
  const la = s('la');
  if (la[1].form !== 'studio' || la[2].form !== 'studio' || la[3].form === 'studio') wrong.add(`stylesheets are built as ${la.map(x => x.form)}`);
  if (!(la[1].hues < la[2].hues)) wrong.add(`a long stylesheet has ${la[2].hues} colours, a short one ${la[1].hues}`);
  if (s('capital')[1].form !== 'pilotis') wrong.add('the planned capital has a studio in it');
}

if (wrong.size) { console.log([...wrong].slice(0, 30).map(w => `✗ ${w}`).join('\n')); process.exitCode = 1; }
else console.log(`buildings: ${built} built, in ${STYLES.length} styles`);
