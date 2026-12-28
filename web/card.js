// Share cards: the finished city as a poster, sized for where it's going (a link preview, a square
// post, a story), with the repo's name, what kind of city it is, its history and where to see it.
// Or one person's part in it: their buildings lit in the city, their face, how many they built and where.
// The city is rendered off screen at art resolution and every art pixel becomes a 2×2 block, so the
// pixels survive a social network's JPEG recompression and stay crisp on phone screens.
import { canvasPNG } from './png.js';
import { fileName, wordsOf } from './year.js';
import { yearPost, personPost, cityPost, fits, toX } from './post.js';
import { nth } from './nth.js';
import { LANG, tr } from './words.js';
import { loadFace, loadFaces, gatheringOf, drawSigns, UNJOINED } from './people.js';

const INK = '#14121c', SOFT = '#4a4458', PAPER = '#f2efe9', ACCENT = '#c0413b', BAR_OFF = '#cdc8d2';
const FONT = "'Pixelify Sans', monospace";
export const FORMATS = {
  landscape: { W: 1200, H: 630, name: tr('landscape', '横版'), label: tr('link · X · LinkedIn', '链接 · X · LinkedIn') },
  square: { W: 1080, H: 1080, name: tr('square', '方形'), label: tr('square post', '帖子配图') },
  story: { W: 1080, H: 1920, name: tr('story', '竖版'), label: tr('story', '手机全屏') },
};
// sizes that aren't offered in the dialog: GitHub's repository social preview (2:1)
const EXTRA = { social: { W: 1280, H: 640 }, brand: { W: 1200, H: 630 } }; // and the site's own link preview
const M = 36, P = 22, BORDER = 4, SHADOW = 6;


// films are always full bleed, the date ticking in a corner; sized for video (1080p) and shrunk for GIFs
export const FILM = {
  landscape: { W: 1920, H: 1080, scale: 1.6, gif: 960 },
  square: { W: 1080, H: 1080, scale: 1.25, gif: 800 },
  story: { W: 1080, H: 1920, scale: 1.7, gif: 960 },
};
export const canFilmVideo = () => typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';
// the web fonts' stylesheet loads without blocking the page (index.html marks it done): wait for it,
// then for the pixel font itself (and its 2, 5 and 7, a face of their own: see index.html), but never more than a few seconds (offline, there's no font to wait for)
async function fontsReady() {
  const sheet = document.getElementById('webfonts'), t0 = performance.now();
  while (sheet && !sheet.dataset.done && performance.now() - t0 < 4000) await new Promise(r => setTimeout(r, 50));
  await Promise.race([Promise.all([document.fonts.load(`600 40px ${FONT}`, 'a57'), document.fonts.load(`400 20px ${FONT}`, 'a57')]), new Promise(r => setTimeout(r, 2500))]);
}

// a person's avatar is fetched large enough to shrink to any face on a card
const FACE_SRC = 256; // (the biggest face, a story's at 3×, is ~215 art pixels)
// (people: a film that shows who came when wants their faces too)
async function prepare(info, people) {
  await fontsReady();
  if (info.person && info.person.pix === undefined) info.person.pix = await loadFace(info.person.img, FACE_SRC);
  if (people && info.crowd) await loadFaces(info.crowd);
}
// the face as pixel art on the card's own grid: one pixel of it per art pixel, as fine as the city
// around it (shrunk from too few, a detailed avatar turns to mush)
function pixelFace(p, n) {
  p.sizes ??= new Map();
  if (!p.sizes.has(n)) {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(p.pix, 0, 0, n, n);
    p.sizes.set(n, c);
  }
  return p.sizes.get(n);
}

// Chinese, which the pixel font doesn't have: the reader's own font, drawn small enough that a character
// is a dozen or so pixels, each of them either ink or not, and blown up to size
const HAN = /[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]/;
const runsOf = txt => HAN.test(txt) ? txt.match(/[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]+|[^\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]+/g) : [txt];
const hanFont = (em, w) => `${w} ${em}px 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Noto Sans SC', 'WenQuanYi Micro Hei', sans-serif`;
const emOf = px => Math.round(px / Math.max(1, Math.floor(px / 15))); // (its size in its own pixels: under fifteen, strokes run together)
const hanWidth = (txt, px) => [...txt].length * px;
let hanTmp = null;
function drawHan(g, txt, x, y, px, w, color) {
  const em = emOf(px), chars = [...txt], c = hanTmp ??= document.createElement('canvas');
  c.width = chars.length * em; c.height = Math.ceil(em * 1.4);
  const t = c.getContext('2d', { willReadFrequently: true });
  t.font = hanFont(em, w > 400 ? 500 : 400); // (any bolder and strokes run together)
  t.textAlign = 'left'; t.textBaseline = 'alphabetic'; t.fillStyle = color;
  chars.forEach((ch, i) => t.fillText(ch, i * em, em));
  const img = t.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > (w > 400 ? 135 : 110) ? 255 : 0;
  t.putImageData(img, 0, 0);
  const k = px / em, smooth = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  g.drawImage(c, x, y - em * k, c.width * k, c.height * k);
  g.imageSmoothingEnabled = smooth;
}

