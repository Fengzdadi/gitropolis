#!/usr/bin/env node
// The music of a year in review (web/tune.js, web/band.js), checked without ears: every kind of city has a
// band and every band its voices; whatever the repo's called and whatever its year was, the notes are in
// range and don't grate; it follows the pages when they're turned, and it comes to an end.
//
//   node test/music.mjs
import { tuneOf, playerOf, BANDS, BAND_OF } from '../web/tune.js';
import { voicesOf } from '../web/band.js';
import { CITY_PHRASE } from '../web/words.js';

const failed = [], check = (ok, what) => { if (!ok) failed.push(what); };
const FROM = Date.UTC(2025, 0, 1) / 1000, DAY = 86400, HELD = ['lead', 'bell', 'soft', 'pad', 'bass'], PITCHED = [...HELD, 'arp', 'comp', 'plink'];
const yearFor = (repo, city, kind, commits, night) => ({ repo, city, kind, commits, people: 12, facts: night ? [{ id: 'night' }] : [], from: FROM, to: FROM + 365 * DAY, end: FROM + 365 * DAY,
  times: Array.from({ length: commits }, (_, i) => FROM + ((i * 7919) % 365) * DAY + i).sort((a, b) => a - b) });
// pages played one after another, each [id, seconds on the way, seconds there]
function listen(year, pages) {
  const tune = tuneOf(year), step = playerOf(tune, year), out = []; let n = 0, t0 = 0;
  for (const [key, [id, travel, hold]] of pages.entries()) {
    for (let t; (t = tune.time(n)) < t0 + travel + hold; n++) {
      const there = t - t0 - travel, runs = there < 0 && ['day', 'top'].includes(id);
      const { notes, open } = step(n, { key, id, there, runs, done: Math.min(1, (t - t0) / travel), commits: runs ? year.commits / 60 : 0, card: there - 1.7, nth: key, of: pages.length - 1 });
      out.push(...notes.map(x => ({ ...x, t, n, id, there, open, nth: key })));
    }
    t0 += travel + hold;
  }
  return { tune, notes: out };
}
const ALL = [['opening', 2.6, 3.6], ['day', 6.4, 4], ['top', 4, 4], ['gap', 1.9, 4], ['night', 1.9, 4], ['run', 1.9, 4], ['once', 1.9, 4], ['record', 1.9, 4], ['weekend', 1.9, 4], ['people', 1.9, 7.6], ['verdict', 1.9, 30]];

// ---- every voice can be sounded, on a player that only listens
const param = () => new Proxy({ value: 0 }, { get: (o, k) => k in o ? o[k] : (...a) => { if (!a.every(Number.isFinite)) throw new Error(`${String(k)}(${a})`); if (k === 'exponentialRampToValueAtTime' && a[0] <= 0) throw new Error('a fall to nothing'); }, set: (o, k, v) => { if (!Number.isFinite(v)) throw new Error(`${String(k)} = ${v}`); o[k] = v; return true; } });
const part = () => { const o = { gain: param(), pan: param(), frequency: param(), detune: param(), Q: param(), delayTime: param(), threshold: param(), ratio: param(), attack: param(), release: param(), knee: param(), playbackRate: param(), setPeriodicWave() {}, start() {}, stop() {}, connect: x => x }; return o; };
const ctx = new Proxy({ sampleRate: 8000, currentTime: 0, destination: {}, createBuffer: (_, n) => { const d = new Float32Array(n); return { getChannelData: () => d }; }, createPeriodicWave: () => ({}) }, { get: (o, k) => k in o ? o[k] : part });
const band = voicesOf(ctx);
for (const v of band.names) for (const midi of [40, 64, 96]) try { band.play(1, { voice: v, midi, len: 0.4, vel: 0.5, pan: 0 }); } catch (err) { check(false, `the ${v}: ${err.message}`); }

// ---- every city, kind of year and shape of name
for (const city of Object.keys(CITY_PHRASE)) check(BANDS[BAND_OF[city]], `no band plays in ${city}`);
const names = ['flask', 'ky', 'x', 'powercontext', 'You-Dont-Know-JS', 'terraform-aws-eks', '3', '---', '城市', 'a.b_c', 'supercalifragilisticexpialidocious', 'jq', 'zzzz'], kinds = ['founding', 'rebuilding', 'demolition', 'boom', 'building', 'renovation', 'quiet', 'steady'];
let years = 0;
for (const [i, repo] of names.entries()) for (const [k, kind] of kinds.entries()) for (const [j, commits] of [1, 60, 4000].entries()) {
  const cities = Object.keys(CITY_PHRASE), city = cities[(i * 5 + k * 3 + j) % cities.length], { tune, notes } = listen(yearFor(repo, city, kind, commits, (i + k) % 4 === 0), ALL), who = `${repo} (${city}, ${kind}, ${commits})`;
  years++;
  check(tune.bpm >= 72 && tune.bpm <= 138, `${who}: ${tune.bpm} beats a minute`);
  check(notes.every(n => [n.t, n.midi, n.len, n.vel, n.pan].every(Number.isFinite) && n.len > 0 && n.vel > 0 && Math.abs(n.pan) <= 1), `${who}: a note that isn't one`);
  check(notes.every(n => band.names.includes(n.voice)), `${who}: nobody to play the ${notes.find(n => !band.names.includes(n.voice))?.voice}`);
  const name = notes.filter(n => ['lead', 'bell'].includes(n.part)).map(n => n.midi), bass = notes.filter(n => n.part === 'bass').map(n => n.midi);
  check(Math.min(...name) >= 52 && Math.max(...name) <= 86, `${who}: the melody runs from ${Math.min(...name)} to ${Math.max(...name)}`);
  check(Math.min(...bass) >= 36 && Math.max(...bass) <= 50, `${who}: the bass runs from ${Math.min(...bass)} to ${Math.max(...bass)}`);
  // (a semitone, held: what grates. In passing it's only colour)
  const pitched = notes.filter(n => HELD.includes(n.part));
  for (const [a, n] of pitched.entries()) for (let b = a + 1; b < pitched.length && pitched[b].t < n.t + n.len; b++) {
    const m = pitched[b], both = Math.min(n.t + n.len, m.t + m.len) - m.t, apart = Math.abs(n.midi - m.midi);
    if (both > 0.6 && (apart === 1 || apart === 13)) check(false, `${who}: ${n.part} ${n.midi} against ${m.part} ${m.midi} for ${both.toFixed(1)} s on ${m.id}`);
  }
  check(notes.filter(n => n.id === 'verdict').at(-1).there < 14, `${who}: it doesn't end`);
  check(!notes.some(n => n.id === 'gap' && n.there > 0 && n.there < 2.4 && ['kick', 'bass', 'lead', 'arp'].includes(n.part)), `${who}: somebody plays through the long quiet`);
  check(notes.some(n => n.part === 'clap') && notes.some(n => n.part === 'hammer') && notes.some(n => n.part === 'wind') && notes.some(n => n.part === 'cricket'), `${who}: a page has lost its sound`);
}

