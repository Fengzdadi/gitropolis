#!/usr/bin/env node
// History test: small repos built on the spot, one per thing the history pass has to get right that the
// pinned repos don't show (moves git doesn't pair, merges, deletions, a truncated history), checked
// against what the scanner says about each file's birth and about the files deleted along the way.
//
//   node test/history.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanRepo, githubLogins } from '../src/scan.mjs';
import { crowdOf } from '../web/people.js';
import { yearsOf, yearOf, pagesOf, defaultYear, tempoOf } from '../web/year.js';

const DAY = 86400;
let zone = '+0000'; // (the author's clock)
let clock = 1_600_000_000; // every commit a day after the last, so the history's order is the commits' order
const made = [];

function git(dir, args, { ok = false } = {}) {
  const date = `${clock} ${zone}`;
  try {
    return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: '1' } });
  } catch (e) { if (ok) return ''; throw e; }
}
function repo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'gitropolis-history-'));
  made.push(dir);
  git(dir, ['init', '-q', '-b', 'main']);
  git(dir, ['config', 'user.name', 'test']); git(dir, ['config', 'user.email', 'test@example.com']);
  return dir;
}
// files: { path: text, or null to delete it }; by: its author, "Name <email>"; returns the commit's time
function commit(dir, files, msg = 'change', by) {
  clock += DAY;
  for (const [p, text] of Object.entries(files)) {
    if (text === null) { rmSync(path.join(dir, p)); continue; }
    mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    writeFileSync(path.join(dir, p), text);
  }
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', msg, ...(by ? [`--author=${by}`] : [])]);
  return clock;
}
// merge `branch` into the current one; on a conflict, `resolve` settles each path (true keeps it, false deletes it)
function merge(dir, branch, resolve = {}) {
  clock += DAY;
  git(dir, ['merge', '-q', '--no-ff', '--no-edit', branch], { ok: true });
  for (const [p, keep] of Object.entries(resolve)) git(dir, keep ? ['add', p] : ['rm', '-q', p]);
  git(dir, ['commit', '-q', '--no-edit'], { ok: true }); // (nothing to commit when the merge went through)
  return clock;
}
// a source file with its own lines, so two of them are never alike enough for git to pair
const src = (seed, n = 12) => Array.from({ length: n }, (_, k) => `export const v${k} = '${seed}-${k}';`).join('\n') + '\n';

const cases = [];
const check = (name, fn) => cases.push([name, fn]);
const born = (city, p) => city.files.find(f => f.p === p)?.born;
const gone = (city, p) => city.gone.find(g => g.p === p);
const builder = (city, p) => { const b = (city.files.find(f => f.p === p) ?? gone(city, p))?.b; return b === undefined ? undefined : city.authors[b]; };

check('a file rewritten in another format keeps its birth (same folder and stem)', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'README.rst': 'Title\n=====\n\nSome words about it.\n', 'lib/foo.js': src('js'), 'main.py': 'print(1)\n' });
  commit(dir, { 'README.rst': null, 'README.md': '# A different title\n\nNothing in common with the old one.\n', 'lib/foo.js': null, 'lib/foo.ts': src('ts') });
  const city = await scanRepo(dir);
  return [[born(city, 'README.md'), t0], [born(city, 'lib/foo.ts'), t0], [gone(city, 'README.rst'), undefined], [gone(city, 'lib/foo.js'), undefined]];
});

check('a file only takes over the history of one in the same language', async () => {
  const dir = repo();
  commit(dir, { 'analysis/results.py': src('py').replace(/export const/g, 'x ='), 'other.js': src('o') });
  const t1 = commit(dir, { 'analysis/results.py': null, 'analysis/results.csv': 'a,b\n1,2\n' });
  const city = await scanRepo(dir);
  return [[gone(city, 'analysis/results.py')?.died, t1]];
});

check('a file of the same name in another folder is another file, where git compared them', async () => {
  const dir = repo();
  commit(dir, { 'app/one/register.js': src('one'), 'keep.js': src('k') });
  const t1 = commit(dir, { 'app/one/register.js': null, 'app/two/register.js': src('two') });
  const city = await scanRepo(dir);
  return [[born(city, 'app/two/register.js'), t1], [gone(city, 'app/one/register.js')?.died, t1]];
});

