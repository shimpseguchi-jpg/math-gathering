// ろうそくの森（第36弾）の バランスを しらべる シミュレーション：自動で ランを くりかえし、7人 勝ちぬける わりあいを 出す
// つかいかた：node tools/cwsim.mjs [ラン数=3000]   （色は 5色 1色ずつ と 2色の くみあわせを ぜんぶ まぜる）
// プレイヤーの うごき：あいての CPU と おなじ かんがえ（高い カードから 出す・うごける 子で こうげき・たおれない ブロックだけ うける）
//   smart：いちばん つよい あいてと おなじ ブロック（たおせる なら うける・大きな こうげきは うける）。ドラフトは パワー＋タフネスの 大きい ほう
import { easyStart, canPlay, play, canAttack, declare, blockersOf, resolve, endTurn, aiPlays, aiAttackers, aiBlock } from '../js/engine/easy.js';
import { CW_RULES, CW, CW_COLS, CW_FOES, cwFoe, startDeck, offer2, libraryOf } from '../js/data/candlewood.js';
import { BY_ID } from '../js/data/cards.js';
import { easyPT } from '../js/engine/easy.js';

const N = Number(process.argv[2] || 3000), SMART = process.env.SMART !== '0';
let seed = Number(process.env.SEED || 12345);
const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
const val = (id) => { const [p, t] = easyPT(BY_ID[id]); return p + t - 0.3 * BY_ID[id].cost; };
const LEGS = libraryOf(Object.fromEntries(Object.keys(BY_ID).map((id) => [id, 1]))).map((d) => d.id);

// P の かんがえ（AI を P の がわで つかう ため、P と E を 入れかえた 状態で よぶ）
const swap = (s) => { const t = s.P; s.P = s.E; s.E = t; s.who = s.who === 'P' ? 'E' : 'P'; for (const c of [...s.P.bf, ...s.E.bf, ...s.P.hand, ...s.E.hand]) c.side = c.side === 'P' ? 'E' : 'P'; };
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
  const s = easyStart([], foe, rng, { ...CW_RULES, deck });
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
for (let i = 0; i < N; i++) { const w = run(combos[i % combos.length]); hist[w]++; for (let k = 0; k < w; k++) perFoe[k]++; }
const pct = (x) => `${((x / N) * 100).toFixed(1)}%`;
console.log(`ラン ${N}・プレイヤーの ブロック ${SMART ? 'かしこい' : 'ふつう'}`);
console.log('あいて：', FOES.map((f) => `${f.who.split(' ').pop()}(L${f.life}・PT${f.deck.reduce((t, id) => t + easyPT(BY_ID[id]).reduce((a, b) => a + b, 0), 0)})`).join(' / '));
console.log('勝った かずの 分布：', hist.map((x, i) => `${i}:${pct(x)}`).join(' '));
console.log('k人目まで 勝ちぬけた わりあい：', perFoe.map((x, i) => `${i + 1}:${pct(x)}`).join(' '));
console.log(`7人 勝ちぬけ：${pct(hist[7])}`);
