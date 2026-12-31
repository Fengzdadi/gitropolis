// gitropolis.dev: github.com/owner/repo → gitropolis.dev/owner/repo.
//
// Link previews: /owner/repo pages carry og/twitter tags pointing at /api/card/owner/repo.png, a share
// card drawn by the page itself in a headless browser (?card=og) and kept in R2 per commit. A link to
// one person's part (?by=Name) previews their card: /api/card/owner/repo.png?by=Name. One to a year in
// review (?year=2026) previews that year's, the same way.
//
// Static pages are the CLI's own web/ folder. The one dynamic route, /api/city/owner/repo, finds the
// default branch's head commit on GitHub, serves the city for that commit from R2 if it has been
// scanned before, and otherwise has a container clone and scan it (then keeps the result in R2).
import { Container } from '@cloudflare/containers';
import puppeteer from '@cloudflare/puppeteer';
import Anthropic from '@anthropic-ai/sdk';
import { badgeSVG } from './badge.js';
import { NAMING, briefOf, nameYear, stillGood } from './naming.js';
import { askScanner, seeThrough } from './scanner.js';
import { SCANNER } from '../container/version.mjs';

export class Scanner extends Container {
  defaultPort = 8080;
  sleepAfter = '2m';
  // A scan goes on to its end and its city is kept, whether or not anyone is still waiting for it (see seeThrough)
  fetch(req) {
    const job = seeThrough(url => super.fetch(new Request(url)), req, (info, body) => keepCity(info, body, this.env, this.ctx));
    this.ctx.waitUntil(job.catch(() => {}));
    return job;
  }
}

const NAME = /^[A-Za-z0-9_.-]{1,100}$/;
const YEAR = /^\d{4}$/;
const POOL = 3;               // scanners; one repo always goes to the same one, so it's scanned once
const MAX_KB = 600_000;       // GitHub's repo size (pack size, KB): bigger repos are turned away
// the container gives up on its own (a slow clone or scan, too many waiting); this is for one that never answers
const SCAN_WAIT = 12 * 60_000;
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

// default branch, its head commit and the repo's size, from GitHub (cached for ten minutes)
async function lookup(owner, repo, env, ctx) {
  const key = new Request(`https://gh.cache/${owner}/${repo}`);
  const cached = await caches.default.match(key);
  if (cached) return cached.json();
  const gh = (path, accept = 'application/vnd.github+json') => fetch(`https://api.github.com/repos/${owner}/${repo}${path}`, {
    headers: { 'user-agent': 'gitropolis', accept, ...(env.GITHUB_TOKEN && { authorization: `Bearer ${env.GITHUB_TOKEN}` }) },
  });
  // both at once: GitHub resolves HEAD to the default branch, and the .sha media type answers with
  // just the commit's sha instead of the whole commit and its diff
  const [r, c] = await Promise.all([gh(''), gh('/commits/HEAD', 'application/vnd.github.sha')]);
  if (!r.ok) await c.body?.cancel(); // the commit isn't wanted then
  if (r.status === 404) return { missing: true };
  if (!r.ok) throw new Error(`GitHub said ${r.status}`);
  const meta = await r.json();
  if (!c.ok) throw new Error(`GitHub said ${c.status}`);
  const info = { full: meta.full_name, private: meta.private, size: meta.size, sha: (await c.text()).trim(), stars: meta.stargazers_count };
  ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify(info), { headers: { 'cache-control': 'max-age=600' } })));
  return info;
}