check('in a commit too big for git to look for renames, files whose paths end the same are one file', async () => {
  const dir = repo();
  const N = 1001; // git's rename limit is 1000: 1001 × 1001 candidates and it doesn't compare them
  const old = {}, moved = {};
  for (let k = 0; k < N; k++) { old[`test/samples/s${k}/_config.js`] = src(`old${k}`, 3); }
  const t0 = commit(dir, old);
  for (let k = 0; k < N; k++) { moved[`test/samples/s${k}/_config.js`] = null; moved[`tests/samples/s${k}/_config.js`] = src(`new${k}`, 3); }
  commit(dir, moved);
  const city = await scanRepo(dir);
  return [[born(city, 'tests/samples/s7/_config.js'), t0], [born(city, `tests/samples/s${N - 1}/_config.js`), t0], [city.gone.length, 0]];
});

check('a file deleted and added back is the same file, not a deleted one', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'a.js': src('a'), 'b.js': src('b') });
  commit(dir, { 'a.js': null });
  commit(dir, { 'a.js': src('a2') });
  const city = await scanRepo(dir);
  return [[born(city, 'a.js'), t0], [gone(city, 'a.js'), undefined]];
});

check('a file a merge kept, though a branch deleted it, keeps its history', async () => {
  const dir = repo();
  commit(dir, { 'base.js': src('base') });
  const t1 = commit(dir, { 'f.js': src('f') });
  git(dir, ['checkout', '-q', '-b', 'x']);
  git(dir, ['checkout', '-q', 'main']);
  commit(dir, { 'f.js': src('f2') });            // main edits f.js …
  git(dir, ['checkout', '-q', 'x']);
  commit(dir, { 'f.js': null });                 // … later, branch x deletes it …
  git(dir, ['checkout', '-q', 'main']);
  merge(dir, 'x', { 'f.js': true });             // … and the merge keeps it
  const city = await scanRepo(dir);
  return [[born(city, 'f.js'), t1], [gone(city, 'f.js'), undefined]];
});

check('a file deleted on one branch and edited later on another stays deleted', async () => {
  const dir = repo();
  commit(dir, { 'base.js': src('base'), 'g.js': src('g') });
  git(dir, ['checkout', '-q', '-b', 'y']);
  git(dir, ['checkout', '-q', 'main']);
  const t2 = commit(dir, { 'g.js': null });      // main deletes g.js …
  git(dir, ['checkout', '-q', 'y']);
  commit(dir, { 'g.js': src('g2') });            // … branch y edits it after …
  git(dir, ['checkout', '-q', 'main']);
  merge(dir, 'y', { 'g.js': false });            // … and the merge keeps it deleted
  const city = await scanRepo(dir);
  return [[gone(city, 'g.js')?.died, t2], [born(city, 'g.js'), undefined]];
});

check('in a history read only in part, an edited file is no new file to pair with a deleted one', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'a/foo.js': src('js'), 'a/foo.ts': src('ts') });
  const t1 = commit(dir, { 'a/foo.js': null, 'a/foo.ts': src('ts2') });
  const city = await scanRepo(dir, { maxCommits: 1 }); // only the last commit: both files were there before it
  const g = gone(city, 'a/foo.js');
  return [[g?.died, t1], [g?.last, t1], [g?.born, t0], [born(city, 'a/foo.ts'), t0]];
});

check('in a history read only in part, the files there before it keep their births', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'a.js': src('a') });
  const t1 = commit(dir, { 'b.js': src('b') });
  commit(dir, { 'c.js': src('c') });
  const t3 = commit(dir, { 'b.js': src('b2') });
  const city = await scanRepo(dir, { maxCommits: 1 });
  return [[born(city, 'a.js'), t0], [born(city, 'b.js'), t1], [city.files.find(f => f.p === 'a.js')?.last, t3]];
});

check('in a history read only in part, a file moved before it keeps the birth of its old path', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'old/x.js': src('x'), 'keep.js': src('k') });
  commit(dir, { 'old/x.js': null, 'new/x.js': src('x') });
  commit(dir, { 'keep.js': src('k2') });
  const city = await scanRepo(dir, { maxCommits: 1 });
  return [[born(city, 'new/x.js'), t0]];
});

check('in a history read only in part, a file rewritten in another language before it keeps its birth', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'lib/util.js': src('j'), 'keep.js': src('k') });
  commit(dir, { 'lib/util.js': null, 'lib/util.ts': src('t', 30) }); // nothing alike: only the name says it's the same file
  commit(dir, { 'keep.js': src('k2') });
  const city = await scanRepo(dir, { maxCommits: 1 });
  return [[born(city, 'lib/util.ts'), t0]];
});

check('in a history read only in part, a new package\'s config is no older than the package', async () => {
  const dir = repo();
  const config = '{\n  "compilerOptions": { "strict": true }\n}\n';
  commit(dir, { 'types/a/tsconfig.json': config, 'types/a/index.ts': src('a') });
  const t1 = commit(dir, { 'types/a/tsconfig.json': null, 'types/a/index.ts': null, 'types/b/tsconfig.json': config, 'types/b/index.ts': src('b') });
  commit(dir, { 'types/b/index.ts': src('b2') });
  const city = await scanRepo(dir, { maxCommits: 1 });
  return [[born(city, 'types/b/tsconfig.json'), t1], [born(city, 'types/b/index.ts'), t1]];
});