// ---- the same year sounds the same, and another repo's doesn't
const tune = (repo, ...more) => JSON.stringify(listen(yearFor(repo, ...more), ALL).notes);
check(tune('flask', 'paris', 'steady', 51) === tune('flask', 'paris', 'steady', 51), 'the same year, played twice, comes out different');
check(tune('flask', 'paris', 'steady', 51) !== tune('axum', 'paris', 'steady', 51), 'two repos have the same tune');
// ---- a page turned takes what it had set going with it, and the sound turned on late doesn't bring it back
const year = yearFor('flask', 'paris', 'steady', 51), ids = l => new Set(l.notes.map(n => n.part));
check(!listen(year, [['people', 1.9, 0.3], ['weekend', 1.9, 6]]).notes.some(n => n.id === 'weekend' && n.part === 'clap'), 'they cheer on the page after');
check(!ids(listen(year, [['people', -5, 9]])).has('clap'), 'they cheer when the sound comes on after they did');
check(ids(listen(year, [['verdict', 1.9, 8], ['weekend', 1.9, 4]])).has('lead'), 'turned back from the last page, it stays silent');

// ---- a quiet year has no drums; in a boom year they come in one at a time, and are all there by the end
const DRUMS = ['kick', 'snare', 'hat', 'ride', 'crash', 'steam'];
for (const city of Object.keys(CITY_PHRASE)) {
  const hushed = listen(yearFor('flask', city, 'quiet', 9), ALL), quiet = ids(hushed);
  check(!hushed.notes.some(n => n.id !== 'verdict' && n.id !== 'night' && (['motor', 'tuba'].includes(n.voice) || n.voice === 'bass' && n.len > hushed.tune.step * 4)), `${city}: something drones through a quiet year`);
  check(!DRUMS.some(d => quiet.has(d)) && ['bass', 'lead', 'pad'].every(p => quiet.has(p)), `${city}: a quiet year has ${[...quiet]}`);
  for (const pages of [ALL, [ALL[0], ALL[1], ALL[2], ALL[9], ALL[10]], [ALL[0], ALL[1], ALL[9], ALL[10]], [ALL[0], ALL[1], ALL[10]], [ALL[0], ALL[10]]]) {
    const { tune, notes } = listen(yearFor('flask', city, 'boom', 900), pages), first = p => notes.find(n => n.part === p && n.nth > 0 && !(n.part === 'kick' && n.id === 'day' && Math.abs(n.there) < 0.4))?.t ?? Infinity, last = pages.length - 2;
    if (last) check(first('bass') < first('hat') && first('hat') < first('kick') && first('kick') < first('snare') && first('snare') < Infinity, `${city}: a boom year's band comes in out of turn, over ${pages.length} pages`);
    if (last > 1) check(notes.some(n => n.nth === last && n.part === 'soft') && notes.some(n => n.nth === last && n.part === 'clap' && n.there < 3), `${city}: a boom year isn't full by the end, over ${pages.length} pages`);
    // (as many of them as it takes to hear it grow)
    const parts = i => new Set(notes.filter(n => n.nth === i && !['plink', 'crash', 'hammer', 'tick', 'wind', 'cricket'].includes(n.part)).map(n => n.part)).size;
    if (last > 1) check(parts(last) > parts(1), `${city}: ${parts(1)} play on the first page and ${parts(last)} on the last`);
  }
}
// turned back, it thins out; and with the sound turned on late, whoever should be in by then is
check(!listen(yearFor('flask', 'paris', 'boom', 900), [['opening', 0, 1], ['day', 6.4, 4], ['top', 4, 4]]).notes.some(n => n.nth === 1 && n.part === 'comp'), 'the guitar is in too soon');

if (failed.length) { for (const f of [...new Set(failed)].slice(0, 30)) console.error(`✗ ${f}`); console.error(`${failed.length} in all`); process.exit(1); }
console.log(`music: ${Object.keys(CITY_PHRASE).length} cities, ${Object.keys(BANDS).length} bands, ${band.names.length} voices, ${years} years in tune`);
