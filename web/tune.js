// The music of a year in review, worked out from the same counts as its pages, so every repo has its own
// and it's the same one each time. Rules only: nobody composes it, nothing is stored and nothing is asked
// for. The notes come out as plain data, a sixteenth at a time (band.js sounds them), and what plays goes
// by the page that's up, since someone may turn it, or stop, at any moment.
//   the melody       the repo's name, letter by letter (a vowel is held twice as long)
//   the pace         how many commits the year had
//   the beat         the year folded into two bars: where the work was, it's busy
//   the mood         what kind of year it was, and whether it was worked on at night. A quiet year has no
//                    drums, and in a boom year the band comes in one at a time
//   the instruments  what kind of city it is
const hashOf = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const unit = k => Math.min(1, Math.max(0, k));
const MODES = {
  ionian: { steps: [0, 2, 4, 5, 7, 9, 11], five: [0, 1, 2, 4, 5], roads: [[0, 4, 5, 3], [0, 5, 3, 4], [3, 0, 4, 5], [0, 3, 5, 4]] },
  lydian: { steps: [0, 2, 4, 6, 7, 9, 11], five: [0, 1, 2, 4, 5], roads: [[0, 1, 5, 4], [0, 1, 4, 0]] },
  mixolydian: { steps: [0, 2, 4, 5, 7, 9, 10], five: [0, 1, 2, 4, 5], roads: [[0, 6, 3, 0], [0, 3, 6, 3]] },
  dorian: { steps: [0, 2, 3, 5, 7, 9, 10], five: [0, 2, 3, 4, 6], roads: [[0, 3, 0, 6], [0, 6, 3, 0], [0, 2, 6, 3]] },
  aeolian: { steps: [0, 2, 3, 5, 7, 8, 10], five: [0, 2, 3, 4, 6], roads: [[0, 5, 2, 6], [5, 6, 0, 0], [0, 6, 5, 6]] },
};
const MOOD = { founding: 'lydian', boom: 'ionian', building: 'ionian', renovation: 'mixolydian', steady: 'ionian', quiet: 'ionian', rebuilding: 'aeolian', demolition: 'dorian' };

