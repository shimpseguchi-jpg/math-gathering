// 第58弾：さんすうオリパ「たびびとの ちょうせん」（docs/SANSU_ORIPA.md 58章）の きまり。画面は js/ui/tabi.js
// ・TCGモードに むけた じゅんびの モード。がくしゅうモードの ホームに、あそべる あいだ だけ パネルが 出る
// ・先生が 先生画面で つくる あいことば（ひらがなの ことば。発行から 3じかん・セーブごとに 1回）を「？？？」に 入れると、その ときから 1じかん あそべる
// ・1じかんは 端末の 時計で はかる。時計を もどしても のびない ように「見た いちばん おそい 時刻」（seen）を セーブに のこす
// ・デッキ：色を 1つ → その 色の もって いる カードから 3しゅるい → のこり 7しゅるいは おなじ 色から ランダム → 2まいずつで 20まい。たりない ぶんは その 色の きほんカード
// ・あいて：たびびと 4人（赤 チャンドラ・青 ジェイス・緑 ガラク・白 ギデオン）。ふつうの 20まいデッキ・ふつうの AI。つよさの ちがいは デッキの レアリティ だけ
// ・ほうしゅう：コインは なし。かつと せいちょうポイント ＋2。おなじ たびびとに 3回 かつと ＋5 と 限定レジェンド（js/data/set18.js。パックには 出ない）
import { BY_ID, TABI_BASIC } from './cards.js';
import { colorsOf } from '../engine/game.js';

export const TABI_MS = 60 * 60 * 1000; // あそべる 時間（1じかん）
export const TABI_PICK = 3, TABI_KINDS = 10, TABI_COPIES = 2; // えらぶ しゅるい・ぜんぶの しゅるい・1しゅるいの まい数（3 ＋ 7 ＝ 10しゅるい × 2 ＝ 20まい）
export const TABI_GP = { win: 2, legend: 5 }; // かった ときの せいちょうポイント・3回めに かった とき（レジェンドを もらう とき。win の かわり）
export const TABI_NEED = 3; // レジェンドを もらう までに かつ 回数
export const TABI_COLS = ['W', 'U', 'K', 'R', 'G'];
// たびびと（NPC）。ids：10しゅるい（2まいずつ）。rar：レアリティの くみあわせ（C コモン・U アンコモン・R レア・L レジェンド）＝ つよさ
// art：カットインの 絵（もらえる カードの イラスト と おなじ）
export const TABI_NPCS = [
  { id: 'chandra', who: 'チャンドラ', col: 'R', card: 'TB01', lv: 1, rar: 'C8・U2',
    ids: ['R12', 'R27', 'R28', 'R02', 'R93', 'R18', 'R21', 'R04', 'R05', 'R13'] },
  { id: 'jace', who: 'ジェイス', col: 'U', card: 'TB02', lv: 1, rar: 'C5・U4・R1',
    ids: ['U20', 'U01', 'U10', 'U93', 'U03', 'U98', 'U34', 'U99', 'U05', 'U07'] },
  { id: 'garruk', who: 'ガラク', col: 'G', card: 'TB03', lv: 2, rar: 'C5・U3・R2',
    ids: ['G29', 'G31', 'G95', 'G28', 'G09', 'G21', 'G13', 'G34', 'G39', 'G16'] },
  { id: 'gideon', who: 'ギデオン', col: 'W', card: 'TB04', lv: 3, rar: 'C3・U3・R2・L2',
    ids: ['W100', 'W28', 'W11', 'W14', 'W105', 'W33', 'W38', 'W08', 'W09', 'W26'] },
];
export const TABI_BY = Object.fromEntries(TABI_NPCS.map((n) => [n.id, n]));
export const npcDeck = (n) => n.ids.flatMap((id) => Array(TABI_COPIES).fill(BY_ID[id]));
export const TABI_CARDS = TABI_NPCS.map((n) => n.card);

