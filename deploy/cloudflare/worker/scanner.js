// Asks a scan container for a repo's city, and asks again when the container went away in the middle: a
// deploy replaces the containers (and this Worker), whatever they're doing. What the scanner itself says
// (container/server.mjs: a city, a scan that failed, busy) is an answer, and is never asked for twice.
import { SCANNER } from '../container/version.mjs';

export const RESTARTED = 'the scanner was restarted, try again in a minute';
const WAITS = [2000, 6000]; // before each further try: a new container takes a few seconds to come up
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The container library answers for a container it lost with a 500, and for one that isn't up yet with a
// 503 of its own; the scanner says neither (its 503 is only ever 'busy').
const lost = (status, text) => status === 500 || status === 503 && text !== 'busy';

// What the scanner is told of a repo, with the question: what it takes to keep the city
const told = ({ full, sha, stars }) => JSON.stringify({ full, sha, stars });

// The scanner's own side of it (it runs in the container's Durable Object): asks the container, reads the
// whole answer and keeps the city, for as long as that takes. The container library passes an answer on as
// it comes, and counts it as over when all of it has been read. When whoever asked was gone (a crawler that
// waits six seconds, a tab that is closed) that never came, and the container stayed up, and was paid for,
// until Cloudflare happened to replace the object, half a day later. So nothing of the caller's goes along
// (not the request, which is aborted when they leave), and the answer is read here.
// ask: asks the container, without them; keep(info, body): keeps the city
export async function seeThrough(ask, req, keep) {
  const res = await ask(req.url), text = await res.text(), version = res.headers.get('x-scanner-version');
  const headers = { 'content-type': res.headers.get('content-type') ?? 'text/plain', ...(version && { 'x-scanner-version': version }) };
  const info = JSON.parse(req.headers.get('x-repo') || 'null');
  // (a container still on the image from before a deploy: its city isn't this version's, and isn't kept)
  if (info && res.status === 200 && version === String(SCANNER)) {
    try { await keep(info, text); headers['x-city-kept'] = '1'; } catch (err) { console.log('city not kept', info.full, String(err)); }
  }
  return new Response(text, { status: res.status, headers });
}

// get: gives the container's stub, a new one each time (one that has thrown may be no good any more);
// within: how long all of it may take. Resolves with { status, text, version, kept }, or throws why not
// info: the repo, { full, sha, stars }
export async function askScanner(get, info, within, waits = WAITS) {
  const end = Date.now() + within, repo = info.full;
  for (let i = 0; ; i++) {
    let timer, late = false, answer, why;
    try {
      answer = await Promise.race([
        (async () => {
          const res = await get().fetch(`http://scanner/scan?repo=${encodeURIComponent(repo)}`, { headers: { 'x-repo': told(info) } });
          return { status: res.status, version: res.headers.get('x-scanner-version'), kept: res.headers.has('x-city-kept'), text: await res.text() };
        })(),
        new Promise((_, no) => { timer = setTimeout(() => { late = true; no(new Error('the scanner took too long to answer')); }, Math.max(0, end - Date.now())); }),
      ]);
      if (!lost(answer.status, answer.text)) return answer;
      why = `${answer.status} ${answer.text.slice(0, 200)}`;
    } catch (err) {
      if (late || err.overloaded) throw err; // (asking again would only make it worse)
      why = String(err);
    } finally { clearTimeout(timer); }
    console.log('scanner lost', repo, `try ${i + 1}`, why);
    if (i >= waits.length || Date.now() + waits[i] >= end) throw new Error(RESTARTED);
    await sleep(waits[i]);
  }
}
