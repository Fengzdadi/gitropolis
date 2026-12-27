// The year in review, played in the city itself: the clock is wound back to New Year's Day and runs
// through the year once, buildings going up and coming down as it passes, while the camera goes from one
// thing worth seeing to the next: the busiest day, the building worked on most, everyone who was there,
// and last what kind of year it was. Nothing cuts: each page starts from where the one before left the
// camera, the clock and the lights. Any page can be saved or shared as a picture of its own.
// Music goes with it for whoever turns the sound on: it starts out silent, and what's saved or shared has none.
// (What the pages say: year.js. How the pictures look: card.js. The city's side of it: main.js's yearStage.
// The music: tune.js and band.js.)
import { drawPage, yearWords, FORMATS } from './card.js';
import { inShort } from './year.js';
import { tr } from './words.js';
import { canvasPNG } from './png.js';
import { gatheringOf, loadFaces } from './people.js';

const HOLD = { opening: 3.6, people: 5.8 }, USUAL = 4; // how long a page stays, once it's there
const TOP = 44, FOOT = 56, NEXT = 56; // the bars over the city, and on the last page the row over the lower one, in pixels (as index.html has them)
const M = 36, PANEL = 384; // the panel, in its design's units (as card.js has the card's)
const ARRIVE = 2.4, CHEER = 3.6; // the people: they've all set off by, and the cheer goes round at
const BACK = 2.6; // the long quiet: when it's said that somebody came back
const TURN = 4.4; // round the clock: how long the night takes to go round
const ASK = 1.7; // how long the last page keeps its question up
const ease = k => k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, out = k => 1 - (1 - k) ** 3, unit = k => Math.min(1, Math.max(0, k));

// (the clock's own: it gets going, keeps one pace, and slows down again)
const steady = (k, r = 0.2) => k < r ? k * k / (2 * r) / (1 - r) : k > 1 - r ? 1 - (1 - k) ** 2 / (2 * r) / (1 - r) : (k - r / 2) / (1 - r);

