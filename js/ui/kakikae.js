// がくしゅうの「かきかえ」（2026-12-01 第16弾）：ひらがなを 見て、おもいだして カタカナ・漢字を 手書きで かく
// もとは ユーザーの アプリ「かきとり」（kakitori-app-v22.html）の かきかえ モード。判定は engine/kakikae.js、ことばと 字形は data/kakikae.js
// かきかえの やくそく：お手本の 線・かきはじめ／かきおわりの しるしは 出さない。マスと うすい 十字 だけ（おもいだして かく）
// 1. ひらがな語 → カタカナ：ことばの もじの 数だけ マス。2. ひらがな語 → 漢字：みじかい 文の 中で、その ことばだけ ひらがな → 漢字で かく
// 判定は その場で。合格で 20コイン（第17弾。れんぞく・フィーバーの ばいりつは ほかの たんげんと おなじ。もんだいは むずかしく しない）。不合格は しからない ことばで、正しい 字の お手本を 見せる
// 「ひょう」：五十音の ひょう（漢字の もんだいでは 1年の 漢字）。見るだけ（ひらいた 回数などは きろく しない）
// スーパーフィーバー（第47弾）：5れんぞくで「はいる？」を 1回 きく（けいさんと おなじ。「つぎへ」を おした とき）。はいると 漢字の もんだいが 2年の 漢字（手書き・くみたて）に かわる。
//   カタカナは いつもどおり。コインは いつもの フィーバーの ばいりつ だけ（4ばい などは ない）。まちがい・「わからない」・「ふつうに もどる」・たんげんを でると おわり（つぎから 1年）
import { KK_KATA_WORDS, KK_KANJI_WORDS, KK_KANJI } from '../data/kakikae.js';
import { KK2_KANJI_WORDS, KK2_KANJI } from '../data/kakikae2.js'; // 第47弾：2年漢字（スーパーフィーバー中 だけ）
import { judgeCell, cellModel, kataToHira, hiraToKata } from '../engine/kakikae.js';
import { KUMI_RATE, KUMI_WORDS, KUMI_WORDS2, kumiTiles, kumiOk, fitStrokes } from '../engine/kumitate.js'; // 第46弾：くみたて
import { mult, LEARN_GP, CLEAR_OK, SF_COMBO } from '../data/learn.js';
import { KT_UNITS, KT_LEN } from '../data/kanjitest.js'; // 第48弾：かんじテスト
import { addEarn } from '../data/totals.js'; // 第30弾
import { notePackOk } from '../data/packwait.js'; // 第37弾
// かきかえの 素点（第17弾：10 → 20コイン。けいさんの たんげんの 素点・だんコインは かえない）
export const KAKI_COIN = 20;
// フィーバー（第17弾）：れんぞく せいかいの ばいりつ だけ（5れんぞくで ×2、10れんぞくで ×3。けいさんと おなじ mult）。
// もんだいは むずかしく しない（フィーバー中も おなじ ことばの リストから おなじ 出しかた）。2年の 漢字は スーパーフィーバー（じぶんで「はいる」を えらんだ とき）だけ（第47弾）
const kakiMult = (combo) => mult({}, combo);
import { esc, sheet, toast } from './view.js';
import { sfx } from './sfx.js';

let C = null, Q = null, T = null, recent = [], lastForm = '', sfAsked = false, asking = false;
const S = () => C.get(), L = () => S().learn;
const app = () => C.app();
const K = () => { const l = L(); l.kaki ||= { ok: 0, clear: 0 }; return l.kaki; };

// ctx：{ app, get, save, back（がくしゅうの メニューへ）, gp(n, why), pop(html, cls, ms), cheer(combo) }
export function kakiStart(ctx) { C = ctx; Q = null; T = null; sfAsked = false; asking = false; next(); render(); }
const hell = () => !!C.hell?.(); // スーパーフィーバー中（第47弾）

