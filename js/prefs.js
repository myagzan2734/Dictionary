// Ortak ayarlar ve kalıcı depo. Türkçe destek seviyesi: 'show' | 'tap' | 'hide'
import { escapeHTML as esc } from './api.js';

export const store = {
  get(k, def) { try { const v = localStorage.getItem('lugat.' + k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem('lugat.' + k, JSON.stringify(v)); } catch { /* yok say */ } },
};

export const prefs = {
  get tr() { return store.get('trLevel', 'tap'); },
  set tr(v) { store.set('trLevel', v); },
  get goal() { return store.get('dailyGoal', 10); },
  set goal(v) { store.set('dailyGoal', v); },
  get scope() { return store.get('practiceScope', ''); },
  set scope(v) { store.set('practiceScope', v); },
};

/**
 * Türkçe metni ayara göre gösterir:
 *  show → doğrudan, tap → dokununca açılan düğme, hide → hiç
 */
export function trHTML(text, { cls = '', inline = false } = {}) {
  if (!text) return '';
  const lvl = prefs.tr;
  if (lvl === 'hide') return '';
  const tag = inline ? 'span' : 'div';
  if (lvl === 'show') return `<${tag} class="tr-txt ${cls}" lang="tr">${esc(text)}</${tag}>`;
  return `<${tag} class="tr-wrap ${cls}"><button type="button" class="tr-tap" data-tr-text="${esc(text)}" aria-label="Show Turkish">TR</button></${tag}>`;
}

// "TR" düğmesine dokununca Türkçeyi aç (tüm sayfalar için tek dinleyici)
document.addEventListener('click', (e) => {
  const b = e.target.closest('.tr-tap');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const s = document.createElement('span');
  s.className = 'tr-txt'; s.lang = 'tr'; s.textContent = b.dataset.trText;
  b.replaceWith(s);
}, true);
