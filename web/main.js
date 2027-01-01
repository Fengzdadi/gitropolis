import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy';
import { buildStudio } from './studio.js';
import { buildLayout, CITY_KINDS } from './layouts.js';
import { MOVE } from './architecture.js';
import { planWall, foundingEnd } from './walls.js';
import { createPixelPipeline, BAND } from './pixel.js';
import { rubbleMesh, RUBBLE_VERTEX } from './rubble.js';
import { buildCranes, CRANES } from './cranes.js';
import { PERF, HEAP, timed } from './perf.js';
import { startWaiting } from './waiting.js';
import { openShareDialog, drawCard } from './card.js';
import { yearsOf, yearOf, pagesOf, defaultYear, yearNow, called } from './year.js';
import { titlesOf } from './titles.js';
import { nth } from './nth.js';
import { crowdOf, takenOver, learn, paceOf, arrived, namedOf, loadFaces, gatheringOf, drawSigns, UNJOINED } from './people.js';
import { canvasPNG } from './png.js';
import { beatOf } from './pace.js';
import { LANG, tr, CITY_PHRASE, CITY_PHRASE_ZH, reasonZh, troubleZh, helpWith } from './words.js';

const params = new URLSearchParams(location.search);
// when filming, any error on the page goes straight back to the CLI (rather than a silent 90s wait);
// in the live view it replaces the loading message
const fail = msg => {
  if (params.get('record')) fetch('/fail', { method: 'POST', body: String(msg) }).catch(() => {});
  const l = document.getElementById('loading');
  if (l) { l.textContent = `${tr("couldn't build the city: ", '没能建成这座城：')}${msg}`; l.style.display = 'block'; }
};
addEventListener('error', e => fail(e.message || e.error));
addEventListener('unhandledrejection', e => fail(e.reason?.stack || e.reason));
// pixel | maquette | plan | nocturne | neon (the original prototype) | chip (the easter egg)
// a visit that names no style is pixel, except one in 100,000 that rolls chip and keeps ?style=chip, so it can be shared
// (never a share card or a recording: those are made, not visited; an empty ?style= names none either)
const STYLE = params.get('style') || (!params.has('card') && !params.has('record') && Math.random() < 1e-5 ? 'chip' : 'pixel');
if (!params.get('style') && STYLE === 'chip') { params.set('style', STYLE); history.replaceState(null, '', `${location.pathname}?${params}${location.hash}`); }
const NEON = STYLE === 'neon';
const PIXEL = STYLE === 'pixel';
// art-pixel size in screen pixels, and how far to zoom in (close-ups frame the city's landmark)
const CARD = params.get('card'); // (just a share card: see the end)
const PIXEL_SIZE = Math.max(1, Math.round((+params.get('px') || 1) * 4) / 4); // one art pixel per screen pixel unless ?px= asks for chunkier (quarter steps)
const ZOOM = +params.get('zoom') || 1;
const route = /^\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(location.pathname);
// where the city of the repo someone typed is ("owner/repo", or a link to it on GitHub): its page, or
// its year in review; null for anything else
const pageOf = (typed, year) => {
  const m = /(?:github\.com\/)?([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#].*)?$/.exec(typed.trim());
  // (a language asked for in the address goes along)
  const ask = [year && `year=${yearNow()}`, params.has('lang') && `lang=${LANG}`].filter(Boolean).join('&');
  return m && `/${m[1]}/${m[2]}${ask && `?${ask}`}`;
};
const loadingEl = document.getElementById('loading');
if (STYLE === 'pixel') document.body.classList.add('waiting');
// a little building site to watch while the city is surveyed (a first visit can take a minute)
let stopWaiting = () => {};
if (route) stopWaiting = startWaiting(loadingEl, `${tr('surveying', '正在勘测')} ${route[1]}/${route[2]}`);
// the city was asked for by index.html, while this code was still loading
const resp = await window.__city;
const isJSON = (resp.headers.get('content-type') || '').includes('json');
if (!resp.ok || (!route && !isJSON)) {
  // no city here: the hosted site's front door
  stopWaiting();
  loadingEl.style.display = 'none';
  document.getElementById('landing').style.display = 'grid';
  const review = document.getElementById('go-year');
  review.textContent = `${yearNow()} ${tr('in review', '年度回顾')}`;
  if (params.has('lang')) for (const a of document.querySelectorAll('#landing .eg a')) a.search = new URLSearchParams([...new URLSearchParams(a.search), ['lang', LANG]]);
  document.getElementById('go').onsubmit = e => {
    e.preventDefault();
    const to = pageOf(document.getElementById('repo').value, e.submitter === review);
    if (to) location.href = to; else document.getElementById('repo').focus();
  };
  if (route) {
    // a repo was asked for and there's no city of it: why, what to do, and its name to put right or try again
    const why = isJSON ? (await resp.json().catch(() => ({}))).error : `the server said ${resp.status}`;
    const said = document.querySelector('#landing .why'), typed = document.getElementById('repo');
    said.querySelector('b').textContent = tr(why || "couldn't build that city", troubleZh(resp.status, why));
    said.querySelector('p').innerHTML = helpWith(resp.status);
    said.hidden = false; document.querySelector('#landing .pitch').hidden = true;
    typed.value = `${route[1]}/${route[2]}`;
    if (resp.status === 404 || resp.status === 400) typed.select();
  }
  await new Promise(() => {}); // nothing more to do on this page
}
const data = await resp.json();
globalThis.gc?.();
const BASE_HEAP = performance.memory ? performance.memory.usedJSHeapSize / 1e6 : 0; // after loading + parsing city.json
const span = Math.max(1, data.end - data.start);
const t01 = t => (t - data.start) / span;
// where the clock stands when everything begun by then (0..1 of the way) is up. (Before the first commit it's
// out of reach of any of it: not even the land's laid)
const clockOf = v => v < 0 ? -1 : Math.min(1, v * 0.97 + 0.03);
// The files deleted lately stand in the city too, until the day they went: then they come down and
// leave a cleared lot. Lately is the window the scanner calls a file new in; the most recent go
// first when there are many (never more lots than a quarter of the city's buildings).
// They go after the files here, so the indices in commits and imports stay what they were.
const LIVE = data.files.length;
const DAY = 86400, recent = Math.max(span * 0.02, 21 * DAY);
const lately = (data.gone || []).filter(g => data.end - g.died <= recent);
const gone = lately.slice(Math.max(0, lately.length - Math.ceil(LIVE / 4)));
const files = data.files.concat(gone.map(g => ({ ...g, imp: [], gone: true })));
const N = files.length;

// ------------------------------------------------------------ layout
const SIZE = 1000;
const est = SIZE / Math.sqrt(Math.max(N, 4));

const tree = { name: data.name, children: [], m: new Map() };
files.forEach((f, i) => {
  const parts = f.p.split('/');
  let n = tree;
  for (let k = 0; k < parts.length - 1; k++) {
    let c = n.m.get(parts[k]);
    if (!c) { c = { name: parts[k], children: [], m: new Map() }; n.m.set(parts[k], c); n.children.push(c); }
    n = c;
  }
  n.children.push({ name: parts.at(-1), i });
});
// merge single-directory chains (src/flask -> one district)
(function collapse(n) {
  if (!n.children) return;
  while (n.children.length === 1 && n.children[0].children) {
    const c = n.children[0];
    n.name += '/' + c.name;
    n.children = c.children;
  }
  n.children.forEach(collapse);
})(tree);

const root = hierarchy(tree)
  .sum(d => d.i !== undefined ? Math.sqrt(files[d.i].loc) + 3 : 0)
  .sort((a, b) => b.value - a.value);
treemap()
  .tile(treemapSquarify.ratio(1))
  .size([SIZE, SIZE])
  .paddingOuter(d => d.depth === 0 ? est * 0.6 : est * Math.max(0.12, 0.35 - d.depth * 0.08))
  .paddingInner(d => d.children.some(c => c.children)
    ? est * Math.max(0.3, 1.0 - d.depth * 0.25)
    : est * 0.16)(root);

const leaves = root.leaves().filter(l => l.data.i !== undefined);
const lotSides = leaves.map(l => Math.min(l.x1 - l.x0, l.y1 - l.y0)).sort((a, b) => a - b);
let unit = lotSides[Math.floor(lotSides.length / 2)] || est;
const locs = data.files.map(f => f.loc).sort((a, b) => a - b);
const medianLoc = locs[Math.floor(locs.length / 2)] || 1;
let plateStep = unit * 0.05;
const cx = SIZE / 2, cz = SIZE / 2;

const HUES = [0.53, 0.86, 0.74, 0.11, 0.38, 0.95, 0.6, 0.47, 0.03, 0.68];
root.hue = 0.78;
(root.children || []).filter(c => c.children).forEach((c, k) => { c.hue = HUES[k % HUES.length]; });
root.each(n => { if (n.hue === undefined) n.hue = n.parent.hue; });

const inDeg = new Array(N).fill(0);
// outside a port, infrastructure files never become the city's landmark (a chart's values.yaml isn't downtown)
const PORT = (params.get('city') || 'auto') === 'auto' ? data.identity?.city === 'port' : params.get('city') === 'port';
files.forEach(f => f.imp.forEach(j => { if (PORT || files[j].a?.r !== 'infra') inDeg[j]++; }));
// the city's one landmark, for the planner, the architect and the camera alike: the most-imported file
// (the first of a tie; the first file when nothing imports anything; never one that's been deleted)
let hub = 0;
for (let i = 1; i < LIVE; i++) if (inDeg[i] > inDeg[hub]) hub = i;
const maxChurn = files.reduce((m, f) => Math.max(m, f.churn), 1);

// per-file render info
const B = files.map(() => ({}));
for (const l of leaves) {
  const f = files[l.data.i];
  const w = l.x1 - l.x0, d = l.y1 - l.y0;
  const set = Math.min(w, d) * 0.14;
  const rel = f.loc / medianLoc;
  const b = B[l.data.i];
  b.x = (l.x0 + l.x1) / 2 - cx;
  b.z = (l.y0 + l.y1) / 2 - cz;
  b.w = Math.max(w - set * 2, unit * 0.1);
  b.d = Math.max(d - set * 2, unit * 0.1);
  b.y = l.parent.depth * plateStep;
  b.h = Math.min(unit * (0.5 + 1.3 * Math.pow(rel, 0.6)), unit * 9);
  b.hue = l.hue;
  b.born = t01(f.born);
}
// when each comes down (2: never), at the end of the timeline at the latest (a deletion can be the last commit)
B.forEach((b, i) => { b.died = files[i].gone ? Math.min(1, t01(files[i].died)) : 2; });

// city planners (lit styles only): ?city=auto picks the repo's own archetype, ?city=classic keeps the treemap;
// a circuit board (?style=chip) has the one plan, whatever the city
const CITY = params.get('city') || 'auto';
const cityKind = NEON ? null : STYLE === 'chip' ? 'board' : CITY === 'classic' ? null : CITY === 'auto' ? data.identity?.city : CITY;
const layout = cityKind && (CITY_KINDS.includes(cityKind) || cityKind === 'board') ? timed('layout', () => buildLayout(cityKind, { files, inDeg, hub, SIZE, frontAz: PIXEL ? 45 : undefined })) : null;
if (layout) {
  unit = layout.unit;
  plateStep = unit * 0.06;
  const base = (layout.groundIsWater ? plateStep * 0.8 : 0) + plateStep;
  files.forEach((f, i) => {
    const l = layout.lots[i] || { x: 0, z: 0, w: 0.001, d: 0.001, rot: 0 };
    Object.assign(B[i], { x: l.x, z: l.z, w: l.w * 0.88, d: l.d * 0.88, rot: l.rot, y: base + (l.y || 0), h: Math.max(layout.heights[i], unit * 0.1) });
  });
}
// an old walled city (twenty years on, its founding files still standing) keeps its old town behind a
// wall, whatever the plan; it goes up when the founding years end (not on the circuit board, which is
// no city: it has no old town to wall)
const wall = layout && STYLE !== 'chip' && data.identity?.states?.some(s => s.id === 'walled')
  ? timed('wall', () => { const until = foundingEnd(data), w = planWall({ layout, files, until }); return w && { ...w, born: Math.max(0, t01(until)) }; })
  : null;

// ------------------------------------------------------------ renderer
// ?record=1&w=1920&h=1080&fps=30&dur=20 → deterministic frame capture driven by the CLI
const REC = params.get('record') ? {
  w: +params.get('w') || 1920, h: +params.get('h') || 1080,
  fps: +params.get('fps') || 30, dur: +params.get('dur') || 20,
  still: !!params.get('still'), shot: params.get('shot') || 'hero', hud: params.get('hud') !== '0',
  fixed: !!params.get('static'), bench: !!params.get('bench'), // camera holds the establishing shot (GIFs compress far better)
  people: !!params.get('people'), // films: who came when
} : null;
const viewW = () => REC ? REC.w : innerWidth;
const viewH = () => REC ? REC.h : innerHeight;

// pixel art draws the city off screen and puts only a full-screen quad on the canvas: multisampling it
// would cost a screen-sized buffer per sample and change no pixel
const renderer = new THREE.WebGLRenderer({ antialias: !PIXEL, powerPreference: 'high-performance', preserveDrawingBuffer: !!REC });
// Pixel art has the canvas at the screen's own pixels, all of them, on a phone with three to the point or
// in a window zoomed to 125% as well: a canvas of any other size is stretched to fit, and every edge in it
// goes soft. (It costs little: the city is drawn at the art's size, whatever the canvas's.)
const sizeCanvas = () => {
  const pr = REC ? (PIXEL ? 1 : 1.5) : Math.min(devicePixelRatio, PIXEL ? 4 : 2); // 1.5x supersampling when filming (pixel art does its own)
  renderer.setPixelRatio(pr);
  const whole = n => PIXEL && !REC ? (Math.ceil(n * pr - 1e-3) + 1e-3) / pr : n; // (no half a screen pixel left over)
  renderer.setSize(whole(viewW()), whole(viewH()), !REC);
  if (PIXEL) renderer.domElement.style.imageRendering = 'pixelated'; // (a zoomed window's sizes come out a hair off)
};
sizeCanvas();
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);
// A phone that sends the tab to the background (or a GPU reset) can take the WebGL context away. The
// city's geometry lives only on the GPU once uploaded (see buildCityMesh), so it can't be put back as
// it was: reload the page instead, once it's in view again. Only once until a city has stayed on screen
// for 15 s (the loop clears the mark): a city too big for the GPU loses it again while uploading, however
// long that takes, and would otherwise reload round and round.
renderer.domElement.addEventListener('webglcontextlost', () => {
  if (REC) return fail('the browser lost the WebGL context');
  let again = false;
  try { again = !!sessionStorage.getItem('gitropolis.lost'); } catch { /* no storage: reload anyway */ }
  if (again) {
    const n = document.getElementById('note');
    n.textContent = tr('the graphics card keeps resetting — reload the page to see the city again', '显卡一直在重置，刷新页面可以再看到这座城');
    n.classList.add('show');
    return;
  }
  const reload = () => {
    if (document.hidden) return;
    try { sessionStorage.setItem('gitropolis.lost', '1'); } catch { /* as above */ }
    location.reload();
  };
  renderer.domElement.addEventListener('webglcontextrestored', reload);
  document.addEventListener('visibilitychange', () => setTimeout(reload, 500));
  setTimeout(reload, 1000);
});

const scene = new THREE.Scene();
const FOG = new THREE.Color(0.055, 0.02, 0.1);
const fogDensity = 0.75 / SIZE;
scene.background = new THREE.Color(0.012, 0.006, 0.03);

// pixel art is drawn in true isometric: an orthographic camera, no perspective
const ISO_H = SIZE * 0.36;
const camera = PIXEL
  ? new THREE.OrthographicCamera(-ISO_H * viewW() / viewH(), ISO_H * viewW() / viewH(), ISO_H, -ISO_H, -SIZE * 6, SIZE * 6)
  : new THREE.PerspectiveCamera(50, viewW() / viewH(), SIZE * 0.004, SIZE * 12); // (any nearer, and from across the city the water can't be told from the ground just under it)
// big cities: start closer and lower so it reads as a skyline, not a carpet
const camK = N > 1000 ? 0.42 : N > 300 ? 0.6 : 0.8;
camera.position.set(SIZE * camK, SIZE * camK * (N > 1000 ? 0.45 : 0.68), SIZE * camK);
camera.lookAt(0, 0, 0);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = unit * 2;
controls.maxDistance = SIZE * 2.5;
controls.autoRotate = STYLE !== 'chip'; // a board is read from above, not spun
controls.autoRotateSpeed = 0.35;
let userMoved = false; // once you've panned or zoomed, a window resize doesn't snap the view back
controls.addEventListener('start', () => { controls.autoRotate = false; userMoved = true; });
// pixel art stays isometric: drag pans, scroll zooms, no orbiting
if (PIXEL) {
  controls.autoRotate = false;
  controls.enableRotate = false;
  controls.screenSpacePanning = true;
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.minZoom = 0.5; controls.maxZoom = 12;
}

// each planned city has its own establishing shot: azimuth, elevation, distance (× SIZE) and a target
// Pixel art keeps the classic 2:1 isometric angle; what changes per city is the framing. Frame what
// is actually built (every building, base and top, and every block), not the map with its water and
// margins: centre it on screen, leave a margin, keep clear of the title above.
const ISO_DIR = (() => { const A = Math.PI / 4, E = Math.PI / 6; return new THREE.Vector3(Math.cos(E) * Math.cos(A), Math.sin(E), Math.cos(E) * Math.sin(A)); })();
let FIT = null;
function fitFrame(aspect = viewW() / viewH(), bands = clearBands(), only = null) { // (only: frame just these buildings)
  const cam = camera.clone();
  cam.position.copy(ISO_DIR).multiplyScalar(SIZE * 2); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const inv = cam.matrixWorldInverse, v = new THREE.Vector3();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const pts = bands.corner && [];
  const add = (x, y, z) => { v.set(x, y, z).applyMatrix4(inv); pts?.push([v.x, v.y]); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); };
  B.forEach((b, i) => {
    if (!(b.w > 0.01) || !Number.isFinite(b.x) || only && !only.has(i)) return;
    for (const sx of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) add(b.x + sx * b.w, b.y, b.z + sz * b.d);
    add(b.x, b.y + b.h, b.z);
  });
  if (!only) for (const bl of layout?.blocks || []) for (const [x, z] of bl.poly) add(x, plateStep + (bl.h || 0), z);
  if (!Number.isFinite(x0)) return { center: new THREE.Vector3(), zoom: 1 };
  const { top, bottom, left = 0, right = 0 } = bands;
  if (pts) return aroundCorner(pts, { x0, x1, y0, y1 }, bands, aspect, cam);
  // the city may use 90% of the width and what's left of the height between the title and the timeline
  const freeW = Math.max(0.3, 1 - left - right) * 0.9, freeH = Math.max(0.3, 1 - top - bottom) * 0.94;
  const zw = 2 * ISO_H * aspect * freeW / Math.max(x1 - x0, 1e-6), zh = 2 * ISO_H * freeH / Math.max(y1 - y0, 1e-6);
  // full-bleed cards fill the frame instead, cropping the city's far corners (but zooming in at most `fill` times)
  const zoom = bands.fill ? Math.min(Math.max(zw, zh), Math.min(zw, zh) * bands.fill) : Math.min(zw, zh);
  const halfH = ISO_H / zoom, halfW = halfH * aspect;
  const c = new THREE.Vector3((x0 + x1) / 2 - halfW * (left - right), (y0 + y1) / 2 + halfH * (top - bottom), -SIZE * 2).applyMatrix4(cam.matrixWorld);
  return { center: c, zoom, aspect, h: viewH() };
}
// The same, clear of a panel in the top left corner (bands.corner: the shares of the window it reaches
// across and down to) rather than of all that's beside or below it: the city fits into the L that's left.
function aroundCorner(pts, { x0, x1, y0, y1 }, { top, bottom, left = 0, right = 0, corner }, aspect, cam) {
  // only its upper left outline can run into the panel: the points with nothing both further left and higher
  pts.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const edge = [];
  for (const p of pts) if (!edge.length || p[1] > edge.at(-1)[1]) edge.push(p);
  const H = 2 * ISO_H, W = H * aspect; // the window at zoom 1
  // at this zoom, k of the way from the middle of the free room to its bottom right: where the window's
  // middle is over the city, or null if the panel would cover some of it
  const place = (zoom, k) => {
    const w = W / zoom, h = H / zoom, slackX = w * (1 - left - right) - (x1 - x0), slackY = h * (1 - top - bottom) - (y1 - y0);
    if (slackX < 0 || slackY < 0) return null;
    const wx = x0 - w * left - slackX * (0.5 + k / 2), wy = y1 + h * top + slackY * (0.5 + k / 2); // the window's top left corner
    return edge.some(([x, y]) => x < wx + w * corner.x && y > wy - h * corner.y) ? null : [wx + w / 2, wy - h / 2];
  };
  let lo = 1e-3, hi = 1e3;
  for (let i = 0; i < 40; i++) { const m = Math.sqrt(lo * hi); if (place(m, 1)) lo = m; else hi = m; }
  const zoom = lo * 0.96;
  let k = 0;
  while (k < 1 && !place(zoom, k)) k = Math.min(1, k + 0.05);
  const [x, y] = place(zoom, k) ?? [(x0 + x1) / 2, (y0 + y1) / 2];
  return { center: new THREE.Vector3(x, y, -SIZE * 2).applyMatrix4(cam.matrixWorld), zoom, aspect, h: viewH() };
}
// the share of the screen height the overlays take at the top (title, date) and the bottom (timeline,
// links); recordings have no overlays, only the title painted into the frame
let footBand = 0; // (how much of a recording's height that lawn takes)
function clearBands() {
  // the title block, painted into the frame (and in a film of who joined, the lawn they gather on)
  if (REC) return REC.hud ? { top: 0.24, bottom: 0.04 + footBand } : { top: 0.05, bottom: 0.05 };
  const H = innerHeight, pad = 14;
  let top = 0, bottom = 0;
  for (const el of document.querySelectorAll('#hud, #date, #bar, #links')) {
    const r = el.getBoundingClientRect();
    if (!r.height) continue;
    if (r.top + r.height / 2 < H / 2) top = Math.max(top, r.bottom + pad);
    else bottom = Math.max(bottom, H - r.top + pad);
  }
  return { top: top / H, bottom: bottom / H };
}
function aimPixel(center, zoom) {
  controls.minZoom = Math.min(0.5, zoom * 0.8); // a phone needs to zoom out further to see the whole city
  camera.zoom = zoom; camera.updateProjectionMatrix();
  camera.position.copy(ISO_DIR).multiplyScalar(SIZE * 2).add(center);
  camera.lookAt(center);
  controls.target.copy(center);
}
function planCamera({ az, el, dist, target }) {
  if (PIXEL) {
    if (!FIT || FIT.aspect !== viewW() / viewH() || FIT.h !== viewH()) FIT = fitFrame();
    // a close-up (--zoom) frames the city's landmark instead
    const h = B[hub], center = ZOOM > 1.5 && h ? new THREE.Vector3(h.x, h.y + h.h * 0.3, h.z) : FIT.center;
    return aimPixel(center, FIT.zoom * ZOOM);
  }
  const A = THREE.MathUtils.degToRad(az), E = THREE.MathUtils.degToRad(el);
  const t = new THREE.Vector3(target[0], unit * 0.5, target[1]);
  camera.position.set(Math.cos(E) * Math.cos(A), Math.sin(E), Math.cos(E) * Math.sin(A)).multiplyScalar(SIZE * 1.25 * dist).add(t);
  camera.lookAt(t);
  controls.target.copy(t);
}
if (layout?.camera) { planCamera(layout.camera); controls.update(); }

