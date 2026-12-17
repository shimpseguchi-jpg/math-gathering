// がくしゅう（合体版「さんすうオリパ」）の もんだいづくりの テスト：node tools/learntest.mjs
// たくさん つくって、きまり（docs/SANSU_ORIPA.md 2章 ＝ けいさんオリパと おなじ）を まもって いるか しらべる
import { newQ, mult, SF_COMBO,  SF_RATE, SF_MULT, UNITS, LEARN_GP, CLEAR_OK, LEARN_COIN, DAN, DAN_MAX, DAN_UP, DAN_DOWN, BLANK_RATE, danGen, evalTerms, carries, borrows, wordGen, WORD_DAN, exprOk, danCoin, qCoin, DAN_GATE, danCap, crossGen, crossEqs, CROSS_RATE, CROSS_FROM, CROSS_B, crossCount, TRI3_CROSS, DAN_KEY, ordGen, ordFigOk, ordHint, ordPal, OD_DAN, OD_MAX } from '../js/data/learn.js';
import { PB, PB_TREE, PB_TREE_LEARN, learnUnitOpen, migrateLearnTree, packsFor, ORIPA_NAME, TRIAL_LEGENDS, TRIAL, trialPick, trialPack, TRIAL_FROM, packOpen } from '../js/data/packbattle.js';
import { BY_ID } from '../js/data/cards.js';
import { BP, bpState, bpUse, bpDots } from '../js/ui/bp.js';
import { KEEP_DAYS, dayKey, fixTotals, addEarn, periodSums, periodStarts, trimDays } from '../js/data/totals.js';
import { colorsOf } from '../js/engine/game.js';
import { CARD_ART } from '../js/data/cardart.js';
// view.js（カードの 表示）を node で よむ ための かりの DOM
globalThis.document ??= { createElement: () => ({}), addEventListener() {}, documentElement: { dataset: {}, classList: { add() {}, remove() {}, contains: () => false } } };
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { fullCard } = await import('../js/ui/view.js');

