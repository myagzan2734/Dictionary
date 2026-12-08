// Heceleme: İngilizce için Liang (TeX) kalıpları + IPA'ya göre hece sayısı düzeltmesi,
// Türkçe için kural tabanlı heceleme. Vurgu IPA'daki ˈ işaretinden bulunur.
import { EN_PATTERNS, EN_EXCEPTIONS } from './hyph-en.js';

// ---------- Liang ----------
let trie = null;
const exceptions = new Map();
function build() {
  trie = new Map();
  for (const pat of EN_PATTERNS.split(' ')) {
    const letters = pat.replace(/\d/g, '');
    const vals = [];
    let i = 0;
    for (const ch of pat) {
      if (/\d/.test(ch)) vals[i] = +ch; else { if (vals[i] === undefined) vals[i] = 0; i++; }
    }
    if (vals[i] === undefined) vals[i] = 0;
    trie.set(letters, vals);
  }
  for (const e of EN_EXCEPTIONS) exceptions.set(e.replace(/-/g, ''), e.split('-'));
}

function liang(word) {
  if (!trie) build();
  const w = word.toLowerCase();
  if (exceptions.has(w)) return exceptions.get(w);
  const s = `.${w}.`;
  const points = new Array(s.length + 1).fill(0);
  for (let i = 0; i < s.length; i++) {
    for (let j = i + 1; j <= s.length; j++) {
      const v = trie.get(s.slice(i, j));
      if (v) v.forEach((n, k) => { if (n > points[i + k]) points[i + k] = n; });
    }
  }
  const out = [];
  let cur = '';
  for (let i = 0; i < word.length; i++) {
    cur += word[i];
    // points index: s[ i+1 ] is word[i]; break after word[i] if points[i+2] odd
    if (i >= 0 && i < word.length - 2 && points[i + 2] % 2 === 1) { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- yedek: sesli harf gruplarına göre bölme ----------
const V = 'aeiouy';
const DIGRAPHS = ['ch', 'sh', 'th', 'ph', 'wh', 'ck', 'ng', 'qu', 'gh'];
function vowelGroups(word) {
  const w = word.toLowerCase();
  const groups = [];
  for (let i = 0; i < w.length; i++) {
    if (V.includes(w[i]) && !(w[i] === 'y' && i === 0)) {
      const start = i;
      while (i + 1 < w.length && V.includes(w[i + 1])) i++;
      groups.push([start, i]);
    }
  }
  // sondaki sessiz e (make, take) — "le" hariç (table)
  if (groups.length > 1) {
    const [s, e] = groups[groups.length - 1];
    if (s === e && w[s] === 'e' && s === w.length - 1 && !/[^aeiou]le$/.test(w)) groups.pop();
    else if (s === e && w[s] === 'e' && /e[sd]$/.test(w) && s === w.length - 2 && !/[td]ed$|[sxzh]es$/.test(w)) groups.pop();
  }
  return groups;
}
function heuristic(word) {
  const g = vowelGroups(word);
  if (g.length < 2) return [word];
  const cuts = [];
  for (let k = 0; k < g.length - 1; k++) {
    const a = g[k][1] + 1, b = g[k + 1][0]; // ünsüzler [a, b)
    const cons = b - a;
    let cut;
    if (cons <= 1) cut = a;
    else if (cons === 2 && DIGRAPHS.includes(word.slice(a, b).toLowerCase())) cut = a;
    else if (/^[^aeiou]le$/i.test(word.slice(b - 1)) && b === word.length - 2) cut = b - 1;
    else cut = a + 1;
    cuts.push(cut);
  }
  const out = [];
  let prev = 0;
  for (const c of cuts) { out.push(word.slice(prev, c)); prev = c; }
  out.push(word.slice(prev));
  return out.filter(Boolean);
}

// ---------- IPA ----------
const IPA_V = 'aeiouæɑɒɔəɛɜɪʊʌɐɘɵɤɯɨʉøœyɚɝ';
export function ipaNuclei(ipa) {
  const s = (ipa || '').replace(/[\/\[\]()]/g, '');
  const nuclei = [];
  let prevV = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (IPA_V.includes(ch)) { if (!prevV) nuclei.push(i); prevV = true; }
    else if (ch === 'ː' || ch === '̯' || ch === '͡') { /* uzunluk/diftong: aynı hece */ }
    else if (ch === '̩') { nuclei.push(i); prevV = false; } // hecelik ünsüz (bʌtn̩)
    else prevV = false;
  }
  return { s, nuclei };
}
export function stressFromIPA(ipa) {
  const { s, nuclei } = ipaNuclei(ipa);
  const p = s.indexOf('ˈ');
  if (p < 0 || !nuclei.length) return nuclei.length === 1 ? 0 : -1;
  const idx = nuclei.findIndex(n => n > p);
  return idx < 0 ? nuclei.length - 1 : idx;
}

function fitCount(parts, n) {
  // hece sayısını IPA'ya göre ayarla
  let out = parts.slice();
  let guard = 0;
  while (out.length < n && guard++ < 10) {
    // en uzun parçayı sezgisel olarak böl
    let bi = 0;
    out.forEach((p, i) => { if (p.length > out[bi].length) bi = i; });
    const h = heuristic(out[bi]);
    if (h.length < 2) break;
    out.splice(bi, 1, h[0], h.slice(1).join(''));
  }
  while (out.length > n && n > 0 && guard++ < 20) {
    // en kısa komşuları birleştir
    let bi = 0, best = Infinity;
    for (let i = 0; i < out.length - 1; i++) { const l = out[i].length + out[i + 1].length; if (l < best) { best = l; bi = i; } }
    out.splice(bi, 2, out[bi] + out[bi + 1]);
  }
  return out;
}

/** İngilizce kelime/ifade → hece listesi. Kelimeler arasında "|" bulunur. */
export function syllabifyEN(text, ipa) {
  const words = text.trim().split(/\s+/);
  const ipaWords = (ipa || '').replace(/[\/\[\]]/g, '').trim().split(/\s+/);
  const out = [];
  words.forEach((w, wi) => {
    if (wi) out.push('|');
    const m = w.match(/^([^A-Za-z]*)([A-Za-z'-]+)([^A-Za-z]*)$/);
    if (!m) { out.push(w); return; }
    let parts = [];
    for (const seg of m[2].split('-')) {
      if (parts.length) parts[parts.length - 1] += '-';
      parts.push(...(seg.length > 3 ? liang(seg) : [seg]));
    }
    const wipa = words.length === ipaWords.length ? ipaWords[wi] : (words.length === 1 ? ipa : '');
    const n = wipa ? ipaNuclei(wipa).nuclei.length : vowelGroups(m[2]).length;
    if (n) parts = fitCount(parts, n);
    parts[0] = m[1] + parts[0];
    parts[parts.length - 1] += m[3];
    out.push(...parts);
  });
  return out;
}

/** Çok kelimeli ifadede vurgu: IPA'daki ilk ˈ hangi heceye denk geliyor */
export function stressIndexEN(syl, ipa) {
  if (!ipa) return -1;
  const flat = syl.filter(s => s !== '|');
  const st = stressFromIPA(ipa.replace(/\s+/g, ''));
  if (st < 0 || st >= flat.length) return -1;
  let k = -1;
  for (let i = 0; i < syl.length; i++) { if (syl[i] !== '|') k++; if (k === st) return i; }
  return -1;
}

// ---------- Türkçe ----------
const TR_V = 'aeıioöuüâîûAEIİOÖUÜÂÎÛ';
export function syllabifyTR(text) {
  const out = [];
  text.trim().split(/\s+/).forEach((w, wi) => {
    if (wi) out.push('|');
    const isV = (c) => TR_V.includes(c);
    const idx = [];
    for (let i = 0; i < w.length; i++) if (isV(w[i])) idx.push(i);
    if (idx.length < 2) { out.push(w); return; }
    const cuts = [];
    for (let k = 1; k < idx.length; k++) {
      // bir sonraki ünlüden önceki tek ünsüz yeni heceyi başlatır
      const v = idx[k];
      cuts.push(v - 1 > idx[k - 1] ? v - 1 : v);
    }
    let prev = 0;
    for (const c of cuts) { out.push(w.slice(prev, c)); prev = c; }
    out.push(w.slice(prev));
  });
  return out;
}
