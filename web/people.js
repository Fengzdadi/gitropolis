// Who came when: everyone who made a commit, as a film of the city growing shows them. They gather on
// a lawn at the foot of the picture, a little figure each, walking in as they come to the place that's
// theirs, like a team lining up for its photo: one founder on a patch of lawn at first, rows of them
// by the end, the founders at the front and the year each row came down the side. The busiest are named
// as they come, on a sign over the building where they began. All of it in art pixels, like the city
// behind it.

const INK = '#14121c', PAPER = '#f2efe9', FLASH = '#f2c14e';
// The pixel font joins fl and fi into one shape that reads as an A ("Aask", "Ailes"). A canvas has no
// switch for that, but letters spaced at all, however little, are never joined.
export const UNJOINED = '0.01px';
// what a figure wears and looks like, when there's no avatar to give them a face (from the city's palette)
const SHIRTS = ['#2f6188', '#4d8db5', '#86bfd9', '#3d6b36', '#61944a', '#93bf62', '#7a2a35', '#c0413b', '#e8833a', '#f2c14e',
  '#6e6880', '#9c97a8', '#1f3d5a', '#24402a', '#4a4458', '#f2efe9'];
const SKINS = ['#f0c49a', '#f0c49a', '#d9926a', '#b8684e', '#8c4a3c'];
const HAIRS = ['#14121c', '#2b2737', '#5a2e2a', '#5a2e2a', '#6b6250', '#968a6e', '#e8833a', '#cdc8d2', '#f2c14e', '#c0413b'];
// the same person looks the same in every film (cut: how their hair is, one of eight ways, the cap
// three times as likely as the rest: a crowd wants the colour; specs: one in five wears glasses)
function lookOf(p) {
  if (p.look) return p.look;
  let h = 2166136261;
  for (const ch of p.name) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return p.look = { shirt: SHIRTS[h % SHIRTS.length], skin: SKINS[(h >>> 8) % SKINS.length], hair: HAIRS[(h >>> 16) % HAIRS.length],
    cut: [0, 1, 2, 3, 4, 5, 6, 7, 5, 5][(h >>> 20) % 10], specs: (h >>> 24) % 5 === 0 };
}

// the scan's people as a film has them, in the order they came: t is when, at the same along the timeline
// (0..1; someone there before its first commit is there from the start), n their commits, f the file they
// began at (-1: none), login their GitHub login: known from their email, or a likely one (the scan's
// pulledFrom), enough to put a face on a figure. A bot isn't one of them, and nobody is there twice:
// names with one login are one person, and so is a name without one that is somebody's login ("ann-h",
// from the days before she set her name). They came when the first of the names did, and go by the one
// with the most commits. ids: their places in the scan's list, one for each of the names.
export function crowdOf(data) {
  const span = Math.max(1, data.end - data.start), authors = data.authors || [], faces = data.faces || [];
  const all = (data.people || []).map(([t, n, f, who, login], i) => {
    const own = typeof who === 'number';
    return { name: own ? authors[who] : who, login: (own && faces[who]?.u) || login, t, at: Math.min(1, Math.max(0, (t - data.start) / span)), n, f, ids: [i] };
  }).filter(p => p.name && !/\[bot\]$/i.test(p.name));
  const logins = new Set(all.flatMap(p => p.login ? [p.login.toLowerCase()] : [])), one = new Map();
  return all.filter(p => {
    const name = p.name.toLowerCase(), key = p.login?.toLowerCase() ?? (logins.has(name) ? name : null);
    if (key === null) return true;
    const q = one.get(key);
    if (!q) { one.set(key, Object.assign(p, { most: p.n })); return true; }
    if (p.n > q.most) { q.name = p.name; q.most = p.n; }
    q.n += p.n; q.login ??= p.login; q.ids.push(...p.ids);
    if (q.f < 0) q.f = p.f;
    return false;
  });
}
// how many of a sorted list are at or before v
function upTo(list, v, of = x => x) {
  let lo = 0, hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (of(list[mid]) <= v) lo = mid + 1; else hi = mid; }
  return lo;
}
// The clock of a film of them. Told at the calendar's pace their coming is a rush and a wait: a project
// that took off last year has years of an empty lawn, then most of its people in the last second. So
// the telling shares its time out instead: most of it evenly among the people (each newcomer the same
// wait, those of one day too), some among the commits, and only the rest over the calendar. Gives
// everyone `on`, when in the telling (0..1) they come, and returns where the history has got to by then
// (0..1 of the calendar): it stands still while a day's crowd files in, and hurries through a quiet year.
const PACE = { day: 0.15, work: 0.25, folk: 0.6 };
export function paceOf(crowd, data) {
  const span = Math.max(1, data.end - data.start), work = (data.commits || []).map(c => (c[0] - data.start) / span).sort((x, y) => x - y);
  const day = work.length ? PACE.day : PACE.day + PACE.work;
  const told = (u, k) => day * u + (work.length && PACE.work * upTo(work, u) / work.length) + PACE.folk * k / (crowd.length || 1);
  crowd.forEach((p, i) => { p.on = told(p.at, i + 1); });
  return on => {
    if (on >= 1) return 1;
    let lo = 0, hi = 1;
    for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (told(mid, upTo(crowd, mid, p => p.at)) >= on) hi = mid; else lo = mid; }
    return hi;
  };
}
// how many of them have come by `on` of the telling (they're in order)
export const arrived = (crowd, on) => upTo(crowd, on, p => p.on);

