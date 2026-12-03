// ろうそくの森（2026-12-02 第36弾・第1段。docs/SANSU_ORIPA.md 36章）：TCGモードの あたらしい モード
// かんたんバトル（engine/easy.js）の きまりで、手札は いつも 2まいまで。うすい デッキで 7人と 連戦する ローグライク
// 第1段は クリーチャー だけ（コストと パワー／タフネス。カードの 効果は つかわない）
// 第2段（第42弾）：呪文が はたらく（効果表 data/cwspells.js・engine/cwspell.js）。効果表に ない 呪文は プールに 入れない。クリーチャーの 効果は いまも つかわない（青子・有珠の 魔力カウンター だけ）
import { BY_ID } from './cards.js';
import { CW_SPELLS } from './cwspells.js';
import { easyPT, isCreature } from '../engine/easy.js';

// バトルの きまり（engine/easy.js の rules）：手札は ターンの はじめに 2まいに なるまで ひく（refill）・ライフ 6・10ターンで はんてい（ほけん）
export const CW_RULES = { life: 6, hand: 2, maxMana: 10, turns: 10, refill: true };
export const CW = { draft: 4, foes: 7, spell: 0.3 }; // spell：ドラフト・ごほうびの 1まいが 呪文に なる わりあい（第42弾）
export const CW_COLS = ['W', 'U', 'K', 'R', 'G'];
export const CW_COL_NAME = { W: '白', U: '青', K: '黒', R: '赤', G: '緑' };

// 色べつの はじめの カード（コストの ひくい ふつうの クリーチャー。1色なら 3しゅるい × 2まい ＝ 6まい、2色なら 3まいずつ）
export const CW_START = {
  W: ['W10', 'W17', 'W03'], // いやしの 鷹 1/1・とりでの 精鋭 1/1・ニクスの 毛皮の ひつじ 0/5
  U: ['U18', 'U21', 'MY30'], // 雲ひれの 猛禽 1/1・空見の 弟子 1/1・見習いの 魔術師 1/2
  K: ['K02', 'K55', 'K87'], // どくの ネズミ 1/1・目玉こうもり 1/1・ヒル ずきの 生徒 2/2
  R: ['R76', 'R59', 'R12'], // サテュロスの 火なげ 1/1・もえる 1年生 1/1・火口の 射手 2/2
  G: ['G01', 'G20', 'G29'], // 森の ちいさな エルフ 1/1・実験体 一号 1/1・ほえる つのの けもの 3/2
};
export const startDeck = (cols) => (cols.length === 1 ? [...CW_START[cols[0]], ...CW_START[cols[0]]] : cols.flatMap((c) => CW_START[c]));

// 7人の あいて（ステージの キャラクターの 顔・なまえ・テーマ。デッキは その 色の クリーチャー 10まいを つくる）
// life：あいての ライフ（4 → 8）。bonus：デッキの つよさ（1まいの パワー＋タフネスの めやす ＝ コスト×2 ＋ bonus）
// bonus は tools/cwsim.mjs で きめた（7人 勝ちぬけ：かしこい うごき 約21%・かんたんな うごき 約15%。docs/SANSU_ORIPA.md 36章）
// spells：デッキに まぜる 呪文の まい数（第42弾。foeDeck の SPELL_AT）。第42弾で cwsim を 回しなおし、spells で 合わせた（第1段 19.4% → 第2段 21.0%。42章）
export const CW_FOES = [
  { id: 'kh1', who: 'ゴブリンの ガブ', cols: 'R', theme: '小さい なかまを たくさん', life: 4, bonus: -2, spells: 1 },
  { id: 'pb2', who: 'ひつじかいの メエ', cols: 'W', theme: 'まもりと かいふく', life: 5, bonus: -2, spells: 1 },
  { id: 'kh2', who: 'そらの ソラ', cols: 'U', theme: 'そらを とぶ なかま', life: 5, bonus: -1, spells: 2 },
  { id: 'pb1', who: 'もりの モリー', cols: 'G', theme: '大きな なかま', life: 6, bonus: -1, spells: 2 },
  { id: 'kh3', who: 'テフェリーの でし ミラ', cols: 'WU', theme: 'まもって とんで', life: 7, bonus: -1, spells: 2 },
  { id: 'gorgon', who: 'メドゥーサ', cols: 'KG', theme: '石の 庭', life: 7, bonus: -1, spells: 2, smart: true },
  { id: 'erebos', who: '死者の神（かみ） エレボス', cols: 'K', theme: 'さいごの あいて', life: 8, bonus: 0, spells: 3, smart: true, boss: true },
];

