// がくしゅう（合体版「さんすうオリパ」）の もんだいづくりの テスト：node tools/learntest.mjs
// たくさん つくって、きまり（docs/SANSU_ORIPA.md 2章 ＝ けいさんオリパと おなじ）を まもって いるか しらべる
import { newQ, genTri, promote, sfTier, mult, TRI_PATS, NUM_MAX, TRI_START, WORD_TRI_OK, THREE_DIGIT_COMBO, TM, SF_COMBO, UNITS, LEARN_GP, CLEAR_OK, LEARN_COIN } from '../js/data/learn.js';
import { PB, PB_TREE, PB_TREE_LEARN, learnUnitOpen, packsFor, ORIPA_NAME, TRIAL_LEGENDS, TRIAL, trialPick, trialPack, TRIAL_FROM, packOpen } from '../js/data/packbattle.js';
import { BY_ID } from '../js/data/cards.js';
import { colorsOf } from '../js/engine/game.js';
import { CARD_ART } from '../js/data/cardart.js';
// view.js（カードの 表示）を node で よむ ための かりの DOM
globalThis.document ??= { createElement: () => ({}), addEventListener() {}, documentElement: { dataset: {}, classList: { add() {}, remove() {}, contains: () => false } } };
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { fullCard } = await import('../js/ui/view.js');

