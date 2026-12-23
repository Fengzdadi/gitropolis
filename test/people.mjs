#!/usr/bin/env node
// People test: the name signs of a film of who joined (web/people.js) keep off each other, off the
// districts' signs and off the title, stay in the picture, and stand where their post reaches the spot.
//
//   node test/people.mjs
import { placeSigns } from '../web/people.js';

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
if (failed) process.exitCode = 1; else console.log('people: name signs keep clear, 2,000 crowded films');
