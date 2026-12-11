// かんたんバトル（合体版の がくしゅうモードの 中。2026-11-30）：ルールは engine/easy.js
// がくしゅうモードの やくそく：この 画面では「TCGモード」に ふれない。ごほうびは コインだけ（カード・せいちょうポイントは なし）
import { BY_ID } from '../data/cards.js';
import { PB_FACES } from '../data/pbfaces.js';
import { trialPack, TRIAL_LEGENDS } from '../data/packbattle.js';
import { EASY, EASY_FOES, easyPT, isCreature, easyStart, canPlay, play, canAttack, declare, blockersOf, resolve, endTurn, aiPlays, aiAttackers, aiBlock } from '../engine/easy.js';
import { sheet, esc, ruby, info, fullCard, toast, cardFace as face0, byColorCost } from './view.js';
import { cutIn, hasArt, cutClear } from './cutin.js';
import { sfx } from './sfx.js';
import { addEarn } from '../data/totals.js'; // 第30弾

// 小さい カードの キーワードの 札は ことばの せつめい（長おし・2回タップ）を 出さない（かんたんバトルでは キーワードを つかわない。くわしくは「？」で）
const cardFace = (d) => face0(d).replace(/ data-term="[^"]*"/g, '');
// まつ 時間（あいての うごきを 見せる）。テスト（自動の ブラウザ）では みじかく
const WAIT = () => (navigator.webdriver ? 40 : 550);
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

let C = null; // { app, get, save, back }
const S = () => C.get();
const app = () => C.app();
const data = () => { const s = S(); s.easy ||= { pick: [], wins: {} }; s.easy.wins ||= {}; s.easy.pick = (s.easy.pick || []).filter((id) => BY_ID[id] && isCreature(BY_ID[id])); return s.easy; };
// えらべる はんい：がくしゅうモードの バインダーと おなじ 264しゅるい（おためしパックで 手に 入る カード）の うち、もって いる カード
const range = () => new Set([...trialPack().ids, ...TRIAL_LEGENDS]);
const owned = () => { const r = range(), s = S(); return [...r].filter((id) => BY_ID[id] && (s.cards[id] || 0) > 0).map((id) => BY_ID[id]).sort(byColorCost); };
const pickOk = () => { const own = new Set(owned().map((d) => d.id)); const p = data().pick; return p.length === EASY.kinds && p.every((id) => own.has(id)); };

export function easyMenu(ctx) { C = ctx; return menu(); }
// 第36弾：ろうそくの森（TCGモード）から バトル だけ つかう。opts：{ rules（engine/easy.js の きまり。deck も）, onEnd(win, s), onQuit(), quitText, cls, endLabel, head（第41弾：「やめる」の よこに 出す HTML）}
//   バトルポイント・コインの ごほうび・かんたんバトルの メニューには ふれない（ろうそくの森が じぶんで あつかう）
//   第42弾（ろうそくの森 第2段）：spell（呪文）{ canCast(s, c), cast(s, c)（対象えらびも。ことばの ならび か null）, short(c)（手札の 下の みじかい ことば）, why(s, c)（となえられない わけ）}・detail(c)（カードの くわしく）
//   トークン（c.def）・魔力カウンター（c.mp）・＋1/＋1カウンター（c.ctr）も ここで 見せる。がくしゅうモード（opts なし）では どれも 出ない
export function easyFight(ctx, foe, opts) { C = ctx; battle(foe, opts); }
const defOf = (c) => c.def || BY_ID[c.id];

function face(f) { const src = PB_FACES[f.id]; return src ? `<img class="pb-face eb-face" src="${src}" alt="" width="96" height="96" onerror="this.replaceWith(document.createTextNode('${f.n}'))">` : `${f.n}`; }

