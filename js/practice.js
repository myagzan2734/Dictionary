// Practice: günlük tekrar, günün meydan okuması ve 8 alıştırma modu tek bir merkezde.
import { icon } from './icons.js';
import { findCourseWord, courseNext } from './course.js';
import { loadBook, findBookItem } from './book.js';
import { imageFor } from './media.js';
import { syllableHTML } from './learn.js';
import { sayWord, say, stopSpeech } from './speech.js';
import { escapeHTML as esc } from './api.js';
import { store, prefs, trHTML } from './prefs.js';
import {
  dueWords, addToReview, srsInfo, record, celebrate, setFlag, todayStats, streak, dayKey,
} from './progress.js';
import {
  typeRound, choiceRound, endScreen, figHTML, loadImg, headerHTML, answerHTML, wireAnswer,
  shuffle, norm, reveal, maskSentence, alive, blanks,
} from './quiz.js';

const BACK = '#/pratik';
export const MODES = [
  { id: 'guess', icon: 'photo', name: 'Picture Guess', desc: 'See it, read the clue, type the word' },
  { id: 'define', icon: 'book', name: 'Definition', desc: 'Guess the word from its meaning' },
  { id: 'listen', icon: 'headphones', name: 'Listen & Type', desc: 'Hear the word and spell it' },
  { id: 'say', icon: 'mic', name: 'Say It', desc: 'Practise your pronunciation' },
  { id: 'build', icon: 'puzzle', name: 'Build a Sentence', desc: 'Put the words in order' },
  { id: 'family', icon: 'family', name: 'Word Family', desc: 'Choose the right form' },
  { id: 'match', icon: 'cards', name: 'Memory Match', desc: 'Match pictures and words' },
  { id: 'sprint', icon: 'timer', name: '60-Second Sprint', desc: 'How many can you get?' },
];
const ROUND = 10;

// ---------- veri ----------
function uniqueWords(d, scope = '') {
  const seen = new Set(), out = [];
  for (const u of d.units) {
    if (scope && !scope.includes('.') && String(u.unit) !== scope) continue;
    for (const l of u.lessons) {
      if (scope.includes('.') && l.id !== scope) continue;
      for (const w of l.words) { const k = w.w.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(w); } }
    }
  }
  return out;
}
export function scopeName(d, scope) {
  if (!scope) return 'All lessons';
  if (scope.includes('.')) { for (const u of d.units) for (const l of u.lessons) if (l.id === scope) return `Lesson ${l.id} · ${l.title}`; }
  const u = d.units.find(x => String(x.unit) === scope);
  return u ? `Unit ${u.unit} · ${u.title}` : 'All lessons';
}
function scopeSelect(d, scope) {
  return `<label class="scope"><span class="muted small">Words from</span>
    <select id="scopeSel">
      <option value="">All lessons</option>
      ${d.units.map(u => `<optgroup label="Unit ${u.unit} · ${esc(u.title)}">
        <option value="${u.unit}"${scope === String(u.unit) ? ' selected' : ''}>Whole unit ${u.unit}</option>
        ${u.lessons.map(l => `<option value="${l.id}"${scope === l.id ? ' selected' : ''}>${l.id} ${esc(l.title)}</option>`).join('')}
      </optgroup>`).join('')}
    </select></label>`;
}
/** Yeni kelimeleri önce, sonra tekrar zamanı gelmişleri öne alır */
function pickRound(pool, n = ROUND, filter = () => true) {
  const list = pool.filter(filter);
  const weight = (w) => { const s = srsInfo(w.w); return s ? s.box + Math.random() * 2 : Math.random() * 1.5; };
  return list.map(w => [weight(w), w]).sort((a, b) => a[0] - b[0]).slice(0, n * 2).map(x => x[1]).sort(() => Math.random() - 0.5).slice(0, n);
}

