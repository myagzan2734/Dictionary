// Course: A1–C1 kursu (Next Stop English'ten taşındı, aynı yazar).
// 6 seviye, 58 ünite; her ünitede kelime, dilbilgisi, dinleme, konuşma, yazma ve test adımları,
// seviye sınavları, seviye testi, günlük rota ve seviye pratikleri.
import { escapeHTML as esc } from './api.js';
import { say, stopSpeech } from './speech.js';
import { icon } from './icons.js';
import { store } from './prefs.js';
import { addToReview, srsInfo, record, celebrate, dueWords, dayKey } from './progress.js';
import { loadGrammar, glText, mirHTML, wireCommon } from './grammar.js';

let C = null;
export async function loadCourse() {
  if (!C) C = await fetch('data/course.json').then(r => r.json()).catch(() => null);
  return C;
}
const stg = (id) => C.stages.find(s => s.id === id);

// ---------- durum ----------
const cs = () => store.get('course', { level: null, st: {}, today: null, log: [] });
const csSet = (f) => { const s = cs(); f(s); store.set('course', s); };
const blank = () => ({ gram: {}, lis: {}, spk: {}, quiz: {}, text: {}, exam: {}, custom: {} });
const LS = (id) => Object.assign(blank(), cs().st[id] || {});
const lsSet = (id, f) => csSet(s => { s.st[id] = Object.assign(blank(), s.st[id] || {}); f(s.st[id]); });
const logAct = (ic, label, score = '') => csSet(s => { s.log = [{ t: Date.now(), ic, label, score }, ...(s.log || [])].slice(0, 40); });

const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s) => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
const wc = (s) => ((s || '').trim().match(/\S+/g) || []).length;
const cleanS = (s) => !/[→—/()✗✓:…“”‘]/.test(s);
const nw = (s) => s.trim().split(/\s+/).length;
const isDlg = (t) => /^[A-Z][A-Za-z ]{0,14}:/m.test(t);
const plain = (t) => t.replace(/^[A-Z][A-Za-z ]{0,14}:\s*/gm, '');
const sentences = (t) => (plain(t).replace(/\n/g, ' ').match(/[^.!?]+[.!?]+/g) || []).map(s => s.trim());
const sayBtn = (t) => `<button type="button" class="say-btn" data-say="${esc(t)}" aria-label="Listen">${icon('play', 14)}</button>`;
const fmt = (s) => esc(s).replace(/___/g, '<span class="fill-gap">_____</span>');
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let RATE = 0.9;
const speak = (t, r = RATE) => say(plain(t), 'en-GB', { rate: r });

// ---------- kelimeler ----------
function allWords(S, u) {
  const own = (LS(S.id).custom[u.n] || []).map(w => ({ en: w.en, tr: w.tr, ex: w.ex || '', mine: true, id: w.id }));
  return u.words.map(w => ({ en: w[0], tr: w[1], ex: w[2] || '' })).concat(own);
}
/** Tekrar ekranı için: kurs kelimesini bul */
export async function findCourseWord(word) {
  await loadCourse(); if (!C) return null;
  const k = word.toLowerCase();
  for (const S of C.stages) for (const u of S.units) {
    const w = allWords(S, u).find(x => x.en.toLowerCase() === k);
    if (w) return { w: w.en, tr: w.tr, examples: w.ex ? [{ en: w.ex }] : [], course: `${S.code} · ${u.t}` };
  }
  return null;
}

// ---------- ilerleme ----------
function stepState(S, u) {
  const L = LS(S.id), W = allWords(S, u);
  const seen = W.filter(w => srsInfo(w.en)).length;
  const g = u.gram.filter((x, i) => L.gram[u.n + '-' + i]).length;
  return { words: W.length ? seen / W.length : 1, wn: seen, wt: W.length, gram: u.gram.length ? g / u.gram.length : 1,
    lis: L.lis[u.n] != null ? 1 : 0, spk: L.spk[u.n] ? 1 : 0, wri: wc(L.text['u' + u.n]) >= 30 ? 1 : 0, quiz: L.quiz[u.n] != null ? 1 : 0 };
}
const unitPct = (S, u) => { const s = stepState(S, u); return Math.round((s.words + s.gram + s.lis + s.spk + s.wri + s.quiz) / 6 * 100); };
export const stagePct = (S) => Math.round(S.units.reduce((a, u) => a + unitPct(S, u), 0) / S.units.length);
const curUnit = (S) => S.units.find(u => unitPct(S, u) < 100) || null;

/** Practice/ana sayfa için: kaldığın yer */
export async function courseNext() {
  await loadCourse(); const s = cs(); if (!C || !s.level) return null;
  const S = stg(s.level), u = curUnit(S);
  return u ? { href: `#/kurs/${S.id}/${u.n}`, label: `${S.code} · Unit ${u.n}: ${u.t}`, pct: unitPct(S, u) } : { href: `#/kurs/${S.id}`, label: `${S.code} complete — try the exams`, pct: 100 };
}

const award = (ok, pts) => celebrate(record(null, ok, ok ? pts : 0, { mode: 'course' }));

