// What Claude would name some years, beside the names year.js's rules give them: to read before the
// instructions in worker/naming.js go live. Asks for real (a small fraction of a cent a year), keeps nothing.
//   ANTHROPIC_API_KEY=… node try-names.mjs [<repo folder>[@2021,2022] …]     (no years: its last three;
//   nothing at all: twenty years of the repos `npm test` keeps in test/.repos)
import Anthropic from '@anthropic-ai/sdk';
import path from 'node:path';
import { scanRepo } from '../../src/scan.mjs';
import { yearsOf, yearOf, called } from '../../web/year.js';
import { MODEL, nameYear } from './worker/naming.js';

const PRICE = [0.10, 0.50]; // $ per million tokens, in and out (as of December 2026)
const repos = new URL('../../test/.repos/', import.meta.url).pathname;
const SAMPLE = ['a327ex/SNKRX@2021', 'jqlang/jq@2014,2021,2023', 'flutter/gallery@2020,2023', 'sindresorhus/ky@2018,2024,2026', 'karpathy/nanoGPT@2023,2024',
  'pallets/flask@2010,2021,2024', 'getify/You-Dont-Know-JS@2015,2020', 'google/gson@2012,2023', 'expressjs/express@2014,2024'];
const args = process.argv.length > 2 ? process.argv.slice(2) : SAMPLE.map(r => repos + r);
const jobs = (await Promise.all(args.map(async a => {
  const [, dir, years] = /^(.*?)(?:@([\d,]+))?$/.exec(a), city = await scanRepo(path.resolve(dir));
  const all = yearsOf(city).filter(y => yearOf(city, y).commits >= 5);
  return (years ? years.split(',').map(Number).filter(y => all.includes(y)) : all.slice(-3)).map(year => ({ city, year }));
}))).flat();
const client = new Anthropic({ baseURL: 'https://api.anthropic.com', timeout: 30_000, maxRetries: 1 });
let spent = 0, named = 0, failed = 0;
const one = async ({ city, year }) => {
  const v = yearOf(city, year), t = Date.now(), out = [`\n${city.name} ${year}`, `  rules   ${v.name ?? v.title}  /  ${v.zh.name ?? v.zh.title}`];
  try {
    const { name, why, tried, usage } = await nameYear(client, city, year);
    const cost = (usage.input_tokens * PRICE[0] + usage.output_tokens * PRICE[1]) / 1e6;
    spent += cost;
    if (name) { named++; const c = called(v, name); out.push(`  Claude  ${c.name}  /  ${c.zh.name}`, `          ${c.proof || `${c.title}: ${c.reason}`}`, `          ${c.zh.proof || `${c.zh.title}：${c.zh.reason}`}`); }
    else out.push(`  Claude  none: ${why}`);
    for (const [n, wrong] of tried) if (wrong) out.push(`  dropped ${n.en}  /  ${n.zh}  (${wrong})`);
    out.push(`          ${((Date.now() - t) / 1000).toFixed(1)} s, $${cost.toFixed(5)}`);
  } catch (err) { failed++; out.push(`  Claude  failed: ${err.message}`); }
  console.log(out.join('\n'));
};
const next = async () => { for (let j; (j = jobs.shift());) await one(j); };
const total = jobs.length;
await Promise.all([next(), next(), next(), next()]);
console.log(`\n${MODEL}: ${named} of ${total} named${failed ? `, ${failed} failed` : ''}, $${spent.toFixed(4)} in all`);
if (failed) process.exitCode = 1;