// Who plays, by the kind of city, as its buildings are: the voice for each part (band.js has the voices),
// and what they do in a bar of sixteen. The hat's steps are left to the year.
//   kick, snare: on which steps · bass: [step, note of the chord, how long] · comp: when the chord is struck
//   arp: every how many steps, at least (0: only on the longest streak) · swing: how late the off-beats are
export const BANDS = {
  // an old console: everything square
  chip: { kick: [0, 8], snare: [4, 12], bass: [[0, 0, 6], [8, 0, 4], [14, 0, 2]], comp: [], arp: 1, play: {} },
  // a corner café: squeezebox, guitar, brushes
  cafe: { kick: [0], snare: [4, 12], bass: [[0, 0, 5], [8, 4, 5]], comp: [4, 12], arp: 4, swing: 0.16, play: { lead: 'reed', soft: 'reed', bell: 'piano', arp: 'string', comp: 'string', plink: 'music', bass: 'upright', kick: 'thud', snare: 'brush', hat: 'shaker' } },
  // a club after hours: vibraphone, a walking bass, a ride cymbal
  club: { kick: [0, 10], snare: [4, 12], bass: [[0, 0, 4], [4, 2, 4], [8, 4, 4], [12, 5, 4]], comp: [6, 14], arp: 0, swing: 0.3, ride: [0, 4, 7, 8, 12, 15], play: { lead: 'vibes', soft: 'vibes', bell: 'vibes', arp: 'rhodes', comp: 'rhodes', plink: 'vibes', bass: 'upright', kick: 'thud', snare: 'brush', hat: 'hat' } },
  // a bar on the beach: marimba, shaker, woodblock
  beach: { kick: [0, 6, 8, 14], snare: [3, 6, 12], bass: [[0, 0, 5], [6, 4, 2], [8, 4, 5], [14, 0, 2]], comp: [2, 6, 10, 14], arp: 2, play: { lead: 'marimba', soft: 'marimba', bell: 'marimba', arp: 'marimba', comp: 'string', plink: 'music', bass: 'upright', kick: 'thud', snare: 'block', hat: 'shaker' } },
  // a factory floor: anvils, a bass like a motor
  works: { kick: [0, 4, 8, 12], snare: [4, 12], bass: [[0, 0, 2], [2, 0, 2], [4, 0, 2], [6, 0, 2], [8, 0, 2], [10, 0, 2], [12, 0, 2], [14, 4, 2]], comp: [], arp: 2, steam: true, play: { lead: 'brass', soft: 'brass', bell: 'pipe', arp: 'pipe', plink: 'pipe', bass: 'motor', snare: 'anvil', hat: 'shaker' } },
  // a camp in the desert: plucked strings and hand drums
  camp: { kick: [0, 6, 10], snare: [4, 7, 12, 14], bass: [[0, 0, 8], [10, 0, 5]], comp: [], arp: 1, play: { lead: 'string', soft: 'string', bell: 'string', arp: 'string', plink: 'string', bass: 'upright', kick: 'dum', snare: 'tek', hat: 'jingle' } },
  // a building site at night, with the radio on: a synthesiser, a bass like a motor, and a kick on every beat
  night: { kick: [0, 4, 8, 12], snare: [4, 12], bass: [[2, 0, 2], [6, 0, 2], [10, 0, 2], [14, 4, 2]], comp: [3, 6, 11, 14], arp: 1, play: { soft: 'rhodes', bell: 'vibes', arp: 'marimba', comp: 'rhodes', plink: 'pipe', bass: 'motor', kick: 'thud', snare: 'block', hat: 'hat' } },
  // a fairground: a music box, a steam organ, oom-pah
  fair: { kick: [0, 8], snare: [4, 12], bass: [[0, 0, 3], [8, 4, 3]], comp: [4, 12], arp: 2, play: { lead: 'organ', soft: 'music', bell: 'music', arp: 'music', comp: 'organ', plink: 'music', bass: 'tuba', kick: 'thud', snare: 'brush', hat: 'jingle' } },
  // a front room: a piano, a guitar, someone keeping time
  room: { kick: [0, 10], snare: [4, 12], bass: [[0, 0, 7], [8, 4, 6]], comp: [0], arp: 2, play: { lead: 'piano', soft: 'string', bell: 'piano', arp: 'string', comp: 'piano', plink: 'music', bass: 'upright', kick: 'thud', snare: 'brush', hat: 'shaker' } },
};
// How loud each of them plays the melody, the harmony, the bass and the drums, and all of it together: so
// that the name is heard over the bass, and no city is louder than the next. (Measured, in LUFS, part by part)
const MIX = {
  cafe: [1.5, 0.98, 0.95, 1.8, 1.32],
  club: [1.36, 0.98, 1.07, 1.48, 1.26],
  beach: [1.86, 0.81, 1, 1.29, 1.48],
  works: [1.3, 0.97, 0.41, 0.77, 1.17],
  camp: [2, 0.92, 0.92, 0.78, 1.24],
  night: [1.32, 0.63, 0.58, 1.17, 1.2],
  fair: [1.86, 0.89, 0.35, 1.57, 1.19],
  chip: [1.32, 1.17, 0.5, 0.97, 1.19],
  room: [1.68, 0.89, 0.89, 1.46, 1.33],
};
const PART = { lead: 0, bell: 0, soft: 0, pad: 1, arp: 1, comp: 1, plink: 1, bass: 2 };
export const BAND_OF = { board: 'chip', science: 'chip', tokyo: 'chip', hongkong: 'chip', paris: 'cafe', venice: 'cafe', manhattan: 'club', capital: 'club', resort: 'beach', la: 'beach', barcelona: 'beach',
  industrial: 'works', port: 'works', desert: 'camp', shenzhen: 'night', themepark: 'fair', smalltown: 'room', farm: 'room', mountain: 'room', university: 'room' };

