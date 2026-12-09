import {
  wiktTurkishTranslations, wiktDefinitions, englishEntry, machineTranslate, suggest,
  safeDefHTML, escapeHTML as esc, isTurkishText, posTR,
} from './api.js';
import { WORDS } from './words.js';
import { renderLearnCard, autoItem, stopSpeech } from './learn.js';
import { syllabifyTR } from './syllables.js';
import { loadBook, findBookItem, renderBookHome, renderLesson, renderSlide } from './book.js';
import { renderGame } from './game.js';

const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const input = $('#q');
const sugBox = $('#suggest');

// ---------- kalıcı durum ----------
const store = {
  get(k, def) { try { const v = localStorage.getItem('lugat.' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem('lugat.' + k, JSON.stringify(v)); } catch { /* yok say */ } },
};
let dir = store.get('dir', 'auto');
const history = () => store.get('history', []);
const saved = () => store.get('saved', []);

function addHistory(word, lang) {
  const h = history().filter(x => !(x.word === word && x.lang === lang));
  h.unshift({ word, lang, t: Date.now() });
  store.set('history', h.slice(0, 100));
}
const isSaved = (word, lang) => saved().some(x => x.word === word && x.lang === lang);
function toggleSaved(word, lang, tr) {
  let s = saved();
  if (isSaved(word, lang)) { s = s.filter(x => !(x.word === word && x.lang === lang)); toast('Kaydedilenlerden çıkarıldı'); }
  else { s.unshift({ word, lang, tr: tr || '', t: Date.now() }); toast('Kaydedildi ★'); }
  store.set('saved', s);
  return isSaved(word, lang);
}
function updateSavedTr(word, lang, tr) {
  if (!tr) return;
  const s = saved();
  const it = s.find(x => x.word === word && x.lang === lang);
  if (it && !it.tr) { it.tr = tr; store.set('saved', s); }
}

// ---------- yardımcılar ----------
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}
const link = (word, lang) => `#/${lang}/${encodeURIComponent(word)}`;
const skeleton = (n = 3) => Array.from({ length: n }, (_, i) => `<div class="skel" style="width:${90 - i * 15}%"></div>`).join('');
const ICON = {
  star: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 17.3 18.2 21l-1.6-7L22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2 7.4 14l-1.6 7z"/></svg>',
  starO: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="m12 15.4-3.8 2.3 1-4.3-3.3-2.9 4.4-.4L12 6.1l1.7 4 4.4.4-3.3 2.9 1 4.3zM22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2 7.4 14l-1.6 7L12 17.3l6.2 3.7-1.6-7z"/></svg>',
  share: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z"/></svg>',
};

