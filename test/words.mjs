#!/usr/bin/env node
// The Chinese beside the English: every page of a year in review has all of it, every reason a city can
// give for its kind can be read in Chinese, and nothing in the page's markup was left without.
// Run: node test/words.mjs
import { readFileSync } from 'node:fs';
import { yearOf, pagesOf } from '../web/year.js';
import { CITY_PHRASE, CITY_PHRASE_ZH, reasonZh, troubleZh, HELP } from '../web/words.js';
import { RESTARTED } from '../deploy/cloudflare/worker/scanner.js';
import { TITLES, ROLES, OWN, calledIn } from '../web/titles.js';
import { ARCHETYPES } from '../src/classify.mjs';

const wrong = [], HAN = /[\u4e00-\u9fff]/, HOLE = /undefined|null|NaN|\$\d/;
// (English in it that isn't a name, a unit or a number)
const OURS = /README|Markdown|GitHub|gitropolis|owner\/repo|git|monorepo|npx|MB|C\+\+/g;

// ---- the review: a year for each odd thing there is to say about one, and plain years of each kind
const at = (y, m, d) => Date.UTC(y, m - 1, d) / 1000, F = p => ({ p, born: at(2019, 1, 5), last: at(2024, 12, 20) });
const base = {
  name: 'it', start: at(2019, 1, 5), end: at(2025, 6, 1), firstCommit: at(2019, 1, 5), files: ['a.js', 'b.js', 'c.js'].map(F), gone: [], commits: [], authors: ['A', 'B'],
  faces: [], people: [[at(2019, 1, 5), 90, 0, 0], ...Array.from({ length: 11 }, (_, i) => [at(2024, 2, 5), 1, -1, `P${i}`])],
};
const year = (o = {}) => ({ n: 100, m: [9, 8, 8, 8, 8, 9, 8, 8, 8, 9, 8, 9], w: base.people.map((_, i) => i), o: 0, top: ['a.js', 30], ...o });
const ODD = { night: { clock: [46, 10, 100] }, weekend: { clock: [0, 60, 100] }, run: { run: [at(2024, 1, 1), 40] }, gap: { gap: [at(2024, 5, 1), 95] }, pair: { pair: ['a.js', 'b.js', 38] }, solo: { by: [0, 90] },
  typo: { words: [0, 0, 20, 0] }, undone: { words: [0, 10, 0, 0] }, fixes: { words: [60, 0, 0, 0] }, terse: { words: [0, 0, 0, 60] }, round: { n: 300, round: [24, 60, 240] }, weekday: { clock: [0, 0, 100], week: [5, 5, 5, 5, 5, 70, 5] },
  eve: { eve: [4, 4] }, moved: { moved: 11 }, said: { said: ['begin', 'a commit whose message is far too long to be the big one'] }, day: { day: [at(2024, 4, 27), 30] } };
const others = { 2019: year({ n: 3 }), 2020: year({ n: 9 }), 2022: year({ n: 20 }) };
const cities = {
  ...Object.fromEntries(Object.entries(ODD).map(([k, o]) => [k, [{ ...base, years: { 2024: year(o) } }, 2024]])), awake: [{ ...base, years: { ...others, 2023: year({ n: 4 }), 2024: year({ top: null }) } }, 2024],
  record: [{ ...base, years: { ...others, 2023: year({ n: 70 }), 2024: year() } }, 2024], founding: [{ ...base, years: others }, 2019],
  ongoing: [{ ...base, end: at(2024, 6, 1), years: { 2024: year(ODD.said) } }, 2024], passing: [{ ...base, end: at(2024, 6, 1), years: { 2024: year() } }, 2024], alone: [{ ...base, people: base.people.slice(0, 1), years: { 2020: year({ n: 3, w: [0], top: ['a.js', 2], said: ['x', 'yes'] }) } }, 2020],
  busy: [{ ...base, years: { 2024: year({ n: 400, top: ['a.js', 60] }) } }, 2024], fell: [{ ...base, files: base.files.slice(1), gone: [{ ...F('a.js'), died: at(2024, 8, 1) }], years: { 2024: year() } }, 2024],
};
const told = new Set();
for (const [which, [city, y]] of Object.entries(cities)) {
  const all = pagesOf(yearOf(city, y), 'it');
  if (which in { ...ODD, awake: 1, record: 1 } && !all.some(p => p.id === which)) wrong.push(`the page on ${which} wasn't told: ${all.map(p => p.id).join(' ')}`);
  for (const p of all) {
    if (p.id === 'verdict') continue;
    told.add(p.id);
    const zh = p.zh, where = `${which}: ${p.id}`;
    if (!zh?.kicker || !zh.big || !zh.lines) { wrong.push(`${where} isn't in Chinese`); continue; }
    if (!HAN.test(zh.kicker) || zh.lines.some(l => !HAN.test(l)) || zh.lines.length !== p.lines.length || HOLE.test([zh.kicker, zh.big, ...zh.lines].join())) wrong.push(`${where}: ${JSON.stringify(zh)} for ${JSON.stringify([p.kicker, p.big, ...p.lines])}`);
  }
}