const shared = {
  uTime: { value: 0 },
  uTimeline: { value: 0 },
  uLand: { value: 0 }, uPaved: { value: 2 }, // the land's clock, and how many of the streets are laid by it (streets.js: landClock)
  uUntil: { value: 9 }, // a picture of the city as it stood on a day: when that was, along the timeline (9: no such day)
  uStory: { value: 0 }, uFade: { value: 1 }, uMoved: { value: 0 }, // the year in review (yearStage): 1 while it raises the buildings; how far the unlit ones have receded; goes up when a building moves
  uNight: { value: 0 }, uLamps: { value: 0 }, // also the year in review's: how far night has fallen, and the share of the buildings with a light on in it
  uTurn: { value: 0 }, // round the clock: how far the night has gone across it (0: it's the same time everywhere)
  uYear: { value: 0.5 }, // the time of year the trees are in (seasons.js)
  uSnow: { value: 0 }, uIdle: { value: 0 }, // and how much of it is under snow; how many seconds the traffic has stood still for that
  uWork: { value: 0 }, // and on its last page: how far on the work on its buildings is
  uMove: { value: 0 }, // moving day: seconds since it began (0: it isn't)
  uPx: { value: 1 }, // world size of one art pixel (pixel style)
  uFiner: { value: 1 }, // how many times finer than usual the art pixels are (see artPx)
  uWave: { value: 0 }, // water ripple clock; held still in static films, where moving water would bloat GIFs
  uFogColor: { value: FOG },
  uFogDensity: { value: fogDensity },
  uFocus: { value: -1 },
  uLit: { value: 0 }, // 1 while one builder's buildings are lit: the rest recede further than around one focused building
  uHover: { value: -1 },
  uPixel: { value: renderer.getPixelRatio() * viewH() * 0.5 },
};

const GLSL_COMMON = /* glsl */`
  uniform float uTime, uTimeline, uFogDensity, uFocus, uHover, uPixel;
  uniform vec3 uFogColor;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 hsl(float h, float s, float l) {
    vec3 rgb = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return l + s * (rgb - 0.5) * (1.0 - abs(2.0 * l - 1.0));
  }
  vec3 fog(vec3 col, vec3 wpos) {
    float d = length(wpos - cameraPosition);
    return mix(col, uFogColor, 1.0 - exp(-uFogDensity * uFogDensity * d * d));
  }
`;

// ---- sky dome: horizon glow
if (NEON) {
  const geo = new THREE.SphereGeometry(SIZE * 8, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uFogColor: shared.uFogColor },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uFogColor; varying vec3 vDir;
      void main(){ float y = vDir.y;
        vec3 top = vec3(0.008, 0.004, 0.025);
        vec3 col = mix(uFogColor * 1.3, top, smoothstep(-0.02, 0.35, y));
        col += vec3(0.25, 0.04, 0.22) * exp(-abs(y) * 22.0) * 0.5;
        gl_FragColor = vec4(col, 1.); }`,
  });
  scene.add(new THREE.Mesh(geo, mat));
}

// ---- ground grid
if (NEON) {
  const geo = new THREE.PlaneGeometry(SIZE * 16, SIZE * 16).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uCell: { value: unit * 2 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL_COMMON + `uniform float uCell; varying vec3 vW;
      void main(){
        vec2 g = abs(fract(vW.xz / uCell - 0.5) - 0.5) / fwidth(vW.xz / uCell);
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        vec3 col = vec3(0.012, 0.008, 0.03) + vec3(0.18, 0.06, 0.32) * line * 0.35;
        gl_FragColor = vec4(fog(col, vW), 1.);
      }`,
  });
  const ground = new THREE.Mesh(geo, mat);
  ground.position.y = -0.01;
  scene.add(ground);
}

// ---- district plates (one instanced mesh)
const districts = [];
root.each(n => { if (n.depth >= 1 && n.children) districts.push(n); });
for (const n of districts) n.born = n.leaves().reduce((m, l) => Math.min(m, l.data.i !== undefined ? B[l.data.i].born : 1), Infinity);
if (NEON) {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const hue = new Float32Array(districts.length * 3);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uEdge: { value: unit * 0.07 } },
    vertexShader: GLSL_COMMON + `
      attribute vec3 aInfo; // hue, depth, born
      varying vec3 vW, vL, vSize, vInfo; varying float vTop;
      void main(){
        vInfo = aInfo;
        if (uTimeline < aInfo.z) { gl_Position = vec4(0., 0., -2., 1.); return; }
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        vW = w.xyz; vL = position;
        vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vTop = normal.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: GLSL_COMMON + `uniform float uEdge; varying vec3 vW, vL, vSize, vInfo; varying float vTop;
      void main(){
        vec3 neon = hsl(vInfo.x, 1.0, 0.55);
        vec3 col = hsl(vInfo.x, 0.6, 0.025 + 0.008 * vInfo.y);
        if (vTop > 0.5) {
          float e = min((0.5 - abs(vL.x)) * vSize.x, (0.5 - abs(vL.z)) * vSize.z);
          float k = vInfo.y < 1.5 ? 1.6 : 0.45;
          col += neon * k * (1.0 - smoothstep(0.0, uEdge, e));
        } else {
          col = neon * 0.35;
        }
        gl_FragColor = vec4(fog(col, vW), 1.);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, districts.length);
  const m = new THREE.Matrix4();
  districts.forEach((n, i) => {
    m.compose(new THREE.Vector3((n.x0 + n.x1) / 2 - cx, (n.depth - 1) * plateStep, (n.y0 + n.y1) / 2 - cz),
      new THREE.Quaternion(), new THREE.Vector3(n.x1 - n.x0, plateStep, n.y1 - n.y0));
    mesh.setMatrixAt(i, m);
    hue.set([n.hue, n.depth, n.born], i * 3);
  });
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(hue, 3));
  mesh.frustumCulled = false;
  scene.add(mesh);
}

// ---- buildings (one instanced mesh, one draw call)
const heat = new Float32Array(N);
const focusAttr = new Float32Array(N).fill(1);
const glowAttr = new Float32Array(N); // 1 for the buildings of the district under the pointer
// the circuit board's parts are fetched only for it
const chip = STYLE === 'chip' ? await import('./chip.js') : null;
const studio = NEON ? null : timed('studio (all)', () => buildStudio({ name: STYLE, scene, renderer, B, files, districts, unit, SIZE, plateStep, cx, cz,
  shared, heat, focusAttr, glowAttr, inDeg, hub, t01, layout, chip, wall, owners: PIXEL ? takenOver(data, files) : null, dates: v => data.start + v * span }));
if (studio) {
  document.body.classList.add('studio', `style-${STYLE}`);
  // (the page's words, in the pixel font's sharp cut: see index.html)
  if (studio.style.uiFont) document.body.style.setProperty('--ui-font', `${PIXEL ? "'Gitropolis Pixel', " : ''}${studio.style.uiFont.replace(/monospace$/, 'var(--han) monospace')}`);
  document.body.style.setProperty('--ink', studio.style.ink);
  document.body.style.setProperty('--ink-soft', studio.style.inkSoft);
  document.body.style.setProperty('--paper', studio.style.background);
}
const buildings = studio ? studio.buildings : (() => {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const info = new Float32Array(N * 4);
  const hue = new Float32Array(N);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    uniforms: { ...shared, uWin: { value: unit / 7 } },
    vertexShader: GLSL_COMMON + `
      attribute vec4 aInfo; // seed, born, last, churn
      attribute float aDied, aHue, aHeat, aFocus;
      varying vec3 vW, vL, vN, vSize; varying vec4 vInfo; varying float vHue, vHeat, vFocus, vId;
      void main(){
        float b0 = aInfo.y * 0.97, d0 = aDied * 0.97; // born at 1.0 is fully grown by 1.0 (and died at 1.0 gone by then)
        float grow = smoothstep(b0, b0 + 0.03, uTimeline) * (1.0 - smoothstep(d0, d0 + 0.02, uTimeline));
        if (grow < 0.001) { gl_Position = vec4(0., 0., -2., 1.); return; }
        vec3 p = position; p.y *= grow;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
        vW = w.xyz; vL = position; vN = normal;
        vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz) * grow, length(instanceMatrix[2].xyz));
        vInfo = aInfo; vHue = aHue; vHeat = aHeat; vFocus = aFocus; vId = float(gl_InstanceID);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: GLSL_COMMON + `uniform float uWin;
      varying vec3 vW, vL, vN, vSize; varying vec4 vInfo; varying float vHue, vHeat, vFocus, vId;
      void main(){
        vec3 n = normalize(vN);
        vec3 neon = hsl(vHue, 1.0, 0.58);
        vec3 base = hsl(vHue, 0.35, 0.05);
        float age = clamp((uTimeline - vInfo.z) / 0.3, 0.0, 1.0);
        // window grid lives in world units; derivatives taken outside branches
        float u = abs(n.x) > 0.5 ? vW.z : vW.x;
        vec2 cell = vec2(u / uWin, vL.y * vSize.y / (uWin * 1.25));
        vec2 fw = fwidth(cell);
        float far = smoothstep(0.2, 0.6, max(fw.x, fw.y)); // windows < ~2px: use their average glow
        vec3 col;
        if (n.y > 0.5) {
          col = base * 1.3;
          float e = min((0.5 - abs(vL.x)) * vSize.x, (0.5 - abs(vL.z)) * vSize.z);
          col += neon * 1.2 * (1.0 - smoothstep(0.0, uWin * 0.25, e)) * (1.0 - age * 0.7);
          // beacon on hot files
          float r = length(vL.xz * vSize.xz);
          float blink = step(0.0, sin(uTime * 3.0 + vInfo.x * 20.0));
          col += vec3(3.0, 0.2, 0.25) * step(0.6, vInfo.w) * blink * (1.0 - smoothstep(uWin * 0.25, uWin * 0.45, r));
        } else {
          float shade = 0.7 + 0.2 * abs(n.x) + 0.1 * n.z;
          col = base * shade * (0.5 + 0.7 * vL.y);
          vec2 id = floor(cell), g = fract(cell);
          float win = step(0.2, g.x) * step(g.x, 0.8) * step(0.28, g.y) * step(g.y, 0.75);
          float r = hash(id + vInfo.x * 37.0 + n.xz * 11.0);
          float lit = step(r, mix(0.32, 0.03, age));
          lit = max(lit, step(0.93, hash(id + floor(uTime * (0.3 + vInfo.w * 3.0)))) * vInfo.w);
          vec3 wc = mix(vec3(1.0, 0.68, 0.38), vec3(0.5, 0.9, 1.0), step(0.72, hash(id * 1.7 + vInfo.x)));
          wc = mix(wc, neon, 0.3);
          vec3 near = win * lit * wc * (0.35 + 0.9 * hash(id + 3.1) * hash(id + 7.7));
          vec3 avg = mix(vec3(1.0, 0.68, 0.38), neon, 0.3) * mix(0.32, 0.03, age) * 0.28 * 0.57;
          col += mix(near, avg, far);
          // neon crown strip
          float top = (1.0 - vL.y) * vSize.y;
          col += neon * 1.6 * (1.0 - step(uWin * 0.22, top)) * (1.0 - age * 0.6);
        }
        col = mix(col, neon * 1.6 + 0.15, vHeat * 0.4);
        if (abs(vId - uHover) < 0.5) col += neon * 0.5;
        if (uFocus >= 0.0) col *= mix(0.12, 1.3, vFocus);
        gl_FragColor = vec4(fog(col, vW), 1.);
      }`,
  }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  files.forEach((f, i) => {
    const b = B[i];
    m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
    mesh.setMatrixAt(i, m);
    info.set([Math.random(), b.born, t01(f.last), Math.log1p(f.churn) / Math.log1p(maxChurn)], i * 4);
    hue[i] = b.hue;
  });
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
  geo.setAttribute('aDied', new THREE.InstancedBufferAttribute(Float32Array.from(B, b => b.died), 1));
  geo.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 1));
  geo.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heat, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aFocus', new THREE.InstancedBufferAttribute(focusAttr, 1).setUsage(THREE.DynamicDrawUsage));
  mesh.computeBoundingSphere();
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
})();
// ---- markers: with one person's buildings lit, a little yellow arrow bobs over each of them, so a
// handful of small buildings in a big city are found at a glance (and on their share card too: these
// are in the scene, not on the page). Not when they have so many the city would be covered in them.
const MARKS_UPTO = 24;
const marks = (() => {
  const pos = new Float32Array(N * 3), life = new Float32Array(N * 2);
  // (over the roof that's drawn: a studio's building can be lower or taller than the plan's lot)
  const tall = studio?.heights;
  B.forEach((b, i) => { pos.set([b.x || 0, (b.y || 0) + ((tall ? tall[i] : b.h) || 0), b.z || 0], i * 3); life.set([b.born ?? 0, b.died ?? 2], i * 2); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 2));
  geo.setAttribute('aOn', new THREE.BufferAttribute(focusAttr, 1).setUsage(THREE.DynamicDrawUsage));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { ...shared, uMarks: { value: 0 }, uArt: { value: PIXEL ? 1 : 0 }, uSize: { value: unit * 1.0 },
      uFill: { value: new THREE.Color('#f2c14e') }, uInk: { value: new THREE.Color('#14121c') } },
    depthTest: false, depthWrite: false, transparent: true,
    vertexShader: GLSL_COMMON + `uniform float uMarks, uArt, uSize, uPx, uFiner, uLit, uUntil; attribute vec2 aLife; attribute float aOn;
      void main(){
        bool up = uMarks > 0.5 && uLit > 0.5 && aOn > 0.5 && uTimeline >= aLife.x * 0.97 + 0.03 && (aLife.y > uUntil || uTimeline < aLife.y * 0.97);
        if (!up) { gl_Position = vec4(0., 0., -2., 1.); return; }
        // it floats a little above the roof, bobbing (pixel art: in whole art pixels)
        float bob = sin(uTime * 3.0 + position.x * 0.7) * 0.5 + 0.5;
        vec3 p = position + vec3(0.0, uArt > 0.5 ? uPx * uFiner * (14.0 + 2.0 * floor(bob * 3.0)) : uSize * (0.5 + bob * 0.3), 0.0);
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.);
        gl_PointSize = uArt > 0.5 ? 18.0 * uFiner : uSize * uPixel / -mv.z; // (pixel art: each of its 9×9 pixels two art pixels wide)
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uFill, uInk;
      // a 9×9 pixel arrow pointing down, inked round its edge
      bool inside(float x, float y) {
        if (x < 0.0 || x > 8.0 || y < 0.0 || y > 7.0) return false;
        float w = y <= 3.0 ? 4.0 : 7.0 - y;
        return abs(x - 4.0) <= w && !(y == 0.0 && abs(x - 4.0) == 4.0);
      }
      void main(){
        vec2 c = floor(gl_PointCoord * 9.0);
        if (!inside(c.x, c.y)) discard;
        bool edge = !(inside(c.x - 1.0, c.y) && inside(c.x + 1.0, c.y) && inside(c.x, c.y - 1.0) && inside(c.x, c.y + 1.0));
        gl_FragColor = vec4(edge ? uInk : uFill, 1.0);
      }`,
  }));
  pts.frustumCulled = false;
  pts.renderOrder = 10;
  scene.add(pts);
  return pts;
})();
// ---- the lots the deleted files leave (neon): dark rubble on a slab, its edge faintly lit
let rubble = studio?.rubble || null;
if (NEON && gone.length) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared, uEdge: { value: unit * 0.05 } },
    vertexShader: GLSL_COMMON + `attribute float aDied; varying vec3 vW, vL, vN, vC, vSize;
      void main(){
        ${RUBBLE_VERTEX}
        if (up < 0.001) { gl_Position = vec4(0., 0., -2., 1.); return; }
        vec3 p = position; p.y *= up;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
        vW = w.xyz; vL = position; vN = normal; vC = instanceColor;
        vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: GLSL_COMMON + `uniform float uEdge; varying vec3 vW, vL, vN, vC, vSize;
      void main(){
        vec3 col = vC * (0.55 + 0.45 * max(vN.y, 0.0));
        if (vN.y > 0.5) col += vec3(0.5, 0.25, 0.8) * 0.4 * (1.0 - smoothstep(0.0, uEdge, min((0.5 - abs(vL.x)) * vSize.x, (0.5 - abs(vL.z)) * vSize.z)));
        gl_FragColor = vec4(fog(col, vW), 1.);
      }`,
  });
  rubble = rubbleMesh({ B, files, unit, material, colors: { slab: '#120a1e', debris: ['#2c2140', '#231a33', '#3a2c52'] } });
  scene.add(rubble);
}

// ---- dependency sky-lanes: faint arcs + flying particles (all animated on the GPU)
const MAX_EDGES = 3000;
let edges = [];
files.forEach((f, i) => f.imp.forEach(j => edges.push([i, j])));
if (edges.length > MAX_EDGES) edges = edges.sort((a, b) => inDeg[b[1]] - inDeg[a[1]]).slice(0, MAX_EDGES);
const arc = (i, j) => {
  const a = B[i], b = B[j];
  const p0 = new THREE.Vector3(a.x, a.y + a.h, a.z), p2 = new THREE.Vector3(b.x, b.y + b.h, b.z);
  const dist = p0.distanceTo(p2);
  const p1 = p0.clone().add(p2).multiplyScalar(0.5);
  p1.y = Math.max(p0.y, p2.y) + dist * 0.35 + unit;
  return [p0, p1, p2];
};
if (NEON) {
  const SEG = 24;
  const pos = new Float32Array(edges.length * SEG * 2 * 3);
  const attr = new Float32Array(edges.length * SEG * 2 * 4); // t, born, src, dst
  let o = 0;
  const curve = new THREE.QuadraticBezierCurve3();
  edges.forEach(([i, j]) => {
    [curve.v0, curve.v1, curve.v2] = arc(i, j);
    const born = Math.max(B[i].born, B[j].born);
    for (let s = 0; s < SEG; s++) {
      for (const t of [s / SEG, (s + 1) / SEG]) {
        const p = curve.getPoint(t);
        pos.set([p.x, p.y, p.z], o * 3);
        attr.set([t, born, i, j], o * 4);
        o++;
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEdge', new THREE.BufferAttribute(attr, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: GLSL_COMMON + `attribute vec4 aEdge; varying vec4 vE; varying vec3 vW;
      void main(){ vE = aEdge; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: GLSL_COMMON + `varying vec4 vE; varying vec3 vW;
      void main(){
        if (uTimeline < vE.y + 0.03) discard;
        vec3 col = mix(vec3(0.2, 0.9, 1.0), vec3(1.0, 0.3, 0.85), vE.x);
        float a = 0.14;
        if (uFocus >= 0.0) a = (abs(vE.z - uFocus) < 0.5 || abs(vE.w - uFocus) < 0.5) ? 0.9 : 0.01;
        float d = length(vW - cameraPosition);
        a *= exp(-uFogDensity * uFogDensity * d * d);
        gl_FragColor = vec4(col * a, 1.);
      }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  scene.add(lines);
}
if (NEON) {
  const PER = edges.length > 1500 ? 1 : 2;
  const n = edges.length * PER;
  const p0 = new Float32Array(n * 3), p1 = new Float32Array(n * 3), p2 = new Float32Array(n * 3);
  const extra = new Float32Array(n * 4); // offset, speed, src, dst
  const born = new Float32Array(n);
  let k = 0;
  edges.forEach(([i, j]) => {
    const [a, b, c] = arc(i, j);
    const len = a.distanceTo(c) + 2 * unit;
    for (let r = 0; r < PER; r++, k++) {
      p0.set([a.x, a.y, a.z], k * 3); p1.set([b.x, b.y, b.z], k * 3); p2.set([c.x, c.y, c.z], k * 3);
      extra.set([Math.random(), (unit * (1.5 + Math.random() * 2)) / len, i, j], k * 4);
      born[k] = Math.max(B[i].born, B[j].born);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p0, 3));
  geo.setAttribute('aP1', new THREE.BufferAttribute(p1, 3));
  geo.setAttribute('aP2', new THREE.BufferAttribute(p2, 3));
  geo.setAttribute('aX', new THREE.BufferAttribute(extra, 4));
  geo.setAttribute('aBorn', new THREE.BufferAttribute(born, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uSize: { value: unit * 0.08 } }, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: GLSL_COMMON + `uniform float uSize; attribute vec3 aP1, aP2; attribute vec4 aX; attribute float aBorn;
      varying float vA, vT; varying vec3 vW;
      void main(){
        float t = fract(aX.x + uTime * aX.y);
        vec3 p = mix(mix(position, aP1, t), mix(aP1, aP2, t), t);
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.);
        vW = (modelMatrix * vec4(p, 1.)).xyz;
        vT = t;
        vA = uTimeline < aBorn + 0.03 ? 0.0 : 1.0;
        if (uFocus >= 0.0) vA *= (abs(aX.z - uFocus) < 0.5 || abs(aX.w - uFocus) < 0.5) ? 1.6 : 0.05;
        gl_PointSize = uSize * uPixel / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: GLSL_COMMON + `varying float vA, vT; varying vec3 vW;
      void main(){
        if (vA <= 0.0) discard;
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        vec3 col = mix(vec3(0.3, 1.0, 1.0), vec3(1.0, 0.35, 0.9), vT) * 1.8;
        float f = exp(-uFogDensity * uFogDensity * dot(vW - cameraPosition, vW - cameraPosition));
        gl_FragColor = vec4(col * a * vA * f, 1.);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
}

// ---- street traffic: head/tail lights circling district blocks
if (NEON) {
  const rects = [];
  root.each(n => {
    if (!n.children || n.depth > 2) return;
    // road centre line sits in the middle of the gap between this node's children
    for (const c of n.children) {
      if (!c.children) continue;
      const g = (n.depth === 0 ? est * 0.6 : est * Math.max(0.3, 1.0 - n.depth * 0.25)) * 0.5;
      rects.push({ x0: c.x0 - g - cx, z0: c.y0 - g - cz, x1: c.x1 + g - cx, z1: c.y1 + g - cz, y: n.depth * plateStep, g, born: c.born ?? 0 });
    }
  });
  const cars = [];
  for (const r of rects) {
    const P = 2 * (r.x1 - r.x0 + r.z1 - r.z0);
    const count = Math.min(80, Math.ceil(P / (unit * 1.4)));
    for (let k = 0; k < count; k++) cars.push([r, P, k % 2 ? 1 : -1]);
  }
  const MAX_CARS = 6000;
  if (cars.length > MAX_CARS) cars.length = MAX_CARS;
  const rect = new Float32Array(cars.length * 4), extra = new Float32Array(cars.length * 4);
  const pos = new Float32Array(cars.length * 3);
  cars.forEach(([r, P, dir], k) => {
    const lane = dir * r.g * 0.22;
    rect.set([r.x0 + lane, r.z0 + lane, r.x1 - lane, r.z1 - lane], k * 4);
    extra.set([Math.random(), dir * unit * (0.6 + Math.random() * 0.8) / P, r.y + unit * 0.04, r.born], k * 4);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRect', new THREE.BufferAttribute(rect, 4));
  geo.setAttribute('aX', new THREE.BufferAttribute(extra, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uSize: { value: unit * 0.13 } }, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: GLSL_COMMON + `uniform float uSize; attribute vec4 aRect, aX; varying float vDir, vA; varying vec3 vW;
      vec2 perim(vec4 r, float s) {
        float w = r.z - r.x, h = r.w - r.y; s = fract(s) * 2.0 * (w + h);
        if (s < w) return vec2(r.x + s, r.y); s -= w;
        if (s < h) return vec2(r.z, r.y + s); s -= h;
        if (s < w) return vec2(r.z - s, r.w); s -= w;
        return vec2(r.x, r.w - s);
      }
      void main(){
        vec2 xz = perim(aRect, aX.x + uTime * aX.y);
        vec4 w = modelMatrix * vec4(xz.x, aX.z, xz.y, 1.);
        vec4 mv = viewMatrix * w;
        vW = w.xyz; vDir = sign(aX.y);
        vA = uTimeline < aX.w * 0.97 + 0.03 ? 0.0 : (uFocus >= 0.0 ? 0.25 : 1.0);
        gl_PointSize = uSize * uPixel / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: GLSL_COMMON + `varying float vDir, vA; varying vec3 vW;
      void main(){
        if (vA <= 0.0) discard;
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        vec3 col = vDir > 0.0 ? vec3(2.6, 0.25, 0.3) : vec3(2.2, 2.0, 1.6);
        float f = exp(-uFogDensity * uFogDensity * dot(vW - cameraPosition, vW - cameraPosition));
        gl_FragColor = vec4(col * a * vA * f, 1.);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
}

// ------------------------------------------------------------ post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
// a single NaN/inf pixel (e.g. from a degenerate lit triangle) otherwise smears into black blocks through bloom
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = min(c, vec4(64.0)); }`,
}));
const bloom = new UnrealBloomPass(new THREE.Vector2(viewW(), viewH()), 0.7, 0.45, 0.75);
composer.addPass(bloom);
studio?.setupPost(bloom);
// how big an art pixel is, in whole device pixels so pixels stay even
// A sharp screen has two or three of them to an art pixel. In a city of thousands that leaves a house
// five art pixels, and nothing to be seen however close you look: there an art pixel is made of fewer, down
// to one, so that a house has CLEAR of them across when the whole city's in view.
const CLEAR = 14, wideOf = (() => { const w = B.slice(0, LIVE).filter(b => b.w > 0.01).map(b => (b.w + b.d) * Math.SQRT1_2).sort((a, b) => a - b); return w[w.length >> 1] || Infinity; })();
let laboured = false; // (this machine can't keep up with that)
const artPx = () => {
  const pr = renderer.getPixelRatio(), most = Math.max(1, Math.floor(PIXEL_SIZE * pr + 1e-3));
  if (REC || most === 1 || laboured || params.has('px')) return most;
  const wide = viewW() > viewH(), { zoom } = fitFrame(viewW() / viewH(), { top: 0.1, bottom: 0.1, left: wide ? 0.28 : 0 });
  const few = Math.sqrt(viewW() * viewH() * pr * pr / 8.5e6); // (nor more of them in all than a graphics card has room for)
  return Math.min(most, Math.max(1, Math.ceil(few), Math.floor(wideOf * viewH() * pr * zoom / (2 * ISO_H) / CLEAR)));
};
// (how many times finer than usual: what's drawn so many art pixels big, an arrow or a snowflake, is as many times more of them)
const finer = big => { shared.uFiner.value = Math.max(1, Math.floor(PIXEL_SIZE * renderer.getPixelRatio() + 1e-3)) / big; return big; };
const ART_PX = PIXEL ? artPx() / renderer.getPixelRatio() : 1; // (in CSS pixels, for films and tests)
const pix = PIXEL ? createPixelPipeline(renderer, scene, camera, { pixel: () => finer(artPx()), pxUniform: shared.uPx, finer: shared.uFiner, night: shared.uNight, turn: shared.uTurn, snow: shared.uSnow, time: shared.uTime }) : null;
const cranes = pix && layout ? buildCranes(unit) : null; // (the year in review's: out of sight till then)
if (cranes) scene.add(cranes.mesh);
const craneScale = () => 1 + 0.4 * (shared.uFiner.value - 1); // (there's more of a crane to see, and it's nearer the size of the houses)
const renderFrame = () => pix ? pix.render() : composer.render();
composer.addPass(new OutputPass());