// year: main.js's yearInfo
export function tuneOf({ repo, city, commits, kind, facts, times, from, to, end }) {
  const name = repo.toLowerCase(), h = hashOf(name), mode = facts.some(f => f.id === 'night') ? 'dorian' : MOOD[kind] ?? 'ionian', M = MODES[mode];
  const key = 48 + h % 12 - (h % 12 > 6 ? 12 : 0); // (between the G and the F♯ round low C, so all repos sit in one range)
  const bpm = Math.round(Math.min(138, Math.max(72, 40 + 27 * Math.log10(commits)))), road = M.roads[(h >>> 8) % M.roads.length];
  // the name: each letter is one of five notes that go with anything, taken in whichever octave is nearest
  const motif = []; let at = 0, was = 5;
  for (const c of name) {
    if (at >= 32) break;
    if (!/[\p{L}\d]/u.test(c)) { at += 2; continue; } // (a dash is a rest)
    const k = /\d/.test(c) ? +c : Math.abs(c.codePointAt(0) - 97), base = k % 5;
    let p = [base, base + 5].filter(p => p >= 2).sort((a, b) => Math.abs(a - was) - Math.abs(b - was))[0]; // (an octave and a half, however long the name)
    if (motif.length && p === was) p += p === 2 || p < 9 && (h >>> motif.length) & 1 ? 1 : -1; // (never the same one twice over)
    const len = /[aeiouy]/.test(c) ? 4 : 2;
    motif.push({ at, p, len }); at += len; was = p;
  }
  if (!motif.length) motif.push({ at: 0, p: 5, len: 4 }); // (a name with no letters in it)
  const cell = at <= 8 ? 8 : at <= 16 ? 16 : 32;
  motif.at(-1).len += Math.min(4, Math.max(0, cell - at));
  // the year in 32 steps, each as busy as it was
  const bins = Array(32).fill(0), till = Math.min(to, end);
  for (const t of times) bins[Math.min(31, Math.floor((t - from) / (till - from) * 32))]++;
  const most = Math.max(1, ...bins), groove = bins.map(n => n ? 0.25 + 0.75 * Math.sqrt(n / most) : 0);
  const band = BAND_OF[city] ?? 'room', step = 60 / bpm / 4, swing = BANDS[band].swing ?? (bpm < 104 ? 0.14 : 0);
  return { bpm, key, mode, kind, M, road, motif, cell, groove, band, step, level: MIX[band][4], busy: unit(Math.log10(commits) / 3.3), time: n => (n + (n % 2 ? swing : 0)) * step };
}