// ---- 1じかん ----
// セーブの tabi：{ until（おわる 時刻）, seen（見た いちばん おそい 時刻）, got（つかった あいことばの id）, wins, deck }
export const tabiNow = (t, now) => Math.max(now, Number(t?.seen) || 0); // 時計を もどしても すすまない
export const tabiLeft = (t, now) => (t && t.until > 0 ? Math.max(0, t.until - tabiNow(t, now)) : 0);
export const tabiOn = (t, now) => tabiLeft(t, now) > 0;
// 時刻を 見た：seen を すすめる（セーブ t を かえる）
export function tabiSeen(t, now) { if (t) t.seen = tabiNow(t, now); return t; }
// あいことばを つかった：いま（見た いちばん おそい 時刻）から 1じかん
export function tabiStart(t, now, id) {
  const x = t || {};
  x.seen = tabiNow(x, now);
  x.until = x.seen + TABI_MS;
  x.got = [...(x.got || []), id].slice(-30);
  x.wins ||= {};
  return x;
}
export const fixTabi = (t) => {
  if (!t || typeof t !== 'object') t = {};
  const wins = {};
  for (const n of TABI_NPCS) wins[n.id] = Math.max(0, Math.floor(+t.wins?.[n.id] || 0));
  const d = t.deck && TABI_COLS.includes(t.deck.col) && Array.isArray(t.deck.ids) && t.deck.ids.length === TABI_KINDS && t.deck.ids.every((id) => BY_ID[id]) ? t.deck : null;
  return { until: Math.max(0, +t.until || 0), seen: Math.max(0, +t.seen || 0), got: Array.isArray(t.got) ? t.got.map(String).slice(-30) : [], wins, deck: d };
};

// ---- デッキ ----
// その 色の もって いる カード（きほんカードは のぞく）。多色の カードは どちらの 色でも 入る。cards：セーブの cards（{ id: まい数 }）
export const tabiPool = (cards, col) => Object.keys(cards || {}).filter((id) => (cards[id] || 0) > 0 && BY_ID[id] && !BY_ID[id].basic && !BY_ID[id].tabiBasic && colorsOf(BY_ID[id]).includes(col))
  .sort((a, b) => (BY_ID[a].cost - BY_ID[b].cost) || (a < b ? -1 : 1));
// えらんだ 3しゅるい ＋ ランダムの 7しゅるい → { col, ids（10しゅるい）, pick, basic（きほんカードで うめた しゅるいの 数）}
export function tabiDeck(cards, col, pick, rng = Math.random) {
  const pool = tabiPool(cards, col), mine = [...new Set((pick || []).filter((id) => pool.includes(id)))].slice(0, TABI_PICK);
  const rest = pool.filter((id) => !mine.includes(id));
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const ids = [...mine, ...rest.slice(0, TABI_KINDS - mine.length)];
  const basic = TABI_KINDS - ids.length;
  while (ids.length < TABI_KINDS) ids.push(TABI_BASIC[col].id); // きほんカード（バニラクリーチャー 2/2）
  return { col, ids, pick: mine, basic };
}
export const tabiCards = (deck) => deck.ids.flatMap((id) => Array(TABI_COPIES).fill(BY_ID[id]));

// ---- ほうしゅう ----
// かった：wins を 1 ふやす → { gp, legend（もらう カードの id か null）, n（かった 回数）}
export function tabiWin(t, npcId) {
  const n = (t.wins[npcId] = (t.wins[npcId] || 0) + 1);
  const third = n === TABI_NEED;
  return { n, gp: third ? TABI_GP.legend : TABI_GP.win, legend: third ? TABI_BY[npcId].card : null };
}