// year: main.js's yearInfo; stage: its yearStage; capture: the city as a picture; closed: called once it's
// over; next: where the review of the repo someone typed is, or null (none: nobody's asked for one)
export function openStory({ year, capture, filename, stage, closed, next }) {
  const { pages } = year, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, was = document.activeElement;
  const box = document.createElement('div');
  box.id = 'year-story'; box.tabIndex = -1;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', `${year.year} ${tr('in review', '年度回顾')}`);
  box.innerHTML = `<div class="ys-top"><div class="ys-bars">${pages.map(() => '<i><b></b></i>').join('')}</div>
      <button data-a="sound" class="ys-sound" aria-pressed="false" hidden></button><button data-a="pause" aria-label="${tr('Pause', '暂停')}">❚❚</button><button data-a="close" aria-label="${tr('Close', '关闭')}">×</button></div>
    <canvas class="ys-lawn"></canvas>
    <div class="ys-panel" aria-hidden="true"><div class="ys-in"><p class="ys-head"></p><p class="ys-kick"></p><p class="ys-big"></p><div class="ys-track" hidden><div class="ys-months">${year.months.map((n, i) => `<div><i style="height:${n ? Math.max(6, n / Math.max(...year.months) * 100) : 0}%"></i><span>${tr('JFMAMJJASOND'[i], i + 1)}</span></div>`).join('')}</div><b></b></div><div class="ys-lines"></div></div></div>
    <button class="ys-go back" aria-label="${tr('Previous page', '上一页')}"></button><button class="ys-go" aria-label="${tr('Next page', '下一页')}"></button>
    ${next ? `<form class="ys-next"><label for="ys-repo">${tr('and yours?', '你的仓库呢？')}</label><input id="ys-repo" placeholder="owner/repo" autocomplete="off" autocapitalize="off" spellcheck="false"><button>${tr('play it', '看回顾')}</button></form>` : ''}
    <div class="ys-foot"><div class="ys-shapes" role="group" aria-label="${tr('Shape of the image', '图片形状')}">${Object.entries(FORMATS).map(([f, { name }]) => `<button data-f="${f}">${name}</button>`).join('')}</div>
      <button data-a="share" hidden>${tr('share…', '分享…')}</button><button data-a="save">${tr('save image', '保存图片')}</button><button data-a="copy">${tr('copy image', '复制图片')}</button><button data-a="link">${tr('copy link', '复制链接')}</button></div>
    <div class="ys-say" role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></div>`;
  document.body.append(box);
  const $ = s => box.querySelector(s), bars = [...box.querySelectorAll('.ys-bars b')], panel = $('.ys-panel'), lawn = $('.ys-lawn'), lg = lawn.getContext('2d');
  const track = $('.ys-track'), months = [...box.querySelectorAll('.ys-months div')], line = $('.ys-track b');
  $('.ys-head').textContent = `${year.owner ? `${year.owner}/` : ''}${year.repo} · ${year.year}`;
  loadFaces(year.folk).catch(() => {}); // (they're a while off yet; whoever has no face by then has one drawn)

  // ---- what the window has room for
  // (foot: what the last page's words end above. Beside the city they're clear of whose is next; over it they aren't)
  let wide, u, W, H, foot, gather, words = null, wordsFor = 0;
  function measure() {
    const rh = innerHeight - TOP - FOOT;
    wide = innerWidth / rh > 0.95;
    foot = FOOT + (next && !wide ? NEXT : 0);
    u = wide ? Math.min(rh / 630, innerWidth / 900) : innerWidth / 1080;
    W = innerWidth / u; H = rh / u;
    // (standing up, the design's type is 1.7 times as big: see card.js)
    box.style.setProperty('--u', `${wide ? u : u * 1.7}px`);
    Object.assign(panel.style, { left: `${M * u}px`, top: `${TOP + (wide ? M : M * 0.6) * u}px`, width: `${(wide ? PANEL : 1080 - M * 2) * u}px` });
    const fresh = year.newcomers && !year.founded ? new Set(year.folk.filter(p => p.t >= year.from && p.t < year.to)) : null;
    gather = year.folk.length ? gatheringOf(year.folk, innerWidth, Math.round(rh * (wide ? 0.42 : 0.36)), Math.round(Math.min(72, rh * 0.11)), fresh) : null;
    if (gather) { lawn.width = gather.w; lawn.height = gather.h; lawn.style.width = `${gather.w}px`; lawn.style.height = `${gather.h}px`; }
    shownText = '';
    write();
  }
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
  // the camera for a page: clear of the bars, the panel and the lawn (shares of the window)
  function shot(page) {
    const rh = innerHeight - TOP - foot, below = FOOT + (page.id === 'people' && gather ? gather.h : page.id === 'verdict' && next ? NEXT : 0) + 16;
    let bands = { top: (TOP + 14) / innerHeight, bottom: below / innerHeight, left: 20 / innerWidth, right: 20 / innerWidth };
    if (!wide) bands.top = (TOP + 430 * u) / innerHeight;
    else if (page.id === 'verdict') bands.left = (M * 2 + PANEL) * u / innerWidth;
    else bands.corner = { x: ((M + PANEL) * u + 24) / innerWidth, y: (TOP + (M + 280) * u + 12) / innerHeight };
    if (page.id === 'verdict' && !wide && words) bands = { top: (TOP + words.bands.top * rh) / innerHeight, bottom: (foot + words.bands.bottom * rh) / innerHeight };
    return stage.shot(page.view, bands);
  }

  // ---- the words. They're a function of where the telling is, so it can be stopped, or turned back, anywhere
  let shownText = '';
  // (whole: the big line as it will be, which its size and the panel's height are worked out from)
  function say(kick, big, whole, lines, shown) {
    const key = [kick, whole, track.hidden, ...lines].join('\n');
    if (key !== shownText) {
      shownText = key;
      $('.ys-kick').textContent = kick;
      $('.ys-lines').replaceChildren(...lines.map(l => { const p = document.createElement('p'); p.textContent = l; return p; }));
      const b = $('.ys-big'), room = $('.ys-in').clientWidth - parseFloat(getComputedStyle($('.ys-in')).paddingLeft) * 2, px = 76 * u * (wide ? 1 : 1.7);
      b.style.fontSize = `${px}px`; b.textContent = whole; b.style.display = 'inline-block';
      const w = b.offsetWidth; b.style.display = '';
      if (w > room) b.style.fontSize = `${Math.max(14, px * room / w)}px`;
      panel.style.height = `${$('.ys-in').offsetHeight + panel.offsetHeight - panel.clientHeight}px`;
    }
    if ($('.ys-big').textContent !== big) $('.ys-big').textContent = big;
    [...$('.ys-lines').children].forEach((p, i) => p.classList.toggle('on', i < shown));
  }
  // While the clock runs the words stand still: a date ticking over a dozen times a second can't be read,
  // it only flickers. The year goes by on the row of months instead, each filling up as its work is done.
  function tell(page, there, passing) {
    const inYear = T => T >= year.from - 1 && T < year.to, within = inYear(from.at) && inYear(to.at), run = there < 0 && passing;
    track.hidden = !(run && within);
    if (run && within) {
      const d = new Date(Math.max(year.from, stage.at) * 1000), m = d.getUTCMonth();
      const now = m + (d.getUTCDate() - 1 + d.getUTCHours() / 24) / new Date(Date.UTC(year.year, m + 1, 0)).getUTCDate();
      line.style.transform = `scaleX(${now / 12})`;
      months.forEach((el, i) => { el.firstChild.style.transform = `scaleY(${unit(now - i)})`; el.classList.toggle('on', now >= i); });
      return say(tr('the year goes by', '这一年'), `${year.year}`, `${year.year}`, [], 0);
    }
    if (run) return say(to.at < from.at ? tr('winding back to', '倒回') : tr('on the way to', '前往'), `${year.year}`, `${year.year}`, [], 0);
    if (page.id === 'verdict') return say(tr('the whole year', '全年'), ...Array(2).fill(tr(`${year.commits.toLocaleString('en')} commit${year.commits === 1 ? '' : 's'}`, `${year.commits.toLocaleString('en')} 次提交`)), [], 0);
    const { kicker, big, lines } = page, since = calm ? 99 : Math.max(0, there);
    const now = page.id === 'top' ? big.slice(0, Math.ceil(since * 24)) : big;
    const after = page.id === 'people' ? 1 : 0.4, next = page.id === 'gap' ? BACK - after : 0.6;
    say(kicker, now, big, lines, since < after ? 0 : 1 + Math.floor((since - after) / next));
  }

  // ---- the telling
  // t: seconds into the page; travel: how many of them it takes to get there
  let at = -1, t = 0, travel = 0, from = null, to = null, warp = null, gain = 0, curve = ease, done = {}, spun = 0, green = 0;
  let format = innerWidth < innerHeight ? 'story' : 'landscape', paused = false, held = false, ended = false, turns = 0, stopped = 0;
  // from one time to another, mostly by the calendar and a little by the work done: it lingers where
  // there's something to see, but never so that the months rush by after
  function warpOf(a, b) {
    const lo = Math.min(a, b), hi = Math.max(a, b), ev = year.times.filter(x => x > lo && x <= hi);
    const rank = x => { let l = 0, h = ev.length; while (l < h) { const m = (l + h) >> 1; if (ev[m] <= x) l = m + 1; else h = m; } return l; };
    return { n: ev.length, at(k) {
      if (k <= 0) return a; if (k >= 1) return b;
      if (!ev.length) return a + (b - a) * k;
      const p = b >= a ? k : 1 - k;
      let l = lo, h = hi;
      for (let i = 0; i < 40; i++) { const m = (l + h) / 2; if (0.8 * (m - lo) / (hi - lo) + 0.2 * rank(m) / ev.length < p) l = m; else h = m; }
      return h;
    } };
  }
  function go(i) {
    if (i < 0 || i >= pages.length) return;
    const page = pages[i], first = at < 0, back = i < at;
    // (turned while the camera's still on its way, it's already moving: it doesn't stop to set off again)
    curve = !first && t < travel ? out : ease;
    from = { ...stage.view, at: stage.at };
    to = { ...shot(page), at: Math.min(page.view.until - 1, year.end) };
    warp = warpOf(from.at, to.at);
    const days = Math.abs(to.at - from.at) / 86400;
    travel = calm ? 0 : first ? 2.6 : back ? 1.2 : days > 2 ? Math.min(6.4, 2.8 + days / 365 * 5) : Math.abs(Math.log(to.zoom / from.zoom)) < 0.01 ? 0.7 : 1.9; // (nowhere to go: straight to it)
    gain = first ? 0 : Math.min(0.8, 12 / (warp.n / Math.max(1, travel) || 1)); // (busier: each one dimmer)
    at = i; t = 0; done = {}; spun = 0; turns++;
    if (page.id !== 'verdict') { words?.canvas.classList.remove('on'); $('.ys-next')?.classList.remove('on'); }
    if (page.id !== 'top') stage.light(null);
    stage.finale(null);
    if (!page.view.snow) stage.snow(0);
    if (!page.view.night) stage.night(0);
    $('.ys-go.back').disabled = i === 0;
    $('.ys-say').textContent = page.id === 'verdict' ? '' : tr(`${page.kicker}: ${page.big}. ${page.lines.join(' ')}`, `${page.kicker}：${page.big}。${page.lines.join('')}`);
    if (calm) { stage.clock(to.at); stage.aim(to.center, to.zoom); stage.step(0, true); }
  }
  const once = (what, when, run) => { if (when && !done[what]) { done[what] = true; run(); } };
  // (in a straight line on the screen: going closer, the place it's going to stays put and grows)
  function move(e) {
    const zoom = Math.exp(Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * e), r = from.zoom / to.zoom;
    const k = Math.abs(r - 1) > 0.05 ? (1 - from.zoom / zoom) / (1 - r) : e;
    stage.aim(from.center.clone().lerp(to.center, k), zoom);
  }
  function frame(dt) {
    if (ended) return;
    const page = pages[at], still = paused || held, last = at === pages.length - 1;
    if (!still) t += dt;
    stopped = still ? stopped + dt : 0; // (a tap that turns the page isn't a stop)
    if (loud) band?.follow({ key: turns, id: page.id, still: stopped > 0.15, ahead });
    const k = travel ? unit(t / travel) : 1, there = t - travel, passing = Math.abs(to.at - from.at) > 2 * 86400;
    if (!still || k >= 1) {
      // (the clock gets there a little before the camera)
      const T = warp.at((curve === ease ? steady : curve)(unit(k / 0.92)));
      if (T !== stage.at) stage.clock(T, to.at > from.at ? gain : 0);
      move(curve(k));
    }
    // (what kind of year it was, acted out: see main.js's lastView)
    once('finale', (page.view.cranes || page.view.works) && (calm || there >= 0), () => stage.finale(page.view, calm));
    once('light', page.id === 'top' ? k > 0.55 : page.view.lit && there >= 0, () => stage.light(page.view.lit, page.id === 'top' ? 0 : 1.3));
    // night falls on the page about working after midnight, and it snows on the one about nobody coming
    // (once the clock's about there: neither goes with a year flying past)
    once('weather', (page.view.night || page.view.snow) && (there >= -0.8 || calm) && (calm || !page.view.wakes), () => { stage.night(page.view.night); stage.snow(page.view.snow); });
    // (round the clock: once, all the way round, held when the page is; not till a night before it's over)
    if (page.view.turn && (calm || there >= -0.7 && spun <= TURN && (spun || !stage.dark))) { if (!still) spun += dt; stage.turn(page.view.turn, calm ? null : unit(spun / TURN)); }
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
      lawn.style.transform = `translateY(${Math.round((1 - ease(green)) * gather.h)}px)`;
      lawn.style.filter = stage.dark ? `brightness(${1 - 0.6 * stage.dark})` : ''; // (day may only be breaking)
      lawn.style.visibility = green ? 'visible' : 'hidden';
      if (up && !still || up && calm) {
        const n = year.folk.length;
        lg.clearRect(0, 0, gather.w, gather.h);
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
    const whole = travel + (HOLD[page.id] ?? USUAL);
    bars.forEach((b, i) => { b.style.transform = `scaleX(${i < at ? 1 : i > at ? 0 : unit(t / whole)})`; });
    if (t >= whole && !last && !calm) go(at + 1);
  }
  // ---- the music. Nothing of it is fetched or worked out until the sound's turned on, and that takes a
  // click: a page may make no sound before one.
  let band = null, loud = false;
  const sound = $('[data-a=sound]');
  function setLoud(v) {
    loud = v;
    sound.textContent = v ? tr('♪ mute', '♪ 静音') : tr('♪ music', '♪ 放音乐');
    sound.setAttribute('aria-label', tr('Music', '音乐')); sound.setAttribute('aria-pressed', v); sound.classList.toggle('on', v);
    if (!v) return band?.hush(true);
    if (band) return; // (it goes on with the next frame)
    // (the player is made within the click, or Safari keeps it silent)
    const ctx = new AudioContext();
    ctx.resume();
    band = { follow() {}, hush() {}, close: () => ctx.close() };
    import('./band.js').then(({ openMusic }) => { if (ended) return; band = openMusic(ctx, year); if (!loud) band.hush(true); }, () => { band.close(); band = null; if (!ended) setLoud(false); });
  }
  if (window.AudioContext) { sound.hidden = false; sound.onclick = () => setLoud(!loud); setLoud(false); }
  // how things will stand s seconds from now, for a note that lasts a step: see tune.js
  const passed = T => { let l = 0, h = year.times.length; while (l < h) { const m = (l + h) >> 1; if (year.times[m] <= T) l = m + 1; else h = m; } return l; };
  function ahead(s, step) {
    const there = t + s - travel, days = (to.at - from.at) / 86400, runs = there < 0 && days > 2 && pages[at].id !== 'opening';
    const clock = s => warp.at((curve === ease ? steady : curve)(unit((t + s) / travel / 0.92)));
    return { there, runs, done: runs ? unit((t + s) / travel) : 1, commits: runs ? passed(clock(s + step)) - passed(clock(s)) : 0, card: there - (calm ? 0 : ASK) };
  }
  const setPaused = v => { paused = v; $('[data-a=pause]').textContent = v ? '▶' : '❚❚'; $('[data-a=pause]').setAttribute('aria-label', v ? tr('Play', '播放') : tr('Pause', '暂停')); };

  function close() {
    ended = true; box.remove(); stage.end(); band?.close();
    removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize);
    was?.focus?.(); closed?.();
  }
  // (while it's up its keys are its own, and the city behind it doesn't hear them)
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    e.stopPropagation();
    if (e.key === 'Escape') return close();
    if (e.target.matches?.('input') && e.key !== 'Tab') return; // (someone's typing)
    if (e.key === 'ArrowRight') go(at + 1);
    else if (e.key === 'ArrowLeft') go(at - 1);
    else if (e.key === 'm' && !sound.hidden) setLoud(!loud);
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
    b.onclick = e => { if (e.detail === 0 || performance.now() - down < 400) go(at + d); };
  }
  $('[data-a=close]').onclick = close;
  // whose city next: straight to its year
  if (next) $('.ys-next').onsubmit = e => {
    e.preventDefault();
    const to = next($('.ys-next input').value);
    if (to) location.href = to; else { flash($('.ys-next button'), 'owner/repo?'); $('.ys-next input').focus(); $('.ys-next input').select(); }
  };
  $('[data-a=pause]').onclick = () => setPaused(!paused);
  const shapes = () => box.querySelectorAll('[data-f]').forEach(b => { b.classList.toggle('on', b.dataset.f === format); b.setAttribute('aria-pressed', b.dataset.f === format); });
  box.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { format = b.dataset.f; shapes(); }; });
  shapes();

  // the page on show, as a picture (the telling waits while someone's busy with it)
  const picture = async () => canvasPNG(await drawPage(format, year, pages[at], capture));
  const name = () => `${filename}-${year.year}-${at + 1}-${pages[at].id}-${format}.png`;
  const flash = (b, msg) => { b.dataset.was ??= b.textContent; b.textContent = msg; clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = b.dataset.was; }, 1600); };
  $('[data-a=share]').hidden = !navigator.canShare?.({ files: [new File([new Uint8Array(1)], 'a.png', { type: 'image/png' })] });
  $('[data-a=share]').onclick = async () => {
    setPaused(true);
    const p = pages[at], repo = `${year.owner ? `${year.owner}/` : ''}${year.repo}`;
    const said = p.id === 'verdict' ? tr(`${year.year} in ${repo}: ${inShort(year)}`, `${repo} 的 ${year.year}：${inShort(year, 'zh')}`) : tr(`${year.year} in ${repo}, ${p.kicker}: ${p.big}`, `${repo} 的 ${year.year}，${p.kicker}：${p.big}`);
    try { await navigator.share({ files: [new File([await picture()], name(), { type: 'image/png' })], text: said, url: year.link }); } catch { /* cancelled */ }
  };
  $('[data-a=save]').onclick = async e => {
    setPaused(true);
    const b = e.currentTarget, a = document.createElement('a');
    try { a.download = name(); a.href = URL.createObjectURL(await picture()); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10e3); flash(b, tr('saved', '已保存')); }
    catch { flash(b, tr("couldn't save it", '没能保存')); }
  };
  $('[data-a=copy]').onclick = async e => {
    setPaused(true);
    const b = e.currentTarget;
    // (Safari wants the clipboard asked for within the click, the picture may follow)
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture() })]); flash(b, tr('copied', '已复制')); }
    catch { flash(b, tr("can't copy here", '这里不能复制')); }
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
  return { renamed() { if (!ended && !words?.canvas.classList.contains('on')) write(); } };
}