// ---------- merkez ----------
export async function renderPractice(view) {
  document.title = 'Practice — Lügat';
  const d = await loadBook();
  if (!d) { view.innerHTML = '<section class="card empty">Could not load lesson data.</section>'; return; }
  let scope = prefs.scope;
  const due = dueWords().length;
  const t = todayStats(); const goal = prefs.goal; const pct = Math.min(1, t.answers / goal);
  const daily = store.get('daily', {})[dayKey()];
  const best = store.get('best', {});
  const next = await courseNext();
  view.innerHTML = `
    <section class="card today">
      <div class="ring" style="--p:${pct}" aria-label="Daily goal ${t.answers} of ${goal}"><span>${Math.min(t.answers, goal)}<small>/${goal}</small></span></div>
      <div class="today-body">
        <div class="today-top"><b>Today</b><span class="streak-pill" title="Day streak">🔥 ${streak()}</span></div>
        <div class="muted small">${pct >= 1 ? 'Daily goal reached — great job!' : `${goal - Math.min(t.answers, goal)} more answers to reach your goal`}</div>
        <a class="btn primary" href="#/pratik/review">${due ? `Review ${due} word${due > 1 ? 's' : ''}` : 'Learn new words'}</a>
      </div>
    </section>
    <a class="card daily-card" href="#/pratik/daily">
      <span class="tile-ico">${icon('calendar', 24)}</span>
      <span><b>Daily challenge</b><span class="muted small">${daily ? `Done today · ${daily.right}/5 · ${daily.score} pts` : '5 words, same for everyone today'}</span></span>
      <span class="promo-arrow">${daily ? '✓' : '›'}</span>
    </a>
    <a class="card daily-card course-card" href="${next ? next.href : '#/kurs'}">
      <span class="tile-ico">${icon('story', 24)}</span>
      <span><b>${next ? 'Continue the course' : 'A1–C1 course'}</b><span class="muted small">${next ? esc(next.label) : 'Find your level and follow a daily route'}</span></span>
      <span class="promo-arrow">›</span>
    </a>
    <div class="section-head"><div class="section-title">Games</div>${scopeSelect(d, scope)}</div>
    <div class="mode-grid">${MODES.map(m => {
      const b = best[`${m.id}:${scope || 'all'}`];
      return `<a class="mode-tile t${MODES.indexOf(m) % 6}" href="#/pratik/${m.id}"><span class="tile-ico">${icon(m.icon)}</span><b>${m.name}</b>
        <span class="muted small">${m.desc}</span>${b ? `<span class="tile-best">Best ${b}</span>` : ''}</a>`;
    }).join('')}</div>
    <p class="muted small center">${uniqueWords(d, scope).length} words · ${esc(scopeName(d, scope))}</p>`;
  view.querySelector('#scopeSel').onchange = (e) => { prefs.scope = e.target.value; renderPractice(view); };
}

// ---------- modlar ----------
export async function renderMode(view, mode) {
  const d = await loadBook();
  if (!d) { view.innerHTML = '<section class="card empty">Could not load lesson data.</section>'; return; }
  const scope = mode === 'daily' ? '' : prefs.scope;
  const pool = uniqueWords(d, scope);
  const all = uniqueWords(d, '');
  const m = MODES.find(x => x.id === mode);
  document.title = `${m?.name || 'Practice'} — Lügat`;
  const title = `${m?.name || ''} · ${scopeName(d, scope)}`;
  const again = () => renderMode(view, mode);
  const base = { mode, scope, pool, all, back: BACK, title, again };

  switch (mode) {
    case 'guess':
      return typeRound(view, { ...base, items: pickRound(pool),
        prompt: (it) => `${figHTML()}<div class="game-clue">${(it.clue || [maskSentence(it.examples?.[0]?.en || '', it.w)]).map(s => `<p>${esc(s)}</p>`).join('')}</div>`,
        after: (card, it) => loadImg(card, it) });
    case 'define':
      return typeRound(view, { ...base, items: pickRound(pool, ROUND, w => w.def),
        prompt: (it) => `<div class="q-label">Definition${it.pos ? ` · <i>${esc(it.pos)}</i>` : ''}</div><div class="game-def">${esc(it.def)}</div>` });
    case 'listen':
      return typeRound(view, { ...base, items: pickRound(pool), noAutofocus: true,
        prompt: () => `<div class="listen-box"><button type="button" class="listen-btn" aria-label="Play">🔊</button>
          <button type="button" class="btn slow-btn">🐢 Slow</button></div><p class="muted small center">Listen and type what you hear</p>`,
        after: (card, it) => {
          const play = (rate) => say(it.w, 'en-GB', { rate });
          card.querySelector('.listen-btn').onclick = () => play(0.85);
          card.querySelector('.slow-btn').onclick = () => play(0.5);
          setTimeout(() => { if (card.isConnected) { play(0.85); card.querySelector('.q-in').focus({ preventScroll: true }); } }, 300);
        } });
    case 'family': return familyMode(view, base);
    case 'sprint': return sprintMode(view, base);
    case 'build': return buildMode(view, base);
    case 'match': return matchMode(view, base);
    case 'say': return sayMode(view, base);
    case 'review': return reviewMode(view, base);
    case 'daily': return dailyMode(view, base);
    default: location.hash = BACK;
  }
}

