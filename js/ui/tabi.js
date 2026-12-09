// 第58弾：さんすうオリパ「たびびとの ちょうせん」の 画面（きまりは js/data/tabi.js。docs/SANSU_ORIPA.md 58章）
// ・がくしゅうモードの ホームから 入る（あそべる 1じかんの あいだ だけ パネルが 出る）
// ・この モードの 中 だけは、カードの こうかの 文を ぜんぶ 出す（がくしゅうモードの ふつうの きまりの れいがい）
// ・バトルは 本編（パック＆バトル）の エンジン（battle.js の startBattle）。あいては たびびと 4人（pvp：ふつうの AI）
// ・時間ぎれ：メニューに もどった とき しらべる。バトルの とちゅうで 時間に なっても、その バトルは さいごまで あそべる（ほうしゅうも もらえる）
import { BY_ID } from '../data/cards.js';
import { CARD_ART } from '../data/cardart.js';
import { pvp } from '../data/enemies.js';
import { colorsOf } from '../engine/game.js';
import { TABI_NPCS, TABI_BY, TABI_PICK, TABI_KINDS, TABI_COPIES, TABI_COLS, TABI_GP, TABI_NEED, TABI_LINES, npcDeck, tabiPool, tabiDeck, tabiCards, tabiLeft, tabiOn, tabiSeen, fixTabi, tabiWin, tabiTurnScene } from '../data/tabi.js';
import { startBattle } from './battle.js';
import { sheet, esc, ruby, cardFace, fullCard, COLOR_NAME, setPlainCards } from './view.js';
import { sfx } from './sfx.js';

let C = null; // { app, get（セーブ）, save, back（ホームへ）, earn(c, g) }
const S = () => C.get();
const app = () => C.app();
const T = () => { const s = S(); s.tabi = fixTabi(s.tabi); return s.tabi; };
const now = () => Date.now();
const left = () => tabiLeft(T(), now());
const fmt = (ms) => { const sec = Math.ceil(ms / 1000), m = Math.floor(sec / 60), s = sec % 60; return `${m}ふん ${String(s).padStart(2, '0')}びょう`; };
const own = (id) => S().cards[id] || 0;
const npcArt = (n) => CARD_ART[n.card] || '';
const stars = (n) => { const w = Math.min(TABI_NEED, T().wins[n.id] || 0); return `★${w}／${TABI_NEED}`; };
const lookFull = () => { const r = document.documentElement; r.classList.add('pb-on'); r.dataset.theme = 'pop'; setPlainCards(false); }; // この モードの 中は こうかの 文を 出す
const leave = () => { setPlainCards(true); C.back(); };