// If-None-Match against a weak tag: weak comparison, so W/ on either side doesn't matter
const fresh = (asked, tag) => !!asked && (asked.trim() === '*' || asked.split(',').some(t => t.trim().replace(/^W\//, '') === tag.replace(/^W\//, '')));

const slot = name => { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return `scanner-${h % POOL}`; };

async function city(owner, repo, req, env, ctx) {
  if (!NAME.test(owner) || !NAME.test(repo) || [owner, repo].some(s => s === '.' || s === '..')) return json(400, { error: 'not a GitHub repository name' });
  let info;
  try { info = await lookup(owner, repo, env, ctx); } catch (err) { return json(502, { error: err.message }); }
  if (info.missing || info.private) return json(404, { error: `github.com/${owner}/${repo} isn't a public repository` });
  if (info.size > MAX_KB) return json(413, { error: `${info.full} is too big to scan here (${Math.round(info.size / 1000)} MB) — run npx gitropolis on your own copy` });
  const key = cityKey(info);
  // a city never changes for a scanner version and commit, so a browser coming back after max-age asks
  // with this and gets a 304 instead of megabytes again. Weak: Cloudflare compresses the body on its
  // way out, which weakens (or drops) a strong tag anyway, and a weak one is all If-None-Match needs.
  // ?for=card is the same city, so the same tag.
  const etag = `W/"v${SCANNER}-${info.sha}"`;
  const headers = { 'cache-control': 'public, max-age=300', 'x-city-commit': info.sha };
  const drawCard = () => { if (!new URL(req.url).searchParams.has('for')) ctx.waitUntil(prepareCard(info, req.url, env)); }; // not when it's the card being drawn
  // Only once R2 says it's there (a head, no body): a city whose put never landed would otherwise live
  // on in browsers alone, never rebuilt, and with no card (the card is drawn from the city in R2)
  if (fresh(req.headers.get('if-none-match'), etag) && await env.CITIES.head(key)) {
    drawCard();
    return new Response(null, { status: 304, headers: { 'x-city-cache': 'revalidated', ...headers, etag } });
  }
  const hit = await env.CITIES.get(key);
  if (hit) {
    drawCard();
    return new Response(hit.body, { headers: { 'content-type': 'application/json', 'x-city-cache': 'hit', ...headers, etag } });
  }
  // a new scan costs a container minute: a few per visitor per minute is plenty
  const ip = req.headers.get('cf-connecting-ip') || 'unknown';
  if (env.SCAN_LIMIT && !(await env.SCAN_LIMIT.limit({ key: ip })).success) return json(429, { error: 'too many new cities at once — try again in a minute' });
  let res;
  try { res = await askScanner(() => env.SCANNER.getByName(slot(info.full.toLowerCase())), info, SCAN_WAIT); } catch (err) { return json(502, { error: `couldn't build the city: ${err.message}` }); }
  if (res.status === 503) return json(503, { error: 'every city builder is busy — try again in a few minutes' }, { 'retry-after': '120' });
  if (res.status !== 200) return json(502, { error: `couldn't build the city: ${res.text.slice(0, 300)}` });
  const body = res.text;
  // a container still on the image from before a deploy: its city is shown, but not kept as this
  // version's, and without the tag (a browser holding it would be told its old city is current)
  if (res.version !== String(SCANNER)) return new Response(body, { headers: { 'content-type': 'application/json', 'x-city-cache': 'old-scanner', ...headers, 'cache-control': 'no-store' } });
  // the scanner has kept the city by now: draw its share card (which reads the city back through the API)
  if (res.kept) ctx.waitUntil(prepareCard(info, req.url, env));
  return new Response(body, { headers: { 'content-type': 'application/json', 'x-city-cache': 'miss', ...headers, etag } });
}

// Keep a city, then (without holding up the answer) its summary, and let go of the repo's commits that are
// no longer wanted (never this one)
async function keepCity(info, body, env, ctx) {
  await env.CITIES.put(cityKey(info), body, { httpMetadata: { contentType: 'application/json' }, customMetadata: { stars: String(info.stars) } });
  ctx.waitUntil(saveSummary(env, info, body).then(kept => prune(env, info, kept)).catch(err => console.log('summary or prune failed', info.full, String(err))));
}

const CARD = 4;               // bump when the card's look (or its encoding) changes
const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cardKey = (info, v = CARD) => `cards/v${SCANNER}.${v}/${info.full.toLowerCase()}/${info.sha}.png`;
// a person's card: their name hashed, so any name makes a plain key
const PERSON = 3; // bump when only a person's card changes (their face, say), not the repo's
const personKey = async (info, who) => {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${who.by}\n${who.most}`)));
  return `cards/v${SCANNER}.${CARD}/${info.full.toLowerCase()}/${info.sha}/by${PERSON}/${[...h.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('')}.png`;
};
// a year in review's card: under the commit, like a person's, so it goes when the commit's objects do
const ANNUAL = 4; // bump when only this card changes
// (with the name the year goes by in it: a card drawn before the year had one isn't this one)
const yearFolder = info => `cards/v${SCANNER}.${CARD}/${info.full.toLowerCase()}/${info.sha}/year${ANNUAL}`;
const yearKey = (info, year, name) => `${yearFolder(info)}/${year}${name ? `-${name.en.toLowerCase().replace(/[^a-z]+/g, '-')}` : ''}.png`;
const cityKey = info => `cities/v${SCANNER}/${info.full.toLowerCase()}/${info.sha}.json`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Draw a repo's share card: the page itself, in a headless browser, in its ?card=og mode. Kept in R2.
// (who: one person's card instead, with their face looked up here, where GitHub can be asked with a token;
// or a year's, { key, year })
async function renderCard(info, origin, env, who = null) {
  let browser;
  try {
    // (lab: the ordinary browsers have no WebGL since Chrome 159, not even in software, and a city can't be drawn without)
    browser = await puppeteer.launch(env.BROWSER, { lab: true });
    const page = await browser.newPage();
    const q = new URLSearchParams({ card: 'og', ...(who?.year && { year: who.year }), ...(who?.by && { by: who.by, ...(who.most && { most: '1' }), ...(who.face && { face: who.face }) }) });
    await page.goto(new URL(`/${info.full}?${q}`, origin).toString(), { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForFunction('window.__card', { timeout: 60_000 });
    const url = await page.evaluate(() => window.__card);
    if (!url.startsWith('data:image/png;base64,')) throw new Error(url);
    const png = Uint8Array.from(atob(url.slice(22)), c => c.charCodeAt(0));
    await env.CITIES.put(who ? who.key : cardKey(info), png, { httpMetadata: { contentType: 'image/png' } });
    return png;
  } finally {
    await browser?.close().catch(() => {});
  }
}

// One drawing per repo and commit at a time: a link posted in a chat brings several preview crawlers
// at once, and each would otherwise start a headless browser of its own. The card, BUSY when it's
// already being drawn, or null when it couldn't be. (The mark is in this data centre's cache, so
// crawlers arriving through different data centres can still each draw one.)
const BUSY = Symbol('busy');
async function drawOnce(info, origin, env, who = null) {
  const busy = new Request(`https://card.busy/${who ? who.key : `${info.full.toLowerCase()}/${info.sha}`}`);
  if (await caches.default.match(busy)) return BUSY;
  await caches.default.put(busy, new Response('1', { headers: { 'cache-control': 'max-age=90' } }));
  try { return await renderCard(info, origin, env, who); } catch (err) { console.log('card failed', info.full, String(err)); return null; }
}

// Link-preview crawlers don't wait long, and one that times out remembers "no picture" for days. So a
// card is drawn ahead of time: as soon as a city is built, or when a city built before cards existed
// is next opened.
async function prepareCard(info, origin, env) {
  if (env.BROWSER && !(await env.CITIES.head(cardKey(info)))) await drawOnce(info, origin, env);
}

// /api/card/owner/repo.png: the share card for a repo's current commit. Only cities that have been
// built get one (a link preview mustn't set off a scan); anything else gets the site's own picture.
async function card(owner, repo, req, env, ctx) {
  const fallback = () => Response.redirect(new URL('/og.png', req.url).toString(), 302);
  if (!NAME.test(owner) || !NAME.test(repo)) return fallback();
  let info;
  try { info = await lookup(owner, repo, env, ctx); } catch { return fallback(); }
  if (info.missing || info.private) return fallback();
  const headers = { 'content-type': 'image/png', 'cache-control': 'public, max-age=3600' };
  const { searchParams } = new URL(req.url), by = searchParams.get('by');
  if (!by && searchParams.has('year')) return yearCard(info, searchParams.get('year'), req, env, ctx);
  if (by) return personCard(info, by, searchParams.has('most'), req, env, ctx);
  const hit = await env.CITIES.get(cardKey(info));
  if (hit) return new Response(hit.body, { headers });
  if (!env.BROWSER || !(await env.CITIES.head(cityKey(info)))) return fallback();
  // a card drawn before its look last changed stands in, briefly, while the new one is drawn
  const old = await env.CITIES.get(cardKey(info, CARD - 1));
  if (old) {
    ctx.waitUntil(prepareCard(info, req.url, env));
    return new Response(old.body, { headers: { ...headers, 'cache-control': 'public, max-age=600' } });
  }
  let png = await drawOnce(info, req.url, env);
  // someone else is drawing it: wait for it to land rather than draw it again
  for (let i = 0; png === BUSY && i < 12; i++) {
    await sleep(2000);
    const done = await env.CITIES.get(cardKey(info));
    if (done) png = await done.arrayBuffer();
  }
  return png && png !== BUSY ? new Response(png, { headers }) : fallback();
}

// One person's card. Drawn when first asked for (there's one per person, too many to draw ahead; the
// page asks for it as soon as someone opens the share dialog on their buildings, so it's ready by the
// time the link is posted), and only for someone who built part of a city that has been built.
async function personCard(info, by, most, req, env, ctx) {
  const repoCard = () => Response.redirect(new URL(`/api/card/${info.full}.png`, req.url).toString(), 302);
  const headers = { 'content-type': 'image/png', 'cache-control': 'public, max-age=3600' };
  if (by.length > 200) return repoCard();
  const who = { by, most, key: await personKey(info, { by, most }) };
  const hit = await env.CITIES.get(who.key);
  if (hit) return new Response(hit.body, { headers });
  const known = env.BROWSER && await people(env, info);
  const k = known ? known.authors.indexOf(by) : -1;
  if (k < 0) return repoCard();
  who.face = await faceOf(info, known.commits[k], env).catch(() => null);
  let png = await drawOnce(info, req.url, env, who);
  for (let i = 0; png === BUSY && i < 12; i++) {
    await sleep(2000);
    const done = await env.CITIES.get(who.key);
    if (done) png = await done.arrayBuffer();
  }
  return png && png !== BUSY ? new Response(png, { headers }) : repoCard();
}
// A year in review's card, drawn when first asked for: only for a year the city has commits in.
async function yearCard(info, year, req, env, ctx) {
  const repoCard = () => Response.redirect(new URL(`/api/card/${info.full}.png`, req.url).toString(), 302);
  const headers = { 'content-type': 'image/png', 'cache-control': 'public, max-age=3600' };
  if (!YEAR.test(year)) return repoCard();
  if (!(await summary(env, info))?.years?.includes(+year)) return repoCard();
  const name = await yearName(info, year, req, env, true).catch(() => null); // (a crawler after a preview doesn't get one thought up)
  const what = { year, key: yearKey(info, year, name) };
  const hit = await env.CITIES.get(what.key);
  if (hit) return new Response(hit.body, { headers });
  if (!env.BROWSER) return repoCard();
  let png = await drawOnce(info, req.url, env, what);
  for (let i = 0; png === BUSY && i < 12; i++) {
    await sleep(2000);
    const done = await env.CITIES.get(what.key);
    if (done) png = await done.arrayBuffer();
  }
  return png && png !== BUSY ? new Response(png, { headers }) : repoCard();
}
// What a year goes by (naming.js): { en, zh, because }, or null, and then the page's own rules name it.
// Claude is asked once: the name is kept beside this commit's card, where it's read from, and again for
// the repo, so the next commit's city has it too (as long as what it rests on holds: for good, once it's
// December; before that the year gets a new one now and then). One asker at a time, as for
// cards; after a miss nobody asks again for ten minutes. stored: only one that's already there.
const nameKey = (info, year) => `${yearFolder(info)}/${year}.name${NAMING}.json`;
const ASKING = new Set(); // (this worker's own askers: the cache's mark takes a moment to land)
const keptNameKey = (info, year) => `names/v${NAMING}/${info.full.toLowerCase()}/${year}.json`;
async function yearName(info, year, req, env, stored = false) {
  const key = nameKey(info, year), here = () => env.CITIES.get(key).then(r => r?.json() ?? null);
  const hit = await here();
  if (hit || stored || !env.ANTHROPIC_API_KEY) return hit;
  const busy = new Request(`https://name.busy/${key}`), mark = (what, s) => caches.default.put(busy, new Response(what, { headers: { 'cache-control': `max-age=${s}` } }));
  const mine = !ASKING.has(key);
  if (mine) ASKING.add(key);
  try { return await askName(); } finally { if (mine) ASKING.delete(key); }
  async function askName() {
    const asking = await caches.default.match(busy).then(r => r?.text());
    if (asking === 'missed') return null;
    if (asking || !mine) {
      for (let i = 0; i < 20; i++) { await sleep(1000); const done = await here(); if (done) return done; }
      return null;
    }
    await mark('asking', 60);
    let name = null;
    try {
      const city = await env.CITIES.get(cityKey(info)).then(r => r?.json()), told = city && briefOf(city, +year);
      if (!told || told.v.commits < 5) return null; // (too little to go on)
      const kept = await env.CITIES.get(keptNameKey(info, year)).then(r => r?.json() ?? null);
      if (kept && stillGood(kept, told)) name = kept;
      else {
        const ip = req.headers.get('cf-connecting-ip') || 'unknown';
        if (env.NAME_LIMIT && !(await env.NAME_LIMIT.limit({ key: ip })).success) { await caches.default.delete(busy); return null; }
        const got = await nameYear(new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 20_000, maxRetries: 1 }), city, +year);
        if (got.name) {
          name = got.name;
          await putJSON(env, keptNameKey(info, year), { ...name, kind: told.v.kind, at: Date.now() });
        } else console.log('no name', info.full, year, got.why, JSON.stringify(got.tried));
      }
      if (name) await putJSON(env, key, name = { en: name.en, zh: name.zh, because: name.because });
    } catch (err) { console.log('naming failed', info.full, year, String(err)); }
    if (!name) await mark('missed', 600);
    return name;
  }
}
// /api/name/owner/repo?year=2024[&stored]: that, for the page. Like a card, only for a city that's been built
async function name(owner, repo, req, env, ctx) {
  const none = (status = 200) => json(status, null, { 'cache-control': 'no-store' });
  const { searchParams } = new URL(req.url), year = searchParams.get('year') ?? '';
  if (!NAME.test(owner) || !NAME.test(repo) || !YEAR.test(year)) return none(400);
  try {
    const info = await lookup(owner, repo, env, ctx);
    if (info.missing || info.private || !(await summary(env, info))?.years?.includes(+year)) return none(404);
    const named = await yearName(info, year, req, env, searchParams.has('stored'));
    return named ? json(200, named, { 'cache-control': 'public, max-age=3600' }) : none();
  } catch { return none(502); }
}
// "login/id" for a person's GitHub account, from the account that made a commit of theirs: the page
// draws their avatar from it (it can't ask GitHub itself in the headless browser: no token there)
async function faceOf(info, commit, env) {
  if (!commit) return null;
  const r = await fetch(`https://api.github.com/repos/${info.full}/commits/${commit}`, {
    headers: { 'user-agent': 'gitropolis', accept: 'application/vnd.github+json', ...(env.GITHUB_TOKEN && { authorization: `Bearer ${env.GITHUB_TOKEN}` }) },
  });
  if (!r.ok) return null;
  const a = (await r.json()).author;
  return a?.login && Number.isInteger(a.id) ? `${a.login}/${a.id}` : null;
}

// /api/faces/owner/repo: the GitHub login of everyone who built the city, by the commit of theirs it
// has: { "0123456789ab": "login" | null (GitHub knows no account for it) }. The scan only knows a login
// when an email gives it away, and a visitor's own browser may ask GitHub 60 times an hour, which one
// city's list of builders can use up. So the site asks, a hundred commits to a request, and keeps the
// answer beside the city. (At most FACES of them, those who built the most.)
const FACES = 1000;
const facesKey = info => `meta/v${SCANNER}/${info.full.toLowerCase()}/${info.sha}.faces.json`;
async function faces(owner, repo, env, ctx) {
  const none = status => json(status, {}, { 'cache-control': 'no-store' });
  const headers = { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' };
  if (!NAME.test(owner) || !NAME.test(repo)) return none(400);
  try {
    const info = await lookup(owner, repo, env, ctx);
    if (info.missing || info.private) return none(404);
    const hit = await env.CITIES.get(facesKey(info));
    if (hit) return new Response(hit.body, { headers });
    if (!env.GITHUB_TOKEN) return none(404);
    let known = await people(env, info);
    // (a city just scanned is on the visitor's screen a moment before it's in R2)
    for (let i = 0; !known && i < 4; i++) { await sleep(1000); known = await people(env, info); }
    if (!known) return none(404);
    const commits = [...known.commits, ...(known.others ?? [])].slice(0, FACES).filter(c => /^[0-9a-f]{7,64}$/.test(c ?? '')), parts = [];
    for (let i = 0; i < commits.length; i += 100) parts.push(commits.slice(i, i + 100));
    const logins = Object.assign({}, ...await Promise.all(parts.map(part => loginsOf(info, part, env))));
    ctx.waitUntil(putJSON(env, facesKey(info), logins));
    return new Response(JSON.stringify(logins), { headers });
  } catch (err) { console.log('faces failed', owner, repo, String(err)); return none(502); }
}
async function loginsOf(info, commits, env) {
  const [o, n] = info.full.split('/');
  const query = `query($o:String!,$n:String!){repository(owner:$o,name:$n){${commits.map((c, k) => `c${k}:object(expression:"${c}"){...on Commit{author{user{login}}}}`).join('')}}}`;
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query, variables: { o, n } }), signal: AbortSignal.timeout(15_000),
    headers: { 'user-agent': 'gitropolis', 'content-type': 'application/json', authorization: `Bearer ${env.GITHUB_TOKEN}` } });
  const got = r.ok ? (await r.json()).data?.repository : null;
  if (!got) throw new Error(`GitHub answered ${r.status}`);
  return Object.fromEntries(commits.map((c, k) => [c, got[`c${k}`]?.author?.user?.login ?? null]));
}

