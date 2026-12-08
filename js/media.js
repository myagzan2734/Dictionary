// Kelime görselleri:
//  - Ders kelimeleri: Pixabay'den seçilip depoya indirilmiş fotoğraf/illüstrasyon (item.pic)
//  - Diğer kelimeler: OpenMoji çizimi (CC BY-SA 4.0), kelime ↔ emoji dizini data/emoji.json
const OPENMOJI = 'https://cdn.jsdelivr.net/npm/openmoji@15.1.0/color/svg/';
let emojiIdx = null, loading = null;

function loadEmoji() {
  if (emojiIdx) return Promise.resolve(emojiIdx);
  if (!loading) loading = fetch('data/emoji.json').then(r => r.json()).then(d => (emojiIdx = d)).catch(() => { loading = null; return {}; });
  return loading;
}

const STOP = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'for', 'and', 'or', 'be', 'get', 'do', 'go', 'take', 'make', 'have', 'with', 'by', 'up', 'out', 'off', 'your', 'sth', 'sb', 'somebody', 'something', 'someone']);
function forms(w) {
  const out = [w];
  if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) out.push(w.slice(0, -2));
  if (w.endsWith('s')) out.push(w.slice(0, -1));
  if (w.endsWith('ing')) out.push(w.slice(0, -3), w.slice(0, -3) + 'e');
  if (w.endsWith('ed')) out.push(w.slice(0, -2), w.slice(0, -1));
  return out;
}

/** Kelime için OpenMoji görseli: {src, title, by, link, lic, licUrl, kind:'emoji'} ya da null */
export async function emojiFor(word) {
  const idx = await loadEmoji();
  const w = word.toLowerCase().trim();
  const tries = [...forms(w)];
  // ifadelerde içerik kelimelerini sondan başa dene (ör. "traffic jam" → jam, traffic)
  const parts = w.split(/\s+/).filter(p => !STOP.has(p));
  if (parts.length > 1) for (const p of parts.slice().reverse()) tries.push(...forms(p));
  for (const t of tries) {
    const hex = idx[t];
    if (hex) return {
      src: `${OPENMOJI}${hex}.svg`, title: t, by: '', link: 'https://openmoji.org', kind: 'emoji',
      lic: 'OpenMoji · CC BY-SA 4.0', licUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    };
  }
  return null;
}

/** Öğrenme kartının görseli */
export async function imageFor(item) {
  if (item.pic) {
    return {
      src: item.pic, title: 'Pixabay', by: item.picBy || '', link: item.picUrl || 'https://pixabay.com', kind: 'photo',
      lic: 'Pixabay lisansı', licUrl: 'https://pixabay.com/service/license-summary/',
    };
  }
  return emojiFor(item.w);
}
