#!/usr/bin/env node
// The titles only one kind of city has (web/specials.js): each is earned at its mark and not one short of it,
// by nobody when two are level, and by the next in line when whoever's first has a bigger title already.
//
//   node test/specials.mjs
import { crowdOf } from '../web/people.js';
import { titlesOf, notable } from '../web/titles.js';
import { SPECIALS, special } from '../web/specials.js';

let failed = 0;
const want = (ok, what) => { if (!ok) { failed++; console.error(`✗ ${what}`); } };
const DAY = 86400, YEAR = 365 * DAY, END = 12 * YEAR, NAMES = ['Ann', 'Bo', 'Cy', 'Di'], CY = 2, DI = 3;
const F = (p, b, more = {}) => ({ p, lang: 'js', loc: 10, a: { r: 'source' }, b, born: 5 * YEAR, last: END, imp: [], ...more });
const city = (files, more = {}) => ({ start: 0, end: END, authors: NAMES, faces: NAMES.map((_, i) => ({ n: 1, c: 'c', t: [i, i + 1] })), people: NAMES.map((_, i) => [i, 1, -1, i]), files, gone: [], years: {}, ...more });
// who's in line for a kind of city's i-th title
const line = (kind, i, d) => {
  const crowd = crowdOf(d), by = k => crowd.find(p => p.who.includes(k)), of = is => p => d.files.filter(f => is(f) === p);
  return special(kind, crowd, d, { by, built: of(f => by(f.b)), took: of(f => f.m !== undefined && by(f.m) !== by(f.b) ? by(f.m) : null) })[i];
};
const said = l => l.map(([p, en]) => `${p.name}: ${en}`).join(' / ');
const list = (k, one) => Array.from({ length: k }, (_, i) => one(i));
// buildings nobody's known to have built, from k folders, that import the ones at these places
const users = (k, on, b) => list(k, i => F(`u${b}x${i}/u.js`, undefined, { imp: on }));
const PHONES = ['ios', 'android', 'macos', 'windows', 'linux', 'web'], KINDS = ['tf', 'k8s', 'nix', 'chart', 'values', 'ansible'];