// The tune as it's played: a function to be asked for each step in turn. now, how things stand on that step:
//   key: another one each time a page is turned to · id: the page · there: seconds since it arrived (less than 0: on the way)
//   runs: the clock's running forward to it · done: how far, 0..1 · commits: how many it passes on this step
//   card: seconds since the last page's card came up (less than 0: it hasn't)
//   nth, of: which page it is, counted from the opening's 0, and which is the last
// Returns the notes that start there, { voice, part, midi, len (seconds), vel, pan }, and how far the sound is
// open (Hz): it's muffled by snow and at night.
export function playerOf(tune, { people, times }) {
  const { M, key, step, motif, cell, groove, road, busy } = tune, quiet = tune.kind === 'quiet', boom = tune.kind === 'boom', K = BANDS[tune.band], mix = MIX[tune.band], plucked = quiet && ['motor', 'tuba'].includes(K.play.bass); // (nothing drones through a quiet year)
  const midi = deg => key + M.steps[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7), rootAt = n => road[Math.floor(n / 16) % 4];
  const low = deg => { const m = midi(deg) - 12; return m < 38 ? m + 12 : m > 49 ? m - 12 : m; }; // (where a small speaker still has it)
  const mid = deg => { let m = midi(deg) + 12; while (m > 71) m -= 12; while (m < 55) m += 12; return m; };
  const inChord = (deg, root) => [0, 2, 4].includes(((deg - root) % 7 + 7) % 7);
  // (on the strong beats a note is the chord's; the nearest one, so the name keeps its shape)
  const settle = (deg, root) => [0, -1, 1, -2, 2].map(d => deg + d).find(d => inChord(d, root));
  const degOf = p => M.five[((p % 5) + 5) % 5] + 7 * Math.floor(p / 5);
  // The name is said four times over (twice, a long one), each time from another step, so a name of two
  // letters makes a line too. Where it rises the tune rises, whatever the chord makes of the notes
  const FROM = { 8: [0, 2, 1, -1], 16: [0, 1, 2, 0], 32: [0, 1] }[cell], name = []; let said = null, meant = null;
  for (const [i, from] of FROM.entries()) for (const m of motif) {
    const want = m.p + from, way = meant === null ? 0 : Math.sign(want - meant);
    name.push({ n: i * cell + m.at, len: m.len, want, way }); meant = want;
  }
  const sung = (m, root) => {
    let deg = degOf(m.want);
    if (m.n % 4 === 0 || m.len >= 4) {
      const all = [0, -1, 1, -2, 2, -3, 3, -4, 4].map(d => deg + d).filter(d => inChord(d, root));
      deg = (m.way && said !== null && all.find(d => Math.sign(d - said) === m.way)) || all[0];
    }
    return said = deg;
  };
  // what's to come: by step. What a page has set going stops when it's turned
  let coming = new Map(), page = null, seen = null;
  const DRUMS = ['kick', 'snare', 'hat', 'ride', 'crash', 'steam'];
  // In a boom year, who's in by now: the bass, then the hat, the kick and the snare as the months go by on
  // the way to the first page, then somebody more with each page, till it's fuller than any other year. (By
  // where it is, not by how long it's played: turned back it thins out, and the sound may come on anywhere)
  const ALL = 5, howMany = ({ nth, of, there, done }) => !nth ? 1 : nth === 1 ? (there >= 0 ? 4 : 1 + Math.floor(done * 3)) : 4 + Math.ceil(3 * (nth - 1) / (of - 2));
  let size = null;
  const put = (n, part, m, len, vel, pan = 0) => {
    if (quiet && DRUMS.includes(part)) return;
    const other = plucked && part === 'bass', note = { voice: other ? 'upright' : K.play[part] ?? part, part, midi: m, len: len * step, vel: vel * (other ? 0.9 : mix[PART[part] ?? 3]), pan };
    coming.has(n) ? coming.get(n).push(note) : coming.set(n, [note]);
  };
  const even = Math.max(1, times.length * step / 10); // (about how many commits pass on a step, in a year with no rushes)

  return (n, now) => {
    const { id, there } = now, turned = now.key !== page, s = n % 16, root = rootAt(n);
    if (turned) { page = now.key; seen = new Set(); coming = new Map(); }
    if (size === null || n % 8 === 0) size = boom ? howMany(now) : ALL;
    // (something a page does once, `when` seconds after it arrives, on the beat; not if that's long past, as
    // when the sound is only now turned on)
    const cue = (what, when, run) => { if (there >= when && n % 2 === 0 && !seen.has(what)) { seen.add(what); if (there < when + step * 2 + 0.4) run(); } };
    if (id === 'verdict' && now.card >= 0 && n % 4 === 0 && !seen.has('end')) { seen.add('end'); end(n); }
    if (!seen.has('end')) {
      const still = id === 'gap' && there > -0.8 && there < 2.6, dark = id === 'night' && there > -0.8, soft = id === 'opening' || still || dark, full = !soft && id !== 'verdict';
      // the chord, a bar at a time; the last one makes way for the end
      if (s === 0) for (const d of [0, 2, 4]) put(n, 'pad', midi(root + d) + (root + d > 6 ? 0 : 12), id === 'verdict' ? Math.min(16, Math.max(1, Math.ceil(-now.card / step / 4) * 4 - 1)) : 16, still ? 0.35 : 0.6, (d - 2) * 0.25);
      // the bass, once the year's under way
      if (full && quiet) { if (s === 0) put(n, 'bass', low(root), tune.band === 'chip' ? 3 : 12, 0.7); } // (a console's bass doesn't die away by itself)
      else if (full) { for (const [on, deg, len] of K.bass) if (s === on && (len > 2 || tune.band !== 'chip' || busy > 0.5)) put(n, 'bass', low(root + deg), len, s ? 0.7 : 0.9); }
      else if (dark && s === 0) put(n, 'bass', low(root), 12, 0.55);
      // the beat: some of it is the band's, the rest the year's own
      if (full) {
        const g = groove[n % 32];
        if (size >= 3 && K.kick.includes(s)) put(n, 'kick', 0, 1, s ? 0.7 : 0.85);
        if (size >= 4 && K.snare.includes(s)) put(n, 'snare', s % 8 === 4 ? 0 : 1, 1, (now.runs ? 0.4 : 0.55) * (s % 4 ? 0.7 : 1));
        if (size >= 2 && K.ride?.includes(s)) put(n, 'ride', 0, 1, s % 8 === 4 ? 0.6 : 0.4, 0.35);
        if (size >= 4 && K.steam && n % 32 === 30) put(n, 'steam', 0, 3, 0.5, -0.5);
        if (size >= 5 && K.comp.includes(s)) for (const d of [0, 2, 4]) put(n, 'comp', mid(root + d), tune.band === 'room' ? 10 : 1.6, now.runs ? 0.35 : 0.45, -0.25);
        if (size >= 2 && g) put(n, 'hat', 0, 1, 0.25 + g * 0.45, n % 2 ? 0.3 : -0.2);
        if (size >= 7 && s % 8 === 4) put(n, 'clap', 0, 1, 0.3, -0.15);
      } else if (dark && s % 8 === 4) put(n, 'hat', 0, 1, 0.22);
      // the chord broken up: more of it in a busier year, and on the longest streak it never misses one
      const streak = id === 'run' && there > -0.8, every = streak ? 1 : Math.max(K.arp || 4, busy > 0.75 ? 1 : 2);
      if (dark ? s % 4 === 2 : full && (K.arp && size >= 5 || streak) && n % every === 0 && (streak || groove[n % 32] > 0 || s % (quiet ? 8 : 4) === 0))
        put(n, 'arp', midi(root + [0, 2, 4, 7, 4, 2, 4, 7][Math.floor(n / every) % 8]) + 12, 1.5, dark ? 0.4 : streak ? 0.62 : 0.42, Math.floor(n / every) % 2 ? 0.45 : -0.45);
      // the name: said plainly as it opens, up high on the busiest day, lower while a page is being read, and
      // with a second voice once everybody's there. While the clock runs, the commits have it
      const m = still || now.runs || id === 'verdict' ? null : name.find(m => m.n === n % (cell * FROM.length));
      if (m) {
        const deg = sung(m, root), high = id === 'opening' || dark || id === 'day' || id === 'people' ? 12 : 0, at = midi(deg) + high;
        put(n, id === 'opening' || dark ? 'bell' : 'lead', at < 53 ? at + 12 : at > 86 ? at - 12 : at, m.len * 0.92, id === 'opening' ? 0.75 : high && !dark ? 0.8 : dark ? 0.55 : 0.5);
        if (id === 'people' && there > 0 || size >= 6 && full) put(n, 'soft', midi(settle(deg - 2, root)) + high, m.len * 0.9, id === 'people' ? 0.5 : 0.35, -0.4);
        if (size >= 7 && full && at + 12 <= 86) put(n, 'bell', at + 12, m.len * 0.92, 0.3, 0.4);
      }
      // each commit as the clock passes it, higher as the year goes on
      if (now.runs && now.commits) put(n, 'plink', midi(settle(Math.round(now.done * 9) + n % 3, root)) + 24, 1, 0.3 + 0.5 * Math.min(1, Math.sqrt(now.commits / even / 4)), ((n * 7) % 11 - 5) / 8);
      // and what a page does of its own
      if (id === 'day') cue('hit', 0, () => { put(n, 'crash', 0, 8, 0.7); put(n, 'kick', 0, 1, 1); for (const d of [0, 2, 4, 7]) put(n, 'soft', midi(root + d) + 12, Math.min(6, 16 - s), 0.6, (d - 3) / 6); });
      if (id === 'top') cue('hammer', 0, () => { for (const [i, vel] of [[0, 0.8], [3, 0.5], [4, 0.75], [8, 0.8], [11, 0.5], [12, 0.75]]) put(n + i, 'hammer', 76 + (i % 4 ? 5 : 0), 1, vel, 0.25); });
      if (id === 'gap') {
        cue('wind', -0.8, () => put(n, 'wind', 0, 3.6 / step, 0.5));
        cue('clock', 0, () => { for (let i = 0; i * 4 * step < 2.6; i++) put(n + i * 4, 'tick', i % 2 ? 84 : 88, 1, 0.4, i % 2 ? 0.3 : -0.3); });
        cue('back', 2.6, () => put(n, 'crash', 0, 6, 0.4));
      }
      if (id === 'night') cue('crickets', -0.4, () => { for (let i = 0; i < 5; i++) put(n + i * 8 + 2, 'cricket', 0, 3, 0.35, i % 2 ? 0.6 : -0.6); });
      if (id === 'record') cue('climb', 0, () => { for (let i = 0; i < 8; i++) put(n + i, 'plink', midi(settle(root + i, rootAt(n + i))) + 12, 1, 0.45 + i * 0.04, (i - 4) / 8); });
      if (id === 'once') cue('each', 0, () => { for (let i = 0; i < 6; i++) { const k = n + i * 4 + 2; put(k, 'plink', midi(settle(root + (i * 5) % 9, rootAt(k))) + 12, 1, 0.5, i % 2 ? 0.7 : -0.7); } });
      if (id === 'people') {
        // (one for each who walks in; of a crowd, as many as can be told apart. Then the cheer)
        cue('walk in', 0, () => { const room = Math.floor(2.4 / step), many = Math.min(people, room); for (let i = 0; i < many; i++) { const k = n + Math.floor(i * room / many); put(k, 'plink', midi(settle(i * 2 % 9, rootAt(k))) + 24, 1, 0.42, (i % 7 - 3) / 4); } });
        cue('cheer', 3.6, () => { for (const i of [0, 2, 4, 6, 7]) put(n + i, 'clap', 0, 1, 0.6); put(n, 'crash', 0, 6, 0.4); });
      }
    }
    const notes = coming.get(n) ?? [];
    coming.delete(n);
    return { notes, open: id === 'opening' ? 2600 : id === 'gap' && there > -0.8 && there < 2.6 ? 700 : id === 'night' && there > -0.8 ? 1500 : 9000 };
  };
  // the end: home, the name once more, slowly, and left to ring
  function end(n) {
    const slow = cell === 32 ? 1 : 2, fin = n + 18;
    for (const d of [0, 2, 4, 7]) put(n, 'pad', midi(d) + 12, 40, 0.7, (d - 3) / 8);
    put(n, 'bass', low(0), 14, 0.9); put(n, 'kick', 0, 1, 0.9); put(n, 'crash', 0, 10, 0.6);
    for (const m of motif.slice(0, -1)) if (m.at * slow < 16) put(n + m.at * slow, 'bell', midi(settle(degOf(m.p), 0)) + 12, 4, 0.7);
    for (const [i, d] of [0, 4, 7, 9].entries()) put(fin + i, 'bell', midi(d) + 12, 14, 0.7 - i * 0.08, (i - 1.5) / 4);
    put(fin, 'bass', low(0), 14, 0.7);
  }
}
