// パック＆バトル（2026-11-17。docs/PACKBATTLE.md）：もんだい → ショップ → デッキ → バトル を ぐるぐる まわす モード
// ① もんだい（しゅぎょうと おなじ 問題）で ポイントを ためる ② ショップで ポイントを つかって パックを あける
// ③ もって いる カードで デッキを くむ（こうちくモードの ノーマルと おなじ きまり）④ てきを 1体ずつ たおして いく（かつと ポイント）
// はじめに「きそデッキ」を 1つ もらう。デッキは いくつも のこせて、カードは デッキの あいだで わけあえない（ほんものの カードと おなじ）。
// バトルには「つかう デッキ」で 出る。この モードの 画面は ドット（GBA ふう）の みためが きまり（タイトルに もどると せっていの みために もどる）
// ぼうけん（mtg-adventure-v1）・こうちく（mtg-collection）・次元渡りとは べつの セーブ。カード・ポイントは ここだけの もの
import { BY_ID, BASICS } from '../data/cards.js';
import { CATS, QUIZ_SECONDS } from '../data/quiz.js';
import {
  PB, PB_NAME, PB_STAGES, PB_STARTER, PB_TREE, quizGain, battleGain, deckProblems,
  foesOf, pbFloor, strongOk, strongFoe, PB_PASSIVE, topStage, endlessAt, PB_SIG, PB_PAL, SIG_COPIES, PB_MAIN, ghostDeck, antePick, antePool, capOf, deckMaxOf, packsFor, migrateProgress,
  PB_UNLOCK, packOpen, unlockWins, unlockStage, PB_TREE_LEARN, learnUnitOpen, migrateLearnTree, ORIPA_NAME, trialPick, trialPack, TRIAL_LEGENDS,
} from '../data/packbattle.js';
import { HARD_TIERS, hardSession } from '../data/quiz2.js';
import { PB_FACES } from '../data/pbfaces.js';
import { colorsOf } from '../engine/game.js';
import { ptsOf } from '../engine/ai.js';
import { openPack, DECK_SIZE } from '../engine/run.js';
import { startBattle } from './battle.js';
import { rtMenu } from './rt.js';
import { hasServer } from './server.js';
import { gacha, gxConfettiHTML } from './gacha.js';
import { deckBuilder, FLOOR_NAMES } from './app.js';
import { autoCards } from './construct.js';
import { MAX_COPY } from './collection.js';
import { studyScreen } from './study.js';
import { zukanPack } from './zukan.js';
import { applyTheme } from './settings.js';
import { isSolo, isOripa } from './solo.js';
import { learnMenu, freshLearn, fixLearn } from './learn.js';
import { danCap } from '../data/learn.js';
import { PACK_WAIT, PACK_SHORT, packWaitLeft, packCut, packNext, addRewardCut } from '../data/packwait.js'; // 第37弾（第40弾：ごほうびの「パックを はやく」）
import { addEarn, fixTotals, periodSums } from '../data/totals.js'; // 第30弾：あつめた きろく（合体版 だけ）
import { BP, bpState, bpUse, bpDots } from './bp.js';
import { easyMenu } from './easybattle.js';
import { cwMenu } from './candlewood.js'; // 第36弾：ろうそくの森（TCGモード）
import { gasOn, classNo, STATE as GAS, rewardClaim, tabiClaim } from './oripa-gas.js';
import { tabiMenu, tabiActive, tabiTestEnd } from './tabi.js'; // 第58弾：たびびとの ちょうせん
import { fixTabi, tabiStart, tabiLeft } from '../data/tabi.js';
import { evBannerHTML } from './oripa-event.js'; // 第57弾：ミニイベントの バナー
import { numberPick, teacherView } from './oripa-class.js';
import { fullCan, isFull, setFull, homeTip } from './fullscreen.js';
import { soundOn, setSound, sfx } from './sfx.js';
import { nextStep as titleStep, unlockSheet, NEWS_TEXT } from './unlock.js';
import { sheet, esc, ruby, info, fullCard, toast, COLOR_NAME, cardFace, byColorCost, setPlainCards, RAR } from './view.js';

// 単体版（パック＆バトル だけの ゲーム）は べつの セーブ（本編の パック＆バトルと まざらない）。セーブの 中にも solo の しるし
const SOLO = isSolo();
// 合体版「さんすうオリパ」（docs/SANSU_ORIPA.md）：単体版の うえに がくしゅうを たした もの。セーブは この アプリ だけの キー（まえの アプリの セーブは ひきつがない・さわらない）
// ポイント（pts）を「コイン」と よぶ。ショップ・デッキ・せいちょうは はじめから あいて いる（open）。セーブに learn（がくしゅうの すすみ）
const ORIPA = isOripa();
const KEY = ORIPA ? 'motg-sansu-oripa-v1' : SOLO ? 'mtg-packbattle-solo-v1' : 'mtg-packbattle-v1';
const NAME = ORIPA ? ORIPA_NAME : PB_NAME;
// 合体版の ことば：「ポイント」→「コイン」（「せいちょうポイント」は そのまま）、「100P」→「100コイン」。画面に 出す 文に かける
const c = (h) => (ORIPA ? String(h).replace(/(せいちょう)?ポイント/g, (m, g) => (g ? m : 'コイン')).replace(/(\d)\s?P(?![A-Za-z0-9])/g, '$1コイン').replace(/(<\/b>)P(?![A-Za-z0-9])/g, '$1コイン').replace('もんだいを といて ためよう', 'がくしゅうで ためよう').replace('>もんだいへ<', '>がくしゅうへ<').replace('もんだいで コインを ためて', 'がくしゅうで コインを ためて') : h);
const TREE = ORIPA ? [PB_TREE_LEARN, ...PB_TREE] : PB_TREE;
const FILTER_KEY = SOLO ? 'mtg-build-filter-pb-solo' : 'mtg-build-filter-pb'; // デッキの「こまかく」（ぼうけん・こうちくとは べつに のこす）
// { pts：ポイント, cards：{ id: もって いる まい数 }, decks：[{ id, name, cards: [id…] }], active：つかう デッキの id, wins：たおした てきの 数, seed：てきを きめる 数,
//   quiz：{ n：といた 数, ok：せいかい, sessions }, cats：もんだいの しゅるい, opened：あけた パック, earned：ためた ポイントの 合計, lost：さいごの たたかいで まけた,
//   starter：きそデッキを もらった, fresh：デッキに まだ 入れて いない あたらしい カードが ある,
//   open：ショップと デッキが あいた（きそデッキで てきを 1たい たおすと あく。いちど あいたら ずっと）,
//   beat：{ あいての key: かった 回数 }, stage：ひらいた いちばん 上の ステージ, endless：むげんの たたかいで かった 数,
//   gp：せいちょうポイント, tree：{ 枝の id: とった 数 } }
const count = (ids) => ids.reduce((m, id) => { m[id] = (m[id] || 0) + 1; return m; }, {});
const starterDeck = () => ({ id: 'd0', name: PB_STARTER.name, cards: [...PB_STARTER.cards] });
const fresh = () => ({ v: 8, beat: {}, stage: 0, endless: 0, gp: 0, tree: {}, packs: {}, pts: PB.start, cards: count(PB_STARTER.cards), decks: [starterDeck()], active: 'd0', wins: 0, seed: Math.floor(Math.random() * 1e9), quiz: { n: 0, ok: 0, sessions: 0 }, cats: null, opened: 0, earned: 0, lost: 0, starter: 1, fresh: 0, open: ORIPA ? 1 : 0, ...(ORIPA ? { oripa: 1, learn: freshLearn(), tcg: 0, lgate: {}, tot: { c: PB.start, g: 0 }, days: {} } : {}), ...(SOLO ? { solo: 1 } : {}) });
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && v.cards) {
      const s = { ...fresh(), ...v, quiz: { ...fresh().quiz, ...v.quiz } };
      // まえの 形（デッキが 1つ・きそデッキ なし）：デッキを うつして、きそデッキと その カードを たす
      if (!Array.isArray(v.decks)) { s.decks = v.deck?.length ? [{ id: 'd1', name: 'デッキ 1', cards: v.deck }] : []; s.active = s.decks[0]?.id || null; }
      delete s.deck;
      if (!v.starter) {
        s.cards = { ...v.cards }; for (const id of PB_STARTER.cards) s.cards[id] = (s.cards[id] || 0) + 1;
        s.decks = [starterDeck(), ...s.decks]; s.active = s.active || 'd0'; s.starter = 1;
      }
      delete s.dot; // みための きりかえは なくした（いつも ドット）
      if (s.wins >= 1) s.open = 1; // もう てきを たおして いる セーブは あいて いる
      // まえの 形（28たいを じゅんばんに。wins だけ）：とどいて いた ところまでの ステージ・かった 回数・せいちょうポイントに うつす
      if (!v.beat) Object.assign(s, migrateProgress(s.wins, s.seed), { tree: {} });
      // ステージの きまりが かわった（2026-11-18：2回 → 3回ずつ・ステージ 1 が 5人に）：まえの きまりで ひらいて いた ステージは ひらいた まま。かった 回数は そのまま
      else if ((v.v || 0) < 4) s.stage = Math.max(s.stage || 0, topStage(s.beat, s.seed, 0, 2));
      // ステージの 顔ぶれが かわった（2026-11-21：テーロスがわは きまった 5人ずつ・ステージ 6 は あたらしい 5人）：
      // まえの 顔ぶれで クリアして いた テーロスがわの ステージ（2・3・6。ひらいた ステージより まえ）は、あたらしい 顔ぶれでも ぜんいん クリア（PB.need 回）。かった 回数は へらさない
      if ((v.v || 0) < 5) {
        const done = Math.max(s.stage || 0, topStage(s.beat, s.seed, 0));
        s.beat = { ...s.beat };
        for (let si = 0; si < Math.min(done, PB_STAGES.length); si++) if (PB_STAGES[si].id.startsWith('th-')) for (const f of foesOf(si, s.seed)) s.beat[f.key] = Math.max(s.beat[f.key] || 0, PB.need);
        s.stage = done;
      }
      // ステージ 2 の ならびが かわった（2026-11-22：ドラゴンが ボスで さいご、工場が 4ばんめ）：かった 回数を あいてに ついて いかせる（v5 の セーブ だけ。その まえは ばしょで おぼえて いた）
      if (v.v === 5) { const a = s.beat['th-e:3'], b = s.beat['th-e:4']; s.beat = { ...s.beat }; delete s.beat['th-e:3']; delete s.beat['th-e:4']; if (b) s.beat['th-e:3'] = b; if (a) s.beat['th-e:4'] = a; }
      // 特別ステージ 7 が 6人 → 8人に なった（2026-11-27：星・穹・アキラ・リン）：かった 回数を あいてに ついて いかせる（v6 の セーブ だけ。ex:0〜5 → あたらしい ばしょ）
      // 橙子 0 → 0、カルデア 1 → 1、星めぐり 2 → 星 2、ホロウ 3 → アキラ 4、青子 4 → 6、有珠 5 → 7。穹（3）と リン（5）は 0 から
      // まえの 6人を クリアして いた セーブは、ステージ 7 を クリアした まま（s.stage ＝ 7。ひらいた ステージは とじない）
      if (v.v === 6) {
        const was = PB_STAGES.findIndex((t) => t.id === 'ex'), o = [0, 1, 2, 3, 4, 5].map((k) => s.beat['ex:' + k] || 0);
        if (o.every((n) => n >= PB.need) && (s.stage || 0) >= was) s.stage = Math.max(s.stage || 0, was + 1);
        s.beat = { ...s.beat }; for (let k = 0; k < 8; k++) delete s.beat['ex:' + k];
        [0, 1, 2, 4, 6, 7].forEach((to, k) => { if (o[k]) s.beat['ex:' + to] = o[k]; });
      }
      // パックの ひらきかたが かわった（2026-11-28）：はじめは みならい・第1弾・第2弾 だけ。ほかは せいちょうポイントか、きまった あいてを 3回 たおして ひらく（packs：ひらいた パック）
      //  ・せいちょうの「パック」の 枝（もう ない）を とって いた 数だけ、三つの 旗 → アルケミー → ラヴニカが ひらいて いる（つかった せいちょうポイントは その パックの ねだんと おなじ 3・4・5 なので、そのまま）
      //  ・もう その パックの カードを 1まいでも もって いる パックは ひらいて いる（あそんで きた 人が きゅうに 買えなく ならない ように）
      if ((v.v || 0) < 8) {
        s.packs = { ...(v.packs || {}) };
        ['s6', 's7', 's9'].slice(0, s.tree?.pack || 0).forEach((id) => { s.packs[id] = 1; });
        s.tree = { ...(s.tree || {}) }; delete s.tree.pack;
        //    みならいパック・きそデッキにも 入って いる カード（わらの 魔女 ＝ 第3弾 など）は かぞえない：それだと だれでも ひらいて しまう
        const p1 = new Set(packsFor()[0].ids);
        const mine = (id) => (s.cards?.[id] || 0) - (v.trial?.got?.[id] || 0); // おためしで 出た カードは かぞえない（合体版）
        for (const p of packsFor()) if (PB_UNLOCK[p.id] && p.ids.some((id) => !p1.has(id) && mine(id) > 0)) s.packs[p.id] = 1;
      }
      s.v = 8;
      if (ORIPA) {
        s.learn = fixLearn(v.learn); s.open = 1;
        // がくしゅうの 枝の 作りかえ（2026-12-01 第22弾）：まえの tree.learn から lgate へ。まぜまぜ・ぶんしょうもんだいに つかった ポイントは かえす。
        //   かけざんは ひらいた まま。さかいめより 先の だんに もう いる たんげんは ひらいた ことに する。いちど だけ（lgate が ある セーブは しない）
        if (!v.lgate || typeof v.lgate !== 'object') { const m = migrateLearnTree(v.tree?.learn, s.learn.units); s.lgate = m.lgate; s.gp = (+s.gp || 0) + m.refund; s.tree = { ...(s.tree || {}) }; delete s.tree.learn; }
        else s.lgate = { ...v.lgate };
        // TCGモード（2026-11-29）：まえの 合体版の セーブ（tcg が ない）で、もう あそんで いた 人は ひらいた ことに する
        //   あそんで いた ＝ パックを あけた・てきに かった・きそデッキより 多く カードを もって いる
        if (v.tcg == null) { const st = count(PB_STARTER.cards); s.tcg = v.opened > 0 || v.wins > 0 || Object.values(v.beat || {}).some((n) => n > 0) || Object.entries(v.cards).some(([id, n]) => n > (st[id] || 0)) ? 1 : 0; }
        else s.tcg = v.tcg ? 1 : 0;
        // あつめた きろく（第30弾）：tot が ない セーブは いま もって いる 数から、days が ない セーブは きょうから かぞえる
        if (!v.tot) delete s.tot; if (!v.days) delete s.days; // fresh() の ぶんは つかわない
        fixTotals(s);
        if (v.tabi) s.tabi = fixTabi(v.tabi); // 第58弾：たびびとの ちょうせん（あいことばの 1じかん）
      }
      return s;
    }
  } catch { /* こわれていたら はじめから */ }
  return fresh();
}
let S = load();
const earn = (c, g) => { if (ORIPA) addEarn(S, c, g); }; // 第30弾：あつめた コイン・せいちょうポイント（合体版 だけ。つかう ときは よばない）
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 保存できなくても あそべる */ } };

let APP = null, BACK = null;
const app = () => APP();

// ---- みため：この モードは いつも ドット（GBA ふう）。せっていの みためは かえない（タイトルに もどる ときに もどす） ----
// pb-on：この モードの あいだだけ（もんだいの 画面も ドットの わく・ボタンに する。css の :root.pb-on[data-theme="gba"]）
const look = () => { const r = document.documentElement; r.classList.add('pb-on'); r.dataset.theme = 'gba'; setPlainCards(false); }; // TCGモード・単体版：カードの 文を ぜんぶ 出す
const leave = () => { document.documentElement.classList.remove('pb-on'); applyTheme(); BACK(); };
// ドットの 絵（9×9 の ます）：X の ところを ぬる
const pix = (rows) => `<svg class="pb-ico" viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">${rows.flatMap((r, y) => [...r].map((c, x) => (c === 'X' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ''))).join('')}</svg>`;
const ICON = {
  learn: pix(['....X....', '....X....', '..XXXXX..', '....X....', '....X....', '.........', '..XXXXX..', '.........', '.........']), // がくしゅう（合体版）：＋ と −
  quiz: pix(['..XXXXX..', '.XX...XX.', '.XX...XX.', '.....XX..', '....XX...', '...XX....', '...XX....', '.........', '...XX....']),
  shop: pix(['.XXXXXXX.', '.X.X.X.X.', '.XXXXXXX.', '.X.....X.', '.X..X..X.', '.X.XXX.X.', '.X..X..X.', '.X.....X.', '.XXXXXXX.']),
  deck: pix(['..XXXXXX.', '..X....X.', 'XXXXXX.X.', 'X....X.X.', 'X....X.X.', 'X....XXX.', 'X....X...', 'X....X...', 'XXXXXX...']),
  grow: pix(['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', '...XXX...', '...XXX...', '.X.XXX.X.', '.XXXXXXX.', '..XXXXX..']),
  battle: pix(['.......XX', '......XXX', '.....XXX.', '....XXX..', 'X..XXX...', '.XXXX....', '..XX.....', '.XXXX....', 'XX..X....']),  zukan: pix(['XXXX.XXXX', 'X..X.X..X', 'X..X.X..X', 'XXXX.XXXX', '.........', 'XXXX.XXXX', 'X..X.X..X', 'X..X.X..X', 'XXXX.XXXX']), // コレクション（合体版）
  rt: pix(['XX.....XX', 'XXX...XXX', '.XXX.XXX.', '..XXXXX..', '...XXX...', '..XXXXX..', '.XXX.XXX.', 'XXX...XXX', 'XX.....XX']), // リアルタイムたいせん（剣を まじえる）
};