// where the text goes on a W × H design (and so the bands the city keeps clear of), and how to paint it
function layout(g, format, info, { W, H, full, scale, people }) {
  const lead = info.lead ?? tr('built like ', '建得像 '); // what comes before the phrase
  const font = (px, w = 400) => { g.font = `${w} ${px}px ${FONT}`; g.letterSpacing = UNJOINED; };
  const width = (txt, px, w) => runsOf(txt).reduce((s, r) => s + (HAN.test(r) ? hanWidth(r, px, w) : (font(px, w), g.measureText(r).width)), 0);
  // largest size (down to a floor) at which a line fits
  const fit = (txt, px, max, w = 600, min = 14) => { while (px > min && width(txt, px, w) > max) px -= 1; return px; };
  // a line cut short with … where even at its floor it won't fit (an author's name can be any length)
  const short = (txt, px, max, w = 600) => {
    if (width(txt, px, w) <= max) return txt;
    while (txt.length > 1 && width(`${txt}…`, px, w) > max) txt = txt.slice(0, -1);
    return `${txt.trimEnd()}…`;
  };
  const wrap = (txt, px, max, lines) => {
    const out = []; let cur = '';
    // (Chinese breaks anywhere but before a mark that closes something)
    for (const word of txt.match(HAN) ? txt.match(/ ?(?:[^\s\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]+|[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef][，。：）、·]*)/g) : txt.split(/(?= )/)) {
      if (width(cur + word, px) <= max || !cur) cur += word; else { out.push(cur); cur = word.trimStart(); }
    }
    if (cur) out.push(cur);
    if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/\s*\S*$/, '') + '…'; }
    return out;
  };
  const panel = (x, y, w, h) => {
    g.fillStyle = INK; g.fillRect(x + SHADOW, y + SHADOW, w, h);
    g.fillRect(x, y, w, h);
    g.fillStyle = PAPER; g.fillRect(x + BORDER, y + BORDER, w - BORDER * 2, h - BORDER * 2);
  };
  const text = (txt, x, y, px, color = INK, w = 400, align = 'left') => {
    g.textBaseline = 'alphabetic';
    if (!HAN.test(txt)) { font(px, w); g.fillStyle = color; g.textAlign = align; g.fillText(txt, x, y); return; }
    g.textAlign = 'left';
    let at = align === 'center' ? x - width(txt, px, w) / 2 : align === 'right' ? x - width(txt, px, w) : x;
    for (const r of runsOf(txt)) {
      if (HAN.test(r)) drawHan(g, r, at, y, px, w, color); else { font(px, w); g.fillStyle = color; g.fillText(r, at, y); }
      at += width(r, px, w);
    }
  };
  if (info.annual) {
    const tools = { W, H, width, fit, short, wrap, panel, text, g };
    return info.page && info.page.id !== 'verdict' ? pageLayout(info.annual, info.page, format, tools) : yearLayout(info.annual, format, tools);
  }
  // the history as a strip of pixel bars, red where it was busiest
  const spark = (x, y, w, h, fs = 14) => {
    const n = Math.max(8, Math.floor(w / 6)), bars = info.activity(n), bw = w / n;
    bars.forEach((v, i) => {
      if (!v) return;
      const bh = Math.max(2, Math.round(v * h));
      g.fillStyle = v > 0.15 ? ACCENT : BAR_OFF;
      g.fillRect(Math.round(x + i * bw), y + h - bh, Math.max(2, Math.floor(bw) - 2), bh);
    });
    text(String(info.years[0]), x, y + h + fs + 4, fs, SOFT);
    if (info.years[1] !== info.years[0]) text(String(info.years[1]), x + w, y + h + fs + 4, fs, SOFT, 400, 'right');
  };
  const statLine = info.stats.map(([n, w]) => `${n.toLocaleString('en')} ${w}`);
  // a person's face, framed in ink: the pixel avatar, or their initial on grey
  const face = (x, y, s) => {
    const p = info.person;
    g.fillStyle = INK; g.fillRect(x - BORDER, y - BORDER, s + BORDER * 2, s + BORDER * 2);
    // (an art pixel is 2×2 of the output, whatever the card's scale)
    if (p.pix) { g.imageSmoothingEnabled = false; g.drawImage(pixelFace(p, Math.round(s * g.getTransform().a / 2)), x, y, s, s); return; }
    g.fillStyle = BAR_OFF; g.fillRect(x, y, s, s);
    text(p.initial, x + s / 2, y + s * 0.72, Math.round(s * 0.55), INK, 600, 'center');
  };

  // where the text goes, and so the band the city has to keep clear of
  let bands, paint;
  if (info.person) {
    // one person's part: who, how many of the city's buildings, in which repo, where in it
    const p = info.person, num = p.n.toLocaleString('en'), of = tr(`of ${p.of.toLocaleString('en')} buildings`, `/ ${p.of.toLocaleString('en')} 栋楼`), at = tr('in', '在');
    const repo = info.owner ? `${info.owner}/${info.repo}` : info.repo;
    const life = `${p.commits.toLocaleString('en')} ${tr(p.commits === 1 ? 'commit' : 'commits', '次提交')} · ${p.years[0]}${p.years[1] !== p.years[0] ? `–${p.years[1]}` : ''}`;
    if (full) {
      // their tag in one corner (face, name, how many, where), the address in the other; when the two
      // won't both fit along the foot (a long name or repo, a square card), the address sits on the tag
      const z = n => Math.round(n * (scale || (format === 'story' ? 1.7 : format === 'square' ? 1.25 : 1.6)));
      const l1 = `${p.verb} ${num} ${of}`, l2 = `${at} ${repo}`, room = W - M * 2 - P * 3;
      const np = fit(p.name, z(30), room * 0.6, 600, z(20)), lp = Math.min(fit(l1, z(18), room * 0.6, 400), fit(l2, z(18), room * 0.6, 400));
      const name = short(p.name, np, room * 0.6), where = short(l2, lp, room * 0.6, 400);
      const known = p.title && short(p.title, z(20), room * 0.6);
      const textW = Math.max(width(name, np, 600), known ? width(known, z(20), 600) : 0, width(l1, lp), width(where, lp)), textH = np + z(22) * (known ? 3 : 2);
      const fs = Math.max(z(56), Math.round(textH));
      const tagW = fs + P * 3 + textW, tagH = P * 2 + fs;
      const urlP = fit(info.url, z(16), W - M * 2 - z(14) * 2, 600, 11), url = short(info.url, urlP, W - M * 2 - z(14) * 2);
      const urlW = width(url, urlP, 600) + z(14) * 2, urlH = urlP + z(14) * 2;
      const stack = M + tagW + z(16) + urlW > W - M, foot = tagH + (stack ? urlH + z(12) : 0);
      // (the city, and their buildings in it, framed clear of the foot)
      bands = { top: 0, bottom: (M + foot + 12) / H, fill: format === 'story' ? 2.8 : 1.8 };
      paint = date => {
        if (date) {
          const dp = z(26), dw = width('0000-00', dp, 600) + z(14) * 2, dh = dp + z(14) * 2;
          panel(W - M - dw, M, dw, dh);
          text(date, W - M - z(14), M + z(14) + dp * 0.85, dp, INK, 600, 'right');
        }
        const x = M, y = H - M - tagH, tx = x + P * 2 + fs;
        panel(x, y, tagW, tagH);
        face(x + P, y + P, fs);
        const ty = y + P + (fs - textH) / 2;
        text(name, tx, ty + np * 0.9, np, INK, 600);
        if (known) text(known, tx, ty + np + z(20), z(20), ACCENT, 600);
        const tl = ty + np + z(known ? 42 : 20);
        text(l1, tx, tl, lp, SOFT);
        text(where, tx, tl + z(22), lp, SOFT);
        const ux = stack ? M : W - M - urlW, uy = stack ? y - z(12) - urlH : H - M - urlH;
        panel(ux, uy, urlW, urlH);
        text(url, ux + urlW - z(14), uy + urlH - z(14) - urlP * 0.15, urlP, INK, 600, 'right');
      };
    } else if (format === 'landscape') {
      const PW = 384, iw = PW - P * 2, fs = 96;
      bands = { left: (M + PW + 12) / W, right: 12 / W, top: 16 / H, bottom: 16 / H };
      paint = () => {
        panel(M, M, PW, H - M * 2);
        const x = M + P; let y = M + P + BORDER;
        face(x + BORDER, y, fs);
        y += fs + 14;
        const np = fit(p.name, 38, iw, 600, 24); y += np; text(short(p.name, np, iw), x, y, np, INK, 600);
        if (p.login) { y += 26; text(`@${p.login}`, x, y, 18, SOFT); }
        // what they're known for in this city, and what earned it
        if (p.title) { const tp = fit(p.title, 26, iw, 600, 16); y += 42; text(short(p.title, tp, iw), x, y, tp, ACCENT, 600); y += 4; for (const l of wrap(p.proof, 16, iw, 3)) { y += 22; text(l, x, y, 16, SOFT); } }
        y += p.title ? 42 : 46; text(p.verb, x, y, 20, SOFT);
        y += 62; text(num, x, y, 64, ACCENT, 600); text(` ${of}`, x + width(num, 64, 600), y, 20, SOFT);
        y += 34; text(at, x, y, 20, SOFT);
        const rp = fit(repo, 24, iw - width(`${at} `, 20));
        text(short(repo, rp, iw - width(`${at} `, 20)), x + width(`${at} `, 20), y, rp, INK, 600);
        let b = H - M - P - 4;
        const up = fit(info.url, 20, iw, 600, 11);
        text(short(info.url, up, iw), x, b, up, INK, 600);
        b -= 30; text(life, x, b, fit(life, 17, iw, 400, 11), SOFT);
        if (p.where) for (const l of wrap(p.where, 16, iw, 2).reverse()) { b -= 24; text(l, x, b, 16, SOFT); }
      };
    } else {
      const story = format === 'story', big = story ? 1.7 : 1.2, iw = W - M * 2 - P * 2, z = n => Math.round(n * big);
      const fs = z(84), np = fit(p.name, z(44), iw - fs - P, 600, z(24)), name = short(p.name, np, iw - fs - P);
      const tp = p.title && fit(p.title, z(28), iw, 600, z(16)), proof = p.title ? wrap(p.proof, z(17), iw, 2) : [];
      const topH = P * 2 + fs + BORDER * 2 + (p.title ? z(38) + proof.length * z(24) : 0);
      const where = p.where ? wrap(p.where, z(16), iw, story ? 2 : 1) : [];
      const botH = P * 2 + z(22) + z(76) + z(36) + where.length * z(24) + z(26) + z(40);
      bands = { top: (M + topH + 12) / H, bottom: (M + botH + 12) / H };
      paint = () => {
        panel(M, M, W - M * 2, topH);
        const x = M + P;
        face(x + BORDER, M + P + BORDER, fs);
        const tx = x + fs + P + BORDER * 2;
        text(name, tx, M + P + fs * 0.45 + np * 0.35, np, INK, 600);
        if (p.login) text(`@${p.login}`, tx, M + P + fs * 0.45 + np * 0.35 + z(30), z(18), SOFT);
        if (p.title) { let v = M + P + fs + BORDER * 2 + z(32); text(short(p.title, tp, iw), x, v, tp, ACCENT, 600); for (const l of proof) { v += z(24); text(l, x, v, z(17), SOFT); } }
        const by = H - M - botH;
        panel(M, by, W - M * 2, botH);
        let y = by + P + z(22); text(p.verb, x, y, z(20), SOFT);
        y += z(76); text(num, x, y, z(68), ACCENT, 600); text(` ${of}`, x + width(num, z(68), 600), y, z(22), SOFT);
        const rw = iw - width(`${at} `, z(20)), rp = fit(repo, z(26), rw);
        y += z(36); text(at, x, y, z(20), SOFT); text(short(repo, rp, rw), x + width(`${at} `, z(20)), y, rp, INK, 600);
        for (const l of where) { y += z(24); text(l, x, y, z(16), SOFT); }
        y += z(26); text(life, x, y, z(16), SOFT);
        const up = fit(info.url, z(24), iw, 600, 11);
        y += z(40); text(short(info.url, up, iw), x, y, up, INK, 600);
      };
    }
  } else if (full) {
    // full bleed: the city is the picture, with a small name tag in one corner and the address in the other
    // (or on the tag, when the two won't both fit along the foot)
    const z = n => Math.round(n * (scale || (format === 'story' ? 1.7 : format === 'square' ? 1.25 : format === 'social' || format === 'brand' ? 1.6 : 1)));
    const whole = info.owner ? `${info.owner}/${info.repo}` : info.repo;
    const np = fit(whole, z(30), W * 0.6), name = short(whole, np, W * 0.6);
    const tagW = Math.max(width(name, np, 600), width(`${lead}${info.phrase}`, z(20), 600)) + P * 2;
    const tagH = P * 2 + np + z(30), urlP = fit(info.url, z(16), W - M * 2 - z(14) * 2, 600, 11), url = short(info.url, urlP, W - M * 2 - z(14) * 2);
    const urlW = width(url, urlP, 600) + z(14) * 2, urlH = urlP + z(14) * 2, stack = M + tagW + z(16) + urlW > W - M;
    bands = { top: 0, bottom: 0, fill: format === 'story' ? 2.8 : 1.8 }; // how far past 'fits' it may zoom
    const dp = z(26), dw = width('0000-00', dp, 600) + z(14) * 2, dh = dp + z(14) * 2;
    // A film of who joined (people): the foot of the picture is the lawn they gather on, a strip
    // right across it. So the tag and the address move up to the top corner, the city is framed clear
    // of the strip, and how many have come so far is counted under the date. (art: one art pixel, in
    // the design's units.)
    const crowd = people ? info.crowd : null, art = 2 / g.getTransform().a;
    const gather = crowd && gatheringOf(crowd, Math.round(W / art), Math.round(H * (format === 'story' ? 0.2 : 0.24) / art), Math.max(1, Math.floor(z(46) / art)));
    const footH = crowd ? gather.h * art : 0;
    if (crowd) bands.bottom = footH / H;
    const x = M, y = crowd ? M : H - M - tagH;
    const ux = crowd || stack ? M : W - M - urlW, uy = crowd ? y + tagH + z(12) : stack ? y - z(12) - urlH : H - M - urlH;
    // (a line of text in runs of its own size and colour, from cx along the baseline by)
    const runs = (list, cx, by) => { for (const [t, px, color, w] of list) { text(t, cx, by, px, color, w); cx += width(t, px, w); } };
    const runsW = list => list.reduce((s, [t, px, , w]) => s + width(t, px, w), 0);
    const count = n => [[n.toLocaleString('en'), z(40), ACCENT, 600], [tr(n === 1 ? ' person' : ' people', ' 人'), z(18), SOFT, 400]];
    const cw = crowd && runsW(count(crowd.length)) + z(14) * 2, ch = z(40) + z(14) * 2 - z(6), cy = M + dh + z(12);
    // and the film's last look, everyone there: the number big, between the top corners where it
    // fits there and under them where it doesn't
    const sum = crowd && [[crowd.length.toLocaleString('en'), z(64), ACCENT, 600], [tr(' people', ' 人'), z(32), INK, 600]];
    const years = info.years[1] !== info.years[0] ? `${info.years[0]}–${info.years[1]}` : String(info.years[0]);
    const lw = crowd && runsW(sum) + P * 2 + z(32), lh = P * 2 + z(20) + z(64) + z(30), lx = Math.round((W - lw) / 2);
    const ly = lx > M + Math.max(tagW, urlW) + z(16) && lx + lw < W - M - dw - z(16) ? M : Math.max(uy + urlH, M + dh) + z(16);
    const boxes = [{ x: W - M - dw, y: M, w: dw, h: dh }, { x, y, w: tagW, h: tagH }, { x: ux, y: uy, w: urlW, h: urlH }, ...(crowd ? [{ x: W - M - cw, y: cy, w: cw, h: ch }] : [])];
    // (now: this frame of such a film. n: how many have come; dt: the seconds since the last frame;
    // signs: [{ p, x, y }], who is being named, each sign's spot a share of the frame; last: the last
    // look; cheer: the seconds since the photo was taken; flash: how bright the camera's flash is, 0..1)
    paint = (date, now) => {
      if (crowd && now) { g.imageSmoothingEnabled = false; g.drawImage(gather.upTo(now.n, now.dt, now.cheer), 0, H - gather.tall * art, W, gather.tall * art); }
      if (date) { // films: the date ticks along in the top corner
        panel(W - M - dw, M, dw, dh);
        text(date, W - M - z(14), M + z(14) + dp * 0.85, dp, INK, 600, 'right');
      }
      if (crowd && now?.last) {
        panel(lx, ly, lw, lh);
        text(tr('built by', '建造者'), W / 2, ly + P + z(18), z(20), SOFT, 400, 'center');
        runs(sum, lx + (lw - runsW(sum)) / 2, ly + P + z(20) + z(54));
        text(years, W / 2, ly + P + z(20) + z(64) + z(22), z(20), SOFT, 400, 'center');
      } else if (crowd && now) {
        panel(W - M - cw, cy, cw, ch);
        runs(count(now.n), W - M - z(14) - runsW(count(now.n)), cy + z(14) + z(31));
      }
      panel(x, y, tagW, tagH);
      text(name, x + P, y + P + np * 0.9, np, INK, 600);
      text(lead, x + P, y + P + np + z(24), z(18), SOFT);
      text(info.phrase, x + P + width(lead, z(18)), y + P + np + z(24), z(20), ACCENT, 600);
      panel(ux, uy, urlW, urlH);
      text(url, ux + urlW - z(14), uy + urlH - z(14) - urlP * 0.15, urlP, INK, 600, 'right');
      // the busiest of them are named as they come, on a sign over the building they began at
      if (crowd && now?.signs.length && !now.last) {
        drawSigns(g, now.signs.map(s => ({ p: s.p, x: s.x * W, y: s.y * H })), { W, H: H - footH, m: M / 2, fs: z(15), font: FONT, art,
          reserved: boxes.map(b => ({ x: b.x - 8, y: b.y - 8, w: b.w + SHADOW + 16, h: b.h + SHADOW + 16 })) });
      }
      if (now?.flash) { g.globalAlpha = now.flash; g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    };
  } else if (format === 'landscape') {
    const PW = 384, iw = PW - P * 2;
    bands = { left: (M + PW + 12) / W, right: 12 / W, top: 16 / H, bottom: 16 / H };
    paint = () => {
      panel(M, M, PW, H - M * 2);
      const x = M + P; let y = M + P + 18;
      if (info.owner) { text(`${info.owner} /`, x, y, 20, SOFT); y += 10; }
      const rp = fit(info.repo, 58, iw); y += rp; text(info.repo, x, y, rp, INK, 600);
      y += 40; text(lead.trim(), x, y, 20, SOFT);
      const pp = fit(info.phrase, 40, iw); y += pp + 8; text(info.phrase, x, y, pp, ACCENT, 600);
      y += 10;
      y += 6;
      for (const r of info.reasons.slice(0, 2)) for (const l of wrap(r, 17, iw, 2)) { y += 24; text(l, x, y, 17, SOFT); }
      // bottom up: the address, the numbers, the history
      let b = H - M - P - 4;
      text(info.url, x, b, fit(info.url, 24, iw), INK, 600);
      b -= 34;
      const two = [statLine.slice(0, 2).join(' · '), statLine.slice(2).join(' · ')].filter(Boolean);
      for (let i = two.length - 1; i >= 0; i--) { text(two[i], x, b, fit(two[i], 17, iw, 400, 11), SOFT); b -= 24; }
      spark(x, b - 82, iw, 56);
    };
  } else {
    // square and story: a title panel on top, the history and numbers below; a story has the room
    // for bigger type and the numbers as a row of big figures
    const story = format === 'story', big = story ? 1.7 : 1.2, iw = W - M * 2 - P * 2, z = n => Math.round(n * big);
    const rp = fit(info.repo, z(56), iw), reasons = info.reasons.slice(0, story ? 2 : 1).map(r => wrap(r, z(17), iw, 1)[0]);
    const topH = P * 2 + (info.owner ? z(26) : 0) + rp + z(16) + z(30) + reasons.length * z(26) + z(6);
    const sparkH = z(52), figH = story ? z(44) + z(24) + z(20) : 0;
    const botH = P * 2 + sparkH + z(24) + figH + z(36);
    const topW = story ? W - M * 2 : Math.min(W - M * 2, Math.max(width(info.repo, rp, 600), width(`${lead}${info.phrase}`, z(28), 600), ...reasons.map(r => width(r, z(17)))) + P * 2 + 8);
    bands = { top: (M + topH + 12) / H, bottom: (M + botH + 12) / H };
    paint = () => {
      panel(M, M, topW, topH);
      const x = M + P; let y = M + P;
      if (info.owner) { y += z(20); text(`${info.owner} /`, x, y, z(20), SOFT); y += z(6); }
      y += rp; text(info.repo, x, y, rp, INK, 600);
      y += z(16) + z(28);
      text(lead, x, y, z(24), SOFT);
      text(info.phrase, x + width(lead, z(24)), y, z(28), ACCENT, 600);
      for (const r of reasons) { y += z(26); text(r, x, y, z(17), SOFT); }
      const by = H - M - botH;
      panel(M, by, W - M * 2, botH);
      spark(x, by + P, iw, sparkH, z(13));
      let row = by + P + sparkH + z(24);
      if (story) { // the numbers, big
        const col = iw / info.stats.length;
        info.stats.forEach(([n, w], i) => {
          const cx = x + col * i;
          text(n.toLocaleString('en'), cx, row + z(44), fit(n.toLocaleString('en'), z(40), col - 12), INK, 600);
          text(w, cx, row + z(44) + z(24), z(17), SOFT);
        });
        row += figH;
      }
      row += z(30);
      const url = fit(info.url, z(26), story ? iw : iw * 0.55);
      text(info.url, story ? x : x + iw, row, url, INK, 600, story ? 'left' : 'right');
      if (!story) {
        const stats = statLine.join(' · ');
        text(stats, x, row, fit(stats, z(17), iw - width(info.url, url, 600) - 24, 400, 10), SOFT);
      }
    };
  }

  return { bands, paint };
}