let n = 0, fails = 0;
const check = (name, ok, got = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `（${got}）` : ''}`); };
const N = 3000; // 1つの だんで つくる かず
const digits = (x) => String(x).length;
const isTens = (x) => x % 10 === 0;
const show = (g) => `${g.terms.map((t, j) => (j === g.blank ? '□' : t) + (g.ops[j] ? { '+': '＋', '-': '−', '×': '×' }[g.ops[j]] : '')).join('')}＝${g.blank < 0 ? '□' : g.r}`;
// ---- だん（docs/SANSU_ORIPA.md 13章）：1つの だんで N もん つくって、きまりを しらべる ----
const gen = (u, d, f = '') => Array.from({ length: N }, () => danGen(u, d, f));
const all = {}; for (const u of ['add', 'sub', 'mix', 'mul']) for (let d = 1; d <= DAN_MAX[u]; d++) all[`${u}${d}`] = gen(u, d);
const every = (u, d, f) => all[`${u}${d}`].every(f), bad = (u, d, f) => { const x = all[`${u}${d}`].find((g) => !f(g)); return x ? `れい ${show(x)}` : ''; };
const two = (g) => g.terms.length === 2, A = (g) => g.terms[0], B = (g) => g.terms[1];
const CK = {
  add: [
    ['A1 1けた＋1けた・かならず くりあがり（こたえ 11〜18）', (g) => two(g) && A(g) <= 9 && B(g) <= 9 && g.r >= 11 && g.r <= 18 && carries(A(g), B(g)) === 1],
    ['A2 なんじゅう＋なんじゅう（〜90）・なんじゅう＋1けた', (g) => two(g) && isTens(A(g)) && (isTens(B(g)) ? g.r <= 90 : B(g) <= 9)],
    ['A3 2けた＋1けた・くりあがり なし', (g) => two(g) && digits(A(g)) === 2 && B(g) <= 9 && !carries(A(g), B(g))],
    ['A4 2けた＋1けた・くりあがり あり（こたえ 2けた）', (g) => two(g) && digits(A(g)) === 2 && B(g) <= 9 && carries(A(g), B(g)) === 1 && g.r <= 99],
    ['A5 2けた＋2けた・くりあがり なし', (g) => two(g) && digits(A(g)) === 2 && digits(B(g)) === 2 && !carries(A(g), B(g))],
    ['A6 2けた＋2けた・くりあがり 1かい', (g) => two(g) && digits(A(g)) === 2 && digits(B(g)) === 2 && carries(A(g), B(g)) === 1 && g.r <= 99],
    ['A7 2けた＋2けた・くりあがり 2かい', (g) => two(g) && digits(A(g)) === 2 && digits(B(g)) === 2 && carries(A(g), B(g)) === 2],
    ['A8 3けた＋2けた・3けた＋3けた（くりあがり 0〜1かい）', (g) => two(g) && digits(A(g)) === 3 && digits(B(g)) >= 2 && carries(A(g), B(g)) <= 1 && g.r <= 999],
    ['A9 100を つくる・あなうめ（かならず □）', (g) => two(g) && g.blank >= 0 && (g.r === 100 || (g.r > 100 && g.r < 200))],
    ['A10 おなじ かずを くりかえし たす（3〜4こ・こたえ 10いじょう）', (g) => g.terms.length >= 3 && g.terms.every((x) => x === g.terms[0]) && g.ops.every((o) => o === '+') && g.r >= 10],
  ],
  sub: [
    ['S1 11〜18 − 1けた・かならず くりさがり', (g) => two(g) && A(g) >= 11 && A(g) <= 18 && B(g) <= 9 && borrows(A(g), B(g)) === 1 && g.r <= 9],
    ['S2 なんじゅう − なんじゅう・なんじゅう − 1けた', (g) => two(g) && isTens(A(g)) && (isTens(B(g)) || B(g) <= 9)],
    ['S3 2けた − 1けた・くりさがり なし', (g) => two(g) && digits(A(g)) === 2 && B(g) <= 9 && !borrows(A(g), B(g))],
    ['S4 2けた − 1けた・くりさがり あり', (g) => two(g) && digits(A(g)) === 2 && B(g) <= 9 && borrows(A(g), B(g)) === 1],
    ['S5 2けた − 2けた・くりさがり なし', (g) => two(g) && digits(A(g)) === 2 && digits(B(g)) === 2 && !borrows(A(g), B(g))],
    ['S6 2けた − 2けた・くりさがり 1かい', (g) => two(g) && digits(A(g)) === 2 && digits(B(g)) === 2 && borrows(A(g), B(g)) === 1],
    ['S7 2けた − 2けた（くりさがり）・100 − 1けた／2けた', (g) => two(g) && (A(g) === 100 ? B(g) <= 99 : digits(A(g)) === 2 && digits(B(g)) === 2 && borrows(A(g), B(g)) === 1)],
    ['S8 3けた − 2けた・3けた − 3けた（くりさがり 0〜1かい）', (g) => two(g) && digits(A(g)) === 3 && digits(B(g)) >= 2 && borrows(A(g), B(g)) <= 1],
    ['S9 あなうめ（かならず □）', (g) => two(g) && g.blank >= 0],
    ['S10 3けた・くりさがり 2かい いじょう', (g) => two(g) && digits(A(g)) === 3 && borrows(A(g), B(g)) >= 2],
  ],
  mix: [
    ['Z1 1けた 3つ・たしざん だけ・くりあがり あり', (g) => g.terms.length === 3 && g.terms.every((x) => x <= 9) && g.ops.join() === '+,+' && g.r >= 11],
    ['Z2 1けた 3つ・たす と ひく が まざる', (g) => g.terms.length === 3 && g.terms.every((x) => x <= 9) && g.ops.includes('+') && g.ops.includes('-')],
    ['Z3 なんじゅう 3つ', (g) => g.terms.length === 3 && g.terms.every((x) => isTens(x) && x <= 90) && g.mids.every((x) => x <= 100)],
    ['Z4 2けた・1けた・1けた（くりあがり／くりさがり なし）', (g) => g.terms.length === 3 && digits(g.terms[0]) === 2 && g.terms[1] <= 9 && g.terms[2] <= 9 && [g.terms[0], ...g.mids].every((x, i, a) => !i || Math.floor(x / 10) === Math.floor(a[i - 1] / 10))],
    ['Z5 2けた・1けた・1けた（くりあがり／くりさがり あり）', (g) => g.terms.length === 3 && digits(g.terms[0]) === 2 && g.terms[1] <= 9 && g.terms[2] <= 9 && [g.terms[0], ...g.mids].some((x, i, a) => i && Math.floor(x / 10) !== Math.floor(a[i - 1] / 10))],
    ['Z6 2けた・2けた・1けた', (g) => g.terms.length === 3 && digits(g.terms[0]) === 2 && digits(g.terms[1]) === 2 && g.terms[2] <= 9],
    ['Z7 100が でて くる（100から ひく・あわせて 100）', (g) => g.terms.length === 3 && (g.terms[0] === 100 || g.r === 100)],
    ['Z8 3けたが まざる', (g) => g.terms.length === 3 && g.terms.some((x) => digits(x) === 3)],
    ['Z9 あなうめ（かならず □・3つの かず）', (g) => g.terms.length === 3 && g.blank >= 0],
    ['Z10 かけざん まじり（× が かならず 入る・× が さき）', (g) => g.terms.length === 3 && g.ops[0] === '×' && g.ops[1] !== '×' && g.blank < 0],
  ],
  mul: [
    ['M1 2・5・3の だん', (g) => [2, 5, 3].includes(A(g)) && B(g) >= 1 && B(g) <= 9 && g.blank < 0],
    ['M2 4・6・7の だん', (g) => [4, 6, 7].includes(A(g)) && B(g) >= 1 && B(g) <= 9 && g.blank < 0],
    ['M3 8・9の だん と ぜんぶの だん', (g) => A(g) >= 2 && A(g) <= 9 && B(g) <= 9 && g.blank < 0],
    ['M4 あなうめ（かならず □・くく）', (g) => g.blank >= 0 && A(g) <= 9 && B(g) <= 9],
    ['M5 2けた × 1けた', (g) => digits(A(g)) === 2 && B(g) >= 2 && B(g) <= 9 && g.blank < 0],
  ],
};
for (const u of ['add', 'sub', 'mix', 'mul']) {
  check(`${u}：だんの かず ${DAN_MAX[u]}（ひょうと おなじ）`, DAN[u].length === CK[u].length && DAN_MAX[u] === { add: 10, sub: 10, mix: 10, mul: 5 }[u]);
  CK[u].forEach(([name, f], i) => check(`${name}（${N}もん）`, every(u, i + 1, f), bad(u, i + 1, f)));
  for (let d = 1; d <= DAN_MAX[u]; d++) {
    const xs = all[`${u}${d}`];
    // こたえ・□・マイナス
    const ok = xs.every((g) => { const e = evalTerms(g.terms, g.ops); return e.r === g.r && g.ans === (g.blank < 0 ? g.r : g.terms[g.blank]) && e.mids.every((x) => x >= 0) && g.r >= 0 && g.terms.every((x) => Number.isInteger(x) && x >= 0); });
    if (!ok) check(`${u}${d}：こたえ・□の こたえ・とちゅうの こたえ`, false, bad(u, d, (g) => evalTerms(g.terms, g.ops).mids.every((x) => x >= 0)));
  }
  check(`${u}：ぜんぶの だんで こたえが あう・□の こたえ（はいる かず）が あう・とちゅうも さいごも マイナスに ならない`, Object.keys(all).filter((k) => k.startsWith(u)).every((k) => all[k].every((g) => { const e = evalTerms(g.terms, g.ops); return e.r === g.r && g.ans === (g.blank < 0 ? g.r : g.terms[g.blank]) && e.mids.every((x) => x >= 0) && g.terms.every((x) => x >= 0); })));
}
{
  // くりあがり なしの 1けた＋1けた・くりさがり なしの 1けた−1けた は どこにも 出ない
  const easy = Object.entries(all).filter(([k]) => /^(add|sub)/.test(k)).flatMap(([, v]) => v).filter((g) => two(g) && A(g) <= 9 && B(g) <= 9 && (g.ops[0] === '+' ? A(g) + B(g) < 10 : true));
  check('たしざん・ひきざん：くりあがり なしの 1けた＋1けた（3＋4）・1けた−1けた（9−5）は 出ない', easy.length === 0, easy[0] ? show(easy[0]) : '');
  // あなうめ：A9・S9・Z9・M4 は かならず。かけざんは M4 だけ・Z10 は なし。ほかは 3わり くらい・□の ばしょは いろいろ
  const blankRate = (k) => all[k].filter((g) => g.blank >= 0).length / N;
  const rates = ['add1', 'add5', 'sub3', 'sub8', 'mix2', 'mix6'].map(blankRate);
  check('あなうめ：ふつうの だんでは 3わり くらい（a＋□・□＋a・□−a・a−□ が まざる）', rates.every((r) => r > 0.26 && r < 0.34) && BLANK_RATE === 0.3 && new Set(all.add3.filter((g) => g.blank >= 0).map((g) => g.blank)).size === 2 && new Set(all.sub4.filter((g) => g.blank >= 0).map((g) => g.blank)).size === 2, rates.map((r) => r.toFixed(2)).join(' '));
  check('あなうめ：A9・S9・Z9・M4 は かならず □。かけざんの □は M4 だけ・Z10 は □ なし', ['add9', 'sub9', 'mix9', 'mul4'].every((k) => blankRate(k) === 1) && ['mul1', 'mul2', 'mul3', 'mul5', 'mix10'].every((k) => blankRate(k) === 0));
  check('3けたが 出るのは A8／S8 から（A1〜A7・S1〜S7 の かずは 2けた まで。A7 の こたえは 3けたに なる）', ['add', 'sub'].every((u) => [1, 2, 3, 4, 5, 6, 7].every((d) => all[`${u}${d}`].every((g) => g.terms.every((x) => x <= 100) && (u === 'sub' || d === 7 || g.r <= 100)))));
}
// ---- だんの しんか（スーパーフィーバー・ばいりつ）----
{
  const st = (mode, dan, o = {}) => ({ mode, qSeen: 0, okSeen: 0, combo: 6, hell: true, prev: null, dan, ...o });
  for (const [u, d] of [['add', 3], ['sub', 5], ['mix', 4], ['mul', 2], ['word', 3]]) {
    const s = st(u, d), qs = Array.from({ length: 4000 }, () => { s.hell = true; s.combo = 6; return newQ(s); });
    const out = qs.filter((q) => q.tier), r = out.length / qs.length;
    check(`${u}${d}：スーパーフィーバーの はんいの そとは 30% くらい・いまの だんの 2〜3だん 上（${d + 2}〜${d + 3}だん）・のこりは いまの だん`, r > 0.27 && r < 0.33 && out.every((q) => q.dan === Math.min(DAN_MAX[u], d + q.jump) && [2, 3].includes(q.jump) && !q.lucky) && qs.filter((q) => !q.tier).every((q) => q.dan === d), `${(r * 100).toFixed(1)}%`);
  }
  const top = st('add', 9), qs = Array.from({ length: 2000 }, () => { top.hell = true; top.combo = 6; return newQ(top); });
  check('はんいの そとは いちばん 上の だんまで（A9 で スーパー → A10）', qs.filter((q) => q.tier).every((q) => q.dan === 10));
  const s0 = st('add', 1); const fv = Array.from({ length: 500 }, () => { s0.hell = false; return newQ(s0); });
  check('フィーバー中（スーパー では ない）は いまの だんから 出る', fv.every((q) => q.dan === 1 && !q.tier));
  const sx = st('add', 2, { combo: 3 }); newQ(sx);
  check('れんぞくが 5 より 少なく なったら（まちがえた・パスした）スーパーフィーバーは おわる', sx.hell === false);
  const q = (o) => ({ lucky: false, tier: 0, ...o });
  check('ばいりつ：フィーバー 5れんぞくで 2ばい・10れんぞくで 3ばい・ラッキー 3ばい（かさねない・いちばん 大きい もの だけ）', mult(q(), 4) === 1 && mult(q(), 5) === 2 && mult(q(), 9) === 2 && mult(q(), 10) === 3 && mult(q({ lucky: true }), 0) === 3 && mult(q({ lucky: true }), 10) === 3);
  check('ばいりつ：はんいの そと 2だん 上 4ばい・3だん 上 6ばい', mult(q({ tier: 1, jump: 2 }), 5) === 4 && mult(q({ tier: 1, jump: 3 }), 5) === 6 && SF_MULT[2] === 4 && SF_MULT[3] === 6 && SF_RATE === 0.3);
  check('コイン：式の せいかい・文しょう題の 1ステップ ＝ 10。フィーバーは 5れんぞく から。だんは 5もん れんぞくで アップ・3もん つづけて まちがえると ダウン', LEARN_COIN === 10 && SF_COMBO === 5 && DAN_UP === 5 && DAN_DOWN === 3);
  const zs = Array.from({ length: 20000 }, () => newQ({ mode: 'add', qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: 1 }));
  const z = zs.filter((x) => x.terms.length === 2 && x.blank < 0 && x.a === x.b);
  check('ゾロめ（7＋7 など）は かならず ラッキー（3ばい）。ラッキーは ぜんたいの 12% くらい ＋ ゾロめ', z.length > 0 && z.every((x) => x.zoro && x.lucky) && Math.abs(zs.filter((x) => x.lucky && !x.zoro).length / zs.filter((x) => !x.zoro).length - 0.12) < 0.015);
}
// ---- だんべつの コイン（2026-11-30）：きほん ＝ 10 ＋（だん − 1）× 5。ばいりつは いちばん 大きい もの だけ ----
{
  check('だんべつの コイン：1だん 10・2だん 15・5だん（M5）30・10だん 55', danCoin(1) === 10 && danCoin(2) === 15 && danCoin(5) === 30 && danCoin(10) === 55 && [...Array(10)].every((_, i) => danCoin(i + 1) === 10 + i * 5));
  const q = (o) => ({ lucky: false, tier: 0, dan: 1, ...o });
  check('せいかいの コイン ＝ きほん × ばいりつ（ラッキー 3・フィーバー 2／3・はんいの そと 4／6 の うち いちばん 大きい もの だけ）', qCoin(q({ dan: 1 }), 0) === 10 && qCoin(q({ dan: 10 }), 0) === 55 && qCoin(q({ dan: 3, lucky: true }), 0) === 60 && qCoin(q({ dan: 4 }), 5) === 50 && qCoin(q({ dan: 4 }), 10) === 75 && qCoin(q({ dan: 4, lucky: true }), 12) === 75 && qCoin(q({ dan: 5, tier: 1, jump: 2 }), 6) === 120 && qCoin(q({ dan: 6, tier: 1, jump: 3 }), 6) === 210);
  // スーパーフィーバーで 上の だんから 出た もんだいは、出た だんの きほんの コイン
  const st = { mode: 'add', qSeen: 0, okSeen: 0, combo: 6, hell: true, prev: null, dan: 3 };
  const out = Array.from({ length: 2000 }, () => { st.hell = true; st.combo = 6; return newQ(st); }).filter((x) => x.tier);
  check('はんいの そとの もんだいの コインは「出た だん」（いまの だん ＋2〜3）の きほん × 4／6', out.length > 0 && out.every((x) => x.dan === 3 + x.jump && qCoin(x, 6) === danCoin(3 + x.jump) * (x.jump === 3 ? 6 : 4)), out.slice(0, 3).map((x) => `${x.dan}:${qCoin(x, 6)}`).join(' '));
  const wq = newQ({ mode: 'word', qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: 7 });
  check('ぶんしょうもんだい：①②は 10コイン（LEARN_COIN）の まま、③ だけ だんべつ（B7 なら 40）', LEARN_COIN === 10 && wq.dan === 7 && qCoin({ ...wq, lucky: false }, 0) === 40);
}
// ---- ぶんしょうもんだいの だん（B1〜B10）----
{
  const W = {}; for (let d = 1; d <= 10; d++) W[d] = Array.from({ length: 1500 }, () => wordGen(d));
  const typesOf = (d) => [...new Set(W[d].map((g) => g.type))].sort().join();
  check('word：だんの かず 10・だんごとの かたち（B1 あわせて／ふえる／のこり・B2 ちがい・B4 ぜんぶ−そのうち・B5 ふえた／へった かずは？・B7 はじめは？・B8 3つ・B9 かけざん／おかいもの・B10 いろいろ）',
    DAN.word.length === 10 && typesOf(1) === 'gappei,kyuzan,zoka' && typesOf(2) === 'kyusa' && typesOf(3) === 'gappei,kyusa,kyuzan,zoka' && typesOf(4) === 'bubun' && typesOf(5) === 'henka' && typesOf(6) === 'bubun,gappei,henka,kyusa,kyuzan,zoka' && typesOf(7) === 'shoko' && typesOf(8) === 'tri3' && typesOf(9) === 'kake,okane' && typesOf(10) === 'bubun,gyaku,henka,shoko,tokenai,tri3,yobun',
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(typesOf).join(' / '));
  const allW = Object.values(W).flat().filter((g) => !g.none); // とけない もんだい（第45弾）は べつに しらべる
  check('word：どの もんだいも だいじな ことば（[ ]）が 1つ いじょう・とく 式の かずは ぜんぶ 文の 中に ある・とちゅうも こたえも マイナス なし・おなじ かずは 2かい 出ない', allW.every((g) => g.toks.some((t) => t.k) && g.sol.terms.every((x) => g.nums.includes(x)) && evalTerms(g.sol.terms, g.sol.ops).mids.every((x) => x >= 0) && g.ans >= 0 && new Set(g.nums).size === g.nums.length && !/[\[\]]/.test(g.toks.map((t) => t.t).join(''))));
  const two2 = (g) => g.sol.terms.length === 2, [a, b] = [(g) => g.sol.terms[0], (g) => g.sol.terms[1]];
  check('B1・B2・B4・B5・B7：かずは いまの はんい（たしざんは こたえ 11〜18 の くりあがり・ひきざんは 13−8 の かたち）', [1, 2].every((d) => W[d].every((g) => two2(g) && (g.sol.ops[0] === '+' ? a(g) <= 9 && b(g) <= 9 && g.ans >= 11 && g.ans <= 18 : a(g) >= 11 && a(g) <= 18 && b(g) <= 9 && g.ans <= 9))));
  check('B3：かずを ひろげる（なんじゅう・2けた＋1けた ＝ A2〜A4／S2〜S4）', W[3].every((g) => two2(g) && Math.max(a(g), b(g)) >= 10 && Math.max(a(g), b(g)) <= 99 && Math.min(a(g), b(g)) <= 90) && W[3].some((g) => b(g) <= 9) && W[3].some((g) => a(g) % 10 === 0));
  check('B6：かずを ひろげる（2けた＋2けた ＝ A5〜A7／S5〜S7：たしざんは どちらも 11いじょう、ひきざんは ひかれる かずが 21いじょう）', W[6].every((g) => two2(g) && g.sol.terms.every((x) => x <= 199) && (g.sol.ops[0] === '+' ? g.sol.terms.every((x) => x >= 11) : a(g) >= 21)));
  // B5：ふえた → おわり − はじめ（ひく）。へった → はじめ − おわり（ひく）。B7：ふえて r → r − ふえた、へって r → r ＋ へった
  check('B5（なんこか ふえた・へった）：とく 式は いつも ひきざん（大きい かず − 小さい かず）で、こたえが 文の かわった かず', W[5].every((g) => g.sol.ops[0] === '-' && a(g) > b(g) && (/もらうと|のってきて/.test(g.text) ? g.ans === a(g) - b(g) : true)));
  check('B7（はじめは なんこ？）：ふえる おはなし（もらうと・のってきて）は ひきざん、へる おはなし（たべると・あげると）は たしざん ＝ ことばと ぎゃくの 式', W[7].every((g) => (/\[(もらうと|のってきて)\]/.test(g.text) ? g.sol.ops[0] === '-' : g.sol.ops[0] === '+') && g.ans > 0) && W[7].some((g) => g.sol.ops[0] === '-') && W[7].some((g) => g.sol.ops[0] === '+'));
  check('B8：3つの かず（まぜまぜの だんの はんい）・ことば 2つ（ぜんぶ たす 型（第45弾）は「ぜんぶで」の 1つ）', W[8].every((g) => g.sol.terms.length === 3 && g.toks.filter((t) => t.k).length >= (g.sol.ops.join('') === '++' && /\[ぜんぶで\]/.test(g.text) ? 1 : 2)));
  check('B9：かけざん（1つぶん × いくつぶん）と おかいもの（2つの けいさん）。× の ボタンが ある', W[9].every((g) => g.opsAvail.includes('×') && (g.type === 'kake' ? g.sol.ops.join() === '×' && g.ans === a(g) * b(g) : g.sol.terms.length === 3 && g.text.includes('えん'))));
  const yob = W[10].filter((g) => g.type === 'yobun');
  check('B10：つかわない かずが ある もんだい：その かずも タップできる かずに ならび、式にも こたえにも かかわらない', yob.length > 0 && yob.every((g) => g.extra.length === 1 && g.nums.includes(g.extra[0]) && !g.sol.terms.includes(g.extra[0]) && g.nums.length === g.sol.terms.length + 1 && g.ans === evalTerms(g.sol.terms, g.sol.ops).r));
  check('B10：ぎゃくむきの ことば（「おおい」なのに ひく・「すくない」なのに たす）', W[10].filter((g) => g.type === 'gyaku').every((g) => (/\[(おおい|ながい)\]/.test(g.text) ? g.sol.ops[0] === '-' : g.sol.ops[0] === '+')));
  // しきを つくる ステップの 正誤
  const sol = (t, o) => ({ terms: t, ops: o });
  check('しきを つくる：たしざん・かけざんは いれかえても せいかい（8＋5＝5＋8・3×4＝4×3）', exprOk([8, 5], ['+'], sol([8, 5], ['+'])) && exprOk([5, 8], ['+'], sol([8, 5], ['+'])) && exprOk([4, 3], ['×'], sol([3, 4], ['×'])));
  check('しきを つくる：ひきざんは じゅんばん こてい（13−5 は せいかい、5−13 は ちがう）・きごうが ちがえば ちがう', exprOk([13, 5], ['-'], sol([13, 5], ['-'])) && !exprOk([5, 13], ['-'], sol([13, 5], ['-'])) && !exprOk([13, 5], ['+'], sol([13, 5], ['-'])) && !exprOk([8, 5], ['×'], sol([8, 5], ['+'])));
  check('しきを つくる：つかわない かずを つかうと ちがう（こたえが おなじ でも）・3つの かずは ひく かずを ひいた まま なら じゅんばんを かえても よい', !exprOk([9, 4], ['+'], sol([8, 5], ['+'])) && exprOk([100, 20, 30], ['-', '-'], sol([100, 30, 20], ['-', '-'])) && exprOk([5, 9, 3], ['+', '-'], sol([9, 5, 3], ['+', '-'])) && !exprOk([30, 100, 20], ['-', '-'], sol([100, 30, 20], ['-', '-'])) && !exprOk([3, 9, 5], ['-', '+'], sol([9, 5, 3], ['+', '-'])));
  check('しきを つくる：B10 の つかわない かずを 入れた 式は ぜんぶ ちがう', yob.every((g) => !exprOk([g.extra[0], g.sol.terms[1]], g.sol.ops, g.sol) && !exprOk([g.sol.terms[0], g.extra[0]], g.sol.ops, g.sol) && exprOk(g.sol.terms, g.sol.ops, g.sol)));
  check('word：だんの かずの ひょう（B1〜B10）と WORD_DAN が おなじ かず', WORD_DAN.length === 10 && DAN_MAX.word === 10);
}
// ---- たんげんと せいちょう ----
{
  check('たんげんは 10：たしざん・ひきざん・3つ いじょうの けいさん（第28弾。ひきざんの すぐ 下）・まぜまぜ・ぶんしょうもんだい・かけざん・ひゃくます（第49弾）・フラッシュあんざん（第50弾）・ナンプレ（第51弾）・なんばんめ（第60弾。さいご）', UNITS.map((u) => u.id).join() === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && UNITS[2].name === '3つ いじょうの けいさん' && UNITS[6].name === 'ひゃくます' && UNITS[7].name === 'フラッシュあんざん' && UNITS[8].name === 'ナンプレ' && UNITS[9].name === 'なんばんめ');
  // 第22弾：まぜまぜ・ぶんしょうもんだいは はじめから。かけざんは たんげんごと。たし・ひき・まぜ・ぶんしょうは だんの とちゅうに さかいめ
  check('第22弾：まぜまぜ・ぶんしょうもんだいは はじめから えらべる（せいちょう なし）。かけざんは せいちょうで ひらく（5ポイント）', ['add', 'sub', 'mix', 'word'].every((u) => learnUnitOpen({}, u)) && !learnUnitOpen({}, 'mul') && learnUnitOpen({ mul: 1 }, 'mul') && PB_TREE_LEARN.nodes.find((n) => n.unit === 'mul')?.cost === 5);
  check('第22弾：さかいめ（じどうで すすめる さいごの だん）：たしざん A3・ひきざん S3・まぜまぜ Z4・ぶんしょうもんだい B5。かけざんには ない', DAN_GATE.add === 3 && DAN_GATE.sub === 3 && DAN_GATE.mix === 4 && DAN_GATE.word === 5 && DAN_GATE.mul == null
    && danCap('add', {}) === 3 && danCap('add', { add: 1 }) === 10 && danCap('sub', {}) === 3 && danCap('mix', {}) === 4 && danCap('word', {}) === 5 && danCap('word', { word: 1 }) === 10 && danCap('mul', {}) === 5);
  check('第22弾：がくしゅうの 枝：さかいめを ひらく 4つ（たし 3・ひき 3・まぜ 4・ぶんしょう 4）＋ 3つ いじょう（4。第28弾）＋ かけざん（5）の 6こ。どれからでも とれる。まぜまぜ・ぶんしょうもんだい・なんばんめ（第60弾。2026-12-16 から はじめから）の たんげんを ひらく ノードは ない',
    PB_TREE_LEARN.free && PB_TREE_LEARN.nodes.length === 6 && PB_TREE_LEARN.nodes.map((n) => `${n.gate}${n.cost}`).join() === 'add3,sub3,chain4,mix4,word4,mul5' && !PB_TREE_LEARN.nodes.some((n) => n.unit === 'mix' || n.unit === 'word' || n.unit === 'ord' || n.gate === 'ord'));
  {
    const m0 = migrateLearnTree(0, { add: { dan: 3 } }), m1 = migrateLearnTree(1, {}), m2 = migrateLearnTree(2, { word: { dan: 6 }, mix: { dan: 4 } }), m3 = migrateLearnTree(3, { add: { dan: 7 }, sub: { dan: 4 } });
    check('第22弾 セーブの ひきつぎ：まぜまぜ（3）・ぶんしょうもんだい（5）に つかった ポイントを かえす。かけざんは ひらいた まま。さかいめより 先の だんに いる たんげんは ひらいた ことに',
      m0.refund === 0 && !Object.keys(m0.lgate).length && m1.refund === 3 && m2.refund === 8 && !m2.lgate.mul && m2.lgate.word && !m2.lgate.mix && m3.refund === 8 && m3.lgate.mul && m3.lgate.add && m3.lgate.sub && !m3.lgate.word, JSON.stringify({ m0, m1, m2, m3 }));
  }
  {
    // スーパーフィーバーの はんいの そと：ひらいて いない さかいめを こえない（ひらいた あとは いままで どおり 2〜3だん 上）
    const run = (mode, dan, cap) => { const ds = new Set(), js = new Set(); for (let i = 0; i < 1500; i++) { const st = { mode, dan, cap, hell: true, combo: SF_COMBO + 1, qSeen: 9, okSeen: 9, prev: null }; const q = newQ(st); ds.add(q.dan); if (q.jump) js.add(q.jump); } return { ds: [...ds].sort((a, b) => a - b), js: [...js].sort() }; };
    const a = run('add', 2, 3), b = run('add', 3, 3), c = run('add', 3, 10), d = run('word', 4, 5), e = run('mix', 4, 4);
    check('第22弾：スーパーフィーバーの はんいの そとは、まだ ひらいて いない さかいめを こえない（さかいめに いる ときは ふつうの もんだい）。ひらいた あとは 2〜3だん 上',
      a.ds.every((x) => x <= 3) && a.ds.includes(3) && b.ds.join() === '3' && !b.js.length && c.ds.join() === '3,5,6' && d.ds.every((x) => x <= 5) && e.ds.join() === '4', JSON.stringify({ a, b, c, d, e }));
  }
  check('がくしゅうの 枝は「パック」の 枝とは べつ。まえからの 枝（キャパシティ・パック・もんだい・デッキの わく）は そのまま', PB_TREE_LEARN.id === 'learn' && PB_TREE.map((t) => t.id).join() === 'cap,pack,quiz,deck' && PB_TREE.filter((t) => !t.free).flatMap((t) => t.nodes).reduce((t, x) => t + x.cost, 0) === 38);
  check('がくしゅうの せいちょうポイント：初クリア（10もん せいかい）3・3つの かずの 初かいほう 2・スーパーフィーバー 初とつにゅう 2・20もん れんぞく 3', LEARN_GP.clear === 3 && LEARN_GP.tri === 2 && LEARN_GP.sf === 2 && LEARN_GP.s20 === 3 && CLEAR_OK === 10);
  check('パックと ねだんは そのまま（16しゅるい・100）。はじめの コイン 200・もんだい 10・かち 50・ボス 100', packsFor().length === 16 && PB.pack === 100 && PB.start === 200 && PB.quiz === 10 && PB.win === 50 && PB.boss === 100 && PB.exact === 10 && PB.exactMax === 5);
  check('アプリの なまえ', ORIPA_NAME === 'Mathematics of the Gathering〜さんすうオリパ〜');
}
// ---- パック（おためし）の とくべつ枠（docs/SANSU_ORIPA.md 12章） ----
{
  const L = TRIAL_LEGENDS.map((id) => BY_ID[id]), col = {}, setOf = (id) => packsFor().find((p) => p.ids.includes(id))?.id;
  for (const d of L) { const k = colorsOf(d).join(''); col[k] = (col[k] || 0) + 1; }
  const extra = new Set(TRIAL_LEGENDS.map(setOf).filter((s) => ['s10', 's14', 's11', 's15', 's12', 's16', 's17'].includes(s)));
  check('とくべつ枠：レジェンド 20まい・白 青 赤 緑 5まいずつ（黒・多色なし・おなじ カードなし）', L.length === 20 && L.every((d) => d && d.rar === 'L') && col.W === 5 && col.U === 5 && col.R === 5 && col.G === 5 && Object.keys(col).length === 4 && new Set(TRIAL_LEGENDS).size === 20, JSON.stringify(col));
  check('とくべつ枠：本編と 番外編（FGO 2・スターレイル 2・ゼンゼロ 2・まほよ）の ぜんぶの 番外編から 入って いる', extra.size === 7 && TRIAL_LEGENDS.some((id) => ['p1', 's1', 's2', 's3', 's4', 's5'].includes(setOf(id))), [...extra].join());
  let r = 0; const rng = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  check('とくべつ枠：はじめての おためしは かならず レジェンド', Array.from({ length: 200 }, () => trialPick(rng, { n: 0, miss: 0 })).every(Boolean));
  check(`とくべつ枠：2パック つづけて 出なかったら つぎは かならず（pity ${TRIAL.pity}）`, Array.from({ length: 200 }, () => trialPick(rng, { n: 5, miss: 2 })).every(Boolean));
  const hit = Array.from({ length: 20000 }, () => trialPick(Math.random, { n: 3, miss: 0 })).filter(Boolean).length / 20000;
  check('とくべつ枠：ふだんは 40% くらい', Math.abs(hit - TRIAL.rate) < 0.02 && TRIAL.rate === 0.4, hit.toFixed(3));
  // 1パック ずつ 1000人 × 10パック：ほしょう こみで 1パックあたり どのくらい 出るか
  let got = 0; for (let k = 0; k < 1000; k++) { const tr = { n: 0, miss: 0 }; for (let j = 0; j < 10; j++) { const id = trialPick(Math.random, tr); tr.n++; tr.miss = id ? 0 : tr.miss + 1; if (id) got++; } }
  check('とくべつ枠：10パック あけると レジェンドは へいきん 5まい くらい（ほしょう こみ）', got / 1000 > 4.6 && got / 1000 < 5.6, (got / 1000).toFixed(2));
  const have = Object.fromEntries(TRIAL_LEGENDS.slice(0, 19).map((id) => [id, 1]));
  check('とくべつ枠：まだ もって いない レジェンドを さきに 出す', Array.from({ length: 50 }, () => trialPick(Math.random, { n: 0 }, have)).every((id) => id === TRIAL_LEGENDS[19]));
  const full = Object.fromEntries(TRIAL_LEGENDS.map((id) => [id, 4]));
  check('とくべつ枠：ぜんぶ 4まい もって いたら 出さない（4まいまで の きまり）', trialPick(Math.random, { n: 0 }, full, 4) === null && trialPick(Math.random, { n: 0 }, { ...full, W09: 3 }, 4) === 'W09');
}
// ---- おためしパック（2026-11-30）：がくしゅうモードは この 1しゅるい だけ。中身は みならい・第1弾・第2弾 を あわせた もの で こてい ----
{
  const tp = trialPack(), want = new Set(['p1', 's1', 's2'].flatMap((id) => packsFor().find((p) => p.id === id).ids));
  check('おためしパック：1しゅるい（id trial・なまえ おためしパック）。中身は みならい・第1弾・第2弾 を あわせた もの（かさなりなし）', tp.id === 'trial' && tp.name === 'おためしパック' && TRIAL_FROM.join() === 'p1,s1,s2' && tp.ids.length === want.size && tp.ids.every((id) => want.has(id) && BY_ID[id]) && new Set(tp.ids).size === tp.ids.length, `${tp.ids.length}しゅるい`);
  check('おためしパック：さいしょから ひらいて いる 3しゅるい だけ から できて いる（ロックの パックの カードは 入らない）', TRIAL_FROM.every((id) => packOpen(id, { packs: {} })) && packsFor().filter((p) => !TRIAL_FROM.includes(p.id) && p.ids.some((id) => !want.has(id))).every((p) => !packOpen(p.id, { packs: {} })));
  const openAll = { packs: Object.fromEntries(packsFor().map((p) => [p.id, 1])) };
  check('おためしパック：ほかの パックを ぜんぶ ひらいても 中身は かわらない。TCGの ショップの パック一覧には 入らない', trialPack().ids.join() === tp.ids.join() && packsFor().every((p) => packOpen(p.id, openAll)) && !packsFor().some((p) => p.id === 'trial'));
}
// ---- カードの イラストの あと付け（js/data/cardart.js：カードID → data URL）----
{
  check('イラストの 表：キーは ぜんぶ ほんとうの カードID', Object.keys(CARD_ART).every((id) => BY_ID[id]), Object.keys(CARD_ART).length + 'まい');
  const before = fullCard(BY_ID.FG02), had = CARD_ART.FG02;
  CARD_ART.FG02 = 'data:image/png;base64,AAAA';
  const after = fullCard(BY_ID.FG02);
  if (had) CARD_ART.FG02 = had; else delete CARD_ART.FG02;
  check('イラストの 表に カードID で 入れると、大きい カードの 絵の わくに その 絵が 出る（ない ときは 色の マーク）', /fc-art has-img"><img src="data:image\/png;base64,AAAA"/.test(after) && (had || (/class="fc-art"/.test(before) && !/<img/.test(before))));
  // おためしの レジェンド 20まいの イラスト（img/cards/<ID>.png → cardart.js）
  const keys = Object.keys(CARD_ART).sort(), want = [...TRIAL_LEGENDS].sort();
  check('イラストの 表：おためしの レジェンド 20まいが ぜんぶ 入って いる', want.every((id) => CARD_ART[id]), `たりない：${want.filter((id) => !CARD_ART[id]).join(' ') || 'なし'}／ぜんぶで ${keys.length}まい`);
  const png = (url) => { const b = Buffer.from(url.replace(/^data:image\/png;base64,/, ''), 'base64'); return b.slice(0, 8).toString('hex') === '89504e470d0a1a0a' && b.slice(12, 16).toString() === 'IHDR' ? `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` : 'bad'; };
  const badPng = keys.filter((id) => !CARD_ART[id].startsWith('data:image/png;base64,') || png(CARD_ART[id]) !== '160x120');
  check('イラストの 表：ぜんぶ PNG（160×120）として よめる', badPng.length === 0, badPng.join(' ') || `${keys.length}まい OK`);
  const noArt = keys.filter((id) => !fullCard(BY_ID[id]).includes(`<div class="fc-art has-img"><img src="${CARD_ART[id]}"`));
  check('大きい カード表示：イラストの 表の カードは ぜんぶ じぶんの イラストを つかう', noArt.length === 0, noArt.join(' ') || `${keys.length}まい OK`);
  // おためしパックの 中身（みならい・第1弾・第2弾）の レジェンドは ぜんぶ イラスト つき（4だんめ 14まい ＋ おためしレジェンドの 本編 8まい）
  const poolL = trialPack().ids.filter((id) => BY_ID[id].rar === 'L'), poolMiss = poolL.filter((id) => !CARD_ART[id]);
  check('イラストの 表：おためしパックの 中身の レジェンドは ぜんぶ イラスト つき', poolMiss.length === 0 && poolL.length === 22, `${poolL.length}まい・たりない：${poolMiss.join(' ') || 'なし'}`);
  // 番外編（FGO・スターレイル・ゼンゼロ・まほよ）の レジェンドは ぜんぶ イラスト つき（2だんめ 45まい・3だんめ 15まい）（第58弾：たびびとの レジェンド 4まいで 表は 98まい）
  const exL = Object.values(BY_ID).filter((d) => d.rar === 'L' && /^(FG|SR|ZZ|MY)\d/.test(d.id)), exMiss = exL.filter((d) => !CARD_ART[d.id]).map((d) => d.id);
  check('イラストの 表：番外編の レジェンドは ぜんぶ イラスト つき', exMiss.length === 0 && exL.length === 72 && keys.length === 98, `番外編 ${exL.length}まい・表 ${keys.length}まい・たりない：${exMiss.join(' ') || 'なし'}`);
  const others = Object.values(BY_ID).filter((d) => !CARD_ART[d.id]), changed = others.filter((d) => { const h = fullCard(d); return /has-img|<img/.test(h) || !/<div class="fc-art">/.test(h); });
  check('イラストの ない カード（のこり ぜんぶ）は 今までどおり 色の マーク', changed.length === 0 && others.length > 100, `${others.length}まい・かわった：${changed.map((d) => d.id).join(' ') || 'なし'}`);
}
// ---- 第28弾：3つ いじょうの けいさん（T1〜T10）----
{
  const N = 2000, gen = (d, f) => Array.from({ length: N }, () => danGen('chain', d, f));
  const ev = (g) => { let v = g.terms[0]; const st = []; for (let i = 0; i < g.ops.length; i++) { const x = g.terms[i + 1], o = g.ops[i]; st.push({ v, o, x }); v = o === '+' ? v + x : v - x; } return st; };
  const crosses = (g) => ev(g).some(({ v, o, x }) => (o === '+' ? carries(v, x) : borrows(v, x)) > 0);
  const okAll = [];
  for (let d = 1; d <= 10; d++) {
    const gs = gen(d);
    const neg = gs.filter((g) => g.mids.some((m) => m < 0) || g.r < 0).length, fmt = gs.filter((g) => g.terms.length !== g.ops.length + 1 || g.ops.some((o) => o !== '+' && o !== '-')).length;
    const bl = gs.filter((g) => g.blank >= 0).length / N;
    okAll.push({ d, neg, fmt, bl: +bl.toFixed(2) });
  }
  check('第28弾 T1〜T10：どの だんも とちゅうの こたえ・こたえが 0より 下に ならない（2000もん ずつ）・＋と − だけ', okAll.every((x) => !x.neg && !x.fmt), JSON.stringify(okAll.filter((x) => x.neg || x.fmt)));
  check('第28弾 T1〜T10：あなうめは どの だんも やく 3わり（0.25〜0.35）', okAll.every((x) => x.bl >= 0.25 && x.bl <= 0.35), JSON.stringify(okAll.map((x) => `T${x.d}:${x.bl}`)));
  const t = (d) => gen(d, 'plain');
  const T1 = t(1), T2 = t(2), T3 = t(3), T4 = t(4), T5 = t(5), T6 = t(6), T7 = t(7), T8 = t(8), T9 = t(9), T10 = t(10);
  const one = (x) => x >= 1 && x <= 9, two = (x) => x >= 10 && x <= 99;
  check('第28弾 T1：10だい（11〜19）から はじまる 3つの かず・1けた 2つ・どの ステップも くりあがり・くりさがり なし（たす・ひく が まざる）', T1.every((g) => g.terms.length === 3 && g.terms[0] >= 11 && g.terms[0] <= 19 && g.terms.slice(1).every(one) && !crosses(g)) && T1.some((g) => g.ops.includes('-')) && T1.some((g) => g.ops.includes('+')));
  const bc = (g) => ev(g).filter(({ v, o, x }) => o === '-' && borrows(v, x) > 0).length;
  check('第28弾 T2：1けた 3つの たしざん（くりあがり あり）か、くりさがりが 1かい だけの ひきざんを ふくむ 形（13−5＋4）', T2.every((g) => g.terms.length === 3 && (g.ops.join() === '+,+' ? g.terms.every(one) && g.r >= 10 : g.ops[0] === '-' && g.terms[0] >= 11 && g.terms[0] <= 18 && bc(g) === 1)) && T2.some((g) => g.ops.join() === '+,+') && T2.some((g) => g.ops[0] === '-'));
  check('第28弾 T3：1けた 3つ・たす と ひく（ひくが ある）', T3.every((g) => g.terms.length === 3 && g.terms.every(one) && g.ops.includes('-')) && T3.some((g) => g.ops.includes('+')));
  check('第28弾 T4：1けた 4つの たしざん', T4.every((g) => g.terms.length === 4 && g.terms.every(one) && g.ops.every((o) => o === '+')));
  check('第28弾 T5：1けた 4つ・たす と ひく が まざる', T5.every((g) => g.terms.length === 4 && g.terms.every(one) && g.ops.includes('+') && g.ops.includes('-')));
  check('第28弾 T6：なんじゅう 3つ（たす・ひく）か なんじゅう と 1けた（20＋5＋30）。100 まで', T6.every((g) => g.terms.length === 3 && g.mids.every((m) => m <= 100) && (g.terms.every((x) => x % 10 === 0 && x >= 10 && x <= 90) || (g.terms.filter(one).length === 1 && g.terms.filter((x) => x % 10 === 0 && x >= 10).length === 2 && g.ops.every((o) => o === '+')))) && T6.some((g) => g.terms.some(one)) && T6.some((g) => g.terms.every((x) => x % 10 === 0)));
  check('第28弾 T7：2けた ＋ 1けた ＋ 1けた・くりあがり／くりさがりが ある（とちゅう 10〜99）', T7.every((g) => g.terms.length === 3 && two(g.terms[0]) && one(g.terms[1]) && one(g.terms[2]) && crosses(g) && g.mids.every((m) => m >= 10 && m <= 99)));
  check('第28弾 T8：1けた 5つ・たす と ひく が まざる', T8.every((g) => g.terms.length === 5 && g.terms.every(one) && g.ops.includes('+') && g.ops.includes('-')));
  check('第28弾 T9：2けた 2つ と 1けた（とちゅう 1〜99）', T9.every((g) => g.terms.length === 3 && two(g.terms[0]) && two(g.terms[1]) && one(g.terms[2]) && g.mids.every((m) => m >= 1 && m <= 99)));
  const adv = gen(10).filter((g) => g.blank === 0 && g.terms.length === 3 && g.ops.join() === '+,+' && g.terms.every(two));
  check('第28弾 T10：100 が でる（100−30−25）・3けたが まざる（120＋30＋4）・まとめ（T2〜T9 の 形）。むずかしい あなうめ（□＋24＋18＝70）も 出る', T10.some((g) => g.terms[0] === 100 && g.ops.join() === '-,-') && T10.some((g) => g.terms.some((x) => x >= 100 && x !== 100)) && T10.some((g) => g.terms.length >= 4) && adv.length > N * 0.08, `むずかしい あなうめ ${adv.length}/${N}`);
  check('第28弾：段コインは 10＋（だん−1）×5（T1 10・T10 55）・さかいめ T6（T7〜 は せいちょう）・がくしゅうの 枝に 4ポイント', danCoin(1) === 10 && danCoin(10) === 55 && DAN_GATE.chain === 6 && danCap('chain', {}) === 6 && danCap('chain', { chain: 1 }) === 10 && PB_TREE_LEARN.nodes.find((n) => n.gate === 'chain')?.cost === 4 && DAN.chain.length === 10);
  const sf = (dan, cap) => { const ds = new Set(); for (let i = 0; i < 1500; i++) { const st = { mode: 'chain', dan, cap, hell: true, combo: SF_COMBO + 1, qSeen: 9, okSeen: 9, prev: null }; ds.add(newQ(st).dan); } return [...ds].sort((a, b) => a - b).join(); };
  check('第28弾：スーパーフィーバーの はんいの そとは ひらいて いない さかいめ（T6）を こえない・ひらいた あとは 2〜3だん 上', sf(5, 6) === '5,6' && sf(6, 6) === '6' && sf(6, 10) === '6,8,9', `${sf(5, 6)}｜${sf(6, 6)}｜${sf(6, 10)}`);
}

// ---- 第30弾：あつめた きろく（ぜんぶ・日べつ。きょう・こんしゅう（月曜 はじまり）・こんげつ）----
{
  const at = (m, d, h = 12, mi = 0) => new Date(2026, m - 1, d, h, mi).getTime(); // 2026-11-30 は 月曜・12-01 は 火曜
  const s = fixTotals({ pts: 300, gp: 5 });
  check('第30弾：まえの セーブ（tot・days なし）は いま もって いる コイン・GP が「ぜんぶ」の はじめ。日べつは からっぽ（その日から かぞえる）', s.tot.c === 300 && s.tot.g === 5 && !Object.keys(s.days).length, JSON.stringify(s));
  addEarn(s, 10, 0, at(11, 29, 23, 59)); addEarn(s, 20, 1, at(11, 30, 0, 1)); addEarn(s, 30, 0, at(12, 1)); addEarn(s, 40, 3, at(12, 2, 9)); addEarn(s, -50, -2, at(12, 2)); addEarn(s, 0, 0, at(12, 2));
  const r = periodSums(s.days, s.tot, at(12, 2, 18)), r0 = periodSums(s.days, s.tot, at(11, 29, 23, 59)), r1 = periodSums(s.days, s.tot, at(11, 30, 0, 0)), r3 = periodSums(s.days, s.tot, at(12, 3, 0, 0));
  check('第30弾：あつめると ぜんぶ・その日に たす。マイナス・0 は なにも しない（つかっても へらない）', s.tot.c === 400 && s.tot.g === 9 && s.days['2026-12-02'].join() === '40,3' && Object.keys(s.days).length === 4, JSON.stringify(s));
  check('第30弾 きかん：きょう 40・こんしゅう（月曜 11/30 から）90・こんげつ（12/1 から）70・ぜんぶ 400。GP も おなじ', r.today.join() === '40,3' && r.week.join() === '90,4' && r.month.join() === '70,3' && r.all.join() === '400,9', JSON.stringify(r));
  check('第30弾 きかん：日づけが かわると「きょう」が きりかわる（日曜 23:59 は 10・月曜 0:00 は 20）。週は 月曜で きりかわる（日曜の 10 は こんしゅうに 入らない）。12/3 0:00 は きょう 0・こんしゅう 90',
    r0.today[0] === 10 && r0.week[0] === 10 && r1.today[0] === 20 && r1.week[0] === 20 && r1.month[0] === 30 && r3.today[0] === 0 && r3.week[0] === 90 && r3.month[0] === 70, JSON.stringify({ r0, r1, r3 }));
  const ps = periodStarts(at(12, 6, 23, 59)), pm = periodStarts(at(12, 7, 0, 0));
  check('第30弾 きかん：日曜（12/6）は まだ 11/30 の 週・月曜（12/7）から あたらしい 週', ps.week === '2026-11-30' && pm.week === '2026-12-07' && pm.month === '2026-12-01' && periodStarts(at(1, 1)).month === '2026-01-01');
  const fut = periodSums({ '2026-12-09': [5, 1], '2026-12-02': [2, 0] }, { c: 7, g: 1 }, at(12, 2));
  check('第30弾 きかん：時計が もどって「みらい」の 日が ある ときは かぞえない', fut.today[0] === 2 && fut.week[0] === 2 && fut.all[0] === 7);
  const t = fixTotals({ pts: 0, gp: 0 }); const t0 = at(1, 1);
  for (let i = 0; i < 450; i++) addEarn(t, 1, 0, t0 + i * 864e5 + 3600e3);
  const ks = Object.keys(t.days).sort(), last = t0 + 449 * 864e5 + 3600e3;
  check(`第30弾：日べつの きろくは さいきんの ${KEEP_DAYS}日 だけ（ふるい 日は すてる。ぜんぶ は へらない）`, ks.length === KEEP_DAYS && ks[0] === dayKey(new Date(last - (KEEP_DAYS - 1) * 864e5)) && t.tot.c === 450, `${ks.length} ${ks[0]}〜${ks[ks.length - 1]}`);
  const bad = fixTotals({ pts: 10, gp: 0, tot: { c: '55', g: -3 }, days: { '2026-12-02': [3, '2'], nope: [1, 1], '2026-12-01': 'x', '2020-01-01': [9, 9] } });
  check('第30弾：へんな セーブは なおす（数で ない・マイナス・へんな 日・こわれた 日は すてる）', bad.tot.c === 55 && bad.tot.g === 0 && Object.keys(bad.days).join() === '2026-12-02' && bad.days['2026-12-02'].join() === '3,2', JSON.stringify(bad));
  check('第30弾：trimDays は きょうから 400日 まえ までを のこす', Object.keys(trimDays({ '2025-10-29': [1, 0], '2025-10-28': [1, 0], '2026-12-02': [1, 0] }, at(12, 2))).join() === '2025-10-29,2026-12-02');
}

// ---- 第36弾：ろうそくの森（かんたんバトルの きまりを モードべつに）----
{
  const E = await import('../js/engine/easy.js'), CWm = await import('../js/data/candlewood.js');
  const foe = { deck: Array(10).fill('G01'), life: 8 };
  const a = E.easyStart(['G01', 'R76', 'W10', 'U18', 'K02'], foe, Math.random);
  const h0 = a.P.hand.length; a.P.hand.length = 0; E.endTurn(a); E.endTurn(a);
  check('第36弾：がくしゅうモードの かんたんバトルは いままで どおり（ライフ 10・手札 3まいで はじめ・ターンの はじめに 1まい ひく ので さいしょの ターンは 4まい・10ターン）', a.P.life === 10 && h0 === 4 && a.P.hand.length === 1 && (a.R.turns === 10) && a.P.deck.length + a.P.hand.length + h0 === 10 && a.P.deck.length === 5, JSON.stringify({ h0, hand: a.P.hand.length }));
  const deck = [...CWm.startDeck(['R', 'G']), 'R26', 'R12', 'G29', 'R59', 'G01'];
  const b = E.easyStart([], CWm.cwFoe(0), Math.random, { ...CWm.CW_RULES, deck });
  const hb = b.P.hand.length, eb = b.E.hand.length; b.P.hand.length = 1; E.endTurn(b); E.endTurn(b);
  check('第36弾 ろうそくの森：ライフ 6・手札は ターンの はじめに 2まいに なるまで ひく（あいても おなじ）・デッキは わたした 11まい', b.P.life === 6 && hb === 2 && eb === 2 && b.P.hand.length === 2 && b.P.deck.length === 11 - 2 - 1 && b.R.turns === 10, JSON.stringify({ hb, eb, hand: b.P.hand.length, deck: b.P.deck.length }));
  const sd1 = CWm.startDeck(['R']), sd2 = CWm.startDeck(['W', 'K']);
  check('第36弾：はじめの カードは 1色なら 3しゅるい×2まいの 6まい・2色なら 3まいずつ（コスト 2 いか の クリーチャー）', sd1.length === 6 && new Set(sd1).size === 3 && sd2.length === 6 && sd2.filter((id) => BY_ID[id].color.includes('W')).length === 3 && [...sd1, ...sd2].every((id) => BY_ID[id].cost <= 2 && BY_ID[id].types.includes('creature')));
  const off = Array.from({ length: 300 }, () => CWm.offer2(['U', 'K']));
  const { CW_SPELLS } = await import('../js/data/cwspells.js');
  check('第36弾：ドラフト・ごほうびの 2まいは えらんだ 色の クリーチャー（ちがう 2しゅるい・レジェンドなし・P/T が 数で きまって いる）。第42弾から 森で はたらく 呪文（効果表に ある もの）も まざる', off.every((o) => o.length === 2 && o[0] !== o[1] && o.every((id) => { const d = BY_ID[id]; return (CW_SPELLS[id] || (d.types.includes('creature') && E.easyPT(d)[0] > 0)) && d.rar !== 'L' && [...d.color].every((c) => 'UK'.includes(c)); })) && off.some((o) => o.some((id) => CW_SPELLS[id])));
  const foes = CWm.CW_FOES.map((_, n) => CWm.cwFoe(n));
  check('第36弾：あいては 7人・ライフ 4→8（4,5,5,6,7,7,8）・デッキは その 色の クリーチャー 10まい（おなじ カードは 2まいまで）', foes.length === 7 && foes.map((f) => f.life).join() === '4,5,5,6,7,7,8' && foes.every((f) => f.deck.length === 10 && f.deck.every((id) => [...BY_ID[id].color].every((c) => f.cols.includes(c)) && f.deck.filter((x) => x === id).length <= 2)), foes.map((f) => f.deck.length).join());
  const lib = CWm.libraryOf({ R26: 1, W10: 3, G01: 0, ...Object.fromEntries(Object.values(BY_ID).filter((d) => d.rar === 'L').slice(0, 30).map((d) => [d.id, 1])) });
  check('第36弾：図書館は もって いる レジェンドの クリーチャー だけ（P/T が 数で きまって いる もの）', lib.length > 0 && lib.every((d) => d.rar === 'L' && d.types.includes('creature') && E.easyPT(d)[0] > 0) && !lib.some((d) => d.id === 'W10'));
}

// ---- 第37弾：パックを あける 間を もんだいで はやく する ----
{
  const P = await import('../js/data/packwait.js'), H = 3600e3, M = 60e3, t0 = 1e12;
  const L = (ok, now) => P.packWaitLeft(t0, ok, now);
  check('第37弾：5もん せいかいごとに のこりが 10ぷん へる（4もんでは へらない・10もんで 20ぷん）', L(0, t0) === 3 * H && L(4, t0) === 3 * H && L(5, t0) === 3 * H - 10 * M && L(10, t0 + 30 * M) === 3 * H - 50 * M && P.packNext(0) === 5 && P.packNext(7) === 3 && P.packCut(14) === 20 * M);
  check('第37弾：90もんで のこり 0（あけられる）。まえから たって いた ぶんと あわせて 0 いかでも 0', L(90, t0) === 0 && L(60, t0 + 61 * M) === 0 && L(89, t0) === 10 * M);
  check('第37弾：端末の 時計が もどって いま が あけた 時刻より まえ なら はやく ならない（第21弾の とおり あけられない がわ）', L(90, t0 - H) === 4 * H && L(0, t0 - H) === 4 * H);
  const sv = { oripa: 1, packAt: t0, packOk: 0 };
  const n1 = [1, 2, 3, 4, 5].map(() => P.notePackOk(sv, t0 + M)).every(Boolean);
  const out = { oripa: 1, packAt: t0, packOk: 0 }, noWait = { oripa: 1, packOk: 0 };
  const n2 = P.notePackOk(out, t0 + 3 * H + M), n3 = P.notePackOk(noWait, t0);
  const full = { oripa: 1, packAt: t0, packOk: 90 }, n4 = P.notePackOk(full, t0 + M);
  check('第37弾：まって いる あいだ だけ かぞえる（3じかん すぎた・あけて いない・もう 0 に なった ときは たまらない）', n1 && sv.packOk === 5 && !n2 && out.packOk === 0 && !n3 && noWait.packOk === 0 && !n4 && full.packOk === 90);
}

// ---- 第40弾：ごほうびの「パックを はやく」（第37弾の しくみに たす）----
{
  const P = await import('../js/data/packwait.js'), H = 3600e3, M = 60e3, t0 = 1e12;
  const a = { oripa: 1, packAt: t0, packOk: 5 }, okA = P.addRewardCut(a, 30, t0 + M);
  check('第40弾：ごほうびの 30ぷんは もんだいの ぶんと あわせて へる（5もん 10ぷん ＋ 30ぷん）。packAt は かわらない', okA && a.packRw === 30 * M && a.packAt === t0 && P.packWaitLeft(t0, a.packOk, t0 + M, a.packRw) === 3 * H - M - 40 * M);
  const b = { oripa: 1, packAt: t0, packOk: 0 }; P.addRewardCut(b, 60, t0); P.addRewardCut(b, 60, t0);
  const c = { oripa: 1, packAt: t0, packOk: 0 }, okC = P.addRewardCut(c, 0, t0);
  check('第40弾：60ぷん × 2 で 2じかん・「ぜんぶ」で すぐ あけられる（0）', P.packWaitLeft(t0, 0, t0, b.packRw) === H && okC && P.packWaitLeft(t0, 0, t0, c.packRw) === 0);
  const d = { oripa: 1, packAt: t0, packOk: 0 }, e = { oripa: 1, packOk: 0 };
  check('第40弾：まって いない（3じかん すぎた・あけて いない・もう 0）ときは たさない', !P.addRewardCut(d, 30, t0 + 3 * H + M) && d.packRw === undefined && !P.addRewardCut(e, 30, t0) && !P.addRewardCut(c, 30, t0));
  const f = { oripa: 1, packAt: t0, packOk: 0, packRw: 3 * H };
  check('第40弾：ごほうびで 0 に なったら もんだいを といても たまらない（第37弾と おなじ）・時計が もどった ときは はやく しない', !P.notePackOk(f, t0 + M) && f.packOk === 0 && P.packWaitLeft(t0, 0, t0 - H, 3 * H) === 4 * H);
}

// ---- バトルポイント（第27弾）----
{
  const H = 30 * 60 * 1000, T = 1e12;
  const st = (r, max, now) => bpState(r, max, now);
  check('BP：上限 かんたん 3・TCG 5、30分で 1点。セーブが なければ まんたん', BP.max.easy === 3 && BP.max.tcg === 5 && BP.step === H && st(null, 3, T).n === 3 && st(undefined, 5, T).n === 5 && st(null, 3, T).next === 0);
  const u1 = bpUse(null, 3, T), u2 = bpUse(u1, 3, T + 10 * 60000), u3 = bpUse(u2, 3, T + 20 * 60000);
  check('BP：つかうと へる（まんたんから つかうと その 時こくから 30分）。0点では つかえない', u1.n === 2 && u1.at === T && u2.n === 1 && u2.at === T && u3.n === 0 && bpUse(u3, 3, T + 21 * 60000) === null && st(u3, 3, T + 20 * 60000).next === 10 * 60000);
  check('BP：30分ごとに 1点 かいふく・上限で とまる', st(u3, 3, T + H).n === 1 && st(u3, 3, T + 2 * H + 1).n === 2 && st(u3, 3, T + 10 * H).n === 3 && st(u3, 3, T + 10 * H).next === 0 && st({ n: 0, at: T }, 5, T + 4 * H).n === 4 && st({ n: 0, at: T }, 5, T + 9 * H).n === 5);
  const p = bpUse({ n: 1, at: T }, 3, T + H + 20 * 60000);
  check('BP：かいふくの とちゅうの 時間は むだに しない（45分 たって 1点 つかうと、のこり 15分で つぎ）', p.n === 1 && p.at === T + H && st(p, 3, T + H + 20 * 60000).next === 10 * 60000, JSON.stringify(p));
  check('BP：端末の 時計が もどったら かいふく しない（fail closed）。つかっても at は そのまま', st({ n: 0, at: T }, 3, T - 5 * H).n === 0 && st({ n: 1, at: T }, 3, T - H).n === 1 && st({ n: 1, at: T }, 3, T - H).next === 2 * H && bpUse({ n: 1, at: T }, 3, T - H).at === T && bpUse({ n: 0, at: T }, 3, T - H) === null);
  check('BP：へんな セーブ（n が 数で ない・上限より 多い）は まんたん／上限に', st({ n: 'x', at: 0 }, 3, T).n === 3 && st({ n: 99, at: T }, 3, T).n === 3 && bpDots(1, 3) === '●○○');
}

// ---- けいさんクロス（第44弾。docs/SANSU_ORIPA.md 44章）：ランダム 1000件で 全式成立・負数なし・はんい内 ----
{
  const xs = Array.from({ length: 1000 }, (_, i) => crossGen(i % 2 ? 'B' : 'A', i % 4 >= 2));
  const calc = (l, o, r) => (o === '+' ? l + r : l - r);
  const eqOk = (x) => crossEqs(x).every(([l, o, r, e]) => calc(l, o, r) === e);
  const nonNeg = (x) => ['a', 'b', 'c', 'd', 'A', 'C', 'D', 'E'].every((k) => Number.isInteger(x[k]) && x[k] >= 0);
  const inRange = (x) => ['a', 'b', 'c'].every((k) => x[k] >= 0 && x[k] <= 20) && x.d >= 0 && x.d <= (x.wide ? 30 : 20) && ['A', 'C', 'D', 'E'].every((k) => x[k] >= 0 && x[k] <= 20);
  const ex = (f) => { const x = xs.find((v) => !f(v)); return x ? JSON.stringify(x) : ''; };
  check('クロス：1000件 すべて 4つの 式が なりたつ（A op a＝b・C op b＝c・a op D＝E・D op c＝d）', xs.every(eqOk), ex(eqOk));
  check('クロス：1000件 すべて 負の かずが ない（空きマス・あたえる かず とも）', xs.every(nonNeg), ex(nonNeg));
  check('クロス：1000件 すべて はんい内（こたえ 0〜20。Z7いこうの d だけ 〜30。あたえる かずも 〜20）', xs.every(inRange), ex(inRange));
  const As = xs.filter((x) => x.type === 'A'), Bs = xs.filter((x) => x.type === 'B');
  check('クロス：A型は たし算だけ・B型は ひき算を ふくむ', As.every((x) => x.ops.every((o) => o === '+')) && Bs.every((x) => x.ops.includes('-')));
  const brw = Bs.filter((x) => crossEqs(x).some(([l, o, r]) => o === '-' && borrows(l, r))).length;
  check('クロス：B型に くり下がりの ある もんだいが まざる（6わり いじょう）', brw >= Bs.length * 0.6, `${brw}/${Bs.length}`);
  const w = xs.filter((x) => x.wide), dBig = w.filter((x) => x.d > 20).length;
  check('クロス：Z7いこう（wide）は d が 21〜30 に なる ことも ある・それ いがいは 20まで', dBig > 0 && xs.filter((x) => !x.wide).every((x) => x.d <= 20), `d>20：${dBig}/${w.length}`);
  // まぜまぜの もんだいミックス：Z1〜Z3 は 0・Z4〜Z10 は 2わり めやす・スーパーフィーバーの とびだしでは でない
  const mk = (d, o = {}) => ({ mode: 'mix', qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: d, ...o });
  const rate = (d) => { const s = mk(d); let k = 0; for (let i = 0; i < 4000; i++) if (newQ(s).cross) k++; return k / 4000; };
  const low = [1, 2, 3].map(rate), mid = [4, 5, 6, 7, 8, 9, 10].map(rate);
  check(`クロス：Z1〜Z3 には でない・Z4〜Z10 は ${CROSS_RATE * 100}% めやす（${CROSS_FROM}だんから）`, low.every((r) => r === 0) && mid.every((r) => Math.abs(r - CROSS_RATE) < 0.035), `${[...low, ...mid].map((r) => Math.round(r * 100)).join('/')}%`);
  const s7 = mk(7), q7 = Array.from({ length: 3000 }, () => newQ(s7)).filter((q) => q.cross);
  check('クロス：Z7いこうは wide（d 〜30）・B型の わりあい 7わり めやす', q7.every((q) => q.cross.wide && q.dan === 7) && Math.abs(q7.filter((q) => q.cross.type === 'B').length / q7.length - CROSS_B[7]) < 0.08, `${q7.filter((q) => q.cross.type === 'B').length}/${q7.length}`);
  const s4 = mk(4), q4 = Array.from({ length: 2000 }, () => newQ(s4)).filter((q) => q.cross);
  check('クロス：Z4〜Z6 は d も 20まで（wide で ない）', q4.length > 0 && q4.every((q) => !q.cross.wide && q.cross.d <= 20));
  const sh = mk(4), qh = Array.from({ length: 3000 }, () => { sh.hell = true; sh.combo = 6; return newQ(sh); });
  check('クロス：スーパーフィーバーの とびだし もんだい（tier）は クロスに ならない', qh.every((q) => !(q.cross && q.jump)) && qh.some((q) => q.jump));
  const s0 = mk(5, { xr: 1 }), q0 = newQ(s0);
  check('クロス：1もんと して かぞえる（qSeen が 1 ふえる）・こたえ入れの はじめは a を えらぶ', !!q0.cross && s0.qSeen === 1 && q0.sel === 'a' && Object.values(q0.inp).every((v) => v === ''));
}
// ---- 第45弾：ぶんしょうもんだいの テンプレート ふやし・tri3 の くりあがり せいげん・とけない もんだい（tokenai）・B10 の わりあい ----
{
  const many = (d, k) => Array.from({ length: k }, () => wordGen(d));
  const b8 = many(8, 6000), has = (xs, re) => xs.some((g) => re.test(g.text));
  const T8 = [/ガムが/, /すずめが/, /あおい いろがみが.*きいろい いろがみが/, /\[おりて\]、.*\[のってきました\]/, /あめを \d+こ かいました。.*\[たべて\]/, /\[あげて\]、.*\[もらいました\]/, /クッキーが.*\[たべて\]、.*\[あげました\]/, /どんぐりを \d+こ ひろいました/];
  check('第45弾 B8：あたらしい 3つの かずの おはなし 8ほんが ぜんぶ 出る', T8.every((re) => has(b8, re)), T8.filter((re) => !has(b8, re)).map(String).join(' '));
  const typ = (re, ops) => b8.filter((g) => re.test(g.text)).every((g) => g.sol.ops.join('') === ops);
  check('第45弾 B8：ぜんぶ たす 型は ＋＋・ふえたり へったりは −＋・へって へるは −−（こたえは 文の とおり）', typ(/ガムが|すずめが|きいろい いろがみが/, '++') && typ(/\[おりて\]、|かいました。 \d+こ \[たべて\]|\[あげて\]、/, '-+') && typ(/クッキーが.*\[たべて\]、|ひろいました/, '--') && b8.every((g) => g.ans === evalTerms(g.sol.terms, g.sol.ops).r && g.ans >= 0));
  const cc = b8.map((g) => crossCount(g.sol.terms, g.sol.ops));
  check(`第45弾 B8：くりあがり・くりさがりは あわせて ${TRI3_CROSS}回 まで（2回 いじょうは 出ない）・0回も 1回も 出る`, cc.every((c) => c <= TRI3_CROSS) && cc.includes(0) && cc.includes(1), `0回 ${cc.filter((c) => c === 0).length}・1回 ${cc.filter((c) => c === 1).length}`);
  check('第45弾：くりあがり・くりさがりの かぞえかた（8＋5−7 は 2回・14−6＋1 は 1回・23＋4−5 は 0回）', crossCount([8, 5, 7], ['+', '-']) === 2 && crossCount([14, 6, 1], ['-', '+']) === 1 && crossCount([23, 4, 5], ['+', '-']) === 0);
  const b10 = many(10, 20000), cnt10 = (t) => b10.filter((g) => g.type === t).length / b10.length;
  const r = { yobun: cnt10('yobun'), gyaku: cnt10('gyaku'), tokenai: cnt10('tokenai'), bubun: cnt10('bubun'), henka: cnt10('henka'), shoko: cnt10('shoko'), tri3: cnt10('tri3') };
  check('第45弾 B10：わりあい yobun 30%・gyaku 30%・tokenai 20%（±2.5%）・まえからの かた bubun／henka／shoko／tri3 5%ずつ（±1%）', Math.abs(r.yobun - 0.3) < 0.025 && Math.abs(r.gyaku - 0.3) < 0.025 && Math.abs(r.tokenai - 0.2) < 0.025 && ['bubun', 'henka', 'shoko', 'tri3'].every((t) => Math.abs(r[t] - 0.05) < 0.01), Object.entries(r).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`).join('・'));
  const t10 = b10.filter((g) => g.type === 'tri3'), c10 = t10.map((g) => crossCount(g.sol.terms, g.sol.ops));
  check('第45弾 B10 tri3：くりあがり・くりさがり あわせて 2回 いじょうの くみあわせも 出る（0回・1回も 出る）・3つの かず・こたえは 文の とおり', c10.some((c) => c >= 2) && c10.includes(0) && c10.includes(1) && t10.every((g) => g.sol.terms.length === 3 && g.ans === evalTerms(g.sol.terms, g.sol.ops).r && g.ans >= 0), `0回 ${c10.filter((c) => c === 0).length}・1回 ${c10.filter((c) => c === 1).length}・2回いじょう ${c10.filter((c) => c >= 2).length} / ${t10.length}`);
  const hk = b10.filter((g) => ['yobun', 'gyaku', 'tokenai'].includes(g.type) && !g.none), big = hk.filter((g) => Math.max(...g.sol.terms) >= 20).length / hk.length; // ひっかけ系（yobun・gyaku）の けいさん
  check('第45弾 B10：ひっかけの けいさんは 小さい かず 中心（大きい かずは 3わり くらい まで）', big < 0.35, `${(big * 100).toFixed(1)}%`);
  const yob = b10.filter((g) => g.type === 'yobun'), gy = b10.filter((g) => g.type === 'gyaku');
  const TY = [/おさらが \d+まい/, /けしゴムが \d+こ/, /ボールは \d+こ/];
  check('第45弾 B10 yobun：たんいの ちがう かずの わな 3ほんが 出る・その かずは タップできて 式には つかわない', TY.every((re) => has(yob, re)) && yob.filter((g) => TY.some((re) => re.test(g.text))).every((g) => g.extra.length === 1 && g.nums.includes(g.extra[0]) && !g.sol.terms.includes(g.extra[0]) && !exprOk([g.extra[0], g.sol.terms[1]], g.sol.ops, g.sol) && exprOk(g.sol.terms, g.sol.ops, g.sol)));
  const TG = [[/リボン/, '-'], [/おねえさんは \d+さい/, '-'], [/つみき/, '+']];
  check('第45弾 B10 gyaku：リボン（ながい → ひく）・とし（おおい → ひく）・つみき（すくない → たす）が 出る・こたえは 0 より 大きい', TG.every(([re, o]) => has(gy, re) && gy.filter((g) => re.test(g.text)).every((g) => g.sol.ops[0] === o && g.ans > 0)) && gy.filter((g) => /さい/.test(g.text)).every((g) => g.sol.terms[0] <= 20));
  const tk = b10.filter((g) => g.type === 'tokenai');
  const TK = [/いくつか ありました/, /なんまいか \[もらいました\]/, /\[バナナは\]/, /なんにんか わかりません/];
  check('第45弾 tokenai：4つの おはなしが ぜんぶ 出る・こたえは なし（sol から・ans null・わけ つき）・だいじな ことばが ある', TK.every((re) => has(tk, re)) && tk.every((g) => g.none && g.ans === null && !g.sol.terms.length && g.why && g.toks.some((t) => t.k) && g.nums.length >= 1), TK.filter((re) => !has(tk, re)).map(String).join(' '));
  check('第45弾 tokenai：文の かずで どんな 式を つくっても せいかいに ならない', tk.every((g) => { const n = g.nums; for (const x of n) for (const y of n) if (x !== y) for (const o of ['+', '-']) if (exprOk([x, y], [o], g.sol)) return false; return true; }));
  check('第45弾 tokenai：B10 だけ（B1〜B9 には 出ない）', [1, 2, 3, 4, 5, 6, 7, 8, 9].every((d) => many(d, 800).every((g) => !g.none && g.type !== 'tokenai')));
  // もんだいに した とき（newQ）：② の ます は 2つ ぶん・ans なし
  const s = { mode: 'word', qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: 10 };
  const qs = Array.from({ length: 400 }, () => newQ(s)), qt = qs.filter((q) => q.none);
  check('第45弾 tokenai：B10 の もんだい（newQ）に まざり、none・why を もつ（ふつうの もんだいは none なし）', qt.length > 40 && qt.every((q) => q.word && q.why && q.ans === null && q.type === 'tokenai') && qs.filter((q) => !q.none).every((q) => q.ans != null && !q.why));
}

