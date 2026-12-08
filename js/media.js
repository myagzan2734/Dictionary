// Kelimeyi anlatan görsel: Openverse (CC lisanslı görseller), yoksa Wikimedia Commons.
const KEY = 'lugat.img.v1';
let cache;
function load() { if (!cache) { try { cache = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cache = {}; } } return cache; }
function save() {
  try {
    const e = Object.entries(cache).sort((a, b) => b[1].t - a[1].t).slice(0, 400);
    cache = Object.fromEntries(e);
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch { /* yok say */ }
}

async function fetchJSON(url, ms = 9000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

const LICENSE_URL = (l, v) => l === 'cc0' ? 'https://creativecommons.org/publicdomain/zero/1.0/'
  : l === 'pdm' ? 'https://creativecommons.org/publicdomain/mark/1.0/'
  : `https://creativecommons.org/licenses/${l}/${v || '4.0'}/`;

async function openverse(q) {
  const d = await fetchJSON(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=20&mature=false&aspect_ratio=wide,square&size=medium,large`);
  // başlığı ve etiketleri sorgu kelimeleriyle en çok eşleşen görseli seç
  const terms = q.split(/\s+/).filter(t => t.length > 2).map(t => t.slice(0, Math.max(4, t.length - 2)));
  const score = (x) => {
    const hay = `${x.title || ''} ${(x.tags || []).map(t => t.name).join(' ')}`.toLowerCase();
    return terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
  };
  const cands = (d.results || []).filter(x => x.thumbnail && !/screenshot|logo|poster|diagram|map\b/i.test(x.title || ''));
  if (!cands.length) return null;
  const r = cands.map((x, i) => ({ x, s: score(x) * 10 - i })).sort((a, b) => b.s - a.s)[0].x;
  if (score(r) === 0) return null; // hiç eşleşme yoksa Commons'a düş
  if (!r) return null;
  return {
    src: r.thumbnail, title: r.title || q, by: r.creator || '', link: r.foreign_landing_url || r.url,
    lic: `CC ${(r.license || '').toUpperCase()} ${r.license_version || ''}`.trim(), licUrl: r.license_url || LICENSE_URL(r.license, r.license_version),
  };
}

async function commons(q) {
  const d = await fetchJSON(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent('filetype:bitmap ' + q)}&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json&origin=*`);
  const pages = Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index);
  const terms = q.split(/\s+/).filter(t => t.length > 2).map(t => t.slice(0, Math.max(4, t.length - 2)));
  const p = pages.find(x => x.imageinfo?.[0]?.thumburl && terms.some(t => x.title.toLowerCase().includes(t)));
  if (!p) return null;
  const ii = p.imageinfo[0], m = ii.extmetadata || {};
  const strip = (s) => (s || '').replace(/<[^>]+>/g, '').trim();
  return {
    src: ii.thumburl, title: p.title.replace(/^File:|\.\w+$/g, ''), by: strip(m.Artist?.value).slice(0, 60), link: ii.descriptionurl,
    lic: strip(m.LicenseShortName?.value) || 'Wikimedia Commons', licUrl: m.LicenseUrl?.value || ii.descriptionurl,
  };
}

/** query için görsel bilgisi döndürür: {src,title,by,link,lic,licUrl} ya da null */
export async function findImage(query, fallbackWord = '') {
  const first = await findOne(query);
  if (first || !fallbackWord || fallbackWord.toLowerCase() === query.toLowerCase()) return first;
  return findOne(fallbackWord);
}

async function findOne(query) {
  const q = query.trim().toLowerCase();
  const c = load();
  // bulunamayan görseller 1 gün sonra yeniden denenir
  if (c[q] && (c[q].d || Date.now() - c[q].t < 864e5)) { if (c[q].d) c[q].t = Date.now(); return c[q].d; }
  let res = null;
  try { res = await openverse(q); } catch { /* sınır aşıldı vb. */ }
  if (!res) { try { res = await commons(q); } catch { /* yok */ } }
  c[q] = { t: Date.now(), d: res }; save();
  return res;
}