// A year in review: the year, big, what kind of year it was and why, its twelve months as pixel bars
// (the busiest in red) and what it came to. y: year.js's yearOf, with owner, repo, url, and whether the
// year's new buildings are the ones lit in the picture (lit)
function yearLayout(y, format, { W, H, width, fit, short, wrap, panel, text, g }) {
  const n = v => v.toLocaleString('en'), word = (v, one, more) => v === 1 ? one : more, zh = y.lang === 'zh';
  const nums = zh ? [
    [n(y.commits) + (y.part ? '+' : ''), '次提交'],
    ...(y.people ? [[n(y.people), `人${y.newcomers && !y.founded ? `，${n(y.newcomers)} 位新人` : ''}`]] : []),
    [n(y.built), `栋新楼${y.lit ? '，亮着' : ''}`, y.lit],
    [n(y.torn), '栋拆了'],
  ] : [
    [n(y.commits) + (y.part ? '+' : ''), word(y.commits, 'commit', 'commits')],
    // (everyone's new in the first year; a city only bots work on has no people to count)
    ...(y.people ? [[n(y.people), `${word(y.people, 'person', 'people')}${y.newcomers && !y.founded ? `, ${n(y.newcomers)} new` : ''}`]] : []),
    [n(y.built), `went up${y.lit ? ', lit' : ''}`, y.lit],
    [n(y.torn), 'came down'],
  ];
  const file = y.busiest && fileName(y.busiest.path), busy = y.busiest && ` · ${n(y.busiest.commits)} ${zh ? '次提交' : word(y.busiest.commits, 'commit', 'commits')}`;
  const months = (x, top, w, h, fs) => {
    const max = Math.max(...y.months), bw = w / 12, gap = Math.max(4, Math.round(bw * 0.2));
    y.months.forEach((v, i) => {
      const bh = v ? Math.max(4, Math.round(v / max * h)) : 2, bx = Math.round(x + i * bw + gap / 2);
      g.fillStyle = v === max ? ACCENT : v ? SOFT : BAR_OFF;
      g.fillRect(bx, top + h - bh, Math.round(bw - gap), bh);
      text(zh ? String(i + 1) : 'JFMAMJJASOND'[i], bx + Math.round(bw - gap) / 2, top + h + fs + 3, fs, v === max ? ACCENT : SOFT, v === max ? 600 : 400, 'center');
    });
  };
  const busiest = (x, base, px, max) => {
    if (!busy) return;
    const lead = zh ? '最忙：' : 'busiest: ', room = max - width(lead, px) - width(busy, px);
    text(lead, x, base, px, SOFT);
    const f = short(file, px, room);
    text(f, x + width(lead, px), base, px, INK, 600);
    text(busy, x + width(lead, px) + width(f, px, 600), base, px, SOFT);
  };
  const whole = y.owner ? `${y.owner}/${y.repo}` : y.repo;
  // (a year with a name of its own goes by that, with what kind of year it was under it)
  const { name, proof, title, reason } = wordsOf(y, y.lang), called = name ?? title, said = name ? [...(proof ? proof.split(' · ') : []), `${title}${zh ? '：' : ': '}${reason}`] : [reason];
  if (format === 'landscape') {
    const PW = 384, iw = PW - P * 2, x = M + P;
    if (said.length > 2) said[2] = title; // (with two facts there's no room for why: the months need it)
    return { bands: { left: (M + PW + 12) / W, right: 12 / W, top: 16 / H, bottom: 16 / H }, paint() {
      panel(M, M, PW, H - M * 2);
      const rp = fit(whole, 26, iw); let v = M + P + 22;
      text(short(whole, rp, iw), x, v, rp, INK, 600);
      v += 92; text(String(y.year), x - 4, v, 110, ACCENT, 600);
      v += 40; text(called, x, v, fit(called, 32, iw), INK, 600);
      for (const s of said) { v += 4; for (const l of wrap(s, 17, iw, 2)) { v += 22; text(l, x, v, 17, SOFT); } }
      // bottom up: the address, the busiest file, the numbers two by two, the months
      let b = H - M - P - 4;
      const up = fit(y.url, 20, iw, 600, 11);
      text(short(y.url, up, iw), x, b, up, INK, 600);
      b -= 32; busiest(x, b, 16, iw);
      b -= 28;
      const rows = Math.ceil(nums.length / 2);
      nums.forEach(([a, w, red], i) => {
        const cx = x + (i % 2) * (iw / 2), cy = b - (rows - 1 - (i >> 1)) * 54;
        text(a, cx, cy - 18, 30, red ? ACCENT : INK, 600); text(w, cx, cy, fit(w, 16, iw / 2 - 8, 400, 11), SOFT);
      });
      b -= rows * 54 + 18;
      const mh = Math.min(110, b - 6 - v - 40); // (what's left between them, for the months)
      months(x, b - 6 - mh, iw, mh, 13);
    } };
  }
  // square and story: the year on top, what it came to below
  const story = format === 'story', z = v => Math.round(v * (story ? 1.7 : 1.2)), iw = W - M * 2 - P * 2, x = M + P;
  const rp = fit(whole, z(26), iw), yp = z(story ? 120 : 84), beside = !story;
  const topH = P * 2 + rp + z(10) + yp * 0.8 + (beside ? z(8) : z(38) + z(28)) + z(6) + (said.length - 1) * z(24);
  const botH = P * 2 + z(52) + z(20) + z(66) + z(30) + z(32);
  return { bands: { top: (M + topH + 12) / H, bottom: (M + botH + 12) / H }, paint() {
    panel(M, M, W - M * 2, topH);
    let v = M + P + rp;
    text(short(whole, rp, iw), x, v, rp, INK, 600);
    v += z(10) + yp * 0.8; text(String(y.year), x - 4, v, yp, ACCENT, 600);
    // (a square has no height to spare: what kind of year goes beside the year)
    const tx = beside ? x + width(String(y.year), yp, 600) + z(18) : x, tw = iw - (tx - x);
    if (beside) v -= z(28); else v += z(38);
    text(called, tx, v, fit(called, z(32), tw), INK, 600);
    for (const s of said) { v += z(25); const px = fit(s, z(18), tw, 400, z(13)); text(short(s, px, tw, 400), tx, v, px, SOFT); }
    const by = H - M - botH;
    panel(M, by, W - M * 2, botH);
    months(x, by + P, iw, z(52), z(13));
    let r = by + P + z(52) + z(20) + z(66);
    nums.forEach(([a, w, red], i) => {
      const col = iw / nums.length, cx = x + col * i;
      text(a, cx, r - z(22), fit(a, z(36), col - 12), red ? ACCENT : INK, 600); text(w, cx, r, fit(w, z(17), col - 12, 400, 11), SOFT);
    });
    r += z(30); busiest(x, r, z(16), iw);
    const up = fit(y.url, z(22), iw, 600, 11);
    r += z(30); text(short(y.url, up, iw), x, r, up, INK, 600);
  } };
}