check('a history exactly as long as the commits read has nothing before it', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'a.js': src('a') });
  commit(dir, { 'b.js': src('b') });
  const city = await scanRepo(dir, { maxCommits: 2 });
  return [[born(city, 'a.js'), t0]];
});

check('in a history read only in part, commit rates are measured over the commits read', async () => {
  const dir = repo();
  commit(dir, { 'a.js': src('a'), 'README.md': '# a\n' });
  clock += 365 * DAY;
  commit(dir, { 'a.js': src('a2') });
  clock += 13 * DAY;
  commit(dir, { 'a.js': src('a3') });
  const city = await scanRepo(dir, { maxCommits: 2 }); // two commits, two weeks apart
  return [[city.identity.metrics.commitsPerWeek, 1]];
});

// a clone of `dir` without the blobs of its history (it has those of its checkout), and a count of the
// objects it's missing: one that goes down means git fetched something
function blobless(dir) {
  git(dir, ['config', 'uploadpack.allowFilter', 'true']);
  const copy = mkdtempSync(path.join(os.tmpdir(), 'gitropolis-history-'));
  made.push(copy);
  git(copy, ['clone', '-q', '--no-local', '--filter=blob:none', `file://${dir}`, '.']);
  return { copy, missing: () => git(copy, ['rev-list', '--objects', '--all', '--missing=print']).split('\n').filter(l => l.startsWith('?')).length };
}

check('a partial clone is scanned without fetching what it doesn\'t have', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'old/x.js': src('x'), 'keep.js': src('k') });
  commit(dir, { 'old/x.js': null, 'new/x.js': src('x') + 'export const more = 1;\n' }); // git would read both to pair them
  commit(dir, { 'keep.js': src('k2') });
  const { copy, missing } = blobless(dir);
  const before = missing();
  const city = await scanRepo(copy, { maxCommits: 1 });
  return [[before > 0, true], [missing(), before], [born(city, 'new/x.js'), t0]];
});

check('a partial clone\'s whole history is walked without fetching: names and blob ids say what moved', async () => {
  const dir = repo();
  const t0 = commit(dir, { 'old/x.js': src('x'), 'lib/a.js': src('a'), 'lib/same.js': src('s'), 'keep.js': src('k'), 'drop.js': src('d') });
  commit(dir, { 'old/x.js': null, 'mid/x.js': src('x') + 'export const more = 1;\n' });          // moved and edited: git would read both to pair them …
  commit(dir, { 'mid/x.js': null, 'new/x.js': src('x') + 'export const more = 2;\n' });          // … twice, the second time from a blob only this commit had
  commit(dir, { 'lib/same.js': null, 'src/other.js': src('s') });                                // moved as it was, under another name: the blob's id pairs it
  const t4 = commit(dir, { 'lib/a.js': null, 'drop.js': null, 'lib/b.js': src('b') });           // nothing says b.js was a.js
  const t5 = commit(dir, { 'keep.js': src('k2') });
  const { copy, missing } = blobless(dir);
  const before = missing();
  const city = await scanRepo(copy);
  return [[before > 0, true], [missing(), before], [born(city, 'new/x.js'), t0], [born(city, 'src/other.js'), t0], [born(city, 'lib/b.js'), t4],
    [born(city, 'keep.js'), t0], [city.files.find(f => f.p === 'keep.js')?.last, t5], [city.files.find(f => f.p === 'new/x.js')?.churn, 3]];
});

check('a deleted file drawn from its size alone is drawn without reading it', async () => {
  const dir = repo();
  const lock = JSON.stringify({ packages: Array.from({ length: 30000 }, (_, k) => ({ name: `p${k}`, version: '1.0.0' })) });
  commit(dir, { 'index.js': src('i'), 'package-lock.json': lock });
  commit(dir, { 'package-lock.json': null });
  const city = await scanRepo(dir);
  return [[lock.length > 1_000_000, true], [gone(city, 'package-lock.json')?.loc, Math.round(lock.length / 40)]];
});

