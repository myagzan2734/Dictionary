// Ders kitabı kelimeleri: ünite → ders → kelime; ders sayfası ve sunum modu.
import { renderLearnCard, syllableHTML, stopSpeech } from './learn.js';
import { escapeHTML as esc } from './api.js';

let book = null, index = null, loading = null;

export function loadBook() {
  if (book) return Promise.resolve(book);
  if (!loading) {
    loading = fetch('data/book.json').then(r => r.json()).then(d => {
      book = d;
      index = new Map();
      for (const u of d.units) for (const l of u.lessons) l.words.forEach((w, i) => {
        w.lesson = l.id; w.idx = i;
        const k = w.w.toLowerCase();
        if (!index.has(k)) index.set(k, w);
      });
      return d;
    }).catch(() => { loading = null; return null; });
  }
  return loading;
}

export async function findBookItem(word) {
  await loadBook();
  return index?.get(word.toLowerCase().trim()) || null;
}

function findLesson(id) {
  for (const u of book.units) for (const l of u.lessons) if (l.id === id) return { u, l };
  return null;
}

export async function renderBookHome(view) {
  document.title = 'Dersler — Lügat';
  view.innerHTML = `<div class="section-title" style="margin-top:4px">Dersler</div><section class="card">${'<div class="skel"></div>'.repeat(4)}</section>`;
  const d = await loadBook();
  if (!d) { view.innerHTML = '<section class="card empty">Ders verisi yüklenemedi.</section>'; return; }
  const total = d.units.reduce((a, u) => a + u.lessons.reduce((b, l) => b + l.words.length, 0), 0);
  view.innerHTML = `<div class="section-title" style="margin-top:4px">Dersler · ${total} kelime</div>
    <p class="small muted" style="margin:0 4px 12px">Orta seviye (B1+) ders kitabının ünitelerine göre kelimeler. Her kelime için heceli telaffuz, görsel, kalıplar ve örnek cümleler.</p>
    ${d.units.map(u => `<section class="card unit">
      <div class="unit-head"><span class="unit-no">${u.unit}</span><h2>${esc(u.title)}</h2></div>
      <div class="lesson-list">${u.lessons.map(l => `<a class="lesson" href="#/ders/${l.id}">
        <span class="lesson-id">${l.id}</span>
        <span class="lesson-t"><b>${esc(l.title)}</b>${l.topic ? `<span class="muted small">${esc(l.topic)}</span>` : ''}</span>
        <span class="lesson-n">${l.words.length}</span></a>`).join('')}</div>
    </section>`).join('')}`;
}

export async function renderLesson(view, id) {
  const d = await loadBook();
  const f = d && findLesson(id);
  if (!f) { view.innerHTML = '<section class="card empty">Ders bulunamadı.</section>'; return; }
  const { u, l } = f;
  document.title = `${l.id} ${l.title} — Lügat`;
  view.innerHTML = `<a class="back" href="#/ders">‹ Dersler</a>
    <section class="card lesson-hero">
      <div class="muted small">Ünite ${u.unit} · ${esc(u.title)}</div>
      <h1 class="headword" style="font-size:30px">${l.id} ${esc(l.title)}</h1>
      ${l.topic ? `<div class="muted">${esc(l.topic)}</div>` : ''}
      <div class="learn-btns" style="margin-top:12px">
        <a class="btn primary" href="#/ders/${l.id}/1">▶ Sunum modu</a>
        <a class="btn" href="#/oyun/${l.id}">🎯 Bu dersle oyna</a>
      </div>
    </section>
    <div class="word-grid">${l.words.map((w, i) => `<a class="word-tile" href="#/ders/${l.id}/${i + 1}">
      <div class="syl-word sm">${syllableHTML(w.syl, w.stress)}</div>
      <div class="muted small">${esc(w.pos)}</div>
      <div class="tile-tr">${esc(w.tr)}</div></a>`).join('')}</div>`;
}

export async function renderSlide(view, id, n, opts) {
  const d = await loadBook();
  const f = d && findLesson(id);
  if (!f) { view.innerHTML = '<section class="card empty">Ders bulunamadı.</section>'; return; }
  const { l } = f;
  const i = Math.min(Math.max(1, n), l.words.length);
  const w = l.words[i - 1];
  document.title = `${w.w} · ${l.id} — Lügat`;
  view.innerHTML = `<div class="slide-bar">
      <a class="back" href="#/ders/${l.id}">‹ ${l.id} ${esc(l.title)}</a>
      <span class="muted small">${i} / ${l.words.length}</span>
    </div>
    <div class="progress"><span style="width:${(i / l.words.length) * 100}%"></span></div>
    <div id="slideCard" class="slide"></div>
    <div class="slide-nav">
      <a class="btn" href="#/ders/${l.id}/${i > 1 ? i - 1 : l.words.length}" aria-label="Önceki">‹ Önceki</a>
      <a class="btn" href="#/en/${encodeURIComponent(w.w)}">Sözlük</a>
      <a class="btn primary" href="#/ders/${l.id}/${i < l.words.length ? i + 1 : 1}" aria-label="Sonraki">Sonraki ›</a>
    </div>`;
  renderLearnCard(view.querySelector('#slideCard'), w, opts);

  // klavye ve kaydırma ile gezinme
  const go = (k) => { stopSpeech(); location.hash = `#/ders/${l.id}/${k}`; };
  const prev = () => go(i > 1 ? i - 1 : l.words.length), next = () => go(i < l.words.length ? i + 1 : 1);
  const onKey = (e) => {
    if (!location.hash.startsWith(`#/ders/${l.id}/`) || /input|textarea/i.test(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev();
    else if (e.key === ' ') { e.preventDefault(); view.querySelector('[data-act="spell"]')?.click(); }
  };
  document.addEventListener('keydown', onKey);
  let x0 = null, y0 = null;
  const card = view.querySelector('#slideCard');
  card.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  card.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? next : prev)();
    x0 = null;
  });
  window.addEventListener('hashchange', () => document.removeEventListener('keydown', onKey), { once: true });
}
