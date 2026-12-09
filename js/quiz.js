// Alıştırma motorları: yazarak cevap (10 sn sonra seçenek), çoktan seçmeli, sonuç ekranı.
import { imageFor } from './media.js';
import { syllableHTML } from './learn.js';
import { sayWord, say, stopSpeech } from './speech.js';
import { escapeHTML as esc } from './api.js';
import { store, trHTML } from './prefs.js';
import { record, celebrate, setFlag } from './progress.js';

export const HELP_AFTER = 10;

// ---------- yardımcılar ----------
export function norm(s) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`´]/g, "'").replace(/[-‐–—_]/g, ' ').replace(/[.!?,;:"]/g, '')
    .replace(/\s+/g, ' ').trim();
}
const squash = (s) => norm(s).replace(/[\s']/g, '');
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** 'correct' | 'close' | 'wrong' */
export function judge(guess, answer) {
  const g = squash(guess), a = squash(answer);
  if (!g) return 'wrong';
  if (g === a) return 'correct';
  return a.length >= 5 && lev(g, a) === 1 ? 'close' : 'wrong';
}
export const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function maskSentence(text, word) {
  const parts = word.split(/\s+/).filter(p => p.length > 2).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return parts.length ? text.replace(new RegExp(`\\b(${parts.join('|')})\\w*`, 'gi'), '_____') : text;
}
export function blanks(word) {
  return `<div class="game-blanks" aria-label="${word.length} characters">${word.split(/\s+/).map(p => `<span class="gw">${[...p].map(ch => /[a-z]/i.test(ch)
    ? '<i></i>' : `<b>${esc(ch)}</b>`).join('')}</span>`).join('')}</div>`;
}
/** Öğeyi alttaki sekme çubuğunun üstünde görünür kılar */
export function reveal(el) {
  requestAnimationFrame(() => {
    const tab = document.querySelector('.tabbar')?.getBoundingClientRect().height || 0;
    const over = el.getBoundingClientRect().bottom - (innerHeight - tab - 12);
    if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' });
  });
}
/** Aynı ders/tür öncelikli 2 çeldirici + doğru cevap */
export function pickChoices(item, pool, all, n = 3) {
  const words = item.w.split(/\s+/).length;
  const ok = (w) => norm(w.w) !== norm(item.w);
  const same = (w) => w.pos === item.pos && Math.min(w.w.split(/\s+/).length, 3) === Math.min(words, 3);
  const lesson = all.filter(w => w.lesson === item.lesson && ok(w));
  const sources = [lesson.filter(same), pool.filter(w => ok(w) && same(w)), lesson, all.filter(ok)];
  const out = [];
  for (const src of sources) {
    for (const w of shuffle(src.slice())) {
      if (out.length === n - 1) break;
      if (!out.some(o => norm(o.w) === norm(w.w))) out.push(w);
    }
    if (out.length === n - 1) break;
  }
  return shuffle([item, ...out]);
}

export function figHTML() { return '<figure class="learn-img"><div class="img-ph"></div></figure><div class="img-credit muted small"></div>'; }
/** Görseli yükler; görsel yoksa figürü kaldırır */
export function loadImg(root, item) {
  const fig = root.querySelector('.learn-img');
  if (!fig) return Promise.resolve(null);
  return imageFor(item).then(img => {
    if (!fig.isConnected) return null;
    if (!img) { fig.remove(); return null; }
    fig.classList.toggle('emoji', img.kind === 'emoji');
    fig.innerHTML = `<img src="${esc(img.src)}" alt="">`;
    fig.querySelector('img').onerror = () => fig.remove();
    const c = root.querySelector('.img-credit');
    if (c) c.innerHTML = `Image: <a href="${esc(img.link)}" target="_blank" rel="noopener">${esc(img.kind === 'emoji' ? 'OpenMoji' : img.title)}</a>${img.by ? ' · ' + esc(img.by) : ''}`;
    return img;
  });
}

export function headerHTML(back, i, n, score, streak) {
  return `<div class="slide-bar">
      <a class="back" href="${back}">‹ Practice</a>
      <span class="game-stats"><span><b>${i + 1}</b>/${n}</span><span>Score <b class="q-score">${score}</b></span>${streak >= 2 ? `<span class="streak">🔥 ${streak}</span>` : ''}</span>
    </div>
    <div class="progress"><span style="width:${(i / n) * 100}%"></span></div>`;
}

/** Cevaptan sonra kelimeyi gösteren kutu */
export function answerHTML(item, verdict, pts, nextLabel) {
  return `<div class="game-verdict">${verdict}${pts ? ` <b>+${pts}</b>` : ''}</div>
    <div class="syl-word sm q-word">${syllableHTML(item.syl || [item.w], item.stress ?? -1)}</div>
    ${item.def ? `<div class="muted small">${esc(item.def)}</div>` : ''}
    ${trHTML(item.tr)}
    <div class="learn-btns" style="margin-top:10px">
      <button type="button" class="btn q-say">🔊 Listen</button>
      <button type="button" class="btn primary q-next">${nextLabel}</button>
    </div>`;
}
export function wireAnswer(root, item, onNext) {
  const sayIt = () => sayWord([...root.querySelectorAll('.q-word .syl')], item.w).catch(() => {});
  root.querySelector('.q-say').onclick = sayIt;
  const nx = root.querySelector('.q-next');
  nx.onclick = onNext;
  nx.focus({ preventScroll: true });
  sayIt();
}

export const alive = (hashPrefix) => location.hash.startsWith(hashPrefix);

// ---------- sonuç ekranı ----------
export function endScreen(view, { mode, scope, title, score, right, total, missed = [], back, again, extra = '' }) {
  stopSpeech();
  const key = `${mode}:${scope || 'all'}`;
  const best = store.get('best', {}); const prev = best[key] || 0;
  const recordBeat = score > prev;
  if (recordBeat) { best[key] = score; store.set('best', best); }
  const ratio = total ? right / total : 0;
  const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.3 ? 1 : 0;
  if (total >= 5 && right === total) celebrate(setFlag('perfect'));
  view.innerHTML = `
    <section class="card game-end">
      <div class="muted small">${esc(title)}</div>
      <div class="stars" aria-label="${stars} stars">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></div>
      <h1 class="headword" style="font-size:30px">${score} points</h1>
      <div class="muted">${right}/${total} correct</div>
      ${recordBeat && prev ? '<div class="record">🏆 New record!</div>' : prev ? `<div class="muted small">Best: ${prev}</div>` : ''}
      ${extra}
      <div class="learn-btns" style="justify-content:center;margin-top:14px">
        <button class="btn primary" id="qAgain">Play again</button>
        <a class="btn" href="${back}">Practice</a>
      </div>
    </section>
    ${missed.length ? `<div class="section-title">Review these</div>
      <div class="word-grid">${missed.map(w => `<a class="word-tile" href="${w.lesson ? `#/ders/${w.lesson}/${w.idx + 1}` : `#/en/${encodeURIComponent(w.w)}`}">
        <div class="syl-word sm">${syllableHTML(w.syl || [w.w], w.stress ?? -1)}</div>
        ${trHTML(w.tr, { cls: 'tile-tr' })}</a>`).join('')}</div>` : ''}`;
  view.querySelector('#qAgain').onclick = again;
}

/**
 * Yazarak cevaplanan tur.
 * cfg: { mode, title, items, pool, all, back, scope, prompt(item) → html, after(root,item), afterAnswer(item, ok), onEnd(state) }
 */
export function typeRound(view, cfg) {
  const { items, pool, all, back } = cfg;
  const st = { i: 0, score: 0, streak: 0, right: 0, missed: [], marks: [] };
  const prefix = location.hash;
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; };
  window.addEventListener('hashchange', stop, { once: true });

  const ask = () => {
    stop(); stopSpeech();
    const item = items[st.i];
    view.innerHTML = `${headerHTML(back, st.i, items.length, st.score, st.streak)}
      <section class="card game-card">
        ${cfg.prompt(item)}
        ${blanks(item.w)}
        <div class="game-timer" aria-hidden="true"><span class="q-bar"></span></div>
        <div class="muted small q-hint">Options in ${HELP_AFTER}s</div>
        <form class="game-form" autocomplete="off">
          <input class="q-in" type="text" placeholder="Type the English word…" aria-label="Answer" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
          <button class="btn primary" type="submit">Check</button>
        </form>
        <div class="game-choices" hidden></div>
        <div class="game-msg" role="status" aria-live="polite"></div>
        <button type="button" class="linkish small q-pass">I don't know</button>
      </section>`;
    const card = view.querySelector('.game-card');
    const $ = (s) => card.querySelector(s);
    cfg.after?.(card, item);
    const input = $('.q-in');
    if (!cfg.noAutofocus) input.focus({ preventScroll: true });
    let helped = false, done = false;
    const t0 = Date.now();

    const openHelp = () => {
      if (helped || done) return;
      helped = true;
      $('.q-hint').textContent = 'Pick an option or keep typing';
      const box = $('.game-choices');
      box.innerHTML = pickChoices(item, pool, all).map(w => `<button type="button" class="btn choice" data-w="${esc(w.w)}">${esc(w.w)}</button>`).join('');
      box.hidden = false;
      reveal(box);
      box.querySelectorAll('.choice').forEach(b => b.onclick = () => {
        if (done) return;
        const ok = norm(b.dataset.w) === norm(item.w);
        b.classList.add(ok ? 'right' : 'wrong');
        if (!ok) [...box.children].find(x => norm(x.dataset.w) === norm(item.w))?.classList.add('right');
        finish(ok, 'choice');
      });
    };
    timer = setInterval(() => {
      if (!alive(prefix) || !card.isConnected) { stop(); return; }
      const el = (Date.now() - t0) / 1000;
      $('.q-bar').style.width = `${Math.min(100, (el / HELP_AFTER) * 100)}%`;
      if (!helped && el < HELP_AFTER) $('.q-hint').textContent = `Options in ${Math.ceil(HELP_AFTER - el)}s`;
      if (el >= HELP_AFTER) { openHelp(); stop(); }
    }, 200);

    $('.game-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (done) { next(); return; }
      const r = judge(input.value, item.w);
      if (r === 'correct') { finish(true, 'typed'); return; }
      const msg = $('.game-msg');
      msg.className = 'game-msg ' + (r === 'close' ? 'close' : 'no');
      msg.textContent = r === 'close' ? 'So close! Check the spelling.' : input.value.trim() ? 'Not quite — try again.' : 'Type an answer.';
      input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
    });
    $('.q-pass').onclick = () => { if (!done) finish(false, 'pass'); };

    function finish(ok, how) {
      done = true; stop();
      const secs = (Date.now() - t0) / 1000;
      let pts = 0;
      if (ok) {
        st.streak++; st.right++;
        pts = how === 'typed' && !helped ? 10 + Math.max(0, Math.round(HELP_AFTER - secs)) : 5;
        if (st.streak >= 3) pts += Math.min(6, (st.streak - 2) * 2);
      } else { st.streak = 0; st.missed.push(item); }
      st.marks.push(ok);
      st.score += pts;
      celebrate(record(item.w, ok, pts, { mode: cfg.mode }));
      view.querySelector('.q-score').textContent = st.score;
      $('.q-bar').style.width = '100%';
      card.classList.add(ok ? 'ok' : 'bad');
      $('.q-hint').textContent = '';
      $('.q-pass').remove();
      input.value = item.w; input.readOnly = true;
      card.querySelectorAll('.choice').forEach(b => { b.disabled = true; });
      $('.game-form button[type=submit]').textContent = 'Next';
      const msg = $('.game-msg');
      msg.className = 'game-msg ' + (ok ? 'yes' : 'no');
      msg.innerHTML = answerHTML(item, ok ? (pts >= 15 ? 'Brilliant! ⚡' : 'Correct! 🎉') : (how === 'pass' ? 'The answer is:' : 'Not this time — it\'s:'), ok ? pts : 0,
        st.i + 1 < items.length ? 'Next ›' : 'See results ›');
      wireAnswer(msg, item, next);
      reveal(msg);
      cfg.afterAnswer?.(item, ok);
    }
  };
  const next = () => { st.i++; if (st.i < items.length) ask(); else end(); };
  const end = () => {
    stop();
    if (cfg.onEnd) { cfg.onEnd(st); return; }
    endScreen(view, { mode: cfg.mode, scope: cfg.scope, title: cfg.title, score: st.score, right: st.right, total: items.length,
      missed: st.missed, back, again: cfg.again });
  };
  ask();
}

/**
 * Çoktan seçmeli tur.
 * cfg: { mode, title, items, back, scope, build(item) → {html, options:[str], answer:str, word:item}, again, timeLimit? }
 */
export function choiceRound(view, cfg) {
  const st = { i: 0, score: 0, streak: 0, right: 0, missed: [], total: 0 };
  const prefix = location.hash;
  const limit = cfg.timeLimit || 0;
  const tStart = Date.now();
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; };
  window.addEventListener('hashchange', stop, { once: true });
  const timeLeft = () => Math.max(0, limit - (Date.now() - tStart) / 1000);

  if (limit) {
    timer = setInterval(() => {
      if (!alive(prefix)) { stop(); return; }
      const bar = view.querySelector('.q-bar'); const lbl = view.querySelector('.q-time');
      if (bar) bar.style.width = `${(1 - timeLeft() / limit) * 100}%`;
      if (lbl) lbl.textContent = `${Math.ceil(timeLeft())}s`;
      if (timeLeft() <= 0) { stop(); end(); }
    }, 200);
  }

  const ask = () => {
    if (!limit && st.i >= cfg.items.length) { end(); return; }
    const item = cfg.items[st.i % cfg.items.length];
    const q = cfg.build(item);
    view.innerHTML = `${limit ? `<div class="slide-bar"><a class="back" href="${cfg.back}">‹ Practice</a>
        <span class="game-stats"><span>⏱ <b class="q-time">${Math.ceil(timeLeft())}s</b></span><span>Correct <b class="q-score">${st.right}</b></span></span></div>
        <div class="game-timer big" aria-hidden="true"><span class="q-bar" style="width:${(1 - timeLeft() / limit) * 100}%"></span></div>`
      : headerHTML(cfg.back, st.i, cfg.items.length, st.score, st.streak)}
      <section class="card game-card">
        ${q.html}
        <div class="game-choices">${q.options.map(o => `<button type="button" class="btn choice" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>
        <div class="game-msg" role="status" aria-live="polite"></div>
      </section>`;
    const card = view.querySelector('.game-card');
    q.after?.(card);
    let done = false;
    card.querySelectorAll('.choice').forEach(b => b.onclick = () => {
      if (done) return; done = true;
      const ok = norm(b.dataset.o) === norm(q.answer);
      st.total++;
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) [...card.querySelectorAll('.choice')].find(x => norm(x.dataset.o) === norm(q.answer))?.classList.add('right');
      card.querySelectorAll('.choice').forEach(x => { x.disabled = true; });
      let pts = 0;
      if (ok) { st.right++; st.streak++; pts = limit ? 10 : 10 + (st.streak >= 3 ? Math.min(6, (st.streak - 2) * 2) : 0); }
      else { st.streak = 0; if (!st.missed.includes(item)) st.missed.push(item); }
      st.score += pts;
      celebrate(record(item.w, ok, pts, { mode: cfg.mode }));
      if (limit) { setTimeout(() => { st.i++; if (timeLeft() > 0) ask(); }, ok ? 350 : 900); return; }
      card.classList.add(ok ? 'ok' : 'bad');
      const msg = card.querySelector('.game-msg');
      msg.className = 'game-msg ' + (ok ? 'yes' : 'no');
      msg.innerHTML = (q.explain || '') + answerHTML(item, ok ? 'Correct! 🎉' : 'Not this time', pts, st.i + 1 < cfg.items.length ? 'Next ›' : 'See results ›');
      wireAnswer(msg, item, () => { st.i++; ask(); });
      reveal(msg);
    });
  };
  const end = () => {
    stop();
    if (cfg.onEnd) { cfg.onEnd(st); return; }
    endScreen(view, { mode: cfg.mode, scope: cfg.scope, title: cfg.title, score: st.score, right: st.right,
      total: limit ? st.total : cfg.items.length, missed: st.missed, back: cfg.back, again: cfg.again, extra: cfg.extra?.(st) || '' });
  };
  ask();
}

export { say, stopSpeech };
