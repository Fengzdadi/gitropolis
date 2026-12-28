// What's written for whoever posts a city on X: the counts that are on its card, in English and Chinese,
// within what X takes. Run: node test/post.mjs
import { yearPost, pagePost, personPost, cityPost, weigh, fits, xLink } from '../web/post.js';

const y = { year: 2026, commits: 2225, people: 120, built: 3723, torn: 410, name: 'a hundred days straight', proof: '128 days in a row with a commit', title: 'a year of rebuilding', reason: '410 came down', zh: { name: '百日连更', proof: '连续 128 天有提交', title: '翻修的一年', reason: '拆了 410 栋' } };
const one = { ...y, commits: 1, people: 1, built: 1, torn: 0, name: null, zh: { ...y.zh, name: null } };
const p = { name: 'Ada @ home', n: 12, of: 80, most: false, title: 'harbourmaster', proof: '237 commits, the most of all' };
const info = { phrase: 'a port city', stats: [[4000, 'buildings'], [90210, 'lines'], [7, 'commits']] };
const said = (l, link = 'https://gitropolis.dev/a/b?year=2026&lang=zh') => new URL(xLink(l, link)).searchParams.get('text');
const long = fits(['x'.repeat(200), 'y'.repeat(50), 'z'.repeat(50)]), han = fits(['城'.repeat(200)]);

const checks = [
  ['a year', yearPost(y, 'a/b', 'en').join('|'), 'a/b in 2026, as a pixel-art city with a building for every file|A hundred days straight: 128 days in a row with a commit|120 people, 2,225 commits, 3,723 buildings up, 410 down'],
  ['in Chinese', yearPost(y, 'a/b', 'zh').join('|'), 'a/b 的 2026 年，盖成了一座像素城市，一个文件一栋楼|百日连更：连续 128 天有提交|120 人，2,225 次提交，新盖 3,723 栋，拆了 410 栋'],
  ['one of each, and no name', yearPost(one, 'a/b', 'en').slice(1).join('|'), 'A year of rebuilding: 410 came down|1 person, 1 commit, 1 building up'],
  ['a year read in part', yearPost({ ...one, part: true }, 'a/b', 'en')[2], '1 person, 1+ commits, 1 building up'],
  ['only bots', yearPost({ ...y, people: 0 }, 'a/b', 'zh')[2].startsWith('2,225 次提交'), true],
  ['a page', pagePost({ kicker: 'weekends', big: '40%', lines: ['of the commits', 'on a Sunday.'] }, 2026, 'a/b', 'en').join('|'), 'a/b, 2026 in review|Weekends: 40%|of the commits on a Sunday.'],
  ['somebody, who is not a mention', personPost(p, 'a/b', 'en').join('|'), 'Ada @\u200b home in a/b: harbourmaster|237 commits, the most of all|Ada @\u200b home built 12 of the 80 buildings in a/b'],
  ['without a title', personPost({ ...p, title: null, most: true }, 'a/b', 'zh').join('|'), 'a/b 的 80 栋楼里，有 12 栋数 Ada @\u200b home 提交最多'],
  ['a city', cityPost(info, 'a/b', 'en').join('|'), 'a/b as a pixel-art city, built like a port city|4,000 buildings, 90,210 lines'],
  ['in Chinese too', cityPost({ phrase: '港口城市', stats: [[4000, '栋楼'], [90210, '行代码'], [7, '次提交']] }, 'a/b', 'zh').join('|'), 'a/b 盖成像素城市，建得像港口城市|4,000 栋楼，90,210 行代码'],
  ['Chinese counts double', weigh('ab城，'), 6],
  ['the last lines go first', long, `${'x'.repeat(200)}\n${'y'.repeat(50)}`],
  ['a line too long is cut', [weigh(han) <= 256, han.endsWith('…')].join(), 'true,true'],
  ['the link stays whole', said(['50% & more #1']), '50% & more #1\nhttps://gitropolis.dev/a/b?year=2026&lang=zh'],
];
let failed = 0;
for (const [what, is, want] of checks) if (is !== want) { failed++; console.log(`✗ ${what}\n    got ${JSON.stringify(is)}, want ${JSON.stringify(want)}`); }
if (failed) { console.log(`post: ${failed} of ${checks.length} checks failed`); process.exitCode = 1; }
else console.log(`post: all ${checks.length} checks pass`);