// ---- せりふ（docs/SANSU_ORIPA.md 58章に ぜんぶ のせる）----
// pick：えらんだ とき・start：はじめ・mid：ちゅうばん（じぶんの 5ターンめ）・foe：たびびとが ゆうり（ライフ 5 いじょう 上）・me：きみが ゆうり・
// foeEnd：たびびとの とどめ・meEnd：きみの とどめ・win：おわり（きみの かち）・lose：おわり（きみの まけ）・legend：レジェンドを もらう とき
export const TABI_SCENES = ['pick', 'start', 'mid', 'foe', 'me', 'foeEnd', 'meEnd', 'win', 'lose', 'legend'];
export const TABI_LINES = {
  chandra: {
    pick: 'あたしと しょうぶ？ いいね、もえて きた！',
    start: 'さあ、いくよ！ ほのおの いきおいで おしきるからね！',
    mid: 'まだまだ これから！ あつく なって きたよ！',
    foe: 'どう？ あたしの ほのおは とまらないよ！',
    me: 'やるじゃない…！ でも ここからが ほんばん！',
    foeEnd: 'これで きめる！ ほのおよ、とどけ！',
    meEnd: 'うそっ、ここで くるの!? …まいった！',
    win: 'あー、まけた！ でも たのしかった。また もえる しょうぶを しようね！',
    lose: 'ふふん、あたしの かち！ くやしかったら もう いちど おいで！',
    legend: '3回も まけるなんてね。これ、あたしの 分身（ぶんしん）。きみと いっしょに もえて くれるよ！',
  },
  jace: {
    pick: 'わたしを えらぶとは。きみの かんがえを 見せて もらおう。',
    start: 'しょうぶは よく かんがえた ほうが かつ。はじめよう。',
    mid: 'ここまでは よそうどおり。つぎの 一手（いって）が だいじだ。',
    foe: 'きみの うごきは もう よめて いるよ。',
    me: 'なるほど…その 手は かんがえて いなかった。',
    foeEnd: 'これで こたえあわせだ。',
    meEnd: 'みごとな けいさんだ。わたしの まけだね。',
    win: 'きみの かんがえる 力（ちから）は ほんものだ。また なぞときを しよう。',
    lose: 'おしかったね。どこで まちがえたか、ふりかえって みよう。',
    legend: '3回の まけを みとめよう。わたしの 分身（ぶんしん）を きみに あずける。かしこく つかって くれ。',
  },
  garruk: {
    pick: 'おれに いどむか。森（もり）の きびしさを おしえて やろう。',
    start: 'かりの はじまりだ。にげるなよ！',
    mid: 'いいぞ、もっと ほんきで かかって こい！',
    foe: 'どうした、えものの ほうが よわいぞ！',
    me: 'ぐっ…なかなか 力（ちから）が あるな！',
    foeEnd: 'これで おわりだ！ けものたちよ、すすめ！',
    meEnd: 'ぬう…おれが おされる とは！',
    win: 'ははっ、きみは つよい かりゅうどだ。また 森（もり）で 会（あ）おう！',
    lose: 'まだまだだな。きたえて また こい！',
    legend: '3回も おれを たおすとは。この 分身（ぶんしん）を つれて いけ。森（もり）の 力（ちから）が きみを まもる。',
  },
  gideon: {
    pick: 'よく 来（き）た。せいせいどうどうと しょうぶしよう。',
    start: 'なかまを しんじて たたかう。それが わたしの やりかただ。',
    mid: 'いい たたかいだ。さいごまで 気（き）を ぬくな。',
    foe: 'わたしたちの まもりは かたいぞ！',
    me: 'すばらしい せめだ…！ だが まだ たおれない！',
    foeEnd: 'これが ちかいの 一げきだ！',
    meEnd: 'みごと…！ きみの かちだ。',
    win: 'きみの ゆうきに けいいを。また 手（て）あわせ しよう。',
    lose: 'くじけるな。なんどでも 立（た）ちあがれば いい。',
    legend: '3回の しょうりを たたえて、わたしの 分身（ぶんしん）を きみに たくそう。なかまを まもって くれ。',
  },
};
// バトル中の せりふの きっかけ（じぶんの ターンの はじめに しらべる。それぞれ 1回 だけ）。→ 出す 場面 か null
export const TABI_GAP = 5; // ゆうり ＝ ライフが 5 いじょう 上
export function tabiTurnScene(n, me, foe, said) {
  if (n === 1 && !said.start) return 'start';
  if (foe - me >= TABI_GAP && !said.foe) return 'foe';
  if (me - foe >= TABI_GAP && !said.me) return 'me';
  if (n >= 5 && !said.mid) return 'mid';
  return null;
}