// (a share card or film being shot has the camera at its own shape: the window's new one waits till it's done)
let staged = false, resized = false;
let story = null; // (the year in review plays in this same city: called every frame, it moves the clock, the camera and the lights)
function fitWindow() {
  if (REC) return;
  if (staged) { resized = true; return; }
  resized = false;
  if (camera.isOrthographicCamera) { camera.left = -ISO_H * innerWidth / innerHeight; camera.right = -camera.left; }
  else camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  sizeCanvas();
  composer.setSize(innerWidth, innerHeight);
  shared.uPixel.value = renderer.getPixelRatio() * innerHeight * 0.5;
  pix?.resize();
  if (PIXEL && layout?.camera && !userMoved) planCamera(layout.camera);
}
addEventListener('resize', fitWindow);

// ------------------------------------------------------------ HUD + timeline
const $ = s => document.querySelector(s);
$('#hud h1').textContent = data.name;
$('#hud .stats').textContent =
  `${LIVE.toLocaleString()} ${tr('buildings', '栋楼')} · ${data.stats.loc.toLocaleString()} ${tr('LOC', '行代码')} · ${data.stats.edges.toLocaleString()} ${tr('imports', '条引用')} · ${data.stats.commits.toLocaleString()} ${tr('commits', '次提交')}` +
  (gone.length ? tr(` · ${gone.length.toLocaleString()} torn down lately`, ` · 最近拆了 ${gone.length.toLocaleString()} 栋`) : '');
stopWaiting();
$('#loading').remove();
document.body.classList.remove('waiting');
// the title and timeline are filled in now: frame the city between them
if (PIXEL && layout?.camera && !userMoved) { FIT = null; planCamera(layout.camera); controls.update(); }

const fmtDate = t => new Date(t * 1000).toISOString().slice(0, 7);
const commits = data.commits; // [t, idx...]
let ci = 0;
let playing = true, speed = 1;
const INTRO_SECONDS = 16;
$('#play').onclick = () => { playing = !playing; if (playing && shared.uTimeline.value >= 1) setTimeline(0); syncPlay(); };
$('#speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 0.5 : 1; $('#speed').textContent = speed + '×'; setFlashSeconds(INTRO_SECONDS / speed); };
// at the end the play button offers a replay
const syncPlay = () => { $('#play').textContent = playing ? '❚❚' : shared.uTimeline.value >= 1 ? '↺' : '▶'; };

// ---- the timeline strip: commit activity over the history, coloured up to the playhead
const track = $('#track'), spark = $('#spark');
let bins = [], drawnAt = -1;
function layoutTrack() {
  const w = Math.max(40, track.clientWidth), dpr = Math.min(devicePixelRatio, 2);
  const BAR = 3; // css px per bar
  spark.width = Math.round(w * dpr); spark.height = Math.round(26 * dpr);
  const n = Math.max(8, Math.floor(w / BAR));
  bins = new Array(n).fill(0);
  for (const c of commits) bins[Math.min(n - 1, Math.floor((c[0] - data.start) / span * n))]++;
  const max = Math.max(1, ...bins);
  bins = bins.map(v => v ? 0.15 + 0.85 * Math.sqrt(v / max) : 0); // sqrt: quiet stretches still show
  // year marks (months for a history under ~18 months), spaced so they never collide
  const years = $('#years'); years.replaceChildren();
  const short = span < 1.5 * 365.25 * 86400, first = new Date(data.start * 1000);
  let d = short ? new Date(first.getFullYear(), first.getMonth() + 1, 1) : new Date(first.getFullYear() + 1, 0, 1), lastX = -1e9;
  while (d.getTime() / 1000 < data.end) {
    const x = (d.getTime() / 1000 - data.start) / span * w;
    if (x - lastX > (short ? 34 : 40)) {
      const el = document.createElement('span');
      el.textContent = short ? tr(d.toLocaleString('en', { month: 'short' }), `${d.getMonth() + 1}月`) : String(d.getFullYear());
      el.style.left = `${x}px`; years.append(el);
      // (one that would stick out at either end runs under the buttons there: left out)
      const half = el.offsetWidth / 2;
      if (x < half || x > w - half) el.remove(); else lastX = x;
    }
    d = short ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear() + 1, 0, 1);
  }
  drawnAt = -1;
}
function drawTrack() {
  const v = shared.uTimeline.value;
  if (v === drawnAt || !bins.length) return;
  drawnAt = v;
  const g = spark.getContext('2d'), W = spark.width, H = spark.height, n = bins.length, bw = W / n;
  const css = getComputedStyle(track);
  g.clearRect(0, 0, W, H);
  for (let k = 0; k < n; k++) {
    if (!bins[k]) continue;
    const h = Math.max(2, Math.round(bins[k] * (H - 4)));
    g.fillStyle = (k + 0.5) / n <= v ? css.getPropertyValue('--on') : css.getPropertyValue('--off');
    g.fillRect(Math.floor(k * bw), H - h, Math.max(1, Math.floor(bw) - 1), h);
  }
  const x = Math.round(v * (W - 3));
  g.fillStyle = css.getPropertyValue('--head');
  g.fillRect(x, 0, 3, H);
  track.setAttribute('aria-valuenow', String(Math.round(v * 100)));
}
const scrubTo = e => {
  const r = track.getBoundingClientRect();
  setTimeline(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
  playing = false; syncPlay();
};
track.addEventListener('pointerdown', e => { track.setPointerCapture(e.pointerId); scrubTo(e); });
track.addEventListener('pointermove', e => { if (track.hasPointerCapture(e.pointerId)) scrubTo(e); });
addEventListener('keydown', e => {
  if (e.target.closest?.('input, textarea')) return;
  const step = e.shiftKey ? 0.1 : 0.02;
  if (e.code === 'Space') { e.preventDefault(); $('#play').click(); }
  else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); setTimeline(Math.min(1, Math.max(0, shared.uTimeline.value + (e.code === 'ArrowRight' ? step : -step)))); playing = false; syncPlay(); }
  else if (e.code === 'Home' || e.code === 'End') { e.preventDefault(); setTimeline(e.code === 'End' ? 1 : 0); playing = false; syncPlay(); }
});
addEventListener('resize', layoutTrack);
layoutTrack();
document.fonts.ready.then(layoutTrack); // (how wide its dates are)

// The links stand beside the timeline while there's room for them, and under the date when there isn't.
// How many there are and how wide depends on the page (the hosted site has more, a city with a year in
// review one more yet), so they're measured. (On a phone they've a place of their own: see index.html.)
const links = $('#links');
function placeLinks() {
  const room = innerWidth - $('#bar').getBoundingClientRect().right - 18, need = links.offsetWidth;
  document.body.classList.toggle('links-up', innerWidth > 560 && need + 20 > room);
}
addEventListener('resize', placeLinks);
new ResizeObserver(placeLinks).observe(links);

