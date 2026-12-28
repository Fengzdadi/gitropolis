// Titles only one kind of city has, three to each: what they're for is what makes a repo that kind of city
// (what does is in src/classify.mjs). A farm is notebooks and datasets, so its three are for those; Venice
// is a monorepo's islands, so its are for building on many of them. Each goes to one person at most, and to
// nobody when there's too little of it. titles.js gives them out with all the rest: whoever has the most of
// something often has a bigger title already, so then it's for the next in line, and says so.
import { nth } from './nth.js';
const n = v => v.toLocaleString('en'), base = p => p.split('/').pop(), folder = p => p.slice(0, Math.max(0, p.lastIndexOf('/')));
const DAY = 86400, YEAR = 365 * DAY, up = f => f.p.split('/').length - 1;
const ISLAND = /^(packages|apps|libs|crates|modules|plugins|services|projects)\/[^/]+/, island = f => ISLAND.exec(f.p)?.[0] ?? (f.p.includes('/') ? f.p.split('/')[0] : null);
const SCREEN = /(screen|page|view|activity|fragment)s?\.\w+$/i, WORDING = /(^|\/)(l10n|i18n|locales?|translations?|[\w-]+\.lproj|values-\w+)\//i, PHONE = /^(.*\/)?(ios|android|macos|windows|linux|web)\//;
const TRAIN = /(^|\/)(train|finetune|fine_tune|pretrain)[^/]*\.(py|c|cu)$/i, HEADER = /\.(h|hh|hpp|hxx)$/i, WORKS = f => ['c', 'cpp', 'zig'].includes(f.lang);
const CARGO = new Set(['hcl', 'yaml', 'jsonnet', 'nix', 'tmpl']), many = (f, k) => new Set(f.map(k).filter(v => v !== null && v !== undefined)).size;

// ---- the ways to earn one. Each takes the city (see special) and gives those in line for it, the first
// before the rest: [who, why in English, why in Chinese] each
const WHERE = { farm: '全村', industrial: '全厂', science: '全园', themepark: '全园', resort: '全岛', mountain: '全山', university: '全校', port: '全港', smalltown: '全镇', hongkong: '全港' };
// the most of something, among what they built (at `least`), and the next two, who need two and three times that;
// nobody who's level with another. (Fourth in each: how manieth.)
const most = (of, least, en, zh, how = ['most', '最多']) => c => c.crowd.map(p => [of(c.built(p), c, p), p]).sort((x, y) => y[0] - x[0]).slice(0, 4)
  .flatMap(([k, p], i, all) => i < 3 && k >= least * (i + 1) && k !== all[i - 1]?.[0] && k !== all[i + 1]?.[0] ? [[p,
    `${en(n(k))}, ${i ? `the ${nth(i + 1)} ${how[0]}` : `the ${how[0]} of anyone`}`, `${zh(n(k))}，${c.where}${i ? `第 ${i + 1}` : how[1]}`, i + 1]] : []);
const count = (is, least, en, zh) => most(b => b.filter(is).length, least, en, zh);
const lines = (is, least, en, zh) => most(b => b.reduce((s, f) => s + (is(f) ? f.loc : 0), 0), least, en, zh);
// the one building with the most of something, and whoever built it
const one = (is, of, least, en, zh) => c => {
  const [a, b] = c.files.filter(f => is(f, c)).map(f => [of(f, c), f]).sort((x, y) => y[0] - x[0]), p = a && c.by(a[1].b);
  return p && a[0] >= least && !(b && b[0] === a[0]) ? [[p, en(base(a[1].p), a[0], c), zh(base(a[1].p), a[0], c)]] : [];
};
// how many of a sorted list of times fall within so long of each other, at the most
const within = (times, long) => { let k = 0, a = 0; times.sort((x, y) => x - y).forEach((t, b) => { while (t - times[a] >= long) a++; k = Math.max(k, b - a + 1); }); return k; };
const ymd = t => new Date(t * 1000).toISOString().slice(0, 7);
const CODE = f => f.a?.r === 'source';

