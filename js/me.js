// "Me": ilerleme, rozetler ve ayarlar (Türkçe destek, günlük hedef, tema).
import { store, prefs } from './prefs.js';
import { streak, todayStats, lastDays, level, learnedCount, knownCount, xp, BADGES, earned, checkBadges, celebrate } from './progress.js';

const TR_OPTS = [
  ['show', 'Show', 'Turkish meanings are always visible'],
  ['tap', 'Tap to show', 'Think in English first, tap TR when you need it'],
  ['hide', 'Off', 'English only — learn from pictures and definitions'],
];
const GOALS = [5, 10, 20, 30];

export function renderMe(view, { onTheme } = {}) {
  document.title = 'Me — Lügat';
  celebrate(checkBadges());
  const t = todayStats(); const goal = prefs.goal; const pct = Math.min(1, t.answers / goal);
  const lv = level(); const days = lastDays(7);
  const max = Math.max(goal, ...days.map(d => d.answers));
  const got = earned();
  const theme = store.get('theme', null) || 'system';
  const span = lv.need ? (lv.n - lv.from) / (lv.need - lv.from) : 1;
  view.innerHTML = `
    <section class="card me-top">
      <div class="ring" style="--p:${pct}"><span>${Math.min(t.answers, goal)}<small>/${goal}</small></span></div>
      <div class="me-stats">
        <div><b>🔥 ${streak()}</b><span class="muted small">day streak</span></div>
        <div><b>${learnedCount()}</b><span class="muted small">words learned</span></div>
        <div><b>${xp()}</b><span class="muted small">XP</span></div>
      </div>
    </section>

    <section class="card">
      <div class="row-between"><b>Level ${lv.name}</b><span class="muted small">${lv.need ? `${lv.n}/${lv.need} to ${lv.next}` : 'Top level!'}</span></div>
      <div class="level-bar"><span style="width:${Math.round(span * 100)}%"></span></div>
      <div class="muted small">A word counts as learned after you remember it a few times in review. ${knownCount()} words in progress.</div>
      <div class="week">${days.map(d => `<div class="day${d.answers >= goal ? ' met' : ''}">
        <span class="bar" style="height:${Math.round((d.answers / max) * 100)}%"></span>
        <span class="dl">${new Date(d.t).toLocaleDateString('en-GB', { weekday: 'narrow' })}</span></div>`).join('')}</div>
    </section>

    <div class="section-title">Badges · ${got.length}/${BADGES.length}</div>
    <div class="badge-grid">${BADGES.map(b => `<div class="badge${got.includes(b.id) ? ' got' : ''}" title="${b.desc}">
      <span class="bi">${b.icon}</span><b>${b.name}</b><span class="muted small">${b.desc}</span></div>`).join('')}</div>

    <div class="section-title">Settings</div>
    <section class="card settings">
      <div class="set-row"><b>Turkish support</b>
        <div class="seg small-seg" role="radiogroup">${TR_OPTS.map(([v, l]) => `<button type="button" data-tr="${v}" class="${prefs.tr === v ? 'on' : ''}" role="radio" aria-checked="${prefs.tr === v}">${l}</button>`).join('')}</div>
        <div class="muted small" id="trDesc">${TR_OPTS.find(o => o[0] === prefs.tr)[2]}</div></div>
      <div class="set-row"><b>Daily goal</b>
        <div class="seg small-seg">${GOALS.map(g => `<button type="button" data-goal="${g}" class="${goal === g ? 'on' : ''}">${g}</button>`).join('')}</div>
        <div class="muted small">Answers per day</div></div>
      <div class="set-row"><b>Theme</b>
        <div class="seg small-seg">${['system', 'light', 'dark'].map(v => `<button type="button" data-theme="${v}" class="${theme === v ? 'on' : ''}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div></div>
      <button type="button" class="linkish small" id="resetAll">Reset my progress</button>
    </section>
    <p class="muted small center">Your progress is stored only on this device.</p>`;

  view.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { prefs.tr = b.dataset.tr; renderMe(view, { onTheme }); });
  view.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => { prefs.goal = +b.dataset.goal; renderMe(view, { onTheme }); });
  view.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => {
    const v = b.dataset.theme === 'system' ? null : b.dataset.theme;
    store.set('theme', v); onTheme?.(v); renderMe(view, { onTheme });
  });
  view.querySelector('#resetAll').onclick = () => {
    if (!confirm('Delete your review schedule, streak, XP and badges? Saved words and history stay.')) return;
    ['srs', 'days', 'meta', 'best', 'daily'].forEach(k => localStorage.removeItem('lugat.' + k));
    renderMe(view, { onTheme });
  };
}