// ---------- telaffuz ----------
let audioEl;
function speak(text, lang, audioUrl) {
  if (audioUrl) {
    audioEl?.pause();
    audioEl = new Audio(audioUrl);
    audioEl.play().catch(() => tts(text, lang));
    return;
  }
  tts(text, lang);
}
function tts(text, lang) {
  if (!('speechSynthesis' in window)) { toast('Tarayıcın sesli okumayı desteklemiyor'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').startsWith(lang));
  if (v) u.voice = v;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}
if ('speechSynthesis' in window) speechSynthesis.getVoices();

// ---------- yön seçici ----------
function setDir(d) {
  dir = d; store.set('dir', d);
  document.querySelectorAll('.dir button').forEach(b => {
    const on = b.dataset.dir === d;
    b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
  });
  input.placeholder = d === 'tr' ? 'Türkçe kelime ara…' : d === 'en' ? 'İngilizce kelime ara…' : 'Kelime veya ifade ara…';
}
document.querySelectorAll('.dir button').forEach(b => b.addEventListener('click', () => { setDir(b.dataset.dir); input.focus(); }));
setDir(dir);

// ---------- arama & öneriler ----------
function go(q, forceLang) {
  q = q.trim();
  if (!q) return;
  hideSuggest();
  input.blur();
  const lang = forceLang || (dir === 'auto' ? (isTurkishText(q) ? 'tr' : 'ara') : dir);
  location.hash = lang === 'ara' ? `#/ara/${encodeURIComponent(q)}` : link(q, lang);
}
$('#searchForm').addEventListener('submit', e => {
  e.preventDefault();
  const sel = sugBox.querySelector('[aria-selected="true"]');
  if (sel && !sugBox.hidden) go(sel.dataset.word, sel.dataset.lang); else go(input.value);
});

let sugTimer, sugSeq = 0;
input.addEventListener('input', () => {
  $('#clearBtn').hidden = !input.value;
  clearTimeout(sugTimer);
  const v = input.value;
  if (v.trim().length < 2) { hideSuggest(); return; }
  sugTimer = setTimeout(async () => {
    const seq = ++sugSeq;
    const items = await suggest(v, dir);
    if (seq !== sugSeq || input.value !== v) return;
    if (!items.length) { hideSuggest(); return; }
    sugBox.innerHTML = items.map(it =>
      `<li role="option" data-word="${esc(it.word)}" data-lang="${it.lang}"><span>${esc(it.word)}</span><span class="lang">${it.lang === 'en' ? 'EN' : 'TR'}</span></li>`).join('');
    sugBox.hidden = false;
  }, 180);
});
input.addEventListener('keydown', e => {
  if (sugBox.hidden || !['ArrowDown', 'ArrowUp', 'Escape'].includes(e.key)) return;
  e.preventDefault();
  if (e.key === 'Escape') { hideSuggest(); return; }
  const items = [...sugBox.children];
  let i = items.findIndex(li => li.getAttribute('aria-selected') === 'true');
  items[i]?.setAttribute('aria-selected', 'false');
  i = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
  items[i].setAttribute('aria-selected', 'true');
  input.value = items[i].dataset.word;
});
sugBox.addEventListener('mousedown', e => {
  const li = e.target.closest('li');
  if (li) { e.preventDefault(); input.value = li.dataset.word; go(li.dataset.word, li.dataset.lang); }
});
input.addEventListener('blur', () => setTimeout(hideSuggest, 120));
function hideSuggest() { sugBox.hidden = true; sugBox.innerHTML = ''; sugSeq++; }
$('#clearBtn').addEventListener('click', () => { input.value = ''; $('#clearBtn').hidden = true; hideSuggest(); input.focus(); });

// sesle arama
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  const mic = $('#micBtn');
  mic.hidden = false;
  mic.addEventListener('click', () => {
    const r = new SR();
    r.lang = dir === 'tr' ? 'tr-TR' : 'en-US';
    r.interimResults = false;
    r.onresult = ev => { const t = ev.results[0][0].transcript; input.value = t; go(t); };
    r.onerror = () => toast('Ses algılanamadı');
    r.start(); toast('Dinliyorum…');
  });
}

// ---------- tema ----------
function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme(store.get('theme', null));
$('#themeBtn').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  const next = dark ? 'light' : 'dark';
  store.set('theme', next); applyTheme(next);
});

