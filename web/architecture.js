// Every building gets a shape that comes from its file: role and structure pick the form,
// age picks the era, the busiest files get spires and the most-edited ones keep a crane on site.
import { NIGHT_AT } from './pixel.js';
import * as THREE from 'three';
import { addFacadeDetail } from './surfaces.js';

const PERIPHERY = /(^|\/)(tests?|__tests__|specs?|e2e|fixtures?|samples?|examples?|docs?|playgrounds?|templates?|benchmarks?)(\/|$)/;
// a training run, a fine-tune (as the classifier counts them)
const TRAIN_RE = /(^|\/)(train|finetune|fine_tune|pretrain)[^/]*\.(py|c|cu)$/i;
const ROOF_BY_CITY = { farm: 'gable', port: 'flat', paris: 'mansard', smalltown: 'gable', la: 'flat', venice: 'hip', barcelona: 'flat', resort: 'hip' };
// each language builds in its own vernacular
// kinds of infrastructure as code → port industry (Terraform is decided by size: plant or factory)
// kinds of page → campus buildings
const PAGE_FORM = { guide: 'college', page: 'college', i18n: 'college', index: 'chapel', api: 'hall', blog: 'house' };
const INFRA_FORM = { k8s: 'containers', yaml: 'containers', chart: 'warehouse', values: 'warehouse', kustomize: 'warehouse', ansible: 'warehouse', jsonnet: 'tanks', nix: 'tanks', tmpl: 'shed' };
const STYLE_BY_LANG = { rs: 'rust', c: 'c', cpp: 'cpp', go: 'go', py: 'python', js: 'js', ts: 'ts', java: 'java', kt: 'java', rb: 'ruby', php: 'php', sh: 'shell', dart: 'dart', swift: 'swift', lua: 'lua', cs: 'csharp' };
const CODE = new Set(Object.keys(STYLE_BY_LANG));

// district paint: language picks the material, the district picks the colour it's painted, so each
// neighbourhood reads as one (strongly in a small town, as a hint of roof colour elsewhere)
const ROOF_PAINT = ['#b5523b', '#3f5f7a', '#4f7a3a', '#c9902f', '#6e4a6e', '#2f7a72', '#8a3b30', '#4a4458'];
const WALL_PAINT = ['#f2e3c6', '#cfe0ea', '#d6ebd3', '#f4e2a1', '#d9d4ea', '#f0cfcf', '#e6d2b5', '#f2efe9'];
const DISTRICT_RE = /^(packages|apps|libs|crates|modules|plugins|services|projects)\/[^/]+/;
const ROW = 6; // the most houses in a row
const LONG = 150, ESCAPES = new Set(['slab', 'tower', 'setback', 'podium', 'mega', 'factory', 'hotel']); // how long a function has a fire escape, and on what
const SIGNED = new Set([...ESCAPES, 'pilotis', 'supertall']); // and what's done up again when somebody else takes it over
const FINE = 3000; // how many buildings have their roofs and street fronts done
const districtKey = p => (DISTRICT_RE.exec(p) || [p.includes('/') ? p.split('/')[0] : '·'])[0];

