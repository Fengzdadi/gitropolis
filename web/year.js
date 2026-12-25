// A repo's year in review: what happened to the city between one New Year and the next, what kind of
// year that makes it, and why. Worked out from the scan alone (no page, no clock but the one it's
// handed), so the tests can ask it too. Years are UTC's, as the scan counts them.
import { crowdOf } from './people.js';

const yearAt = t => new Date(t * 1000).getUTCFullYear();
const startOf = y => Date.UTC(y, 0, 1) / 1000;
const many = (n, one, more = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : more}`;
const pct = x => `${Math.max(1, Math.round(x * 100))}%`;

// the years there's something to say about, oldest first (none for a city scanned before years were counted)
export const yearsOf = data => Object.keys(data.years || {}).map(Number).filter(y => data.years[y].n > 0).sort((a, b) => a - b);

// the year someone asking now means: this one, or in January and February the one just over
export const yearNow = (now = new Date()) => now.getFullYear() - (now.getMonth() < 2 ? 1 : 0);
// (a repo that had no commits then gets the last year before it that had some)
export function defaultYear(data, now = new Date()) {
  const y = yearNow(now), all = yearsOf(data);
  return all.filter(x => x <= y).at(-1) ?? all[0] ?? null;
}

// Buildings are counted as the city counts them: a file standing or since deleted, from the day it was
// added. (Their sizes are today's: how long a file was back then isn't known, so nothing here says so.)
export function yearOf(data, year) {
  const y = data.years?.[year];
  if (!y?.n) return null;
  const from = startOf(year), to = startOf(year + 1), within = t => t >= from && t < to;
  const all = [...data.files, ...(data.gone || [])];
  const before = all.filter(f => f.born < from && !(f.died < from)).length;
  const built = all.filter(f => within(f.born)).length, torn = all.filter(f => within(f.died)).length;
  const here = new Set(y.w), folk = crowdOf(data).filter(p => p.ids.some(i => here.has(i)));
  const began = Math.min(data.firstCommit || Infinity, data.people?.[0]?.[0] ?? Infinity, data.start), founded = yearAt(began) === year;
  const v = {
    year, commits: y.n, months: y.m, part: !!y.part,
    people: folk.length, folk,
    // (in a history read only in part, someone's first commit read needn't be their first)
    newcomers: data.truncated ? null : folk.filter(p => within(p.t)).length,
    // (of those there as it began, how many still stand)
    before, left: data.files.filter(f => f.born < from).length, built, torn, worked: y.o, founded, standing: before + built - torn,
    busiest: y.top ? { path: y.top[0], commits: y.top[1] } : null,
    // (the deleted file it was, when it's that, went when: within the year, or since)
    fell: y.top && !data.files.some(f => f.p === y.top[0]) ? (data.gone || []).findLast(f => f.p === y.top[0])?.died ?? null : null,
    day: y.day ? { t: y.day[0], commits: y.day[1] } : null,
    began, from, to, days: Math.max(1, (Math.min(to, data.end) - Math.max(from, began)) / 86400),
  };
  const told = { ...v, ...verdict(v) }, traits = traitsOf(told, y, data);
  // (what sets it apart gives the year its name; what kind of year it was comes under it)
  const facts = traits.filter(t => t.name).map(({ id, name, proof, zh }) => ({ id, name, proof, zh }));
  return called({ ...told, traits: traits.filter(t => t.big).slice(0, 2), facts });
}

// The year with its name on. given: one written for it on the hosted site ({ en, zh, because: which of
// its facts }); without one it goes by its most unusual fact. The proof under a name is always made here,
// from the counts, whoever thought of the name. A given name none of whose facts holds isn't used.
export function called(v, given = null) {
  const why = given ? given.because.map(id => v.facts.find(f => f.id === id)).filter(Boolean).slice(0, 2) : v.facts.slice(0, 1);
  const { name, proof, ...rest } = v;
  if (!why.length && !(given && given.because.includes('kind'))) {
    if (given) return called(v);
    const [en, zh] = plainName(v);
    return { ...rest, name: en, proof: '', zh: { ...v.zh, name: zh, proof: '' } };
  }
  return { ...rest, name: given ? given.en : why[0].name, proof: why.map(f => f.proof).join(' · '),
    zh: { ...v.zh, name: given ? given.zh : why[0].zh.name, proof: why.map(f => f.zh.proof).join(' · ') } };
}
// A year with nothing unusual about it (most of them) is still called something: it goes by its kind,
// and by how much of that it was. The title and the numbers under it are the reason, so there's no proof.
function plainName({ kind, commits, before, built, torn, worked }) {
  const old = Math.max(1, before);
  switch (kind) {
    case 'founding': return ['the newest town on the map', '地图上的新小镇'];
    case 'rebuilding': return ['the town that started over', '推倒重来的小镇'];
    case 'demolition': return ['the town that made some room', '腾出地方的小镇'];
    case 'boom': return built >= old ? ['the town that outgrew its map', '地图装不下的小镇'] : ['the town that kept growing', '越长越大的小镇'];
    case 'building': return built / old >= 0.15 ? ['the town under the cranes', '塔吊下的小镇'] : ['the town with room for more', '还在添新楼的小镇'];
    case 'renovation': return worked / old >= 0.55 ? ['the town in fresh paint', '刷了新漆的小镇'] : ['the town with its sleeves rolled up', '卷起袖子的小镇'];
    case 'quiet': return commits <= 3 ? ['the town that left a light on', '还留着灯的小镇'] : ['the town at a stroll', '慢悠悠的小镇'];
    default: return built + torn ? ['the town that kept the lights on', '灯一直亮着的小镇'] : ['the town that stayed just as it was', '还是老样子的小镇'];
  }
}
// what it's called and why, in English or Chinese: { name, proof, title, reason }
export const wordsOf = (v, lang) => lang === 'zh' ? v.zh : v;
// the year in a line, to print or to post with its card
export function inShort(v, lang) {
  const { name, proof, title, reason } = wordsOf(v, lang);
  if (lang === 'zh') return name ? `${name}${proof && `（${proof}）`}。${title}：${reason}` : `${title}：${reason}`;
  return name ? `${name}${proof && ` (${proof})`}. ${title[0].toUpperCase()}${title.slice(1)}: ${reason}` : `${title}: ${reason}`;
}

// What this repo's year had that most don't, the most unusual first. Each: how unusual (1: worth a
// mention; under that it's left out), the page it's told on (kicker, big, lines, and what to light: files, a person's
// buildings (who), those worked on in a span; none when another page has it already), and the name it gives the town, with the number that earns it. All of them are counts
// from the scan (its habitsOf); a year read in part has no first commit, and one too short has no habits.
function traitsOf(v, y, data) {
  const all = [], n = x => x.toLocaleString('en'), add = (score, id, page, name, proof, [zhName, zhProof]) => { if (score >= 1) all.push({ id, score, ...page, name, proof, zh: { name: zhName, proof: zhProof } }); };
  const [night = 0, weekend = 0, known = 0] = y.clock ?? [], sure = known >= 30 && known >= v.commits * 0.8;
  if (sure && night / known >= 0.2) add(night / known / 0.2, 'night', { share: night / known, kicker: 'after midnight', big: pct(night / known), lines: ['of the commits came between midnight and six,', "by the builders' own clocks."] },
    night / known >= 0.4 ? 'the night shift' : 'the town that stays up late', `${pct(night / known)} of commits came after midnight`, [night / known >= 0.4 ? '夜班工地' : '爱熬夜的小镇', `${pct(night / known)} 的提交在半夜`]);
  if (sure) add(weekend / known / 0.4, 'weekend', { kicker: 'weekend work', big: pct(weekend / known), lines: ['of the commits were made on a Saturday or a Sunday.'] }, 'the weekend town', `${pct(weekend / known)} of commits came at the weekend`, ['周末小镇', `${pct(weekend / known)} 的提交在周末`]);
  if (y.run) { const [t, d] = y.run; add(d / 21, 'run', { kicker: 'without a day off', big: `${d} days`, lines: ['in a row with a commit.', `${dayOf(t)} to ${dayOf(t + (d - 1) * 86400)}.`], span: [t, t + d * 86400] },
    d >= 100 ? 'the city that never sleeps' : d >= 30 ? 'the town that never stopped' : 'the town on a roll', `${d} days in a row with a commit`, [d >= 100 ? '从不停工的城市' : d >= 30 ? '停不下来的小镇' : '越干越起劲的小镇', `连续 ${d} 天有提交`]); }
  if (y.gap && v.commits >= 6) { const [t, d] = y.gap; add(d / 45, 'gap', { kicker: 'the long quiet', big: `${d} days`, lines: ['without a single commit.', `Then, on ${dayOf(t + d * 86400)}, somebody came back.`] },
    d >= 90 ? 'the town that fell asleep' : 'the town that took a break', `${d} days went by without a commit`, [d >= 90 ? '睡着了的小镇' : '歇了一阵的小镇', `整整 ${d} 天没有一次提交`]); }
  if (y.pair?.[2] >= 8) { const [a, b, k] = y.pair; add(Math.max(k / v.commits / 0.15, k / 60), 'pair', { kicker: 'inseparable', big: `${n(k)} times`, lines: [`${fileName(a)} and ${fileName(b)} changed together.`, 'Where one goes, the other follows.'], files: [a, b] },
    'the town of inseparables', `${fileName(a)} and ${fileName(b)} changed together ${n(k)} times`, ['形影不离的小镇', `${fileName(a)} 和 ${fileName(b)} 一起改了 ${n(k)} 次`]); }
  const once = v.folk.filter(p => p.n === 1).length;
  if (v.people >= 10 && !data.truncated) add(once / v.people / 0.75, 'once', { kicker: 'just passing through', big: `${n(once)} people`, lines: [v.to > data.end ? 'have made one commit so far.' : 'made one commit, and only ever that one.', `That's ${pct(once / v.people)} of everyone who came.`] },
    'the town of passers-by', `${n(once)} of its ${n(v.people)} people made one commit and moved on`, ['过客之城', `${n(v.people)} 人里有 ${n(once)} 人只提交过一次`]);
  if (y.by && v.people >= 4) { const [who, k] = y.by; add(k / v.commits / 0.7, 'solo', { kicker: 'one pair of hands', big: pct(k / v.commits), lines: [`of the commits were one person's work,`, `in a town of ${n(v.people)}.`], who },
    'the one-builder town', `one person made ${pct(k / v.commits)} of the commits`, ['一个人撑起的小镇', `一个人完成了 ${pct(k / v.commits)} 的提交`]); }
  const [fixes = 0, undone = 0, typos = 0, terse = 0] = y.words ?? [];
  if (typos >= 8) add(Math.max(typos / v.commits / 0.06, typos / 40), 'typo', { kicker: 'spelling matters', big: `${n(typos)} typos`, lines: ['had a commit of their own to fix them.'] }, 'the town of careful spellers', `${n(typos)} commits to fix a typo`, ['字斟句酌的小镇', `${n(typos)} 次提交专门改错别字`]);
  if (undone >= 4) add(Math.max(undone / v.commits / 0.03, undone / 30), 'undone', { kicker: 'on second thoughts', big: `${n(undone)} times`, lines: ['somebody took a commit back.'] }, 'the town of second thoughts', `${n(undone)} commits were taken back`, ['爱反悔的小镇', `${n(undone)} 次提交被撤回`]);
  if (v.commits >= 20) add(fixes / v.commits / 0.4, 'fixes', { kicker: 'under repair', big: pct(fixes / v.commits), lines: ['of the commits say they fix something.', "Mind the ladders."] }, 'the town of menders', `${pct(fixes / v.commits)} of commits say they fix something`, ['修修补补的小镇', `${pct(fixes / v.commits)} 的提交在修东西`]);
  if (v.commits >= 20) add(terse / v.commits / 0.4, 'terse', { kicker: 'few words', big: pct(terse / v.commits), lines: ['of the commits were described in a word or two.'] }, 'the town of few words', `${pct(terse / v.commits)} of commits said it in a word or two`, ['惜字如金的小镇', `${pct(terse / v.commits)} 的提交说明只有一两个词`]);
  // (all round the clock takes people all round the world: one with a script, or no sleep, isn't it)
  const [hours = 0, hush = 0, timed = 0] = y.round ?? [];
  if (hours === 24 && timed >= 200 && v.people >= 10) add(hush / timed / 0.12, 'round', { share: hush / timed, kicker: 'round the clock', big: '24 hours', lines: ['Not one of them without a commit.', `Even the six quietest had ${pct(hush / timed)} of the work.`] }, 'the town where the sun never sets', 'commits in every hour of the day', ['日不落之城', '一天 24 小时，每个钟点都有提交']);
  if (sure && y.week) { const top = Math.max(...y.week), d = y.week.indexOf(top), day = DAYS[d];
    if (d % 6) add(top / known / 0.3, 'weekday', { kicker: `every ${day}`, big: pct(top / known), lines: [`of the commits were made on a ${day}.`] }, d === 5 ? 'the town that shipped on Fridays' : `the ${day} town`, `${pct(top / known)} of commits came on a ${day}`, [d === 5 ? '周五交活的小镇' : `周${'日一二三四五六'[d]}小镇`, `${pct(top / known)} 的提交在周${'日一二三四五六'[d]}`]); }
  if (y.eve?.[0] && y.eve[1] && y.eve[0] + y.eve[1] >= 4) { const k = y.eve[0] + y.eve[1]; add(k / v.commits * 365 / 2 / 1.2, 'eve', { kicker: 'no holiday', big: many(k, 'commit'), lines: ["on New Year's Day and New Year's Eve.", 'Somebody was at work on both.'] }, 'the town that worked through New Year', `${many(k, 'commit')} on New Year's Day and New Year's Eve`, ['跨年也不歇的小镇', `元旦和跨年夜共有 ${n(k)} 次提交`]); }
  if (y.moved >= 10) add(y.moved / v.before / 0.4, 'moved', { kicker: 'moving day', big: many(y.moved, 'file'), lines: ['were given a new address.', `That's ${pct(y.moved / v.before)} of the city there was.`] }, 'the town that moved house', `${n(y.moved)} of ${n(v.before)} files went to another folder`, ['搬了家的小镇', `${n(v.before)} 个文件里有 ${n(y.moved)} 个换了文件夹`]);
  // next to its own other years (when all of them were read)
  const past = data.truncated ? [] : yearsOf(data).filter(x => x < v.year), best = past.reduce((m, x) => data.years[x].n > (data.years[m]?.n ?? 0) ? x : m, 0);
  const before = data.years[v.year - 1]?.n ?? 0;
  if (past.length >= 2 && v.commits >= 30 && before <= 60 && v.commits >= before * 3) add(Math.min(4, v.commits / Math.max(1, before) / 2), 'awake', { kicker: 'back to life', big: many(v.commits, 'commit'), lines: [before ? `after only ${n(before)} the year before.` : 'after a year without a single one.'] },
    'the town that woke up', `${many(v.commits, 'commit')}, after ${before ? `only ${n(before)}` : 'none'} the year before`, ['醒过来的小镇', `${n(v.commits)} 次提交，前一年${before ? `只有 ${n(before)} 次` : '一次也没有'}`]);
  else if (past.length >= 2 && v.commits >= 30 && v.commits > data.years[best].n) add(1.5 * v.commits / data.years[best].n, 'record', { kicker: 'a new record', big: many(v.commits, 'commit'), lines: ['More than in any year before.', `The one to beat was ${best}, with ${n(data.years[best].n)}.`] },
    'the town at its busiest', `more commits than in any year before`, ['忙到破纪录的小镇', '提交比以往任何一年都多']);
  // (these two have pages of their own)
  if (v.busiest && v.commits >= 20) add(v.busiest.commits / v.commits / 0.35, 'file', null, `the town that ${fileName(v.busiest.path)} built`, `${n(v.busiest.commits)} of its ${n(v.commits)} commits touched ${fileName(v.busiest.path)}`, [`${fileName(v.busiest.path)} 撑起的小镇`, `${n(v.commits)} 次提交里有 ${n(v.busiest.commits)} 次动了 ${fileName(v.busiest.path)}`]);
  const most = Math.max(...v.months), month = v.months.indexOf(most);
  if (v.commits >= 20) add(most / v.commits / 0.5, 'month', null, `the town that lived for ${MONTHS[month]}`, `${pct(most / v.commits)} of the year's commits came in ${MONTHS[month]}`, [`为 ${month + 1} 月而活的小镇`, `全年 ${pct(most / v.commits)} 的提交都在 ${month + 1} 月`]);
  all.sort((a, b) => b.score - a.score);
  // and how it began and ended, in its own words, when there's room for it
  const [first, last] = (y.said ?? []).map(s => s.replace(/\s*\(#\d+\)$/, ''));
  const quote = [first, last].findIndex(s => s && s.length <= 28);
  if (quote >= 0 && first !== last && !v.part && v.commits >= 5) all.push({ id: 'said', score: 0, kicker: quote ? 'last words' : 'first words', big: `“${[first, last][quote]}”`,
    lines: [`was the year's ${quote ? `last commit${v.to > data.end ? ' so far' : ''}` : 'first commit'}.`, `The ${quote ? 'first' : `last${v.to > data.end ? ' so far' : ''}`}: “${clip([last, first][quote], 60)}”`] });
  return all;
}
const clip = (s, n) => s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`;

// what kind of year it was, and the numbers that say so: the first of these that fits
function verdict({ commits, before, built, torn, worked, founded, standing }) {
  const n = x => x.toLocaleString('en'), old = Math.max(1, before), up = built / old, down = torn / old, redone = worked / old;
  if (founded) return { kind: 'founding', title: 'the founding year', reason: `from an empty lot to ${many(standing, 'building')}`, zh: { title: '建城之年', reason: `从一片空地到 ${n(standing)} 栋楼` } };
  if (built >= 5 && torn >= 5 && up >= 0.25 && down >= 0.25) return { kind: 'rebuilding', title: 'a year of rebuilding', reason: `${many(torn, 'building')} came down and ${built.toLocaleString('en')} went up`, zh: { title: '重建之年', reason: `拆了 ${n(torn)} 栋，盖了 ${n(built)} 栋` } };
  if (torn >= 5 && down >= 0.1 && torn >= built * 1.5) return { kind: 'demolition', title: 'a year of clearing out', reason: `${many(torn, 'building')} came down, ${built ? `only ${built.toLocaleString('en')}` : 'none'} went up`, zh: { title: '清理之年', reason: `拆了 ${n(torn)} 栋，${built ? `只盖了 ${n(built)} 栋` : '一栋也没盖'}` } };
  if (built >= 5 && up >= 0.25) return { kind: 'boom', title: 'a boom year', reason: `${many(built, 'new building')} in a city of ${before.toLocaleString('en')}`, zh: { title: '繁荣之年', reason: `原有 ${n(before)} 栋，新盖了 ${n(built)} 栋` } };
  if (commits <= 12) return { kind: 'quiet', title: 'a quiet year', reason: `only ${many(commits, 'commit')}`, zh: { title: '安静之年', reason: `只有 ${n(commits)} 次提交` } };
  if (built >= 5 && up >= 0.08 && built > torn) return { kind: 'building', title: 'a year of building', reason: `${many(built, 'new building')} in a city of ${before.toLocaleString('en')}`, zh: { title: '建设之年', reason: `原有 ${n(before)} 栋，新盖了 ${n(built)} 栋` } };
  if (worked >= 5 && redone >= 0.3) return { kind: 'renovation', title: 'a year of renovation', reason: `work on ${pct(redone)} of the buildings already there`, zh: { title: '翻新之年', reason: `翻修了 ${pct(redone)} 的老楼` } };
  return { kind: 'steady', title: 'a steady year', reason: worked ? `work on ${worked.toLocaleString('en')} of the ${many(before, 'building')} already there` : `${many(commits, 'commit')}, and the city kept its shape`,
    zh: { title: '平稳之年', reason: worked ? `${n(before)} 栋老楼里翻修了 ${n(worked)} 栋` : `${n(commits)} 次提交，城市没变样` } };
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayOf = t => { const d = new Date(t * 1000); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
// a file by its own name, with its folder when the name alone says nothing (index.js, mod.rs, tests.py)
export function fileName(path) {
  const parts = path.split('/');
  return parts.slice(/^(index|main|mod|lib|init|__init__|readme|page|route|setup|tests?|utils?|types)\./i.test(parts.at(-1)) ? -2 : -1).join('/');
}

// The year told a page at a time, each with one thing to say, and what kind of year it was kept for the
// last. A page with nothing to say is left out: a year of three commits has no busiest day. What's a
// number is so; what isn't is only a manner of speaking.
// They're in the order things happened, so the telling runs through the year once: the building worked on
// most is looked at when the year is over (or, if it came down before the busiest day, before that).
// v: yearOf's. A page: { id, kicker, big, lines }, and the last, { id: 'verdict' }, is the year's card.
export function pagesOf(v, repo) {
  const pages = [], n = x => x.toLocaleString('en');
  pages.push({ id: 'opening', kicker: `1 January ${v.year}`,
    ...(v.before ? { big: many(v.before, 'building'), lines: [`This was ${repo} as the year began.`, v.left < v.before * 0.7 ? `${v.left ? `Only ${n(v.left)}` : 'None'} of them still stand${v.left === 1 ? 's' : ''} today.` : v.kind === 'quiet' ? 'Not a lot was about to happen.' : 'Then the builders came back.'] }
      : { big: 'an empty lot', lines: v.founded ? ['Nothing here but bare ground.', `On ${dayOf(v.began)}, somebody broke ground.`] : ['Nothing was standing here.'] }) });
  if (v.busiest?.commits >= 2) {
    const c = v.busiest.commits;
    pages.push({ id: 'top', kicker: 'building of the year', big: fileName(v.busiest.path), lines: [`Worked on in ${many(c, 'commit')}.`,
      v.fell ? (v.fell < v.to ? 'And then it was torn down.' : 'It has since been torn down.')
        : c > 53 ? 'More than one a week. The scaffolding never came down.'
        : c >= 12 ? "The neighbours have stopped asking when it'll be finished."
        : c >= 4 ? 'The builders kept coming back for one more thing.'
        : 'A light touch, and still the talk of the town.'] });
  }
  if (v.day?.commits >= 3) {
    const share = v.day.commits / v.commits, times = Math.round(v.day.commits / (v.commits / v.days)), wd = new Date(v.day.t * 1000).getUTCDay();
    pages.push({ id: 'day', kicker: 'the busiest day', big: dayOf(v.day.t), lines: [`${n(v.day.commits)} commits, all in one day.`,
      ...(share >= 0.1 && share < 1 ? [`That's ${pct(share)} of the whole year.`] : times >= 2 && share < 1 ? [`${n(times)} times an ordinary day.`] : []),
      ...(wd === 0 || wd === 6 ? [`On a ${wd ? 'Saturday' : 'Sunday'}, too.`] : [])] });
  }
  // (which of the two came first: see above)
  const top = pages.findIndex(p => p.id === 'top'), day = pages.findIndex(p => p.id === 'day');
  if (top > 0 && day > 0 && !(v.fell && v.fell < v.day.t)) pages.push(...pages.splice(top, 1));
  // what this town's year had that others' don't
  // (the long quiet before the coming back to life, whichever is the odder: it's one winter, that snows
  // the city in on the first and thaws on the second)
  const winter = p => p.id === 'gap' ? 0 : p.id === 'awake' ? 1 : null;
  const traits = v.traits.every(p => winter(p) !== null) ? [...v.traits].sort((a, b) => winter(a) - winter(b)) : v.traits;
  for (const { score, name, proof, zh, ...page } of traits) pages.push(page);
  if (v.people) {
    const one = v.people === 1, all = v.newcomers === v.people;
    pages.push({ id: 'people', kicker: 'the crew', big: one ? '1 person' : `${n(v.people)} people`, lines: [
      one ? 'One pair of hands did all of it.' : 'Everyone who made a commit.',
      ...(v.newcomers === null ? [] : v.founded ? (one ? [] : ['Founders, every one of them.'])
        : one ? (all ? ['And new in town.'] : []) : v.newcomers ? [all ? 'Every one of them new in town.' : `${n(v.newcomers)} of them new in town.`] : ['Not a new face among them.'])] });
  }
  pages.push({ id: 'verdict' });
  return pages;
}
