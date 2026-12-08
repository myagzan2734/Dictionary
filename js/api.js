// Veri kaynakları (hepsi ücretsiz, anahtar gerektirmez, CORS açık):
//  - Wiktionary (CC BY-SA): İngilizce kelimelerin Türkçe çeviri tabloları + Türkçe kelimelerin İngilizce anlamları
//  - Free Dictionary API (dictionaryapi.dev): İngilizce tanımlar, örnekler, IPA, UK/US ses kayıtları
//  - Datamuse: İngilizce otomatik tamamlama
//  - MyMemory: cümle/ifade çevirisi ve yedek çeviri

const WIKT = 'https://en.wiktionary.org';
const TIMEOUT = 12000;

// ---------- küçük önbellek (localStorage, LRU benzeri) ----------
const CACHE_KEY = 'lugat.cache.v1';
const CACHE_MAX = 250;
let memCache = null;
function loadCache() {
  if (memCache) return memCache;
  try { memCache = JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch { memCache = {}; }
  return memCache;
}
function saveCache() {
  try {
    const entries = Object.entries(memCache).sort((a, b) => b[1].t - a[1].t).slice(0, CACHE_MAX);
    memCache = Object.fromEntries(entries);
    localStorage.setItem(CACHE_KEY, JSON.stringify(memCache));
  } catch { /* kota dolu veya gizli mod */ }
}

async function getJSON(url, { cache = true, allow404 = false } = {}) {
  const c = loadCache();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (res.status === 404 && allow404) { return null; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (cache) { c[url] = { t: Date.now(), d: data }; saveCache(); }
    return data;
  } catch (err) {
    if (c[url]) return c[url].d; // çevrimdışıysa önbellekten
    if (allow404 && !navigator.onLine) return null;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- yardımcılar ----------
const enc = encodeURIComponent;
export const isTurkishText = (s) => /[çğıöşüÇĞİÖŞÜ]/.test(s);

function cleanWikitext(s) {
  return s
    .replace(/\{\{(?:w|l|m)\|(?:[a-z-]+\|)?([^}|]+)(?:\|[^}]*)?\}\}/g, '$1')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const POS_TR = {
  noun: 'isim', verb: 'fiil', adjective: 'sıfat', adverb: 'zarf', pronoun: 'zamir', preposition: 'edat',
  postposition: 'edat', conjunction: 'bağlaç', interjection: 'ünlem', determiner: 'belirleyici', article: 'tanımlık',
  numeral: 'sayı', number: 'sayı', particle: 'edat', phrase: 'ifade', 'prepositional phrase': 'edat öbeği',
  idiom: 'deyim', proverb: 'atasözü', prefix: 'önek', suffix: 'sonek', contraction: 'kısaltma',
  abbreviation: 'kısaltma', 'proper noun': 'özel isim', symbol: 'sembol', letter: 'harf', 'phrasal verb': 'öbek fiil',
};
export const posTR = (p) => POS_TR[(p || '').toLowerCase()] || (p || '').toLowerCase();
const POS_SET = new Set(Object.keys(POS_TR));

// ---------- Wiktionary: İngilizce kelimenin Türkçe çevirileri ----------
async function fetchWikitext(page) {
  const url = `${WIKT}/w/api.php?action=parse&page=${enc(page)}&prop=wikitext&format=json&formatversion=2&redirects=1&origin=*`;
  const data = await getJSON(url);
  return data?.parse?.wikitext || null;
}

function englishSection(text) {
  const start = text.search(/^==\s*English\s*==\s*$/m);
  if (start < 0) return '';
  const rest = text.slice(start + 5);
  const end = rest.search(/^==[^=].*==\s*$/m);
  return end < 0 ? rest : rest.slice(0, end);
}

function parseTranslations(section) {
  const out = []; // {pos, gloss, words:[], checked}
  let pos = '';
  let current = null;
  let needSubpage = false;
  for (const line of section.split('\n')) {
    const h = line.match(/^(=+)\s*(.+?)\s*\1\s*$/);
    if (h) {
      const name = h[2].toLowerCase();
      if (POS_SET.has(name)) pos = name;
      current = null;
      continue;
    }
    if (/\{\{see translation subpage/.test(line)) { needSubpage = true; continue; }
    const tt = line.match(/\{\{trans-top(?:-also|-see)?\|([^]*?)\}\}(?!\})/);
    if (tt) {
      const gloss = cleanWikitext(tt[1].split('|').filter(p => !/^id=/.test(p))[0] || '');
      current = { pos, gloss, words: [], checked: true };
      out.push(current);
      continue;
    }
    if (/\{\{checktrans-top/.test(line)) {
      current = { pos, gloss: '', words: [], checked: false };
      out.push(current);
      continue;
    }
    if (/^\*\s*Turkish\s*:/.test(line) && current) {
      const re = /\{\{tt?\+?\|tr\|([^|}]+)((?:\|[^}]*)?)\}\}/g;
      let m;
      while ((m = re.exec(line))) {
        const word = m[1].replace(/\[\[|\]\]/g, '').trim();
        if (word && !current.words.includes(word)) current.words.push(word);
      }
    }
  }
  return { groups: out.filter(g => g.words.length), needSubpage };
}

export async function wiktTurkishTranslations(word) {
  const candidates = [word];
  if (word !== word.toLowerCase()) candidates.push(word.toLowerCase());
  for (const w of candidates) {
    let text;
    try { text = await fetchWikitext(w); } catch { continue; }
    if (!text) continue;
    const sec = englishSection(text);
    if (!sec) continue;
    let { groups, needSubpage } = parseTranslations(sec);
    if (needSubpage) {
      try {
        const sub = await fetchWikitext(`${w}/translations`);
        if (sub) groups = groups.concat(parseTranslations(englishSection(sub) || sub).groups);
      } catch { /* alt sayfa yoksa geç */ }
    }
    return groups;
  }
  return [];
}

// ---------- Wiktionary REST: tüm dillerdeki tanımlar ----------
export async function wiktDefinitions(word) {
  const url = `${WIKT}/api/rest_v1/page/definition/${enc(word.replace(/ /g, '_'))}`;
  try { return (await getJSON(url, { allow404: true })) || {}; } catch { return {}; }
}

// ---------- Free Dictionary API ----------
export async function englishEntry(word) {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${enc(word)}`;
  try {
    const data = await getJSON(url, { allow404: true });
    return Array.isArray(data) ? data : null;
  } catch { return null; }
}

// ---------- MyMemory çeviri ----------
export async function machineTranslate(text, from, to) {
  const url = `https://api.mymemory.translated.net/get?q=${enc(text)}&langpair=${from}|${to}`;
  const data = await getJSON(url);
  const main = data?.responseData?.translatedText;
  const norm = (s) => (s || '').trim().toLocaleLowerCase(to);
  const bad = (s) => !s || /^(NA|N\/A)$/i.test(s.trim()) || /MYMEMORY WARNING|QUERY LENGTH/i.test(s) || norm(s) === norm(text);
  const alts = [];
  for (const m of data?.matches || []) {
    const t = (m.translation || '').replace(/<[^>]+>/g, '').trim();
    if (!bad(t) && !alts.some(a => norm(a) === norm(t)) && t.length < 120) alts.push(t);
  }
  const best = bad(main) ? (alts[0] || null) : main;
  return { text: best, alts: alts.filter(a => norm(a) !== norm(best)).slice(0, 6) };
}

// ---------- otomatik tamamlama ----------
export async function suggest(prefix, dir) {
  const q = prefix.trim();
  if (q.length < 2) return [];
  const turkish = dir === 'tr' || (dir === 'auto' && isTurkishText(q));
  if (!turkish) {
    try {
      const data = await getJSON(`https://api.datamuse.com/sug?s=${enc(q)}&max=8`, { cache: false });
      return (data || []).map(d => ({ word: d.word, lang: 'en' }));
    } catch { return []; }
  }
  try {
    const data = await getJSON(`${WIKT}/w/api.php?action=opensearch&search=${enc(q)}&limit=10&namespace=0&format=json&origin=*`, { cache: false });
    return (data?.[1] || []).filter(w => !w.includes('/')).slice(0, 8).map(word => ({ word, lang: 'tr' }));
  } catch { return []; }
}

// ---------- REST tanımlarını güvenli HTML'e çevir ----------
export function safeDefHTML(html, linkLang = 'en') {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const walk = (node) => {
    let s = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { s += escapeHTML(n.textContent); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName.toLowerCase();
      if (tag === 'style' || tag === 'script' || n.classList.contains('maintenance-line') || n.classList.contains('HQToggle')) continue;
      const inner = walk(n);
      if (tag === 'a') {
        const href = n.getAttribute('href') || '';
        const m = href.match(/^\/wiki\/([^#?:]+)(?:#(\w+))?/);
        if (m) {
          const target = decodeURIComponent(m[1]).replace(/_/g, ' ');
          const lang = m[2] === 'Turkish' ? 'tr' : linkLang;
          s += `<a href="#/${lang}/${encodeURIComponent(target)}">${inner}</a>`;
        } else s += inner;
      } else if (tag === 'b' || tag === 'strong') s += `<b>${inner}</b>`;
      else if (tag === 'i' || tag === 'em') s += `<i>${inner}</i>`;
      else s += inner;
    }
    return s;
  };
  return walk(doc.body.firstChild).trim();
}

export function escapeHTML(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