function menu() {
  document.title = `かんたんバトル｜${document.title.split('｜').pop()}`;
  const E = data(), deckOk = pickOk(), bpOk = !C.bp || C.bp.ok(), ok = deckOk && bpOk; // 第27弾：バトルポイントが ない ときは たたかえない
  app().innerHTML = `<main class="zukan construct pb oripa pop eb eb-menu">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ ホームへ</button></div>
    <div class="oripa-head"><div><p class="pop-mode">がくしゅうモード</p><h2 class="oripa-title">かんたんバトル</h2></div></div>
    <p class="pb-guide">${ruby('あつめた クリーチャーを 5しゅるい えらんで たたかおう。つかうのは コストと パワー／タフネス だけ！')}</p>
    <section class="eb-deck">
      <h3>じぶんの デッキ <small>（5しゅるい × 2まい ＝ 10まい）</small></h3>
      <div class="eb-picked" id="eb-picked">${E.pick.length ? E.pick.map((id) => `<div class="eb-mini">${cardFace(BY_ID[id])}</div>`).join('') : '<p class="eb-none">まだ えらんで いないよ</p>'}</div>
      <button type="button" class="btn primary eb-pickbtn" data-pick="1">デッキを えらぶ</button>
    </section>
    ${C.bp ? C.bp.html() : ''}
    <ol class="eb-foes">${EASY_FOES.map((f, n) => `<li><button type="button" class="pop-panel eb-foe" data-foe="${n}" ${ok ? '' : 'disabled'}>
      <b class="pop-ico">${face({ ...f, n: n + 1 })}</b>
      <span><i class="st-title">${ruby(f.who)}</i><small>${f.level}・ライフ ${f.life}・かつと ＋${f.coins}コイン</small></span>
      <em>${E.wins[f.id] ? `${E.wins[f.id]}かい かった` : 'まだ'}</em></button></li>`).join('')}</ol>
    ${deckOk ? '' : '<p class="eb-hint">デッキを えらぶと たたかえるよ</p>'}
  </main>`;
  C.bp?.watch(menu, 'main.eb-menu');
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) return C.back();
    if (b.dataset.pick) return picker();
    if (b.dataset.foe != null) return battle(EASY_FOES[+b.dataset.foe]);
  };
}

// デッキを えらぶ：クリーチャー だけ えらべる（ほかは グレー）。5しゅるい
function picker() {
  const all = owned(); let sel = data().pick.filter((id) => all.some((d) => d.id === id));
  const draw = () => {
    app().innerHTML = `<main class="zukan construct pb oripa pop eb eb-pickscr">
      <div class="nav-row"><button type="button" class="btn ghost nav-back" data-cancel="1">◀ もどる</button></div>
      <div class="oripa-head"><div><p class="pop-mode">かんたんバトル</p><h2 class="oripa-title">デッキを えらぶ</h2></div></div>
      <p class="pb-guide">${ruby('クリーチャーを 5しゅるい えらんでね。2まいずつ 入って 10まいの デッキに なるよ。')}</p>
      <p class="eb-count" id="eb-count"><b>${sel.length}</b> / ${EASY.kinds}しゅるい</p>
      <div class="eb-grid">${all.map((d) => {
        if (!isCreature(d)) return `<button type="button" class="eb-opt eb-no" data-no="${esc(d.id)}" disabled aria-disabled="true">${cardFace(d)}<small>クリーチャーでは ない</small></button>`;
        const [p, t] = easyPT(d), on = sel.includes(d.id);
        return `<button type="button" class="eb-opt ${on ? 'on' : ''}" data-id="${esc(d.id)}" aria-pressed="${on}">${cardFace(d)}<small>コスト ${d.cost}・${p}/${t}</small></button>`;
      }).join('')}</div>
      <div class="eb-pickacts"><button type="button" class="btn primary" data-ok="1" ${sel.length === EASY.kinds ? '' : 'disabled'}>これで けってい</button></div>
    </main>`;
  };
  draw();
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.cancel) return menu();
    if (b.dataset.ok) { data().pick = [...sel]; C.save(); return menu(); }
    const id = b.dataset.id; if (!id) return;
    if (sel.includes(id)) sel = sel.filter((x) => x !== id);
    else if (sel.length < EASY.kinds) sel.push(id);
    else return toast('5しゅるい えらんで いるよ。どれかを はずしてね');
    draw();
  };
}

