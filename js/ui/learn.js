// がくしゅう（合体版「さんすうオリパ」。docs/SANSU_ORIPA.md 2・6章）：たんげんを えらんで けいさん。せいかいで コイン
// もんだいづくりは data/learn.js（けいさんオリパの 出題エンジンの うつし）。ここは 画面と えんしゅつ。
// みためは パック＆バトルの ドットの わく。もんだいの 文と 数字は 大きく（ひらがな 中心）
// えんしゅつ（#lfx）は いつも いちばん 手前。まちがえた ときは 小さく やさしい 表示 だけ（大きい 字・ゆれ・かみふぶきは 出さない）
import { UNITS, UNIT_NAME, newQ, mult, cnt, opCh, SF_COMBO, LEARN_COIN, LEARN_GP, CLEAR_OK, rnd, pick, DAN, DAN_MAX, DAN_UP, DAN_DOWN, carries, borrows, exprOk, evalTerms, danCoin, qCoin, crossEqs, HY_COIN, hyAns, HYK, HYT, TA_MS, taQ, HYU, HY_UCOIN, hyKeyAns, hyTargets, evCoin, OD_MAX, odRow, ordFigOk, ordHint } from '../data/learn.js';
import { evFor, evChipHTML } from './oripa-event.js'; // 第57弾：ミニイベント
import { gxConfettiHTML } from './gacha.js';
import { addEarn } from '../data/totals.js'; // 第30弾：あつめた コイン・せいちょうポイントの きろく
import { notePackOk } from '../data/packwait.js'; // 第37弾：まって いる パックが もんだいで はやく なる
import { sfx, beep } from './sfx.js';
import { esc } from './view.js';
import { kakiStart, kakiTestStart } from './kakikae.js';
import { KT_UNITS, KT_LEN } from '../data/kanjitest.js'; // 第48弾：かんじテスト

// がくしゅうの セーブ（パック＆バトルの セーブの learn）：
// { units：{ たんげん: { ok：せいかいした 数（あわせて）, clear：初クリアの ごほうびを もらった, tri：3つの かずの 初かいほうの ごほうびを もらった } },
//   combo：いまの れんぞく せいかい, best：れんぞくの さいこう, sf：スーパーフィーバー 初とつにゅうの ごほうび, s20：20もん れんぞくの ごほうび }
// だんの ある たんげん（たしざん・ひきざん・まぜまぜ・かけざん）は ほかに dan：いまの だん（1〜）, up：その だんで れんぞく せいかい, dn：れんぞく まちがい
const k0 = () => ({ dan: 1, up: 0, dn: 0, top: 0, bt: {} }); // 第54弾：かけざん ひゃくます（K1〜K5）の すすみ
const unit0 = (id) => (DAN[id] ? { ok: 0, clear: 0, tri: 0, dan: 1, up: 0, dn: 0, top: 0, ...(id === 'hyaku' ? { bt: {}, k: k0(), u: k0(), ser: 'H', ta: {} } : {}) } : { ok: 0, clear: 0, tri: 0 }); // top：さいごの だんに じどうで とどいた（ごうかな えんしゅつは 1回 だけ）
// ひゃくます（第49弾）は ほかに bt：だんごとの ベストタイム { 1: ミリびょう, … }（かんそう した だん だけ）。ok は さいしょの 入力で せいかいした マスの かず
// 第54弾：k：かけざんの けいれつ（K1〜K5）の { dan, up, dn, top, bt }・ser：さいごに あそんだ けいれつ（'H'｜'K'）。ok は H と K で いっしょ（先生画面の「ひゃくます」の 列は H の だんと ok）
const fixBt = (v, max = DAN_MAX.hyaku) => { const o = {}; for (let d = 1; d <= max; d++) { const x = Math.floor(+v?.[d]); if (x > 0) o[d] = Math.min(99 * 60000, x); } return o; };
// kaki：かきかえ（第16弾。けいさんの たんげん UNITS とは べつ。だんは ない）{ ok：合格した 数, clear：初クリアの ごほうびを もらった }
// ktest：かんじテスト（第48弾）の たんげんごとの ベストスコア { u4: 0〜7, … }（やった たんげん だけ。まえの セーブには ない → からっぽ）
// 第55弾：れんぞくタイムアタックの ベスト { add|sub: { s：さいしょで せいかいした マス, g：できた グリッド } }。へんな あたいは すてる
const fixTa = (v) => { const o = {}; for (const k of ['add', 'sub']) { const s = Math.floor(+v?.[k]?.s), g = Math.floor(+v?.[k]?.g); if (s >= 0) o[k] = { s: Math.min(9999, s), g: Math.max(0, Math.min(999, g || 0)) }; } return o; };
export const freshLearn = () => ({ units: Object.fromEntries(UNITS.map((u) => [u.id, unit0(u.id)])), kaki: { ok: 0, clear: 0 }, ktest: {}, combo: 0, best: 0, sf: 0, s20: 0 });
const fixKtest = (v) => { const o = {}; for (const u of KT_UNITS) { const x = Math.floor(+v?.[`u${u.id}`]); if (x >= 0) o[`u${u.id}`] = Math.min(KT_LEN, x); } return o; };
export function fixLearn(v) {
  const f = freshLearn(), n = (x) => Math.max(0, Math.min(999999, Math.floor(+x || 0)));
  if (!v || typeof v !== 'object') return f;
  for (const u of UNITS) {
    const x = v.units?.[u.id] || {};
    f.units[u.id] = { ok: n(x.ok), clear: x.clear ? 1 : 0, tri: x.tri ? 1 : 0 };
    // だん：まえの セーブには ない → 1だんから（ほかの データは かえない）
    if (DAN[u.id]) Object.assign(f.units[u.id], { dan: Math.max(1, Math.min(DAN_MAX[u.id], n(x.dan) || 1)), up: Math.min(DAN_UP, n(x.up)), dn: Math.min(DAN_DOWN, n(x.dn)), top: x.top ? 1 : 0 });
    if (u.id === 'hyaku') {
      f.units[u.id].bt = fixBt(x.bt); // まえの セーブには ない → からっぽ
      const k = x.k || {}; // 第54弾：まえの セーブには ない → K1 から
      f.units[u.id].k = { dan: Math.max(1, Math.min(DAN_MAX[HYK], n(k.dan) || 1)), up: Math.min(DAN_UP, n(k.up)), dn: Math.min(DAN_DOWN, n(k.dn)), top: k.top ? 1 : 0, bt: fixBt(k.bt, DAN_MAX[HYK]) };
      const uu = x.u || {}; // 第56弾：さかさま・あなうめ（U1〜U5）。まえの セーブには ない → U1 から
      f.units[u.id].u = { dan: Math.max(1, Math.min(DAN_MAX[HYU], n(uu.dan) || 1)), up: Math.min(DAN_UP, n(uu.up)), dn: Math.min(DAN_DOWN, n(uu.dn)), top: uu.top ? 1 : 0, bt: fixBt(uu.bt, DAN_MAX[HYU]) };
      f.units[u.id].ser = x.ser === 'K' || x.ser === 'U' ? x.ser : 'H';
      f.units[u.id].ta = fixTa(x.ta); // 第55弾：れんぞくタイムアタックの ベスト（まえの セーブには ない → からっぽ）
    }
  }
  return { ...f, kaki: { ok: n(v.kaki?.ok), clear: v.kaki?.clear ? 1 : 0 }, ktest: fixKtest(v.ktest), combo: Math.min(9999, n(v.combo)), best: Math.min(9999, n(v.best)), sf: v.sf ? 1 : 0, s20: v.s20 ? 1 : 0 };
}

