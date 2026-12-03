// ぜんがめん（2026-11-04）：iPad の Safari で、URL の バーや タブを かくして 画面 いっぱいに する（Fullscreen API）
// ・ブラウザが ゆるす とき だけ うごく（iPhone や、GAS の iframe が ゆるさない とき などは なにも しない。せっていにも 出ない）
// ・「いつも」の とき：タップの たびに、ぜんがめんで なければ ぜんがめんに する（ユーザーの タップの 中でないと ゆるされない）。
//   上から 下へ スワイプ・左上の ×で もどっても、つぎの タップで また ぜんがめん。はじめは iPad だけ「いつも」
// ・ホーム画面に 追加した アプリ（standalone）は さいしょから URL の バーが ないので なにも しない
const KEY = 'mtg-fullscreen'; // 'on' | 'off'（なければ iPad だけ on）
const root = document.documentElement;
const standalone = () => navigator.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches);
export const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
// iPadOS の Safari は Mac と おなじ なまえで 名のる（タッチの 点が 2つ いじょう なら iPad）
const iPad = () => /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let mode = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();

// iPhone（と ぜんがめんが ゆるされない iPad）：ページは ぜんがめんに できない（ブラウザの きまり。ビデオだけ）。
// かわりに「ホーム画面に 追加」で ひらくと URL の バーが ない ので、せっていに やりかたを 出す（2026-11-04）
const appleMobile = () => /iPhone|iPod/.test(navigator.userAgent) || iPad();
export const isIPhone = () => /iPhone|iPod/.test(navigator.userAgent);
export const homeTip = () => !standalone() && !fullCan() && appleMobile();
export const fullCan = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !standalone();
export const fullOn = () => fullCan() && (mode ? mode === 'on' : iPad());
function enter() {
  if (!fullCan() || isFull()) return;
  try { (root.requestFullscreen || root.webkitRequestFullscreen).call(root)?.catch?.(() => {}); } catch { /* ゆるされない */ }
}
function leave() {
  if (!isFull()) return;
  try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch { /* もう もどって いる */ }
}
// せっていの ボタン（タップの 中で よぶ）
export function setFull(v) {
  mode = v ? 'on' : 'off';
  try { localStorage.setItem(KEY, mode); } catch { /* この あいだだけ */ }
  if (v) enter(); else leave();
}
// どこを タップしても（シートの ボタンは とちゅうで とめるので、さきに うけとる）。せっていの ボタンは setFull に まかせる
// 2026-12-03（第38弾・補足）：ぜんがめんを やめるのは ボタン だけ（合体版は 上の「✕ ぜんがめんを やめる」、ホーム・がくしゅうメニュー・せっていの ボタン）。
//   アプリには 下スワイプで やめる しくみは ない。iPad の Safari の しくみ（上から 下へ スワイプ・左上の ×）で ぬけた ときは「いつも」の まま なので、
//   つぎの タップで すぐ ぜんがめんに もどる（ブラウザの きまりで タップ なしには もどせない）。ボタンで やめた ときだけ「しない」に なる
// 2026-12-01（第20弾）：手書きの 画面（かきかえ）と canvas の 上では ぜんがめんに しない。かいて いる とちゅうで 画面の 大きさが かわると、
//   マスの 位置が うごいて 線が ゆびから ずれる ため（ぜんがめんの 出入りは ホーム・がくしゅうメニューの 右上の ボタンか、ほかの 画面の タップで）
document.addEventListener('click', (e) => { if (fullOn() && !e.target.closest?.('[data-full], canvas, main.kk, [data-nofull]')) enter(); }, true);
// ぜんがめんの あいだは :root に is-full（css：iPad の Safari が 左上に 出す「×」の ところを あける）
// 2026-12-03（第38弾）：合体版（:root.oripa）は ぜんがめんの あいだ、上の あけた ところ（56px）の 右はしに「✕ ぜんがめんを やめる」を いつも 出す。
//   ゲームの 画面は その 下から なので かさならない（左上は Safari の ×）。おすと すぐ やめる（「いつも」も「しない」に する。つぎの タップで また ぜんがめんに ならない）
let exitBtn = null;
function exitShow(on) {
  if (on && root.classList.contains('oripa')) {
    if (!exitBtn) {
      exitBtn = document.createElement('button');
      exitBtn.type = 'button'; exitBtn.id = 'full-exit'; exitBtn.className = 'full-exit'; exitBtn.dataset.nofull = '1';
      exitBtn.innerHTML = '<span aria-hidden="true">✕</span> ぜんがめんを やめる';
      exitBtn.addEventListener('click', (e) => { e.stopPropagation(); setFull(false); });
    }
    if (!exitBtn.isConnected) document.body.appendChild(exitBtn);
  } else exitBtn?.remove();
}
const mark = () => {
  const f = isFull();
  root.classList.toggle('is-full', f);
  exitShow(f);
  // ホーム・がくしゅうメニューの ぜんがめんの ボタンの ことばも あわせる（上の ボタンや Safari の × で やめた とき）
  for (const b of document.querySelectorAll('.oripa-full[data-full]')) { b.textContent = f ? 'ぜんがめんを やめる' : 'ぜんがめん'; b.setAttribute('aria-pressed', String(f)); }
};
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, mark);

// 2026-12-03（第38弾）：ぜんがめんの あいだ、下へ スワイプしても 画面が バウンドしたり ひっぱって こうしん（プルリフレッシュ）に ならない
//  ・css：:root.is-full と body は overscroll-behavior: none
//  ・ページの いちばん 上で 下へ ひく（いちばん 下で 上へ ひく）たての うごきだけ とめる（ふつうの スクロールは そのまま）
//  ・とめない もの：よこの スワイプ（バインダー など）・中で スクロール できる 箱（表 など）の 中・ゆび 2本・手書き（canvas）や ドラッグ（touch-action: none の もの。じぶんで とめて いる）
let t0 = null;
const canScroll = (el, dy) => {
  for (let x = el; x && x !== document.body && x !== root; x = x.parentElement) {
    const cs = getComputedStyle(x);
    if (/(auto|scroll)/.test(cs.overflowY) && x.scrollHeight > x.clientHeight + 1 && (dy > 0 ? x.scrollTop > 0 : x.scrollTop + x.clientHeight < x.scrollHeight - 1)) return true;
    if (cs.touchAction === 'none') return true; // 手書き・ドラッグ：その 子に まかせる
  }
  return false;
};
document.addEventListener('touchstart', (e) => { t0 = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!isFull() || !t0 || e.touches.length !== 1 || !e.cancelable) return;
  const dx = e.touches[0].clientX - t0[0], dy = e.touches[0].clientY - t0[1];
  if (Math.abs(dy) <= Math.abs(dx) || canScroll(e.target, dy)) return;
  const se = document.scrollingElement || root, top = se.scrollTop <= 0, bottom = se.scrollTop + window.innerHeight >= se.scrollHeight - 1;
  if ((dy > 0 && top) || (dy < 0 && bottom)) e.preventDefault();
}, { passive: false });
// テスト用：いまの 状態で、この 要素の 上で dy（下へ ＋）の スワイプを とめるか
export const pullBlocked = (el, dy) => { if (!isFull() || canScroll(el, dy)) return false; const se = document.scrollingElement || root; return (dy > 0 && se.scrollTop <= 0) || (dy < 0 && se.scrollTop + window.innerHeight >= se.scrollHeight - 1); };
