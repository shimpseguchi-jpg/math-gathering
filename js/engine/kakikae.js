// 「かきかえ」の 手書き判定（2026-12-01 第16弾）。ユーザーの アプリ「かきとり」（kakitori-app-v22.html）の かきかえ モードの しくみを そのまま うつした もの
// 座標は マスの 0〜100。1画 ＝ [[x,y], …]、字 ＝ 画の ならび。お手本は js/data/kakikae.js（KanjiVG 由来・CC BY-SA 3.0）
// 判定（かきとりの kkJudgeCell）：
//   ① 画数が お手本と おなじ ② どの 画も 既存の 画ごとの 判定（strokeJudge。コリドーは「なぞる」と おなじ 14／16（きびしさ 2／1））で pass
//   ③ どの 画も、子どもの 画の 点（32点）の うち お手本の 画から コリドー いないに ある わりあいが 90% いじょう
//   ちいさい「ッ・ャ・ュ・ョ」などは マスの 中の 位置・大きさを そろえてから 見る（fitTo）。のばす 音「ー」は よこぼう 1ぽん
import { KK_STROKES, KK_STRICT } from '../data/kakikae.js';
import { KK2_STROKES } from '../data/kakikae2.js'; // 第47弾：2年漢字（スーパーフィーバー中 だけ。きびしさは 1：コリドー 16）

export function decStrokes(s) { return s.split(',').map((st) => { const a = []; for (let i = 0; i < st.length; i += 4) a.push([+st.substr(i, 2), +st.substr(i + 2, 2)]); return a; }); }
const tf = (strokes, sx, sy, ox, oy) => strokes.map((st) => st.map((p) => [Math.round((p[0] * sx + ox) * 10) / 10, Math.round((p[1] * sy + oy) * 10) / 10]));
const BASE = {}; for (const T of [KK_STROKES, KK2_STROKES]) for (const k of Object.keys(T)) BASE[k] = decStrokes(T[k]);
const DAKUTEN = [[[79, 6], [87, 17]], [[89, 3], [97, 13]]];
const HANDAKU = [(() => { const a = []; for (let i = 0; i <= 12; i++) { const t = Math.PI / 2 + (i * Math.PI) / 6; a.push([Math.round((89 + 7 * Math.cos(t)) * 10) / 10, Math.round((11 + 7 * Math.sin(t)) * 10) / 10]); } return a; })()];
const SMALL = 'ッャュョァィゥェォ';
// 清音・濁音・半濁音の お手本（かきとりの strokesOfKana）
function strokesOfKana(c) {
  if (BASE[c]) return BASE[c];
  const code = c.charCodeAt(0), b1 = String.fromCharCode(code - 1), b2 = String.fromCharCode(code - 2);
  if ('パピプペポ'.includes(c) && BASE[b2]) return tf(BASE[b2], 0.88, 0.88, 0, 12).concat(HANDAKU);
  if (BASE[b1]) return tf(BASE[b1], 0.88, 0.88, 0, 12).concat(DAKUTEN);
  return [];
}
// マスの 字の お手本：{ char, strokes, strictLevel, pseudo }（かきとりの kkCellChar・monModel）
export function cellModel(c) {
  if (c === 'ー') return { char: c, strokes: [[[14, 50], [86, 50]]], strictLevel: 1, pseudo: true };
  if (SMALL.includes(c)) { const b = strokesOfKana(String.fromCharCode(c.charCodeAt(0) + 1)); return { char: c, strokes: b.length ? tf(b, 0.6, 0.6, 8, 34) : [], strictLevel: 1, pseudo: true }; }
  return { char: c, strokes: strokesOfKana(c), strictLevel: KK_STRICT.includes(c) ? 2 : 1, pseudo: false };
}