// Who gets a name sign: those with the most commits, of the ones `ok` says have a building to stand it
// on. A sign stays up for `hold` of the telling, and no more than `room` are up at once: someone who
// came in a crowd of bigger names goes without.
export function namedOf(crowd, count, hold, ok, room = 3) {
  const out = [];
  for (const p of crowd.filter(ok).sort((x, y) => y.n - x.n).slice(0, count * 6)) {
    if (out.length >= count) break;
    if (out.filter(q => Math.abs(q.on - p.on) < hold).length < room) out.push(p);
  }
  return out.sort((x, y) => x.on - y.on);
}

// an avatar, as a canvas of px × px (null when it can't be had: no avatar, offline, or a host that
// won't let a canvas read it)
export function loadFace(src, px) {
  let url;
  try { url = new URL(src); } catch { return Promise.resolve(null); }
  url.searchParams.set('s', String(px)); // (GitHub's avatars come in any size asked for)
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = px;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, px, px);
      try { g.getImageData(0, 0, 1, 1); resolve(c); } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    setTimeout(() => resolve(null), 4000);
    img.src = url;
  });
}
// The avatars of those whose GitHub login the scan knows: the first to come (they stand at the front,
// the biggest) and the busiest (they're the ones named), up to `most`. A crowd of thousands doesn't
// ask GitHub for thousands of pictures; the rest get a face drawn for them.
// (A hundred at a time: asked for all at once, the last would still be waiting when loadFace gave up.)
export async function loadFaces(crowd, most = 600) {
  const want = [...new Set([...crowd.slice(0, most), ...[...crowd].sort((x, y) => y.n - x.n)])].filter(p => p.login).slice(0, most).filter(p => p.pix === undefined);
  for (let i = 0; i < want.length; i += 100) await Promise.all(want.slice(i, i + 100).map(async p => {
    p.pix = await loadFace(`https://avatars.githubusercontent.com/${encodeURIComponent(p.login)}`, 64);
    p.heads = null;
  }));
}

