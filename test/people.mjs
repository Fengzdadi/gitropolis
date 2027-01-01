#!/usr/bin/env node
// People test: the name signs of a film of who joined (web/people.js) keep off each other, off the
// districts' signs and off the title, stay in the picture, and stand where their post reaches the spot;
// what everyone on the lawn has brought is what they did, and so is the title they go by.
//
//   node test/people.mjs
import { placeSigns, crowdOf, kitsOf, learn, takenOver, OWNERS } from '../web/people.js';
import { retold } from '../web/year.js';
import { titlesOf, notable } from '../web/titles.js';
import { nth } from '../web/nth.js';
import { didHere } from '../web/card.js';

const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const W = 1280, H = 560, m = 16, post = 10, edge = 2, film = { W, H, m, post, edge };
const title = { x: 0, y: 0, w: 260, h: 170 };
let seed = 7, failed = 0;
const rand = (lo, hi) => { seed = Math.imul(seed, 1103515245) + 12345 >>> 0; return lo + (seed >>> 8) % 10000 / 10000 * (hi - lo); };
const want = (ok, what) => { if (!ok) { failed++; console.log(`✗ ${what}`); } };

const [alone] = placeSigns([{ x: 640, y: 400, w: 120, h: 26 }], film);
want(alone.x === 580 && alone.y === 400 - post - 26, 'a sign with room stands right over its spot');

// three signs about one district, as a crowded film has them
for (let k = 0; k < 2000; k++) {
  const cx = rand(300, 1200), cy = rand(200, 540);
  const district = { x: cx - 25, y: cy - 30, w: 50, h: 22 };
  const signs = [0, 1, 2].map(() => ({ x: cx + rand(-60, 60), y: cy + rand(-40, 10), w: rand(80, 170), h: 26 }));
  const boxes = placeSigns(signs, { ...film, reserved: [title, district] });
  boxes.forEach((b, i) => {
    want(![title, district, ...boxes.slice(0, i)].some(o => hits(b, o)), `film ${k}: sign ${i} covers another`);
    want(b.x >= m && b.y >= m && b.x + b.w <= W - m + 1 && b.y + b.h <= H - m + 1, `film ${k}: sign ${i} is out of the picture`);
    const { x, w } = signs[i];
    want(x - w / 2 < m || x + w / 2 > W - m || (x >= b.x && x <= b.x + b.w), `film ${k}: sign ${i}'s post misses its spot`);
  });
  if (failed) break;
}

// the crowd: whoever made the most commits wears the crown, the busiest after them hard hats, the first to
// come has the flag, one commit is one brick, and the rest carry the tool for the file they began at
const file = (p, lang, r) => ({ p, lang, a: { r }, born: 0 });
const files = [file('README.md', 'doc', 'readme'), file('src/a.py', 'py', 'source'), file('test/a.py', 'py', 'test'), file('a.css', 'css', 'style'),
  file('package.json', 'cfg', 'manifest'), { ...file('m.py', 'py', 'source'), g: 'ml' }, file('b.nb', 'nb')];
const team = (people, more = {}) => crowdOf({ start: 0, end: 100, files, authors: [], people: people.map(([n, f], i) => [i, n, f, `p${i}`]), ...more });
const kits = people => kitsOf(team(people)), both = k => `${k.hat}/${k.hand}`;
const all = kits([[4, 0], [3, 0], [50, 1], [20, 2], [5, 3], [6, 4], [7, 5], [8, 6], [1, 1], [2, -1], [9, 1]]).map(both).join(' ');
want(all === 'null/flag null/book crown/hammer hard/net null/brush null/wrench null/flask null/flask null/brick null/null null/hammer', `what they've brought: ${all}`);
want(kits([[9, 1], [9, 1], [2, 0]]).every(k => k.hat === null), 'no crown when two made as many commits');
want(both(kits([[9, 1]])[0]) === 'null/hammer', 'one person alone has no crown and no flag');
want(kitsOf(team([[4, 0], [3, 0], [2, 0]], { truncated: 1 }))[0].hand === 'book', "no flag when only part of the history was read: who came first isn't known");
const two = crowdOf({ start: 0, end: 100, files, authors: [], people: [[1, 1, -1, 'Ann', 'ann'], [2, 5, 2, 'Ann H', 'ann']] });
want(two.length === 1 && two[0].began?.p === 'test/a.py' && kitsOf(two)[0].hand === 'net', 'one person under two names carries the tool of the file either began at');