// ---- links: the repo itself on GitHub (on the hosted site), sharing, the way home, gitropolis itself
if (route) {
  const gh = `https://github.com/${route[1]}/${route[2]}`;
  const a = document.createElement('a'); a.href = gh; a.target = '_blank'; a.rel = 'noopener'; a.title = tr('Open this repository on GitHub', '在 GitHub 上打开这个仓库'); a.textContent = data.name;
  $('#hud h1').replaceChildren(a);
  $('#gh-repo').href = gh; $('#gh-repo').hidden = false; $('#another').hidden = false;
  if (params.has('lang')) $('#another').href = `/?lang=${LANG}`;
}
const shareLink = route ? `https://gitropolis.dev/${route[1]}/${route[2]}` : 'https://gitropolis.dev';
$('#share').onclick = async () => {
  if (!pix || !layout) { // share cards are drawn in the pixel style; elsewhere, the link
    try { await navigator.clipboard.writeText(shareLink); $('#share').textContent = tr('link copied', '链接已复制'); }
    catch { prompt(tr('Copy this link:', '复制这个链接：'), shareLink); }
    setTimeout(() => { $('#share').textContent = tr('share', '分享'); }, 1800);
    return;
  }
  openShare();
};
async function openShare() {
  await sorted(1500);
  const share = shareInfo();
  // (the year's name is thought up, and its link's preview drawn, once its picture is asked for: not for
  // everyone who shares the city. A name that takes too long is left for the next picture)
  let coming = null;
  const named = async () => {
    await Promise.race([coming ??= naming().then(yearPreview), new Promise(r => setTimeout(r, 2500))]);
    // (the logins too, so nobody's counted twice in the picture. They take GitHub a while the first time)
    await sorted(5000);
    if (share.year.folk.some(p => !crowd.includes(p))) Object.assign(share.year, countedAgain(share.year));
    if (given) Object.assign(share.year, called(share.year, given));
  };
  logins.then(() => { if (share.info.crowd) share.info.crowd = crowd; });
  // a person's link previews with their card, drawn when first asked for: ask now, so it's ready
  // by the time the link is posted
  if (route && share.info.person) fetch(`/api/card/${route[1]}/${route[2]}.png${new URL(share.link).search}`).catch(() => {});
  openShareDialog({ ...share, named, play: openYear });
}
// the year in review, played in this same city. (Its code is fetched when it's first asked for)
async function openYear() {
  // (the player for its music has to be made here, in the click, or Safari keeps it silent)
  let ctx = null;
  try { if (window.AudioContext && localStorage.getItem('gitropolis.sound') !== 'off') ctx = new AudioContext(); } catch { /* storage blocked, or no more players to be had: it can still be turned on */ }
  const [{ openStory }] = await Promise.all([import('./story.js'), sorted(2500)]);
  if (document.getElementById('year-story')) return ctx?.close();
  const { year, capture, filename } = shareInfo();
  // the address is the review's while it's up, so copying it from there shares the year too
  const was = location.href, here = new URL(was);
  for (const k of ['by', 'most']) here.searchParams.delete(k);
  here.searchParams.set('year', YEAR);
  history.replaceState(history.state, '', here);
  const story = openStory({ year, capture, filename, stage: yearStage(), ctx,
    closed: () => history.replaceState(history.state, '', was),
    // (only where any repo can be asked for: a city scanned here is the only one its server has)
    next: route && (typed => pageOf(typed, true)) });
  // (and so do the logins the site found: more of the people come with a face of their own)
  // And some of those names may be one person's: then the year's counted again. (The first time anyone opens
  // a city that takes GitHub longer than it's waited for above)
  logins.then(got => {
    if (year.folk.some(p => !crowd.includes(p))) story.recount(() => countedAgain(year));
    for (const p of year.folk) p.login ??= got?.[p.c] ?? known.get(authors.indexOf(p.name))?.login;
    return loadFaces(year.folk);
  });
  // (its name is on the last page, so it has the length of the telling to get here)
  naming().then(() => { yearPreview(); if (given) { Object.assign(year, called(year, given)); story.renamed(lastView(year, year.pages)); } });
}
// (the faces that are here already go with whoever they're of)
function countedAgain(was) {
  const now = yearInfo(YEAR, was.owner, was.repo);
  for (const p of now.folk) { const q = was.folk.find(q => q.pix && p.ids.includes(q.ids[0])); if (q) p.pix ??= q.pix; }
  return now;
}
// (a year's link has a preview of its own too. It has the year's name on it, so it's drawn after that's given)
const yearPreview = () => { if (route) fetch(`/api/card/${route[1]}/${route[2]}.png?year=${YEAR}`).catch(() => {}); };
// The year in review the share dialog offers: the one the address asks for (?year=2024; one with no
// commits in it isn't there to be shown), or the one people are looking back on now
const YEAR = data.start && (yearsOf(data).find(y => String(y) === params.get('year')) ?? defaultYear(data));
// On the hosted site a year's name is thought up for it, from the same counts (deploy/cloudflare/worker/
// naming.js). Asked for when someone's about to see it; without one, and everywhere else, year.js names it.
let given = null, asked = null;
const naming = () => asked ??= !route || !YEAR ? Promise.resolve() : fetch(`/api/name/${route[1]}/${route[2]}?year=${YEAR}${params.has('card') ? '&stored' : ''}`)
  .then(r => r.ok ? r.json() : null).then(n => { given = n; }).catch(() => {});