/* ===================== kart üreticileri ===================== */
const mcQ = (x, grp, why) => ({ k: 'mc', q: x[0], opts: shuffle(x[1].slice()), a: x[1][x[2]], grp, why: why || x[3] });
function mcWord(w, pool, rev) {
  const others = shuffle([...new Set(pool.filter(x => x.tr !== w.tr && x.en !== w.en).map(x => rev ? x.en : x.tr))]).slice(0, 2);
  return { k: 'mc', q: rev ? `How do you say “${w.tr}” in English?` : `What does “${w.en}” mean?`, opts: shuffle([rev ? w.en : w.tr, ...others]), a: rev ? w.en : w.tr, grp: 'w', say: rev ? '' : w.en };
}
function wordCards(S, u) {
  const W = allWords(S, u), un = W.filter(w => !srsInfo(w.en)).slice(0, 6);
  if (!un.length) return shuffle(W).slice(0, 8).map((w, i) => mcWord(w, W, i % 2 === 1));
  return un.map(w => ({ k: 'new', w })).concat(shuffle(un).slice(0, 4).map((w, i) => mcWord(w, W, i % 2 === 1)));
}
function lessonCards(L, detail) {
  const c = [], I = (lbl, h, html) => c.push({ k: 'info', lbl, h, html }), chk = (x) => c.push(mcQ(x, 'g'));
  I('What is it for?', L.t, `<p class="muted">${esc(L.tr)}</p><p>${glText(L.sc)}</p><div class="g-tip"><b>Türkçesi:</b> ${glText(L.tk)}</div><h3 class="learn-h">In plain words</h3><p>${glText(L.sm)}</p>${detail ? `<details><summary>Short summary</summary><p>${glText(detail)}</p></details>` : ''}`);
  if (L.m) I('The mirror', 'Read the Turkish from the end', L.m.map(mirHTML).join(''));
  I('How to build it', 'Formula', L.b.map(r => `<div class="brow"><span class="bsign">${esc(r[0])}</span><div><div class="bform">${glText(r[1])}</div><div>${sayBtn(r[2])} <b>${esc(r[2])}</b></div><div class="small muted">${esc(r[3])}</div></div></div>`).join(''));
  chk(L.c[0]);
  I('Examples', 'Listen and repeat', `<ul class="g-exs">${L.ex.map(x => `<li>${sayBtn(x[0])}<span><b>${esc(x[0])}</b><br><span class="muted small">${esc(x[1])}</span></span></li>`).join('')}</ul>`);
  chk(L.c[1]);
  I('Common mistakes', 'Watch out', L.err.map(e => `<div class="g-err"><span class="x">✗ ${esc(e[0])}</span><span class="v">✓ ${esc(e[1])}</span><span class="small muted">${glText(e[2])}</span></div>`).join(''));
  if (L.vs) I("Don't mix them up", L.vs[0], `<div class="cmp"><div><b>${esc(L.vs[1])}</b>${esc(L.vs[2])} ${sayBtn(L.vs[2])}</div><div><b>${esc(L.vs[3])}</b>${esc(L.vs[4])} ${sayBtn(L.vs[4])}</div></div><div class="g-tip">${glText(L.vs[5])}</div>`);
  shuffle(L.err).slice(0, 2).forEach(e => c.push({ k: 'mc', q: 'Which one is correct?', opts: shuffle([e[1], e[0]]), a: e[1], why: e[2], grp: 'g' }));
  L.f.forEach(x => c.push({ k: 'fill', s: x[0], a: x[1].split('|'), tr: x[2] }));
  shuffle(L.ex.filter(x => cleanS(x[0]) && nw(x[0]) >= 3 && nw(x[0]) <= 9)).slice(0, 2).forEach(x => c.push({ k: 'order', s: x[0], tr: x[1] }));
  return c;
}
function gramCards(S, u, gi, G) {
  const g = u.gram[gi], id = ((S.gmap || [])[u.n - 1] || [])[gi], T = id && G.lessons.find(x => x.id === id);
  if (T) return { cards: lessonCards(T, g.e), mz: T.mz };
  return { cards: [{ k: 'info', lbl: 'Grammar', h: g.t, html: `<p>${glText(g.e)}</p><div class="g-tip"><b>${esc(g.f)}</b></div><ul class="g-exs">${g.ex.map(x => `<li>${sayBtn(x)}<span>${esc(x)}</span></li>`).join('')}</ul>` }]
    .concat(g.ex.filter(x => cleanS(x) && nw(x) >= 3 && nw(x) <= 10).slice(0, 3).map(x => ({ k: 'order', s: x }))) };
}
const lisCards = (u) => [{ k: 'audio', t: u.lis.t, text: u.lis.text }].concat(u.lis.q.map(x => mcQ(x, 'lis')),
  shuffle(sentences(u.lis.text).filter(s => cleanS(s) && nw(s) >= 4 && nw(s) <= 12)).slice(0, 2).map(s => ({ k: 'dict', s })));
const phrOf = (u) => u.phr.items.filter(x => cleanS(x) && nw(x) <= 10 && !/Dikkat/.test(x));
const spkCards = (u) => phrOf(u).slice(0, 5).map(s => ({ k: 'shadow', s })).concat([{ k: 'talk', p: u.spk.p[0], m: u.spk.m }]);
function poolEx(S) { const a = []; S.units.forEach(u => u.gram.forEach(g => g.ex.forEach(x => { if (cleanS(x) && nw(x) >= 4 && nw(x) <= 12) a.push(x); }))); return a; }
function poolPhr(S) { const a = []; S.units.forEach(u => phrOf(u).forEach(x => { if (nw(x) >= 3) a.push(x); })); return a; }
function readCards(S) {
  const src = [];
  S.units.forEach(u => { if (!isDlg(u.lis.text)) src.push({ t: u.lis.t, text: u.lis.text, q: u.lis.q }); });
  Object.values(S.exams).forEach(e => e.secs.forEach(s => { if (s.text) src.push({ t: s.t, text: s.text, q: s.qs }); }));
  const r = shuffle(src)[0];
  return r ? [{ k: 'read', t: r.t, text: r.text }].concat(r.q.map(x => mcQ(x, 'r'))) : [];
}

/* ===================== oturum oynatıcı ===================== */
let SES = null;
function start(title, cards, back, onDone, extra = {}) {
  if (!cards.length) { alert('Nothing to do here right now.'); return; }
  SES = { title, cards, i: 0, xp: 0, res: [], back, onDone, c: {}, done: false, ...extra };
  if (location.hash === '#/kurs/play') renderPlay(document.getElementById('view')); else location.hash = '#/kurs/play';
}