// GitHub saying whose account made a commit makes two names one person, with the buildings of both
const F = (p, b, born, more = {}) => ({ p, lang: 'js', loc: 10, a: { r: 'source' }, b, born, ...more }), WEEK = 86400 * 7;
const town = (more = {}) => ({ start: 0, end: 90 * WEEK, authors: ['Ann', 'annh', 'Bo', 'Cy'], faces: [{ n: 4, c: 'c0' }, { n: 9, c: 'c1' }, { n: 11, u: 'bo' }, { n: 2, c: 'c3' }],
  people: [[0, 4, 0, 0], [5 * WEEK, 9, 1, 1], [9 * WEEK, 11, 2, 2], [10 * WEEK, 2, 3, 3], [11 * WEEK, 1, -1, 'Di', null, 'c4']],
  files: [...[0, 1, 2, 3, 4].map(i => F(`old/${i}.js`, i % 2, 0, { m: 2 })), ...[0, 1, 2, 3, 4].map(i => F(`new/${i}.js`, i ? 2 : 3, (12 + i) * WEEK)), F('a.js', 0, 0)], gone: [],
  years: { 2019: { w: [0, 2] }, 2020: { w: [0, 1] }, 2024: { w: [1, 2, 3, 4] } }, ...more });
const called = d => titlesOf(crowdOf(d), d, 'farm').map(p => `${p.name}:${p.title?.role ?? p.place}`).join(' ');
want(called(town()) === 'Ann:founder annh:back Bo:chief Cy:opener Di:5', `titles before GitHub's asked: ${called(town())}`);
const told = town(); learn(told, { c0: 'ann', c1: 'ann', c3: null, c4: 'di' });
const both2 = titlesOf(crowdOf(told), told, 'farm');
want(both2.length === 4 && both2[0].n === 13 && both2[0].who.join() === '0,1' && both2[0].name === 'annh', 'two names on one account are one person, with the commits of both');
want(both2[0].title.role === 'chief' && both2[0].title.zh === '村长' && /^the first to come, and the most commits: 13$/.test(both2[0].title.proof.en), `the first to come with the most commits: ${JSON.stringify(both2[0].title)}`);
want(titlesOf(crowdOf(told), told, 'port')[0].title.en === 'harbourmaster', 'the same title is called something else in a port');
want(both2.find(p => p.name === 'Cy').title?.role === 'opener' && /now there are 5$/.test(both2.find(p => p.name === 'Cy').title.proof.en), 'whoever built the oldest building in a folder opened it');
want(both2.find(p => p.name === 'Bo').title.role !== 'chief', 'one chief at most');
const part = titlesOf(crowdOf(town({ truncated: true })), town({ truncated: true }), 'farm');
want(part.every(p => p.place === null && !['founder', 'early', 'newest'].includes(p.title?.role)), "with only part of the history read, nobody's said to have come first, or last");
const level = town({ people: [[0, 9, 0, 0], [1, 9, 1, 2]] });
want(!titlesOf(crowdOf(level), level, 'farm').some(p => ['chief', 'second'].includes(p.title?.role)), 'no chief when two made as many commits');
const few = town({ people: [[0, 9, 0, 0], [1, 1, -1, 'Di']], years: {} });
want(titlesOf(crowdOf(few), few, 'farm')[1].title === null, 'one commit earns no title');
want(notable(both2, 2).length === 2 && !notable(titlesOf(crowdOf(few), few, 'farm'), 3).includes(1), 'no more are introduced than asked for, and nobody without a title');
want(notable(both2, 3).length === 3 && notable(both2, 3)[0] === 0, 'the strongest titles are introduced first');

// Every title is earned at its mark and not one short of it. In each city Ann comes first, with one commit,
// and Bo has the most of them (50) and the tallest building; the rest is what's being looked at. (In no kind
// of city: what only one kind has is in specials.mjs.)
const city = (who, files = [], years = {}, more = {}) => { const all = [['Ann', 1], ['Bo', 50], ...who]; return { start: 0, end: 90 * WEEK, authors: all.map(([n]) => n), faces: all.map(([, n]) => ({ n, c: 'c' })), gone: [],
  people: all.map(([, n, began = -1], i) => [i * WEEK, n, began, i]), files: [F('tower.js', 1, 0, { loc: 900 }), ...files], years: Object.fromEntries(Object.entries(years).map(([y, w]) => [y, { w }])), ...more }; };