// (a city scanned here may be of a private repo, so its card gives the site's address and not the repo's)
function yearInfo(year, owner, repo) {
  const link = route ? `${shareLink}?year=${year}` : shareLink;
  const y = called(yearOf(data, year, crowd), year === YEAR ? given : null), pages = pagesOf(y, repo), last = lastView(y, pages);
  // (for the telling: when its commits were made, and when a building went up or came down, in order)
  const inIt = t => t >= y.from && t < y.to, all = [...data.files, ...(data.gone || [])];
  const moves = [...all.filter(f => inIt(f.born)).map(f => [f.born, 1]), ...all.filter(f => inIt(f.died)).map(f => [f.died, -1])].sort((a, b) => a[0] - b[0]);
  return { owner, repo, city: layout.kind, link, lang: LANG, url: link.replace(/^https:\/\//, ''), ...y, lit: !!last.lit, end: data.end, times: commits.filter(c => inIt(c[0])).map(c => c[0]), moves, view: last,
    pages: pages.map(p => ({ ...p, ...tr(null, p.zh), view: viewOf(p, y, last) })) };
}
// The city as each page of the year shows it: until: as it stood then (seconds); lit: only these
// buildings lit; close: how many times nearer than the whole city it may go to frame them (or near's, when
// that's others: at New Year, what stood then, and not the empty lots of all that was to come)
function viewOf(page, y, last) {
  if (page.id === 'opening') return { until: y.from, near: files.map((_, i) => i).filter(i => files[i].born < y.from && !(files[i].gone && files[i].died < y.from)), close: 2.6 };
  if (page.id === 'top') {
    // (a file added, deleted and added again is several buildings: the last one up by then. One that
    // came down in the year is shown on the day before)
    const until = y.fell && y.fell < y.to ? y.fell - 1 : y.to;
    const i = files.findLastIndex(f => f.p === y.busiest.path && f.born <= until && !(f.gone && f.died <= until));
    return { until, lit: i < 0 ? null : [i], low: i < 0 ? null : inFrontOf([i]), close: 3 };
  }
  if (page.id === 'day') {
    const from = y.day.t, until = from + 86400, within = t => t >= from && t < until, lit = new Set();
    for (const c of commits) if (within(c[0])) for (let k = 1; k < c.length; k++) lit.add(c[k]);
    files.forEach((f, i) => { if (within(f.born)) lit.add(i); });
    return { until, lit: [...lit].filter(i => files[i].born < until && !(files[i].gone && files[i].died < until)), close: 1.6 };
  }
  // (what sets the year apart: the two files, the person's buildings or the days it's about)
  const up = list => { const l = [...new Set(list)].filter(i => files[i].born < y.to && !(files[i].gone && files[i].died < y.to)); return l.length ? l : null; }, all = files.map((_, i) => i);
  if (page.files) { const lit = up(all.filter(i => page.files.includes(files[i].p))); return { until: y.to, lit, low: lit && lit.length <= 3 ? inFrontOf(lit) : null, close: 2.2 }; }
  if (page.span) return { until: y.to, lit: up(commits.filter(c => c[0] >= page.span[0] && c[0] < page.span[1]).flatMap(c => c.slice(1))) };
  const them = page.who !== undefined && data.people[page.who]?.[3];
  if (typeof them === 'number') return { until: y.to, lit: up(all.filter(i => files[i].m !== undefined && same[files[i].m] === same[them])) };
  // (a picture of it: with half of them on their way)
  if (page.id === 'moved' && data.years[y.year].went) return { until: y.to, moving: MOVE.clear + MOVE.over * 0.5 + MOVE.fly * 0.5, went: data.years[y.year].went };
  // (nobody at work: the city's snowed in)
  if (page.id === 'gap') return { until: y.to, snow: 1 };
  // (as many buildings with a light on, of each hundred, as commits made at night)
  if (page.id === 'night') return { until: y.to, night: page.share };
  // (somebody at work at every hour: the night goes once round the world, over as many lights as the
  // quietest hours had of the work. A picture of it: with the evening halfway across the city)
  if (page.id === 'round') return { until: y.to, turn: page.share };
  // (a quiet place comes to life: from a winter's night, a light goes on in each building that was worked
  // on, and day breaks. A picture of it: the night, with all of them on)
  if (page.id === 'awake') {
    const alive = up(all), busy = up(all.filter(i => files[i].born >= y.from).concat(commits.filter(c => c[0] >= y.from && c[0] < y.to).flatMap(c => c.slice(1))));
    if (alive && busy) return { until: y.to, snow: 1, night: busy.length / alive.length, wakes: true };
  }
  return page.id === 'verdict' ? last : { until: y.to, lit: null };
}
// What stands in front of these buildings, as they're looked at, and would hide some of them: how much of its
// height each of the others may keep, by building, for them to be seen down to their feet (or nearly).
function inFrontOf(those) {
  const low = new Map(), h = studio?.heights, { y: up } = ISO_DIR, flat = Math.hypot(ISO_DIR.x, ISO_DIR.z);
  if (!h) return low;
  // (across the screen; towards whoever's looking; and how far it reaches either way)
  const across = b => (b.x - b.z) * Math.SQRT1_2, near = b => (b.x + b.z) * Math.SQRT1_2, half = b => (b.w + b.d) / 2 * Math.SQRT1_2;
  for (const i of those) {
    const a = B[i], foot = (a.y || 0) * flat - (near(a) + half(a)) * up + h[i] * flat * 0.06;
    B.forEach((b, j) => {
      if (those.includes(j) || !(b.w > 0.01) || !(h[j] > 0) || near(b) <= near(a) || Math.abs(across(a) - across(b)) >= half(a) + half(b)) return;
      const keep = ((foot + (near(b) - half(b)) * up) / flat - (b.y || 0)) / h[j];
      if (keep < 0.95) low.set(j, Math.min(low.get(j) ?? 1, Math.max(0.05, keep)));
    });
  }
  return low;
}
// The last page's, and the card's. It's the city its name is about, when that's something it can act out: the
// night shift with its lights on, a town closed for the season under snow, one that never stops with the
// evening halfway across it. Else, a year none of whose pages had the city act anything out (most years:
// nothing odd happened) has it act out what kind of year it was: where a lot was built, cranes stand on
// what went up; after a renovation, the scaffolding goes round the buildings that were worked on; and in
// a year when little changed, evening comes, with a light on for each building somebody worked on.
const ACTED = ['night', 'gap', 'round', 'awake', 'moved'];
function lastView(y, pages) {
  const lit = litIn(y.year), plain = { until: y.to, lit };
  if (!studio?.works) return plain;
  const said = y.by.map(id => y.facts.find(f => f.id === id)).filter(Boolean), of = id => said.find(f => f.id === id), gap = of('gap');
  if (of('night')) return { until: y.to, lit: null, night: of('night').share };
  if (of('round')) return { until: y.to, lit: null, turn: of('round').share };
  if (gap && gap.days[1] - gap.days[0] >= 90 * 86400) return { until: y.to, lit: null, snow: 1 }; // (a shorter one is called after the coming back)
  if (pages.some(p => ACTED.includes(p.id))) return plain;
  const up = i => files[i].born < y.to && !(files[i].gone && files[i].died < y.to), all = files.map((_, i) => i).filter(up);
  if (['founding', 'rebuilding', 'boom', 'building'].includes(y.kind)) {
    // (on the tallest of them, and not two on one corner; nor on the desert's needle, which has nowhere to
    // stand one. And of those about as tall round there on the one in front, where it's seen it isn't finished)
    const h = studio.heights, at = [], apart = Math.max(unit * 2.4, SIZE * 0.11), far = (a, b) => Math.hypot(B[a].x - B[b].x, B[a].z - B[b].z);
    const can = all.filter(i => files[i].born >= y.from && !(['desert', 'shenzhen'].includes(layout.kind) && i === studio.hub) && !studio.craned(i)).sort((a, b) => h[b] - h[a]), free = i => at.every(c => far(c.i, i) > apart);
    for (const k of can) {
      if (at.length === CRANES) break;
      if (!free(k)) continue;
      const i = can.reduce((best, j) => h[j] > h[k] * 0.75 && B[j].x + B[j].z > B[best].x + B[best].z && far(j, k) < apart * 0.6 && free(j) ? j : best, k);
      at.push({ i, x: B[i].x, z: B[i].z, y: B[i].y || 0, h: h[i], w: B[i].w, d: B[i].d, rot: B[i].rot || 0 });
    }
    return at.length ? { ...plain, cranes: at, raise: all.filter(i => files[i].born >= y.from) } : plain;
  }
  const busy = new Set(commits.filter(c => c[0] >= y.from && c[0] < y.to).flatMap(c => c.slice(1))), on = all.filter(i => busy.has(i) || files[i].born >= y.from);
  if (!on.length) return plain;
  if (y.kind === 'renovation') {
    // (from one end of the city to the other, as it's looked at)
    const old = on.filter(i => files[i].born < y.from).sort((a, b) => B[a].x - B[a].z - B[b].x + B[b].z);
    return old.length ? { until: y.to, lit: null, works: old.map((i, k) => [i, k / old.length, studio.heights[i]]) } : plain;
  }
  return { until: y.to, lit: null, night: Math.max(on.length, 1.5) / all.length };
}
// how far round the world has to be for the evening to be halfway across the city, as the camera has it
function halfway() {
  const at = new THREE.Vector3();
  let x = 0;
  for (const b of B) { at.set(b.x, 0, b.z).project(camera); x += (at.x + at.y * 0.3) / 2 + 0.5; }
  return (BAND.from - x / N - (BAND.dark + BAND.dusk) / 2) / (BAND.from - BAND.to);
}
// Moving day: where each building that moved comes from, for studio.moves. A folder that's still a
// neighbourhood is where its files set off from; one that's gone was somewhere out of town. Those from
// one folder come together, one folder after another.
function movesOf({ went, until }) {
  const at = went.map(([dir, ...on]) => [dir, on.map(i => i < LIVE ? i : LIVE + gone.indexOf(data.gone[i - LIVE])).filter(i => i >= LIVE ? files[i]?.gone && files[i].died >= until : i >= 0 && files[i].born < until)]).filter(([, on]) => on.length);
  const middle = on => { let x = 0, z = 0; for (const i of on) { x += B[i].x; z += B[i].z; } return [x / on.length, z / on.length]; };
  const movers = new Set(at.flatMap(([, on]) => on)), homes = new Map();
  files.forEach((f, i) => { if (f.born < until && !(f.gone && f.died < until) && !movers.has(i)) { const d = f.p.slice(0, Math.max(0, f.p.lastIndexOf('/'))) || '.'; homes.has(d) ? homes.get(d).push(i) : homes.set(d, [i]); } });
  const all = middle(files.map((_, i) => i)), far = files.reduce((m, _, i) => Math.max(m, Math.hypot(B[i].x - all[0], B[i].z - all[1])), 0) * 1.1;
  return at.flatMap(([dir, on], k) => {
    const [x, z] = middle(on), home = homes.get(dir), turn = k * 2.4;
    let [dx, dz] = [x - all[0], z - all[1]], d = Math.hypot(dx, dz);
    if (d < unit) [dx, dz, d] = [Math.cos(turn), Math.sin(turn), 1];
    const by = home ? middle(home).map((v, j) => v - [x, z][j]) : [dx / d * far, dz / d * far];
    return on.map((i, j) => [i, ...by, MOVE.clear + MOVE.over * (k + j / on.length) / at.length]);
  });
}
// what a share card or film says about this city
function shareInfo() {
  let [owner, repo] = route ? [route[1], route[2]] : data.name.includes('/') ? data.name.split('/').slice(-2) : ['', data.name];
  const year = t => new Date(t * 1000).getFullYear();
  // with someone's buildings lit, the card is theirs, and its link opens the city on them (on
  // gitropolis.dev, which a city scanned here can be seen on too when it came from GitHub)
  const p = lit >= 0 ? personInfo(lit) : null;
  const home = route ? shareLink : data.github && `https://gitropolis.dev/${data.github}`;
  const link = p && home ? `${home}?${new URLSearchParams({ by: authors[lit], ...(mode === 'm' && { most: '' }) })}`.replace(/=$/, '') : shareLink;
  if (p && !route && data.github) [owner, repo] = data.github.split('/');
  return {
    link,
    badge: route && !p ? shareLink : null,
    filename: `gitropolis-${owner ? owner + '-' : ''}${repo}${p ? `-by-${p.name}` : ''}`.replace(/[^\w.-]+/g, '-'),
    capture: captureCity,
    stage: stageCity,
    info: {
      owner, repo,
      phrase: tr(CITY_PHRASE, CITY_PHRASE_ZH)[layout.kind] || layout.kind,
      reasons: layout.kind !== data.identity?.city ? [] : tr(data.identity.reasons, data.identity.reasons.map(reasonZh).filter(Boolean)),
      stats: [[LIVE, tr('buildings', '栋楼')], [data.stats.loc, tr('lines', '行代码')], [data.stats.commits, tr('commits', '次提交')]],
      years: [year(data.start), year(data.end)],
      activity(n) {
        const bins = new Array(n).fill(0);
        for (const c of commits) bins[Math.min(n - 1, Math.floor((c[0] - data.start) / span * n))]++;
        const max = Math.max(1, ...bins);
        return bins.map(v => v ? 0.15 + 0.85 * Math.sqrt(v / max) : 0);
      },
      url: link.replace(/^https:\/\//, ''),
      ...(p && { person: p }),
      // (a film of the whole city can show who came when)
      ...(!p && crowd.length > 1 && { crowd }),
    },
    ...(!p && YEAR && { year: yearInfo(YEAR, owner, repo) }),
  };
}
// Everyone who made a commit, in the order they came (not only those a building is named for). A film
// can show them arriving, and name the busiest: on a sign over the building each began at, when it's
// one of the city's and was standing by the time they came. hold: how long a sign is up, along the timeline.
// (pace: a people film's clock. Both are made again when GitHub says two names are one person: see sortOut)
let crowd = crowdOf(data), pace = paceOf(crowd, data);
function crowdFilm(signs, hold) {
  const named = signs ? namedOf(crowd, signs, hold, p => p.f >= 0 && B[p.f].w > 0.01 && B[p.f].born <= p.at) : [], spot = new THREE.Vector3();
  // who has come by `on` of the telling, and the signs up then, each with its spot as a share of the
  // frame (the camera's as it last drew). The finished city stands without signs.
  return on => ({
    n: arrived(crowd, on), done: on >= 1,
    signs: named.filter(p => on < 1 && p.on <= on && on < p.on + hold).map(p => {
      const b = B[p.f];
      spot.set(b.x, b.y + b.h, b.z).project(camera);
      return { p, x: spot.x * 0.5 + 0.5, y: 0.5 - spot.y * 0.5 };
    }),
  });
}
// A year's card lights the buildings put up in it, as one person's are lit on theirs: litIn says which
// (null when there's nothing to tell apart: none were, or next to nothing else was standing)
function litIn(year) {
  const from = Date.UTC(year, 0, 1) / 1000, to = Date.UTC(year + 1, 0, 1) / 1000, on = [];
  let standing = 0;
  files.forEach((f, i) => {
    if (f.born >= to || f.gone && f.died < to) return;
    standing++;
    if (f.born >= from) on.push(i);
  });
  return on.length && on.length < standing * 0.9 ? on : null;
}
const focusChanged = () => { buildings.geometry.attributes.aFocus.needsUpdate = true; marks.geometry.attributes.aOn.needsUpdate = true; };
function lightThese(on) {
  focusAttr.fill(0);
  for (const i of on) focusAttr[i] = 1;
  shared.uFocus.value = N; shared.uLit.value = 1;
  marks.material.uniforms.uMarks.value = on.length <= MARKS_UPTO ? 1 : 0;
  focusChanged();
}
// Share cards and films: the city framed for artW × artH art pixels, rendered off screen. While a
// stage is up the live view holds still; ending it puts the camera, the timeline and the flashes back.
// (view: a still of the city on another day than today: see viewOf)
function stageCity(artW, artH, bands, { signs = 0, hold = 0, view = null } = {}) {
  const crowdAt = crowdFilm(signs, hold);
  const keep = { l: camera.left, r: camera.right, zoom: camera.zoom, pos: camera.position.clone(), target: controls.target.clone(),
    tl: shared.uTimeline.value, focus: shared.uFocus.value, hover: shared.uHover?.value, heat: heat.slice(), playing,
    lit: shared.uLit.value, marks: marks.material.uniforms.uMarks.value, on: view && focusAttr.slice(),
    until: shared.uUntil.value, story: shared.uStory.value, fade: shared.uFade.value, night: shared.uNight.value, lamps: shared.uLamps.value, turn: shared.uTurn.value, snow: shared.uSnow.value, move: shared.uMove.value, work: shared.uWork.value, cranes: cranes?.on };
  // (halfway through the work: some of it done, some of it still to come)
  if (view?.works) studio.works(view.works);
  shared.uWork.value = view?.works ? 0.55 : view?.cranes ? 1 : 0;
  cranes?.set(view?.cranes);
  if (view?.moving) studio?.moves?.(movesOf(view));
  shared.uMove.value = view?.moving ?? 0;
  shared.uSnow.value = view?.snow ?? 0;
  shared.uNight.value = view?.night || view?.turn ? 1 : 0; shared.uLamps.value = view?.night ?? view?.turn ?? 0; shared.uTurn.value = 0;
  shared.uStory.value = 0; shared.uFade.value = 1; shared.uMoved.value++;
  // (what's in front of the ones it's about, down out of the way: see yearStage's lower)
  const raised = studio?.raised?.(), grounded = studio?.grounded?.();
  studio?.ground?.(null);
  if (view?.low?.size) {
    shared.uStory.value = 1;
    const up = Float32Array.from(files, f => f.born <= view.until && !(f.gone && f.died <= view.until) ? 1 : 0);
    studio.raise(up.map((u, i) => u * (view.low.get(i) ?? 1)), up);
  }
  staged = true; playing = false;
  camera.left = -ISO_H * artW / artH; camera.right = -camera.left;
  const fit = fitFrame(artW / artH, bands);
  // a person's card frames their buildings (though never so close the city around them is lost)
  if (lit >= 0) {
    const only = new Set();
    for (let i = 0; i < LIVE; i++) if (focusAttr[i]) only.add(i);
    const theirs = fitFrame(artW / artH, bands, only);
    Object.assign(fit, { center: theirs.center, zoom: Math.min(theirs.zoom, fit.zoom * 2.5) });
  }
  const those = view?.near ?? view?.lit;
  if (view?.close && those?.length) {
    const near = fitFrame(artW / artH, bands, new Set(those));
    Object.assign(fit, { center: near.center, zoom: Math.min(near.zoom, fit.zoom * view.close) });
  }
  aimPixel(fit.center, fit.zoom);
  if (view?.turn) shared.uTurn.value = halfway();
  // someone's buildings lit stay lit: the card is theirs (any other focus is the live view's own)
  if (lit < 0) shared.uFocus.value = -1;
  if (view) { shared.uFocus.value = -1; shared.uLit.value = 0; if (view.lit?.length) lightThese(view.lit); if (view.cranes) marks.material.uniforms.uMarks.value = 0; }
  if (shared.uHover) shared.uHover.value = -1;
  // (and the pixel city's per-building state brought up to date: a card drawn headless has had no frame yet)
  // (a still of a city whose houses would be a few pixels each is drawn twice as fine, as on the page. But not
  // the hosted site's link previews: they're drawn without a graphics card)
  const m = !signs && !hold && CARD !== 'og' && wideOf * artH * camera.zoom / (2 * ISO_H) < CLEAR ? 2 : 1;
  const calm = () => { heat.fill(0); buildings.geometry.attributes.aHeat.needsUpdate = true; studio?.update?.(); cranes?.update(shared.uTime.value, (camera.top - camera.bottom) / camera.zoom / artH / m * craneScale()); studio?.sites?.(cranes?.on); };
  return {
    // the finished city, no commit flashes
    // (or as it stood on a day before. A building takes a moment of the timeline to go up, so the clock
    // runs on by that much, and uUntil keeps out what was only begun after)
    still() {
      const over = view ? t01(view.until) : 1;
      if (over < 1) shared.uUntil.value = over;
      setTimeline(over < 1 ? clockOf(over) : 1);
      const was = shared.uFiner.value; shared.uFiner.value = m;
      try { calm(); return pix.capture(artW * m, artH * m); } finally { shared.uFiner.value = was; }
    },
    // a film: rewind, then each frame moves the telling on to u (0..1) and lets dt seconds pass. (The
    // history is as far on as the telling, but in a film of the people: that one keeps their pace.)
    rewind(seconds) { setTimeline(0); calm(); setFlashSeconds(seconds); },
    frame(u, dt) {
      const at = signs ? pace(u) : u;
      moveTimeline(at); tick(dt);
      return { img: pix.capture(artW, artH), date: fmtDate(data.start + at * span), crowd: crowdAt(u) };
    },
    end() {
      studio?.raise?.(...raised ?? [null]); studio?.ground?.(grounded ?? null);
      shared.uUntil.value = keep.until; shared.uStory.value = keep.story; shared.uFade.value = keep.fade; shared.uMoved.value++;
      shared.uWork.value = keep.work; cranes?.set(keep.cranes);
      shared.uMove.value = keep.move; shared.uSnow.value = keep.snow; shared.uNight.value = keep.night; shared.uLamps.value = keep.lamps; shared.uTurn.value = keep.turn;
      if (view) { focusAttr.set(keep.on); shared.uLit.value = keep.lit; marks.material.uniforms.uMarks.value = keep.marks; focusChanged(); }
      camera.left = keep.l; camera.right = keep.r; camera.zoom = keep.zoom; camera.updateProjectionMatrix();
      camera.position.copy(keep.pos); controls.target.copy(keep.target); camera.lookAt(keep.target);
      setTimeline(keep.tl); shared.uFocus.value = keep.focus; if (shared.uHover) shared.uHover.value = keep.hover;
      heat.set(keep.heat); buildings.geometry.attributes.aHeat.needsUpdate = true;
      setFlashSeconds(INTRO_SECONDS / speed);
      playing = keep.playing; staged = false; syncPlay();
      if (resized) fitWindow();
    },
  };
}
// The live city as the year in review's stage (story.js): it runs the clock forwards and back, moves the
// camera and lights buildings, a little every frame, so one page runs into the next. end() gives the
// view back as it was.
function yearStage() {
  const keep = { zoom: camera.zoom, pos: camera.position.clone(), target: controls.target.clone(), playing, moved: userMoved,
    lit: shared.uLit.value, focus: shared.uFocus.value, on: focusAttr.slice(), marks: marks.material.uniforms.uMarks.value, tl: shared.uTimeline.value, w: innerWidth, h: innerHeight };
  playing = false; userMoved = true; // (a window resized meanwhile doesn't move the camera)
  document.body.classList.add('in-review');
  controls.enabled = false;
  if (shared.uHover) shared.uHover.value = -1;
  glowAttr.fill(0);
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  // how far up each building is, 0..1, and as drawn: it springs a little past its height
  const up = Float32Array.from(B, b => smooth(b.born * 0.97, b.born * 0.97 + 0.03, keep.tl) * (1 - smooth(b.died * 0.97, b.died * 0.97 + 0.02, keep.tl)));
  const rise = up.slice(), want = new Float32Array(N).fill(1), wait = new Float32Array(N);
  const spring = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
  let at = data.start + Math.min(1, Math.max(0, (keep.tl - 0.03) / 0.97)) * span, fade = 0, dark = 0, white = 0, dusk = 1, fall = 1, lamps = 0, waking = 1, turning = false, work = 0;
  const short = new Float32Array(N).fill(1); // how much of its height each may have: see lower
  let low = null, bent = false;
  let pointing = false; // the lit ones are few enough for an arrow each: see light
  let ground = null; // the land's clock: what opens on a day is laid block after block, and only then built on (it starts wherever the telling does)
  const settled = studio?.settled;
  const down = new Float32Array(N); // (seconds a building has left to stay down: see finale)
  if (keep.tl >= 1) at = data.end + 1;
  studio?.raise?.(rise, up);
  shared.uStory.value = 1; shared.uFade.value = 0; shared.uFocus.value = N; shared.uLit.value = 1;
  focusAttr.fill(1); marks.material.uniforms.uMarks.value = 0; focusChanged();
  const standing = i => files[i].born <= at && !(files[i].gone && files[i].died <= at);
  const stage = {
    get at() { return at; },
    get canvas() { return renderer.domElement; }, // (only has its picture till the frame's over)
    get dark() { return shared.uNight.value; },
    get lit() { return fade > 0; }, // (some buildings are, and the rest have receded)
    get view() { return { center: controls.target.clone(), zoom: camera.zoom }; },
    // the clock, in seconds; gain: how bright the commits it passes flash (0: they don't; one that
    // touched half the city hardly does, or the whole of it would go white)
    clock(t, gain = 0) {
      if (gain && t > at) {
        let lo = 0, hi = commits.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (commits[mid][0] <= at) lo = mid + 1; else hi = mid; }
        for (let n = 0; lo < commits.length && commits[lo][0] <= t && n < 400; lo++) {
          const c = commits[lo], bright = gain * Math.min(1, 8 / c.length);
          for (let k = 1; k < c.length; k++, n++) heat[c[k]] = Math.max(heat[c[k]], bright);
        }
      }
      at = t;
      const v = t01(t);
      shared.uUntil.value = v; shared.uTimeline.value = clockOf(v);
    },
    // where the camera should be to show a page's view, clear of what's written over it
    shot(view, bands) {
      const all = fitFrame(viewW() / viewH(), bands);
      const those = view.near ?? view.lit;
      if (!view.close || !those?.length) return { center: all.center, zoom: all.zoom };
      const near = fitFrame(viewW() / viewH(), bands, new Set(those));
      return { center: near.center, zoom: Math.min(near.zoom, all.zoom * view.close) };
    },
    aim: aimPixel,
    // light these buildings, one after another over so many seconds (null: the whole city again)
    light(on, over = 0) {
      if (!on?.length) { want.fill(1); wait.fill(0); fade = 0; pointing = false; marks.material.uniforms.uMarks.value = 0; return; }
      if (shared.uFade.value === 0) focusAttr.fill(0); // (nothing's receded yet: they start as the rest do, and come out of it)
      want.fill(0); wait.fill(0); fade = 1;
      [...on].sort((a, b) => files[a].born - files[b].born).forEach((i, k) => { want[i] = 1; wait[i] = over * k / on.length; });
      // (the arrows go by what's lit, and those lit before take a moment to go out: they come up after that,
      // or for that moment there'd be one over each of the old ones too: see step)
      pointing = on.length <= MARKS_UPTO && !cranes?.on.length; // (a crane's mark enough)
      marks.material.uniforms.uMarks.value = 0;
      focusChanged();
    },
    // these stand in the way: down to so much of their height (a Map; null: they come back up)
    lower(which) { low = which?.size ? which : null; bent ||= !!low; },
    // everything that's on its way somewhere gets a little nearer (cut: all the way)
    step(dt, cut = false) {
      let moved = false, before = false; // (before: some of those lit before still are)
      if (studio?.land) {
        let to = shared.uTimeline.value; // (nor does the land go from under what's still coming down)
        for (let i = 0; i < N; i++) if (up[i] > 0 && settled[i] > to) to = settled[i];
        studio.ground(ground = cut || ground === null ? to : studio.land.toward(ground, to, dt));
      }
      for (let i = 0; i < N; i++) {
        const to = standing(i) && !(down[i] > 0) && (cut || !settled || ground >= settled[i]) ? 1 : 0;
        if (down[i] > 0) down[i] = cut ? 0 : down[i] - dt;
        if (up[i] !== to) {
          up[i] = cut ? to : to ? Math.min(1, up[i] + dt / 0.6) : Math.max(0, up[i] - dt / 0.45);
          rise[i] = (to ? Math.max(0, spring(up[i])) : up[i] * up[i]) * short[i];
          moved = true;
        }
        if (bent) {
          const s = low?.get(i) ?? 1;
          if (short[i] !== s) { const was = short[i]; short[i] = cut ? s : was + Math.sign(s - was) * Math.min(Math.abs(s - was), dt / 0.7); rise[i] *= short[i] / was; moved = true; }
        }
        if (wait[i] > 0 && !cut) { wait[i] -= dt; continue; }
        const f = focusAttr[i];
        if (f !== want[i]) {
          if (want[i] && f === 0 && fade) heat[i] = 0.8;
          focusAttr[i] = cut ? want[i] : f + Math.sign(want[i] - f) * Math.min(Math.abs(want[i] - f), dt / 0.35);
        }
        if (!want[i] && focusAttr[i] > 0.5) before = true;
      }
      if (bent && !low && short.every(s => s === 1)) bent = false;
      if (pointing && !before) marks.material.uniforms.uMarks.value = 1;
      if (moved) shared.uMoved.value++;
      if (work && shared.uWork.value < 1) shared.uWork.value = cut ? 0.55 : Math.min(1, shared.uWork.value + dt / work);
      cranes?.update(shared.uTime.value, shared.uPx.value * craneScale(), i => rise[i]);
      studio?.sites?.(cranes?.on);
      if (shared.uMove.value) {
        shared.uMove.value += dt; shared.uMoved.value++;
        if (cut || shared.uMove.value > MOVE.clear + MOVE.over + MOVE.fly) shared.uMove.value = 0;
      }
      const s = shared.uSnow.value;
      if (s !== white) shared.uSnow.value = cut ? white : s + Math.sign(white - s) * Math.min(Math.abs(white - s), dt / fall);
      if (!cut) shared.uIdle.value += dt * Math.min(1, s * 2);
      // (a night left halfway round the world lifts before another falls)
      const n = shared.uNight.value, left = shared.uTurn.value && !turning, deep = left ? 0 : dark;
      if (n !== deep) shared.uNight.value = cut ? deep : n + Math.sign(deep - n) * Math.min(Math.abs(deep - n), dt / dusk);
      if (left && !shared.uNight.value) shared.uTurn.value = 0;
      const p = shared.uLamps.value;
      if (p !== lamps && !turning) shared.uLamps.value = cut ? lamps : p + Math.sign(lamps - p) * Math.min(Math.abs(lamps - p), dt / waking);
      const u = shared.uFade.value;
      if (u !== fade) shared.uFade.value = cut ? fade : u + Math.sign(fade - u) * Math.min(Math.abs(fade - u), dt / 0.5);
      if (!fade && shared.uFade.value === 0) focusAttr.fill(1);
      focusChanged();
    },
    // night falls over so many seconds, with a light on in this share of the buildings (0: it's day again)
    night(on, over = on ? 2.8 : 1.6, share = on) { dark = on ? 1 : 0; dusk = over; turning = false; if (on) shared.uLamps.value = lamps = share; },
    // the lights go on, one building after another, until this share of them has one
    wake(share, over) { lamps = share; waking = over / Math.max(share, 1e-3); },
    // the night goes round: k, how far (null: the evening halfway across the city, and it stays there;
    // stay: how far on its way to that)
    turn(share, k, stay = false) {
      turning = stay || k === null || k < 1;
      shared.uTurn.value = !turning ? 0 : stay ? Math.max(1e-3, halfway() * (k ?? 1)) : k ?? halfway(); shared.uNight.value = dark = turning ? 1 : 0; shared.uLamps.value = lamps = share;
    },
    // it snows till the city's under it, and the traffic with it (0: it thaws)
    snow(on, over = on ? 2.4 : 1.8) { white = on ? 1 : 0; fall = over; },
    // moving day: they're all in place again at the end of it
    move(view) { if (!shared.uMove.value) { studio?.moves?.(movesOf(view)); shared.uMove.value = 1e-3; } },
    // The last page's: what the year put up goes up again, all of it in a couple of seconds, with the cranes on
    // top; or the scaffolding goes round. (null: it's another page's turn, and all that's put away)
    finale(view, cut = false) {
      for (const c of view?.cranes ?? []) c.since = null; // (what they stand on is where it was when they came)
      cranes?.set(view?.cranes);
      if (view?.works) studio.works(view.works);
      work = view?.works ? 6 : 0; shared.uWork.value = work ? 1e-3 : view?.cranes ? 1 : 0;
      down.fill(0);
      if (view?.raise && !cut) view.raise.forEach((i, k) => { down[i] = 0.5 + 1.9 * k / view.raise.length; });
    },
    play(frame) { story = frame; },
    end() {
      story = null;
      document.body.classList.remove('in-review');
      shared.uStory.value = 0; shared.uFade.value = 1; shared.uUntil.value = 9; shared.uMoved.value++; shared.uNight.value = 0; shared.uTurn.value = 0; shared.uSnow.value = 0; shared.uMove.value = 0;
      shared.uWork.value = 0; cranes?.set(null);
      studio?.raise?.(null); studio?.ground?.(null);
      shared.uFocus.value = keep.focus; shared.uLit.value = keep.lit; focusAttr.set(keep.on); marks.material.uniforms.uMarks.value = keep.marks; focusChanged();
      heat.fill(0); setTimeline(keep.tl);
      userMoved = keep.moved; controls.enabled = true;
      // (as it was; or framed anew, in a window of another shape)
      if (!userMoved && layout?.camera && (innerWidth !== keep.w || innerHeight !== keep.h)) { FIT = null; planCamera(layout.camera); }
      else { camera.zoom = keep.zoom; camera.updateProjectionMatrix(); camera.position.copy(keep.pos); controls.target.copy(keep.target); camera.lookAt(keep.target); }
      controls.update();
      playing = keep.playing; syncPlay();
    },
  };
  return stage;
}
const captureCity = (artW, artH, bands, view) => { const st = stageCity(artW, artH, bands, { view }); try { return st.still(); } finally { st.end(); } };

// the deleted files come down in the order they went (they're last in files, sorted by when): the
// next to go, as the timeline moves on
let di = LIVE;
const comesDown = i => B[i].died * 0.97; // when its building starts to come down
function setTimeline(v) {
  shared.uTimeline.value = v;
  const now = data.start + v * span;
  // binary search the commit pointer when scrubbing
  let lo = 0, hi = commits.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (commits[mid][0] <= now) lo = mid + 1; else hi = mid; }
  ci = lo;
  for (di = LIVE; di < N && comesDown(di) <= v;) di++;
}

// played, the quiet stretches go by quicker than the busy ones (the strip under the city is still the calendar)
const beat = beatOf(B.slice(0, LIVE).map(b => b.born), commits.map(c => t01(c[0])));
function advance(dt) {
  if (!playing) return;
  moveTimeline(beat.at(beat.of(shared.uTimeline.value) + dt * speed / INTRO_SECONDS));
  if (shared.uTimeline.value >= 1) { playing = false; syncPlay(); drawTrack(); }
}