// ---- バトル ----
let B = null; // いまの バトル
function cardHTML(c, where) {
  const d = defOf(c), s = B.s, sp = B.opts?.spell;
  const can = where === 'hand' ? (c.spell ? !!sp?.canCast(s, c) : canPlay(s, 'P', c)) : where === 'pbf' ? canAttack(s, 'P', c) : false;
  const cls = ['eb-card', c.tapped ? 'tapped' : '', c.fresh && where !== 'hand' ? 'fresh' : '', can ? 'can' : '', B.hl === c.uid ? 'hl' : ''].join(' ');
  return `<div class="${cls}" data-uid="${c.uid}" data-where="${where}">
    <button type="button" class="eb-main" data-act="${c.uid}" aria-label="${esc(info(d).name)}">${cardFace(d)}</button>
    ${c.spell ? `<span class="eb-fx">${esc(sp?.short(c) || '')}</span>` : `<span class="eb-pt">${c.p}/${c.t}${c.dmg ? `<i class="eb-dmg">−${c.dmg}</i>` : ''}</span>`}${c.mp ? `<i class="eb-mp">魔力 ${c.mp}</i>` : ''}${c.ctr ? `<i class="eb-ctr">＋${c.ctr}</i>` : ''}
    <button type="button" class="eb-info" data-info="${c.uid}" aria-label="くわしく">？</button></div>`;
}
function render(msg) {
  if (msg != null) B.msg = msg;
  const s = B.s, f = B.foe, my = s.who === 'P' && !s.over && !B.busy;
  // 第25弾：イラストの ある クリーチャーが 場に 出た：カットイン（ふつうの バトルと おなじ cutin.js。1バトルで おなじ がわの おなじ カードは 1回。
  // じぶんは 金・そのままの むき、CPU は 赤／紫・左右 はんてん。タップで とばす。うごきを へらす せっていでは ふわっと 出る だけ）。出るのは 絵と 名前 だけ
  for (const side of ['P', 'E']) for (const c of s[side].bf) {
    const k = `${side}:${c.id}`;
    if (!c.def && hasArt(BY_ID[c.id]) && !B.cutSeen.has(k)) { B.cutSeen.add(k); cutIn(BY_ID[c.id], side === 'E'); }
  }
  // 第59弾：がくしゅうモード（opts なし）の バトル画面は、ターンで 画面の 背景の 色が かわる（eb-learn。じぶん：あたたかい 色・あいて：つめたい 色。css/style.css）
  app().innerHTML = `<main class="pb oripa pop eb eb-battle ${s.who === 'E' ? 'foe-turn' : ''} ${B.opts ? B.opts.cls || '' : 'eb-learn'}">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-quit="1" ${B.busy ? 'disabled' : ''}>◀ やめる</button>${B.opts?.head || ''}</div>
    <div class="eb-side eb-eside"><b class="eb-who">${face({ ...f, n: '' })}<span>${ruby(f.who)}</span></b>
      <span class="eb-life" id="eb-elife">ライフ <b>${s.E.life}</b></span><span class="eb-mana" id="eb-emana">マナ ${s.E.mana}/${s.E.max}</span>
      <span class="eb-small">てふだ ${s.E.hand.length}・やまふだ ${s.E.deck.length}</span></div>
    <div class="eb-field" id="eb-efield">${s.E.bf.map((c) => cardHTML(c, 'ebf')).join('') || '<p class="eb-empty">（クリーチャー なし）</p>'}</div>
    <p class="eb-msg" id="eb-msg" role="status">${B.msg || ''}</p>
    <div class="eb-field" id="eb-pfield">${s.P.bf.map((c) => cardHTML(c, 'pbf')).join('') || '<p class="eb-empty">（クリーチャー なし）</p>'}</div>
    <div class="eb-side eb-pside"><span class="eb-turn" id="eb-turn">ターン <b>${s.turn}</b> / ${(s.R || EASY).turns}</span>
      <span class="eb-life" id="eb-plife">ライフ <b>${s.P.life}</b></span><span class="eb-mana" id="eb-pmana">マナ <b>${s.P.mana}</b>/${s.P.max}</span>
      <span class="eb-small">やまふだ ${s.P.deck.length}</span></div>
    <div class="eb-hand" id="eb-hand">${s.P.hand.map((c) => cardHTML(c, 'hand')).join('') || '<p class="eb-empty">（てふだ なし）</p>'}</div>
    <div class="eb-acts"><button type="button" class="btn primary" data-end="1" ${my ? '' : 'disabled'}>ターンを おわる</button></div>
  </main>`;
}
const findC = (uid) => [...B.s.P.hand, ...B.s.P.bf, ...B.s.E.bf].find((c) => c.uid === +uid);
const nm = (c) => info(defOf(c)).name;

