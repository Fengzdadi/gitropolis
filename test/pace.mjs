#!/usr/bin/env node
// The clock a city's growth is played by (web/pace.js): it starts at the start, ends at the end and never
// stops or turns back; a project that took off late isn't an empty field for long; and one that was
// there from the first day isn't held up.
// Run: node test/pace.mjs
import { beatOf } from '../web/pace.js';

const wrong = [], SECONDS = 16;
const spread = (n, from = 0, to = 1) => Array.from({ length: n }, (_, i) => from + (to - from) * i / Math.max(1, n - 1));
const CASES = {
  steady: [spread(400), spread(2000)],
  'took off late': [[0, 0.01, ...spread(900, 0.6, 0.95)], [...spread(20, 0, 0.6), ...spread(900, 0.6, 1)]],
  'all there on the first day': [[...spread(300, 0, 0.001), ...spread(10)], spread(500)],
  'half of it in one day, later': [[...spread(100), ...Array(100).fill(0.5)], spread(300)],
  'nothing for years between': [[...spread(50, 0, 0.05), ...spread(50, 0.95, 1)], [...spread(50, 0, 0.05), ...spread(50, 0.95, 1)]],
  'one file, one commit': [[0], [0]],
  'no commits read': [spread(30), []],
  'dates outside the history': [[-0.2, 0, 0.5, 1.3], [-0.1, 0.4, 1.2]],
};
// how much of the city is up when the timeline is at v
const upAt = (births, v) => births.filter(b => b * 0.97 + 0.03 <= v + 1e-9).length / births.length;
const when = (births, share, at) => { for (let s = 0; s <= SECONDS; s += 0.05) if (upAt(births, at(s / SECONDS)) >= share) return s; return Infinity; };

for (const [which, [births, commits]] of Object.entries(CASES)) {
  const beat = beatOf(births, commits), bad = what => wrong.push(`${which}: ${what}`);
  if (beat.at(0) !== 0 || beat.at(1) !== 1 || beat.of(0) !== 0 || Math.abs(beat.of(1) - 1) > 1e-9) bad('it doesn\'t go from start to end');
  for (let p = 0, last = -1; p <= 1; p += 1 / 997) {
    const v = beat.at(p);
    if (!(v > last)) { bad(`it stops at ${p.toFixed(3)}`); break; }
    if (Math.abs(beat.of(v) - p) > 1e-9) { bad(`${p.toFixed(3)} isn't where it says it is`); break; }
    last = v;
  }
  // played as the page plays it, a frame at a time, it takes as long as it always has
  let v = 0, frames = 0;
  while (v < 1 && frames < 5000) { v = beat.at(beat.of(v) + 1 / 60 / SECONDS); frames++; }
  if (Math.abs(frames / 60 - SECONDS) > 0.1) bad(`it takes ${(frames / 60).toFixed(1)} s, not ${SECONDS}`);
  // something to see within a couple of seconds, or as soon as at the calendar's pace
  const soon = when(births, 0.05, beat.at), was = when(births, 0.05, p => p);
  if (soon > Math.max(2.5, was + 0.1)) bad(`the first of it is up after ${soon.toFixed(1)} s (${was.toFixed(1)} at the calendar's pace)`);
}
const late = beatOf(...CASES['took off late']).at, steady = beatOf(...CASES.steady).at;
if (when(CASES['took off late'][0], 0.5, late) > when(CASES['took off late'][0], 0.5, p => p) - 2) wrong.push('a city that took off late is no sooner there');
// (evenly busy: near enough the calendar, but for its opening)
if (spread(50).some(p => Math.abs(steady(p) - p) > 0.05)) wrong.push('a steady history isn\'t played steadily');

if (wrong.length) { console.log(wrong.map(w => `✗ ${w}`).join('\n')); process.exitCode = 1; }
else console.log(`pace: ${Object.keys(CASES).length} histories, each played through in ${SECONDS} seconds`);