check('a building is its first author\'s, moved, deleted or edited by others (one name per person)', async () => {
  const dir = repo();
  const ann = 'Ann <ann@example.com>', bob = 'Bob <bob@example.com>';
  commit(dir, { 'a.js': src('a'), 'lib/old.js': src('old'), '.mailmap': 'Ann <ann@example.com> <ann@home.example.com>\n' }, 'start', ann);
  commit(dir, { 'a.js': src('a2'), 'lib/old.js': null, 'src/old.js': src('old') }, 'move', bob);
  commit(dir, { 'b.js': src('b') }, 'add', bob);
  commit(dir, { 'c.js': src('c') }, 'add', 'ann at home <ann@home.example.com>');
  commit(dir, { 'b.js': null }, 'remove', ann);
  const city = await scanRepo(dir);
  return [[builder(city, 'a.js'), 'Ann'], [builder(city, 'src/old.js'), 'Ann'], [builder(city, 'b.js'), 'Bob'], [builder(city, 'c.js'), 'Ann'],
    [city.authors.join(), 'Ann,Bob'], [city.authors.includes('ann at home'), false]];
});

check('a building names who made the most of its commits, when that isn\'t its builder', async () => {
  const dir = repo();
  const ann = 'Ann <ann@example.com>', bob = 'Bob <bob@example.com>';
  commit(dir, { 'a.js': src('a'), 'b.js': src('b'), 'c.js': src('c') }, 'start', ann);
  commit(dir, { 'a.js': src('a2'), 'c.js': src('c2') }, 'edit', bob);
  commit(dir, { 'lib/a.js': src('a2'), 'a.js': null }, 'move', bob);
  commit(dir, { 'c.js': src('c3') }, 'edit', ann);
  const city = await scanRepo(dir);
  const most = p => { const f = city.files.find(f => f.p === p); return f.m === undefined ? undefined : city.authors[f.m]; };
  // lib/a.js: Bob made two of its three commits (one a move); b.js is Ann's alone; c.js a tie, its builder's
  return [[builder(city, 'lib/a.js'), 'Ann'], [most('lib/a.js'), 'Bob'], [most('b.js'), undefined], [most('c.js'), undefined]];
});

check('each author\'s face: a commit of theirs, and their login when GitHub\'s no-reply email names it', async () => {
  const dir = repo();
  commit(dir, { 'a.js': src('a') }, 'start', 'Ann <123+ann-h@users.noreply.github.com>');
  commit(dir, { 'b.js': src('b') }, 'add', 'Bob <bob@example.com>');
  git(dir, ['remote', 'add', 'origin', 'git@github.com:someone/the-repo.git']);
  const city = await scanRepo(dir);
  const face = name => city.faces[city.authors.indexOf(name)];
  const head = git(dir, ['rev-parse', 'HEAD']).trim();
  return [[face('Ann').u, 'ann-h'], [face('Bob').u, undefined], [face('Bob').c, head.slice(0, 12)], [city.github, 'someone/the-repo'],
    [JSON.stringify(city).includes('example.com'), false]];
});

check('everyone who made a commit came, builder or not: when, how many commits, the file they began at', async () => {
  const dir = repo();
  const ann = 'Ann <ann@example.com>', bob = 'Bob <7+bob-h@users.noreply.github.com>';
  const t0 = commit(dir, { 'a.js': src('a'), 'b.js': src('b') }, 'start', ann);
  const t1 = commit(dir, { 'logo.png': 'not a building' }, 'picture', 'Cy <cy@example.com>');
  const t2 = commit(dir, { 'b.js': src('b2'), 'logo.png': 'nor now' }, 'edit', bob);
  commit(dir, { 'a.js': src('a2') }, 'edit', ann);
  const city = await scanRepo(dir);
  const people = city.people.map(([t, n, f, ...who]) => [t, n, city.files[f]?.p ?? null, ...who]);
  // Ann is in authors (she built both); Bob and Cy built nothing, so they're named here. Bob's email gives
  // his login; Cy's doesn't, so there's a commit of theirs to ask GitHub by
  const cys = git(dir, ['rev-parse', 'HEAD~2']).trim().slice(0, 12);
  return [[JSON.stringify(people), JSON.stringify([[t0, 2, 'a.js', 0], [t1, 1, null, 'Cy', null, cys], [t2, 1, 'b.js', 'Bob', 'bob-h']])],
    [crowdOf(city).map(p => [p.name, p.login ?? '', p.name === 'Ann' ? '' : p.c ?? ''].join(' ')).join(), `Ann  ,Cy  ${cys},Bob bob-h `],
    [city.authors.join(), 'Ann']];
});