// someone's face, w × h art pixels at x, y: their avatar shrunk to it (its middle, when the face isn't
// square), or one drawn for them: hair cut one of eight ways, eyes with a light in them, a blush and a
// smile, as many of those as there's room for. mood: 0 as they stand, 1 pleased to be here (mouth
// open), 2 cheering (and eyes shut tight). Drawn straight onto g: a canvas kept for every head of
// every size in a crowd is thousands of them, enough to cost the page its graphics card.
function drawFace(g, p, x, y, w, h, mood = 0) {
  if (p.pix) {
    const sh = p.pix.height * Math.min(1, h / w);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(p.pix, 0, (p.pix.height - sh) / 2, p.pix.width, sh, x, y, w, h);
    return;
  }
  const { skin, hair, shirt, cut, specs } = lookOf(p);
  g.fillStyle = skin; g.fillRect(x, y, w, h);
  const u = Math.max(1, Math.round(w / 9)); // (a lock of hair, a cheek: the face's own pixel)
  if (w >= 3) {
    const t = w < 8 ? Math.max(1, Math.round(h * 0.28)) : cut === 6 ? Math.max(1, Math.round(h * 0.14)) : Math.max(2, Math.round(h * 0.28));
    const sides = to => { const sw = Math.max(1, Math.round(w * 0.12)), sh = Math.round(h * to) - t; g.fillRect(x, y + t, sw, sh); g.fillRect(x + w - sw, y + t, sw, sh); };
    g.fillStyle = cut === 5 && w >= 8 ? shirt : hair;
    g.fillRect(x, y, w, t);
    if (w >= 8) {
      if (cut === 0) sides(0.5);                                                               // short
      else if (cut === 1) { for (let c = 0; c < w; c += u * 2) g.fillRect(x + c, y + t, u, u); }   // a fringe
      else if (cut === 2) { g.fillRect(x, y + t, Math.round(w * 0.62), u); g.fillRect(x, y + t + u, Math.round(w * 0.3), u); } // swept across
      else if (cut === 3) sides(1);                                                            // long
      else if (cut === 4) { g.fillRect(x, y + t, w, u); sides(0.78); }                          // a bob
      else if (cut === 5) { g.fillStyle = 'rgba(20,18,28,.35)'; g.fillRect(x, y + t - Math.max(1, u >> 1), w, Math.max(1, u >> 1)); } // a cap, and its brim
      else if (cut === 7) { for (let c = u; c < w; c += u * 2) g.fillRect(x + c, y + t, u, u); sides(0.42); } // curls
      // (a light on it)
      if (w >= 14 && cut !== 6) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + Math.round(w * 0.56), y + Math.max(1, u >> 1), Math.round(w * 0.24), Math.max(1, u >> 1)); }
    }
  }
  if (w < 5) return;
  const e = Math.max(1, Math.round(w / 8)), eh = w >= 10 ? e + 1 : e, ey = y + Math.round(h * 0.5);
  const el = x + Math.round(w * 0.2), er = x + w - Math.round(w * 0.2) - e;
  if (specs && w >= 12) {
    g.fillStyle = '#4a4458';
    for (const ex of [el, er]) g.fillRect(ex - 1, ey - 1, e + 2, eh + 2);
    g.fillRect(el + e + 1, ey + (eh >> 1), er - el - e - 2, 1);
    g.fillStyle = '#e6eef2';
    for (const ex of [el, er]) g.fillRect(ex, ey, e, eh);
  }
  g.fillStyle = INK;
  for (const ex of [el, er]) {
    if (mood !== 2) { g.fillRect(ex, ey, e, eh); continue; }
    // shut, and smiling: an arch
    const a = Math.max(1, e >> 1);
    g.fillRect(ex - a, ey, e + a * 2, a); g.fillRect(ex - a, ey + a, a, a); g.fillRect(ex + e, ey + a, a, a);
  }
  if (e >= 2 && mood !== 2) { g.fillStyle = '#fff'; for (const ex of [el, er]) g.fillRect(ex, ey, e >> 1, e >> 1); }
  if (w >= 9) {
    const c = w >= 14 ? u + 1 : u;
    g.fillStyle = 'rgba(232,96,96,.5)';
    g.fillRect(el - (c >> 1), ey + eh + (w >= 14 ? 1 : 0), c, u); g.fillRect(er + e - c + (c >> 1), ey + eh + (w >= 14 ? 1 : 0), c, u);
  }
  if (w < 7) return;
  const k = Math.max(1, e >> 1), mw = Math.max(2, Math.round(w / 5)), mx = x + ((w - mw) >> 1), my = ey + eh + Math.max(1, Math.round(h * 0.1));
  const mh = mood ? Math.max(2, Math.round(h * 0.14)) : k;
  if (my + mh > y + h) return;
  if (mood) {
    g.fillStyle = '#7a2a35'; g.fillRect(mx, my, mw, mh);
    if (mh >= 3) { g.fillStyle = '#fff'; g.fillRect(mx, my, mw, 1); }
  } else {
    g.fillStyle = 'rgba(20,18,28,.75)'; g.fillRect(mx, my, mw, k);
    if (w >= 12) { g.fillRect(mx - k, my - k, k, k); g.fillRect(mx + mw, my - k, k, k); } // (its corners turned up)
  }
}
// (and as a picture of its own, for the few who get a name sign)
function faceOf(p, n) {
  p.heads ??= new Map();
  let c = p.heads.get(n);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = n;
    drawFace(c.getContext('2d'), p, 0, 0, n, n);
    p.heads.set(n, c);
  }
  return c;
}