// move forward in time, flashing every building touched by the commits we pass
// busy repos pass hundreds of commits per second of playback: dim each flash so the city doesn't white out
let flashGain = 1;
const setFlashSeconds = secs => { flashGain = Math.min(1, 25 / (commits.length / secs)); };
setFlashSeconds(INTRO_SECONDS);
function moveTimeline(v) {
  const now = data.start + v * span;
  let flashed = 0;
  while (ci < commits.length && commits[ci][0] <= now) {
    if (flashed < 400) for (let k = 1; k < commits[ci].length; k++) { const j = commits[ci][k]; heat[j] = Math.max(heat[j], flashGain); flashed++; }
    ci++;
  }
  // a building coming down flashes as it goes
  for (; di < N && comesDown(di) <= v; di++) heat[di] = 1;
  shared.uTimeline.value = v;
}

// ------------------------------------------------------------ labels for top-level districts
const labelSource = layout
  ? layout.labels.slice(0, 24).map(l => ({ data: { name: l.text }, path: l.path, born: l.born || 0, hue: 0, at: [l.x, l.z], y: l.y || 0 }))
  : (root.children || []).filter(c => c.children && c.leaves().some(l => l.data.i < LIVE)).slice(0, 24); // (not one only deleted files were in)
const labelEls = labelSource.map(n => {
  const el = document.createElement('div');
  el.className = 'label';
  el.textContent = n.data.name;
  const c = new THREE.Color().setHSL(n.hue, 1, 0.65);
  el.style.color = studio ? studio.style.ink : `#${c.getHexString()}`;
  $('#labels').append(el);
  const p = n.at ? new THREE.Vector3(n.at[0], plateStep * 2 + (n.y || 0), n.at[1])
    : new THREE.Vector3((n.x0 + n.x1) / 2 - cx, plateStep, n.y1 - cz + est * 0.15);
  return { el, n, p };
});
// which named district each file belongs to (the longest named folder it sits in), for hovering
const fileLabel = new Int16Array(N).fill(-1), labelMembers = labelSource.map(() => []);
if (layout) files.forEach((f, i) => {
  let best = -1, len = -1;
  labelSource.forEach((n, k) => { if (n.path && (f.p === n.path || f.p.startsWith(n.path + '/')) && n.path.length > len) { best = k; len = n.path.length; } });
  fileLabel[i] = best;
  if (best >= 0) labelMembers[best].push(i);
});
// pixel art plants each sign in the middle of its district (the planners put names on the edge, which
// is out of view once you zoom in): at the district's own building nearest the centre of its buildings
// (weighted by size), so a district in several pieces still gets its sign on one of them
if (PIXEL) labelEls.forEach(({ p }, k) => {
  // (nor on the overnight city's fishing village, down at the water with files from every district)
  const all = labelMembers[k].filter(i => i < LIVE), inland = all.filter(i => !layout?.founders?.includes(i)), m = inland.length ? inland : all;
  if (!m.length) return;
  let x = 0, z = 0, w = 0;
  for (const i of m) { const a = B[i].w * B[i].d + 1e-6; x += B[i].x * a; z += B[i].z * a; w += a; }
  x /= w; z /= w;
  let best = m[0], d = Infinity;
  for (const i of m) { const e = (B[i].x - x) ** 2 + (B[i].z - z) ** 2; if (e < d) { d = e; best = i; } }
  p.set(B[best].x, B[best].y + plateStep, B[best].z);
});
let hoverLabel = -1, labelsOn = true;
function hoverDistrict(k) {
  if (k === hoverLabel) return;
  glowAttr.fill(0);
  for (const i of labelMembers[k] || []) glowAttr[i] = 1;
  hoverLabel = k;
}
// the names button on the timeline, or L, hides and shows the names (for a clean screenshot)
let noteTimer = 0;
function note(text) {
  const n = $('#note');
  n.textContent = text; n.classList.add('show');
  clearTimeout(noteTimer); noteTimer = setTimeout(() => n.classList.remove('show'), 1800);
}
function setLabels(on, quiet = false) {
  labelsOn = on;
  $('#labels').style.display = on ? '' : 'none';
  $('#names').classList.toggle('off', !on);
  $('#names').setAttribute('aria-pressed', String(on));
  if (quiet) return;
  note(on ? tr('names shown · L to hide', '名字已显示 · 按 L 隐藏') : tr('names hidden · L to show', '名字已隐藏 · 按 L 显示'));
  // remembered in this browser, so someone who'd rather not see them only says so once
  try { localStorage.setItem('gitropolis.names', on ? 'on' : 'off'); } catch { /* private window: not remembered */ }
}
$('#names').onclick = () => setLabels(!labelsOn);
try { if (localStorage.getItem('gitropolis.names') === 'off') setLabels(false, true); } catch { /* storage blocked: names stay on */ }
addEventListener('keydown', e => {
  if (e.code !== 'KeyL' || e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea')) return;
  setLabels(!labelsOn);
});
const tmp = new THREE.Vector3();
// labels arrive biggest district first; each is shown only if it doesn't collide with one already placed
function placeLabels(boxes, reserved = []) {
  const placed = [...reserved];
  return boxes.map(b => {
    if (!b) return false;
    const hit = placed.some(o => Math.abs(b.x - o.x) * 2 < b.w + o.w + 8 && Math.abs(b.y - o.y) * 2 < b.h + o.h + 4);
    if (!hit) placed.push(b);
    return !hit;
  });
}
function updateLabels() {
  if (!labelsOn) return;
  // pixel art: the whole city shows only its biggest districts' names; closer in, more of them
  const zoomIn = PIXEL && FIT ? camera.zoom / FIT.zoom : Infinity;
  const shown = zoomIn < 1.35 ? 6 : zoomIn < 2.2 ? 12 : labelEls.length;
  const boxes = labelEls.map(({ el, n, p }, k) => {
    if (k >= shown && k !== hoverLabel) return null;
    tmp.copy(p).project(camera);
    if (tmp.z >= 1 || shared.uTimeline.value < n.born) return null;
    el.w ||= el.offsetWidth || n.data.name.length * 7 + 14;
    el.h ||= el.offsetHeight || 20;
    // a pixel name is a sign on a post planted at the spot, so its box sits above it
    const y = (-tmp.y * 0.5 + 0.5) * innerHeight - (PIXEL ? el.h / 2 + 8 : 0);
    return { x: (tmp.x * 0.5 + 0.5) * innerWidth, y, w: el.w, h: el.h };
  });
  // the hovered district's name goes first, so it always gets its place
  const order = boxes.map((_, k) => k);
  if (hoverLabel >= 0) order.sort((a, b) => (b === hoverLabel) - (a === hoverLabel));
  // and none goes under the title, the date, the timeline or the links
  const hud = [...document.querySelectorAll('#hud, #date, #bar, #links')].map(e => e.getBoundingClientRect()).filter(r => r.width)
    .map(r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }));
  const placed = placeLabels(order.map(k => boxes[k]), hud), show = [];
  order.forEach((k, j) => { show[k] = placed[j]; });
  labelEls.forEach(({ el, p }, k) => {
    el.style.display = show[k] ? '' : 'none';
    if (!show[k]) return;
    el.style.left = `${boxes[k].x}px`;
    el.style.top = `${boxes[k].y}px`;
    el.classList.toggle('on', k === hoverLabel);
    // perspective views fade far names; the isometric pixel view has no near and far, nor a board seen from above
    el.style.opacity = camera.isOrthographicCamera || STYLE === 'chip' ? 1 : Math.max(0.15, Math.min(1, 1.6 - camera.position.distanceTo(p) / SIZE));
  });
}

// ------------------------------------------------------------ hover + focus
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const tip = $('#tip');
let hoverId = -1, lastMove = 0, downAt = null;
const importers = files.map(() => []);
files.forEach((f, i) => f.imp.forEach(j => importers[j].push(i)));

function pick(e) {
  mouse.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1);
  raycaster.setFromCamera(mouse, camera);
  const t = shared.uTimeline.value;
  // a building that's up, or the rubble on a lot whose building has come down, whichever is nearer
  const up = raycaster.intersectObject(buildings).find(h => B[h.instanceId].born <= t && t < B[h.instanceId].died * 0.97 + 0.02);
  const down = rubble && raycaster.intersectObject(rubble).find(h => t >= B[rubble.userData.lot[h.instanceId]].died * 0.97 + 0.01);
  if (down && !(up && up.distance < down.distance)) return rubble.userData.lot[down.instanceId];
  return up ? up.instanceId : -1;
}
renderer.domElement.addEventListener('pointermove', e => {
  const t = performance.now();
  if (t - lastMove < 40 || e.pointerType === 'touch') return; // (a finger moving is panning: its tip comes with a tap)
  lastMove = t;
  hover(e);
});
function hover(e) {
  hoverId = pick(e);
  shared.uHover.value = hoverId;
  hoverDistrict(hoverId >= 0 ? fileLabel[hoverId] : -1);
  if (hoverId < 0) { tip.style.display = 'none'; renderer.domElement.style.cursor = ''; return; }
  renderer.domElement.style.cursor = 'pointer';
  const f = files[hoverId];
  // built from text nodes: a file name is data, never markup (a repo can name a file <img onerror=…>)
  const row = (...parts) => { const d = document.createElement('div'); for (const [k, v] of parts) { if (k) { const s = document.createElement('span'); s.textContent = k; d.append(s, ' '); } d.append(v); } return d; };
  const name = document.createElement('b'); name.textContent = f.p;
  // a person: their face and their name
  const who = (k, a) => { const d = row([k, authors[same[a]]]); d.classList.add('who'); d.insertBefore(faceEl(same[a]), d.lastChild); return d; };
  tip.replaceChildren(name,
    row([tr('lines', '行数'), `${f.loc.toLocaleString()} · `], [tr('commits', '提交'), String(f.churn)]),
    ...(f.gone ? [] : [row([tr('imports', '引用'), `${f.imp.length} · `], [tr('imported by', '被引用'), String(inDeg[hoverId])])]),
    row([tr('born', '建于'), `${fmtDate(f.born)} · `], [tr('last edit', '最近改动'), fmtDate(f.last)]),
    ...(f.b !== undefined ? [who(tr('built by', '建造者'), f.b)] : []),
    ...(f.m !== undefined && same[f.m] !== same[f.b] ? [who(tr('most commits', '提交最多'), f.m)] : []),
    ...(f.gone ? [row([tr('deleted', '拆于'), fmtDate(f.died)])] : []),
    ...(hoverLabel >= 0 ? [row([tr('district', '街区'), `${labelSource[hoverLabel].path} · ${labelMembers[hoverLabel].filter(i => i < LIVE).length.toLocaleString()} ${tr('files', '个文件')}`])] : []));
  tip.style.display = 'block';
  // on screen, however narrow it is and wherever the finger was (above the timeline, not under it)
  tip.style.left = `${Math.max(8, Math.min(e.clientX + 16, innerWidth - 380))}px`;
  tip.style.top = `${Math.max(8, Math.min(e.clientY + 16, $('#bar').getBoundingClientRect().top - tip.offsetHeight - 8))}px`;
}
renderer.domElement.addEventListener('pointerleave', () => { hoverDistrict(-1); });
renderer.domElement.addEventListener('pointerdown', e => {
  downAt = [e.clientX, e.clientY];
  if (e.pointerType === 'touch') tip.style.display = 'none'; // (the city is about to move from under it)
});
renderer.domElement.addEventListener('pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return;
  // a phone has no hover: a tap is both, the tip and the focus
  if (e.pointerType === 'touch') hover(e);
  focus(pick(e));
});
let lit = -1; // the builder whose buildings are lit (who built what, below)
function focus(id) {
  if (lit >= 0) { lit = -1; shared.uLit.value = 0; syncWho(); }
  shared.uFocus.value = id;
  focusAttr.fill(id < 0 ? 1 : 0);
  if (id >= 0) {
    focusAttr[id] = 1;
    files[id].imp.forEach(j => { focusAttr[j] = 1; });
    importers[id].forEach(j => { focusAttr[j] = 1; });
  }
  buildings.geometry.attributes.aFocus.needsUpdate = true;
}
addEventListener('keydown', e => { if (e.code === 'Escape' && !whoEscape()) focus(-1); });