const some = (k, name, b, more, born = 0) => Array.from({ length: k }, (_, i) => F(name.replace('*', i), b, born, more)), CY = 2, crowdOfSize = k => Array.from({ length: k }, (_, i) => [`p${i}`, 1]);
const cy = (d, name = 'Cy', kind = 'none') => { const t = titlesOf(crowdOf(d), d, kind).find(p => p.name === name).title; return t ? `${t.role}: ${t.proof.en}` : 'none'; };
const TEST = { a: { r: 'test' } }, DOC = { lang: 'md', a: { r: 'docs' } }, STYLE = { lang: 'css', a: { r: 'style' } }, WORK = { lang: 'yaml', a: { r: 'config' } }, DATA = { lang: 'data', a: { r: 'data' } };
const most = some(9, 'bo*.js', 1); // (so that Bo has built the most, too)
const hermit = { ...city([]), authors: ['Ann'], people: [[0, 7, -1, 0]], files: [], faces: [{ n: 7, c: 'c' }] };
const leaning = (k, at, more = []) => Array.from({ length: k }, (_, i) => F(`l${i}.js`, 1, 0, { imp: [at, ...more] })); // (Bo's, on the building at that place)
const year = ys => { const d = city([['Cy', 12], ['Di', 6], ['di', 6]], [], {}, { years: Object.fromEntries(Object.entries(ys).map(([y, [w, by, part]]) => [y, { w, by, ...(part && { part }) }])) }); d.people[1][1] = 60; d.people[2][1] = 30; d.people[3][4] = d.people[4][4] = 'di'; d.people.push([9 * WEEK, 31, -1, 'Ed']); return d; };
const second = k => { const d = city([['Cy', 3], ...crowdOfSize(k - 3)]); d.people.splice(1, 0, ...d.people.splice(2, 1)); return d; }; // (Cy comes before Bo)
for (const [what, got, is] of [
  ['the only one', cy(hermit, 'Ann'), 'solo: the only one here so far: 7 commits'],
  ['the most commits', cy(city([]), 'Bo'), 'chief: 50 commits, the most of anyone'],
  ['the second most', cy(city([['Cy', 10]])), 'second: 10 commits, second only to one'],
  ['the second most, but few', cy(city([['Cy', 9]])), 'none'],
  ['two level for second', [cy(city([['Cy', 10], ['Di', 10]])), cy(city([['Cy', 10], ['Di', 10]]), 'Di')].join(' / '), 'crew: 10 commits, 2nd most / crew: 10 commits, 2nd most'],
  ['two level for the most', [cy(city([['Cy', 50]], [], {}, { files: [] }), 'Bo'), cy(city([['Cy', 50]], [], {}, { files: [] }))].join(' / '), 'crew: 50 commits, level with the most / crew: 50 commits, level with the most'],
  ['among the busiest', cy(city([['Di', 30], ['Ed', 25], ['Cy', 12], ...crowdOfSize(20)])), 'crew: 12 commits, 4th most'],
  ['busy, but too many busier', cy(city([['Di', 30], ['Cy', 12]])), 'none'],
  ['the most buildings', cy(city([['Cy', 1]], some(5, 'c*.js', CY))), 'raiser: built 5 buildings, the most of anyone'],
  ['the most buildings, but few', cy(city([['Cy', 1]], some(4, 'c*.js', CY))), 'none'],
  ['many buildings', cy(city([['Cy', 1]], [...most, ...some(5, 'c*.js', CY)])), 'hammer: built 5 buildings'],
  ['not many buildings', cy(city([['Cy', 1]], [...most, ...some(4, 'c*.js', CY)])), 'none'],
  ['a whole folder', cy(city([['Cy', 1]], [...most, ...some(5, 'd/*.js', CY)])), 'owner: built all 5 buildings in d/'],
  ['a folder but for one', cy(city([['Cy', 1]], [...most, ...some(5, 'd/*.js', CY), F('d/x.js', 1, 0)])), 'hammer: built 5 buildings'],
  ['a folder in a folder', cy(city([['Cy', 1]], [...most, ...some(9, 'd/bo*.js', 1), ...some(5, 'd/e/*.js', CY)])), 'owner: built all 5 buildings in d/e/'],
  ['a folder three deep', cy(city([['Cy', 1]], [...most, ...some(9, 'd/e/bo*.js', 1), ...some(5, 'd/e/f/*.js', CY)])), 'hammer: built 5 buildings'],
  ['a folder of four', cy(city([['Cy', 1]], [...most, ...some(4, 'd/*.js', CY)])), 'none'],
  ["a folder that's most of the city", cy(city([['Cy', 1]], some(5, 'd/*.js', CY))), 'raiser: built 5 buildings, the most of anyone'],
  ['the first in a folder', cy(city([['Cy', 1]], [...most, F('d/a.js', CY, 2 * WEEK), ...some(4, 'd/*.js', 1, {}, 3 * WEEK)])), 'opener: the oldest building in d/ was theirs; now there are 5'],
  ["the first in a folder, in the city's first week", cy(city([['Cy', 1]], [...most, F('d/a.js', CY, 0), ...some(4, 'd/*.js', 1, {}, 3 * WEEK)])), 'none'],
  ['the first in a folder, since torn down', cy(city([['Cy', 1]], [...most, ...some(5, 'd/*.js', 1, {}, 3 * WEEK)], {}, { gone: [F('d/a.js', CY, 2 * WEEK)] })), 'opener: the oldest building in d/ was theirs; now there are 5'],
  ["looking after others'", cy(city([['Cy', 1]], some(3, 'bo*.js', 1, { m: CY }))), 'keeper: makes the most commits on 3 buildings others put up'],
  ["looking after two of others'", cy(city([['Cy', 1]], some(2, 'bo*.js', 1, { m: CY }))), 'none'],
  ['the tallest', cy(city([['Cy', 1]], [F('src/big.js', CY, 0, { loc: 1200 })])), 'tall: broke ground on big.js, the tallest at 1,200 lines'],
  ['the longest, but only data', cy(city([['Cy', 1]], [F('big.json', CY, 0, { loc: 5000, ...DATA })]), 'Cy', 'port'), 'none'],
  ['as tall as the tallest', cy(city([['Cy', 1]], [F('src/big.js', CY, 0, { loc: 900 })])), 'none'],
  ['back after three years', cy(city([['Cy', 1]], [], { 2019: [CY], 2022: [CY] })), 'back: here in 2019, then again in 2022'],
  ['back after two', cy(city([['Cy', 1]], [], { 2019: [CY], 2021: [CY] })), 'none'],
  ['four years running', cy(city([['Cy', 1]], [], { 2019: [CY], 2020: [CY], 2021: [CY], 2022: [CY] })), 'old: commits every year for 4 years'],
  ['four years, not running', cy(city([['Cy', 1]], [], { 2018: [CY], 2020: [CY], 2021: [CY], 2022: [CY] })), 'old: commits in 4 different years'],
  ['three years running', cy(city([['Cy', 1]], [], { 2020: [CY], 2021: [CY], 2022: [CY] })), 'none'],
  ...[['net', TEST, 'tests'], ['book', DOC, 'docs'], ['brush', STYLE, 'how it looks'], ['wrench', WORK, 'build and config'], ['flask', DATA, 'data and models']].flatMap(([tool, kind, are]) => [
    [`all ${are}`, cy(city([['Cy', 1]], some(3, 't*', CY, kind))), `${tool}: all 3 of their buildings are ${are}`],
    [`mostly ${are}`, cy(city([['Cy', 1]], [...some(3, 't*', CY, kind), ...some(1, 'c*.js', CY)])), `${tool}: 3 of their 4 buildings are ${are}`],
    [`three in five ${are}`, cy(city([['Cy', 1]], [...most, ...some(3, 't*', CY, kind), F('c.js', CY, 0), F('d.js', 1, 0, { m: CY })])), `${tool}: 3 of their 5 buildings are ${are}`],
    [`half ${are}`, cy(city([['Cy', 1]], [...some(2, 't*', CY, kind), ...some(2, 'c*.js', CY)])), 'none'],
    [`two of ${are}`, cy(city([['Cy', 1]], some(2, 't*', CY, kind))), 'none'],
    [`began at ${are}`, cy(city([['Cy', 5, 1]], [F('x/began', 1, 0, kind)])), `${tool}: began at began`],
    [`began at ${are}, and little since`, cy(city([['Cy', 4, 1]], [F('x/began', 1, 0, kind)])), 'none']]),
  ['what the most others import', cy(city([['Cy', 1]], [F('lib/hub.js', CY, 0), ...leaning(5, 1)])), 'hub: built hub.js, which 5 others import, the most of any'],
  ['what four others import', cy(city([['Cy', 1]], [F('lib/hub.js', CY, 0), ...leaning(4, 1)])), 'none'],
  ['what as many import as something else', cy(city([['Cy', 1]], [F('lib/hub.js', CY, 0), ...leaning(5, 1, [0])])), 'none'],
  ['the most worked on', cy(city([['Cy', 1]], [F('lib/busy.js', CY, 0, { churn: 20 })])), 'busy: built busy.js, the most worked on: 20 commits'],
  ['the most worked on, but little', cy(city([['Cy', 1]], [F('lib/busy.js', CY, 0, { churn: 19 })])), 'none'],
  ['the most worked on, but a changelog', cy(city([['Cy', 1]], [F('NEWS.md', CY, 0, { churn: 90, ...DOC })])), 'none'],
  ['the first in a language', cy(city([['Cy', 1]], [F('a.rs', CY, 2 * WEEK), ...some(4, '*.rs', 1, {}, 3 * WEEK)])), 'tongue: built the first .rs building; now there are 5'],
  ['the first in a language, of four', cy(city([['Cy', 1]], [F('a.rs', CY, 2 * WEEK), ...some(3, '*.rs', 1, {}, 3 * WEEK)])), 'none'],
  ["the first in a language, in the city's first week", cy(city([['Cy', 1]], [F('a.rs', CY, WEEK), ...some(4, '*.rs', 1, {}, 3 * WEEK)])), 'none'],
  ['the first in a language, since torn down', cy(city([['Cy', 1]], some(5, '*.rs', 1, {}, 3 * WEEK), {}, { gone: [F('a.rs', CY, 2 * WEEK)] })), 'tongue: built the first .rs building; now there are 5'],
  ['the first of the docs', cy(city([['Cy', 1]], [F('a.md', CY, 2 * WEEK, DOC), ...some(4, '*.md', 1, DOC, 3 * WEEK)])), 'none'],
  ['taking over', cy(city([['Cy', 1]], some(3, 'ann*.js', 0, { m: CY }))), 'heir: makes the most commits on 3 buildings the first to come put up'],
  ['taking over two', cy(city([['Cy', 1]], some(2, 'ann*.js', 0, { m: CY }))), 'none'],
  ['four languages', cy(city([['Cy', 1]], ['py', 'rs', 'go', 'c'].map(l => F(`x.${l}`, CY, 0, { lang: l })))), 'langs: built in 4 languages: .py .rs .go .c'],
  ['five languages', cy(city([['Cy', 1]], [...most, ...['py', 'rs', 'go', 'c', 'ts', 'ts'].map((l, i) => F(`x${i}.${l}`, CY, 0, { lang: l }))])), 'langs: built in 5 languages: .ts .py .rs .go…'],
  ['three languages and the docs', cy(city([['Cy', 1]], ['py', 'rs', 'go', 'md'].map(l => F(`x.${l}`, CY, 0, { lang: l })))), 'none'],
  ['all over the city', cy(city([['Cy', 1]], [...most, ...[1, 2, 3, 4].map(i => F(`d${i}/c.js`, CY, 0)), F('d5/bo.js', 1, 0, { m: CY })])), 'roam: has buildings in 5 districts'],
  ['in four districts', cy(city([['Cy', 1]], [...most, ...[1, 2, 3, 4].map(i => F(`d${i}/c.js`, CY, 0)), F('bo.js', 1, 0, { m: CY })])), 'none'],
  ['built to last', cy(city([['Cy', 1]], [...most, ...some(5, 'c*.js', CY, { churn: 1 })])), 'solid: 5 of their buildings have stood a year or more without a change'],
  ['built to last, but worked on since', cy(city([['Cy', 1]], [...most, ...some(4, 'c*.js', CY, { churn: 1 }), F('c.js', CY, 0, { churn: 2 })])), 'hammer: built 5 buildings'],
  ['built to last, but lately', cy(city([['Cy', 1]], [...most, ...some(5, 'c*.js', CY, { churn: 1 }, 50 * WEEK)])), 'hammer: built 5 buildings'],
  ['the most in a year', cy(year({ 2019: [[1, 2], [2, 10]], 2020: [[1], [1, 40]] })), 'star: 10 commits in 2019: nobody made more that year'],
  ['the most in a year, their best one', cy(year({ 2019: [[1, 2], [2, 10]], 2020: [[2], [2, 12]], 2021: [[2], [2, 11]] })), 'star: 12 commits in 2020: nobody made more that year'],
  ['the most in a year, but few', cy(year({ 2019: [[1, 2], [2, 9]], 2020: [[1], [1, 40]] })), 'none'],
  ['the most in the only year', cy(year({ 2019: [[1, 2], [2, 10]] })), 'none'],
  ['the most in a year only read in part', cy(year({ 2019: [[1, 2], [2, 10], true], 2020: [[1], [1, 40]] })), 'none'],
  // (Di and di are one: 6 and 6 commits, which may all have been that year)
  ['the most in a year, unless two names together made more', cy(year({ 2019: [[1, 2, 3, 4], [2, 10]], 2020: [[1], [1, 40]] })), 'none'],
  ['the most in a year, more than two names together could have made', cy(year({ 2019: [[1, 2, 3, 4], [2, 12]], 2020: [[1], [1, 40]] })), 'star: 12 commits in 2019: nobody made more that year'],
  ['the most in a year, counted by one of two names', cy(year({ 2019: [[1, 3, 4], [3, 10]], 2020: [[1], [1, 40]] }), 'Di'), 'none'],
  ['the fiftieth', cy(city([...crowdOfSize(47), ['Cy', 1], ['Ed', 1]])), 'lucky: the 50th to come'],
  ['the forty-ninth', cy(city([...crowdOfSize(46), ['Cy', 1], ['Ed', 1]])), 'none'],
  ['the fiftieth of those read', cy(city([...crowdOfSize(47), ['Cy', 1], ['Ed', 1]], [], {}, { truncated: true })), 'none'],
  // (three look after things, and only Cy has been round for years)
  ['the rarer of two', cy(city([['Cy', 1], ['Di', 1], ['Ed', 1]], [...some(3, 'x*.js', 1, { m: CY }), ...some(3, 'y*.js', 1, { m: 3 }), ...some(3, 'z*.js', 1, { m: 4 })], Object.fromEntries([1, 2, 3, 4].map(y => [2018 + y, [CY]])))), 'old: commits every year for 4 years'],
  ['the stronger of two as rare', cy(city([['Cy', 1]], some(3, 'x*.js', 1, { m: CY }), Object.fromEntries([1, 2, 3, 4].map(y => [2018 + y, [CY]])))), 'keeper: makes the most commits on 3 buildings others put up'],
  ['third of 21', cy(city([['Cy', 3], ...crowdOfSize(18)])), 'early: the 3rd to come'], // (a tenth of them are early)
  ['third of 20', cy(city([['Cy', 3], ...crowdOfSize(17)])), 'none'],
  ['early, but for two commits', cy(city([['Cy', 2], ...crowdOfSize(38)])), 'none'],
  ['second of 20', cy(second(20)), 'early: the 2nd to come'],
  ['second of 19', cy(second(19)), 'none'],
  ['the last of ten', cy(city([...crowdOfSize(7), ['Cy', 1]])), 'newest: the last to come so far'],
  ['the last of ten, with another', cy((d => (d.people.at(-1)[0] = d.people.at(-2)[0], d))(city([...crowdOfSize(7), ['Cy', 1]]))), 'none'],
  ['the last of nine', cy(city([...crowdOfSize(6), ['Cy', 1]])), 'none'],
]) want(got === is, `${what}: ${got}, not ${is}`);