function cardHTML(c, st, S) {
  switch (c.k) {
    case 'info': return `<div class="q-label">${esc(c.lbl || 'Lesson')}</div><h2 class="g-h">${esc(c.h)}</h2>${c.html}`;
    case 'new': return `<div class="q-label">New word</div><div class="ses-word">${esc(c.w.en)} ${sayBtn(c.w.en)}</div><div class="ses-tr">${esc(c.w.tr)}</div>${c.w.ex ? `<p class="ex">${sayBtn(c.w.ex)} ${esc(c.w.ex)}</p>` : ''}`;
    case 'mc': return `<div class="q-label">Choose the right answer</div><div class="g-q">${fmt(c.q)}${c.say ? ' ' + sayBtn(c.say) : ''}</div>
      <div class="g-opts">${c.opts.map((o, i) => `<button type="button" class="choice ${st.ans != null ? (o === c.a ? 'right' : i === st.ans ? 'wrong' : '') : ''}" data-opt="${i}" ${st.ans != null ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
      ${st.ans != null && c.why ? `<div class="g-why ${c.opts[st.ans] === c.a ? 'ok' : 'bad'}"><b>${c.opts[st.ans] === c.a ? 'Correct.' : 'Answer: ' + esc(c.a)}</b> ${glText(c.why)}</div>` : ''}`;
    case 'fill': {
      const full = c.s.replace('___', c.a[0]).replace(/\s*\([^)]*\)/g, '');
      return `<div class="q-label">Fill the gap</div><div class="g-q">${fmt(c.s)}</div><p class="small muted">${esc(c.tr)}</p>
        <input class="g-input ses-in" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Type the missing word" value="${esc(st.val || '')}" ${st.checked ? 'disabled' : ''}>
        ${st.checked ? `<div class="game-msg ${st.ok ? 'yes' : 'no'}">${st.ok ? '✓ Correct!' : '✗ Answer:'} <b>${esc(full)}</b> ${sayBtn(full)}</div>` : ''}`;
    }
    case 'order': {
      if (!st.pool) { st.pool = shuffle(c.s.split(/\s+/).map((w, i) => ({ w, i }))); st.ans = []; }
      return `<div class="q-label">Put the words in order</div>${c.tr ? `<p class="small muted">${esc(c.tr)}</p>` : ''}
        <div class="build-line">${st.ans.map(id => `<button type="button" class="tok on" data-unpick="${id}" ${st.checked ? 'disabled' : ''}>${esc(st.pool.find(p => p.i === id).w)}</button>`).join('') || '<span class="small muted">Tap the words below</span>'}</div>
        <div class="build-pool">${st.pool.filter(p => !st.ans.includes(p.i)).map(p => `<button type="button" class="tok" data-pick="${p.i}" ${st.checked ? 'disabled' : ''}>${esc(p.w)}</button>`).join('')}</div>
        ${st.checked ? `<div class="game-msg ${st.ok ? 'yes' : 'no'}">${st.ok ? '✓ Correct!' : '✗ Answer: <b>' + esc(c.s) + '</b>'} ${sayBtn(c.s)}</div>` : ''}`;
    }
    case 'dict': return `<div class="q-label">Write what you hear</div>
      <div class="learn-btns"><button type="button" class="btn primary" data-act="play">${icon('play', 16)} Listen</button><button type="button" class="btn" data-act="slow">Slow</button></div>
      <input class="g-input ses-in" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Type the sentence" value="${esc(st.val || '')}" ${st.checked ? 'disabled' : ''}>
      ${st.checked ? `<div class="game-msg ${st.ok ? 'yes' : 'no'}">${st.ok ? '✓ Correct!' : '✗ Answer:'} <b>${esc(c.s)}</b></div>` : ''}`;
    case 'shadow': {
      let res = '';
      if (st.heard != null) {
        const tw = norm(c.s).split(' '), hw = norm(st.heard).split(' ');
        res = `<div class="game-msg ${st.score >= 70 ? 'yes' : 'no'}">${st.score}% match. ${st.score >= 70 ? 'Great!' : 'Try again or move on.'}
          <div class="heard">${tw.map(w => `<span class="${hw.includes(w) ? 'hw' : 'mw'}">${esc(w)}</span>`).join(' ')}</div><small>Heard: ${esc(st.heard)}</small></div>`;
      } else if (st.err) res = `<div class="game-msg no">${esc(st.err)}</div>`;
      return `<div class="q-label">Listen and say it out loud</div><div class="ses-sent">${esc(c.s)}</div>
        <div class="learn-btns"><button type="button" class="btn primary" data-act="play">${icon('play', 16)} Listen</button><button type="button" class="btn" data-act="slow">Slow</button>
        ${SR ? `<button type="button" class="btn ${st.rec ? 'rec' : ''}" data-act="mic">${icon('mic', 16)} ${st.rec ? 'Listening…' : 'Speak'}</button>` : ''}
        <button type="button" class="btn" data-act="self">I said it ✓</button></div>
        ${SR ? '' : '<p class="small muted">Your browser cannot recognise speech. Say it aloud, then tap “I said it”.</p>'}${res}`;
    }
    case 'audio': return `<div class="q-label">Listening</div><h2 class="g-h">${esc(c.t)}</h2><p class="small muted">Listen without reading. Listen twice if you need to, then answer the questions.</p>
      ${player()}<details style="margin-top:12px"><summary>Show the text</summary><div class="script">${esc(c.text)}</div></details>`;
    case 'read': return `<div class="q-label">Reading</div><h2 class="g-h">${esc(c.t)}</h2><div class="script">${esc(c.text)}</div>${player()}<p class="small muted">Read the text, then try to answer without looking back.</p>`;
    case 'talk': return `<div class="q-label">Free speaking · 60 seconds</div><div class="g-q">${esc(c.p)}</div>
      <div class="learn-btns"><span class="talk-timer" id="tm">1:00</span><button type="button" class="btn primary" data-act="timer">Start timer</button></div>
      <p class="small muted">Keep talking — mistakes are fine. Record yourself if you can.</p>
      ${c.m ? `<details><summary>Show a model answer</summary><div class="script">${esc(c.m)}</div><button type="button" class="btn" data-say="${esc(c.m)}">${icon('play', 16)} Listen</button></details>` : ''}`;
    case 'write': {
      const v = LS(c.sid).text[c.key] || '';
      return `<div class="q-label">Writing task</div><p><b>${esc(c.task)}</b></p>${c.tips ? `<ul class="small">${c.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
        <textarea class="ses-ta" data-key="${c.key}" data-sid="${c.sid}" placeholder="Write in English…">${esc(v)}</textarea>
        <div class="small muted" id="wcount">${wc(v)} words · saved automatically</div>
        <details style="margin-top:10px"><summary>Show a model answer</summary><div class="script">${esc(c.m)}</div></details>`;
    }
  }
  return '';
}
const player = () => `<div class="learn-btns"><button type="button" class="btn primary" data-act="playtext">${icon('play', 16)} Listen</button><button type="button" class="btn" data-act="stop">■ Stop</button>
  <span class="seg small-seg rate-seg">${[[0.7, 'Slow'], [0.9, 'Normal'], [1.05, 'Fast']].map(s => `<button type="button" data-rate="${s[0]}" class="${RATE === s[0] ? 'on' : ''}">${s[1]}</button>`).join('')}</span></div>`;

function footHTML(c, st) {
  const nx = (t, dis) => `<button type="button" class="btn primary wide" data-act="next" ${dis ? 'disabled' : ''}>${t}</button>`;
  switch (c.k) {
    case 'new': return nx('Got it ›');
    case 'mc': return nx('Continue ›', st.ans == null);
    case 'order': return st.checked ? nx('Continue ›') : `<button type="button" class="btn primary wide" data-act="check" ${st.ans && st.ans.length === st.pool.length ? '' : 'disabled'}>Check</button>`;
    case 'dict': case 'fill': return st.checked ? nx('Continue ›') : '<button type="button" class="btn primary wide" data-act="check">Check</button>';
    case 'shadow': return nx('Continue ›', !st.tried);
    case 'talk': return nx("I've spoken ›");
    case 'write': return nx("I'm done ›");
    default: return nx('Continue ›');
  }
}

let timerId = null;
function renderPlay(view) {
  stopSpeech(); clearInterval(timerId);
  if (!SES) { location.replace('#/kurs'); return; }
  document.title = SES.title + ' — Lügat';
  if (SES.done) {
    const r = SES.res, ok = r.filter(x => x.ok).length;
    view.innerHTML = `<section class="card game-end center"><div class="game-badge">${icon('target', 40)}</div><h2>Round complete</h2><p class="muted">${esc(SES.title)}</p>
      <div class="stat-row"><div><b>+${SES.xp}</b><span class="small muted">XP</span></div>${r.length ? `<div><b>${ok}/${r.length}</b><span class="small muted">correct</span></div>` : ''}</div>
      <div class="learn-btns center-row"><a class="btn primary" href="${SES.back}">Done</a>${SES.mz ? `<a class="btn" href="#/gramer/machine/${SES.mz}">${icon('puzzle', 16)} Build sentences</a>` : ''}</div></section>`;
    return;
  }
  const c = SES.cards[SES.i], st = SES.c, pct = Math.round(SES.i / SES.cards.length * 100);
  view.innerHTML = `<div class="slide-bar"><a class="back" href="${SES.back}">✕ Close</a><span class="game-stats"><span><b>${SES.i + 1}</b>/${SES.cards.length}</span><span>+${SES.xp} XP</span></span></div>
    <div class="progress"><span style="width:${pct}%"></span></div>
    <div class="small muted" style="margin:0 4px 8px">${esc(SES.title)}</div>
    <section class="card game-card ses-card">${cardHTML(c, st)}</section><div class="ses-foot">${footHTML(c, st)}</div>`;
  wireCommon(view);
  wirePlay(view, c, st);
}
function rerender(auto) {
  const view = document.getElementById('view'); const y = window.scrollY;
  renderPlay(view); if (!auto) window.scrollTo(0, y);
  if (auto && SES && !SES.done) {
    const c = SES.cards[SES.i];
    if (c.k === 'new') speak(c.w.en); else if (c.k === 'dict' || c.k === 'shadow') speak(c.s); else if (c.k === 'mc' && c.say) speak(c.say);
  }
}
function advance() {
  const c = SES.cards[SES.i], st = SES.c; let g = 0;
  if (c.k === 'new') { addToReview(c.w.en); g = 3; }
  else if (c.k === 'mc') { const ok = c.opts[st.ans] === c.a; SES.res.push({ grp: c.grp || 'w', ok }); g = ok ? 2 : 0; }
  else if (c.k === 'order') { SES.res.push({ grp: 'o', ok: st.ok }); g = st.ok ? 4 : 1; }
  else if (c.k === 'dict') { SES.res.push({ grp: 'd', ok: st.ok }); g = st.ok ? 5 : 2; }
  else if (c.k === 'fill') { SES.res.push({ grp: 'g', ok: st.ok }); g = st.ok ? 4 : 1; }
  else if (c.k === 'shadow') g = 5; else if (c.k === 'talk') g = 8; else if (['info', 'audio', 'read'].includes(c.k)) g = 2;
  else if (c.k === 'write') g = wc(LS(c.sid).text[c.key]) >= 30 ? 20 : 0;
  const answered = ['new', 'mc', 'order', 'dict', 'fill', 'shadow', 'talk'].includes(c.k);
  if (answered) award(c.k === 'mc' ? c.opts[st.ans] === c.a : (st.ok ?? true), g); else if (g) celebrate(record(null, true, g, { mode: 'course' }));
  SES.xp += g; SES.i++; SES.c = {};
  if (SES.i >= SES.cards.length) { SES.onDone?.(SES); SES.done = true; }
  rerender(true); window.scrollTo(0, 0);
}
function wirePlay(view, c, st) {
  const S = SES;
  view.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => { st.ans = +b.dataset.opt; rerender(); });
  view.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { st.ans.push(+b.dataset.pick); rerender(); });
  view.querySelectorAll('[data-unpick]').forEach(b => b.onclick = () => { st.ans = st.ans.filter(x => x !== +b.dataset.unpick); rerender(); });
  view.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => { RATE = +b.dataset.rate; rerender(); });
  const inp = view.querySelector('.ses-in');
  if (inp) { inp.oninput = () => st.val = inp.value; inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); view.querySelector('[data-act="check"], [data-act="next"]')?.click(); } }; if (!st.checked) inp.focus(); }
  const ta = view.querySelector('.ses-ta');
  if (ta) ta.oninput = () => { lsSet(ta.dataset.sid, L => L.text[ta.dataset.key] = ta.value); view.querySelector('#wcount').textContent = `${wc(ta.value)} words · saved automatically`; };
  view.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
    const a = b.dataset.act;
    if (a === 'next') return advance();
    if (a === 'play') return speak(c.s);
    if (a === 'slow') return speak(c.s, 0.7);
    if (a === 'playtext') return speak(c.text);
    if (a === 'stop') return stopSpeech();
    if (a === 'self') { st.tried = true; return rerender(); }
    if (a === 'timer') {
      let t = 60; const el = view.querySelector('#tm'); clearInterval(timerId);
      timerId = setInterval(() => { t--; if (el.isConnected) el.textContent = `0:${String(Math.max(0, t)).padStart(2, '0')}`; if (t <= 0) clearInterval(timerId); }, 1000);
      return;
    }
    if (a === 'mic') {
      const r = new SR(); r.lang = 'en-GB'; r.interimResults = false; st.rec = true; st.err = null; rerender();
      r.onresult = (e) => { const heard = e.results[0][0].transcript; const tw = norm(c.s).split(' '), hw = norm(heard).split(' ');
        st.heard = heard; st.score = Math.round(tw.filter(w => hw.includes(w)).length / tw.length * 100); st.tried = true; };
      r.onerror = () => { st.err = 'Could not hear you. Try again or tap “I said it”.'; };
      r.onend = () => { st.rec = false; if (SES === S) rerender(); };
      r.start(); return;
    }
    if (a === 'check') {
      st.checked = true;
      if (c.k === 'order') st.ok = norm(st.ans.map(id => st.pool.find(p => p.i === id).w).join(' ')) === norm(c.s);
      else if (c.k === 'dict') st.ok = norm(st.val || '') === norm(c.s);
      else if (c.k === 'fill') st.ok = c.a.some(x => norm(x) === norm(st.val || ''));
      rerender();
    }
  });
}

