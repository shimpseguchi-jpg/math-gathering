// ろうそくの森（2026-12-02 第36弾・第1段。TCGモード。docs/SANSU_ORIPA.md 36章）：きまりと データは js/data/candlewood.js、バトルは ui/easybattle.js（easyFight）
// ながれ：はじめる（バトルポイント 1点）→ 色を えらぶ（1色か 2色）→ 図書館（レジェンドを 1まい かりる）→ 2まいから 1まい × 4回 → 7人と 連戦
//   勝つと 2まいから 1まい デッキに 入る。まけたら おわり。ランの ようすは セーブの cw.run（1つ）。おわったら けして、ベスト（勝った かず）だけ のこす
//   バトルの とちゅうで アプリを とじた ときは、その バトルを はじめから（ランは つづく）
import { BY_ID } from '../data/cards.js';
import { PB_FACES } from '../data/pbfaces.js';
import { CW_RULES, CW, CW_COLS, CW_COL_NAME, CW_FOES, cwFoe, startDeck, offer2, libraryOf } from '../data/candlewood.js';
import { CW_SPELLS, CW_ABIL, fxText, fxShort } from '../data/cwspells.js';
import { easyPT } from '../engine/easy.js';
import { CW_HOOKS, canCast, cast, targetsOf, needsTarget, tapMax, setNamer } from '../engine/cwspell.js';
import { easyFight } from './easybattle.js';
import { sheet, esc, ruby, noRuby, info, toast, fullCard, byColorCost, richText, colorClass, RAR } from './view.js';
import { CARD_ART } from '../data/cardart.js';
import { sfx } from './sfx.js';