// [kind, which, at least, k of it by b (the first of them at place `at`), what it says of k]
const MOST = [
  ['board', 0, 2, (k, b) => list(k, i => F(`${b}${i}.c`, b, { lang: 'c' })), k => `built ${k} files of C`],
  ['board', 1, 2, (k, b) => list(k, i => F(`${b}${i}.h`, b, { lang: 'c' })), k => `built ${k} header files`],
  ['farm', 0, 2, (k, b) => list(k, i => F(`${b}${i}.ipynb`, b, { lang: 'nb' })), k => `planted ${k} notebooks`],
  ['farm', 1, 2, (k, b) => list(k, i => F(`${b}${i}.csv`, b, { lang: 'data' })), k => `sowed ${k} datasets`],
  ['desert', 0, 5, (k, b) => list(k, i => F(`${b}${i}.js`, b, { born: b * YEAR + i })), k => `${k} of their buildings went up within 24 hours`],
  ['desert', 1, 5, (k, b) => list(k, i => F(`${b}${i}.js`, b, { born: END - 29 * DAY })), k => `built ${k} of the buildings of the last 30 days`],
  ['desert', 2, 3, (k, b) => list(k, i => F(`${b}x${i}/a.js`, b)), k => `the first to build in ${k} folders`],
  ['shenzhen', 0, 8, (k, b) => list(k, i => F(`${b}${i}.js`, b, { born: b * YEAR + i * DAY / 8 })), k => `${k} of their buildings went up within 7 days`],
  ['shenzhen', 1, 5, (k, b) => [...list(k, i => F(`${b}${i}.js`, b, { last: END - 6 * DAY })), F(`${b}.js`, b, { last: END - 7 * DAY })], k => `${k} of their buildings were worked on in the last 7 days`],
  ['shenzhen', 2, 3, (k, b) => [...list(k, i => F(`${b}${i}.js`, b, { born: 6 * DAY })), F(`${b}.js`, b, { born: 7 * DAY })], k => `built ${k} of the buildings from the first 7 days`],
  ['industrial', 0, 500, (k, b) => [F(`${b}.c`, b, { lang: 'c', loc: k })], k => `their C and C++ buildings now come to ${k} lines`],
  ['industrial', 1, 2, (k, b) => list(k, i => F(`${b}${i}.hpp`, b, { lang: 'cpp' })), k => `built ${k} header files`],
  ['science', 0, 2, (k, b) => list(k, i => F(`${b}${i}.py`, b, { g: 'ml' })), k => `built ${k} buildings that train or run models`],
  ['science', 1, 2, (k, b) => list(k, i => F(`${b}${i}/train_gpt.py`, b)), k => `built ${k} training scripts`],
  ['science', 2, 2, (k, b) => list(k, i => F(`${b}${i}.ipynb`, b, { lang: 'nb' })), k => `wrote ${k} notebooks`],
  ['themepark', 0, 3, (k, b) => list(k, i => F(`${b}${i}.gd`, b, { g: 'Godot' })), k => `built ${k} buildings made with the game engine`],
  ['themepark', 2, 500, (k, b) => [F(`${b}.gd`, b, { loc: k })], k => `their code now comes to ${k} lines`],
  ['resort', 0, 3, (k, b) => list(k, i => F(`${b}${i}_screen.dart`, b)), k => `built ${k} of the app's screens`],
  ['resort', 1, 2, (k, b) => list(k, i => F(`app/${PHONES[i]}/${b}.c`, b)), k => `has built for ${k} platforms`],
  ['resort', 2, 2, (k, b) => list(k, i => F(`lib/l10n/${b}${i}.dart`, b)), k => `built ${k} files of translations`],
  ['capital', 0, 3, (k, b, at) => [...list(k, i => F(`${b}${i}.js`, b)), ...users(2, list(k, i => at + i), b)], k => `built ${k} buildings others stand on that stand on none themselves`],
  ['capital', 2, 2, (k, b) => list(k, i => F(`${b}${i}.ts`, b, { a: { r: 'types' } })), k => `built ${k} files of types`],
  ['mountain', 0, 2, (k, b) => list(k, i => F(`a/b/c/d/${b}${i}.js`, b)), k => `built ${k} of the highest buildings, 4 folders up`],
  ['mountain', 1, 50, (k, b) => list(k, i => F(`a/${b}${i}.js`, b)), k => `their buildings are ${k} folders up, added together`],
  ['mountain', 2, 4, (k, b) => list(5, i => F(`${'a/'.repeat(k)}${b}${i}.js`, b)), k => `their buildings are ${k} folders up on average`, 'highest'],
  ['university', 0, 200, (k, b) => [F(`${b}.md`, b, { lang: 'md', loc: k })], k => `the pages they began now come to ${k} lines`],
  ['university', 2, 2, (k, b) => list(k, i => F(`zh/${b}${i}.md`, b, { lang: 'md', a: { r: 'page', k: 'i18n' } })), k => `began ${k} translated pages`],
  ['port', 0, 3, (k, b) => list(k, i => i % 2 ? F(`${b}${i}.yaml`, b, { lang: 'yaml', a: { r: 'infra' } }) : F(`${b}${i}/Dockerfile`, b, { lang: 'cfg', a: { r: 'deploy' } })), k => `built ${k} files of infrastructure`],
  ['port', 1, 2, (k, b) => list(k, i => F(`${b}${i}.yaml`, b, { lang: 'yaml', a: { r: 'infra', k: KINDS[i] } })), k => `has worked with ${k} kinds of infrastructure files`],
  ['manhattan', 1, 500, (k, b) => [F(`${b}.js`, b, { loc: k })], k => `their code now comes to ${k} lines`],
  ['manhattan', 2, 10, (k, b, at) => [F(`${b}.js`, b), ...users(k, [at], b)], k => `their buildings are imported ${k} times`],
  ['hongkong', 0, 5, (k, b) => [...list(k, i => F(`d/${b}${i}.js`, b)), F(`e/${b}.js`, b)], k => `built ${k} buildings side by side in one folder`],
  ['hongkong', 1, 3, (k, b) => list(k, i => F(`${b}${i}.js`, b, { loc: 300 })), k => `built ${k} buildings of 300 lines or more`],
  ['hongkong', 2, 1000, (k, b) => [F(`${b}.js`, b, { loc: k })], k => `their code now comes to ${k} lines`],
  ['tokyo', 0, 20, (k, b, at) => [F(`${b}.js`, b), ...users(k, [at], b)], k => `their buildings have ${k} connections`],
  ['tokyo', 2, 5, (k, b) => list(k, i => F(`${b}${i}.js`, b, { loc: 50 })), k => `built ${k} buildings of 50 lines or fewer`],
  ['la', 0, 5, (k, b) => list(k, i => F(`${b}${i}.js`, b)), k => `built ${k} buildings that import none and that none import`],
  ['la', 1, 5, (k, b) => list(k, i => F(`${b}x${i}/a.js`, b)), k => `has buildings in ${k} folders`],
  ['la', 2, 5, (k, b) => list(k, i => F(`${b}${i}.js`, b, { loc: 60 })), k => `built ${k} buildings of 60 lines or fewer`],
  ['paris', 0, 2, (k, b) => list(k, i => F(`${b}${i}.js`, 0, { m: b, born: 4 * YEAR })), k => `makes the most commits on ${k} buildings others put up eight years ago or more`],
  ['paris', 2, 2, (k, b) => list(k, i => F(`${b}${i}.js`, b, { born: 2 * YEAR })), k => `${k} of their buildings have stood ten years or more`],
  ['venice', 0, 3, (k, b) => list(k, i => F(`packages/p${i}/${b}.js`, b)), k => `has built on ${k} islands`],
  ['venice', 1, 5, (k, b, at) => [F(`packages/${b}/a.js`, b, { imp: list(k + 1, i => at + 1 + i) }), F(`packages/${b}/own.js`, undefined), ...list(k, i => F(`packages/x/${b}${i}.js`, undefined))], k => `${k} imports in their buildings lead to another island`],
  ['venice', 2, 2, (k, b) => list(k, i => F(`packages/${b}${i}/package.json`, b, { lang: 'cfg', a: { r: 'manifest' } })), k => `built the manifests of ${k} packages`],
  ['barcelona', 0, 3, (k, b) => [...list(k, i => F(`${b}${i}.js`, b, { loc: i % 2 ? 80 : 120 })), ...list(9, i => F(`n${b}${i}.js`, undefined, { loc: 100 }))], k => `built ${k} buildings within a fifth of the usual 100 lines`],
  ['barcelona', 1, 4, (k, b) => list(k, i => F(`${b}x${i}/a.js`, b)), k => `has buildings in ${k} folders`],
  ['barcelona', 2, 2, (k, b) => list(k, i => F(`${b}x${i}/index.js`, b, { a: { r: 'index' } })), k => `built the way in to ${k} folders`],
];
const seen = new Set(), num = k => k.toLocaleString('en');
for (const [kind, i, least, make, says, most = 'most'] of MOST) {
  const of = (...some) => { const files = []; for (const [k, b] of some) files.push(...make(k, b, files.length)); return said(line(kind, i, city(files))); }, what = `${kind}: ${SPECIALS[kind][i][0]}`;
  seen.add(`${kind}${i}`);
  want(of([least, CY]) === `Cy: ${says(num(least))}, the ${most} of anyone`, `${what}: ${of([least, CY])}`);
  want(of([least - 1, CY]) === '', `${what}, one short: ${of([least - 1, CY])}`);
  want(of([least, CY], [least, DI]) === '', `${what}, when two are level: ${of([least, CY], [least, DI])}`);
  // (the next in line needs twice as much)
  want(of([least * 2, CY], [least * 3, DI]) === `Di: ${says(num(least * 3))}, the ${most} of anyone / Cy: ${says(num(least * 2))}, the 2nd ${most}`, `${what}, the next in line: ${of([least * 2, CY], [least * 3, DI])}`);
  want(of([least * 2 - 1, CY], [least * 3, DI]) === `Di: ${says(num(least * 3))}, the ${most} of anyone`, `${what}, the next in line with too little: ${of([least * 2 - 1, CY], [least * 3, DI])}`);
}