// ---------- yönlendirme ----------
const routes = [
  [/^#\/?$/, () => renderHome(), 'home'],
  [/^#\/kaydedilenler$/, () => renderSaved(), 'saved'],
  [/^#\/gecmis$/, () => renderHistory(), 'history'],
  [/^#\/kartlar$/, () => renderCards(), 'cards'],
  [/^#\/ders$/, () => renderBookHome(view), 'lessons'],
  [/^#\/ders\/(\d+\.\d+)$/, (m) => renderLesson(view, m[1]), 'lessons'],
  [/^#\/ders\/(\d+\.\d+)\/(\d+)$/, (m) => renderSlide(view, m[1], +m[2]), 'lessons'],
  [/^#\/oyun(?:\/(\d+(?:\.\d+)?))?$/, (m) => renderGame(view, m[1] || ''), 'game'],
  [/^#\/(en|tr|ara)\/(.+)$/, (m) => renderLookup(decodeURIComponent(m[2]), m[1]), 'home'],
];
let renderSeq = 0;
function router() {
  const h = location.hash || '#/';
  for (const [re, fn, tab] of routes) {
    const m = h.match(re);
    if (m) {
      document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab && (tab !== 'home' || !m[2])));
      renderSeq++;
      stopSpeech();
      window.scrollTo(0, 0);
      if (!/^#\/(en|tr|ara)\//.test(h)) input.value = '';
      fn(m);
      $('#clearBtn').hidden = !input.value;
      return;
    }
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', router);

// ---------- ana sayfa ----------
function wordOfDay() {
  const d = new Date();
  const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  return WORDS[n % WORDS.length];
}
function renderHome() {
  document.title = 'Lügat — İngilizce ⇄ Türkçe Sözlük';
  const w = wordOfDay();
  const h = history().slice(0, 12);
  view.innerHTML = `
    ${navigator.onLine ? '' : '<div class="offline-banner">Çevrimdışısın — yalnızca daha önce aradığın kelimeler görüntülenebilir.</div>'}
    <section class="card wotd">
      <div class="label">Günün kelimesi</div>
      <h2><a href="${link(w, 'en')}">${esc(w)}</a></h2>
      <div id="wotdTr" class="muted">${skeleton(1)}</div>
    </section>
    ${h.length ? `<div class="section-title">Son aramalar</div>
      <div class="chips">${h.map(x => `<a class="chip" href="${link(x.word, x.lang)}">${esc(x.word)} <span class="lang-tag">${x.lang.toUpperCase()}</span></a>`).join('')}</div>` : ''}
    <a class="card promo game-promo" href="#/oyun">
      <div><div class="label">Yeni · Oyun</div><b>Resimli tahmin 🎯</b>
      <div class="small muted">Görsele ve ipucuna bak, İngilizcesini yaz — puan topla, rekor kır</div></div><span class="promo-arrow">›</span></a>
    <a class="card promo" href="#/ders">
      <div><div class="label">Dersler</div><b>Ünite ünite kelimeler</b>
      <div class="small muted">Heceli telaffuz, görseller, cümle kalıpları ve sunum modu</div></div><span class="promo-arrow">›</span></a>
    <div class="section-title">İpuçları</div>
    <section class="card small">
      <ul class="tips" style="margin:0;padding-left:18px">
        <li><b>Oto</b> modunda kelimenin dili otomatik algılanır; hem İngilizce hem Türkçe olan kelimelerde iki sekme görürsün.</li>
        <li>İfade veya cümle de yazabilirsin (ör. <a href="#/ara/${encodeURIComponent('give up')}">give up</a>, <a href="#/tr/${encodeURIComponent('kolay gelsin')}">kolay gelsin</a>).</li>
        <li>Tanımlardaki kelimelere dokunarak o kelimeye geçebilirsin.</li>
        <li>★ ile kaydettiğin kelimeleri <a href="#/kartlar">Kartlar</a> bölümünde çalışabilirsin.</li>
        <li>Telefonda tarayıcı menüsünden <b>Ana ekrana ekle</b> diyerek uygulama gibi kullanabilirsin.</li>
      </ul>
    </section>`;
  const seq = renderSeq;
  wiktTurkishTranslations(w).then(groups => {
    if (seq !== renderSeq) return;
    const words = summaryWords(groups, 6);
    $('#wotdTr').innerHTML = words.length ? `<span class="tr-line">${words.map(esc).join(', ')}</span>` : 'Anlamı için dokun.';
  }).catch(() => { if (seq === renderSeq) $('#wotdTr').textContent = 'Anlamı için dokun.'; });
}

function summaryWords(groups, max = 8) {
  const out = [];
  for (const g of groups.filter(g => g.checked).concat(groups.filter(g => !g.checked))) {
    for (const w of g.words) if (!out.includes(w)) out.push(w);
  }
  return out.slice(0, max);
}

// ---------- kelime sayfası ----------
async function renderLookup(q, mode) {
  document.title = `${q} — Lügat`;
  input.value = q; $('#clearBtn').hidden = false;
  const seq = renderSeq;
  view.innerHTML = `<section class="card"><h1 class="headword">${esc(q)}</h1>${skeleton(4)}</section>`;

  const multiWord = /\s/.test(q.trim());
  const [rest, dict] = await Promise.all([
    wiktDefinitions(q),
    mode === 'tr' ? null : englishEntry(q),
  ]);
  if (seq !== renderSeq) return;

  const hasEn = mode !== 'tr' && (dict || rest.en?.length);
  const hasTr = mode !== 'en' && rest.tr?.length;

  if (!hasEn && !hasTr) {
    return renderMachine(q, mode === 'tr' || (mode === 'ara' && isTurkishText(q)) ? 'tr' : (mode === 'en' ? 'en' : 'auto'), seq, multiWord);
  }

  const tabs = [];
  if (hasEn) tabs.push(['en', 'İngilizce → Türkçe']);
  if (hasTr) tabs.push(['tr', 'Türkçe → İngilizce']);
  const first = mode === 'tr' ? 'tr' : tabs[0][0];
  view.innerHTML = `${tabs.length > 1 ? `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button data-k="${k}" class="${k === first ? 'on' : ''}" role="tab">${l}</button>`).join('')}</div>` : ''}<div id="entry"></div>`;
  const show = (k) => {
    view.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    addHistory(q, k);
    if (k === 'en') renderEnglish(q, dict, rest.en, seq); else renderTurkish(q, rest.tr, seq);
  };
  view.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.k)));
  show(first);
}

function headerHTML(word, lang) {
  const s = isSaved(word, lang);
  return `<div class="entry-head">
    <div><span class="lang-tag">${lang === 'en' ? 'İNGİLİZCE' : 'TÜRKÇE'}</span><h1 class="headword">${esc(word)}</h1></div>
    <div class="entry-actions">
      <button class="icon-btn ${s ? 'saved' : ''}" data-act="save" aria-label="Kaydet" title="Kaydet">${s ? ICON.star : ICON.starO}</button>
      <button class="icon-btn" data-act="share" aria-label="Paylaş" title="Paylaş">${ICON.share}</button>
    </div></div>`;
}
function wireHeader(root, word, lang, getTr) {
  root.querySelector('[data-act="save"]').addEventListener('click', e => {
    const on = toggleSaved(word, lang, getTr());
    e.currentTarget.classList.toggle('saved', on);
    e.currentTarget.innerHTML = on ? ICON.star : ICON.starO;
  });
  root.querySelector('[data-act="share"]').addEventListener('click', async () => {
    const url = location.href;
    const text = `${word}${getTr() ? ' — ' + getTr() : ''}`;
    try {
      if (navigator.share) await navigator.share({ title: word, text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Bağlantı kopyalandı'); }
    } catch { /* iptal */ }
  });
}

function renderEnglish(word, dict, restEn, seq) {
  const el = $('#entry');
  const display = dict?.[0]?.word || word;
  let trSummary = '';

  // telaffuz
  const phon = (dict || []).flatMap(e => e.phonetics || []);
  const pick = (re) => phon.find(p => p.audio && re.test(p.audio));
  const uk = pick(/-uk\.mp3$/) || null, us = pick(/-us\.mp3$/) || pick(/-au\.mp3$/) || null;
  const ipa = (dict || []).map(e => e.phonetic).find(Boolean) || phon.map(p => p.text).find(Boolean) || '';
  const pronItem = (label, p, lang) => `<span class="pron-item"><b>${label}</b>
    <button class="play" data-say="${lang}" data-audio="${esc(p?.audio || '')}" aria-label="${label} telaffuz">${ICON.play}</button>
    <span class="ipa">${esc(p?.text || ipa)}</span></span>`;

  // tanımlar
  let defsHTML = '';
  if (restEn?.length) {
    // Wiktionary tanımları daha temiz ve kapsamlı; eş/zıt anlamlıları Free Dictionary'den ekle
    const syn = new Set(), ant = new Set();
    for (const e of dict || []) for (const m of e.meanings || []) {
      (m.synonyms || []).forEach(x => syn.add(x)); (m.antonyms || []).forEach(x => ant.add(x));
    }
    defsHTML = restDefsHTML(restEn, 'en') + nyms('Eş anlamlı', syn) + nyms('Zıt anlamlı', ant);
  } else if (dict) {
    const byPos = new Map();
    for (const e of dict) for (const m of e.meanings || []) {
      const arr = byPos.get(m.partOfSpeech) || { defs: [], syn: new Set(), ant: new Set() };
      arr.defs.push(...m.definitions);
      (m.synonyms || []).forEach(s => arr.syn.add(s)); (m.antonyms || []).forEach(s => arr.ant.add(s));
      m.definitions.forEach(d => { (d.synonyms || []).forEach(s => arr.syn.add(s)); (d.antonyms || []).forEach(s => arr.ant.add(s)); });
      byPos.set(m.partOfSpeech, arr);
    }
    for (const [pos, { defs, syn, ant }] of byPos) {
      defsHTML += `<div class="pos-block"><span class="pos">${esc(pos)} <span class="muted small">(${posTR(pos)})</span></span>
        <ol class="senses">${defs.slice(0, 12).map(d => `<li>
          <div class="gloss">${esc(d.definition)}</div>
          <div class="tr-slot"></div>
          ${d.example ? `<p class="ex">${highlight(esc(d.example), display)}<span class="ex-tr"></span></p>` : ''}
          <button class="mini-btn" data-tr="${esc(d.definition)}" ${d.example ? `data-ex="${esc(d.example)}"` : ''}>Türkçesi</button>
        </li>`).join('')}</ol>
        ${nyms('Eş anlamlı', syn)}${nyms('Zıt anlamlı', ant)}</div>`;
    }
  }

  el.innerHTML = `<section class="card">
      ${headerHTML(display, 'en')}
      <div class="pron">${pronItem('UK', uk, 'en-GB')}${pronItem('US', us, 'en-US')}</div>
      <div class="tr-summary"><div class="lbl">Türkçe karşılıkları</div><div class="words" id="trWords">${skeleton(1)}</div></div>
    </section>
    <div id="learnBox"></div>
    <div id="trGroups"></div>
    ${defsHTML ? `<div class="section-title">İngilizce tanımlar</div><section class="card">${defsHTML}
      <div class="src">Kaynak: <a href="https://dictionaryapi.dev" target="_blank" rel="noopener">Free Dictionary API</a> · <a href="https://en.wiktionary.org/wiki/${encodeURIComponent(display)}" target="_blank" rel="noopener">Wiktionary</a> (CC BY-SA)</div></section>` : ''}`;

  wireHeader(el, display, 'en', () => trSummary);
  el.querySelectorAll('.play').forEach(b => b.addEventListener('click', () => speak(display, b.dataset.say, b.dataset.audio)));
  wireTranslateButtons(el);

  // öğrenme kartı: ders kitabında varsa hazır veri, yoksa otomatik
  const audio = { audioUK: uk?.audio || '', audioUS: us?.audio || '' };
  findBookItem(display).then(item => {
    if (seq !== renderSeq) return;
    if (!item) {
      const exs = [];
      for (const e of restEn || []) for (const d of e.definitions || []) for (const x of d.parsedExamples || []) {
        const t = new DOMParser().parseFromString(x.example || '', 'text/html').body.textContent.trim();
        if (t && t.length < 160 && t.split(/\s+/).length > 3) exs.push(t);
      }
      for (const e of dict || []) for (const m of e.meanings || []) for (const d of m.definitions || []) if (d.example) exs.push(d.example);
      const pos = (restEn?.[0]?.partOfSpeech || dict?.[0]?.meanings?.[0]?.partOfSpeech || '').toLowerCase();
      item = autoItem(display, { ipa: ipa.split(',')[0], pos, examples: [...new Set(exs)] });
    }
    renderLearnCard($('#learnBox'), item, audio);
  });

  // Türkçe çeviriler (Wiktionary), yoksa makine çevirisi
  wiktTurkishTranslations(display).then(async groups => {
    if (seq !== renderSeq) return;
    const words = summaryWords(groups);
    if (words.length) {
      trSummary = words.slice(0, 4).join(', ');
      $('#trWords').innerHTML = words.map(w => `<a href="${link(w, 'tr')}">${esc(w)}</a>`).join(', ');
      $('#trGroups').innerHTML = `<div class="section-title">Anlamlarına göre Türkçesi</div><section class="card">${trGroupsHTML(groups)}
        <div class="src">Kaynak: <a href="https://en.wiktionary.org/wiki/${encodeURIComponent(display)}#Translations" target="_blank" rel="noopener">Wiktionary çeviri tabloları</a> (CC BY-SA)</div></section>`;
    } else {
      const mt = await machineTranslate(display, 'en', 'tr').catch(() => null);
      if (seq !== renderSeq) return;
      const all = mt?.text ? [mt.text, ...mt.alts] : [];
      trSummary = all.slice(0, 3).join(', ');
      $('#trWords').innerHTML = all.length
        ? `${all.map(w => `<a href="${link(w, 'tr')}">${esc(w)}</a>`).join(', ')} <div class="small muted">Makine çevirisi (MyMemory)</div>`
        : '<span class="muted small">Türkçe karşılık bulunamadı.</span>';
    }
    updateSavedTr(display, 'en', trSummary);
  });
}

function trGroupsHTML(groups) {
  const byPos = new Map();
  for (const g of groups) { const a = byPos.get(g.pos) || []; a.push(g); byPos.set(g.pos, a); }
  let html = '';
  for (const [pos, gs] of byPos) {
    html += `<div class="pos-block">${pos ? `<span class="pos">${esc(pos)} <span class="muted small">(${posTR(pos)})</span></span>` : ''}
      <ol class="senses">${gs.map(g => `<li>
        ${g.gloss ? `<div class="gloss">${esc(g.gloss)}</div>` : '<div class="gloss muted">Diğer karşılıklar <span class="small">(doğrulanmamış)</span></div>'}
        <div class="tr-line">${g.words.map(w => `<a class="tw" href="${link(w, 'tr')}">${esc(w)}</a>`).join(', ')}</div>
      </li>`).join('')}</ol></div>`;
  }
  return html;
}

function renderTurkish(word, entries, seq) {
  const el = $('#entry');
  const plain = [];
  let html = '';
  for (const e of entries) {
    html += `<div class="pos-block"><span class="pos">${esc(posTR(e.partOfSpeech))} <span class="muted small">(${esc((e.partOfSpeech || '').toLowerCase())})</span></span>
      <ol class="senses">${e.definitions.filter(d => d.definition && !/^\s*$/.test(d.definition)).map(d => {
        const def = safeDefHTML(d.definition, 'en');
        const txt = new DOMParser().parseFromString(def, 'text/html').body.textContent.trim();
        if (txt) plain.push(txt);
        const exs = (d.parsedExamples || []).slice(0, 2).map(x =>
          `<p class="ex">${safeDefHTML(x.example, 'tr')}${x.translation ? `<span class="ex-tr">${safeDefHTML(x.translation, 'en')}</span>` : ''}</p>`).join('');
        return `<li><div class="tr-line">${def}</div>${exs}</li>`;
      }).join('')}</ol></div>`;
  }
  const summary = plain.slice(0, 3).join('; ');
  el.innerHTML = `<section class="card">
      ${headerHTML(word, 'tr')}
      <div class="pron"><span class="pron-item"><b>TR</b><button class="play" aria-label="Telaffuz">${ICON.play}</button></span></div>
      <div class="tr-summary"><div class="lbl">İngilizce karşılıkları</div><div class="words">${esc(summary) || '—'}</div></div>
    </section>
    <div id="learnBox"></div>
    <div class="section-title">Anlamlar</div>
    <section class="card">${html}
      <div class="src">Kaynak: <a href="https://en.wiktionary.org/wiki/${encodeURIComponent(word)}#Turkish" target="_blank" rel="noopener">Wiktionary</a> (CC BY-SA)</div></section>`;
  wireHeader(el, word, 'tr', () => summary);
  el.querySelector('.play').addEventListener('click', () => speak(word, 'tr-TR'));
  updateSavedTr(word, 'tr', summary);
  const trEx = [];
  for (const e of entries) for (const d of e.definitions || []) for (const x of d.parsedExamples || []) {
    const txt = (h) => new DOMParser().parseFromString(h || '', 'text/html').body.textContent.trim();
    if (x.example) trEx.push({ en: txt(x.example), tr: txt(x.translation) });
  }
  renderLearnCard($('#learnBox'), {
    w: word, syl: syllabifyTR(word), stress: -1, pos: (entries[0]?.partOfSpeech || '').toLowerCase(),
    tr: summary, examples: trEx.slice(0, 3), img: (plain[0] || word).split(/[;,(]/)[0].slice(0, 40),
  }, { lang: 'tr' });
}

const LOW_POS = ['symbol', 'letter', 'proper noun', 'abbreviation', 'initialism', 'acronym'];
const posRank = (p) => LOW_POS.includes((p || '').toLowerCase()) ? 1 : 0;
function restDefsHTML(entries, linkLang) {
  return [...entries].sort((a, b) => posRank(a.partOfSpeech) - posRank(b.partOfSpeech)).map(e => `<div class="pos-block"><span class="pos">${esc((e.partOfSpeech || '').toLowerCase())} <span class="muted small">(${posTR(e.partOfSpeech)})</span></span>
    <ol class="senses">${e.definitions.filter(d => d.definition).slice(0, 12).map(d => {
      const def = safeDefHTML(d.definition, linkLang);
      const plain = new DOMParser().parseFromString(def, 'text/html').body.textContent.trim();
      const ex = (d.parsedExamples || [])[0]?.example || '';
      const exPlain = ex ? new DOMParser().parseFromString(ex, 'text/html').body.textContent.trim() : '';
      return `<li><div class="gloss">${def}</div><div class="tr-slot"></div>
        ${ex ? `<p class="ex">${safeDefHTML(ex, linkLang)}<span class="ex-tr"></span></p>` : ''}
        <button class="mini-btn" data-tr="${esc(plain)}" ${exPlain ? `data-ex="${esc(exPlain)}"` : ''}>Türkçesi</button></li>`;
    }).join('')}</ol></div>`).join('');
}

function wireTranslateButtons(root) {
  root.querySelectorAll('[data-tr]').forEach(btn => btn.addEventListener('click', async () => {
    const li = btn.closest('li');
    btn.disabled = true; btn.textContent = 'Çevriliyor…';
    try {
      const [d, x] = await Promise.all([
        machineTranslate(btn.dataset.tr, 'en', 'tr'),
        btn.dataset.ex ? machineTranslate(btn.dataset.ex, 'en', 'tr') : null,
      ]);
      li.querySelector('.tr-slot').innerHTML = `<div class="tr-machine">${esc(d.text || 'Çeviri bulunamadı')}</div>`;
      if (x?.text) li.querySelector('.ex-tr').textContent = x.text;
      btn.remove();
    } catch {
      btn.disabled = false; btn.textContent = 'Türkçesi'; toast('Çeviri servisine ulaşılamadı');
    }
  }));
}

function nyms(label, set) {
  const arr = [...set].slice(0, 12);
  if (!arr.length) return '';
  return `<div class="nyms"><span class="k">${label}:</span>${arr.map(w => `<a href="${link(w, 'en')}">${esc(w)}</a>`).join('')}</div>`;
}
function highlight(htmlText, word) {
  const re = new RegExp(`\\b(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\w*)`, 'gi');
  return htmlText.replace(re, '<b>$1</b>');
}

async function renderMachine(q, lang, seq, multiWord) {
  const tryPairs = lang === 'tr' ? [['tr', 'en']] : lang === 'en' ? [['en', 'tr']] : [['en', 'tr'], ['tr', 'en']];
  view.innerHTML = `<section class="card"><h1 class="headword">${esc(q)}</h1>${skeleton(2)}</section>`;
  let res = null, pair = null;
  for (const p of tryPairs) {
    try { res = await machineTranslate(q, p[0], p[1]); } catch { res = null; }
    if (res?.text) { pair = p; break; }
  }
  if (seq !== renderSeq) return;
  if (!res?.text) {
    view.innerHTML = `<section class="card empty"><h2 class="headword">${esc(q)}</h2>
      <p>Sonuç bulunamadı${navigator.onLine ? '' : ' (çevrimdışısın)'}.</p>
      <p class="small">Yazımı kontrol et ya da yukarıdan çeviri yönünü değiştir.</p></section>`;
    return;
  }
  const [from, to] = pair;
  addHistory(q, from);
  view.innerHTML = `<section class="card">
      ${headerHTML(q, from)}
      <div class="pron"><span class="pron-item"><b>${from.toUpperCase()}</b><button class="play" data-l="${from === 'en' ? 'en-GB' : 'tr-TR'}" data-t="${esc(q)}">${ICON.play}</button></span></div>
      <div class="tr-summary"><div class="lbl">${to === 'tr' ? 'Türkçesi' : 'İngilizcesi'}</div>
        <div class="mt-box">${esc(res.text)} <button class="play" data-l="${to === 'en' ? 'en-GB' : 'tr-TR'}" data-t="${esc(res.text)}" style="vertical-align:middle">${ICON.play}</button></div>
        ${res.alts.length ? `<div class="alts small"><span class="muted">Diğer çeviriler:</span> ${res.alts.map(esc).join(' · ')}</div>` : ''}
      </div>
      <div class="src">${multiWord ? 'İfade/cümle çevirisi' : 'Sözlükte kayıt bulunamadı; makine çevirisi gösteriliyor'} · Kaynak: MyMemory</div>
    </section>`;
  wireHeader(view, q, from, () => res.text);
  view.querySelectorAll('.play').forEach(b => b.addEventListener('click', () => speak(b.dataset.t, b.dataset.l)));
}

// ---------- kaydedilenler / geçmiş ----------
function listPage(title, items, key) {
  document.title = `${title} — Lügat`;
  input.value = '';
  view.innerHTML = `<div class="section-title" style="margin-top:4px">${title}</div>
    ${items.length ? `<section class="card"><div class="chips">${items.map((x, i) => `<span class="chip">
        <a href="${link(x.word, x.lang)}">${esc(x.word)}</a>${x.tr ? `<span class="muted small">${esc(x.tr)}</span>` : ''}
        <button class="x" data-i="${i}" aria-label="Sil">×</button></span>`).join('')}</div></section>
      <button class="btn" id="clearAll">Tümünü temizle</button>`
    : `<section class="card empty">${key === 'saved' ? 'Henüz kelime kaydetmedin. Bir kelime sayfasında ☆ simgesine dokun.' : 'Geçmiş boş.'}</section>`}`;
  view.querySelectorAll('.x').forEach(b => b.addEventListener('click', () => {
    const arr = store.get(key, []); arr.splice(+b.dataset.i, 1); store.set(key, arr); router();
  }));
  $('#clearAll')?.addEventListener('click', () => { if (confirm('Tümü silinsin mi?')) { store.set(key, []); router(); } });
}
const renderSaved = () => listPage('Kaydedilenler', saved(), 'saved');
const renderHistory = () => listPage('Geçmiş', history(), 'history');

// ---------- kelime kartları ----------
function renderCards() {
  document.title = 'Kartlar — Lügat';
  input.value = '';
  let deck = saved().slice();
  if (!deck.length) {
    view.innerHTML = `<div class="section-title" style="margin-top:4px">Kelime kartları</div>
      <section class="card empty">Kart çalışmak için önce kelime kaydet (☆).</section>`;
    return;
  }
  let i = 0;
  const draw = () => {
    const c = deck[i];
    view.innerHTML = `<div class="section-title" style="margin-top:4px">Kelime kartları · ${i + 1}/${deck.length}</div>
      <div class="flash" id="flash"><div class="flash-inner">
        <div class="face"><div><div class="big">${esc(c.word)}</div><div class="muted small">Çevirmek için dokun</div></div></div>
        <div class="face back"><div><div class="big" style="font-size:26px">${esc(c.tr || '—')}</div>
          <a class="small" href="${link(c.word, c.lang)}">Ayrıntılar →</a></div></div>
      </div></div>
      <div class="flash-ctrl">
        <button class="btn" id="prev">‹ Önceki</button>
        <button class="btn" id="shuffle">Karıştır</button>
        <button class="btn primary" id="next">Sonraki ›</button>
      </div>`;
    $('#flash').addEventListener('click', e => { if (!e.target.closest('a')) $('#flash').classList.toggle('flipped'); });
    $('#prev').onclick = () => { i = (i - 1 + deck.length) % deck.length; draw(); };
    $('#next').onclick = () => { i = (i + 1) % deck.length; draw(); };
    $('#shuffle').onclick = () => { deck.sort(() => Math.random() - 0.5); i = 0; draw(); };
  };
  draw();
}

// ---------- başlat ----------
window.addEventListener('online', () => { if (!location.hash || location.hash === '#/') router(); });
document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); input.select(); }
});
router();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