export function buildingSpecs({ files, B, inDeg, hub: hubIdx, unit, kind, sites: placed, towers = null, founders = null, owners = null, t01 }) {
  // the city's own measures (its eras, its tallest, its biggest) are taken over the files here: a
  // deleted file still standing is drawn by them, but never picked out by them
  const live = [...files.keys()].filter(i => !files[i].gone), N = live.length;
  const rank = (vals) => {
    const order = [...live].sort((a, b) => vals[a] - vals[b]), r = new Array(files.length);
    order.forEach((i, k) => { r[i] = k / Math.max(1, N - 1); });
    // a deleted file ranks where it would have among them
    for (let i = 0; i < files.length; i++) if (files[i].gone) { let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi) >> 1; if (vals[order[m]] < vals[i]) lo = m + 1; else hi = m; } r[i] = lo / Math.max(1, N - 1); }
    return r;
  };
  const bornRank = rank(files.map(f => f.born));
  const outDeg = files.map(f => f.imp.length);
  const top = (vals, share, min = 1) => new Set(live.filter(i => vals[i] >= min).sort((a, b) => vals[b] - vals[a]).slice(0, Math.max(1, Math.round(N * share))));
  const spires = top(inDeg, 0.004, 3);
  const antennas = top(outDeg, 0.03, 6);
  const recentChurn = files.map(f => t01(f.last) > 0.95 ? f.churn : 0);
  const cranes = top(recentChurn, kind === 'shenzhen' ? 0.05 : 0.015, 5);
  const locs = live.map(i => files[i].loc).sort((a, b) => a - b), medLoc = locs[N >> 1] || 1;
  const srcLocs = live.filter(i => (files[i].a?.r || 'source') === 'source').map(i => files[i].loc).sort((a, b) => a - b), medSource = srcLocs[srcLocs.length >> 1] || medLoc;
  const crowdLoc = N > 6000 ? locs[Math.floor(N * 0.8)] : 0;
  // the overnight city: a tower whose file has been worked on lately isn't topped out (up to half of
  // them, the most worked on first), and there's a crane on it
  const avenue = new Set(towers), cottages = new Set(founders);
  const unfinished = new Set([...avenue].filter(i => recentChurn[i] > 0).sort((a, b) => recentChurn[b] - recentChurn[a]).slice(0, Math.ceil(avenue.size / 2)));
  let entry = 0, biggest = -1;
  for (const i of live) if (i !== hubIdx && files[i].g && (biggest < 0 || files[i].loc > files[biggest].loc)) biggest = i;
  for (const i of live) if (outDeg[i] > outDeg[entry]) entry = i;
  const here = files.filter(f => !f.gone);
  const nbLocs = here.filter(f => f.a?.r === 'notebook').map(f => f.loc).sort((a, b) => a - b);
  const barnLoc = nbLocs.length ? nbLocs[Math.floor(nbLocs.length * 0.85)] : Infinity; // only the biggest notebooks are barns
  // the city's own vernacular (for manifests, docs and other non-code buildings): its biggest language
  const byLang = {};
  for (const f of here) if (CODE.has(f.lang)) byLang[f.lang] = (byLang[f.lang] || 0) + f.loc;
  const mainLang = Object.keys(byLang).sort((a, b) => byLang[b] - byLang[a])[0];
  const cityStyle = STYLE_BY_LANG[mainLang] || 'default';
  // one airport per city: the biggest deploy file
  // only a handful of the very newest source files are building sites, or the whole city is scaffolding
  // (a boomtown is different: there the newest 12% of its source files are cranes and scaffolding)
  const sites = new Set(placed ?? live.filter(i => (kind === 'desert' || (files[i].s || []).includes('new')) && (files[i].a?.r || 'source') === 'source')
    .sort((a, b) => files[b].born - files[a].born).slice(0, Math.max(2, Math.round(N * (kind === 'desert' ? 0.12 : 0.01)))));
  // districts ranked by size get palette slots in order, so the biggest ones get the most distinct colours
  // when one top-level directory holds most of the code (a lone src/ or source/), its subdirectories
  // are the real neighbourhoods: paint by those instead, so single-directory repos aren't one colour
  const topCount = new Map();
  for (const f of here) topCount.set(districtKey(f.p), (topCount.get(districtKey(f.p)) || 0) + 1);
  const [domKey, domN] = [...topCount].sort((a, b) => b[1] - a[1])[0] || ['', 0];
  const refine = domN / Math.max(1, N) > 0.7;
  const paintKey = p => {
    const k = districtKey(p);
    if (!refine || k !== domKey) return k;
    const rest = k === '·' ? p : p.slice(k.length + 1);
    return rest.includes('/') ? `${k}/${rest.split('/')[0]}` : k;
  };
  const dSize = new Map();
  for (const f of here) dSize.set(paintKey(f.p), (dSize.get(paintKey(f.p)) || 0) + f.loc);
  const dSlot = new Map([...dSize].sort((a, b) => b[1] - a[1]).map(([k], n) => [k, n]));
  const town = kind === 'smalltown';
  const deploys = live.filter(i => files[i].a?.r === 'deploy').sort((a, b) => files[b].loc - files[a].loc);

  // (in a city of tens of thousands, the biggest few thousand: there's no seeing it on the others)
  const grand = new Set([...live].sort((a, b) => files[b].loc - files[a].loc).slice(0, FINE)), latest = files.reduce((t, f) => Math.max(t, f.last), 0);
  return files.map((f, i) => {
    const b = B[i], a = f.a || {};
    let role = a.r || (f.lang === 'cfg' ? 'manifest' : 'source'), pageKind = a.k;
    const nested = PERIPHERY.test(f.p) || f.p.split('/').length > 3;
    // only a project's (or a package's) own manifests and lockfiles are infrastructure; the hundreds inside fixtures are sheds
    if ((role === 'manifest' || role === 'lock') && nested) role = 'config';
    if ((role === 'readme' || role === 'license' || role === 'changelog') && nested) role = 'docs';
    // a deleted file is never one of the city's landmarks: its README was a house, its lockfile a shed
    if (f.gone && (role === 'readme' || role === 'license' || role === 'changelog')) role = 'docs';
    if (f.gone && (role === 'manifest' || role === 'lock' || role === 'deploy')) role = 'config';
    if (kind === 'university' && f.lang === 'doc' && f.p.includes('/')) role = 'page', pageKind = 'index'; // a chapter's README is its contents page
    if (role === 'deploy' && i !== deploys[0]) role = 'build';
    const slender = b.h > 2.4 * Math.min(b.w, b.d);
    let form;
    switch (role) {
      case 'manifest': form = 'plant'; break;
      case 'readme': form = 'cityhall'; break;
      case 'license': form = 'courthouse'; break;
      case 'changelog': form = 'clocktower'; break;
      case 'lock': form = 'port'; break;
      case 'deploy': form = 'airport'; break;
      case 'build': case 'config': form = 'shed'; break;
      case 'index': form = 'hall'; break;
      case 'types': form = 'frame'; break;
      case 'test': case 'docs': form = 'house'; break;
      // infrastructure is the port's industry: what a file describes decides what stands on the quay
      // prose is the university's fabric: chapters are colleges, contents pages are chapels
      // (a huge campus, like a 40,000-page wiki, keeps colleges for its longer pages: the rest are row houses)
      // the farm: notebooks are farmhouses (the big ones barns), datasets bales in their field, models silos
      case 'notebook': form = f.loc >= barnLoc ? 'barn' : 'house'; break;
      case 'field': form = 'bales'; break;
      case 'silo': form = 'silo'; break;
      case 'page': form = f.loc < medLoc * 0.3 || f.loc < crowdLoc ? 'house' : PAGE_FORM[pageKind] || 'college'; break;
      case 'infra': form = INFRA_FORM[a.k] || 'containers';
        if (a.k === 'tf') form = f.loc > medLoc * 2 ? 'plant' : 'shed';
        break;
      default:
        if (f.loc < medLoc * 0.35) form = 'house';
        else if ((a.c || 0) >= 2 && b.h > unit * 1.2) form = 'setback';
        else if (b.h > unit * 2 && Math.min(b.w, b.d) > unit * 1.4) form = 'podium';
        else if (slender) form = 'tower';
        else form = 'slab';
    }
    // the city's landmark is always a tower, whatever kind of file it is: the one hub the planner gave
    // the landmark's plot (with no imports at all that's the first file, so the plot is never empty)
    const hub = i === hubIdx;
    const status = new Set(f.s || []);
    if (status.has('giant') && role === 'source') form = 'mega';
    else if (hub) form = town ? 'clocktower' : kind === 'port' ? 'lighthouse' : kind === 'university' ? 'library' : kind === 'capital' ? 'congress' : kind === 'desert' ? 'needle' : kind === 'shenzhen' ? 'obelisk' : kind === 'farm' ? 'windmill' : kind === 'industrial' ? 'cooling' : kind === 'science' ? 'ring' : kind === 'themepark' ? 'castle' : kind === 'resort' ? 'sail' : (a.c || 0) >= 2 ? 'setback' : 'tower';
    else if (kind === 'capital' && i === entry) form = 'cathedral'; // the file that imports the most: where the plan is read from
    else if (status.has('dead')) form = 'ruin';
    else if (sites.has(i)) form = 'site';
    // on a farm, scripts are workshops in the yard
    if (kind === 'farm' && ['slab', 'tower', 'setback', 'podium', 'hall', 'frame', 'mega'].includes(form)) form = 'shed';
    // the boomtown's strip: anything that tall is a supertall
    if (kind === 'desert' && !hub && b.h > unit * 2.8 && ['slab', 'tower', 'setback', 'podium', 'hall', 'frame', 'mega', 'house', 'shed'].includes(form)) form = 'supertall';
    // the overnight city: the avenue's towers, the fishing village, and tests and docs in urban villages
    if (avenue.has(i) && !hub) form = 'rising';
    else if (cottages.has(i)) form = 'cottage';
    else if (kind === 'shenzhen' && !hub && sites.has(i)) form = 'site'; // (however big the file: on the new ground everything's a pit)
    else if (kind === 'shenzhen' && !hub && (role === 'test' || role === 'docs' || form === 'house' || form === 'shed')) form = 'handshake';
    if (kind === 'capital' && ['slab', 'tower', 'setback', 'podium', 'house', 'hall', 'frame', 'mega'].includes(form)) form = 'pilotis';
    // the industrial town: code is made in saw-tooth works (small files in workshops, giants in power
    // plants), and headers are the warehouses its parts are kept in; tests and docs are the terraces
    if (kind === 'industrial' && !hub && role !== 'test' && role !== 'docs') {
      if (/\.(h|hh|hpp|hxx|cuh)$/.test(f.p) && ['slab', 'tower', 'setback', 'podium', 'hall', 'frame', 'house'].includes(form)) form = 'warehouse';
      else if (['slab', 'tower', 'setback', 'podium', 'hall', 'frame'].includes(form)) form = 'factory';
      else if (form === 'house') form = 'shed';
      else if (form === 'mega') form = 'plant';
    }
    // the theme park: the biggest script is the Ferris wheel, big ones are big tops, slender ones drop
    // towers, the rest carousels; everything that isn't a script for the engine (tests, docs, the
    // project's other code) is a stall along the paths
    if (kind === 'themepark' && !hub && ['slab', 'tower', 'setback', 'podium', 'hall', 'frame', 'mega', 'house', 'shed'].includes(form)) {
      if (i === biggest) form = 'ferris';
      else if (!f.g || role === 'test' || role === 'docs') form = 'stall';
      else form = f.loc > medLoc * 2.2 ? 'bigtop' : slender && i % 4 === 0 ? 'droptower' : 'carousel';
    }
    // the seaside resort: the app's bigger files are hotels with balconies to the sea, its small ones
    // villas, and its tests and docs the beach huts on the sand
    if (kind === 'resort' && !hub) {
      if (role === 'test' || role === 'docs') form = 'hut';
      else if (['slab', 'tower', 'setback', 'podium', 'hall', 'frame', 'mega'].includes(form)) form = 'hotel';
    }
    // the science park: code works in glass labs, training runs (and giants) in data centres, and the
    // tests are the greenhouses the experiments grow in
    if (kind === 'science' && !hub) {
      if (role === 'test') form = 'greenhouse';
      else if (role !== 'docs' && (TRAIN_RE.test(f.p) || form === 'mega')) form = 'datacenter';
      else if (role !== 'docs' && ['slab', 'tower', 'setback', 'podium', 'hall', 'frame', 'house'].includes(form)) form = 'lab';
    }
    // whatever kind of city is left with ordinary buildings: a stylesheet is a painter's studio, and a
    // short source file isn't a house but the shop on the corner
    if (role === 'style' && ['slab', 'tower', 'setback', 'podium', 'house'].includes(form)) form = 'studio';
    const era = town && hub ? 'old' : bornRank[i] < 0.34 ? 'old' : bornRank[i] < 0.67 ? 'mid' : 'new';
    const LOW = { house: 1.1, studio: 1.1, shed: 1.4, hall: 1.4, plant: 1.4, cityhall: 1.8, courthouse: 1.4, port: 0.6, airport: 0.9, containers: 0.5, tanks: 0.7, warehouse: 0.8 };
    let h = LOW[form] ? Math.min(b.h, unit * LOW[form]) : b.h;
    if (form === 'clocktower') h = Math.max(b.h, unit * 2.6);
    if (form === 'lighthouse') h = Math.max(b.h, unit * 3);
    if (form === 'chapel') h = Math.max(b.h, unit * 1.7);
    if (form === 'library') h = Math.max(b.h, unit * 2.4);
    if (form === 'needle') h = Math.max(b.h, unit * 8);
    if (form === 'windmill') h = Math.max(b.h, unit * 2.2);
    if (form === 'cooling') h = Math.max(b.h, unit * 3.5);
    if (form === 'ferris') h = Math.max(b.h, unit * 3.2);
    if (form === 'hut') h = Math.min(b.h, unit * 0.6);
    if (form === 'stall') h = Math.min(b.h, unit * 0.8);
    if (form === 'bigtop' || form === 'carousel') h = Math.min(b.h, Math.min(b.w, b.d) * (form === 'bigtop' ? 0.85 : 0.75)); // tents are squat
    if (form === 'datacenter' || form === 'greenhouse') h = Math.min(b.h, unit * 1.1);
    if (form === 'cathedral') h = Math.max(b.h * 0.8, unit * 1.3);
    if (form === 'ruin') h *= 0.6;
    if (form === 'site' && kind !== 'shenzhen') h *= 0.35; // (there, the planner has made them low already)
    // a house says what it's for, and a big test or doc is a row of them, not one long one
    const use = form === 'house' && (role === 'test' || role === 'docs') ? role : form === 'house' && role === 'source' ? 'corner' : undefined;
    const row = use && use !== 'corner' && Math.min(ROW, Math.floor(Math.max(b.w, b.d) / Math.max(Math.min(b.w, b.d) * 0.75, unit)));
    // the towers and blocks source is in: what's on the roof, and what's open in the street
    const fine = grand.has(i) && ['slab', 'tower', 'setback', 'podium'].includes(form);
    const shops = fine ? Math.min(4, Math.round(Math.log2(1 + (a.x || 0)))) : undefined;
    const top = fine ? { units: Math.min(4, Math.round(Math.log2(1 + (a.f || 0)) / 1.6)), garden: latest - f.last > 365 * 86400, solar: era === 'new' && i % 3 === 0 } : undefined;
    // how far along a building site is: by how much of its file there is so far, against the rest of the
    // source here, and a stage further if it's been back to (most new files haven't)
    const stage = form === 'site' ? Math.min(2, (f.loc < medSource * 0.5 ? 0 : f.loc < medSource * 1.5 ? 1 : 2) + (f.churn > 1 ? 1 : 0)) : undefined;
    // a function too long to follow has a fire escape up the wall: the longer it is, the higher (150
    // lines a third of the way, 1200 to the top)
    const escape = role === 'source' && a.lf >= LONG && ESCAPES.has(form) ? Math.min(1, 0.35 + 0.65 * Math.log2(a.lf / LONG) / 3) : undefined;
    const owner = SIGNED.has(form) && !f.gone ? owners?.[i] : undefined;
    return {
      escape, owner, stage, use, row, shops, top, hues: form === 'studio' ? Math.min(6, Math.max(2, Math.round(Math.log2(1 + f.loc)))) : undefined, w: b.w, d: b.d, h, form, era, seed: i * 7919 + 13, cu: unit * 0.13,
      // a small town's clock tower is old stone whatever the code is written in
      // prose has no vernacular: the campus is built in plain collegiate stone and brick
      style: (town && hub) || role === 'page' || form === 'library' ? 'default' : STYLE_BY_LANG[f.lang] || cityStyle,
      tiers: Math.min(4, Math.max(2, a.c || 3)),
      roof: form === 'house' ? (ROOF_BY_CITY[kind] === 'mansard' ? 'mansard' : kind === 'resort' || town && (i * 2654435761 >>> 0) % 3 === 0 ? 'hip' : 'gable') : form === 'shed' && kind === 'port' ? 'hip' : ROOF_BY_CITY[kind], // a resort's villas are hipped; port sheds are saw-tooth factories
      tint: form === 'cottage' || form === 'rising' ? null : (() => {
        const slot = dSlot.get(paintKey(f.p)) || 0;
        // in a small town, alternate between two wall colours within a district so a street isn't uniform
        return town
          ? { roof: ROOF_PAINT[slot % 8], roofMix: 0.85, wall: WALL_PAINT[(slot + (i % 3 === 0 ? 3 : 0)) % 8], wallMix: 0.7 }
          : { roof: ROOF_PAINT[slot % 8], roofMix: 0.3 };
      })(),
      props: { open: form === 'rising' && unfinished.has(i), works: kind === 'shenzhen' && form === 'site', spire: spires.has(i) || hub, antenna: antennas.has(i) && !spires.has(i), crane: cranes.has(i) && kind !== 'industrial', smoke: cranes.has(i) && kind === 'industrial', tank: kind === 'manhattan' && era !== 'new' && i % 5 === 0, ac: era === 'mid' && i % 3 === 0 },
    };
  });
}

