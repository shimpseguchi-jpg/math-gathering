// かんたんバトル（がくしゅうモードの 中の、とても かんたんな バトル。2026-11-30）
// つかうのは カードの コストと パワー／タフネス だけ（効果・キーワード能力は つかわない）。画面は ui/easybattle.js
// きまり：
//  ・ライフ：じぶん 10、あいては むずかしさで 8／10／12。デッキは 10まい、手札 3まいで はじめ、ターンの はじめに 1まい ひく
//  ・ターンの はじめに 最大マナが 1 ふえる（10まで）。マナは まいターン ぜんぶ もどる。コストぶんの マナで カードを 出す
//  ・出た ターンの クリーチャーは こうげき できない。こうげきすると タップ（つぎの じぶんの ターンまで ブロック できない）
//  ・こうげきは 1体ずつ。まもる がわは じぶんの クリーチャー 1体で ブロック できる（1体が ブロック できるのは 1ターンに 1回）
//    ブロック されなければ あいての ライフが パワーぶん へる。ブロック されたら たがいに パワーぶんの ダメージ。タフネス いじょうの ダメージで たおれる
//    うけた ダメージは ターンの おわりに きえる
//  ・あいての ライフを 0 に したら かち。じぶんの ライフが 0 で まけ。10ターン（じぶんと あいてで 1ターン）おわったら ライフの 多い ほうの かち（同点は クリア）
import { BY_ID } from '../data/cards.js';

export const EASY = { life: 10, hand: 3, maxMana: 10, turns: 10, kinds: 5, copies: 2 };

// あいて（ステージ 1 の 3人。顔グラは PB_FACES の id）。デッキは きまった 10まい。むずかしい じゅんに クリーチャーが 大きく なる
// smart：ブロックの かんがえが すこし かしこい（大きな こうげきは うける）。いちばん つよい あいて だけ
export const EASY_FOES = [
  { id: 'kh1', who: 'ゴブリンの ガブ', level: 'やさしい', life: 8, coins: 30, line: 'ちいさい なかまで いくぞ！',
    deck: ['R76', 'R76', 'R76', 'R59', 'R59', 'R12', 'R12', 'R12', 'R03', 'R03'] },
  { id: 'pb1', who: 'もりの モリー', level: 'ふつう', life: 10, coins: 50, line: 'ゆっくり 大きく なるよ。',
    deck: ['G01', 'G01', 'G31', 'G31', 'G31', 'G95', 'G95', 'G97', 'G28', 'G28'] },
  { id: 'kh3', who: 'テフェリーの でし ミラ', level: 'つよい', life: 12, coins: 80, smart: true, line: 'よく 見て まもるよ。',
    deck: ['W60', 'W60', 'W100', 'W100', 'W30', 'U88', 'W92', 'W92', 'U86', 'U48'] },
];