// A figure with a head s art pixels across: most of it is head, on a small body, as a doll's or a
// cartoon's is. From 8 up it's inked round, like a building: a round-cornered head with a face on it,
// a body narrower than the head, two feet and (from 12) arms. Smaller, a head on a block; at one or
// two pixels, a dot of skin over a dot of shirt. (hd: the face's height; bw × bh: the body; w × h: all
// of it; cell: how far apart they stand; head, body: how far each reaches, up from the shoulders and
// down to the feet; show: how much of the body shows over the heads of the row in front)
function figure(s) {
  if (s >= 8) {
    const hd = Math.max(6, Math.round(s * 0.8)), bh = Math.max(3, Math.round(s * 0.36));
    let bw = Math.max(4, Math.round(s * 0.58));
    if ((s - bw) & 1) bw++; // (in the middle, to the pixel)
    return { s, hd, bw, bh, w: s + 2, h: hd + bh + 3, cell: s + 1, head: hd + 2, body: bh + 1, show: Math.max(1, Math.round(bh * 0.7)), inked: true };
  }
  // (too small for a face to be known by: less head, and more of the shirt showing, for a crowd's colours)
  if (s >= 3) { const hd = Math.max(2, Math.round(s * 0.6)), bh = Math.max(2, Math.round(s * 0.5)); return { s, hd, bh, w: s, h: hd + bh, cell: s + 1, head: hd, body: bh, show: Math.max(1, bh - 1) }; }
  return { s, hd: 0, bh: s, w: s, h: s + 1, cell: s + 1, head: 1, body: s, show: 1 };
}
// how round a head's corners are: how far in each row starts, from the top (and from the chin)
const roundOf = s => s >= 30 ? [4, 2, 1, 1] : s >= 18 ? [3, 2, 1] : s >= 11 ? [2, 1] : [1];
// (x: its left edge; foot: the row it stands on; lit: on their way in or just arrived, and edged in a
// bright colour, or all of that colour when it's too small to have an edge; pose: 0 standing, 1 saying
// hello (an arm up, pleased), 2 cheering (both arms up))
function drawFigure(g, p, f, x, foot, lit, pose = 0) {
  const top = foot - f.h, { shirt, skin } = lookOf(p);
  if (f.inked) {
    const W = f.s + 2, H = f.hd + 2, R = roundOf(f.s), edge = lit ? FLASH : INK;
    const bx = x + ((W - f.bw - 2) >> 1), by = top + H - 1;
    // the body: a shirt, and two shoes with a gap between them
    g.fillStyle = edge; g.fillRect(bx, by, f.bw + 2, f.bh + 1); g.fillRect(bx + 1, by + f.bh + 1, f.bw, 1);
    g.fillStyle = shirt; g.fillRect(bx + 1, by + 1, f.bw, f.bh);
    const ft = f.bh >= 6 ? 2 : 1, gap = f.bw & 1 ? 1 : 2, fw = (f.bw - gap) >> 1;
    g.fillStyle = '#2b2737'; g.fillRect(bx + 1, by + 1 + f.bh - ft, fw, ft); g.fillRect(bx + 1 + fw + gap, by + 1 + f.bh - ft, fw, ft);
    g.fillStyle = edge; g.fillRect(bx + 1 + fw, by + 1 + f.bh - ft, gap, ft);
    // the head: its outline, then the face inside it (kept inside by a clip, a row at a time)
    const o = k => R[k] ?? R[H - 1 - k] ?? 0;
    g.fillStyle = edge;
    g.fillRect(x, top + R.length, W, H - R.length * 2);
    R.forEach((r, k) => { g.fillRect(x + r, top + k, W - r * 2, 1); g.fillRect(x + r, top + H - 1 - k, W - r * 2, 1); });
    g.save();
    g.beginPath();
    for (let k = 1; k < H - 1; k++) { const i = Math.max(o(k) + 1, o(k - 1), o(k + 1)); g.rect(x + i, top + k, W - i * 2, 1); }
    g.clip();
    drawFace(g, p, x + 1, top + 1, f.s, f.hd, pose);
    g.restore();
    // arms, once there's room: down at the sides, or a hand held up at the corner of the face
    if (f.s >= 12) {
      const aw = Math.max(2, Math.round(f.s / 9)), al = Math.max(2, Math.round(f.bh * 0.6));
      for (const right of [false, true]) {
        if (pose === 2 || (pose === 1 && right)) {
          const ax = right ? x + W - aw - 1 : x + 1, ay = by - al;
          g.fillStyle = edge; g.fillRect(ax - 1, ay - 1, aw + 2, al + 2);
          g.fillStyle = shirt; g.fillRect(ax, ay + aw, aw, al - aw + 1);
          g.fillStyle = skin; g.fillRect(ax, ay, aw, aw);
        } else {
          const ax = right ? bx + f.bw + 2 : bx - aw, ay = by + 1;
          g.fillStyle = edge; g.fillRect(ax - (right ? 0 : 1), ay - 1, aw + 1, al + 2);
          g.fillStyle = shirt; g.fillRect(ax, ay, aw, al);
          g.fillStyle = skin; g.fillRect(ax, ay + al - Math.max(1, aw >> 1), aw, Math.max(1, aw >> 1));
        }
      }
    }
  } else if (f.hd) {
    const inset = f.s >= 6 ? 1 : 0;
    g.fillStyle = lit ? FLASH : shirt; g.fillRect(x + inset, top + f.hd, f.s - inset * 2, f.bh);
    if (lit) g.fillRect(x, top, f.s, f.hd); else drawFace(g, p, x, top, f.s, f.hd, pose);
  } else {
    g.fillStyle = lit ? FLASH : skin; g.fillRect(x, top, f.s, 1);
    g.fillStyle = lit ? FLASH : shirt; g.fillRect(x, top + 1, f.s, f.bh);
  }
}