/* ===================== sayfalar ===================== */
const NAV = (active) => `<div class="seg">
  <a href="#/kurs" class="${active === 'course' ? 'on' : ''}">Course</a>
  <a href="#/ders" class="${active === 'book' ? 'on' : ''}">Book</a>
  <a href="#/gramer" class="${active === 'grammar' ? 'on' : ''}">Grammar</a></div>`;
export const lessonsNav = NAV;

const planDone = (id) => { const t = cs().today; return !!(t && t.d === dayKey() && t.done[id]); };
const markPlan = (id) => csSet(s => { if (!s.today || s.today.d !== dayKey()) s.today = { d: dayKey(), done: {} }; s.today.done[id] = 1; });

function plan(S) {
  const cu = curUnit(S), it = [], dn = dueWords().length;
  const g = store.get('grammar', { done: {} });
  if (!g.done?.ayna) it.push({ id: 'ayna', ic: 'story', t: 'The Mirror method', d: 'Start here: 3 rules for going from Turkish to English', href: '#/gramer/lesson/ayna' });
  if (dn || planDone('rev')) it.push({ id: 'rev', ic: 'cards', t: 'Word review', d: dn ? `${dn} word${dn > 1 ? 's' : ''} to review` : 'Review done for today', href: '#/pratik/review' });
  if (cu) {
    const s = stepState(S, cu), nm = `Unit ${cu.n}`;
    if (s.words < 1 || planDone('words')) it.push({ id: 'words', ic: 'book', t: 'New words', d: `${nm}: ${s.wt - s.wn ? Math.min(6, s.wt - s.wn) + ' new words' : 'all words seen'}` });
    if (s.gram < 1 || planDone('gram')) it.push({ id: 'gram', ic: 'puzzle', t: 'Grammar', d: `${nm}: ${cu.gram[Math.max(0, cu.gram.findIndex((x, i) => !LS(S.id).gram[cu.n + '-' + i]))].t}` });
    it.push(s.lis < 1 || planDone('lis') ? { id: 'lis', ic: 'headphones', t: 'Listening', d: `${nm}: ${cu.lis.t}` } : { id: 'dict', ic: 'headphones', t: 'Dictation', d: 'Write what you hear: 5 sentences' });
    it.push(s.spk < 1 || planDone('spk') ? { id: 'spk', ic: 'mic', t: 'Speaking', d: `${nm}: repeat the phrases aloud` } : { id: 'shadow', ic: 'mic', t: 'Shadowing', d: 'Listen and repeat 5 sentences' });
    if (s.words >= 1 && s.gram >= 1) {
      if (!s.quiz || planDone('quiz')) it.push({ id: 'quiz', ic: 'target', t: 'Unit test', d: `${nm}: ${cu.quiz.length} questions` });
      else if (!s.wri || planDone('wri')) it.push({ id: 'wri', ic: 'story', t: 'Writing', d: `${nm}: a short writing task` });
    }
  } else it.push({ id: 'order', ic: 'puzzle', t: 'Word order', d: 'Put 6 sentences in order' }, { id: 'dict', ic: 'headphones', t: 'Dictation', d: 'Write what you hear: 5 sentences' }, { id: 'read', ic: 'book', t: 'Reading', d: 'A text and questions' });
  return it;
}