// 第41弾：えらぶ 場面（図書館・ドラフト・ごほうび）と デッキの カードは 効果の 文も 出す（TCGモード。がくしゅうモードの「文を 出さない」は かからない）
//   P/T は 1つ だけ：カードの 右下に この 森で つかう 数（easyPT。＊ などは 数に なおした もの）。下の「コスト・P/T」の 行は なくした
const textCard = (d) => { const [p, t] = pt(d.id); return fullCard(d, { plain: false }).replace(/ data-term="[^"]*"/g, '').replace(/<b class="fc-pt">[^<]*<\/b>/, `<b class="fc-pt">${p}/${t}</b>`); };
let C = null; // { app, get, save, back, bp, look }
const S = () => C.get();
const app = () => C.app();
const W = () => { const s = S(); s.cw ||= { best: 0, runs: 0, clears: 0, run: null }; return s.cw; };
const R = () => W().run;
const save = () => C.save();
const MAIN = 'zukan construct pb oripa pop cw cw-in'; // cw-in：中みを 上から じゅんに ずらして 出す（第41弾）

export function cwMenu(ctx) { C = ctx; C.look?.(); return menu(); }

const pt = (id) => easyPT(BY_ID[id]);
// 第42弾：森で はたらく 効果（呪文の 効果表・青子と 有珠の 魔力カウンター）。カードの 下に 出す
const isSp = (id) => !!CW_SPELLS[id];
const fxLine = (id) => (fxText(id) ? `<span class="cw-fxt"><b>${isSp(id) ? '森の 効果' : '森の ちから'}</b>${ruby(fxText(id))}</span>` : '');
const stat = (id) => { const d = BY_ID[id]; if (isSp(id)) return `コスト ${d.cost}・呪文`; const [p, t] = pt(id); return `コスト ${d.cost}・${p}/${t}`; };
const faceImg = (f) => { const src = PB_FACES[f.id]; return src ? `<img class="pb-face eb-face" src="${src}" alt="" width="96" height="96">` : ''; };
const nav = (label, attr) => `<div class="nav-row"><button type="button" class="btn ghost nav-back" ${attr}>◀ ${label}</button></div>`;
const head = (sub, title) => `<div class="oripa-head"><div><p class="pop-mode">${sub}</p><h2 class="oripa-title">${title}</h2></div></div>`;
const colChips = (cols) => cols.map((c) => `<i class="cw-col c-${c}">${CW_COL_NAME[c]}</i>`).join('');
// えらぶ カード（大きめ）
// えらぶ カード：名前・コスト・絵・タイプ・効果の 文・P/T（1つ）。第42弾：呪文と 青子・有珠は「森の 効果／森の ちから」も（呪文に P/T は ない）。せまい はばでも 文が ぜんぶ 読める よう 文の ところは 切らない
const noTerm = (h) => h.replace(/ data-term="[^"]*"/g, '');
const pickCard = (id, attr) => {
  const d = BY_ID[id], i = info(d), [p, t] = pt(id), art = CARD_ART[id];
  return `<button type="button" class="cw-pick ${colorClass(d)} ${d.rar === 'L' ? 'legend' : ''} ${isSp(id) ? 'spell' : ''}" ${attr}>
    <span class="cw-tc-h"><b class="cw-tc-cost">${d.cost}</b><span class="cw-tc-name">${ruby(i.name)}</span></span>
    ${art ? `<span class="cw-tc-art"><img src="${art}" alt="" draggable="false"></span>` : ''}
    <span class="cw-tc-type">${noTerm(richText(i.type))}${d.rar && d.rar !== 'B' ? `・${RAR[d.rar]}` : ''}</span>
    <span class="cw-tc-text">${i.text ? noTerm(richText(i.text)) : 'とくべつな のうりょくは ない'}</span>
    ${fxLine(id)}
    ${isSp(id) ? '' : `<b class="cw-tc-pt" aria-label="パワー ${p}・タフネス ${t}">${p}/${t}</b>`}
  </button>`;
};
const fxNote = `<p class="cw-fx">${ruby('※ クリーチャーは コストと パワー／タフネス だけ（効果の 文は カードの せつめい）。呪文と「森の ちから」は 下の 文の とおり はたらくよ')}</p>`;
// 2まいから 1まい：あいだに「どっち？」
const two = (ids) => `<div class="cw-picks cw-two">${pickCard(ids[0], `data-take="${esc(ids[0])}"`)}<i class="cw-or" aria-hidden="true">どっち？</i>${pickCard(ids[1], `data-take="${esc(ids[1])}"`)}</div>`;
// ドラフトの 4かい：えらんだ ぶんだけ ともる
const pips = (n) => `<ol class="cw-pips" aria-label="ドラフト ${n + 1} / ${CW.draft}">${Array.from({ length: CW.draft }, (_, i) => `<li class="${i < n ? 'done' : i === n ? 'now' : ''}"></li>`).join('')}</ol>`;
// 第41弾：見せ方だけ（夜の 森と ろうそくの あかり）。きまり・ながれ・数は かえない
// ろうそく 1本（done：ともった・now：ゆれて いる（いまの あいて）・just：いま ともった・out：きえた・なし：まだ）
const candle = (st = '') => `<i class="cw-candle ${st}" aria-hidden="true"></i>`;
// 森の みち：7人 ＝ 7本の ろうそく。勝った ぶんだけ ともる。さいごの 1本は ボス
const trail = (wins, { id = '', now = true, just = -1, out = -1, cls = '' } = {}) => `<ol class="cw-path ${cls}"${id ? ` id="${id}"` : ''} aria-label="${wins}人 勝った（${CW.foes}人 中）">${CW_FOES.map((f, i) => {
  const st = i === out ? 'out' : i === just ? 'done just' : i < wins ? 'done' : i === wins && now ? 'now' : '';
  return `<li class="${st}${f.boss ? ' boss' : ''}" data-i="${i}">${candle(st)}<span>${i < wins && i !== out ? '★' : i + 1}</span></li>`;
}).join('')}</ol>`;
const leftTxt = (wins) => (CW.foes - wins === 1 ? 'あと 1人 勝てば 森を ぬける！' : `あと ${CW.foes - wins}人 勝てば 森を ぬける`);
// じゅんびの 3つの ステップ（色 → 図書館 → ドラフト）
const steps = (n) => `<ol class="cw-steps" aria-label="じゅんび ${n} / 3">${['色', '図書館', 'ドラフト'].map((t, i) => `<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'now' : ''}"><b>${i + 1 < n ? '✓' : i + 1}</b>${ruby(t)}</li>`).join('')}</ol>`;
const deckHTML = (ids) => `<div class="cw-deck" id="cw-deck">${[...ids].sort((a, b) => byColorCost(BY_ID[a], BY_ID[b])).map((id) => { const [p, t] = pt(id); return `<button type="button" class="cw-dcard ${isSp(id) ? 'spell' : ''}" data-see="${esc(id)}"><b>${BY_ID[id].cost}</b><span>${ruby(BY_ID[id].name)}</span><i>${isSp(id) ? esc(fxShort(id)) : `${p}/${t}`}</i></button>`; }).join('')}</div>`;

