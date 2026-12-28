// The year in review, played in the city itself: the clock is wound back to New Year's Day and runs
// through the year once, buildings going up and coming down as it passes, while the camera goes from one
// thing worth seeing to the next: the busiest day, the building worked on most, everyone who was there,
// and last what kind of year it was. Nothing cuts: each page starts from where the one before left the
// camera, the clock and the lights. Any page can be saved or shared as a picture of its own.
// Music goes with it, unless it's turned off; what's saved or shared has none.
// (What the pages say: year.js. How the pictures look: card.js. The city's side of it: main.js's yearStage.
// The music: tune.js and band.js.)
import { notable } from './titles.js';
import { drawPage, yearWords, openShareDialog, didHere, drawDays, daysTall, weeks } from './card.js';
import { inShort, retold, tempoOf } from './year.js';
import { yearPosts, pagePosts } from './post.js';
import { openWords } from './share.js';
import { LANG, tr } from './words.js';
import { gatheringOf, loadFaces } from './people.js';

const SHOW = 2.2, IN = 1.3; // the city as the year left it, before the clock's wound back: how long it's up, and how long the camera takes to get there
const HOLD = { opening: 3.2, people: 7.6 }, USUAL = 4; // how long a page stays, once it's there
const TOP = 44, FOOT = 56, NEXT = 56; // the bars over the city, and on the last page the row over the lower one, in pixels (as index.html has them)
const M = 36, PANEL = 384; // the panel, in its design's units (as card.js has the card's)
const ARRIVE = 2.4, CHEER = 3.6; // the people: they've all set off by, and the cheer goes round at
const MEET = CHEER + 1.3, HELLO = 2.2, STAY = 2.8; // the first of those with a title is introduced at, and how long each is up; and how long the telling waits when someone's been poked
const BACK = 2.6; // the long quiet: when it's said that somebody came back
const TURN = 4.4; // round the clock: how long the night takes to go round
const NOW = -1; // among the pictures to save, what's on the screen
const ASK = 1.7; // how long the last page keeps its question up
const ease = k => k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, out = k => 1 - (1 - k) ** 3, unit = k => Math.min(1, Math.max(0, k));

// (the clock's own: it gets going, keeps one pace, and slows down again)
const steady = (k, r = 0.2) => k < r ? k * k / (2 * r) / (1 - r) : k > 1 - r ? 1 - (1 - k) ** 2 / (2 * r) / (1 - r) : (k - r / 2) / (1 - r);