// ---- the ones for a single building: [kind, which, at least, the building, what it says]
const ONE = [
  ['board', 2, 10, (k, b) => [F(`${b}.c`, b, { a: { r: 'source', f: k } })], k => `built 2.c: ${k} functions, the most in one building`],
  ['farm', 2, 20, (k, b) => [F(`${b}.csv`, b, { lang: 'data', loc: k })], () => 'brought in 2.csv, the biggest dataset'],
  ['industrial', 2, 10, (k, b) => [F(`${b}.c`, b, { lang: 'c', a: { r: 'source', f: k } })], k => `built 2.c: ${k} functions, the most in one building`],
  ['themepark', 1, 10, (k, b) => [F(`${b}.gd`, b, { a: { r: 'source', f: k } })], k => `built 2.gd: ${k} functions, the most in one building`],
  ['capital', 1, 4, (k, b, at) => [F(`${b}.js`, b), ...users(k, [at], b), F(`u${b}x0/more.js`, undefined, { imp: [at] })], k => `built 2.js, used from ${k} different folders, the most of any`],
  ['university', 1, 100, (k, b) => [F(`${b}.md`, b, { lang: 'md', loc: k })], k => `began 2.md, the longest page: ${k} lines`],
  ['port', 2, 50, (k, b) => [F(`${b}.tf`, b, { lang: 'hcl', loc: k })], k => `built 2.tf, the biggest file of infrastructure: ${k} lines`],
  ['smalltown', 1, 365, (k, b) => [F(`${b}.js`, b, { last: END - k * DAY })], () => 'built 2.js, unchanged since 1980-12: the longest of the source files'],
  ['smalltown', 2, -40, (k, b) => [F(`${b}.js`, b, { loc: -k })], k => `built 2.js, the smallest of the source files: ${-k} lines`],
  ['tokyo', 1, 8, (k, b, at) => [F(`${b}.js`, b), ...users(k, [at], b)], k => `built 2.js: ${k} connections in and out, the most of any`],
];
for (const [kind, i, least, make, says] of ONE) {
  const of = (...some) => { const files = []; for (const [k, b] of some) files.push(...make(k, b, files.length)); return said(line(kind, i, city(files))); }, what = `${kind}: ${SPECIALS[kind][i][0]}`;
  seen.add(`${kind}${i}`);
  want(of([least, CY]) === `Cy: ${says(least)}`, `${what}: ${of([least, CY])}`);
  want(of([least - 1, CY]) === '', `${what}, one short: ${of([least - 1, CY])}`);
  want(of([least, CY], [least, DI]) === '', `${what}, when two are level: ${of([least, CY], [least, DI])}`);
  want(of([least, CY], [least + 1, DI]).startsWith('Di: '), `${what}, when somebody else's has more: ${of([least, CY], [least + 1, DI])}`);
}