// ---- names a person would say: none of them the town that..., in either language
const src = readFileSync(new URL('../web/year.js', import.meta.url), 'utf8');
for (const [m] of src.matchAll(/'(the town|the city) (that|of|where|under|with|at)[^']*'|'[^']*(的小镇|的城市|之城|之年)'/g)) wrong.push(`the usual formula: ${m}`);

// ---- why it's this kind of city: every reason there is, for a big city and a small one
let reasons = 0;
const few = { climb: [], app: ['Flutter', 'iOS', 'Android'], infraKinds: ['Terraform', 'YAML'] };
const metrics = o => new Proxy(o, { get: (m, k) => k in m ? m[k] : 3.4 });
const kinds = [metrics({ ...few, engine: 'LÖVE' }), metrics({ ...few, app: ['iOS', 'macOS'], climb: Object.assign(['src', 'main'], { to: 'org' }), monorepo: true, locales: 1, files: 1, trainFiles: 0, datasets: 0, medianLoc: 12, mlFiles: 7, infraFiles: 9, headers: 4 })];
for (const m of kinds) for (const [kind, terms] of Object.entries(ARCHETYPES)) for (const [, en] of terms(m)) {
  reasons++;
  // (the scan's counts are whole: these are made up)
  const zh = reasonZh(en.replace(/\b3\.4(?= (?:notebooks|datasets|models|layers|packages|pages|cargo|headers|lines|rides|labs|of them|islands|near|commits|files? —|languages))/g, '3').replace(/(\d)\.\d+(?= (?:layers|languages))/g, '$1'));
  if (!zh || !HAN.test(zh) || HOLE.test(zh)) wrong.push(`no Chinese for a ${kind}'s "${en}"${zh ? `: ${zh}` : ''}`);
}
for (const k of Object.keys(CITY_PHRASE)) if (!HAN.test(CITY_PHRASE_ZH[k] ?? '')) wrong.push(`no Chinese for ${CITY_PHRASE[k]}`);
for (const [status, en, want] of [[413, 'a/b is too big to scan here (900 MB) — run', '900 MB'], [404, '', '公开'], [502, "couldn't build the city: GitHub said 500", 'GitHub said 500'], [502, `couldn't build the city: ${RESTARTED}`, '刚重启'], [500, undefined, '500']]) if (!troubleZh(status, en).includes(want)) wrong.push(`trouble ${status}: ${troubleZh(status, en)}`);
for (const [status, [en, zh]] of Object.entries(HELP)) if (!!en !== !!zh || (zh && !HAN.test(zh)) || (en.match(/<\w+>/g) ?? []).join() !== (zh.match(/<\w+>/g) ?? []).join()) wrong.push(`what to do about ${status}: ${en} | ${zh}`);

// ---- what people are called: in every kind of city, in both languages, no two titles alike in one city, and
// nothing that says whether someone's a man or a woman
let titles = 0;
for (const kind of new Set([...Object.keys(CITY_PHRASE), ...Object.keys(TITLES)])) {
  if (!TITLES[kind] || !CITY_PHRASE[kind]) { wrong.push(`no titles for ${kind}, or no such city`); continue; }
  for (const role of Object.keys(TITLES[kind])) if (!ROLES.includes(role)) wrong.push(`${kind}: nobody earns ${role}`);
  const said = [new Set(), new Set()];
  for (const role of [...ROLES, ...OWN]) {
    const [en, zh, more] = calledIn(kind, role); titles++;
    if (!en || HAN.test(en) || !HAN.test(zh ?? '') || more !== undefined) wrong.push(`${kind}'s ${role}: ${en} | ${zh}`);
    if (/\b(man|men|woman|women|lady|lord|king|queen|master of ceremonies|\w+(man|men|woman))\b/i.test(en) || /[他她男女爷娘哥姐叔婶]/.test(zh)) wrong.push(`${kind}'s ${role} says who they are: ${en} | ${zh}`);
    [en, zh].forEach((t, k) => { if (said[k].has(t)) wrong.push(`two titles alike in ${kind}: ${t}`); said[k].add(t); });
  }
}

// ---- the markup: what's written there for a reader has its Chinese beside it
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8'), body = html.slice(html.indexOf('<body>')).replace(/<script[\s\S]*?<\/script>/g, '');
for (const [tag] of body.matchAll(/<[a-z][^>]*>/g)) for (const [en, zh] of [['title', 'data-zh-title'], ['aria-label', 'data-zh-aria-label'], ['placeholder', 'data-zh-placeholder']]) {
  if (new RegExp(` ${en}="`).test(tag) && !tag.includes(` ${zh}="`)) wrong.push(`no ${zh}: ${tag.slice(0, 90)}`);
}
for (const [, zh] of body.matchAll(/ data-zh[a-z-]*="([^"]*)"/g)) if (!HAN.test(zh.replace(OURS, '')) && !/^GitHub/.test(zh)) wrong.push(`not Chinese: ${zh}`);

if (wrong.length) { console.log(wrong.map(w => `✗ ${w}`).join('\n')); process.exitCode = 1; }
else console.log(`words: ${told.size} kinds of page and ${reasons} reasons and ${titles} titles, all in Chinese too`);