check('a pull request merged with a merge commit says whose login is probably whose', async () => {
  const dir = repo();
  const who = n => `${n} <${n.toLowerCase()}@example.com>`;
  commit(dir, { 'a.js': src('a') }, 'start', who('Ann'));
  let k = 0;
  // a pull request from `from`: a commit for each of `work` ([author, files]), merged as GitHub merges it
  const pull = (from, ...work) => {
    git(dir, ['checkout', '-q', '-b', `pull-${++k}`]);
    for (const [by, files] of work) commit(dir, files, 'work', who(by));
    git(dir, ['checkout', '-q', 'main']);
    clock += DAY;
    git(dir, ['merge', '-q', '--no-ff', '-m', `Merge pull request #${k} from ${from}/patch-${k}`, `pull-${k}`]);
  };
  pull('dee-h', ['Dee', { 'd.js': src('d') }], ['Dee', { 'd.js': src('d2') }]); // all hers (and she's a builder)
  pull('hal9', ['Hal', { 'a.js': src('a2') }]);                                  // all his (he built nothing)
  pull('eli-x', ['Eli', { 'a.js': src('a3') }], ['Ann', { 'a.js': src('a4') }]); // two people's work: nobody's login
  pull('acme', ['Fay', { 'a.js': src('a5') }]);                                  // one login for two people, neither
  pull('acme', ['Gus', { 'a.js': src('a6') }]);                                  // named so: an organisation's fork
  const city = await scanRepo(dir);
  const logins = Object.fromEntries(city.people.map(([, , , p, u]) => [typeof p === 'number' ? city.authors[p] : p, u ?? null]));
  // (test made the merges.) A likely login is only here: faces has what's known, to link to
  return [[JSON.stringify(logins), JSON.stringify({ Ann: null, Dee: 'dee-h', test: null, Hal: 'hal9', Eli: null, Fay: null, Gus: null })],
    [city.faces.some(f => f.u), false]];
});

check('GitHub, when asked, says whose account made a commit', async () => {
  const dir = repo();
  git(dir, ['remote', 'add', 'origin', 'https://github.com/acme/thing.git']);
  commit(dir, { 'a.js': src('a') }, 'start', 'Ann <ann@example.com>');
  commit(dir, { 'a.js': src('a2') }, 'edit', 'Bo <old@example.com>');
  commit(dir, { 'a.js': src('a3') }, 'edit', 'Bo <new@example.com>');
  commit(dir, { 'a.js': src('a4') }, 'edit', 'Cy <7+cy-hub@users.noreply.github.com>');
  commit(dir, { 'a.js': src('a5') }, 'edit', 'Di <di@example.com>');
  const logins = city => Object.fromEntries(city.people.map(([, , , p, u]) => [typeof p === 'number' ? city.authors[p] : p, u ?? null]));
  const heads = n => git(dir, ['log', '--format=%H', '--reverse']).trim().split('\n')[n];
  let about;
  // (GitHub knows Ann's address and Bo's old one, not his new one; nobody is asked about Cy, whose email says)
  const ask = async (at, hashes) => { about = [at, hashes.length]; return new Map([[heads(0), 'ann-hub'], [heads(1), 'bo-hub']].filter(([h]) => hashes.includes(h))); };
  const city = await scanRepo(dir, { ask }), plain = await scanRepo(dir);
  return [[JSON.stringify(about), JSON.stringify(['acme/thing', 4])],
    [JSON.stringify(logins(city)), JSON.stringify({ Ann: 'ann-hub', Bo: 'bo-hub', Cy: 'cy-hub', Di: null })],
    [city.faces.some(f => f.u), false], // (as a likely login: for a face in the crowd, not a link)
    [JSON.stringify(logins(plain)), JSON.stringify({ Ann: null, Bo: null, Cy: 'cy-hub', Di: null })]];
});

check('GitHub is asked about no more people than get an avatar', async () => {
  const dir = repo(), n = 650;
  git(dir, ['remote', 'add', 'origin', 'https://github.com/acme/thing.git']);
  // (650 people, a commit each; the last of them made a second one, so they're the busiest)
  let log = '';
  for (let i = 0; i <= n; i++) {
    const k = Math.min(i, n - 1), who = `P${k} <p${k}@example.com> ${clock += 60} +0000`;
    log += `commit refs/heads/main\nauthor ${who}\ncommitter ${who}\ndata 1\nx\nM 100644 inline a.js\ndata ${String(i).length}\n${i}\n`;
  }
  execFileSync('git', ['-C', dir, 'fast-import', '--quiet'], { input: log });
  git(dir, ['reset', '-q', '--hard']);
  let about;
  await scanRepo(dir, { ask: async (at, hashes) => { about = hashes; return new Map(); } });
  const names = git(dir, ['log', '--reverse', '--format=%H %aN']).trim().split('\n').map(l => l.split(' '));
  const asked = new Set(names.filter(([h]) => about.includes(h)).map(([, a]) => a));
  return [[asked.size, 600], [asked.has('P0'), true], [asked.has('P620'), false]];
});