const zh = (files, name = 'Cy') => { const d = city([['Cy', 1]], files); return titlesOf(crowdOf(d), d, 'farm').find(p => p.name === name).title.proof.zh; };
want(zh(some(3, 't*', CY, TEST)) === '名下 3 栋楼，全是测试' && zh([...some(3, 't*', CY, TEST), F('c.js', CY, 0)]) === '名下 4 栋楼，3 栋是测试', 'a trade says in Chinese how many of their buildings it is');
// what a name sign says: the title and why, with how much they did unless that's why; or how manieth they came
const sign = (d, name) => didHere(titlesOf(crowdOf(d), d, 'port').find(p => p.name === name)).join(' | ');
want(sign(city([]), 'Bo') === 'harbourmaster | 50 commits, the most of anyone', `the sign of whoever did the most: ${sign(city([]), 'Bo')}`);
want(sign(city([]), 'Ann') === 'driver of the first pile | the first to come | 1 commit in all', `the sign of the first to come: ${sign(city([]), 'Ann')}`);
want(sign(city([['Cy', 2, 0]]), 'Cy') === 'the 3rd to come, began at tower.js | 2 commits in all', `the sign of someone with no title: ${sign(city([['Cy', 2, 0]]), 'Cy')}`);
want(sign(city([['Cy', 2]], [], {}, { truncated: true }), 'Cy') === '2 commits in all', "a sign says nothing of when they came when that isn't known");