// ---- もちもの：カードは デッキの あいだで わけあえない ----
const own = (id) => S.cards[id] || 0; // もって いる まい数（在庫）
const kinds = () => Object.keys(S.cards).filter((id) => BY_ID[id] && S.cards[id] > 0);
const totalCards = () => kinds().reduce((t, id) => t + S.cards[id], 0);
const usedOther = (deck, id) => S.decks.reduce((t, d) => t + (d === deck ? 0 : d.cards.filter((x) => x === id).length), 0); // ほかの デッキで つかって いる まい数
const availFor = (deck, id) => Math.min(MAX_COPY, Math.max(0, own(id) - usedOther(deck, id))); // この デッキに 入れられる まい数（同じ カードは 4まいまで）
// デッキを くむ ときの カードの ならび（てに いれた じゅん。入れられる まい数 だけ）。
// ほかの デッキで つかって いる カードは、おわりに「入れられない 1まい」（phantom）を 足して、わけを 見せる（app.js の deckBuilder）
function poolFor(deck) {
  const pool = kinds().flatMap((id) => Array(availFor(deck, id)).fill(id));
  const real = pool.length, phantom = new Set();
  for (const id of kinds()) if (usedOther(deck, id) > 0) { phantom.add(pool.length); pool.push(id); }
  return { pool, real, phantom };
}
const capNow = () => capOf(S.tree), deckMax = () => deckMaxOf(S.tree);
const activeDeck = () => S.decks.find((d) => d.id === S.active) || null;
// デッキの ようす（つかえる カード だけ かぞえる）
function deckInfo(deck = activeDeck()) {
  const left = {}, ds = []; let missing = 0;
  for (const id of deck?.cards || []) { if (!(id in left)) left[id] = availFor(deck, id); if (left[id]-- > 0 && BY_ID[id]) ds.push(BY_ID[id]); else missing++; }
  const cols = [...new Set(ds.flatMap(colorsOf))];
  const st = { ds, cols, count: ds.length, points: ds.reduce((t, d) => t + ptsOf(d), 0), colors: cols.length, missing };
  return { ...st, problems: deck ? deckProblems(st, { size: DECK_SIZE, cap: capNow() }) : ['つかう デッキが ない。「デッキ」で デッキを えらぼう'] };
}
const deckOk = (d) => !deckInfo(d).problems.length;
const deckLine = (D) => `${D.cols.map((c) => COLOR_NAME[c]).join('・') || 'むしょく'}　${D.count}まい ＋ きほん ${DECK_SIZE - D.count}まい・${D.points}点`;
// たたかう デッキ：たりない ぶんは よく つかう 色の きほんカード（こうちくモードと おなじ）
function playDeck() {
  const { ds, cols } = deckInfo();
  const deck = [...ds];
  const cnt = Object.fromEntries(cols.map((c) => [c, ds.filter((d) => colorsOf(d).includes(c)).length]));
  const order = cols.length ? [...cols].sort((a, b) => cnt[b] - cnt[a]) : ['C'];
  for (let k = 0; deck.length < DECK_SIZE; k++) deck.push(BASICS[order[k % order.length]]);
  return deck;
}
// つかう デッキが まだの とき：いまの カードで なおせるか（おまかせで きまりの 数に とどくか）
const canBuild = () => { const d = activeDeck(); const { pool, real } = poolFor(d); return real >= PB.minCards && autoCards(pool.slice(0, real), 'normal', null, capNow()).length >= PB.minCards; };

// タイトルの タイルに 出す ひとこと
export function pbSummary() { S = load(); return `${S.pts}P・てき ${S.wins}たい`; }

// ---- ショップと デッキは、チュートリアルを おえて、きそデッキで てきを 1たい たおすと あく（いちど あいたら ずっと） ----
const STARTER_ID = 'd0';
const starter = () => S.decks.find((d) => d.id === STARTER_ID) || null;
const tutorialOk = () => SOLO || titleStep() !== 'tutorial'; // タイトルの タイルが 出る ときと おなじ。単体版は チュートリアルが ない
const LOCK_NOTE = `${PB_STARTER.name}で てきを 1たい たおすと あくよ`;
// あく まえは きそデッキで たたかう。まえの セーブで きそデッキが ない・つかえない ときは つまらない ように あける
function checkOpen() {
  if (S.open) return;
  if (S.wins >= 1 || !starter() || !deckOk(starter())) S.open = 1; else S.active = STARTER_ID;
  save();
}

// ---- つぎに する こと：はじめは バトル（きそデッキで 1かち）→ ショップと デッキが あく → もんだい → ショップ → デッキ → バトル ----
const learnOk = () => (ORIPA ? Object.values(S.learn.units).reduce((t, u) => t + u.ok, 0) : 0);
function nextStep() { const n = nextStep0(); return ORIPA && n === 'quiz' ? 'learn' : n; } // 合体版：コインを ためるのは「がくしゅう」
function nextStep0() {
  if (!S.open) return 'battle';
  if (!S.quiz.n && !S.opened && !learnOk()) return 'quiz'; // はじめて
  const afford = S.pts >= PB.pack;
  if (S.lost) return afford ? 'shop' : 'quiz'; // まけた あと：カードを ふやして つよく する
  if (deckInfo().problems.length) return !activeDeck() || canBuild() || S.decks.some(deckOk) ? 'deck' : afford ? 'shop' : 'quiz';
  if (!S.opened && afford) return 'shop'; // もんだいの つぎは ショップ
  if (S.fresh) return 'deck'; // あたらしい カードを デッキに
  return 'battle';
}
const GUIDE = {
  quiz0: `まずは「もんだい」で ポイントを ためよう。はじめに ${PB.start}P と「${PB_STARTER.name}」を もって いるので、すぐに パックを あけても、バトルに 出ても いいよ。`,
  quiz: 'ポイントが たりない ときは「もんだい」へ。もんだいは なんどでも とけるよ。',
  shop: 'ポイントが たまった！「ショップ」で パックを あけて、カードを ふやそう。',
  deck: 'あたらしい カードが 入った。「デッキ」で たたかう カードを えらぼう。',
  deckFix: '「デッキ」で つかう デッキを なおそう。いまの ままだと バトルに 出られない。',
  battle: 'じゅんびが できた！「バトル」で つぎの てきに いどもう。',
  locked: `まずは「バトル」で、${PB_STARTER.name}を つかって てきを 1たい たおそう。かつと ショップと デッキが あくよ。`,
  lockedLost: `まけても だいじょうぶ。もう いちど「バトル」に いどもう。${PB_STARTER.name}で 1たい たおすと、ショップと デッキが あくよ。`,
  lostShop: 'まけても だいじょうぶ。「ショップ」で パックを あけて、デッキを つよく しよう。',
  lostQuiz: 'まけても だいじょうぶ。「もんだい」で ポイントを ためて、パックを あけよう。',
};
const GUIDE_O = {
  learn0: `まずは「がくしゅう」で コインを ためよう。はじめに ${PB.start}コインと「${PB_STARTER.name}」を もって いるので、すぐに パックを あけても、バトルに 出ても いいよ。`,
  learn: 'コインが たりない ときは「がくしゅう」へ。けいさんは なんどでも できるよ。',
  lostLearn: 'まけても だいじょうぶ。「がくしゅう」で コインを ためて、パックを あけよう。',
};
const guideText = (step) => (ORIPA && step === 'learn' ? (S.lost ? GUIDE_O.lostLearn : !learnOk() && !S.opened ? GUIDE_O.learn0 : GUIDE_O.learn) : ORIPA ? c(guideText0(step)) : guideText0(step));
const guideText0 = (step) => (!S.open ? (S.lost ? GUIDE.lockedLost : GUIDE.locked) : step === 'quiz' && !S.quiz.n && !S.opened ? GUIDE.quiz0 : S.lost ? (step === 'shop' ? GUIDE.lostShop : GUIDE.lostQuiz) : step === 'deck' && deckInfo().problems.length ? GUIDE.deckFix : GUIDE[step]);

// ---- ステージと あいて ----
const top = () => topStage(S.beat, S.seed, S.stage); // ひらいて いる いちばん 上（PB_STAGES.length ＝ ぜんぶ クリア：むげんの たたかい）
const foeName = (f) => f.char?.who || (FLOOR_NAMES[f.floorId] || f.floorId).replace(/^\d階 /, '');
const foePlace = (f) => (f.kihon ? '' : (FLOOR_NAMES[f.floorId] || '').replace(/^\d階 /, '')); // とうの あいての ばしょ（ハイドラとの たいじ など）
const beatOf = (f) => S.beat[f.key] || 0;
const stageLeft = (si) => (si < top() ? 0 : foesOf(si, S.seed).reduce((t, f) => t + Math.max(0, PB.need - beatOf(f)), 0)); // つぎが ひらくまでの かち数（もう ひらいて いれば 0）
const stageNote = () => { const t = top(); return t >= PB_STAGES.length ? 'むげんの たたかい' : `ステージ ${t + 1}：${PB_STAGES[t].name}`; };