// ---- who built what: everyone who built the city, and one person's buildings lit, the rest of the
// city fading to ghosts, with a card saying what they built and where. (A city scanned before builders
// were recorded has none, and one built by one person has nothing to pick between.)
const authors = data.authors || [];
const faces = data.faces || [];
const OWN = { b: f => same[f.b], m: f => same[f.m ?? f.b] }; // whose a building is: who built it, or who made the most of its commits
// Someone may have committed under two names: they're one person here, shown by the name with the most
// commits. same: each author as who they're shown as; person: them as the crowd has them (their title,
// and all their commits; none for a bot). Sorted out again when the site has said whose account is whose
let same, person, people;
const tally = {};
function sortOut() {
  crowd = titlesOf(crowdOf(data), data, layout?.kind ?? data.identity?.city); pace = paceOf(crowd, data);
  same = authors.map((_, k) => k); person = new Map();
  for (const p of crowd) if (p.who.length) {
    const [as] = p.who.sort((x, y) => (faces[y]?.n ?? 0) - (faces[x]?.n ?? 0));
    for (const k of p.who) same[k] = as;
    person.set(as, p);
  }
  for (const m in OWN) {
    tally[m] = authors.map(() => 0);
    for (let i = 0; i < LIVE; i++) { const k = OWN[m](files[i]); if (k !== undefined) tally[m][k]++; }
  }
  people = authors.map((a, k) => k).filter(k => tally.b[k] || tally.m[k])
    .sort((x, y) => tally.b[y] - tally.b[x] || tally.m[y] - tally.m[x] || x - y);
}
sortOut();
let mode = params.has('most') ? 'm' : 'b', whoOpen = false;
const whoBtn = $('#who'), whoPanel = $('#builders'), whoFind = $('#who-find'), whoBody = $('#builders .body');
const whoBack = $('#builders .back'), whoTitle = $('#builders .title');
const WHO_ROWS = 400; // the rest are a search away
function light(k) {
  focus(-1);
  if (k >= 0) {
    lit = k;
    // someone who built none (only made the most commits on some) is shown by those instead
    if (!tally[mode][k]) mode = mode === 'b' ? 'm' : 'b';
    // focused on no building in particular (N is none of them): no arcs, only their buildings stand out
    shared.uFocus.value = N; shared.uLit.value = 1;
    let n = 0; // (the ones standing at the end, as their card counts them)
    for (let i = 0; i < N; i++) { focusAttr[i] = OWN[mode](files[i]) === k ? 1 : 0; if (i < LIVE) n += focusAttr[i]; }
    buildings.geometry.attributes.aFocus.needsUpdate = true;
    // markers over them when they're few; and they flash, as when a commit touches them, to catch the eye
    marks.material.uniforms.uMarks.value = n <= MARKS_UPTO ? 1 : 0;
    marks.geometry.attributes.aOn.needsUpdate = true;
    for (let i = 0; i < N; i++) if (focusAttr[i]) heat[i] = 1;
  }
  frameWho();
  syncWho();
}
function showWho(open) {
  whoOpen = open;
  whoPanel.hidden = !open;
  whoBtn.setAttribute('aria-expanded', String(open));
  if (!open && lit >= 0) light(-1); else syncWho();
  if (open && lit < 0 && !whoFind.hidden && matchMedia('(pointer: fine)').matches) whoFind.focus();
}
function setMode(m) {
  mode = m;
  if (lit >= 0) light(lit);
}
// the pixel city's camera glides to frame the lit person's buildings (clear of the panel), and back
// to the whole city after
let glideId = 0;
function frameWho() {
  if (!PIXEL || REC) return;
  if (!FIT || FIT.aspect !== viewW() / viewH() || FIT.h !== viewH()) FIT = fitFrame();
  let to = FIT;
  if (lit >= 0) {
    const only = new Set();
    for (let i = 0; i < LIVE; i++) if (focusAttr[i]) only.add(i);
    // beside the panel; on a phone, where it spans the screen's foot, above it
    const r = whoPanel.getBoundingClientRect(), bands = clearBands();
    if (r.width > innerWidth / 2) bands.bottom = Math.max(bands.bottom, (innerHeight - r.top + 16) / innerHeight);
    else if (r.width) bands.right = (innerWidth - r.left + 16) / innerWidth;
    to = fitFrame(viewW() / viewH(), bands, only);
    to.zoom = Math.min(to.zoom, FIT.zoom * 3); // (one small building isn't a close-up)
  }
  const c0 = controls.target.clone(), z0 = camera.zoom, t0 = performance.now(), id = ++glideId;
  const step = () => {
    if (id !== glideId) return;
    const u = Math.min(1, (performance.now() - t0) / 700), e = u * u * (3 - 2 * u);
    aimPixel(c0.clone().lerp(to.center, e), z0 + (to.zoom - z0) * e);
    if (u < 1) requestAnimationFrame(step);
  };
  step();
}
function syncWho() {
  whoBtn.classList.toggle('on', whoOpen || lit >= 0);
  whoBtn.title = tr('Who built what (B)', '谁盖了什么（B）');
  whoBack.hidden = lit < 0;
  whoTitle.textContent = lit >= 0 ? '' : tr('who built what', '谁盖了什么');
  whoFind.hidden = lit >= 0 || people.length <= 8;
  if (lit >= 0) cardWho(lit); else listWho();
  // the address says whose buildings are lit, so the link shows them too
  if (REC) return;
  const u = new URL(location.href);
  if (lit >= 0) u.searchParams.set('by', authors[lit]); else u.searchParams.delete('by');
  if (lit >= 0 && mode === 'm') u.searchParams.set('most', ''); else u.searchParams.delete('most');
  history.replaceState(history.state, '', u.toString().replace(/([?&]most)=(?=&|$)/, '$1'));
}
// built from text nodes throughout: a name is data, never markup
const tag = (name, cls, text) => { const e = document.createElement(name); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
function listWho() {
  const q = whoFind.value.trim().toLowerCase();
  const all = q ? people.filter(k => (person.get(k)?.who ?? [k]).some(a => authors[a].toLowerCase().includes(q))) : people, match = all.slice(0, WHO_ROWS);
  const rows = match.map(k => {
    const r = tag('div', 'row'), b = tag('button');
    b.title = tr(`Light up ${authors[k]}'s buildings`, `点亮 ${authors[k]} 盖的楼`);
    b.append(tag('span', '', authors[k]), tag('span', '', tally.b[k] ? tally.b[k].toLocaleString() : '–'));
    b.onclick = () => light(k);
    r.append(faceEl(k, 'lazy'), b);
    return r;
  });
  if (all.length > match.length) rows.push(tag('div', 'more', tr(`and ${(all.length - match.length).toLocaleString()} more: type a name`, `还有 ${(all.length - match.length).toLocaleString()} 人，输入名字来找`)));
  if (q && !match.length) rows.push(tag('div', 'more', tr('nobody by that name', '没有叫这个名字的人')));
  const sub = tag('div', 'sum', tr(`${people.length.toLocaleString()} people · buildings each one added`, `${people.length.toLocaleString()} 人 · 每人盖了几栋楼`));
  const list = tag('div', 'list');
  list.append(...rows);
  whoBody.replaceChildren(sub, list);
}
const ym = t => fmtDate(t);
function cardWho(k) {
  const f = lifeOf(k);
  const top = tag('div', 'who');
  const id = tag('div', 'id');
  id.append(tag('b', '', authors[k]));
  const gh = tag('a', 'gh'); gh.hidden = true; id.append(gh);
  whoIs(k).then(v => { if (!v) return; gh.textContent = `@${v.login} ↗`; gh.href = `https://github.com/${encodeURIComponent(v.login)}`; gh.target = '_blank'; gh.rel = 'noopener'; gh.hidden = false; });
  if (f.n) id.append(tag('small', '', `${f.n.toLocaleString()} ${tr(f.n > 1 ? 'commits' : 'commit', '次提交')} · ${ym(f.t[0])}${f.t[1] !== f.t[0] ? ` → ${ym(f.t[1])}` : ''}`));
  top.append(faceEl(k, 'now', 160), id); // (52px, on screens up to 3×)
  // both counts side by side; the one picked says which of their buildings are lit
  const stats = tag('div', 'stats');
  stats.setAttribute('role', 'group'); stats.setAttribute('aria-label', tr('Light up the buildings they', '点亮哪些楼'));
  for (const [m, text] of [['b', tr('built', '盖的楼')], ['m', tr('most commits', '提交最多的楼')]]) {
    const b = tag('button');
    b.append(tag('span', '', tally[m][k].toLocaleString()), tag('small', '', text));
    b.title = m === 'b' ? tr('Buildings whose file they added', '文件由这个人新增的楼') : tr('Buildings where they made the most of the commits', '这个人提交次数最多的楼');
    b.setAttribute('aria-pressed', String(m === mode));
    b.disabled = !tally[m][k];
    b.onclick = () => setMode(m);
    stats.append(b);
  }
  // what they're known for here, or, for most, when they came
  const p = person.get(k), t = p?.title, fame = t || p?.place ? tag('div', 'known') : null;
  if (t) fame.append(tag('b', '', tr(t.en, t.zh)), tag('small', '', tr(t.proof.en, t.proof.zh)));
  else fame?.append(tag('small', '', tr(`the ${nth(p.place)} to come`, `第 ${p.place.toLocaleString()} 位来的`)));
  const spots = whereOf(k);
  const share = tag('button', 'share', tr('share their buildings', '分享这些楼'));
  share.onclick = () => $('#share').click();
  whoBody.replaceChildren(top, ...(fame ? [fame] : []), stats, tag('div', 'sum', tr(`of ${LIVE.toLocaleString()} buildings${spots.length ? ` · in ${spots.join(' · ')}` : ''}`, `全城共 ${LIVE.toLocaleString()} 栋${spots.length ? ` · 分布：${spots.join(' · ')}` : ''}`)),
    ...(pix && layout ? [share] : []));
}
// how many commits someone made, and when their first and last were, under all their names
function lifeOf(k) {
  const p = person.get(k), all = (p?.who ?? [k]).map(a => faces[a]).filter(f => f?.t);
  return all.length ? { n: p?.n ?? all[0].n, t: [Math.min(p?.t ?? Infinity, ...all.map(f => f.t[0])), Math.max(...all.map(f => f.t[1]))] } : {};
}
// what a share card says about one person
function personInfo(k) {
  const f = lifeOf(k), v = known.get(k), t = person.get(k)?.title;
  const year = t => new Date(t * 1000).getFullYear();
  return {
    name: authors[k], initial: initialOf(k), ...(t && { title: tr(t.en, t.zh), proof: tr(t.proof.en, t.proof.zh) }),
    login: v?.login, img: v?.img,
    n: tally[mode][k], of: LIVE, most: mode === 'm', verb: mode === 'b' ? tr('built', '盖了') : tr('made the most commits on', '提交最多的有'),
    where: whereOf(k).join(' · ') || null,
    commits: f.n || 0, years: f.t ? f.t.map(year) : [year(data.start), year(data.end)],
  };
}
// the districts someone's buildings stand in, most first, as "src 11" (none in a city without named districts)
function whereOf(k) {
  const where = new Map();
  for (let i = 0; i < LIVE; i++) if (OWN[mode](files[i]) === k) where.set(fileLabel[i], (where.get(fileLabel[i]) || 0) + 1);
  if (![...where].some(([d]) => d >= 0)) return [];
  return [...where].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([d, c]) => `${d >= 0 ? labelSource[d].data.name : tr('elsewhere', '其他')} ${c}`);
}
const initialOf = k => (authors[k].match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase();

// Faces: a GitHub avatar, linking to their profile, for an author GitHub knows; otherwise their initial.
// A login comes from the scan (a no-reply email names it), from the hosted site, or from GitHub, asked
// once which account made a commit of theirs (and remembered: GitHub lets a visitor ask 60 times an hour)
const GH = data.github || (route && `${route[1]}/${route[2]}`);
const known = new Map(); // author -> { login, img } | null, once settled
const asking = new Map();
let ghTired = false; // GitHub said no more for now
// On the hosted site everyone's login comes at once, from the site (it has GitHub's answers for this
// city: the Worker's faces()), and GitHub is only asked about someone it couldn't say anything of
const avatarOf = login => `https://avatars.githubusercontent.com/${encodeURIComponent(login)}?s=64`;
let told = !route || (params.has('card') && !params.has('by') && !params.has('year')) || !(faces.some(f => f && !f.u) || data.people?.some(p => p[5]));
const logins = told ? Promise.resolve() : fetch(`/api/faces/${route[1]}/${route[2]}`).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(got => {
  if (!CARD) faces.forEach((f, k) => { if (f && !f.u && f.c in got) known.set(k, got[f.c] && { login: got[f.c], img: avatarOf(got[f.c]) }); });
  told = true;
  // (and names that turn out to be one account's are one person)
  const before = crowd.length;
  learn(data, got);
  if (crowdOf(data).length < before) {
    sortOut();
    whoBtn.hidden = people.length < 2;
    if (lit >= 0) light(same[lit]); else if (whoOpen) syncWho();
  }
  return got;
});
// (what's told about people waits for that, but not for long)
const sorted = ms => Promise.race([logins, new Promise(r => setTimeout(r, ms))]);
// (ask: false never asks GitHub, only says what's known already)
function whoIs(k, ask = true) {
  if (known.has(k)) return Promise.resolve(known.get(k));
  if (asking.has(k)) return asking.get(k);
  const f = faces[k], settle = v => { known.set(k, v); return v; };
  // a card drawn headless for a link preview is handed the face of the person it's for ("login/id"),
  // looked up by the site; it asks GitHub nothing itself
  if (params.get('card')) {
    const m = k === same[authors.indexOf(params.get('by'))] && /^([A-Za-z0-9-]{1,39})\/(\d{1,12})$/.exec(params.get('face') || '');
    return Promise.resolve(settle(m ? { login: m[1], img: `https://avatars.githubusercontent.com/u/${m[2]}?v=4&s=64` } : null));
  }
  if (f?.u) return Promise.resolve(settle({ login: f.u, img: avatarOf(f.u) }));
  if (!told) return logins.then(() => whoIs(k, ask));
  if (REC || !GH || !f?.c || ghTired) return Promise.resolve(null);
  const key = `gitropolis.face:${GH}:${f.c}`;
  try { const v = localStorage.getItem(key); if (v !== null) return Promise.resolve(settle(v ? JSON.parse(v) : null)); } catch {}
  if (!ask) return Promise.resolve(null);
  const p = fetch(`https://api.github.com/repos/${GH}/commits/${f.c}`, { headers: { Accept: 'application/vnd.github+json' } })
    .then(async r => {
      // (only a clear answer is remembered: a GitHub hiccup is asked again next time)
      if (!r.ok && r.status !== 404 && r.status !== 422) { if (r.status === 403 || r.status === 429) ghTired = true; asking.delete(k); return null; }
      const a = r.ok ? (await r.json()).author : null;
      const v = a?.login && /^https:\/\/avatars\.githubusercontent\.com\//.test(a.avatar_url)
        ? { login: a.login, img: `${a.avatar_url}${a.avatar_url.includes('?') ? '&' : '?'}s=64` } : null;
      try { localStorage.setItem(key, v ? JSON.stringify(v) : ''); } catch {}
      return settle(v);
    })
    .catch(() => { asking.delete(k); return null; });
  asking.set(k, p);
  return p;
}
// a face, linking to GitHub once it's known. In a list ('lazy') it's only asked for once it scrolls
// into view: GitHub is asked about everyone seen. On a district sign ('quiet') GitHub isn't asked at
// all: there are signs enough to spend a visitor's hourly allowance before they've opened anything
const sighted = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { sighted.unobserve(e.target); e.target.ask(); } });
// an avatar at px pixels across (they're remembered at 64: enough for a face in a list on a sharp
// screen, too few for a big one, which a browser would have to stretch)
const avatarAt = (img, px) => img.replace(/([?&])s=\d+/, `$1s=${px}`);
const seen = new Set(); // avatars that have loaded
function faceEl(k, when = 'now', px = 64) {
  const el = document.createElement('a');
  el.className = 'face';
  el.textContent = initialOf(k);
  const show = v => {
    if (!v) return;
    const img = new Image(), src = avatarAt(v.img, px);
    img.alt = ''; img.src = src; img.referrerPolicy = 'no-referrer';
    // (once one has loaded, it's there at once: the tooltip is made anew on every move)
    if (seen.has(src)) el.replaceChildren(img); else img.onload = () => { seen.add(src); el.replaceChildren(img); };
    el.href = `https://github.com/${encodeURIComponent(v.login)}`; el.target = '_blank'; el.rel = 'noopener';
    el.title = tr(`${v.login} on GitHub`, `GitHub 上的 ${v.login}`);
  };
  if (known.has(k)) show(known.get(k));
  else if (when === 'lazy') { el.ask = () => whoIs(k).then(show); sighted.observe(el); }
  else whoIs(k, when !== 'quiet').then(show);
  return el;
}

if (people.length > 1) {
  whoBtn.hidden = false;
  whoBtn.onclick = () => showWho(!whoOpen);
  whoBack.onclick = () => light(-1);
  $('#builders .x').onclick = () => showWho(false);
  whoFind.oninput = listWho;
  whoFind.onkeydown = e => { if (e.key === 'Enter') whoBody.querySelector('.row button')?.click(); };
  addEventListener('keydown', e => {
    if (e.code !== 'KeyB' || e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea')) return;
    e.preventDefault(); // (or the b lands in the search box it opens)
    showWho(!whoOpen);
  });
  const k = same[authors.indexOf(params.get('by'))] ?? -1;
  if (k >= 0 && people.includes(k)) { showWho(true); light(k); }
  // a sign names who founded its district: whoever built the most of it
  labelEls.forEach(({ el }, d) => {
    const n = new Map();
    for (const i of labelMembers[d]) if (i < LIVE && files[i].b !== undefined) n.set(OWN.b(files[i]), (n.get(OWN.b(files[i])) || 0) + 1);
    const [top] = [...n].sort((x, y) => y[1] - x[1])[0] ?? [];
    if (top !== undefined) el.prepend(faceEl(top, 'quiet'));
  });
}
// Esc steps back: from one person lit to everyone, and from everyone to the city (a focused building
// first lets go of its focus)
function whoEscape() {
  if (lit >= 0) { light(-1); return true; }
  if (!whoOpen || shared.uFocus.value >= 0) return false;
  showWho(false);
  return true;
}


// ------------------------------------------------------------ loop
function tick(dt) {
  shared.uTime.value += dt;
  if (!REC?.fixed) shared.uWave.value += dt;
  studio?.update?.();
  const decay = Math.exp(-dt * 4.0);
  for (let i = 0; i < N; i++) heat[i] *= decay;
  buildings.geometry.attributes.aHeat.needsUpdate = true;
}

if (!REC) {
  const clock = new THREE.Clock();
  let shown = false, watched = 0, late = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    if (staged) return; // a share film is being shot: hold the live view
    // (two frames in three slower than thirty a second, for three seconds on end: back to the usual art pixels)
    if (shared.uFiner.value > 1 && !document.hidden) {
      watched++; if (dt > 0.034) late++;
      if (watched >= 90) { if (late > 60) { laboured = true; pix.resize(); } watched = late = 0; }
    }
    if (story) { story(dt); tick(dt); renderFrame(); return; }
    advance(dt);
    tick(dt);
    drawTrack();
    $('#date .d').textContent = fmtDate(data.start + shared.uTimeline.value * span);
    $('#date .c').textContent = tr(`commit ${ci.toLocaleString()} / ${commits.length.toLocaleString()}`, `第 ${ci.toLocaleString()} / ${commits.length.toLocaleString()} 次提交`);
    controls.update();
    updateLabels();
    renderFrame();
    // the city is on screen: once it has stayed 15 s, a lost context may reload the page again
    if (!shown) { shown = true; setTimeout(() => { try { sessionStorage.removeItem('gitropolis.lost'); } catch { /* no storage */ } }, 15_000); }
  });
} else {
  record().catch(err => report('/fail', String(err?.stack || err)));
}

// ------------------------------------------------------------ benchmark (--bench)
// steady-state cost of a frame: CPU (traffic, per-building state) and GPU (forced to finish each frame)
async function bench() {
  PERF['setup since navigation'] = performance.now();
  setTimeline(1);
  const gl = renderer.getContext(), px = new Uint8Array(4);
  for (let i = 0; i < 10; i++) { tick(1 / 30); renderFrame(); }
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  renderer.info.autoReset = false;
  const frame = [], cpu = [];
  for (let i = 0; i < 120; i++) {
    renderer.info.reset();
    const t0 = performance.now();
    tick(1 / 30);
    const t1 = performance.now();
    renderFrame();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    frame.push(performance.now() - t0); cpu.push(t1 - t0);
  }
  window.gc?.(); // only exposed in --bench runs, so the heap figure is what's actually retained
  const stat = a => { const b = [...a].sort((x, y) => x - y); return { avg: +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2), p95: +b[Math.floor(b.length * 0.95)].toFixed(2) }; };
  await report('/bench', JSON.stringify({
    files: N, style: STYLE, city: layout?.kind, size: `${REC.w}x${REC.h}`,
    setupMs: Object.fromEntries(Object.entries(PERF).map(([k, v]) => [k, Math.round(v)])),
    frameMs: stat(frame), cpuTickMs: stat(cpu),
    triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls,
    vehicles: studio?.traffic?.count ?? 0,
    heapGrowthMB: Object.fromEntries(Object.entries(HEAP).map(([k, v]) => [k, +v.toFixed(1)])),
    heapAtLoadMB: +(BASE_HEAP).toFixed(0),
    cityMeshMB: +((studio?.meshBytes || 0) / 1e6).toFixed(1),
    jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1e6).toFixed(0) : null,
  }));
}

// ------------------------------------------------------------ cinematic recorder
function report(url, body) { return fetch(url, { method: 'POST', body }); }

