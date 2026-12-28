// Asks a scan container for a repo's city, and asks again when the container went away in the middle: a
// deploy replaces the containers (and this Worker), whatever they're doing. What the scanner itself says
// (container/server.mjs: a city, a scan that failed, busy) is an answer, and is never asked for twice.
export const RESTARTED = 'the scanner was restarted, try again in a minute';
const WAITS = [2000, 6000]; // before each further try: a new container takes a few seconds to come up
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The container library answers for a container it lost with a 500, and for one that isn't up yet with a
// 503 of its own; the scanner says neither (its 503 is only ever 'busy').
const lost = (status, text) => status === 500 || status === 503 && text !== 'busy';

// get: gives the container's stub, a new one each time (one that has thrown may be no good any more);
// within: how long all of it may take. Resolves with { status, text, version }, or throws why not
export async function askScanner(get, repo, within, waits = WAITS) {
  const end = Date.now() + within;
  for (let i = 0; ; i++) {
    let timer, late = false, answer, why;
    try {
      answer = await Promise.race([
        (async () => {
          const res = await get().fetch(`http://scanner/scan?repo=${encodeURIComponent(repo)}`);
          return { status: res.status, version: res.headers.get('x-scanner-version'), text: await res.text() };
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
