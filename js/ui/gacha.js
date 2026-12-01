// パック開封（ソシャゲの ガチャ演出）。冒険の パック（app.js）と こうちくモードの ショップ（construct.js）で つかう
// ① 光る パックを タップして やぶる → ② 1まいずつ めくる（裏の光り方で レアリティが わかる）→ ③ まとめ
// o.lavish：合体版の パック（おためし）。ふつうより 一だん はでに（くらく なる・光の すじ・かみふぶき・大きい 字）。レジェンドは いちばん はでに（ゆれは 4px・0.3びょう）
// o = { got：めくった カードの 下に「〇〇を てに いれた！」（パック＆バトル）, eyebrow：上の 小さい 文字, bonus：パックの 下の せつめい（html）, rare：レアパックの みため, owned：もって いた カードの Set（NEW の しるし）, done() }
import { BY_ID } from '../data/cards.js';
import { sfx, soundOn, setSound } from './sfx.js';
import { cardFace, fullCard, detail, sheet, esc, ruby, info } from './view.js';

const ORDER = [1, 2, 3, 0, 4, 5, 6, 7]; // コモン → アンコモン → レア の順。0 は「！？」の わく
const GLOW = { C: '', U: 'g-U', R: 'g-R', L: 'g-L' };
export const RAR_NAME = { C: 'コモン', U: 'アンコモン', R: 'レア', L: 'レジェンド' };
const nm = (d) => info(d).name; // ふりがなつきの 名前（ruby に とおして 出す）
function flash() {
  const f = document.createElement('div');
  f.className = 'flash';
  document.body.append(f);
  setTimeout(() => f.remove(), 900);
}

// はでな えんしゅつ（o.lavish）：画面の いちばん 上に かさねる（さわれない・じかんで きえる）
export function gx(cls, ms, html = '') {
  const f = document.createElement('div');
  f.className = `gx ${cls}`; f.setAttribute('aria-hidden', 'true'); f.innerHTML = html;
  document.body.append(f);
  setTimeout(() => f.remove(), ms);
}
// かみふぶきの つぶ（がくしゅうの だんアップでも つかう：ui/learn.js）
export const gxConfettiHTML = (n) => Array.from({ length: n }, () => `<i style="--x:${Math.round(Math.random() * 100)}vw;--dx:${Math.round(Math.random() * 30 - 15)}vw;--t:${(Math.random() * 0.5).toFixed(2)}s;--h:${Math.floor(Math.random() * 360)};--r:${Math.floor(Math.random() * 720 - 360)}deg"></i>`).join('');
const confetti = (n) => gx('gx-cf', 2600, gxConfettiHTML(n));
const shake = () => { const m = document.querySelector('main.gacha'); if (!m) return; m.classList.remove('gx-shake'); void m.offsetWidth; m.classList.add('gx-shake'); };