// パワー／タフネス：きまった 数で ない カード（場の ようすで かわる）は、さいしょの 数（「2 + …」の 2）。わからなければ 1。タフネスは 1 いじょう
const base = (v) => (typeof v === 'number' ? v : (Number(/=>\s*\(?\s*(\d+)\s*\+/.exec(String(v))?.[1]) || 1));
export const easyPT = (d) => [Math.max(0, base(d.pow)), Math.max(1, base(d.tou))];
export const isCreature = (d) => !!d?.types?.includes('creature');

let UID = 0;
export const nextUid = () => ++UID; // 第42弾：ろうそくの森の トークン
// spell：クリーチャーで ない カード（第42弾 ろうそくの森の 呪文。場には 出ない。engine/cwspell.js で となえる）
const mk = (id, side) => { const d = BY_ID[id], [p, t] = easyPT(d); return { uid: ++UID, id, side, cost: d.cost || 0, p, t, dmg: 0, tapped: false, fresh: true, blocked: false, ...(isCreature(d) ? {} : { spell: true }) }; };

// rng：0〜1 を かえす 関数（デッキを まぜる）
function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// rules（第36弾 ろうそくの森）：きまりを かえる とき だけ わたす（なければ がくしゅうモードの かんたんバトルの EASY の まま）
//   { life, hand, maxMana, turns, refill（ターンの はじめに 手札が hand まいに なるまで ひく）, deck（じぶんの デッキの id。ある ときは pick を つかわない） }
//   第42弾（ろうそくの森 第2段）：spells（engine/cwspell.js の フック。{ ai(s, who)：CPU が 呪文を となえる、dealt(s, c, n)：クリーチャーが ダメージを あたえた }）
export function easyStart(pick, foe, rng = Math.random, rules = null) {
  const R = { ...EASY, ...(rules || {}) };
  const side = (ids, life, who) => {
    const deck = shuffle(ids.map((id) => mk(id, who)), rng);
    return { life, mana: 0, max: 0, deck, hand: deck.splice(0, R.hand), bf: [] };
  };
  const ids = R.deck ? [...R.deck] : pick.flatMap((id) => Array(R.copies).fill(id));
  const s = { P: side(ids, R.life, 'P'), E: side(foe.deck, foe.life, 'E'), foe, turn: 1, who: 'P', over: null, log: [], R };
  beginTurn(s, 'P');
  return s;
}

// ターンの はじめ：最大マナ +1（10まで）・マナ ぜんかい・1まい ひく・じぶんの クリーチャーが おきる（こうげき できる）
export function beginTurn(s, who) {
  const me = s[who], R = s.R || EASY;
  s.who = who;
  me.max = Math.min(R.maxMana, me.max + 1); me.mana = me.max;
  if (R.refill) { while (me.hand.length < R.hand && me.deck.length) me.hand.push(me.deck.shift()); } // 手札が hand まいに なるまで（ろうそくの森）
  else { const c = me.deck.shift(); if (c) me.hand.push(c); }
  for (const c2 of me.bf) { c2.tapped = false; c2.fresh = false; c2.blocked = false; }
  for (const c2 of s[who === 'P' ? 'E' : 'P'].bf) c2.blocked = false;
}
export const canPlay = (s, who, c) => s.who === who && !s.over && s[who].hand.includes(c) && c.cost <= s[who].mana;
export function play(s, who, c) {
  if (!canPlay(s, who, c) || c.spell) return false; // 呪文は 場に 出さない（engine/cwspell.js の cast）
  const me = s[who];
  me.mana -= c.cost; me.hand.splice(me.hand.indexOf(c), 1); c.fresh = true; c.tapped = false; c.dmg = 0; me.bf.push(c);
  s.log.push({ k: 'play', who, id: c.id });
  return true;
}
export const canAttack = (s, who, c) => s.who === who && !s.over && s[who].bf.includes(c) && !c.fresh && !c.tapped;
export const blockersOf = (s, who) => s[who].bf.filter((c) => !c.tapped && !c.blocked);
// こうげきを きめる（ブロックは まだ）。かえす あたいは その クリーチャー
export function declare(s, who, c) { if (!canAttack(s, who, c)) return null; c.tapped = true; return c; }
// ブロック（blk：ブロックする クリーチャー か null）の けっか。かえす あたい：{ hit, died: [..] }
export function resolve(s, atk, blk) {
  const foe = atk.side === 'P' ? 'E' : 'P', out = { atk, blk, hit: 0, died: [] };
  if (blk) {
    blk.blocked = true;
    blk.dmg += atk.p; atk.dmg += blk.p;
    for (const c of [atk, blk]) if (c.dmg >= c.t && (c === blk ? atk.p : blk.p) > 0) { const bf = s[c.side].bf; bf.splice(bf.indexOf(c), 1); out.died.push(c); }
    if (s.R?.spells) { s.R.spells.dealt(s, atk, atk.p); s.R.spells.dealt(s, blk, blk.p); } // 第42弾：魔力カウンター（青子）
  } else { s[foe].life = Math.max(0, s[foe].life - atk.p); out.hit = atk.p; s.R?.spells?.dealt(s, atk, atk.p); }
  s.log.push({ k: 'atk', who: atk.side, id: atk.id, blk: blk?.id || null, hit: out.hit, died: out.died.map((c) => c.id) });
  if (s[foe].life <= 0) s.over = foe === 'E' ? 'win' : 'lose';
  return out;
}
// ターンの おわり：ダメージが きえる。あいての ターンの おわり（10ターン目）で はんてい
export function endTurn(s) {
  for (const c of [...s.P.bf, ...s.E.bf]) { c.dmg = 0; if (c.tmp) { c.p -= c.tmp[0]; c.t -= c.tmp[1]; c.tmp = null; } } // tmp：この ターンだけの ＋／−（第42弾の 呪文）
  if (s.over) return s.over;
  if (s.who === 'P') { beginTurn(s, 'E'); return null; }
  if (s.turn >= (s.R || EASY).turns) { s.over = s.P.life >= s.E.life ? 'win' : 'lose'; s.judged = true; return s.over; }
  s.turn++; beginTurn(s, 'P');
  return null;
}

// ---- あいての かんがえ（とても かんたん）----
// 出す：出せる うちで いちばん 高い カードから じゅんに
//   第42弾：呪文（ろうそくの森）は さきに s.R.spells.ai が きめる（つかえる ばめん だけ）。のこりの マナで クリーチャー
export function aiPlays(s) {
  const out = s.R?.spells ? s.R.spells.ai(s, 'E') : [];
  for (;;) {
    const c = s.E.hand.filter((x) => !x.spell && x.cost <= s.E.mana).sort((a, b) => b.cost - a.cost || b.p - a.p)[0];
    if (!c) return out;
    if (!play(s, 'E', c)) return out; out.push(c);
  }
}
// こうげき：うごける クリーチャー ぜんぶ（パワーが 0 の 子は のこる）
export const aiAttackers = (s) => s.E.bf.filter((c) => canAttack(s, 'E', c) && c.p > 0).sort((a, b) => b.p - a.p);
// ブロック：のこる ブロック（ブロックしても たおれない）なら うける。いちばん 安い 子で
//  smart（いちばん つよい あいて）：たおせる なら うける／大きな こうげき（パワー 3 いじょう か、うけないと まけ）は、たおれても うける
export function aiBlock(s, atk) {
  const can = blockersOf(s, 'E').filter((b) => b.p > 0 || b.t > atk.p);
  const cheap = (a, b) => a.cost - b.cost || a.p + a.t - (b.p + b.t);
  const safe = can.filter((b) => b.t > atk.p).sort(cheap);
  if (safe.length) return safe[0];
  if (!s.foe.smart) return null;
  const kill = can.filter((b) => b.p >= atk.t).sort(cheap);
  if (kill.length && (atk.p >= 2 || kill[0].cost <= atk.cost)) return kill[0];
  if (atk.p >= 3 || atk.p >= s.E.life) return [...can].sort(cheap)[0] || null;
  return null;
}
