// Seslendirme: hece hece okuma ve cümlelerde kelime kelime renklendirme (karaoke).
let runId = 0;
let audioEl = null;

function pickVoice(lang) {
  const voices = ('speechSynthesis' in window) ? speechSynthesis.getVoices() : [];
  const norm = (v) => v.lang.replace('_', '-').toLowerCase();
  const want = lang.toLowerCase();
  return voices.find(v => norm(v) === want && /enhanced|premium|natural|google/i.test(v.name))
    || voices.find(v => norm(v) === want)
    || voices.find(v => norm(v).startsWith(want.slice(0, 2)));
}
if ('speechSynthesis' in window) {
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.('voiceschanged', () => speechSynthesis.getVoices());
}

export function stopSpeech() {
  runId++;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  audioEl?.pause();
  document.querySelectorAll('.speaking, .hl').forEach(e => e.classList.remove('speaking', 'hl'));
}

/** Tek bir metni okur; bitince resolve olur. onBoundary(charIndex) kelime sınırlarında çağrılır. */
export function say(text, lang = 'en-GB', { rate = 0.9, onBoundary } = {}) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) { resolve(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = rate;
    const v = pickVoice(lang); if (v) u.voice = v;
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(true); } };
    u.onend = finish; u.onerror = finish;
    if (onBoundary) u.onboundary = (e) => { if (e.name === 'word' || e.name === undefined) onBoundary(e.charIndex); };
    speechSynthesis.speak(u);
    // bazı tarayıcılar onend göndermeyebilir: güvenlik zaman aşımı
    setTimeout(finish, Math.max(2500, text.length * 140 / rate));
  });
}

export function playAudio(url) {
  return new Promise((resolve) => {
    audioEl?.pause();
    audioEl = new Audio(url);
    audioEl.onended = () => resolve(true);
    audioEl.onerror = () => resolve(false);
    audioEl.play().catch(() => resolve(false));
  });
}

const wait = (ms) => new Promise(r => setTimeout(r, ms));

/**
 * Hece hece okuma: her heceyi sırayla vurgular ve yavaşça okur, ardından kelimenin tamamını okur.
 * sylEls: hece span'leri (ayraçlar hariç), word: tam kelime
 */
export async function spellSyllables(sylEls, word, { lang = 'en-GB', audioUrl = '' } = {}) {
  stopSpeech();
  const id = runId;
  const box = sylEls[0]?.parentElement;
  box?.classList.add('speaking');
  for (const el of sylEls) {
    if (id !== runId) return;
    el.classList.add('hl');
    await say(el.dataset.say || el.textContent, lang, { rate: 0.6 });
    await wait(180);
    el.classList.remove('hl');
  }
  if (id !== runId) return;
  await wait(250);
  sylEls.forEach(e => e.classList.add('hl'));
  const ok = audioUrl ? await playAudio(audioUrl) : false;
  if (!ok && id === runId) await say(word, lang, { rate: 0.85 });
  if (id === runId) { sylEls.forEach(e => e.classList.remove('hl')); box?.classList.remove('speaking'); }
}

/** Kelimenin tamamını okurken heceleri soldan sağa renklendirir. */
export async function sayWord(sylEls, word, { lang = 'en-GB', audioUrl = '', rate = 0.9 } = {}) {
  stopSpeech();
  const id = runId;
  const total = sylEls.length || 1;
  const step = Math.max(140, 520 / rate / total);
  const anim = (async () => {
    for (const el of sylEls) { if (id !== runId) return; el.classList.add('hl'); await wait(step); }
  })();
  const ok = audioUrl && rate >= 0.9 ? await playAudio(audioUrl) : false;
  if (!ok && id === runId) await say(word, lang, { rate });
  await anim;
  await wait(200);
  if (id === runId) sylEls.forEach(e => e.classList.remove('hl'));
}

/** Cümleyi kelime span'lerine böler (karaoke için). Hedef kelime(ler) .target alır. */
export function sentenceHTML(text, targets = [], esc) {
  const parts = text.split(/(\s+)/);
  let pos = 0;
  const tg = targets.map(t => t.toLowerCase()).filter(Boolean);
  const stems = tg.flatMap(t => t.split(/\s+/)).map(t => t.replace(/e$/, '').slice(0, Math.max(3, t.length - 2)));
  return parts.map(p => {
    const start = pos; pos += p.length;
    if (/^\s+$/.test(p) || !p) return p;
    const clean = p.toLowerCase().replace(/[^a-zçğıöşü'-]/gi, '');
    const isT = stems.some(s => s && clean.startsWith(s));
    return `<span class="w${isT ? ' target' : ''}" data-s="${start}" data-e="${pos}">${esc(p)}</span>`;
  }).join('');
}

/** Karaoke okuma: el içindeki .w span'lerini konuşmayla eş zamanlı vurgular. */
export async function karaoke(el, text, lang = 'en-GB', rate = 0.9) {
  stopSpeech();
  const id = runId;
  const words = [...el.querySelectorAll('.w')];
  el.classList.add('speaking');
  let gotBoundary = false;
  const mark = (ci) => {
    words.forEach(w => w.classList.toggle('hl', ci >= +w.dataset.s && ci < +w.dataset.e));
  };
  // sınır olayı gelmezse tahmini zamanlamayla ilerle
  const fallback = (async () => {
    await wait(450);
    if (gotBoundary) return;
    for (const w of words) {
      if (gotBoundary || id !== runId) return;
      words.forEach(x => x.classList.remove('hl'));
      w.classList.add('hl');
      await wait(Math.max(220, w.textContent.length * 72 / rate));
    }
  })();
  await say(text, lang, { rate, onBoundary: (ci) => { gotBoundary = true; if (id === runId) mark(ci); } });
  await fallback;
  if (id === runId) { words.forEach(w => w.classList.remove('hl')); el.classList.remove('speaking'); }
}
