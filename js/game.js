// Resimli tahmin oyunu: görsel + İngilizce ipucu cümlesi → kelimeyi yaz.
// 10 saniye içinde doğru cevap gelmezse 3 seçenek açılır.
import { loadBook } from './book.js';
import { imageFor } from './media.js';
import { syllableHTML } from './learn.js';
import { sayWord, stopSpeech } from './speech.js';
import { escapeHTML as esc } from './api.js';

const ROUND = 10;          // tur başına soru
const HELP_AFTER = 10;     // saniye
const BEST_KEY = 'lugat.gameBest';

const best = () => { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { return {}; } };
const saveBest = (o) => { try { localStorage.setItem(BEST_KEY, JSON.stringify(o)); } catch { /* yok say */ } };

/** Cevap karşılaştırması: büyük/küçük harf, aksan, tire/boşluk ve kesme işareti farkı önemsiz */
export function norm(s) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`´]/g, "'").replace(/[-‐–—_]/g, ' ').replace(/[.!?,;:"]/g, '')
    .replace(/\s+/g, ' ').trim();
}
const squash = (s) => norm(s).replace(/[\s']/g, '');

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** 'correct' | 'close' | 'wrong' */
export function judge(guess, answer) {
  const g = squash(guess), a = squash(answer);
  if (!g) return 'wrong';
  if (g === a) return 'correct';
  return a.length >= 5 && lev(g, a) === 1 ? 'close' : 'wrong';
}

/** İpucu yoksa örnek cümlede kelimeyi boşlukla gizler */
function maskSentence(text, word) {
  const parts = word.split(/\s+/).filter(p => p.length > 2).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!parts.length) return text;
  return text.replace(new RegExp(`\\b(${parts.join('|')})\\w*`, 'gi'), '_____');
}

/** "traffic jam" → "_ _ _ _ _ _ _   _ _ _" */
function blanks(word) {
  return word.split(/\s+/).map(p => `<span class="gw">${[...p].map(ch => /[a-z]/i.test(ch)
    ? '<i></i>' : `<b>${esc(ch)}</b>`).join('')}</span>`).join('');
}

/** Öğeyi alttaki sabit sekme çubuğunun üstünde görünür kılar */
function reveal(el) {
  requestAnimationFrame(() => {
    const tab = document.querySelector('.tabbar')?.getBoundingClientRect().height || 0;
    const over = el.getBoundingClientRect().bottom - (innerHeight - tab - 12);
    if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' });
  });
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function pickChoices(item, pool, all) {
  const n = item.w.split(/\s+/).length;
  const ok = (w) => norm(w.w) !== norm(item.w);
  const same = (w) => w.pos === item.pos && Math.min(w.w.split(/\s+/).length, 3) === Math.min(n, 3);
  const lesson = all.filter(w => w.lesson === item.lesson && ok(w));
  const sources = [lesson.filter(same), pool.filter(w => ok(w) && same(w)), lesson, all.filter(ok)];
  const out = [];
  for (const src of sources) {
    for (const w of shuffle(src.slice())) {
      if (out.length === 2) break;
      if (!out.some(o => norm(o.w) === norm(w.w))) out.push(w);
    }
    if (out.length === 2) break;
  }
  return shuffle([item, ...out]);
}

function scopeLabel(scope, d) {
  if (!scope) return 'Tüm üniteler';
  if (scope.includes('.')) {
    for (const u of d.units) for (const l of u.lessons) if (l.id === scope) return `Ders ${l.id} · ${l.title}`;
  }
  const u = d.units.find(x => String(x.unit) === scope);
  return u ? `Ünite ${u.unit} · ${u.title}` : 'Tüm üniteler';
}

function wordsIn(d, scope) {
  const seen = new Set(), out = [];
  for (const u of d.units) {
    if (scope && !scope.includes('.') && String(u.unit) !== scope) continue;
    for (const l of u.lessons) {
      if (scope && scope.includes('.') && l.id !== scope) continue;
      for (const w of l.words) {
        const k = w.w.toLowerCase();
        if (!seen.has(k)) { seen.add(k); out.push(w); }
      }
    }
  }
  return out;
}

export async function renderGame(view, scope = '') {
  document.title = 'Resimli tahmin — Lügat';
  const d = await loadBook();
  if (!d) { view.innerHTML = '<section class="card empty">Oyun verisi yüklenemedi.</section>'; return; }
  const all = wordsIn(d, '');
  const pool = wordsIn(d, scope);
  const rec = best()[scope || 'all'] || 0;
  const units = d.units.map(u => `<a class="chip${String(u.unit) === scope ? ' on' : ''}" href="#/oyun/${u.unit}">Ünite ${u.unit}</a>`).join('');
  view.innerHTML = `
    <div class="section-title" style="margin-top:4px">Oyun</div>
    <section class="card game-intro">
      <div class="game-badge" aria-hidden="true">🎯</div>
      <h1 class="headword" style="font-size:30px">Resimli tahmin</h1>
      <p class="muted" style="margin:6px 0 12px">Görsele ve İngilizce ipucuna bakıp kelimeyi <b>İngilizce yaz</b>.
        ${HELP_AFTER} saniyede bilemezsen 3 seçenek açılır.</p>
      <ul class="game-rules small">
        <li><b>+10</b> yazarak doğru · hızlıysan <b>+1/sn</b> bonus</li>
        <li><b>+5</b> yardım açıldıktan sonra doğru</li>
        <li>Üst üste doğrular seri bonusu getirir 🔥</li>
      </ul>
      <div class="muted small" style="margin:10px 0 6px">Kapsam: <b>${esc(scopeLabel(scope, d))}</b> · ${pool.length} kelime${rec ? ` · En iyi: <b>${rec}</b>` : ''}</div>
      <button class="btn primary game-start" id="gStart">Başla ▶</button>
    </section>
    <div class="section-title">Kapsam seç</div>
    <div class="chips"><a class="chip${!scope ? ' on' : ''}" href="#/oyun">Tümü</a>${units}</div>`;
  view.querySelector('#gStart').onclick = () => play(view, scope, pool, all, d);
}

function play(view, scope, pool, all, d) {
  const qs = shuffle(pool.slice()).slice(0, Math.min(ROUND, pool.length));
  const st = { i: 0, score: 0, streak: 0, right: 0, missed: [] };
  let timer = null;
  const alive = () => view.isConnected && location.hash.startsWith('#/oyun');
  const stop = () => { clearInterval(timer); timer = null; };
  window.addEventListener('hashchange', stop, { once: true });

  const ask = () => {
    stop(); stopSpeech();
    const item = qs[st.i];
    const clue = (item.clue && item.clue.length) ? item.clue
      : [maskSentence((item.examples?.[0]?.en) || (item.patterns?.[0]?.ex) || '', item.w)].filter(Boolean);
    view.innerHTML = `
      <div class="slide-bar">
        <a class="back" href="#/oyun${scope ? '/' + scope : ''}">‹ Oyun</a>
        <span class="game-stats"><span>Soru <b>${st.i + 1}</b>/${qs.length}</span><span>Puan <b id="gScore">${st.score}</b></span>${st.streak >= 2 ? `<span class="streak">🔥 ${st.streak}</span>` : ''}</span>
      </div>
      <div class="progress"><span style="width:${(st.i / qs.length) * 100}%"></span></div>
      <section class="card game-card">
        <figure class="learn-img"><div class="img-ph"></div></figure>
        <div class="img-credit muted small"></div>
        <div class="game-clue">${clue.map(s => `<p>${esc(s)}</p>`).join('')}</div>
        <div class="game-blanks" aria-label="${item.w.replace(/\s+/g, ' ').length} karakter">${blanks(item.w)}</div>
        <div class="game-timer" aria-hidden="true"><span id="gBar"></span></div>
        <div class="muted small" id="gHint">${HELP_AFTER} sn sonra seçenekler açılır</div>
        <form class="game-form" id="gForm" autocomplete="off">
          <input id="gIn" type="text" placeholder="İngilizcesini yaz…" aria-label="Cevap" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
          <button class="btn primary" type="submit">Kontrol</button>
        </form>
        <div class="game-choices" id="gChoices" hidden></div>
        <div class="game-msg" id="gMsg" role="status" aria-live="polite"></div>
        <button type="button" class="linkish small" id="gPass">Bilmiyorum, cevabı göster</button>
      </section>`;
    const $ = (s) => view.querySelector(s);
    const fig = $('.learn-img');
    imageFor(item).then(img => {
      if (!alive() || !fig.isConnected) return;
      if (!img) { fig.remove(); return; }
      fig.classList.toggle('emoji', img.kind === 'emoji');
      fig.innerHTML = `<img src="${esc(img.src)}" alt="">`;
      fig.querySelector('img').onerror = () => fig.remove();
      $('.img-credit').innerHTML = `Görsel: <a href="${esc(img.link)}" target="_blank" rel="noopener">${esc(img.title === item.w ? 'OpenMoji' : img.title)}</a>${img.by ? ' · ' + esc(img.by) : ''}`;
    });

    const input = $('#gIn');
    input.focus({ preventScroll: true });
    let helped = false, done = false;
    const t0 = Date.now();

    const openHelp = () => {
      if (helped || done) return;
      helped = true;
      $('#gHint').textContent = 'Yardım: seçeneklerden birini seç ya da yazmaya devam et';
      const box = $('#gChoices');
      box.innerHTML = pickChoices(item, pool, all).map(w => `<button type="button" class="btn choice" data-w="${esc(w.w)}">${esc(w.w)}</button>`).join('');
      box.hidden = false;
      reveal(box);
      box.querySelectorAll('.choice').forEach(b => b.onclick = () => {
        if (done) return;
        const ok = norm(b.dataset.w) === norm(item.w);
        b.classList.add(ok ? 'right' : 'wrong');
        if (!ok) box.querySelector(`.choice[data-w="${CSS.escape(item.w)}"]`)?.classList.add('right');
        finish(ok, 'choice');
      });
    };

    timer = setInterval(() => {
      if (!alive()) { stop(); return; }
      const el = (Date.now() - t0) / 1000;
      const bar = $('#gBar');
      if (bar) bar.style.width = `${Math.min(100, (el / HELP_AFTER) * 100)}%`;
      if (!helped && el < HELP_AFTER) $('#gHint').textContent = `${Math.ceil(HELP_AFTER - el)} sn sonra seçenekler açılır`;
      if (el >= HELP_AFTER) { openHelp(); stop(); }
    }, 200);

    $('#gForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (done) { next(); return; }
      const r = judge(input.value, item.w);
      const msg = $('#gMsg');
      if (r === 'correct') { finish(true, 'typed'); return; }
      msg.className = 'game-msg ' + (r === 'close' ? 'close' : 'no');
      msg.textContent = r === 'close' ? 'Çok yakın! Yazımı bir kontrol et.' : input.value.trim() ? 'Olmadı, tekrar dene.' : 'Bir cevap yaz.';
      input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
    });
    $('#gPass').onclick = () => { if (!done) finish(false, 'pass'); };

    function finish(ok, how) {
      done = true; stop();
      const secs = (Date.now() - t0) / 1000;
      let pts = 0;
      if (ok) {
        st.streak++; st.right++;
        pts = how === 'typed' && !helped ? 10 + Math.max(0, Math.round(HELP_AFTER - secs)) : 5;
        if (st.streak >= 3) pts += Math.min(6, (st.streak - 2) * 2);
      } else { st.streak = 0; st.missed.push(item); }
      st.score += pts;
      $('#gScore').textContent = st.score;
      $('#gBar').style.width = '100%';
      $('.game-card').classList.add(ok ? 'ok' : 'bad');
      $('#gHint').textContent = '';
      $('#gPass').remove();
      input.value = item.w; input.readOnly = true;
      view.querySelectorAll('.choice').forEach(b => { b.disabled = true; });
      const praise = ok ? (pts >= 15 ? 'Harika! ⚡' : 'Doğru! 🎉') : (how === 'pass' ? 'Cevap:' : 'Yanlış — doğrusu:');
      $('#gMsg').className = 'game-msg ' + (ok ? 'yes' : 'no');
      $('#gMsg').innerHTML = `
        <div class="game-verdict">${praise}${ok ? ` <b>+${pts}</b>` : ''}</div>
        <div class="syl-word sm" id="gWord">${syllableHTML(item.syl || [item.w], item.stress ?? -1)}</div>
        <div class="muted">${esc(item.tr || '')}</div>
        <div class="learn-btns" style="margin-top:10px">
          <button type="button" class="btn" id="gSay">🔊 Dinle</button>
          <button type="button" class="btn primary" id="gNext">${st.i + 1 < qs.length ? 'Sonraki ›' : 'Sonucu gör ›'}</button>
        </div>`;
      const sayIt = () => sayWord([...view.querySelectorAll('#gWord .syl')], item.w).catch(() => {});
      $('#gSay').onclick = sayIt;
      $('#gNext').onclick = next;
      $('#gForm button[type=submit]').textContent = 'Devam';
      $('#gNext').focus({ preventScroll: true });
      reveal($('#gMsg'));
      sayIt();
    }
  };

  const next = () => { st.i++; if (st.i < qs.length) ask(); else end(); };

  const end = () => {
    stop(); stopSpeech();
    const key = scope || 'all';
    const b = best(); const prev = b[key] || 0;
    const record = st.score > prev;
    if (record) { b[key] = st.score; saveBest(b); }
    const ratio = st.right / qs.length;
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.3 ? 1 : 0;
    view.innerHTML = `
      <section class="card game-end">
        <div class="stars" aria-label="${stars} yıldız">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></div>
        <h1 class="headword" style="font-size:30px">${st.score} puan</h1>
        <div class="muted">${st.right}/${qs.length} doğru · ${esc(scopeLabel(scope, d))}</div>
        ${record ? '<div class="record">🏆 Yeni rekor!</div>' : prev ? `<div class="muted small">En iyi: ${prev}</div>` : ''}
        <div class="learn-btns" style="justify-content:center;margin-top:14px">
          <button class="btn primary" id="gAgain">Tekrar oyna</button>
          <a class="btn" href="#/oyun">Kapsam değiştir</a>
        </div>
      </section>
      ${st.missed.length ? `<div class="section-title">Tekrar çalış</div>
        <div class="word-grid">${st.missed.map(w => `<a class="word-tile" href="#/ders/${w.lesson}/${w.idx + 1}">
          <div class="syl-word sm">${syllableHTML(w.syl || [w.w], w.stress ?? -1)}</div>
          <div class="tile-tr">${esc(w.tr)}</div></a>`).join('')}</div>` : ''}`;
    view.querySelector('#gAgain').onclick = () => play(view, scope, pool, all, d);
  };

  ask();
}
