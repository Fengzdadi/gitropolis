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
export function yearOf(data, year, crowd = crowdOf(data)) {
  const y = data.years?.[year];
  if (!y?.n) return null;
  const from = startOf(year), to = startOf(year + 1), within = t => t >= from && t < to;
  const all = [...data.files, ...(data.gone || [])];
  const before = all.filter(f => f.born < from && !(f.died < from)).length;
  const built = all.filter(f => within(f.born)).length, torn = all.filter(f => within(f.died)).length;
  const here = new Set(y.w), folk = crowd.filter(p => p.ids.some(i => here.has(i)));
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
    // (since: when that file was added, when every commit was read)
    since: y.top && !data.truncated ? all.find(f => f.p === y.top[0])?.born ?? null : null,
    day: y.day ? { t: y.day[0], commits: y.day[1] } : null,
    going: to > data.end, began, from, to, days: Math.max(1, (Math.min(to, data.end) - Math.max(from, began)) / 86400),
  };
  const told = { ...v, ...verdict(v) }, traits = traitsOf(told, y, data);
  // (what sets it apart gives the year its name; what kind of year it was comes under it)
  const facts = traits.filter(t => t.name).map(({ id, name, proof, zh, share, days }) => ({ id, name, proof, share, days, zh: { name: zh.name, proof: zh.proof } })); // (share, days: for the city to act it out, see main.js's lastView)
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
    return { ...rest, by: [], name: en, proof: '', zh: { ...v.zh, name: zh, proof: '' } };
  }
  return { ...rest, by: why.map(f => f.id), name: given ? given.en : why[0].name, proof: why.map(f => f.proof).join(' · '),
    zh: { ...v.zh, name: given ? given.zh : why[0].zh.name, proof: why.map(f => f.zh.proof).join(' · ') } };
}
// A year with nothing unusual about it (most of them) is still called something: it goes by its kind,
// and by how much of that it was. The title and the numbers under it are the reason, so there's no proof.
// (Names are what someone would say of it out loud, each its own way: not another "the town that ...")
function plainName({ kind, commits, before, built, torn, worked }) {
  const old = Math.max(1, before);
  switch (kind) {
    case 'founding': return ['just broke ground', '刚开工'];
    case 'rebuilding': return ['torn down, built again', '拆了重盖'];
    case 'demolition': return ['more down than up', '拆的比盖的多'];
    case 'boom': return built >= old ? ['off the edge of the map', '地图不够用了'] : ['growing fast', '越盖越多'];
    case 'building': return built / old >= 0.15 ? ['cranes everywhere', '到处是塔吊'] : ['a few more doors', '又添了几栋'];
    case 'renovation': return worked / old >= 0.55 ? ['more than half redone', '翻新了大半'] : ['old buildings, new paint', '旧楼新漆'];
    case 'quiet': return commits <= 3 ? ['barely touched', '几乎没动'] : ['no rush', '不着急'];
    default: return built + torn ? ['business as usual', '照常开工'] : ['same buildings as before', '还是那些楼'];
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
// mention; under that it's left out), the page it's told on (kicker, big, lines, days: the stretch of the year it's about, marked on a calendar, and what to light: files, a person's
// buildings (who), those worked on in a span; none when another page has it already), and the name it gives the town, with the number that earns it.
// And all of that in Chinese: name, proof, kicker, big (null: the same) and the lines. All of them are counts
// from the scan (its habitsOf); a year read in part has no first commit, and one too short has no habits.
function traitsOf(v, y, data) {
  const all = [], n = x => x.toLocaleString('en'), add = (score, id, page, name, proof, [zhName, zhProof, kicker, big, ...lines]) => { if (score >= 1) all.push({ id, score, ...page, name, proof, zh: { name: zhName, proof: zhProof, ...(kicker && { kicker, big: big ?? page.big, lines }) } }); };
  const [night = 0, weekend = 0, known = 0] = y.clock ?? [], sure = known >= 30 && known >= v.commits * 0.8;
  if (sure && night / known >= 0.2) add(night / known / 0.2, 'night', { share: night / known, kicker: 'after midnight', big: pct(night / known), lines: ['of the commits came between midnight and six,', "by the builders' own clocks."] },
    night / known >= 0.4 ? 'the night shift' : 'up past midnight', `${pct(night / known)} of commits came after midnight`, [night / known >= 0.4 ? '夜班工地' : '半夜还在改', `${pct(night / known)} 的提交在半夜`, '后半夜', null, '的提交在凌晨 0 点到 6 点之间，', '按每个人当地的时间算。']);
  if (sure) add(weekend / known / 0.4, 'weekend', { kicker: 'weekends', big: pct(weekend / known), lines: ['of the commits were made on a Saturday or a Sunday.'] }, 'open on weekends', `${pct(weekend / known)} of commits came at the weekend`, ['周末照常营业', `${pct(weekend / known)} 的提交在周末`, '周末', null, '的提交是在周六、周日做的。']);
  if (y.run) { const [t, d] = y.run; add(d / 21, 'run', { kicker: 'the longest streak', big: `${d} days`, lines: ['in a row with a commit,', `${dayOf(t)} to ${dayOf(t + (d - 1) * 86400)}.`], span: [t, t + d * 86400], days: [t, t + d * 86400] },
    d >= 100 ? 'a hundred days straight' : d >= 30 ? 'a month without a miss' : 'three weeks straight', `${d} days in a row with a commit`, [d >= 100 ? '百日连更' : d >= 30 ? '一个月没断更' : '三周没断更', `连续 ${d} 天有提交`, '最长的连更', `${d} 天`, '每天都有提交，', `从 ${dayOf(t, 'zh')}到 ${dayOf(t + (d - 1) * 86400, 'zh')}。`]); }
  if (y.gap && v.commits >= 6) { const [t, d] = y.gap; add(d / 45, 'gap', { kicker: 'the longest gap', big: `${d} days`, lines: [`No commits after ${dayOf(t - 86400)}.`, `The next one came on ${dayOf(t + d * 86400)}.`], days: [t, t + d * 86400] },
    d >= 90 ? 'closed for the season' : 'back after a break', `${d} days went by without a commit`, [d >= 90 ? '停工一季' : '停工又复工', `有 ${d} 天没人提交`, '最长的空档', `${d} 天`, `${dayOf(t - 86400, 'zh')}之后没有提交，`, `下一次是 ${dayOf(t + d * 86400, 'zh')}。`]); }
  if (y.pair?.[2] >= 8) { const [a, b, k] = y.pair; add(Math.max(k / v.commits / 0.15, k / 60), 'pair', { kicker: 'changed together', big: `${n(k)} times`, lines: [`${fileName(a)} and ${fileName(b)}, in the same commit.`], files: [a, b] },
    'change one, get one free', `${fileName(a)} and ${fileName(b)} changed together ${n(k)} times`, ['改一送一', `${fileName(a)} 和 ${fileName(b)} 一起改了 ${n(k)} 次`, '总是一起改', `${n(k)} 次`, `${fileName(a)} 和 ${fileName(b)} 出现在同一次提交里。`]); }
  const once = v.folk.filter(p => p.n === 1).length;
  if (v.people >= 10 && !data.truncated) add(once / v.people / 0.75, 'once', { kicker: v.to > data.end ? 'one commit so far' : 'one commit each', big: `${n(once)} people`, lines: [`out of the ${n(v.people)} who came that year.`] },
    'one and done', `${n(once)} of its ${n(v.people)} people have made a single commit`, ['提完就走', `${n(v.people)} 人里有 ${n(once)} 人只提交过一次`, v.to > data.end ? '到现在只提交过一次' : '只提交过一次', `${n(once)} 人`, `这一年一共来了 ${n(v.people)} 人。`]);
  if (y.by && v.people >= 4) { const [who, k] = y.by; add(k / v.commits / 0.7, 'solo', { kicker: 'one person', big: pct(k / v.commits), lines: [`of the commits: ${n(k)} of ${n(v.commits)}.`, `${n(v.people - 1)} others made at least one.`], who },
    'a one-person show', `one person made ${pct(k / v.commits)} of the commits`, ['一个人的工地', `一个人完成了 ${pct(k / v.commits)} 的提交`, '同一个人', null, `的提交，${n(v.commits)} 次里的 ${n(k)} 次。`, `另外还有 ${n(v.people - 1)} 人提交过。`]); }
  const [fixes = 0, undone = 0, typos = 0, terse = 0] = y.words ?? [];
  if (typos >= 8) add(Math.max(typos / v.commits / 0.06, typos / 40), 'typo', { kicker: 'typos', big: `${n(typos)} commits`, lines: ['were made to fix a typo.'] }, 'the spelling police', `${n(typos)} commits to fix a typo`, ['专抓错别字', `${n(typos)} 次提交专门改错别字`, '错别字', `${n(typos)} 次提交`, '是来改错别字的。']);
  if (undone >= 4) add(Math.max(undone / v.commits / 0.03, undone / 30), 'undone', { kicker: 'taken back', big: `${n(undone)} commits`, lines: ['undid an earlier one.'] }, 'undo, undo, undo', `${n(undone)} commits undid an earlier one`, ['撤回又撤回', `${n(undone)} 次提交是在撤回之前的改动`, '撤回', `${n(undone)} 次提交`, '是在撤回之前的改动。']);
  if (v.commits >= 20) add(fixes / v.commits / 0.4, 'fixes', { kicker: 'fixes', big: pct(fixes / v.commits), lines: ['of the commits say they fix something.'] }, 'under repair', `${pct(fixes / v.commits)} of commits say they fix something`, ['修修补补', `${pct(fixes / v.commits)} 的提交在修东西`, '修复', null, '的提交说明写着在修东西。']);
  if (v.commits >= 20) add(terse / v.commits / 0.4, 'terse', { kicker: 'commit messages', big: pct(terse / v.commits), lines: ['are a word or two long.'] }, 'enough said', `${pct(terse / v.commits)} of commits said it in a word or two`, ['长话短说', `${pct(terse / v.commits)} 的提交说明只有一两个词`, '提交说明', null, '只有一两个词。']);
  // (all round the clock takes people all round the world: one with a script, or no sleep, isn't it)
  const [hours = 0, hush = 0, timed = 0] = y.round ?? [];
  if (hours === 24 && timed >= 200 && v.people >= 10) add(hush / timed / 0.12, 'round', { share: hush / timed, kicker: 'round the clock', big: '24 hours', lines: ['There were commits in every one of them.', `The six quietest had ${pct(hush / timed)} of the year's.`] }, 'somebody is always up', 'commits in every hour of the day', ['总有人醒着', '一天 24 小时，每个钟点都有提交', '一天之内', '24 小时', '每个钟点都有提交。', `最少的六个小时也占了 ${pct(hush / timed)}。`]);
  if (sure && y.week) { const top = Math.max(...y.week), d = y.week.indexOf(top), day = DAYS[d], zhDay = `周${WEEK[d]}`;
    if (d % 6) add(top / known / 0.3, 'weekday', { kicker: `${day}s`, big: pct(top / known), lines: [`of the commits were made on a ${day}.`] }, d === 5 ? 'pushed on a Friday' : `see you ${day}`, `${pct(top / known)} of commits came on a ${day}`, [d === 5 ? '周五还敢提交' : `${zhDay}见`, `${pct(top / known)} 的提交在${zhDay}`, zhDay, null, `的提交都在${zhDay}。`]); }
  if (y.eve?.[0] && y.eve[1] && y.eve[0] + y.eve[1] >= 4) { const [first, last] = y.eve, k = first + last; add(k / v.commits * 365 / 2 / 1.2, 'eve', { kicker: 'New Year', big: many(k, 'commit'), lines: [`${n(first)} on New Year's Day,`, `${n(last)} on New Year's Eve.`] }, 'worked through New Year', `${many(k, 'commit')} on New Year's Day and New Year's Eve`, ['跨年也在写', `元旦和跨年夜共有 ${n(k)} 次提交`, '跨年', `${n(k)} 次提交`, `元旦 ${n(first)} 次，`, `跨年夜 ${n(last)} 次。`]); }
  if (y.moved >= 10) add(y.moved / v.before / 0.4, 'moved', { kicker: 'moved house', big: many(y.moved, 'file'), lines: ['went to another folder,', `out of ${n(v.before)} there at New Year.`] }, 'moving day', `${n(y.moved)} of ${n(v.before)} files went to another folder`, ['大搬家', `${n(v.before)} 个文件里有 ${n(y.moved)} 个换了文件夹`, '搬家', `${n(y.moved)} 个文件`, '换了文件夹。', `年初一共有 ${n(v.before)} 个。`]);
  // next to its own other years (when all of them were read)
  const past = data.truncated ? [] : yearsOf(data).filter(x => x < v.year), best = past.reduce((m, x) => data.years[x].n > (data.years[m]?.n ?? 0) ? x : m, 0);
  const before = data.years[v.year - 1]?.n ?? 0;
  if (past.length >= 2 && v.commits >= 30 && before <= 60 && v.commits >= before * 3) add(Math.min(4, v.commits / Math.max(1, before) / 2), 'awake', { kicker: 'back at work', big: many(v.commits, 'commit'), lines: [before ? `The year before had ${n(before)}.` : 'The year before had none.'] },
    'back in business', `${many(v.commits, 'commit')}, after ${before ? `only ${n(before)}` : 'none'} the year before`, ['重新开工', `${n(v.commits)} 次提交，前一年${before ? `只有 ${n(before)} 次` : '一次也没有'}`, '又动起来了', `${n(v.commits)} 次提交`, `前一年${before ? `只有 ${n(before)} 次` : '一次也没有'}。`]);
  else if (past.length >= 2 && v.commits >= 30 && v.commits > data.years[best].n) add(1.5 * v.commits / data.years[best].n, 'record', { kicker: 'the most in a year', big: many(v.commits, 'commit'), lines: [`The most until then: ${n(data.years[best].n)}, in ${best}.`] },
    'busiest year yet', `more commits than in any year before`, ['历年最忙', '提交比以往任何一年都多', '历年最多', `${n(v.commits)} 次提交`, `之前最多的是 ${best} 年，${n(data.years[best].n)} 次。`]);
  // (these two have pages of their own)
  if (v.busiest && v.commits >= 20) add(v.busiest.commits / v.commits / 0.35, 'file', null, `back in ${fileName(v.busiest.path)} again`, `${n(v.busiest.commits)} of its ${n(v.commits)} commits touched ${fileName(v.busiest.path)}`, [`又在改 ${fileName(v.busiest.path)}`, `${n(v.commits)} 次提交里有 ${n(v.busiest.commits)} 次动了 ${fileName(v.busiest.path)}`]);
  const most = Math.max(...v.months), month = v.months.indexOf(most);
  if (v.commits >= 20) add(most / v.commits / 0.5, 'month', null, `mostly ${MONTHS[month]}`, `${pct(most / v.commits)} of the year's commits came in ${MONTHS[month]}`, [`大半在 ${month + 1} 月`, `全年 ${pct(most / v.commits)} 的提交都在 ${month + 1} 月`]);
  all.sort((a, b) => b.score - a.score);
  // and how it began and ended, in its own words, when there's room for it
  const [first, last] = (y.said ?? []).map(s => s.replace(/\s*\(#\d+\)$/, ''));
  const quote = [first, last].findIndex(s => s && s.length <= 28);
  if (quote >= 0 && first !== last && !v.part && v.commits >= 5) all.push({ id: 'said', score: 0, kicker: quote ? `the last commit${v.to > data.end ? ' so far' : ''}` : 'the first commit', big: `“${[first, last][quote]}”`,
    zh: { kicker: quote ? `${v.to > data.end ? '目前' : ''}最后一次提交` : '第一次提交', big: `“${[first, last][quote]}”`, lines: [`${quote ? '第一次' : `${v.to > data.end ? '目前' : ''}最后一次`}是：“${clip([last, first][quote], 60)}”`] },
    lines: [`The ${quote ? 'first' : `last${v.to > data.end ? ' so far' : ''}`}: “${clip([last, first][quote], 60)}”`] });
  return all;
}
const clip = (s, n) => s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`;

// what kind of year it was, and the numbers that say so: the first of these that fits
function verdict({ commits, before, built, torn, worked, founded, standing }) {
  const n = x => x.toLocaleString('en'), old = Math.max(1, before), up = built / old, down = torn / old, redone = worked / old;
  if (founded) return { kind: 'founding', title: 'the first year', reason: `from an empty lot to ${many(standing, 'building')}`, zh: { title: '建城第一年', reason: `从一片空地到 ${n(standing)} 栋楼` } };
  if (built >= 5 && torn >= 5 && up >= 0.25 && down >= 0.25) return { kind: 'rebuilding', title: 'a year of rebuilding', reason: `${many(torn, 'building')} came down and ${built.toLocaleString('en')} went up`, zh: { title: '大拆大建', reason: `拆了 ${n(torn)} 栋，盖了 ${n(built)} 栋` } };
  if (torn >= 5 && down >= 0.1 && torn >= built * 1.5) return { kind: 'demolition', title: 'a year of clearing out', reason: `${many(torn, 'building')} came down, ${built ? `only ${built.toLocaleString('en')}` : 'none'} went up`, zh: { title: '拆多盖少', reason: `拆了 ${n(torn)} 栋，${built ? `只盖了 ${n(built)} 栋` : '一栋也没盖'}` } };
  if (built >= 5 && up >= 0.25) return { kind: 'boom', title: 'a boom year', reason: `${many(built, 'new building')} in a city of ${before.toLocaleString('en')}`, zh: { title: '大扩建', reason: `原有 ${n(before)} 栋，新盖了 ${n(built)} 栋` } };
  if (commits <= 12) return { kind: 'quiet', title: 'a quiet year', reason: `only ${many(commits, 'commit')}`, zh: { title: '安静的一年', reason: `只有 ${n(commits)} 次提交` } };
  if (built >= 5 && up >= 0.08 && built > torn) return { kind: 'building', title: 'a year of building', reason: `${many(built, 'new building')} in a city of ${before.toLocaleString('en')}`, zh: { title: '接着盖楼', reason: `原有 ${n(before)} 栋，新盖了 ${n(built)} 栋` } };
  if (worked >= 5 && redone >= 0.3) return { kind: 'renovation', title: 'a year of renovation', reason: `work on ${pct(redone)} of the buildings already there`, zh: { title: '翻新旧楼', reason: `原有的楼改了 ${pct(redone)}` } };
  return { kind: 'steady', title: 'a steady year', reason: worked ? `work on ${worked.toLocaleString('en')} of the ${many(before, 'building')} already there` : built + torn ? [built && `${many(built, 'building')} went up`, torn && `${many(torn, 'building')} came down`].filter(Boolean).join(', ') : 'nothing went up or came down',
    zh: { title: '小修小补', reason: worked ? `原有 ${n(before)} 栋，改了 ${n(worked)} 栋` : built + torn ? [built && `盖了 ${n(built)} 栋`, torn && `拆了 ${n(torn)} 栋`].filter(Boolean).join('，') : '没盖也没拆' } };
}

const WEEK = '日一二三四五六', DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayOf = (t, lang) => { const d = new Date(t * 1000), day = d.getUTCDate(), m = d.getUTCMonth(); return lang === 'zh' ? `${m + 1} 月 ${day} 日` : `${day} ${MONTHS[m]}`; };
// a file by its own name, with its folder when the name alone says nothing (index.js, mod.rs, tests.py)
export function fileName(path) {
  const parts = path.split('/');
  return parts.slice(/^(index|main|mod|lib|init|__init__|readme|page|route|setup|tests?|utils?|types)\./i.test(parts.at(-1)) ? -2 : -1).join('/');
}

// The year told a page at a time, each with one thing to say, and what kind of year it was kept for the
// last. A page with nothing to say is left out: a year of three commits has no busiest day. What's a
// number is so, and each line under it has another count, date or name of this repo's own: a line that
// would do for any repo says nothing, so there's none.
// They're in the order things happened, so the telling runs through the year once: the building worked on
// most is looked at when the year is over (or, if it came down before the busiest day, before that).
// v: yearOf's. A page: { id, kicker, big, lines, zh: { kicker, big, lines } }, and the last, { id: 'verdict' },
// is the year's card.
export function pagesOf(v, repo) {
  const pages = [], n = x => x.toLocaleString('en');
  // (what became of those there at New Year when many have gone since, else how many there were by its end)
  const lost = v.before - v.left, gone = v.left < v.before * 0.7;
  pages.push({ id: 'opening', kicker: `1 January ${v.year}`,
    zh: { kicker: `${v.year} 年 1 月 1 日`,
      ...(v.before ? { big: `${n(v.before)} 栋楼`, lines: [`${repo} 年初的样子。`, gone ? v.left ? `其中 ${n(lost)} 栋现在已经拆了。` : '现在全拆了。' : v.standing !== v.before ? `${v.going ? '现在' : '到年底'}是 ${n(v.standing)} 栋。` : v.built ? `盖了 ${n(v.built)} 栋，拆了 ${n(v.torn)} 栋。` : `${v.going ? '到现在' : '到年底'}还是这些。`] }
        : { big: '一片空地', lines: v.founded ? [`${repo} 还不存在。`, `第一次提交在 ${dayOf(v.began, 'zh')}。`] : ['这里一栋楼也没有。'] }) },
    ...(v.before ? { big: many(v.before, 'building'), lines: [`${repo} at New Year.`, gone ? v.left ? `${n(lost)} of them ${lost === 1 ? 'has' : 'have'} been torn down since.` : 'All of them have been torn down since.' : v.standing !== v.before ? `${n(v.standing)} ${v.going ? 'now' : 'by the end of the year'}.` : v.built ? `${n(v.built)} went up and ${n(v.torn)} came down.` : `${v.going ? 'So far, the same ones.' : 'The same ones stood at the end of it.'}`] }
      : { big: 'an empty lot', lines: v.founded ? [`There was no ${repo} yet.`, `Its first commit came on ${dayOf(v.began)}.`] : ['Nothing was standing here.'] }) });
  if (v.busiest?.commits >= 2) {
    // when it was torn down, or how often it was worked on, or how long it has been there
    const c = v.busiest.commits, every = Math.round(v.days / c), born = v.since && yearAt(v.since), fell = v.fell && yearAt(v.fell);
    const more = v.fell ? fell === v.year ? [`Torn down on ${dayOf(v.fell)}.`, `${dayOf(v.fell, 'zh')}拆掉了。`] : [`Torn down in ${fell}.`, `${fell} 年拆掉了。`]
      : c >= 12 && every <= 30 && !v.part ? every <= 1 ? ['About once a day.', '平均每天一次。'] : [`About once every ${every} days.`, `平均 ${every} 天一次。`]
      : born && !v.founded ? born === v.year ? ['Built that year.', '这一年新盖的。'] : [`Built in ${born}.`, `${born} 年盖的。`] : null;
    pages.push({ id: 'top', kicker: 'most worked on', big: fileName(v.busiest.path),
      zh: { kicker: '改得最多', big: fileName(v.busiest.path), lines: [`${n(v.commits)} 次提交里有 ${n(c)} 次改了它。`, ...(more ? [more[1]] : [])] },
      lines: [`Changed in ${n(c)} of the ${many(v.commits, 'commit')}.`, ...(more ? [more[0]] : [])] });
  }
  if (v.day?.commits >= 3) {
    // (next to the whole year when it was much of it, else to how often there was one)
    const share = v.day.commits / v.commits, rate = v.commits / v.days, wd = new Date(v.day.t * 1000).getUTCDay();
    // (a year that got going late, or stopped early, has an average no part of it was like: then it's that month's)
    const m = new Date(v.day.t * 1000).getUTCMonth(), monthly = v.months[m] / Math.max(1, Math.min(Date.UTC(v.year, m + 1, 1) / 1000, Math.max(v.from, v.began) + v.days * 86400) / 86400 - Date.UTC(v.year, m, 1) / 86400000);
    const next = share >= 1 ? null : share >= 0.1 ? [`That's ${pct(share)} of the year's.`, `占全年的 ${pct(share)}。`] : v.part || v.day.commits < rate * 2 ? null
      : monthly >= rate * 2 && monthly >= 0.75 && v.day.commits >= monthly * 1.5 ? [`That month's average was ${n(Math.round(monthly))} a day, the year's ${rate >= 1 ? n(Math.round(rate)) : 'less than one'}.`, `那个月平均一天 ${n(Math.round(monthly))} 次，全年${rate >= 1 ? `是 ${n(Math.round(rate))}` : '不到 1'} 次。`]
      : rate >= 0.75 ? [`The year's average was ${n(Math.round(rate))} a day.`, `全年平均一天 ${n(Math.round(rate))} 次。`] : [`The average was one every ${n(Math.round(1 / rate))} days.`, `平均 ${n(Math.round(1 / rate))} 天才有一次。`];
    pages.push({ id: 'day', kicker: 'the busiest day', big: dayOf(v.day.t), days: [v.day.t, v.day.t + 86400],
      zh: { kicker: '最忙的一天', big: dayOf(v.day.t, 'zh'), lines: [`周${WEEK[wd]}，${n(v.day.commits)} 次提交。`, ...(next ? [next[1]] : [])] },
      lines: [`${n(v.day.commits)} commits, on a ${DAYS[wd]}.`, ...(next ? [next[0]] : [])] });
  }
  // (which of the two came first: see above)
  const top = pages.findIndex(p => p.id === 'top'), day = pages.findIndex(p => p.id === 'day');
  if (top > 0 && day > 0 && !(v.fell && v.fell < v.day.t)) pages.push(...pages.splice(top, 1));
  // what this town's year had that others' don't
  // (the long quiet before the coming back to life, whichever is the odder: it's one winter, that snows
  // the city in on the first and thaws on the second)
  const winter = p => p.id === 'gap' ? 0 : p.id === 'awake' ? 1 : null;
  const traits = v.traits.every(p => winter(p) !== null) ? [...v.traits].sort((a, b) => winter(a) - winter(b)) : v.traits;
  for (const { score, name, proof, zh, ...page } of traits) pages.push({ ...page, zh: zh && { kicker: zh.kicker, big: zh.big, lines: zh.lines } });
  if (v.people) {
    const one = v.people === 1, all = v.newcomers === v.people;
    // (a first commit anywhere in the repo's history is what makes a newcomer: in its first year, everyone is one)
    const fresh = v.newcomers === null || v.founded ? null : v.newcomers;
    pages.push({ id: 'people', kicker: 'the builders', big: one ? '1 person' : `${n(v.people)} people`,
      zh: { kicker: '建造者', big: `${n(v.people)} 人`, lines: [
        ...(one ? ['所有提交都是同一个人做的。'] : v.founded ? [`一共 ${n(v.commits)} 次提交。`] : []),
        ...(fresh === null ? [] : one ? (all ? ['这一年才来的。'] : []) : [all ? '全都是第一次来。' : fresh ? `${n(fresh)} 人是第一次来。` : '以前都来过。'])] },
      lines: [
      ...(one ? ['made every commit.'] : v.founded ? [`made ${many(v.commits, 'commit')}.`] : []),
      ...(fresh === null ? [] : one ? (all ? ['Their first year here.'] : []) : [all ? 'All of them came for the first time.' : fresh ? `${n(fresh)} of them came for the first time.` : 'All of them had been here before.'])] });
  }
  pages.push({ id: 'verdict' });
  return pages;
}
// How the year goes by when it's played: a day with little to see in it (few commits, and few buildings going
// up or coming down, next to the year's own average) takes less time than a busy one, though never less than
// this share of it, and the change from one to the other is a gradual one. Gives how many days' worth of
// time have gone by at a moment (seconds; outside the year every day counts as one).
const QUIET = 0.3;
export function tempoOf({ from, to, times, moves }) {
  const DAY = 86400, n = Math.round((to - from) / DAY), felt = new Float64Array(n + 1);
  const rate = list => {
    let r = new Float64Array(n);
    for (const t of list) if (t >= from && t < to) r[Math.min(n - 1, Math.floor((t - from) / DAY))] += n / list.length;
    // (over the ten days on either side, twice: no edges)
    for (let pass = 0; pass < 2; pass++) r = r.map((_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - 10); j <= Math.min(n - 1, i + 10); j++, k++) s += r[j]; return s / k; });
    return r;
  };
  const both = [times, moves.map(m => m[0])].filter(l => l.length).map(rate);
  for (let i = 0; i < n; i++) felt[i + 1] = felt[i] + QUIET + (1 - QUIET) * Math.min(1, both.reduce((s, r) => s + r[i] / both.length, 0));
  return t => {
    const d = (t - from) / DAY;
    if (d <= 0) return d;
    if (d >= n) return felt[n] + d - n;
    const i = Math.floor(d);
    return felt[i] + (felt[i + 1] - felt[i]) * (d - i);
  };
}
// The pages when the counting's been done again with one of them up (at): the new ones, and that one too,
// where it was, if it isn't among them any more
export function retold(was, now, at) {
  if (now.some(p => p.id === was[at].id)) return now;
  const before = new Set(was.slice(0, at).map(p => p.id)), i = now.findLastIndex(p => before.has(p.id)) + 1;
  return [...now.slice(0, i), was[at], ...now.slice(i)];
}