// The year as a calendar, a square a day and a column a week (Mondays at the top): the more commits the
// darker, and the stretch a page is about (its days) in red, or in the colour of ice when it's that nobody
// came. c: how far apart the squares are (see weeks); shown: how much of that stretch is marked yet, 0..1.
export const weeks = w => Math.max(3, Math.floor(w / 54)), daysTall = c => 7 * c - Math.max(1, Math.round(c / 7));
export function drawDays(g, year, page, x, y, c, shown = 1) {
  const DAY = 86400, gap = Math.max(1, Math.round(c / 7)), n = Math.round((year.to - year.from) / DAY), first = (new Date(year.from * 1000).getUTCDay() + 6) % 7;
  const made = year.perDay ??= year.times.reduce((d, t) => { d[Math.floor((t - year.from) / DAY)]++; return d; }, new Array(n).fill(0));
  // (dark is what one day in ten is: a single wild one would leave the rest all alike)
  const some = made.filter(Boolean).sort((a, b) => a - b), many = Math.max(2, some[Math.floor(some.length * 0.9)] ?? 2);
  const [a, b] = page.days.map(t => (t - year.from) / DAY), till = a + Math.ceil((b - a) * shown), told = (year.end - year.from) / DAY, began = Math.floor((year.began - year.from) / DAY);
  for (let d = 0; d < n; d++) {
    const at = d + first, on = d >= a && d < till, k = made[d];
    g.fillStyle = on ? page.id === 'gap' ? '#86bfd9' : ACCENT : d > told || d < began ? '#e3ded6' : !k ? BAR_OFF : k >= many ? INK : k >= many / 2 ? SOFT : k >= many / 5 ? '#6e6880' : '#9c97a8';
    g.fillRect(x + Math.floor(at / 7) * c, y + at % 7 * c, c - gap, c - gap);
  }
  // (one day alone is easily missed: a frame round it)
  if (b - a === 1 && shown > 0) { const at = a + first; g.fillStyle = ACCENT; g.fillRect(x + Math.floor(at / 7) * c - gap * 2, y + at % 7 * c - gap * 2, c + gap * 3, c + gap * 3); }
}