// what a badge needs to know about a built city, kept beside it (a city file can run to megabytes),
// and again as the repo's latest (see prune), which a badge can read without asking GitHub for the head commit
const summaryKey = info => `meta/v${SCANNER}/${info.full.toLowerCase()}/${info.sha}.json`;
const latestKey = full => `meta/v${SCANNER}/${full.toLowerCase()}/latest.json`;
const putJSON = (env, key, value) => env.CITIES.put(key, JSON.stringify(value), { httpMetadata: { contentType: 'application/json' } });
async function saveSummary(env, info, body) {
  const city = JSON.parse(body);
  const summary = { kind: city.identity?.city || 'smalltown', buildings: city.files?.length || 0,
    years: Object.keys(city.years || {}).filter(y => city.years[y].n > 0).map(Number) }; // (which years have a card)
  await Promise.all([putJSON(env, summaryKey(info), summary), savePeople(env, info, city)]);
  return summary;
}

// Every new commit of a repo leaves a city, cards, a summary and a people file behind: once a city is
// stored, those of commits no longer wanted go. lookup() keeps a head commit for ten minutes in each
// data centre, so for a while after a push some still ask for the one before, and taking it away
// would send each of them to a container for a fresh scan. So the newest two are kept, and any
// commit that was the newest less than an hour ago. latest.json is where that's kept, beside the badge's
// summary: commits, newest stored first, each with when it was stored (a file written before this has
// none, and its commits are left alone). latest is written before anything goes, so a delete that
// fails leaves a few objects behind, never a badge or a city that's still wanted.
const KEEP = 2, KEEP_FOR = 60 * 60_000;
const SHA = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
async function prune(env, info, summary) {
  const now = Date.now(), latest = await env.CITIES.get(latestKey(info.full)).then(r => r?.json()).catch(() => null);
  const older = (Array.isArray(latest?.commits) ? latest.commits : []).filter(c => SHA.test(c?.sha) && c.sha !== info.sha && Number.isFinite(c.at));
  const commits = [{ sha: info.sha, at: now }, ...older];
  // a commit stopped being the newest when the one before it in the list was stored
  const keep = commits.filter((c, k) => k < KEEP || now - commits[k - 1].at < KEEP_FOR);
  await putJSON(env, latestKey(info.full), { ...summary, commits: keep });
  for (const { sha } of commits.filter(c => !keep.includes(c))) await forget(env, { full: info.full, sha });
}
// one commit's objects: its city, summary, people and their logins, its card (and the card from before the last
// look change, which stands in for it), and every person's card under it
async function forget(env, info) {
  const keys = [cityKey(info), summaryKey(info), peopleKey(info), facesKey(info), cardKey(info), cardKey(info, CARD - 1)];
  for (const v of [CARD, CARD - 1]) {
    const prefix = `cards/v${SCANNER}.${v}/${info.full.toLowerCase()}/${info.sha}/`;
    for (let cursor, page; !page || page.truncated; cursor = page.cursor) {
      page = await env.CITIES.list({ prefix, cursor });
      keys.push(...page.objects.map(o => o.key));
    }
  }
  for (let i = 0; i < keys.length; i += 1000) await env.CITIES.delete(keys.slice(i, i + 1000));
}
// who built a city, and a commit of each of theirs (for their face), kept beside it the same way: a
// link to one person's part is checked against it without reading the whole city
const peopleKey = info => `meta/v${SCANNER}/${info.full.toLowerCase()}/${info.sha}.people.json`;
async function savePeople(env, info, city) {
  const known = { authors: city.authors || [], commits: (city.authors || []).map((a, k) => city.faces?.[k]?.c ?? null),
    others: (city.people || []).flatMap(p => p[5] ? [p[5]] : []) }; // (those who built nothing that has their name on it: only the year in review shows them)
  await putJSON(env, peopleKey(info), known);
  return known;
}
async function people(env, info) {
  const hit = await env.CITIES.get(peopleKey(info));
  if (hit) return hit.json();
  const city = await env.CITIES.get(cityKey(info));
  return city ? savePeople(env, info, await city.json()) : null; // cities built before this was kept
}
async function summary(env, info) {
  const hit = await env.CITIES.get(summaryKey(info));
  if (hit) return hit.json();
  const city = await env.CITIES.get(cityKey(info));
  return city ? saveSummary(env, info, await city.text()) : null; // cities built before summaries existed
}

