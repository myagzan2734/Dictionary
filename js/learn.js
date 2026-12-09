// Öğrenme kartı: renkli heceler + hece hece seslendirme, görsel, kelime ailesi,
// cümle kalıpları ve kelime kelime renklenen örnek cümleler.
import { syllabifyEN, stressIndexEN, syllabifyTR, stressFromIPA } from './syllables.js';
import { spellSyllables, sayWord, karaoke, sentenceHTML, stopSpeech } from './speech.js';
import { imageFor } from './media.js';
import { machineTranslate, escapeHTML as esc, posTR } from './api.js';
import { prefs, trHTML } from './prefs.js';

const ICON = {
  play: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>',
  spk: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z"/></svg>',
};

/** Hece dizisini renkli span'lere çevirir */
export function syllableHTML(syl, stress = -1) {
  let ci = 0;
  return syl.map((s, i) => s === '|'
    ? '<span class="gap"> </span>'
    : `<span class="syl c${(ci++) % 5}${i === stress ? ' stress' : ''}">${esc(s)}</span>`).join('<span class="dot">·</span>')
    .replace(/<span class="dot">·<\/span><span class="gap"> <\/span><span class="dot">·<\/span>/g, '<span class="gap"> </span>');
}

/** Sözlükteki verilerden otomatik öğrenme kartı verisi üretir */
export function autoItem(word, { ipa = '', pos = '', tr = '', examples = [] } = {}) {
  const syl = syllabifyEN(word, ipa);
  let stress = stressIndexEN(syl, ipa);
  if (stress < 0 && syl.filter(s => s !== '|').length === 1) stress = 0;
  return { w: word, pos, syl, stress, ipa, tr, family: [], patterns: [], examples: examples.slice(0, 3).map(en => ({ en })), img: word, auto: true };
}

async function datamusePatterns(item) {
  const w = item.w.toLowerCase();
  if (/\s/.test(w)) return [];
  const pos = (item.pos || '').toLowerCase();
  const get = async (q) => { try { const r = await fetch(`https://api.datamuse.com/words?${q}&max=6`); return r.ok ? r.json() : []; } catch { return []; } };
  const pats = [];
  if (!pos || pos.startsWith('noun')) {
    const adj = (await get(`rel_jjb=${encodeURIComponent(w)}`)).map(x => x.word).slice(0, 4);
    if (adj.length >= 2) pats.push({ p: `${adj.join(' / ')} + ${w}` });
  }
  if (pos.startsWith('adj')) {
    const nouns = (await get(`rel_jja=${encodeURIComponent(w)}`)).map(x => x.word).slice(0, 4);
    if (nouns.length >= 2) pats.push({ p: `${w} + ${nouns.join(' / ')}` });
  }
  return pats;
}

function patternLabel(p, w) {
  // "waste + time / money" → + ve / işaretlerini renklendir, hedef kelimeyi kalın yap
  const head = w.toLowerCase();
  return esc(p)
    .replace(/\s\+\s/g, ' <b class="op">+</b> ')
    .replace(/\s\/\s/g, ' <span class="op">/</span> ')
    .replace(new RegExp(`\\b(${head.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\w*)`, 'i'), '<b class="hw">$1</b>');
}

function sentenceBlock(s, idx, item, lang) {
  const targets = [item.w, ...(item.family || []).map(f => f.w)];
  return `<div class="sent-row">
    <button class="say-btn" data-say-sent aria-label="Listen to the sentence">${ICON.play}</button>
    <div class="sent-body">
      <p class="sent col${idx % 4}" lang="${lang}" data-text="${esc(s.en || s.ex)}">${sentenceHTML(s.en || s.ex, targets, esc)}</p>
      ${s.tr ? trHTML(s.tr, { cls: 'sent-tr' }) : prefs.tr === 'hide' ? '' : `<button class="mini-btn" data-tr-sent>TR</button><p class="sent-tr" hidden></p>`}
    </div>
  </div>`;
}

/**
 * Öğrenme kartını container içine çizer.
 * item: {w,pos,syl,stress,ipa,tr,family,patterns,examples,img,lesson}
 * opts: {audioUK, audioUS, lang:'en'|'tr', link:(w,lang)=>href, compact}
 */
