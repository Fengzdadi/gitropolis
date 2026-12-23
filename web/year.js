// A repo's year in review: what happened to the city between one New Year and the next, what kind of
// year that makes it, and why. Worked out from the scan alone (no page, no clock but the one it's
// handed), so the tests can ask it too. Years are UTC's, as the scan counts them.
import { crowdOf } from './people.js';

const yearAt = t => new Date(t * 1000).getUTCFullYear();
const startOf = y => Date.UTC(y, 0, 1) / 1000;
const many = (n, one, more = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : more}`;
const pct = x => `${Math.max(1, Math.round(x * 100))}%`;

// the years there's something to say about, oldest first (none for a city scanned before years were counted)
export const yearsOf = data => Object.keys(data.years || {}).map(Number).filter(y => data.years[y].n > 0).sort((a, b) => a - b);

// the year someone asking now means: this one, or in January and February the one just over. A repo
// that had no commits then gets the last year before it that had some
export function defaultYear(data, now = new Date()) {
  const y = now.getFullYear() - (now.getMonth() < 2 ? 1 : 0), all = yearsOf(data);
  return all.filter(x => x <= y).at(-1) ?? all[0] ?? null;
}

// Buildings are counted as the city counts them: a file standing or since deleted, from the day it was
// added. (Their sizes are today's: how long a file was back then isn't known, so nothing here says so.)
export function yearOf(data, year) {
  const y = data.years?.[year];
  if (!y?.n) return null;
  const from = startOf(year), to = startOf(year + 1), within = t => t >= from && t < to;
  const all = [...data.files, ...(data.gone || [])];
  const before = all.filter(f => f.born < from && !(f.died < from)).length;
  const built = all.filter(f => within(f.born)).length, torn = all.filter(f => within(f.died)).length;
  const here = new Set(y.w), folk = crowdOf(data).filter(p => p.ids.some(i => here.has(i)));
  const founded = yearAt(Math.min(data.firstCommit || Infinity, data.people?.[0]?.[0] ?? Infinity, data.start)) === year;
  const v = {
    year, commits: y.n, months: y.m, part: !!y.part,
    people: folk.length,
    // (in a history read only in part, someone's first commit read needn't be their first)
    newcomers: data.truncated ? null : folk.filter(p => within(p.t)).length,
    before, built, torn, worked: y.o, founded, standing: before + built - torn,
    busiest: y.top ? { path: y.top[0], commits: y.top[1] } : null,
  };
  return { ...v, ...verdict(v) };
}

// what kind of year it was, and the numbers that say so: the first of these that fits
function verdict({ commits, before, built, torn, worked, founded, standing }) {
  const old = Math.max(1, before), up = built / old, down = torn / old, redone = worked / old;
  if (founded) return { kind: 'founding', title: 'the founding year', reason: `from an empty lot to ${many(standing, 'building')}` };
  if (built >= 5 && torn >= 5 && up >= 0.25 && down >= 0.25) return { kind: 'rebuilding', title: 'a year of rebuilding', reason: `${many(torn, 'building')} came down and ${built.toLocaleString('en')} went up` };
  if (torn >= 5 && down >= 0.1 && torn >= built * 1.5) return { kind: 'demolition', title: 'a year of clearing out', reason: `${many(torn, 'building')} came down, ${built ? `only ${built.toLocaleString('en')}` : 'none'} went up` };
  if (built >= 5 && up >= 0.25) return { kind: 'boom', title: 'a boom year', reason: `${many(built, 'new building')} in a city of ${before.toLocaleString('en')}` };
  if (commits <= 12) return { kind: 'quiet', title: 'a quiet year', reason: `only ${many(commits, 'commit')}` };
  if (built >= 5 && up >= 0.08 && built > torn) return { kind: 'building', title: 'a year of building', reason: `${many(built, 'new building')} in a city of ${before.toLocaleString('en')}` };
  if (worked >= 5 && redone >= 0.3) return { kind: 'renovation', title: 'a year of renovation', reason: `work on ${pct(redone)} of the buildings already there` };
  return { kind: 'steady', title: 'a steady year', reason: worked ? `work on ${worked.toLocaleString('en')} of the ${many(before, 'building')} already there` : `${many(commits, 'commit')}, and the city kept its shape` };
}
