// The hosted site asking its scan container for a city, when a deploy takes the container away halfway,
// and the scanner seeing a scan through when whoever asked has left.
// The container is pretended: each try gets the next answer. Run: node test/scanner.mjs
import { SCANNER } from '../deploy/cloudflare/container/version.mjs';
import { askScanner, RESTARTED, seeThrough } from '../deploy/cloudflare/worker/scanner.js';

const say = (status, text, version) => () => new Response(text, { status, headers: version ? { 'x-scanner-version': version } : {} });
const city = say(200, '{"name":"b"}', '13'), gone = say(500, 'Container suddenly disconnected, try again'), none = say(503, 'There is no Container instance available at this time.'), busy = say(503, 'busy');
const throws = (msg, more) => () => { throw Object.assign(new Error(msg), more); };
// an answer that breaks off halfway through the city
const cut = () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"na')); c.error(new Error('Network connection lost.')); } }));
const never = () => new Promise(() => {});

console.log = (log => (...a) => { if (a[0] !== 'scanner lost' && a[0] !== 'city not kept') log(...a); })(console.log);
async function ask(answers, within = 5000, waits = [5, 5]) {
  let n = 0, stubs = 0, url, repo;
  const get = () => { stubs++; return { fetch: async (u, init) => { url = u; repo = init.headers['x-repo']; return answers[Math.min(n++, answers.length - 1)](); } }; };
  const got = await askScanner(get, { full: 'a/b c', sha: 'f00', stars: 2, private: false }, within, waits).then(r => `${r.status} ${r.text} ${r.version}`, e => e.message);
  return `${got} | ${n} asked${stubs === n ? '' : ', a stub used twice'}${url === 'http://scanner/scan?repo=a%2Fb%20c' ? '' : url}${repo === '{"full":"a/b c","sha":"f00","stars":2}' ? '' : repo}`;
}
// the scanner's side: what it answers, what it kept, whether all of the container's answer was read, and
// whether anything of the caller's went along to the container
async function through(answer, { repo = { full: 'a/b', sha: 'f00', stars: 2 }, keep = async () => {} } = {}) {
  const kept = [], gone = new AbortController();
  let read = false, extra = '';
  const res = answer(), body = res.body.pipeThrough(new TransformStream({ flush() { read = true; } }));
  const req = new Request('http://scanner/scan?repo=a%2Fb', { signal: gone.signal, headers: repo ? { 'x-repo': JSON.stringify(repo) } : {} });
  gone.abort(); // (they have left already)
  const got = await seeThrough(async (...a) => { if (a.length !== 1 || a[0] !== req.url) extra = ', more than the address'; return new Response(body, res); }, req,
    async (info, text) => { kept.push(`${info.full} ${info.sha} ${info.stars} ${text}`); await keep(); });
  return `${got.status} ${await got.text()} ${got.headers.get('x-scanner-version')} ${got.headers.get('x-city-kept')} | kept ${kept.join() || 'nothing'}${read ? '' : ', not read'}${extra}`;
}
const now = String(SCANNER);
const built = '200 {"name":"b"} 13';
const checks = [
  ['a city', await ask([city]), `${built} | 1 asked`],
  ['the container goes away', await ask([gone, city]), `${built} | 2 asked`],
  ['and the next one too', await ask([gone, gone, city]), `${built} | 3 asked`],
  ['none is up yet', await ask([none, city]), `${built} | 2 asked`],
  ['it goes away halfway through the answer', await ask([cut, city]), `${built} | 2 asked`],
  ['the Worker behind it is replaced', await ask([throws('Durable Object reset because its code was updated.'), city]), `${built} | 2 asked`],
  ['it never comes back', await ask([gone]), `${RESTARTED} | 3 asked`],
  ['busy is an answer', await ask([busy, city]), '503 busy null | 1 asked'],
  ['so is a scan that failed', await ask([say(502, 'cloning took over 90s'), city]), '502 cloning took over 90s null | 1 asked'],
  ['no more for one that has too much to do', await ask([throws('overloaded', { overloaded: true }), city]), 'overloaded | 1 asked'],
  ['one that never answers', await ask([never], 40), 'the scanner took too long to answer | 1 asked'],
  ['all the tries share the time there is', await ask([gone, never], 60), 'the scanner took too long to answer | 2 asked'],
  ['no waiting past it', await ask([gone, city], 100, [5000]), `${RESTARTED} | 1 asked`],
  ['they left: the scan is seen through, and kept', await through(say(200, '{"name":"b"}', now)), `200 {"name":"b"} ${now} 1 | kept a/b f00 2 {"name":"b"}`],
  ['a city that could not be kept is still answered', await through(say(200, '{}', now), { keep: throws('R2 is down') }), `200 {} ${now} null | kept a/b f00 2 {}`],
  ["an older scanner's city is not kept", await through(say(200, '{}', '1')), '200 {} 1 null | kept nothing'],
  ['nor is a scan that failed', await through(say(502, 'cloning took over 90s')), '502 cloning took over 90s null null | kept nothing'],
  ['nor one nobody named', await through(say(200, '{}', now), { repo: null }), `200 {} ${now} null | kept nothing`],
];
let failed = 0;
for (const [what, is, want] of checks) if (is !== want) { failed++; console.log(`✗ ${what}\n    got ${JSON.stringify(is)}, want ${JSON.stringify(want)}`); }
if (failed) { console.log(`scanner: ${failed} of ${checks.length} checks failed`); process.exitCode = 1; }
else console.log(`scanner: all ${checks.length} checks pass`);