export function gacha(app, cards, o = {}) {
  // めくる じゅんばん：アンコモンの もんしょうで ふえた 9まいめ（アンコモン）は レアの まえ。8まいより すくない（ショップの のこりが すくない 弾）は その じゅん
  const order = cards.length > 8 ? [1, 2, 3, 0, 4, 5, 6, 8, 7] : cards.length === 8 ? ORDER : cards.map((_, i) => i);
  const surprise = !!cards.surprise;
  const ids = cards.map((d) => d.id);
  const owned = o.owned || new Set();
  const best = cards.some((d) => d.rar === 'L') ? 'L' : 'R';
  let stage = 'pack', k = 0, cracked = false, flipped = false;
  const st = { aura: best === 'L' ? 'aura-L' : 'aura-R' };
  const top = () => `<div class="pk-top"><p class="eyebrow">${o.eyebrow || 'パック'}</p>
    <button type="button" class="snd" data-snd="1" aria-pressed="${soundOn()}">おと ${soundOn() ? 'あり' : 'なし'}</button></div>`;
  const burst = (n = 22) => Array.from({ length: n }, (_, i) => `<i style="--a:${(360 / n) * i + Math.random() * 12}deg;--d:${70 + Math.random() * 90}px;--h:${Math.floor(Math.random() * 360)}"></i>`).join('');

  const draw = () => {
    if (stage === 'pack') {
      app().innerHTML = `<main class="gacha ${o.cls || ''} ${o.lavish ? 'lavish' : ''}">${top()}
        <button type="button" class="foil ${st.aura} ${o.rare ? 'rare-pack' : ''}" data-open="1" aria-label="パックを あける">
          <span class="foil-shine"></span><span class="foil-title">MATHEMATIC<br>THE GATHERING</span><span class="foil-sub">${ids.length}まい いり</span>
        </button>
        <p class="gacha-hint">${o.lavish ? `<b class="gx-hint">${best === 'L' ? 'にじいろの おためしパック…！？' : 'おためしパック！'}</b><small>タップして やぶろう！ とくべつな カードが 入って いるかも…</small>` : best === 'L' ? 'パックが にじいろに 光っている…！？' : 'タップして パックを やぶろう'}</p>
        ${o.bonus || ''}
      </main>`;
      return;
    }
    if (stage === 'reveal') {
      const i = order[k], d = BY_ID[ids[i]];
      const isSurprise = surprise && i === 0;
      const rar = isSurprise && !cracked ? 'C' : d.rar;
      const isNew = !owned.has(ids[i]);
      app().innerHTML = `<main class="gacha ${o.cls || ''} ${o.lavish ? 'lavish' : ''}">${top()}
        <div class="stage ${flipped ? `shown s-${d.rar}` : ''}">
          ${flipped ? `<div class="big-card ${d.rar === 'L' ? 'legend' : ''}" data-card="${esc(d.id)}">${fullCard(d)}${isNew ? '<span class="new">NEW</span>' : ''}${isSurprise ? '<span class="wow">！？</span>' : ''}</div>`
            : `<button type="button" class="big-back ${GLOW[rar]} ${isSurprise && cracked ? 'crack' : ''}" data-flip="1" aria-label="めくる"><span>${isSurprise && cracked ? '！？' : '?'}</span></button>`}
          ${flipped && (d.rar === 'R' || d.rar === 'L') ? `<div class="burst ${d.rar === 'L' ? 'b-L' : ''}" aria-hidden="true">${burst(d.rar === 'L' ? 36 : 20)}</div>` : ''}
          ${flipped && d.rar === 'L' ? `<p class="legend-call">${isSurprise ? '<small>しょうかく！</small>' : ''}LEGEND!!</p>` : ''}
        </div>
        <p class="gacha-hint ${flipped && o.got ? 'got' : ''}">${flipped ? (o.got ? `${ruby(nm(d))}を てに いれた！<small>${esc(RAR_NAME[d.rar])}</small>` : `${esc(RAR_NAME[d.rar])}「${ruby(nm(d))}」`) : rar === 'L' ? 'にじいろ…！' : rar === 'R' ? 'きんいろに 光っている！' : rar === 'U' ? 'ぎんいろに 光っている' : 'タップして めくろう'}</p>
        <ol class="dots">${order.map((_, n) => `<li class="${n < k || (n === k && flipped) ? 'on' : ''} ${n === k ? 'now' : ''}"></li>`).join('')}</ol>
        <p class="tap-next">${flipped ? `カードを タップで ${k < order.length - 1 ? 'つぎへ' : 'まとめへ'}（点線の ことばは 長おしで せつめい）` : ''}</p>
        <div class="row-btns"><button type="button" class="btn ghost" data-skip="1">スキップ</button></div>
      </main>`;
      return;
    }
    app().innerHTML = `<main class="gacha ${o.cls || ''} ${o.lavish ? 'lavish' : ''}">${o.navTop ? `<div class="nav-row"><button type="button" class="btn ghost nav-back" data-done="1">◀ ${esc(o.doneLabel || 'つぎへ')}</button></div>` : ''}${top()}
      <h2 class="sum-title">このパックの カード</h2>
      <div class="pack-grid">${ids.map((id, i) => `<button type="button" class="sum-card ${GLOW[BY_ID[id].rar]}" data-i="${i}">${cardFace(BY_ID[id])}${!owned.has(id) ? '<span class="new">NEW</span>' : ''}</button>`).join('')}</div>
      ${o.navTop ? '' : `<div class="row-btns"><button type="button" class="btn primary" data-done="1">${esc(o.doneLabel || 'つぎへ')}</button></div>`}
    </main>`;
  };
  draw();

  let flippedAt = 0;
  const next = () => { if (k < order.length - 1) { k++; flipped = false; cracked = false; } else { stage = 'sum'; if (o.lavish) confetti(best === 'L' ? 70 : 35); } sfx.tap(); draw(); };
  app().onclick = async (e) => {
    // めくった あとは、音・スキップ 以外の どこを タップしても つぎへ（点線の ことばの 長おしは せつめいが 出て、つぎへは いかない）
    if (stage === 'reveal' && flipped && !e.target.closest('[data-snd], [data-skip]')) {
      if (Date.now() - flippedAt > 350) next();
      return;
    }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.snd) { setSound(!soundOn()); return draw(); }
    if (b.dataset.open) {
      sfx.tear();
      b.classList.add('torn');
      if (o.lavish) { gx('gx-dark', 900); setTimeout(() => { flash(); gx('gx-rays', 1600); confetti(40); sfx.rare(); }, 380); }
      setTimeout(() => { stage = 'reveal'; draw(); }, o.lavish ? 820 : 520);
      return;
    }
    if (b.dataset.skip) { stage = 'sum'; sfx.flip(); draw(); if (o.lavish && best === 'L') { confetti(60); gx('gx-rays gx-rainbow', 1800); } return; }
    if (b.dataset.flip) {
      const i = order[k], d = BY_ID[ids[i]];
      if (surprise && i === 0 && !cracked) { cracked = true; sfx.surprise(); return draw(); } // コモンの はずが…！？
      if (o.lavish && b.classList.contains('charging')) return; // おためし：ためて いる あいだは タップしても とばさない（はでな えんしゅつを さいごまで）
      if ((d.rar === 'R' || d.rar === 'L') && !b.classList.contains('charging')) {
        b.classList.add('charging'); sfx.charge();
        const L = d.rar === 'L', wait = o.lavish && L ? 1500 : 900;
        if (o.lavish && L) gx('gx-dark gx-long', 1700, '<b class="gx-q">…！？</b>'); // まっくらに なって ため
        setTimeout(() => {
          flipped = true; flippedAt = Date.now(); (L ? sfx.legend : sfx.rare)(); draw(); if (L) flash();
          if (o.lavish && L) { gx('gx-rays gx-rainbow', 2600); gx('gx-big', 2200, '<b>レジェンド<br>ゲット！！</b>'); confetti(90); shake(); setTimeout(() => sfx.rare(), 450); }
          else if (o.lavish) { gx('gx-rays', 1400); confetti(30); }
        }, wait);
        return;
      }
      flipped = true; flippedAt = Date.now();
      (d.rar === 'U' ? sfx.uncommon : sfx.flip)();
      draw();
      if (o.lavish) gx(`gx-pop ${d.rar === 'U' ? 'u' : ''}`, 700, `<b>${d.rar === 'U' ? 'アンコモン！' : 'ゲット！'}</b>`);
      return;
    }
    if (b.dataset.done) return o.done?.();
    if (b.dataset.i != null) await sheet(detail(BY_ID[ids[+b.dataset.i]]), [{ label: 'とじる', value: 0 }]);
  };
}