// ---- ホーム ----
// 第23弾：合体版で 画面が かわったら いちばん 上から 見せる（まえの 画面の スクロールの まま だと、左上の「◀ もどる」が 見えない）。
// おなじ 画面の かきなおし（フィーバー・あいての ターン など で main の class が すこし かわる だけ）は そのまま
const SCREEN_FLUX = new Set(['has-filter', 'two', 'hell', 'fv', 'fv10', 'foe-turn']);
let lastScreen = null, screenWatch = null;
function watchScreens() {
  const el = APP?.(); if (!ORIPA || screenWatch || !el || typeof MutationObserver !== 'function') return;
  screenWatch = new MutationObserver(() => {
    const m = el.querySelector(':scope > main'); if (!m) return;
    const key = [...m.classList].filter((c) => !SCREEN_FLUX.has(c)).join(' ');
    if (key !== lastScreen) { lastScreen = key; if (window.scrollY) window.scrollTo(0, 0); }
  });
  screenWatch.observe(el, { childList: true });
}
export function pbMenu(appFn, back) {
  APP = appFn || APP; BACK = back || BACK; watchScreens();
  S = load(); VIEW = null; checkOpen(); save(); // まえの 形の セーブは ここで あたらしい 形に
  home();
}
// 合体版：ぜんがめんの ボタン（ホームと がくしゅうの メニュー）。おすと ぜんがめん、もう いちど おすと もどる。
// ブラウザが ゆるさない とき（iPhone・ホーム画面に 追加した アプリ など）は、おすと わけを 出す（こわれない）
const fullBtn = () => `<button type="button" class="btn oripa-full ${fullCan() ? '' : 'off'}" data-full="1" aria-pressed="${isFull()}">${isFull() ? 'ぜんがめんを やめる' : 'ぜんがめん'}</button>`;
async function fullTap() {
  if (!fullCan()) {
    const alone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    await sheet(alone ? '<p>もう 画面 いっぱいで うごいて いる（ホーム画面から ひらいた アプリ）。</p>'
      : `<p>この ブラウザでは、ボタンで ぜんがめんに できない。</p>${homeTip() ? '<p class="zk-note">共有（きょうゆう）の ボタン →「ホーム画面に 追加」で ひらくと、画面 いっぱいで あそべる。</p>' : ''}`, [{ label: 'とじる', value: 0, kind: 'primary' }], { title: 'ぜんがめん' });
    return;
  }
  setFull(!isFull());
  await new Promise((r) => setTimeout(r, 350)); // きりかわるのを まつ
}
if (ORIPA) for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { for (const b of document.querySelectorAll('.oripa-full')) { b.setAttribute('aria-pressed', isFull()); b.textContent = isFull() ? 'ぜんがめんを やめる' : 'ぜんがめん'; } });
// 合体版の ホーム（2026-11-29 改）：2つの モード
//  がくしゅうモード（はじめ）：ホームの パネルは「がくしゅう」「パック（おためし）」「？？？」だけ。みためは ポップ（data-theme="pop"）
//  TCGモード：「？？？」で パスワード（nozomi）を 入れると ひらく（S.tcg）。ひらいたら「？？？」は「TCGモード」の パネルに なる。
//    TCGの メニュー：せいちょう・デッキ・バトル・パック（TCG）＝ショップ、小さい 入口に コレクション・もんだい。みためは ドット
//  パスワードは 教室の ための かぎ（セキュリティでは ない）。かくさない
const TCG_PASS = 'nozomi';
// HUB：カードの 画面から もどる さき（'home'＝ホーム、'tcg'＝TCGの メニュー）
let HUB = 'home';
const homeL = () => (ORIPA && HUB === 'tcg' ? 'TCGモードへ' : 'ホームへ');
// 第23弾：合体版の「もどる」（いまの 画面を はなれて ひとつ 前・ホーム・TCGモードへ）は、どの 画面でも 左上（画面の いちばん 上の 行の 左はし）に 1つ だけ。
// ことばは「◀ ＋ いく さき」。合体版 いがい（本編・単体版）は いままで どおり 下（navBottom）
const navTop = (label, attr = 'data-back="1"') => (ORIPA ? `<div class="nav-row"><button type="button" class="btn ghost nav-back" ${attr}>◀ ${label}</button></div>` : '');
const navBottom = (html) => (ORIPA ? '' : html);
const lookPop = () => { const r = document.documentElement; r.classList.add('pb-on'); r.dataset.theme = 'pop'; setPlainCards(true); }; // がくしゅうモード：カードは 名前・色・イラスト・コスト・P/T だけ（第15弾）
// GAS 版（サーバーに のこせて いる とき）だけ：「ばんごうを かえる」。先生（mtgConfig の admin）だけ：「先生用」（第19弾）
const gasBtns = () => (ORIPA && gasOn() ? `<button type="button" class="btn" data-cno="1">ばんごうを かえる（${classNo() ? `${classNo()}ばん` : 'まだ'}）</button>${GAS.admin ? '<button type="button" class="btn primary" data-teacher="1">先生用</button>' : ''}` : '');
const foot = () => `<div class="row-btns pb-solo"><button type="button" class="btn" data-snd="1" aria-pressed="${soundOn()}">おと ${soundOn() ? 'あり' : 'なし'}</button>${gasBtns()}<button type="button" class="btn ghost" data-reset="1">はじめから やりなおす</button></div>`;
async function footTap(b, again) {
  if (b.dataset.full) { await fullTap(); again(); return true; }
  if (b.dataset.snd) { setSound(!soundOn()); again(); return true; }
  if (b.dataset.cno && gasOn()) { numberPick(app, () => again()); return true; }
  if (b.dataset.teacher && gasOn() && GAS.admin) { teacherView(app, () => again()); return true; }
  if (b.dataset.reset) {
    const v = await sheet(S.tcg ? '<p>コイン・カード・デッキ・がくしゅうの すすみ・たおした てきの 数を ぜんぶ けして、はじめから やりなおす？ TCGモードも また ロックに もどる。もとに もどせない。</p>' : '<p>コイン・カード・がくしゅうの すすみを ぜんぶ けして、はじめから やりなおす？ もとに もどせない。</p>', [{ label: 'やりなおす', value: 1 }, { label: 'やめる', value: 0, kind: 'primary' }], { title: 'はじめから やりなおす' });
    if (v) { S = fresh(); VIEW = null; save(); }
    again(); return true;
  }
  return false;
}
function homeGuide() {
  // がくしゅうモード（TCGモードが ひらく まえ）は TCGモード・せいちょう・デッキ などに ふれない（2026-11-30）
  if (!learnOk()) return 'まずは「がくしゅう」で けいさん しよう。せいかいすると コインが もらえるよ。';
  if (S.pts >= PB.pack && !S.opened) return `コインが ${PB.pack} たまったね！「パック（おためし）」で カードを あけて みよう。`;
  if (S.pts < PB.pack) return `「がくしゅう」で コインを ためよう。${PB.pack}コインで おためしパックが 1つ あけられるよ。`;
  return S.tcg ? '「TCGモード」で デッキを くんで、てきと たたかえるよ。' : 'がくしゅうで コインを ためて、おためしパックで カードを あつめよう。';
}
// あつめた きろく（第30弾）：きょう・こんしゅう（げつようび から）・こんげつ・ぜんぶ の コインと せいちょうポイント。ホームと TCGモードの メニューに おなじ もの
function recordHTML() {
  const r = periodSums(S.days, S.tot), P = ['today', 'week', 'month', 'all'];
  const row = (name, i, id) => `<tr><th scope="row">${name}</th>${P.map((p) => `<td data-rec="${id}-${p}">${r[p][i]}</td>`).join('')}</tr>`;
  return `<section class="pb-rec" id="pb-rec" aria-label="あつめた きろく"><h3>あつめた きろく<small>つかっても へらない かず</small></h3>
    <table><thead><tr><th></th><th scope="col">きょう</th><th scope="col">こんしゅう</th><th scope="col">こんげつ</th><th scope="col">ぜんぶ</th></tr></thead>
    <tbody>${row('コイン', 0, 'c')}${row('せいちょう<wbr>ポイント', 1, 'g')}</tbody></table>
    <p class="pb-rec-note">「こんしゅう」は げつようび から かぞえるよ。</p></section>`;
}
function homeOripa() {
  HUB = 'home';
  lookPop(); document.title = ORIPA_NAME;
  const units = Object.keys(S.learn.units).filter((u) => learnUnitOpen(S.lgate, u)).length;
  const nx = !learnOk() || S.pts < PB.pack ? 'learn' : !S.opened ? 'trial' : S.tcg ? 'tcg' : 'learn';
  const panel = (go, cls, ico, name, sub, em) => `<li><button type="button" class="pop-panel ${cls} ${nx === go ? 'next' : ''}" data-go="${go}"><b class="pop-ico">${ico}</b><span><i class="st-title">${name}</i><small>${sub}</small></span>${em ? `<em>${em}</em>` : ''}</button></li>`;
  app().innerHTML = `<main class="zukan construct pb oripa pop">
    <div class="oripa-head"><div><p class="pop-mode">がくしゅうモード</p><h2 class="oripa-title">Mathematics of the Gathering<small>〜さんすうオリパ〜</small></h2></div>${fullBtn()}</div>
    ${evBannerHTML()}
    <ul class="pb-stats">
      <li><span>コイン</span><b id="pb-pts">${S.pts}</b><small>コイン</small></li>
      <li><span>せいちょうポイント</span><b id="pb-gp-home">${S.gp}</b><small>ポイント</small></li>
      <li><span>せいかい</span><b>${learnOk()}</b><small>もん</small></li>
      <li><span>カード</span><b>${totalCards()}</b><small>まい（${kinds().length}しゅるい）</small></li>
    </ul>
    ${recordHTML()}
    <p class="pb-guide">${esc(homeGuide())}</p>
    <ol class="pb-steps oripa-doors">
      ${panel('learn', 'p-learn', '＋−', 'がくしゅう', ruby('たんげんを えらんで けいさん。せいかいで コイン。だんが 上がると コインも ふえる！'), `たんげん ${units} / ${Object.keys(S.learn.units).length}`)}
      ${panel('trial', 'p-trial', ICON.shop, 'パック（おためし）', `コインで おためしパックを あけて カードを あつめよう（1つ ${PB.pack}コイン）`, packLeft() ? `あと ${waitText(packLeft())}` : S.pts >= PB.pack ? `${Math.floor(S.pts / PB.pack)}つ あけられる` : `あと ${PB.pack - S.pts}コイン`)}
      ${panel('binder', 'p-binder', ICON.zukan, 'カードバインダー', 'あつめた カードを 見よう', `${kinds().length}しゅるい`)}
      ${panel('easy', 'p-easy', ICON.battle, 'かんたんバトル', 'クリーチャーを 5しゅるい えらんで あそぼう。かつと コイン！', bpMark('easy'))}
      ${S.tcg ? panel('tcg', 'p-tcg', ICON.battle, 'TCGモード', 'デッキを くんで バトル・せいちょう・ぜんぶの パック', '')
        : panel('gate', 'p-gate', '？', '？？？', 'なにかが ねむって いる…', '')}
      ${tabiActive(S) ? panel('tabi', 'p-tabi', '旅', 'たびびとの ちょうせん', 'たびびとと カードで しょうぶ！（とくべつな 1じかん）', `のこり ${Math.ceil(tabiLeft(S.tabi, Date.now()) / 60000)}ふん`) : ''}
      ${S.tcg && gasOn() ? panel('gate', 'p-gate p-gate-rw', '？', '？？？', 'せんせいに もらった ごほうびの コードを 入れる', '') : ''}
    </ol>
    ${foot()}
  </main>`;
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (await footTap(b, homeOripa)) return;
    const go = { learn, trial, binder: () => { HUB = 'home'; collection(true); }, easy: () => { HUB = 'home'; lookPop(); easyMenu({ app: APP, get: () => S, save, back: home, bp: bpCtl('easy') }); }, gate: () => gate(), tcg: tcgMenu, tabi: tabiGo }[b.dataset.go];
    if (go) return go();
  };
}
// 第58弾：たびびとの ちょうせん（js/ui/tabi.js）。ホームから 入る・ホームへ もどる
const tabiCtx = () => ({ app: () => app(), get: () => S, save, back: () => { HUB = 'home'; homeOripa(); }, earn });
function tabiGo() { HUB = 'home'; return tabiMenu(tabiCtx()); }
// テスト用（#dbg）：たびびとの セーブを かえる・バトルの けっかを じかに つかう・ホームへ
if (typeof location !== 'undefined' && /dbg/.test(location.hash)) window.__tabiTest = { set: (t) => { S.tabi = t == null ? undefined : fixTabi(t); save(); return S.tabi; }, get: () => S.tabi, end: (id, win) => tabiTestEnd(tabiCtx(), id, win), go: () => tabiGo(), home: () => homeOripa() };
// 「？？？」：パスワードを 入れる 画面（まちがえても なにも へらない）
// 第40弾：先生の ごほうびの コード（すうじ 6けた）も ここで 入れる。パスワード（アルファベット）とは かたちで わける。
//   TCGモードが ひらいた あとも、GAS 版（学校の サーバーに つながって いる）では ホームに「？？？」が のこる
// 2026-11-30：OS の キーボードは 出さない。アプリの 中の アルファベット キーボード（a〜z・1もじ けす・けってい・やめる）で 入れる。
// 入力らん（input）は つかわない ので、iPad でも キーボードが 立ち上がらない。パソコンの キーボードでも 打てる
const GATE_KEYS = ['1234567890', 'abcdefg', 'hijklmn', 'opqrstu', 'vwxyz']; // 第40弾：いちばん 上に すうじ（ごほうびの コード）
// 第58弾：ひらがなの キーボード（たびびとの あいことば）。「かな」「ABC」で きりかえ。あいことばに 小さい 字は ない
// 第62弾：「゛」の キー（あいことばの「ふしぎな」が 入れられなかった）。さいごの 字を にごる 字に（き→ぎ）・もう いちど おすと もどる。は行は は→ば→ぱ→は
const KANA_KEYS = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'やゆよらり', 'るれろわを', 'んー゛'];
const DAKU = (() => { const m = {}; for (const c of 'かきくけこさしすせそたちつてと') { const v = String.fromCharCode(c.charCodeAt(0) + 1); m[c] = v; m[v] = c; } for (const c of 'はひふへほ') { const b = String.fromCharCode(c.charCodeAt(0) + 1), p = String.fromCharCode(c.charCodeAt(0) + 2); m[c] = b; m[b] = p; m[p] = c; } m['う'] = 'ゔ'; m['ゔ'] = 'う'; return m; })();
let KB = 'abc';
let PW = '';
const pwShow = () => { const o = app().querySelector('#pop-pw'); if (o) { o.textContent = PW; o.classList.toggle('empty', !PW); } };
function gateTry() {
  const v = PW.normalize('NFKC').trim().toLowerCase(); // ぜんかくの 文字・大文字・まえと うしろの くうはくも おなじに みる
  if (!v) return;
  PW = '';
  if (/\d/.test(v)) return rewardTry(v); // すうじ が ある：ごほうびの コード（第40弾）
  if (v !== TCG_PASS) return /^[ぁ-ゖー]+$/.test(v) ? tabiTry(v) : gate('ng'); // 第58弾：ひらがな ＝ たびびとの あいことば（さきに いつもの パスワードを みる）
  if (S.tcg) return gate('tcg');
  S.tcg = 1; save();
  return unlocked();
}
// ---- 第40弾：ごほうびの コード（docs/SANSU_ORIPA.md 40章）----
// サーバー（mtgRewardClaim）で 照合。1人 1回・発行から 3じかん。コイン・GP は いま もって いる 数 だけに たす（あつめた きろく tot・days には まぜない）
// 「パックを はやく」は 第37弾の しくみに たす（packRw。パックを あけたら 0）。まって いない ときは うけとらない（コードは つかわない まま）
const GATE_MSG = {
  ng: 'あれれ？ ちがう みたい。もう いちど たしかめて 入れてね。',
  tcg: 'TCGモードは もう ひらいて いるよ。ホームの「TCGモード」から あそべるよ。',
  nogas: 'ごほうびの コードは、学校の サーバーに つながって いる ときだけ つかえるよ。いまは つながって いないよ。',
  bad: 'ごほうびの コードは すうじ 6けた だよ。もう いちど たしかめて 入れてね。',
  none: 'その コードは みつからないよ。せんせいに もう いちど きいてね。',
  old: 'その コードは じかんぎれ だよ（つかえるのは もらってから 3じかん）。せんせいに きいてね。',
  used: 'その コードの ごほうびは もう もらったよ。ごほうびは 1人 1かい だけ だよ。',
  nowait: 'いまは パックを まって いない ので、「パックを はやく」の ごほうびは つかえないよ。パックを あけた あとで 入れてね（この コードは まだ つかえるよ）。',
  many: 'まちがいが おおいので、すこし まってから 入れてね。',
  tbgas: 'たびびとの あいことばは、学校の サーバーに つながって いる ときだけ つかえるよ。いまは つながって いないよ。',
  tbbad: 'たびびとの あいことばは ひらがな だよ。もう いちど たしかめて 入れてね。',
  tbnone: 'その あいことばは みつからないよ。せんせいに もう いちど きいてね。',
  tbold: 'その あいことばは じかんぎれ だよ（つかえるのは せんせいが 出してから 3じかん）。せんせいに きいてね。',
  tbused: 'その あいことばは もう つかったよ。あいことばは 1人 1かい だけ だよ。',
  net: 'サーバーに つながらなかったよ。すこし まってから もう いちど 入れてね。',
};
const rwWaiting = () => ORIPA && S.packAt > 0 && packWaitLeft(S.packAt, S.packOk, Date.now(), S.packRw) > 0;
async function rewardTry(v) {
  const c = v.replace(/[\s\-ー－]/g, '');
  if (!gasOn()) return gate('nogas');
  if (!/^\d{6}$/.test(c)) return gate('bad');
  const busyEl = app().querySelector('[data-ok]'); if (busyEl) { busyEl.disabled = true; busyEl.textContent = 'しらべて いるよ…'; }
  let r;
  try { r = await rewardClaim(c, rwWaiting()); } catch { return gate('net'); }
  const st = r?.st || 'net';
  if (st !== 'ok' && st !== 'mine') return gate(GATE_MSG[st] ? st : 'net');
  const got = Array.isArray(S.rwGot) ? S.rwGot : [];
  if (got.includes(r.id)) return gate('used'); // もう この セーブに たして ある（mine：まえに うけとった ときの へんじが とどかなかった ときだけ たす）
  const n = Math.max(0, Math.floor(+r.n || 0));
  if (r.k === 'coin') S.pts += n;
  else if (r.k === 'gp') S.gp += n;
  else if (r.k === 'cut') { if (!addRewardCut(S, n)) { S.rwGot = [...got, r.id].slice(-30); save(); return gate('nowait'); } }
  else return gate('net');
  S.rwGot = [...got, r.id].slice(-30);
  save();
  return rewardYay(r.k, n);
}
// ---- 第58弾：たびびとの あいことば（サーバー mtgTabiClaim で 照合。1人 1回・発行から 3じかん）。入れた ときから 1じかん あそべる ----
async function tabiTry(v) {
  if (!gasOn()) return gate('tbgas');
  if (!/^[ぁ-ゖー]{2,12}$/.test(v)) return gate('tbbad');
  const busyEl = app().querySelector('[data-ok]'); if (busyEl) { busyEl.disabled = true; busyEl.textContent = 'しらべて いるよ…'; }
  let r;
  try { r = await tabiClaim(v); } catch { return gate('net'); }
  const st = r?.st || 'net';
  if (st !== 'ok' && st !== 'mine') return gate({ old: 'tbold', none: 'tbnone', bad: 'tbbad', many: 'many' }[st] || 'net');
  const t = fixTabi(S.tabi);
  if (!r.id || t.got.includes(r.id)) return gate('tbused'); // この セーブで もう つかった（mine：へんじが とどかなかった ときだけ ひらく）
  S.tabi = tabiStart(t, Date.now(), r.id);
  save();
  return tabiYay();
}
function tabiYay() {
  lookPop(); document.title = `たびびとの ちょうせん｜${ORIPA_NAME}`;
  try { sfx.unlock(); } catch { /* おとが なくても よい */ }
  app().innerHTML = `<main class="zukan construct pb pop pop-yay pop-tabi">
    <p class="pop-mode">あいことば</p>
    <h2>「たびびとの ちょうせん」が ひらいた！</h2>
    <div class="pop-card"><p><b>いまから 1じかん、たびびとたちと カードで しょうぶ できるよ。</b></p><p>ホームの「たびびとの ちょうせん」から 入ってね。</p></div>
    <div class="row-btns"><button type="button" class="btn primary" data-go="tabi">たびびとの ちょうせんへ</button><button type="button" class="btn" data-go="home">ホームへ</button></div>
  </main>`;
  app().onclick = (e) => { const b = e.target.closest('button'); if (!b) return; return b.dataset.go === 'tabi' ? tabiGo() : homeOripa(); };
}
function rewardYay(k, n) {
  lookPop(); document.title = `ごほうび｜${ORIPA_NAME}`;
  const head = k === 'coin' ? `コインを ${n} もらったよ！` : k === 'gp' ? `せいちょうポイントを ${n} もらったよ！` : n > 0 ? `パックが ${n}ぷん はやく なったよ！` : 'つぎの パックが すぐ あけられるよ！';
  const now = k === 'coin' ? `いま コイン <b id="rw-now">${S.pts}</b>` : k === 'gp' ? `いま せいちょうポイント <b id="rw-now">${S.gp}</b>` : packLeft() ? `つぎの パックまで <b id="rw-now">あと ${waitText(packLeft())}</b>` : '<b id="rw-now">いま あけられるよ</b>';
  try { sfx.unlock(); } catch { /* おとが なくても よい */ }
  app().innerHTML = `<main class="zukan construct pb pop pop-yay pop-rw" data-rw="${k}">
    <p class="pop-mode">ごほうび</p>
    <h2>${head}</h2>
    <div class="pop-card"><p><b>せんせいからの ごほうびだよ。</b></p><p class="rw-now">${now}</p></div>
    <div class="row-btns"><button type="button" class="btn primary" data-go="${k === 'cut' ? 'trial' : 'home'}">${k === 'cut' ? 'パック（おためし）へ' : 'ホームへ'}</button>${k === 'cut' ? '<button type="button" class="btn" data-go="home">ホームへ</button>' : ''}</div>
  </main>`;
  app().onclick = (e) => { const b = e.target.closest('button'); if (!b) return; return b.dataset.go === 'trial' ? trial() : homeOripa(); };
}
function gateType(k) {
  if (k === 'del') PW = PW.slice(0, -1);
  else if (k === '゛') { const c = PW.slice(-1); if (DAKU[c]) PW = PW.slice(0, -1) + DAKU[c]; } // 第62弾
  else if (PW.length < 20) PW += k;
  pwShow();
}
function gate(err = '') {
  lookPop(); document.title = `？？？｜${ORIPA_NAME}`;
  PW = '';
  app().innerHTML = `<main class="zukan construct pb pop pop-gate">
    ${navTop('ホームへ')}
    <p class="pop-mode">がくしゅうモード</p>
    <h2>？？？</h2>
    <p class="pb-guide">${S.tcg ? 'せんせいに もらった ごほうびの コード（すうじ 6けた）を 入れてね。' : 'パスワードを 入れてね。せんせいに おしえて もらった ことばだよ。ごほうびの コード（すうじ 6けた）も ここに 入れるよ。'}${gasOn() ? '「たびびとの あいことば」（ひらがな）は「かな」の キーボードで 入れてね。' : ''}</p>
    <div class="pop-pass">
      <p class="pop-pw-label">パスワード</p>
      <p id="pop-pw" class="pop-pw empty" role="status" aria-live="polite" aria-label="パスワード"></p>
      ${err ? `<p class="pop-err" role="alert" data-err="${esc(err)}">${GATE_MSG[err] || GATE_MSG.ng}</p>` : ''}
      ${gasOn() ? `<div class="pop-kb-mode" role="group" aria-label="キーボードの しゅるい"><button type="button" class="btn ${KB === 'abc' ? 'primary' : ''}" data-kb="abc" aria-pressed="${KB === 'abc'}">ABC・123</button><button type="button" class="btn ${KB === 'kana' ? 'primary' : ''}" data-kb="kana" aria-pressed="${KB === 'kana'}">かな</button></div>` : ''}
      ${KB === 'kana' && gasOn() ? `<div class="pop-kb pop-kb-kana" role="group" aria-label="ひらがなの キーボード">
        ${KANA_KEYS.map((r, i) => `<div class="pop-kb-row">${[...r].map((k) => `<button type="button" class="pop-key${k === '゛' ? ' pop-key-daku' : ''}" data-key="${k}"${k === '゛' ? ' aria-label="てんてん（き→ぎ）"' : ''}>${k}</button>`).join('')}${i === KANA_KEYS.length - 1 ? '<button type="button" class="pop-key pop-key-del" data-key="del" aria-label="1もじ けす">⌫<small>けす</small></button>' : ''}</div>`).join('')}
      </div>` : `<div class="pop-kb" role="group" aria-label="すうじと アルファベットの キーボード">
        ${GATE_KEYS.map((r) => `<div class="pop-kb-row">${[...r].map((k) => `<button type="button" class="pop-key" data-key="${k}">${k}</button>`).join('')}${r === 'vwxyz' ? '<button type="button" class="pop-key pop-key-del" data-key="del" aria-label="1もじ けす">⌫<small>けす</small></button>' : ''}</div>`).join('')}
      </div>`}
      <div class="row-btns pop-kb-act"><button type="button" class="btn primary" data-ok="1">けってい</button></div>
    </div>
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.key) return gateType(b.dataset.key);
    if (b.dataset.kb) { const keep = PW; KB = b.dataset.kb; gate(err); PW = keep; return pwShow(); } // 入れた 字は のこす
    if (b.dataset.ok) return gateTry();
    if (b.dataset.back) { PW = ''; return homeOripa(); }
  };
}
// パソコンの キーボード（この 画面に いる とき だけ）
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('keydown', (e) => {
  if (!ORIPA || e.ctrlKey || e.metaKey || e.altKey || !document.querySelector?.('main.pop-gate')) return;
  const k = e.key.normalize('NFKC').toLowerCase();
  if (/^[a-z0-9]$/.test(k) || /^[ぁ-ゖー]$/.test(k)) gateType(k);
  else if (e.key === 'Backspace') gateType('del');
  else if (e.key === 'Enter') gateTry();
  else if (e.key === 'Escape') { PW = ''; homeOripa(); }
  else return;
  e.preventDefault();
});
// ひらいた！
function unlocked() {
  lookPop();
  app().innerHTML = `<main class="zukan construct pb pop pop-yay">
    <p class="pop-mode">おめでとう！</p>
    <h2>TCGモードが ひらいたよ！</h2>
    <div class="pop-card"><p><b>パスワード、せいかい！</b></p>
      <p>これからは カードで たたかう「TCGモード」で あそべるよ。</p>
      <p>がくしゅうで ためた コインと、あつめた カードは、そのまま つかえるよ。</p>
      <p>デッキを くんで、てきと バトル しよう！ ホームに「TCGモード」の パネルが ふえたよ。</p></div>
    <div class="row-btns"><button type="button" class="btn primary" data-go="tcg">TCGモードへ</button><button type="button" class="btn" data-go="home">ホームへ</button></div>
  </main>`;
  app().onclick = (e) => { const b = e.target.closest('button'); if (!b) return; return b.dataset.go === 'tcg' ? tcgMenu() : homeOripa(); };
}
// パック（おためし）：がくしゅうモードで 買える パックは「おためしパック」1しゅるい だけ（2026-11-30）。
// 中身は みならいパック・第1弾・第2弾 を あわせた もの で こてい（js/data/packbattle.js の trialPack）。ほかの パックの ことは 出さない
function trial() {
  HUB = 'home';
  lookPop(); document.title = `パック（おためし）｜${ORIPA_NAME}`;
  const afford = S.pts >= PB.pack, p = trialPack(), st = packState(p), wait = packLeft() > 0;
  app().innerHTML = `<main class="zukan construct pb pop pop-trial">
    ${navTop('ホームへ')}
    <p class="pop-mode">がくしゅうモード</p>
    <h2>パック（おためし）</h2>
    <p class="pop-coin">コイン <b id="pb-pts">${S.pts}</b></p>
    <p class="pb-guide">${ruby(`おためしパック 1つ ${PB.pack}コインで、カードが 8まい 入って いる。あけた カードは ずっと きみの もの。`)}</p>
    ${waitHTML()}
    ${afford ? '' : `<p class="pop-err">コインが あと <b>${PB.pack - S.pts}</b> たりない。「がくしゅう」で ためよう！</p><div class="row-btns"><button type="button" class="btn primary" data-learn="1">がくしゅうへ</button></div>`}
    <ul class="pop-packs one"><li class="pop-pack trial-pack ${st.done ? 'done' : ''}"><span><b>${ruby(p.name)}</b><small>カード 8まい（1まいは とくべつ わく）・もって いる ${st.have} / ${st.list.length}しゅるい</small></span>
      <button type="button" class="btn ${st.done ? '' : 'primary'}" data-buy="${p.id}" ${st.done || !afford || wait ? 'disabled' : ''}>${st.done ? 'コンプリート！' : 'あける'}<small>${st.done ? 'ぜんぶ 4まい' : `${PB.pack}コイン`}</small></button>${bulkBtns(p, st.done, trial)}</li></ul>
  </main>`;
  watchWait(trial);
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) return homeOripa();
    if (b.dataset.learn) return learn();
    if (b.dataset.buy === 'trial') return buy(trialPack(), trial);
    if (b.dataset.buyn === 'trial') return buyMany(trialPack(), +b.dataset.n, trial);
  };
}
// TCGの メニュー：おおきい 入口 4つ（せいちょう・デッキ・バトル・パック）＋ 小さい 入口（コレクション・もんだい）
function tcgMenu() {
  if (!S.tcg) return homeOripa();
  HUB = 'tcg';
  look(); document.title = `TCGモード｜${ORIPA_NAME}`;
  const A = activeDeck(), D = deckInfo(), step = nextStep(), ok = !D.problems.length;
  const big = (go, ico, name, sub, em) => `<li><button type="button" class="tcg-panel ${step === go ? 'next' : ''}" data-go="${go}"><b class="tcg-pico">${ico}</b><span><i class="st-title">${name}</i><small>${ruby(sub)}</small></span><em>${em}</em></button></li>`;
  app().innerHTML = `<main class="zukan construct pb oripa tcg-menu">
    ${navTop('ホームへ', 'data-home="1"')}<div class="oripa-head"><div><p class="eyebrow">${ORIPA_NAME}</p><h2 class="tcg-h">TCGモード</h2></div></div>
    <ul class="pb-stats">
      <li><span>コイン</span><b id="pb-pts">${S.pts}</b><small>コイン</small></li>
      <li><span>せいちょうポイント</span><b>${S.gp}</b><small>ポイント</small></li>
      <li class="${ok ? 'ok' : 'ng'}"><span>つかう デッキ</span><b>${ok ? 'かんせい' : 'まだ'}</b><small>${A ? `${esc(A.name)}${D.count ? `・${D.count}まい` : ''}` : 'デッキを えらぼう'}</small></li>
      <li><span>たおした てき</span><b>${S.wins}</b><small>たい</small></li>
    </ul>
    ${recordHTML()}
    <p class="pb-guide">${esc(['shop', 'deck', 'battle', 'grow'].includes(step) ? guideText(step) : 'せいちょう・デッキ・バトル・パックから えらぼう。コインが たりない ときは、ホームの「がくしゅう」で ためられるよ。')}</p>
    <ol class="pb-steps tcg-grid">
      ${big('grow', ICON.grow, 'せいちょう', 'パックと たんげんを ひらく・つよく なる', `${S.gp}ポイント`)}
      ${big('deck', ICON.deck, 'デッキ', ok ? `${A.name}：${deckLine(D)}` : D.problems[0], `ぜんぶで ${S.decks.length}こ`)}
      ${big('battle', ICON.battle, 'バトル', `${stageNote()}。あいてを えらんで たたかう`, ok ? bpMark('tcg') : 'デッキが まだ')}
      ${big('shop', ICON.shop, 'パック（TCG）', `ぜんぶの パックが ここで 買える（1つ ${PB.pack}コイン）`, packLeft() ? `あと ${waitText(packLeft())}` : S.pts >= PB.pack ? `${Math.floor(S.pts / PB.pack)}つ あけられる` : `あと ${PB.pack - S.pts}コイン`)}
    </ol>
    <div class="tcg-small"><button type="button" class="btn" data-go="zukan">${ICON.zukan}コレクション<small>${kinds().length}しゅるい</small></button>${QRB ? `<button type="button" class="btn" data-go="qr">${ICON.battle}QR で たいせん<small>ちかくの あいて</small></button>` : ''}<button type="button" class="btn" data-go="quiz">${ICON.quiz}もんだい（${QUIZ_SECONDS}びょう）<small>1もん ＋${PB.quiz}コイン</small></button><button type="button" class="btn cw-go" data-go="cw">${ICON.battle}ろうそくの森<small>手札 2まいの 連戦・ベスト ${S.cw?.best || 0}/7</small></button></div>
  </main>`;
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.home) return homeOripa();
    const go = { quiz, shop, deck: deckList, battle: arena, zukan: collection, grow, qr: qrBattle, cw: () => cwMenu({ app: APP, get: () => S, save, back: tcgMenu, bp: bpCtl('tcg'), look: lookPop }) }[b.dataset.go];
    if (go) return go();
  };
}
// 合体版：コレクション ＝ カードバインダー（2026-11-30）。1ページ 9ポケット（3×3）。セット（パック）の じゅん・その 中は ID じゅん。
// もって いる カードは カラーで まい数の バッジ、もって いない カードは うすぐらい からの ポケット（なまえは うすい グレー）。
// 1ページめは ひょうし（もって いる しゅるい／ぜんぶ・まい数・セットの もくじ）。ページは まえ／つぎ の ボタンと スワイプ。タップで 大きく（レジェンドは イラスト）
const POCKETS = 9;
let BPAGE = 0; // いま ひらいて いる ページ（0 ＝ ひょうし）
// only：のせる カードを しぼる（がくしゅうモードは おためしパックで 手に 入る カード だけ）。しぼる ときは パックに ない カード（その ほか）も のせない
// flow：セットの きれめで ページを かえず、ぜんぶを つづけて 9ポケットずつ（がくしゅうモード。ならびは セット じゅん・ID じゅんの まま）
function binderPages(only = null, flow = false) {
  const seen = new Set(), sets = [];
  const idKey = (id) => { const m = /^([A-Z]+)(\d+)$/.exec(id); return m ? [m[1], +m[2]] : [id, 0]; };
  for (const p of packsFor()) {
    const ids = p.ids.filter((id) => BY_ID[id] && !seen.has(id) && (!only || only.has(id))).sort((x, y) => { const a = idKey(x), b = idKey(y); return a[0] === b[0] ? a[1] - b[1] : a[0] < b[0] ? -1 : 1; });
    ids.forEach((id) => seen.add(id));
    if (ids.length) sets.push({ name: p.name, ids });
  }
  // パックに ない カード（はじめの デッキ など）。がくしゅうモードの バインダーは もって いる「たびびとの レジェンド」（第58弾）だけ
  const extra = (only ? kinds().filter((id) => BY_ID[id]?.tabi && !BY_ID[id].tabiBasic) : kinds()).filter((id) => !seen.has(id));
  if (extra.length) sets.push({ name: only ? 'たびびとの レジェンド' : 'その ほか', ids: extra });
  const pages = [{ cover: true }];
  if (flow) { const all = sets.flatMap((x) => x.ids); for (let i = 0; i < all.length; i += POCKETS) pages.push({ flow: true, ids: all.slice(i, i + POCKETS), from: i + 1, to: Math.min(all.length, i + POCKETS), of: all.length }); return { sets, pages }; }
  sets.forEach((st, si) => { st.first = pages.length; for (let i = 0; i < st.ids.length; i += POCKETS) pages.push({ set: si, ids: st.ids.slice(i, i + POCKETS), part: i / POCKETS + 1, parts: Math.ceil(st.ids.length / POCKETS) }); });
  return { sets, pages };
}
// がくしゅうモード（ホームの「カードバインダー」）からも ひらく（2026-11-30）。おなじ ぶひんで、がくしゅうモードの やくそく（TCGモードに ふれない）を まもる：
//  デッキの まい数は 出さない・セットの なまえの「パック」を のぞく・もどる さきは ホーム
function collection(fromLearn = HUB !== 'tcg') {
  look(); setPlainCards(fromLearn); // がくしゅうモードの バインダーは カードの 文を 出さない（第15弾）
  const setName = (n) => (fromLearn ? n.replace(/パック$/, '') : n);
  // がくしゅうモードの バインダーは「おためしパックで 手に 入る カード」だけ：ふつうの 枠の プール（みならい＋第1弾＋第2弾）と とくべつ枠の レジェンド 20しゅ（2026-11-30）
  const B = binderPages(fromLearn ? new Set([...trialPack().ids, ...TRIAL_LEGENDS]) : null, fromLearn), all = B.sets.flatMap((x) => x.ids), haveK = all.filter((id) => own(id) > 0).length;
  BPAGE = Math.max(0, Math.min(B.pages.length - 1, BPAGE));
  const inDecks = (id) => S.decks.reduce((t, d) => t + (d.cards || []).filter((x) => x === id).length, 0);
  const pocket = (id) => {
    const d = BY_ID[id], n = own(id);
    if (!n) return `<div class="bd-pocket bd-empty" data-empty="${esc(id)}"><span class="bd-ghost">${ruby(info(d).name)}</span></div>`;
    return `<button type="button" class="bd-pocket has ${d.rar === 'L' ? 'legend' : ''}" data-card="${esc(id)}">${cardFace(d)}<b class="bd-n">×${n}</b></button>`;
  };
  const pageHTML = () => {
    const pg = B.pages[BPAGE];
    if (pg.cover) {
      const pct = all.length ? Math.floor((haveK / all.length) * 100) : 0;
      return `<div class="bd-cover"><p class="bd-cover-title">カード<br>バインダー</p>
        <p class="bd-rate" id="bd-rate"><b>${haveK}</b> / ${all.length}しゅるい<small>（${pct}%）</small></p>
        <p class="bd-total">ぜんぶで <b>${fromLearn ? all.reduce((t, id) => t + own(id), 0) : totalCards()}</b>まい</p>
        <div class="bd-meter"><i style="width:${pct}%"></i></div>
        ${fromLearn ? '' : `<ol class="bd-index">${B.sets.map((st) => `<li><button type="button" class="bd-jump" data-page="${st.first}"><span>${ruby(setName(st.name))}</span><small>${st.ids.filter((id) => own(id) > 0).length} / ${st.ids.length}</small></button></li>`).join('')}</ol>`}</div>`;
    }
    if (pg.flow) return `<p class="bd-head"><b>カード ${pg.from}〜${pg.to}</b><small>/ ${pg.of}しゅるい</small></p>
      <div class="bd-grid">${pg.ids.map(pocket).join('')}${Array.from({ length: POCKETS - pg.ids.length }, () => '<div class="bd-pocket bd-blank"></div>').join('')}</div>`;
    const st = B.sets[pg.set];
    return `<p class="bd-head"><b>${ruby(setName(st.name))}</b><small>${pg.part} / ${pg.parts}</small></p>
      <div class="bd-grid">${pg.ids.map(pocket).join('')}${Array.from({ length: POCKETS - pg.ids.length }, () => '<div class="bd-pocket bd-blank"></div>').join('')}</div>`;
  };
  const draw = () => {
    app().innerHTML = `<main class="zukan construct pb oripa-zukan binder">
      ${navTop(homeL())}<div class="bd-top"><h2>${fromLearn ? 'カードバインダー' : 'コレクション'}</h2>${navBottom(`<button type="button" class="btn ghost" data-back="1">${homeL()}</button>`)}</div>
      <div class="bd-book"><div class="bd-rings" aria-hidden="true">${'<i></i>'.repeat(4)}</div>
        <div class="bd-page ${B.pages[BPAGE].cover ? 'cover' : ''}" id="bd-page" data-page="${BPAGE}">${pageHTML()}</div></div>
      <div class="bd-nav"><button type="button" class="btn" data-prev="1" ${BPAGE ? '' : 'disabled'}>◀ まえ</button><span class="bd-no" id="bd-no">${BPAGE ? `${BPAGE} / ${B.pages.length - 1}ページ` : 'ひょうし'}</span><button type="button" class="btn" data-next="1" ${BPAGE < B.pages.length - 1 ? '' : 'disabled'}>つぎ ▶</button></div>
      ${BPAGE ? '<button type="button" class="btn ghost bd-tocover" data-page="0">ひょうしへ</button>' : ''}
    </main>`;
    // スワイプ（ゆびでも マウスでも）：よこに 40px いじょう うごかしたら ページを めくる
    const pageEl = app().querySelector('#bd-page'); let x0 = null;
    pageEl.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    pageEl.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) >= 40) turn(dx < 0 ? 1 : -1, true); });
    pageEl.addEventListener('pointercancel', () => { x0 = null; });
  };
  let swiped = 0;
  const turn = (d, sw) => { const n = Math.max(0, Math.min(B.pages.length - 1, BPAGE + d)); if (n === BPAGE) return; BPAGE = n; if (sw) swiped = Date.now(); sfx.flip(); draw(); };
  draw();
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (Date.now() - swiped < 300 && b.closest('#bd-page')) return; // スワイプの おわりの ページの 中の タップは むし（まえ／つぎ の ボタンは そのまま）
    if (b.dataset.back) { BPAGE = 0; return home(); }
    if (b.dataset.prev) return turn(-1);
    if (b.dataset.next) return turn(1);
    if (b.dataset.page != null) { BPAGE = +b.dataset.page; return draw(); }
    const d = BY_ID[b.dataset.card]; if (!d) return;
    const n = fromLearn ? 0 : inDecks(d.id);
    await sheet(`<div class="ante-card ${d.rar === 'L' ? 'legend' : ''}">${fullCard(d)}</div><p>もって いる <b>${own(d.id)}</b>まい${n ? `（デッキに 入れて いる ${n}まい）` : ''}</p>`, [{ label: 'バインダーに もどる', value: 0, kind: 'primary' }], { title: fromLearn ? 'カードバインダー' : 'コレクション' });
  };
}
// がくしゅう（ui/learn.js）：コインと せいちょうポイントは この セーブに 入る
function learn() {
  HUB = 'home'; // がくしゅうから もどる さきは いつも ホーム（ボタンの ことば「ホームへ」と あわせる）
  lookPop();
  learnMenu({ app: APP, get: () => S, save, back: home, name: ORIPA_NAME, fullBtn, fullTap,
    // がくしゅうモードの 画面では TCGモード・せいちょうに ふれない（2026-11-30）：ロックの たんげんは「まだ ひらいて いない」だけ
    goGrow: (what) => sheet(what === 'dan' ? '<p>この だんは まだ ひらいて いないよ。</p><p class="zk-note">いまは ひらいて いる だんで けいさん しよう。</p>' : '<p>この たんげんは まだ ひらいて いないよ。</p><p class="zk-note">いまは ひらいて いる たんげんで けいさん しよう。</p>', [{ label: 'とじる', value: 0, kind: 'primary' }], { title: 'がくしゅう' }),
    lockText: () => 'まだ ひらいて いない',
    unitOpen: (u) => learnUnitOpen(S.lgate, u), unitCost: (u) => PB_TREE_LEARN.nodes.find((n) => n.unit === u)?.cost || 0,
    danCap: (u) => danCap(u, S.lgate) }); // だんの さかいめ（第22弾）：ひらいて いなければ そこまで
}
function home() {
  if (ORIPA) return HUB === 'tcg' && S.tcg ? tcgMenu() : homeOripa();
  look();
  const A = activeDeck(), D = deckInfo(), step = nextStep();
  const ok = !D.problems.length;
  const lock = (go) => !S.open && (go === 'shop' || go === 'deck' || go === 'grow');
  const row = (go, no, name, sub, em) => `<li><button type="button" class="st-ep ${step === go ? 'next' : ''} ${lock(go) ? 'lock' : ''}" data-go="${go}" ${lock(go) ? 'disabled' : ''}><b><i class="pb-num">${no}</i>${ICON[go]}</b><span><i class="st-title">${name}</i><small>${lock(go) ? LOCK_NOTE : ruby(sub)}</small></span><em>${lock(go) ? 'まだ あかない' : em}</em></button></li>`;
  app().innerHTML = `<main class="zukan construct pb">
    <p class="eyebrow">もんだいで ためて、パックを あけて、てきを たおそう</p>
    <h2>${NAME}</h2>
    <ul class="pb-stats">
      <li><span>ポイント</span><b id="pb-pts">${S.pts}</b><small>P</small></li>
      <li><span>カード</span><b>${totalCards()}</b><small>まい（${kinds().length}しゅるい）</small></li>
      <li class="${ok ? 'ok' : 'ng'}"><span>つかう デッキ</span><b>${ok ? 'かんせい' : 'まだ'}</b><small>${A ? `${esc(A.name)}${D.count ? `・${D.count}まい` : ''}` : 'デッキを えらぼう'}</small></li>
      <li><span>たおした てき</span><b>${S.wins}</b><small>たい</small></li>
    </ul>
    <p class="pb-guide">${esc(guideText(step))}</p>
    <ol class="pb-steps">
      ${row('quiz', 1, 'もんだい', `1もん せいかいで ＋${PB.quiz}P。${PB.streakEvery}もん れんぞくで ボーナス ＋${PB.streakBonus}P`, 'ポイントを ためる')}
      ${row('shop', 2, 'ショップ', `パック 1つ ${PB.pack}P（カード 8まい）`, S.pts >= PB.pack ? `${Math.floor(S.pts / PB.pack)}つ あけられる` : `あと ${PB.pack - S.pts}P`)}
      ${row('deck', 3, 'デッキ', ok ? `${A.name}：${deckLine(D)}` : D.problems[0], `ぜんぶで ${S.decks.length}こ`)}
      ${row('battle', 4, 'バトル', `${stageNote()}。あいてを えらんで たたかう`, ok ? 'いどめる' : 'デッキが まだ')}
      ${row('grow', 5, 'せいちょう', 'せいちょうポイントで、できる ことを ふやす', `${S.gp}ポイント`)}
      ${row('rt', 6, 'リアルタイムたいせん', hasServer() ? 'ともだちと あいことばで たいせん。「つかう デッキ」で たたかう' : 'ともだちと あいことばで たいせん（いまは サーバーに つながって いない）', hasServer() ? (ok ? 'あそべる' : 'デッキが まだ') : 'つながって いない')}
    </ol>
    <p class="zk-note">ポイントが なくなっても、もんだいを とけば いつでも ためなおせる。たたかいに まけても、ポイントと カードは なくならない。</p>
    ${SOLO ? `<div class="row-btns pb-solo"><button type="button" class="btn" data-snd="1" aria-pressed="${soundOn()}">おと ${soundOn() ? 'あり' : 'なし'}</button><button type="button" class="btn ghost" data-reset="1">はじめから やりなおす</button></div>`
    : '<button type="button" class="btn ghost" data-back="1">タイトルへ もどる</button>'}
  </main>`;
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) return leave();
    if (b.dataset.snd) { setSound(!soundOn()); return home(); }
    // 単体版（ためしに あそぶ 用）：つぎの 人の ために はじめから
    if (b.dataset.reset) {
      const v = await sheet('<p>ポイント・カード・デッキ・たおした てきの 数を ぜんぶ けして、はじめから やりなおす？ もとに もどせない。</p>', [{ label: 'やりなおす', value: 1 }, { label: 'やめる', value: 0, kind: 'primary' }], { title: 'はじめから やりなおす' });
      if (v) { S = fresh(); VIEW = null; save(); }
      return home();
    }
    if (b.dataset.go === 'quiz') return quiz();
    if (b.dataset.go === 'shop') return shop();
    if (b.dataset.go === 'deck') return deckList();
    if (b.dataset.go === 'battle') return arena();
    if (b.dataset.go === 'grow') return grow();
    if (b.dataset.go === 'rt') return realtime();
  };
}

// ---- ① もんだい：しゅぎょうと おなじ 問題。せいかいの たびに ポイントが ふえて、すぐ のこる ----
// むずかしさ：せいちょうの「もんだい」の 枝で ふえる。むずかしい ほど 1もんの ポイントが 多い
async function quiz() {
  const lv = S.tree.quiz || 0;
  if (!lv) return runQuiz(0);
  const v = await sheet(c('<p>むずかしい もんだいほど、もらえる ポイントが 多い。</p>'),
    [...Array.from({ length: lv + 1 }, (_, t) => ({ label: c(`${t ? HARD_TIERS[t].name : 'ふつう'}（1もん ${PB.quizTier[t]}P）`), value: t, kind: t === (S.quizTier ?? 0) ? 'primary' : '' })), { label: 'やめる', value: null }], { title: 'もんだいの むずかしさ' });
  if (v == null) return home();
  S.quizTier = v; save();
  return runQuiz(v);
}
function runQuiz(tier) {
  let streak = 0, gain = 0, bonus = 0;
  const per = PB.quizTier[tier], T = tier ? HARD_TIERS[tier] : null, defs = T ? T.defs : CATS;
  const saved = (tier ? S.cats2?.[tier] : S.cats) || [];
  studyScreen(APP, {
    ...(T ? { defs, session: (rng, cats) => hardSession(rng, tier, cats) } : {}),
    cats: saved.filter((c) => defs[c]).length ? saved.filter((c) => defs[c]) : Object.keys(defs),
    setCats: (c) => { if (tier) S.cats2 = { ...S.cats2, [tier]: c }; else S.cats = c; save(); },
    eyebrow: `${NAME}　もんだい${T ? `（${T.name}）` : ''}`,
    title: `${QUIZ_SECONDS}びょう もんだい`,
    lead: c(`${QUIZ_SECONDS}びょうで できるだけ たくさん とこう。<b>1もん せいかいで ＋${per}P</b>。${PB.streakEvery}もん れんぞくで せいかいする たびに ボーナス ＋${PB.streakBonus}P。まちがえても ポイントは へらない。`),
    onAnswer: (right) => {
      streak = right ? streak + 1 : 0;
      const g = quizGain(right, streak, tier);
      S.quiz.n++; if (right) S.quiz.ok++;
      S.pts += g; S.earned += g; earn(g); gain += g; if (g > per) bonus += g - per;
      save();
      return !right ? '' : c(g > per ? `${streak}もん れんぞく！ ＋${g}P` : `＋${g}P`);
    },
    record: (r) => {
      S.quiz.sessions++; save();
      const g = gain;
      r.gainNote = c(`いま ${S.pts}P${bonus ? `（れんぞく ボーナス ＋${bonus}P こみ）` : ''}`);
      streak = 0; gain = 0; bonus = 0; // 「もう いちど」は はじめから かぞえる
      return g;
    },
    gainLabel: c('ポイント'), gainUnit: ORIPA ? 'コイン' : 'P', noPass: true, quitNote: c('やめても、ここまでの ポイントは もらえる。'),
    back: home, backLabel: homeL(), doneLabel: homeL(), navTop: ORIPA ? (l) => navTop(esc(l)) : null, // 第23弾：合体版は 左上
  });
}

// ---- QR で たいせん（ちかくの あいて。第24弾・合体版 だけ）：つかうのは「つかう デッキ」。ポイント・カード・ステージは かわらない ----
// qrbattle.js は oripa-main.js が setQrBattle で わたす（本編・単体版の ファイルには 入らない）
let QRB = null;
export const setQrBattle = (fn) => { QRB = fn; };
function qrBattle() {
  if (!QRB) return home();
  const A = activeDeck(), D = deckInfo();
  QRB(APP, home, {
    deck: { label: `${A ? A.name : 'デッキ'}`, sub: D.problems.length ? 'まだ くめて いない' : `${deckLine(D)}・たりない ぶんは きほんカード`, d: D.problems.length ? [] : playDeck().map((d) => d.id) },
    problems: D.problems, navTop: (l) => navTop(esc(l)),
  });
}

// ---- リアルタイムたいせん（ともだちと あいことばで。docs/REALTIME_PVP.md 8章）：つかうのは「つかう デッキ」（きそデッキでも）。ポイント・カード・ステージは かわらない ----
function realtime() {
  const A = activeDeck(), D = deckInfo();
  rtMenu(APP, home, { pb: {
    deck: { label: `${A ? A.name : 'デッキ'}（パック＆バトル）`, sub: D.problems.length ? 'まだ くめて いない' : `${deckLine(D)}・たりない ぶんは きほんカード`, d: D.problems.length ? [] : playDeck().map((d) => d.id) },
    problems: D.problems, solo: SOLO,
  } });
}

// ---- ② ショップ：ポイントで パックを あける。4まい もって いる カードは 出ない（こうちくモードと おなじ） ----
const packCards = (p) => p.ids.filter((id) => BY_ID[id]);
// ショップは リスト（2026-11-28 の 夜に 横むきの 木を やめて もどした）。買えるのは ひらいて いる パック だけ
// ロックの パックは 買えない 行：ひらく じょうけん（あと ○回・○ポイント）と「せいちょうで かいほう」。ひらくのは せいちょうの「パック」の 枝（か、きまった あいてを PB.need 回 たおす）
const packById = (id) => packsFor().find((p) => p.id === id);
const isOpen = (id) => packOpen(id, S);
const packState = (p) => {
  const list = packCards(p), have = list.filter((id) => (S.cards[id] || 0) > 0).length, full = list.filter((id) => (S.cards[id] || 0) >= MAX_COPY).length;
  const u = PB_UNLOCK[p.id], open = p.trial ? true : isOpen(p.id);
  const wins = u ? Math.min(PB.need, unlockWins(p.id, S.beat, S.seed)) : 0;
  return { list, have, full, done: full === list.length, open, u, wins, left: PB.need - wins, canFight: u ? unlockStage(p.id) <= top() : true, stage: u ? unlockStage(p.id) + 1 : 0 };
};
// ---- パックを あける 間（合体版。2026-12-01 第21弾）----
// 1回 あけたら（1パック でも まとめ開封 ×5・×10 でも おなじ 1回）、その 時刻から 3じかんは つぎを あけられない。
// おためし（がくしゅうモード）と パック（TCG）で おなじ タイマー。さいごに あけた 時刻は セーブの packAt（GAS 版では サーバーに のこる）
// 端末の 時計が もどって いて、あけた 時刻より いまが まえ なら、あけられない（packAt＋3じかん に なるまで）。単体版には ない
export { PACK_WAIT }; // 第37弾：js/data/packwait.js へ（もんだいで はやく する しくみと いっしょ）
// テスト用：#dbg で ひらいて、テストが window.__pbNoWait を たてた とき だけ 間を かぞえない（ほかの テストで パックを つづけて あける ため）。
// #dbg の とき window.__pbPackAt(ms) で さいごに あけた 時刻を かえられる（時刻を ずらす テスト）
if (typeof location !== 'undefined' && /dbg/.test(location.hash)) { window.__pbPackAt = (ms) => { S.packAt = ms; save(); return S.packAt; }; window.__pbPackOk = (n) => { S.packOk = n; save(); return S.packOk; }; } // 第37弾：せいかいの かずも
const packLeft = () => { if (!ORIPA || !(S.packAt > 0) || (/dbg/.test(location.hash) && window.__pbNoWait)) return 0; return packWaitLeft(S.packAt, S.packOk, Date.now(), S.packRw); }; // 第37弾：もんだいで はやく なった ぶんを ひく
const waitText = (ms) => { const m = Math.ceil(ms / 60000), h = Math.floor(m / 60), r = m % 60; return `${h ? `${h}じかん ` : ''}${h && !r ? '' : `${r}ふん`}`.trim(); };
// あけられない あいだの おしらせ（id="pack-wait"）。のこりが なくなったら、画面を ひらきなおさなくても あけられる（そのとき 画面を かきなおす）
const waitHTML = () => { const ms = packLeft(); return ms ? `<p class="pack-wait" id="pack-wait" data-left="${ms}">⏳ つぎの パックは <b>あと ${waitText(ms)}</b>で ひらけるよ</p>${shortHTML()}` : ''; };
// 第37弾：もんだいで はやく する。つぎの 10ぷんまで あと なんもん・いままでに はやく なった ぶん（時計が もどって いる ときは 出さない）
const shortHTML = () => (Date.now() < S.packAt ? '' : `<p class="pack-short" id="pack-short" data-ok="${S.packOk || 0}">📝 がくしゅうの もんだいに <b>あと ${packNext(S.packOk)}もん</b> せいかい すると <b>${PACK_SHORT.cut / 60000}ぷん</b> はやく なるよ${packCut(S.packOk) ? `（いままでに ${packCut(S.packOk) / 60000}ぷん はやく なった）` : ''}</p>`);
let waitTick = 0;
// ---- バトルポイント（合体版。第27弾。js/ui/bp.js）：S.bp ＝ { easy: { n, at }, tcg: { n, at } } ----
// テスト用：#dbg で window.__pbNoBp を たてると へらない（ほかの テストで バトルを つづけて する ため）・window.__pbBp(mode, { n, at }) で セーブを かえる
if (typeof location !== 'undefined' && /dbg/.test(location.hash)) window.__pbBp = (mode, rec) => { S.bp = { ...(S.bp || {}), [mode]: rec }; save(); return S.bp[mode]; };
const noBp = () => !ORIPA || (/dbg/.test(location.hash) && window.__pbNoBp);
export const bpOf = (mode) => (noBp() ? { n: BP.max[mode], next: 0 } : bpState(S.bp?.[mode], BP.max[mode], Date.now()));
// 1点 つかう（つかえなければ false）。バトルを はじめる ときに よぶ
function bpTake(mode) {
  if (noBp()) return true;
  const rec = bpUse(S.bp?.[mode], BP.max[mode], Date.now());
  if (!rec) return false;
  S.bp = { ...(S.bp || {}), [mode]: rec }; save();
  return true;
}
// 表示（入口の しるし・あいて えらびの 行）
const bpMark = (mode) => { const b = bpOf(mode); return `<span class="bp-dots" aria-label="バトルポイント ${b.n}">${bpDots(b.n, BP.max[mode])}</span>`; };
function bpHTML(mode) {
  const b = bpOf(mode), max = BP.max[mode], m = Math.max(1, Math.ceil(b.next / 60000));
  return `<div class="bp-line ${b.n ? '' : 'empty'}" id="bp-${mode}" data-n="${b.n}"><p><b class="bp-dots">${bpDots(b.n, max)}</b> バトルポイント ${b.n}/${max}${b.n < max ? `<small>つぎの かいふくまで あと ${m}ふん</small>` : ''}</p>${b.n ? '' : `<p class="bp-empty">${ruby('バトルポイントが たまったら また あそべるよ。もんだいや がくしゅうは いつでも できるよ。')}</p>`}</div>`;
}
// 画面を ひらいた まま かいふく したら、その場で かきなおす（あいて えらびの 画面だけ）
let bpTick = 0;
function watchBp(mode, again, scope) {
  clearTimeout(bpTick);
  const b = bpOf(mode); if (!b.next) return;
  bpTick = setTimeout(() => {
    const el = document.querySelector(`${scope} #bp-${mode}`);
    if (!el) return; // もう べつの 画面（けっかの 画面などでは かきなおさない）
    if (bpOf(mode).n !== +el.dataset.n) { if (!document.querySelector('#sheet:not([hidden])')) return again(); }
    else el.outerHTML = bpHTML(mode);
    watchBp(mode, again, scope);
  }, Math.min(b.next + 50, 15000));
}
// かんたんバトル（easybattle.js）に わたす もの
const bpCtl = (mode) => ({ ok: () => bpOf(mode).n > 0, take: () => bpTake(mode), html: () => bpHTML(mode), watch: (again, scope) => watchBp(mode, again, scope) });