// repaint roofs (and walls) towards the district colour, keeping each part's shading variation
const _roof = new THREE.Color(), _wall = new THREE.Color(), _c = new THREE.Color();
function paint(g, t) {
  const col = g.attributes.color, part = g.attributes.part;
  if (!col || !part) return;
  _roof.set(t.roof);
  if (t.wall) _wall.set(t.wall);
  for (let k = 0; k < col.count; k++) {
    const p = part.getX(k);
    if (p === 1) _c.fromBufferAttribute(col, k).lerp(_roof, t.roofMix);
    else if (p === 0 && t.wall) _c.fromBufferAttribute(col, k).lerp(_wall, t.wallMix);
    else continue;
    col.setXYZ(k, _c.r, _c.g, _c.b);
  }
}

// moving day: how many seconds the lots take to clear, all the setting off, and one flight
export const MOVE = { clear: 0.5, over: 2, fly: 1 };

// one merged mesh for the whole city; a per-vertex building id, and each building's base height,
// birth and death time, let a shader grow every building from the ground when the timeline reaches
// it (and take a deleted file's back down when it goes)
export function buildCityMesh({ buildingGeometry, specs, B, files, t01, shared, unit, heat, focus, glow = null, bridges = [], castShadow = true }) {
  // a big repo is ~1M triangles, so the float geometry is never gathered in one place: each building
  // is packed as soon as it's built (colour and normals as bytes: palette art doesn't need floats) and
  // its float copy dropped, then the pieces are joined one attribute at a time, letting go of each
  // piece as it's copied, so the peak is about the size of the finished mesh rather than three times it
  const toBytes = (a, Type, scale) => { const out = new Type(a.length); for (let k = 0; k < a.length; k++) out[k] = Math.round(a[k] * scale); return out; };
  const pieces = [];
  let count = 0;
  // g: part of building i, where it stands in the city
  const add = (i, g) => {
    const a = g.attributes, n = a.position.count;
    // the shader stands a vertex at base + (y - base) × grow, which in floats isn't quite y when grow
    // is 1 and the base isn't 0. Store what it comes to, so a grown building is the same to the last
    // bit whether the shader worked that out or (at the end of the timeline, below) left it alone
    const base = Math.fround(B[i].y), pos = a.position.array;
    if (base) for (let k = 1; k < pos.length; k += 3) pos[k] = Math.fround(base + Math.fround(pos[k] - base));
    pieces.push({
      i, n, position: pos,
      normal: toBytes(a.normal.array, Int8Array, 127),
      color: toBytes(a.color.array, Uint8Array, 255),
      part: a.part ? Uint8Array.from(a.part.array) : new Uint8Array(n),
    });
    count += n;
  };
  specs.forEach((spec, i) => {
    if (B[i].w < 0.01) return;
    let g = buildingGeometry(spec);
    if (g.index) g = g.toNonIndexed();
    if (spec.tint) paint(g, spec.tint);
    add(i, g.rotateY(B[i].rot || 0).translate(B[i].x, B[i].y, B[i].z));
  });
  // (a bridge is part of the later of its two buildings: it goes up with that one, and is lit with it)
  for (const [i, g] of bridges) add(i, g);
  // a city with nothing to build (no recognised files) still gets a valid, empty mesh
  const geo = new THREE.BufferGeometry();
  const join = (name, Type, size, normalized) => {
    const out = new Type(count * size);
    let o = 0;
    for (const p of pieces) { out.set(p[name], o); o += p[name].length; p[name] = null; }
    geo.setAttribute(name, new THREE.BufferAttribute(out, size, normalized));
  };
  join('position', Float32Array, 3, false);
  join('normal', Int8Array, 3, true);
  join('color', Uint8Array, 3, true);
  join('part', Uint8Array, 1, false);
  // each vertex carries only its building's id. What's the same for every vertex of a building (base
  // height, birth and death time) is one texel per building in a float texture the vertex shader
  // reads by that id, 1024 buildings to a row: 16 bytes a building instead of 12 more on every vertex
  // (a third of the mesh). Float32 texels are what the per-vertex floats were, so the growth
  // animation is timed exactly as before; float ids are exact up to 16 million buildings. (A Uint16
  // id only looks smaller: a 2-byte stride is re-packed by the driver, and on Metal the GPU process
  // ended up holding more than with floats.)
  const SW = 1024, SH = Math.max(1, Math.ceil(files.length / SW));
  const id = new Float32Array(count), metaData = new Float32Array(SW * SH * 4);
  let o = 0;
  for (const { i, n } of pieces) {
    id.fill(i, o, o += n);
    metaData.set([B[i].y, t01(files[i].born), B[i].died ?? 2], i * 4);
  }
  geo.setAttribute('aId', new THREE.BufferAttribute(id, 1));
  const metaTex = new THREE.DataTexture(metaData, SW, SH, THREE.RGBAFormat, THREE.FloatType);
  metaTex.needsUpdate = true;
  // the pieces would otherwise live as long as any closure from this scope (syncState below)
  pieces.length = 0;
  // let the GPU keep the only copy once uploaded (picking uses the proxy boxes, not this mesh).
  // The per-building texture is counted with the vertex data it was taken out of, and dropped like it.
  const bytes = Object.values(geo.attributes).reduce((n, a) => n + a.array.byteLength, metaData.byteLength);
  // three.js still needs the bounds (for sorting) after the arrays are gone, so compute them first
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  for (const a of Object.values(geo.attributes)) a.onUpload(function () { this.array = null; });
  metaTex.onUpdate = () => { metaTex.image.data = null; };
  // A vertex whose position waits on a texture read is slow to place: on an Apple GPU about 1 ms a
  // frame for a 28,000-building city, more than the smaller vertices win back. At the end of the
  // timeline, where a city spends most of its time, nothing is growing: a building is whole, or it's
  // a deleted file's and gone, and those come last (main.js adds them after the living), so there the
  // id alone says which and the read is skipped. (Were they ever not last, it would never be skipped.)
  const gone = i => (B[i].died ?? 2) <= 1;
  let live = files.length;
  while (live > 0 && gone(live - 1)) live--;
  const own = { tMeta: { value: metaTex }, uLive: { value: live }, uEnd: { value: files.some((f, i) => i < live && gone(i)) ? 9 : 1 } };
  // moving day, in the year in review: where each building that moves comes from (how far off its lot, in
  // x and z), and when it sets off. uMove: the seconds since it began
  own.tMove = { value: new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType) };
  own.uMove = shared.uMove; own.uHop = { value: unit * 3 };
  // and which are worked on in its last page: [when its turn comes (0..1), how high it is, 1]. uWork: how
  // far on the work is, 0..1 over all of them
  own.tWork = { value: new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType) };
  own.uWork = shared.uWork;
  // (or are still being built, under its cranes: [0, how high it'll be, 2, how high it is so far])
  const vars = 'attribute float aId; uniform float uWork; uniform highp sampler2D tWork; uniform float uMove, uHop; uniform highp sampler2D tMove; uniform float uTimeline, uUntil, uLive, uEnd, uStory; uniform highp sampler2D tMeta; uniform sampler2D tState;';
  // (texelFetch reads the texel itself: no filtering or coordinate rounding between an id and its building)
  const grow = `
    ivec2 cell = ivec2(int(aId) % ${SW}, int(aId) / ${SW});
    float grow = step(aId + 0.5, uLive);
    if (uTimeline < uEnd) {
      vec3 meta = texelFetch(tMeta, cell, 0).xyz; // base height, birth, death
      float b0 = meta.y * 0.97, d0 = meta.z * 0.97;
      // (uUntil: a picture of the city as it stood on a day. What was put up after it isn't there, and
      // what came down after it is whole)
      grow = smoothstep(b0, b0 + 0.03, uTimeline) * step(meta.y, uUntil) * (meta.z > uUntil ? 1.0 : 1.0 - smoothstep(d0, d0 + 0.02, uTimeline));
      transformed.y = meta.x + (transformed.y - meta.x) * grow;
    }
    // (the year in review raises and fells each building itself, a moment for each: see syncState)
    if (uStory > 0.5) {
      float base = texelFetch(tMeta, cell, 0).x;
      grow = texelFetch(tState, cell, 0).a * 1.25;
      transformed.y = base + (position.y - base) * grow;
    }
    // the old lots are cleared, then everyone comes over from where they were, up in an arc and down
    if (uMove > 0.0) {
      vec4 mv = texelFetch(tMove, cell, 0);
      if (mv.w > 0.5) {
        float base = texelFetch(tMeta, cell, 0).x, k = clamp((uMove - mv.z) / ${MOVE.fly.toFixed(2)}, 0.0, 1.0), e = k * k * (3.0 - 2.0 * k);
        float here = uMove < mv.z ? 1.0 - smoothstep(0.0, ${MOVE.clear.toFixed(2)}, uMove) : smoothstep(0.0, 0.2, k);
        grow *= here;
        transformed.y = base + (transformed.y - base) * here;
        if (uMove >= mv.z) { transformed.xz += mv.xy * (1.0 - e); transformed.y += sin(e * 3.14159) * uHop; }
      }
    }
    // (what's still to be built of it lies flat on top of what there is, whatever its shape: that's the deck)
    if (uWork > 0.0) {
      vec4 job = texelFetch(tWork, cell, 0);
      if (job.z > 1.5) transformed.y = min(transformed.y, texelFetch(tMeta, cell, 0).x + job.w);
    }
    transformed *= step(0.001, grow);`;
  // per-building live state (commit flash, focus) in a second small texture, looked up the same way
  const stateData = new Uint8Array(SW * SH * 4);
  const stateTex = new THREE.DataTexture(stateData, SW, SH, THREE.RGBAFormat);
  stateTex.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTimeline: shared.uTimeline, uUntil: shared.uUntil, uStory: shared.uStory, uFade: shared.uFade, uFocus: shared.uFocus, uLit: shared.uLit, uNight: shared.uNight, uTurn: shared.uTurn, uLamps: shared.uLamps, tState: { value: stateTex } }, own);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${vars} varying vec3 vState; uniform float uNight, uTurn, uLamps; varying float vUp, vFoot, vSite; varying vec2 vWork;\n${NIGHT_AT}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${grow}\nvState = texelFetch(tState, cell, 0).rgb;
        // night, in the year in review: this share of the buildings have someone up, spread evenly over
        // the city, and their lights come on one building after another
        vUp = 0.0; vFoot = 0.0; vSite = 0.0; vWork = vec2(0.0);
        if (uWork > 0.0) {
          vec4 job = texelFetch(tWork, cell, 0);
          if (job.z > 1.5) vSite = job.w;
          else if (job.z > 0.5) vWork = vec2(clamp((uWork * 1.9 - job.x) / 0.9, 0.0, 1.0), job.y);
          vFoot = transformed.y - texelFetch(tMeta, cell, 0).x;
        }
        if (uNight > 0.0) {
          // (vUp: over a half once it's dark enough there for this one)
          vec2 on = (projectionMatrix * modelViewMatrix * vec4(transformed, 1.0)).xy * 0.5 + 0.5;
          vUp = step(fract(aId * 0.61803 + 0.3), uLamps) * (0.501 + nightAt(on) - (0.4 + 0.55 * fract(aId * 0.7548)));
          // (the red lamp at the end of a crane is on all night, whoever's up)
          if (part > 8.5 && part < 9.5) vUp = 0.501 + nightAt(on) - 0.5;
          vFoot = transformed.y - texelFetch(tMeta, cell, 0).x;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vState; uniform float uFocus, uLit, uFade;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // a building touched by a commit flashes warm; when one is focused, the rest of the city recedes
        // (when one person's buildings are lit, scattered through the city, the rest fade to pale ghosts
        // instead: darkened, they'd read as dark buildings, not as someone else's)
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.9, 0.6), vState.r * 0.75);
        if (uFocus >= 0.0) {
          float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 ghost = mix(mix(diffuseColor.rgb, vec3(l), 0.8), vec3(0.76, 0.75, 0.73), 0.4), theirs = mix(vec3(l), diffuseColor.rgb, 1.3) * 1.08;
          // (uFade: how far that has come about, 1 but in the year in review, where it's gradual)
          diffuseColor.rgb = mix(diffuseColor.rgb, uLit > 0.5 ? mix(ghost, theirs, vState.g) : diffuseColor.rgb * mix(0.55, 1.0, vState.g), uFade);
        }
        // the district under the pointer lights up a little
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.93, 0.7), vState.b * 0.2);`);
  };
  addFacadeDetail(mat, { unit, shared });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTimeline: shared.uTimeline, uUntil: shared.uUntil, uStory: shared.uStory, tState: { value: stateTex } }, own);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${vars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${grow}`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.syncState = () => {
    for (let i = 0; i < files.length; i++) { stateData[i * 4] = Math.min(255, heat[i] * 255) | 0; stateData[i * 4 + 1] = focus[i] * 255; stateData[i * 4 + 2] = glow ? glow[i] * 255 : 0; }
    // (rise: how much of each building is up, 0..1.25: over 1 is one springing up past its height)
    const rise = mesh.userData.rise;
    if (rise) for (let i = 0; i < files.length; i++) stateData[i * 4 + 3] = Math.round(Math.min(1.25, Math.max(0, rise[i])) * 204);
    stateTex.needsUpdate = true;
  };
  mesh.userData.bytes = bytes;
  const perBuilding = (u, list) => {
    const d = new Float32Array(SW * SH * 4);
    for (const [i, a, b, c = 1, e = 1] of list) d.set([a, b, c, e], i * 4);
    u.value.dispose();
    u.value = new THREE.DataTexture(d, SW, SH, THREE.RGBAFormat, THREE.FloatType);
    u.value.needsUpdate = true;
  };
  mesh.userData.setWork = list => perBuilding(own.tWork, list); // [building, when its turn comes, its height]
  // the buildings under the cranes: [{ i, h (its height), top (how high it's got) }]
  let sites = '';
  mesh.userData.setSites = list => {
    const now = list.map(c => `${c.i} ${c.top.toFixed(3)}`).join();
    if (now === sites) return;
    if (list.some(c => own.tWork.value.image.data[c.i * 4 + 2] !== 2) || !list.length) perBuilding(own.tWork, list.map(c => [c.i, 0, c.h, 2, c.top]));
    else { for (const c of list) own.tWork.value.image.data[c.i * 4 + 3] = c.top; own.tWork.value.needsUpdate = true; }
    sites = now;
  };
  // list: [building, dx, dz, when it sets off]
  mesh.userData.setMoves = list => perBuilding(own.tMove, list);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = mesh.receiveShadow = castShadow;
  mesh.frustumCulled = false;
  return mesh;
}
