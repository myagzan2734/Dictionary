// İlerleme: aralıklı tekrar (Leitner kutuları), günlük hedef, seri, XP ve rozetler.
import { store, prefs } from './prefs.js';

const INTERVAL = [0, 1, 3, 7, 14, 30];   // kutu → gün
const DAY = 864e5;

export const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const srs = () => store.get('srs', {});
const days = () => store.get('days', {});
const meta = () => store.get('meta', { xp: 0, badges: [], flags: {} });

/** Kelimeyi tekrar listesine ekler (yoksa) */
export function addToReview(word) {
  const s = srs(); const k = word.toLowerCase();
  if (!s[k]) { s[k] = { w: word, box: 0, due: today(), right: 0, wrong: 0 }; store.set('srs', s); }
}

/** Tekrar sonucu: ok → bir üst kutu, değilse başa */
function schedule(word, ok, easy = false) {
  const s = srs(); const k = word.toLowerCase();
  const it = s[k] || { w: word, box: 0, due: today(), right: 0, wrong: 0 };
  if (ok) { it.box = Math.min(5, it.box + (easy ? 2 : 1)); it.right++; } else { it.box = 0; it.wrong++; }
  it.due = today() + INTERVAL[it.box] * DAY;
  it.last = Date.now();
  s[k] = it; store.set('srs', s);
}

export function dueWords() {
  const t = today();
  return Object.values(srs()).filter(x => x.due <= t).sort((a, b) => a.box - b.box || a.due - b.due);
}
export const srsInfo = (word) => srs()[word.toLowerCase()] || null;
export const learnedCount = () => Object.values(srs()).filter(x => x.box >= 3).length;
export const knownCount = () => Object.values(srs()).filter(x => x.box >= 1).length;

export function todayStats() { return days()[dayKey()] || { answers: 0, correct: 0, xp: 0 }; }

export function streak() {
  const d = days(); let n = 0; let t = today();
  if (!d[dayKey(t)]?.answers) t -= DAY;          // bugün henüz çalışmadıysa dünden say
  while (d[dayKey(t)]?.answers) { n++; t -= DAY; }
  return n;
}

export function lastDays(n = 7) {
  const d = days(); const out = [];
  for (let i = n - 1; i >= 0; i--) { const t = today() - i * DAY; out.push({ t, ...(d[dayKey(t)] || { answers: 0, correct: 0, xp: 0 }) }); }
  return out;
}

export const xp = () => meta().xp;

/** Seviye: öğrenilen (kutu ≥3) kelime sayısına göre */
export const LEVELS = [
  { name: 'Starter', at: 0 }, { name: 'A2', at: 25 }, { name: 'B1', at: 100 }, { name: 'B1+', at: 250 }, { name: 'B2', at: 450 },
];
export function level() {
  const n = learnedCount();
  let i = 0; while (i + 1 < LEVELS.length && n >= LEVELS[i + 1].at) i++;
  const next = LEVELS[i + 1];
  return { name: LEVELS[i].name, n, next: next?.name, need: next ? next.at : null, from: LEVELS[i].at };
}

// ---------- rozetler ----------
export const BADGES = [
  { id: 'first', icon: '🌱', name: 'First step', desc: 'Answer your first question', test: (c) => c.answers >= 1 },
  { id: 'w10', icon: '📗', name: '10 words', desc: 'Learn 10 words', test: (c) => c.learned >= 10 },
  { id: 'w50', icon: '📘', name: '50 words', desc: 'Learn 50 words', test: (c) => c.learned >= 50 },
  { id: 'w100', icon: '📙', name: '100 words', desc: 'Learn 100 words', test: (c) => c.learned >= 100 },
  { id: 'w250', icon: '📚', name: '250 words', desc: 'Learn 250 words', test: (c) => c.learned >= 250 },
  { id: 's3', icon: '🔥', name: '3-day streak', desc: 'Practise 3 days in a row', test: (c) => c.streak >= 3 },
  { id: 's7', icon: '⚡', name: '7-day streak', desc: 'Practise 7 days in a row', test: (c) => c.streak >= 7 },
  { id: 's30', icon: '🏔️', name: '30-day streak', desc: 'Practise 30 days in a row', test: (c) => c.streak >= 30 },
  { id: 'goal', icon: '🎯', name: 'Goal getter', desc: 'Reach your daily goal', test: (c) => c.goalMet },
  { id: 'perfect', icon: '💯', name: 'Perfect round', desc: 'Finish a round with no mistakes', test: (c) => c.flags.perfect },
  { id: 'sprint15', icon: '⏱️', name: 'Speedster', desc: '15+ correct in the 60-second sprint', test: (c) => c.flags.sprint15 },
  { id: 'daily', icon: '📅', name: 'Daily player', desc: 'Finish a daily challenge', test: (c) => c.flags.daily },
  { id: 'story', icon: '📖', name: 'Reader', desc: 'Read a lesson story', test: (c) => c.flags.story },
  { id: 'speak', icon: '🎙️', name: 'Clear speaker', desc: 'Say 10 words correctly', test: (c) => (c.flags.spoken || 0) >= 10 },
  { id: 'all', icon: '🧭', name: 'Explorer', desc: 'Try every practice mode', test: (c) => Object.keys(c.flags.modes || {}).length >= 8 },
];

function context() {
  const m = meta(); const t = todayStats();
  return { answers: Object.values(days()).reduce((a, d) => a + d.answers, 0), learned: learnedCount(), streak: streak(),
    goalMet: t.answers >= prefs.goal, flags: m.flags || {} };
}

/** Yeni kazanılan rozetleri döndürür ve kaydeder */
export function checkBadges() {
  const m = meta(); const c = context(); const fresh = [];
  for (const b of BADGES) if (!m.badges.includes(b.id) && b.test(c)) { m.badges.push(b.id); fresh.push(b); }
  if (fresh.length) store.set('meta', m);
  return fresh;
}
export const earned = () => meta().badges;

export function setFlag(name, value = true) {
  const m = meta(); m.flags = m.flags || {};
  if (typeof value === 'function') m.flags[name] = value(m.flags[name]); else m.flags[name] = value;
  store.set('meta', m);
  return checkBadges();
}

/** Bir alıştırma cevabını kaydeder; yeni rozetleri döndürür */
export function record(word, ok, points = 0, { mode = '', easy = false } = {}) {
  if (word) schedule(word, ok, easy);
  const d = days(); const k = dayKey();
  const t = d[k] || { answers: 0, correct: 0, xp: 0 };
  t.answers++; if (ok) t.correct++; t.xp += points;
  d[k] = t; store.set('days', d);
  const m = meta(); m.xp = (m.xp || 0) + points; m.flags = m.flags || {};
  if (mode) { m.flags.modes = m.flags.modes || {}; m.flags.modes[mode] = 1; }
  store.set('meta', m);
  return checkBadges();
}

// ---------- rozet bildirimi ----------
export function celebrate(badges) {
  for (const b of badges) {
    const el = document.createElement('div');
    el.className = 'badge-pop';
    el.innerHTML = `<span class="bi">${b.icon}</span><div><b>Badge unlocked</b><div>${b.name}</div></div>`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('show'), 20);
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 3200);
  }
}