// くみたての わりあい：テスト（#dbg）の ときだけ かえられる。sessionStorage の kk-kumi（0：出さない・1：漢字は いつも くみたて・auto：ほんとうの きまり）が なければ window.__kkKumi
const kumiRate = () => { if (!/dbg/.test(location.hash)) return KUMI_RATE; const v = sessionStorage.getItem('kk-kumi') ?? (window.__kkKumi != null ? String(window.__kkKumi) : null); return v != null && v !== '' && v !== 'auto' ? +v : KUMI_RATE; };
const pickFresh = (list, key) => { const a = list.filter((x) => !recent.includes(key(x))); const x = a[Math.floor(Math.random() * a.length)] || list[0]; recent = [...recent.slice(-11), key(x)]; return x; };
function next() {
  // 2しゅるいを まぜる（おなじ しゅるいが 3かい つづかない ていど）
  const form = lastForm && Math.random() < 0.35 ? lastForm : lastForm === 'kata' ? 'kanji' : lastForm === 'kanji' ? 'kata' : Math.random() < 0.5 ? 'kata' : 'kanji';
  lastForm = form;
  if (form === 'kata') { const w = pickFresh(KK_KATA_WORDS, (x) => x); Q = { form, word: w, prompt: kataToHira(w), cells: [...w] }; }
  else if (Math.random() < kumiRate()) { // 第46弾：くみたて（漢字の もんだいの やく 3わり。部品に 分けられる 字だけ）
    const g2 = hell(), it = pickFresh(g2 ? KUMI_WORDS2 : KUMI_WORDS, (x) => `${x.c}:${x.pre}${x.yomi}${x.post}`);
    Q = { form, g2, kumi: true, item: it, cells: [it.c], tiles: kumiTiles(it.c), slots: [] };
  } else { const g2 = hell(), it = pickFresh(g2 ? KK2_KANJI_WORDS : KK_KANJI_WORDS, (x) => `${x.c}:${x.pre}${x.yomi}${x.post}`); Q = { form, g2, item: it, cells: [it.c] }; } // 第47弾：スーパーフィーバー中は 2年
  Q.pads = Q.cells.map(() => []); Q.done = false; Q.result = ''; Q.ok = [];
}