// ---- 入口 ----
function menu() {
  const w = W(), r = w.run, bpOk = !C.bp || C.bp.ok();
  app().innerHTML = `<main class="${MAIN} cw-menu">
    ${nav('TCGモードへ', 'data-back="1"')}
    <div class="cw-hero">${head('TCGモード', 'ろうそくの森')}${candle('now')}${candle('done')}${candle('now')}</div>
    <p class="pb-guide">${ruby('手札は いつも 2まい。うすい デッキで 森の 7人と 連戦しよう。勝つたびに カードが 1まい ふえる。まけたら おしまい！（クリーチャーは コストと パワー／タフネス だけ。呪文は「森の 効果」が はたらくよ）')}</p>
    <ul class="pb-stats cw-stats"><li><span>ベスト</span><b id="cw-best">${w.best}</b><small>人 / 7人</small></li><li><span>ちょうせん</span><b>${w.runs}</b><small>かい</small></li><li><span>森を ぬけた</span><b>${w.clears}</b><small>かい</small></li></ul>
    ${r ? `<section class="cw-runcard"><p class="cw-now">ちょうせん中：${colChips(r.cols || [])} ${r.deck ? `${r.wins}人 勝った・デッキ ${r.deck.length}まい` : 'じゅんびの とちゅう'}</p>
      ${r.deck ? `${trail(r.wins)}<p class="cw-left">${ruby(leftTxt(r.wins))}</p>` : ''}</section>
      <div class="row-btns"><button type="button" class="btn primary" data-cont="1">つづきから</button><button type="button" class="btn" data-give="1">あきらめる</button></div>`
    : `<section class="cw-runcard cw-bestcard"><p class="cw-now">${ruby('ベスト')}：${w.best}人 / ${CW.foes}人</p>${trail(w.best, { now: false })}</section>
    ${C.bp ? C.bp.html() : ''}<div class="row-btns"><button type="button" class="btn primary" data-start="1" ${bpOk ? '' : 'disabled'}>はじめる<small>バトルポイント 1</small></button></div>`}
  </main>`;
  if (!r) C.bp?.watch(menu, 'main.cw-menu');
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) return C.back();
    if (b.dataset.start) { if (C.bp && !C.bp.take()) return menu(); W().run = { step: 'color', cols: [], drafts: [], wins: 0 }; W().runs++; save(); sfx.tap?.(); return go(); }
    if (b.dataset.cont) return go();
    if (b.dataset.give) { const v = await sheet('<p>この ちょうせんを あきらめる？（ここまでの 勝ちは ベストに のこるよ）</p>', [{ label: 'あきらめる', value: 1, kind: 'primary' }, { label: 'やめる', value: 0 }], { title: 'ろうそくの森' }); if (v) endRun(false); }
  };
}
// いまの ステップの 画面へ
function go() {
  const r = R(); if (!r) return menu();
  const scr = { color: colorScr, lib: libScr, draft: draftScr, map: mapScr, reward: rewardScr }[r.step];
  return scr ? scr() : menu();
}