// ---- カットイン（たびびとの 絵 ＋ せりふ）。タップで とじる・2.6びょうで きえる。テストは window.__tabiCutMs で みじかく ----
const CUT_MS = () => (typeof window !== 'undefined' && window.__tabiCutMs != null ? window.__tabiCutMs : 2600);
export function tabiSay(n, scene) {
  const line = TABI_LINES[n.id]?.[scene];
  if (!line) return Promise.resolve();
  (globalThis.__tabiLog ||= []).push({ npc: n.id, scene, line });
  return new Promise((done) => {
    document.getElementById('tabi-cut')?.remove();
    const el = document.createElement('div');
    el.id = 'tabi-cut'; el.className = `tabi-cut sc-${scene}`; el.dataset.npc = n.id; el.dataset.scene = scene; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="tc-band m-${n.col}"><div class="tc-art"><img src="${npcArt(n)}" alt="" draggable="false"></div>
      <div class="tc-talk"><p class="tc-who">${esc(n.who)}</p><p class="tc-line">${ruby(line)}</p><small class="tc-tap">タップで つぎへ</small></div></div>`;
    let fin = false;
    const end = () => { if (fin) return; fin = true; clearTimeout(t); el.remove(); done(); };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); end(); });
    el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    document.body.append(el);
    const t = setTimeout(end, CUT_MS());
  });
}

export function tabiMenu(ctx) { if (ctx) C = ctx; return menu(); }
export const tabiActive = (s, t = Date.now()) => tabiOn(fixTabi(s?.tabi), t);

// 時間ぎれ：おしらせ → ホーム
async function timeUp() {
  setPlainCards(true);
  await sheet('<p>「たびびとの ちょうせん」の じかん（1じかん）が おわったよ。</p><p class="zk-note">もらった せいちょうポイントと カードは そのまま。せんせいに あたらしい あいことばを もらうと、また あそべるよ。</p>',
    [{ label: 'ホームへ', value: 1, kind: 'primary' }], { title: 'じかん おわり', dismiss: false });
  return leave();
}
const check = () => { tabiSeen(T(), now()); C.save(); return tabiOn(T(), now()); };

function deckHTML() {
  const d = T().deck;
  if (!d) return '<p class="tb-none" id="tb-nodeck">まだ デッキが ないよ。「デッキを つくる」から はじめよう。</p>';
  const picked = new Set(d.pick || []);
  return `<p class="tb-deckline" id="tb-deckline"><i class="pip m-${d.col}">${COLOR_NAME[d.col]}</i> ${COLOR_NAME[d.col]}の デッキ・${TABI_KINDS}しゅるい × ${TABI_COPIES}まい ＝ ${TABI_KINDS * TABI_COPIES}まい</p>
    <div class="tb-deck" id="tb-deck">${d.ids.map((id, i) => `<button type="button" class="tb-dc ${picked.has(id) ? 'pk' : BY_ID[id].tabiBasic ? 'bs' : 'rn'}" data-info="${esc(id)}" data-k="${i}">${cardFace(BY_ID[id])}<small>${picked.has(id) ? 'えらんだ' : BY_ID[id].tabiBasic ? 'きほん' : 'ランダム'}</small></button>`).join('')}</div>`;
}
function menu() {
  if (!check()) return timeUp();
  lookFull(); document.title = `たびびとの ちょうせん｜${document.title.split('｜').pop()}`;
  const t = T(), ok = !!t.deck;
  app().innerHTML = `<main class="zukan construct pb oripa pop tb tb-menu">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ ホームへ</button></div>
    <div class="oripa-head"><div><p class="pop-mode">がくしゅうモード・とくべつ</p><h2 class="oripa-title">たびびとの ちょうせん</h2></div></div>
    <p class="tb-time" id="tb-time" role="timer">のこり <b>${fmt(left())}</b></p>
    <p class="pb-guide">${ruby('たびびとと カードで しょうぶ！ かつと せいちょうポイント。おなじ たびびとに 3回 かつと、その たびびとの 分身（ぶんしん）の レジェンドカードが もらえるよ。この モードでは カードの こうかが ぜんぶ 見られるよ。')}</p>
    <section class="tb-sec"><h3>じぶんの デッキ</h3>${deckHTML()}
      <div class="row-btns"><button type="button" class="btn ${ok ? '' : 'primary'}" data-build="1">${ok ? 'デッキを つくりなおす' : 'デッキを つくる'}</button></div></section>
    <section class="tb-sec"><h3>たびびとを えらぶ</h3>
    <ol class="tb-npcs">${TABI_NPCS.map((n) => `<li><button type="button" class="pop-panel tb-npc m-${n.col}" data-npc="${n.id}" ${ok ? '' : 'disabled'}>
      <b class="pop-ico tb-face"><img src="${npcArt(n)}" alt="" draggable="false"></b>
      <span><i class="st-title">${esc(n.who)}</i><small>${COLOR_NAME[n.col]}の デッキ・つよさ ${'★'.repeat(n.lv)}${'☆'.repeat(3 - n.lv)}</small></span>
      <em class="tb-star" data-wins="${t.wins[n.id] || 0}">${stars(n)}${own(n.card) ? '<i class="tb-got">レジェンド ゲット</i>' : ''}</em></button></li>`).join('')}</ol>
    ${ok ? '' : '<p class="eb-hint">デッキを つくると たびびとと しょうぶ できるよ</p>'}</section>
  </main>`;
  const tick = setInterval(() => { const el = document.getElementById('tb-time'); if (!el || !document.querySelector('main.tb-menu')) return clearInterval(tick); if (!tabiOn(T(), now())) { clearInterval(tick); return menu(); } el.querySelector('b').textContent = fmt(left()); }, 1000);
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) { clearInterval(tick); return leave(); }
    if (b.dataset.build) { clearInterval(tick); return colorPick(); }
    if (b.dataset.info) return sheet(fullCard(BY_ID[b.dataset.info]), [{ label: 'とじる', value: 1, kind: 'primary' }], { title: 'カード' });
    if (b.dataset.npc) { clearInterval(tick); return chooseNpc(TABI_BY[b.dataset.npc]); }
  };
}

// ---- デッキを つくる：① 色 → ② 3しゅるい → できあがり ----
function colorPick() {
  if (!check()) return timeUp();
  lookFull();
  app().innerHTML = `<main class="zukan construct pb oripa pop tb tb-col">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ もどる</button></div>
    <h2>デッキを つくる ①　色を えらぶ</h2>
    <p class="pb-guide">${ruby('色を 1つ えらんでね。その 色の もって いる カードで デッキを つくるよ。2色の カードは、どちらの 色を えらんでも つかえるよ。')}</p>
    <ul class="tb-cols">${TABI_COLS.map((c) => { const n = tabiPool(S().cards, c).length; return `<li><button type="button" class="btn tb-colbtn m-${c}" data-col="${c}"><i class="pip m-${c}">${COLOR_NAME[c]}</i><b>${COLOR_NAME[c]}</b><small>もって いる ${n}しゅるい${n < TABI_KINDS ? `（たりない ${TABI_KINDS - n}しゅるいは きほんカード）` : ''}</small></button></li>`; }).join('')}</ul>
  </main>`;
  app().onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.back) return menu(); if (b.dataset.col) return cardPick(b.dataset.col, []); };
}
function cardPick(col, sel) {
  if (!check()) return timeUp();
  lookFull();
  const pool = tabiPool(S().cards, col), need = Math.min(TABI_PICK, pool.length);
  app().innerHTML = `<main class="zukan construct pb oripa pop tb tb-pick" data-col="${col}">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ 色を えらびなおす</button></div>
    <h2>デッキを つくる ②　${COLOR_NAME[col]}の カードを ${TABI_PICK}しゅるい えらぶ</h2>
    <p class="pb-guide">${ruby(`いれたい カードを ${TABI_PICK}しゅるい えらんでね（のこりの ${TABI_KINDS - TABI_PICK}しゅるいは ${COLOR_NAME[col]}の カードから ランダム。ぜんぶ 2まいずつ）。「？」で こうかを 見られるよ。`)}</p>
    <p class="tb-count" id="tb-count">えらんだ <b>${sel.length}</b> / ${need}</p>
    ${pool.length ? `<div class="tb-pool" id="tb-pool">${pool.map((id) => `<div class="tb-pc ${sel.includes(id) ? 'on' : ''}"><button type="button" class="tb-pcard" data-pick="${esc(id)}" aria-pressed="${sel.includes(id)}">${cardFace(BY_ID[id])}</button><button type="button" class="tb-q" data-info="${esc(id)}" aria-label="こうかを 見る">？</button></div>`).join('')}</div>` : `<p class="tb-none">${COLOR_NAME[col]}の カードを まだ もって いないよ。ぜんぶ きほんカードの デッキに なるよ。</p>`}
    <div class="row-btns"><button type="button" class="btn primary" data-make="1" ${sel.length === need ? '' : 'disabled'}>この ${need}しゅるいで つくる</button></div>
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) return colorPick();
    if (b.dataset.info) return sheet(fullCard(BY_ID[b.dataset.info]), [{ label: 'とじる', value: 1, kind: 'primary' }], { title: 'カード' });
    if (b.dataset.pick) { const id = b.dataset.pick, i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else if (sel.length < need) sel.push(id); return cardPick(col, sel); }
    if (b.dataset.make) return make(col, sel);
  };
}
async function make(col, sel) {
  if (!check()) return timeUp();
  const t = T(); t.deck = tabiDeck(S().cards, col, sel); C.save();
  try { sfx.unlock?.(); } catch { /* おとが なくても よい */ }
  await sheet(`<p>${COLOR_NAME[col]}の デッキが できたよ！（${TABI_KINDS}しゅるい × ${TABI_COPIES}まい）</p>${t.deck.basic ? `<p class="zk-note">もって いる カードが たりない ${t.deck.basic}しゅるいは、${COLOR_NAME[col]}の きほんカードに したよ。</p>` : ''}`,
    [{ label: 'OK', value: 1, kind: 'primary' }], { title: 'デッキ かんせい' });
  return menu();
}