let O = null; // { app, get：セーブ, save, back, unitOpen(id), unitCost(id), goGrow, name, lockText(id)：ロックの ことば（なければ ふつうの） }
let st = null, Q = null, busy = false, sfAsked = false, lockUntil = 0, lastPres = '', XR = null; // XR：テスト用（けいさんクロスの わりあいを きめる）
// もんだいの 出しかた（けいさんオリパと おなじ 4つ）：まいかい ランダム。同じ 出しかたは つづけない
const PRES = ['slot', 'gacha', 'card', 'dice'];
import { memoFor, memoOpen, memoBtn, memoHTML, memoMount, memoClick, memoPeek } from './memo.js'; // 第29弾：けいさんの メモ欄
const FP = (/p(slot|gacha|card|dice)/.exec(location.hash) || [])[1] || ''; // どうさかくにん用：#pslot など で こてい
const S = () => O.get(), L = () => S().learn;
// 第54弾：かけざん ひゃくます（st.mode 'hyakuK'）の だんの すすみは units.hyaku.k。せいかいの かず・初クリアは units.hyaku
const uSt = (m) => (m === HYK ? L().units.hyaku.k : m === HYU ? L().units.hyaku.u : L().units[m]);
const uReal = (m) => L().units[m === HYK || m === HYT || m === HYU ? 'hyaku' : m];
const dLab = (d, m = st?.mode) => (m === HYK ? `K${d}` : m === HYU ? `U${d}` : `${d}だん`); // だんの よびかた（かけざん ひゃくますは K1〜K5）
const kOpen = () => O.unitOpen('mul'); // かけざん ひゃくますは かけざんの たんげんが ひらいて いる ときだけ
// ひゃくますの いまの ならび（メニューから はじめる とき）：H・K（かけざんが ひらいて いる とき）・U（第56弾）
const hySer = () => { const x = L().units.hyaku; return x.ser === 'K' && kOpen() ? HYK : x.ser === 'U' ? HYU : 'hyaku'; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const app = () => O.app();

// ---- えんしゅつの そう（いちばん 手前）----
function fx() {
  let e = document.getElementById('lfx');
  if (!e) { e = document.createElement('div'); e.id = 'lfx'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = '<i class="lfx-dark"></i><i class="lfx-glow"></i><i class="lfx-flash"></i>'; document.body.appendChild(e); }
  return e;
}
const layer = (c) => fx().querySelector(c);
function clearFx() { for (const e of [...fx().querySelectorAll('.lfx-pop,.lfx-cf,.lfx-star,.lfx-beams')]) e.remove(); }
function pop(html, cls, ms) { const p = document.createElement('div'); p.className = `lfx-pop ${cls}`; p.innerHTML = html; p.style.animationDuration = `${ms}ms`; fx().appendChild(p); setTimeout(() => p.remove(), ms); return p; }
function confetti(n) {
  const cols = ['#ff5d5d', '#ffb13d', '#fff35c', '#5dff8f', '#5dc8ff', '#b56bff', '#ff5dd0', '#fff'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i'); e.className = 'lfx-cf'; e.style.left = `${rnd(0, 100)}%`; e.style.background = pick(cols); fx().appendChild(e);
    e.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: `translate(${rnd(-80, 80)}px,110vh) rotate(${rnd(360, 1080)}deg)` }], { duration: rnd(1400, 2400), delay: rnd(0, 400), easing: 'ease-in' }).onfinish = () => e.remove();
  }
}
function stars(n) {
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i'); e.className = 'lfx-star'; e.textContent = pick(['★', '☆', '＋', '✦']); fx().appendChild(e);
    const a = i / n * 6.283 + Math.random() * 0.4, d = rnd(120, 320);
    e.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1.4) rotate(${rnd(-200, 200)}deg)`, opacity: 0 }], { duration: rnd(600, 950), easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => e.remove();
  }
}
function beams(ms, col) {
  const e = document.createElement('i'); e.className = 'lfx-beams'; if (col) e.style.setProperty('--bc', col); fx().appendChild(e);
  e.animate([{ opacity: 0, transform: 'translate(-50%,-50%) rotate(0) scale(.6)' }, { opacity: 0.75, transform: 'translate(-50%,-50%) rotate(25deg) scale(1)', offset: 0.25 }, { opacity: 0, transform: 'translate(-50%,-50%) rotate(70deg) scale(1.1)' }], { duration: ms }).onfinish = () => e.remove();
}
const flash = (a) => layer('.lfx-flash').animate([{ opacity: a }, { opacity: 0 }], { duration: 450 });
// ゆれ：さいだい 3ピクセル・0.25びょう
function quake() { const m = app().querySelector('main'); if (!m) return; m.classList.remove('lq-quake'); void m.offsetWidth; m.classList.add('lq-quake'); }

// せいかいの えんしゅつ：れんぞく せいかい（コンボ）で だんだん はでに。[だんかい, もじ]
//   0：1〜2れんぞく … 小さく「できた！」だけ／1：3〜4 … まんなかに 大きい 字（0.85びょう）＋ 小さな ゆれ
//   2：5〜7（フィーバー）… 大きい 字 ＋ ほし・かみふぶき・ひかりの すじ／3：8〜・スーパーフィーバー中 … とくだいの にじいろの 字 ＋ 画面 ぜんたいの ひかり
function cheer(c) {
  const sf = st.hell, t = c >= 8 || (sf && c >= 5) ? 3 : c >= 5 ? 2 : c >= 3 ? 1 : 0;
  if (!t) return [0, 'できた！'];
  const w = t === 1 ? (c === 3 ? 'ナイス！' : 'いいね！') : t === 2 ? (c === 5 ? 'フィーバー！！' : 'すごい！！') : (c >= 20 ? 'でんせつ！！！！！' : c >= 12 ? 'さいこう！！！！' : 'すごすぎる！！！');
  quake();
  if (t >= 2) { stars(t === 3 ? 26 : 16); confetti(t === 3 ? 70 : 36); beams(900); }
  if (t === 3) { layer('.lfx-glow').animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: 800 }); flash(0.45); }
  return [t, `${c}コンボ<br>${t === 3 ? `<b>${w}</b>` : w}`];
}
const oops = () => pop('<span>おしい！ もういちど かんがえよう</span>', 'mini', 1000); // まちがい：小さく やさしく

// ---- せいちょうポイントの ごほうび（それぞれ 1回 だけ）----
function gp(n, why) { S().gp += n; addEarn(S(), 0, n); O.save(); pop(`<span>せいちょうポイント ＋${n}<small>${esc(why)}</small></span>`, 'gp', 2200); sfx.unlock(); }
function reward() {
  const l = L(), u = uReal(st.mode);
  if (!u.clear && u.ok >= CLEAR_OK) { u.clear = 1; gp(LEARN_GP.clear, `${UNIT_NAME[st.mode === HYT ? 'hyaku' : st.mode]}を ${CLEAR_OK}もん せいかい`); }
  if (!l.s20 && st.combo >= 20) { l.s20 = 1; gp(LEARN_GP.s20, '20もん れんぞく せいかい'); }
  if (st.combo > l.best) l.best = st.combo;
}

// ---- たんげんを えらぶ ----
export function learnMenu(o) {
  O = o || O; Q = null; st = null; busy = false; clearFx();
  const s = S(), l = L(), x0 = (id) => l.units[id];
  const row = (u, i) => {
    const hs = u.id === 'hyaku' ? hySer() : u.id; // 第54弾・第56弾：さいごに あそんだ ならび（かけざん ひゃくま・さかさま）
    const kk = hs === HYK || hs === HYU, xs = hs === HYU ? l.units.hyaku.u : l.units.hyaku.k;
    const open = O.unitOpen(u.id), x = kk ? { ...l.units.hyaku, ...xs, ok: l.units.hyaku.ok, clear: l.units.hyaku.clear } : l.units[u.id], dn = DAN[u.id] ? x.dan : 0, dk = kk ? hs : u.id, dl = (d) => dLab(d, dk);
    return `<li class="lq-row"><button type="button" class="st-ep lq-unit ${open ? 'open' : 'lock'}" data-unit="${u.id}" ${open ? '' : 'data-locked="1"'}><b><i class="pb-num">${i + 1}</i><i class="lq-mark">${u.mark}</i></b>
      <span><i class="st-title">${u.name}${open && dn ? ` <i class="lq-dan-chip">${dl(dn)}</i>` : ''}${evFor(u.id) ? ` <i class="lq-evb" data-evu="${u.id}">イベント コイン ${evFor(u.id).n}ばい</i>` : ''}</i><small>${open ? `${dn ? esc(DAN[dk][dn - 1][0]) : u.sub}・せいかい ${x.ok}${u.id === 'hyaku' ? 'ます' : 'もん'}${x.clear ? '（クリア）' : ''}${u.id === 'hyaku' && x.bt?.[dn] ? `・ベスト ${fmtT(x.bt[dn])}` : ''}` : (O.lockText ? O.lockText(u.id) : 'まだ ひらいて いない')}</small></span>
      <em>${open ? 'はじめる' : 'ロック'}</em></button>${open && dn ? `<button type="button" class="lq-danb" data-dpick="${u.id}"><b>${dl(dn)}</b><small>だんを えらぶ</small></button>` : ''}</li>`;
  };
  app().innerHTML = `<main class="zukan construct pb lq-menu pop">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ ホームへ</button></div>
    <p class="eyebrow">${esc(O.name)}</p>
    <div class="oripa-head"><h2>がくしゅう</h2>${O.fullBtn ? O.fullBtn() : ''}</div>
    <ul class="pb-stats">
      <li><span>コイン</span><b id="lq-coin">${s.pts}</b><small>コイン</small></li>
      <li><span>せいちょうポイント</span><b>${s.gp}</b><small>ポイント</small></li>
      <li><span>れんぞく せいかい</span><b>${l.combo}</b><small>もん（さいこう ${l.best}）</small></li>
    </ul>
    <p class="pb-guide">${l.combo >= 5 ? `フィーバー中！ コイン ${l.combo >= 10 ? 3 : 2}ばい。まちがえなければ つづくよ。` : 'たんげんを えらんで けいさん しよう。だんが 上がるほど 1もんの コインが ふえるよ。5もん れんぞくで フィーバー（コイン 2ばい）、10もんで 3ばい！'}</p>
    <ol class="pb-steps">${UNITS.map(row).join('')}${kakiRow(UNITS.length)}</ol>
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return O.back();
    if (b.dataset.full) return O.fullTap().then(() => learnMenu());
    if (b.dataset.locked) return O.goGrow();
    if (b.dataset.dpick) { sfx.tap(); return danPick(b.dataset.dpick); }
    if (b.dataset.unit) { sfx.tap(); return start(b.dataset.unit === 'hyaku' ? hySer() : b.dataset.unit); }
    if (b.dataset.kaki) { sfx.tap(); return kaki(); }
    if (b.dataset.ktest) { sfx.tap(); return ktest(); }
  };
}
// ---- かきかえ（第16弾）：ひらがなを 見て、おもいだして カタカナ・漢字を 手書きで かく。はじめから えらべる（せいちょうで ひらかない）・だん なし ----
// コイン・れんぞく・フィーバーの ばいりつ・初クリア（10もん）の せいちょうポイントは ほかの たんげんと おなじ。画面は ui/kakikae.js
function kakiRow(i) {
  const x = L().kaki || { ok: 0, clear: 0 };
  return `<li class="lq-row"><button type="button" class="st-ep lq-unit open kk-unit" data-kaki="1"><b><i class="pb-num">${i + 1}</i><i class="lq-mark">ア</i></b>
      <span><i class="st-title">かきかえ</i><small>ひらがなを カタカナ・かんじに かきかえる（てがき）・ごうかく ${x.ok}もん${x.clear ? '（クリア）' : ''}</small></span>
      <em>れんしゅう</em></button><button type="button" class="lq-danb kt-entry" data-ktest="1"><b>かんじテスト</b><small>${Object.keys(L().ktest || {}).length}/${KT_UNITS.length} たんげん</small></button></li>`;
}
// 第48弾：かんじテスト（たんげんを えらんで 7もん → けっか → まちがえた もんだいの ふくしゅう）。スーパーフィーバーは ない（さそわない・2年に しない）
function ktest() {
  st = { mode: 'kaki', hell: false, combo: L().combo }; Q = null;
  kakiTestStart({ app, get: () => S(), save: () => O.save(), back: () => learnMenu(), gp, pop, cheer, hell: () => false });
}
function kaki() {
  st = { mode: 'kaki', hell: false, combo: L().combo }; Q = null;
  // 第47弾：かきかえの スーパーフィーバー（2年漢字）。さそい・入口の えんしゅつ・はじめての ＋2 は けいさんと おなじ（st.hell を つかう）
  kakiStart({ app, get: () => S(), save: () => O.save(), back: () => learnMenu(), gp, pop, cheer, hell: () => st.hell, unhell: () => { st.hell = false; }, askHell: () => askHell(KAKI_SF), enterHell });
}
// だんを えらぶ（じぶんで えらんだ だんが いまの だんに なる）
function danPick(u) {
  const x = L().units[u], kser = u === 'hyaku' && x.ser === 'K' && kOpen(), user = u === 'hyaku' && x.ser === 'U', cur = x.dan, cap = capOf(u);
  app().innerHTML = `<main class="zukan construct pb lq-menu lq-danpick pop">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ もどる</button></div>
    <p class="eyebrow">${esc(O.name)}</p>
    <h2>${UNIT_NAME[u]}の だんを えらぶ</h2>
    <p class="pb-guide">いまは <b>${kser ? dLab(x.k.dan, HYK) : user ? dLab(x.u.dan, HYU) : `${cur}だん`}</b>。${DAN_UP}もん れんぞく せいかいで 1だん アップ、${DAN_DOWN}もん つづけて まちがえると 1だん ダウン。じぶんで えらんでも いいよ。</p>
    <ol class="lq-dans">${DAN[u].map(([n, ex], i) => i + 1 > cap
      ? `<li><button type="button" class="lq-dan lock" data-dlock="${i + 1}" aria-disabled="true"><b>${i + 1}だん</b><span>まだ ひらいて いない</span><small>れい ${esc(ex)}</small></button></li>`
      : `<li><button type="button" class="lq-dan ${i + 1 === cur && !kser && !user ? 'on' : ''}" data-dan="${i + 1}"><b>${i + 1}だん</b><span>${esc(n)}</span><small>れい ${esc(ex)}${x.bt?.[i + 1] ? `・ベスト ${fmtT(x.bt[i + 1])}` : ''}</small></button></li>`).join('')}</ol>
    ${u === 'hyaku' ? kPickHTML(x, kser) + uPickHTML(x, user) + taPickHTML(x) : ''}
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) { sfx.tap(); return learnMenu(); }
    if (b.dataset.dlock) { sfx.tap(); return O.goGrow('dan'); } // まだ ひらいて いない だん：「まだ ひらいて いない」だけ（TCG・せいちょうには ふれない）
    if (b.dataset.klock) { sfx.tap(); pop('<span>「かけざん」の たんげんが ひらくと えらべるよ</span>', 'mini', 1800); return; } // 第54弾：かけざん ひゃくますの かぎ
    if (b.dataset.udan) { Object.assign(x.u, { dan: +b.dataset.udan, up: 0, dn: 0 }); x.ser = 'U'; O.save(); sfx.tap(); return start(HYU); } // 第56弾
    if (b.dataset.ta) { sfx.tap(); return taStart(b.dataset.ta === 'sub' ? 'sub' : 'add', false); } // 第55弾
    if (b.dataset.kdan && kOpen()) { Object.assign(x.k, { dan: +b.dataset.kdan, up: 0, dn: 0 }); x.ser = 'K'; O.save(); sfx.tap(); return start(HYK); }
    if (b.dataset.dan && +b.dataset.dan <= cap) { Object.assign(x, { dan: +b.dataset.dan, up: 0, dn: 0 }); if (u === 'hyaku') x.ser = 'H'; O.save(); sfx.tap(); return start(u); }
  };
}
// 第54弾：ひゃくますの だんを えらぶ 画面の 下に「かけざん ひゃくます（K1〜K5）」。かけざんの たんげんが ひらいて いない ときは かぎ（どこで ひらくかの あんない）
function kPickHTML(x, kser) {
  const open = kOpen(), k = x.k;
  return `<h3 class="lq-ksec" id="lq-ksec">かけざんの ひゃくます（K1〜K5）</h3>
    ${open ? '' : '<p class="lq-klock" id="lq-klock">🔒 「かけざん」の たんげんが ひらくと えらべるよ</p>'}
    <ol class="lq-kdans">${DAN[HYK].map(([n, ex], i) => (open
      ? `<li><button type="button" class="lq-dan ${kser && i + 1 === k.dan ? 'on' : ''}" data-kdan="${i + 1}"><b>K${i + 1}</b><span>${esc(n)}</span><small>れい ${esc(ex)}${k.bt?.[i + 1] ? `・ベスト ${fmtT(k.bt[i + 1])}` : ''}</small></button></li>`
      : `<li><button type="button" class="lq-dan lock" data-klock="${i + 1}" aria-disabled="true"><b>🔒 K${i + 1}</b><span>${esc(n)}</span><small>かけざんが ひらくと えらべる</small></button></li>`)).join('')}</ol>`;
}
// 第56弾：「さかさま・あなうめ（U1〜U5）」。はじめから えらべる
function uPickHTML(x, user) {
  const u = x.u;
  return `<h3 class="lq-ksec" id="lq-usec">さかさま・あなうめ（U1〜U5）</h3>
    <p class="pb-guide">マスの こたえから じくの かずを あてるよ。</p>
    <ol class="lq-kdans lq-udans">${DAN[HYU].map(([n, ex], i) => `<li><button type="button" class="lq-dan ${user && i + 1 === u.dan ? 'on' : ''}" data-udan="${i + 1}"><b>U${i + 1}</b><span>${esc(n)}</span><small>れい ${esc(ex)}${u.bt?.[i + 1] ? `・ベスト ${fmtT(u.bt[i + 1])}` : ''}</small></button></li>`).join('')}</ol>`;
}
// 第55弾：「れんぞくタイムアタック」（3ぷん）。たしざん・ひきざんを えらんで はじめる。えんざんごとの ベスト
const TA_OPS = [['add', 'たしざん', '1〜9 ＋ 1〜9（くりあがり あり）', '8＋5'], ['sub', 'ひきざん', '10〜18 − 1〜9（こたえは マイナスに ならない）', '13−6']];
function taPickHTML(x) {
  return `<h3 class="lq-ksec" id="lq-tsec">れんぞくタイムアタック（${TA_MS / 60000}ぷん）</h3>
    <p class="pb-guide">5×5 の ひゃくますを ${TA_MS / 60000}ぷんで つぎつぎ。さいしょの 入力で せいかいした マスの かずで きそうよ。</p>
    <ol class="lq-kdans lq-tdans">${TA_OPS.map(([k, n, sub, ex]) => `<li><button type="button" class="lq-dan" data-ta="${k}"><b>${n}</b><span>${esc(sub)}</span><small>れい ${esc(ex)}${x.ta?.[k] ? `・ベスト ${x.ta[k].s}マス` : ''}</small></button></li>`).join('')}</ol>`;
}
// いま すすめる いちばん 上の だん（せいちょうで ひらく さかいめ。第22弾）
const capOf = (u) => (DAN[u] ? Math.min(DAN_MAX[u], O.danCap ? O.danCap(u) : DAN_MAX[u]) : 0);
function start(mode) {
  st = { mode, qSeen: 0, okSeen: 0, combo: L().combo, hell: false, prev: null, dan: DAN[mode] ? uSt(mode).dan : 0, cap: capOf(mode), ...(XR != null ? { xr: XR } : {}) }; sfAsked = false;
  next(); render();
}
// つぎの もんだい。3つの かずが はじめて まざる ように なったら ごほうび
function next() {
  Q = newQ(st); lockUntil = 0;
  // 出しかた：式の もんだいは えんしゅつが おわるまで 入力を うけない（spin）。文しょう題は 文が 1文ずつ あらわれる（intro）
  Q.spin = !Q.word && !Q.ord && !Q.cross && !Q.hyaku && !Q.flash && !Q.nanpure; Q.intro = Q.word || Q.ord; Q.spinning = false; // なんばんめ（第60弾）は 文しょう題と おなじく 1文ずつ // ひゃくます（第49弾）も すぐ // けいさんクロス（第44弾）は すぐ 入力できる
  // だんの もんだいの 見せかた：reel（2つの かず・2けたまで）／tin（3つ いじょうの かず：左から 1つずつ）／hin（あなうめ・3けた・はんいの そと：式が とびだす）
  if (Q.dan && !Q.ord && !Q.cross && !Q.hyaku && !Q.flash && !Q.nanpure) Q.pm = Q.terms.length >= 3 && !Q.tier ? 'tin' : Q.terms.length === 2 && Q.blank < 0 && !Q.tier && Math.max(Q.a, Q.b) < 100 ? 'reel' : 'hin';
  if (!Q.word && !Q.ord && !Q.hyaku && !Q.flash && !Q.nanpure) { Q.pres = FP || pick(PRES.filter((x) => x !== lastPres)); lastPres = Q.pres; }
  const u = uReal(st.mode);
  if (Q.open3 && !u.tri) { u.tri = 1; gp(LEARN_GP.tri, `${UNIT_NAME[st.mode]}で 3つの かずの もんだいが 出る ように なった`); }
}

// ---- もんだいの 画面 ----
const os = (o) => `<span class="lq-op ${o === '-' ? 'mi' : o === '×' ? 'mu' : ''}">${opCh(o)}</span>`;
const ansBox = () => `<span class="lq-ans ${Q.done ? 'ok' : ''}" id="lq-ans">${Q.input || '？'}</span>`;
// だんの もんだい（reel いがい）：□は どこにでも 出る。3つ いじょうの かずも 1ぎょうで
function danEq() {
  const is = '<span class="lq-is">＝</span>', parts = [];
  Q.terms.forEach((t, i) => { parts.push(i === Q.blank ? ansBox() : `<span class="lq-n">${t}</span>`); if (Q.ops[i]) parts.push(os(Q.ops[i])); });
  const all = [...parts, is, Q.blank < 0 ? ansBox() : `<span class="lq-n">${Q.r}</span>`];
  const d3 = Math.max(...Q.terms, Q.r) >= 100, cls = Q.terms.length >= 3 ? `t3${d3 ? ' d3' : ''}${Q.terms.length >= 4 ? ' t4' : ''}${Q.terms.length >= 5 ? ' t5' : ''}` : `tq d${d3 ? 3 : 2}`;
  if (Q.pm === 'tin') return `<div class="lq-eq ${cls} dq-n" id="lq-eq">${all.map((x, i) => `<span${Q.spin ? ` class="tin3" style="animation-delay:${i * 150}ms"` : ''}>${x}</span>`).join('')}</div>`;
  return `<div class="lq-eq ${cls} dq-n ${Q.spin ? 'hin' : ''}" id="lq-eq">${all.join('')}</div>`;
}
function eqHTML(small) {
  if (Q.dan && Q.pm !== 'reel' && !small) return danEq();
  const unit = small ? `<span class="lq-u">${cnt(Q.ans, Q.u).slice(String(Q.ans).length)}</span>` : '';
  const is = '<span class="lq-is">＝</span>';
  if (Q.tri) { // 3つの かず：式 ぜんたいを 1ぎょうで。出る ときは 左から 1つずつ
    const parts = [Q.a, os(Q.o1), Q.b, os(Q.o2), Q.c];
    if (small) return `<div class="lq-eq t3 s" id="lq-eq">${parts.join('')}${is}${ansBox()}${unit}</div>`;
    return `<div class="lq-eq t3" id="lq-eq">${parts.map((x, i) => `<span${Q.spin ? ` class="tin3" style="animation-delay:${i * 170}ms"` : ''}>${x}</span>`).join('')}${is}${ansBox()}</div>`;
  }
  if (Q.tier && !small) return `<div class="lq-eq tq d${String(Q.a).length} ${Q.spin ? 'hin' : ''}" id="lq-eq">${Q.a}${os(Q.op)}${Q.b}${is}${ansBox()}</div>`;
  if (small) return `<div class="lq-eq s" id="lq-eq">${Q.a}${os(Q.op)}${Q.b}${is}${ansBox()}${unit}</div>`;
  // 2つの かず：3つの ます（#lq-r0 かず・#lq-r1 ＋−・#lq-r2 かず）。スロットは リール、ほかは ガチャだま・カード・サイコロ
  const sp = Q.spin ? ' spin' : '', slot = Q.pres === 'slot', kind = slot ? 'slotq' : `pq ${{ gacha: 'gq', card: 'cq', dice: 'dq' }[Q.pres]}`;
  return `<div class="lq-eq ${kind}" id="lq-eq"><span class="lq-reel w${sp}" id="lq-r0"><span>${Q.a}</span></span><span class="lq-reel${!slot || Q.mode === 'mix' ? sp : ''}" id="lq-r1">${os(Q.op)}</span><span class="lq-reel${sp}" id="lq-r2"><span>${Q.b}</span></span>${is}${ansBox()}</div>`;
}
// ---- もんだいの 出しかた（けいさんオリパの えんしゅつ。きまりと 数は かえない：見せかた だけ）----
const alive = (q) => Q === q && !!document.getElementById('lq-board');
const el = (id) => document.getElementById(id);
// スロット：左から じゅんに リールが とまる。3つめは すこし 長く まわる（1コマ 70ms・やく 1.5びょう）
function spinQ(q) {
  let tick = 0; const stop = [7, 12, 21], zc = q.op === '+' && q.a >= 6 && q.a < 10; // zc：ゾロめに なるかも
  const iv = setInterval(() => {
    if (!alive(q)) return clearInterval(iv);
    tick++;
    [0, 1, 2].forEach((i) => {
      const e = el(`lq-r${i}`), f = e.firstChild;
      if (tick === stop[i]) {
        if (i === 1) { f.textContent = opCh(q.op); f.className = `lq-op ${q.op === '-' ? 'mi' : q.op === '×' ? 'mu' : ''}`; } else f.textContent = i ? q.b : q.a;
        e.classList.remove('spin', 'slow'); e.classList.add('hit'); beep(170, 0.12, 0, 'square', 0.1);
      } else if (e.classList.contains('spin')) {
        if (i === 1) { const pl = tick % 2; f.textContent = pl ? '＋' : '−'; f.className = `lq-op ${pl ? '' : 'mi'}`; }
        else if (tick <= 17 || tick % 2) f.textContent = fake(q, i);
      }
    });
    if (tick === 18) { el('lq-r2').classList.add('slow'); if (zc) el('lq-eq').classList.add('zg'); } // ため。ゾロめの かのうせいが あれば 金色
    if (tick % 2) beep(tick > 17 ? 700 + tick * 20 : 500 + (tick % 3) * 90, 0.03, 0, 'triangle', 0.03);
    if (tick >= stop[2]) { clearInterval(iv); el('lq-eq').classList.remove('zg'); finish(q); }
  }, 70);
}
// ガチャだま・カードめくり・サイコロ：3つの ますが きまった じゅんに ひらく（1コマ 70ms・やく 1.2びょう）
// まわって いる あいだの かず：ほんものと おなじ けたの でたらめな かず
const fake = (q, i) => { const n = i ? q.b : q.a; return n >= 10 ? rnd(10, 99) : q.op === '-' && !i && !q.dan ? rnd(11, 18) : rnd(1, 9); };
const REV = { gacha: [9, 13, 17], card: [7, 11, 16], dice: [8, 11, 17] };
function presentQ(q) {
  if (q.pres === 'slot') return spinQ(q);
  let tick = 0; const rev = REV[q.pres], zc = q.op === '+' && q.a >= 6 && q.a < 10, kind = q.pres;
  const iv = setInterval(() => {
    if (!alive(q)) return clearInterval(iv);
    tick++;
    [0, 1, 2].forEach((i) => {
      const e = el(`lq-r${i}`), f = e.firstChild;
      if (kind === 'card' && tick === rev[i] - 2) { e.classList.add('turn'); sfx.flip(); }
      if (tick === rev[i]) {
        if (i !== 1) f.textContent = i ? q.b : q.a;
        e.classList.remove('spin', 'turn'); e.classList.add('hit');
        if (kind === 'gacha') { beep(880, 0.07, 0, 'square', 0.07); beep(1319, 0.12, 0.06, 'square', 0.06); }
        else if (kind === 'dice' && i === 1) beep(660, 0.1, 0, 'triangle', 0.08);
        else beep(170, 0.12, 0, 'square', 0.1);
        if (i === 0 && zc) el('lq-eq').classList.add('zg'); // ゾロめに なるかも：さいしょの かずを 金色に
      } else if (kind === 'dice' && i !== 1 && e.classList.contains('spin') && tick % 2) {
        f.textContent = fake(q, i); // ころがって いる あいだ 目が かわる
      }
    });
    if (kind === 'gacha' && (tick === 2 || tick === 4 || tick === 6)) beep(150, 0.1, 0, 'triangle', 0.09); // カプセルが おちる 音
    if (kind === 'dice' && tick % 2) beep(380 + (tick % 3) * 70, 0.03, 0, 'triangle', 0.03);
    if (tick >= rev[2]) { clearInterval(iv); setTimeout(() => { if (alive(q)) { el('lq-eq').classList.remove('zg'); finish(q); } }, 70); }
  }, 70);
}
// 出しおわり：入力できる。ラッキーなら ここで しらせる（ひかり・音・かみふぶき ＋ しるし）
function finish(q) {
  q.spin = false;
  if (q.lucky) { flash(0.6); sfx.rare(); confetti(30); render(); }
}
// 3つの かず：数と きごうが 左から 1つずつ 出る（やく 1.15びょう）
function triIn(q) {
  for (let i = 0; i < 5; i++) beep(i % 2 ? 660 : 440 + i * 60, 0.08, i * 0.17, 'triangle', 0.07);
  setTimeout(() => { if (!alive(q)) return; for (const e of [...document.querySelectorAll('.tin3')]) e.classList.remove('tin3'); finish(q); }, 1150);
}
// はんいの そとの もんだい：式が とびだして くる（0.55びょう）
function hellIn(q) {
  beep(196, 0.12, 0, 'triangle', 0.08); beep(294, 0.18, 0.1, 'triangle', 0.08);
  setTimeout(() => { if (alive(q)) finish(q); }, 550);
}
function hintHTML() {
  if (Q.tri) return `ひだりから じゅんに けいさんしよう。<br><b>${Q.a}</b>${opCh(Q.o1)}<b>${Q.b}</b>＝<b>${Q.mid}</b>。　<b>${Q.mid}</b>${opCh(Q.o2)}<b>${Q.c}</b>で …？`;
  const a = Q.a, b = Q.b;
  if (Q.op === '+') { const n = 10 - a; return `<b>${a}</b>は あと <b>${n}</b>で 10。　<b>${b}</b>を <b>${n}</b>と <b>${b - n}</b>に わけよう。<br>10と <b>${b - n}</b>で …？`; }
  return `<b>${a}</b>を 10と <b>${a - 10}</b>に わけよう。　10−${b}＝<b>${10 - b}</b>。<br><b>${10 - b}</b>と <b>${a - 10}</b>で …？`;
}
function tierHint() {
  if (Q.op === '×') return `<b>${Q.a}</b>×<b>${Q.b}</b> は 「<b>${Q.a}</b>が <b>${Q.b}</b>こ」の こと。<br><span class="lq-sm">${Array(Q.b + 1).join(`＋${Q.a}`).slice(1)}</span>`;
  return `いちの くらいから じゅんに けいさんしよう。<br>${Q.op === '+' ? 'くりあがった <b>1</b>を たすのを わすれずに！' : 'ひけない ときは となりの くらいから <b>10</b> かりよう！'}`;
}
// だんの もんだいの ヒント
function danHint() {
  const t = Q.terms, o = Q.ops, a = t[0], b = t[1], r = Q.r;
  if (Q.blank >= 0 && t.length === 2) {
    const L0 = Q.blank === 0;
    if (o[0] === '+') return L0 ? `□＋<b>${b}</b>＝<b>${r}</b> の □は、<b>${r}</b>−<b>${b}</b>で もとめよう。` : `<b>${a}</b>＋□＝<b>${r}</b> の □は、<b>${r}</b>−<b>${a}</b>で もとめよう。`;
    if (o[0] === '-') return L0 ? `□−<b>${b}</b>＝<b>${r}</b> の □は、<b>${r}</b>＋<b>${b}</b>で もとめよう。` : `<b>${a}</b>−□＝<b>${r}</b> の □は、<b>${a}</b>−<b>${r}</b>で もとめよう。`;
    return `<b>${L0 ? b : a}</b>の だんで <b>${r}</b>に なる かずを さがそう。`;
  }
  if (Q.blank >= 0) return 'わかって いる ところを さきに けいさん しよう。<br>こたえから もどって かんがえると □が みつかるよ。';
  if (t.length >= 3 && o.every((x) => x === '+') && t.every((x) => x === a)) return `<b>${a}</b>を じゅんに たして いこう。<br>${t.map((_, i) => a * (i + 1)).slice(0, 2).join(' → ')} → …`;
  if (t.length >= 3) return `${o[0] === '×' ? 'かけざんを さきに けいさん しよう。' : 'ひだりから じゅんに けいさんしよう。'}<br><b>${a}</b>${opCh(o[0])}<b>${b}</b>＝<b>${Q.mids[0]}</b>。　<b>${Q.mids[0]}</b>${opCh(o[1])}<b>${t[2]}</b>で …？`;
  if (o[0] === '×') return tierHint();
  if (o[0] === '+' ? a < 10 && b < 10 && a + b >= 10 : a >= 11 && a <= 18 && b < 10 && a - b < 10) return hintHTML(); // 10の まとまりを つくる ヒント
  const c = o[0] === '+' ? carries(a, b) : borrows(a, b);
  return `いちの くらいから じゅんに けいさんしよう。<br>${!c ? 'いちの くらい どうし、じゅうの くらい どうしを けいさん しよう。' : o[0] === '+' ? 'くりあがった <b>1</b>を たすのを わすれずに！' : 'ひけない ときは となりの くらいから <b>10</b> かりよう！'}`;
}
// ② しきを つくる：[かず][きごう][かず]（3つの かずは [かず][きごう][かず][きごう][かず]）。うまった ますを タップすると けせる
function buildHTML() {
  const cells = Q.build.map((x, i) => (i % 2
    ? `<button type="button" class="lq-bslot op ${x ? 'on' : ''}" data-bslot="${i}">${x ? opCh(x) : '？'}</button>`
    : `<button type="button" class="lq-bslot n ${x ? 'on' : ''}" data-bslot="${i}">${x ? x.v : '□'}</button>`)).join('');
  return `<div class="lq-build" id="lq-build">${cells}<span class="lq-is">＝</span><span class="lq-ans q">？</span></div>${Q.bbad >= 2 ? `<p class="lq-hint" id="lq-hint">${Q.none ? 'ぶんを よく よもう。こたえを だすのに ひつような かずは ぜんぶ かいて ある？' : `つかう かずは ${Q.sol.terms.map((x) => `<b>${x}</b>`).join('・')}。どれと どれを どう する？`}</p>` : ''}`;
}
function buildTap(d) {
  if (d.tok != null) { // かずを 入れる（つかった かずは もう つかえない）
    const ti = +d.tok, t = Q.toks[ti]; if (t.n == null || Q.build.some((x, i) => !(i % 2) && x && x.ti === ti)) return;
    const k = Q.build.findIndex((x, i) => !(i % 2) && !x); if (k < 0) return;
    Q.build[k] = { v: t.n, ti }; sfx.tap(); return render();
  }
  if (d.bop) { const k = Q.build.findIndex((x, i) => i % 2 && !x); if (k < 0) return; Q.build[k] = d.bop; sfx.tap(); return render(); }
  if (d.bslot != null) { Q.build[+d.bslot] = null; sfx.tap(); return render(); }
  if (d.breset) { Q.build = Q.build.map(() => null); sfx.tap(); return render(); }
  // 第45弾「わからない」：とけない もんだい（tokenai）なら せいかい（③ けいさん なしで クリア）。ふつうの もんだいでは まちがい
  if (d.unk) {
    if (Q.none) { Q.step = 2; return win(); }
    Q.bad++; Q.bbad = (Q.bbad || 0) + 1; st.combo = 0; danNg(); keep(); render(); return oops();
  }
  if (d.bok) {
    if (!Q.build.every((x) => x)) return;
    const terms = Q.build.filter((x, i) => !(i % 2)).map((x) => x.v), ops = Q.build.filter((x, i) => i % 2);
    if (exprOk(terms, ops, Q.sol)) { // こどもの しきで ③ けいさん（たしざんの いれかえも そのまま）
      const e = evalTerms(terms, ops);
      Object.assign(Q, { terms, ops, mids: e.mids, a: terms[0], b: terms[1], c: terms[2], op: ops[0], o1: ops[0], o2: ops[1], mid: e.mids[0], step: Q.ord ? 3 : 2 }); // なんばんめ（第60弾）は ④ けいさん
      sfx.uncommon(); render(); return gainSmall('しきが できた！');
    }
    Q.bad++; Q.bbad = (Q.bbad || 0) + 1; st.combo = 0; danNg(); keep(); render(); return oops();
  }
}
// ② の「わからない」ボタン（いつも 出す）
const unkHTML = () => '<button type="button" class="btn lq-unk" data-unk="1">わからない</button>';
const padHTML = (x = false) => `<div class="lq-pad">${[7, 8, 9, 4, 5, 6, 1, 2, 3, 0].map((n) => `<button type="button" class="lq-key" data-key="${n}">${n}</button>`).join('')}<button type="button" class="lq-key del" data-del="1">けす</button>${x ? '<button type="button" class="lq-key go" data-xchk="1">こたえあわせ</button>' : '<button type="button" class="lq-key go" data-ent="1">こたえる</button>'}</div>`;
// ---- 第44弾：けいさんクロス（7×7 の ます。空きマスを タップして えらび、数字の ボタンで 入れる。「こたえあわせ」で 4つ まとめて はんてい）----
// ならび：よこ1（2ぎょうめ）A op a ＝ b ／ たて1（5れつめ）C op b ＝ c ／ たて2（3れつめ）a op D ＝ E ／ よこ2（5ぎょうめ）D op c ＝ d。まんなか（4ぎょう 4れつ）は 黒マス
const XK = ['a', 'b', 'c', 'd'];
function crossHTML() {
  const x = Q.cross, o = x.ops;
  const cells = [[0, 4, 'n', x.C], [1, 4, 'op', o[1]], [2, 0, 'n', x.A], [2, 1, 'op', o[0]], [2, 2, 'x', 'a'], [2, 3, 'eq'], [2, 4, 'x', 'b'],
    [3, 2, 'op', o[2]], [3, 3, 'blk'], [3, 4, 'eq'], [4, 2, 'n', x.D], [4, 3, 'op', o[3]], [4, 4, 'x', 'c'], [4, 5, 'eq'], [4, 6, 'x', 'd'], [5, 2, 'eq'], [6, 2, 'n', x.E]];
  const at = (r, c) => `style="grid-row:${r + 1};grid-column:${c + 1}"`;
  return `<div class="lx-grid ${Q.done ? 'done' : ''}" id="lx-grid" aria-label="けいさんクロス">${cells.map(([r, c, k, v]) => {
    if (k === 'x') {
      const st0 = Q.fix[v] ? 'ok' : Q.ng[v] ? 'ng' : Q.sel === v ? 'sel' : '';
      return `<button type="button" class="lx-c lx-x ${st0}" data-xcell="${v}" ${at(r, c)} aria-label="あきマス${Q.fix[v] ? '（せいかい）' : Q.ng[v] ? '（ちがう）' : ''}">${esc(Q.inp[v]) || ''}</button>`;
    }
    if (k === 'n') return `<span class="lx-c lx-n" ${at(r, c)}>${v}</span>`;
    if (k === 'op') return `<span class="lx-c lx-op" ${at(r, c)}>${os(v)}</span>`;
    if (k === 'eq') return `<span class="lx-c lx-eq" ${at(r, c)}>＝</span>`;
    return `<span class="lx-c lx-blk" ${at(r, c)} aria-hidden="true"></span>`;
  }).join('')}</div>`;
}
// ヒント：わかって いる かずが 2つ ある 式（たて2）から とく。そこで わかった かずが つぎの 式に つながる
function crossHint() {
  const x = Q.cross;
  return `まず <b>□ ${opCh(x.ops[2])} ${x.D} ＝ ${x.E}</b>（たての 左の 式）から とこう。<br><span class="lq-sm">わかった かずが つぎの 式に つながるよ。</span>`;
}
function crossTap(d) {
  if (Q.done) return;
  if (d.xcell) { if (Q.fix[d.xcell]) return; Q.sel = d.xcell; sfx.tap(); return render(); }
  const k = Q.sel; if (!k || Q.fix[k]) return;
  if (d.key != null) { if (Q.inp[k].length < 2) Q.inp[k] = String(+(Q.inp[k] + d.key)); Q.ng[k] = false; sfx.tap(); return render(); }
  if (d.del) { Q.inp[k] = ''; Q.ng[k] = false; sfx.tap(); return render(); }
}
// こたえあわせ：4つ まとめて。あって いる ますは こてい・ちがう ますは 赤（なおせる）。ぜんぶ あえば 1もん せいかい
function crossCheck() {
  if (busy || Q.done) return;
  const open = XK.filter((k) => !Q.fix[k]);
  if (open.some((k) => Q.inp[k] === '')) { pop('<span>あいて いる ますが あるよ</span>', 'mini', 1000); Q.sel = open.find((k) => Q.inp[k] === ''); return render(); }
  const bad = open.filter((k) => +Q.inp[k] !== Q.cross[k]);
  for (const k of open) { if (bad.includes(k)) Q.ng[k] = true; else Q.fix[k] = true; }
  if (!bad.length) return win();
  Q.sel = bad[0]; Q.miss++; st.combo = 0; danNg(); keep(); render(); oops();
}
function render() {
  if (Q.hyaku && st.mode === HYT) return taRender(); // 第55弾
  if (Q.hyaku) return hyRender(); // 第49弾
  if (Q.flash) return flRender(); // 第50弾
  if (Q.nanpure) return npRender(); // 第51弾
  memoFor(Q); // つぎの もんだいでは メモは まっさら
  const c = st.combo, sf = st.hell, m = mult(Q, c);
  const cb = c >= 2 ? `<span class="lq-combo ${c >= 10 ? 'c10' : c >= 5 ? 'c5' : ''}" id="lq-combo">${c >= 5 && !Q.tier ? `フィーバー×${c >= 10 ? 3 : 2}　` : ''}${c}れんぞく！</span>` : '<span class="lq-combo" id="lq-combo"></span>';
  let h = `<main class="zukan construct pb lq pop ${sf || Q.tier ? 'hell' : ''} ${c >= 10 ? 'fv10' : c >= 5 ? 'fv' : ''} ${Q.ord ? `od od${Q.step}` : ''}" data-unit="${st.mode}">
    <div class="lq-top"><button type="button" class="btn ghost nav-back" data-menu="1">◀ もどる</button><h2>${sf ? 'スーパーフィーバー！' : UNIT_NAME[st.mode]}${st.dan ? ` <i class="lq-dan-chip" id="lq-dan">${st.dan}だん</i>` : ''}</h2><span class="lq-coin">コイン <b id="lq-coin">${S().pts}</b></span></div>
    <div class="lq-bar">${cb}${evChipHTML(st.mode)}${danBar()}${sf ? '<button type="button" class="btn" data-unhell="1">ふつうに もどる</button>' : ''}</div>
    <div class="lq-board ${Q.cross ? 'lx' : ''} ${c >= 10 ? 'c10' : c >= 5 ? 'c5' : c >= 2 ? `c${c}` : ''} ${Q.tier ? `tier t${Q.tier}` : Q.lucky && !Q.spin ? 'lucky' : ''}" id="lq-board">`;
  if (Q.tier) h += `<p class="lq-tag t${Q.jump === 3 ? 2 : 1}" id="lq-tag">スーパー：${Q.dan}だんの もんだい　コイン ${m}ばい</p>`;
  else if (Q.lucky && !Q.spin) h += `<p class="lq-tag">★ ${Q.zoro ? 'ゾロめ ボーナス' : 'ラッキーもんだい'}！ コイン 3ばい ★</p>`;
  let side, after = ''; // after：なんばんめ（第60弾）の ② の パレット（画面の 下）
  if (Q.ord) ({ h, side, after } = ordHTML(h));
  else if (!Q.word) {
    h += (Q.cross ? crossHTML() : eqHTML()) + (Q.miss ? `<div class="lq-hint" id="lq-hint">${Q.cross ? crossHint() : Q.dan ? danHint() : Q.tier ? tierHint() : hintHTML()}</div>` : '') + ((Q.tier || Q.dan) && Q.miss >= 2 ? '<button type="button" class="btn lq-skip" data-skip="1">パスして つぎの もんだいへ</button>' : '');
    side = memoBtn() + padHTML(!!Q.cross);
  } else {
    const s = Q.step;
    h += `<div class="lq-steps"><span class="${s === 0 ? 'on' : 'done'}">① ことばを みつける</span><span class="${s === 1 ? 'on' : s > 1 ? 'done' : ''}">② しきを つくる</span><span class="${s === 2 ? 'on' : ''}">③ ${Q.none && s === 2 ? 'わからない！' : 'けいさん'}</span></div>`;
    let sn = 0; // はじめ だけ、ばめん → とい の じゅんに 1文ずつ あらわれる
    const used = new Set(Q.build.filter((x, i) => !(i % 2) && x).map((x) => x.ti)), need = s === 1 && Q.bbad >= 2 ? Q.sol.terms : null;
    h += `<div class="lq-story ${s === 0 ? 'pick' : s === 1 ? 'nums' : ''}" id="lq-story">${Q.toks.map((t, i) => {
      const dl = Q.intro ? ` style="animation-delay:${sn * 350}ms"` : '';
      if (/。$/.test(t.t)) sn++;
      const num = s === 1 && t.n != null; // ② しきを つくる：かずの ことばを タップ
      const cls = `lq-tok${Q.intro ? ' tin' : ''}${t.k && s > 0 ? ' found' : ''}${t.k && s === 0 && Q.bad >= 2 ? ' pulse' : ''}${num ? ' num' : ''}${num && used.has(i) ? ' used' : ''}${num && need && need.includes(t.n) && !used.has(i) ? ' pulse' : ''}`;
      return `<button type="button" class="${cls}" data-tok="${i}"${dl}>${t.k ? `<span class="kw">${t.k}</span>` : ''}${t.t}</button>`;
    }).join(' ')}</div>`;
    if (Q.intro) { Q.intro = false; for (let k = 0; k < sn; k++) beep(520 + k * 130, 0.09, k * 0.35, 'triangle', 0.06); }
    if (s === 1) h += buildHTML();
    if (s === 2 && Q.none) h += `<p class="lq-note unk" id="lq-unk">そう！ ${Q.why}ね。<br>この もんだいは こたえが <b>わからない</b>！</p>`;
    else if (s === 2) h += `<p class="lq-note">しきが できたね！ けいさん しよう。</p>${eqHTML(true)}${Q.miss ? `<div class="lq-hint" id="lq-hint">${danHint()}</div>` : ''}`;
    if (s === 0) side = '<p class="lq-guide">どんな おはなしかが わかる<br>「だいじな ことば」を おそう！</p>';
    else if (s === 1) side = `<p class="lq-guide">ぶんの 中の <b>かず</b>を タップして<br>とくための <b>しき</b>を つくろう！${Q.extra.length ? '<br><small>つかわない かずも あるよ</small>' : ''}</p>
      <div class="lq-ops">${Q.opsAvail.map((o) => `<button type="button" class="lq-opb ${o === '+' ? 'add' : o === '-' ? 'sub' : 'mul'}" data-bop="${o}"><span>${opCh(o)}</span>${o === '+' ? 'たす' : o === '-' ? 'ひく' : 'かける'}</button>`).join('')}</div>
      <div class="lq-bact"><button type="button" class="btn ghost" data-breset="1">やりなおす</button>${unkHTML()}<button type="button" class="btn primary" data-bok="1" ${Q.build.every((x) => x) ? '' : 'disabled'}>できた！</button></div>`;
    else if (Q.none) side = ''; // とけない もんだいを みぬいた（③ は ない）
    else side = memoBtn() + padHTML(); // ③ けいさん
  }
  const flames = sf || Q.tier ? `<div class="lq-flames" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="animation-delay:-${(i * 137) % 500}ms"></i>`).join('')}</div>` : '';
  const memo = memoOpen() && side.includes('data-memo='); // メモは 数字の ボタンが ある 画面だけ
  app().innerHTML = `${h}</div>${memo ? memoHTML() : ''}<div class="lq-side">${side}</div>${after}${flames}</main>`;
  if (memo) app().querySelector('main').classList.add('memo-on');
  if (Q.ord && Q.step === 1) app().querySelector('main').addEventListener('pointerdown', odDown); // 第60弾：ずの チップを ドラッグ
  memoMount(app());
  app().onclick = click;
  if (Q.spin && !Q.spinning) { Q.spinning = true; if (Q.tier || Q.pm === 'hin') hellIn(Q); else if (Q.tri || Q.pm === 'tin') triIn(Q); else presentQ(Q); }
}
const setAns = () => { const e = document.getElementById('lq-ans'); if (e) e.textContent = Q.input || '？'; };
function click(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  if ((d.memo || d.memox || d.memoclr) && memoClick(d, app().querySelector('main.lq'))) return sfx.tap(); // メモは いつでも（えんしゅつの とちゅうでも）
  if (busy) return;
  if (d.menu) { sfx.tap(); return learnMenu(); }
  if (Date.now() < lockUntil) return;
  if (Q.hyaku) return hyTap(d); // 第49弾
  if (Q.flash) return flTap(d); // 第50弾
  if (Q.nanpure) return npTap(d); // 第51弾
  if (Q.cross && (d.xcell || d.key != null || d.del)) return crossTap(d);
  if (d.xchk) return crossCheck();
  if (d.key != null) { if (Q.done || Q.spin) return; if (Q.input.length < (Q.tier || Q.dan ? 3 : 2)) Q.input = String(+(Q.input + d.key)); sfx.tap(); return setAns(); }
  if (d.del) { if (Q.spin) return; Q.input = ''; sfx.tap(); return setAns(); }
  if (d.ent) return answer();
  if (d.unhell) { st.hell = false; sfAsked = true; sfx.tap(); next(); return render(); } // じぶんで やめる：この フィーバーの あいだは もう きかない
  if (d.skip) { st.combo = 0; danNg(); keep(); sfx.tap(); next(); return render(); } // パス：れんぞくは きれる
  if (Q.ord) return ordTap(d, b); // 第60弾：なんばんめ
  if (Q.word && Q.step === 1) return buildTap(d);
  if (d.tok != null) {
    if (!Q.word || Q.step !== 0) return;
    if (Q.toks[+d.tok].k) { Q.step = 1; Q.build = Array((Q.none ? 2 : Q.sol.terms.length) * 2 - 1).fill(null); /* とけない もんだいも ふつうと おなじ 2つの ます */ sfx.uncommon(); render(); return gainSmall('みつけた！'); }
    Q.bad++; st.combo = 0; danNg(); keep();
    if (Q.bad === 2) render(); else { b.classList.add('ng'); setTimeout(() => b.classList.remove('ng'), 400); }
    return oops();
  }
}
// ---- 第49弾：ひゃくます（百ます計算。docs/SANSU_ORIPA.md 49章）----
// マスを タップ → 数字の ボタン（けいさんクロスと おなじ）で 入れる。こたえの けたの かずだけ 入れたら（または「こたえる」で）その場で はんてい
// せいかい：みどりで ロック → つぎの あいた マスへ。まちがい：赤（なおせる。もう いちど 入れなおす）
// コイン（1マス HY_COIN × フィーバーの ばいりつ）・れんぞく せいかい・だんの すすみ（DAN_UP・DAN_DOWN）は「さいしょの 入力で せいかいした マス」だけ。まちがえた マスは なおしても かぞえない
// タイム：グリッドを 出した ときから。だんアップの えんしゅつの あいだは とめる。ぜんぶ うまったら かんそう画面（タイム・さいしょで せいかいした マスの かず）・だんごとの ベストタイムを セーブ
// スーパーフィーバーの さそいは グリッドが おわった あと（「つぎの ひゃくます」を おした とき）だけ
const fmtT = (ms) => { const t = Math.floor(Math.max(0, ms) / 100); return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`; };
let hyTimer = null;
const hyElapsed = () => Math.max(0, (Q.pauseAt || Date.now()) - Q.t0 - Q.paused);
const hyCells = () => (Q.hyaku.kind ? hyTargets(Q.hyaku).length : Q.hyaku.n * Q.hyaku.n); // あてる ものの かず（第56弾：さかさま・あなうめは じく・のこりの マス）
const hyHid = (k) => k[0] === 'r' || k[0] === 'c'; // かくれた じく
// あなうめ：かくれた じくの ぎょう・れつの マスは その じくを あてるまで えらべない
const hyWait = (k) => { const g = Q.hyaku; if (!g.kind || hyHid(k)) return false; const [i, j] = k.split('-').map(Number); return (g.hide.r.includes(i) && !Q.fix[`r${i}`]) || (g.hide.c.includes(j) && !Q.fix[`c${j}`]); };
function hyGridHTML() {
  const g = Q.hyaku, [si, sj] = Q.sel && !hyHid(Q.sel) ? Q.sel.split('-').map(Number) : [-1, -1];
  let h = `<div class="hy-grid n${g.n}" id="hy-grid" style="--n:${g.n + 1}" aria-label="ひゃくます ${g.n}×${g.n}"><span class="hy-c hy-op" aria-label="${g.op === '+' ? 'たしざん' : g.op === '×' ? 'かけざん' : 'ひきざん'}">${os(g.op)}</span>`;
  // 第56弾：かくれた じくは ボタン（？・入力・みどり・赤）。マスを えらんで いる ときは その じくを オレンジ
  const axB = (k, v, side, on) => (!g.hide?.[side === 'top' ? 'c' : 'r'].includes(+k.slice(1)) ? `<span class="hy-c hy-ax hy-${side} ${on ? 'on' : ''}">${v}</span>`
    : `<button type="button" class="hy-c hy-ax hy-${side} hy-q ${Q.fix[k] ? 'ok' : Q.ng[k] ? `ng${Q.sel === k ? ' sel' : ''}` : Q.sel === k ? 'sel' : on ? 'on' : ''}" data-hyc="${k}" aria-label="${side === 'top' ? 'うえ' : 'ひだり'}の かくれた かず${Q.fix[k] ? '（せいかい）' : Q.ng[k] ? '（ちがう）' : ''}">${Q.fix[k] ? v : esc(Q.inp[k] || '？')}</button>`);
  h += g.cols.map((c, j) => axB(`c${j}`, c, 'top', j === sj)).join('');
  for (let i = 0; i < g.n; i++) {
    h += axB(`r${i}`, g.rows[i], 'left', i === si);
    for (let j = 0; j < g.n; j++) {
      const k = `${i}-${j}`;
      if (g.giv?.[k]) { h += `<span class="hy-c hy-x giv" aria-label="${hyAns(g, i, j)}">${hyAns(g, i, j)}</span>`; continue; } // さいしょから 出て いる マス
      const cls = Q.fix[k] ? 'ok' : Q.ng[k] ? `ng${Q.sel === k ? ' sel' : ''}` : Q.sel === k ? 'sel' : hyWait(k) ? 'wait' : '';
      h += `<button type="button" class="hy-c hy-x ${cls}" data-hyc="${k}" aria-label="${g.rows[i]} ${g.op === '+' ? 'たす' : g.op === '×' ? 'かける' : 'ひく'} ${g.cols[j]}${Q.fix[k] ? '（せいかい）' : Q.ng[k] ? '（ちがう）' : ''}">${esc(Q.inp[k] || '')}</button>`;
    }
  }
  return `${h}</div>`;
}
function hyResultHTML() {
  const u = uSt(st.mode), best = u.bt?.[Q.dan] || Q.time;
  return `<div class="hy-res" id="hy-res" role="status"><h3>ぜんぶ できた！</h3>
    <dl><div><dt>タイム</dt><dd id="hy-rtime">${fmtT(Q.time)}</dd></div>
    <div><dt>さいしょで せいかい</dt><dd id="hy-rfirst">${Q.firstOk}<small> / ${hyCells()} ${Q.hyaku.kind ? 'こ' : 'マス'}</small></dd></div>
    <div><dt>${dLab(Q.dan)}の ベスト</dt><dd id="hy-rbest">${fmtT(best)}${Q.rec ? `<em>${Q.best ? 'ベスト こうしん！' : 'はじめての きろく'}</em>` : ''}</dd></div></dl></div>`;
}
function hyRender() {
  const c = st.combo, sf = st.hell;
  if (!Q.t0) Q.t0 = Date.now(); // グリッドを 出した ときから はかる
  const cb = c >= 2 ? `<span class="lq-combo ${c >= 10 ? 'c10' : c >= 5 ? 'c5' : ''}" id="lq-combo">${c >= 5 && !Q.tier ? `×${c >= 10 ? 3 : 2} ` : ''}${c}れんぞく！</span>` : '<span class="lq-combo" id="lq-combo"></span>'; // マスが おおいので みじかく（フィーバーは「×2」・ばんの ひかり・「1マス ○コイン」で わかる）
  let h = `<main class="zukan construct pb lq hy pop ${sf || Q.tier ? 'hell' : ''} ${c >= 10 ? 'fv10' : c >= 5 ? 'fv' : ''} ${Q.done ? 'hy-done' : ''} ${st.mode === HYK || st.mode === HYU ? 'hyk' : ''}" data-unit="hyaku">
    <div class="lq-top"><button type="button" class="btn ghost nav-back" data-menu="1">◀ もどる</button><h2>${sf ? 'スーパーフィーバー！' : UNIT_NAME[st.mode]} <i class="lq-dan-chip" id="lq-dan">${dLab(Q.dan)}</i></h2><span class="lq-coin">コイン <b id="lq-coin">${S().pts}</b></span></div>
    <div class="lq-bar">${cb}${evChipHTML(st.mode)}<span class="hy-time" id="hy-time" aria-label="タイム">⏱ ${fmtT(Q.done ? Q.time : hyElapsed())}</span>${Q.done ? '' : danBar()}${sf && !Q.done ? '<button type="button" class="btn" data-unhell="1">ふつうに もどる</button>' : ''}</div>
    <div class="lq-board hy-board ${Q.tier ? `tier t${Q.tier}` : ''}" id="lq-board">`;
  if (Q.tier) h += `<p class="lq-tag t${Q.jump === 3 ? 2 : 1}" id="lq-tag">スーパー：${dLab(Q.dan)}の ひゃくます　コイン ${mult(Q, c)}ばい</p>`;
  h += Q.done ? hyResultHTML() : hyGridHTML();
  const side = Q.done ? '<div class="hy-act"><button type="button" class="btn primary" data-hynext="1">つぎの ひゃくます</button><button type="button" class="btn" data-menu="1">たんげんを えらぶ</button></div>' : padHTML();
  const flames = sf || Q.tier ? `<div class="lq-flames" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="animation-delay:-${(i * 137) % 500}ms"></i>`).join('')}</div>` : '';
  app().innerHTML = `${h}</div><div class="lq-side">${side}</div>${flames}</main>`;
  app().onclick = click;
  clearInterval(hyTimer);
  if (!Q.done) hyTimer = setInterval(() => { const e = document.getElementById('hy-time'); if (!Q?.hyaku || Q.done || !e) { clearInterval(hyTimer); return; } e.textContent = `⏱ ${fmtT(hyElapsed())}`; }, 200);
}
// つぎの マス：おなじ ぎょうの みぎ → つぎの ぎょう（さいごまで いったら はじめから）。まだ ロック されて いない マス
function hyNextCell(i, j, k0) {
  if (Q.hyaku.kind) { const t = hyTargets(Q.hyaku), p = t.indexOf(k0); for (let s = 1; s <= t.length; s++) { const k = t[(p + s) % t.length]; if (!Q.fix[k] && !hyWait(k)) return k; } return null; } // 第56弾：じく → マスの じゅん（まだ えらべない マスは とばす）
  const n = Q.hyaku.n;
  for (let t = 1; t <= n * n; t++) { const p = (i * n + j + t) % (n * n), k = `${Math.floor(p / n)}-${p % n}`; if (!Q.fix[k]) return k; }
  return null;
}
function hyTap(d) {
  if (d.unhell && st.mode === HYT) { st.hell = false; sfAsked = true; Q.tier = 0; Q.jump = 0; sfx.tap(); return render(); } // 第55弾：じかんは とめない・いまの グリッドの まま
  if (d.unhell) { st.hell = false; sfAsked = true; sfx.tap(); next(); return render(); } // じぶんで やめる（ほかの もんだいと おなじ：つぎの グリッドへ）
  if (Q.done) { if (d.hynext) hyNext(); if (d.tanext) taAgain(); return; }
  if (d.hyc) { if (Q.fix[d.hyc]) return; if (hyWait(d.hyc)) { sfx.tap(); pop('<span>さきに ？の じくの かずを あてよう</span>', 'mini', 1300); return; } Q.sel = d.hyc; sfx.tap(); return render(); }
  const k = Q.sel; if (!k || Q.fix[k]) return;
  if (d.key != null) {
    if (Q.ng[k]) { Q.inp[k] = ''; Q.ng[k] = false; } // 赤い マスを なおす：あたらしく 入れなおす
    if ((Q.inp[k] || '').length >= 2) return;
    Q.inp[k] = String(+((Q.inp[k] || '') + d.key)); sfx.tap();
    if (Q.inp[k].length >= String(hyKeyAns(Q.hyaku, k)).length) return hyJudge(k); // こたえの けたの かずだけ 入れたら すぐ はんてい
    return render();
  }
  if (d.del) { Q.inp[k] = ''; Q.ng[k] = false; sfx.tap(); return render(); }
  if (d.ent && Q.inp[k] && !Q.ng[k]) return hyJudge(k);
}
function hyJudge(k) {
  const [i, j] = hyHid(k) ? [-1, -1] : k.split('-').map(Number);
  if (+Q.inp[k] !== hyKeyAns(Q.hyaku, k)) {
    Q.ng[k] = true; Q.miss++;
    if (!Q.missed[k]) { Q.missed[k] = true; Q.ngd = false; danNg(); } // だん：1マスで 1かい だけ かぞえる
    st.combo = 0; sfAsked = false;
    if (st.mode === HYT && st.hell) { st.hell = false; Q.tier = 0; Q.jump = 0; } // 第55弾：まちがえると スーパーフィーバーは おわり（のこりの じかんは ふつう）
    keep(); render(); oops();
    return;
  }
  Q.fix[k] = true; Q.ng[k] = false;
  if (!Q.missed[k]) { // さいしょの 入力で せいかい：コイン・れんぞく・だん
    Q.firstOk++; st.combo++; danOk();
    const g = evCoin((hyHid(k) ? HY_UCOIN : HY_COIN) * mult(Q, st.combo), evFor(st.mode)); // 第56弾：じくは 4コイン（マス 2つ ぶん）。第57弾：イベントの ばいりつは さいご
    S().pts += g; S().earned = (S().earned || 0) + g; addEarn(S(), g);
    L().units.hyaku.ok++; if (st.ta) st.ta.ok++; reward();
    beep(st.combo >= 5 ? 1046 : 880, 0.07, 0, 'triangle', 0.05);
  } else beep(660, 0.07, 0, 'triangle', 0.04);
  L().combo = st.combo; O.save();
  if (Object.keys(Q.fix).length >= hyCells()) return st.mode === HYT ? taGridDone() : hyDone();
  Q.sel = hyNextCell(i, j, k);
  render();
}
function hyDone() {
  Q.done = true; Q.time = hyElapsed(); Q.sel = null; clearInterval(hyTimer);
  st.okSeen++;
  const u = uSt(st.mode); u.bt = u.bt || {};
  Q.best = u.bt[Q.dan] || 0; Q.rec = !Q.best || Q.time < Q.best;
  if (Q.rec) u.bt[Q.dan] = Math.max(1, Q.time);
  notePackOk(S()); O.save(); // まって いる パック：1グリッドで 1もん ぶん
  sfx.rare(); confetti(70);
  render();
}
// 「つぎの ひゃくます」：だんアップの えんしゅつが おわってから、フィーバー中なら 1回 だけ スーパーフィーバーに さそう
async function hyNext() {
  if (busy) return;
  busy = true;
  if (upWait) await upWait;
  if (st && !st.hell && !sfAsked && st.combo >= SF_COMBO) { sfAsked = true; if (await askHell()) await enterHell(); }
  busy = false;
  if (!st || (st.mode !== 'hyaku' && st.mode !== HYK && st.mode !== HYU)) return;
  next(); render();
}
// ---- 第55弾：れんぞくタイムアタック（docs/SANSU_ORIPA.md 55章）----
// せいげん じかん 3ぷん。5×5 を ぜんぶ うめると すぐ つぎの グリッド。スコアは さいしょの 入力で せいかいした マスの ごうけい。
// 入力・はんてい・コイン（1マス 2 × フィーバー）・れんぞくは ひゃくますと おなじ。だんは ない。スーパーフィーバーの さそいは おわった あと だけ
let taMs = TA_MS, taTimer = null, taRunN = 0; // taMs：テスト用に みじかく できる
const taLeft = () => Math.max(0, st.ta.t0 + st.ta.ms - Date.now());
const TA_SF = 'つぎの タイムアタックで、<b>さいしょの 入力で せいかいした マス</b>の コインが <b>4ばい</b>！<br>まちがえると ふつうに もどるよ。';
function taStart(op, hell) {
  clearInterval(taTimer);
  st = { mode: HYT, qSeen: 0, okSeen: 0, combo: L().combo, hell: !!hell, prev: null, dan: 0, cap: 0, ta: { op, t0: Date.now(), ms: taMs, grids: 0, ok: 0, end: false, n: ++taRunN } }; sfAsked = false;
  Q = taQ(st, op); lockUntil = 0;
  render();
  const run = st.ta;
  taTimer = setInterval(() => {
    if (!st || st.ta !== run || run.end) { clearInterval(taTimer); return; }
    if (!document.getElementById('hy-grid')) { clearInterval(taTimer); run.end = true; return; } // とちゅうで もどった：この かいは おしまい（きろく しない）
    if (taLeft() <= 0) return taEnd();
    const e = document.getElementById('hy-time'); if (e) e.textContent = `⏳ のこり ${fmtT(taLeft())}`;
  }, 100);
}
function taGridDone() {
  st.ta.grids++; st.okSeen++;
  notePackOk(S()); O.save(); // まって いる パック：1グリッドで 1もん ぶん
  sfx.rare(); confetti(30);
  pop(`<span>${st.ta.grids}こめ クリア！</span>`, 'mini', 900);
  Q = taQ(st, st.ta.op); // すぐ つぎの グリッド（じかんは つづく）
  render();
}
function taEnd() {
  clearInterval(taTimer);
  const r = st.ta; r.end = true;
  Q.done = true; Q.sel = null;
  const x = L().units.hyaku; x.ta = x.ta || {};
  const b = x.ta[r.op]; r.best = b ? b.s : -1; r.rec = !b || r.ok > b.s;
  if (r.rec) x.ta[r.op] = { s: r.ok, g: r.grids };
  O.save(); sfx.rare(); confetti(70);
  render();
}
// 「もういちど」：フィーバー中なら 1回 だけ スーパーフィーバーに さそう（ランの あいだは さそわない）
async function taAgain() {
  if (busy) return;
  busy = true;
  if (st && !st.hell && !sfAsked && st.combo >= SF_COMBO) { sfAsked = true; if (await askHell(TA_SF)) await enterHell(); }
  busy = false;
  if (!st || st.mode !== HYT) return;
  taStart(st.ta.op, st.hell);
}
function taResultHTML() {
  const r = st.ta, name = r.op === 'sub' ? 'ひきざん' : 'たしざん', best = r.rec ? r.ok : r.best;
  return `<div class="hy-res ta-res" id="ta-res" role="status"><h3>タイムアップ！</h3>
    <dl><div><dt>できた グリッド</dt><dd id="ta-rgrids">${r.grids}<small> こ</small></dd></div>
    <div><dt>さいしょで せいかい</dt><dd id="ta-rok">${r.ok}<small> マス</small></dd></div>
    <div><dt>${name}の ベスト</dt><dd id="ta-rbest">${best}<small> マス</small>${r.rec ? `<em>${r.best >= 0 ? 'ベスト こうしん！' : 'はじめての きろく'}</em>` : ''}</dd></div></dl></div>`;
}
function taRender() {
  const c = st.combo, sf = st.hell || Q.tier, r = st.ta, m = mult(Q, c + 1);
  const cb = c >= 2 ? `<span class="lq-combo ${c >= 10 ? 'c10' : c >= 5 ? 'c5' : ''}" id="lq-combo">${c >= 5 && !Q.tier ? `×${c >= 10 ? 3 : 2} ` : ''}${c}れんぞく！</span>` : '<span class="lq-combo" id="lq-combo"></span>';
  let h = `<main class="zukan construct pb lq hy hyta pop ${sf ? 'hell' : ''} ${c >= 10 ? 'fv10' : c >= 5 ? 'fv' : ''} ${Q.done ? 'hy-done' : ''}" data-unit="hyaku">
    <div class="lq-top"><button type="button" class="btn ghost nav-back" data-menu="1">◀ もどる</button><h2>れんぞく<wbr>タイムアタック <i class="lq-dan-chip" id="lq-dan">${r.op === 'sub' ? 'ひきざん' : 'たしざん'}</i></h2><span class="lq-coin">コイン <b id="lq-coin">${S().pts}</b></span></div>
    <div class="lq-bar">${cb}${evChipHTML(st.mode)}<span class="hy-time ta-time" id="hy-time" aria-label="のこりの じかん">⏳ のこり ${fmtT(r.end ? 0 : taLeft())}</span>${Q.done ? '' : `<span class="ta-score" id="ta-score">${r.grids}こ・${r.ok}マス</span><span class="lq-dcoin" id="lq-dcoin">1マス <b>${HY_COIN * m * evN()}</b>コイン${coinSmall(HY_COIN, m)}</span>`}${st.hell && !Q.done ? '<button type="button" class="btn" data-unhell="1">ふつうに もどる</button>' : ''}</div>
    <div class="lq-board hy-board ${Q.tier ? 'tier t1' : ''}" id="lq-board">`;
  h += Q.done ? taResultHTML() : hyGridHTML();
  const side = Q.done ? '<div class="hy-act"><button type="button" class="btn primary" data-tanext="1">もういちど</button><button type="button" class="btn" data-menu="1">たんげんを えらぶ</button></div>' : padHTML();
  const flames = sf ? `<div class="lq-flames" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="animation-delay:-${(i * 137) % 500}ms"></i>`).join('')}</div>` : '';
  app().innerHTML = `${h}</div><div class="lq-side">${side}</div>${flames}</main>`;
  app().onclick = click;
}
// ---- 第51弾：ナンプレ（数独。docs/SANSU_ORIPA.md 51章）----
// あきマスを タップ → 小さい 数字の ボタン（1〜n）。「こたえあわせ」で いっぺんに はんてい（けいさんクロスと おなじ）：
// あって いる マスは みどりで ロック・ちがう マスは 赤（なおせる）・からの マスは はんてい しない。さいしょから ある かずは かえられない
// ぜんぶ うまって あって いれば 1もん せいかい（いつもの win()：コイン 10＋(だん−1)×5 × ばいりつ・れんぞく・だん）。1かいでも ちがうと れんぞくは 0
function npGridHTML() {
  const g = Q.nanpure, n = g.n;
  // ブロックの さかいめの ぎょう・れつは 3px ひろく（マスの 大きさは みんな おなじ。すきまが ふとい せんに なる）
  const tr = (b) => Array.from({ length: n }, (_, i) => ((i + 1) % b === 0 && i < n - 1 ? 'calc(var(--s) + 3px)' : 'var(--s)')).join(' ');
  let h = `<div class="np-grid n${n}" id="np-grid" style="--n:${n};grid-template-columns:${tr(g.bc)};grid-template-rows:${tr(g.br)}" aria-label="ナンプレ ${n}×${n}">`;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const k = `${r}-${c}`, edge = `${(c + 1) % g.bc === 0 && c < n - 1 ? ' br' : ''}${(r + 1) % g.br === 0 && r < n - 1 ? ' bb' : ''}`; // ブロックの さかいめ（ふとい せん）
    if (g.givens[r][c]) { h += `<span class="np-c np-g${edge}" data-npg="${k}">${g.givens[r][c]}</span>`; continue; }
    const cls = Q.fix[k] ? 'ok' : Q.ng[k] ? `ng${Q.sel === k ? ' sel' : ''}` : Q.sel === k ? 'sel' : '';
    h += `<button type="button" class="np-c np-x ${cls}${edge}" data-npc="${k}" aria-label="あきマス${Q.fix[k] ? '（せいかい）' : Q.ng[k] ? '（ちがう）' : ''}">${esc(Q.inp[k] || '')}</button>`;
  }
  return `${h}</div>`;
}
const npPadHTML = (n) => `<div class="lq-pad np-pad n${n}">${Array.from({ length: n }, (_, i) => `<button type="button" class="lq-key" data-key="${i + 1}">${i + 1}</button>`).join('')}<button type="button" class="lq-key del" data-del="1">けす</button><button type="button" class="lq-key go" data-npchk="1">こたえあわせ</button></div>`;
function npRender() {
  const c = st.combo, sf = st.hell, g = Q.nanpure, m = mult(Q, c);
  const cb = c >= 2 ? `<span class="lq-combo ${c >= 10 ? 'c10' : c >= 5 ? 'c5' : ''}" id="lq-combo">${c >= 5 && !Q.tier ? `フィーバー×${c >= 10 ? 3 : 2}　` : ''}${c}れんぞく！</span>` : '<span class="lq-combo" id="lq-combo"></span>';
  let h = `<main class="zukan construct pb lq np pop ${sf || Q.tier ? 'hell' : ''} ${c >= 10 ? 'fv10' : c >= 5 ? 'fv' : ''}" data-unit="nanpure">
    <div class="lq-top"><button type="button" class="btn ghost nav-back" data-menu="1">◀ もどる</button><h2>${sf ? 'スーパーフィーバー！' : UNIT_NAME.nanpure} <i class="lq-dan-chip" id="lq-dan">${st.dan}だん</i></h2><span class="lq-coin">コイン <b id="lq-coin">${S().pts}</b></span></div>
    <div class="lq-bar">${cb}${evChipHTML(st.mode)}${danBar()}${sf ? '<button type="button" class="btn" data-unhell="1">ふつうに もどる</button>' : ''}</div>
    <div class="lq-board np-board ${Q.tier ? `tier t${Q.tier}` : ''}" id="lq-board">`;
  if (Q.tier) h += `<p class="lq-tag t${Q.jump === 3 ? 2 : 1}" id="lq-tag">スーパー：${Q.dan}だんの もんだい　コイン ${m}ばい</p>`;
  h += `<p class="np-rule" id="np-rule">たて・よこ・ふとい わくの 中に <b>1〜${g.n}</b> が 1つずつ</p>${npGridHTML()}`;
  if (Q.miss) h += `<div class="lq-hint" id="lq-hint">赤い マスを なおそう。<span class="lq-sm">おなじ ぎょう・れつ・わくに おなじ かずが ないかな？</span></div>`;
  if (Q.miss >= 2) h += '<button type="button" class="btn lq-skip" data-skip="1">パスして つぎの もんだいへ</button>';
  const flames = sf || Q.tier ? `<div class="lq-flames" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="animation-delay:-${(i * 137) % 500}ms"></i>`).join('')}</div>` : '';
  app().innerHTML = `${h}</div><div class="lq-side">${npPadHTML(g.n)}</div>${flames}</main>`;
  app().onclick = click;
}
function npTap(d) {
  if (d.unhell) { st.hell = false; sfAsked = true; sfx.tap(); next(); return render(); }
  if (d.skip) { st.combo = 0; danNg(); keep(); sfx.tap(); next(); return render(); }
  if (Q.done) return;
  if (d.npc) { if (Q.fix[d.npc]) return; Q.sel = d.npc; sfx.tap(); return render(); }
  if (d.npchk) return npCheck();
  const k = Q.sel; if (!k || Q.fix[k]) return;
  if (d.key != null) { if (+d.key < 1 || +d.key > Q.nanpure.n) return; Q.inp[k] = String(d.key); Q.ng[k] = false; sfx.tap(); return render(); }
  if (d.del) { Q.inp[k] = ''; Q.ng[k] = false; sfx.tap(); return render(); }
}
// こたえあわせ：入って いる あきマス だけ（からは はんてい しない）
function npCheck() {
  if (busy || Q.done) return;
  const g = Q.nanpure, open = [];
  for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) { const k = `${r}-${c}`; if (!g.givens[r][c] && !Q.fix[k]) open.push(k); }
  const filled = open.filter((k) => Q.inp[k]);
  if (!filled.length) { pop('<span>マスに かずを 入れてから こたえあわせ しよう</span>', 'mini', 1200); return; }
  const at = (k) => { const [r, c] = k.split('-').map(Number); return g.sol[r][c]; };
  const bad = filled.filter((k) => +Q.inp[k] !== at(k));
  for (const k of filled) { if (bad.includes(k)) Q.ng[k] = true; else Q.fix[k] = true; }
  if (!bad.length && filled.length === open.length) return win(); // ぜんぶ うまって ぜんぶ あって いる
  if (bad.length) { Q.sel = bad[0]; Q.miss++; st.combo = 0; danNg(); keep(); render(); return oops(); }
  // あって いた けれど まだ からの マスが ある：つぎの からの マスへ
  Q.sel = open.find((k) => !Q.inp[k]) || Q.sel; sfx.tap(); render();
  pop('<span>ここまで あって いるよ！ のこりも うめよう</span>', 'mini', 1200);
}
// ---- 第50弾：フラッシュあんざん（そろばん式。docs/SANSU_ORIPA.md 50章）----
// ready：「スタート」を まつ → show：「よーい」の あと かずを 1つずつ（FL_DAN の かんかくで きりかえ。てんめつ・ストロボ・うごく えんしゅつは しない）→ ans：ごうけいを 数字の ボタンで
// せいかい：いつもの win()（コインは だんの きほん × ばいりつ・れんぞく・だん・スーパーフィーバーの さそい）
// まちがい：出た かずの ならびと 正しい ごうけいを 見せて おわり（見なおしの さいせいは しない）→「つぎの もんだい」
let FLK = 1; // テスト用：かんかくの ばいりつ
const FL_READY = 500; // 「よーい」の じかん（第52弾：0.8 → 0.5びょう）
function flRender() {
  const c = st.combo, sf = st.hell, f = Q.flash, m = mult(Q, c);
  const cb = c >= 2 ? `<span class="lq-combo ${c >= 10 ? 'c10' : c >= 5 ? 'c5' : ''}" id="lq-combo">${c >= 5 && !Q.tier ? `フィーバー×${c >= 10 ? 3 : 2}　` : ''}${c}れんぞく！</span>` : '<span class="lq-combo" id="lq-combo"></span>';
  let h = `<main class="zukan construct pb lq fl pop ${sf || Q.tier ? 'hell' : ''} ${c >= 10 ? 'fv10' : c >= 5 ? 'fv' : ''}" data-unit="flash">
    <div class="lq-top"><button type="button" class="btn ghost nav-back" data-menu="1">◀ もどる</button><h2>${sf ? 'スーパーフィーバー！' : UNIT_NAME.flash} <i class="lq-dan-chip" id="lq-dan">${st.dan}だん</i></h2><span class="lq-coin">コイン <b id="lq-coin">${S().pts}</b></span></div>
    <div class="lq-bar">${cb}${evChipHTML(st.mode)}${danBar()}${sf && Q.ph !== 'show' ? '<button type="button" class="btn" data-unhell="1">ふつうに もどる</button>' : ''}</div>
    <div class="lq-board fl-board ${Q.tier ? `tier t${Q.tier}` : ''}" id="lq-board">`;
  if (Q.tier) h += `<p class="lq-tag t${Q.jump === 3 ? 2 : 1}" id="lq-tag">スーパー：${Q.dan}だんの もんだい　コイン ${m}ばい</p>`;
  const dots = () => `<span class="fl-dots" id="fl-dots" aria-hidden="true">${f.nums.map((_, i) => `<i class="${i <= Q.idx ? 'on' : ''}"></i>`).join('')}</span>`;
  if (Q.ph === 'ready') h += `<div class="fl-stage"><p class="fl-guide" id="fl-guide"><b>${f.nums.length}この かず</b>が <b>${(f.ms / 1000).toFixed(1)}びょう</b> ずつ 出るよ。<br>ぜんぶ たすと いくつ？</p><button type="button" class="btn primary fl-start" data-flstart="1">スタート</button></div>`;
  else if (Q.ph === 'show') h += `<div class="fl-stage"><span class="fl-num ${Q.idx < 0 ? 'rdy' : ''}" id="fl-num" aria-live="off">${Q.idx < 0 ? 'よーい' : f.nums[Q.idx]}</span>${dots()}</div>`;
  else if (Q.reveal) h += `<div class="fl-rev" id="fl-rev" role="status"><p class="fl-rl">でた かず</p><p class="fl-seq" id="fl-seq">${f.nums.join(' ＋ ')}</p><p class="fl-sum">ごうけい <b id="fl-sum">${f.sum}</b></p><p class="fl-you">きみの こたえ ${esc(Q.wrong)}</p></div>`;
  else h += `<div class="fl-stage"><p class="fl-q">${f.nums.length}この かずを ぜんぶ たすと？</p><div class="lq-eq fl-eq">${ansBox()}</div></div>`;
  const side = Q.reveal ? '<div class="hy-act"><button type="button" class="btn primary" data-flnext="1">つぎの もんだい</button></div>' : padHTML();
  const flames = sf || Q.tier ? `<div class="lq-flames" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="animation-delay:-${(i * 137) % 500}ms"></i>`).join('')}</div>` : '';
  app().innerHTML = `${h}</div><div class="lq-side ${Q.ph !== 'ans' ? 'fl-off' : ''}">${side}</div>${flames}</main>`;
  app().onclick = click;
}
// かずを じゅんに きりかえる（文字を かえる だけ。画面は つくりなおさない）
function flStep(q, wait) {
  setTimeout(() => {
    if (!alive(q) || q.ph !== 'show') return;
    q.idx++;
    const f = q.flash;
    if (q.idx >= f.nums.length) { q.ph = 'ans'; q.idx = f.nums.length - 1; return render(); }
    const e = el('fl-num'); if (e) { e.textContent = f.nums[q.idx]; e.classList.remove('rdy'); }
    el('fl-dots')?.children[q.idx]?.classList.add('on');
    (q.shown = q.shown || []).push({ n: f.nums[q.idx], t: Date.now() });
    beep(q.idx % 2 ? 784 : 659, 0.05, 0, 'triangle', 0.04);
    // 第52弾：さいごの かずが 出たら すぐ 数字の ボタンが つかえる（かずは のこりの じかん 見えた まま。おすと すぐ こたえの 画面へ）
    if (q.idx === f.nums.length - 1) { q.early = true; document.querySelector('.lq-side')?.classList.remove('fl-off'); }
    flStep(q, f.ms * FLK);
  }, wait);
}
function flTap(d) {
  if (d.unhell) { if (Q.ph === 'show') return; st.hell = false; sfAsked = true; sfx.tap(); next(); return render(); }
  if (d.flstart) { if (Q.ph !== 'ready') return; Q.ph = 'show'; Q.idx = -1; Q.shown = []; sfx.tap(); render(); return flStep(Q, FL_READY * FLK); }
  if (d.flnext) { if (!Q.reveal) return; sfx.tap(); next(); return render(); }
  if (Q.ph === 'show' && Q.early && (d.key != null || d.del)) { Q.ph = 'ans'; render(); } // 第52弾：さいごの かずの あいだに おしたら すぐ こたえの 画面へ
  if (Q.ph !== 'ans' || Q.reveal || Q.done) return;
  if (d.key != null) { if (Q.input.length < 3) Q.input = String(+(Q.input + d.key)); sfx.tap(); return setAns(); }
  if (d.del) { Q.input = ''; sfx.tap(); return setAns(); }
  if (d.ent) {
    if (busy || !Q.input) return;
    if (+Q.input === Q.ans) return win();
    // まちがい：出た かずの ならびと 正しい ごうけい（もう いちど こたえる ことは できない）
    Q.miss = 1; Q.wrong = Q.input; Q.reveal = true; st.combo = 0; danNg(); keep(); render();
    pop('<span>ざんねん！ こたえを たしかめよう</span>', 'mini', 1000); // もう いちど こたえる ことは ないので「もういちど かんがえよう」は 出さない
  }
}
// ---- 第60弾：なんばんめ（O1〜O8。docs/SANSU_ORIPA.md 60章）----
// ① だいじな ことば → ② ずを つくる → ③ しきを つくる（文の 中の かずと「1」）→ ④ けいさん。① ③ は ぶんしょうもんだいと おなじ しくみ
// ② ずを つくる：できあがりの ずは 見せない。画面の 下の パレットから ○●などを ならべる（タップで 右はしに ふえる・ドラッグで すきな ところに 入れる）
//   ならべた あとも 左右に ドラッグで いれかえ・下へ ドラッグで もどす（けす）・「ぜんぶ けす」。ならびは 15こ まで。こすうの ひょうじ・ばんごうは 出さない
//   はんていは ながさと しるしの ばしょ だけ（ordFigOk）。まちがえたら なおして もう いちど。2かい まちがえると しるしの ばしょ だけ ひかる（しるしの ない だん3 は ならびの おわり）
const ODL = { o: 'ほかの ひと', m: 'その ひと', b: '2人め', t: 'もの', s: 'すわる もの' };
const odLab = (k) => (k === 'm' ? Q.who.m : k === 'b' ? Q.who.b : k === 't' ? Q.who.t : k === 'o' && Q.who.t ? 'こども' : '') || ODL[k];
const odChip = (k, cls = '') => `<i class="od-chip k-${k}${cls}" aria-hidden="true"></i>`;
function odStoryHTML() {
  const s = Q.step; let sn = 0;
  const used = new Set(Q.build.filter((x, i) => !(i % 2) && x).map((x) => x.ti)), need = s === 2 && Q.bbad >= 2 ? Q.sol.terms : null;
  const html = `<div class="lq-story od-story ${s === 0 ? 'pick' : s === 2 ? 'nums' : ''}" id="lq-story">${Q.toks.map((t, i) => {
    const dl = Q.intro ? ` style="animation-delay:${sn * 350}ms"` : '';
    if (/。$/.test(t.t)) sn++;
    const num = s === 2 && t.n != null;
    const cls = `lq-tok${Q.intro ? ' tin' : ''}${t.k && s > 0 ? ' found' : ''}${t.k && s === 0 && Q.bad >= 2 ? ' pulse' : ''}${num ? ' num' : ''}${num && used.has(i) ? ' used' : ''}${num && need && need.includes(t.n) && !used.has(i) ? ' pulse' : ''}`;
    const in_ = `${t.k ? `<span class="kw">${t.k}</span>` : ''}${t.t}`;
    return s === 0 || num ? `<button type="button" class="${cls}" data-tok="${i}"${dl}>${in_}</button>` : `<span class="${cls}"${dl}>${in_}</span>`; // おせるのは ① の ことば・③ の かず だけ
  }).join(' ')}</div>`;
  if (Q.intro) { Q.intro = false; for (let k = 0; k < sn; k++) beep(520 + k * 130, 0.09, k * 0.35, 'triangle', 0.06); }
  return html;
}
// ず：左が まえ・右が うしろ。たての 1れつ（od-col）に うえの だん（もの）と したの だん（ひと）。はばに あわせて おりかえす
function odAreaHTML(edit) {
  const two = !!Q.fig.T, rows = two ? ['T', 'P'] : ['P'], m = Q.mine, hint = edit && Q.fbad >= 2 ? ordHint(Q.fig) : null;
  const C = Math.max(m.P.length, m.T.length, ...(hint ? [...hint.P, ...hint.T].map((i) => i + 1) : [0]));
  const cell = (r, j) => {
    const k = m[r][j], hl = hint?.[r].includes(j) ? ` hint h-${Q.fig[r][j]}` : ''; // しるしの いろで ひかる（オレンジ ●・あお ●）
    return k ? `<span class="od-chip k-${k}${hl}" data-od="${r}:${j}" role="img" aria-label="${esc(odLab(k))}"></span>` : `<span class="od-cell${hl}${r === 'T' ? ' sq' : ''}"></span>`;
  };
  return `<div class="od-area ${edit ? 'edit' : 'ro'} ${two ? 'two' : ''}${hint ? ' hinting' : ''}" id="${edit ? 'od-area' : 'od-view'}" aria-label="ず（左が まえ・右が うしろ）">
    <div class="od-lab" aria-hidden="true"><span>◀ まえ</span><span>うしろ ▶</span></div>
    <div class="od-cols" id="${edit ? 'od-cols' : 'od-vcols'}" style="--n:${Math.max(1, C)}">${Array.from({ length: C }, (_, j) => `<div class="od-col">${rows.map((r) => cell(r, j)).join('')}</div>`).join('')}</div>
    ${edit && !C ? `<p class="od-empty">したの ${two ? '□や ○' : '○や ●'}を タップ・ドラッグして ならべよう</p>` : ''}</div>`;
}
function ordHTML(h) {
  const s = Q.step, empty = !Q.mine.P.length && !Q.mine.T.length;
  h += `<div class="lq-steps od-steps">${['ことばを みつける', 'ずを つくる', 'しきを つくる', 'けいさん'].map((t, i) => `<span class="${s === i ? 'on' : s > i ? 'done' : ''}">${'①②③④'[i]}<i> ${t}</i></span>`).join('')}</div>`; // スマホ たてでは いまの ステップ だけ ことばを 出す（1ぎょうに）
  h += odStoryHTML();
  let side = '', after = '';
  if (s === 0) side = '<p class="lq-guide">どんな おはなしかが わかる<br>「だいじな ことば」を おそう！</p>';
  if (s === 1) {
    if (/^o8/.test(Q.type)) h += '<p class="od-note">かわる <b>まえ</b>の はじめの ならびを つくろう</p>'; // だん8：ずは かわる まえ
    h += odAreaHTML(true);
    if (Q.fbad >= 2) h += `<p class="lq-hint" id="lq-hint">${Q.fig.T ? 'ひかって いる ところで ならびが おわるよ。' : `ひかって いる ところに ${odChip('m', ' sm')}${Q.who.b ? ` と ${odChip('b', ' sm')}` : ''}を おこう。`}</p>`;
    const who = Q.fig.T ? `<br><small>うえの だんに ${odChip('t', ' sm')}（${esc(Q.who.t)}）、したの だんに ${odChip('o', ' sm')}（こども）</small>`
      : `<br><small>${odChip('m', ' sm')} ＝ ${esc(Q.who.m)}${Q.who.b ? `　${odChip('b', ' sm')} ＝ ${esc(Q.who.b)}` : ''}</small>`;
    side = `<p class="lq-guide od-guide"><span>おはなしの とおりに ならべて<br><b>ず</b>を つくろう！${who}</span></p>`;
    // したの バー：ならべる もの（タップ・ドラッグ）と「ぜんぶ けす」「できた！」（スマホでも 1画面に おさまる ように ここに まとめる）
    after = `<div class="od-pal" id="od-pal"><div class="od-pbs" role="group" aria-label="ならべる もの（タップで 右はしに ふえる・ドラッグで すきな ところに 入れる）">${Q.pal.map((k) => `<button type="button" class="od-pb" data-pal="${k}">${odChip(k)}<small>${esc(odLab(k))}</small></button>`).join('')}</div>
      <div class="od-act"><button type="button" class="btn primary" data-odok="1" ${empty ? 'disabled' : ''}>できた！</button><button type="button" class="btn od-clr" data-odclr="1" ${empty ? 'disabled' : ''}>ぜんぶ けす</button></div></div>`;
  }
  if (s >= 2) h += odAreaHTML(false);
  if (s === 2) {
    h += buildHTML();
    const one = Q.build.some((x, i) => !(i % 2) && x && x.ti === -1), oneNeed = Q.bbad >= 2 && !one && Q.sol.terms.filter((x) => x === 1).length > Q.nums.filter((x) => x === 1).length;
    side = `<p class="lq-guide">ぶんの 中の <b>かず</b>を タップして<br>とくための <b>しき</b>を つくろう！${Q.extra.length ? '<br><small>つかわない かずも あるよ</small>' : ''}</p>
      <div class="lq-ops od-ops">${Q.opsAvail.map((o) => `<button type="button" class="lq-opb ${o === '+' ? 'add' : 'sub'}" data-bop="${o}"><span>${opCh(o)}</span>${o === '+' ? 'たす' : 'ひく'}</button>`).join('')}<button type="button" class="lq-opb one${oneNeed ? ' pulse' : ''}" data-one="1" ${one ? 'disabled' : ''}><span>1</span>${Q.fig.T ? 'ひとつ ぶん' : 'ひとり ぶん'}</button></div>
      <div class="lq-bact"><button type="button" class="btn ghost" data-breset="1">やりなおす</button><button type="button" class="btn primary" data-bok="1" ${Q.build.every((x) => x) ? '' : 'disabled'}>できた！</button></div>`;
  }
  if (s === 3) { h += `<p class="lq-note">しきが できたね！ けいさん しよう。</p>${eqHTML(true)}${Q.miss ? `<div class="lq-hint" id="lq-hint">${danHint()}</div>` : ''}`; side = memoBtn() + padHTML(); }
  return { h, side, after };
}
function ordTap(d, b) {
  if (Q.done) return;
  if (Q.step === 0) {
    if (d.tok == null) return;
    if (Q.toks[+d.tok].k) { Q.step = 1; sfx.uncommon(); render(); return gainSmall('みつけた！'); }
    Q.bad++; st.combo = 0; danNg(); keep();
    if (Q.bad === 2) render(); else { b.classList.add('ng'); setTimeout(() => b.classList.remove('ng'), 400); }
    return oops();
  }
  if (Q.step === 1) {
    if (d.pal) { if (odSkip) { odSkip = false; return; } return odAdd(d.pal, -1); } // タップ：右はしに ふえる（ドラッグの おわりに くる クリックは つかわない）
    if (d.odclr) { Q.mine = { P: [], T: [] }; sfx.tap(); return render(); }
    if (d.odok) return odCheck();
    return;
  }
  if (Q.step === 2) {
    if (d.one) { // 「1」：ひとり（ひとつ）ぶん。1かい だけ つかえる
      if (Q.build.some((x, i) => !(i % 2) && x && x.ti === -1)) return;
      const k = Q.build.findIndex((x, i) => !(i % 2) && !x); if (k < 0) return;
      Q.build[k] = { v: 1, ti: -1 }; sfx.tap(); return render();
    }
    return buildTap(d);
  }
}
function odAdd(k, at) {
  const a = Q.mine[odRow(k)];
  if (a.length >= OD_MAX) { pop('<span>もう ならべられないよ</span>', 'mini', 1000); return; }
  a.splice(at < 0 ? a.length : Math.min(at, a.length), 0, k); sfx.tap(); render();
}
function odCheck() {
  if (busy || (!Q.mine.P.length && !Q.mine.T.length)) return;
  if (ordFigOk(Q.fig, Q.mine)) { Q.step = 2; Q.build = Array(Q.sol.terms.length * 2 - 1).fill(null); sfx.uncommon(); render(); return gainSmall('ずが できた！'); }
  Q.bad++; Q.fbad++; st.combo = 0; danNg(); keep(); render(); return oops(); // ずは そのまま（なおして もう いちど）
}
// ドラッグ（Pointer Events）：パレットの チップ → ならびに 入れる／ならびの チップ → 左右で いれかえ・下へ だすと けす
let odDrag = null, odSkip = false; // odSkip：ドラッグの すぐ あとの クリック（つぎに おすまで）は タップに しない
function odDown(e) {
  odSkip = false;
  if (!Q?.ord || Q.step !== 1 || Q.done || busy || odDrag || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const t = e.target.closest('[data-pal],[data-od]'); if (!t) return;
  let kind = t.dataset.pal, from = null;
  if (t.dataset.od) { const [r, j] = t.dataset.od.split(':'); from = { r, j: +j }; kind = Q.mine[r]?.[+j]; if (!kind) return; e.preventDefault(); }
  odDrag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, kind, from, el: t, on: false, ins: -1, out: false, q: Q };
  addEventListener('pointermove', odMove); addEventListener('pointerup', odUp); addEventListener('pointercancel', odUp);
}
function odMove(e) {
  const g = odDrag; if (!g || e.pointerId !== g.id) return;
  if (!g.on) {
    if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 8) return; // すこし うごいてから ドラッグ（それまでは タップ）
    g.on = true;
    g.ghost = document.createElement('i'); g.ghost.className = `od-chip k-${g.kind} od-ghost`; g.ghost.setAttribute('aria-hidden', 'true'); document.body.appendChild(g.ghost);
    g.caret = document.createElement('i'); g.caret.className = 'od-caret'; g.caret.setAttribute('aria-hidden', 'true'); document.body.appendChild(g.caret);
    if (g.from) g.el.classList.add('lift');
  }
  if (e.cancelable) e.preventDefault();
  g.ghost.style.left = `${e.clientX}px`; g.ghost.style.top = `${e.clientY}px`;
  const area = document.getElementById('od-area'); if (!area) return;
  const R = area.getBoundingClientRect(), x = e.clientX, y = e.clientY;
  g.ins = -1; g.out = false;
  if (x >= R.left - 24 && x <= R.right + 24 && y >= R.top - 24 && y <= R.bottom + 24) g.ins = odIns(odRow(g.kind), x, y);
  else if (g.from && y > R.bottom) g.out = true; // 下へ だす：けす
  g.ghost.classList.toggle('del', g.out);
  odCaret(g);
}
// 入れる ばしょ（0〜ならびの かず）：いちばん ちかい ぎょうの 中で、チップの まんなかより 左なら その まえ
function odIns(r, x, y) {
  const len = Q.mine[r].length, cols = [...document.querySelectorAll('#od-cols > .od-col')];
  if (!cols.length) return 0;
  const rs = cols.map((c) => c.getBoundingClientRect());
  let top = rs[0].top, bd = Infinity;
  for (const b of rs) { const d = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0; if (d < bd) { bd = d; top = b.top; } }
  const ln = rs.map((b, i) => [b, i]).filter(([b]) => Math.abs(b.top - top) < 2);
  let idx = ln[ln.length - 1][1] + 1;
  for (const [b, i] of ln) if (x < b.left + b.width / 2) { idx = i; break; }
  return Math.min(idx, len);
}
function odCaret(g) {
  const c = g.caret; if (g.ins < 0) { c.style.display = 'none'; return; }
  const cols = [...document.querySelectorAll('#od-cols > .od-col')], ri = Q.fig.T && odRow(g.kind) === 'P' ? 1 : 0;
  let x, y, hh;
  if (!cols.length) { const b = document.getElementById('od-cols').getBoundingClientRect(); x = b.left; y = b.top; hh = Math.max(40, b.height); }
  else { const k = Math.min(g.ins, cols.length - 1), b = (cols[k].children[ri] || cols[k]).getBoundingClientRect(); x = g.ins < cols.length ? b.left - 3 : b.right + 3; y = b.top; hh = b.height; }
  Object.assign(c.style, { display: 'block', left: `${x}px`, top: `${y}px`, height: `${hh}px` });
}
function odUp(e) {
  const g = odDrag; if (!g || e.pointerId !== g.id) return;
  odDrag = null; removeEventListener('pointermove', odMove); removeEventListener('pointerup', odUp); removeEventListener('pointercancel', odUp);
  g.ghost?.remove(); g.caret?.remove(); g.el.classList.remove('lift');
  if (!g.on) return;
  odSkip = true;
  if (e.type === 'pointercancel' || Q !== g.q || Q.step !== 1 || Q.done) return;
  if (!g.from) { if (g.ins >= 0) odAdd(g.kind, g.ins); return; }
  const a = Q.mine[g.from.r];
  if (g.out) { a.splice(g.from.j, 1); sfx.tap(); return render(); }
  if (g.ins < 0) return;
  const to = g.ins > g.from.j ? g.ins - 1 : g.ins;
  if (to === g.from.j) return;
  const [k] = a.splice(g.from.j, 1); a.splice(to, 0, k); sfx.tap(); render();
}
// ---- だんの アップ・ダウン（はんいの そとの もんだいは かぞえない）----
// その だんで DAN_UP もん れんぞく せいかい（まちがえずに）→ 1だん アップ。DAN_DOWN もん つづけて まちがえる → 1だん ダウン（1だんより 下には ならない）
function danOk() {
  if (!st.dan || Q.tier || Q.dan !== st.dan) return;
  const u = uSt(st.mode); u.dn = 0;
  if (u.dan >= st.cap && u.dan < DAN_MAX[st.mode]) { u.up = 0; return; } // さかいめで とまって いる あいだは かぞえない（ひらいた あと 5もん れんぞくで 上がる）
  if (++u.up < DAN_UP) return;
  u.up = 0;
  if (u.dan >= DAN_MAX[st.mode] || u.dan >= st.cap) return; // さかいめ（まだ ひらいて いない だん）の まえで とまる
  st.dan = ++u.dan;
  const top = u.dan === DAN_MAX[st.mode] && !u.top; // さいごの だんに はじめて とどいた：とくべつ ごうか
  if (top) u.top = 1;
  upCount++;
  let done; upWait = new Promise((r) => { done = r; });
  const q = Q;
  setTimeout(() => { const t = Date.now(); if (q.hyaku) q.pauseAt = t; danUpFx(u.dan, top, () => { if (q.hyaku) { q.paused += Date.now() - t; q.pauseAt = 0; } done(); }); }, q.hyaku ? 300 : 950); // せいかいの 字が でた あと（ひゃくます：えんしゅつの あいだは タイムを とめる）
}
// ---- だんアップの ごうかな えんしゅつ（じどうで あがった とき だけ。じぶんで えらんだ ときは 出さない）----
// おためしパックの はでな あけかた（ui/gacha.js の gx-*）と おなじ ことば：くらく なる → 光の すじ → 大きい 字 → かみふぶき。
// やく 2びょう（さいごの だんは 2.6びょう）。タップで とばせる。うごきを へらす 設定では ゆれ・かみふぶき・光の すじを 出さない（しずかな 版）
let upCount = 0, upWait = null; // upCount：テスト用（じどうで だんが あがった 回数）。upWait：えんしゅつが おわるのを まつ（スーパーフィーバーの しつもんは その あと）
function danUpFx(dan, top, done = () => {}) {
  document.getElementById('lq-up')?.remove();
  const still = matchMedia?.('(prefers-reduced-motion: reduce)').matches, coin = danCoin(dan);
  const ov = document.createElement('div');
  ov.id = 'lq-up'; ov.className = `lq-up${top ? ' top' : ''}${still ? ' still' : ''}`; ov.setAttribute('role', 'status'); ov.dataset.dan = dan;
  ov.innerHTML = `<div class="gx gx-dark gx-long"></div>${still ? '' : `<div class="gx gx-rays${top ? ' gx-rainbow' : ''}"></div>`}
    <div class="gx gx-big lq-up-big"><b>${top ? 'さいこうの だんに<br>たっした！！' : `${dLab(dan)}に<br>アップ！！`}</b><small class="lq-up-coin">${top ? `${dLab(dan)}・` : ''}コインが <em>${coin}</em>に アップ！</small></div>
    ${still ? '' : `<div class="gx gx-cf">${gxConfettiHTML(top ? 110 : 70)}</div>`}<p class="lq-up-skip">タップで つぎへ</p>`;
  document.body.appendChild(ov);
  const close = () => { clearTimeout(t); ov.remove(); upWait = null; done(); };
  const t = setTimeout(close, top ? 2600 : 2000);
  ov.onclick = close;
  if (!still) quake();
  fanfare(top);
}
// ファンファーレ（ド・ミ・ソ・ド〜。さいごの だんは もう 1だん 上まで）
function fanfare(top) {
  const n = top ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047];
  n.forEach((f, i) => beep(f, i === n.length - 1 ? 0.5 : 0.14, i * 0.12, 'square', 0.07));
  beep(n[n.length - 1] / 2, 0.5, (n.length - 1) * 0.12, 'triangle', 0.06);
  if (top) setTimeout(() => sfx.legend(), 450);
}
function danNg() {
  if (!st.dan || Q.tier || Q.ngd || Q.dan !== st.dan) return;
  Q.ngd = true; // 1もんで 1かい だけ かぞえる
  const u = uSt(st.mode); u.up = 0;
  if (++u.dn < DAN_DOWN) return;
  u.dn = 0;
  if (u.dan <= 1) return;
  st.dan = --u.dan;
  const nd = u.dan; // 1びょう あとに 出す ので、いまの だんを おぼえて おく（そのあいだに だんを えらびなおしても かわらない）
  const ndl = dLab(nd); // 第54弾：K の よびかた
  setTimeout(() => pop(`<span>${ndl}で れんしゅう しよう<small>あせらなくて だいじょうぶ！</small></span>`, 'mini', 1600), 1000);
}
// 問題画面の「せいかいすると ○コイン」と、だんアップまでの ほし 5つ（れんぞく せいかいで 1つずつ 光る）
function danBar() {
  if (!Q.dan) return '';
  const hq = Q.hyaku && Q.sel && hyHid(Q.sel); // 第56弾：かくれた じくを えらんで いる ときは「じく 1つ 4コイン」
  const base = Q.hyaku ? (hq ? HY_UCOIN : HY_COIN) : danCoin(Q.dan), m = mult(Q, st.combo + 1), u = uSt(st.mode), top = st.dan >= DAN_MAX[st.mode], gate = !top && st.dan >= st.cap;
  const coin = `<span class="lq-dcoin" id="lq-dcoin">${Q.word || Q.ord ? 'けいさんで' : hq ? 'じく 1つ' : Q.hyaku ? '1マス' : 'せいかいすると'} <b>${base * m * evN()}</b>コイン${coinSmall(base, m)}</span>`;
  const stars = top ? '<span class="lq-dstars top" id="lq-dstars">さいこうの だん！</span>'
    : gate ? '<span class="lq-dstars gate" id="lq-dstars">つぎの だんは まだ ひらいて いない</span>'
    : `<span class="lq-dstars" id="lq-dstars" aria-label="だんアップまで あと ${DAN_UP - u.up}もん">${Array.from({ length: DAN_UP }, (_, i) => `<i class="${i < u.up ? 'on' : ''}">★</i>`).join('')}</span>`;
  return coin + stars;
}
const starsUp = () => { const e = document.getElementById('lq-dstars'); if (e && Q.dan) e.outerHTML = danBar().replace(/^<span class="lq-dcoin"[\s\S]*?<\/span>/, ''); };
// れんぞく せいかいを セーブに のこす
function keep() { L().combo = st.combo; O.save(); }
// 第57弾：ミニイベントの ばいりつ（この たんげんで やって いる とき。ない ときは 1）。フィーバー などの ばいりつの あとに かける
const evN = () => evFor(st.mode)?.n || 1;
const coinSmall = (base, m) => { const e = evN(); return m > 1 || e > 1 ? `<small>（${base}${m > 1 ? `×${m}ばい` : ''}${e > 1 ? `×イベント${e}ばい` : ''}）</small>` : ''; };
const coinUp = () => { const c = document.getElementById('lq-coin'); if (c) c.textContent = S().pts; };
// 文しょう題の とちゅうの ステップ：いつも 10コイン（ばいりつは かけない）。小さく 出す
function gainSmall(label) { const g = evCoin(LEARN_COIN, evFor(st.mode)); S().pts += g; S().earned = (S().earned || 0) + g; addEarn(S(), g); O.save(); pop(`<span>${label}<small>コイン ＋${g}</small></span>`, 'p0', 900); coinUp(); } // 第57弾：イベント中は ここも ばいりつ
function gain() {
  const m = mult(Q, st.combo), e = evN(), g = evCoin(qCoin(Q, st.combo), evFor(st.mode)); // だんべつの きほんの コイン × ばいりつ × イベント（第57弾）
  S().pts += g; S().earned = (S().earned || 0) + g; addEarn(S(), g); notePackOk(S()); // 1もん せいかい（ぶんしょうもんだいは ③ けいさん まで できた とき）
  const ch = cheer(st.combo);
  const body = `${ch[1]}<small>コイン ＋${g}${m > 1 || e > 1 ? `（${[m > 1 ? `${m}ばい` : '', e > 1 ? `イベント${e}ばい` : ''].filter(Boolean).join('×')}！）` : ''}</small>`;
  pop(ch[0] ? body : `<span>${body}</span>`, `p${ch[0]}`, [900, 850, 950, 1000][ch[0]]);
  coinUp();
}
function answer() {
  if (busy || Q.done || Q.spin || !Q.input) return;
  if (+Q.input === Q.ans) return win();
  Q.miss++; Q.input = ''; st.combo = 0; danNg(); keep(); render();
  document.getElementById('lq-ans')?.classList.add('soft'); oops();
}
// せいかい（1もん）：けいさんクロスは 4つ ぜんぶ あった とき・とけない もんだいは「わからない」を おした とき
function win() {
  Q.done = true; busy = true; st.okSeen++;
  st.combo = Q.miss || Q.bad ? 0 : st.combo + 1;
  if (!Q.miss && !Q.bad) danOk();
  starsUp();
  if (st.combo < SF_COMBO) sfAsked = false; // フィーバーが きれたら、つぎの フィーバーで また きいて よい
  uReal(st.mode).ok++; L().combo = st.combo;
  (st.combo >= 5 ? sfx.rare : sfx.uncommon)(); document.getElementById('lq-ans')?.classList.add('ok');
  if (Q.cross || Q.nanpure) render(); // けいさんクロス・ナンプレ：ぜんぶ みどりに
  if (Q.none) render(); // とけない もんだい：「わからない」で せいかいの ひとこと
  const mode = st.mode, q = Q;
  gain(); reward(); O.save();
  setTimeout(async () => {
    if (Q !== q || !st || st.mode !== mode) { busy = false; return; }
    // フィーバーに なったら 1回 だけ きく（式の もんだい だけ。「はいらない」なら この フィーバーの あいだは もう きかない）
    if (upWait) await upWait; // だんアップの えんしゅつが おわってから
    if (!st.hell && !sfAsked && st.combo >= SF_COMBO) { sfAsked = true; if (await askHell()) await enterHell(); }
    busy = false; next(); render();
  }, Q.none ? 2200 : 1300); // とけない もんだいは わけを よむ じかんを すこし ながく
}
// フィーバーに なった とき：スーパーフィーバーに 入るか じぶんで えらぶ（おちついた 画面。うごく えんしゅつは 出さない）
// かきかえ（第47弾）の さそいの ことば：2年の 漢字に かわる（コインは いつもの フィーバーの ばいりつ だけ）
const KAKI_SF = '<b>かんじの もんだいが 2ねんせいの かんじ</b>に なるよ（カタカナは いつもどおり）。<br>まちがえたり「わからない」に すると おわるよ。';
function askHell(msg) {
  return new Promise((res) => {
    clearFx();
    const ov = document.createElement('div'); ov.id = 'lq-ask'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    if (msg) ov.setAttribute('data-nofull', '1'); // かきかえ（第47弾）：ぜんがめん「いつも」でも この まどの タップでは 入らない（かきかえの 画面と おなじ。マスが うごかない ように）
    ov.innerHTML = `<div class="lq-ask-in"><h3>スーパーフィーバーモード はいる？</h3>
      <p>${msg || 'ときどき <b>むずかしい もんだい</b>（いまの だんより 2〜3だん 上）が でるよ。<br>せいかいすると コインが <b>4ばい いじょう</b>！ まちがえると おわるよ。'}</p>
      <div class="lq-ask-btns"><button type="button" class="btn primary" data-v="1">はいる</button><button type="button" class="btn" data-v="0">はいらない</button></div></div>`;
    document.body.appendChild(ov);
    ov.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; sfx.tap(); ov.remove(); res(b.dataset.v === '1'); };
  });
}
// 「はいる」の すぐ あと：あんてん → まんなかから ひかりの すじ → とくだいの 字（やく 1.5びょう）
async function enterHell() {
  st.hell = true;
  const l = L(), first = !l.sf; if (first) { l.sf = 1; S().gp += LEARN_GP.sf; addEarn(S(), 0, LEARN_GP.sf); O.save(); }
  const dark = layer('.lfx-dark');
  dark.style.opacity = 1; await sleep(300); dark.style.opacity = 0;
  dark.animate([{ opacity: 0.85 }, { opacity: 0.6, offset: 0.6 }, { opacity: 0 }], { duration: 1500 });
  beams(1500, '#ffb000'); flash(0.5); quake();
  pop('<b>スーパーフィーバー！</b>', 'p3 sf', 1500);
  setTimeout(() => { stars(28); confetti(110); }, 250);
  sfx.legend();
  await sleep(1500);
  if (first) { sfx.unlock(); pop(`<span>せいちょうポイント ＋${LEARN_GP.sf}<small>はじめての スーパーフィーバー</small></span>`, 'gp', 2200); }
}
// テスト用（tools/e2e_oripa.mjs）：いまの もんだいと ようす
export const learnPeek = () => (Q ? { type: Q.type || '', text: Q.text || '', cur: st.dan, dan: Q.dan || 0, blank: Q.blank ?? -1, terms: Q.terms || null, ops: Q.ops || null, r: Q.r, jump: Q.jump || 0, pm: Q.pm || '', mode: st.mode, a: Q.a, b: Q.b, c: Q.c, op: Q.op, o1: Q.o1, o2: Q.o2, ans: Q.ans, tri: !!Q.tri, tier: Q.tier || 0, lucky: !!Q.lucky, word: !!Q.word, step: Q.step, spin: !!Q.spin, pres: Q.pres || '', kw: Q.toks ? Q.toks.map((t, i) => (t.k ? i : -1)).filter((i) => i >= 0) : [], sol: Q.sol || null, numToks: Q.toks ? Q.toks.map((t, i) => (t.n != null ? [i, t.n] : null)).filter(Boolean) : [], extra: Q.extra || [], none: !!Q.none, why: Q.why || '', bad: Q.bad || 0, cross: Q.cross ? { ...Q.cross, eqs: crossEqs(Q.cross), inp: { ...Q.inp }, fix: { ...Q.fix }, ng: { ...Q.ng }, sel: Q.sel } : null, miss: Q.miss || 0, done: !!Q.done, combo: st.combo, nanpure: Q.nanpure ? { ...Q.nanpure, inp: { ...Q.inp }, fix: { ...Q.fix }, ng: { ...Q.ng }, sel: Q.sel } : null, flash: Q.flash ? { ...Q.flash, ph: Q.ph, idx: Q.idx, early: !!Q.early, shown: (Q.shown || []).slice(), reveal: !!Q.reveal, wrong: Q.wrong || '' } : null, hyaku: Q.hyaku ? { ...Q.hyaku, inp: { ...Q.inp }, fix: { ...Q.fix }, ng: { ...Q.ng }, missed: { ...Q.missed }, sel: Q.sel, firstOk: Q.firstOk, time: Q.time, best: Q.best || 0, rec: !!Q.rec } : null, ord: Q.ord ? { fig: { ...Q.fig }, mine: { P: Q.mine.P.join(''), T: Q.mine.T.join('') }, fbad: Q.fbad, pal: Q.pal.slice(), who: { ...Q.who }, build: Q.build.map((x) => (x && typeof x === 'object' ? x.v : x)) } : null, hell: st.hell, qSeen: st.qSeen, okSeen: st.okSeen, busy, ta: st.ta ? { ...st.ta, left: st.ta.end ? 0 : taLeft() } : null } : null);
export const learnTaMs = (ms) => { taMs = ms == null ? TA_MS : ms; }; // テスト用：れんぞくタイムアタックの じかん（つぎに はじめる かいから）
export const learnPoke = (o) => { if (st) Object.assign(st, o); }; // テスト用：れんぞく などを きめる
export const learnUps = () => upCount; // テスト用：じどうで だんが あがった 回数
export const learnFlashK = (k) => { FLK = k == null ? 1 : k; }; // テスト用：フラッシュあんざんの ひょうじの かんかくの ばいりつ（null で もとに もどす）
export const learnCross = (x) => { XR = x; }; // テスト用：けいさんクロスの わりあい（null で もとに もどす）。つぎに たんげんを はじめた ときから
export { memoPeek }; // テスト用：メモ欄（第29弾）