// ---- 1. 色 ----
function colorScr() {
  const r = R(); let sel = [...(r.cols || [])];
  let first = true; // 2かいめ から（色を おした あと）は ずらして 出さない
  const draw = () => {
    app().innerHTML = `<main class="${first ? MAIN : MAIN.replace(' cw-in', '')} cw-color">
      ${nav('ろうそくの森へ', 'data-menu="1"')}
      ${head('ろうそくの森　1 / 3', '色を えらぶ')}${steps(1)}
      <p class="pb-guide">${ruby('1色か 2色。えらんだ 色の クリーチャーだけが 出て くるよ。')}</p>
      <div class="cw-cols">${CW_COLS.map((c) => `<button type="button" class="cw-colbtn c-${c} ${sel.includes(c) ? 'on' : ''}" data-col="${c}" aria-pressed="${sel.includes(c)}">${candle(sel.includes(c) ? 'now' : '')}<span>${CW_COL_NAME[c]}</span></button>`).join('')}</div>
      <p class="cw-hint" id="cw-colsel">${sel.length ? `${sel.map((c) => CW_COL_NAME[c]).join('と ')}（はじめの カード：${sel.length === 1 ? '3しゅるい × 2まい' : '3まいずつ'}）` : 'まだ えらんで いないよ'}</p>
      <div class="row-btns"><button type="button" class="btn primary" data-ok="1" ${sel.length ? '' : 'disabled'}>これで けってい</button></div>
    </main>`;
    first = false;
  };
  draw();
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.menu) return menu();
    if (b.dataset.ok) { r.cols = sel; r.step = 'lib'; save(); return go(); }
    const c = b.dataset.col; if (!c) return;
    if (sel.includes(c)) sel = sel.filter((x) => x !== c); else if (sel.length < 2) sel.push(c); else return toast('2色まで だよ。どれかを はずしてね');
    draw();
  };
}

// ---- 2. 図書館 ----
function libScr() {
  const r = R(), legs = libraryOf(S().cards);
  app().innerHTML = `<main class="${MAIN} cw-lib">
    ${nav('ろうそくの森へ', 'data-menu="1"')}
    ${head('ろうそくの森　2 / 3', '図書館（としょかん）')}${steps(2)}
    <p class="pb-guide">${ruby('もって いる レジェンドを 1まい かりて デッキに 入れよう（かりても へらないよ。この ちょうせん だけ。色は ちがっても だいじょうぶ）')}</p>
    ${legs.length ? `<div class="cw-picks cw-libs">${legs.map((d) => pickCard(d.id, `data-leg="${esc(d.id)}"`)).join('')}</div>` : '<p class="cw-none">まだ レジェンドの クリーチャーを もって いないよ。パックで あつめよう！</p>'}
    ${legs.length ? fxNote : ''}
    <div class="row-btns"><button type="button" class="btn" data-noleg="1">かりないで すすむ</button></div>
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.menu) return menu();
    if (b.dataset.leg || b.dataset.noleg) { r.leg = b.dataset.leg || null; r.step = 'draft'; r.offer = null; save(); return go(); }
  };
}

// ---- 3. ドラフト（2まいから 1まい × 4）----
function draftScr() {
  const r = R();
  if (!r.offer) { r.offer = offer2(r.cols); save(); }
  app().innerHTML = `<main class="${MAIN} cw-draft">
    ${nav('ろうそくの森へ', 'data-menu="1"')}
    ${head(`ろうそくの森　3 / 3　ドラフト ${r.drafts.length + 1} / ${CW.draft}`, '1まい えらぶ')}${steps(3)}
    <p class="pb-guide">${ruby('どちらか 1まいを デッキに 入れよう。')}</p>
    ${pips(r.drafts.length)}
    ${two(r.offer)}
    ${fxNote}
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.menu) return menu();
    const id = b.dataset.take; if (!id) return;
    r.drafts.push(id); r.offer = null; sfx.tap?.();
    if (r.drafts.length >= CW.draft) { r.deck = [...startDeck(r.cols), ...(r.leg ? [r.leg] : []), ...r.drafts]; r.step = 'map'; }
    save(); return go();
  };
}