// The gathering: a strip of lawn w art pixels wide along the foot of the picture, where everyone
// walks in to stand for the photo. Each has a place of their own, kept for the whole film, in the order
// they came: the first of them front and centre, each row filling from its middle outwards, the next
// row standing behind it. The rows shrink as they go back, as rows in a photo do, down to the size
// that lets everyone in: the founders stand tall enough to know by their faces while thousands fit
// behind them. Someone new walks in from the nearer side, bright until they've stood still a moment;
// the lawn reaches only as far up as the back row so far, and grows as rows are added; and down its
// left edge is the year the first of a row came, so the finished photo still says who came when.
// The strip is as tall as everyone will need at the end, up to maxH (a crowd too big even for that
// shows the first of it); maxS is the biggest a figure gets, across the shoulders.
const KERB = 4, MX = 2, HEAD = 3; // (HEAD: the lawn left over the back row's heads)
// "2014" in art pixels: 3 × 5 digits, a pixel apart (each of them several art pixels, where those are small)
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
const YEAR_W = 15, YEAR_H = 5;
// Rows for n people, front row first: figures s0 across at the front, each row behind smaller by q of
// what's left down to `end`; span: the width they have. Null when they'd need more than maxH (all:
// as many rows as fit, whoever is left out).
// A row: { f, n: how many stand in it, lift: how far up from the foot of the strip it stands, first }
function rowsOf(n, span, maxH, s0, end, q, all = false) {
  const rows = [];
  let held = 0, lift = 0, prev = null, run = 0, h = 0;
  for (let r = 0; held < n && r < 600; r++) {
    const f = figure(Math.max(end, Math.round(end + (s0 - end) * q ** r))), cols = Math.floor((span - f.w) / f.cell) + 1;
    if (cols < 2) return null;
    // (rows of one size stand half a step along from each other, heads between heads)
    run = prev?.s === f.s ? run + 1 : 0;
    if (prev) lift += prev.body + prev.head + f.show - f.body;
    const top = KERB + HEAD + lift + f.h;
    if (top > maxH) { if (all && rows.length) break; return null; }
    rows.push({ f, n: cols - (run & 1), lift, first: held });
    held += cols - (run & 1); h = Math.max(h, top); prev = f;
  }
  return { rows, h, held };
}
// The rows everyone stands in. `even` is the size that would let them all in were they all one size;
// the back rows give up some of it (down to 0.7 of it, and not their heads) so that the front can be
// bigger: of the ways that fit, the one where front × back is most, and its rows shrink slowest.
function standing(n, span, maxH, maxS) {
  let even = 0;
  for (let s = Math.max(1, maxS); s >= 1 && !even; s--) if (rowsOf(n, span, maxH, s, s, 1)) even = s;
  if (!even) return rowsOf(n, span, maxH, 1, 1, 1, true) ?? { rows: [], h: KERB + HEAD, held: 0 };
  let best = rowsOf(n, span, maxH, even, even, 1), most = even * even;
  for (let end = even; end >= Math.max(Math.min(3, even), Math.ceil(even * 0.7)); end--) {
    for (let s0 = maxS; s0 * end > most; s0--) {
      const plan = [0.85, 0.75, 0.65, 0.55].map(q => rowsOf(n, span, maxH, s0, end, q)).find(Boolean);
      if (plan) { best = plan; most = s0 * end; break; }
    }
  }
  return best;
}
// hail: those of them who wave as they stand (a Set), if any do.
export function gatheringOf(crowd, w, maxH, maxS, hail = null) {
  const dot = Math.max(1, Math.round(maxS / 15)); // (a digit's pixel: the years are about a third the height of the biggest figure)
  const left = MX + (YEAR_W + 2) * dot, span = w - left - MX; // (the years have the left edge to themselves)
  const plan = standing(crowd.length, span, maxH, maxS), h = Math.min(maxH, plan.h);
  // where each stands: x, the row's foot, the side they walk in from and how long the walk takes
  const slots = [], pace = w / 1.2; // (art pixels a second: half the lawn in 0.6 s)
  plan.rows.forEach(({ f, n, lift }, r) => {
    const x0 = left + ((span - ((n - 1) * f.cell + f.w)) >> 1), mid = n >> 1;
    for (let k = 0; k < n; k++) {
      const x = x0 + (mid + (k & 1 ? -((k + 1) >> 1) : k >> 1)) * f.cell, from = x + f.w / 2 < left + span / 2 ? left - f.w : w;
      slots.push({ f, r, x, foot: h - lift, from, walk: Math.min(1, Math.max(0.3, Math.abs(x - from) / pace)) });
    }
  });
  // the years down the left edge: a row's, when it's another year than the last one marked and there's
  // room under it
  const years = [];
  plan.rows.forEach(({ f, lift, first }) => {
    const p = crowd[first], y = Math.min(h - YEAR_H * dot - 1, h - lift - f.h + 1), last = years[years.length - 1];
    if (!p?.t) return;
    const year = String(new Date(p.t * 1000).getFullYear());
    if (!last || (year !== last.year && last.y - y >= (YEAR_H + 2) * dot)) years.push({ year, y, first });
  });
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  // the lawn: grass with a grain to it (and, drawn at whatever height it has reached, a stone kerb)
  const lawn = document.createElement('canvas');
  lawn.width = w; lawn.height = h;
  {
    const lg = lawn.getContext('2d');
    lg.fillStyle = '#61944a'; lg.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0;
      if (v % 13 === 0) { lg.fillStyle = v % 3 ? '#3d6b36' : '#93bf62'; lg.fillRect(x, y, 1, 1); }
    }
  }
  let seen = 0, clock = 0, rise = 0;
  const came = new Float64Array(crowd.length); // when each set off, by the film's clock
  return {
    canvas, w, h,
    // with the first n of them on it, dt seconds of film after the last look (0: everyone is in place);
    // cheer: how long since the photo was taken, in seconds (before it, less than 0). Someone who has
    // just walked in says hello for a moment; when the photo is taken a cheer goes along the rows from
    // the left, each of them jumping once, and they stay as they cheered.
    upTo(n, dt = 0, cheer = -1) {
      clock += dt;
      if (n < seen) seen = 0;
      for (; seen < n; seen++) came[seen] = dt > 0 ? clock : -Infinity;
      const shown = Math.min(n, slots.length), now = plan.rows[slots[Math.max(0, shown - 1)]?.r];
      // the lawn comes up to the back row, and makes room for the next when this one is three quarters
      // full (never jumping, once it's there)
      const back = dt && now ? plan.rows[slots[Math.max(0, Math.min(slots.length - 1, shown - 1 + (now.n >> 2)))].r] : now;
      const want = Math.min(h, back ? KERB + HEAD + back.lift + back.f.h : KERB + HEAD);
      rise = !dt || !rise || want < rise ? want : Math.min(want, rise + Math.max(0.5, (want - rise) * Math.min(1, dt * 5)));
      const top = h - Math.round(rise);
      g.clearRect(0, 0, w, h);
      g.drawImage(lawn, 0, top, w, h - top, 0, top, w, h - top);
      g.fillStyle = INK; g.fillRect(0, top, w, 1);
      g.fillStyle = '#e0d7b8'; g.fillRect(0, top + 1, w, KERB - 2);
      g.fillStyle = '#968a6e'; g.fillRect(0, top + KERB - 1, w, 1);
      for (const { year, y, first } of years) {
        if (first >= shown) break;
        [...year].forEach((d, k) => {
          for (let b = 0; b < 15; b++) if (DIGITS[d][b] === '1') {
            const px = MX + (k * 4 + b % 3) * dot, py = y + (b / 3 | 0) * dot;
            g.fillStyle = 'rgba(20,18,28,.45)'; g.fillRect(px + dot, py + dot, dot, dot);
            g.fillStyle = PAPER; g.fillRect(px, py, dot, dot);
          }
        });
      }
      // (from the back row forwards, so each row stands in front of the one behind; and nobody over the
      // years: those from the left come out from behind them)
      g.save(); g.beginPath(); g.rect(left, 0, w - left, h); g.clip();
      for (let i = shown - 1; i >= 0; i--) {
        const { f, x, foot, from, walk } = slots[i], age = clock - came[i];
        if (age >= walk) {
          const hop = cheer >= 0 ? (cheer - x / w * 0.5) / 0.3 : -1;
          drawFigure(g, crowd[i], f, x, foot - (hop > 0 && hop < 1 ? Math.round(Math.sin(hop * Math.PI) * Math.max(1, f.h * 0.2)) : 0),
            age < walk + 0.15, cheer >= 0 ? 2 : age < walk + 0.7 || hail?.has(crowd[i]) ? 1 : 0);
          continue;
        }
        // on their way in: slowing as they reach their place, a bounce in their step
        const k = 1 - (1 - age / walk) ** 2;
        drawFigure(g, crowd[i], f, Math.round(from + (x - from) * k), foot - (Math.floor(age * 10) & 1 ? Math.max(1, Math.round(f.h * 0.06)) : 0), true);
      }
      g.restore();
      return canvas;
    },
  };
}