// ---- 画ごとの 判定（かきとりの 5章・v2-2 の うつし）----
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const plen = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += dist(p[i - 1], p[i]); return L; };
export function resample(p, n) {
  const L = plen(p), out = []; if (L < 1e-6) { for (let k = 0; k < n; k++) out.push(p[0].slice()); return out; }
  const seg = L / (n - 1); let i = 1, d = 0; out.push(p[0].slice());
  for (let k2 = 1; k2 < n - 1; k2++) {
    const target = seg * k2;
    while (i < p.length - 1 && d + dist(p[i - 1], p[i]) < target) { d += dist(p[i - 1], p[i]); i++; }
    const sl = dist(p[i - 1], p[i]), t = sl ? Math.min(1, Math.max(0, (target - d) / sl)) : 0;
    out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]);
  }
  out.push(p[p.length - 1].slice()); return out;
}
const centroid = (p) => { let x = 0, y = 0; p.forEach((q) => { x += q[0]; y += q[1]; }); return [x / p.length, y / p.length]; };
const RN = 14;
function meanDist(u, t, centered, reverse) {
  const a = resample(u, RN), b = resample(t, RN); if (reverse) b.reverse();
  let ca = [0, 0], cb = [0, 0]; if (centered) { ca = centroid(a); cb = centroid(b); }
  let s = 0; for (let i = 0; i < RN; i++) s += Math.hypot((a[i][0] - ca[0]) - (b[i][0] - cb[0]), (a[i][1] - ca[1]) - (b[i][1] - cb[1]));
  return s / RN;
}
// 向きが「はっきり逆」か
function isReversed(u, t) {
  const Lt = plen(t), Lu = plen(u); if (Lt < 12 || Lu < 7) return false;
  if (dist(t[0], t[t.length - 1]) < Lt * 0.3) return false; // 輪の ような 画は 対象外
  const f = meanDist(u, t, true, false), r = meanDist(u, t, true, true);
  return f > 6 && r < f * 0.6;
}
function bbox(strokes) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; strokes.forEach((s) => s.forEach((p) => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; })); return [x0, y0, x1, y1]; }
// 子どもの 字を、お手本の 大きさ・位置に そろえる（大きさ・位置では 減点しない）
export function fitTo(user, T) {
  const a = bbox(user), b = bbox(T), da = Math.max(a[2] - a[0], a[3] - a[1]), db = Math.max(b[2] - b[0], b[3] - b[1]);
  const s = da < 5 ? 1 : Math.min(2, Math.max(0.55, db / da));
  const ca = [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2], cb = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  return user.map((st) => st.map((p) => [(p[0] - ca[0]) * s + cb[0], (p[1] - ca[1]) * s + cb[1]]));
}
// かきかえの コリドー（「なぞる」と おなじ。かきとりの corridor（mode='trace'）・scoreCorridor）
export const kkCorridor = (ch) => (ch.strictLevel === 2 ? 14 : ch.strictLevel === 1 ? 16 : 18);
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t)); }
export function polyDist(p, poly) { if (poly.length === 1) return dist(p, poly[0]); let m = 1e9; for (let i = 1; i < poly.length; i++) { const d = segDist(p, poly[i - 1], poly[i]); if (d < m) m = d; } return m; }
const CN = 24, ALONG = 5;
function projParam(p, poly) {
  let best = 1e9, bs = 0, acc = 0;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, sl = Math.sqrt(L2);
    const tt = Math.max(0, Math.min(1, L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0));
    const d = Math.hypot(p[0] - (a[0] + dx * tt), p[1] - (a[1] + dy * tt)); if (d < best) { best = d; bs = acc + sl * tt; } acc += sl;
  }
  return bs;
}
// coverage：お手本を CN 点に して、子どもの 画から コリドー いない かつ ペンが すすんだ はんいに ある 点の わりあい
function coverageOf(u, t, c) {
  const R = resample(t, CN), L = plen(t); let n = 0, lo = 1e9, hi = -1e9;
  for (let i = 0; i < u.length; i++) { const s = projParam(u[i], t); if (s < lo) lo = s; if (s > hi) hi = s; }
  for (let i = 0; i < CN; i++) { const si = (L * i) / (CN - 1); if (si >= lo - ALONG && si <= hi + ALONG && polyDist(R[i], u) <= c) n++; }
  return n / CN;
}
export function strokeJudge(ch, k, u) {
  const t = ch.strokes[k], c = kkCorridor(ch), r = { k, coverage: 0, stray: 0, reversed: false, why: '', result: 'fail' };
  if (plen(t) < 12) { const cd = dist(centroid(u), centroid(t)); r.result = cd <= c * 2 ? 'pass' : 'fail'; if (r.result === 'fail') r.why = 'place'; return r; } // みじかい てん：重心の 距離
  r.coverage = coverageOf(u, t, c);
  const U = resample(u, 32); let far = 0; for (let i = 0; i < 32; i++) if (polyDist(U[i], t) > c * 1.8) far++; r.stray = far / 32;
  r.startDist = dist(u[0], t[0]);
  r.reversed = isReversed(u, t);
  if (r.reversed) { r.why = 'dir'; return r; }
  if (r.coverage < 0.5) { r.why = 'short'; return r; }
  if (r.coverage < 0.7) { r.result = 'partial'; r.why = 'short'; return r; }
  if (r.stray > 0.45) { r.result = 'partial'; r.why = 'stray'; return r; }
  if (r.startDist > c * 2) { r.result = 'partial'; r.why = 'start'; return r; }
  r.result = 'pass'; return r;
}
const KK_IN_MIN = 90; // かきかえの 追加条件（コリドー内の 点の わりあいの 下限 ％）
// 1マスの 判定：c ＝ その マスの 字、strokes ＝ 子どもの 画
export function judgeCell(c, strokes) {
  const cc = cellModel(c); let u = strokes;
  if (!cc.strokes.length || !u.length || u.length !== cc.strokes.length) return false;
  if (cc.pseudo && c !== 'ー') u = fitTo(u, cc.strokes);
  for (let i = 0; i < cc.strokes.length; i++) if (strokeJudge(cc, i, u[i]).result !== 'pass') return false;
  const cor = kkCorridor(cc);
  for (let i = 0; i < cc.strokes.length; i++) { const U = resample(u[i], 32); let inn = 0; for (let j = 0; j < 32; j++) if (polyDist(U[j], cc.strokes[i]) <= cor) inn++; if ((inn / 32) * 100 < KK_IN_MIN) return false; }
  return true;
}
// ひらがな ⇔ カタカナ
export const kataToHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const hiraToKata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
