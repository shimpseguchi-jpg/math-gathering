// けいさんの メモ欄（2026-12-02 第29弾。docs/SANSU_ORIPA.md 29章）：ひっさんや とちゅうの けいさんを ゆび・ペンで かく 下書き
// ・がくしゅうの けいさんの 画面（式の もんだい・ぶんしょうもんだいの ③ けいさん）で、数字の ボタンの 上の「メモ」で ひらく／とじる
// ・かいた ものは はんてい しない（こたえ・コイン・れんぞくに かんけい ない）。セーブにも のこさない
// ・おなじ もんだいの あいだは のこる（画面を かきなおしても かきなおす）。つぎの もんだいで まっさら
// ・線は canvas の 中の CSS ピクセルで おぼえる（画面の 大きさが かわっても かたちが かわらない。はみでた ところは 見えない だけ）
let M = { q: null, open: false, strokes: [] };
let act = null, el = null, ctx = null, ro = null;

// いまの もんだいに あわせる（もんだいが かわったら まっさら。ひらいて いるかは そのまま）
export function memoFor(q) { if (M.q !== q) { M.q = q; M.strokes = []; act = null; } }
export const memoOpen = () => M.open;
export const memoBtn = () => `<button type="button" class="btn lq-memo-b ${M.open ? 'on' : ''}" data-memo="1" aria-pressed="${M.open}">✏️ メモ${M.open ? 'を とじる' : ''}</button>`;
export const memoHTML = () => `<section class="lq-memo" id="lq-memo" aria-label="メモ">
  <div class="lq-memo-h"><b>メモ</b><small>ひっさんや とちゅうの けいさんを かこう</small><button type="button" class="btn ghost" data-memoclr="1">ぜんぶ けす</button><button type="button" class="btn" data-memox="1">とじる</button></div>
  <canvas class="lq-memo-c" id="lq-memo-c" aria-label="メモを かく ところ"></canvas></section>`;

const LW = 3.2; // 線の ふとさ（CSS ピクセル）
// スマホ（たて ならび）：数字の ボタンが 画面から はみ出さない ように、メモ欄の 高さを へらす（200px より 小さく しない）。iPad よこ（2れつ）は CSS の まま
function size() {
  if (!el?.isConnected) return;
  el.style.height = '';
  const main = el.closest('main');
  if (!main || getComputedStyle(main).display === 'grid') return;
  const over = document.scrollingElement.scrollHeight - window.innerHeight;
  if (over > 0) el.style.height = `${Math.max(200, Math.floor(el.getBoundingClientRect().height - over))}px`;
}
function fit() {
  if (!el || !el.isConnected) return;
  const r = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
  draw();
}
function draw() {
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, el.width, el.height); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2f2b40'; ctx.lineWidth = LW;
  for (const s of act ? [...M.strokes, act.st] : M.strokes) {
    ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]);
    for (const p of s.length > 1 ? s.slice(1) : [[s[0][0] + 0.4, s[0][1] + 0.4]]) ctx.lineTo(p[0], p[1]);
    ctx.stroke();
  }
}
const endAct = () => { if (act) { M.strokes.push(act.st); act = null; draw(); } };
// 画面に canvas が できたら よぶ（ひらいて いない ときは なにも しない）
export function memoMount(root) {
  ro?.disconnect(); ro = null; el = root.querySelector('#lq-memo-c'); ctx = el ? el.getContext('2d') : null; act = null;
  if (!el) return;
  size();
  if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(() => fit()); ro.observe(el); }
  fit();
  const pt = (e) => { const b = el.getBoundingClientRect(); return [Math.round((e.clientX - b.left) * 10) / 10, Math.round((e.clientY - b.top) * 10) / 10]; };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (act) { if (!e.isPrimary || e.pointerType !== act.type) return; endAct(); } // 「はなした」が とどかなかった 線は おわらせる（第20弾と おなじ）
    e.preventDefault(); act = { id: e.pointerId, type: e.pointerType, st: [pt(e)] }; try { el.setPointerCapture(e.pointerId); } catch { /* */ }
    draw();
  });
  el.addEventListener('pointermove', (e) => {
    if (!act || act.id !== e.pointerId) return; e.preventDefault();
    const p = pt(e), l = act.st[act.st.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 1) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = 'round'; ctx.strokeStyle = '#2f2b40'; ctx.lineWidth = LW;
    ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); act.st.push(p);
  });
  const up = (e) => { if (act && act.id === e.pointerId) endAct(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  for (const tn of ['touchstart', 'touchmove', 'touchend']) el.addEventListener(tn, (e) => e.preventDefault(), { passive: false });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
for (const ev of ['resize', 'orientationchange', 'fullscreenchange', 'webkitfullscreenchange']) (ev.includes('fullscreen') ? document : window).addEventListener(ev, () => requestAnimationFrame(() => { size(); fit(); }));

// ボタン（data-memo・data-memoclr・data-memox）。main：もんだいの <main>。あつかったら true
// 画面ぜんたいは かきなおさない（式の えんしゅつの とちゅうでも じゃま しない）：メモ欄と ボタン だけ 入れかえる
export function memoClick(d, main) {
  if (!main) return false;
  if (d.memoclr) { M.strokes = []; act = null; draw(); return true; }
  if (!d.memo && !d.memox) return false;
  M.open = d.memox ? false : !M.open;
  main.classList.toggle('memo-on', M.open);
  main.querySelector('#lq-memo')?.remove();
  if (M.open) { main.querySelector('#lq-board')?.insertAdjacentHTML('afterend', memoHTML()); memoMount(main); } else memoMount(main);
  const b = main.querySelector('[data-memo]'); if (b) b.outerHTML = memoBtn();
  return true;
}
// テスト用：ひらいて いるか・線の かず・canvas に かいて ある 画素の かず
export function memoPeek() {
  let ink = 0;
  if (el?.isConnected && el.width && el.height) { const d = ctx.getImageData(0, 0, el.width, el.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) ink++; }
  const r = el?.isConnected ? el.getBoundingClientRect() : null;
  return { open: M.open, shown: !!el?.isConnected, n: M.strokes.length, ink, box: r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null };
}