// Part of the page as it's seen, drawn on a canvas whose units are the window's: boxes with their borders and
// hard shadows, words where they were laid out, and canvases
function paintSeen(g, el) {
  const s = getComputedStyle(el), r = el.getBoundingClientRect(), num = v => parseFloat(v) || 0;
  if (s.display === 'none' || s.visibility === 'hidden' || !+s.opacity || !r.width) return;
  g.save(); g.globalAlpha *= s.opacity;
  const cast = s.boxShadow.match(/^(rgba?\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px/), b = num(s.borderTopWidth);
  if (cast) { g.fillStyle = cast[1]; g.fillRect(r.x + +cast[2], r.y + +cast[3], r.width, r.height); }
  if (b) { g.fillStyle = s.borderTopColor; g.fillRect(r.x, r.y, r.width, r.height); }
  g.fillStyle = s.backgroundColor; g.fillRect(r.x + b, r.y + b, r.width - b * 2, r.height - b * 2);
  if (el.matches('canvas')) { g.imageSmoothingEnabled = s.imageRendering !== 'pixelated'; g.filter = s.filter; g.drawImage(el, r.x, r.y, r.width, r.height); }
  if (s.overflowX === 'hidden') { g.beginPath(); g.rect(r.x + b, r.y + b, r.width - b * 2, r.height - b * 2); g.clip(); }
  for (const c of el.childNodes) {
    if (c.nodeType === 1) paintSeen(g, c);
    if (c.nodeType !== 3 || !c.data.trim()) continue;
    // (a line at a time: a new one starts where a letter is further down than the one before)
    g.fillStyle = s.color; g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const at = document.createRange(), lines = [];
    for (let i = 0; i < c.length; i++) {
      at.setStart(c, i); at.setEnd(c, i + 1);
      const q = at.getClientRects()[0];
      if (!q) continue;
      if (!lines.length || q.top > lines.at(-1).y + q.height / 2) lines.push({ x: q.left, y: q.top, h: q.height, t: '' });
      lines.at(-1).t += c.data[i];
    }
    for (const l of lines) { const m = g.measureText(l.t), up = m.fontBoundingBoxAscent; g.fillText(l.t, l.x, l.y + (l.h - up - m.fontBoundingBoxDescent) / 2 + up); }
  }
  g.restore();
}

// year: main.js's yearInfo; stage: its yearStage; capture: the city as a picture; closed: called once it's
// over; ctx: the player for its sound, made in the click that opened it, or Safari keeps it silent (none:
// it's to start out silent); next: where the review of the repo someone typed is, or null (none: nobody's asked for one)
export function openStory({ year, capture, filename, stage, closed, ctx, next }) {
  const { pages } = year, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, was = document.activeElement;
  const box = document.createElement('div');
  box.id = 'year-story'; box.tabIndex = -1;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', `${year.year} ${tr('in review', '年度回顾')}`);
  box.innerHTML = `<div class="ys-top"><div class="ys-bars">${pages.map(() => '<i><b></b></i>').join('')}<u></u></div>
      <button data-a="sound" class="ys-sound" aria-pressed="false" hidden></button><button data-a="pause" aria-label="${tr('Pause', '暂停')}">❚❚</button><button data-a="close" aria-label="${tr('Close', '关闭')}">×</button></div>
    <canvas class="ys-lawn"></canvas><p class="ys-name"></p>
    <div class="ys-panel" aria-hidden="true"><div class="ys-in"><p class="ys-head"></p><p class="ys-kick"></p><p class="ys-big"></p><div class="ys-track" hidden><div class="ys-months">${year.months.map((n, i) => `<div><i style="height:${n ? Math.max(6, n / Math.max(...year.months) * 100) : 0}%"></i><span>${tr('JFMAMJJASOND'[i], i + 1)}</span></div>`).join('')}</div><b></b></div><div class="ys-lines"></div><canvas class="ys-days" hidden></canvas></div></div>
    <button class="ys-go back" aria-label="${tr('Previous page', '上一页')}"></button><button class="ys-go" aria-label="${tr('Next page', '下一页')}"></button>
    ${next ? `<form class="ys-next"><label for="ys-repo">${tr('and yours?', '你的仓库呢？')}</label><input id="ys-repo" placeholder="owner/repo" autocomplete="off" autocapitalize="off" spellcheck="false"><button>${tr('play it', '看回顾')}</button></form>` : ''}
    <div class="ys-foot"><button data-a="save">${tr('save this page', '保存这一页')}</button><button data-a="share">${tr('share', '分享')}</button><button data-a="link">${tr('copy link', '复制链接')}</button></div>
    <div class="ys-say" role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></div>`;
  document.body.append(box);
  const $ = s => box.querySelector(s), bars = [...box.querySelectorAll('.ys-bars b')], strip = $('.ys-bars'), knob = $('.ys-bars u'), panel = $('.ys-panel'), cal = $('.ys-days'), lawn = $('.ys-lawn'), lg = lawn.getContext('2d'), sign = $('.ys-name');
  const track = $('.ys-track'), months = [...box.querySelectorAll('.ys-months div')], line = $('.ys-track b');
  $('.ys-head').textContent = `${year.owner ? `${year.owner}/` : ''}${year.repo} · ${year.year}`;
  loadFaces(year.folk).catch(() => {}); // (they're a while off yet; whoever has no face by then has one drawn)

  // ---- what the window has room for
  // (foot: what the last page's words end above. Beside the city they're clear of whose is next; over it they aren't)
  let wide, u, W, H, long, foot, gather, words = null, wordsFor = 0;
  function measure() {
    const rh = innerHeight - TOP - FOOT;
    wide = innerWidth / rh > 0.95;
    foot = FOOT + (next && !wide ? NEXT : 0);
    u = wide ? Math.min(rh / 630, innerWidth / 900) : innerWidth / 1080;
    W = innerWidth / u; H = rh / u; long = strip.clientWidth;
    // (standing up, the design's type is 1.7 times as big: see card.js)
    box.style.setProperty('--u', `${wide ? u : u * 1.7}px`);
    Object.assign(panel.style, { left: `${M * u}px`, top: `${TOP + (wide ? M : M * 0.6) * u}px`, width: `${(wide ? PANEL : 1080 - M * 2) * u}px` });
    lineUp();
    shownText = '';
    write();
  }
  function lineUp() {
    const rh = innerHeight - TOP - FOOT, fresh = year.newcomers && !year.founded ? new Set(year.folk.filter(p => p.t >= year.from && p.t < year.to)) : null;
    gather = year.folk.length ? gatheringOf(year.folk, innerWidth, Math.round(rh * (wide ? 0.42 : 0.36)), Math.round(Math.min(72, rh * 0.11)), fresh) : null;
    if (gather) { lawn.width = gather.w; lawn.height = gather.tall; lawn.style.width = `${gather.w}px`; lawn.style.height = `${gather.tall}px`; }
    met = -1; sign.classList.remove('on');
  }
  // Anyone on the lawn can be met: a sign goes up over them with their name and what they did here (all of it
  // counted: see kitsOf for what they've brought), and when they've been poked, they jump. i: who (-1: nobody)
  // Three of them are introduced, one after the other, till someone's met by hand (greeted: who)
  let greeted = notable(year.folk, 3);
  let met = -1, visit = 0, friend = -1; // visit: how many seconds more the telling waits; friend: who was met last
  function meet(i, poked = false) {
    if (poked && i >= 0 && !calm) gather.poke(i);
    if (i === met) return;
    met = gather.marked = i;
    sign.classList.toggle('on', i >= 0);
    if (i < 0) return;
    friend = i;
    const p = year.folk[i], at = gather.head(i), did = didHere(p);
    sign.replaceChildren(...[p.name, ...did].map((s, k) => { const el = document.createElement(k ? 'span' : 'b'); el.textContent = s; if (k === 1 && p.title) el.className = 'title'; return el; }));
    const half = sign.offsetWidth / 2, x = Math.min(innerWidth - half - 8, Math.max(half + 8, at.x));
    Object.assign(sign.style, { left: `${Math.round(x - half)}px`, bottom: `${Math.round(FOOT + gather.tall - at.y + at.jump + 6)}px` });
    sign.style.setProperty('--up', `${Math.round(at.jump + 6)}px`); // (its post is as long as they jump high: they never go behind it)
    sign.style.setProperty('--post', `${Math.round(Math.min(half * 2 - 12, Math.max(8, at.x - x + half)))}px`);
    if (poked) $('.ys-say').textContent = `${p.name}: ${did.join(', ')}`;
  }
  // who's under the pointer
  const under = e => green < 1 || !gather || pages[at].id !== 'people' ? -1 : gather.who(e.clientX, e.clientY - (innerHeight - FOOT - gather.tall));
  // the last page's words, drawn ahead
  function write() {
    const rh = innerHeight - TOP - foot, mine = ++wordsFor;
    yearWords(year, wide ? 'landscape' : 'story', W, rh / u, u * Math.min(devicePixelRatio, 3)).then(w => {
      if (mine !== wordsFor || ended) return;
      const on = words?.canvas.classList.contains('on');
      words?.canvas.remove(); words = w;
      w.canvas.className = `ys-card${on ? ' on' : ''}`; w.canvas.style.width = `${innerWidth}px`; w.canvas.style.height = `${rh}px`;
      box.append(w.canvas);
    });
  }
  // how wide the panel's words can be
  const room = () => $('.ys-in').clientWidth - parseFloat(getComputedStyle($('.ys-in')).paddingLeft) * 2;
  // the camera for a page: clear of the bars, the panel and the lawn (shares of the window)
  function shot(page) {
    const rh = innerHeight - TOP - foot, below = FOOT + (page.id === 'people' && gather ? gather.h : page.id === 'verdict' && next ? NEXT : 0) + 16;
    const more = page.days ? (daysTall(weeks(room())) + 14 * u * (wide ? 1 : 1.7)) : 0; // (a calendar's height)
    let bands = { top: (TOP + 14) / innerHeight, bottom: below / innerHeight, left: 20 / innerWidth, right: 20 / innerWidth };
    if (!wide) bands.top = (TOP + 430 * u + more) / innerHeight;
    else if (page.id === 'verdict') bands.left = (M * 2 + PANEL) * u / innerWidth;
    else bands.corner = { x: ((M + PANEL) * u + 24) / innerWidth, y: (TOP + (M + 280) * u + 12 + more) / innerHeight };
    if (page.id === 'verdict' && !wide && words) bands = { top: (TOP + words.bands.top * rh) / innerHeight, bottom: (foot + words.bands.bottom * rh) / innerHeight };
    return stage.shot(page.view, bands);
  }

  // ---- the words. They're a function of where the telling is, so it can be stopped, or turned back, anywhere
  let shownText = '';
  // (whole: the big line as it will be, which its size and the panel's height are worked out from)
  // (of: the page it's about, when it has days to mark on the calendar; marked: how much of them is, 0..1)
  let marks = -1;
  function say(kick, big, whole, lines, shown, of = null, marked = 0) {
    const key = [kick, whole, track.hidden, ...lines].join('\n');
    if (key !== shownText) {
      shownText = key; marks = -1;
      const k = devicePixelRatio, c = Math.round(weeks(room()) * k), rim = Math.round(c / 3); // (rim: for the frame round a day at the edge)
      cal.hidden = !of;
      if (of) { cal.width = 54 * c + rim * 2; cal.height = daysTall(c) + rim * 2; cal.style.width = `${cal.width / k}px`; cal.style.height = `${cal.height / k}px`; cal.style.marginLeft = `${-rim / k}px`; }
      $('.ys-kick').textContent = kick;
      $('.ys-lines').replaceChildren(...lines.map(l => { const p = document.createElement('p'); p.textContent = l; return p; }));
      const b = $('.ys-big'), wd = room(), px = 76 * u * (wide ? 1 : 1.7);
      b.style.fontSize = `${px}px`; b.textContent = whole; b.style.display = 'inline-block';
      const w = b.offsetWidth; b.style.display = '';
      if (w > wd) b.style.fontSize = `${Math.max(14, px * wd / w)}px`;
      panel.style.height = `${$('.ys-in').offsetHeight + panel.offsetHeight - panel.clientHeight}px`;
    }
    if ($('.ys-big').textContent !== big) $('.ys-big').textContent = big;
    if (of && marked !== marks) {
      marks = marked;
      const x = cal.getContext('2d'), c = Math.round(weeks(room()) * devicePixelRatio), rim = Math.round(c / 3); x.clearRect(0, 0, cal.width, cal.height);
      drawDays(x, year, of, rim, rim, c, marked);
    }
    [...$('.ys-lines').children].forEach((p, i) => p.classList.toggle('on', i < shown));
  }
  // While the clock runs the words stand still: a date ticking over a dozen times a second can't be read,
  // it only flickers. The year goes by on the row of months instead, each filling up as its work is done.
  function tell(page, there, passing) {
    if (t < lead) {
      track.hidden = true;
      const n = year.standing, big = n ? tr(`${n.toLocaleString('en')} building${n === 1 ? '' : 's'}`, `${n.toLocaleString('en')} 栋楼`) : tr('an empty lot', '一片空地');
      return say(year.going ? tr('as it stands', '现在') : tr(`the end of ${year.year}`, `${year.year} 年底`), big, big, [], 0);
    }
    const inYear = T => T >= year.from - 1 && T < year.to, within = inYear(from.at) && inYear(to.at), run = there < 0 && passing;
    track.hidden = !(run && within);
    if (run && within) {
      const d = new Date(Math.max(year.from, stage.at) * 1000), m = d.getUTCMonth();
      const now = m + (d.getUTCDate() - 1 + d.getUTCHours() / 24) / new Date(Date.UTC(year.year, m + 1, 0)).getUTCDate();
      line.style.transform = `scaleX(${now / 12})`;
      months.forEach((el, i) => { el.firstChild.style.transform = `scaleY(${unit(now - i)})`; el.classList.toggle('on', now >= i); });
      return say(to.at < from.at ? tr('winding back', '倒回年初') : tr('the year goes by', '这一年'), `${year.year}`, `${year.year}`, [], 0);
    }
    if (run) return say(to.at < from.at ? tr('winding back to', '倒回') : tr('on the way to', '前往'), `${year.year}`, `${year.year}`, [], 0);
    if (page.id === 'verdict') return say(tr('the whole year', '全年'), ...Array(2).fill(tr(`${year.commits.toLocaleString('en')} commit${year.commits === 1 ? '' : 's'}`, `${year.commits.toLocaleString('en')} 次提交`)), [], 0);
    const { kicker, big, lines } = page, since = calm ? 99 : Math.max(0, there);
    const now = page.id === 'top' ? big.slice(0, Math.ceil(since * 24)) : big;
    const after = page.id === 'people' ? 1 : 0.4, next = page.id === 'gap' ? BACK - after : 0.6;
    say(kicker, now, big, lines, since < after ? 0 : 1 + Math.floor((since - after) / next), page.days && page, unit((since - 0.3) / 1.5));
  }

  // ---- the telling
  // t: seconds into the page; travel: how many of them it takes to get there
  // (lead: how many of those the first page shows the city for, before it sets off)
  let at = -1, t = 0, travel = 0, lead = 0, from = null, to = null, warp = null, gain = 0, curve = ease, done = {}, spun = 0, green = 0;
  let begin = null, drag = false; // where it all set off from; and someone has hold of the bar
  let shooting = false, sharing = false, far = 0; // the dialog for saving a page is up; the one for the words is; the furthest page played
  let paused = false, held = false, ended = false, turns = 0, stopped = 0;
  // from one time to another, by the calendar and a little by the work done: it lingers where there's
  // something to see, and goes quicker through the quiet months, but never so that they rush by (tempoOf)
  const felt = tempoOf(year);
  function warpOf(a, b) {
    const lo = Math.min(a, b), hi = Math.max(a, b), ev = year.times.filter(x => x > lo && x <= hi);
    const rank = x => { let l = 0, h = ev.length; while (l < h) { const m = (l + h) >> 1; if (ev[m] <= x) l = m + 1; else h = m; } return l; };
    return { n: ev.length, at(k) {
      if (k <= 0) return a; if (k >= 1) return b;
      if (!ev.length) return a + (b - a) * k;
      const p = b >= a ? k : 1 - k;
      let l = lo, h = hi;
      for (let i = 0; i < 40; i++) { const m = (l + h) / 2; if (0.8 * (felt(m) - felt(lo)) / (felt(hi) - felt(lo)) + 0.2 * rank(m) / ev.length < p) l = m; else h = m; }
      return h;
    } };
  }
  // (anew: as if it had been told up to here, not from wherever the city happens to be: see seek)
  const end = page => ({ ...shot(page), at: Math.min(page.view.until - 1, year.end) });
  function go(i, anew = false) {
    if (i < 0 || i >= pages.length) return;
    const page = pages[i], first = at < 0 || anew && !i, back = !anew && i < at;
    // (turned while the camera's still on its way, it's already moving: it doesn't stop to set off again)
    curve = !first && !anew && t < travel ? out : ease;
    begin ??= stage.view;
    // (it starts with the city as the year left it, and the clock's wound back from there)
    lead = first && !calm ? SHOW : 0;
    from = lead ? end({ id: page.id, view: { until: year.to } }) : !anew ? { ...stage.view, at: stage.at } : i ? end(pages[i - 1]) : { ...begin, at: stage.at };
    to = end(page);
    warp = warpOf(from.at, to.at);
    const days = Math.abs(to.at - from.at) / 86400;
    travel = calm ? 0 : first ? lead + 2.6 : back ? 1.2 : days > 2 ? Math.min(6.4, 2.8 + Math.abs(felt(to.at) - felt(from.at)) / 365 * 5) : Math.abs(Math.log(to.zoom / from.zoom)) < 0.01 ? 0.7 : 1.9; // (nowhere to go: straight to it)
    gain = first ? 0 : Math.min(0.8, 12 / (warp.n / Math.max(1, travel) || 1)); // (busier: each one dimmer)
    at = i; far = Math.max(far, i); t = 0; done = {}; spun = 0; visit = 0; turns++;
    if (page.id !== 'verdict' || anew) { shownText = ''; words?.canvas.classList.remove('on'); $('.ys-next')?.classList.remove('on'); }
    // (the building of the year, when the page before had some lit: straight on to it, or the camera sets
    // off with an arrow over another. From a city in colour it waits till it's nearly there: see frame)
    if (page.id === 'top' && (anew ? i && pages[i - 1].view.lit : stage.lit)) { stage.light(page.view.lit); done.light = 0; }
    else stage.light(null);
    stage.lower(null);
    stage.finale(null);
    if (!page.view.snow) stage.snow(0);
    if (!page.view.night) stage.night(0);
    $('.ys-go.back').disabled = i === 0;
    $('.ys-say').textContent = page.id === 'verdict' ? '' : tr(`${page.kicker}: ${page.big}. ${page.lines.join(' ')}`, `${page.kicker}：${page.big}。${page.lines.join('')}`);
    if (calm) { stage.clock(to.at); stage.aim(to.center, to.zoom); stage.step(0, true); }
  }
  // The bar can be taken hold of: to any moment of any page (f: how far through it, 0..1). What a page has
  // set going by then is set going again, and what it hadn't yet is put away.
  const lasts = () => travel + (HOLD[pages[at].id] ?? USUAL) + (pages[at].id === 'people' ? Math.max(0, greeted.length - 1) * HELLO : 0);
  function seek(i, f) {
    const back = i === at && Object.values(done).some(when => when > f * lasts() + 0.01);
    if (i !== at || back) go(i, true);
    t = f * lasts() - 1e-3;
    if (spun) spun = Math.min(spun, Math.max(0, t - travel + 0.7));
  }
  const once = (what, when, run) => { if (when && !(what in done)) { done[what] = t; run(); } };
  // (in a straight line on the screen: going closer, the place it's going to stays put and grows)
  function move(e, a = from, b = to) {
    const zoom = Math.exp(Math.log(a.zoom) + (Math.log(b.zoom) - Math.log(a.zoom)) * e), r = a.zoom / b.zoom;
    const k = Math.abs(r - 1) > 0.05 ? (1 - a.zoom / zoom) / (1 - r) : e;
    stage.aim(a.center.clone().lerp(b.center, k), zoom);
  }
  function frame(dt) {
    if (ended) return;
    if (look) { const f = look; look = null; queueMicrotask(f); } // (as soon as this frame's drawn)
    const page = pages[at], still = paused || held || shooting, last = at === pages.length - 1;
    visit = Math.max(0, visit - dt);
    if (!still && !visit) t += dt;
    stopped = still ? stopped + dt : 0; // (a tap that turns the page isn't a stop)
    if (loud) band?.follow({ key: turns, id: page.id, still: stopped > 0.15, ahead });
    const k = travel ? unit((t - lead) / (travel - lead)) : 1, there = t - travel, passing = Math.abs(to.at - from.at) > 2 * 86400;
    if (t < lead) {
      if (stage.at !== from.at) stage.clock(from.at);
      if (!still || drag) move(ease(unit(t / IN)), begin, from);
    } else if (!still || drag || k >= 1) {
      // (the clock gets there a little before the camera)
      const T = warp.at((curve === ease ? steady : curve)(unit(k / 0.92)));
      if (T !== stage.at) stage.clock(T, to.at > from.at && !drag ? gain : 0);
      move(curve(k));
    }
    // (what kind of year it was, acted out: see main.js's lastView)
    once('finale', (page.view.cranes || page.view.works) && (calm || there >= 0), () => stage.finale(page.view, calm));
    // (whatever stands in front of what it's about goes down out of the way)
    once('lower', page.view.low && (page.id === 'top' ? k > 0.55 : there >= 0 || calm), () => stage.lower(page.view.low));
    once('light', page.id === 'top' ? k > 0.55 : page.view.lit && there >= 0, () => stage.light(page.view.lit, page.id === 'top' ? 0 : 1.3));
    // night falls on the page about working after midnight, and it snows on the one about nobody coming
    // (once the clock's about there: neither goes with a year flying past)
    once('weather', (page.view.night || page.view.snow) && (there >= -0.8 || calm) && (calm || !page.view.wakes), () => { stage.night(page.view.night); stage.snow(page.view.snow); });
    // (round the clock: once, all the way round, held when the page is; not till a night before it's over)
    // (on the last page it stops there, with the evening halfway across the city)
    if (page.view.turn && page.id === 'verdict') { if (calm || there >= -0.8 && (spun || !stage.dark)) { if (!still) spun += dt; stage.turn(page.view.turn, calm ? null : ease(unit(spun / 2.6)), true); } }
    else if (page.view.turn && (calm || there >= -0.7 && spun <= TURN && (spun || !stage.dark))) { if (!still) spun += dt; stage.turn(page.view.turn, calm ? null : unit(spun / TURN)); }
    // (back to life: a winter's night with nobody up; the lights go on, day breaks and it thaws)
    if (page.view.wakes && !calm) {
      once('asleep', there >= -1, () => { stage.snow(1, 1.4); stage.night(1, 1.4, 0); });
      once('up', there >= 0.9, () => stage.wake(page.view.night, 1.1));
      once('dawn', there >= 2.2, () => { stage.snow(0, 1.6); stage.night(0, 1.6); });
    }
    once('move', page.view.moving && there >= -0.3 && !calm, () => stage.move(page.view));
    // (somebody came back: it thaws, as the line that says so comes up; or on the next page, when that's
    // where the city wakes)
    if (page.id === 'gap' && !calm && !pages[at + 1]?.view.wakes) once('thaw', there >= BACK, () => stage.snow(0));
    stage.step(dt, calm);
    tell(page, there, passing);
    // the lawn comes up, everyone walks in and cheers; and it goes down again after them
    const up = page.id === 'people' && k > 0.45 ? 1 : 0;
    if (gather) {
      green = calm ? up : up ? Math.min(1, green + dt / 0.5) : Math.max(0, green - dt / 0.4);
      lawn.style.transform = `translateY(${Math.round((1 - ease(green)) * gather.tall)}px)`;
      lawn.style.filter = stage.dark ? `brightness(${1 - 0.6 * stage.dark})` : ''; // (day may only be breaking)
      lawn.style.visibility = green ? 'visible' : 'hidden';
      if (up) greeted.forEach((i, j) => once(`meet${j}`, there >= MEET + j * HELLO && !('own' in done) && met === (greeted[j - 1] ?? -1), () => meet(i, true)));
      if (!up && met >= 0) meet(-1);
      if (up && (!still || drag || calm || visit)) {
        const n = year.folk.length;
        lg.clearRect(0, 0, gather.w, gather.tall);
        lg.drawImage(calm ? gather.upTo(n) : gather.upTo(Math.ceil(n * unit(there / ARRIVE)), dt, there - CHEER), 0, 0);
      }
    }
    if (page.id === 'verdict') once('card', there >= (calm ? 0 : ASK) && words, () => {
      if (wide) panel.style.height = `${(H - M * 2) * u}px`;
      words.canvas.classList.add('on');
      $('.ys-say').textContent = tr(`${year.year}: ${inShort(year)}.`, `${year.year}：${inShort(year, 'zh')}。`);
    });
    if (page.id === 'verdict') once('next', done.card && there >= (calm ? 0 : ASK + 1.6), () => $('.ys-next')?.classList.add('on'));
    panel.style.visibility = page.id === 'verdict' && done.card && !wide ? 'hidden' : 'visible';
    const whole = lasts(), gone = unit(t / whole), one = (long - 6 * (bars.length - 1)) / bars.length;
    knob.style.transform = `translateX(${Math.round(at * (one + 6) + gone * one)}px)`;
    bars.forEach((b, i) => { b.style.transform = `scaleX(${i < at ? 1 : i > at ? 0 : gone})`; });
    if (t >= whole && !last && !calm && !drag) go(at + 1);
  }
  // ---- the music. It plays unless someone's turned it off, now or the last time. A browser may allow no
  // sound before the page has been touched (it hasn't, when a link opened the review): then it comes in with
  // the first click or key, and nothing of it is fetched or worked out till it can be heard.
  let band = null, loud = false, heard = false; // heard: the player has run, so it's allowed to
  const sound = $('[data-a=sound]');
  function label() {
    const on = loud && heard;
    sound.textContent = on ? tr('♪ mute', '♪ 静音') : tr('♪ music', '♪ 放音乐');
    sound.setAttribute('aria-label', tr('Music', '音乐')); sound.setAttribute('aria-pressed', on); sound.classList.toggle('on', on);
    long = strip.clientWidth; // (it has what room the button leaves)
  }
  function setLoud(v) {
    loud = v; label();
    if (!v) return band?.hush(true);
    ctx ??= new AudioContext();
    if (heard) return load(); // (it goes on with the next frame)
    ctx.onstatechange = () => { if (heard || ended || ctx.state !== 'running') return; heard = true; label(); if (loud) load(); };
    ctx.resume().catch(() => {}); ctx.onstatechange(); // (refused when it's closed before it was ever let play)
  }
  function load() {
    band ??= { follow() {}, hush() {}, close: () => ctx.close(), wanted: true };
    if (!band.wanted) return;
    band.wanted = false;
    import('./band.js').then(({ openMusic }) => { if (ended) return; band = openMusic(ctx, year); if (!loud) band.hush(true); }, () => { band = null; if (!ended) setLoud(false); });
  }
  const touched = () => { if (loud && !heard) ctx.resume().catch(() => {}); };
  // (turned on or off by hand: so it is the next time too)
  const turnSound = () => { setLoud(!(loud && heard)); try { localStorage.setItem('gitropolis.sound', loud ? 'on' : 'off'); } catch { /* private window: not remembered */ } };
  if (window.AudioContext) { sound.hidden = false; sound.onclick = turnSound; addEventListener('click', touched, true); setLoud(!!ctx); }
  // how things will stand s seconds from now, for a note that lasts a step: see tune.js
  const passed = T => { let l = 0, h = year.times.length; while (l < h) { const m = (l + h) >> 1; if (year.times[m] <= T) l = m + 1; else h = m; } return l; };
  function ahead(s, step) {
    const there = t + s - travel, days = (to.at - from.at) / 86400, runs = there < 0 && days > 2 && pages[at].id !== 'opening';
    const clock = s => warp.at((curve === ease ? steady : curve)(unit((t + s) / travel / 0.92)));
    return { there, runs, done: runs ? unit((t + s) / travel) : 1, commits: runs ? passed(clock(s + step)) - passed(clock(s)) : 0, card: there - (calm ? 0 : ASK), nth: at, of: pages.length - 1 };
  }
  const setPaused = v => { paused = v; $('[data-a=pause]').textContent = v ? '▶' : '❚❚'; $('[data-a=pause]').setAttribute('aria-label', v ? tr('Play', '播放') : tr('Pause', '暂停')); };

  function close() {
    ended = true; box.remove(); stage.end(); band ? band.close() : ctx?.close();
    removeEventListener('keydown', onKey, true); removeEventListener('click', touched, true); removeEventListener('resize', onResize);
    was?.focus?.(); closed?.();
  }
  // (while it's up its keys are its own, and the city behind it doesn't hear them)
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    e.stopPropagation();
    if (shooting || sharing) return; // (they're the dialog's)
    if (e.key === 'Escape') return close();
    touched();
    if (e.target.matches?.('input') && e.key !== 'Tab') return; // (someone's typing)
    if (e.key === 'ArrowRight') go(at + 1);
    else if (e.key === 'ArrowLeft') go(at - 1);
    else if (e.key === 'm' && !sound.hidden) turnSound();
    else if (e.key === 's') shoot();
    else if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); setPaused(!paused); }
    else if (e.key === 'Tab') { // the focus stays inside
      const all = [...box.querySelectorAll('button, input')].filter(b => b.offsetWidth && !b.disabled && getComputedStyle(b).visibility !== 'hidden'), i = all.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
    }
  }
  // (a phone's keyboard coming up may make the window shorter: that's no reason to lay it all out again)
  let across = innerWidth;
  const onResize = () => { if (innerWidth === across && box.contains(document.activeElement) && document.activeElement.matches('input')) return; across = innerWidth; measure(); if (at >= 0) Object.assign(to, shot(pages[at])); };
  addEventListener('keydown', onKey, true); addEventListener('resize', onResize);

  // a tap turns the page; a finger or a button held down holds it
  let down = 0;
  for (const [b, d] of [[$('.ys-go.back'), -1], [$('.ys-go:not(.back)'), 1]]) {
    b.onpointerdown = () => { held = true; down = performance.now(); };
    b.onpointerup = b.onpointercancel = b.onpointerleave = () => { held = false; };
    b.onclick = e => {
      if (e.detail && performance.now() - down >= 400) return;
      // (on the lawn it's someone being poked, and the telling waits a moment for them)
      const i = e.detail ? under(e) : -1;
      if (i < 0) return go(at + d);
      done.own ??= t; meet(i, true); visit = STAY;
    };
    b.onpointermove = e => { if (e.pointerType !== 'mouse') return; const i = under(e); b.style.cursor = i < 0 ? '' : 'pointer'; if (i >= 0) { done.own ??= t; meet(i); } else if (!visit && met >= 0 && 'own' in done) meet(-1); };
  }
  // the bar: pressed, it goes there; dragged, it follows. (Once a frame at most: a page turned to is worked
  // out anew)
  let aimed = null;
  const reach = e => {
    const r = strip.getBoundingClientRect(), n = pages.length, x = Math.min(0.9999, Math.max(0, (e.clientX - r.left) / r.width)) * n, i = Math.floor(x);
    if (aimed === null) requestAnimationFrame(() => { const [i, f] = aimed; aimed = null; if (!ended) seek(i, calm ? 1 : f); });
    aimed = [i, x - i];
  };
  strip.onpointerdown = e => { if (e.button) return; strip.setPointerCapture(e.pointerId); drag = held = true; strip.classList.add('held'); reach(e); };
  strip.onpointermove = e => { if (drag) reach(e); };
  strip.onpointerup = strip.onpointercancel = strip.onlostpointercapture = () => { drag = held = false; strip.classList.remove('held'); };
  $('[data-a=close]').onclick = close;
  // whose city next: straight to its year
  if (next) $('.ys-next').onsubmit = e => {
    e.preventDefault();
    const to = next($('.ys-next input').value);
    if (to) location.href = to; else { flash($('.ys-next button'), 'owner/repo?'); $('.ys-next input').focus(); $('.ys-next input').select(); }
  };
  $('[data-a=pause]').onclick = () => setPaused(!paused);

  // Every page played so far can be saved: a little picture of each, for the dialog to offer. The city as the
  // page shows it, with nothing over it; and for the people, a few of them as big as there's room for. They're
  // drawn once, when they're first asked for, one at a time and after the picture that was asked for.
  const blank = () => { const c = document.createElement('canvas'); c.width = 288; c.height = 180; return c; }, shots = pages.map(blank);
  function snap(i) {
    const c = shots[i], x = c.getContext('2d'), few = pages[i].id === 'people' ? gatheringOf(year.folk.slice(0, 7), 144, 44, 24) : null, up = few ? few.h * 2 : 0;
    const img = capture(c.width, c.height, { top: 0.05, bottom: 0.05 + up / c.height, left: 0.01, right: 0.01 }, pages[i].view);
    const all = document.createElement('canvas');
    all.width = img.width; all.height = img.height; all.getContext('2d').putImageData(img, 0, 0);
    x.imageSmoothingQuality = 'high'; x.drawImage(all, 0, 0, c.width, c.height);
    if (few) { x.imageSmoothingEnabled = false; x.drawImage(few.upTo(few.kits.length), 0, c.height - few.tall * 2, c.width, few.tall * 2); }
    c.taken = true;
  }
  // And what's on the screen just now, as it is, between the bar and the buttons; where those are, the address.
  // (On a screen without fine pixels it's twice the size, so it stays sharp when it's posted)
  let look = null; // what to do once the next frame's drawn: the city can only be copied then
  function seen() {
    const city = stage.canvas, px = city.width / innerWidth, k = px < 2 ? px * 2 : px, rh = innerHeight - TOP - FOOT, tag = words?.canvas.classList.contains('on') ? 0 : 34; // (the last page has the address on it)
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.round(innerWidth * k); c.height = Math.round((rh + tag) * k);
    g.setTransform(k, 0, 0, k, 0, -TOP * k);
    g.imageSmoothingEnabled = false; g.drawImage(city, 0, 0, innerWidth, innerHeight);
    for (const el of [lawn, panel, words?.canvas, sign]) if (el) paintSeen(g, el);
    if (met >= 0) { // (the sign's post)
      const r = sign.getBoundingClientRect(), v = n => parseFloat(sign.style.getPropertyValue(n));
      g.fillStyle = '#14121c'; g.fillRect(r.x + v('--post') - 1, r.bottom - 3, 3, v('--up'));
    }
    if (!tag) return c;
    g.fillStyle = '#14121c'; g.fillRect(0, innerHeight - FOOT, innerWidth, tag);
    const s = getComputedStyle($('.ys-foot'));
    let f = parseFloat(s.fontSize) + 1;
    g.fillStyle = '#f2efe9'; g.textAlign = 'center';
    do g.font = `${--f}px ${s.fontFamily}`; while (f > 8 && g.measureText(year.url).width > innerWidth - 24);
    g.fillText(year.url, innerWidth / 2, innerHeight - FOOT + tag / 2 + f * 0.34);
    return c;
  }
  const small = c => { // (its middle, cropped to the shape of the others)
    const t = document.createElement('canvas'), x = t.getContext('2d'); t.width = 288; t.height = 180;
    const w = Math.min(c.width, c.height * 1.6), h = w / 1.6;
    x.imageSmoothingQuality = 'high'; x.drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, 288, 180);
    return t;
  };
  const picture = (i, format, k, named) => drawPage(format, year, pages[i], capture, { k, who: named && pages[i].id === 'people' ? friend : -1 });
  async function fill() {
    for (const i of [at, ...shots.keys()]) {
      if (i > far || shots[i].taken) continue;
      await new Promise(r => setTimeout(r, 30));
      if (!shooting || ended) return;
      snap(i);
    }
  }
  function shoot() {
    if (shooting) return;
    shooting = true;
    look = () => { if (!ended) offer(seen()); };
  }
  const repo = `${year.owner ? `${year.owner}/` : ''}${year.repo}`;
  function offer(now) {
    openShareDialog({ info: { owner: year.owner, repo: year.repo }, year, link: year.link, filename, moment: {
      at: NOW, draw: async (i, ...how) => i === NOW ? now : picture(i, ...how), shown: fill,
      pages: [{ i: NOW, label: tr('as you see it', '当前画面'), thumb: small(now), asIs: true }].concat(pages.slice(0, far + 1).map((p, i) => ({ i, label: p.id === 'verdict' ? tr('the whole year', '全年') : p.kicker, thumb: shots[i] }))),
      who: i => pages[i]?.id === 'people' && friend >= 0 ? year.folk[friend].name : null,
      name: (i, format) => i === NOW ? `${filename}-${year.year}-${at + 1}-${pages[at].id}.png` : `${filename}-${year.year}-${i + 1}-${pages[i].id}-${format}.png`,
      said: i => { const p = pages[i === NOW ? at : i]; return p.id === 'verdict' ? yearPosts(year, repo, LANG) : pagePosts(p, year, repo, LANG); },
      closed: () => { shooting = false; if (later) { recount(later); later = null; loadFaces(year.folk).catch(() => {}); } if (!ended) box.focus(); },
    } });
  }
  const flash = (b, msg) => { b.dataset.was ??= b.textContent; b.textContent = msg; clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = b.dataset.was; }, 1600); };
  $('[data-a=save]').onclick = shoot;
  // (it waits meanwhile, and goes on after if it was going)
  $('[data-a=share]').onclick = () => {
    const still = paused;
    sharing = true; setPaused(true);
    openWords({ ways: yearPosts(year, repo, LANG), link: year.link, closed: () => { sharing = false; if (!ended) setPaused(still); } });
  };
  $('[data-a=link]').onclick = async e => {
    setPaused(true);
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(year.link); flash(b, tr('link copied', '链接已复制')); }
    catch { prompt(tr('Copy this link:', '复制这个链接：'), year.link); }
  };
  measure();
  box.focus();
  go(0);
  stage.play(frame);
  // (the year's name came: its card is drawn again, unless it's being read already)
  // GitHub said whose accounts they are, and names that turned out to be one person's are counted as one: the
  // year's told on with the new counts, from wherever it's got to. (Not while a picture of it is being
  // looked at: then it waits till that's put away.) count: gives the year as it is now
  let later = null;
  function recount(count) {
    if (ended) return;
    if (shooting) { later = count; return; }
    const { pages: now, ...rest } = count(), was = year.folk, had = pages[at], told = new Set(pages.slice(0, far + 1).map(p => p.id));
    const place = i => i < 0 ? -1 : rest.folk.findIndex(p => p.ids.includes(was[i].ids[0])), up = place(met);
    pages.splice(0, pages.length, ...retold(pages, now, at));
    at = pages.findIndex(p => p.id === had.id); far = pages.findLastIndex(p => told.has(p.id));
    Object.assign(year, rest);
    while (bars.length > pages.length) bars.pop().parentNode.remove();
    while (bars.length < pages.length) { const i = bars[0].parentNode.cloneNode(true); knob.before(i); bars.push(i.firstChild); }
    shots.length = 0; shots.push(...pages.map(blank));
    // (whoever's been introduced has been: the rest come after them)
    const met1 = [...new Set(greeted.filter((_, j) => `meet${j}` in done).map(place))];
    greeted = [...met1, ...notable(year.folk, 3).filter(i => !met1.includes(i))].slice(0, 3);
    friend = place(friend);
    lineUp();
    if (up >= 0) meet(up);
    if (pages[at].id !== 'verdict') shownText = '';
    if ('light' in done && pages[at].view.lit) stage.light(pages[at].view.lit);
    write();
  }
  // (look: the last page's view, which goes by the name; unless that page is up)
  return { renamed(look) {
    if (ended || words?.canvas.classList.contains('on')) return;
    if (pages[at].id !== 'verdict') { year.view = pages.at(-1).view = look; year.lit = !!look.lit; }
    write();
  }, recount };
}
