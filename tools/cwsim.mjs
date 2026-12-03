// ろうそくの森（第36弾）の バランスを しらべる シミュレーション：自動で ランを くりかえし、7人 勝ちぬける わりあいを 出す
// つかいかた：node tools/cwsim.mjs [ラン数=3000]   （色は 5色 1色ずつ と 2色の くみあわせを ぜんぶ まぜる）
// プレイヤーの うごき：あいての CPU と おなじ かんがえ（高い カードから 出す・うごける 子で こうげき・たおれない ブロックだけ うける）
//   smart：いちばん つよい あいてと おなじ ブロック（たおせる なら うける・大きな こうげきは うける）。ドラフトは パワー＋タフネスの 大きい ほう
import { easyStart, canPlay, play, canAttack, declare, blockersOf, resolve, endTurn, aiPlays, aiAttackers, aiBlock } from '../js/engine/easy.js';
import { CW_RULES, CW, CW_COLS, CW_FOES, cwFoe, startDeck, offer2, libraryOf } from '../js/data/candlewood.js';
import { CW_HOOKS } from '../js/engine/cwspell.js';
import { CW_SPELLS } from '../js/data/cwspells.js';
import { BY_ID } from '../js/data/cards.js';
import { easyPT } from '../js/engine/easy.js';

const N = Number(process.argv[2] || 3000), SMART = process.env.SMART !== '0';
// 第42弾：らんすうを mulberry32 に（まえの 線形合同法は つづけて 2回 よぶと かたよる。第1段の 21% も この らんすうで はかりなおした ＝ 42章）
let seed = Number(process.env.SEED || 12345) >>> 0;
const rng = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// 第42弾：呪文の ねうち（めやす）。クリーチャーは パワー＋タフネス − 0.3×コスト
const FXV = { dmg: (e) => e.n * (e.to === 'any' ? 1.2 : 1), kill: () => 4.5, weak: (e) => (e.p + e.t) * 0.6, tap: (e) => 1.2 * e.n, pump: (e) => (e.p + e.t) * 0.6, ctr: (e) => 2 * e.n, token: (e) => (e.p + e.t) * e.n * 0.9, heal: (e) => e.n * 0.5, lose: (e) => -e.n * 0.6, redraw: () => 1.5, mp: () => 0.5 };
const val = (id) => (CW_SPELLS[id] ? CW_SPELLS[id].reduce((t, e) => t + FXV[e.k](e), 0) - 0.3 * BY_ID[id].cost : easyPT(BY_ID[id]).reduce((a, b) => a + b, 0) - 0.3 * BY_ID[id].cost);
const NOSP = process.env.NOSP === '1'; // 1：呪文なしで くらべる（第1段と おなじ うごき）
const LEGS = libraryOf(Object.fromEntries(Object.keys(BY_ID).map((id) => [id, 1]))).map((d) => d.id);

// P の かんがえ（AI を P の がわで つかう ため、P と E を 入れかえた 状態で よぶ）
const swap = (s) => { const t = s.P; s.P = s.E; s.E = t; s.who = s.who === 'P' ? 'E' : 'P'; for (const c of [...s.P.bf, ...s.E.bf, ...s.P.hand, ...s.E.hand, ...s.P.deck, ...s.E.deck]) c.side = c.side === 'P' ? 'E' : 'P'; };
function pTurn(s) {
  swap(s); const fs = s.foe; s.foe = { smart: SMART }; aiPlays(s); const atk = aiAttackers(s); s.foe = fs; swap(s);
  for (const a of atk.map((x) => s.P.bf.find((y) => y.uid === x.uid)).filter(Boolean)) {
    if (s.over || !canAttack(s, 'P', a)) continue;
    declare(s, 'P', a); resolve(s, a, aiBlock(s, a));
  }
}
function pBlock(s, a) {
  swap(s); const fs = s.foe; s.foe = { smart: SMART };
  const atk = s.P.bf.find((x) => x.uid === a.uid); const b = aiBlock(s, atk); s.foe = fs; swap(s);
  return b ? s.P.bf.find((x) => x.uid === b.uid) : null;
}
function battle(deck, foe) {
  const s = easyStart([], foe, rng, { ...CW_RULES, deck, ...(NOSP ? {} : { spells: CW_HOOKS }) });
  for (let g = 0; g < 100 && !s.over; g++) {
    pTurn(s); if (s.over) break;
    if (endTurn(s)) break;
    aiPlays(s);
    for (const a of aiAttackers(s)) { if (s.over) break; declare(s, 'E', a); resolve(s, a, pBlock(s, a)); }
    if (s.over) break;
    if (endTurn(s)) break;
  }
  return s.over === 'win';
}
// ためし：BONUS="0,0,1,…"・LIFE="4,5,…" で あいての つよさを かえて しらべる（データは かえない）
if (process.env.BONUS) process.env.BONUS.split(',').forEach((b, i) => { CW_FOES[i].bonus = +b; });
if (process.env.SPELLS) process.env.SPELLS.split(',').forEach((b, i) => { CW_FOES[i].spells = +b; });
if (process.env.SPR) CW.spell = +process.env.SPR;
if (NOSP) { CW.spell = 0; CW_FOES.forEach((f) => { f.spells = 0; }); }
if (process.env.LIFE) process.env.LIFE.split(',').forEach((b, i) => { CW_FOES[i].life = +b; });
const FOES = CW_FOES.map((_, n) => cwFoe(n));
function run(cols) {
  const deck = startDeck(cols);
  if (rng() < 0.85) deck.push(LEGS[Math.floor(rng() * LEGS.length)]); // 図書館（85% は かりる。もって いる レジェンドは ばらばら）
  for (let i = 0; i < CW.draft; i++) { const o = offer2(cols, rng); deck.push(val(o[0]) >= val(o[1]) ? o[0] : o[1]); }
  let w = 0;
  for (const f of FOES) { if (!battle(deck, f)) break; w++; const o = offer2(cols, rng); deck.push(val(o[0]) >= val(o[1]) ? o[0] : o[1]); }
  return w;
}
const combos = [...CW_COLS.map((c) => [c]), ...CW_COLS.flatMap((a, i) => CW_COLS.slice(i + 1).map((b) => [a, b]))];
const hist = Array(8).fill(0), perFoe = Array(7).fill(0);
const byCol = {}; const pct2 = (a) => `${((a[1] / a[0]) * 100).toFixed(1)}%（${a[0]}ラン）`;
for (let i = 0; i < N; i++) { const c = combos[i % combos.length], w = run(c); hist[w]++; for (let k = 0; k < w; k++) perFoe[k]++; const b = (byCol[c.join('')] ||= [0, 0]); b[0]++; if (w === 7) b[1]++; }
const pct = (x) => `${((x / N) * 100).toFixed(1)}%`;
console.log(`ラン ${N}・プレイヤーの ブロック ${SMART ? 'かしこい' : 'ふつう'}`);
console.log('あいて：', FOES.map((f) => `${f.who.split(' ').pop()}(L${f.life}・PT${f.deck.reduce((t, id) => t + easyPT(BY_ID[id]).reduce((a, b) => a + b, 0), 0)})`).join(' / '));
console.log('勝った かずの 分布：', hist.map((x, i) => `${i}:${pct(x)}`).join(' '));
console.log('k人目まで 勝ちぬけた わりあい：', perFoe.map((x, i) => `${i + 1}:${pct(x)}`).join(' '));
console.log(`7人 勝ちぬけ：${pct(hist[7])}`);
if (process.env.COLS) { for (const c of combos) { const k = c.join(''); console.log(k, pct2(byCol[k])); } }