// ---- 画面 ----
function render() {
  if (T) return T.res ? testResult() : Q ? testRender() : testMenu(); // 第48弾：かんじテスト
  const c = L().combo, m = kakiMult(c + 1);
  const cb = c >= 2 ? `<span class="lq-combo ${c >= 10 ? 'c10' : c >= 5 ? 'c5' : ''}" id="lq-combo">${c >= 5 ? `フィーバー×${c >= 10 ? 3 : 2}　` : ''}${c}れんぞく！</span>` : '<span class="lq-combo" id="lq-combo"></span>';
  const one = Q.cells.length === 1;
  const prompt = Q.form === 'kata'
    ? `<p class="kk-sub">この ことばを、<b>カタカナ</b>で かこう（1マスに 1もじ）。</p><div class="kk-big" id="kk-prompt">${esc(Q.prompt)}</div>`
    : `<p class="kk-sub">「　」の ことばを、<b>かんじ</b>で ${Q.kumi ? 'くみたてよう（ぶひんを えらんでね）' : 'かこう'}。</p><div class="kk-big s" id="kk-prompt">${esc(Q.item.pre)}<em>「${esc(Q.item.yomi)}」</em>${esc(Q.item.post)}</div>`;
  const pads = Q.cells.map((ch, i) => `<div class="kk-padw ${one ? 'one' : ''} ${Q.done ? (Q.ok[i] ? 'okc' : 'ngc') : ''}"><canvas class="kk-pad" data-i="${i}"></canvas>${Q.done ? `<div class="kk-ans">${esc(ch)}</div>` : `<button type="button" class="btn kk-clear" data-clear="${i}">けす</button>`}</div>`).join('');
  const fb = !Q.done ? '' : Q.result === 'pass'
    ? `<div class="kk-fb good" id="kk-fb" data-res="pass"><b>できた！</b> ${Q.kumi ? 'ぶひんで くみたてられたね。' : 'おもいだして かけたね。'}</div>`
    : `<div class="kk-fb" id="kk-fb" data-res="${Q.result}"><b>こたえ：${esc(Q.cells.join(''))}</b><span>${Q.result === 'skip' ? 'だいじょうぶ。' : 'おしい！ '}${Q.kumi ? `わくの 字が こたえだよ（${Q.tiles.filter((t) => t.ok).map((t) => esc(t.el)).join(' と ')}）` : 'あかい うすい 字が お手本だよ'}。つぎも ちょうせん しよう</span></div>`;
  const sf = hell();
  app().innerHTML = `<main class="zukan construct pb lq pop kk ${sf ? 'hell' : ''} ${c >= 10 ? 'fv10' : c >= 5 ? 'fv' : ''}" data-unit="kaki" data-form="${Q.form}" data-g="${Q.g2 ? 2 : 1}">
    <div class="lq-top"><button type="button" class="btn ghost nav-back" data-menu="1">◀ もどる</button><h2>${sf ? 'スーパーフィーバー！' : 'かきかえ'} <i class="lq-dan-chip kk-kind ${Q.g2 ? 'g2' : ''}" id="kk-kind">${Q.form === 'kata' ? 'カタカナ' : Q.g2 ? 'かんじ 2ねん' : 'かんじ'}</i></h2><span class="lq-coin">コイン <b id="lq-coin">${S().pts}</b></span></div>
    <div class="lq-bar">${cb}${sf ? '<button type="button" class="btn" data-unhell="1">ふつうに もどる</button>' : ''}<span class="lq-dcoin" id="kk-coin">かけると <b>${KAKI_COIN * m}</b>コイン${m > 1 ? `<small>（${KAKI_COIN}×${m}ばい）</small>` : ''}</span></div>
    <div class="lq-board kk-board" id="kk-board">${prompt}${Q.kumi ? kumiHTML() : `<div class="kk-pads" id="kk-pads" style="--n:${Q.cells.length}">${pads}</div>`}${fb}</div>
    <div class="lq-side kk-side">
      ${Q.kumi && !Q.done ? kumiTilesHTML() : ''}
      ${Q.done ? '<button type="button" class="btn primary kk-next" data-next="1">つぎへ ▶</button>'
        : `<button type="button" class="btn primary kk-done" data-done="1" ${Q.kumi && Q.slots.length < Q.tiles.filter((t) => t.ok).length ? 'disabled' : ''}>できた！</button><button type="button" class="btn ghost kk-skip" data-skip="1">わからない</button>`}
      <button type="button" class="btn kk-hyo" data-hyo="1">ひょう</button>
    </div>
  </main>`;
  app().onclick = click;
  initPads();
}
// ---- くみたて（第46弾）：うえの わく に えらんだ 部品が くみあがる。できたら 本物の 字形で 出す ----
const pathD = (strokes) => strokes.map((st) => `M${st.map((p) => p.join(' ')).join('L')}`).join('');
const svgOf = (strokes, cls, w) => `<svg viewBox="0 0 100 100" class="${cls}" aria-hidden="true"><path d="${pathD(strokes)}" stroke-width="${w}"/></svg>`;
const GRID = '<path class="kk-kg" d="M50 0V100M0 50H100"/>';
function kumiHTML() {
  const need = Q.tiles.filter((t) => t.ok).length, full = cellModel(Q.cells[0]).strokes;
  // わく：できる まえは えらんだ 部品を もとの 字の 中の 位置に（まちがいの 部品は あかく）。こたえあわせの あとは 本物の 字形
  const body = Q.done ? `<path class="kk-kf ${Q.result === 'pass' ? 'ok' : 'ans'}" d="${pathD(full)}"/>`
    : Q.slots.map((id, i) => { const t = Q.tiles[id]; return `<path class="kk-kp ${t.ok ? '' : 'ng'} ${i === Q.slots.length - 1 && id === Q.last ? 'new' : ''}" d="${pathD(t.strokes)}"/>`; }).join(''); // うごきは いま えらんだ 部品 だけ
  const slots = Array.from({ length: need }, (_, i) => {
    const id = Q.slots[i], t = id == null ? null : Q.tiles[id];
    return `<button type="button" class="kk-kslot ${t ? (t.ok ? 'on' : 'on ng') : ''}" data-kslot="${i}" ${Q.done || !t ? 'disabled' : ''} aria-label="${i + 1}こめ${t ? '' : '（あき）'}">${t ? svgOf(fitStrokes(t.strokes), 'kk-kt', 7) : `<span>${i + 1}</span>`}${t && !t.ok ? '<i class="kk-x">×</i>' : ''}</button>`;
  }).join('');
  return `<div class="kk-kumi" id="kk-kumi"><svg viewBox="0 0 100 100" class="kk-frame ${Q.done ? Q.result : ''}" id="kk-frame" data-n="${Q.slots.length}">${GRID}${body}</svg>
    <div class="kk-kslots" id="kk-kslots">${slots}</div></div>`;
}
// 部品タイル（えらんだ タイルは うすく。もう いちど おすと はずす。おとりは その場で ×）
function kumiTilesHTML() {
  return `<p class="kk-kguide">ぶひんを えらぶと うえの わくに くみあがるよ。<br><small>ちがう ぶひんは タップで はずせる</small></p><div class="kk-ktiles" id="kk-ktiles">${Q.tiles.map((t) => {
    const used = Q.slots.includes(t.id);
    return `<button type="button" class="kk-ktile ${used ? 'used' : ''} ${used && !t.ok ? 'ng' : ''}" data-ktile="${t.id}" aria-label="ぶひん ${t.id + 1}${used ? '（えらんだ）' : ''}">${svgOf(fitStrokes(t.strokes), 'kk-kt', 7)}${used && !t.ok ? '<i class="kk-x">×</i>' : ''}</button>`;
  }).join('')}</div>`;
}
// タイルを おす：あいて いる わくへ（えらんだ じゅん）。えらんだ タイルを もう いちど おすと はずす。ちがう 部品は その場で ×（ミスは こたえあわせの ときだけ かぞえる）
function kumiTap(id) {
  if (Q.done) return;
  const k = Q.slots.indexOf(id);
  if (k >= 0) { Q.slots.splice(k, 1); sfx.tap(); return render(); }
  if (Q.slots.length >= Q.tiles.filter((t) => t.ok).length) return toast('わくが いっぱい だよ。はずす ときは えらんだ ぶひんを タップしてね');
  Q.slots.push(id); Q.last = id; sfx.tap(); render(); Q.last = null;
}

