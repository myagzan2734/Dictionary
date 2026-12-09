// Ders kitabı kelimeleri: ünite → ders → kelime; ders sayfası ve sunum modu.
import { icon } from './icons.js';
import { renderLearnCard, syllableHTML, stopSpeech } from './learn.js';
import { escapeHTML as esc } from './api.js';
import { prefs, trHTML } from './prefs.js';
import { karaoke, say } from './speech.js';
import { addToReview, srsInfo, setFlag, celebrate } from './progress.js';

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

const mastery = (l) => { const n = l.words.filter(w => (srsInfo(w.w)?.box || 0) >= 3).length; return n / l.words.length; };

export async function renderBookHome(view) {
  document.title = 'Lessons — Lügat';
  view.innerHTML = `<div class="section-title" style="margin-top:4px">Lessons</div><section class="card">${'<div class="skel"></div>'.repeat(4)}</section>`;
  const d = await loadBook();
  if (!d) { view.innerHTML = '<section class="card empty">Could not load lesson data.</section>'; return; }
  const total = d.units.reduce((a, u) => a + u.lessons.reduce((b, l) => b + l.words.length, 0), 0);
  view.innerHTML = `<div class="seg"><a href="#/kurs">Course</a><a href="#/ders" class="on">Book</a><a href="#/gramer">Grammar</a></div>
    <div class="section-title" style="margin-top:4px">${total} words</div>
    <p class="small muted" style="margin:0 4px 12px">Intermediate (B1+) vocabulary by unit: syllables, pictures, patterns, example sentences and a short story for every lesson.</p>
    ${d.units.map(u => `<section class="card unit">
      <div class="unit-head"><span class="unit-no">${u.unit}</span><h2>${esc(u.title)}</h2></div>
      <div class="lesson-list">${u.lessons.map(l => { const m = mastery(l); return `<a class="lesson" href="#/ders/${l.id}">
        <span class="lesson-id">${l.id}</span>
        <span class="lesson-t"><b>${esc(l.title)}</b>${l.topic ? `<span class="muted small">${esc(l.topic)}</span>` : ''}
          ${m > 0 ? `<span class="mini-bar"><span style="width:${Math.round(m * 100)}%"></span></span>` : ''}</span>
        <span class="lesson-n">${l.words.length}</span></a>`; }).join('')}</div>
    </section>`).join('')}`;
}

export async function renderLesson(view, id) {
  const d = await loadBook();
  const f = d && findLesson(id);
  if (!f) { view.innerHTML = '<section class="card empty">Lesson not found.</section>'; return; }
  const { u, l } = f;
  document.title = `${l.id} ${l.title} — Lügat`;
  const m = mastery(l);
  view.innerHTML = `<a class="back" href="#/ders">‹ Lessons</a>
    <section class="card lesson-hero">
      <div class="muted small">Unit ${u.unit} · ${esc(u.title)}</div>
      <h1 class="headword" style="font-size:30px">${l.id} ${esc(l.title)}</h1>
      ${l.topic ? `<div class="muted">${esc(l.topic)}</div>` : ''}
      <div class="mastery"><span class="mini-bar"><span style="width:${Math.round(m * 100)}%"></span></span><span class="muted small">${Math.round(m * 100)}% learned</span></div>
      <div class="learn-btns" style="margin-top:12px">
        <a class="btn primary" href="#/ders/${l.id}/1">${icon('play', 18)} Study</a>
        <button type="button" class="btn" id="lPractice">${icon('target', 18)} Practice</button>
        ${l.story ? `<a class="btn" href="#story" id="lStory">${icon('story', 18)} Story</a>` : ''}
      </div>
    </section>
    <div class="word-grid">${l.words.map((w, i) => `<a class="word-tile" href="#/ders/${l.id}/${i + 1}">
      <div class="syl-word sm">${syllableHTML(w.syl, w.stress)}</div>
      <div class="muted small">${esc(w.pos)}</div>
      ${trHTML(w.tr, { cls: 'tile-tr' })}</a>`).join('')}</div>
    ${l.story ? storyHTML(l) : ''}`;
  view.querySelector('#lPractice').onclick = () => { prefs.scope = l.id; location.hash = '#/pratik'; };
  view.querySelector('#lStory')?.addEventListener('click', (e) => { e.preventDefault(); view.querySelector('#story').scrollIntoView({ behavior: 'smooth' }); });
  if (l.story) wireStory(view, l);
}

