// 「かきかえ」（合体版の がくしゅう。2026-12-01 第16弾）の データを つくる：
//   node tools/gen_kakikae.mjs <kakitori-app-v22.html の パス>  → js/data/kakikae.js を 書きなおす
// もとは ユーザーの べつの アプリ「かきとり」（kakitori-app-v22.html）の「かきかえ」モード。この リポジトリには もとの ファイルを 入れない
// とりだす もの：
//   STROKE_SRC（字形。KanjiVG 由来・CC BY-SA 3.0。0〜100 の 折れ線）の うち カタカナ（清音 46）と 1年漢字 80字
//   STRICT（きびしさ 2 の 字：かきかえの コリドーが 14 に なる）の うち カタカナと 漢字
//   MON_WORDS（カタカナ語 40）・KK_HIRA_WORDS（ふだん ひらがなで かく ことば 18）→ 5もじ いかの もの（かきとりの kkWordPool と おなじ）
//   KANJI_G1（1年漢字 80字の よみ・用例語・用例の よみ）・UNIT_TESTS（文バンク：□つきの 文。よみが □の まえの 字を ふくむ もの（cov）は のぞく）
import { readFileSync, writeFileSync } from 'fs';
import vm from 'vm';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(process.argv[2], 'utf8');
// `const NAME=...;` の 1つを とりだして 値に する（リテラルと かんたんな .split/.map だけ）
function grab(name) {
  const i = src.indexOf(`const ${name}=`); if (i < 0) throw new Error(`${name} が ない`);
  let j = i + `const ${name}=`.length, depth = 0, q = null;
  for (; j < src.length; j++) {
    const ch = src[j];
    if (q) { if (ch === '\\') { j++; continue; } if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
    if ('{[('.includes(ch)) depth++;
    else if ('}])'.includes(ch)) depth--;
    else if (ch === ';' && depth === 0) break;
  }
  return vm.runInNewContext(`(${src.slice(i + `const ${name}=`.length, j)})`);
}
const STROKE_SRC = grab('STROKE_SRC'), STRICT = grab('STRICT'), MON_WORDS = grab('MON_WORDS'), KK_HIRA_WORDS = grab('KK_HIRA_WORDS');
const KANJI_G1 = grab('KANJI_G1'), UNIT_TESTS = grab('UNIT_TESTS');
const KATA = [...'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン'];
const kanji = KANJI_G1.split('\n').map((l) => { const [c, reading, ex, exYomi] = l.split('|'); return { c, reading, ex, exYomi }; });
const strokes = {};
for (const c of [...KATA, ...kanji.map((k) => k.c)]) { if (!STROKE_SRC[c]) throw new Error(`字形が ない：${c}`); strokes[c] = STROKE_SRC[c]; }
const strict = Object.keys(STRICT).filter((c) => strokes[c]);
// カタカナ語：かきとりと おなじく 5もじ いか（MON_WORDS は 5もじ いかの もの、KK_HIRA_WORDS は ぜんぶ）。かさなりは 1つに
const words = [...new Set([...KK_HIRA_WORDS, ...MON_WORDS.map((x) => x.w).filter((w) => w.length <= 5)])];
// 漢字の ことば：① 用例語（KANJI_G1。目標の字を ひらがなに して 文脈と いっしょに 出す） ② 文バンク（UNIT_TESTS の □）
const kw = kanji.map((k) => {
  const i = k.ex.indexOf(k.c), pre = k.ex.slice(0, i), post = k.ex.slice(i + 1); let y = k.exYomi;
  if (pre && y.indexOf(pre) === 0) y = y.slice(pre.length);
  if (post && y.length > post.length && y.lastIndexOf(post) === y.length - post.length) y = y.slice(0, y.length - post.length); // かきとりの kkSplitKanji と おなじ
  return { c: k.c, pre, yomi: y, post, src: 'ex' };
});
const bank = UNIT_TESTS.flatMap((u) => u.q.filter((a) => !a[3]).map((a) => { const p = a[0].indexOf('□'); return { c: a[1], pre: a[0].slice(0, p), yomi: a[2], post: a[0].slice(p + 1), src: 'bank' }; }));
const J = (x) => JSON.stringify(x);
const out = `// 「かきかえ」の データ（2026-12-01 第16弾。tools/gen_kakikae.mjs が ユーザーの アプリ「かきとり」kakitori-app-v22.html から つくる。じかに なおさない）
// 字形（KK_STROKES）は KanjiVG 由来（CC BY-SA 3.0）を 0〜100 の 折れ線に した もの：1画 ＝ "xxyyxxyy…"（2けたずつ）、画は "," くぎり
export const KK_STROKES = ${J(strokes)};
// きびしさ 2 の 字（かきかえの コリドー 14。ほかは 16）
export const KK_STRICT = ${J(strict.join(''))};
// 1年漢字 80字（ひょうに 出す よみ）
export const KK_KANJI = ${J(kanji.map((k) => [k.c, k.reading.split('・')[0]]))};
// カタカナの ことば（画面には ひらがなで 出す。ちいさい「ャ」なども 1マス）：${words.length}語
export const KK_KATA_WORDS = ${J(words)};
// 漢字の ことば：pre＋「yomi」＋post の 文脈で、yomi を 漢字 c で かく。src：ex（用例語）・bank（文バンク）：${kw.length + bank.length}もん（${kanji.length}字）
export const KK_KANJI_WORDS = ${J([...kw, ...bank])};
`;
writeFileSync(join(ROOT, 'js/data/kakikae.js'), out);
console.log(`カタカナ語 ${words.length}・漢字の ことば ${kw.length}（用例）＋${bank.length}（文バンク）・字形 ${Object.keys(strokes).length}字・きびしさ2 ${strict.length}字 → js/data/kakikae.js ${out.length}もじ`);
