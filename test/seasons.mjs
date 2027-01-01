#!/usr/bin/env node
// The time of year the trees are in (web/seasons.js): the date's own wherever the timeline stands or has
// been put, never backwards while the history plays, and never so fast that a long history flickers.
// Run: node test/seasons.mjs
import { seasonClock, yearAt, TURN } from '../web/seasons.js';

let failed = 0;
const want = (ok, what) => { if (!ok) { failed++; console.log(`✗ ${what}`); } };
const of = y => y - Math.floor(y), apart = (a, b) => Math.min(of(a - b), of(b - a)); // (in years, whichever way is nearer)
const day = (y, m, d) => Date.UTC(y, m - 1, d) / 1000;

want(yearAt(day(2024, 1, 1)) === 2024 && Math.abs(yearAt(day(2023, 7, 2)) - 2023.5) < 0.003 && yearAt(day(2025, 12, 31)) < 2026, 'a date in years');

for (const years of [0.2, 1, 3, 25]) for (const secs of [8, 16, 64]) {
  const at = v => 2000.3 + v * years, clock = seasonClock(at), dt = 1 / 60, who = `${years} years in ${secs} s`;
  want(clock(1, dt) === at(1), `${who}: the first picture is in the wrong season`);
  want(clock(0, dt) === at(0), `${who}: put back to the start, it isn't the start's season`);
  let was = clock(0, dt), fast = 0, back = 0, far = 0;
  for (let t = dt; t < secs; t += dt) {
    const y = clock(t / secs, dt), on = of(y - was + 0.5) - 0.5;
    fast = Math.max(fast, Math.abs(on)); back = Math.min(back, on); far = Math.max(far, apart(y, at(t / secs)));
    was = y;
  }
  want(fast <= dt * TURN + 1e-6, `${who}: the year turns ${(fast / dt).toFixed(2)} a second`);
  want(back > -1e-6, `${who}: the year goes backwards`);
  if (years / secs < TURN) want(far < 1e-6, `${who}: ${far.toFixed(2)} of a year behind the date`);
  for (let t = 0; t < 0.5 / TURN + 0.1; t += dt) was = clock(1, dt);
  want(apart(was, at(1)) < 1e-6, `${who}: at rest it isn't the date's season`);
  want(clock(0.5, dt) === at(0.5) && clock(0.52, 0) === at(0.52), `${who}: a still in the wrong season`);
}

if (failed) process.exitCode = 1; else console.log("seasons: the trees keep the date's, and a long history doesn't flicker");