check('GitHub failing part of the way keeps what it had said', async () => {
  const hashes = Array.from({ length: 250 }, (_, i) => i.toString(16).padStart(40, '0')), real = globalThis.fetch;
  const run = async second => {
    let calls = 0;
    globalThis.fetch = async (url, { body, signal }) => {
      if (++calls > 1) return second(signal);
      const n = JSON.parse(body).query.match(/c\d+:object/g).length;
      return Response.json({ data: { repository: Object.fromEntries(Array.from({ length: n }, (_, k) => [`c${k}`, { author: { user: { login: `u${k}` } } }])) } });
    };
    // (AbortSignal.timeout alone doesn't keep node running)
    const awake = setTimeout(() => {}, 5000);
    try { await githubLogins('token', 50)('acme/thing', hashes); return 'no error'; } catch (err) { return `${err.message}: ${err.said?.size} of them, ${calls} requests`; }
    finally { globalThis.fetch = real; clearTimeout(awake); }
  };
  return [[await run(() => new Response('', { status: 502 })), 'GitHub answered 502: 100 of them, 2 requests'],
    [await run(signal => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)))), 'GitHub took too long to answer: 100 of them, 2 requests']];
});

check('a person under two names is one of the crowd', async () => {
  const people = crowdOf({ start: 0, end: 100, authors: ['Ann Lee', 'Bo'], faces: [{ u: 'Ann-L' }, {}], people: [
    [10, 2, -1, 'ann-l'],           // her login, before she set her name
    [20, 5, 3, 0],                  // (her login, from her email)
    [30, 1, 4, 'Annie', 'ann-l'],   // and a likely one
    [40, 1, 5, 1], [50, 1, 6, 'bo'], // no login says these two are one
    [60, 9, 7, 'helper[bot]'],
  ] });
  return [[JSON.stringify(people.map(p => [p.name, p.login ?? null, p.t, p.n, p.f])),
    JSON.stringify([['Ann Lee', 'Ann-L', 10, 8, 3], ['Bo', null, 40, 1, 5], ['bo', null, 50, 1, 6]])]];
});

// (moves the clock to a day of a year, so the next commit is the day after)
const on = (y, m, d) => { clock = Date.UTC(y, m - 1, d) / 1000; };
check('a year in review: what went up and came down in it, who came, by UTC\'s calendar', async () => {
  const dir = repo(), ann = 'Ann <1+ann@users.noreply.github.com>', bob = 'Bob <bob@example.com>', saved = clock;
  try {
    on(2021, 3, 1);
    commit(dir, { 'a.js': src('a'), 'b.js': src('b'), 'old.js': src('old') }, 'start', ann);
    on(2021, 12, 30); commit(dir, { 'nye.js': src('nye') }, 'new year\'s eve', ann); // 31 December
    commit(dir, { 'c.js': src('c'), 'a.js': src('a2') }, 'new year\'s day', bob); // 1 January 2022
    on(2022, 5, 1);
    commit(dir, { 'old.js': null }, 'gone', bob);
    commit(dir, { 'c.js': src('c2'), 'package.json': '{}\n' }, 'more', 'robot[bot] <r@example.com>');
    git(dir, ['checkout', '-q', '-b', 'side']); commit(dir, { 'd.js': src('d') }, 'side', ann);
    git(dir, ['checkout', '-q', 'main']); merge(dir, 'side');
    for (const k of ['a3', 'a4', 'a5']) { on(2024, 5, 31); commit(dir, { 'a.js': src(k) }, 'later', ann); } // all on 1 June
    const city = await scanRepo(dir), first = yearOf(city, 2021), y = yearOf(city, 2022);
    const pages = v => pagesOf(yearOf(city, v), 'it').map(p => `${p.id}:${p.big ?? ''}`).join(' ');
    const pick = v => [v.commits, v.before, v.built, v.torn, v.worked, v.people, v.newcomers].join(' ');
    return [
      [yearsOf(city).join(' '), '2021 2022 2024'], [yearOf(city, 2023), null],
      [first.kind, 'founding'], [pick(first), '2 0 4 0 0 1 1'], [first.months.join(''), '001000000001'],
      // four commits and a merge, whose maker (test) came too; the bot isn't one of the people; deleting
      // old.js isn't work on it
      [pick(y), '4 4 3 1 1 3 2'], [y.months.join(''), '100030000000'],
      [y.busiest.path + y.busiest.commits, 'c.js2'], [yearOf(city, 2024).kind, 'quiet'],
      // its busiest day, and the pages it's told in: one with nothing to say is left out
      [JSON.stringify(yearOf(city, 2024).day), JSON.stringify({ t: Date.UTC(2024, 5, 1) / 1000, commits: 3 })],
      [pages(2022), 'opening:4 buildings top:c.js people:3 people verdict:'], [pages(2024), 'opening:6 buildings day:1 June top:a.js people:1 person verdict:'],
      [pages(2021), 'opening:an empty lot people:1 person verdict:'],
      // January looks back; a year with nothing in it gives the last one that had something
      [defaultYear(city, new Date(2025, 0, 5)), 2024], [defaultYear(city, new Date(2024, 0, 5)), 2022], [defaultYear(city, new Date(2030, 6, 1)), 2024], [defaultYear(city, new Date(2020, 6, 1)), 2021],
    ];
  } finally { clock = saved; }
});