// Where each of a few signs goes: over its spot when there's room, or else the least way up or aside (or, failing that, down) that
// keeps it inside the frame (W × H less m) and clear of the `reserved` boxes ({ x, y, w, h }, from their
// top-left) and of the signs before it. Never so far aside that its post would miss the spot. When there's
// no such place it goes over its spot all the same. signs: [{ x, y, w, h }], the spot and the sign's size;
// gives their boxes. post: how long a post is; edge: how wide a sign's border is.
export function placeSigns(signs, { W, H, m, post, edge, reserved = [] }) {
  const taken = [...reserved], clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  return signs.map(({ x, y, w, h }) => {
    const at = (dx, up) => ({ x: Math.round(clamp(x - w / 2 + dx, m, W - m - w)), y: Math.round(clamp(y - post - h - up, m, H - m - h)), w, h });
    // (what a sign takes up: its shadow too)
    const all = b => ({ x: b.x - edge, y: b.y - edge, w: w + edge * 3, h: h + edge * 3 });
    let best = null, least = Infinity;
    for (let up = -h * 4; up <= h * 8; up += h * 0.25) for (const k of [0, -0.5, 0.5, -1, 1]) {
      const dx = k * (w / 2 - edge * 2), cost = (up < 0 ? h * 8 - up : up) + Math.abs(dx) * 0.6;
      if (cost >= least) continue;
      const b = at(dx, up);
      if (!taken.some(t => hits(all(b), t))) { best = b; least = cost; }
    }
    best ??= at(0, 0);
    taken.push(all(best));
    return best;
  });
}