// ---------- mini hikâye ----------
function storyHTML(l) {
  const words = l.words.slice().sort((a, b) => b.w.length - a.w.length);
  const mark = (text) => {
    let html = esc(text);
    const used = new Set();
    for (const w of words) {
      const parts = w.w.split(/\s+/);
      const re = new RegExp(`\\b(${parts.map(p => esc(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (parts.length === 1 && p.length > 3 ? '\\w*' : '\\w*')).join('\\s+')})\\b([.,!?;:]?)`, 'i');
      if (used.has(w.w)) continue;
      html = html.replace(re, (mm, g, punct, off, str) => {
        if (/<[^>]*$/.test(str.slice(0, off))) return mm;          // etiket içindeyse dokunma
        used.add(w.w);
        return `<span class="nw"><button type="button" class="sw" data-w="${esc(w.w)}">${g}</button>${punct}</span>`;
      });
    }
    return html;
  };
  return `<section class="card story" id="story">
    <div class="story-head"><span class="learn-label">Story</span><button type="button" class="btn st-play">🔊 Listen</button></div>
    <h2 class="story-title">${esc(l.story.title)}</h2>
    ${l.story.sentences.map((s, i) => `<div class="story-s"><p class="sent" data-text="${esc(s.en)}" data-i="${i}">${mark(s.en)}</p>${trHTML(s.tr, { cls: 'sent-tr' })}</div>`).join('')}
    <div class="word-pop" hidden></div>
    <p class="muted small">Tap a highlighted word to see what it means.</p>
    <button type="button" class="btn primary wide st-done">I've read it ✓</button>
  </section>`;
}

function wireStory(view, l) {
  const box = view.querySelector('#story');
  const pop = box.querySelector('.word-pop');
  const byW = new Map(l.words.map(w => [w.w, w]));
  box.querySelectorAll('.sw').forEach(b => b.onclick = () => {
    const w = byW.get(b.dataset.w);
    box.querySelectorAll('.sw.on').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    pop.innerHTML = `<div class="syl-word sm">${syllableHTML(w.syl, w.stress)}</div>
      ${w.def ? `<div class="small">${esc(w.def)}</div>` : ''}${trHTML(w.tr)}
      <div class="learn-btns"><button type="button" class="btn wp-say">🔊</button>
      <a class="btn" href="#/ders/${l.id}/${l.words.indexOf(w) + 1}">Open card ›</a>
      <button type="button" class="btn wp-x" aria-label="Close">×</button></div>`;
    pop.hidden = false;
    b.closest('.story-s').after(pop);
    pop.querySelector('.wp-say').onclick = () => say(w.w, 'en-GB', { rate: 0.85 });
    pop.querySelector('.wp-x').onclick = () => { pop.hidden = true; b.classList.remove('on'); };
    say(w.w, 'en-GB', { rate: 0.85 });
  });
  let playing = false;
  box.querySelector('.st-play').onclick = async (e) => {
    const btn = e.currentTarget;
    if (playing) { playing = false; window.speechSynthesis?.cancel(); btn.textContent = '🔊 Listen'; return; }
    playing = true; btn.textContent = '■ Stop';
    for (const p of box.querySelectorAll('.sent')) {
      if (!playing || !p.isConnected) break;
      await karaoke(p, p.dataset.text, 'en-GB', 0.85);
    }
    playing = false; if (btn.isConnected) btn.textContent = '🔊 Listen';
  };
  box.querySelector('.st-done').onclick = (e) => {
    (l.story.used || []).forEach(w => addToReview(w));
    celebrate(setFlag('story'));
    e.currentTarget.textContent = 'Added the story words to your review ✓';
    e.currentTarget.disabled = true;
  };
}

export async function renderSlide(view, id, n, opts) {
  const d = await loadBook();
  const f = d && findLesson(id);
  if (!f) { view.innerHTML = '<section class="card empty">Lesson not found.</section>'; return; }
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
      <a class="btn" href="#/ders/${l.id}/${i > 1 ? i - 1 : l.words.length}" aria-label="Previous">‹ Prev</a>
      <a class="btn" href="#/en/${encodeURIComponent(w.w)}">Dictionary</a>
      <a class="btn primary" href="#/ders/${l.id}/${i < l.words.length ? i + 1 : 1}" aria-label="Next">Next ›</a>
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
