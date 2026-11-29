// カードの イラストを js/data/cardart.js に する（docs/SANSU_ORIPA.md 12章「イラストの あと付け」）
//   置き場所：img/cards/<カードID>.png（例：img/cards/FG02.png。ID は カードの id（BY_ID の キー）と ぴったり おなじ）
//   つかいかた：node tools/gen_cardart.mjs → js/data/cardart.js を 書きなおす → node tools/build_oripa.mjs（ほかの 1ファイル版も つくりなおす）
//   絵は そのまま 入れる（ちぢめたり 色を へらしたり しない）。ドット絵の まま 大きく 見せる（image-rendering: pixelated）
//   おすすめ：よこ 4：たて 3（例 128×96 か 160×120）・PNG・1まい 20KB くらい まで（1ファイル版が 大きく なりすぎない ように）
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { BY_ID } from '../js/data/cards.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SRC = join(ROOT, 'img', 'cards'), OUT = join(ROOT, 'js', 'data', 'cardart.js');
const rows = [], bad = [];
for (const f of existsSync(SRC) ? readdirSync(SRC).sort() : []) {
  const m = /^(.+)\.png$/i.exec(f); if (!m) continue;
  if (!BY_ID[m[1]]) { bad.push(f); continue; }
  const b = readFileSync(join(SRC, f));
  rows.push(`  ${m[1]}: 'data:image/png;base64,${b.toString('base64')}',`);
  console.log(`${f} ${b.length}バイト（${BY_ID[m[1]].name}）`);
}
const head = readFileSync(OUT, 'utf8').split('export const CARD_ART')[0];
writeFileSync(OUT, `${head}export const CARD_ART = {\n${rows.map((r) => `${r}\n`).join('')}};\n`);
if (bad.length) console.log('カードID では ない ファイル（入れなかった）：', bad.join(' '));
console.log(`${rows.length}まい → js/data/cardart.js`);
