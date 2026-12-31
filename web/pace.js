// The clock of the city's growth, as the page plays it. At the calendar's own pace a project that took off
// late is an empty field for most of it, and then a city all at once. So the quiet stretches go by
// quicker and the busy ones slower, in the same time overall. It's never far from the calendar, though:
// a stretch where nothing happens still takes some time, and one where half the city goes up doesn't stop
// the clock for it. (Films of who joined have a clock of their own: paceOf, in people.js.)
const STEPS = 240;
const QUIET = 0.22;        // what a stretch with nothing in it takes, of an average one
const MOST = 1.7;          // however much goes on in it, a stretch counts as no busier than this
const WORK = 0.2;          // how much of "busy" is commits; the rest is buildings going up
const RISE = 0.03;         // how much of the timeline a building takes to go up (clockOf, in main.js)
const FIRST = 0.9;         // the first buildings go up no slower than at the calendar's pace, however many
const LEAD = [0.05, 0.12]; // and this much of the city is up by this much of the playing (two seconds of it)

// births, commits: when (0..1 of the history). Returns { at, of }: how far the timeline has got at p (0..1)
// of the playing, and the other way round
export function beatOf(births, commits) {
  const busy = new Float64Array(STEPS), over = Math.round(RISE * STEPS), sum = l => l.reduce((s, c) => s + c, 0);
  const bin = v => Math.min(STEPS - 1, Math.max(0, Math.floor(v * STEPS)));
  // (a building is on its way up for a little while, not all in a moment)
  for (const b of births) for (let k = 0; k < over; k++) busy[bin(b * (1 - RISE) + k / STEPS)] += (1 - WORK) / over / births.length;
  for (const c of commits) busy[bin(c)] += WORK / commits.length;
  const cost = Array.from(busy, b => QUIET + (1 - QUIET) * Math.min(MOST, b * STEPS)), mean = sum(cost) / STEPS;
  for (let i = 0; i < over; i++) cost[i] = Math.min(cost[i], mean * FIRST);
  if (births.length) {
    const [some, soon] = LEAD, up = [...births].sort((a, b) => a - b)[Math.floor(births.length * some)];
    const to = Math.min(STEPS - 1, bin(up * (1 - RISE) + RISE) + 1), lead = sum(cost.slice(0, to)), rest = sum(cost) - lead;
    const less = soon / (1 - soon) * rest / lead;
    if (less < 1) for (let i = 0; i < to; i++) cost[i] *= less;
  }
  // evened out over its neighbours, so the clock speeds up and slows down rather than jerks
  const told = [0];
  for (let i = 0; i < STEPS; i++) {
    let s = 0, n = 0;
    for (let k = Math.max(-3, -i); k <= 3 && i + k < STEPS; k++) { const w = 4 - Math.abs(k); s += w * cost[i + k]; n += w; }
    told.push(told[i] + s / n);
  }
  const all = told[STEPS], within = v => Math.min(1, Math.max(0, v));
  for (let i = 0; i <= STEPS; i++) told[i] /= all;
  return {
    of(v) { const x = within(v) * STEPS, i = Math.min(STEPS - 1, Math.floor(x)); return told[i] + (told[i + 1] - told[i]) * (x - i); },
    at(p) {
      if (p >= 1) return 1;
      let lo = 0, hi = STEPS;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (told[mid] <= p) lo = mid; else hi = mid; }
      return within((lo + (p - told[lo]) / (told[hi] - told[lo])) / STEPS);
    },
  };
}