function battle(foe, opts = null) {
  if (!opts && C.bp && !C.bp.take()) return menu(); // 第27弾：はじめる ときに バトルポイントを 1点（ボタンは おせない ので ふつうは ここに こない）
  B = { foe, s: opts ? easyStart([], foe, Math.random, opts.rules) : easyStart(data().pick, foe), msg: '', busy: false, hl: null, cutSeen: new Set(), opts };
  cutClear();
  B.render = () => render();
  globalThis.__eb = B; // テスト用（e2e_oripa が ようすを 見る）
  render('きみの ターン！ カードを タップして 出そう');
  app().onclick = (e) => tap(e);
}
async function detail(c) {
  if (B.opts?.detail) return B.opts.detail(c); // 第42弾：ろうそくの森の くわしく（呪文の 森の 効果・トークン・魔力）
  const d = BY_ID[c.id];
  // 第41弾：ろうそくの森（opts）では P/T を カードの 右下 1つに（この バトルの 数）。下の 行に 数を くりかえさない
  await sheet(B.opts ? `<div class="ante-card ${d.rar === 'L' ? 'legend' : ''}">${fullCard(d).replace(/<b class="fc-pt">[^<]*<\/b>/, `<b class="fc-pt">${c.p}/${c.t}</b>`)}</div>
    <p class="eb-stat">この バトルでは コスト <b>${c.cost}</b>・パワー／タフネスは カードの 右下</p>` : `<div class="ante-card ${d.rar === 'L' ? 'legend' : ''}">${fullCard(d)}</div>
    <p class="eb-stat">この バトルでは コスト <b>${c.cost}</b>・パワー <b>${c.p}</b>・タフネス <b>${c.t}</b></p>`,
  [{ label: 'とじる', value: 0, kind: 'primary' }], { title: 'カードの くわしく' });
}
async function tap(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const s = B.s;
  if (b.dataset.info) { const c = findC(b.dataset.info); if (c) await detail(c); return; }
  if (b.dataset.quit && B.opts) { const o = B.opts, v = await sheet(o.quitText || '<p>バトルを やめる？</p>', [{ label: 'やめる', value: 1, kind: 'primary' }, { label: 'つづける', value: 0 }], { title: 'バトル' }); if (v) { B = null; cutClear(); return o.onQuit(); } return; }
  if (b.dataset.quit) { const v = await sheet('<p>バトルを やめる？（コインは もらえないよ）</p>', [{ label: 'やめる', value: 1, kind: 'primary' }, { label: 'つづける', value: 0 }], { title: 'かんたんバトル' }); if (v) { B = null; cutClear(); return menu(); } return; }
  if (B.busy || s.over) return;
  if (b.dataset.end) return enemyTurn();
  const c = findC(b.dataset.act); if (!c) return;
  if (s.P.hand.includes(c) && c.spell) { // 第42弾：ろうそくの森の 呪文
    const sp = B.opts?.spell; if (!sp) return;
    if (!sp.canCast(s, c)) return toast(sp.why(s, c));
    B.busy = true; const m = await sp.cast(s, c); B.busy = false;
    if (!m) return render();
    sfx.flip?.(); render(`${nm(c)}！ ${m.join('・')}`);
    if (s.over) return finish();
    return;
  }
  if (s.P.hand.includes(c)) {
    if (!canPlay(s, 'P', c)) return toast(`マナが たりないよ（コスト ${c.cost}・のこり ${s.P.mana}）`);
    play(s, 'P', c); sfx.flip?.();
    return render(`${nm(c)}を 出した！（出た ターンは こうげき できないよ）`);
  }
  if (s.P.bf.includes(c)) {
    if (c.fresh) return toast('出た ターンは こうげき できないよ');
    if (c.tapped) return toast('この ターンは もう こうげきしたよ');
    declare(s, 'P', c);
    B.busy = true; B.hl = c.uid; render(`${nm(c)}で こうげき！`);
    await nap(WAIT());
    const blk = aiBlock(s, c), r = resolve(s, c, blk);
    B.busy = false; B.hl = null;
    render(result(r, true) + extra(s));
    if (s.over) return finish();
  }
}
// 第42弾：こうげきで おきた 魔力カウンターの できごと（青子の マジックガンナー など）
function extra(s) { const m = s.cwMsg; s.cwMsg = null; return m?.length ? `。${m.join('・')}` : ''; }
function result(r, mine) {
  const a = nm(r.atk);
  if (!r.blk) return mine ? `${a}の こうげき！ あいてに ${r.hit} ダメージ` : `${a}の こうげき！ きみに ${r.hit} ダメージ`;
  const died = r.died.length ? `（${r.died.map(nm).join('と ')}が たおれた）` : '（どちらも たおれない）';
  return `${nm(r.blk)}が ${a}を ブロック！${died}`;
}
async function enemyTurn() {
  const s = B.s;
  B.busy = true;
  if (endTurn(s)) return finish();
  render('あいての ターン');
  await nap(WAIT());
  for (const c of aiPlays(s)) { render(c.spell ? `あいては ${nm(c)}を となえた！ ${(c.fxMsg || []).join('・')}` : `あいては ${nm(c)}を 出した`); await nap(WAIT()); }
  if (s.over) return finish(); // 第42弾：あいての 呪文で きまる ことも
  for (const a of aiAttackers(s)) {
    if (s.over) break;
    declare(s, 'E', a); B.hl = a.uid; render(`${nm(a)}が こうげきして きた！`);
    const can = blockersOf(s, 'P');
    let blk = null;
    if (can.length) {
      const v = await sheet(`<p class="eb-ask"><b>${esc(nm(a))}</b>（パワー ${a.p}・タフネス ${a.t}）が こうげきして きた！</p><p>ブロック する？ しないと ライフが ${a.p} へるよ。</p>`,
        [...can.map((c) => ({ label: `${nm(c)}で ブロック（${c.p}/${c.t}）`, value: c.uid })), { label: 'ブロック しない', value: 0, kind: 'primary' }],
        { title: 'ブロック', cls: 'eb-block' });
      blk = can.find((c) => c.uid === v) || null;
    }
    const r = resolve(s, a, blk); B.hl = null;
    render(result(r, false) + extra(s));
    await nap(WAIT());
  }
  if (s.over) return finish();
  const done = endTurn(s);
  if (done) return finish();
  B.busy = false;
  render(`ターン ${s.turn}：きみの ターン！`);
}
async function finish() {
  const s = B.s, f = B.foe, win = s.over === 'win';
  B.busy = true; render();
  if (B.opts) { const o = B.opts; await nap(WAIT()); B = null; cutClear(); return o.onEnd(win, s); } // 第36弾：ろうそくの森が けっかの 画面を 出す
  let coins = 0;
  if (win) { coins = f.coins; const st = S(); st.pts += coins; addEarn(st, coins); data().wins[f.id] = (data().wins[f.id] || 0) + 1; C.save(); }
  const why = s.judged ? `<p class="eb-judge">10ターン おわり！ ライフ ${s.P.life} たい ${s.E.life}${s.P.life === s.E.life ? '（おなじ なので クリア）' : ''}</p>` : '';
  await nap(WAIT());
  app().innerHTML = `<main class="zukan construct pb oripa pop eb eb-end ${win ? 'win' : 'lose'}">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-menu="1">◀ かんたんバトルへ</button></div>
    <h2 class="eb-result" id="eb-result">${win ? 'かった！' : 'まけちゃった…'}</h2>
    ${why}
    <p class="eb-reward" id="eb-reward">${win ? `＋${coins}コイン！（いま ${S().pts}コイン）` : 'また ちょうせん してね'}</p>
    ${C.bp ? C.bp.html() : ''}
    <div class="eb-pickacts"><button type="button" class="btn primary" data-again="1" ${!C.bp || C.bp.ok() ? '' : 'disabled'}>もう いちど</button></div>
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.again) return battle(f);
    if (b.dataset.menu) { B = null; cutClear(); return menu(); }
  };
}