// ---- 第46弾：かきかえの くみたて（部品テーブル・タイル・はんてい）----
{
  const { KM_PARTS } = await import('../js/data/kumitate.js');
  const { KK_STROKES, KK_KANJI, KK_KANJI_WORDS } = await import('../js/data/kakikae.js');
  const { KUMI_RATE, KUMI_WORDS, partsOf, kumiTiles, kumiOk, decoysOf, fitStrokes } = await import('../js/engine/kumitate.js');
  const LIST = '右音下花貝気九休玉空犬見校四字七出上森正青千早草足村男中町天百文名林六';
  const ks = Object.keys(KM_PARTS), g1 = KK_KANJI.map((k) => k[0]);
  check(`第46弾 くみたて：対象は 1年漢字 ${g1.length}字の うち ${ks.length}字（${LIST}）`, ks.length === 35 && ks.join('') === LIST && ks.every((c) => g1.includes(c)), ks.join(''));
  // 部品の 画を あわせると もとの 字形と 一致：画の 番号が ちょうど 1かいずつ・その じゅんに ならべた 画の 文字列 ＝ KK_STROKES
  const bad = ks.filter((c) => {
    const all = KK_STROKES[c].split(','), idx = KM_PARTS[c].flatMap(([, s]) => s).sort((a, b) => a - b);
    return idx.join() !== all.map((_, i) => i).join() || idx.map((i) => all[i]).join(',') !== KK_STROKES[c] || partsOf(c).reduce((n, p) => n + p.strokes.length, 0) !== all.length;
  });
  check('第46弾 くみたて：どの 字も 部品の 画を あわせると もとの 字形と 一致（画が ちょうど 1かいずつ・もれ なし・かさなり なし）', bad.length === 0, bad.join(''));
  check('第46弾 くみたて：部品は 2〜3こ・どれも なまえ（KanjiVG の 要素）が ある・1つの 部品に 画が 1つ いじょう', ks.every((c) => KM_PARTS[c].length >= 2 && KM_PARTS[c].length <= 3 && KM_PARTS[c].every(([el, s]) => el && s.length >= 1)));
  const out = g1.filter((c) => !KM_PARTS[c]);
  check(`第46弾 くみたて：分けられない 字（${out.length}字）は 対象外（いままで どおり 手書きだけ）`, out.length === g1.length - ks.length && out.every((c) => !KUMI_WORDS.some((w) => w.c === c)), out.join(''));
  check('第46弾 くみたて：くみたての ことばは 対象の 字の ことば だけ・35字 ぜんぶに ことばが ある', KUMI_WORDS.every((w) => KM_PARTS[w.c]) && ks.every((c) => KUMI_WORDS.some((w) => w.c === c)) && KUMI_WORDS.length === KK_KANJI_WORDS.filter((w) => KM_PARTS[w.c]).length, `${KUMI_WORDS.length}もん`);
  check('第46弾 くみたて：漢字の もんだいの 3わり（KUMI_RATE 0.3）', KUMI_RATE === 0.3);
  // タイル：正しい 部品 ぜんぶ ＋ おとり 1〜2こ（なまえが ちがう）・ならびは まぜる
  let okT = true, n1 = 0, n2 = 0, first = new Set();
  for (let i = 0; i < 3000; i++) {
    const c = ks[i % ks.length], t = kumiTiles(c), good = t.filter((x) => x.ok), dec = t.filter((x) => !x.ok), own = new Set(good.map((x) => x.el));
    if (good.length !== KM_PARTS[c].length || good.some((x) => x.c !== c) || dec.length < 1 || dec.length > 2 || dec.some((x) => own.has(x.el) || x.c === c) || new Set(dec.map((x) => x.el)).size !== dec.length || t.some((x, j) => x.id !== j)) okT = false;
    if (dec.length === 1) n1++; else n2++;
    first.add(t[0].ok);
  }
  check('第46弾 くみたて：タイルは 正しい 部品 2〜3こ ＋ おとり 1〜2こ（ほかの 字の 部品で なまえが かぶらない）・ならびは まぜる', okT && n1 > 1000 && n2 > 1000 && first.size === 2, `おとり1こ ${n1}・2こ ${n2}`);
  const t = kumiTiles('休'), g = t.filter((x) => x.ok).map((x) => x.id), d = t.filter((x) => !x.ok).map((x) => x.id);
  check('第46弾 くみたて：はんてい（正しい 部品 ぜんぶで せいかい・じゅんばんは とわない・おとりが 入ると まちがい・たりないと まちがい）', kumiOk(t, g) && kumiOk(t, [...g].reverse()) && !kumiOk(t, [g[0], d[0]]) && !kumiOk(t, [g[0]]) && !kumiOk(t, [...g, d[0]]));
  const lin = kumiTiles('林').filter((x) => x.ok);
  check('第46弾 くみたて：林は 木 ＋ 木（2まいの タイルは かたちが ちがう・どちらも せいかい）・四は 囗（とびとびの 画）＋ 儿', lin.length === 2 && lin.every((x) => x.el === '木') && JSON.stringify(lin[0].strokes) !== JSON.stringify(lin[1].strokes) && KM_PARTS['四'].map(([e, s]) => `${e}${s.join('')}`).join() === '囗014,儿23' && decoysOf('林', 2).every((x) => x.el !== '木'));
  const fs = fitStrokes(partsOf('休')[0].strokes).flat();
  check('第46弾 くみたて：タイルの 絵は 0〜100 の 中に おさまる', fs.every(([x, y]) => x >= 0 && x <= 100 && y >= 0 && y <= 100));
}