// /owner/repo/badge.svg[?style=pixel|card]: for READMEs. Never sets off a scan: a repo that hasn't
// been built says "see the city" instead of what it's built like. Badges are fetched far more often
// than cities are opened, so they show the last city built (a repo's type rarely changes between
// commits) and only ask GitHub when there's none on record yet.
async function badge(owner, repo, url, env, ctx) {
  const style = url.searchParams.get('style');
  let city = null;
  if (NAME.test(owner) && NAME.test(repo)) {
    try {
      const latest = await env.CITIES.get(latestKey(`${owner}/${repo}`));
      if (latest) city = await latest.json();
      else {
        const info = await lookup(owner, repo, env, ctx);
        if (!info.missing && !info.private) city = await summary(env, info);
        if (city) ctx.waitUntil(putJSON(env, latestKey(info.full), { ...city, commits: [{ sha: info.sha, at: Date.now() }] })); // built before latest existed
      }
    } catch { /* GitHub or R2 hiccup: the plain badge */ }
  }
  // GitHub's image proxy keeps it for a while; an hour keeps badges current after new commits
  return new Response(badgeSVG(style, city), { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': `public, max-age=${city ? 3600 : 600}` } });
}

// /owner/repo: the page, with link-preview tags for this repo
async function page(owner, repo, req, env, ctx) {
  const res = await env.ASSETS.fetch(new Request(new URL('/', req.url), req));
  // ?by=Name: a link to one person's part, previewed with their card. Only for someone who built part
  // of the city (a preview's title says whatever the link says: it mustn't be any text at all)
  const asked = new URL(req.url).searchParams;
  let by = asked.get('by')?.slice(0, 200) || null;
  if (by) {
    try {
      const info = await lookup(owner, repo, env, ctx);
      if (info.missing || info.private || !(await people(env, info))?.authors.includes(by)) by = null;
    } catch { by = null; }
  }
  // ?year=2026: a link to a year in review, the same way: only for a year with commits in it
  let year = !by && YEAR.test(asked.get('year') ?? '') ? asked.get('year') : null;
  if (year) {
    try {
      const info = await lookup(owner, repo, env, ctx);
      if (info.missing || info.private || !(await summary(env, info))?.years?.includes(+year)) year = null;
    } catch { year = null; }
  }
  const most = by && asked.has('most');
  const q = by ? `?${new URLSearchParams({ by, ...(most && { most: '' }) })}`.replace(/=$/, '') : year ? `?year=${year}` : '';
  const name = `${owner}/${repo}`, url = new URL(`/${name}${q}`, req.url).toString();
  const image = new URL(`/api/card/${name}.png${q}`, req.url).toString();
  const desc = by ? `${by}'s buildings in github.com/${name}, a pixel-art city built from its code and git history.`
    : year ? `What ${year} did to github.com/${name}, a pixel-art city built from its code and git history.`
    : `github.com/${name} as a pixel-art city, built from its code and git history.`;
  const title = by ? `${by} in ${name} · gitropolis` : year ? `${year} in ${name} · gitropolis` : `${name} · gitropolis`;
  const tags = [
    ['property', 'og:type', 'website'], ['property', 'og:site_name', 'gitropolis'], ['property', 'og:url', url],
    ['property', 'og:title', title], ['property', 'og:description', desc],
    ['property', 'og:image', image], ['property', 'og:image:width', '2400'], ['property', 'og:image:height', '1260'],
    ['name', 'twitter:card', 'summary_large_image'], ['name', 'twitter:title', title],
    ['name', 'twitter:description', desc], ['name', 'twitter:image', image], ['name', 'description', desc],
  ].map(([attr, k, v]) => `<meta ${attr}="${k}" content="${esc(v)}">`).join('');
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[property^="og:"], meta[name^="twitter:"], meta[name="description"]', { element(e) { e.remove(); } }) // the front page's
    .on('head', { element(e) { e.append(tags, { html: true }); } })
    .transform(res);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const m = /^\/api\/city\/([^/]+)\/([^/]+)\/?$/.exec(url.pathname);
    if (m) return city(decodeURIComponent(m[1]), decodeURIComponent(m[2]), req, env, ctx);
    const c = /^\/api\/card\/([^/]+)\/([^/]+?)\.png$/.exec(url.pathname);
    if (c) return card(decodeURIComponent(c[1]), decodeURIComponent(c[2]), req, env, ctx);
    const n = /^\/api\/name\/([^/]+)\/([^/]+)\/?$/.exec(url.pathname);
    if (n) return name(decodeURIComponent(n[1]), decodeURIComponent(n[2]), req, env, ctx);
    const f = /^\/api\/faces\/([^/]+)\/([^/]+)\/?$/.exec(url.pathname);
    if (f) return faces(decodeURIComponent(f[1]), decodeURIComponent(f[2]), env, ctx);
    const b = /^\/([^/]+)\/([^/]+)\/badge\.svg$/.exec(url.pathname);
    if (b) return badge(decodeURIComponent(b[1]), decodeURIComponent(b[2]), url, env, ctx);
    if (url.pathname.startsWith('/api/')) return json(404, { error: 'no such endpoint' });
    // a repo page (two path segments that aren't one of the site's own files)
    const r = /^\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec(url.pathname);
    if (r && req.method === 'GET' && r[1] !== 'vendor' && !/\.(js|css|json|png|gif|html|md|svg|txt)$/.test(r[2])) return page(r[1], r[2], req, env, ctx);
    return env.ASSETS.fetch(req); // pages, and /owner/repo falls through to index.html
  },
};
