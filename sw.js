// Lügat service worker: uygulama kabuğunu önbelleğe alır, sözlük yanıtlarını çevrimdışı için saklar.
// Dosyaları değiştirdiğinde VERSION'ı artır ki kullanıcılar yeni sürümü alsın.
const VERSION = 'v10';
const SHELL = `lugat-shell-${VERSION}`;
const DATA = 'lugat-data';
const DATA_MAX = 400;

const ASSETS = [
  './', './index.html', './css/style.css', './js/app.js', './js/api.js', './js/words.js',
  './js/syllables.js', './js/hyph-en.js', './js/speech.js', './js/media.js', './js/learn.js', './js/book.js', './js/prefs.js', './js/progress.js', './js/quiz.js', './js/practice.js', './js/me.js', './js/icons.js', './js/grammar.js', './js/course.js', './data/grammar.json', './data/course.json', './data/book.json', './data/emoji.json',
  './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];
const API_HOSTS = ['en.wiktionary.org', 'api.dictionaryapi.dev', 'api.mymemory.translated.net', 'api.datamuse.com',
  'cdn.jsdelivr.net'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('lugat-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - DATA_MAX; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Sözlük API'leri: önce ağ, olmazsa önbellek
  if (API_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(DATA);
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') { cache.put(req, res.clone()); trim(cache); }
        return res;
      } catch {
        const hit = await cache.match(req);
        if (hit) return hit;
        throw new Error('offline');
      }
    })());
    return;
  }

  // Uygulama dosyaları: önbellekten hızlı aç, arkada güncelle
  if (url.origin === self.location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
      return hit || (await net) || (await cache.match('./index.html'));
    })());
  }
});
