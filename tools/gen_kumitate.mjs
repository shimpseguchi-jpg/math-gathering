// 「かきかえ」の くみたて（第46弾）の 部品テーブルを つくる：
//   node tools/gen_kumitate.mjs [KanjiVG の kanji/ フォルダ]  → js/data/kumitate.js を 書きなおす
//   フォルダを わたさなければ KanjiVG（github.com/KanjiVG/kanjivg・CC BY-SA 3.0）の kanji/xxxxx.svg を とりに いく
// 部品の きめかた（字形データの 要素グループ）：1年漢字 80字（KK_KANJI）の それぞれで、字の グループ（kvg:element＝その字）の すぐ 下を 見る
//   ・すぐ 下が ぜんぶ グループ（グループに 入らない 画が ない）
//   ・kvg:part（#1・#2 など）で 分かれた おなじ 要素は 1つに まとめる（四 の 囗 など。画の 番号は とびとびで よい）
//   ・まとめた あとの グループが 2〜3こ・どれも 要素の なまえ（kvg:element）が ある
//   この 3つを みたす 字だけ くみたての 対象。部品の 画は KK_STROKES（かきかえの 字形）の 画の 番号で もつ（字形は かきかえの ものを そのまま つかう）
//   たしかめ：KanjiVG の 画数 ＝ KK_STROKES の 画数・画の かきはじめの 点が ちかい（おなじ 画の じゅん）・部品の 画を あわせると もとの 字の 画が ちょうど 1かいずつ
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { KK_KANJI, KK_STROKES } from '../js/data/kakikae.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.argv[2];
const hex = (c) => c.codePointAt(0).toString(16).padStart(5, '0');
async function svgOf(c) {
  if (DIR && existsSync(join(DIR, `${hex(c)}.svg`))) return readFileSync(join(DIR, `${hex(c)}.svg`), 'utf8');
  const r = await fetch(`https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${hex(c)}.svg`);
  if (!r.ok) throw new Error(`KanjiVG が とれない：${c} ${r.status}`);
  return r.text();
}
// SVG → 木（g：el・part・kids、path：s＝画の 番号（0から）・p0＝かきはじめの 点）
function parse(svg) {
  const body = svg.slice(svg.indexOf('<g id="kvg:StrokePaths'), svg.indexOf('<g id="kvg:StrokeNumbers'));
  const re = /<g\b([^>]*)>|<\/g>|<path\b([^>]*)\/?>/g, root = { kids: [] }, stack = [root];
  const at = (s, k) => (new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(s) || [])[1];
  let m;
  while ((m = re.exec(body))) {
    if (m[1] != null) { const g = { el: at(m[1], 'kvg:element'), part: at(m[1], 'kvg:part'), kids: [] }; stack.at(-1).kids.push(g); stack.push(g); }
    else if (m[0] === '</g>') stack.pop();
    else { const d = at(m[2], 'd'), p = /M\s*([\d.]+)[,\s]+([\d.]+)/.exec(d); stack.at(-1).kids.push({ s: +/-s(\d+)$/.exec(at(m[2], 'id'))[1] - 1, p0: [+p[1], +p[2]] }); }
  }
  return root.kids[0].kids[0];
}
const strokes = (n) => (n.s != null ? [n] : n.kids.flatMap(strokes));
const out = {}, skip = [];
for (const [c] of KK_KANJI) {
  const t = parse(await svgOf(c)), all = strokes(t), mine = KK_STROKES[c].split(',');
  if (t.el !== c) throw new Error(`字の グループが ちがう：${c} ${t.el}`);
  if (all.length !== mine.length) throw new Error(`画数が ちがう：${c} KanjiVG ${all.length}・かきかえ ${mine.length}`);
  for (const p of all) { const q = mine[p.s], x = +q.slice(0, 2), y = +q.slice(2, 4); if (Math.hypot(x - (p.p0[0] * 100) / 109, y - (p.p0[1] * 100) / 109) > 6) throw new Error(`画の じゅんが ちがう？：${c} ${p.s + 1}画め`); }
  if (t.kids.some((k) => k.s != null)) { skip.push(c); continue; }
  const parts = [];
  for (const g of t.kids) { const key = g.part ? g.el : null, same = key && parts.find((p) => p.key === key); const s = strokes(g).map((p) => p.s); if (same) same.s.push(...s); else parts.push({ key, el: g.el, s }); }
  if (parts.length < 2 || parts.length > 3 || parts.some((p) => !p.el)) { skip.push(c); continue; }
  const idx = parts.flatMap((p) => p.s).sort((a, b) => a - b);
  if (idx.join() !== mine.map((_, i) => i).join()) throw new Error(`部品の 画が もとの 字と あわない：${c}`);
  out[c] = parts.map((p) => [p.el, p.s.sort((a, b) => a - b)]);
}
const J = (x) => JSON.stringify(x);
const txt = `// 「かきかえ」の くみたて（第46弾）の 部品テーブル。tools/gen_kumitate.mjs が KanjiVG（CC BY-SA 3.0）の 要素グループから つくる。じかに なおさない
// 字 → [[部品の なまえ（kvg:element）, [KK_STROKES の 画の 番号（0から）…]], …]（KanjiVG の グループの じゅん ＝ かく じゅん）。対象 ${Object.keys(out).length}字（1年漢字 ${KK_KANJI.length}字の うち 2〜3部品に 分けられる 字）
export const KM_PARTS = ${J(out)};
`;
writeFileSync(join(ROOT, 'js/data/kumitate.js'), txt);
console.log(`くみたて 対象 ${Object.keys(out).length}字：${Object.keys(out).join('')}`);
console.log(`対象外 ${skip.length}字：${skip.join('')}`);