// ---- and those with a way of their own
const is = (kind, i, d, expected, what) => { seen.add(`${kind}${i}`); const got = said(line(kind, i, d)); want(got === expected, `${what}: ${got || 'nobody'}, not ${expected || 'nobody'}`); };
is('smalltown', 0, city([F('docs/README.md', DI, { lang: 'doc' }), F('README.md', CY, { lang: 'doc' })]), 'Cy: built README.md, the first thing anyone sees', 'the welcome sign');
is('smalltown', 0, city([F('docs/README.md', DI, { lang: 'doc' })]), '', "a welcome sign that isn't at the way in");
const towers = (k, b) => [...list(k, i => F(`t${i}.js`, b, { loc: 500 + i })), ...list(60 - k, i => F(`l${i}.js`, undefined, { loc: 100 }))];
is('manhattan', 0, city([...towers(2, CY), F('x.js', DI, { loc: 900 })]), '', 'two of the tallest of 61, where four are the tallest and two are level');
is('manhattan', 0, city([...towers(2, CY).slice(0, 59), F('x.js', DI, { loc: 900 })]), 'Cy: built 2 of the 3 tallest buildings, the most of anyone', 'the penthouse keys');
is('manhattan', 0, city([...towers(1, CY).slice(0, 58), F('x.js', DI, { loc: 900 }), F('y.js', 0, { loc: 901 })]), '', 'the penthouse keys, for one building');
is('manhattan', 0, city([...towers(2, CY).slice(0, 40)]), '', 'the penthouse keys, where only two buildings are the tallest');
const stays = (t, more = {}) => { const d = city([], { years: {}, ...more }); d.faces = d.faces.map((f, i) => ({ ...f, t: t[i] })); d.people = d.people.map(([, ...rest], i) => [t[i]?.[0] ?? 0, ...rest]); return d; };
is('paris', 1, stays([[0, YEAR], [0, YEAR], [0, 3 * YEAR], [0, YEAR]]), 'Cy: commits from 1970-01 to 1972-12, a longer time than anyone', 'the longest time in Paris');
is('paris', 1, stays([[0, YEAR], [0, YEAR], [0, 3 * YEAR - 1], [0, YEAR]]), '', 'the longest time in Paris, but short');
is('paris', 1, stays([[0, YEAR], [0, YEAR], [0, 4 * YEAR], [YEAR, 5 * YEAR]]), '', 'the longest time in Paris, when two are level');
is('paris', 1, stays([[0, YEAR], [0, YEAR], [0, 4 * YEAR], [0, YEAR]], { truncated: true }), '', 'the longest time in Paris, when only part of the history was read');
is('paris', 1, stays([[0, YEAR], [0, YEAR], [0, 4 * YEAR], undefined], { years: { 1974: { w: [DI] } } }), '', "the longest time in Paris, when somebody's may have been longer");
is('paris', 1, stays([[0, YEAR], [0, YEAR], [0, 4 * YEAR], undefined], { years: { 1971: { w: [DI] } } }), 'Cy: commits from 1970-01 to 1973-12, a longer time than anyone', "the longest time in Paris, when nobody's can have been longer");
is('desert', 2, city([...list(3, i => F(`x${i}/a.js`, CY))], { gone: [F('x0/old.js', DI, { born: YEAR })] }), '', 'the first in three folders, but for a building since torn down');
is('desert', 0, city([...list(4, i => F(`${i}.js`, CY, { born: i })), F('z.js', CY, { born: DAY })]), '', 'five buildings in a day and a second');
is('shenzhen', 0, city([...list(7, i => F(`${i}.js`, CY, { born: i })), F('z.js', CY, { born: 7 * DAY })]), '', 'eight buildings in a week and a second');
is('mountain', 0, city(list(3, i => F(`a/b/c/${i}.js`, CY))), '', 'the highest camp, where nothing is high');
is('mountain', 2, city(list(4, i => F(`a/b/c/d/${i}.js`, CY))), '', 'above the clouds with four buildings');
is('barcelona', 0, city(list(9, i => F(`${i}.js`, CY))), '', 'the cornice line of nine buildings');

