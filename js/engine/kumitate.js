// 「かきかえ」の くみたて（第46弾）：ことばと よみを 見て、部品タイルを えらんで 漢字を くみたてる
// 部品は かきかえの 字形（KK_STROKES・KanjiVG 由来）を 部品テーブル（data/kumitate.js：KanjiVG の 要素グループ）で 切りだした もの
// タイル：正しい 部品 2〜3こ ＋ おとり 1〜2こ（ほかの 字の 部品。なまえが 正しい 部品と かぶらない もの）を まぜる
// 第47弾：2年漢字（スーパーフィーバー中 だけ）も おなじ しくみ。部品テーブルは KM_PARTS2・字形は KK2_STROKES・おとりは 2年の 字の 部品から
import { KM_PARTS, KM_PARTS2 } from '../data/kumitate.js';
import { KK_STROKES, KK_KANJI_WORDS } from '../data/kakikae.js';
import { KK2_STROKES, KK2_KANJI_WORDS } from '../data/kakikae2.js';
import { decStrokes } from './kakikae.js';

export const KUMI_RATE = 0.3; // 漢字の もんだいの うち くみたてに する わりあい（カタカナは いつも 手書き）
export const KM_CHARS = Object.keys(KM_PARTS), KM_CHARS2 = Object.keys(KM_PARTS2);
// くみたてに できる 漢字の ことば（字が 部品テーブルに ある もの）。KUMI_WORDS2 は 2年
export const KUMI_WORDS = KK_KANJI_WORDS.filter((w) => KM_PARTS[w.c]), KUMI_WORDS2 = KK2_KANJI_WORDS.filter((w) => KM_PARTS2[w.c]);
const g2 = (c) => !KM_PARTS[c] && !!KM_PARTS2[c];
// 字の 部品：{ c：もとの 字, el：部品の なまえ, s：画の 番号, strokes：画（0〜100。もとの 字の 中の 位置の まま） }
export function partsOf(c) { const all = decStrokes((g2(c) ? KK2_STROKES : KK_STROKES)[c]); return ((g2(c) ? KM_PARTS2 : KM_PARTS)[c] || []).map(([el, s]) => ({ c, el, s, strokes: s.map((i) => all[i]) })); }
const POOL = KM_CHARS.flatMap(partsOf), POOL2 = KM_CHARS2.flatMap(partsOf);
const shuffle = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// おとり：ほかの 字の 部品（おなじ 学年の 字から）。正しい 部品と なまえが ちがう・おとりどうしも ちがう なまえ
export function decoysOf(c, n, rnd = Math.random) {
  const own = new Set(partsOf(c).map((p) => p.el)), out = [];
  for (const p of shuffle((g2(c) ? POOL2 : POOL).filter((x) => x.c !== c && !own.has(x.el)), rnd)) { if (out.length >= n) break; if (!out.some((q) => q.el === p.el)) out.push(p); }
  return out;
}
// 1もんの タイル：{ id, el, c, strokes, ok（正しい 部品か） }。ならびは まぜる。おとりは 1〜2こ
export function kumiTiles(c, rnd = Math.random) {
  const good = partsOf(c).map((p) => ({ ...p, ok: true })), bad = decoysOf(c, rnd() < 0.5 ? 1 : 2, rnd).map((p) => ({ ...p, ok: false }));
  return shuffle([...good, ...bad], rnd).map((t, id) => ({ ...t, id }));
}
// えらんだ タイル（id の ならび）が せいかいか：正しい 部品を ぜんぶ・おとり なし（ならびの じゅんは とわない）
export const kumiOk = (tiles, slots) => slots.length === tiles.filter((t) => t.ok).length && slots.every((id) => tiles[id]?.ok);
// タイルの 絵：部品の 画を タイルの まんなかに おおきく（たて よこの わりあいは そのまま）
export function fitStrokes(strokes, box = 100, pad = 14) {
  const xs = strokes.flat().map((p) => p[0]), ys = strokes.flat().map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = Math.max(x1 - x0, 1), h = Math.max(y1 - y0, 1);
  const k = Math.min((box - pad * 2) / w, (box - pad * 2) / h, 2.2), ox = (box - w * k) / 2 - x0 * k, oy = (box - h * k) / 2 - y0 * k;
  return strokes.map((st) => st.map(([x, y]) => [Math.round((x * k + ox) * 10) / 10, Math.round((y * k + oy) * 10) / 10]));
}