async function runStep(S, u, step, back, after) {
  const nm = `${S.code} Unit ${u.n}`; const fin = (f) => (ses) => { f?.(ses); after?.(); };
  if (step === 'words') return start(`${nm}: Words`, wordCards(S, u), back, fin(() => logAct('book', `${nm} words`)));
  if (step === 'gram') {
    const G = await loadGrammar(); const L = LS(S.id);
    let gi = u.gram.findIndex((g, i) => !L.gram[u.n + '-' + i]); if (gi < 0) gi = 0;
    const { cards, mz } = gramCards(S, u, gi, G);
    return start(`${nm}: ${u.gram[gi].t}`, cards, back, fin(() => {
      lsSet(S.id, X => { X.gram[u.n + '-' + gi] = 1; });
      const id = ((S.gmap || [])[u.n - 1] || [])[gi]; if (id) { const g = store.get('grammar', { done: {}, mzok: 0, tq: null, fav: [] }); g.done[id] = 1; store.set('grammar', g); }
      logAct('puzzle', `${nm}: ${u.gram[gi].t}`);
    }), { mz });
  }
  if (step === 'lis') return start(`${nm}: Listening`, lisCards(u), back, fin((ses) => { const r = ses.res.filter(x => x.grp === 'lis'), ok = r.filter(x => x.ok).length; lsSet(S.id, X => X.lis[u.n] = r.length ? ok / r.length : 1); logAct('headphones', `${nm} listening`, `${ok}/${r.length}`); }));
  if (step === 'spk') return start(`${nm}: Speaking`, spkCards(u), back, fin(() => { lsSet(S.id, X => X.spk[u.n] = 1); logAct('mic', `${nm} speaking`); }));
  if (step === 'wri') return start(`${nm}: Writing`, [{ k: 'write', task: u.wri.task, tips: u.wri.tips, m: u.wri.m, sid: S.id, key: 'u' + u.n }], back, fin(() => logAct('story', `${nm} writing`)));
  if (step === 'quiz') return start(`${nm}: Unit test`, u.quiz.map(x => mcQ(x, 'quiz')), back, fin((ses) => { const r = ses.res.filter(x => x.grp === 'quiz'), ok = r.filter(x => x.ok).length; lsSet(S.id, X => X.quiz[u.n] = ok); logAct('target', `${nm} test`, `${ok}/${r.length}`); }));
}
function runPractice(S, id, back, after) {
  if (id === 'dict') return start('Dictation', shuffle(poolEx(S)).slice(0, 5).map(s => ({ k: 'dict', s })), back, after);
  if (id === 'shadow') return start('Shadowing', shuffle(poolPhr(S)).slice(0, 5).map(s => ({ k: 'shadow', s })), back, after);
  if (id === 'order') return start('Word order', shuffle(poolEx(S)).slice(0, 6).map(s => ({ k: 'order', s })), back, after);
  if (id === 'read') return start('Reading', readCards(S), back, after);
  if (id === 'mix') {
    const W = S.units.flatMap(u => allWords(S, u)); const seen = W.filter(w => srsInfo(w.en));
    const pool = seen.length >= 6 ? seen : W;
    return start('Mixed words', shuffle(pool).slice(0, 10).map((w, i) => mcWord(w, W, i % 2 === 1)), back, after);
  }
}
function runPlan(S, id) {
  const back = '#/kurs'; const cu = curUnit(S); const mk = () => markPlan(id);
  const map = { words: 'words', gram: 'gram', lis: 'lis', spk: 'spk', quiz: 'quiz', wri: 'wri' };
  if (map[id] && cu) return runStep(S, cu, map[id], back, mk);
  return runPractice(S, id, back, mk);
}

function placement() {
  const cards = [];
  C.stages.forEach((S, i) => S.exams['final-a'].secs[0].qs.slice(0, 3).forEach(x => cards.push(mcQ(x, 'p' + i))));
  start('Placement test', cards, '#/kurs/level', (ses) => {
    let rec = C.stages.length - 1;
    for (let i = 0; i < C.stages.length; i++) if (ses.res.filter(x => x.grp === 'p' + i && x.ok).length < 2) { rec = i; break; }
    csSet(s => s.suggest = C.stages[rec].id);
  });
}