check('what sets a year apart: when it was worked, what went together, and its own past', async () => {
  const dir = repo(), saved = clock, at = (y, m, d, h) => { clock = Date.UTC(y, m - 1, d - 1, h) / 1000; };
  try {
    let n = 0;
    const edit = (files, msg, by) => commit(dir, Object.fromEntries(files.map(f => [f, src(`${f}${++n}`)])), msg, by);
    at(2020, 3, 1, 12); edit(['a.js', 'b.js', 'c.js'], 'first light');
    at(2021, 3, 1, 12); edit(['c.js'], 'a small thing');
    // 2022: 32 days on end at 22:00 UTC, which is one in the morning where it's written, a.js and b.js together
    zone = '+0300';
    for (let d = 1; d <= 32; d++) { at(2022, 1, d, 22); edit(['a.js', 'b.js'], d === 1 ? 'happy new year' : d < 10 ? 'fix typo' : 'work (#12)'); }
    // a robot's day in the quiet after it breaks the quiet, but isn't a day of anyone's work
    at(2022, 5, 1, 22); edit(['c.js'], 'bump', 'robot[bot] <r@example.com>');
    at(2022, 12, 1, 12); edit(['c.js'], 'Revert "work"');
    // 2023: as late, by a clock that's nobody's
    zone = '+0000';
    for (let d = 1; d <= 40; d++) { at(2023, 1, d, 1); edit(['c.js'], 'work'); }
    const city = await scanRepo(dir), y = city.years[2022], v = yearOf(city, 2022), late = yearOf(city, 2023);
    return [
      [y.clock.join(' '), '32 9 33'], [y.run[1], 32], [y.gap[1], 213], [y.pair.join(' '), 'a.js b.js 32'], [y.words.join(' '), '8 1 8 32'], [y.said.join(' | '), 'happy new year | Revert "work"'],
      [city.years[2023].clock, undefined], [late.traits.some(t => t.id === 'night'), false],
      [[v.name, v.proof].join(': '), 'change one, get one free: a.js and b.js changed together 32 times'], [v.traits.map(t => t.id).join(' '), 'pair night'],
      // two pages of it at most, after the year's own and before the people
      [pagesOf(v, 'it').map(p => p.id).join(' '), 'opening top pair night people verdict'],
      // the long quiet comes right before the coming back to life, however odd each was (one winter, not two)
      ...[['awake', 'gap'], ['gap', 'awake']].map(two => [pagesOf({ ...v, traits: two.map(id => ({ id })) }, 'it').map(p => p.id).join(' '), 'opening top gap awake people verdict']),
      [pagesOf({ ...v, traits: ['night', 'gap'].map(id => ({ id })) }, 'it').map(p => p.id).join(' '), 'opening top night gap people verdict'],
      // a year with nothing unusual about it goes by its kind, in both languages, with nothing to prove
      [(y => [y.name, y.proof, y.zh.name, y.facts.length].join('|'))(yearOf(city, 2021)), 'barely touched||几乎没动|0'],
      [yearsOf(city).filter(y => !yearOf(city, y).name || !yearOf(city, y).zh.name).length, 0],
    ];
  } finally { clock = saved; zone = '+0000'; }
});