let n = 0, fails = 0;
const check = (name, ok, got = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `（${got}）` : ''}`); };
const N = 20000, MODES = ['add', 'sub', 'mix', 'word'];
// 1つの たんげんを つづけて n もん（ぜんぶ せいかい した ことに する）。sf：スーパーフィーバー中、combo：れんぞくの 数（きめた まま）
function run(mode, n, { sf = false, combo = 0, okStep = 1 } = {}) {
  const st = { mode, qSeen: 0, okSeen: 0, combo, hell: sf, prev: null }, out = [];
  for (let i = 0; i < n; i++) { const q = newQ(st); out.push({ ...q, i, okBefore: st.okSeen }); st.okSeen += okStep; if (sf) st.hell = true; }
  return out;
}
const sessions = (mode, o) => Array.from({ length: N / 40 }, () => run(mode, 40, o)).flat(); // 40もんずつ 500回（たんげんに 入りなおす）

// ---- ふつうの とき：はんいの そと・マイナスが 出ない ----
for (const m of MODES) {
  const qs = sessions(m);
  const two = qs.filter((q) => !q.tri), tri = qs.filter((q) => q.tri);
  const inR = (x) => Number.isInteger(x) && x >= 0 && x <= NUM_MAX;
  check(`${m}：ふつうの とき（${qs.length}もん）はんいの そと（ティア）が 出ない`, qs.every((q) => !q.tier && q.op !== '×'));
  check(`${m}：2つの かず：数も こたえも 0〜18・マイナス なし・こたえが あって いる`, two.every((q) => inR(q.a) && inR(q.b) && inR(q.ans) && q.ans === (q.op === '+' ? q.a + q.b : q.a - q.b)), two.length);
  check(`${m}：2つの かず：たしざんは くりあがり（こたえ 11〜18）、ひきざんは くりさがり（11〜18 − ひとけた ＝ 2〜9）`, two.every((q) => (q.op === '+' ? q.a >= 2 && q.a <= 9 && q.b >= 2 && q.b <= 9 && q.ans >= 11 && q.ans <= 18 : q.a >= 11 && q.a <= 18 && q.b <= 9 && q.ans >= 2 && q.ans <= 9 && q.a % 10 < q.b)));
  check(`${m}：3つの かず：とちゅうも さいごも 0〜18・マイナス なし・左から じゅんに 計算した こたえ`, tri.length > 0 && tri.every((q) => { const mid = q.o1 === '+' ? q.a + q.b : q.a - q.b, ans = q.o2 === '+' ? mid + q.c : mid - q.c; return inR(mid) && inR(ans) && q.mid === mid && q.ans === ans && [q.a, q.b, q.c].every((x) => x >= 1 && x <= NUM_MAX); }), tri.length);
  check(`${m}：3つの かずの パターンは その たんげんの もの だけ（${TRI_PATS[m].join(' ')}）`, tri.every((q) => TRI_PATS[m].includes(q.o1 + q.o2)) && (TRI_PATS[m].length === 1 || new Set(tri.map((q) => q.o1 + q.o2)).size === 4));
  const rate = tri.length / qs.filter((q) => (m === 'word' ? q.okBefore >= WORD_TRI_OK : q.i >= TRI_START)).length;
  check(`${m}：3つの かずは じょうけんの あと 25% くらい`, rate > 0.21 && rate < 0.29, `${(rate * 100).toFixed(1)}%`);
  if (m === 'word') check('word：3つの かずは 5もん せいかい する まえには 出ない', tri.every((q) => q.okBefore >= WORD_TRI_OK) && qs.filter((q) => q.okBefore < WORD_TRI_OK).length >= N / 10 && qs.every((q) => q.open3 === (q.okBefore >= WORD_TRI_OK)));
  else check(`${m}：3つの かずは 4もんめより まえには 出ない`, tri.every((q) => q.i >= TRI_START) && qs.every((q) => q.open3 === (q.i >= TRI_START)));
  check(`${m}：同じ もんだいが つづかない（2つの かず）`, qs.every((q, k) => !k || q.tri || qs[k - 1].tri || qs[k - 1].i > q.i || !(q.a === qs[k - 1].a && q.b === qs[k - 1].b)));
}
{ // せいかい しない まま だと 文しょう題の 3つの かずは いつまでも 出ない
  const qs = Array.from({ length: 200 }, () => run('word', 30, { okStep: 0 })).flat();
  check('word：せいかいが 0 の ままなら、何もん 出しても 3つの かずは 出ない', qs.every((q) => !q.tri));
}
// ---- 文しょう題 ----
{
  const qs = sessions('word');
  check('文しょう題：だいじな ことば（[ ]）が 2つの かずは 1つ いじょう、3つの かずは ちょうど 2つ（前から 1つめ・2つめの 計算）', qs.every((q) => (q.tri ? q.kw.length === 2 && q.toks.filter((t) => t.k).map((t) => t.o).join('') === q.o1 + q.o2 : q.kw.length >= 1 && q.toks.filter((t) => t.k).every((t) => t.o === q.op))));
  check('文しょう題：文に 数が ぜんぶ 出る・かっこが のこらない・ラッキーも ある', qs.every((q) => { const t = q.toks.map((x) => (x.k || '') + x.t).join(' '); return !/[\[\]]/.test(t) && [q.a, q.b, ...(q.tri ? [q.c] : [])].every((x) => t.includes(String(x))); }) && qs.some((q) => q.lucky));
}
// ---- スーパーフィーバー ----
for (const m of ['add', 'sub', 'mix']) {
  const lo = run(m, N, { sf: true, combo: 5 }), mid = run(m, N, { sf: true, combo: 19 }), hi = run(m, N, { sf: true, combo: 20 });
  const tiers = (qs) => [1, 2, 3, 4].map((t) => qs.filter((q) => q.tier === t).length);
  check(`${m}：スーパーフィーバー中、3けた（ティア 3）は 20もん れんぞく より 少ないと 出ない（5・19 れんぞくで ${N}もんずつ）`, tiers(lo)[2] === 0 && tiers(mid)[2] === 0 && [...lo, ...mid].every((q) => q.a < 100 && q.b < 100 && q.ans < 100), `${tiers(lo)}／${tiers(mid)}`);
  check(`${m}：20もん れんぞく からは 3けたも 出る`, tiers(hi)[2] > 0 && tiers(hi).every((x) => x > 0), String(tiers(hi)));
  const r = hi.filter((q) => q.tier).length / N;
  check(`${m}：はんいの そとは 30% くらい`, r > 0.27 && r < 0.33, `${(r * 100).toFixed(1)}%`);
  const all = [...lo, ...mid, ...hi].filter((q) => q.tier);
  check(`${m}：はんいの そとの もんだいの 形（2けた＋1けた・2けた＋2けた・九九・3けた）・こたえ・ラッキーに ならない`, all.every((q) => !q.lucky && !q.zoro && !q.tri && (q.tier === 4 ? q.op === '×' && q.ans === q.a * q.b && q.a >= 2 && q.a <= 9 && q.b >= 2 && q.b <= 9
    : q.ans === (q.op === '+' ? q.a + q.b : q.a - q.b) && q.ans >= 0 && (q.tier === 1 ? q.a >= 10 && q.a <= 99 && q.b <= 9 && q.ans <= 99 : q.tier === 2 ? q.a >= 10 && q.a <= 99 && q.b >= 10 && q.b <= 99 && q.ans <= 99 : q.a >= 100 && q.a <= 999 && q.ans >= 100))));
  check(`${m}：スーパーフィーバー中の のこりは ふつうの もんだい（0〜18）`, [...lo, ...hi].filter((q) => !q.tier).every((q) => q.ans >= 0 && q.ans <= NUM_MAX && q.a <= NUM_MAX));
}
{
  const w = run('word', 4000, { sf: true, combo: 30 });
  check('word：スーパーフィーバー中でも 文しょう題に はんいの そとは 出ない', w.every((q) => !q.tier));
  const st = { mode: 'add', qSeen: 0, okSeen: 0, combo: 0, hell: true, prev: null }; const q = newQ(st);
  check('れんぞくが 5 より 少なく なったら（まちがえた・パスした）スーパーフィーバーは おわる', st.hell === false && !q.tier);
  check('3けたの ティアは sfTier でも 20 より 少ないと えらばれない', Array.from({ length: 5000 }, () => sfTier(19)).every((t) => t !== 3) && Array.from({ length: 5000 }, () => sfTier(20)).some((t) => t === 3));
}
// ---- コイン・ばいりつ ----
{
  const q = (o) => ({ lucky: false, tier: 0, ...o });
  check('ばいりつ：フィーバー 5れんぞくで 2ばい・10れんぞくで 3ばい（かさねない・いちばん 大きい もの だけ）', mult(q(), 4) === 1 && mult(q(), 5) === 2 && mult(q(), 9) === 2 && mult(q(), 10) === 3 && mult(q({ lucky: true }), 10) === 3 && mult(q({ lucky: true }), 5) === 3 && mult(q({ lucky: true }), 0) === 3);
  check('ばいりつ：はんいの そと 2けた＋1けた 4ばい・2けた＋2けた 6ばい・3けた 10ばい・九九 10ばい', mult(q({ tier: 1 }), 5) === 4 && mult(q({ tier: 2 }), 12) === 6 && mult(q({ tier: 3 }), 20) === 10 && mult(q({ tier: 4 }), 5) === 10 && TM.join() === '1,4,6,10,10');
  check('コイン：式の せいかい・文しょう題の 1ステップ ＝ 10。フィーバーは 5れんぞく から', LEARN_COIN === 10 && SF_COMBO === 5 && THREE_DIGIT_COMBO === 20);
  const zs = run('add', N); const z = zs.filter((x) => !x.tri && x.a === x.b);
  check('ゾロめ（7＋7 など）は かならず ラッキー（3ばい）。ラッキーは ぜんたいの 12% くらい ＋ ゾロめ', z.length > 0 && z.every((x) => x.zoro && x.lucky) && zs.filter((x) => x.lucky && !x.zoro).length / N > 0.09 && zs.filter((x) => x.lucky && !x.zoro).length / N < 0.15, `ゾロめ ${z.length}`);
}
// ---- たんげんと せいちょう ----
{
  check('たんげんは 4つ：たしざん・ひきざん・まぜまぜ・ぶんしょうもんだい', UNITS.map((u) => u.id).join() === 'add,sub,mix,word');
  check('はじめから えらべるのは たしざん・ひきざん。まぜまぜは 枝 1つめ（3）、ぶんしょうもんだいは 2つめ（5）', learnUnitOpen({}, 'add') && learnUnitOpen({}, 'sub') && !learnUnitOpen({}, 'mix') && !learnUnitOpen({}, 'word') && learnUnitOpen({ learn: 1 }, 'mix') && !learnUnitOpen({ learn: 1 }, 'word') && learnUnitOpen({ learn: 2 }, 'word') && PB_TREE_LEARN.nodes.map((x) => `${x.unit}${x.cost}`).join() === 'mix3,word5');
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
  // 番外編（FGO・スターレイル・ゼンゼロ・まほよ）の レジェンドは ぜんぶ イラスト つき（2だんめ 45まい・3だんめ 15まい）
  const exL = Object.values(BY_ID).filter((d) => d.rar === 'L' && /^(FG|SR|ZZ|MY)\d/.test(d.id)), exMiss = exL.filter((d) => !CARD_ART[d.id]).map((d) => d.id);
  check('イラストの 表：番外編の レジェンドは ぜんぶ イラスト つき', exMiss.length === 0 && exL.length === 72 && keys.length === 94, `番外編 ${exL.length}まい・表 ${keys.length}まい・たりない：${exMiss.join(' ') || 'なし'}`);
  const others = Object.values(BY_ID).filter((d) => !CARD_ART[d.id]), changed = others.filter((d) => { const h = fullCard(d); return /has-img|<img/.test(h) || !/<div class="fc-art">/.test(h); });
  check('イラストの ない カード（のこり ぜんぶ）は 今までどおり 色の マーク', changed.length === 0 && others.length > 100, `${others.length}まい・かわった：${changed.map((d) => d.id).join(' ') || 'なし'}`);
}
console.log(fails ? `FAILED: ${fails} / ${n}` : `ALL OK（${n}）`);
process.exit(fails ? 1 : 0);
