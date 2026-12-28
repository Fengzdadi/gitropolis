// What goes with a city when it's posted: the words are there to read first, to swap for others, or to
// change, and only then sent somewhere. X opens with them written, the system's own sheet hands them to any
// other app, and they can be copied with the link for everywhere else. Nothing's posted from here.
import { tr } from './words.js';
import { fits, left, toX } from './post.js';

// ways: [{ label, lines }] (post.js), the first is the one it opens on; link: what goes under them.
// picture: { blob, name } goes along where it can, and film: it's one X can't be handed. closed() after
export function openWords({ ways, link, picture = null, film = false, closed }) {
  document.getElementById('post-dialog')?.remove();
  const was = document.activeElement, box = document.createElement('div');
  box.id = 'post-dialog';
  box.innerHTML = `<div class="card-panel" role="dialog" aria-modal="true" aria-label="${tr('Share', '分享')}" tabindex="-1">
    <div class="card-head"><b>${tr('share', '分享')}</b><button class="card-x" aria-label="${tr('Close', '关闭')}">×</button></div>
    <div class="post-ways" role="group" aria-label="${tr('What it says', '选一条文案')}"></div>
    <textarea rows="3" spellcheck="false" aria-label="${tr('The words, to change as you like', '文案，可以改')}"></textarea>
    <div class="post-under"><span class="post-link"></span><span class="post-left" aria-live="polite"></span></div>
    <div class="card-actions"><button data-a="x" class="main">${tr('post on X', '发到 X')}</button><button data-a="text">${tr('copy text', '复制文案')}</button><button data-a="link">${tr('copy link', '复制链接')}</button><button data-a="more" hidden>${tr('other apps…', '其他应用…')}</button>
      <small class="card-note" hidden></small></div></div>`;
  document.body.append(box);
  const $ = s => box.querySelector(s), text = $('textarea');
  // (what's been changed in one of them is still there after a look at the others)
  const words = ways.map(w => fits(w.lines));
  let way = 0;
  const show = () => {
    const room = left(text.value);
    $('.post-left').textContent = room < 0 ? tr(`${-room} too many for X`, `X 上超出 ${-room}`) : tr(`${room} left on X`, `X 上还剩 ${room}`);
    $('.post-left').classList.toggle('over', room < 0);
  };
  const pick = i => {
    way = i; text.value = words[i]; text.scrollTop = 0;
    box.querySelectorAll('[data-w]').forEach(b => { const on = +b.dataset.w === i; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    show();
  };
  $('.post-ways').hidden = ways.length < 2;
  $('.post-ways').append(...ways.map(({ label }, i) => {
    const b = document.createElement('button');
    b.dataset.w = i; b.textContent = label; b.onclick = () => pick(i);
    return b;
  }));
  text.oninput = () => { words[way] = text.value; show(); };
  $('.post-link').textContent = link.replace(/^https?:\/\//, '');
  if (picture || film) {
    $('.card-note').hidden = false;
    $('.card-note').textContent = film ? tr("X can't be handed a film: download it, then add it there", 'X 不能自动带上动图和视频，先下载，再到那边添加')
      : tr('post on X copies the picture too: paste it there to add it', '点“发到 X”会顺便复制这张图，到那边粘贴就能附上');
  }

  const close = () => { box.remove(); removeEventListener('keydown', onKey, true); was?.focus?.(); closed?.(); };
  // (its keys are its own: neither the city nor what it was opened from hears them)
  const onKey = e => {
    e.stopPropagation();
    if (e.isComposing) return; // (Escape puts away what's being typed in Chinese, not this)
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const all = [...box.querySelectorAll('button, textarea')].filter(b => b.offsetWidth), i = all.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
  };
  addEventListener('keydown', onKey, true);
  // (a drag that began in the words and ended outside isn't a click beside the panel)
  let from = null;
  box.onpointerdown = e => { from = e.target; };
  box.onclick = e => { if (e.target === box && from === box) close(); };
  $('.card-x').onclick = close;
  const flash = (b, msg) => { b.dataset.was ??= b.textContent; b.textContent = msg; clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = b.dataset.was; }, 1600); };
  const whole = () => [text.value.trim(), link].filter(Boolean).join('\n');
  const copy = async (b, what, done) => {
    try { await navigator.clipboard.writeText(what); flash(b, done); } catch { prompt(tr('Copy this:', '复制这段：'), what); }
  };
  // (a browser may stop a page from opening another once it has waited for the copying: pressed again, there's
  // nothing left to wait for)
  let copied = false;
  $('[data-a=x]').onclick = async e => {
    const b = e.currentTarget;
    if (picture && !copied) { copied = true; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture.blob })]); } catch { /* the link has a picture of its own */ } }
    if (!toX(whole())) flash(b, tr('press again', '再点一下'));
  };
  $('[data-a=text]').onclick = e => copy(e.currentTarget, whole(), tr('copied', '已复制'));
  $('[data-a=link]').onclick = e => copy(e.currentTarget, link, tr('link copied', '链接已复制'));
  const files = picture && [new File([picture.blob], picture.name, { type: picture.blob.type })], withFile = files && navigator.canShare?.({ files });
  $('[data-a=more]').hidden = !navigator.share;
  $('[data-a=more]').onclick = async () => {
    try { await navigator.share({ ...(withFile && { files }), text: text.value.trim(), url: link }); } catch { /* cancelled */ }
  };
  // (as tall as the longest of them takes, so nothing jumps from one to the next; past that it scrolls)
  let tall = 0;
  for (const w of words) { text.value = w; tall = Math.max(tall, text.scrollHeight); }
  text.style.height = `min(${tall + 6}px, 40vh)`;
  pick(0);
  $('.card-panel').focus();
}