function levelPage(view) {
  document.title = 'Choose your level — Lügat';
  const s = cs(); const pick = s.suggest || s.level;
  view.innerHTML = `${NAV('course')}
    <section class="card"><h2 class="g-h">Where do you want to start?</h2>
      <p class="small muted">Pick your level, or take a 5-minute placement test. Each level keeps its own progress and you can change it any time.</p>
      <div class="learn-btns"><button type="button" class="btn primary" id="place">${icon('target', 16)} Placement test</button><button type="button" class="btn" data-lv="starter">Start from zero</button></div>
      ${s.suggest ? `<div class="g-tip">Suggested start: <b>${stg(s.suggest).code} ${stg(s.suggest).name}</b></div>` : ''}</section>
    <div class="lv-grid">${C.stages.map((S, i) => `<button type="button" class="lv-card t${i % 6}${pick === S.id ? ' on' : ''}" data-lv="${S.id}">
      <span class="lv-code">${S.code}</span><b>${S.name}</b><span class="small">${esc(S.d)}</span><span class="small">${S.units.length} units · ${stagePct(S)}%</span></button>`).join('')}</div>`;
  view.querySelector('#place').onclick = placement;
  view.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { csSet(x => { x.level = b.dataset.lv; delete x.suggest; }); if (location.hash === '#/kurs') { courseHome(view); window.scrollTo(0, 0); } else location.hash = '#/kurs'; });
}

function courseHome(view) {
  const s = cs(); if (!s.level) return levelPage(view);
  const S = stg(s.level), cu = curUnit(S), items = plan(S);
  document.title = 'Course — Lügat';
  view.innerHTML = `${NAV('course')}
    <section class="card course-head"><div><div class="small muted">Your level</div><h2 class="g-h">${S.code} ${S.name}</h2><div class="small muted">${esc(S.d)}</div></div>
      <div class="ring" style="--p:${stagePct(S) / 100}"><span>${stagePct(S)}<small>%</small></span></div></section>
    <div class="section-title">Today's route</div>
    <section class="card route">${items.map((x, i) => { const d = planDone(x.id); return `<button type="button" class="route-item${d ? ' done' : ''}" data-plan="${x.id}" ${x.href ? `data-href="${x.href}"` : ''}>
      <span class="route-dot">${d ? '✓' : i + 1}</span><span class="tile-ico">${icon(x.ic, 20)}</span><span class="route-t"><b>${esc(x.t)}</b><span class="small muted">${esc(x.d)}</span></span><span class="promo-arrow">›</span></button>`; }).join('')}</section>
    ${cu ? `<a class="card continue" href="#/kurs/${S.id}/${cu.n}"><span class="unit-no">${cu.n}</span><span class="route-t"><b>${esc(cu.t)}</b><span class="small muted">${esc(cu.tr)} · ${unitPct(S, cu)}% done</span><span class="mini-bar"><span style="width:${unitPct(S, cu)}%"></span></span></span><span class="promo-arrow">›</span></a>`
      : `<section class="card"><b>You finished ${S.code}! 🎉</b><p class="small muted">Take the level exams, then move on to the next level.</p></section>`}
    <div class="section-title">Practise this level</div>
    <div class="chips">${[['mix', 'Mixed words'], ['dict', 'Dictation'], ['shadow', 'Shadowing'], ['order', 'Word order'], ['read', 'Reading']].map(([k, l]) => `<button type="button" class="chip" data-prac="${k}">${l}</button>`).join('')}</div>
    <div class="section-title">All levels</div>
    ${C.stages.map((T, i) => `<a class="card lv-row" href="#/kurs/${T.id}"><span class="lv-code t${i % 6}">${T.code}</span><span class="route-t"><b>${T.name}${T.id === S.id ? ' <span class="new-pill">you are here</span>' : ''}</b><span class="mini-bar"><span style="width:${stagePct(T)}%"></span></span></span><span class="small muted">${stagePct(T)}%</span></a>`).join('')}
    <p class="center"><a class="small" href="#/kurs/level">Change level or take the placement test</a></p>`;
  view.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { if (b.dataset.href) { markPlan(b.dataset.plan); location.hash = b.dataset.href; } else runPlan(S, b.dataset.plan); });
  view.querySelectorAll('[data-prac]').forEach(b => b.onclick = () => runPractice(S, b.dataset.prac, '#/kurs'));
}

function stagePage(view, S) {
  document.title = `${S.code} ${S.name} — Lügat`;
  const L = LS(S.id), keys = Object.keys(S.exams), mid = keys.filter(k => k.startsWith('mid')), fin = keys.filter(k => k.startsWith('final'));
  const half = Math.floor(S.units.length / 2);
  const ex = (ks, lab) => ks.length ? `<div class="exam-stop"><span class="lv-code">★</span><span class="route-t"><b>${lab}</b><span class="chips">${ks.map(k => `<a class="chip" href="#/kurs/${S.id}/exam/${k}">${esc(examTitle(S.exams[k].t))}${L.exam[k] != null ? ` · ${L.exam[k]}%` : ''}</a>`).join('')}</span></span></div>` : '';
  view.innerHTML = `<a class="back" href="#/kurs">‹ Course</a>
    <section class="card course-head"><div><h2 class="g-h">${S.code} ${S.name}</h2><div class="small muted">${esc(S.d)}</div></div><div class="ring" style="--p:${stagePct(S) / 100}"><span>${stagePct(S)}<small>%</small></span></div></section>
    ${cs().level !== S.id ? `<button type="button" class="btn primary wide" id="setLv" style="margin-bottom:12px">Make ${S.code} my level</button>` : ''}
    <section class="card unit"><div class="lesson-list">${S.units.map((u, i) => { const p = unitPct(S, u); return (i === half ? ex(mid, 'Midterm exams') : '') +
      `<a class="lesson" href="#/kurs/${S.id}/${u.n}"><span class="lesson-id${p >= 100 ? ' done' : ''}">${p >= 100 ? '✓' : u.n}</span><span class="lesson-t"><b>${esc(u.t)}</b><span class="muted small">${esc(u.tr)}</span>${p > 0 && p < 100 ? `<span class="mini-bar"><span style="width:${p}%"></span></span>` : ''}</span><span class="lesson-n">${p}%</span></a>`; }).join('')}
      ${ex(fin, mid.length ? 'Final exams' : 'Level exams')}</div></section>`;
  view.querySelector('#setLv')?.addEventListener('click', () => { csSet(x => x.level = S.id); location.hash = '#/kurs'; });
}
const examTitle = (t) => t.replace('Ara sınav', 'Midterm').replace('Seviye sınavı', 'Level exam');
const SEC = { 'Dilbilgisi': 'Grammar', 'Kelime': 'Vocabulary', 'Okuma': 'Reading', 'Dinleme': 'Listening' };