// ---- たびびとを えらぶ → しょうぶ ----
async function chooseNpc(n) {
  if (!check()) return timeUp();
  await tabiSay(n, 'pick');
  const v = await sheet(`<div class="tb-vs"><img src="${npcArt(n)}" alt="" draggable="false"><p><b>${esc(n.who)}</b>（${COLOR_NAME[n.col]}の デッキ・つよさ ${'★'.repeat(n.lv)}）</p><p>${stars(n)}・かつと せいちょうポイント ＋${TABI_GP.win}（3回めは ＋${TABI_GP.legend} と レジェンドカード）</p></div>`,
    [{ label: 'しょうぶ する', value: 1, kind: 'primary' }, { label: 'やめる', value: 0 }], { title: `${n.who}と しょうぶ` });
  if (!v) return menu();
  if (!check()) return timeUp();
  return battle(n);
}
function battle(n) {
  lookFull();
  const said = {}; let turns = 0;
  startBattle({
    deck: tabiCards(T().deck), floor: pvp({ deck: npcDeck(n), name: n.who, life: 20, first: 'P' }), diff: 'normal', floorName: `たびびと ${n.who}`,
    quit: { label: 'たびびとの ちょうせんへ もどる', note: 'しょうぶを やめて もどる？ この たびびとには また いどめるよ。', go: () => menu() },
    hook: {
      turn: (s) => { turns++; const sc = tabiTurnScene(turns, s.P.life, s.E.life, said); if (!sc) return null; said[sc] = 1; return tabiSay(n, sc); },
      over: (s) => (s.over === 'win' ? tabiSay(n, 'meEnd') : s.over === 'lose' ? tabiSay(n, 'foeEnd') : null),
    },
    onEnd: (r) => end(n, r),
  });
}
async function end(n, r) {
  const s = S();
  if (!r.win) {
    await tabiSay(n, 'lose');
    await sheet(`<p>${esc(n.who)}に まけて しまった。デッキを つくりなおして、また いどもう！</p>`, [{ label: 'つぎへ', value: 1, kind: 'primary' }], { title: r.draw ? 'ひきわけ' : 'まけて しまった', dismiss: false });
    return menu(); // 時間ぎれなら menu が おしらせする
  }
  // かち：さきに ぜんぶ のこす。コインは ない・せいちょうポイント
  const g = tabiWin(T(), n.id);
  s.gp += g.gp; C.earn?.(0, g.gp);
  if (g.legend) { s.cards[g.legend] = (s.cards[g.legend] || 0) + 1; s.fresh = 1; }
  C.save();
  await tabiSay(n, 'win');
  await sheet(`<p><b>${esc(n.who)}</b>に かった！（${Math.min(g.n, TABI_NEED)}／${TABI_NEED}${g.n > TABI_NEED ? `・${g.n}回め` : ''}）</p><p class="what">せいちょうポイント ＋${g.gp}（いま ${s.gp}）</p>`,
    [{ label: 'つぎへ', value: 1, kind: 'primary' }], { title: 'かった！', dismiss: false });
  if (g.legend) {
    await tabiSay(n, 'legend');
    await sheet(`<div class="ante-card legend tb-legend">${fullCard(BY_ID[g.legend])}</div><p>${esc(n.who)}の 分身（ぶんしん）の レジェンドカードを もらった！ カードバインダーに ずっと のこるよ。</p>`,
      [{ label: 'やったね！', value: 1, kind: 'primary' }], { title: 'レジェンド ゲット！', dismiss: false });
  }
  return menu();
}
// テスト用（#dbg）：バトルの けっかを じかに つかう
export const tabiTestEnd = (ctx, id, win) => { C = ctx; return end(TABI_BY[id], { win: !!win, draw: false }); };