want([1, 2, 3, 4, 11, 12, 13, 21, 111, 1002].map(nth).join() === '1st,2nd,3rd,4th,11th,12th,13th,21st,111th,1,002nd', 'first, second, third');

// ---- the logins come while a year's being told: it goes on with the new pages, and the one that's up stays
{
  const ids = l => l.map(x => x.id + (x.big ?? '')).join(' '), pg = (...l) => l.map(t => { const [id, big] = t.split(':'); return { id, big }; });
  const was = pg('opening', 'solo:9', 'people:9', 'verdict');
  want(ids(retold(was, pg('opening', 'solo:5', 'people:5', 'verdict'), 1)) === 'opening solo5 people5 verdict', 'the same pages, counted again');
  want(ids(retold(was, pg('opening', 'people:1', 'verdict'), 0)) === 'opening people1 verdict', "a page there's no more reason for goes");
  want(ids(retold(was, pg('opening', 'people:1', 'verdict'), 1)) === 'opening solo9 people1 verdict', "but not from under anyone's eyes");
  want(ids(retold(was, pg('opening', 'once:3', 'people:4', 'verdict'), 2)) === 'opening once3 people4 verdict', 'and one there is reason for now comes in');
}

// who has taken whose buildings over: not a bot, nor somebody from their own other name, nor nobody knows
// whom; the one with the most comes first, and past the first few they're all as one
{
  const authors = ['Ann', 'Bob', 'ann', 'dep[bot]', 'Cy', ...Array.from({ length: 9 }, (_, k) => `late ${k}`)];
  const f = (b, m, gone) => ({ p: 'x', lang: 'js', born: 0, b, m, gone, a: { r: 'source' } });
  const files = [f(0, 1), f(0, 2), f(0, 3), f(1, 4), f(0, 4), f(0), f(undefined, 1), f(3, 2), ...Array.from({ length: 9 }, (_, k) => f(0, 5 + k)), f(0, 1, 1), f(0, 1, 1)];
  const people = authors.map((_, k) => [k, 3, 0, k, k === 0 || k === 2 ? 'ann-h' : undefined, `c${k}`]); // (one login: one person)
  const own = takenOver({ authors, people, files, start: 0, end: 20 }, files);
  want(own[3] === 0 && own[4] === 0, `the one who took over the most is first (${own})`);
  want([1, 2, 5, 6].every(i => own[i] === undefined), `nobody took these over (${own})`);
  want(own[0] > 0 && own[0] === own[17] && own.every(o => o === undefined || (o >= 0 && o < OWNERS)), `one person, one number (${own})`);
  want(own.slice(8, 17).filter(o => o === OWNERS - 1).length >= 9 - (OWNERS - 3), `the rest are as one (${own})`);
}

if (failed) process.exitCode = 1; else console.log('people: name signs keep clear, 2,000 crowded films; everyone has what they earned');