function watchWait(again) {
  clearTimeout(waitTick);
  const ms = packLeft(); if (!ms) return;
  waitTick = setTimeout(() => {
    const el = document.getElementById('pack-wait');
    if (!el) return; // もう べつの 画面
    if (!packLeft()) { if (!document.querySelector('#sheet:not([hidden])')) again(); else watchWait(again); return; }
    el.querySelector('b').textContent = `あと ${waitText(packLeft())}`; el.dataset.left = packLeft();
    watchWait(again);
  }, Math.min(ms + 50, 15000));
}
function shop() {
  if (ORIPA) look();
  if (!S.open) return home();
  const afford = S.pts >= PB.pack, wait = packLeft() > 0;
  const rows = packsFor().map((p) => {
    const st = packState(p);
    if (!st.open) return `<li class="cs-set pb-pack-lock" data-lock="${p.id}">
      <span class="cs-set-name"><b>${ruby(p.name)}</b>
        <small>${p.note ? `${ruby(p.note)}・` : ''}${st.list.length}しゅるい</small>
        <small class="pb-pack-how">ロック：${ruby(st.u.who)}を あと ${st.left}回 たおす か、せいちょうポイント ${st.u.cost}。「せいちょう」で かいほうできる</small></span>
      <button type="button" class="btn" data-go="grow">ロック<small>せいちょうへ</small></button>
    </li>`;
    return `<li class="cs-set ${st.done ? 'done' : ''}">
      <span class="cs-set-name"><b>${ruby(p.name)}</b>
        <small>${p.note ? `${ruby(p.note)}・` : ''}もって いる ${st.have} / ${st.list.length}しゅるい</small></span>
      <button type="button" class="btn ${st.done ? '' : 'primary'}" data-buy="${p.id}" ${st.done || !afford || wait ? 'disabled' : ''}>${st.done ? 'コンプリート！' : 'あける'}<small>${st.done ? 'ぜんぶ 4まい' : `${PB.pack}P`}</small></button>${bulkBtns(p, st.done, shop)}
    </li>`;
  }).join('');
  app().innerHTML = c(`<main class="zukan construct pb">
    ${navTop(homeL())}
    <p class="eyebrow">${NAME}</p>
    <h2>${ORIPA ? 'パック（TCG）' : 'ショップ'}</h2>
    <p class="zk-total">ポイント <b>${S.pts}</b>P</p>
    <p class="zk-note">${ruby(`パック 1つ ${PB.pack}P。カードが 8まい 入って いる。中の カードは あけるまで わからない。同じ カードは ${MAX_COPY}まいまで（${MAX_COPY}まい もって いる カードは もう 出ない）。ロックの パックは「せいちょう」で かいほうできる。`)}</p>
    ${afford ? '' : `<div class="pb-need"><p>ポイントが あと <b>${PB.pack - S.pts}P</b> たりない。もんだいを といて ためよう。</p><button type="button" class="btn primary" data-go="quiz">もんだいへ<small>1もん せいかいで ＋${PB.quiz}P</small></button></div>`}
    ${waitHTML()}
    <ul class="cs-sets">${rows}</ul>
    ${navBottom(`<button type="button" class="btn ghost" data-back="1">${homeL()}</button>`)}
  </main>`);
  watchWait(shop);
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return home();
    if (b.dataset.go === 'quiz') return ORIPA ? learn() : quiz();
    if (b.dataset.go === 'grow') return grow();
    if (b.dataset.buy) return buy(packById(b.dataset.buy));
    if (b.dataset.buyn) return buyMany(packById(b.dataset.buyn), +b.dataset.n, shop);
  };
}
// 1パック あける（1こずつ でも まとめ開封 でも おなじ）：中身を きめて、コインを へらし、カードを セーブに 入れる。あけられなければ null
// 合体版の パック（おためし）：8まいの うち 1まいが とくべつ枠（ぜんぶの 弾から えらんだ レジェンド。js/data/packbattle.js の TRIAL_LEGENDS）
//  さいごに めくる ところ（レアの わく。そこが もう レジェンドなら その まえ）に 入れる。出た カードは trial.got に（パックの 解放には かぞえない）。
//  はずれ ほしょうの かぞえ（trial.n・trial.miss）も 1パックごと
function openOne(p, isTrial) {
  const before = { ...S.cards };
  const cards = openPack(Math.random, { ids: packCards(p), have: before, max: MAX_COPY });
  if (!cards.length) return null; // コンプリート
  if (isTrial) {
    const tr = S.trial || { n: 0, miss: 0, got: {} };
    const at = cards.length - 1 - (cards[cards.length - 1]?.rar === 'L' ? 1 : 0);
    const have = { ...before }; cards.forEach((d, i) => { if (i !== at) have[d.id] = (have[d.id] || 0) + 1; });
    const id = at >= 0 ? trialPick(Math.random, tr, have, MAX_COPY) : null;
    let special = null;
    if (id) { special = BY_ID[id]; cards[at] = special; cards.sp = at; } // sp：とくべつ枠の ばしょ（まとめ開封の 結果で しるしを つける）
    S.trial = { n: (tr.n || 0) + 1, miss: special ? 0 : (tr.miss || 0) + 1, got: { ...tr.got } };
    for (const d of cards) S.trial.got[d.id] = (S.trial.got[d.id] || 0) + 1;
  }
  S.pts -= PB.pack; S.opened++; S.lost = 0; S.fresh = 1;
  for (const d of cards) S.cards[d.id] = (S.cards[d.id] || 0) + 1;
  return cards;
}
const canBuy = (p, back) => !!p && (p.trial ? ORIPA && back === trial : isOpen(p.id));
async function buy(p, back = shop) {
  if (!p || S.pts < PB.pack || !canBuy(p, back) || packLeft()) return back(); // ロックの パックは 買えない（おためしパックは おためしの 画面 だけ）。あける 間の あいだも
  const ok = await sheet(c(`<p>${ruby(`${p.name}を あける？`)}</p><p class="cs-math">${S.pts}P − ${PB.pack}P ＝ <b>${S.pts - PB.pack}</b>P</p>`),
    [{ label: 'あける', value: 1, kind: 'primary' }, { label: 'やめる', value: 0 }], { title: back === shop ? 'ショップ' : 'パック（おためし）' });
  if (!ok || packLeft()) return back();
  const before = { ...S.cards };
  const lavish = ORIPA && back === trial;
  const cards = openOne(p, lavish); // さきに のこす（とちゅうで とじても ポイントだけ へって カードが ない、に ならない）
  if (!cards) return back(); // コンプリート（ボタンは おせないので ここには こない）
  if (ORIPA) { S.packAt = Date.now(); S.packOk = 0; S.packRw = 0; } // 第21弾：ここから 3じかん（第37弾：もんだいで はやく した ぶんは 0 から）
  save();
  if (!SOLO) zukanPack(cards); // 単体版に ずかんは ない
  gacha(APP, cards, {
    got: true, // めくった カードの 下の まどに「〇〇を てに いれた！」
    eyebrow: `${NAME}　${ruby(p.name)}`, owned: new Set(Object.keys(before)), doneLabel: back === shop ? (ORIPA ? 'パック（TCG）へ' : 'ショップへ') : 'パック（おためし）へ', navTop: ORIPA, // 第23弾：合体版は まとめの 画面の「もどる」を 左上 cls: back === shop ? '' : 'pop',
    bonus: `<div class="bonus"><p class="bonus-title">${ruby(p.name)}</p><span>${c(`のこり ${S.pts}P`)}</span></div>`,
    lavish, // おためし：ふつうより 一だん はでな えんしゅつ（レジェンドは いちばん はでに）
    done: back, // トロフィーは つけない（トロフィーで こうちくの パックけんが ふえて しまう。この モードの ものは この モードの 中だけ）
  });
}
// ---- まとめ開封（合体版。×5・×10・×20・×30・×40・×50。第33弾で ×20〜×50 を たした）：中身の きめかたは 1パックずつと おなじ（openOne を n回）。1まいずつの えんしゅつは せず、ぜんぶを ならべた 結果の 画面 ----
const BULK = [5, 10, 20, 30, 40, 50]; // ×1 は「あける」。コインが たりない かずは おせない
const BIG_BULK = 20; // この かず いじょうは 結果を「カードごとに まとめた ならび」に（カードの 絵を 400まい ならべない）
const bulkBtns = (p, done, back) => (ORIPA ? `<span class="bulk-btns">${BULK.map((n) => `<button type="button" class="btn bulk" data-buyn="${p.id}" data-n="${n}" ${done || S.pts < PB.pack * n || packLeft() ? 'disabled' : ''}>×${n}<small>${PB.pack * n}${back === trial ? 'コイン' : 'P'}</small></button>`).join('')}</span>` : '');
async function buyMany(p, n, back = shop) {
  const cost = PB.pack * n;
  if (!ORIPA || !p || S.pts < cost || !canBuy(p, back) || packLeft()) return back(); // コインが たりなければ あけない（買える ぶん だけ には しない）
  const ok = await sheet(c(`<p>${ruby(`${p.name}を ${n}こ まとめて あける？`)}</p><p class="cs-math">${S.pts}P − ${PB.pack}P × ${n} ＝ <b>${S.pts - cost}</b>P</p>`),
    [{ label: `${n}こ あける`, value: 1, kind: 'primary' }, { label: 'やめる', value: 0 }], { title: back === shop ? 'パック（TCG）' : 'パック（おためし）' });
  if (!ok || packLeft()) return back();
  const before = { ...S.cards }, packs = [];
  for (let i = 0; i < n; i++) { const cs = openOne(p, back === trial); if (!cs) break; packs.push(cs); } // コンプリートに なったら そこで とめる（その ぶんの コインは へらない）
  if (packs.length) { S.packAt = Date.now(); S.packOk = 0; S.packRw = 0; } // 第21弾：まとめ開封も 1回（ここから 3じかん。第37弾：はやく した ぶんは 0 から）
  save();
  // レジェンドが 出た ときだけ、その 1まいずつに 1パック開封の レジェンドの えんしゅつを はさむ（出た じゅん。タップで とばせる）→ さいごに グリッドの 結果
  // 「まとめて みる」で のこりの えんしゅつを とばして 結果へ（第33弾：×20 いじょうで レジェンドが たくさん 出ても こまらない）
  const legs = packs.flat().filter((d) => d.rar === 'L');
  for (let i = 0; i < legs.length; i++) if ((await legendShow(legs[i], i, legs.length)) === 'all') break;
  bulkResult(p, packs, before, back);
}
// まとめ開封の レジェンド（2026-11-30 改）：1まいずつ ① えんしゅつ（くらく なる →「…！？」→ 白い 光 →「レジェンド ゲット！！」）→ ② その カードを 大きく 見る（ボタンで すすむ）
// えんしゅつ（①）は タップで とばせる（② へ）。② は「つぎへ」（まだ レジェンドが ある とき）／「けっかへ」（さいご）の ボタンで すすむ。data-phase：q → get → view
function legendShow(d, i, n) {
  return new Promise((res) => {
    const ov = document.createElement('div');
    ov.id = 'bulk-leg'; ov.className = 'bulk-leg'; ov.dataset.card = d.id; ov.dataset.i = i; ov.dataset.phase = 'q'; ov.setAttribute('role', 'status');
    const count = n > 1 ? `<p class="bl-count">レジェンド ${i + 1} / ${n}</p>` : '';
    const allBtn = '<button type="button" class="btn bl-all" data-blall="1">まとめて みる<small>のこりの えんしゅつを とばして 結果へ</small></button>';
    ov.innerHTML = `<div class="gx gx-dark gx-long"><b class="gx-q">…！？</b></div>${count}<p class="lq-up-skip">タップで とばす</p>${allBtn}`;
    document.body.appendChild(ov);
    let t2 = 0;
    // 「まとめて みる」（どの ばめんでも）：のこりの レジェンドの えんしゅつを ぜんぶ とばして 結果へ
    const all = (e) => { const b = e.target.closest?.('[data-blall]'); if (!b) return false; e.stopPropagation(); clearTimeout(t1); clearTimeout(t2); ov.remove(); res('all'); return true; };
    ov.addEventListener('click', (e) => { all(e); }, true);
    const view = () => { // ② カードを 大きく 見る
      clearTimeout(t1); clearTimeout(t2);
      if (ov.dataset.phase === 'view') return;
      ov.dataset.phase = 'view'; ov.onclick = null;
      ov.innerHTML = `<div class="gx gx-dark bl-bg"></div><div class="bl-view"><p class="bl-title">レジェンド！${n > 1 ? `<small>${i + 1} / ${n}</small>` : ''}</p><div class="bl-card2 big-card legend">${fullCard(d)}</div>
        <button type="button" class="btn primary bl-next" data-blnext="1">${i + 1 < n ? 'つぎへ' : 'けっかへ'}</button>${i + 1 < n ? allBtn : ''}</div>`;
      ov.querySelector('[data-blnext]').onclick = (e) => { e.stopPropagation(); ov.remove(); res(); };
    };
    const t1 = setTimeout(() => { // 白い 光 →「レジェンド ゲット！！」
      ov.dataset.phase = 'get';
      const f = document.createElement('div'); f.className = 'flash'; setTimeout(() => f.remove(), 900);
      ov.querySelector('.gx-dark').remove();
      ov.insertAdjacentHTML('afterbegin', `<div class="gx gx-dark bl-bg"></div><div class="gx gx-rays gx-rainbow"></div><div class="gx gx-big"><b>レジェンド<br>ゲット！！</b></div><div class="gx gx-cf">${gxConfettiHTML(70)}</div>`);
      ov.append(f);
      sfx.legend();
      t2 = setTimeout(view, 1800);
    }, 1500);
    ov.onclick = view; // えんしゅつは タップで とばす（カードの 画面へ）
  });
}
// まとめ開封の 結果：上に あわせた かず（ぜんぶで 何まい・レアリティべつ・あたらしい しゅるい・出た レジェンドの いちらん）
//  ×10 までは ぜんぶの カードを パックごとの グリッドで（レジェンドは にじいろに 光る。はじめて 手に 入れた しゅるいに NEW）
//  ×20 いじょう（第33弾。さいだい 400まい）：カードごとに まとめた かるい ならび（なまえ・色・×まい数・NEW。カードの 絵は ならべない）。タップで 大きく 見る
const BULK_RAR = ['L', 'R', 'U', 'C', 'B'];
function bulkResult(p, packs, before, back) {
  if (back === trial) lookPop(); else look();
  const seen = new Set(Object.keys(before).filter((id) => before[id] > 0)), fresh = new Set(), byRar = {}, byId = new Map();
  let total = 0;
  for (const cs of packs) for (const d of cs) {
    total++; byRar[d.rar] = (byRar[d.rar] || 0) + 1;
    const g = byId.get(d.id) || { d, n: 0, isNew: false }; g.n++; byId.set(d.id, g);
    if (!seen.has(d.id)) { seen.add(d.id); fresh.add(d.id); g.isNew = true; }
  }
  const legends = byRar.L || 0, big = packs.length >= BIG_BULK;
  // 第35弾：がくしゅうモード（おためし）は レアリティを 出さない（第15弾の きまり）。上は「レジェンド ○まい・あたらしい ○しゅるい」だけ。TCG は いままで どおり レアリティべつも
  const learnSide = back === trial;
  const legList = [...byId.values()].filter((g) => g.d.rar === 'L');
  const rarHTML = BULK_RAR.filter((r) => byRar[r]).map((r) => `<li class="br-${r}" data-rar="${r}"><span>${RAR[r]}</span><b>${byRar[r]}</b></li>`).join('');
  const legHTML = legList.length ? `<div class="bulk-legs" id="bulk-legs"><p>出た レジェンド（${legends}まい・${legList.length}しゅるい）</p><ul>${legList.map((g) => `<li><button type="button" class="bulk-leg-chip" data-card="${esc(g.d.id)}">${ruby(g.d.name)}${g.n > 1 ? `<small>×${g.n}</small>` : ''}${g.isNew ? '<i class="new">NEW</i>' : ''}</button></li>`).join('')}</ul></div>` : '';
  let body;
  if (!big) {
    const shownNew = new Set(Object.keys(before).filter((id) => before[id] > 0));
    body = `<ol class="bulk-list">${packs.map((cs, k) => `<li class="bulk-pack"><b class="bulk-no">${k + 1}</b><div class="bulk-grid">${cs.map((d, i) => {
      const isNew = !shownNew.has(d.id); if (isNew) shownNew.add(d.id);
      return `<button type="button" class="bulk-card ${d.rar === 'L' ? 'legend' : ''}" data-card="${esc(d.id)}"${cs.sp === i ? ' data-sp="1"' : ''}>${cardFace(d)}${isNew ? '<span class="new">NEW</span>' : ''}</button>`;
    }).join('')}</div></li>`).join('')}</ol>`;
  } else {
    const rows = [...byId.values()].sort((a, b) => BULK_RAR.indexOf(a.d.rar) - BULK_RAR.indexOf(b.d.rar) || b.n - a.n || (a.d.id < b.d.id ? -1 : 1));
    const col = (d) => [...(d.color || '')].filter((x) => 'WUKGR'.includes(x))[0] || 'C';
    body = `<p class="bulk-note">カードごとに まとめて います（タップで 大きく 見る）</p><ul class="bulk-sumlist" id="bulk-sumlist">${rows.map((g) => `<li><button type="button" class="bulk-row r-${g.d.rar} c-${col(g.d)}" data-card="${esc(g.d.id)}" data-n="${g.n}"><i class="dot"></i><span>${ruby(g.d.name)}</span>${g.isNew ? '<i class="new">NEW</i>' : ''}<b>×${g.n}</b></button></li>`).join('')}</ul>`;
  }
  // c()（P → コイン）は 上の ぶん だけ（カードの 文の「ポイント」を かえない ため）
  app().innerHTML = `<main class="zukan construct pb bulk-res ${big ? 'big' : ''} ${back === trial ? 'pop' : ''}" data-packs="${packs.length}">
    ${navTop(back === trial ? 'パック（おためし）へ' : 'パック（TCG）へ')}
    ${c(`<p class="eyebrow">${NAME}</p>
    <h2>${ruby(p.name)} × ${packs.length}</h2>
    ${learnSide ? `<p class="bulk-sum" id="bulk-sum">レジェンド <b class="lg">${legends}</b>まい・あたらしい <b>${fresh.size}</b>しゅるい</p>`
    : `<p class="bulk-sum" id="bulk-sum">ぜんぶで <b>${total}</b>まい の うち レジェンド <b class="lg">${legends}</b>まい・あたらしい カード <b>${fresh.size}</b>しゅるい</p>`}
    <p class="zk-total">のこり <b>${S.pts}</b>P</p>`)}
    ${learnSide ? '' : `<ul class="bulk-rar" id="bulk-rar" aria-label="レアリティべつ の まい数">${rarHTML}</ul>`}
    ${legHTML}
    ${body}
  </main>`;
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return back();
    const d = BY_ID[b.dataset.card]; if (!d) return;
    await sheet(`<div class="ante-card ${d.rar === 'L' ? 'legend' : ''}">${fullCard(d)}</div><p>もって いる <b>${own(d.id)}</b>まい</p>`, [{ label: 'もどる', value: 0, kind: 'primary' }], { title: ruby(p.name) });
  };
}