const colsOf = (d) => [...(d.color || '')].filter((x) => CW_COLS.includes(x));
// パワー／タフネスが 数で きまって いる（X や「場の ようすで かわる」だけの カードは、効果を つかわない この モードでは 0/1 に なって しまう ので のぞく。「2 + …」は 2 で つかえる）
const fixed = (v) => typeof v === 'number' || /=>\s*\(?\s*\d+\s*\+/.test(String(v));
const fixedPT = (d) => fixed(d.pow) && fixed(d.tou) && easyPT(d)[0] > 0;
// ドラフト・ごほうび・あいての デッキに つかえる クリーチャー：えらんだ 色（1色か 2色）の 中に おさまる 色の もの。レジェンド・トークン・きほんは のぞく
const POOL = new Map();
export function cwPool(cols) {
  const k = [...cols].sort().join('');
  if (!POOL.has(k)) POOL.set(k, Object.values(BY_ID).filter((d) => isCreature(d) && !d.token && !/^t_/.test(d.id) && d.rar !== 'L' && d.rar !== 'B' && fixedPT(d) && colsOf(d).length && colsOf(d).every((c) => cols.includes(c))).sort((a, b) => (a.id < b.id ? -1 : 1)));
  return POOL.get(k);
}
// 図書館：もって いる レジェンドの クリーチャー（もって いる まい数は へらない。1ランに 1まい。P/T だけ つかう）
// 第42弾：森で はたらく 呪文（効果表に ある もの）。えらんだ 色の 中に おさまる 色の もの
const SPOOL = new Map();
export function cwSpellPool(cols) {
  const k = [...cols].sort().join('');
  if (!SPOOL.has(k)) SPOOL.set(k, Object.keys(CW_SPELLS).map((id) => BY_ID[id]).filter((d) => d && colsOf(d).length && colsOf(d).every((c) => cols.includes(c))).sort((a, b) => (a.id < b.id ? -1 : 1)));
  return SPOOL.get(k);
}
export const isCwSpell = (id) => !!CW_SPELLS[id];
export const libraryOf = (cards) => Object.keys(cards || {}).filter((id) => cards[id] > 0 && BY_ID[id]?.rar === 'L' && isCreature(BY_ID[id]) && fixedPT(BY_ID[id])).map((id) => BY_ID[id]).sort((a, b) => a.cost - b.cost || (a.id < b.id ? -1 : 1));

// 2まい ていじ（ドラフト・ごほうび）：コモン 6・アンコモン 3・レア 1 の わりあいで、ちがう 2しゅるい
// 第42弾：1まいずつ CW.spell（3わり）の わりあいで 呪文（森で はたらく もの）
const RW = { C: 6, U: 3, R: 1 };
export function offer2(cols, rng = Math.random) {
  const out = [], sp = cwSpellPool(cols);
  for (let t = 0; out.length < 2 && t < 50; t++) {
    const pool = sp.length && rng() < CW.spell ? sp : cwPool(cols);
    let r = rng() * 10, rar = 'C'; for (const [k, w] of Object.entries(RW)) { if (r < w) { rar = k; break; } r -= w; }
    const xs = pool.filter((d) => d.rar === rar && !out.includes(d.id)), ys = xs.length ? xs : pool.filter((d) => !out.includes(d.id));
    if (ys.length) out.push(ys[Math.floor(rng() * ys.length)].id);
  }
  return out;
}

// あいての デッキ（10まい）：その 色の クリーチャーから、コストの ならび（CURVE）ごとに「パワー＋タフネス ≒ コスト×2 ＋ bonus」に ちかい もの。
// おなじ カードは 2まいまで。いつも おなじ 10まい（ランダム なし）
export const CW_CURVE = [1, 1, 2, 2, 2, 3, 3, 4, 4, 5];
// 第42弾：あいての 呪文。CURVE の うち SPELL_AT の ばしょ（コスト 2・3・4）を、その 色の 呪文（コストが その ばしょ いか）に かえる（foe.spells まい。あいてごとに きまった もの）
//   えらぶ じゅん：SPELL_PRI（ダメージ・たおす・−X/−X・トークン・＋X/＋X・ほか）→ コストの 高い ほう → id
export const SPELL_AT = [4, 6, 8];
const SPELL_PRI = ['dmg', 'kill', 'weak', 'token', 'pump', 'ctr', 'tap', 'heal', 'redraw'];
const pri = (id) => Math.min(...CW_SPELLS[id].map((e) => (SPELL_PRI.includes(e.k) ? SPELL_PRI.indexOf(e.k) : 9)));
export function foeDeck(foe) {
  const pool = cwPool(foe.cols.split('')), used = {}, out = [];
  const sp = cwSpellPool(foe.cols.split('')).filter((d) => !CW_SPELLS[d.id].some((e) => e.k === 'mp' || e.k === 'lose'));
  const at = new Set(SPELL_AT.slice(0, foe.spells || 0));
  for (const [i, cost] of CW_CURVE.entries()) {
    if (at.has(i)) {
      const d = sp.filter((x) => (used[x.id] || 0) < 1 && x.cost <= cost).sort((a, b) => pri(a.id) - pri(b.id) || b.cost - a.cost || (a.id < b.id ? -1 : 1))[0];
      if (d) { used[d.id] = 1; out.push(d.id); continue; }
    }
    const want = cost * 2 + foe.bonus;
    const cand = pool.filter((d) => (used[d.id] || 0) < 2 && d.cost <= cost && d.cost >= cost - 1).map((d) => { const [p, t] = easyPT(d); return { d, gap: Math.abs(p + t - want) + (d.cost === cost ? 0 : 0.5) + (p === 0 ? 1 : 0) }; })
      .sort((a, b) => a.gap - b.gap || (a.d.id < b.d.id ? -1 : 1));
    const d = cand[0]?.d; if (!d) continue;
    used[d.id] = (used[d.id] || 0) + 1; out.push(d.id);
  }
  return out;
}
export const cwFoe = (n) => { const f = CW_FOES[n]; return { ...f, deck: foeDeck(f), n, coins: 0 }; };