// 'English | 中文', and how it's earned
export const SPECIALS = {
  // hardware: the board's own files aren't buildings, so it's the firmware that's counted
  board: [
    ['firmware flasher | 烧固件的', count(f => WORKS(f) && !HEADER.test(f.p), 2, k => `built ${k} files of C`, k => `盖了 ${k} 栋 C 语言的楼`)],
    ['keeper of the pinout | 定引脚的', count(f => HEADER.test(f.p), 2, k => `built ${k} header files`, k => `盖了 ${k} 栋头文件楼`)],
    ['fitter of the big chip | 装最大芯片的', one(CODE, f => f.a.f ?? 0, 10, (f, k) => `built ${f}: ${n(k)} functions, the most in one building`, (f, k) => `盖了 ${f}：里面 ${n(k)} 个函数，单栋最多`)],
  ],
  // notebooks, datasets and models
  farm: [
    ['notebook grower | 种笔记本的', count(f => f.lang === 'nb', 2, k => `planted ${k} notebooks`, k => `种下 ${k} 本笔记本`)],
    ['sower of datasets | 播数据种子的', count(f => f.lang === 'data', 2, k => `sowed ${k} datasets`, k => `播下 ${k} 份数据`)],
    ['grower of the giant pumpkin | 种出最大南瓜的', one(f => f.lang === 'data', f => f.loc, 20, f => `brought in ${f}, the biggest dataset`, f => `带来了最大的一份数据 ${f}`)],
  ],
  // young, and going up fast
  desert: [
    ['raiser of a city overnight | 一夜起城的', most(b => within(b.map(f => f.born), DAY), 5, k => `${k} of their buildings went up within 24 hours`, k => `24 小时里盖起 ${k} 栋楼`)],
    ['driver of the busiest crane | 塔吊不停的', most((b, c) => b.filter(f => f.born > c.end - 30 * DAY).length, 5, k => `built ${k} of the buildings of the last 30 days`, k => `最近 30 天盖了 ${k} 栋楼`)],
    ['finder of springs | 四处找水的', most((b, c) => b.filter(f => up(f) && c.first(folder(f.p)) === f).length, 3, k => `the first to build in ${k} folders`, k => `有 ${k} 个文件夹是这位先动的工`)],
  ],
  // younger still, and going up faster
  shenzhen: [
    ['a floor every three days | 三天一层楼的', most(b => within(b.map(f => f.born), 7 * DAY), 8, k => `${k} of their buildings went up within 7 days`, k => `7 天里盖起 ${k} 栋楼`)],
    ['still adding floors | 还在往上加盖的', most((b, c) => b.filter(f => CODE(f) && f.last > c.end - 7 * DAY).length, 5, k => `${k} of their buildings were worked on in the last 7 days`, k => `最近 7 天还有 ${k} 栋楼在动工`)],
    ['from the old fishing village | 老渔村出来的', most((b, c) => b.filter(f => f.born < c.start + 7 * DAY).length, 3, k => `built ${k} of the buildings from the first 7 days`, k => `头 7 天的老房子里有 ${k} 栋是这位盖的`)],
  ],
  // C and C++
  industrial: [
    ['stoker of the big furnace | 烧大炉的', lines(WORKS, 500, k => `their C and C++ buildings now come to ${k} lines`, k => `名下 C 和 C++ 的楼现在共 ${k} 行`)],
    ['pattern maker | 做模具的', count(f => WORKS(f) && HEADER.test(f.p), 2, k => `built ${k} header files`, k => `盖了 ${k} 栋头文件楼`)],
    ['operator of the giant press | 开万吨水压机的', one(f => CODE(f) && WORKS(f), f => f.a.f ?? 0, 10, (f, k) => `built ${f}: ${n(k)} functions, the most in one building`, (f, k) => `盖了 ${f}：里面 ${n(k)} 个函数，单栋最多`)],
  ],
  // code that trains or runs models
  science: [
    ['keeper of the supercomputer | 守着超算的', count(f => f.g === 'ml', 2, k => `built ${k} buildings that train or run models`, k => `盖了 ${k} 栋训练或运行模型的楼`)],
    ['watcher of the training run | 盯训练曲线的', count(f => TRAIN.test(f.p), 2, k => `built ${k} training scripts`, k => `写了 ${k} 个训练脚本`)],
    ['keeper of the lab notebook | 记实验笔记的', count(f => f.lang === 'nb', 2, k => `wrote ${k} notebooks`, k => `写了 ${k} 本笔记本`)],
  ],
  // written for a game engine
  themepark: [
    ['chief of the ride crew | 游乐设备总管', count(f => f.g && f.g !== 'ml', 3, k => `built ${k} buildings made with the game engine`, k => `用游戏引擎盖了 ${k} 栋楼`)],
    ['maker of the ride with every lever | 造最复杂那台设备的', one(CODE, f => f.a.f ?? 0, 10, (f, k) => `built ${f}: ${n(k)} functions, the most in one building`, (f, k) => `盖了 ${f}：里面 ${n(k)} 个函数，单栋最多`)],
    ['layer of the longest track | 铺最长轨道的', lines(CODE, 500, k => `their code now comes to ${k} lines`, k => `名下的代码现在共 ${k} 行`)],
  ],
  // a mobile app
  resort: [
    ['opener of sea-view rooms | 开海景房的', count(f => SCREEN.test(f.p) && f.a?.r !== 'test', 3, k => `built ${k} of the app's screens`, k => `盖了 ${k} 个界面`)],
    ['hand at the marina | 管游艇码头的', most(b => many(b, f => PHONE.exec(f.p)?.[2] ?? null), 2, k => `has built for ${k} platforms`, k => `给 ${k} 个平台盖过楼`)],
    ['greeter in every tongue | 用各国语言迎宾的', count(f => WORDING.test(f.p), 2, k => `built ${k} files of translations`, k => `盖了 ${k} 栋翻译楼`)],
  ],
  // clean layers, each built on the ones below
  capital: [
    ['layer of the foundations | 打地基的', most((b, c) => b.filter(f => c.leans(f) >= 2 && !f.imp?.length).length, 3, k => `built ${k} buildings others stand on that stand on none themselves`, k => `盖了 ${k} 栋只被别人引用的地基楼`)],
    ['builder of the central ministry | 盖中枢大楼的', one(CODE, (f, c) => many(c.from(f), g => folder(g.p)), 4, (f, k) => `built ${f}, used from ${n(k)} different folders, the most of any`, (f, k) => `盖了 ${f}，有 ${n(k)} 个文件夹在用，全城最多`)],
    ['drafter of the code of laws | 起草章程的', count(f => f.a?.r === 'types', 2, k => `built ${k} files of types`, k => `盖了 ${k} 栋类型定义楼`)],
  ],
  // folders inside folders
  mountain: [
    ['holder of the high camp | 守最高营地的', c => { const top = Math.max(0, ...c.files.map(up)); return top < 4 ? [] : most(b => b.filter(f => up(f) === top).length, 2, k => `built ${k} of the highest buildings, ${top} folders up`, k => `最高处（${top} 层文件夹）的楼盖了 ${k} 栋`)(c); }],
    ['carrier of every stone | 背石头上山的', most(b => b.reduce((s, f) => s + up(f), 0), 50, k => `their buildings are ${k} folders up, added together`, k => `每栋楼爬的文件夹加起来有 ${k} 层`)],
    ['dweller above the clouds | 住在云上的', most(b => b.length < 5 ? 0 : Math.round(b.reduce((s, f) => s + up(f), 0) / b.length * 10) / 10, 4, k => `their buildings are ${k} folders up on average`, k => `名下的楼平均在 ${k} 层文件夹上`, ['highest', '最高'])],
  ],
  // prose
  university: [
    ['author of a whole shelf | 著作等身的', lines(f => f.lang === 'md', 200, k => `the pages they began now come to ${k} lines`, k => `这位起头的文章现在共 ${k} 行`)],
    ['giver of the longest lecture | 讲最长一堂课的', one(f => f.lang === 'md', f => f.loc, 100, (f, k) => `began ${f}, the longest page: ${n(k)} lines`, (f, k) => `起头写了最长的一篇 ${f}：${n(k)} 行`)],
    ['professor of translation | 翻译系教授', count(f => f.a?.k === 'i18n', 2, k => `began ${k} translated pages`, k => `起头翻译了 ${k} 篇`)],
  ],
  // infrastructure
  port: [
    ['voice of the control tower | 调度塔台', count(f => CARGO.has(f.lang) || f.a?.r === 'deploy', 3, k => `built ${k} files of infrastructure`, k => `盖了 ${k} 栋基础设施楼`)],
    ['handler of every cargo | 什么货都会装的', most(b => many(b.filter(f => CARGO.has(f.lang)), f => f.a?.k ?? f.lang), 2, k => `has worked with ${k} kinds of infrastructure files`, k => `盖过 ${k} 种基础设施楼`)],
    ['captain of the largest ship | 开最大那艘船的', one(f => CARGO.has(f.lang), f => f.loc, 50, (f, k) => `built ${f}, the biggest file of infrastructure: ${n(k)} lines`, (f, k) => `盖了最大的一栋基础设施楼 ${f}：${n(k)} 行`)],
  ],
  // a few buildings on one main street
  smalltown: [
    ['hanger of the welcome sign | 挂欢迎牌的', c => { const f = c.files.find(f => /^readme(\.\w+)?$/i.test(f.p)), p = f && c.by(f.b); return p ? [[p, `built ${f.p}, the first thing anyone sees`, `盖了 ${f.p}，进镇第一眼看到的就是它`]] : []; }],
    ['keeper of the oldest porch | 守着老门廊的', one(CODE, (f, c) => c.end - f.last, YEAR, (f, k, c) => `built ${f}, unchanged since ${ymd(c.end - k)}: the longest of the source files`, (f, k, c) => `盖了 ${f}，从 ${ymd(c.end - k)} 起没改过，代码楼里最久`)],
    ['builder of the tiny house | 盖迷你小屋的', one(CODE, f => -f.loc, -40, (f, k) => `built ${f}, the smallest of the source files: ${n(-k)} lines`, (f, k) => `盖了最小的一栋代码楼 ${f}：${n(-k)} 行`)],
  ],
  // a few towers over everything else, and everyone leaning on three files
  manhattan: [
    ['holder of the penthouse keys | 拿着顶楼钥匙的', c => { const src = c.files.filter(CODE).sort((x, y) => y.loc - x.loc), k = Math.ceil(src.length * 0.05), high = new Set(src.slice(0, k)); return k < 3 || src[k - 1].loc === src[k]?.loc ? [] : most(b => b.filter(f => high.has(f)).length, 2, q => `built ${q} of the ${k} tallest buildings`, q => `最高的 ${k} 栋楼里有 ${q} 栋是这位盖的`)(c); }],
    ['landlord of many floors | 手里楼层很多的房东', lines(CODE, 500, k => `their code now comes to ${k} lines`, k => `名下的代码现在共 ${k} 行`)],
    ['owner of the corner everyone passes | 占着黄金路口的', most((b, c) => b.reduce((s, f) => s + c.leans(f), 0), 10, k => `their buildings are imported ${k} times`, k => `名下的楼一共被引用 ${k} 次`)],
  ],
  // tall, and packed close
  hongkong: [
    ['filler of every gap | 见缝插楼的', most(b => { const o = new Map(); for (const f of b) o.set(folder(f.p), (o.get(folder(f.p)) ?? 0) + 1); return Math.max(0, ...o.values()); }, 5, k => `built ${k} buildings side by side in one folder`, k => `一个文件夹里就盖了 ${k} 栋楼`)],
    ['raiser of high-rises | 专盖高楼的', count(f => CODE(f) && f.loc >= 300, 3, k => `built ${k} buildings of 300 lines or more`, k => `盖了 ${k} 栋 300 行以上的高楼`)],
    ['holder of many square feet | 坐拥千尺的业主', lines(CODE, 1000, k => `their code now comes to ${k} lines`, k => `名下的代码现在共 ${k} 行`)],
  ],
  // very many small buildings, all connected
  tokyo: [
    ['master of the timetable | 编时刻表的', most((b, c) => b.reduce((s, f) => s + c.leans(f) + (f.imp?.length ?? 0), 0), 20, k => `their buildings have ${k} connections`, k => `名下的楼一共有 ${k} 条连线`)],
    ['builder of the busiest station | 盖最大换乘站的', one(CODE, (f, c) => c.leans(f) + (f.imp?.length ?? 0), 8, (f, k) => `built ${f}: ${n(k)} connections in and out, the most of any`, (f, k) => `盖了 ${f}：进出共 ${n(k)} 条连线，全城最多`)],
    ['designer of one-room flats | 设计一居室的', count(f => CODE(f) && f.loc <= 50, 5, k => `built ${k} buildings of 50 lines or fewer`, k => `盖了 ${k} 栋 50 行以内的小楼`)],
  ],
  // spread wide, everyone driving alone
  la: [
    ['driver alone on the freeway | 独自上高速的', most((b, c) => b.filter(f => CODE(f) && !f.imp?.length && !c.leans(f)).length, 5, k => `built ${k} buildings that import none and that none import`, k => `盖了 ${k} 栋独门独户的楼，谁也不引用谁`)],
    ['scout of far locations | 到处找外景的', most(b => many(b, f => folder(f.p)), 5, k => `has buildings in ${k} folders`, k => `在 ${k} 个文件夹里盖过楼`)],
    ['builder of bungalows | 盖平房的', count(f => CODE(f) && f.loc <= 60, 5, k => `built ${k} buildings of 60 lines or fewer`, k => `盖了 ${k} 栋 60 行以内的平房`)],
  ],
  // old, and all of a height
  paris: [
    ['restorer of old facades | 修老立面的', most((b, c, p) => c.took(p).filter(f => f.born <= c.end - 8 * YEAR).length, 2, k => `makes the most commits on ${k} buildings others put up eight years ago or more`, k => `别人八年前盖的老楼里，有 ${k} 栋数这位提交最多`)],
    ['Parisian for the longest time | 在巴黎住得最久的', c => { const [a, b] = c.crowd.map(p => [c.stay(p), p]).sort(([x], [y]) => y.to - y.from - x.to + x.from), t = a[0], long = t.to - t.from; return c.whole && t.sure && long >= 3 * YEAR && long > b[0].to - b[0].from ? [[a[1], `commits from ${ymd(t.from)} to ${ymd(t.to)}, a longer time than anyone`, `从 ${ymd(t.from)} 到 ${ymd(t.to)} 都来过，时间跨度全城最长`]] : []; }],
    ['builder of listed buildings | 盖历史建筑的', most((b, c) => b.filter(f => f.born <= c.end - 10 * YEAR).length, 2, k => `${k} of their buildings have stood ten years or more`, k => `有 ${k} 栋楼盖好十年以上还在`)],
  ],
  // a monorepo's islands
  venice: [
    ['ferry pilot between the islands | 往返各岛的船家', most(b => many(b, island), 3, k => `has built on ${k} islands`, k => `在 ${k} 座岛上盖过楼`)],
    ['builder of bridges | 架桥的', most((b, c) => b.reduce((s, f) => s + (f.imp ?? []).filter(i => island(c.files[i]) !== island(f)).length, 0), 5, k => `${k} imports in their buildings lead to another island`, k => `名下的楼有 ${k} 条引用通往别的岛`)],
    ['raiser of new islands | 填出新岛的', most(b => many(b.filter(f => f.a?.r === 'manifest'), f => ISLAND.exec(f.p)?.[0]), 2, k => `built the manifests of ${k} packages`, k => `立起了 ${k} 个包`)],
  ],
  // block after block, all about the same
  barcelona: [
    ['keeper of the cornice line | 守檐口高度的', c => { const h = c.files.filter(CODE).map(f => f.loc).sort((x, y) => x - y), m = h[h.length >> 1]; return h.length < 10 ? [] : count(f => CODE(f) && Math.abs(f.loc - m) <= m / 5, 3, k => `built ${k} buildings within a fifth of the usual ${n(m)} lines`, k => `盖了 ${k} 栋跟常见高度（${n(m)} 行）差不多的楼`)(c); }],
    ['walker of every block | 数过每个街区的', most(b => many(b, f => folder(f.p)), 4, k => `has buildings in ${k} folders`, k => `在 ${k} 个文件夹里都有楼`)],
    ['cutter of the corners | 切街角的', most(b => many(b.filter(f => f.a?.r === 'index'), f => folder(f.p)), 2, k => `built the way in to ${k} folders`, k => `盖了 ${k} 个文件夹的入口`)],
  ],
};