async function record() {
  // the CLI shrinks pixel-art GIFs by exactly the art-pixel size, so tell it which one was used
  if (PIXEL) await report('/meta', JSON.stringify({ px: ART_PX }));
  document.body.classList.add('recording');
  controls.enabled = false;
  // the benchmark draws no text: it starts now, so its setup time isn't spent waiting for web fonts
  if (REC.bench) return bench();
  // the web fonts are optional: offline their stylesheet may never arrive, and while it's pending
  // document.fonts.ready doesn't resolve either. Give them a few seconds, then draw with what there is.
  const sheet = document.getElementById('webfonts');
  await Promise.race([
    (async () => {
      if (sheet && !sheet.dataset.done) await new Promise(r => { sheet.addEventListener('load', r); sheet.addEventListener('error', r); });
      if (PIXEL) await Promise.all([400, 600].map(w => document.fonts.load(`${w} 20px 'Pixelify Sans'`, 'a57'))); // (its 2, 5 and 7 are a face of their own: see index.html)
      await document.fonts.ready;
    })(),
    new Promise(r => setTimeout(r, 5000)),
  ]);

  // the landmark the film ends on: the most imported file (the city's CBD)
  const hb = B[hub];
  const hubPos = new THREE.Vector3(hb.x, hb.y + hb.h * 0.5, hb.z);
  const R = camera.position.length();
  const theta0 = Math.atan2(camera.position.z, camera.position.x);
  const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  const smooth = (a, b, u) => { const t = Math.min(1, Math.max(0, (u - a) / (b - a))); return t * t * (3 - 2 * t); };
  const pivot = new THREE.Vector3();

  // pixel art keeps its isometric angle: the film is a slow push-in and drift from the whole city
  // to its landmark, done with the orthographic zoom. (Not when it's of who joined: that one ends on
  // the whole city and everyone in front of it, as a team photo is taken.)
  const baseCam = layout?.camera || { az: 45, el: 30, dist: 1, target: [0, 0] };
  function shotPixel(u) {
    const push = REC.fixed || mob ? 0 : smooth(0.35, 1, u);
    if (!FIT || FIT.aspect !== viewW() / viewH() || FIT.h !== viewH()) FIT = fitFrame();
    aimPixel(FIT.center.clone().lerp(hubPos, push), FIT.zoom * (1 + 2.0 * push * push));
  }

  // a circuit board is filmed as it's seen, from straight above: a slow push-in on the hub, never turning
  function shotBoard(u) {
    planCamera(layout.camera);
    const k = REC.fixed ? 0 : smooth(0.35, 1, u);
    const from = controls.target.clone(), off = camera.position.clone().sub(from);
    pivot.copy(from).lerp(hubPos, k);
    camera.position.copy(pivot).addScaledVector(off, 1 - 0.6 * k * k);
    camera.lookAt(pivot);
  }

  function shot(u) {
    if (PIXEL) return shotPixel(u);
    if (layout?.kind === 'board') return shotBoard(u);
    const e = ease(u);
    pivot.set(0, 0, 0).lerp(hubPos, smooth(0.5, 1, u));
    const theta = theta0 + 1.7 * e;
    const r = R * (1.15 - 0.62 * e);
    const y = R * (0.62 - 0.32 * e) + hb.h * 0.5 * smooth(0.6, 1, u);
    camera.position.set(pivot.x + Math.cos(theta) * r, y, pivot.z + Math.sin(theta) * r);
    camera.lookAt(pivot);
  }

  // 2D overlay so the HUD is baked into every frame
  const out = document.createElement('canvas');
  out.width = REC.w; out.height = REC.h;
  const g = out.getContext('2d');
  const S = REC.h / 1080;
  const font = (px, w = 600) => `${w} ${Math.round(px * S)}px 'JetBrains Mono', monospace`;
  const glowText = (txt, x, y, color, blur) => {
    g.shadowColor = color; g.shadowBlur = blur * S; g.fillStyle = '#fff'; g.fillText(txt, x, y);
    g.shadowBlur = 0;
  };
  const stats = `${LIVE.toLocaleString()} buildings · ${data.stats.loc.toLocaleString()} LOC · ${data.stats.commits.toLocaleString()} commits`;
  const v = new THREE.Vector3();

  // --people (pixel art): who joined. Everyone gathers on a lawn along the foot of the picture as
  // they come, how many so far is counted under the commits, and the busiest are named. (The history
  // plays over two thirds of the film: a name sign every half second or so of it, each up for a
  // second and a half.) Half a second after the last of them the photo is taken: a camera's flash,
  // and how many built it, large.
  const mob = PIXEL && REC.people && REC.hud && !REC.still && crowd.length > 1 ? crowd : null;
  const playS = REC.dur * 0.67, crowdAt = crowdFilm(mob ? Math.round(playS * 2) : 0, 1.5 / playS);
  const gather = mob && gatheringOf(mob, Math.ceil(REC.w / ART_PX), Math.round(REC.h * 0.24 / ART_PX), Math.max(1, Math.floor(46 * S / ART_PX)));
  const footH = gather ? gather.h * ART_PX : 0;
  if (mob) { footBand = footH / REC.h; FIT = null; await loadFaces(mob); } // (the city is framed clear of it)
  let told = 0, since = 0; // how far on the telling is (0..1), and the frames since everyone had come

  const year = t => new Date(t * 1000).getFullYear();
  // pixel art: the words are on paper, as a share card's are, so they read on water as well as on grass.
  // (U: S, but no more than a narrow picture has room for)
  const U = Math.min(S, REC.w / 1400), HUD_FONT = studio?.style.font;
  const HUD_INK = '#14121c', HUD_SOFT = '#4a4458', HUD_PAPER = '#f2efe9', HUD_ACCENT = '#c0413b';
  const type = (px, w = 400) => { g.font = `${w} ${Math.round(px * U)}px ${HUD_FONT}`; g.letterSpacing = UNJOINED; };
  const wide = (txt, px, w) => { type(px, w); return Math.ceil(g.measureText(txt).width); };
  const say = (txt, x, y, px, color = HUD_INK, align = 'left') => { type(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(txt, x, y); };
  const paper = ({ x, y, w, h }) => {
    const b = Math.max(2, Math.round(4 * U)), sh = Math.max(3, Math.round(6 * U));
    g.fillStyle = HUD_INK; g.fillRect(x + sh, y + sh, w, h); g.fillRect(x, y, w, h);
    g.fillStyle = HUD_PAPER; g.fillRect(x + b, y + b, w - b * 2, h - b * 2);
  };
  const folk = n => `${n.toLocaleString()} ${n === 1 ? 'person' : 'people'}`;
  // where each sheet goes and what the title one says, the same for the whole film (once the fonts are in)
  let sheets = null;
  function layHud() {
    const m = Math.round(40 * U), P = Math.round(20 * U), gap = Math.round(14 * U), film = !REC.still;
    const box = (right, y, w, h) => ({ x: right ? REC.w - m - Math.round(w) : m, y: Math.round(y), w: Math.round(w), h: Math.round(h) });
    const zeros = txt => txt.replace(/\d/g, '0'); // (room for any number that long)
    const total = commits.length.toLocaleString();
    const date = film && box(true, m, Math.max(wide('0000-00', 60), wide(zeros(`commit ${total} / ${total}`), 17)) + P * 2, P * 2 + 74 * U);
    const count = mob && box(true, m + date.h + gap, wide(zeros(folk(mob.length)), 30) + P * 2, P * 2 + 22 * U);
    const built = mob && box(true, m + date.h + gap, wide(`built by ${folk(mob.length)}`, 46) + P * 2, P * 2 + 33 * U);
    // the title: no wider than the right-hand sheets leave it
    const max = REC.w - m * 2 - P * 2 - (film ? Math.max(date.w, built?.w ?? 0) + gap : 0);
    const cut = (txt, px) => { if (wide(txt, px) <= max) return txt; while (txt.length > 1 && wide(`${txt}…`, px) > max) txt = txt.slice(0, -1); return `${txt.trimEnd()}…`; };
    let np = 76; while (np > 30 && wide(data.name, np) > max) np -= 2;
    const lines = [[cut(data.name, np), np, 52, HUD_INK],
      [cut(`${year(data.start)}–${year(data.end)}   ·   ${LIVE.toLocaleString()} files   ·   ${data.stats.loc.toLocaleString()} lines`, 17), 17, 88, HUD_SOFT]];
    const id = data.identity;
    if (layout && id) {
      lines.push(['built like ', 30, 130, HUD_SOFT, CITY_PHRASE[layout.kind]]);
      if (layout.kind === id.city) id.reasons.slice(0, 2).forEach((r, k) => lines.push([cut(r, 15), 15, 160 + k * 22, HUD_SOFT]));
    }
    const title = box(false, m, Math.max(...lines.map(([txt, px, , , more = '']) => wide(txt + more, px))) + P * 2, P * 2 + (lines[lines.length - 1][2] + 3) * U);
    const tag = box(true, 0, wide('gitropolis', 14) + P * 1.2, 28 * U);
    tag.y = Math.round(REC.h - (footH ? footH + gap : m) - tag.h);
    // (what a city's signs keep clear of)
    const reserved = [title, date, built, tag, footH && { x: 0, y: REC.h - footH, w: REC.w, h: footH }].filter(Boolean).map(b => ({ x: b.x - 8 * U, y: b.y - 8 * U, w: b.w + 22 * U, h: b.h + 22 * U }));
    return { P, date, count, built, title, tag, lines, reserved };
  }

  // district names as the live view's signs (paper, ink edge, a post down to the spot), the biggest few on
  // a whole-city shot and more on a close-up, clear of the sheets. Gives those there's room for: their
  // boxes, and how to draw them.
  function pixelSigns() {
    const fs = Math.round(16 * S), pad = Math.round(6 * S), bw = Math.max(2, Math.round(2 * S)), post = Math.round(10 * S);
    const set = () => { g.font = `400 ${fs}px ${studio.style.uiFont || studio.style.font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = UNJOINED; };
    set();
    const shown = ZOOM > 1.5 ? labelEls.length : 6;
    const boxes = labelEls.map(({ n, p }, k) => {
      if (k >= shown || shared.uTimeline.value < n.born) return null;
      v.copy(p).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95) return null;
      const w = g.measureText(n.data.name).width + pad * 2 + bw * 2, h = fs + pad + bw * 2;
      const x = (v.x * 0.5 + 0.5) * REC.w, y = (-v.y * 0.5 + 0.5) * REC.h - post - h / 2;
      return { txt: n.data.name, x, y, w, h, foot: y + h / 2 + post };
    });
    const fit = placeLabels(boxes, (sheets?.reserved ?? []).map(r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w, h: r.h })));
    const signs = boxes.filter((_, k) => fit[k]);
    return {
      boxes: signs.map(b => ({ x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w + bw, h: b.h + bw })),
      draw() {
        set();
        for (const b of signs) {
          const x0 = Math.round(b.x - b.w / 2), y0 = Math.round(b.y - b.h / 2);
          g.fillStyle = '#14121c';
          g.fillRect(Math.round(b.x - bw / 2), y0 + b.h, bw, b.foot - y0 - b.h); // the post
          g.fillRect(x0 + bw, y0 + bw, b.w, b.h); // shadow
          g.fillRect(x0, y0, b.w, b.h);
          g.fillStyle = '#f2efe9'; g.fillRect(x0 + bw, y0 + bw, b.w - bw * 2, b.h - bw * 2);
          g.fillStyle = '#14121c'; g.fillText(b.txt, b.x, b.y + S);
        }
      },
    };
  }

  function pixelOverlay() {
    sheets ??= layHud();
    const { P, date, count, built, title, tag, lines, reserved } = sheets;
    const now = mob && crowdAt(told), signs = pixelSigns();
    const taken = now && now.done ? since++ / REC.fps - 0.5 : -1; // seconds since the photo was taken
    if (now) {
      g.imageSmoothingEnabled = false; g.drawImage(gather.upTo(now.n, 1 / REC.fps, taken), 0, REC.h - gather.tall * ART_PX, gather.w * ART_PX, gather.tall * ART_PX);
      drawSigns(g, now.signs.map(s => ({ p: s.p, x: s.x * REC.w, y: s.y * REC.h })), { W: REC.w, H: REC.h - footH, m: 24 * S, fs: Math.round(16 * S), font: HUD_FONT, art: ART_PX,
        reserved: [...reserved, ...signs.boxes], over: signs.draw });
    } else signs.draw();
    paper(title);
    for (const [txt, px, y, color, more] of lines) {
      say(txt, title.x + P, title.y + P + y * U, px, color);
      if (more) say(more, title.x + P + wide(txt, px), title.y + P + y * U, px, HUD_ACCENT);
    }
    if (date) { // films: the date and commit count tick along in the top-right corner
      const right = date.x + date.w - P;
      paper(date);
      say(fmtDate(data.start + shared.uTimeline.value * span), right, date.y + P + 41 * U, 60, HUD_INK, 'right');
      say(`commit ${ci.toLocaleString()} / ${commits.length.toLocaleString()}`, right, date.y + P + 72 * U, 17, HUD_SOFT, 'right');
      if (now) {
        const b = taken >= 0 ? built : count;
        paper(b);
        say(taken >= 0 ? `built by ${folk(now.n)}` : folk(now.n), right, b.y + P + (taken >= 0 ? 31 : 20) * U, taken >= 0 ? 46 : 30, HUD_INK, 'right');
      }
    }
    paper(tag);
    say('gitropolis', tag.x + tag.w / 2, tag.y + tag.h / 2 + 5 * U, 14, HUD_INK, 'center');
    if (taken >= 0 && taken < 0.2) { g.globalAlpha = 0.9 - taken * 4.5; g.fillStyle = HUD_PAPER; g.fillRect(0, 0, REC.w, REC.h); g.globalAlpha = 1; }
  }

  // quiet, print-like typography for the lit styles
  function studioOverlay() {
    const ST = studio.style;
    g.drawImage(renderer.domElement, 0, 0, REC.w, REC.h);
    if (!REC.hud) return;
    if (PIXEL) return pixelOverlay();
    const pad = 72 * S;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = '0px';
    g.fillStyle = ST.ink; g.font = `400 ${Math.round(76 * S)}px ${ST.font}`;
    g.fillText(data.name, pad, pad + 60 * S);
    g.fillStyle = ST.inkSoft; g.font = `400 ${Math.round(17 * S)}px ${ST.uiFont || 'Inter, sans-serif'}`;
    g.fillText(`${year(data.start)}–${year(data.end)}   ·   ${LIVE.toLocaleString()} files   ·   ${data.stats.loc.toLocaleString()} lines`, pad, pad + 98 * S);
    if (layout && data.identity) {
      const id = data.identity;
      const name = CITY_PHRASE[layout.kind];
      g.fillStyle = ST.ink; g.font = `italic 400 ${Math.round(30 * S)}px ${ST.font}`;
      g.fillText(`built like ${name}`, pad, pad + 146 * S);
      if (layout.kind === id.city && id.reasons.length) {
        g.fillStyle = ST.inkSoft; g.font = `400 ${Math.round(15 * S)}px ${ST.uiFont || 'Inter, sans-serif'}`;
        id.reasons.slice(0, 2).forEach((r, k) => g.fillText(r, pad, pad + (178 + k * 22) * S));
      }
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${ST.labelCase === 'upper' ? 500 : 400} ${Math.round((ST.labelCase === 'upper' ? 13 : 19) * S)}px ${ST.labelCase === 'upper' ? 'Inter, sans-serif' : ST.font}`;
    g.letterSpacing = ST.labelCase === 'upper' ? `${Math.round(3 * S)}px` : '0px';
    const fontPx = Math.round((ST.labelCase === 'upper' ? 13 : 19) * S);
    const boxes = labelEls.map(({ n, p }) => {
      if (shared.uTimeline.value < n.born) return null; // not built yet
      v.copy(p).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95) return null;
      const txt = ST.labelCase === 'upper' ? n.data.name.toUpperCase() : n.data.name;
      return { txt, x: (v.x * 0.5 + 0.5) * REC.w, y: (-v.y * 0.5 + 0.5) * REC.h, w: g.measureText(txt).width, h: fontPx };
    });
    // keep clear of the title block (and the date in films)
    const reserved = [{ x: pad + 260 * S, y: pad + 110 * S, w: 560 * S, h: 260 * S }];
    if (!REC.still) reserved.push({ x: REC.w - pad - 150 * S, y: pad + 50 * S, w: 340 * S, h: 120 * S });
    placeLabels(boxes, reserved).forEach((ok, k) => { if (ok) g.fillText(boxes[k].txt, boxes[k].x, boxes[k].y); });
    g.letterSpacing = '0px';
    if (!REC.still) {
      // films: the date and commit count tick along in the top-right corner
      g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      g.fillStyle = ST.ink; g.font = `400 ${Math.round(60 * S)}px ${ST.font}`;
      g.fillText(fmtDate(data.start + shared.uTimeline.value * span), REC.w - pad, pad + 56 * S);
      g.fillStyle = ST.inkSoft; g.font = `400 ${Math.round(17 * S)}px ${ST.uiFont || 'Inter, sans-serif'}`;
      g.fillText(`commit ${ci.toLocaleString()} / ${commits.length.toLocaleString()}`, REC.w - pad, pad + 90 * S);
    }
    g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = `400 ${Math.round(14 * S)}px ${ST.uiFont || 'Inter, sans-serif'}`;
    g.fillText('gitropolis', REC.w - pad * 0.7, REC.h - pad * 0.6);
  }

  function stillCamera(name) {
    const target = new THREE.Vector3(0, unit * 0.5, 0);
    if (STYLE === 'plan' || name === 'plan') {
      camera.fov = 12; camera.updateProjectionMatrix();
      camera.up.set(0, 0, -1);
      camera.position.set(0, (SIZE * 0.6) / Math.tan(THREE.MathUtils.degToRad(6)), 0);
      camera.lookAt(0, 0, 0);
      return;
    }
    // a small town is long and thin: come in closer so it doesn't shrink to a speck
    const near = layout?.kind === 'smalltown' ? 0.7 : 1;
    if (layout?.camera && (name === 'hero' || PIXEL)) return planCamera(layout.camera);
    const [az, el, d] = ({ hero: [35, N > 1000 ? 27 : 20, (N > 1000 ? 0.95 : 1.0) * near], aerial: [40, 42, 1.15 * near], street: [60, 7, 0.5] }[name] || [35, 13, 0.8])
      .map((x, k) => k < 2 ? THREE.MathUtils.degToRad(x) : x);
    camera.position.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az))
      .multiplyScalar(SIZE * camK * 1.55 * d).add(target);
    camera.lookAt(target);
  }

  function overlay(u) {
    if (studio) return studioOverlay();
    g.drawImage(renderer.domElement, 0, 0, REC.w, REC.h);
    const pad = 56 * S;
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.font = font(54, 800); glowText(data.name, pad, pad, '#ff4fd8', 28);
    g.font = font(20, 400); g.fillStyle = 'rgba(200,190,240,.75)'; g.fillText(stats, pad, pad + 74 * S);
    g.textAlign = 'right';
    g.font = font(64, 800); glowText(fmtDate(data.start + shared.uTimeline.value * span), REC.w - pad, pad - 6 * S, '#4ef0ff', 30);
    g.font = font(20, 400); g.fillStyle = 'rgba(200,190,240,.75)';
    g.fillText(`commit ${ci.toLocaleString()} / ${commits.length.toLocaleString()}`, REC.w - pad, pad + 74 * S);
    // district labels
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(18, 600);
    for (const { n, p, el } of labelEls) {
      if (shared.uTimeline.value < n.born) continue;
      v.copy(p).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
      g.globalAlpha = Math.max(0.2, Math.min(1, 1.6 - camera.position.distanceTo(p) / SIZE)) * (1 - smooth(0.8, 0.9, u));
      g.shadowColor = el.style.color; g.shadowBlur = 10 * S; g.fillStyle = el.style.color;
      g.fillText(n.data.name.toUpperCase(), (v.x * 0.5 + 0.5) * REC.w, (-v.y * 0.5 + 0.5) * REC.h);
      g.shadowBlur = 0;
    }
    g.globalAlpha = 1;
    // finale caption: the hub
    const cap = smooth(0.84, 0.9, u);
    if (cap > 0) {
      g.globalAlpha = cap; g.textAlign = 'center'; g.textBaseline = 'bottom';
      g.font = font(22, 400); g.fillStyle = 'rgba(200,190,240,.85)';
      g.fillText(`the busiest junction in town · imported by ${inDeg[hub]} files`, REC.w / 2, REC.h - pad - 46 * S);
      g.font = font(34, 800); glowText(files[hub].p, REC.w / 2, REC.h - pad, '#ff4fd8', 24);
      g.globalAlpha = 1;
    }
    g.textAlign = 'right'; g.textBaseline = 'bottom'; g.font = font(16, 600); g.fillStyle = 'rgba(78,240,255,.55)';
    g.fillText('made with gitropolis', REC.w - pad * 0.6, REC.h - pad * 0.5);
  }

  if (studio) await Promise.all([document.fonts.load(`400 64px ${studio.style.font}`), document.fonts.load(`400 16px ${studio.style.uiFont || 'Inter'}`), ...(PIXEL ? [document.fonts.load(`600 16px ${studio.style.font}`)] : [])]);
  if (REC.still) {
    setTimeline(1);
    heat.fill(0);
    stillCamera(REC.shot);
    for (let i = 0; i < 3; i++) { tick(0); renderFrame(); }
    overlay(0.5);
    const blob = await canvasPNG(out);
    await fetch('/frame?i=0', { method: 'POST', body: blob });
    await report('/done', '1');
    return;
  }

  const total = Math.round(REC.fps * REC.dur);
  const dt = 1 / REC.fps;
  setTimeline(0);
  setFlashSeconds(REC.dur * 0.67);
  const progress = document.createElement('div');
  progress.id = 'rec';
  document.body.append(progress);
  // warm up particle/heat state without capturing
  for (let i = 0; i < 10; i++) tick(dt);

  for (let i = 0; i < total; i++) {
    const u = i / (total - 1);
    told = Math.min(1, Math.max(0, (u - 0.03) / 0.67));
    moveTimeline(mob ? pace(told) : told); // (the people's film keeps their pace, not the calendar's)
    if (!REC.fixed && !mob && u > 0.86 && shared.uFocus.value !== hub) focus(hub);
    tick(dt);
    shot(u);
    renderFrame();
    overlay(u);
    const blob = await new Promise(r => out.toBlob(r, 'image/jpeg', 0.95));
    await fetch(`/frame?i=${i}`, { method: 'POST', body: blob });
    progress.textContent = `REC ${i + 1}/${total}`;
  }
  await report('/done', String(total));
  progress.textContent = 'DONE — you can close this tab';
}

// ?card=og|landscape|square|story|brand: just the share card. The hosted site's link previews open a
// city as ?card=og in a headless browser and take the PNG from window.__card; the CLI's --card asks
// for it to be posted back (&post=1). ?card=brand is the site's own picture, no repo named.
if (CARD && pix && layout) {
  if (params.has('year')) await naming();
  if (params.has('year') || params.has('by')) await sorted(10000);
  // ?card=social is the site's own picture at GitHub's 1280×640 for the repository's social preview
  const social = CARD === 'social', brand = CARD === 'brand' || social;
  const format = social ? 'social' : CARD === 'brand' ? 'brand' : CARD === 'og' ? 'landscape' : CARD;
  const about = shareInfo(), info = params.has('year') && about.year ? { annual: about.year } : about.info;
  if (brand) Object.assign(info, { owner: '', repo: 'gitropolis', lead: 'your git repo as ', phrase: 'a pixel-art city', url: 'gitropolis.dev' });
  drawCard(format, info, captureCity, { k: social ? 1 : 2, full: brand || params.has('full') })
    .then(canvasPNG)
    .then(async b => {
      if (params.get('post')) return fetch('/frame', { method: 'POST', body: b }).then(() => fetch('/done', { method: 'POST', body: '1' }));
      window.__card = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
    })
    .catch(err => { window.__card = `error: ${err?.message || err}`; if (params.get('post')) fail(err?.message || err); });
}

if (YEAR && pix && layout) {
  $('#year').textContent = `${YEAR} ${tr('in review', '年度回顾')}`; $('#year').hidden = false;
  $('#year').onclick = () => { if (lit >= 0) focus(-1); openYear(); };
}
// a link to a year (?year=2024) opens on its review
if (!CARD && !REC && params.has('year') && pix && layout && YEAR && lit < 0) openYear();

// poke at the city from the console with ?debug
if (params.has('debug')) window.__city = { px: PIXEL ? ART_PX : null, data, root, B, unit, camera, controls, setTimeline, focus, shared, bloom, scene, renderer, studio,
  review: dt => { story(dt); tick(dt); renderFrame(); } }; // (one frame of the year in review, for checking it frame by frame)