// ---- 4. 森の みち（つぎの あいて・デッキ）----
function mapScr() {
  const r = R(), f = CW_FOES[r.wins];
  app().innerHTML = `<main class="${MAIN} cw-map">
    ${nav('ろうそくの森へ', 'data-menu="1"')}
    ${head(`ろうそくの森　${colChips(r.cols)}`, `${r.wins + 1}人目 / ${CW.foes}人`)}
    ${trail(r.wins, { id: 'cw-path' })}
    <p class="cw-left">${ruby(leftTxt(r.wins))}</p>
    <section class="cw-foe${f.boss ? ' boss' : ''}"><b class="cw-fface">${faceImg(f)}</b><div><p class="cw-fname">${ruby(f.who)}${f.boss ? '<i class="cw-boss">さいご</i>' : ''}</p><p class="cw-fsub">${ruby(f.theme)}・${colChips(f.cols.split(''))}・ライフ <b>${f.life}</b></p></div></section>
    <div class="row-btns"><button type="button" class="btn primary" data-fight="1">たたかう</button></div>
    <h3 class="cw-dh">じぶんの デッキ（${r.deck.length}まい・ライフ ${CW_RULES.life}・手札 ${CW_RULES.hand}まい）</h3>
    ${deckHTML(r.deck)}
  </main>`;
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.menu) return menu();
    if (b.dataset.see) return see(b.dataset.see);
    if (b.dataset.fight) return fight();
  };
}
async function see(id) {
  const d = BY_ID[id], [p, t] = pt(id);
  const line = isSp(id) ? `<p class="eb-stat">ろうそくの森では コスト <b>${d.cost}</b> の 呪文。森の 効果：${ruby(fxText(id))}</p>`
    : `<p class="eb-stat">${ruby(`ろうそくの森の バトルで はたらくのは コストと パワー／タフネス（カードの 右下 ${p}/${t}）だけ。`)}${CW_ABIL[id] ? `森の ちから：${ruby(fxText(id))}` : ruby('効果は はたらかない')}</p>`;
  await sheet(`<div class="ante-card ${d.rar === 'L' ? 'legend' : ''}">${isSp(id) ? fullCard(d, { plain: false }).replace(/ data-term="[^"]*"/g, '') : textCard(d)}</div>${line}`, [{ label: 'とじる', value: 0, kind: 'primary' }], { title: 'カード' });
}
// バトルの「？」：森の カード（トークンは P/T だけ）
async function bSee(c) {
  if (c.def) return sheet(`<p class="eb-stat">${esc(noRuby(c.def.name))}（トークン）：パワー <b>${c.p}</b>・タフネス <b>${c.t}</b></p>`, [{ label: 'とじる', value: 0, kind: 'primary' }], { title: 'カード' });
  if (c.mp) toast(`魔力カウンター ${c.mp}こ`);
  return see(c.id);
}
// 第42弾：呪文を となえる（対象を えらぶ ものは シートで えらぶ。やめたら なにも しない）
const cNm = (c) => noRuby(info(c.def || BY_ID[c.id]).name);
setNamer(cNm);
async function castUI(s, c) {
  let tg = [];
  if (needsTarget(c)) {
    const opts = targetsOf(s, 'P', c), max = Math.max(1, tapMax(c));
    for (let i = 0; i < max; i++) {
      const left = opts.filter((u) => !tg.includes(u)); if (!left.length) break;
      const lab = (u) => { if (u === 'face') return `あいて（ライフ ${s.E.life}）`; const x = [...s.P.bf, ...s.E.bf].find((y) => y.uid === u); return `${s.P.bf.includes(x) ? 'じぶんの' : 'あいての'} ${cNm(x)}（${x.p}/${x.t}${x.dmg ? `・ダメージ ${x.dmg}` : ''}）`; };
      const v = await sheet(`<p><b>${esc(cNm(c))}</b>：${ruby(fxText(c.id))}</p><p>${i ? 'もう 1体 えらぶ？' : 'どれに つかう？'}</p>`,
        [...left.map((u) => ({ label: lab(u), value: String(u) })), i ? { label: 'これで いい', value: 'ok', kind: 'primary' } : { label: 'やめる', value: 'no' }], { title: '呪文の 対象', cls: 'cw-tgt' });
      if (v === 'no' || v == null) return null;
      if (v === 'ok') break;
      tg.push(v === 'face' ? 'face' : +v);
    }
    if (!tg.length) return null;
  }
  return cast(s, 'P', c, tg);
}
const why = (s, c) => (c.cost > s.P.mana ? `マナが たりないよ（コスト ${c.cost}・のこり ${s.P.mana}）` : 'いまは つかえる 相手が いないよ');