const STEPS = [['words', 'book', 'Words'], ['gram', 'puzzle', 'Grammar'], ['lis', 'headphones', 'Listening'], ['spk', 'mic', 'Speaking'], ['wri', 'story', 'Writing'], ['quiz', 'target', 'Unit test']];
function unitPage(view, S, u) {
  document.title = `${u.t} — Lügat`;
  const s = stepState(S, u), L = LS(S.id), pct = unitPct(S, u), W = allWords(S, u);
  const sub = { words: `${s.wn}/${s.wt} words introduced`, gram: u.gram.map(g => g.t).join(', '), lis: u.lis.t + (L.lis[u.n] != null ? ` · ${Math.round(L.lis[u.n] * 100)}%` : ''),
    spk: u.phr.t, wri: `${wc(L.text['u' + u.n])} words written`, quiz: L.quiz[u.n] != null ? `Last score ${L.quiz[u.n]}/${u.quiz.length}` : `${u.quiz.length} questions` };
  const done = { words: s.words >= 1, gram: s.gram >= 1, lis: s.lis, spk: s.spk, wri: s.wri, quiz: s.quiz };
  view.innerHTML = `<a class="back" href="#/kurs/${S.id}">‹ ${S.code} ${S.name}</a>
    <section class="card lesson-hero"><div class="muted small">${S.code} · Unit ${u.n}/${S.units.length}</div><h1 class="headword" style="font-size:28px">${esc(u.t)}</h1><div class="muted">${esc(u.tr)}</div>
      <div class="mastery"><span class="mini-bar"><span style="width:${pct}%"></span></span><span class="muted small">${pct}%</span></div>
      <p class="small" style="margin:10px 0 0">${esc(u.sum)}</p></section>
    <section class="card route">${STEPS.map(([k, ic, n], i) => `<button type="button" class="route-item${done[k] ? ' done' : ''}" data-step="${k}"><span class="route-dot">${done[k] ? '✓' : i + 1}</span><span class="tile-ico">${icon(ic, 20)}</span><span class="route-t"><b>${n}</b><span class="small muted">${esc(sub[k])}</span></span><span class="promo-arrow">›</span></button>`).join('')}</section>
    <details class="card res"><summary>Word list (${W.length})</summary><ul class="word-list">${W.map(w => { const r = srsInfo(w.en); const lab = !r ? 'new' : r.box >= 3 ? 'learned' : 'learning';
      return `<li><span>${sayBtn(w.en + (w.ex ? '. ' + w.ex : ''))}</span><span style="flex:1"><b>${esc(w.en)}</b> <span class="wst s-${!r ? 0 : r.box >= 3 ? 2 : 1}">${lab}</span>${w.mine ? ' <span class="wst s-1">mine</span>' : ''}<br><span class="small muted">${esc(w.tr)}</span>${w.ex ? `<br><span class="small">${esc(w.ex)}</span>` : ''}</span>${w.mine ? `<button type="button" class="x" data-del="${w.id}" aria-label="Remove">×</button>` : ''}</li>`; }).join('')}</ul>
      <form id="addw" class="addw" autocomplete="off"><b>Add your own word</b>
        <input class="g-input" name="en" maxlength="60" placeholder="English word or phrase" autocapitalize="none" required>
        <input class="g-input" name="tr" maxlength="80" placeholder="Turkish meaning" required>
        <input class="g-input" name="ex" maxlength="160" placeholder="Example sentence (optional)">
        <button class="btn primary">Add</button></form></details>
    <details class="card res"><summary>Grammar cards</summary>${u.gram.map(g => `<h3 class="learn-h">${esc(g.t)}</h3><p>${glText(g.e)}</p><div class="g-tip"><b>${esc(g.f)}</b></div><ul class="g-exs">${g.ex.map(x => `<li>${sayBtn(x)}<span>${esc(x)}</span></li>`).join('')}</ul>`).join('')}</details>
    <details class="card res"><summary>Phrases: ${esc(u.phr.t)}</summary><ul class="g-exs">${u.phr.items.map(x => `<li>${sayBtn(x)}<span>${esc(x)}</span></li>`).join('')}</ul></details>
    <details class="card res"><summary>Speaking questions and model answer</summary><ol>${u.spk.p.map(p => `<li>${esc(p)}</li>`).join('')}</ol><div class="script">${esc(u.spk.m)}</div></details>`;
  loadGrammar().then(() => wireCommon(view));
  view.querySelectorAll('[data-step]').forEach(b => b.onclick = () => runStep(S, u, b.dataset.step, `#/kurs/${S.id}/${u.n}`));
  view.querySelector('#addw').onsubmit = (e) => {
    e.preventDefault(); const f = e.target; const en = f.en.value.trim(), tr = f.tr.value.trim(); if (!en || !tr) return;
    lsSet(S.id, X => { X.custom[u.n] = X.custom[u.n] || []; X.custom[u.n].push({ id: Date.now().toString(36), en, tr, ex: f.ex.value.trim() }); });
    addToReview(en); unitPage(view, S, u); view.querySelector('details.res').open = true;
  };
  view.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { lsSet(S.id, X => { X.custom[u.n] = (X.custom[u.n] || []).filter(w => w.id !== b.dataset.del); }); unitPage(view, S, u); view.querySelector('details.res').open = true; });
}