// ---- ③ デッキ：いくつも のこせる。カードは デッキの あいだで わけあえない。バトルには「つかう デッキ」で 出る ----
// きまりは こうちくモードの ノーマルと おなじ（20まい・30点・2色まで・同じ カードは 4まいまで）
const needList = (problems) => `<ul class="pb-list">${problems.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
const pips = (cols) => cols.map((c) => `<i class="pip m-${c}">${COLOR_NAME[c]}</i>`).join('') || '<i class="pip">むしょく</i>';
function deckList() {
  if (ORIPA) look();
  if (!S.open) return home();
  S.fresh = 0; save();
  const full = S.decks.length >= deckMax();
  const rows = S.decks.map((d) => {
    const D = deckInfo(d), on = d.id === S.active;
    return `<li><button type="button" class="cs-deck ${on ? 'on' : ''}" data-deck="${esc(d.id)}">
      ${on ? '<span class="cs-rule pb-use">つかう デッキ</span>' : ''}<b>${esc(d.name)}</b>
      <span class="cs-meta">${pips(D.cols)}<small>${D.count}まい ＋ きほん ${DECK_SIZE - D.count}まい・${D.points}点</small>${D.problems.length ? `<em>バトルに 出られない：${esc(D.problems[0])}</em>` : ''}</span>
    </button></li>`;
  }).join('');
  app().innerHTML = `<main class="zukan construct pb">
    ${navTop(homeL())}
    <p class="eyebrow">${NAME}</p>
    <h2>デッキ</h2>
    <p class="zk-note">カードは デッキの あいだで わけあえない。1つの デッキに 入れた カードは、ほかの デッキでは のこりの まい数しか つかえない（4まい もって いて、デッキに 3まい 入れたら、ほかの デッキには あと 1まい）。バトルには「つかう デッキ」で 出る。</p>
    ${S.decks.length ? `<ul class="cs-decks">${rows}</ul>` : '<p class="zk-note">デッキが 1つも ない。あたらしく つくろう。</p>'}
    ${activeDeck() && !deckInfo().problems.length ? '' : `<div class="pb-need"><p><b>バトルに 出られない</b>：${activeDeck() ? 'つかう デッキが まだ できて いない。' : 'つかう デッキが ない。'}</p>${activeDeck() ? needList(deckInfo().problems) : ''}</div>`}
    <div class="row-btns"><button type="button" class="btn" data-new="1" ${full ? 'disabled' : ''}>あたらしい デッキを つくる<small>${full ? `デッキは ${deckMax()}こまで${deckMax() < PB.deckMax ? '（せいちょうで ふえる）' : ''}` : `${S.decks.length} / ${deckMax()}こ`}</small></button></div>
    ${navBottom(`<button type="button" class="btn ghost" data-back="1">${homeL()}</button>`)}
  </main>`;
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) return home();
    if (b.dataset.new) return newDeck();
    const d = S.decks.find((x) => x.id === b.dataset.deck); if (!d) return;
    const D = deckInfo(d), on = d.id === S.active;
    const v = await sheet(`<p><b>${esc(d.name)}</b>${on ? '（つかう デッキ）' : ''}</p><p>${deckLine(D)}</p>${D.problems.length ? `<p class="zk-note">この デッキでは まだ バトルに 出られない。</p>${needList(D.problems)}` : ''}`,
      [...(on ? [] : [{ label: 'この デッキを つかう', value: 'use', kind: 'primary' }]), { label: 'なおす', value: 'edit', kind: on ? 'primary' : '' }, { label: 'けす（カードは もちものに もどる）', value: 'del' }, { label: 'とじる', value: null }], { title: 'デッキ' });
    if (v === 'use') { S.active = d.id; save(); }
    if (v === 'edit') return build(d);
    if (v === 'del') return dropDeck(d);
    return deckList();
  };
}
// けす：カードは なくならない（もちものに もどって、ほかの デッキに 入れられる）。つかう デッキを けす ときは、バトルに 出られるかを つたえる
async function dropDeck(d) {
  const on = d.id === S.active;
  const next = on ? S.decks.find((x) => x !== d && deckOk(x)) || null : null;
  const warn = !on ? '' : next
    ? `<p class="what">いま つかって いる デッキ。けすと、「${esc(next.name)}」が つかう デッキに なる。</p>`
    : '<div class="pb-need"><p><b>いま つかって いる デッキ。</b>ほかに かんせいした デッキが ないので、けすと <b>バトルに 出られなく なる</b>（あたらしく デッキを つくれば また 出られる）。</p></div>';
  const sure = await sheet(`<p>「${esc(d.name)}」を けす？</p><p class="zk-note">入れて いた カード ${d.cards.length}まいは もちものに もどる（なくならない）。</p>${warn}`,
    [{ label: 'けす', value: 1 }, { label: 'やめる', value: 0, kind: 'primary' }], { title: 'デッキを けす' });
  if (sure) {
    S.decks = S.decks.filter((x) => x !== d);
    if (on) S.active = (next || S.decks[0])?.id || null;
    save();
  }
  return deckList();
}
async function newDeck() {
  if (S.decks.length >= deckMax()) return deckList();
  const n = Math.max(0, ...S.decks.map((d) => +(/^デッキ (\d+)$/.exec(d.name)?.[1] || 0))) + 1;
  const deck = { id: `d${Date.now().toString(36)}`, name: `デッキ ${Math.max(n, 2)}`, cards: null };
  if (!poolFor(deck).real) {
    const v = await sheet(`<p>つかえる カードが のこって いない。もって いる カードは、ぜんぶ ほかの デッキに 入って いる。</p><p class="zk-note">ショップで パックを あけるか、ほかの デッキから カードを はずそう。</p>`,
      [S.pts >= PB.pack ? { label: 'ショップへ', value: 'shop', kind: 'primary' } : { label: 'もんだいへ', value: 'quiz', kind: 'primary' }, { label: 'とじる', value: 0 }], { title: 'あたらしい デッキ' });
    return v === 'shop' ? shop() : v === 'quiz' ? quiz() : deckList();
  }
  S.decks.push(deck);
  return build(deck);
}
// くむ：ぼうけん・こうちくと おなじ 画面。カードの 下に「もち（もって いる）・ほか（ほかの デッキで つかって いる）・あと（入れられる）」
function build(deck) {
  const { pool, real, phantom } = poolFor(deck);
  const idx = (ids) => { const used = new Set(); return ids.map((id) => pool.findIndex((x, k) => k < real && x === id && !used.has(k) && used.add(k))).filter((k) => k >= 0); };
  const C = {
    pool, phantom, stock: (id) => ({ own: own(id), other: usedOther(deck, id) }),
    pane: true, // 左に カードの ならび、右に えらんだ カードの せつめい
    deck: deck.cards ? idx(deck.cards) : null, stack: true, filterKey: FILTER_KEY,
    title: `${NAME}：${deck.name}`,
    cap: capNow(),
    auto: () => idx(autoCards(pool.slice(0, real), 'normal', null, capNow())), // おまかせ：のこって いる カードで いちばん つよい 2色
    save: () => { deck.cards = C.deck.map((k) => pool[k]); save(); },
    ok: async () => {
      const D = deckInfo(deck);
      if (!D.problems.length) { if (!activeDeck() || !deckOk(activeDeck())) { S.active = deck.id; save(); } return deckList(); }
      const v = await sheet(`<p>「${esc(deck.name)}」では まだ バトルに 出られない。</p>${needList(D.problems)}<p class="zk-note">カードが たりない ときは、ショップで パックを あけるか、ほかの デッキから カードを はずそう。</p>`,
        [{ label: 'デッキを なおす', value: 'deck', kind: 'primary' }, { label: 'デッキの いちらんへ', value: 0 }], { title: 'デッキ：まだ' });
      return v === 'deck' ? build(deck) : deckList();
    },
    back: { label: 'いちらんへ', go: deckList },
  };
  deckBuilder(C);
}

// ---- ④ バトル：ステージの 中の あいてを えらんで たたかう。ぜんいんを PB.need 回ずつ たおすと つぎの ステージが ひらく ----
let VIEW = null; // 見て いる ステージ（PB_STAGES.length ＝ むげんの たたかい）
let SWIPED = 0; // さいごに スワイプした とき（すぐ あとの タップを むしする）
// 「つよい」版を えらんで いる あいて（キー → 1）。3回 かつと えらべる（2026-11-30）
const MODE = new Map();
const withMode = (f) => (f && strongOk(S.beat, f) && MODE.get(f.key) ? strongFoe(f) : f);
const sigN = (f) => (f.boss ? SIG_COPIES.boss : SIG_COPIES.foe) + (f.plus || 0);
// デッキで たたかう あいての こうげきの くせ（enemies.js の pvp の style）
const AI_WORD = { rush: 'こうげきできる 子は ぜんぶ こうげき', guard: '数で かって いる ときだけ こうげき', '': 'ようすを 見て こうげき' };
// ステージを 左右に めくる（スワイプ・やじるし・下の 点）。まだの ステージも 見られるが、えらべない
function arena() {
  if (ORIPA) look();
  const t = top(), D = deckInfo(), N = PB_STAGES.length;
  const deckOk = !D.problems.length, bpOk = !ORIPA || bpOf('tcg').n > 0, ok = deckOk && bpOk; // 第27弾：バトルポイントが ない ときも あいてを えらべない
  const pages = N + (t >= PB_MAIN ? 1 : 0); // ステージ 1〜6 を クリアすると むげんの たたかいの ページが ふえる（特別ステージ 7 と いっしょに ひらく）
  if (VIEW == null) VIEW = Math.min(t, pages - 1);
  VIEW = Math.max(0, Math.min(pages - 1, VIEW));
  const endless = VIEW >= N, locked = !endless && VIEW > t, done = !endless && VIEW < t;
  const stars = (n) => `${'★'.repeat(Math.min(n, PB.need))}${'☆'.repeat(Math.max(0, PB.need - n))}${n > PB.need ? `（${n}回）` : ''}`;
  const foeRow = (f0) => {
    const f = withMode(f0), can = strongOk(S.beat, f0);
    const n = beatOf(f), c = f.char, place = foePlace(f);
    // 顔グラ（この 画面 だけ。ない あいては いままで どおり ばんごう）。よみこめない とき（onerror）も ばんごうに もどす（こわれた 画像の しるしを 出さない。2026-11-30）
    const face = PB_FACES[f.kihon ? c.id : f.floorId];
    return `<li class="pb-foe-row ${f.strong ? 'strong' : ''}"><button type="button" class="st-ep pb-char ${locked ? 'lock' : n >= PB.need ? 'done' : 'open'} ${f.strong ? 'strong' : ''}" data-foe="${esc(f.key)}" ${ok && !locked ? '' : 'disabled'}>
    <b>${face ? `<img class="pb-face" src="${face}" alt="" width="96" height="96" data-n="${f.k + 1}" onerror="this.replaceWith(document.createTextNode(this.dataset.n))">` : f.k + 1}</b><span><i class="st-title">${ruby(c.who)}${f.boss ? '<em class="pb-boss">ボス</em>' : ''}</i>
      <small class="pb-line">${ruby(`「${c.line}」`)}</small>
      <small class="pb-kind">${pips([...c.cols])}<span>${ruby(`${c.theme}・${c.style}${place ? `（${place}）` : ''}`)}</span></small>
      ${f.kihon ? '' : `<small class="pb-sig">${ruby(f.ghost
    ? `じぶんの デッキ（カード ${ghostDeck(f).ids.length}まい${ghostDeck(f).ids.length < 20 ? ' ＋ きほんカード' : ''}）で たたかう。${AI_WORD[ghostDeck(f).ai]}。きまり：${ghostDeck(f).rule}`
    : `きめわざ「${PB_SIG[f.floorId].def.name}」×${sigN(f)}：${PB_SIG[f.floorId].text}。なかま「${PB_PAL[f.floorId].def.name}」×${sigN(f)}：${PB_PAL[f.floorId].text}${f.buff ? '。ボスは 本気（ほんき）：クリーチャー ＋1/＋1' : ''}${f.lifeBonus ? `。てごわいので きみの ライフ ＋${f.lifeBonus}` : ''}`)}</small>`}
      ${f.strong ? `<small class="pb-strong-note">${ruby(`つよい：デッキが つよく なり、${PB_PASSIVE[anteKeyOf(f)].text}（ライフは おなじ）`)}</small>` : ''}
      <small>かった 回数 ${stars(n)}${S.strongWins?.[f.key] ? `（つよい ${S.strongWins[f.key]}回）` : ''}　＋${battleGain(f).base}P</small></span>
    <em>${locked ? 'まだ' : f.strong ? 'つよい' : n >= PB.need ? 'クリア' : `あと ${PB.need - n}回`}</em></button>${poolBtn(f)}
    ${can ? `<div class="pb-mode" role="group" aria-label="むずかしさ"><button type="button" class="${f.strong ? '' : 'on'}" data-mode="n" data-key="${esc(f.key)}" aria-pressed="${!f.strong}">ふつう</button><button type="button" class="${f.strong ? 'on' : ''}" data-mode="s" data-key="${esc(f.key)}" aria-pressed="${!!f.strong}">つよい</button></div>` : ''}</li>`;
  };
  const E = endless ? endlessAt(S.endless, S.seed) : null;
  const left = endless || locked ? 0 : stageLeft(VIEW);
  const dots = Array.from({ length: pages }, (_, si) => `<button type="button" class="pb-dot ${si === VIEW ? 'on' : ''} ${si < N && si > t ? 'lock' : ''}" data-stage="${si}" aria-label="${si >= N ? 'むげんの たたかい' : `ステージ ${si + 1}`}${si > t ? '（まだ）' : ''}">${si >= N ? '∞' : si + 1}</button>`).join('');
  app().innerHTML = c(`<main class="zukan construct pb pb-arena">
    ${navTop(homeL())}
    <p class="eyebrow">${NAME}　たおした てき ${S.wins}たい</p>
    <h2>バトル</h2>
    ${ORIPA ? '<!--bp-->' : ''}
    <div class="pb-pager" role="group" aria-label="ステージを えらぶ">
      <button type="button" class="btn pb-arrow" data-step="-1" ${VIEW <= 0 ? 'disabled' : ''} aria-label="まえの ステージ">◀</button>
      <p class="pb-page"><b>${endless ? 'むげんの たたかい' : `ステージ ${VIEW + 1}`}</b><span>${endless ? ruby(`${E.lap}しゅうめ`) : ruby(PB_STAGES[VIEW].name)}</span></p>
      <button type="button" class="btn pb-arrow" data-step="1" ${VIEW >= pages - 1 ? 'disabled' : ''} aria-label="つぎの ステージ">▶</button>
    </div>
    <div class="pb-dots">${dots}</div>
    <p class="zk-note pb-swipe-note">左右に スワイプ か ◀ ▶ で ステージを めくる。</p>
    <section class="st-ch ${locked ? 'pb-locked' : ''}">
      ${endless ? `<h3>むげんの たたかい<small class="st-guide">${ruby(`${E.lap}しゅうめ：てきの クリーチャーは ＋${E.buff}/＋${E.buff}。かった 数 ${S.endless}`)}</small></h3>
      <ol><li class="pb-foe-row"><button type="button" class="st-ep open pb-char" data-foe="endless" ${ok ? '' : 'disabled'}><b>∞</b><span><i class="st-title">${ruby(E.char.who)}</i><small class="pb-line">${ruby(`「${E.char.line}」`)}</small><small>${ruby(E.stageName)}　＋${battleGain(E).base}P</small></span><em>いどむ</em></button>${poolBtn(E)}</li></ol>`
    : `<h3><span>ステージ ${VIEW + 1}　${ruby(PB_STAGES[VIEW].name)}</span><small class="st-guide">${locked ? `まだ あかない：ステージ ${VIEW}の ぜんいんを ${PB.need}かいずつ たおすと あく` : done ? 'クリア！ なんどでも たたかえる' : `ぜんいんを ${PB.need}かいずつ たおすと つぎが あく（あと ${left}回）`}</small></h3>
      ${locked ? `<p class="pb-lock">まだ あかない。ステージ ${VIEW}の ぜんいんを ${PB.need}かいずつ たおすと あくよ。</p>` : ''}
      <ol>${foesOf(VIEW, S.seed).map(foeRow).join('')}</ol>`}
      <p class="zk-note">すきな あいてから たたかえる。かつと ポイントと カード 1まい（アンティ）。ぴったり 1回ごとに ＋${PB.exact}P（${PB.exactMax}回まで）。まけても ポイントと カードは なくならない。</p>
    </section>
    ${deckOk ? `<p class="deckline">つかう デッキ：${esc(activeDeck().name)}　${deckLine(D)}</p>`
    : `<div class="pb-need"><p><b>つかう デッキが まだ できて いない</b>ので、バトルに 出られない。</p>${needList(D.problems)}</div>`}
    ${S.open ? `<div class="row-btns"><button type="button" class="btn" data-go="deck">${deckOk ? 'デッキを かえる' : 'デッキを なおす'}</button></div>` : `<p class="pb-guide">${esc(`${PB_STARTER.name}で あいてを 1たい たおすと、ショップと デッキが あくよ。`)}</p>`}
    ${navBottom(`<button type="button" class="btn ghost" data-back="1">${homeL()}</button>`)}
  </main>`).replace('<!--bp-->', ORIPA ? bpHTML('tcg') : ''); // c() が「ポイント」を「コイン」に かえない ように あとから 入れる
  const step = (d) => { const v = VIEW + d; if (v < 0 || v >= pages) return; VIEW = v; arena(); };
  // スワイプ：よこに 40px いじょう（たてより よこが 大きい とき）。スワイプの すぐ あとの タップは あいてを えらばない
  const main = app().firstElementChild;
  let from = null;
  main.onpointerdown = (e) => { from = [e.clientX, e.clientY]; };
  main.onpointercancel = () => { from = null; };
  main.onpointerup = (e) => {
    if (!from) return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1]; from = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    SWIPED = Date.now(); step(dx < 0 ? 1 : -1);
  };
  if (ORIPA) watchBp('tcg', arena, 'main.pb-arena');
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled || Date.now() - SWIPED < 350) return;
    if (b.dataset.back) return home();
    if (b.dataset.go === 'deck') return deckList();
    if (b.dataset.step) return step(+b.dataset.step);
    if (b.dataset.stage != null) { VIEW = +b.dataset.stage; return arena(); }
    if (b.dataset.mode) { if (b.dataset.mode === 's') MODE.set(b.dataset.key, 1); else MODE.delete(b.dataset.key); return arena(); }
    if (b.dataset.pool) return poolSheet(b.dataset.pool === 'endless' ? endlessAt(S.endless, S.seed) : withMode(foesOf(VIEW, S.seed).find((f) => f.key === b.dataset.pool)));
    if (b.dataset.foe) return fight(b.dataset.foe === 'endless' ? endlessAt(S.endless, S.seed) : withMode(foesOf(VIEW, S.seed).find((f) => f.key === b.dataset.foe)));
  };
}
// ---- 報酬プール（2026-11-30）：たたかう まえに、その あいてに かつと もらえる かもしれない 18しゅるいを レアどごとに 見る ----
// レジェンドは 目立たせる。どの カードにも いま もって いる まい数（4まい もって いたら「＋20P に かわる」）
const poolBtn = (f) => `<button type="button" class="pb-pool-btn ${f.strong ? 'strong' : ''}" data-pool="${esc(f.key)}" aria-label="${esc(f.char.who)}の ほうしゅう"><b>${ICON.zukan}</b><small>ほうしゅう</small></button>`;
const RAR_ORDER = [['L', 'レジェンド'], ['R', 'レア'], ['U', 'アンコモン'], ['C', 'コモン']];
async function poolSheet(f) {
  if (!f) return;
  const pool = antePool(f);
  const cell = (d) => { const n = own(d.id), full = n >= MAX_COPY; return `<div class="pp-card ${d.rar === 'L' ? 'legend' : ''} ${n ? 'have' : 'none'}" data-pp="${esc(d.id)}">${cardFace(d)}<b class="pp-n ${full ? 'full' : ''}">${full ? `${MAX_COPY}まい` : `×${n}`}</b></div>`; };
  const body = RAR_ORDER.map(([r, label]) => { const xs = pool.filter((d) => d.rar === r); return xs.length ? `<section class="pp-sec pp-${r}"><h4>${label}<small>${xs.length}しゅるい</small></h4><div class="pp-grid">${xs.map(cell).join('')}</div></section>` : ''; }).join('');
  await sheet(`<p class="pp-note">${c(`かつと この ${pool.length}しゅるいの どれか 1まい（どれも おなじ 出やすさ）。${MAX_COPY}まい もって いる カードが 出たら ＋${PB.anteDupe}P に かわる。カードの 下の 数は いま もって いる まい数。`)}</p><div class="pp-pool" data-foe="${esc(anteKeyOf(f))}">${body}</div>`,
    [{ label: 'とじる', value: 0, kind: 'primary' }], { title: `${ruby(f.char.who)}${f.strong ? '（つよい）' : ''}の ほうしゅう`, cls: `pp-sheet ${f.strong ? 'pp-strong' : ''}` });
}
const anteKeyOf = (f) => (f.kihon ? f.kihon.id : f.floorId);
// アンティ：かって もらった カードを 大きく 見せる（くらい 画面の まんなかに カード、下の まどに「〇〇を てに いれた！」）
const anteShow = (d, dupe) => sheet(`<div class="ante-card ${d.rar === 'L' ? 'legend' : ''}">${fullCard(d)}</div>
  <p class="ante-msg">${ruby(`${info(d).name}を てに いれた！`)}</p>
  ${dupe ? `<p class="ante-dupe">もう ${MAX_COPY}まい もって いるので、<b>${c(`＋${PB.anteDupe}P`)}</b> に かわった</p>` : `<p class="ante-have">もって いる ${own(d.id)}まい</p>`}`,
  [{ label: 'つぎへ', value: 1, kind: 'primary' }], { title: 'アンティ：かって もらった カード', cls: 'ante', dismiss: false });
function fight(f) {
  if (!f || deckInfo().problems.length) return arena();
  if (ORIPA && !bpTake('tcg')) return arena(); // 第27弾：バトルポイントが ない（ボタンは おせない ので ふつうは ここに こない）
  const label = f.endless != null ? `むげん ${f.endless + 1}：${foeName(f)}` : `ステージ ${f.si + 1}：${foeName(f)}${f.strong ? '（つよい）' : ''}`;
  startBattle({
    deck: playDeck(), floor: pbFloor(f), diff: f.diff, floorName: label, buff: f.buff,
    life: f.lifeBonus ? 20 + f.lifeBonus : null, // とくに むずかしい あいて：ライフを 多く して はじめる
    extraNote: [f.buff ? `${f.lap ? `${f.lap}しゅうめ：` : 'ボスは 本気（ほんき）：'}てきの クリーチャーは ＋${f.buff}/＋${f.buff}` : '', f.lifeBonus ? `てごわい あいて なので、きみの ライフは ${20 + f.lifeBonus}から` : '',
      PB_SIG[f.floorId] && !f.kihon && !f.ghost ? `きめわざ「${PB_SIG[f.floorId].def.name}」：${PB_SIG[f.floorId].text}` : '',
      PB_PAL[f.floorId] && !f.kihon && !f.ghost ? `なかま「${PB_PAL[f.floorId].def.name}」：${PB_PAL[f.floorId].text}` : '',
      f.strong ? `つよい あいて：デッキが つよく なって いる。${PB_PASSIVE[anteKeyOf(f)].text}` : ''].filter(Boolean).join('。'),
    quit: { label: `${homeL()} もどる`, note: c('たたかいを やめて もどる？ ポイントと カードは そのまま。この てきには また いどめるよ。'), go: home },
    onEnd: async (r) => {
      S = load();
      if (!r.win) {
        S.lost = 1; save();
        await sheet(c(`<p>まけて しまった。でも、ポイントと カードは そのまま。</p><p class="zk-note">${!S.open ? 'もう いちど いどもう。' : S.pts >= PB.pack ? 'ショップで パックを あけて、デッキを つよく しよう。' : 'もんだいで ポイントを ためて、パックを あけよう。'}</p>`),
          [{ label: homeL(), value: 1, kind: 'primary' }], { title: r.draw ? 'ひきわけ' : 'まけて しまった', dismiss: false });
        return home();
      }
      // かち：さきに ぜんぶ のこす（まどを とじる まえに ブラウザを とじても なくならない）
      const g = battleGain(f, r.exact), before = S.pts, was = top(), openWas = packsFor().filter((p) => isOpen(p.id)).map((p) => p.id);
      const opened = !S.open && tutorialOk() && S.active === STARTER_ID; // きそデッキで 1たい たおした：ショップと デッキが あく
      S.wins++; S.pts += g.total; S.earned += g.total; S.lost = 0; S.gp += PB.gpWin; earn(g.total, PB.gpWin); if (opened) S.open = 1;
      if (f.endless != null) S.endless++; else S.beat[f.key] = beatOf(f) + 1;
      if (f.strong) S.strongWins = { ...(S.strongWins || {}), [f.key]: (S.strongWins?.[f.key] || 0) + 1 }; // 「つよい」版に かった 回数（かった 回数・パックの ひらきは ふつうと おなじ S.beat にも 入る）
      // アンティ：あいての ステージの カードを 1まい。もう 4まい もって いたら ポイントに
      const card = antePick(f, Math.random), dupe = own(card.id) >= MAX_COPY;
      if (dupe) { S.pts += PB.anteDupe; S.earned += PB.anteDupe; earn(PB.anteDupe); } else { S.cards[card.id] = own(card.id) + 1; S.fresh = 1; }
      // ステージを クリア：つぎの ステージ（さいごは むげんの たたかい）が ひらく
      const now = top(), cleared = now > was;
      if (cleared) { S.stage = now; S.gp += PB.gpStage * (now - was); earn(0, PB.gpStage * (now - was)); VIEW = now; }
      save();
      if (!SOLO && !dupe) zukanPack([card]);
      await sheet(c(`<p><b>${ruby(foeName(f))}</b>を たおした！</p>
        <p class="what">${f.strong ? 'つよい あいてに ' : ''}${f.boss ? 'ボスを たおした' : 'かった'} ＋${g.base}P${g.exact ? `　ぴったり ${Math.min(PB.exactMax, r.exact)}回 ＋${g.exact}P` : ''}</p>
        <p class="cs-math">${before}P ＋ ${g.total}P ＝ <b>${before + g.total}</b>P</p>
        <p class="what">せいちょうポイント ＋${PB.gpWin}${cleared ? `　ステージ クリア ＋${PB.gpStage * (now - was)}` : ''}（いま ${S.gp}）</p>`),
        [{ label: 'つぎへ', value: 1, kind: 'primary' }], { title: 'かった！', dismiss: false });
      await anteShow(card, dupe);
      // きまった あいてを PB.need 回 たおした：パックが ひらく
      const newPacks = packsFor().filter((p) => isOpen(p.id) && !openWas.includes(p.id));
      if (newPacks.length) await sheet(`<p>${newPacks.map((p) => `<b>${ruby(p.name)}</b>`).join('と ')}が ひらいた！ ショップで 買える。</p><p class="zk-note">${ruby(foeName(f))}を ${PB.need}回 たおした。</p>`, [{ label: 'つぎへ', value: 1, kind: 'primary' }], { title: 'パックが ひらいた', dismiss: false });
      if (cleared) {
        const N = PB_STAGES.length;
        NEWS_TEXT.pbStage = now >= N
          ? { name: 'ぜんぶの ステージを クリア', text: `特別（とくべつ）ステージ「${PB_STAGES[N - 1].name}」も クリアした！ おめでとう。「むげんの たたかい」は まだまだ つづく。` }
          : now === PB_MAIN && was < PB_MAIN
          ? { name: `むげんの たたかい と ステージ ${now + 1}`, text: `ステージ 1〜${PB_MAIN} を ぜんぶ クリアした！ おまけの「むげんの たたかい」（てきは 1しゅう ごとに つよく なる）と、特別（とくべつ）ステージ ${now + 1}「${PB_STAGES[now].name}」が ひらいた。` }
          : { name: `ステージ ${now + 1}「${PB_STAGES[now].name}」`, text: `ステージ ${was + 1}「${PB_STAGES[was].name}」の ぜんいんを ${PB.need}かいずつ たおした！ つぎの あいてが まって いる。` };
        await unlockSheet('pbStage');
      }
      if (opened) { await unlockSheet('pbOpen'); return home(); } // 「あたらしく ショップと デッキが かいほう された！」
      return arena();
    },
  });
}

// ---- ⑤ せいちょう：かつと もらう せいちょうポイントで、できる ことを ふやす（カードは つよく しない） ----
function grow() {
  if (ORIPA) look();
  if (!S.open) return home();
  const node = (b, n, i) => {
    const lv = S.tree[b.id] || 0, st = i < lv ? 'on' : i === lv && S.gp >= n.cost ? 'can' : 'lock';
    return `<li><button type="button" class="em-node ${st}" data-b="${b.id}" data-i="${i}"><span class="em-lv">${b.mark}<b>${i + 1}</b></span><span class="em-text">${ruby(c(n.text))}</span><em>${i < lv ? 'とった' : `${n.cost}ポイント`}</em></button></li>`;
  };
  // 「パック」の 枝（free）：ノード ＝ ロックの パック。じゅんばんの きまりは ない。ねだんと、あいてを あと 何回 たおせば ひらくか
  const packNode = (b, n, i) => {
    const p = packById(n.pack), ps = packState(p), st = ps.open ? 'on' : S.gp >= n.cost ? 'can' : 'lock';
    return `<li><button type="button" class="em-node ${st}" data-b="${b.id}" data-i="${i}" data-pack="${n.pack}"><span class="em-lv">${b.mark}<b>${i + 1}</b></span><span class="em-text">${ruby(c(n.text))}</span>
      <small class="em-foe">${ps.open ? '' : `${ruby(ps.u.who)}を あと ${ps.left}回`}</small><em>${ps.open ? 'ひらいた' : `${n.cost}ポイント`}</em></button></li>`;
  };
  // 「がくしゅう」の 枝（合体版・第22弾）：どれからでも。とった ものは lgate
  const learnNode = (b, n, i) => {
    const on = !!S.lgate?.[n.gate], st = on ? 'on' : S.gp >= n.cost ? 'can' : 'lock';
    return `<li><button type="button" class="em-node ${st}" data-b="${b.id}" data-i="${i}" data-gate="${n.gate}"><span class="em-lv">${b.mark}<b>${i + 1}</b></span><span class="em-text">${ruby(c(n.text))}</span><em>${on ? 'ひらいた' : `${n.cost}ポイント`}</em></button></li>`;
  };
  app().innerHTML = `<main class="zukan construct pb emblem">
    ${navTop(homeL())}
    <p class="eyebrow">${NAME}</p>
    <h2>せいちょう</h2>
    <p class="em-pts">せいちょうポイント <b id="pb-gp">${S.gp}</b><small>たたかいに かつと ＋${PB.gpWin}、ステージを クリアすると ＋${PB.gpStage}。${ORIPA ? 'コイン' : 'もんだいの ポイント（P）'}とは べつ${ORIPA ? '。がくしゅうでも もらえる（はじめての クリアなど）' : ''}</small></p>
    <p class="zk-note">えだごとに、左から じゅんばんに とれる（「パック」と「がくしゅう」の えだは どれからでも）。カードは つよく ならない：できる ことが ふえる。</p>
    ${TREE.map((b) => `<section class="em-branch ${b.free ? 'em-any' : ''}" data-branch="${b.id}"><h3>${b.mark} ${esc(b.name)}<small>${esc(c(b.note))}</small></h3><ol class="em-nodes">${b.nodes.map((n, i) => (b.learn ? learnNode : b.free ? packNode : node)(b, n, i)).join('')}</ol></section>`).join('')}
    ${navBottom(`<button type="button" class="btn ghost" data-back="1">${homeL()}</button>`)}
  </main>`;
  app().onclick = async (e) => {
    const el = e.target.closest('button'); if (!el) return;
    if (el.dataset.back) return home();
    const b = TREE.find((x) => x.id === el.dataset.b); if (!b) return;
    const i = +el.dataset.i, lv = S.tree[b.id] || 0, n = b.nodes[i];
    if (b.learn) {
      if (S.lgate?.[n.gate]) return toast('もう ひらいて いる');
      if (S.gp < n.cost) return toast(`せいちょうポイントが たりない（あと ${n.cost - S.gp}）`);
      const v = await sheet(`<p><b>${b.mark} ${esc(b.name)} ${i + 1}</b></p><p>${ruby(c(n.text))}</p><p class="cs-math">${S.gp} − ${n.cost} ＝ <b>${S.gp - n.cost}</b>ポイント</p>`,
        [{ label: 'ひらく', value: 1, kind: 'primary' }, { label: 'やめる', value: 0 }], { title: 'せいちょう' });
      if (v && S.gp >= n.cost && !S.lgate?.[n.gate]) { S.gp -= n.cost; S.lgate = { ...(S.lgate || {}), [n.gate]: 1 }; save(); toast('ひらいた！ がくしゅうで すすめるよ'); }
      return grow();
    }
    if (b.free) {
      const p = packById(n.pack), ps = packState(p), name = p.name.replace(/（[^）]*）/g, '');
      if (ps.open) return toast('もう ひらいて いる（ショップで 買える）');
      const can = S.gp >= n.cost;
      const v = await sheet(`<p><b>${b.mark} ${esc(b.name)} ${i + 1}</b></p><p>${ruby(c(n.text))}</p>${p.note ? `<p class="zk-note">${ruby(p.note)}</p>` : ''}
        <p class="what">カード ${ps.list.length}しゅるい・${c(`ショップで 1パック ${PB.pack}P`)}</p>
        <ul class="pb-list pb-how">
          <li>${ruby(`${ps.u.who}を ${PB.need}回 たおすと ひらく`)}<br><b>いま ${ps.wins}回・あと ${ps.left}回</b>${ps.canFight ? '' : `<br><small>ステージ ${ps.stage} が ひらくと たたかえる（いまは ポイントで ひらける）</small>`}</li>
          <li>せいちょうポイント <b>${n.cost}</b>で ひらく<br>${can ? `<span class="cs-math">${S.gp} − ${n.cost} ＝ <b>${S.gp - n.cost}</b>ポイント</span>` : `<small>いま ${S.gp}ポイント（あと ${n.cost - S.gp}）</small>`}</li>
        </ul>`,
        [{ label: 'ポイントで ひらく', note: `せいちょうポイント ${n.cost}`, value: 1, kind: 'primary', disabled: !can }, { label: 'やめる', value: 0 }], { title: 'せいちょう' });
      if (v && S.gp >= n.cost && !isOpen(p.id)) { S.gp -= n.cost; S.packs = { ...(S.packs || {}), [p.id]: 1 }; save(); toast(`${name}が ひらいた！ ショップで 買える`); }
      return grow();
    }
    if (i < lv) return toast('もう とって いる');
    if (i > lv) return toast('左の ものから じゅんばんに とろう');
    if (S.gp < n.cost) return toast(`せいちょうポイントが たりない（あと ${n.cost - S.gp}）`);
    const v = await sheet(`<p><b>${b.mark} ${esc(b.name)} ${i + 1}</b></p><p>${ruby(c(n.text))}</p><p class="cs-math">${S.gp} − ${n.cost} ＝ <b>${S.gp - n.cost}</b>ポイント</p>`,
      [{ label: 'とる', value: 1, kind: 'primary' }, { label: 'やめる', value: 0 }], { title: 'せいちょう' });
    if (v) { S.gp -= n.cost; S.tree = { ...S.tree, [b.id]: lv + 1 }; save(); }
    return grow();
  };
}