// ---- 第47弾：かきかえの 2年漢字（スーパーフィーバー中 だけ）：字形・ことば・くみたて ----
{
  const { KK2_STROKES, KK2_KANJI, KK2_KANJI_WORDS } = await import('../js/data/kakikae2.js');
  const { KK_KANJI, KK_KANJI_WORDS } = await import('../js/data/kakikae.js');
  const { KM_PARTS, KM_PARTS2 } = await import('../js/data/kumitate.js');
  const { judgeCell, cellModel } = await import('../js/engine/kakikae.js');
  const { KUMI_WORDS, KUMI_WORDS2, partsOf, kumiTiles, kumiOk } = await import('../js/engine/kumitate.js');
  const G2 = '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話';
  const g2 = KK2_KANJI.map((k) => k[0]), g1 = KK_KANJI.map((k) => k[0]);
  check('第47弾 2年漢字：160字（配当表どおり・かさなり なし・1年と かぶらない）・ひょうの よみ つき', g2.length === 160 && g2.join('') === G2 && new Set(g2).size === 160 && !g2.some((c) => g1.includes(c)) && KK2_KANJI.every(([, y]) => /^[ぁ-ん]+$/.test(y)));
  // 画数（文部科学省の 配当表の 画数）＝ 字形データの 画数
  const KAKU = { 2: '刀', 3: '丸弓工才万', 4: '引牛元戸午公今止少心切太内父分方毛友', 5: '外兄古広市矢台冬半母北用', 6: '羽回会交光考行合寺自色西多地池当同肉米毎', 7: '何角汽近形言谷作社図声走体弟売麦来里', 8: '画岩京国姉知長直店東歩妹明門夜', 9: '科海活計後思室首秋春食星前茶昼点南風', 10: '夏家記帰原高紙時弱書通馬', 11: '魚強教黄黒細週雪船組鳥野理', 12: '雲絵間場晴朝答道買番', 13: '園遠楽新数電話', 14: '歌語算読聞鳴', 15: '線', 16: '親頭', 18: '顔曜' };
  const kaku = {}; for (const [n, cs] of Object.entries(KAKU)) for (const c of cs) kaku[c] = +n;
  const badK = g2.filter((c) => !KK2_STROKES[c] || KK2_STROKES[c].split(',').length !== kaku[c] || cellModel(c).strokes.length !== kaku[c]);
  check('第47弾 2年漢字：160字 ぜんぶ 字形が ある・画数が 配当表の 画数と おなじ', Object.keys(kaku).length === 160 && badK.length === 0 && Object.keys(KK2_STROKES).length === 160, badK.join(''));
  const badF = g2.filter((c) => KK2_STROKES[c].split(',').some((st) => !/^(\d{4}){2,}$/.test(st)));
  check('第47弾 2年漢字：字形は 1年と おなじ かたち（1画 ＝ "xxyy" が 2てん いじょう・画は ","・0〜99）', badF.length === 0, badF.join(''));
  // 手書きの はんてい：お手本どおりは ごうかく・画数の おなじ べつの 字は ふごうかく
  const badJ = g2.filter((c) => !judgeCell(c, cellModel(c).strokes));
  // べつの 字：いまの はんてい（かきとり ゆずり）は 形が ほとんど おなじ 字を 見わけない（1年でも 貝←見・七←十・八←入）。2年は 牛⇔午・兄←矢 の 3くみ だけ
  const wrong = [], KNOWN = '牛←午 兄←矢 午←牛'; let tried = 0; for (const c of g2) for (const o of g2) if (o !== c && kaku[o] === kaku[c]) { tried++; if (judgeCell(c, cellModel(o).strokes)) wrong.push(`${c}←${o}`); }
  check('第47弾 2年漢字：お手本どおりに かくと 160字 ぜんぶ ごうかく・画数が おなじ べつの 字は ごうかく しない（形が ほとんど おなじ 牛⇔午・兄←矢 だけ べつ）', badJ.length === 0 && tried > 1000 && wrong.join(' ') === KNOWN, `${badJ.join('')} べつの 字 ${wrong.length}/${tried}：${wrong.join(' ')}`);
  // ことば：160字 ぜんぶに 1つ いじょう・ひらがな（カタカナ）だけ・よみ あり
  const noW = g2.filter((c) => !KK2_KANJI_WORDS.some((w) => w.c === c));
  check('第47弾 2年漢字の ことば：160字 ぜんぶに「ことば＋よみ」が 1つ いじょう（ひらがな・カタカナ だけ）', noW.length === 0 && KK2_KANJI_WORDS.every((w) => g2.includes(w.c) && w.yomi && /^[ぁ-んァ-ヶー？ 。]*$/.test(w.pre + w.yomi + w.post)), `${noW.join('')}（${KK2_KANJI_WORDS.length}）`);
  check('第47弾 2年漢字：1年の ことば・1年の くみたてには 2年の 字が 入らない（ふだんは 出ない）', !KK_KANJI_WORDS.some((w) => g2.includes(w.c)) && !KUMI_WORDS.some((w) => g2.includes(w.c)) && Object.keys(KM_PARTS).every((c) => g1.includes(c)) && Object.keys(KM_PARTS).length === 35);
  // くみたて：2年漢字の うち 2〜3部品に 分けられる 字
  const LIST2 = '引羽雲園遠何科家画回会海絵外活間丸岩顔汽記帰教近兄形計元原古語公広交光考黄国黒細作市姉思紙寺時室社秋週春書少場色図数星晴切雪船線組走多太体台地池知昼朝通店点冬当東答頭同道読内買麦番分聞歩毎妹明鳴野友曜理話';
  const k2 = Object.keys(KM_PARTS2);
  check(`第47弾 くみたて：2年漢字の 対象は ${k2.length}字（${LIST2}）`, k2.length === 102 && k2.join('') === LIST2 && k2.every((c) => g2.includes(c)), k2.join(''));
  const bad2 = k2.filter((c) => {
    const all = KK2_STROKES[c].split(','), idx = KM_PARTS2[c].flatMap(([, s]) => s).sort((a, b) => a - b);
    return idx.join() !== all.map((_, i) => i).join() || idx.map((i) => all[i]).join(',') !== KK2_STROKES[c] || partsOf(c).reduce((n, p) => n + p.strokes.length, 0) !== all.length || KM_PARTS2[c].length < 2 || KM_PARTS2[c].length > 3 || KM_PARTS2[c].some(([el, s]) => !el || !s.length);
  });
  check('第47弾 くみたて：2年の 対象 102字 ぜんぶ 部品の 画を あわせると もとの 字形と 一致（画が ちょうど 1かいずつ）・部品は 2〜3こ・なまえ あり', bad2.length === 0, bad2.join(''));
  check('第47弾 くみたて：2年の くみたての ことばは 102字 ぜんぶに ある・ほかの 字は 入らない', k2.every((c) => KUMI_WORDS2.some((w) => w.c === c)) && KUMI_WORDS2.every((w) => KM_PARTS2[w.c]));
  let ok2 = true; for (let i = 0; i < 2000; i++) { const c = k2[i % k2.length], t = kumiTiles(c), good = t.filter((x) => x.ok), dec = t.filter((x) => !x.ok); if (good.length !== KM_PARTS2[c].length || dec.length < 1 || dec.length > 2 || dec.some((x) => !k2.includes(x.c) || x.c === c) || !kumiOk(t, good.map((x) => x.id)) || kumiOk(t, [...good.slice(1), dec[0]].map((x) => x.id))) ok2 = false; }
  check('第47弾 くみたて：2年の タイルは 正しい 部品 ＋ おとり（2年の 字の 部品）・はんていは 1年と おなじ', ok2);
}