// Name signs, like a district's: paper with an ink edge, on a post down to the building the person
// began at, their face beside their name. signs: [{ p, x, y }], the spot each stands on, in g's own
// units (W, H, m, reserved: as placeSigns has them). art: how big an art pixel is. over: draws what else
// stands there (the districts' signs), in front of the posts, so none of them strikes through a name.
export function drawSigns(g, signs, { W, H, m, fs, font, art, reserved = [], over = () => {}, maxText = fs * 11 }) {
  const snap = v => Math.round(v / art) * art;
  const bw = Math.max(art, snap(fs * 0.16)), pad = snap(fs * 0.4), post = snap(fs * 0.9), side = snap(fs * 1.3);
  const type = () => { g.font = `600 ${fs}px ${font}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.letterSpacing = UNJOINED; };
  type();
  const sized = signs.map(({ p, x, y }) => {
    let name = p.name;
    if (g.measureText(name).width > maxText) {
      while (name.length > 1 && g.measureText(`${name}…`).width > maxText) name = name.slice(0, -1);
      name = `${name.trimEnd()}…`;
    }
    return { p, name, x, y, w: bw * 2 + pad * 3 + side + Math.ceil(g.measureText(name).width), h: bw * 2 + pad + side };
  });
  const boxes = placeSigns(sized, { W, H, m, post, edge: bw, reserved });
  // (every post before any sign: a post that passes behind another sign doesn't strike through its name)
  g.fillStyle = INK;
  sized.forEach(({ x, y, w, h }, k) => {
    const box = boxes[k];
    // the post, when the spot is in the picture and below the sign
    if (x >= 0 && x <= W && y <= H && y > box.y + h) g.fillRect(Math.round(Math.min(box.x + w - bw * 2, Math.max(box.x + bw, x - bw / 2))), box.y + h, bw, Math.round(y) - box.y - h);
  });
  over(); type();
  sized.forEach(({ p, name, w, h }, k) => {
    const box = boxes[k];
    g.fillStyle = INK;
    g.fillRect(box.x + bw, box.y + bw, w, h); // shadow
    g.fillRect(box.x, box.y, w, h);
    g.fillStyle = PAPER; g.fillRect(box.x + bw, box.y + bw, w - bw * 2, h - bw * 2);
    g.imageSmoothingEnabled = false;
    g.drawImage(faceOf(p, Math.round(side / art)), box.x + bw + pad / 2, box.y + bw + pad / 2, side, side);
    g.fillStyle = INK; g.fillText(name, box.x + bw + pad * 1.5 + side, box.y + h / 2 + fs * 0.06);
  });
}
