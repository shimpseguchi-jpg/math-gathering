// 第58弾「たびびとの ちょうせん」の たびびと（NPC）の つよさの めやす（AI どうし）：node tools/sim_tabi.mjs
//   プレイヤー役：おためしパックを PACKS こ あけた カードで、たびびとの ちょうせんの デッキ（色を 1つ・つよい 3しゅるい ＋ ランダム 7しゅるい・2まいずつ）
//   その デッキで 4人の たびびとと N回ずつ たたかう。たねは いつも おなじ。環境変数：N（ふつう 40）・PACKS（例 3,8,20）
import { trialPack, TRIAL_LEGENDS } from '../js/data/packbattle.js';
import { BY_ID } from '../js/data/cards.js';
import { pvp } from '../js/data/enemies.js';
import { openPack, fight } from '../js/engine/run.js';
import { seeded } from '../js/engine/rng.js';
import { TABI_NPCS, npcDeck, tabiDeck, tabiCards, tabiPool } from '../js/data/tabi.js';

const N = Number(process.env.N ?? 40), PACKS = (process.env.PACKS || '3,8,20').split(',').map(Number);
const RANK = { C: 1, U: 2, R: 3, L: 4 };
const p = trialPack();
function myDeck(packs, i) {
  const rng = seeded(500 + packs * 131 + i * 7919), have = {};
  for (let k = 0; k < packs; k++) for (const d of openPack(rng, { ids: p.ids, legends: TRIAL_LEGENDS, have, max: 4 })) have[d.id] = (have[d.id] || 0) + 1;
  const col = ['R', 'U', 'G', 'W'][i % 4]; // 色は じゅんばんに
  const pool = tabiPool(have, col).sort((a, b) => (RANK[BY_ID[b].rar] - RANK[BY_ID[a].rar]) || (BY_ID[b].cost - BY_ID[a].cost)); // つよそうな 3しゅるいを えらぶ
  const d = tabiDeck(have, col, pool.slice(0, 3), rng);
  return { cards: tabiCards(d), basic: d.basic, kinds: pool.length };
}
const out = [];
for (const packs of PACKS) {
  const row = { packs, rates: {}, basic: 0 };
  for (const n of TABI_NPCS) {
    let win = 0;
    for (let i = 0; i < N; i++) {
      const me = myDeck(packs, i); row.basic += me.basic / (N * TABI_NPCS.length);
      const s = await fight(me.cards, null, { floor: pvp({ deck: npcDeck(n), name: n.who, life: 20, first: 'P' }), diff: 'normal', seed: 7 + i * 31, maxTurns: 40 });
      if (s.over === 'win') win++;
    }
    row.rates[n.who] = win / N;
  }
  out.push(row);
  console.log(`おためしパック ${packs}こ（きほんカードで うめた しゅるい へいきん ${row.basic.toFixed(1)}）：${Object.entries(row.rates).map(([w, r]) => `${w} ${(r * 100).toFixed(0)}%`).join('・')}`);
}