// ---- 第48弾：かきかえの かんじテスト（9たんげん × 7もん・漢字と よみの たいおう）----
{
  const { KT_UNITS, KT_LEN } = await import('../js/data/kanjitest.js');
  const { KK_KANJI } = await import('../js/data/kakikae.js');
  const { judgeCell, cellModel } = await import('../js/engine/kakikae.js');
  const g1 = KK_KANJI.map((k) => k[0]).join(''), qs = KT_UNITS.flatMap((u) => u.qs);
  check('第48弾 かんじテスト：9たんげん（4・9・14・19・24・29・34・38・42）× 7もん', KT_UNITS.length === 9 && KT_UNITS.map((u) => u.id).join() === '4,9,14,19,24,29,34,38,42' && KT_UNITS.every((u) => u.qs.length === KT_LEN && u.name) && KT_LEN === 7 && qs.length === 63);
  // 文の □ は 漢字の 数だけ つづけて 1かしょ・漢字は 1年の 字・よみは ひらがな
  const badS = qs.filter((q) => { const m = q.sent.match(/□+/g); return !m || m.length !== 1 || m[0].length !== [...q.ans].length || ![...q.ans].every((c) => g1.includes(c)) || !/^[ぁ-ん]+$/.test(q.hint) || /[□]/.test(q.sent.replace(/□+/, '')); });
  check('第48弾 かんじテスト：文の □ は 1かしょ・□ の 数 ＝ 漢字の 数（1〜2）・漢字は 1年の 字・よみは ひらがな', badS.length === 0, badS.map((q) => q.sent).join(' '));
  const two = qs.filter((q) => q.ans.length === 2).map((q) => q.ans).join(',');
  check('第48弾 かんじテスト：2字の もんだいは 先生・学校・糸車・目玉・正月・七日 の 6もん（□□）', two === '先生,学校,糸車,目玉,正月,七日', two);
  // よみの たいおう：小学校の 音訓表の よみ（つながると にごる・つまる ものは その かたち）
  const R = { 木: 'き こ もく ぼく', 大: 'おお だい たい', 小: 'ちい こ お しょう', 一: 'いち いつ ひと', 二: 'に ふた', 三: 'さん み', 四: 'し よ よん', 五: 'ご いつ', 六: 'ろく む', 七: 'しち なな なの', 八: 'はち や', 九: 'きゅう く', 十: 'じゅう とお', 子: 'こ し す', 空: 'そら くう あ から', 男: 'おとこ だん なん', 女: 'おんな じょ め', 手: 'て しゅ', 天: 'てん あめ', 青: 'あお せい', 文: 'ぶん もん ふみ', 字: 'じ', 正: 'ただ せい しょう', 見: 'み けん', 生: 'い う せい しょう なま は き お', 山: 'やま さん', 水: 'みず すい', 雨: 'あめ う あま', 上: 'うえ じょう あ のぼ うわ かみ', 下: 'した か げ お さ くだ しも もと', 日: 'ひ にち じつ か', 火: 'ひ か ほ', 田: 'た でん', 川: 'かわ せん', 竹: 'たけ ちく', 月: 'つき げつ がつ', 車: 'くるま ぐるま しゃ', 人: 'ひと じん にん', 気: 'き け', 村: 'むら そん', 白: 'しろ はく しら', 土: 'つち ど と', 音: 'おと おん ね', 花: 'はな か', 休: 'やす きゅう', 虫: 'むし ちゅう', 金: 'かね きん こん かな', 本: 'ほん もと', 森: 'もり しん', 出: 'で だ しゅつ', 中: 'なか ちゅう じゅう', 町: 'まち ちょう', 入: 'はい い にゅう', 先: 'せん さき', 学: 'がく がっ まな', 校: 'こう', 糸: 'いと し', 目: 'め もく', 玉: 'たま だま ぎょく' };
  const rd = (c) => (R[c] || '').split(' ').filter(Boolean);
  const okRead = (q) => { const [a, b] = [...q.ans]; if (!b) return rd(a).includes(q.hint); for (let i = 1; i < q.hint.length; i++) if (rd(a).includes(q.hint.slice(0, i)) && rd(b).includes(q.hint.slice(i))) return true; return false; };
  const badR = qs.filter((q) => !okRead(q));
  check('第48弾 かんじテスト：対象の 漢字と よみヒントが たいおう（63もん ぜんぶ。2字は 1字ずつの よみに 分けられる）', badR.length === 0, badR.map((q) => `${q.ans}:${q.hint}`).join(' '));
  const aka = qs.filter((q) => q.aka).map((q) => q.ans).join('');
  check('第48弾 かんじテスト：赤（まちがえやすい 漢字）は 12もん（八・九・先生・青・正・学校・雨・白・音・正月・虫・入）', aka === '八九先生青正学校雨白音正月虫入', aka);
  check('第48弾 かんじテスト：お手本どおりに かくと 63もんの どの 字も ごうかく（かきかえの はんてい）', qs.every((q) => [...q.ans].every((c) => judgeCell(c, cellModel(c).strokes))));
}