// Those in line for each of a kind of city's own three: [who, why in English, why in Chinese, how manieth if not the first] each. built and
// took: a person's buildings, and those others built that they've made the most commits on; by: author -> person
export function special(kind, crowd, data, { by, built, took }) {
  if (!SPECIALS[kind] || crowd.length < 2) return [];
  const inn = new Map(), firsts = new Map();
  for (const f of [...data.files, ...(data.gone ?? [])]) {
    for (const i of f.imp ?? []) if (data.files[i] !== f) (inn.get(data.files[i]) ?? inn.set(data.files[i], []).get(data.files[i])).push(f);
    const k = folder(f.p), q = firsts.get(k); // (none when two went up at once)
    if (!q || f.born < q[0]) firsts.set(k, [f.born, f]); else if (f.born === q[0]) q[1] = null;
  }
  const mine = new Map(crowd.flatMap(p => p.ids.map(i => [i, p]))), last = new Map();
  for (const [y, { w }] of Object.entries(data.years ?? {})) for (const i of w ?? []) { const p = mine.get(i); if (p) last.set(p, Math.max(last.get(p) ?? 0, +y)); }
  const from = f => inn.get(f) ?? [], c = { crowd, where: WHERE[kind] ?? '全城', files: data.files, start: data.start, end: data.end, by, built, took, from, leans: f => from(f).length, first: k => firsts.get(k)?.[1],
    // (their first and last commit; for whoever the scan only has the years of, the longest it can have been)
    whole: !data.truncated, stay: p => {
      const t = p.who.map(k => data.faces?.[k]?.t), sure = p.who.length === p.ids.length && t.every(Boolean);
      return { sure, from: p.t, to: sure ? Math.max(...t.map(([, b]) => b)) : Math.min(data.end, Date.UTC((last.get(p) ?? 9998) + 1, 0, 2) / 1000) };
    } };
  return SPECIALS[kind].map(([, earn]) => earn(c));
}
