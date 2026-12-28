// What to say when a city is posted somewhere: a few short lines with the counts that are on its card, in
// English or Chinese (lang), for whoever's posting it to change. Nothing's sent from here: X opens with it
// written, and it's theirs to post.
const n = v => v.toLocaleString('en'), up = s => s[0].toUpperCase() + s.slice(1);
const of = (v, one, more = `${one}s`) => `${n(v)} ${v === 1 ? one : more}`;
// (somebody's name or a repo's isn't a mention of whoever goes by it on X)
const plain = s => s.replace(/@/g, '@\u200b');

// a year in review (year.js's): what it's called and why, else what kind of year it was; and its counts
export function yearPost(y, repo, lang) {
  const zh = lang === 'zh', { name, proof, title, reason } = zh ? y.zh : y, [what, why] = name ? [name, proof] : [title, reason];
  const more = y.part ? '+' : '';
  return zh ? [`${plain(repo)} 的 ${y.year} 年，盖成了一座像素城市，一个文件一栋楼`, `${what}${why && `：${why}`}`,
    [y.people && `${n(y.people)} 人`, `${n(y.commits)}${more} 次提交`, y.built && `新盖 ${n(y.built)} 栋`, y.torn && `拆了 ${n(y.torn)} 栋`].filter(Boolean).join('，')]
    : [`${plain(repo)} in ${y.year}, as a pixel-art city with a building for every file`, `${up(what)}${why && `: ${why}`}`,
      [y.people && of(y.people, 'person', 'people'), `${n(y.commits)}${more} commit${y.commits === 1 && !more ? '' : 's'}`, y.built && `${of(y.built, 'building')} up`, y.torn && `${n(y.torn)} down`].filter(Boolean).join(', ')];
}
// one page of it, as it's on the screen (its words are in the reader's language already)
export const pagePost = (page, year, repo, lang) => lang === 'zh' ? [`${plain(repo)} 的 ${year} 年回顾`, `${page.kicker}：${page.big}`, page.lines.join('')]
  : [`${plain(repo)}, ${year} in review`, `${up(page.kicker)}: ${page.big}`, page.lines.join(' ')];
// somebody's buildings (main.js's personInfo): what they're called, when they've a title
export function personPost(p, repo, lang) {
  const zh = lang === 'zh', name = plain(p.name), where = plain(repo);
  const part = zh ? `${where} 的 ${n(p.of)} 栋楼里，有 ${n(p.n)} 栋${p.most ? `数 ${name} 提交最多` : `是 ${name} 盖的`}` : `${name} ${p.most ? 'made the most commits on' : 'built'} ${n(p.n)} of the ${of(p.of, 'building')} in ${where}`;
  return p.title ? [zh ? `${name} 在 ${where} 的称号：${p.title}` : `${name} in ${where}: ${p.title}`, p.proof, part] : [part];
}
// the whole city: what it's built like, and how big it is (stats: [count, of what]; not its commits, which are
// only those to files still standing, and can be fewer than a year in review counts in one year)
export function cityPost(info, repo, lang) {
  const zh = lang === 'zh', size = info.stats.slice(0, 2).map(([v, what]) => `${n(v)} ${what}`).join(zh ? '，' : ', ');
  return [zh ? `${plain(repo)} 盖成像素城市，建得像${info.phrase}` : `${plain(repo)} as a pixel-art city, built like ${info.phrase}`, size];
}

// How long X says a post is: Chinese counts double, and any link is 23. Lines are left off, the last first,
// till there's room for the link
export const weigh = s => [...s].reduce((w, c) => { const k = c.codePointAt(0); return w + (k <= 4351 || k >= 8192 && k <= 8205 || k >= 8208 && k <= 8223 || k >= 8242 && k <= 8247 ? 1 : 2); }, 0);
const ROOM = 280 - 23 - 1;
export function fits(lines) {
  const l = lines.filter(Boolean);
  while (l.length > 1 && weigh(l.join('\n')) > ROOM) l.pop();
  const first = [...l.join('\n')];
  if (weigh(first.join('')) > ROOM) { while (weigh(first.join('')) > ROOM - 2) first.pop(); first.push('…'); }
  return first.join('');
}
export const xLink = (lines, link) => `https://x.com/intent/post?text=${encodeURIComponent(`${fits(lines)}\n${link}`)}`;
// opens it, and says whether the browser let it
export function toX(lines, link) {
  const w = open(xLink(lines, link), '_blank');
  if (w) w.opener = null;
  return !!w;
}
