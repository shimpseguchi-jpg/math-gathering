// パック＆バトルの ステージごとの かちりつ（AI どうし）：node tools/sim_pb.mjs
//   プレイヤー役の AI が、その ステージの ころに もって いそうな パックの 数で つくった おまかせデッキ（engine/run.js の buildDeck）で、
//   その ステージの あいて ぜんいんと N回ずつ たたかう。たねは いつも おなじ（まえと あとで くらべられる）
//   環境変数：N（1人あたりの 回数。ふつう 60）・STAGES（例 0,1,2）・STRONG=1（「つよい」版。あれば）・JSON=1（けっかを JSON で）
import { BY_ID } from '../js/data/cards.js';
import { PB, PB_STAGES, foesOf, foeFloor, guildFloor, towerFloor, packsFor, capOf } from '../js/data/packbattle.js';
import { openPack, buildDeck, fight } from '../js/engine/run.js';
import { seeded } from '../js/engine/rng.js';

const N = Number(process.env.N ?? 60);
const STAGES = process.env.STAGES ? process.env.STAGES.split(',').map(Number) : PB_STAGES.map((_, i) => i);
// ステージごとの パックの 数・つかえる パック・キャパシティ（せいちょうの 段）：すすむ ほど ふえる
const PACKS = [3, 5, 8, 12, 16, 20, 24];
const EARLY = ['p1', 's1', 's2'], LATER = ['p1', 's1', 's2', 's3', 's4', 's5', 's9'];
function deckFor(si, k) {
  const rng = seeded(1000 + si * 97 + k * 7919), have = {}, pool = [];
  const ids = (si <= 2 ? EARLY : LATER).map((id) => packsFor().find((p) => p.id === id)).filter(Boolean);
  for (let i = 0; i < PACKS[si]; i++) {
    const p = ids[i % ids.length];
    for (const d of openPack(rng, { ids: p.ids, have, max: 4 })) { have[d.id] = (have[d.id] || 0) + 1; pool.push(d); }
  }
  return buildDeck(pool, { capacity: capOf({ cap: Math.min(5, si) }) }).deck;
}
const floorOf = (f) => (f.kihon ? foeFloor(f) : f.ghost ? guildFloor(f) : towerFloor(f));
const out = [];
for (const si of STAGES) {
  const foes = foesOf(si, 1), rows = [];
  for (const f of foes) {
    let win = 0;
    for (let i = 0; i < N; i++) {
      const deck = deckFor(si, i % 6); // デッキは 6しゅるいを じゅんばんに
      const s = await fight(deck, null, { floor: floorOf(f), diff: f.diff, seed: 1 + i * 31 + f.k, buff: f.buff, life: f.lifeBonus ? 20 + f.lifeBonus : null, maxTurns: 40 });
      if (s.over === 'win') win++;
    }
    rows.push({ key: f.key, who: f.char.who.replace(/（[^）]*）/g, ''), rate: win / N });
  }
  const avg = rows.reduce((t, r) => t + r.rate, 0) / rows.length;
  out.push({ si, name: PB_STAGES[si].name.replace(/（[^）]*）/g, ''), avg, rows });
  if (!process.env.JSON) console.log(`ステージ ${si + 1} ${out[out.length - 1].name}：へいきん ${(avg * 100).toFixed(0)}%　${rows.map((r) => `${r.who} ${(r.rate * 100).toFixed(0)}%`).join('・')}`);
}
if (process.env.JSON) console.log(JSON.stringify(out));