// ---- バトル ----
function fight() {
  const r = R(), foe = cwFoe(r.wins);
  easyFight({ app: C.app, get: C.get, save: C.save, bp: null }, foe, {
    rules: { ...CW_RULES, deck: r.deck, spells: CW_HOOKS }, cls: 'cw-battle',
    head: `<div class="cw-bhead"><span class="cw-bn">${ruby('ろうそくの森')}<b>${r.wins + 1}</b>人目 / ${CW.foes}人</span>${trail(r.wins, { cls: 'mini' })}</div>`,
    spell: { canCast: (s, c) => canCast(s, 'P', c), cast: castUI, short: (c) => fxShort(c.id), why }, detail: bSee,
    quitText: '<p>バトルを やめると、この ちょうせんは おしまい（まけ）だよ。やめる？</p>',
    onQuit: () => endRun(false),
    onEnd: (win, s) => (win ? won(s) : endRun(false, s)),
  });
}
function won(s) {
  const r = R(); r.wins++;
  if (r.wins >= CW.foes) return endRun(true, s);
  r.step = 'reward'; r.offer = offer2(r.cols); save();
  return rewardScr(s);
}
// ---- 5. ごほうび（2まいから 1まい）----
function rewardScr(s = null) {
  const r = R();
  if (!r.offer) { r.offer = offer2(r.cols); save(); }
  app().innerHTML = `<main class="${MAIN} cw-reward">
    ${head('ろうそくの森', `${r.wins}人目に 勝った！`)}
    ${trail(r.wins, { now: false, just: s ? r.wins - 1 : -1 })}
    <p class="cw-left">${ruby(leftTxt(r.wins))}</p>
    ${s?.judged ? `<p class="eb-judge">10ターン おわり！ ライフ ${s.P.life} たい ${s.E.life}</p>` : ''}
    <p class="pb-guide">${ruby('ごほうび：どちらか 1まいを デッキに 入れよう。')}</p>
    ${two(r.offer)}
    ${fxNote}
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const id = b.dataset.take; if (!id) return;
    r.deck.push(id); r.offer = null; r.step = 'map'; save(); sfx.tap?.();
    return go();
  };
}
// ---- おわり：ランを けして ベストだけ のこす ----
function endRun(clear, s = null) {
  const w = W(), r = w.run, wins = r?.wins || 0, best0 = w.best;
  w.best = Math.max(w.best, wins); if (clear) w.clears++;
  w.run = null; save();
  app().innerHTML = `<main class="${MAIN} cw-end ${clear ? 'win' : 'lose'}">
    ${nav('ろうそくの森へ', 'data-menu="1"')}
    <div class="cw-endbig">${clear ? `${candle('done')}${candle('done')}${candle('done')}` : candle('out')}</div>
    <h2 class="eb-result" id="cw-result">${clear ? '森を ぬけた！' : 'ここまで…'}</h2>
    ${trail(wins, { now: false, out: clear ? -1 : wins })}
    ${s?.judged ? `<p class="eb-judge">10ターン おわり！ ライフ ${s.P.life} たい ${s.E.life}</p>` : ''}
    <p class="cw-endsum" id="cw-endsum">${wins}人に 勝った（ベスト ${w.best}人${w.best > best0 ? '・きろく こうしん！' : ''}）</p>
  </main>`;
  if (clear) sfx.rare?.(); else sfx.tap?.();
  app().onclick = (e) => { const b = e.target.closest('button'); if (b?.dataset.menu) return menu(); };
}
// テスト用
export const cwPeek = () => ({ cw: JSON.parse(JSON.stringify(W())), screen: document.querySelector('main.cw')?.className || '' });