let examTimer = null;
function examPage(view, S, k) {
  const e = S.exams[k]; if (!e) { view.innerHTML = '<section class="card empty">Exam not found.</section>'; return; }
  document.title = `${S.code} ${examTitle(e.t)} — Lügat`;
  const L = LS(S.id); let n = 0;
  const body = e.secs.map((s, si) => {
    let h = `<section class="card"><span class="learn-label">Part ${si + 1} · ${esc(SEC[s.t] || s.t)}</span>`;
    if (s.text) h += `<div class="script">${esc(s.text)}</div>`;
    if (s.audio) h += `<div class="learn-btns"><button type="button" class="btn primary" data-audio="${si}">${icon('play', 16)} Listen</button><button type="button" class="btn" data-stop>■ Stop</button></div><p class="small muted">Listen no more than twice.</p>`;
    h += s.qs.map((q) => { const i = n++; return `<fieldset class="exq" data-a="${esc(q[1][q[2]])}"><legend>${i + 1}. ${fmt(q[0])}</legend>${shuffle(q[1]).map(o => `<label><input type="radio" name="q${i}" value="${esc(o)}"> ${esc(o)}</label>`).join('')}</fieldset>`; }).join('');
    return h + '</section>';
  }).join('');
  const v = L.text['ex-' + k] || '';
  view.innerHTML = `<a class="back" href="#/kurs/${S.id}">‹ ${S.code} ${S.name}</a>
    <section class="card lesson-hero"><div class="muted small">${esc(e.scope.replace('Ünite', 'Units'))}</div><h1 class="headword" style="font-size:28px">${S.code} ${esc(examTitle(e.t))}</h1>
      <p class="small muted">${n} multiple-choice questions and a writing task. Suggested time: ${e.min} minutes.${L.exam[k] != null ? ` Last score: ${L.exam[k]}%.` : ''}</p>
      <div class="learn-btns"><span class="talk-timer" id="et">${e.min}:00</span><button type="button" class="btn" id="etStart">Start timer</button></div></section>
    <div id="exam">${body}</div>
    <section class="card"><span class="learn-label">Part ${e.secs.length + 1} · Writing</span><p>${esc(e.wri.task)}</p>
      <textarea class="ses-ta" id="exw" placeholder="Write in English…">${esc(v)}</textarea><div class="small muted" id="exwc">${wc(v)} words · saved automatically</div>
      <details style="margin-top:10px"><summary>Show a model answer</summary><div class="script">${esc(e.wri.m)}</div></details></section>
    <button type="button" class="btn primary wide" id="exDone">Finish and score</button><div id="eres"></div>`;
  view.querySelectorAll('[data-audio]').forEach(b => b.onclick = () => speak(e.secs[+b.dataset.audio].audio));
  view.querySelectorAll('[data-stop]').forEach(b => b.onclick = () => stopSpeech());
  view.querySelector('#exw').oninput = (ev) => { lsSet(S.id, X => X.text['ex-' + k] = ev.target.value); view.querySelector('#exwc').textContent = `${wc(ev.target.value)} words · saved automatically`; };
  view.querySelector('#etStart').onclick = () => {
    clearInterval(examTimer); let t = e.min * 60; const el = view.querySelector('#et');
    examTimer = setInterval(() => { t--; if (!el.isConnected) return clearInterval(examTimer); el.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; if (t <= 0) { clearInterval(examTimer); el.textContent = "Time's up"; } }, 1000);
  };
  view.querySelector('#exDone').onclick = () => {
    let ok = 0, tot = 0, empty = 0;
    view.querySelectorAll('.exq').forEach(f => {
      tot++; const sel = f.querySelector('input:checked'); if (!sel) empty++;
      const right = sel && sel.value === f.dataset.a; if (right) ok++;
      f.classList.add(right ? 'ok' : 'bad');
      f.querySelectorAll('label').forEach(l => { if (l.querySelector('input').value === f.dataset.a) l.classList.add('ans'); });
      f.querySelectorAll('input').forEach(i => i.disabled = true);
    });
    const p = Math.round(ok / tot * 100);
    lsSet(S.id, X => X.exam[k] = p); logAct('target', `${S.code} ${examTitle(e.t)}`, p + '%');
    celebrate(record(null, p >= 60, Math.round(p / 5), { mode: 'course' }));
    clearInterval(examTimer);
    view.querySelector('#eres').innerHTML = `<section class="card center"><h2 class="g-h">${p}%</h2><p>${ok}/${tot} correct${empty ? ` · ${empty} unanswered` : ''}. ${p >= 85 ? 'Excellent — these topics are solid.' : p >= 70 ? 'Good work. Review your mistakes.' : 'Review the units and try again.'}</p>
      <button type="button" class="btn" id="exAgain">Try again</button></section>`;
    view.querySelector('#exAgain').onclick = () => examPage(view, S, k);
    view.querySelector('#eres').scrollIntoView({ behavior: 'smooth' });
  };
}

/** #/kurs, #/kurs/level, #/kurs/play, #/kurs/<stage>, #/kurs/<stage>/<n>, #/kurs/<stage>/exam/<key> */
export async function renderCourse(view, path = '') {
  stopSpeech(); clearInterval(timerId); clearInterval(examTimer);
  const d = await loadCourse();
  if (!d) { view.innerHTML = '<section class="card empty">Could not load the course.</section>'; return; }
  await loadGrammar();
  const [a, b, c] = path.split('/').filter(Boolean);
  if (!a) return courseHome(view);
  if (a === 'level') return levelPage(view);
  if (a === 'play') return renderPlay(view);
  const S = stg(a); if (!S) { view.innerHTML = '<section class="card empty">Level not found.</section>'; return; }
  if (!b) return stagePage(view, S);
  if (b === 'exam') return examPage(view, S, c);
  const u = S.units.find(x => x.n === +b); if (!u) { view.innerHTML = '<section class="card empty">Unit not found.</section>'; return; }
  return unitPage(view, S, u);
}

/* ===================== Me sayfası için ===================== */
export async function courseSummaryHTML() {
  await loadCourse(); if (!C) return '';
  const s = cs(); const S = s.level && stg(s.level);
  const skills = S ? [['Words', 'words'], ['Grammar', 'gram'], ['Listening', 'lis'], ['Speaking', 'spk'], ['Writing', 'wri'], ['Tests', 'quiz']]
    .map(([n, k]) => [n, Math.round(S.units.reduce((a, u) => a + stepState(S, u)[k], 0) / S.units.length * 100)]) : [];
  const ICON = { book: 'book', puzzle: 'puzzle', headphones: 'headphones', mic: 'mic', story: 'story', target: 'target' };
  return `<div class="section-title">Course</div>
    <section class="card">${C.stages.map((T, i) => `<a class="srow" href="#/kurs/${T.id}"><span class="lv-code t${i % 6}">${T.code}</span><span class="level-bar"><span style="width:${stagePct(T)}%"></span></span><b class="small">${stagePct(T)}%</b></a>`).join('')}
      ${S ? `<h3 class="learn-h">Skill balance · ${S.code}</h3>${skills.map(([n, p]) => `<div class="srow"><span class="small" style="width:80px">${n}</span><span class="level-bar"><span style="width:${p}%"></span></span><b class="small">${p}%</b></div>`).join('')}` : '<p class="small muted"><a href="#/kurs">Choose your level</a> to start the course.</p>'}</section>
    ${s.log?.length ? `<div class="section-title">Recent activity</div><section class="card">${s.log.slice(0, 8).map(x => `<div class="act-row"><span class="tile-ico">${icon(ICON[x.ic] || 'book', 18)}</span><span style="flex:1">${esc(x.label)}${x.score ? ` <b>${esc(x.score)}</b>` : ''}</span><span class="small muted">${new Date(x.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></div>`).join('')}</section>` : ''}`;
}