// What someone on the lawn did here, a line or two of it: how much, and where they began
export function didHere(p) {
  const n = p.n.toLocaleString('en'), file = p.began && fileName(p.began.p), t = p.title;
  const count = tr(`${n} commit${p.n === 1 ? '' : 's'} in all`, `一共 ${n} 次提交`);
  if (t) return [tr(t.en, t.zh), tr(t.proof.en, t.proof.zh), ...(t.counted ? [] : [count])];
  const came = p.place && tr(`the ${nth(p.place)} to come`, `第 ${p.place.toLocaleString('en')} 位来的`), from = file && tr(`began at ${file}`, `从 ${file} 开始`);
  return [[came, from].filter(Boolean).join(tr(', ', '，')), count].filter(Boolean);
}

// One page of the year (year.js's pagesOf): what it's about, big, on a panel in the top corner, and the
// city as it was then. The page on the people has them all on a lawn along the foot of the picture, the
// year's newcomers waving (gather: their lawn, footH: how much of the design's height it takes).
function pageLayout(y, page, format, { W, H, width, fit, short, wrap, panel, text, g }) {
  const wide = format === 'landscape', big = wide ? 1 : format === 'story' ? 1.7 : 1.25, z = v => Math.round(v * big);
  const PW = wide ? 430 : W - M * 2, iw = PW - P * 2, x = M + P;
  const whole = y.owner ? `${y.owner}/${y.repo}` : y.repo, art = 2 / g.getTransform().a;
  const bp = fit(page.big, z(76), iw, 600, z(26)), title = short(page.big, bp, iw);
  const lines = page.lines.map(l => wrap(l, z(21), iw, 3));
  const head = `${whole} · ${y.year}`, hp = fit(head, z(18), iw, 600, 11), up = fit(y.url, z(16), iw, 400, 11);
  const c = weeks(iw), cal = page.days ? daysTall(c) + z(16) : 0;
  const ph = P * 2 + hp + z(34) + bp + z(4) + lines.reduce((s, l) => s + l.length * z(26) + z(6), 0) + cal + z(12) + up + 4;
  let gather = null, footH = 0;
  if (page.id === 'people') {
    const fresh = y.newcomers && !y.founded ? new Set(y.folk.filter(p => p.t >= y.from && p.t < y.to)) : null;
    gather = gatheringOf(y.folk, Math.round(W / art), Math.round((H - M - ph) * (wide ? 0.82 : 0.5) / art), Math.floor(z(84) / art), fresh);
    footH = gather.h * art;
  }
  return { gather, footH,
    // someone on the lawn, by name: a sign on a post over their head (or under their feet, where the panel's in the way)
    meet(i) {
      const p = y.folk[i], at = gather.head(i), up = H - gather.tall * art, cx = at.x * art, top = up + at.y * art, s = v => z(v * (wide ? 1 : 0.86));
      const lines = [p.name, ...didHere(p)].flatMap((t, k) => (k ? wrap(t, s(17), iw, 3) : [short(t, s(21), iw, 600)]).map(l => [l, s(k ? 17 : 21), k ? 400 : 600, !k ? INK : k === 1 && p.title ? ACCENT : SOFT]));
      const w = Math.ceil(Math.max(...lines.map(([t, px, b]) => width(t, px, b)))) + s(12) * 2, h = lines.reduce((n, l) => n + l[1] * 1.3, 0) + s(9) * 2, post = s(12);
      const x = Math.max(M, Math.min(W - M - w, cx - w / 2)), over = top - post - h, under = over < M + ph + SHADOW * 2 && x < M + PW + SHADOW, v0 = under ? up + at.foot * art + post : over;
      g.fillStyle = INK; g.fillRect(Math.round(cx - 2), under ? v0 - post : v0 + h, 4, post);
      panel(x, v0, w, h);
      let v = v0 + s(9);
      lines.forEach(([t, px, b, color]) => { v += px * 1.3; text(t, x + s(12), v - px * 0.34, px, color, b); });
    },
    // (the city goes round the panel, and has all the rest of the picture)
    bands: wide ? { left: 14 / W, right: 14 / W, top: 14 / H, bottom: (footH + 14) / H, corner: { x: (M + PW + SHADOW + 10) / W, y: (M + ph + SHADOW + 10) / H } } : { top: (M + ph + 12) / H, bottom: (footH + 16) / H },
    paint() {
      panel(M, M, PW, ph);
      let v = M + P + hp * 0.85;
      text(short(head, hp, iw), x, v, hp, INK, 600);
      v += z(34); text(page.kicker, x, v, z(20), SOFT);
      v += bp + z(4) - bp * 0.12; text(title, x - 2, v, bp, ACCENT, 600);
      v += bp * 0.12 + z(4);
      for (const l of lines) { v += z(6); for (const t of l) { v += z(26); text(t, x, v - z(6), z(21), INK); } }
      if (cal) drawDays(g, y, page, x, v + z(12), c);
      text(short(y.url, up, iw, 400), x, M + ph - P, up, SOFT);
    } };
}