export function renderLearnCard(container, item, opts = {}) {
  const lang = opts.lang || 'en';
  const voice = lang === 'tr' ? 'tr-TR' : 'en-GB';
  const syl = item.syl?.length ? item.syl : (lang === 'tr' ? syllabifyTR(item.w) : syllabifyEN(item.w, item.ipa));
  const stress = item.stress ?? (lang === 'en' ? stressFromIPA(item.ipa) : -1);
  const link = opts.link || ((w, l) => `#/${l}/${encodeURIComponent(w)}`);
  const pats = item.patterns || [];
  const exs = item.examples || [];
  const lessonBadge = item.lesson ? `<a class="lesson-badge" href="#/ders/${item.lesson}">Lesson ${esc(item.lesson)}</a>` : '';

  container.innerHTML = `<section class="card learn">
    <div class="learn-head">${lessonBadge}<span class="learn-label">Word card</span></div>
    <div class="learn-top">
      <div class="learn-word">
        <div class="syl-word" lang="${lang}">${syllableHTML(syl, stress)}</div>
        <div class="learn-meta">${item.ipa ? `<span class="ipa">${esc(item.ipa)}</span>` : ''}${item.pos ? `<span class="pos-pill">${esc(item.pos)}${prefs.tr === 'show' && posTR(item.pos) !== item.pos ? ' · ' + esc(posTR(item.pos)) : ''}</span>` : ''}</div>
        ${syl.filter(s => s !== '|').length > 1 ? `<div class="syl-count">${syl.filter(s => s !== '|').length} syllables${stress >= 0 ? ' · stress: <b>' + esc(syl[stress]) + '</b>' : ''}</div>` : ''}
        <div class="learn-btns">
          <button class="btn primary" data-act="word">${ICON.spk} Listen</button>
          <button class="btn" data-act="spell">Syllables</button>
          <button class="btn" data-act="slow">Slow</button>
        </div>
        ${item.def ? `<div class="learn-def">${esc(item.def)}</div>` : ''}
        ${item.tr ? (lang === 'tr' ? `<div class="learn-tr">${esc(item.tr)}</div>` : trHTML(item.tr, { cls: 'learn-tr' })) : ''}
      </div>
      <figure class="learn-img"><div class="img-ph"></div></figure>
    </div>
    ${item.family?.length ? `<div class="family"><span class="k">Word family</span>${item.family.map(f =>
      `<a class="chip" href="${link(f.w, 'en')}"><b>${esc(f.w)}</b> <span class="muted small">(${esc(f.pos)})</span>${f.tr && prefs.tr === 'show' ? ` <span class="small">${esc(f.tr)}</span>` : ''}</a>`).join('')}</div>` : ''}
    <div class="pats"${pats.length ? '' : ' hidden'}>
      <h3 class="learn-h">Patterns</h3>
      <div class="pat-list">${pats.map((p, i) => `<div class="pattern">
        <div class="pat-frame">${patternLabel(p.p, item.w)}</div>
        ${p.ex ? sentenceBlock(p, i, item, lang) : ''}
      </div>`).join('')}</div>
    </div>
    ${exs.length ? `<h3 class="learn-h">Examples</h3>
      <div class="ex-list">${exs.map((s, i) => sentenceBlock(s, i + pats.length, item, lang)).join('')}</div>` : ''}
    <div class="src img-credit"></div>
  </section>`;

  const root = container.querySelector('.learn');
  const sylEls = () => [...root.querySelectorAll('.syl-word .syl')];
  root.querySelector('[data-act="word"]').onclick = () => sayWord(sylEls(), item.w, { lang: voice, audioUrl: opts.audioUK || opts.audioUS || '' });
  root.querySelector('[data-act="spell"]').onclick = () => spellSyllables(sylEls(), item.w, { lang: voice, audioUrl: opts.audioUK || opts.audioUS || '' });
  root.querySelector('[data-act="slow"]').onclick = () => sayWord(sylEls(), item.w, { lang: voice, rate: 0.55 });
  root.querySelector('.syl-word').onclick = () => spellSyllables(sylEls(), item.w, { lang: voice });
  wireSentences(root, voice);

  // görsel
  const fig = root.querySelector('.learn-img');
  imageFor(item).then(img => {
    if (!img || !root.isConnected) { fig.remove(); return; }
    fig.classList.toggle('emoji', img.kind === 'emoji');
    fig.innerHTML = `<img src="${esc(img.src)}" alt="${esc(item.w)}" loading="lazy">`;
    fig.querySelector('img').onerror = () => fig.remove();
    root.querySelector('.img-credit').innerHTML = `Image: <a href="${esc(img.link)}" target="_blank" rel="noopener">${esc(img.title)}</a>${img.by ? ' · ' + esc(img.by) : ''} · <a href="${esc(img.licUrl)}" target="_blank" rel="noopener">${esc(img.lic)}</a>`;
  });

  // otomatik kartlarda kalıpları Datamuse'tan getir
  if (item.auto && !pats.length) {
    datamusePatterns(item).then(ps => {
      if (!ps.length || !root.isConnected) return;
      const box = root.querySelector('.pats');
      box.hidden = false;
      box.querySelector('.pat-list').innerHTML = ps.map(p => `<div class="pattern"><div class="pat-frame">${patternLabel(p.p, item.w)}</div></div>`).join('');
    });
  }
  return root;
}

export function wireSentences(root, voice = 'en-GB') {
  root.querySelectorAll('[data-say-sent]').forEach(b => b.onclick = () => {
    const p = b.parentElement.querySelector('.sent');
    karaoke(p, p.dataset.text, voice, 0.85);
  });
  root.querySelectorAll('.sent').forEach(p => p.ondblclick = () => karaoke(p, p.dataset.text, voice, 0.85));
  root.querySelectorAll('[data-tr-sent]').forEach(b => b.onclick = async () => {
    const p = b.parentElement.querySelector('.sent');
    const out = b.parentElement.querySelector('.sent-tr');
    b.disabled = true; b.textContent = '…';
    try {
      const r = await machineTranslate(p.dataset.text, 'en', 'tr');
      out.textContent = r.text || 'No translation found'; out.hidden = false; b.remove();
    } catch { b.disabled = false; b.textContent = 'TR'; }
  });
}

export { stopSpeech };