// every one of them was looked at, and says as much in Chinese
for (const [kind, all] of Object.entries(SPECIALS)) { want(all.length === 3, `${kind} has ${all.length} of its own`); all.forEach((_, i) => want(seen.has(`${kind}${i}`), `nothing tries ${kind}'s ${all[i][0]}`)); }
for (const [kind, i, least, make] of [...MOST, ...ONE]) { const [[, en, zh]] = line(kind, i, city(make(least, CY, 0))), digits = t => (t.match(/\d[\d,]*/g) ?? []).sort().join(); want(/\p{Script=Han}/u.test(zh) && !/undefined|NaN/.test(en + zh) && digits(zh) === digits(en), `${kind} ${i} says the same in both languages: ${en} | ${zh}`); }

// ---- given out: to three people, each with one title, and never over a bigger one
const given = (files, counts, kind = 'desert', more) => { const d = city(files, more); d.people = NAMES.map((_, i) => [i * 9 * DAY, counts[i], -1, i]); return titlesOf(crowdOf(d), d, kind).map(p => `${p.name}:${p.title?.role ?? '-'}`).join(' '); };
const today = (k, b) => list(k, i => F(`${b}/${i}.js`, b, { born: END - 2 * DAY })), who = (got, expected, what) => want(got === expected, `${what}: ${got}, not ${expected}`);
// (Bo has the most commits here, and Ann came first)
who(given([...today(15, 1), ...today(10, CY)], [1, 50, 1, 1]), 'Ann:founder Bo:chief Cy:own0 Di:-', 'the next in line, when the first has a bigger title');
who(given([...today(15, 1), ...today(9, CY)], [1, 50, 1, 1]), 'Ann:founder Bo:chief Cy:owner Di:-', 'too little for the next in line');
who(given([...today(20, 1), ...today(15, DI), ...today(12, CY)], [1, 50, 1, 1]), 'Ann:founder Bo:chief Cy:owner Di:own0', 'one of them each, and the third in line with too little');
who(given([...today(15, 1), ...today(10, CY)], [1, 50, 12, 1]), 'Ann:founder Bo:chief Cy:second Di:-', 'the second most commits come first');
const best = { years: { 1980: { w: [CY], by: [CY, 11] }, 1981: { w: [1], by: [1, 50] } } };
who(given([...today(15, 1), ...today(10, CY)], [1, 50, 11, 11], 'desert', best), 'Ann:founder Bo:chief Cy:star Di:crew', 'the first at something else, over the second at one of these');
who(given([...list(7, i => F(`0/${i}.js`, 0, { born: i * YEAR })), ...today(5, 1), ...today(6, CY)], [1, 50, 11, 11], 'desert', best), 'Ann:founder Bo:chief Cy:own0 Di:crew', 'the first at one of these, over the first at something else');

// ---- introduced: the last of three is somebody with one of these
const hello = (roles, most) => notable(roles.map((role, i) => ({ n: 9 - i, title: role && { role } })), most).join();
who(hello(['chief', 'founder', 'second', 'raiser', 'own1', 'own0'], 3), '0,1,5', "the city's own title takes the last place");
who(hello(['chief', 'own1', 'own0', 'star'], 3), '0,2,1', 'nobody gives way when one is there already');
who(hello(['chief', 'founder', 'second', 'star'], 3), '0,1,2', 'nor when nobody has one');
who(hello(['chief', 'own0'], 1), '0', 'nor the only one introduced');

if (failed) process.exitCode = 1; else console.log(`specials: ${seen.size} titles, each at its mark and not before`);