// info: { owner, repo, phrase, reasons[], stats: [[n, word]…], years: [a, b], activity(n) → 0..1 bars, url }
// capture(artW, artH, bands) → ImageData of the grown city framed inside the bands (fractions of the frame)
export async function drawCard(format, info, capture, { k = 2, full = false } = {}) {
  const { W, H } = FORMATS[format] || EXTRA[format];
  await prepare(info);
  const out = document.createElement('canvas');
  out.width = W * k; out.height = H * k;
  const g = out.getContext('2d');
  g.scale(k, k);
  const { bands, paint } = layout(g, format, info, { W, H, full });
  // the city fills the card (its sky and ground are the background), framed between the panels
  blit(g, capture(Math.round(W * k / 2), Math.round(H * k / 2), bands, info.annual?.view), W, H);
  paint();
  return out;
}

// One page of a year in review as a picture of its own, to save or share (story.js plays them). who: on the
// page about the people, the one of them it's of (their place in year.folk; -1: nobody more than the rest)
export async function drawPage(format, year, page, capture, { k = 2, who = -1 } = {}) {
  const { W, H } = FORMATS[format];
  await fontsReady();
  if (page.id === 'people') await loadFaces(year.folk);
  const out = document.createElement('canvas');
  out.width = W * k; out.height = H * k;
  const g = out.getContext('2d');
  g.scale(k, k);
  const { bands, paint, gather, footH, meet } = layout(g, format, { annual: year, page }, { W, H });
  blit(g, capture(Math.round(W * k / 2), Math.round(H * k / 2), bands, page.view), W, H);
  if (gather) { gather.marked = who; g.imageSmoothingEnabled = false; const tall = footH * gather.tall / gather.h; g.drawImage(gather.upTo(year.folk.length), 0, H - tall, W, tall); }
  paint();
  if (gather?.head(who)) meet(who); // (a crowd of thousands may not all be in it)
  return out;
}
// Only the words of the year's card, for W × H of the design at k screen pixels to each of its units:
// { canvas, bands }, the bands the city should keep clear of
export async function yearWords(year, format, W, H, k) {
  await fontsReady();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
  const g = canvas.getContext('2d');
  g.scale(k, k);
  const { bands, paint } = layout(g, format, { annual: year }, { W, H });
  paint();
  return { canvas, bands };
}