// --- Kelime ailesi ---
// Seçenekler aynı ailenin farklı türdeki biçimleri (eş anlamlı aynı türdeki biçimler karışmasın)
function familyQuestion(it) {
  for (const t of shuffle(it.fam.slice())) {
    const opts = it.fam.filter(x => x === t || (x.pos && t.pos && x.pos !== t.pos));
    if (opts.length >= 2) return { t, opts };
  }
  return null;
}
function familyMode(view, base) {
  const items = pickRound(base.pool, ROUND, w => w.fam && familyQuestion(w));
  if (!items.length) { view.innerHTML = emptyMsg('No word families in this selection. Try "All lessons".'); return; }
  choiceRound(view, { ...base, items,
    build: (it) => {
      const { t, opts } = familyQuestion(it);
      const re = new RegExp(`\\b${t.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      const sent = esc(t.s).replace(re, '<span class="fill-gap">_____</span>');
      return { html: `<div class="q-label">Choose the right form</div><div class="game-def">${sent}</div>`,
        options: shuffle(opts.map(o => o.f)), answer: t.f,
        explain: `<div class="game-def small-def">${esc(t.s)}</div>` };
    } });
}

// --- 60 saniye ---
function sprintMode(view, base) {
  const items = shuffle(base.pool.filter(w => w.def || w.clue).slice());
  choiceRound(view, { ...base, items, timeLimit: 60,
    build: (it) => {
      const opts = pickOptions(it, base);
      return { html: `<div class="game-def">${esc(it.def || it.clue[0])}</div>`, options: opts.map(o => o.w), answer: it.w };
    },
    extra: (st) => { if (st.right >= 15) celebrate(setFlag('sprint15')); return '<div class="muted small">Answers in 60 seconds</div>'; } });
}
function pickOptions(it, base) {
  const others = shuffle(base.pool.filter(w => w !== it && w.pos === it.pos)).slice(0, 2);
  while (others.length < 2) { const r = base.all[Math.floor(Math.random() * base.all.length)]; if (r !== it && !others.includes(r)) others.push(r); }
  return shuffle([it, ...others]);
}

// --- Cümle kurma ---
function buildMode(view, base) {
  const cands = [];
  for (const w of shuffle(base.pool.slice())) {
    const ex = [...(w.examples || []), ...(w.patterns || []).map(p => ({ en: p.ex, tr: p.tr }))]
      .filter(e => e.en && e.en.split(/\s+/).length >= 4 && e.en.split(/\s+/).length <= 11);
    if (ex.length) cands.push({ item: w, ex: ex[Math.floor(Math.random() * ex.length)] });
    if (cands.length >= 6) break;
  }
  const st = { i: 0, score: 0, right: 0, missed: [], streak: 0 };
  const ask = () => {
    if (st.i >= cands.length) {
      return endScreen(view, { ...base, score: st.score, right: st.right, total: cands.length, missed: st.missed });
    }
    const { item, ex } = cands[st.i];
    const words = ex.en.replace(/\s+/g, ' ').trim().split(' ');
    let pool = shuffle(words.map((t, k) => ({ t, k })));
    if (pool.every((p, k) => p.k === k)) pool = pool.reverse();
    const picked = [];
    let hints = 0, done = false;
    view.innerHTML = `${headerHTML(BACK, st.i, cands.length, st.score, st.streak)}
      <section class="card game-card">
        <div class="q-label">Put the words in order</div>
        ${trHTML(ex.tr, { cls: 'build-tr' })}
        <div class="build-line" aria-label="Your sentence"></div>
        <div class="build-pool"></div>
        <div class="learn-btns">
          <button type="button" class="btn primary b-check">Check</button>
          <button type="button" class="btn b-hint">💡 Hint</button>
          <button type="button" class="linkish small b-skip">Skip</button>
        </div>
        <div class="game-msg" role="status" aria-live="polite"></div>
      </section>`;
    const card = view.querySelector('.game-card');
    const line = card.querySelector('.build-line'), poolEl = card.querySelector('.build-pool');
    const draw = () => {
      line.innerHTML = picked.map((p, k) => `<button type="button" class="tok on" data-k="${k}">${esc(p.t)}</button>`).join('') || '<span class="muted small">Tap the words below</span>';
      poolEl.innerHTML = pool.map((p, k) => `<button type="button" class="tok" data-k="${k}">${esc(p.t)}</button>`).join('');
      line.querySelectorAll('.tok').forEach(b => b.onclick = () => { if (done) return; pool.push(...picked.splice(+b.dataset.k)); draw(); });
      poolEl.querySelectorAll('.tok').forEach(b => b.onclick = () => { if (done) return; picked.push(pool.splice(+b.dataset.k, 1)[0]); draw(); });
    };
    draw();
    const finish = (ok) => {
      done = true;
      const pts = ok ? Math.max(2, 10 - hints * 3) : 0;
      if (ok) { st.right++; st.streak++; } else { st.streak = 0; st.missed.push(item); }
      st.score += pts;
      celebrate(record(item.w, ok, pts, { mode: 'build' }));
      card.classList.add(ok ? 'ok' : 'bad');
      line.innerHTML = `<p class="sent">${esc(ex.en)}</p>`; poolEl.innerHTML = '';
      card.querySelector('.learn-btns').remove();
      const msg = card.querySelector('.game-msg');
      msg.className = 'game-msg ' + (ok ? 'yes' : 'no');
      msg.innerHTML = answerHTML(item, ok ? 'Correct! 🎉' : 'Here is the sentence', pts, st.i + 1 < cands.length ? 'Next ›' : 'See results ›');
      wireAnswer(msg, item, () => { st.i++; ask(); });
      say(ex.en, 'en-GB', { rate: 0.9 });
      reveal(msg);
    };
    card.querySelector('.b-check').onclick = () => {
      if (pool.length) { msgOnly(card, 'Use all the words first.'); return; }
      if (norm(picked.map(p => p.t).join(' ')) === norm(ex.en)) finish(true);
      else { msgOnly(card, 'Not quite — try another order.'); line.classList.remove('shake'); void line.offsetWidth; line.classList.add('shake'); }
    };
    card.querySelector('.b-hint').onclick = () => {
      // ilk yanlış konumu düzelt
      let k = 0; while (k < picked.length && norm(picked[k].t) === norm(words[k])) k++;
      pool.push(...picked.splice(k));
      const idx = pool.findIndex(p => norm(p.t) === norm(words[k]));
      if (idx >= 0) { picked.push(pool.splice(idx, 1)[0]); hints++; draw(); }
    };
    card.querySelector('.b-skip').onclick = () => finish(false);
  };
  ask();
}
function msgOnly(card, text) { const m = card.querySelector('.game-msg'); m.className = 'game-msg no'; m.textContent = text; }

// --- Hafıza eşleştirme ---
async function matchMode(view, base) {
  view.innerHTML = `<section class="card">${'<div class="skel"></div>'.repeat(3)}</section>`;
  const picks = [];
  for (const w of shuffle(base.pool.slice())) {
    const img = await imageFor(w);
    if (img) picks.push({ w, img });
    if (picks.length === 6) break;
  }
  if (picks.length < 3) { view.innerHTML = emptyMsg('Not enough pictures here. Try "All lessons".'); return; }
  const cards = shuffle(picks.flatMap((p, id) => [{ id, kind: 'img', p }, { id, kind: 'word', p }]));
  let open = [], found = 0, moves = 0; const t0 = Date.now(); let lock = false;
  view.innerHTML = `<div class="slide-bar"><a class="back" href="${BACK}">‹ Practice</a>
      <span class="game-stats"><span>Moves <b class="m-moves">0</b></span><span>Pairs <b class="m-found">0</b>/${picks.length}</span></span></div>
    <div class="match-grid">${cards.map((c, k) => `<button type="button" class="mcard" data-k="${k}" aria-label="Card">
      <span class="mback">?</span><span class="mface ${c.kind}">${c.kind === 'img'
        ? `<img src="${esc(c.p.img.src)}" alt="">` : `<b>${esc(c.p.w.w)}</b>`}</span></button>`).join('')}</div>
    <p class="muted small center">Find the picture that goes with each word.</p>`;
  view.querySelectorAll('.mcard').forEach(b => b.onclick = () => {
    if (lock || b.classList.contains('flip')) return;
    b.classList.add('flip'); open.push(b);
    if (open.length < 2) return;
    moves++; view.querySelector('.m-moves').textContent = moves;
    const [a, c] = open.map(x => cards[+x.dataset.k]);
    if (a.id === c.id && a.kind !== c.kind) {
      open.forEach(x => x.classList.add('done')); open = []; found++;
      view.querySelector('.m-found').textContent = found;
      say(a.p.w.w, 'en-GB', { rate: 0.9 });
      celebrate(record(a.p.w.w, true, 5, { mode: 'match' }));
      if (found === picks.length) setTimeout(() => {
        const secs = Math.round((Date.now() - t0) / 1000);
        const score = Math.max(10, 100 - (moves - picks.length) * 4 - Math.floor(secs / 3));
        endScreen(view, { ...base, score, right: picks.length, total: picks.length, extra: `<div class="muted small">${moves} moves · ${secs}s</div>` });
      }, 700);
    } else {
      lock = true;
      setTimeout(() => { open.forEach(x => x.classList.remove('flip')); open = []; lock = false; }, 900);
    }
  });
}

// --- Telaffuz ---
function sayMode(view, base) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    view.innerHTML = `<a class="back" href="${BACK}">‹ Practice</a><section class="card empty">
      <div class="game-badge">🎙️</div><b>Speech recognition isn't available in this browser.</b>
      <p class="small">Try Chrome on Android or desktop. Meanwhile, Listen & Type is a great way to train your ear.</p>
      <a class="btn primary" href="#/pratik/listen">Open Listen & Type</a></section>`;
    return;
  }
  const items = pickRound(base.pool, 8);
  const st = { i: 0, score: 0, right: 0, missed: [], streak: 0 };
  const ask = () => {
    if (st.i >= items.length) return endScreen(view, { ...base, score: st.score, right: st.right, total: items.length, missed: st.missed });
    const it = items[st.i];
    let tries = 0, done = false;
    view.innerHTML = `${headerHTML(BACK, st.i, items.length, st.score, st.streak)}
      <section class="card game-card">
        ${figHTML()}
        <div class="syl-word q-word center">${syllableHTML(it.syl || [it.w], it.stress ?? -1)}</div>
        ${it.ipa ? `<div class="ipa center">${esc(it.ipa)}</div>` : ''}
        <div class="learn-btns center-row">
          <button type="button" class="btn s-listen">🔊 Listen</button>
          <button type="button" class="btn primary s-mic">🎙️ Say it</button>
        </div>
        <div class="game-msg center" role="status" aria-live="polite"></div>
        <button type="button" class="linkish small s-skip">Skip</button>
      </section>`;
    const card = view.querySelector('.game-card');
    loadImg(card, it);
    const sylEls = () => [...card.querySelectorAll('.q-word .syl')];
    card.querySelector('.s-listen').onclick = () => sayWord(sylEls(), it.w).catch(() => {});
    const msg = card.querySelector('.game-msg');
    const finish = (ok) => {
      done = true;
      const pts = ok ? (tries === 1 ? 10 : 6) : 0;
      if (ok) { st.right++; st.streak++; celebrate(setFlag('spoken', n => (n || 0) + 1)); } else { st.streak = 0; st.missed.push(it); }
      st.score += pts;
      celebrate(record(it.w, ok, pts, { mode: 'say' }));
      card.classList.add(ok ? 'ok' : 'bad');
      card.querySelector('.learn-btns').remove(); card.querySelector('.s-skip').remove();
      msg.className = 'game-msg ' + (ok ? 'yes' : 'no');
      msg.innerHTML = answerHTML(it, ok ? 'Great pronunciation! 🎉' : 'Keep practising', pts, st.i + 1 < items.length ? 'Next ›' : 'See results ›');
      wireAnswer(msg, it, () => { st.i++; ask(); });
      reveal(msg);
    };
    card.querySelector('.s-skip').onclick = () => { if (!done) finish(false); };
    card.querySelector('.s-mic').onclick = (e) => {
      const btn = e.currentTarget;
      stopSpeech();
      const r = new SR();
      r.lang = 'en-GB'; r.interimResults = false; r.maxAlternatives = 5;
      btn.disabled = true; btn.textContent = '● Listening…';
      msg.className = 'game-msg'; msg.textContent = '';
      r.onresult = (ev) => {
        tries++;
        const alts = [...ev.results[0]].map(a => norm(a.transcript));
        const target = norm(it.w);
        if (alts.some(a => a === target || a.split(' ').includes(target) || a.includes(target))) { finish(true); return; }
        msg.className = 'game-msg no';
        msg.textContent = `I heard "${ev.results[0][0].transcript}". ${tries >= 3 ? '' : 'Listen and try again.'}`;
        if (tries >= 3) finish(false);
      };
      r.onerror = () => { msg.className = 'game-msg no'; msg.textContent = 'I couldn\'t hear you. Check microphone permission and try again.'; };
      r.onend = () => { if (btn.isConnected) { btn.disabled = false; btn.textContent = '🎙️ Say it'; } };
      r.start();
    };
  };
  ask();
}

// --- Aralıklı tekrar (kartlar) ---
async function reviewMode(view, base) {
  let due = dueWords();
  if (!due.length) {
    const fresh = pickRound(base.pool.filter(w => !srsInfo(w.w)), 10);
    if (!fresh.length) {
      view.innerHTML = `<a class="back" href="${BACK}">‹ Practice</a><section class="card empty"><div class="game-badge">🎉</div>
        <b>All caught up!</b><p class="small">Every word here is scheduled for later. Pick another unit or play a game.</p></section>`;
      return;
    }
    fresh.forEach(w => addToReview(w.w));
    due = dueWords();
  }
  const items = [];
  for (const x of due.slice(0, 20)) items.push((await findBookItem(x.w)) || (await findCourseWord(x.w)) || { w: x.w, tr: savedTr(x.w) });
  const st = { i: 0, right: 0, score: 0, again: [] };
  const show = () => {
    if (st.i >= items.length) {
      return endScreen(view, { ...base, mode: 'review', title: 'Daily review', score: st.score, right: st.right, total: items.length,
        missed: st.again, again: () => renderMode(view, 'review') });
    }
    const it = items[st.i];
    const info = srsInfo(it.w);
    if (info && !info.right && !info.wrong) return introduce(it);
    const prompt = it.def || it.clue?.[0];
    view.innerHTML = `<div class="slide-bar"><a class="back" href="${BACK}">‹ Practice</a>
        <span class="game-stats"><span><b>${st.i + 1}</b>/${items.length}</span><span>Review</span></span></div>
      <div class="progress"><span style="width:${(st.i / items.length) * 100}%"></span></div>
      <section class="card game-card review-card">
        ${it.lesson || it.pic ? figHTML() : ''}
        ${prompt ? `<div class="q-label">What's the word?</div><div class="game-def">${esc(prompt)}</div>`
          : `<div class="q-label">Do you remember this word?</div><div class="syl-word center">${esc(it.w)}</div>`}
        <div class="rv-back" hidden>
          <div class="syl-word sm q-word">${syllableHTML(it.syl || [it.w], it.stress ?? -1)}</div>
          ${prompt ? '' : (it.def ? `<div class="muted">${esc(it.def)}</div>` : '')}
          ${trHTML(it.tr)}
          ${it.lesson ? '' : `<a class="small" href="#/en/${encodeURIComponent(it.w)}">Open in dictionary ›</a>`}
        </div>
        <button type="button" class="btn primary rv-show wide">Show answer</button>
        <div class="rv-grade" hidden>
          <button type="button" class="btn g-again" data-g="0">Again<small>soon</small></button>
          <button type="button" class="btn g-good" data-g="1">Good<small>later</small></button>
          <button type="button" class="btn g-easy" data-g="2">Easy<small>much later</small></button>
        </div>
      </section>`;
    const card = view.querySelector('.game-card');
    if (it.lesson || it.pic) loadImg(card, it);
    card.querySelector('.rv-show').onclick = (e) => {
      e.currentTarget.remove();
      card.querySelector('.rv-back').hidden = false;
      card.querySelector('.rv-grade').hidden = false;
      sayWord([...card.querySelectorAll('.q-word .syl')], it.w).catch(() => {});
      reveal(card.querySelector('.rv-grade'));
    };
    card.querySelectorAll('.rv-grade .btn').forEach(b => b.onclick = () => {
      const g = +b.dataset.g;
      const ok = g > 0;
      if (ok) st.right++; else st.again.push(it);
      st.score += ok ? 5 : 0;
      celebrate(record(it.w, ok, ok ? 5 : 0, { mode: 'review', easy: g === 2 }));
      st.i++; show();
    });
  };
  // hiç görülmemiş kelimeyi önce tanıt
  const introduce = (it) => {
    view.innerHTML = `<div class="slide-bar"><a class="back" href="${BACK}">‹ Practice</a>
        <span class="game-stats"><span><b>${st.i + 1}</b>/${items.length}</span><span class="new-pill">New word</span></span></div>
      <div class="progress"><span style="width:${(st.i / items.length) * 100}%"></span></div>
      <section class="card game-card review-card">
        ${it.lesson || it.pic ? figHTML() : ''}
        <div class="syl-word q-word">${syllableHTML(it.syl || [it.w], it.stress ?? -1)}</div>
        ${it.ipa ? `<div class="ipa">${esc(it.ipa)}</div>` : ''}
        ${it.def ? `<div class="learn-def">${esc(it.def)}</div>` : ''}
        ${trHTML(it.tr)}
        ${it.examples?.[0] ? `<p class="ex">${esc(it.examples[0].en)}</p>` : ''}
        <div class="learn-btns"><button type="button" class="btn i-say">🔊 Listen</button>
          <button type="button" class="btn primary i-ok">Got it ›</button></div>
      </section>`;
    const card = view.querySelector('.game-card');
    if (it.lesson || it.pic) loadImg(card, it);
    const sayIt = () => sayWord([...card.querySelectorAll('.q-word .syl')], it.w).catch(() => {});
    card.querySelector('.i-say').onclick = sayIt;
    sayIt();
    card.querySelector('.i-ok').onclick = () => {
      st.right++; st.score += 2;
      celebrate(record(it.w, true, 2, { mode: 'review' }));
      st.i++; show();
    };
  };
  show();
}
function savedTr(word) { return (store.get('saved', []).find(x => x.word.toLowerCase() === word.toLowerCase()) || {}).tr || ''; }

// --- Günün meydan okuması ---
function seeded(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
function dailyMode(view, base) {
  const key = dayKey();
  const rnd = seeded('lugat-' + key);
  const list = base.all.filter(w => w.clue && (w.pic || w.def));
  const items = [];
  while (items.length < 5) { const w = list[Math.floor(rnd() * list.length)]; if (!items.includes(w)) items.push(w); }
  const done = store.get('daily', {})[key];
  const shareText = (r) => `Lügat daily ${key}: ${r.marks.map(m => (m ? '🟩' : '⬜')).join('')} ${r.right}/5 · ${r.score} pts`;
  const result = (r, extraNote) => {
    view.innerHTML = `<a class="back" href="${BACK}">‹ Practice</a>
      <section class="card game-end">
        <div class="game-badge">📅</div>
        <h1 class="headword" style="font-size:28px">Daily challenge</h1>
        <div class="daily-marks">${r.marks.map(m => (m ? '🟩' : '⬜')).join('')}</div>
        <div class="muted">${r.right}/5 correct · ${r.score} points</div>
        ${extraNote || ''}
        <div class="learn-btns" style="justify-content:center;margin-top:14px">
          <button class="btn primary" id="dShare">Share result</button>
          <a class="btn" href="${BACK}">Practice</a>
        </div>
        <p class="muted small">A new challenge appears every day.</p>
      </section>`;
    view.querySelector('#dShare').onclick = async () => {
      const text = shareText(r);
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); view.querySelector('#dShare').textContent = 'Copied ✓'; } } catch { /* iptal */ }
    };
  };
  if (done) { result(done, '<div class="muted small">You already played today.</div>'); return; }
  typeRound(view, { ...base, mode: 'daily', items, title: 'Daily challenge',
    prompt: (it) => `${it.pic ? figHTML() : ''}<div class="game-clue">${esc(it.clue[0])}</div>`,
    after: (card, it) => { if (it.pic) loadImg(card, it); },
    onEnd: (st) => {
      const r = { right: st.right, score: st.score, marks: st.marks };
      const all = store.get('daily', {}); all[key] = r; store.set('daily', all);
      celebrate(setFlag('daily'));
      result(r);
    } });
}

const emptyMsg = (t) => `<a class="back" href="${BACK}">‹ Practice</a><section class="card empty">${esc(t)}</section>`;
export { blanks };