check('what sets a year apart: round the clock, by weekday, over New Year, in few words, moving house', async () => {
  const dir = repo(), world = repo(), saved = clock, at = (y, m, d, h) => { clock = Date.UTC(y, m - 1, d - 1, h) / 1000; };
  try {
    let n = 0;
    const edit = msg => commit(dir, { 'z.js': src(`z${++n}`) }, msg), old = Array.from({ length: 12 }, (_, i) => `lib/f${i}.js`);
    at(2020, 3, 1, 12); commit(dir, Object.fromEntries(old.map(f => [f, src(f)])), 'the beginning of it');
    zone = '-0800';
    // the first is still 31 December where it's written, and the last already 1 January by UTC: neither is this year's eve
    at(2021, 1, 1, 3); edit('one of last year');
    at(2021, 1, 1, 20); edit('up early'); at(2021, 1, 1, 21); edit('修复了一个问题');
    for (let w = 0; w < 50; w++) { at(2021, 1, 8 + 7 * w, 20); edit(w % 2 ? 'wip (#7)' : 'another long story'); } // Fridays
    // everything moves to another folder but one file, which only gets another name
    at(2021, 12, 30, 20); commit(dir, Object.fromEntries(old.flatMap((f, i) => [[f, null], [i ? f.replace('lib', 'src') : 'lib/g0.js', src(f)]])), 'tidy the house up');
    at(2021, 12, 31, 20); edit('last orders'); at(2021, 12, 31, 21); edit('the very last one');
    zone = '+0000';
    // and elsewhere, ten people, one after another, all round the clock
    for (let i = 0; i < 240; i++) { at(2022, 1, 2 + 2 * Math.floor(i / 5), (i * 7) % 24); commit(world, { [`w${i % 40}.js`]: src(`w${i}`) }, 'work on a thing', `P${i % 10} <p${i % 10}@example.com>`); }
    const city = await scanRepo(dir), far = await scanRepo(world), y = city.years[2021], v = yearOf(city, 2021), z = yearOf(far, 2022);
    return [
      [y.eve.join(' '), '2 2'], [y.week[5] >= 50, true], [y.words[3], 27], [y.moved, 11],
      // (and they're the ones that did: the file that only got another name isn't among them)
      [y.went.map(([dir, ...on]) => `${dir}: ${on.map(i => city.files[i].p).sort().join(' ')}`).join(', '), `lib: ${old.slice(1).map(f => f.replace('lib', 'src')).sort().join(' ')}`], [far.years[2022].went, undefined],
      [far.years[2022].round.join(' '), '24 60 240'], [far.years[2022].moved, undefined],
      [v.traits.map(t => t.id).join(' '), 'eve weekday'], [v.name, 'worked through New Year'],
      [z.traits[0].id, 'round'], [pagesOf(z, 'far').find(p => p.id === 'round').share, 0.25], // (as many lights on as the six quietest hours had of the work)
      [z.name, 'somebody is always up'], [z.by.join(' '), 'round'], [z.facts[0].share, 0.25], // (which the last page goes by)
    ];
  } finally { clock = saved; zone = '+0000'; }
});

check('a year played back goes quicker through its quiet months, but never rushes them', async () => {
  const DAY = 86400, from = Date.UTC(2023, 0, 1) / 1000, to = Date.UTC(2024, 0, 1) / 1000, day = d => from + d * DAY;
  const every = (a, b, k = 1) => Array.from({ length: Math.floor((b - a) / k) }, (_, i) => day(a + i * k) + 3600);
  const late = tempoOf({ from, to, times: every(240, 365), moves: every(240, 365).map(t => [t, 1]) }), even = tempoOf({ from, to, times: every(0, 365), moves: [] });
  const pace = (f, d) => f(day(d + 1)) - f(day(d)), each = Array.from({ length: 365 }, (_, d) => pace(late, d));
  return [
    [pace(late, 60).toFixed(2), '0.30'], [pace(late, 320).toFixed(2), '1.00'],
    // (nowhere quicker than that, nor slower than by the calendar, and no jump from one day to the next)
    [Math.min(...each) >= 0.299 && Math.max(...each) <= 1.001, true], [each.every((p, d) => !d || Math.abs(p - each[d - 1]) < 0.08), true],
    [pace(even, 180).toFixed(2), '1.00'], [even(day(-3)), -3], [(late(day(368)) - late(to)).toFixed(3), '3.000'],
    // a year with nothing at all in it still goes by
    [pace(tempoOf({ from, to, times: [], moves: [] }), 100).toFixed(2), '0.30'],
  ];
});

check('a file there before the commits read has no builder', async () => {
  const dir = repo();
  commit(dir, { 'old.js': src('o') }, 'start', 'Ann <ann@example.com>');
  commit(dir, { 'old.js': src('o2') }, 'edit', 'Bob <bob@example.com>');
  commit(dir, { 'new.js': src('n') }, 'add', 'Bob <bob@example.com>');
  const city = await scanRepo(dir, { maxCommits: 2 });
  return [[builder(city, 'old.js'), undefined], [builder(city, 'new.js'), 'Bob']];
});

let failed = 0;
try {
  for (const [name, fn] of cases) {
    const wrong = (await fn()).filter(([got, want]) => got !== want);
    if (!wrong.length) continue;
    failed++;
    console.log(`✗ ${name}`);
    for (const [got, want] of wrong) console.log(`    got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
} finally {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
}
if (failed) { console.log(`history: ${failed} of ${cases.length} cases failed`); process.exitCode = 1; }
else console.log(`history: all ${cases.length} cases pass`);