// art pixels → 2×2 blocks
let tmp = null;
function blit(g, art, W, H) {
  tmp ??= document.createElement('canvas');
  if (tmp.width !== art.width || tmp.height !== art.height) { tmp.width = art.width; tmp.height = art.height; }
  tmp.getContext('2d').putImageData(art, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(tmp, 0, 0, W, H);
}

// A film of the city growing, shot frame by frame off screen (so it's smooth however slow the machine):
// kind 'gif' (12 fps, then a long look at the finished city) or 'mp4' (30 fps H.264 at 8 Mbps).
// people: also who joined (info.crowd): everyone gathers on a lawn along the foot of the picture as
// they come, the busiest are named, and the film ends on all of them, counted, as for a team photo.
// stage(artW, artH, bands, { signs, hold }) → { rewind(seconds), frame(u, dt) → { img, date, crowd }, end() }
export async function filmCity(kind, format, info, stage, { people = false, progress = () => {}, cancelled = () => false } = {}) {
  const f = FILM[format], gif = kind === 'gif';
  const k = gif ? f.gif / Math.max(f.W, f.H) : 1;
  const artW = Math.round(f.W * k / 2), artH = Math.round(f.H * k / 2), OW = artW * 2, OH = artH * 2;
  people &&= !!info.crowd && !info.person;
  await prepare(info, people);
  const out = document.createElement('canvas');
  out.width = OW; out.height = OH;
  const g = out.getContext('2d', { willReadFrequently: gif });
  g.scale(OW / f.W, OH / f.H);
  const { bands, paint } = layout(g, format, info, { W: f.W, H: f.H, full: true, scale: f.scale, people });
  const fps = gif ? 12 : 30, grow = gif ? 6 : 8, hold = gif ? 0 : 2, total = Math.round(fps * (grow + hold));
  // (a name sign every half second or so, each up for a second and a half)
  const st = stage(artW, artH, bands, people ? { signs: Math.round(grow * 2), hold: 1.5 / grow } : {});
  // (look: what else this frame shows of the people: see the layout's paint)
  const draw = ({ img, date, crowd }, look) => { blit(g, img, f.W, f.H); paint(date, people ? { ...crowd, ...look } : null); };
  const tick = () => new Promise(r => setTimeout(r, 0));
  try {
    if (gif) {
      // one palette for the whole film, taken from the finished city (plus a slot for "unchanged")
      draw(st.frame(1, 0), { last: true, cheer: 9 });
      // the encoders are only fetched for a film, not with every page
      const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
      const palette = quantize(g.getImageData(0, 0, OW, OH).data, 255);
      while (palette.length < 255) palette.push([0, 0, 0]);
      palette.push([0, 0, 0]);
      st.rewind(grow * 0.8);
      const enc = GIFEncoder();
      let prev = null;
      for (let i = 0; i < total; i++) {
        if (cancelled()) return null;
        const u = Math.min(1, i / (total - 1) / 0.92); // the last few frames show the finished city
        const end = i === total - 1;
        draw(st.frame(u, 1 / fps), { dt: 1 / fps, last: end, cheer: end ? 9 : -1 });
        const idx = applyPalette(g.getImageData(0, 0, OW, OH).data, palette);
        // pixels that didn't change since the last frame are left transparent: a much smaller file
        const frame = prev ? idx.map((v, p) => v === prev[p] ? 255 : v) : idx;
        // (with people, the finished city and everyone in front of it get a look before they're counted)
        enc.writeFrame(frame, OW, OH, { palette, delay: end ? 3000 : people && i === total - 2 ? 1200 : Math.round(1000 / fps), transparent: !!prev, transparentIndex: 255, dispose: 1 });
        prev = idx;
        progress(i + 1, total);
        await tick();
      }
      enc.finish();
      return new Blob([enc.bytes()], { type: 'image/gif' });
    }
    // H.264 plays everywhere; a browser without an H.264 encoder gets VP9 in the same MP4
    const base = { width: OW, height: OH, bitrate: 8e6, framerate: fps };
    let config = null, muxCodec = 'avc';
    for (const [codec, mc] of [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42e028', 'avc'], ['vp09.00.40.08', 'vp9']]) {
      if ((await VideoEncoder.isConfigSupported({ ...base, codec }).catch(() => ({})))?.supported) { config = { ...base, codec }; muxCodec = mc; break; }
    }
    if (!config) throw new Error(tr("this browser can't encode video", '这个浏览器不能编码视频'));
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: muxCodec, width: OW, height: OH }, fastStart: 'in-memory' });
    let failed = null;
    const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { failed = e; } });
    encoder.configure(config);
    st.rewind(grow * 0.8);
    for (let i = 0; i < total; i++) {
      if (cancelled() || failed) break;
      const u = Math.min(1, i / (fps * grow));
      // (the hold: half a second's look at the finished city, then a camera's flash, and everyone counted)
      const into = i / fps - grow - 0.5;
      draw(st.frame(u, 1 / fps), { dt: 1 / fps, last: into >= 0, cheer: into, flash: into >= 0 ? Math.max(0, 0.9 - into * 4.5) : 0 });
      const vf = new VideoFrame(out, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(vf, { keyFrame: i % (fps * 2) === 0 });
      vf.close();
      progress(i + 1, total);
      while (encoder.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5));
      await tick();
    }
    if (failed) throw failed;
    if (cancelled()) { encoder.close(); return null; }
    await encoder.flush();
    encoder.close();
    muxer.finalize();
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  } finally {
    st.end();
  }
}

