// The page's words, in the reader's language: English, or Chinese for someone whose browser is in it, who
// picked it with the 中 / EN button, or with ?lang=zh. Which it is index.html decides, before anything is drawn, and says in <html lang>; what
// stands in its markup has its Chinese beside it there (data-zh). Everything written by code is here or
// where it's written, as tr(English, Chinese). A card made for a link's preview or by the CLI is in
// English unless it's asked for, and so is a film the CLI records.
export const LANG = globalThis.document?.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
export const tr = (en, zh) => LANG === 'zh' ? zh : en;

// what kind of city it is, after 'built like ' (建得像)
export const CITY_PHRASE = { board: 'a circuit board', farm: 'a farm village', desert: 'a desert boomtown', shenzhen: 'an overnight city', industrial: 'a factory town', science: 'a science park', themepark: 'a theme park', resort: 'a seaside resort', capital: 'a planned capital', mountain: 'a mountain city', university: 'a university town', port: 'a port city', smalltown: 'a small town', manhattan: 'Manhattan', hongkong: 'Hong Kong', tokyo: 'Tokyo', la: 'Los Angeles', paris: 'Paris', venice: 'Venice', barcelona: 'Barcelona' };
export const CITY_PHRASE_ZH = { board: '一块电路板', farm: '乡间农庄', desert: '沙漠新城', shenzhen: '一夜之城', industrial: '工厂城', science: '科技园', themepark: '主题乐园', resort: '海滨度假地', capital: '规划好的首都', mountain: '山城', university: '大学城', port: '港口城市', smalltown: '小镇', manhattan: '曼哈顿', hongkong: '香港', tokyo: '东京', la: '洛杉矶', paris: '巴黎', venice: '威尼斯', barcelona: '巴塞罗那' };