// ---- 第49弾：ひゃくます（百ます計算 H1〜H10）----
{
  const { HY_DAN, HY_COIN, hyakuGen, hyAns } = await import('../js/data/learn.js');
  const NH = 2000; // 1つの だんで つくる グリッドの かず
  // だんごとの かたち（n×n・たす／ひく）と かずの はんい：[n, op, 左の じく, 上の じく, こたえの うわげん（ない ときは null）]
  const SPEC = [[5, '+', [1, 5], [1, 5], 10], [5, '+', [1, 9], [1, 9], null], [7, '+', [1, 9], [1, 9], null], [10, '+', [0, 9], [0, 9], null], [10, '+', [10, 19], [0, 9], 30],
    [5, '-', [5, 10], [1, 5], null], [7, '-', [10, 18], [1, 9], null], [10, '-', [10, 19], [0, 9], null], [10, '+', [20, 40], [0, 9], 50], [10, '-', [21, 99], [0, 9], null]];
  check('第49弾 ひゃくます：だんは H1〜H10 の 10だん（DAN・HY_DAN）。成長の さかいめ なし（はじめから えらべる）・1マス 2コイン',
    DAN_MAX.hyaku === 10 && HY_DAN.length === 10 && DAN_GATE.hyaku == null && danCap('hyaku', {}) === 10 && learnUnitOpen({}, 'hyaku') && HY_COIN === 2);
  check('第49弾 ひゃくます：かたち H1・H2 5×5 たす／H3 7×7 たす／H4・H5 10×10 たす／H6 5×5 ひく／H7 7×7 ひく／H8 10×10 ひく／H9 10×10 たす／H10 10×10 ひく',
    HY_DAN.map((s) => `${s.n}${s.op}`).join() === SPEC.map((s) => `${s[0]}${s[1]}`).join(), HY_DAN.map((s) => `${s.n}${s.op}`).join());
  for (let d = 1; d <= 10; d++) {
    const [n, op, R, C, max] = SPEC[d - 1], gs = Array.from({ length: NH }, () => hyakuGen(d));
    const all = gs.flatMap((g) => g.rows.flatMap((_, i) => g.cols.map((__, j) => hyAns(g, i, j))));
    const bad = gs.filter((g) => g.n !== n || g.op !== op || g.rows.length !== n || g.cols.length !== n || g.dan !== d
      || new Set(g.rows).size !== n || new Set(g.cols).size !== n // じくの 中で かさならない
      || g.rows.some((x) => x < R[0] || x > R[1] || x !== Math.floor(x)) || g.cols.some((x) => x < C[0] || x > C[1] || x !== Math.floor(x))
      || (op === '-' && Math.min(...g.rows) < Math.max(...g.cols)) // ひきざん：左の かずは 上の かず ぜんぶ いじょう
      || g.rows.some((r, i) => g.cols.some((c, j) => hyAns(g, i, j) !== (op === '+' ? r + c : r - c) || hyAns(g, i, j) < 0 || (max != null && hyAns(g, i, j) > max))));
    const lo = all.reduce((a, b) => Math.min(a, b), Infinity), hi = all.reduce((a, b) => Math.max(a, b), -Infinity);
    check(`第49弾 ひゃくます H${d}：${n}×${n} ${op === '+' ? 'たす' : 'ひく'}・左 ${R.join('〜')}・上 ${C.join('〜')}${max != null ? `・こたえ ${max}まで` : ''}。じくの かさなり なし・こたえは マイナスに ならない（${NH}こ）`, bad.length === 0 && lo >= 0, `こたえ ${lo}〜${hi}`);
  }
  // だんの とくちょう（くりあがり・くりさがり・2けた）
  const cnt = (d, f) => { let k = 0, t = 0; for (let x = 0; x < 300; x++) { const g = hyakuGen(d); for (const r of g.rows) for (const c of g.cols) { t++; if (f(r, c)) k++; } } return k / t; };
  const g1 = Array.from({ length: 300 }, () => hyakuGen(1));
  check('第49弾 ひゃくます H1：どちらの じくも 1〜5 が 1つずつ（こたえは 2〜10）', g1.every((g) => [...g.rows].sort().join() === '1,2,3,4,5' && [...g.cols].sort().join() === '1,2,3,4,5'));
  check('第49弾 ひゃくます H2：くりあがりの マスが ある（どの グリッドも 5マス いじょう）', Array.from({ length: 1000 }, () => hyakuGen(2)).every((g) => g.rows.flatMap((r) => g.cols.filter((c) => r + c >= 10)).length >= 5));
  check('第49弾 ひゃくます H4・H8：10×10 は 0〜9 を ぜんぶ つかう（1〜9 では 10こ ならべられない）', [4, 8].every((d) => Array.from({ length: 300 }, () => hyakuGen(d)).every((g) => [...g.cols].sort().join() === '0,1,2,3,4,5,6,7,8,9')));
  check('第49弾 ひゃくます H5：左の じくに 11〜19 が ある（10〜19）・こたえ 30まで', Array.from({ length: 300 }, () => hyakuGen(5)).every((g) => g.rows.filter((r) => r >= 11 && r <= 19).length === 9));
  const r7 = cnt(7, (r, c) => r % 10 < c), r9 = cnt(9, (r, c) => (r % 10) + c >= 10), r10 = cnt(10, (r, c) => r % 10 < c);
  check('第49弾 ひゃくます H7：くりさがりが おおい（マスの 5わり いじょう）', r7 >= 0.5, r7.toFixed(2));
  check('第49弾 ひゃくます H9：2けた ＋ 1けた・くりあがりの マスが 2わり いじょう（どの グリッドも 20マス いじょう）', r9 >= 0.2 && Array.from({ length: 500 }, () => hyakuGen(9)).every((g) => g.rows.every((r) => r >= 20 && r <= 40) && g.rows.flatMap((r) => g.cols.filter((c) => (r % 10) + c >= 10)).length >= 20), r9.toFixed(2));
  check('第49弾 ひゃくます H10：2けた − 1けた・くりさがりの マスが 3わり いじょう（どの グリッドも 30マス いじょう）', r10 >= 0.3 && Array.from({ length: 500 }, () => hyakuGen(10)).every((g) => g.rows.every((r) => r >= 21 && r <= 99) && g.rows.flatMap((r) => g.cols.filter((c) => r % 10 < c)).length >= 30), r10.toFixed(2));
  // newQ：だんの グリッド。スーパーフィーバー中は ときどき 2〜3だん 上（いちばん 上の だんまで）
  const st = { mode: 'hyaku', qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: 3, cap: 10 };
  const qs = Array.from({ length: 300 }, () => newQ(st));
  check('第49弾 ひゃくます：newQ は いまの だんの グリッド（ふつうの とき）。おなじ グリッドは つづけて 出ない', qs.every((q) => q.hyaku && q.dan === 3 && q.hyaku.n === 7 && !q.tier) && qs.every((q, i) => !i || q.hyaku.rows.join() + q.hyaku.cols.join() !== qs[i - 1].hyaku.rows.join() + qs[i - 1].hyaku.cols.join()));
  const sf = { ...st, hell: true, combo: 5, dan: 9 }, sq = Array.from({ length: 600 }, () => newQ(sf)), up = sq.filter((q) => q.tier);
  check('第49弾 ひゃくます：スーパーフィーバー中は ときどき 上の だん（9だん → 10だんまで）。ばいりつは 4ばい いじょう', up.length > 50 && up.every((q) => q.dan === 10 && mult(q, 0) >= 4) && sq.filter((q) => !q.tier).every((q) => q.dan === 9), `${up.length}`);
}

// ---- 第50弾：フラッシュあんざん（F1〜F10）----
{
  const { FL_DAN, flashGen } = await import('../js/data/learn.js');
  const NF = 3000;
  // [こすう, はんい, かんかく(ms)]
  const SPEC = [[3, [1, 5], 900], [3, [1, 9], 800], [4, [1, 5], 700], [4, [1, 9], 700], [5, [1, 9], 600], [5, [1, 9], 500], [6, [1, 9], 500], [6, [1, 9], 400], [5, [1, 19], 400], [6, [1, 19], 300]]; // 第52弾：かんかくを はやく。第53弾：こすう 6こ まで・はんいを やさしく
  check('第50弾 フラッシュあんざん：だんは F1〜F10 の 10だん。成長の さかいめ なし（はじめから えらべる）・コインは けいさんと おなじ 10＋(だん−1)×5',
    DAN_MAX.flash === 10 && FL_DAN.length === 10 && DAN_GATE.flash == null && danCap('flash', {}) === 10 && learnUnitOpen({}, 'flash') && [1, 5, 10].every((d) => qCoin({ dan: d }, 0) === 10 + (d - 1) * 5));
  for (let d = 1; d <= 10; d++) {
    const [n, R, ms] = SPEC[d - 1], gs = Array.from({ length: NF }, () => flashGen(d));
    const bad = gs.filter((g) => g.nums.length !== n || g.ms !== ms || g.dan !== d || g.sum !== g.nums.reduce((a, b) => a + b, 0)
      || g.nums.some((x) => x !== Math.floor(x) || x < R[0] || x > R[1]) || g.nums.some((x, i) => i && x === g.nums[i - 1]));
    const sums = gs.map((g) => g.sum), lo = Math.min(...sums), hi = Math.max(...sums);
    check(`第50弾 フラッシュあんざん F${d}：${n}こ・${R.join('〜')}・${(ms / 1000).toFixed(1)}びょう。ごうけいが ただしい・となりあう かずは おなじに しない（${NF}もん）`, bad.length === 0 && lo >= n * R[0] && hi <= n * R[1], `ごうけい ${lo}〜${hi}`);
  }
  check('第52弾 フラッシュあんざん：ひょうじの かんかくは F1 0.9・F2 0.8・F3 0.7・F4 0.7・F5 0.6・F6 0.5・F7 0.5・F8 0.4・F9 0.4・F10 0.3びょう（FL_DAN・flashGen・だんの せつめい）。こすう・はんいは 第53弾の ひょう',
    FL_DAN.map((x) => x.ms).join() === '900,800,700,700,600,500,500,400,400,300' && [1, 10].every((d) => flashGen(d).ms === FL_DAN[d - 1].ms)
    && FL_DAN.map((x) => `${x.n}:${x.lo}-${x.hi}`).join() === '3:1-5,3:1-9,4:1-5,4:1-9,5:1-9,5:1-9,6:1-9,6:1-9,5:1-19,6:1-19'
    && DAN.flash.every((x, i) => x[0].includes(`${(FL_DAN[i].ms / 1000).toFixed(1)}びょう`)), FL_DAN.map((x) => x.ms).join());
  // 第53弾：1〜19 まじりは F9（5こ：10〜19 が 1〜2こ）・F10（6こ：2〜3こ）。のこりは 1〜9
  const g9 = Array.from({ length: 3000 }, () => flashGen(9)), big9 = g9.map((g) => g.nums.filter((x) => x >= 10).length);
  const g10 = Array.from({ length: 3000 }, () => flashGen(10)), big = g10.map((g) => g.nums.filter((x) => x >= 10).length);
  check('第53弾 フラッシュあんざん F9：5こ・1〜19 まじり（10〜19 は 2こ まで（1〜2こ）・のこりは 1〜9）', big9.every((k) => k >= 1 && k <= 2) && new Set(big9).size === 2 && g9.every((g) => g.nums.length === 5 && g.nums.every((x) => x >= 1 && x <= 19)), [...new Set(big9)].join());
  check('第53弾 フラッシュあんざん F10：6こ・1〜19 まじり（10〜19 が 2〜3こ・のこりは 1〜9）', big.every((k) => k >= 2 && k <= 3) && new Set(big).size === 2 && g10.every((g) => g.nums.length === 6 && g.nums.every((x) => x >= 1 && x <= 19)), [...new Set(big)].join());
  check('第53弾 フラッシュあんざん：どの だんも こすうは 6こ まで・F1〜F8 は 2けた なし・F3 は 1〜5 だけ・どの だんでも はんいの はしまで 出る',
    FL_DAN.every((x) => x.n <= 6) && [1, 2, 3, 4, 5, 6, 7, 8].every((d) => Array.from({ length: 500 }, () => flashGen(d)).every((g) => g.nums.every((x) => x <= 9)))
    && (() => { const a = Array.from({ length: 3000 }, () => flashGen(3)).flatMap((g) => g.nums); return Math.max(...a) === 5 && Math.min(...a) === 1; })()
    && (() => { const a = g10.flatMap((g) => g.nums); return Math.max(...a) === 19 && Math.min(...a) === 1; })());
  const g1 = Array.from({ length: 2000 }, () => flashGen(1));
  check('第50弾 フラッシュあんざん F1：1〜5 の ぜんぶが 出る（ごうけい 3〜15 の はんい）', new Set(g1.flatMap((g) => g.nums)).size === 5);
  // newQ：いまの だんの もんだい（たしざん だけ）。スーパーフィーバー中は ときどき 2〜3だん 上
  const st = { mode: 'flash', qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: 4, cap: 10 };
  const qs = Array.from({ length: 300 }, () => newQ(st));
  check('第50弾 フラッシュあんざん：newQ は いまの だんの もんだい（たしざん だけ・こたえ ＝ ごうけい・ラッキー なし）。おなじ もんだいは つづけて 出ない',
    qs.every((q) => q.flash && q.dan === 4 && q.flash.nums.length === 4 && q.ans === q.flash.sum && q.ops.every((o) => o === '+') && !q.tier && !q.lucky && q.ph === 'ready') && qs.every((q, i) => !i || q.flash.nums.join() !== qs[i - 1].flash.nums.join()));
  const sf = { ...st, hell: true, combo: 5, dan: 6 }, sq = Array.from({ length: 600 }, () => newQ(sf)), up = sq.filter((q) => q.tier);
  check('第50弾 フラッシュあんざん：スーパーフィーバー中は ときどき 2〜3だん 上（6だん → 8・9だん）。コイン 4・6ばい', up.length > 50 && up.every((q) => (q.dan === 8 && q.jump === 2 && mult(q, 0) === 4) || (q.dan === 9 && q.jump === 3 && mult(q, 0) === 6)) && sq.filter((q) => !q.tier).every((q) => q.dan === 6), `${up.length}`);
}

// ---- 第51弾：ナンプレ（P1〜P10）----
{
  const { NP_DAN, npBox, npSolution, npCount, nanpureGen } = await import('../js/data/learn.js');
  const HOLES = [4, 6, 8, 10, 11, 8, 12, 16, 20, 24];
  check('第51弾 ナンプレ：だんは P1〜P10 の 10だん。成長の さかいめ なし（はじめから えらべる）・コインは けいさんと おなじ 10＋(だん−1)×5',
    DAN_MAX.nanpure === 10 && NP_DAN.length === 10 && DAN_GATE.nanpure == null && danCap('nanpure', {}) === 10 && learnUnitOpen({}, 'nanpure') && [1, 5, 10].every((d) => qCoin({ dan: d }, 0) === 10 + (d - 1) * 5));
  check('第51弾 ナンプレ：P1〜P5 は 4×4（ブロック たて2×よこ2）・P6〜P10 は 6×6（ブロック たて2×よこ3）。あきマスは 4・6・8・10・11／8・12・16・20・24',
    NP_DAN.every((s, i) => (i < 5 ? s.n === 4 && s.br === 2 && s.bc === 2 : s.n === 6 && s.br === 2 && s.bc === 3) && s.holes === HOLES[i]));
  // ブロックの かたち：npBox で わけると、どの ブロックも br×bc の ながしかく（ぎょう br・れつ bc）
  const boxShape = (n, br, bc) => { const m = new Map(); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const k = npBox(n, br, bc, r, c); if (!m.has(k)) m.set(k, []); m.get(k).push([r, c]); } return [...m.values()].every((cs) => cs.length === n && new Set(cs.map((x) => x[0])).size === br && new Set(cs.map((x) => x[1])).size === bc && Math.max(...cs.map((x) => x[0])) - Math.min(...cs.map((x) => x[0])) === br - 1 && Math.max(...cs.map((x) => x[1])) - Math.min(...cs.map((x) => x[1])) === bc - 1) && m.size === n; };
  check('第51弾 ナンプレ：ブロックの かたち（4×4 は 2×2 が 4つ・6×6 は たて2×よこ3 が 6つ）', boxShape(4, 2, 2) && boxShape(6, 2, 3) && npBox(6, 2, 3, 1, 2) === 0 && npBox(6, 2, 3, 0, 3) === 1 && npBox(6, 2, 3, 2, 0) === 2);
  // ただしい ばん：どの ぎょう・れつ・ブロックにも 1〜n が 1つずつ
  const valid = (sol, n, br, bc) => { const all = [...Array(n).keys()].map((x) => x + 1).join(); const rows = sol.map((r) => r.slice()), cols = [...Array(n).keys()].map((c) => sol.map((r) => r[c])), boxes = [...Array(n)].map(() => []); sol.forEach((r, i) => r.forEach((v, j) => boxes[npBox(n, br, bc, i, j)].push(v))); return [...rows, ...cols, ...boxes].every((a) => a.length === n && [...a].sort((x, y) => x - y).join() === all); };
  const ss = [...Array(300)].map(() => npSolution(4, 2, 2)).concat([...Array(300)].map(() => npSolution(6, 2, 3)));
  check('第51弾 ナンプレ：こたえの ばんは いつも ただしい（ぎょう・れつ・ブロックに 1〜n が 1つずつ）・いろいろな ばんが 出る', ss.every((s) => valid(s, s.length, 2, s.length === 4 ? 2 : 3)) && new Set(ss.slice(0, 300).map((s) => s.join())).size > 50 && new Set(ss.slice(300).map((s) => s.join())).size > 250);
  for (let d = 1; d <= 10; d++) {
    const N = d <= 5 ? 300 : 120, gs = Array.from({ length: N }, () => nanpureGen(d)), s = NP_DAN[d - 1];
    const bad = gs.filter((g) => g.n !== s.n || g.br !== s.br || g.bc !== s.bc || g.dan !== d || g.holes !== s.holes
      || g.givens.flat().filter((v) => !v).length !== s.holes // あきマスの かず
      || g.givens.some((r, i) => r.some((v, j) => v && v !== g.sol[i][j])) // おいて ある かずは こたえと おなじ
      || !valid(g.sol, g.n, g.br, g.bc)
      || npCount(g.givens, g.br, g.bc, 3) !== 1); // こたえは 1つ だけ（3つまで かぞえて 1）
    check(`第51弾 ナンプレ P${d}：${s.n}×${s.n}・あき ${s.holes}マス。こたえは 1つ だけ・おいて ある かずは こたえと おなじ（${N}もん）`, bad.length === 0 && new Set(gs.map((g) => g.givens.join())).size > N * 0.8, `${bad.length}`);
  }
  // npCount じたいの たしかめ：あきが おおすぎる ばんは こたえが 2つ いじょう・ぜんぶ あきの 4×4 は 288とおり
  const e4 = [...Array(4)].map(() => [0, 0, 0, 0]);
  const two = npSolution(4, 2, 2); two[0][0] = 0; two[0][1] = 0; two[1][0] = 0; two[1][1] = 0; // ブロック 1つ ぜんぶ あき → それでも 1つ
  check('第51弾 ナンプレ：かぞえる しくみの たしかめ（ぜんぶ あきの 4×4 は 288とおり・ブロック 1つ あきは 1とおり）', npCount(e4, 2, 2, 1000) === 288 && npCount(two, 2, 2, 3) === 1);
  // newQ：いまの だんの パズル（ラッキー なし）。おなじ パズルは つづけて 出ない
  const st = { mode: 'nanpure', qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: 3, cap: 10 };
  const qs = Array.from({ length: 200 }, () => newQ(st));
  check('第51弾 ナンプレ：newQ は いまの だんの パズル（4×4・あき 8マス・ラッキー なし・さいしょは 1つめの あきマスを えらぶ）。おなじ パズルは つづけて 出ない',
    qs.every((q) => q.nanpure && q.dan === 3 && q.nanpure.n === 4 && q.nanpure.givens.flat().filter((v) => !v).length === 8 && !q.tier && !q.lucky && q.sel && !q.nanpure.givens[+q.sel[0]][+q.sel[2]] && !Object.keys(q.inp).length) && qs.every((q, i) => !i || q.nanpure.givens.join() !== qs[i - 1].nanpure.givens.join()));
  const sf = { ...st, hell: true, combo: 5, dan: 6 }, sq = Array.from({ length: 300 }, () => newQ(sf)), up = sq.filter((q) => q.tier);
  check('第51弾 ナンプレ：スーパーフィーバー中は ときどき 2〜3だん 上（6だん → 8・9だん）。コイン 4・6ばい', up.length > 25 && up.every((q) => (q.dan === 8 && q.jump === 2 && mult(q, 0) === 4) || (q.dan === 9 && q.jump === 3 && mult(q, 0) === 6)) && sq.filter((q) => !q.tier).every((q) => q.dan === 6), `${up.length}`);
}