// the share dialog: pick a shape and a kind (picture, GIF, video), see it, download it, copy it,
// or hand it to the phone's share sheet
// (year: the picture of a year in review, see year.js; its button says which year)
const KINDS = { png: tr('image', '图片'), year: 'year', gif: 'GIF', mp4: tr('video', '视频'), badge: tr('README badge', 'README 徽章') };
// (moment: opened from a year in review as it plays, it's about the pages played so far instead, one picture
// each: { at: which, pages: [{ i, label, thumb, asIs }] (thumb: a canvas; asIs: it comes in one shape and size), draw(i, format, k, who), who(i): whose name
// can be on it (or null), name(i, format), said(i) (lines, see post.js), shown(): the first is up, closed() })
const BADGES = [['', tr('shields style', 'shields 风格')], ['pixel', tr('pixel', '像素')], ['card', tr('info card', '信息卡')]];
export function openShareDialog({ info, capture, stage, link, filename, badge, year, named, play, moment }) {
  document.getElementById('card-dialog')?.remove();
  const box = document.createElement('div');
  box.id = 'card-dialog'; if (moment) box.className = 'moment';
  const title = moment ? tr('save this page', '保存这一页') : info.person ? tr(`share ${info.person.name}'s buildings`, info.person.most ? `分享 ${info.person.name} 提交最多的楼` : `分享 ${info.person.name} 盖的楼`) : tr('share this city', '分享这座城市');
  box.innerHTML = `<div class="card-panel" role="dialog" aria-modal="true" aria-label="${tr('Share', '分享')}">
    <div class="card-head"><b></b><button class="card-x" aria-label="${tr('Close', '关闭')}">×</button></div>
    <div class="card-kinds">${Object.entries(KINDS).map(([id, l]) => `<button data-k="${id}">${l}</button>`).join('')}</div>
    <div class="card-strip" role="group" aria-label="${tr('Page', '哪一页')}" hidden></div>
    <div class="card-formats">${Object.entries(FORMATS).map(([id, f]) => `<button data-f="${id}">${f.name}<small>${f.label}</small></button>`).join('')}</div>
    <div class="card-view"><span>${tr('drawing…', '正在画…')}</span><img alt="${tr('Share card preview', '分享图预览')}"><video muted loop playsinline controls hidden></video>
      <div class="card-badges" hidden>${BADGES.map(([st, l]) => `<div><img data-b="${st}" alt="${l} badge"><button data-md="${st}">${tr('copy Markdown', '复制 Markdown')}</button><small>${l}</small></div>`).join('')}</div></div>
    <div class="card-actions">
      <label class="card-hd"><input type="checkbox" data-o="full"> ${tr('full bleed', '铺满画面')}</label>
      <label class="card-hd"><input type="checkbox" data-o="hd"> ${tr('extra sharp (3×)', '更清晰（3×）')}</label>
      <label class="card-hd card-who" hidden><input type="checkbox" data-o="who" checked> <span></span></label>
      <label class="card-hd card-film"><input type="checkbox" data-o="people" checked> ${tr('who joined', '显示建造者')}</label>
      <button data-a="play" hidden>${tr('▶ page by page', '▶ 逐页播放')}</button><button data-a="download">${tr('download', '下载')}</button><button data-a="copy">${tr('copy image', '复制图片')}</button>
      <button data-a="x">${tr('post on X', '发到 X')}</button><button data-a="share" hidden>${tr('share…', '分享…')}</button><button data-a="link">${tr('copy link', '复制链接')}</button>
      <small class="card-note"></small>
    </div></div>`;
  document.body.append(box);
  const $ = s => box.querySelector(s), img = $('img'), video = $('video'), status = $('.card-view span');
  $('.card-head b').textContent = title; // (a name is data, never markup)
  if (!canFilmVideo()) $('[data-k=mp4]').hidden = true;
  if (year) $('[data-k=year]').textContent = `${year.year} ${tr('in review', '年度回顾')}`; else $('[data-k=year]').hidden = true;
  if (!badge) $('[data-k=badge]').hidden = true; // badges are served by gitropolis.dev, for public repos
  const badgeUrl = st => `${badge}/badge.svg${st ? `?style=${st}` : ''}`;
  const markdown = st => `[![gitropolis](${badgeUrl(st)})](${badge})`;
  if (moment) {
    $('.card-kinds').hidden = true; $('.card-strip').hidden = false;
    $('.card-strip').append(...moment.pages.map(({ i, label, thumb }) => {
      const b = document.createElement('button'), s = document.createElement('small');
      b.dataset.p = i; s.textContent = label; b.append(thumb, s);
      b.onclick = () => turn(i);
      return b;
    }));
  }
  let page = moment?.at, shown = false;
  const turn = i => { if (i === page || !moment.pages.some(p => p.i === i)) return; page = i; render(); };
  let kind = moment ? 'page' : 'png', format = innerWidth < innerHeight ? 'story' : 'landscape', blob = null, url = null, job = 0;
  const still = () => kind === 'png' || kind === 'year' || kind === 'page', ext = () => still() ? 'png' : kind;
  const linkNow = () => kind === 'year' || moment ? year.link : link;
  const name = () => moment ? moment.name(page, format) : `${filename}${kind === 'year' ? `-${year.year}` : ''}-${format}${kind === 'png' && $('[data-o=full]').checked ? '-full' : ''}.${ext()}`;
  const close = () => { job++; box.remove(); removeEventListener('keydown', onKey, true); if (url) URL.revokeObjectURL(url); moment?.closed(); };
  const onKey = e => {
    if (e.key === 'Escape') close();
    else if (moment && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); turn(page + (e.key === 'ArrowLeft' ? -1 : 1)); } 
    if (box.contains(e.target) || e.key === 'Escape') e.stopPropagation();
  };
  addEventListener('keydown', onKey, true);
  box.onclick = e => { if (e.target === box) close(); };
  $('.card-x').onclick = close;
  const flash = (btn, msg) => { const was = btn.textContent; btn.textContent = msg; setTimeout(() => { btn.textContent = was; }, 1600); };

  async function render() {
    const mine = ++job;
    const isBadge = kind === 'badge';
    const asIs = !!moment?.pages.find(p => p.i === page)?.asIs;
    $('.card-formats').hidden = isBadge || asIs; $('.card-badges').hidden = !isBadge; $('[data-a=x]').hidden = $('.card-note').hidden = isBadge;
    for (const sel of ['[data-a=download]', '[data-a=share]']) $(sel).hidden = isBadge || (sel === '[data-a=share]' && $(sel).hidden);
    if (isBadge) {
      box.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === kind));
      box.querySelectorAll('.card-hd').forEach(l => { l.hidden = true; });
      $('[data-a=copy]').hidden = $('[data-a=play]').hidden = true; img.hidden = video.hidden = true; status.hidden = true;
      box.querySelectorAll('[data-b]').forEach(i => { i.src = badgeUrl(i.dataset.b); });
      return;
    }
    box.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', b.dataset.f === format));
    box.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === kind));
    box.querySelectorAll('[data-p]').forEach(b => { const on = +b.dataset.p === page; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    // (a picture's options, and a film's: who joined, when the city has more than one person to show)
    box.querySelectorAll('.card-hd').forEach(l => { l.hidden = l.classList.contains('card-film') ? still() || !info.crowd || !!info.person : !still() || kind !== 'png' && !!l.querySelector('[data-o=full]'); });
    if (asIs) $('[data-o=hd]').parentElement.hidden = true;
    // (X takes no picture from another page: this one's copied on the way there, and a film can't be)
    $('.card-note').textContent = still() ? tr('post on X copies this picture too: paste it there to add it', '点“发到 X”会顺便复制这张图，到那边粘贴就能附上')
      : tr("X can't be handed a film: download it, then add it there", 'X 不能自动带上动图和视频，先下载，再到那边添加');
    const whose = moment?.who(page);
    $('.card-who').hidden = !whose; if (whose) $('.card-who span').textContent = tr(`${whose}'s sign`, `${whose} 的名牌`);
    $('[data-a=copy]').hidden = !still();
    $('[data-a=play]').hidden = kind !== 'year' || !play;
    status.hidden = false; status.textContent = still() ? tr('drawing…', '正在画…') : tr('filming…', '正在拍…');
    img.style.opacity = video.style.opacity = 0.35; blob = null;
    await new Promise(r => setTimeout(r, 40)); // let the status show first
    if (kind === 'year') await named?.();
    if (mine !== job) return;
    let b;
    try {
      b = still()
        ? moment ? await moment.draw(page, format, $('[data-o=hd]').checked ? 3 : 2, $('[data-o=who]').checked).then(canvasPNG)
          : await drawCard(format, kind === 'year' ? { annual: year } : info, capture, { k: $('[data-o=hd]').checked ? 3 : 2, full: kind === 'png' && $('[data-o=full]').checked }).then(canvasPNG)
        : await filmCity(kind === 'gif' ? 'gif' : 'mp4', format, info, stage, {
          people: $('[data-o=people]').checked,
          cancelled: () => mine !== job,
          progress: (i, n) => { status.textContent = `${tr('filming…', '正在拍…')} ${Math.round(i / n * 100)}%`; },
        });
    } catch (err) {
      if (mine === job) status.textContent = `${tr("couldn't make that: ", '没能做出来：')}${err.message || err}`;
      return;
    }
    if (mine !== job || !b) return;
    blob = b;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(b);
    const isVideo = kind === 'mp4';
    img.hidden = isVideo; video.hidden = !isVideo; $('[data-a=download]').hidden = false;
    if (isVideo) { video.src = url; video.play().catch(() => {}); } else { video.removeAttribute('src'); img.src = url; }
    img.style.opacity = video.style.opacity = 1; status.hidden = true;
    if (moment && !shown) { shown = true; moment.shown(); }
    $('[data-a=download]').textContent = `${tr('download', '下载')} ${still() ? 'PNG' : KINDS[kind]} · ${(b.size / 1e6).toFixed(1)} MB`;
    $('[data-a=share]').hidden = !navigator.canShare?.({ files: [new File([b], name(), { type: b.type })] });
  }
  box.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { format = b.dataset.f; render(); }; });
  box.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { kind = b.dataset.k; render(); }; });
  box.querySelectorAll('[data-o]').forEach(i => { i.onchange = render; });
  $('[data-a=play]').onclick = () => { close(); play(); };
  $('[data-a=download]').onclick = () => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = url; a.download = name(); a.click();
  };
  $('[data-a=copy]').onclick = async e => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); flash(e.target, tr('copied', '已复制')); }
    catch { flash(e.target, tr("can't copy here", '这里不能复制')); }
  };
  const said = () => {
    const repo = `${info.owner ? `${info.owner}/` : ''}${info.repo}`, p = info.person;
    return moment ? moment.said(page) : kind === 'year' ? yearPost(year, repo, LANG) : p ? personPost(p, repo, LANG) : cityPost(info, repo, LANG);
  };
  // (a browser may stop a page from opening another once it has waited for the copying: pressed again, there's
  // nothing left to wait for)
  let copied = null;
  $('[data-a=x]').onclick = async e => {
    const b = e.currentTarget;
    if (still() && blob && copied !== blob) { copied = blob; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); } catch { /* the link has a picture of its own */ } }
    if (!toX(said(), linkNow())) flash(b, tr('press again', '再点一下'));
  };
  $('[data-a=share]').onclick = async () => {
    try { await navigator.share({ files: [new File([blob], name(), { type: blob.type })], text: fits(said()), url: linkNow() }); }
    catch { /* cancelled */ }
  };
  box.querySelectorAll('[data-md]').forEach(b => {
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(markdown(b.dataset.md)); flash(b, tr('copied', '已复制')); }
      catch { prompt(tr('Copy this into your README:', '把这段复制到 README：'), markdown(b.dataset.md)); }
    };
  });
  $('[data-a=link]').onclick = async e => {
    try { await navigator.clipboard.writeText(linkNow()); flash(e.target, tr('link copied', '链接已复制')); }
    catch { prompt(tr('Copy this link:', '复制这个链接：'), linkNow()); }
  };
  if (moment) { $('.card-panel').tabIndex = -1; $('.card-panel').focus(); }
  render();
}