// ---- マス（canvas）：かきとりの kkInitPads・kkDrawPad の うつし ----
let PADS = [], act = null;
function drawGrid(x, sz) {
  x.clearRect(0, 0, sz, sz);
  x.fillStyle = '#fffdf6'; x.fillRect(0, 0, sz, sz);
  x.strokeStyle = 'rgba(120,110,160,.22)'; x.lineWidth = Math.max(1, sz * 0.006); x.setLineDash([sz * 0.03, sz * 0.03]);
  x.beginPath(); x.moveTo(sz / 2, 0); x.lineTo(sz / 2, sz); x.moveTo(0, sz / 2); x.lineTo(sz, sz / 2); x.stroke(); x.setLineDash([]);
  x.strokeStyle = 'rgba(80,70,130,.55)'; x.lineWidth = Math.max(1.5, sz * 0.012); x.strokeRect(1, 1, sz - 2, sz - 2);
}
function drawStrokes(x, strokes, sz, col, w) {
  const k = sz / 100; x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = col; x.lineWidth = sz * w;
  for (const st of strokes) { if (!st.length) continue; x.beginPath(); x.moveTo(st[0][0] * k, st[0][1] * k); for (const p of st.slice(1)) x.lineTo(p[0] * k, p[1] * k); if (st.length === 1) x.lineTo(st[0][0] * k + 0.5, st[0][1] * k + 0.5); x.stroke(); }
  x.restore();
}
function drawPad(i) {
  const P = PADS[i]; if (!P) return;
  drawGrid(P.ctx, P.size);
  if (Q.done && !Q.ok[i]) drawStrokes(P.ctx, cellModel(Q.cells[i]).strokes, P.size, 'rgba(240,138,123,.62)', 0.07); // こたえあわせの あとだけ お手本を かさねる
  drawStrokes(P.ctx, Q.pads[i], P.size, '#2f2b40', Q.cells.length > 1 ? 0.05 : 0.036);
  if (act && !act.dead && act.i === i && act.st.length > 1) drawStrokes(P.ctx, [act.st], P.size, '#2f2b40', Q.cells.length > 1 ? 0.05 : 0.036); // かいて いる とちゅうの 線も（そろえなおした とき きえない ように）
}
// マスの 大きさに あわせて canvas の 画素を そろえる（ぜんがめんの 出入り・画面の 回転・リサイズの あとも。第20弾）。
// かいた 画は マスの 0〜100 で もって いるので、そろえなおしても 位置は かわらない（かきなおす だけ）
function fitPad(i) {
  const P = PADS[i]; if (!P) return;
  const css = P.el.getBoundingClientRect().width, dpr = window.devicePixelRatio || 1, n = Math.round(css * dpr);
  if (css < 4 || n === P.el.width) return;
  P.el.width = P.el.height = n; P.size = n; drawPad(i);
}
// 画面の 大きさ・位置が かわった とき。かいて いる とちゅうの 線は とりけす（マスが ゆびの 下から うごくので、つづけると 線が とぶ。
// はなすまで その ゆびは つかわない。かいた ほかの 線は そのまま）
const fitAll = () => { const a = act && !act.dead && act.st.length ? act : null; if (a) a.dead = true; PADS.forEach((_, i) => fitPad(i)); if (a) drawPad(a.i); };
// かいて いる 線を おわらせて マスに のこす（はなした とき・とどかなかった とき）
// stale：「はなした」が とどかなかった 線（1てん だけ なら すてる。ふれた だけの 点を 画に しない）
function endAct(stale = false) {
  if (!act) return;
  const { st, i, dead } = act; act = null;
  if (dead || (stale && st.length < 2)) return drawPad(i);
  if (st.length === 1) st.push([st[0][0] + 0.6, st[0][1] + 0.6]);
  if (!Q.done && Q.pads?.[i]) Q.pads[i].push(st);
  drawPad(i);
}
let RO = null;
for (const ev of ['resize', 'orientationchange', 'fullscreenchange', 'webkitfullscreenchange']) (ev.includes('fullscreen') ? document : window).addEventListener(ev, () => requestAnimationFrame(fitAll));
function initPads() {
  PADS = []; act = null;
  RO?.disconnect(); RO = typeof ResizeObserver === 'function' ? new ResizeObserver(() => fitAll()) : null;
  for (const el of app().querySelectorAll('canvas.kk-pad')) {
    const i = +el.dataset.i, css = el.getBoundingClientRect().width || 200, dpr = window.devicePixelRatio || 1;
    el.width = el.height = Math.round(css * dpr);
    const ctx = el.getContext('2d'); PADS[i] = { el, ctx, size: el.width }; drawPad(i);
    RO?.observe(el);
    const pt = (e) => { const b = el.getBoundingClientRect(); return [Math.max(0, Math.min(100, ((e.clientX - b.left) / b.width) * 100)), Math.max(0, Math.min(100, ((e.clientY - b.top) / b.height) * 100))]; };
    el.addEventListener('pointerdown', (e) => {
      if (Q.done || (e.pointerType === 'mouse' && e.button !== 0)) return;
      // まえの 線の「はなした」が とどかなかった（ぜんがめんの 出入り などで）ときは、その 線を おわらせて あたらしく かきはじめる。
      // これが ないと「かいて いる とちゅう」の ままに なって、もう かけなく なる（第20弾）。2本め の ゆび（てのひら など）は いままで どおり つかわない
      if (act) { if (!e.isPrimary || e.pointerType !== act.type) return; endAct(true); }
      e.preventDefault(); act = { id: e.pointerId, type: e.pointerType, i, st: [pt(e)] }; try { el.setPointerCapture(e.pointerId); } catch { /* */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (!act || act.id !== e.pointerId || act.i !== i) return; e.preventDefault();
      if (act.dead) return;
      const p = pt(e), l = act.st[act.st.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 0.6) return;
      const k = PADS[i].size / 100, x = PADS[i].ctx; x.save(); x.lineCap = 'round'; x.strokeStyle = '#2f2b40'; x.lineWidth = PADS[i].size * (Q.cells.length > 1 ? 0.05 : 0.036);
      x.beginPath(); x.moveTo(l[0] * k, l[1] * k); x.lineTo(p[0] * k, p[1] * k); x.stroke(); x.restore(); act.st.push(p);
    });
    const up = (e) => { if (act && act.id === e.pointerId && act.i === i) endAct(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    for (const tn of ['touchstart', 'touchmove', 'touchend']) el.addEventListener(tn, (e) => e.preventDefault(), { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

// ---- こたえあわせ ----
function judge(skip) {
  if (Q.done) return;
  if (Q.kumi && !skip && Q.slots.length < Q.tiles.filter((t) => t.ok).length) return toast('ぶひんを ぜんぶ えらんでね。わからない ときは「わからない」で だいじょうぶ');
  if (!Q.kumi && !skip && !Q.pads.every((p) => p.length)) return toast(Q.cells.length > 1 ? 'ぜんぶの マスに かいてね。わからない ときは「わからない」で だいじょうぶ' : 'かいてから おしてね。わからない ときは「わからない」で だいじょうぶ');
  Q.ok = Q.kumi ? [!skip && kumiOk(Q.tiles, Q.slots)] : Q.cells.map((c, i) => !skip && judgeCell(c, Q.pads[i]));
  Q.result = skip ? 'skip' : Q.ok.every(Boolean) ? 'pass' : 'fail';
  Q.done = true;
  const l = L(), k = K();
  if (Q.review) { (Q.result === 'pass' ? sfx.uncommon : sfx.tap)(); return render(); } // 第48弾：ふくしゅうは コイン・すすみ・れんぞくに かぞえない
  if (Q.result === 'pass') {
    l.combo = (l.combo || 0) + 1; k.ok++;
    const m = kakiMult(l.combo), g = KAKI_COIN * m;
    S().pts += g; S().earned = (S().earned || 0) + g; addEarn(S(), g);
    notePackOk(S()); // 第37弾：かきかえの ごうかくも 1もん
    const ch = C.cheer(l.combo), body = `${ch[1]}<small>コイン ＋${g}${m > 1 ? `（${m}ばい！）` : ''}</small>`;
    C.pop(ch[0] ? body : `<span>${body}</span>`, `p${ch[0]}`, [900, 850, 950, 1000][ch[0]]);
    (l.combo >= 5 ? sfx.rare : sfx.uncommon)();
    if (!k.clear && k.ok >= CLEAR_OK) { k.clear = 1; C.gp(LEARN_GP.clear, `かきかえを ${CLEAR_OK}もん クリア`); }
    if (!l.s20 && l.combo >= 20) { l.s20 = 1; C.gp(LEARN_GP.s20, '20もん れんぞく せいかい'); }
    if (l.combo > (l.best || 0)) l.best = l.combo;
  } else { l.combo = 0; sfx.tap(); if (hell()) C.unhell(); } // 第47弾：まちがい・わからない で スーパーフィーバーは おわり（つぎから 1年）
  if (l.combo < SF_COMBO) sfAsked = false; // フィーバーが きれたら、つぎの フィーバーで また きいて よい
  C.save(); render();
}
function click(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  if (T && testClick(d)) return; // 第48弾：かんじテスト
  if (d.menu) { sfx.tap(); Q = null; return C.back(); }
  if (d.ktile != null) return kumiTap(+d.ktile);
  if (d.kslot != null) { const id = Q.slots[+d.kslot]; return id == null ? undefined : kumiTap(id); }
  if (d.clear != null) { if (Q.done) return; Q.pads[+d.clear] = []; drawPad(+d.clear); return; }
  if (d.done) return judge(false);
  if (d.skip) return judge(true);
  if (d.next) { sfx.tap(); return goNext(); }
  if (d.unhell) { sfx.tap(); C.unhell(); sfAsked = true; next(); return render(); } // じぶんで やめる：この フィーバーの あいだは もう きかない（けいさんと おなじ）
  if (d.hyo) return hyo();
}
// つぎへ：フィーバー（5れんぞく）に なって いたら 1回 だけ「スーパーフィーバー はいる？」（第47弾。けいさんと おなじ。「はいらない」なら この フィーバーの あいだは もう きかない）
async function goNext() {
  if (asking) return;
  if (Q.result === 'pass' && !hell() && !sfAsked && L().combo >= SF_COMBO && C.askHell) {
    sfAsked = true; asking = true;
    try { if (await C.askHell()) await C.enterHell(); } finally { asking = false; }
  }
  next(); render();
}
// 「ひょう」：カタカナの もんだいは 五十音（うえ ひらがな・した カタカナ）、漢字の もんだいは 1年の 漢字 80字。見ている あいだは かけない（シートが 前に 出る）
const ROWS = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や　ゆ　よ', 'らりるれろ', 'わ　　　を', 'ん'];
const DAKU = ['がぎぐげご', 'ざじずぜぞ', 'だぢづでど', 'ばびぶべぼ', 'ぱぴぷぺぽ'];
function hyo() {
  sfx.tap();
  const cell = (c) => (c === '　' ? '<span class="gap"></span>' : `<span>${c}<small>${hiraToKata(c)}</small></span>`);
  const body = Q.form === 'kata'
    ? `<div class="kk-hy" id="kk-hykana">${ROWS.map((r) => { const cs = [...r]; while (cs.length < 5) cs.push('　'); return cs.map(cell).join(''); }).join('')}</div>
      <h4 class="kk-hyh">てんてん・まる</h4><div class="kk-hy">${DAKU.map((r) => [...r].map(cell).join('')).join('')}</div>
      <p class="zk-note">うえが ひらがな、したが カタカナ。ちいさい「ゃ・ゅ・ょ・っ」は「ャ・ュ・ョ・ッ」、のばす おとは「ー」。</p>`
    : `<div class="kk-hyk" id="kk-hykanji">${(Q.g2 ? KK2_KANJI : KK_KANJI).map(([c, y]) => `<span>${esc(c)}<small>${esc(y)}</small></span>`).join('')}</div>`;
  return sheet(`${body}<p class="zk-note kk-credit">はんていの 字の かたちは KanjiVG（CC BY-SA 3.0）を もとに しています。</p>`, [{ label: 'とじる', value: 0, kind: 'primary' }], { title: Q.form === 'kata' ? 'ひらがな・カタカナの ひょう' : Q.g2 ? '2ねんせいの かんじ' : '1ねんせいの かんじ', cls: 'kk-sheet' });
}

// テスト用（e2e_oripa）：いまの もんだい・マスに 画を かきこむ・お手本の 画
export const kakiPeek = () => (Q ? { form: Q.form, g2: !!Q.g2, hell: hell(), kumi: !!Q.kumi, tiles: Q.tiles ? Q.tiles.map((t) => ({ id: t.id, el: t.el, c: t.c, ok: t.ok, n: t.strokes.length })) : null, slots: Q.slots ? Q.slots.slice() : null, cells: Q.cells.join(''), prompt: Q.form === 'kata' ? Q.prompt : `${Q.item.pre}「${Q.item.yomi}」${Q.item.post}`, done: Q.done, result: Q.result, ok: Q.ok, pads: Q.pads.map((p) => p.length), combo: L().combo } : null);
export const kakiWrite = (i, strokes) => { if (!Q || Q.done) return; Q.pads[i] = strokes.map((s) => s.map((p) => p.slice())); drawPad(i); };
export const kakiModel = (c) => cellModel(c).strokes;
// テスト用：マスの 画面の 位置と canvas の 画素（そろって いるか）
export const kakiPads = () => PADS.map((P) => { const r = P.el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, px: P.el.width, dpr: window.devicePixelRatio || 1 }; });

// ---- かんじテスト（第48弾）：教科書ドリルの テスト。たんげんを えらぶ → 7もん → けっか（○/7）→ まちがえた もんだいの ふくしゅう ----
// 文の □ の よこ（うえ）に 小さい よみ。□ に 入る 漢字を 下の 大きい マス（□ と おなじ 数）に 手書き（かきかえの はんてい。お手本・ガイド線 なし）。□□ は 2字 とも あって せいかい
// コイン・れんぞく・合格数（kaki.ok）は かきかえの 合格と おなじ（20 × フィーバーの ばいりつ）。スーパーフィーバーの さそいは 出さない・2年には しない。「ひょう」は 出さない（こたえが 見えるので）
// ふくしゅう：けっかから まちがえた もんだい だけ。コイン・すすみ・れんぞく・スコアは かわらない。ベストスコアは learn.ktest（たんげんごと）
// T：{ u：たんげん, i：いまの 番号, ok：[せいかい…], rev：ふくしゅう中の もんだいの 番号の ならび（なければ テスト）, rok：ふくしゅうの せいかい, res：けっか画面 }
export function kakiTestStart(ctx) { C = ctx; Q = null; T = { u: null }; render(); }
const ktBest = () => { const l = L(); l.ktest ||= {}; return l.ktest; };
const ktHead = (title, chip) => `<div class="lq-top"><button type="button" class="btn ghost nav-back" data-ktback="1">◀ もどる</button><h2>${title}${chip ? ` <i class="lq-dan-chip kk-kind">${esc(chip)}</i>` : ''}</h2><span class="lq-coin">コイン <b id="lq-coin">${S().pts}</b></span></div>`;
function testMenu() {
  const b = ktBest();
  app().innerHTML = `<main class="zukan construct pb lq pop kk kt" data-unit="ktest">${ktHead('かんじテスト')}
    <p class="kt-guide">たんげんを えらんでね。<b>□</b>に はいる かんじを かく テストだよ（${KT_LEN}もん）。</p>
    <ol class="kt-units" id="kt-units">${KT_UNITS.map((u) => { const x = b[`u${u.id}`]; return `<li><button type="button" class="kt-unit ${x === KT_LEN ? 'full' : ''}" data-ktunit="${u.id}"><i class="pb-num">${u.id}</i><span>${esc(u.name)}</span><em class="kt-best">${x == null ? 'まだ' : `ベスト ${x}/${KT_LEN}`}</em></button></li>`; }).join('')}</ol>
  </main>`;
  app().onclick = click;
}
const ktUnit = () => KT_UNITS.find((u) => u.id === T.u);
function testQ() {
  const n = T.rev ? T.rev[T.i] : T.i, tq = ktUnit().qs[n];
  Q = { form: 'kanji', test: true, review: !!T.rev, n, tq, item: { pre: '', yomi: tq.hint, post: '' }, cells: [...tq.ans] };
  Q.pads = Q.cells.map(() => []); Q.done = false; Q.result = ''; Q.ok = [];
}
// 文：□ の ならびを 1つの「あな」に（よみは その うえに 小さく）。こたえあわせの あとは □ に 正しい 字
function sentHTML(tq, done, ok) {
  const i = tq.sent.indexOf('□'), n = tq.ans.length;
  const box = [...tq.ans].map((c, k) => `<span class="kt-box ${done ? (ok[k] ? 'ok' : 'ng') : ''}">${done ? esc(c) : ''}</span>`).join('');
  return `${esc(tq.sent.slice(0, i))}<ruby class="kt-blank">${box}<rt class="kt-hint">${esc(tq.hint)}</rt></ruby>${esc(tq.sent.slice(i + n))}`;
}
function testRender() {
  const c = L().combo, m = kakiMult(c + 1), u = ktUnit(), all = T.rev ? T.rev.length : KT_LEN, last = T.i + 1 >= all;
  const cb = Q.review ? '<span class="lq-combo kt-rev" id="lq-combo">ふくしゅう（コイン・スコアは かわらないよ）</span>'
    : c >= 2 ? `<span class="lq-combo ${c >= 10 ? 'c10' : c >= 5 ? 'c5' : ''}" id="lq-combo">${c >= 5 ? `フィーバー×${c >= 10 ? 3 : 2}　` : ''}${c}れんぞく！</span>` : '<span class="lq-combo" id="lq-combo"></span>';
  const pads = Q.cells.map((ch, i) => `<div class="kk-padw ${Q.cells.length === 1 ? 'one' : ''} ${Q.done ? (Q.ok[i] ? 'okc' : 'ngc') : ''}"><canvas class="kk-pad" data-i="${i}"></canvas>${Q.done ? `<div class="kk-ans">${esc(ch)}</div>` : `<button type="button" class="btn kk-clear" data-clear="${i}">けす</button>`}</div>`).join('');
  const fb = !Q.done ? '' : Q.result === 'pass'
    ? `<div class="kk-fb good" id="kk-fb" data-res="pass"><b>できた！</b> ${Q.cells.length > 1 ? '2つとも ' : ''}かけたね。</div>`
    : `<div class="kk-fb" id="kk-fb" data-res="${Q.result}"><b>こたえ：${esc(Q.tq.ans)}</b><span>${Q.result === 'skip' ? 'だいじょうぶ。' : 'おしい！ '}あかい うすい 字が お手本だよ${Q.tq.aka ? '（<i class="kt-aka">まちがえやすい かんじ</i>）' : ''}。</span></div>`;
  app().innerHTML = `<main class="zukan construct pb lq pop kk kt ${!Q.review && c >= 10 ? 'fv10' : !Q.review && c >= 5 ? 'fv' : ''}" data-unit="ktest" data-form="kanji">
    ${ktHead(Q.review ? 'ふくしゅう' : 'かんじテスト', `${u.id} ${u.name}`)}
    <div class="lq-bar">${cb}${Q.review ? '' : `<span class="lq-dcoin" id="kk-coin">かけると <b>${KAKI_COIN * m}</b>コイン${m > 1 ? `<small>（${KAKI_COIN}×${m}ばい）</small>` : ''}</span>`}</div>
    <div class="lq-board kk-board kt-board" id="kk-board">
      <p class="kk-sub"><b class="kt-no" id="kt-no">${T.i + 1} / ${all}もんめ</b>　<b>□</b>に はいる かんじを かこう${Q.cells.length > 1 ? `（${Q.cells.length}つ）` : ''}。</p>
      <div class="kk-big s kt-sent" id="kt-sent">${sentHTML(Q.tq, Q.done, Q.ok)}</div>
      <div class="kk-pads" id="kk-pads" style="--n:${Q.cells.length}">${pads}</div>${fb}</div>
    <div class="lq-side kk-side">
      ${Q.done ? `<button type="button" class="btn primary kk-next" data-ktnext="1">${last ? 'けっかを みる ▶' : 'つぎへ ▶'}</button>`
        : '<button type="button" class="btn primary kk-done" data-done="1">できた！</button><button type="button" class="btn ghost kk-skip" data-skip="1">わからない</button>'}
    </div>
  </main>`;
  app().onclick = click;
  initPads();
}
function testResult() {
  const u = ktUnit(), qs = u.qs, sc = T.ok.filter(Boolean).length, ng = qs.map((_, i) => i).filter((i) => !T.ok[i]);
  const row = (q, i) => `<li class="kt-r ${T.ok[i] ? 'ok' : 'ng'}" data-ktr="${i}"><b class="kt-mark">${T.ok[i] ? '○' : '×'}</b><span class="kt-rs">${sentHTML(q, true, [...q.ans].map(() => T.ok[i]))}</span>${T.ok[i] ? '' : `<span class="kt-ra"><b>${esc(q.ans)}</b>${q.aka ? '<i class="kt-aka">まちがえやすい かんじ</i>' : ''}</span>`}</li>`;
  const rv = T.rok ? `<p class="kt-revres" id="kt-revres">ふくしゅう：${T.rok.filter(Boolean).length} / ${T.rok.length} かけたよ</p>` : '';
  app().innerHTML = `<main class="zukan construct pb lq pop kk kt" data-unit="ktest">${ktHead('けっか', `${u.id} ${u.name}`)}
    <div class="kt-score ${sc === KT_LEN ? 'full' : ''}" id="kt-score"><b>${sc}</b> / ${KT_LEN}<small>${sc === KT_LEN ? 'ぜんぶ できた！' : sc >= 5 ? 'よく できました！' : 'もう すこし！'}${T.best ? '　ベスト こうしん！' : ''}</small></div>${rv}
    <ol class="kt-res" id="kt-res">${qs.map(row).join('')}</ol>
    <div class="kt-acts">${ng.length ? '<button type="button" class="btn primary" data-ktrev="1">まちがえた もんだいを ふくしゅう</button>' : ''}<button type="button" class="btn" data-ktagain="1">もう いちど</button><button type="button" class="btn ghost" data-ktunits="1">たんげんを えらぶ</button></div>
  </main>`;
  app().onclick = click;
}
// かんじテストの ボタン（かきかえと おなじ もの：できた・わからない・けす は いつもの しかけ）
function testClick(d) {
  if (d.ktback) { sfx.tap(); if (T.u == null) { T = null; Q = null; C.back(); } else { T = { u: null }; Q = null; render(); } return true; }
  if (d.ktunit) { sfx.tap(); T = { u: +d.ktunit, i: 0, ok: [] }; testQ(); render(); return true; }
  if (d.ktagain) { sfx.tap(); T = { u: T.u, i: 0, ok: [] }; testQ(); render(); return true; }
  if (d.ktunits) { sfx.tap(); T = { u: null }; Q = null; render(); return true; }
  if (d.ktrev) { sfx.tap(); T = { u: T.u, i: 0, ok: T.ok, rev: T.ok.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0), rok: [] }; testQ(); render(); return true; }
  if (d.ktnext) {
    sfx.tap();
    if (T.rev) T.rok.push(Q.result === 'pass'); else T.ok.push(Q.result === 'pass');
    T.i++;
    if (T.i < (T.rev ? T.rev.length : KT_LEN)) { testQ(); render(); return true; }
    if (!T.rev) { const b = ktBest(), k = `u${T.u}`, sc = T.ok.filter(Boolean).length; T.best = b[k] != null && sc > b[k]; if (b[k] == null || sc > b[k]) b[k] = sc; C.save(); } // ベストは テストの とき だけ（ふくしゅうでは かわらない）
    else T.best = false;
    T.res = true; Q = null; render(); return true;
  }
  return false;
}
// テスト用（e2e_oripa）：かんじテストの ようす
export const ktestPeek = () => (T ? { u: T.u, i: T.i ?? null, ok: T.ok ? T.ok.slice() : null, rev: T.rev ? T.rev.slice() : null, rok: T.rok ? T.rok.slice() : null, res: !!T.res, q: Q && Q.test ? { sent: Q.tq.sent, ans: Q.tq.ans, hint: Q.tq.hint, aka: Q.tq.aka, review: Q.review, cells: Q.cells.join(''), pads: Q.pads.length, done: Q.done, result: Q.result, ok: Q.ok } : null } : null);