// Why it's that kind of city. The scan writes its reasons down in English (src/classify.mjs), and a city
// scanned long ago has only those, so they're put into Chinese by how they read. One that isn't here is
// left off the card (null), and test/words.mjs says so.
const REASONS = [
  [/^(.+) of it is notebooks and data, not code$/, '$1 是笔记本和数据，不是代码'],
  [/^(?:(\d+) notebooks)?(?:, )?(?:(\d+) datasets)?(?:, )?(?:(\d+) models)? on the land$/, (_, a, b, c) => `地里种着 ${[a && `${a} 个笔记本`, b && `${b} 个数据集`, c && `${c} 个模型`].filter(Boolean).join('、')}`],
  [/^only (\d+) months old$/, '才 $1 个月大'],
  [/^(\d+) commits a week: towers going up faster than the roads$/, '每周 $1 次提交：楼盖得比路还快'],
  [/^(.+) buildings out of the sand$/, '沙地里长出了 $1 栋楼'],
  [/^only (\d+) month old$/, '才 $1 个月大'],
  [/^about (\d+) new buildings a week, from its first day to now$/, '从第一天到现在，平均每周盖起 $1 栋新楼'],
  [/^(.+) buildings where there was a fishing village$/, '小渔村边上盖起了 $1 栋楼'],
  [/^no package leans on one that leans back on it$/, '包与包之间没有循环依赖'],
  [/^(\d+) layers, each built only on the ones below$/, '共 $1 层，每层只依赖下面的层'],
  [/^(\d+) packages, (.+) links each, all pointing down$/, '$1 个包，平均各有 $2 条依赖，全都朝下'],
  [/^(\d+) empty directories of stairs up to (.+)\/$/, '爬 $1 级空目录的台阶才到 $2/'],
  [/^(.+) of every path is stairs$/, '每条路径有 $1 是台阶'],
  [/^terraces (.+) directories up$/, '梯田平均叠了 $1 层目录'],
  [/^(.+) of it is prose: about (.+) words over (\d+) pages$/, '$1 是文章：$3 页，约 $2 个词'],
  [/^taught in (\d+) languages$/, '用 $1 种语言授课'],
  [/^the longest page runs to about (.+) words$/, '最长的一页约有 $1 个词'],
  [/^(.+) of it is infrastructure: (.+)$/, '$1 是基础设施：$2'],
  [/^(\d+) cargo manifests on the quays$/, '码头上堆着 $1 份货单'],
  [/^(.+) of it is C and C\+\+: works, not storefronts$/, '$1 是 C 和 C++：是厂房，不是店面'],
  [/^(\d+) headers stacked in the warehouses$/, '仓库里码着 $1 个头文件'],
  [/^heavy machinery: the median file is (\d+) lines$/, '重型机械：文件的中位数是 $1 行'],
  [/^made with (.+): (\d+) rides, stalls and shows$/, '用 $1 打造：$2 个游乐项目和摊位'],
  [/^an? (.+) app(?: for (.+))?: hotels along the beach$/, (_, what, on) => `${[what, on].filter(Boolean).join(' · ').replaceAll(' and ', ' 和 ')} 应用：沙滩边一排酒店`],
  [/^(.+) of the code trains or runs models$/, '$1 的代码在训练或运行模型'],
  [/^(\d+) labs(?:, (\d+) of them data centres running training)?$/, (_, a, b) => `${a} 间实验室${b ? `，其中 ${b} 间是在跑训练的数据中心` : ''}`],
  [/^only (\d+) files? — one main street$/, '只有 $1 个文件，一条主街就走完了'],
  [/^(.+) of all code lives in the biggest 5% of files$/, '$1 的代码住在最大的 5% 文件里'],
  [/^(.+) of imports point at just 3 files$/, '$1 的引用只指向 3 个文件'],
  [/^a flat, gridded directory layout$/, '目录又平又整齐，像棋盘'],
  [/^the typical file is (\d+) lines — towers everywhere$/, '文件通常有 $1 行，到处是高楼'],
  [/^(.+) files squeezed into each directory$/, '每个目录平均挤着 $1 个文件'],
  [/^big enough to fill the harbour$/, '大得能把海港填满'],
  [/^([\d,. ]+) buildings$/, '$1 栋楼'],
  [/^wards inside wards — (.+) directories deep on average$/, '街区套街区，目录平均深 $1 层'],
  [/^mostly small buildings \(median (\d+) lines\)$/, '大多是小楼（中位数 $1 行）'],
  [/^(.+) imports per file — everything connects$/, '每个文件 $1 条引用，处处相通'],
  [/^(.+) buildings spread wide$/, '$1 栋楼，铺得很开'],
  [/^only (.+) imports per file — everyone drives alone$/, '每个文件只有 $1 条引用，各开各的车'],
  [/^low-rise: the median file is (\d+) lines$/, '楼都不高：文件的中位数是 $1 行'],
  [/^(\d+) years of history$/, '$1 年历史'],
  [/^buildings of a fairly even height$/, '楼高都差不多'],
  [/^avenues radiating from one centre$/, '大道从一个中心向外放射'],
  [/^a monorepo of separate islands$/, '一个 monorepo，几座独立的岛'],
  [/^distinct districts$/, '街区界限分明'],
  [/^(\d+) islands$/, '$1 座岛'],
  [/^only (.+) of imports cross between islands$/, '只有 $1 的引用跨岛'],
  [/^every block is about the same size$/, '每个街区都差不多大'],
  [/^every building is about the same height$/, '每栋楼都差不多高'],
  [/^(\d+) near-identical blocks$/, '$1 个几乎一样的街区'],
];
export function reasonZh(en) {
  const hit = REASONS.find(([is]) => is.test(en));
  return hit ? en.replace(...hit) : null;
}

// Why there's no city, when the hosted site says so (its Worker answers in English): by its status
export const troubleZh = (status, en) => ({
  400: '这不像是 GitHub 仓库的名字', 404: 'GitHub 上没有这个公开仓库',
  413: `这个仓库太大，这里扫不动${/\((\d+ MB)\)/.exec(en)?.[1].replace(/^/, '（').concat('）') ?? ''}。可以在本地仓库里运行 npx gitropolis`,
  429: '一下子开工的新城太多了，过一分钟再试', 503: '建筑队都在忙，过几分钟再试',
})[status] ?? (/the scanner was restarted/.test(en) ? '扫描仓库的机器刚重启，过一分钟再试' : null) ?? `没能建成这座城：${(en || '').replace(/^couldn't build the city: /, '') || `服务器返回 ${status}`}`;
// and what whoever asked can do about it (markup, all of it written here). One too big says so itself
export const HELP = {
  400: ['It should look like <b>owner/repo</b>.', '应该是 <b>owner/repo</b> 这样的格式。'],
  404: ["Check the spelling. If it's private, run <code>npx gitropolis</code> in your own copy: the code never leaves your machine.", '检查一下拼写。如果是私有仓库，可以在本地仓库里运行 <code>npx gitropolis</code>，代码不会离开你的电脑。'],
  413: ['', ''],
  later: ['Press <b>Build</b> to try again.', '点<b>建城</b>再试一次。'],
};
export const helpWith = status => tr(...(HELP[status] ?? HELP.later));