// ---- 第54弾：かけざん ひゃくます（K1〜K5）----
{
  const { HY_KDAN, HY_DAN, HYK, hyakuGen, hyAns, UNIT_NAME } = await import('../js/data/learn.js');
  const N = 2000;
  // [n, 左・上の じくの はんい, じゅんばん（true：1から じゅんに）, こたえの うわげん]
  const SPEC = [[5, [1, 5], true, 25], [7, [1, 7], true, 49], [9, [1, 9], true, 81], [9, [1, 9], false, 81], [10, [0, 9], false, 81]];
  check('第54弾 かけざん ひゃくます：だんは K1〜K5 の 5だん（DAN・DAN_MAX・HY_KDAN）・ぜんぶ かけざん・なまえ',
    DAN_MAX[HYK] === 5 && DAN[HYK]?.length === 5 && HY_KDAN.length === 5 && HY_KDAN.every((s, i) => s.op === '×' && s.n === SPEC[i][0]) && UNIT_NAME[HYK] === 'かけざん ひゃくます' && HY_DAN.length === 10);
  for (let d = 1; d <= 5; d++) {
    const [n, [lo, hi], seq, max] = SPEC[d - 1], gs = Array.from({ length: N }, () => hyakuGen(d, 'K'));
    const axOk = (a) => a.length === n && new Set(a).size === n && a.every((x) => Number.isInteger(x) && x >= lo && x <= hi);
    const inOrder = (a) => a.every((x, i) => !i || a[i - 1] < x);
    const shape = gs.every((g) => g.n === n && g.op === '×' && g.dan === d && g.ser === 'K' && axOk(g.rows) && axOk(g.cols));
    const order = seq ? gs.every((g) => inOrder(g.rows) && inOrder(g.cols) && g.rows[0] === lo) : gs.filter((g) => inOrder(g.rows) && inOrder(g.cols)).length < N / 100;
    let top = 0; for (const g of gs) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) top = Math.max(top, hyAns(g, i, j));
    const allAns = gs.every((g) => g.rows.every((r, i) => g.cols.every((c, j) => hyAns(g, i, j) === r * c)));
    check(`第54弾 かけざん ひゃくます K${d}：${n}×${n}・じくは ${lo}〜${hi}（おなじ かず なし）・${seq ? '1から じゅんばん' : 'ばらばら'}・こたえは かけざんで ${max} まで`, shape && order && allAns && top === max, `top=${top}`);
  }
  // K5：×0 の ぎょう・れつが かならず ある（0〜9 を ぜんぶ つかう）
  check('第54弾 かけざん ひゃくます K5：0〜9 を ぜんぶ つかう（×0 の ぎょう・れつが かならず ある）', Array.from({ length: 500 }, () => hyakuGen(5, 'K')).every((g) => [...g.rows].sort().join() === '0,1,2,3,4,5,6,7,8,9' && [...g.cols].sort().join() === '0,1,2,3,4,5,6,7,8,9'));
  // K3 は 九九の ひょう そのもの
  const k3 = hyakuGen(3, 'K');
  check('第54弾 かけざん ひゃくます K3：九九の ひょう（1〜9 × 1〜9 じゅんばん）', k3.rows.join() === '1,2,3,4,5,6,7,8,9' && k3.cols.join() === '1,2,3,4,5,6,7,8,9' && hyAns(k3, 6, 7) === 56);
  // たしざんの ひゃくます（H）は かわらない
  check('第54弾 かけざん ひゃくます：たしざん・ひきざんの ひゃくます（H）は いままで どおり', Array.from({ length: 300 }, () => hyakuGen(3)).every((g) => g.ser === 'H' && g.op === '+' && g.n === 7));
  // newQ：mode 'hyakuK' で かけざんの グリッド。unit は 'hyaku'（きろく・先生の ひょうは ひゃくますの ところ）
  const st = { mode: HYK, qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: 4, cap: 5 };
  const qs = Array.from({ length: 300 }, () => newQ(st));
  check('第54弾 かけざん ひゃくます：newQ（mode hyakuK）は いまの K だんの グリッド（unit は hyaku）。ばらばらの だんは おなじ グリッドを つづけない',
    qs.every((q) => q.mode === HYK && q.unit === 'hyaku' && q.ser === 'K' && q.hyaku && q.hyaku.op === '×' && q.hyaku.n === 9 && q.dan === 4 && !q.tier) && qs.every((q, i) => !i || q.hyaku.rows.join() + q.hyaku.cols.join() !== qs[i - 1].hyaku.rows.join() + qs[i - 1].hyaku.cols.join()));
  const s1 = { ...st, dan: 1, prev: null }, q1 = [newQ(s1), newQ(s1)];
  check('第54弾 かけざん ひゃくます：じゅんばんの だん（K1）は まいかい おなじ グリッドでも とまらない', q1.every((q) => q.hyaku.rows.join() === '1,2,3,4,5'));
  const sf = { ...st, hell: true, combo: 5, dan: 3, prev: null }, sq = Array.from({ length: 600 }, () => newQ(sf)), up = sq.filter((q) => q.tier);
  check('第54弾 かけざん ひゃくます：スーパーフィーバー中は ときどき 上の だん（K3 → K5 まで・K6 は ない）', up.length > 50 && up.every((q) => q.dan >= 4 && q.dan <= 5 && q.mode === HYK && q.hyaku.op === '×') && sq.every((q) => q.dan <= 5) && sq.filter((q) => !q.tier).every((q) => q.dan === 3), `${up.length}`);
  // かいほう：せいちょうの「かけざん」が ひらいて いる ときだけ（learnUnitOpen(lgate, 'mul')）
  check('第54弾 かけざん ひゃくます：かいほうの じょうけんは「かけざん」の たんげん（lgate.mul）。ひらく まえは えらべない・ひゃくます（H）は いつでも',
    !learnUnitOpen({}, 'mul') && !learnUnitOpen({ mul: 0 }, 'mul') && learnUnitOpen({ mul: 1 }, 'mul') && learnUnitOpen({}, 'hyaku') && learnUnitOpen({ mul: 1 }, 'hyaku'));
}

// ---- 第55弾：ひゃくます れんぞくタイムアタック（3ぷん・5×5 を つぎつぎ）----
{
  const { HYT, TA_MS, TA_GRID, taGen, taQ, hyAns, HY_COIN, UNIT_NAME } = await import('../js/data/learn.js');
  const N = 3000, cells = (g) => g.rows.flatMap((r, i) => g.cols.map((c, j) => hyAns(g, i, j)));
  check('第55弾 タイムアタック：せいげん じかんは 3ぷん（180000ミリびょう）・なまえ・たんげんは ふやさない（先生画面は ひゃくます の まま）',
    TA_MS === 180000 && UNIT_NAME[HYT] === 'れんぞくタイムアタック' && !UNITS.some((u) => u.id === HYT) && HY_COIN === 2);
  const ax = (a, lo, hi) => a.length === 5 && new Set(a).size === 5 && a.every((x) => Number.isInteger(x) && x >= lo && x <= hi);
  const ad = Array.from({ length: N }, () => taGen('add'));
  check('第55弾 タイムアタック たしざん：5×5・じくは 1〜9（おなじ かず なし）・くりあがりの マスが どの グリッドも 5つ いじょう（H2 と おなじ）',
    ad.every((g) => g.n === 5 && g.op === '+' && ax(g.rows, 1, 9) && ax(g.cols, 1, 9) && g.rows.flatMap((r) => g.cols.filter((c) => r + c >= 10)).length >= 5) && new Set(ad.flatMap((g) => g.rows)).size === 9 && TA_GRID.add.n === 5);
  const sb = Array.from({ length: N }, () => taGen('sub'));
  const subAns = sb.flatMap(cells);
  check('第55弾 タイムアタック ひきざん：5×5・左 10〜18・上 1〜9・こたえは ぜったい マイナスに ならない（0 いじょう）・くりさがりの マスが 5つ いじょう',
    sb.every((g) => g.n === 5 && g.op === '-' && ax(g.rows, 10, 18) && ax(g.cols, 1, 9) && g.rows.flatMap((r) => g.cols.filter((c) => r % 10 < c)).length >= 5) && subAns.every((a) => a >= 0) && Math.min(...subAns) >= 1, `min=${Math.min(...subAns)} max=${Math.max(...subAns)}`);
  check('第55弾 タイムアタック：はんいの はしまで 出る（たしざん 1・9、ひきざん 左 10・18／上 1・9）', [1, 9].every((x) => ad.some((g) => g.rows.includes(x))) && [10, 18].every((x) => sb.some((g) => g.rows.includes(x))) && [1, 9].every((x) => sb.some((g) => g.cols.includes(x))));
  // taQ：つぎの グリッド（まえと おなじ グリッドは 出さない）・だんは ない・unit は hyaku
  const st = { mode: HYT, qSeen: 0, hell: false, prev: null };
  const qs = Array.from({ length: 300 }, () => taQ(st, 'sub'));
  check('第55弾 タイムアタック：つぎの グリッド（taQ）は mode hyakuT・unit hyaku・だん なし・さいしょは 左上・おなじ グリッドを つづけない',
    qs.every((q) => q.mode === HYT && q.unit === 'hyaku' && q.dan === 0 && q.ta === 'sub' && q.hyaku.op === '-' && q.sel === '0-0' && !q.tier && !Object.keys(q.fix).length && mult(q, 0) === 1) && qs.every((q, i) => !i || q.hyaku.rows.join() + q.hyaku.cols.join() !== qs[i - 1].hyaku.rows.join() + qs[i - 1].hyaku.cols.join()) && st.qSeen === 300);
  const hq = taQ({ ...st, hell: true }, 'add');
  check('第55弾 タイムアタック：スーパーフィーバー中の グリッドは コイン 4ばい（フィーバーより 大きい ほう）', hq.tier === 1 && mult(hq, 0) === 4 && mult(hq, 12) === 4 && hq.hyaku.op === '+');
}

// ---- 第56弾：ひゃくます さかさま・あなうめ（U1〜U5）----
{
  const { HYU, HY_UDAN, HY_UCOIN, HY_ANA_GIV, hyakuGen, hyAns, hyKeyAns, hyTargets, UNIT_NAME } = await import('../js/data/learn.js');
  const N = 2000;
  // [n, op, kind, 左の じく, 上の じく]
  const SPEC = [[5, '+', 'rev', [1, 9], [1, 9]], [7, '+', 'rev', [1, 9], [1, 9]], [5, '+', 'ana', [1, 9], [1, 9]], [7, '-', 'rev', [10, 18], [1, 9]], [10, '+', 'rev', [0, 9], [0, 9]]];
  check('第56弾 さかさま・あなうめ：だんは U1〜U5（DAN・DAN_MAX・HY_UDAN）・なまえ・たんげんは ふやさない・じくは 4コイン・はじめから えらべる',
    DAN_MAX[HYU] === 5 && DAN[HYU].length === 5 && HY_UDAN.length === 5 && HY_UDAN.every((s, i) => s.n === SPEC[i][0] && s.op === SPEC[i][1] && s.kind === SPEC[i][2]) && UNIT_NAME[HYU] === 'さかさま・あなうめ' && !UNITS.some((u) => u.id === HYU) && HY_UCOIN === 4 && DAN_GATE[HYU] == null);
  // こたえから 左の じくを もどす（たしざん：こたえ − 上・ひきざん：こたえ ＋ 上）／上の じくを もどす（たしざん：こたえ − 左・ひきざん：左 − こたえ）
  const rowOf = (g, ans, j) => (g.op === '+' ? ans - g.cols[j] : ans + g.cols[j]);
  const colOf = (g, ans, i) => (g.op === '+' ? ans - g.rows[i] : g.rows[i] - ans);
  for (let d = 1; d <= 5; d++) {
    const [n, op, kind, R, C] = SPEC[d - 1], gs = Array.from({ length: N }, () => hyakuGen(d, 'U'));
    const ax = (a, [lo, hi]) => a.length === n && new Set(a).size === n && a.every((x) => Number.isInteger(x) && x >= lo && x <= hi);
    const shape = gs.every((g) => g.n === n && g.op === op && g.kind === kind && g.dan === d && g.ser === 'U' && ax(g.rows, R) && ax(g.cols, C) && g.rows.every((r, i) => g.cols.every((c, j) => hyAns(g, i, j) >= 0)));
    if (kind === 'rev') {
      // さかさま：マスは ぜんぶ 出て いて、左の じくが ぜんぶ かくれて いる。どの マスから もどしても おなじ かずに なり、それは ほんとうの じく（1つに きまる）
      const one = gs.every((g) => g.hide.r.length === n && !g.hide.c.length && Object.keys(g.giv).length === n * n && g.rows.every((r, i) => g.cols.every((c, j) => rowOf(g, hyAns(g, i, j), j) === r)));
      const tg = gs.every((g) => hyTargets(g).join() === g.rows.map((_, i) => `r${i}`).join() && g.rows.every((r, i) => hyKeyAns(g, `r${i}`) === r));
      check(`第56弾 さかさま U${d}：${n}×${n} ${op === '+' ? 'たしざん' : 'ひきざん'}・左 ${R.join('〜')}／上 ${C.join('〜')}。マスは ぜんぶ 出て いて 左の じくを あてる（${op === '+' ? 'こたえ − 上' : 'こたえ ＋ 上'}で 1つに きまる）`, shape && one && tg);
    } else {
      // あなうめ：左と 上の じくが 1つずつ かくれて いる。その ぎょう・れつの マスが 2つずつ 出て いて（こうさてんは 出さない）、出て いる マスから かくれた じくが わかる
      const ok = gs.every((g) => {
        const [hr] = g.hide.r, [hc] = g.hide.c, giv = Object.keys(g.giv).map((k) => k.split('-').map(Number));
        const inRow = giv.filter(([i, j]) => i === hr && j !== hc), inCol = giv.filter(([i, j]) => j === hc && i !== hr);
        return g.hide.r.length === 1 && g.hide.c.length === 1 && giv.length === 2 * HY_ANA_GIV && inRow.length === HY_ANA_GIV && inCol.length === HY_ANA_GIV && !g.giv[`${hr}-${hc}`]
          && inRow.every(([i, j]) => rowOf(g, hyAns(g, i, j), j) === g.rows[hr]) && inCol.every(([i, j]) => colOf(g, hyAns(g, i, j), i) === g.cols[hc])
          && hyTargets(g).length === 2 + n * n - 2 * HY_ANA_GIV && hyTargets(g)[0] === `r${hr}` && hyTargets(g)[1] === `c${hc}` && hyKeyAns(g, `c${hc}`) === g.cols[hc];
      });
      const pos = new Set(gs.map((g) => `${g.hide.r[0]}-${g.hide.c[0]}`)).size;
      check(`第56弾 あなうめ U${d}：${n}×${n} たしざん。左と 上の じくが 1つずつ かくれて いて、その ぎょう・れつの マスが ${HY_ANA_GIV}つずつ 出て いる（こうさてんは かくす）。出て いる マスから かくれた じくが わかる（すいてい できる）・かくれる ばしょは ばらばら`, shape && ok && pos === n * n, `pos=${pos}`);
    }
  }
  const st = { mode: HYU, qSeen: 0, okSeen: 0, combo: 0, hell: false, prev: null, dan: 3, cap: 5 };
  const qs = Array.from({ length: 200 }, () => newQ(st));
  check('第56弾 さかさま・あなうめ：newQ（mode hyakuU）は いまの U だんの グリッド（unit は hyaku）・さいしょは かくれた じくを えらぶ', qs.every((q) => q.mode === HYU && q.unit === 'hyaku' && q.ser === 'U' && q.dan === 3 && q.hyaku.kind === 'ana' && q.sel === `r${q.hyaku.hide.r[0]}` && !q.tier));
  const sf = { ...st, hell: true, combo: 5, prev: null }, sq = Array.from({ length: 600 }, () => newQ(sf)), up = sq.filter((q) => q.tier);
  check('第56弾 さかさま・あなうめ：スーパーフィーバー中は ときどき 上の だん（U3 → U5 まで）', up.length > 50 && up.every((q) => q.dan >= 4 && q.dan <= 5 && q.mode === HYU && q.hyaku.kind === 'rev') && sq.every((q) => q.dan <= 5), `${up.length}`);
  // ほかの ひゃくます（H）の グリッドには かくれた じくが ない
  check('第56弾 さかさま・あなうめ：たしざんの ひゃくます（H）は いままで どおり（かくれた じく なし・ぜんぶの マスを とく）', Array.from({ length: 100 }, () => hyakuGen(2)).every((g) => !g.kind && !g.hide && hyTargets(g).length === 25));
}

