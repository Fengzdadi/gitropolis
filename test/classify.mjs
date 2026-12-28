#!/usr/bin/env node
// Which young repos are a city built overnight, which a desert boomtown and which neither (src/classify.mjs):
// each at its mark and not one short of it. The kinds that go by what's in the code are in the snapshots.
//
//   node test/classify.mjs
import { classify } from '../src/classify.mjs';

let failed = 0, tried = 0;
const WEEK = 7 * 86400, END = Date.UTC(2026, 11, 1) / 1000;
// so many code files, over so many weeks, with so many commits a week
const repo = (files, weeks, perWeek, lang = 'js') => ({
  name: 'it', start: END - weeks * WEEK, end: END, authors: ['A'], gone: [], extras: {},
  commits: Array.from({ length: Math.round(weeks * perWeek) }, (_, i, all) => [END - weeks * WEEK * (1 - i / Math.max(1, Math.round(weeks * perWeek) - 1)), 0]),
  files: Array.from({ length: files }, (_, i) => ({ p: `src/d${i % 20}/f${i}.${lang}`, lang, loc: 40 + i % 90, born: END - weeks * WEEK, last: END, imp: i ? [i - 1] : [], a: { r: 'source' } })),
});
const is = (want, city, what) => { tried++; const got = classify(city); if (want ? got.city !== want : ['shenzhen', 'desert'].includes(got.city)) { failed++; console.error(`✗ ${what}: ${got.city}, not ${want || 'neither'}`); } return got; };

const over = is('shenzhen', repo(1500, 58, 26), '1,500 files in 13 months');
if (over.reasons.length !== 3 || over.name !== 'Overnight City') { failed++; console.error(`✗ why: ${over.name}, ${over.reasons.join('; ')}`); }
is('shenzhen', repo(800, 40, 15), '20 files a week');
is('desert', repo(799, 40, 15), 'one file short of 20 a week');
is('desert', repo(300, 90, 15), '300 files in under two years');
is('shenzhen', repo(150, 3, 15), '150 files in three weeks');
is('', repo(149, 3, 15), 'one file short of a city');
is('', repo(1500, 58, 14), 'fewer than 15 commits a week');
is('desert', repo(2070, 104, 15), 'a day or so short of two years, at 19.9 files a week');
is('', repo(3000, 106, 30), 'more than two years');
is('industrial', repo(800, 20, 30, 'c'), 'C, however fast it went up');
// everywhere else it isn't even a runner-up
for (const [files, weeks, perWeek] of [[60, 4, 40], [799, 40, 15], [5000, 600, 90]]) { tried++; const s = Object.fromEntries(classify(repo(files, weeks, perWeek)).ranking).shenzhen; if (s !== 0) { failed++; console.error(`✗ ${files} files in ${weeks} weeks score ${s}`); } }

if (failed) process.exit(1);
console.log(`classify: ${tried} young repos and old, each the city it should be`);