// ---- 第57弾：ミニイベント（コインの ばいりつ。フィーバーの あと・かさなりは 大きい ほう だけ・きかん そと は 1）----
{
  const L = await import('../js/data/learn.js'), E = await import('../js/ui/oripa-event.js');
  const R = [{ id: 'a', u: 'add', s: '2026-12-08', e: '2026-12-10', n: 2 }, { id: 'b', u: 'add', s: '2026-12-09', e: '2026-12-09', n: 5 }, { id: 'c', u: 'hyaku', s: '2026-12-10', e: '2026-12-12', n: 3 }, { id: 'd', u: 'sub', s: '2026-12-01', e: '2026-12-31', n: 4 }];
  check('第57弾：ばいりつは 2・3・5・10', L.EV_MUL.join() === '2,3,5,10');
  check('第57弾：かさなった ときは 大きい ばいりつ だけ（2ばい と 5ばい → 5ばい。かけあわせて 10ばいに しない）', L.evBest(R, 'add', '2026-12-09')?.n === 5);
  check('第57弾：かさならない 日は その イベント だけ（12/10 は 2ばい）', L.evBest(R, 'add', '2026-12-10')?.n === 2);
  check('第57弾：はじまりの まえ・おわりの あとは ない（12/7・12/11）', L.evBest(R, 'add', '2026-12-07') === null && L.evBest(R, 'add', '2026-12-11') === null);
  check('第57弾：はじまりの 日・おわりの 日は 入る', L.evBest(R, 'hyaku', '2026-12-10')?.n === 3 && L.evBest(R, 'hyaku', '2026-12-12')?.n === 3);
  check('第57弾：ほかの たんげんには かからない・へんな ばいりつ（4）は つかわない', L.evBest(R, 'mul', '2026-12-09') === null && L.evBest(R, 'sub', '2026-12-09') === null);
  check('第57弾：きょうが わからない（サーバーに つながって いない）ときは ない', L.evBest(R, 'add', '') === null && L.evBest(null, 'add', '2026-12-09') === null);
  check('第57弾：ひゃくますの けいれつ（かけざん・タイムアタック・さかさま）は「ひゃくます」の イベント', [L.HYK, L.HYT, L.HYU, 'hyaku'].every((m) => L.evUnit(m) === 'hyaku') && L.evUnit('add') === 'add');
  check('第57弾：日本時間の 日づけ（UTC 15:00 で 日が かわる）', L.evDay(Date.parse('2026-12-09T14:59:59Z')) === '2026-12-09' && L.evDay(Date.parse('2026-12-09T15:00:00Z')) === '2026-12-10');
  // フィーバーの あとに かける：きほん × フィーバー × イベント
  const Q = { dan: 3 }, ev = L.evBest(R, 'add', '2026-12-09');
  const g0 = L.qCoin(Q, 0), g5 = L.qCoin(Q, 5), g10 = L.qCoin(Q, 10);
  check('第57弾：フィーバー なし → きほん × イベント', L.evCoin(g0, ev) === L.danCoin(3) * 5, L.evCoin(g0, ev));
  check('第57弾：フィーバー 2ばい の あとに イベント 5ばい（20 × 2 × 5 ＝ 200）', L.evCoin(g5, ev) === L.danCoin(3) * 2 * 5 && L.evCoin(g5, ev) === 200, L.evCoin(g5, ev));
  check('第57弾：フィーバー 3ばい・スーパー（はんいの そと）も おなじ（ばいりつ（大きい もの）× イベント）', L.evCoin(g10, ev) === 20 * 3 * 5 && L.evCoin(L.qCoin({ dan: 3, tier: 1, jump: 3 }, 0), ev) === 20 * 6 * 5);
  check('第57弾：イベント なしは そのまま', L.evCoin(g5, null) === g5);
  // ゲームの がわ：サーバーの 時刻 ＋ たった 時間 で きょうを きめる（端末の 時計を かえても かわらない）
  E.clearEvents();
  check('第57弾：もらって いない ときは イベント なし（GAS で ない とき）', E.evFor('add') === null && !E.evActive().length && E.evBannerHTML() === '');
  E.setEvents({ rows: R, today: '2026-12-09', now: Date.parse('2026-12-09T03:00:00Z') });
  const realNow = Date.now; Date.now = () => Date.parse('2030-01-01T00:00:00Z'); // 端末の 時計を ずらす
  const t1 = E.evToday(), f1 = E.evFor('add')?.n, h1 = E.evFor(L.HYT);
  Date.now = realNow;
  check('第57弾：端末の 時計を かえても サーバーの きょうで きめる', t1 === '2026-12-09' && f1 === 5 && h1 === null, `${t1} ${f1}`);
  const ban = E.evBannerHTML();
  check('第57弾：バナー「イベントちゅう！ ○○ を とくと コイン ○ばい（○月○日まで）」（たんげんごとに 1つ・大きい ほう）', ban.includes('イベントちゅう！ たしざん を とくと コイン 5ばい（12月9日まで）') && !ban.includes('2ばい') && !ban.includes('ひきざん') && !ban.includes('ひゃくます'), ban.replace(/<[^>]+>/g, ' '));
  check('第57弾：もんだい画面の しるし', E.evChipHTML('add').includes('イベント コイン 5ばい') && E.evChipHTML('mul') === '');
  E.setEvents({ rows: [{ id: 'z', u: 'add', s: '2026-12-01', e: '2026-12-08', n: 3 }], today: '2026-12-09', now: Date.parse('2026-12-09T03:00:00Z') });
  check('第57弾：きかんの そと（もう おわった）は なにも 出さない', E.evFor('add') === null && E.evBannerHTML() === '');
  E.clearEvents();
}
// ---- 第58弾：たびびとの ちょうせん（1じかん・デッキ・ほうしゅう・限定レジェンド）----
{
  const T = await import('../js/data/tabi.js');
  const CD = await import('../js/data/cards.js');
  const PBd = await import('../js/data/packbattle.js');
  const H = 3600000, t0 = Date.parse('2026-12-09T01:00:00Z');
  // 1じかん：入れた ときから 1じかん・とちゅうで 時計を もどしても のびない（いちばん おそく 見た 時刻 seen）
  let t = T.tabiStart(T.fixTabi(null), t0, 'あかいねこ:1');
  check('第58弾：あいことばを 入れた ときから 1じかん', T.tabiOn(t, t0) && T.tabiLeft(t, t0) === H && T.tabiLeft(t, t0 + 30 * 60000) === 30 * 60000);
  check('第58弾：1じかん たつと おわる（ちょうど 1じかんで おわり）', T.tabiOn(t, t0 + H - 1) && !T.tabiOn(t, t0 + H) && !T.tabiOn(t, t0 + 2 * H));
  T.tabiSeen(t, t0 + 40 * 60000);
  check('第58弾：時計を もどしても のこり時間は ふえない（seen より まえは seen と みる）', T.tabiLeft(t, t0) === 20 * 60000 && T.tabiLeft(t, t0 - 5 * H) === 20 * 60000);
  T.tabiSeen(t, t0 - 5 * H);
  check('第58弾：もどした 時刻を 見ても seen は へらない', t.seen === t0 + 40 * 60000);
  check('第58弾：おわった あと 時計を もどしても ひらかない', (() => { const u = T.tabiSeen(T.tabiStart(T.fixTabi(null), t0, 'x'), t0 + H + 1); return !T.tabiOn(u, t0) && !T.tabiOn(u, t0 + 10 * 60000); })());
  check('第58弾：つかった あいことばを おぼえる（got）・こわれた セーブは はじめから', t.got.includes('あかいねこ:1') && JSON.stringify(T.fixTabi('x')) === JSON.stringify({ until: 0, seen: 0, got: [], wins: { chandra: 0, jace: 0, garruk: 0, gideon: 0 }, deck: null }) && !T.tabiOn(T.fixTabi(null), t0));
  // デッキ：多色は どちらの 色でも・たりない ぶんは その 色の きほんカード（バニラクリーチャー）
  const multi = CD.ALL.find((d) => colorsOf(d).length === 2 && colorsOf(d).includes('W') && colorsOf(d).includes('U') && !d.basic);
  const cards = { [multi.id]: 1, W09: 1, U08: 2 };
  check('第58弾：多色の カードは どちらの 色の なかまにも 入る（白でも 青でも）', T.tabiPool(cards, 'W').includes(multi.id) && T.tabiPool(cards, 'U').includes(multi.id) && !T.tabiPool(cards, 'R').includes(multi.id), multi.id);
  check('第58弾：もって いない・きほんカードは 入らない', !T.tabiPool({ W09: 0, B01: 3 }, 'W').length);
  const d1 = T.tabiDeck(cards, 'W', [multi.id, 'W09']);
  check('第58弾：たりない しゅるいは 白の きほんカード（2/2 の バニラクリーチャー）で 10しゅるいに うめる', d1.ids.length === 10 && d1.basic === 8 && d1.ids.filter((id) => id === CD.TABI_BASIC.W.id).length === 8 && CD.TABI_BASIC.W.types.includes('creature') && CD.TABI_BASIC.W.pow === 2 && CD.TABI_BASIC.W.tou === 2 && !(CD.TABI_BASIC.W.kw || []).length);
  check('第58弾：きほんカードは 5色 ぜんぶ（それぞれの 色の クリーチャー）', T.TABI_COLS.every((c) => CD.TABI_BASIC[c]?.color === c && CD.TABI_BASIC[c].types.includes('creature')));
  check('第58弾：20まい（10しゅるい × 2まい）', T.tabiCards(d1).length === 20);
  const big = Object.fromEntries(CD.ALL.filter((d) => d.color === 'R' && !d.basic).slice(0, 30).map((d) => [d.id, 1]));
  const pk = Object.keys(big).slice(5, 8);
  let rr = 7; const rng = () => ((rr = (rr * 16807) % 2147483647) / 2147483647);
  const d2 = T.tabiDeck(big, 'R', pk, rng), d3 = T.tabiDeck(big, 'R', pk, rng);
  check('第58弾：えらんだ 3しゅるい ＋ ランダムの 7しゅるい（おなじ 色・かさならない）', pk.every((id) => d2.ids.includes(id)) && new Set(d2.ids).size === 10 && d2.basic === 0 && d2.ids.every((id) => colorsOf(CD.BY_ID[id]).includes('R')));
  check('第58弾：つくりなおすと ランダムの 7しゅるいが かわる（えらんだ 3しゅるいは のこる）', d2.ids.join() !== d3.ids.join() && pk.every((id) => d3.ids.includes(id)));
  const d4 = T.tabiDeck(big, 'U', pk, rng);
  check('第58弾：色を かえて つくりなおせる（ちがう 色の カードは えらべない）', d4.col === 'U' && d4.pick.length === 0 && d4.basic === 10);
  // ほうしゅう：かつと GP ＋2・3回めは ＋5 と レジェンド（4回め いこうは ＋2 だけ）
  const w = T.fixTabi(null), g = [1, 2, 3, 4].map(() => T.tabiWin(w, 'gideon'));
  check('第58弾：かつと せいちょうポイント ＋2・3回めは ＋5 と 分身の レジェンド・4回めは ＋2', g.map((x) => x.gp).join() === '2,2,5,2' && g.map((x) => x.legend).join() === ',,TB04,' && w.wins.gideon === 4 && w.wins.jace === 0);
  // 限定レジェンド：ここ だけ（パック・ショップ・アンティ・おためし・ALL に ない）
  const TB = ['TB01', 'TB02', 'TB03', 'TB04'], TBB = Object.values(CD.TABI_BASIC).map((d) => d.id);
  const packIds = new Set(PBd.packsFor().flatMap((p) => p.ids)), trial = new Set([...PBd.trialPack().ids, ...PBd.TRIAL_LEGENDS]);
  const { ANTE_POOLS } = await import('../js/data/antepools.js');
  const ante = new Set(Object.values(ANTE_POOLS).flat(2).map((x) => (typeof x === 'string' ? x : x?.id)));
  check('第58弾：限定レジェンド・きほんカードは パック・おためし・アンティ・ALL に 出ない', [...TB, ...TBB].every((id) => !packIds.has(id) && !trial.has(id) && !ante.has(id) && !CD.ALL.some((d) => d.id === id)));
  check('第58弾：限定レジェンドは 4まい（たびびと 4人の 分身・レジェンド・クリーチャー・イラスト つき）', TB.every((id) => CD.BY_ID[id]?.rar === 'L' && CD.BY_ID[id].types.includes('creature') && CD.BY_ID[id].tabi && CARD_ART[id]) && T.TABI_NPCS.map((n) => n.card).join() === TB.join());
  check('第58弾：分身の こうか（チャンドラ 速攻・ジェイス 飛行・ガラク トランプル・ギデオン 警戒と ＋1/＋1）', CD.BY_ID.TB01.kw.includes('haste') && CD.BY_ID.TB02.kw.includes('flying') && CD.BY_ID.TB03.kw.includes('trample') && CD.BY_ID.TB04.kw.includes('vigilance') && typeof CD.BY_ID.TB04.anthem === 'function' && typeof CD.BY_ID.TB01.etb === 'function', JSON.stringify(TB.map((id) => CD.BY_ID[id].kw)));
  check('第58弾：設定の 弾・ずかんには 出ない（raid）', CD.SETS.find((x) => x.id === 18)?.raid === true);
  // たびびと：20まい・じぶんの 色 だけ・せりふ ぜんぶ
  check('第58弾：たびびとの デッキは 20まい・その 色だけ・ふつうの カード', T.TABI_NPCS.every((n) => T.npcDeck(n).length === 20 && T.npcDeck(n).every((d) => d && colorsOf(d).length === 1 && colorsOf(d)[0] === n.col && !d.basic)));
  check('第58弾：たびびと 4人 × 10の ばめんの せりふが ぜんぶ ある', T.TABI_NPCS.every((n) => T.TABI_SCENES.every((sc) => (T.TABI_LINES[n.id]?.[sc] || '').length > 4)) && T.TABI_SCENES.length === 10);
  const said = {}, seq = [];
  for (const [k, me, foe] of [[1, 20, 20], [2, 20, 20], [3, 12, 20], [4, 12, 20], [5, 12, 12], [6, 18, 9], [7, 18, 9]]) { const sc = T.tabiTurnScene(k, me, foe, said); if (sc) { said[sc] = 1; seq.push(sc); } }
  check('第58弾：バトルの とちゅうの ばめん（はじめ → たびびと ゆうり → ちゅうばん → きみ ゆうり。どれも 1回）', seq.join() === 'start,foe,mid,me', seq.join());
}
// ---- 第60弾：なんばんめ（O1〜O8）：もんだいづくり・ずの はんてい ----
{
  const ODT = { o1a: 1, o1b: 1, o2a: 2, o2b: 2, o3a: 3, o3b: 3, o4a: 4, o4b: 4, o5: 5, o6a: 6, o6b: 6, o7a: 7, o7b: 7, o8a: 8, o8b: 8 };
  check('第60弾：だんは 8つ（だん9・10 は ない）・DAN_KEY は O', DAN.ord?.length === 8 && DAN_MAX.ord === 8 && OD_DAN.length === 8 && DAN_KEY.ord === 'O' && danCap('ord', {}) === 8, `${DAN.ord?.length} ${DAN_MAX.ord}`);
  check('第60弾：UNITS の なんばんめ（id ord・まえから・うしろ・みんなで・順）', (() => { const u = UNITS.find((x) => x.id === 'ord'); return u && u.name === 'なんばんめ' && u.sub === 'まえから・うしろ・みんなで' && u.mark === '順'; })());
  check('第60弾：だんごとの かたち（O1〜O8 で 15しゅるい）', OD_DAN.flat().length === 15 && OD_DAN.every((ts, i) => ts.every((t) => ODT[t] === i + 1)));
  const at = (s, k) => s.indexOf(k);
  // ずから よみとれる こたえ（ずと しきと こたえが あって いるか）
  const figAns = (g) => {
    const P = g.fig.P, T = g.fig.T, m = at(P, 'm'), b = at(P, 'b');
    switch (g.type) {
      case 'o1a': return m === P.length - 1 ? P.length : -9;
      case 'o1b': return m === P.length - 1 ? m : -9;
      case 'o2a': case 'o3b': case 'o5': case 'o7a': return P.length;
      case 'o2b': return P.length - m - 1;
      case 'o3a': return T.length - P.length;
      case 'o4a': return m + 1;
      case 'o4b': return P.length - m;
      case 'o6a': return Math.abs(m - b) - 1;
      case 'o6b': return b + 1;
      case 'o7b': return g.u === 'にん' ? b - m - 1 : g.text.includes('[まえから] なんばんめ') ? m + 1 : P.length - b;
      case 'o8a': return m + 1 - g.sol.terms[1];
      case 'o8b': return P.length + g.sol.terms[1];
    }
    return -9;
  };
  for (let d = 1; d <= 8; d++) {
    const gs = Array.from({ length: 3000 }, () => ordGen(d)), fail = (f) => { const x = gs.find((g) => !f(g)); return x ? `れい ${x.type} ${x.text} ${JSON.stringify(x.fig)}` : ''; };
    const okAll = (name, f) => check(`第60弾 O${d}：${name}`, gs.every(f), fail(f));
    okAll('しきの こたえ ＝ ans（evalTerms）', (g) => { const e = evalTerms(g.sol.terms, g.sol.ops); return e.r === g.ans && e.mids.join() === g.mids.join(); });
    okAll('とちゅうも こたえも 0 いじょう', (g) => g.ans >= 0 && g.mids.every((x) => x >= 0));
    okAll(`ならびは ${OD_MAX}こ まで（ひとも ものも）・ひとの ならびは 1こ いじょう`, (g) => g.fig.P.length >= 1 && g.fig.P.length <= OD_MAX && g.fig.T.length <= OD_MAX);
    okAll('しきの かずは 文の 中の かず（と「1」）だけ・文の かずは かさならない', (g) => g.sol.terms.every((t) => g.nums.includes(t) || t === 1) && new Set(g.nums).size === g.nums.length);
    okAll('だいじな ことば（[ ]）が ある・たしざんと ひきざん だけ', (g) => g.toks.some((t) => t.k) && g.sol.ops.every((o) => o === '+' || o === '-') && g.opsAvail.join() === '+,-');
    okAll('ずから よみとれる こたえ ＝ しきの こたえ', (g) => figAns(g) === g.ans);
    okAll('ただしい ずは とおる（ordFigOk）・パレットは ずに ある しゅるい だけ', (g) => ordFigOk(g.fig, g.fig) && ordFigOk(g.fig, { P: [...g.fig.P], T: [...g.fig.T] }) && g.pal.join() === ordPal(g.fig).join() && g.pal.every((k) => k === 'o' || k === 't' || (g.fig.P + g.fig.T).includes(k)));
    okAll('ひらがなの 文（かんじ・カード・パックの はなしは ない）', (g) => !/[一-龯]|カード|パック|デッキ|オリパ/.test(g.text));
    const types = new Set(gs.map((g) => g.type));
    check(`第60弾 O${d}：かたちが ぜんぶ 出る（${OD_DAN[d - 1].join('・')}）`, OD_DAN[d - 1].every((t) => types.has(t)) && types.size === OD_DAN[d - 1].length, [...types].join());
    if (d === 5) okAll('まえから a・うしろから b（おなじ ひと）→ a ＋ b − 1', (g) => g.sol.ops.join() === '+,-' && g.sol.terms[2] === 1 && g.ans === g.sol.terms[0] + g.sol.terms[1] - 1 && g.fig.P.length === g.ans);
    if (d === 3) okAll('ずは 2だん（うえ □ もの・した ○ ひと）・パレットは ○ と □', (g) => g.fig.T.length > 0 && /^t+$/.test(g.fig.T) && /^o+$/.test(g.fig.P) && g.pal.join() === 'o,t');
    if (d === 6 || d === 7) okAll('2人めの しるし（あおい ●）を つかう', (g) => at(g.fig.P, 'm') >= 0 && at(g.fig.P, 'b') >= 0 && g.pal.join() === 'o,m,b');
    if (d === 8) {
      okAll('ばんめは 1 より ちいさく ならない（はなれる：k − m ≧ 1・くる：かわらない）', (g) => g.type === 'o8a' ? g.ans >= 1 && g.sol.terms[0] - g.sol.terms[1] >= 1 : at(g.fig.P, 'm') + 1 >= 1 && g.ans <= OD_MAX);
      okAll('ずは かわる まえの ならび（その ひとの ばしょ ＝ もとの ばんめ）', (g) => g.type !== 'o8a' || at(g.fig.P, 'm') + 1 === g.sol.terms[0]);
    }
  }
  // おなじ もんだいが つづけて 出ない（newQ）
  {
    let same = 0, wrong = 0, prev = null; const st = { mode: 'ord', dan: 1, qSeen: 0, combo: 0 };
    for (let i = 0; i < 4000; i++) { st.dan = 1 + (i % 8); const q = newQ(st); if (prev && q.text === prev) same++; if (!q.ord || q.mode !== 'ord' || q.unit !== 'ord' || q.word || q.dan !== st.dan || q.step !== 1 || q.fbad !== 0 || q.mine.P.length) wrong++; prev = q.text; }
    check('第60弾：おなじ もんだいが つづけて 出ない（newQ）・はじめは ① から', !same && !wrong, `${same} ${wrong}`);
    let over = 0, jumped = 0; const sf = { mode: 'ord', dan: 7, qSeen: 0, combo: 99, hell: true };
    for (let i = 0; i < 3000; i++) { const q = newQ(sf); if (q.dan > 8) over++; if (q.jump) jumped++; }
    check('第60弾：スーパーフィーバーで とんでも だん8 まで', !over && jumped > 0, `${over} ${jumped}`);
  }
  // ずの はんてい（ならびの ながさと しるしの ばしょ だけ）
  const W = { P: 'oomoo', T: '' }, W2 = { P: 'omooob', T: '' }, W3 = { P: 'ooo', T: 'ttttt' };
  check('第60弾：ず ただしい ならびは とおる（もじれつ・はいれつ）', ordFigOk(W, { P: 'oomoo', T: '' }) && ordFigOk(W, { P: ['o', 'o', 'm', 'o', 'o'], T: [] }) && ordFigOk(W2, { P: 'omooob' }) && ordFigOk(W3, { P: 'ooo', T: 'ttttt' }));
  check('第60弾：ず ながさが ちがうと とおらない', !ordFigOk(W, { P: 'oomooo', T: '' }) && !ordFigOk(W, { P: 'oomo', T: '' }) && !ordFigOk(W, { P: '', T: '' }) && !ordFigOk(W, null) && !ordFigOk(W3, { P: 'ooo', T: 'tttt' }) && !ordFigOk(W3, { P: 'oooo', T: 'ttttt' }) && !ordFigOk(W3, { P: 'ooo', T: '' }));
  check('第60弾：ず しるしの ばしょが ちがうと とおらない', !ordFigOk(W, { P: 'omooo' }) && !ordFigOk(W, { P: 'ooooo' }) && !ordFigOk(W, { P: 'oombo' }) && !ordFigOk(W2, { P: 'oboooom'.slice(0, 6) }) && !ordFigOk(W2, { P: 'obooom' }) && !ordFigOk(W2, { P: 'omoobo' }) && !ordFigOk(W2, { P: 'omoooo' }));
  check('第60弾：ず 2かい まちがえた ときに ひかる ばしょ（しるし・しるしの ない ならびは さいご）', JSON.stringify(ordHint({ P: 'oomoob', T: '' })) === '{"P":[2,5],"T":[]}' && JSON.stringify(ordHint(W3)) === '{"P":[2],"T":[4]}', JSON.stringify(ordHint(W3)));
  check('第60弾：パレットは いる ものだけ（■ は つかわない）', ordPal({ P: 'oom', T: '' }).join() === 'o,m' && ordPal(W2).join() === 'o,m,b' && ordPal(W3).join() === 'o,t' && !Array.from({ length: 400 }, (_, i) => ordGen(1 + (i % 8))).some((g) => g.pal.includes('s')));
  // はじめから ひらいて いる（2026-12-16。ユーザーが きめた）：せいちょうツリーに ノードは ない。まえの セーブの lgate.ord は のこって いても がいは ない。かけざんは いままで どおり せいちょうで ひらく
  check('第60弾：なんばんめは はじめから ひらいて いる（まっさらな lgate でも ひらく・せいちょうツリーに ノードは ない・まえの セーブの lgate.ord が あっても おなじ）。かけざんは せいちょうの まま',
    learnUnitOpen({}, 'ord') && learnUnitOpen(undefined, 'ord') && learnUnitOpen({ ord: 1 }, 'ord') && learnUnitOpen({ ord: 0 }, 'ord') && !PB_TREE_LEARN.nodes.some((x) => x.unit === 'ord' || x.gate === 'ord')
    && !learnUnitOpen({}, 'mul') && !learnUnitOpen({ ord: 1 }, 'mul') && learnUnitOpen({ mul: 1 }, 'mul') && danCap('ord', {}) === DAN_MAX.ord && danCap('ord', { ord: 1 }) === DAN_MAX.ord);
}
console.log(fails ? `FAILED: ${fails} / ${n}` : `ALL OK（${n}）`);
process.exit(fails ? 1 : 0);
