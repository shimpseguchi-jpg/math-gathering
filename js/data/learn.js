// がくしゅう（さんすうオリパ）：もんだいづくり。けいさんオリパ（app-maker の keisan/index.html、コミット bf7d3e5）の 出題エンジンを そのまま うつした もの
// きまりは かえない（docs/SANSU_ORIPA.md 2章）。画面は ui/learn.js。ここは 画面を さわらない（node で テストできる：tools/learntest.mjs）
//   ・ふつうの もんだい：2つの かず。たしざんは こたえ 11〜18（くりあがり）、ひきざんは 11〜18 − ひとけた ＝ 2〜9（くりさがり）
//   ・3つの かず（a＋b＋c・a＋b−c・a−b＋c・a−b−c）：とちゅうも さいごも 0〜18。25% で まざる。式は その たんげんの 4もんめ から、文しょう題は 5もん せいかい してから
//   ・2026-11-30：たしざん・ひきざん・まぜまぜ・かけざん は「だん」で 出す（DAN・danGen。docs/SANSU_ORIPA.md 13章）。ぶんしょうもんだい だけ まえの まま
//   ・スーパーフィーバー中 だけ、30% で はんいの そと（いまの だんの 2〜3だん 上。いちばん 上の だんまで）
export const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (a) => a[rnd(0, a.length - 1)];

export const UNITS = [
  { id: 'add', name: 'たしざん', sub: 'くりあがり から 3けた まで', mark: '＋' },
  { id: 'sub', name: 'ひきざん', sub: 'くりさがり から 3けた まで', mark: '−' },
  { id: 'chain', name: '3つ いじょうの けいさん', sub: '3つ・4つ・5つの かずを じゅんに', mark: '＋＋' }, // 第28弾
  { id: 'mix', name: 'まぜまぜ', sub: 'たしざんと ひきざん', mark: '＋−' },
  { id: 'word', name: 'ぶんしょうもんだい', sub: 'ことば → たす？ ひく？ → けいさん', mark: '文' },
  { id: 'mul', name: 'かけざん', sub: 'くく・2けた×1けた', mark: '×' },
  { id: 'hyaku', name: 'ひゃくます', sub: 'たての かずと よこの かずを けいさん', mark: '▦' }, // 第49弾：百ます計算
  { id: 'flash', name: 'フラッシュあんざん', sub: 'つぎつぎ 出る かずを ぜんぶ たす', mark: '∑' }, // 第50弾：そろばん式の フラッシュ暗算
  { id: 'nanpure', name: 'ナンプレ', sub: 'たて・よこ・ブロックで かずが かさならない ように', mark: '⊞' }, // 第51弾：ナンプレ（数独）
  { id: 'ord', name: 'なんばんめ', sub: 'まえから・うしろ・みんなで', mark: '順' }, // 第60弾：なんばんめ（O1〜O8。はじめから ひらいて いる。2026-12-16）
];
export const UNIT_NAME = Object.fromEntries(UNITS.map((u) => [u.id, u.name]));
// 第54弾：ひゃくますの かけざん けいれつ（K1〜K5）。UNITS には 入れない（メニュー・先生画面は「ひゃくます」の まま）。st.mode だけ 'hyakuK' で うごかす
export const HYK = 'hyakuK';
UNIT_NAME[HYK] = 'かけざん ひゃくます';
// 第55弾：ひゃくますの「れんぞくタイムアタック」（3ぷんで 5×5 を つぎつぎ）。これも UNITS には 入れない（先生画面は「ひゃくます」の まま）
export const HYT = 'hyakuT';
UNIT_NAME[HYT] = 'れんぞくタイムアタック';
// 第56弾：ひゃくますの「さかさま・あなうめ」（U1〜U5）。じくの かずを あてる。これも UNITS には 入れない
export const HYU = 'hyakuU';
UNIT_NAME[HYU] = 'さかさま・あなうめ';

export const SF_COMBO = 5; // なんもん れんぞくで「スーパーフィーバー はいる？」を きくか（フィーバーが はじまる 数と おなじ）
export const SF_RATE = 0.3; // スーパーフィーバー中に はんいの そとの もんだいが まざる わりあい
export const SF_JUMP = [2, 3]; // はんいの そとは いまの だんの 2〜3だん 上（いちばん 上の だんまで）
export const SF_MULT = { 2: 4, 3: 6 }; // はんいの そとの コインの ばいりつ（2だん 上：4ばい、3だん 上：6ばい）
export const NUM_MAX = 18; // ふつうの もんだいで あつかう 数の うわげん（とちゅうの こたえも さいごの こたえも 0〜18）
export const TRI_RATE = 0.25; // 3つの かずが まざる わりあい
export const TRI_START = 3; // 式：その たんげんで なんもん 出した あとから まざるか（4もんめ から）
export const TRI_PATS = { add: ['++'], sub: ['--'], mix: ['++', '+-', '-+', '--'], word: ['++', '+-', '-+', '--'] };
export const WORD_TRI_OK = 5; // 文しょう題：その たんげんで なんもん せいかい してから まざるか
export const LUCKY_RATE = 0.12; // ラッキーもんだい（コイン 3ばい）

export function genTri(pats) {
  for (;;) {
    const p = pick(pats), a = p.charAt(0) === '+' ? rnd(1, 9) : rnd(2, NUM_MAX), b = rnd(1, 9), c = rnd(1, 9);
    const mid = p.charAt(0) === '+' ? a + b : a - b, ans = p.charAt(1) === '+' ? mid + c : mid - c;
    if (mid < 0 || mid > NUM_MAX || ans < 0 || ans > NUM_MAX) continue; // とちゅうも さいごも マイナスに しない・うわげんを こえない
    return { a, b, c, o1: p.charAt(0), o2: p.charAt(1), mid, ans };
  }
}

// ---- 文しょう題 ----
export function cnt(n, u) {
  const d = n % 10, p = (d === 1 || d === 6 || d === 8 || d === 0);
  if (u === 'ひき') return n + (p ? 'ぴき' : d === 3 ? 'びき' : 'ひき');
  if (u === 'ほん') return n + (p ? 'ぽん' : d === 3 ? 'ぼん' : 'ほん');
  return n + u;
}
const NAN = { こ: 'なんこ', まい: 'なんまい', にん: 'なんにん', だい: 'なんだい', ひき: 'なんびき', ほん: 'なんぼん', えん: 'なんえん' };
// [ ] で かこんだ ことばが、たしざん・ひきざんを きめる「だいじな ことば」
const WP = { '+': [
  (a, b) => { const p = pick([['あかい りんご', 'あおい りんご', 'こ', 'あります'], ['しろい ねこ', 'くろい ねこ', 'ひき', 'います'], ['あかい いろがみ', 'あおい いろがみ', 'まい', 'あります'], ['あかい くるま', 'しろい くるま', 'だい', 'あります'], ['ながい えんぴつ', 'みじかい えんぴつ', 'ほん', 'あります']]), u = p[2];
    return [`${p[0]}が ${cnt(a, u)} ${p[3]}。 ${p[1]}が ${cnt(b, u)} ${p[3]}。 [あわせて] ${NAN[u]} ${p[3]}か。`, u]; },
  (a, b) => { const p = pick([['こうえんで こどもが', 'にん', 'あそんで います'], ['いけに かめが', 'ひき', 'います'], ['ひろばに ねこが', 'ひき', 'います']]), u = p[1];
    return [`${p[0]} ${cnt(a, u)} ${p[2]}。 そこへ ${cnt(b, u)} きました。 [みんなで] ${NAN[u]}に なりましたか。`, u]; },
  (a, b) => { const p = pick([['シール', 'まい'], ['カード', 'まい'], ['あめ', 'こ'], ['どんぐり', 'こ']]), u = p[1];
    return [`${p[0]}を ${cnt(a, u)} もって います。 ${cnt(b, u)} [もらうと] [ぜんぶで] ${NAN[u]}に なりますか。`, u]; },
  (a, b) => { const p = pick([['いけに かえるが', 'ひき', 'います'], ['ちゅうしゃじょうに くるまが', 'だい', 'とまって います'], ['すいそうに きんぎょが', 'ひき', 'います']]), u = p[1];
    return [`${p[0]} ${cnt(a, u)} ${p[2]}。 ${cnt(b, u)} [ふえると] ${NAN[u]}に なりますか。`, u]; },
], '-': [
  (a, b) => { const p = pick([['あめ', 'こ', 'たべました'], ['クッキー', 'まい', 'たべました'], ['いろがみ', 'まい', 'つかいました'], ['えんぴつ', 'ほん', 'おとうとに あげました'], ['ふうせん', 'こ', 'とんで いきました']]), u = p[1];
    return [`${p[0]}が ${cnt(a, u)} あります。 ${cnt(b, u)} ${p[2]}。 [のこりは] ${NAN[u]}ですか。`, u]; },
  (a, b) => { const p = pick([['こうえんで こどもが', 'にん', 'あそんで います', 'かえりました'], ['くるまが', 'だい', 'とまって います', 'でて いきました'], ['きの うえに さるが', 'ひき', 'います', 'おりて いきました']]), u = p[1];
    return [`${p[0]} ${cnt(a, u)} ${p[2]}。 ${cnt(b, u)} ${p[3]}。 [のこりは] ${NAN[u]}ですか。`, u]; },
  (a, b) => { const p = pick([['あかい いろがみ', 'あおい いろがみ', 'まい', 'あります'], ['りんご', 'みかん', 'こ', 'あります'], ['いぬ', 'ねこ', 'ひき', 'います']]), u = p[2], f = rnd(0, 1);
    return [`${p[f]}が ${cnt(f ? b : a, u)}、 ${p[1 - f]}が ${cnt(f ? a : b, u)} ${p[3]}。 かずの [ちがいは] ${NAN[u]}ですか。`, u]; },
  (a, b) => { const p = pick([['おとこのこ', 'おんなのこ', 'にん', 'います'], ['あかい はな', 'しろい はな', 'ほん', 'あります'], ['おおきい さかな', 'ちいさい さかな', 'ひき', 'います']]), u = p[2], f = rnd(0, 1);
    return [`${p[f]}が ${cnt(f ? b : a, u)}、 ${p[1 - f]}が ${cnt(f ? a : b, u)} ${p[3]}。 どちらが ${NAN[u]} [おおい]ですか。`, u]; },
] };
// 3つの かずの 文しょう題。[ ] は「たす／ひく」を きめる ことばで、まえから じゅんに 1つめ・2つめの けいさんに あたる
const WP3 = { '++': [
  (a, b, c) => [`こうえんに こどもが ${cnt(a, 'にん')} います。 ${cnt(b, 'にん')} [きました]。 また ${cnt(c, 'にん')} [きました]。 みんなで なんにんに なりましたか。`, 'にん'],
  (a, b, c) => { const p = pick([['シール', 'まい'], ['どんぐり', 'こ'], ['カード', 'まい'], ['あめ', 'こ']]), u = p[1];
    return [`${p[0]}を ${cnt(a, u)} もって います。 ${cnt(b, u)} [もらいました]。 さらに ${cnt(c, u)} [もらいました]。 ぜんぶで ${NAN[u]}に なりましたか。`, u]; },
  // 第45弾：ぜんぶ たす 型
  (a, b, c) => [`あめが ${cnt(a, 'こ')}、 ガムが ${cnt(b, 'こ')}、 チョコが ${cnt(c, 'こ')} あります。 おかしは [ぜんぶで] なんこですか。`, 'こ'],
  (a, b, c) => [`こうえんに はとが ${cnt(a, 'わ')}、 すずめが ${cnt(b, 'わ')}、 からすが ${cnt(c, 'わ')} います。 とりは [ぜんぶで] なんわですか。`, 'わ'],
  (a, b, c) => [`あかい いろがみが ${cnt(a, 'まい')}、 あおい いろがみが ${cnt(b, 'まい')}、 きいろい いろがみが ${cnt(c, 'まい')} あります。 [ぜんぶで] なんまいですか。`, 'まい'],
], '+-': [
  (a, b, c) => { const p = pick([['シール', 'まい', 'つかいました'], ['あめ', 'こ', 'たべました'], ['いろがみ', 'まい', 'つかいました'], ['どんぐり', 'こ', 'あげました']]), u = p[1];
    return [`${p[0]}を ${cnt(a, u)} もって います。 ${cnt(b, u)} [もらいました]。 その あと ${cnt(c, u)} [${p[2]}]。 のこりは ${NAN[u]}ですか。`, u]; },
  (a, b, c) => [`バスに ${cnt(a, 'にん')} のって います。 ${cnt(b, 'にん')} [のりました]。 つぎに ${cnt(c, 'にん')} [おりました]。 バスには なんにん いますか。`, 'にん'],
], '-+': [
  (a, b, c) => { const p = pick([['シール', 'まい', 'つかいました'], ['あめ', 'こ', 'たべました'], ['いろがみ', 'まい', 'つかいました'], ['クッキー', 'まい', 'たべました']]), u = p[1];
    return [`${p[0]}が ${cnt(a, u)} あります。 ${cnt(b, u)} [${p[2]}]。 その あと ${cnt(c, u)} [もらいました]。 ${NAN[u]}に なりましたか。`, u]; },
  (a, b, c) => [`バスに ${cnt(a, 'にん')} のって います。 ${cnt(b, 'にん')} [おりました]。 つぎに ${cnt(c, 'にん')} [のりました]。 バスには なんにん いますか。`, 'にん'],
  // 第45弾：ふえたり へったり（−＋）
  (a, b, c) => [`バスに ${cnt(a, 'にん')} のって います。 ${cnt(b, 'にん')} [おりて]、 ${cnt(c, 'にん')} [のってきました]。 いま なんにんですか。`, 'にん'],
  (a, b, c) => [`あめを ${cnt(a, 'こ')} かいました。 ${cnt(b, 'こ')} [たべて]、 また ${cnt(c, 'こ')} [かいました]。 いま なんこですか。`, 'こ'],
  (a, b, c) => [`シールを ${cnt(a, 'まい')} もって います。 ${cnt(b, 'まい')} [あげて]、 ${cnt(c, 'まい')} [もらいました]。 いま なんまいですか。`, 'まい'],
], '--': [
  (a, b, c) => { const p = pick([['あめ', 'こ', 'たべました'], ['クッキー', 'まい', 'たべました'], ['いろがみ', 'まい', 'つかいました']]), u = p[1];
    return [`${p[0]}が ${cnt(a, u)} あります。 ${cnt(b, u)} [${p[2]}]。 さらに ${cnt(c, u)} [${p[2]}]。 のこりは ${NAN[u]}ですか。`, u]; },
  (a, b, c) => { const p = pick([['どんぐり', 'こ'], ['シール', 'まい'], ['カード', 'まい']]), u = p[1];
    return [`${p[0]}を ${cnt(a, u)} もって います。 おとうとに ${cnt(b, u)} [あげました]。 さらに いもうとに ${cnt(c, u)} [あげました]。 のこりは ${NAN[u]}ですか。`, u]; },
  (a, b, c) => [`バスに ${cnt(a, 'にん')} のって います。 ${cnt(b, 'にん')} [おりました]。 また ${cnt(c, 'にん')} [おりました]。 バスには なんにん いますか。`, 'にん'],
  // 第45弾：へって へる（−−）
  (a, b, c) => [`クッキーが ${cnt(a, 'まい')} ありました。 ${cnt(b, 'まい')} [たべて]、 ${cnt(c, 'まい')} [あげました]。 [のこりは] なんまいですか。`, 'まい'],
  (a, b, c) => [`どんぐりを ${cnt(a, 'こ')} ひろいました。 ${cnt(b, 'こ')} [なくして]、 ${cnt(c, 'こ')} [あげました]。 [のこりは] なんこですか。`, 'こ'],
] };

// つぎの もんだいを つくる。st：{ mode, qSeen：その たんげんで 出した 数, okSeen：せいかいした 数, combo：れんぞく せいかい, hell：スーパーフィーバー中, prev：まえの もんだい }
// st.qSeen を 1 ふやし、st.hell を なおす（れんぞくが 5 より 少なければ ふつうに もどる）。もどり値の open3：3つの かずが まざる じょうけんを みたして いたか
export function newQ(st) {
  if (DAN[st.mode]) return danQ(st); // だんの ある たんげん
  const m = st.mode, prev = st.prev || {};
  let op = m === 'add' ? '+' : m === 'sub' ? '-' : pick(['+', '-']), a, b;
  do {
    if (op === '+') { a = rnd(2, 9); b = rnd(Math.max(2, 11 - a), 9); } // こたえ 11〜18
    else { a = rnd(11, 18); b = rnd(a - 9, 9); } // こたえ 2〜9
  } while (a === prev.a && b === prev.b);
  const Q = { mode: m, a, b, op, ans: op === '+' ? a + b : a - b, input: '', miss: 0, done: false, word: m === 'word' };
  Q.zoro = !Q.word && op === '+' && a === b; // ゾロめ（7＋7 など）なら ボーナス
  Q.lucky = Q.zoro || Math.random() < LUCKY_RATE;
  Q.pt = 0; Q.tier = 0;
  if (st.hell && st.combo < SF_COMBO) st.hell = false; // まちがえた・パスした あとは ふつうに もどる
  const seen = st.qSeen++, open3 = Q.word ? st.okSeen >= WORD_TRI_OK : seen >= TRI_START;
  Q.open3 = open3;
  if (!Q.tier && open3 && Math.random() < TRI_RATE) {
    const g = genTri(TRI_PATS[m]);
    Q.tri = true; Q.a = g.a; Q.b = g.b; Q.c = g.c; Q.o1 = g.o1; Q.o2 = g.o2; Q.mid = g.mid; Q.ans = g.ans; Q.op = op = g.o1; Q.zoro = false;
    Q.lucky = Math.random() < LUCKY_RATE;
  }
  if (Q.word) {
    const w = Q.tri ? pick(WP3[Q.o1 + Q.o2])(Q.a, Q.b, Q.c) : pick(WP[op])(a, b);
    Q.u = w[1]; Q.step = 0; Q.bad = 0; Q.kw = []; Q.opi = 0;
    Q.toks = w[0].split(' ').map((t) => {
      const k = /^\[(.+?)\](.*)$/.exec(t);
      if (k) { Q.kw.push(k[1]); return { k: k[1], t: k[2], ki: Q.kw.length - 1, o: Q.tri ? (Q.kw.length === 1 ? Q.o1 : Q.o2) : op }; } // ki：なんばんめの ことばか。o：その ことばが しめす けいさん
      return { t };
    });
  }
  st.prev = Q;
  return Q;
}
// コインの ばいりつ：ラッキー・ゾロめ 3ばい／フィーバー（5れんぞく 2ばい・10れんぞく 3ばい）／はんいの そと。かさねず、いちばん 大きい もの だけ
export const mult = (Q, combo) => Math.max(Q.lucky ? 3 : 1, combo >= 10 ? 3 : combo >= 5 ? 2 : 1, Q.tier ? SF_MULT[Q.jump] || 4 : 1);
// 第57弾：ミニイベント（先生が つくる「○日〜○日、○○を とくと コイン ○ばい」。docs/SANSU_ORIPA.md 57章）
//   rows：[{ id, u: たんげん, s: はじまり, e: おわり（YYYY-MM-DD。日本時間）, n: ばいりつ }]・today：サーバーで きめた きょう（YYYY-MM-DD）
//   ひゃくますの けいれつ（かけざん・タイムアタック・さかさま）は「ひゃくます」の イベント。かさなった ときは いちばん 大きい ばいりつ だけ（かけあわせない）
//   コインに かける じゅん：きほんの コイン × ばいりつ（フィーバー など）× イベント
export const EV_MUL = [2, 3, 5, 10];
export const evUnit = (mode) => (mode === HYK || mode === HYT || mode === HYU ? 'hyaku' : mode);
export const evDay = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の 日づけ
export const evLive = (x, today) => !!(x && today && x.s <= today && today <= x.e && EV_MUL.includes(x.n));
export const evBest = (rows, unit, today) => (rows || []).filter((x) => x.u === unit && evLive(x, today)).reduce((b, x) => (!b || x.n > b.n || (x.n === b.n && x.e > b.e) ? x : b), null);
export const evCoin = (g, ev) => g * (ev ? ev.n : 1);
export const LEARN_COIN = 10; // 文しょう題の ①②の ステップ（いつも 10）・だんの ない もんだいの きほん
// だんべつの コイン（2026-11-30）：1もんの きほんの コイン ＝ 10 ＋（だん − 1）× 5。「もんだいの だん」＝ その もんだいが 出た だん（はんいの そとは 上の だん）
export const danCoin = (dan) => 10 + (Math.max(1, dan || 1) - 1) * 5;
// せいかいで もらえる コイン（式の もんだい・ぶんしょうもんだいの ③）：きほんの コイン × ばいりつ（いちばん 大きい もの だけ）
export const qCoin = (Q, combo) => (Q.dan ? danCoin(Q.dan) : LEARN_COIN) * mult(Q, combo);
// がくしゅうの せいちょうポイント（それぞれ 1回 だけ）
export const LEARN_GP = { clear: 3, tri: 2, sf: 2, s20: 3 };
export const CLEAR_OK = 10; // たんげんの 初クリア：その たんげんで あわせて 10もん せいかい
export const opCh = (o) => (o === '+' ? '＋' : o === '-' ? '−' : '×');

// ==== だん（2026-11-30。docs/SANSU_ORIPA.md 13章）====
// たしざん A1〜A10・ひきざん S1〜S10・まぜまぜ Z1〜Z10・かけざん M1〜M5。だんは たんげんごとに セーブ（learn.units[たんげん].dan）
// もんだいの かたち：terms（かず）・ops（きごう。ops[i] は terms[i] と terms[i+1] の あいだ）・blank（□の ばしょ。-1 なら こたえが □）・r（式の こたえ）
// ・ふつうの 形と あなうめ（□）を まぜる（あなうめ だけの だん：A9・S9・Z9・M4。かけざんの あなうめは M4 だけ。Z10 も あなうめ なし）
// ・とちゅうも さいごも マイナスに ならない。くりあがり なしの 1けた＋1けた・くりさがり なしの 1けた−1けた（3＋4・9−5）は 出さない
export const DAN = {
  add: [
    ['1けた＋1けた（くりあがり）', '8＋5'], ['なんじゅう＋なんじゅう・なんじゅう＋1けた', '20＋50'], ['2けた＋1けた（くりあがり なし）', '23＋4'],
    ['2けた＋1けた（くりあがり）', '28＋5'], ['2けた＋2けた（くりあがり なし）', '32＋25'], ['2けた＋2けた（くりあがり 1かい）', '38＋24'],
    ['2けた＋2けた（くりあがり 2かい）', '67＋58'], ['3けたの たしざん', '245＋132'], ['100を つくる・あなうめ', '64＋□＝100'], ['おなじ かずを くりかえし たす', '5＋5＋5'],
  ],
  sub: [
    ['11〜18 − 1けた（くりさがり）', '13−8'], ['なんじゅう − なんじゅう・なんじゅう − 1けた', '70−40'], ['2けた − 1けた（くりさがり なし）', '27−5'],
    ['2けた − 1けた（くりさがり）', '32−8'], ['2けた − 2けた（くりさがり なし）', '58−24'], ['2けた − 2けた（くりさがり 1かい）', '52−28'],
    ['2けた − 2けた・100 − 2けた', '100−64'], ['3けたの ひきざん', '245−132'], ['あなうめ', '□−46＝58'], ['3けた（くりさがり なんかいも）', '502−268'],
  ],
  mix: [
    ['1けた 3つ（たしざん・くりあがり）', '4＋5＋3'], ['1けた 3つ（たす と ひく）', '8−3＋4'], ['なんじゅう 3つ', '90−40＋20'],
    ['2けた と 1けた 2つ（くりあがり なし）', '23＋4＋2'], ['2けた と 1けた 2つ（くりあがり・くりさがり）', '28＋5＋4'], ['2けた 2つ と 1けた', '58−24＋7'],
    ['100 が でて くる', '100−30−25'], ['3けたが まざる', '245−132＋18'], ['あなうめ', '□＋24＋18＝70'], ['かけざん まじり', '3×4＋5'],
  ],
  word: [
    ['あわせて・ふえると・のこりは', 'あわせて なんこ'], ['ちがいは・どちらが おおい', 'ちがいは なんこ'], ['1・2だんの かたち（大きい かず）', '30＋6・28＋5'],
    ['ぜんぶ − そのうち', 'ぜんぶで 14こ そのうち 6こ'], ['なんこか ふえた・へった', '9こ → 16こ'], ['1〜5だんの かたち（2けた どうし）', '38＋24'],
    ['はじめは なんこ？', 'なんこか → 13こ'], ['3つの かず', '5＋4−3'], ['かけざん・おかいもの', '3こずつ 4さら'], ['いろいろ（つかわない かずも ある）', 'まとめ'],
  ],
  // 第28弾：3つ いじょうの けいさん（T1〜T10）
  chain: [
    ['10だいの かずから 3つ（くりあがり・くりさがり なし）', '13＋6−4'], ['1けた 3つ（くりあがり）・くりさがり 1かい', '8＋5＋3・14−6−2'], ['1けた 3つ（たす と ひく）', '9−4＋3'],
    ['1けた 4つ（たしざん）', '3＋4＋2＋5'], ['1けた 4つ（たす と ひく）', '8−3＋6−2'], ['なんじゅう 3つ・なんじゅう と 1けた', '20＋30＋40・20＋5＋30'],
    ['2けた と 1けた 2つ（くりあがり・くりさがり）', '24＋5＋3・36−8＋4'], ['1けた 5つ（たす と ひく）', '7＋5−3＋4−6'], ['2けた 2つ と 1けた', '24＋35＋6・58−24＋7'],
    ['100・3けたが まざる・まとめ', '100−30−25・□＋24＋18＝70'],
  ],
  mul: [['2・5・3の だん', '5×4'], ['4・6・7の だん', '6×7'], ['8・9の だん と ぜんぶの だん', '8×6'], ['あなうめ', '□×4＝24'], ['2けた × 1けた', '12×3']],
  // 第49弾：ひゃくます（H1〜H10）。かたちと かずの はんいは HY_DAN
  hyaku: [
    ['5×5 たしざん（1〜5・こたえ 10まで）', '3＋4'], ['5×5 たしざん（くりあがり）', '8＋5'], ['7×7 たしざん', '6＋9'], ['10×10 たしざん', '0〜9 ＋ 0〜9'],
    ['10×10 たしざん（10〜19 の じく・こたえ 30まで）', '14＋8'], ['5×5 ひきざん', '9−4'], ['7×7 ひきざん（くりさがり）', '13−8'], ['10×10 ひきざん', '17−9'],
    ['10×10 たしざん（2けたの じく・こたえ 50まで）', '36＋8'], ['10×10 ひきざん（2けた − 1けた・くりさがり）', '52−7'],
  ],
  // 第54弾：ひゃくますの かけざん（K1〜K5）。かたちは HY_KDAN。かけざんの たんげんが ひらいて いる ときだけ えらべる
  hyakuK: [
    ['5×5 かけざん（1〜5・こたえ 25まで）', '3×4'], ['7×7 かけざん（1〜7・こたえ 49まで）', '6×7'], ['9×9 かけざん（1〜9 じゅんばん・くくの ひょう）', '8×9'],
    ['9×9 かけざん（1〜9 ばらばら）', '7×6'], ['10×10 かけざん（0〜9 ばらばら・×0 も）', '0×8'],
  ],
  // 第56弾：ひゃくますの さかさま・あなうめ（U1〜U5）。かたちは HY_UDAN。はじめから えらべる
  hyakuU: [
    ['5×5 たしざん さかさま（左の じくを あてる）', '□＋4＝11'], ['7×7 たしざん さかさま', '□＋6＝13'], ['5×5 たしざん あなうめ（かくれた じく 2つ）', '□＋5＝12'],
    ['7×7 ひきざん さかさま（左の じく 10〜18）', '□−7＝8'], ['10×10 たしざん さかさま（0〜9）', '□＋0＝7'],
  ],
  // 第50弾：フラッシュあんざん（F1〜F10）。かずの こすう・はんい・ひょうじの かんかくは FL_DAN
  flash: [
    ['3こ・1〜5・0.9びょう', '3＋5＋2'], ['3こ・1〜9・0.8びょう', '7＋4＋9'], ['4こ・1〜5・0.7びょう', '4こ'], ['4こ・1〜9・0.7びょう', '4こ'], ['5こ・1〜9・0.6びょう', '5こ'],
    ['5こ・1〜9・0.5びょう', '5こ（はやい）'], ['6こ・1〜9・0.5びょう', '6こ'], ['6こ・1〜9・0.4びょう', '6こ（はやい）'], ['5こ・1〜19 まじり・0.4びょう', '5こ（2けたも）'], ['6こ・1〜19 まじり・0.3びょう', '6こ（2けたも）'],
  ],
  // 第51弾：ナンプレ（P1〜P10）。かたち・あきマスの かずは NP_DAN
  nanpure: [
    ['4×4・あき 4マス', '1〜4'], ['4×4・あき 6マス', '1〜4'], ['4×4・あき 8マス', '1〜4'], ['4×4・あき 10マス', '1〜4'], ['4×4・あき 11マス', '1〜4'],
    ['6×6・あき 8マス', '1〜6'], ['6×6・あき 12マス', '1〜6'], ['6×6・あき 16マス', '1〜6'], ['6×6・あき 20マス', '1〜6'], ['6×6・あき 24マス', '1〜6'],
  ],
  // 第60弾：なんばんめ（O1〜O8）。かたちは OD_DAN・ordGen
  ord: [
    ['まえに なんにん ⇔ なんばんめ', 'まえに 4にん → 5ばんめ'], ['ぜんぶの かずと なんばんめ', '3ばんめ・うしろに 4にん → 7にん'], ['ものと ひと（いすと こども）', 'いす 8・すわる 5 → あき 3'],
    ['うしろから なんばんめ', '10にん・うしろから 3ばんめ → まえから 8ばんめ'], ['まえからと うしろから（おなじ ひと）', 'まえから 4・うしろから 6 → 9にん'], ['ふたりの あいだ', '3ばんめと 8ばんめの あいだ → 4にん'],
    ['りょうはしと あいだ', 'まえから 3・あいだ 4・うしろから 2 → 9にん'], ['ならびが かわる', 'まえの 2にんが はなれる → 5ばんめ'],
  ],
};
export const DAN_MAX = Object.fromEntries(Object.entries(DAN).map(([k, v]) => [k, v.length]));
export const DAN_KEY = { add: 'A', sub: 'S', chain: 'T', mix: 'Z', mul: 'M', word: 'B', hyaku: 'H', flash: 'F', nanpure: 'P', hyakuK: 'K', hyakuU: 'U', ord: 'O' };
// 2026-12-01（第22弾）：せいちょうで ひらく さかいめ。1年生を 大きく こえる ところ（本格的な 2けたの くりあがり・くりさがり）から 先は、
// せいちょう（TCGモードの「がくしゅう」の 枝）で ひらくまで すすめない。ここに かいた だん までは 成績で じどうに 上がり下がり（だんを えらぶ でも ここまで）。
// かけざんは たんげんごと（さかいめ なし）
export const DAN_GATE = { add: 3, sub: 3, chain: 6, mix: 4, word: 5 }; // chain（第28弾）：T7〜T10 は せいちょうで ひらく
// いま すすめる いちばん 上の だん。lgate：ひらいた さかいめ（セーブの lgate）
export const danCap = (unit, lgate = {}) => (DAN_GATE[unit] && !lgate[unit] ? DAN_GATE[unit] : DAN_MAX[unit]);
export const BLANK_RATE = 0.3; // あなうめの わりあい（あなうめ だけの だん いがい）
export const DAN_UP = 5; // その だんで 5もん れんぞく せいかい → 1だん アップ
export const DAN_DOWN = 3; // 3もん れんぞく まちがい → 1だん ダウン（1だんより 下には ならない）
const ONLY_BLANK = { add: [9], sub: [9], mix: [9], mul: [4] }, NO_BLANK = { mul: [1, 2, 3, 5], mix: [10], word: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
// くりあがり・くりさがりの かず
export const carries = (a, b) => { let c = 0, k = 0; while (a || b || k) { const x = (a % 10) + (b % 10) + k; k = x >= 10 ? 1 : 0; c += k; a = Math.floor(a / 10); b = Math.floor(b / 10); if (!a && !b) break; } return c; };
export const borrows = (a, b) => { let c = 0, k = 0; while (a || b) { const x = (a % 10) - (b % 10) - k; k = x < 0 ? 1 : 0; c += k; a = Math.floor(a / 10); b = Math.floor(b / 10); } return c; };
const step = (x, o, y) => (o === '+' ? x + y : o === '-' ? x - y : x * y);
// 式の けいさん：× を さきに（Z10 は × が いつも 1つめ なので 左から じゅんで おなじ）。mids：とちゅうの こたえ
export function evalTerms(terms, ops) {
  let v = terms[0]; const mids = [];
  for (let i = 0; i < ops.length; i++) { v = step(v, ops[i], terms[i + 1]); mids.push(v); }
  return { r: v, mids };
}
const T = (terms, ops) => ({ terms, ops });
const tens = (lo, hi) => 10 * rnd(lo, hi);
const ones1 = (n) => n % 10 >= 1; // 一の位が 0 では ない
// 1つの だんの もんだい（□の まえ）。どれも くりかえして じょうけんに あう ものを えらぶ
const GEN = {
  add: [
    () => { let a, b; do { a = rnd(2, 9); b = rnd(2, 9); } while (a + b < 11); return T([a, b], ['+']); },
    () => { if (rnd(0, 1)) { const k = rnd(1, 8); return T([10 * k, tens(1, 9 - k)], ['+']); } return T([tens(1, 9), rnd(1, 9)], ['+']); },
    () => { const a = rnd(1, 9) * 10 + rnd(1, 8); return T([a, rnd(1, 9 - (a % 10))], ['+']); },
    () => { let a, b; do { a = rnd(11, 94); b = rnd(2, 9); } while (!ones1(a) || (a % 10) + b < 10 || a + b > 99); return T([a, b], ['+']); },
    () => { let a, b; do { a = rnd(11, 88); b = rnd(11, 88); } while (!ones1(a) || !ones1(b) || carries(a, b) || a + b > 99); return T([a, b], ['+']); },
    () => { let a, b; do { a = rnd(11, 89); b = rnd(11, 89); } while (!ones1(a) || !ones1(b) || carries(a, b) !== 1 || a + b > 99); return T([a, b], ['+']); },
    () => { let a, b; do { a = rnd(12, 99); b = rnd(12, 99); } while (!ones1(a) || !ones1(b) || carries(a, b) !== 2); return T([a, b], ['+']); },
    () => { let a, b; do { a = rnd(101, 899); b = rnd(0, 1) ? rnd(11, 99) : rnd(101, 899); } while (carries(a, b) > 1 || a + b > 999 || !ones1(b)); return T([a, b], ['+']); },
    () => { let a, b; if (rnd(0, 1)) { do { a = rnd(11, 89); } while (!ones1(a)); return T([a, 100 - a], ['+']); } do { a = rnd(51, 99); b = rnd(11, 99); } while (!ones1(a) || !ones1(b) || a + b <= 100 || a + b > 199); return T([a, b], ['+']); },
    () => { const n = rnd(3, 4), k = rnd(n === 3 ? 4 : 3, 9); return T(Array(n).fill(k), Array(n - 1).fill('+')); },
  ],
  sub: [
    () => { const a = rnd(11, 18); return T([a, rnd(Math.max(2, a - 9), 9)], ['-']); },
    () => { if (rnd(0, 1)) { const k = rnd(2, 9); return T([10 * k, tens(1, k - 1)], ['-']); } return T([tens(2, 9), rnd(1, 9)], ['-']); },
    () => { const a = rnd(1, 9) * 10 + rnd(1, 9); return T([a, rnd(1, a % 10)], ['-']); },
    () => { let a, b; do { a = rnd(21, 98); b = rnd(2, 9); } while (!ones1(a) || (a % 10) >= b || a - b < 10); return T([a, b], ['-']); },
    () => { let a, b; do { a = rnd(22, 99); b = rnd(11, a - 2); } while (!ones1(b) || borrows(a, b)); return T([a, b], ['-']); },
    () => { let a, b; do { a = rnd(21, 99); b = rnd(11, a - 2); } while (!ones1(a) || !ones1(b) || borrows(a, b) !== 1); return T([a, b], ['-']); },
    () => { let a, b; if (rnd(0, 1)) { do { b = rnd(0, 2) ? rnd(11, 99) : rnd(2, 9); } while (!ones1(b)); return T([100, b], ['-']); } do { a = rnd(51, 99); b = rnd(25, a - 3); } while (!ones1(a) || !ones1(b) || borrows(a, b) !== 1); return T([a, b], ['-']); },
    () => { let a, b; do { a = rnd(101, 999); b = rnd(0, 1) ? rnd(11, 99) : rnd(101, a - 1); } while (a - b < 1 || borrows(a, b) > 1 || !ones1(b)); return T([a, b], ['-']); },
    () => { let a, b; if (rnd(0, 1)) { do { a = rnd(101, 180); b = rnd(21, 89); } while (a - b < 11 || a - b > 99 || !borrows(a, b) || !ones1(b)); } else { do { a = rnd(31, 99); b = rnd(11, a - 10); } while (borrows(a, b) !== 1 || !ones1(b)); } return T([a, b], ['-']); },
    () => { let a, b; do { a = rnd(200, 999); b = rnd(0, 2) ? rnd(101, a - 1) : rnd(21, 99); } while (a - b < 1 || borrows(a, b) < 2); return T([a, b], ['-']); },
  ],
  mix: [
    () => { let t; do { t = [rnd(2, 9), rnd(2, 9), rnd(2, 9)]; } while (t[0] + t[1] + t[2] < 11); return T(t, ['+', '+']); },
    () => tri(() => [rnd(2, 9), rnd(2, 9), rnd(2, 9)], () => (rnd(0, 1) ? ['+', '-'] : ['-', '+']), (mids) => mids.every((x) => x >= 0)),
    () => tri(() => [tens(1, 9), tens(1, 9), tens(1, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids) => mids.every((x) => x >= 0 && x <= 100)),
    () => tri(() => [rnd(1, 9) * 10 + rnd(1, 8), rnd(1, 9), rnd(1, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids, t, o) => noCross(t, o) && mids.every((x) => x >= 10 && x <= 99)),
    () => tri(() => [rnd(1, 9) * 10 + rnd(1, 9), rnd(2, 9), rnd(2, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids, t, o) => !noCross(t, o) && mids.every((x) => x >= 10 && x <= 99)),
    () => tri(() => [rnd(11, 99), rnd(11, 99), rnd(1, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids, t) => ones1(t[0]) && ones1(t[1]) && mids.every((x) => x >= 1 && x <= 99)),
    () => pick([
      () => tri(() => [100, rnd(11, 60), rnd(11, 60)], () => ['-', '-'], (mids, t) => ones1(t[2]) && mids[1] >= 1),
      () => tri(() => [rnd(11, 60), rnd(11, 60), 0], () => ['+', '+'], (mids, t) => { t[2] = 100 - mids[0]; return ones1(t[0]) && ones1(t[1]) && t[2] >= 11; }),
      () => tri(() => [100, rnd(11, 99), rnd(1, 9)], () => ['-', '+'], (mids, t) => ones1(t[1])),
    ])(),
    () => tri(() => [rnd(100, 399), rnd(0, 1) ? rnd(11, 99) : rnd(100, 199), rnd(11, 60)], () => [pick(['+', '-']), pick(['+', '-'])], (mids) => mids.every((x) => x >= 1 && x <= 999)),
    () => tri(() => [rnd(11, 60), rnd(11, 60), rnd(1, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids, t) => ones1(t[0]) && ones1(t[1]) && mids.every((x) => x >= 1 && x <= 99)),
    () => (rnd(0, 2) ? tri(() => [rnd(2, 9), rnd(2, 9), rnd(1, 30)], () => ['×', pick(['+', '-'])], (mids) => mids[1] >= 1)
      : tri(() => [rnd(11, 25), rnd(2, 3), rnd(1, 20)], () => ['×', pick(['+', '-'])], (mids) => mids[1] >= 1)),
  ],
  // 第28弾：3つ いじょうの けいさん。どの だんも とちゅうの こたえは 0より 下に ならない（multi が たしかめる）
  chain: [
    // T1：10だい（11〜19）から 1けた 2つ を たす・ひく。どの ステップも くりあがり・くりさがり なし（十のくらいが かわらない）
    () => multi(() => [rnd(11, 19), rnd(1, 8), rnd(1, 8)], () => [pick(['+', '-']), pick(['+', '-'])], (mids, t, o) => noCross(t, o)),
    // T2：1けた 3つの たしざん（くりあがり あり）か、10だいから くりさがりが 1かい だけ（13−5＋4・14−6−2）
    () => (rnd(0, 1) ? multi(() => [rnd(2, 9), rnd(2, 9), rnd(2, 9)], () => ['+', '+'], (mids) => mids[1] >= 10 && mids[1] <= 18)
      : multi(() => [rnd(11, 18), rnd(2, 9), rnd(1, 9)], () => ['-', pick(['+', '-'])], (mids, t, o) => borrowCount(t, o) === 1 && mids[0] >= 1)),
    // T3：1けた 3つ・たす と ひく（ひく が 1つ いじょう）
    () => multi(() => [rnd(2, 9), rnd(2, 9), rnd(2, 9)], () => mixed(2), () => true),
    // T4：1けた 4つの たしざん
    () => multi(() => [rnd(2, 9), rnd(2, 9), rnd(2, 9), rnd(2, 9)], () => ['+', '+', '+'], () => true),
    // T5：1けた 4つ・たす と ひく
    () => multi(() => [rnd(2, 9), rnd(2, 9), rnd(2, 9), rnd(2, 9)], () => mixed(3), () => true),
    // T6：なんじゅう 3つ（20＋30＋40・90−30−20）か、なんじゅう と 1けた（20＋5＋30。一のくらいは 1けたの かず だけ）。100 まで
    () => (rnd(0, 1) ? multi(() => [tens(1, 9), tens(1, 9), tens(1, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids) => mids.every((x) => x <= 100))
      : multi(() => { const d = rnd(1, 9), a = tens(1, 9), b = tens(1, 9); return rnd(0, 1) ? [a, d, b] : [a, b, d]; }, () => ['+', '+'], (mids, t) => mids.every((x) => x <= 99) && t.filter((x) => x < 10).length === 1)),
    // T7：2けた ＋ 1けた ＋ 1けた（くりあがり・くりさがりが ある）。とちゅうは 10〜99
    () => multi(() => [rnd(11, 89), rnd(2, 9), rnd(2, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids, t, o) => ones1(t[0]) && !noCross(t, o) && mids.every((x) => x >= 10 && x <= 99)),
    // T8：1けた 5つ・たす と ひく
    () => multi(() => [rnd(2, 9), rnd(2, 9), rnd(2, 9), rnd(2, 9), rnd(2, 9)], () => mixed(4), () => true),
    // T9：2けた 2つ と 1けた（24＋35＋6・58−24＋7）。とちゅうは 1〜99
    () => multi(() => [rnd(11, 89), rnd(11, 89), rnd(2, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids, t) => ones1(t[0]) && ones1(t[1]) && mids.every((x) => x >= 1 && x <= 99)),
    // T10：100 が でて くる・3けたが まざる・まとめ（T2〜T9 から）。あなうめの むずかしい 形（□＋24＋18＝70）も ここ
    () => pick([
      () => multi(() => [100, rnd(11, 60), rnd(11, 60)], () => ['-', '-'], (mids, t) => ones1(t[2]) && mids[1] >= 1),
      () => multi(() => [rnd(10, 19) * 10, tens(1, 5), rnd(1, 9)], () => [pick(['+', '-']), '+'], (mids) => mids.every((x) => x >= 1 && x <= 999)),
      () => multi(() => [rnd(101, 299), rnd(11, 99), rnd(2, 9)], () => [pick(['+', '-']), pick(['+', '-'])], (mids, t) => ones1(t[1]) && mids.every((x) => x >= 1 && x <= 999)),
      () => GEN.chain[rnd(1, 8)](),
      () => ({ ...multi(() => [rnd(11, 49), rnd(11, 39), rnd(11, 39)], () => ['+', '+'], (mids, t) => t.every(ones1) && mids[1] <= 99), fb: 0 }), // □＋24＋18＝70（いつも □ が はじめ）
    ])(),
  ],
  mul: [
    () => T([pick([2, 5, 3]), rnd(1, 9)], ['×']),
    () => T([pick([4, 6, 7]), rnd(1, 9)], ['×']),
    () => T([rnd(0, 1) ? pick([8, 9]) : rnd(2, 9), rnd(1, 9)], ['×']),
    () => T([rnd(2, 9), rnd(2, 9)], ['×']),
    () => { let a, b; do { a = rnd(11, 49); b = rnd(2, 9); } while (a * b > 200 || !ones1(a)); return T([a, b], ['×']); },
  ],
};
// 3つの かずの 式を つくる（ok：とちゅうの こたえ mids などを みる。t を かきかえて よい）
function tri(nums, ops, ok) { for (;;) { const t = nums(), o = ops(), m0 = evalTerms(t, o).mids; if (!ok(m0, t, o)) continue; const e = evalTerms(t, o); if (e.mids.every((x) => x >= 0)) return T(t, o); } }
// 第28弾：いくつの かずでも（3〜5）。とちゅうの こたえが ぜんぶ 0 いじょう で、ok を みたす もの
function multi(nums, ops, ok) { for (;;) { const t = nums(), o = ops(), e = evalTerms(t, o); if (e.mids.every((x) => x >= 0) && ok(e.mids, t, o)) return T(t, o); } }
// たす と ひく が まざる n こ の きごう（ひく が 1つ いじょう・たす も 1つ いじょう）
function mixed(n) { for (;;) { const o = Array.from({ length: n }, () => pick(['+', '-'])); if (o.includes('-') && (n < 3 || o.includes('+'))) return o; } }
// くりさがりの かず（ひくの ステップ ごと）
function borrowCount(t, o) { let v = t[0], c = 0; for (let i = 0; i < o.length; i++) { if (o[i] === '-') c += borrows(v, t[i + 1]); v = step(v, o[i], t[i + 1]); } return c; }
// 2けた と 1けたの たしひき で、一の位が 10を こえない・0より 下に ならない（くりあがり・くりさがり なし）
function noCross(t, o) { let v = t[0]; for (let i = 0; i < o.length; i++) { const n = step(v, o[i], t[i + 1]); if (Math.floor(n / 10) !== Math.floor(v / 10)) return false; v = n; } return true; }
// だんの もんだいを 1つ つくる（node で テストできる）。force：'blank'（かならず あなうめ）・'plain'（あなうめ なし）
export function danGen(unit, dan, force = '') {
  let g = GEN[unit][dan - 1]();
  // T10 の むずかしい あなうめ（fb：□の ばしょ。5つの 形の 1つ）：その 形が 出た ときの 3/4 だけ のこす（ぜんたいの やく 15%）。ほかは ふつうの 形に つくりなおす
  if (g.fb != null && (force === 'plain' || (force !== 'blank' && Math.random() >= 0.75))) { do g = GEN[unit][dan - 1](); while (g.fb != null); }
  const e = evalTerms(g.terms, g.ops);
  const only = ONLY_BLANK[unit]?.includes(dan), never = NO_BLANK[unit]?.includes(dan);
  const rate = unit === 'chain' && dan === 10 ? 0.15 / 0.85 : BLANK_RATE; // T10：むずかしい あなうめ（やく 15%）と あわせて ぜんぶで やく 3わり
  const blank = g.fb != null ? g.fb : force === 'plain' || (never && !only) ? -1 : only || force === 'blank' || Math.random() < rate ? rnd(0, g.terms.length - 1) : -1;
  const { fb, ...gg } = g; // eslint-disable-line no-unused-vars
  return { ...gg, r: e.r, mids: e.mids, blank, ans: blank < 0 ? e.r : g.terms[blank], dan, unit };
}
// ==== 第44弾：けいさんクロス（けいさんの クロスワード。まぜまぜ Z4〜Z10 に まぜる。docs/SANSU_ORIPA.md 44章）====
// 十字の かたち：空きマス 4つ（a・b・c・d）・まんなかに 黒マス 1つ。A・C・D・E は あたえる かず。4つの 式が いっしょに なりたつ：
//   よこ1：A op1 a ＝ b ／ たて1：C op2 b ＝ c ／ たて2：a op3 D ＝ E ／ よこ2：D op4 c ＝ d
// A型＝たしざん だけ／B型＝ひきざん まじり（くりさがりが ある ものも まぜる）。共有の マス（a・b・c）と d を さきに きめて、あたえる かずを ぎゃくに もとめる
// どの かずも 1〜20（Z7 から d だけ 30まで）。とちゅうの かずは 0より 下に ならない
export const CROSS_RATE = 0.2, CROSS_FROM = 4; // まぜまぜの Z4〜Z10 で 2わり
export const CROSS_B = { 4: 0.5, 5: 0.5, 6: 0.5, 7: 0.7, 8: 0.7, 9: 0.7, 10: 0.7 }; // B型（ひきざん まじり）の わりあい
export const CROSS_BORROW = 0.6; // B型で くりさがりの ある ステップを かならず ふくめる わりあい
const xop = (x, o, y) => (o === '+' ? x + y : x - y);
const xBorrow = (x, y) => x >= 10 && x % 10 < y % 10; // ひく ステップの くりさがり（10だい − 1けた など）
// 4つの 式（[左, きごう, 右, こたえ]）。node の テストでも つかう
export const crossEqs = (x) => [[x.A, x.ops[0], x.a, x.b], [x.C, x.ops[1], x.b, x.c], [x.a, x.ops[2], x.D, x.E], [x.D, x.ops[3], x.c, x.d]];
export function crossGen(type = 'A', wide = false) {
  const dMax = wide ? 30 : 20, ok = (v) => v >= 1 && v <= 20, needB = type === 'B' && Math.random() < CROSS_BORROW;
  for (;;) {
    const ops = type === 'A' ? ['+', '+', '+', '+'] : [0, 1, 2, 3].map(() => pick(['+', '-']));
    if (type === 'B' && !ops.includes('-')) continue;
    const a = rnd(1, 19), b = rnd(1, 20), c = rnd(1, 20), d = rnd(1, dMax); // こたえ（空きマス）を さきに
    const A = ops[0] === '+' ? b - a : b + a, C = ops[1] === '+' ? c - b : c + b, D = ops[3] === '+' ? d - c : d + c, E = xop(a, ops[2], D); // あたえる かずを ぎゃくに
    if (![A, C, D, E].every(ok)) continue;
    const x = { type, wide, ops, a, b, c, d, A, C, D, E };
    if (needB && !crossEqs(x).some(([l, o, rr]) => o === '-' && xBorrow(l, rr))) continue;
    return x;
  }
}
function crossQ(st, d) {
  const x = crossGen(Math.random() < (CROSS_B[d] ?? 0.5) ? 'B' : 'A', d >= 7);
  const Q = { mode: st.mode, unit: st.mode, dan: d, cross: x, terms: [], ops: [], mids: [], blank: -1, r: null, ans: null, a: null, b: null, c: null, op: null,
    inp: { a: '', b: '', c: '', d: '' }, fix: {}, ng: {}, sel: 'a', input: '', miss: 0, done: false, word: false, tri: false, pt: 0, tier: 0, jump: 0, zoro: false };
  Q.lucky = Math.random() < LUCKY_RATE;
  st.qSeen++; Q.open3 = true; st.prev = Q;
  return Q;
}

// だんの ある たんげんの つぎの もんだい。st.dan：いまの だん
function danQ(st) {
  const m = st.mode, prev = st.prev || {}, cur = Math.max(1, Math.min(DAN_MAX[m], st.dan || 1));
  if (st.hell && st.combo < SF_COMBO) st.hell = false;
  let d = cur, jump = 0;
  // はんいの そとは スーパーフィーバー中 だけ。st.cap：まだ ひらいて いない さかいめが あれば そこまで（こえない。第22弾）
  const top = Math.min(DAN_MAX[m], st.cap || DAN_MAX[m]);
  if (st.hell && Math.random() < SF_RATE) { jump = pick(SF_JUMP); d = Math.min(top, cur + jump); if (top < DAN_MAX[m] && d - cur < jump) { jump = Math.max(0, d - cur); if (!jump) d = cur; } }
  if (m === 'word') return wordQ(st, d, jump);
  if (m === 'hyaku') return hyakuQ(st, d, jump); // 第49弾
  if (m === HYK) return hyakuQ(st, d, jump, 'K'); // 第54弾：かけざん ひゃくます
  if (m === HYU) return hyakuQ(st, d, jump, 'U'); // 第56弾：さかさま・あなうめ
  if (m === 'flash') return flashQ(st, d, jump); // 第50弾
  if (m === 'nanpure') return nanpureQ(st, d, jump); // 第51弾
  if (m === 'ord') return ordQ(st, d, jump); // 第60弾
  if (m === 'mix' && !jump && d >= CROSS_FROM && Math.random() < (st.xr ?? CROSS_RATE)) return crossQ(st, d); // 第44弾：けいさんクロス（st.xr：テスト用）
  let g;
  do g = danGen(m, d); while (g.terms.join() === (prev.terms || []).join() && g.blank === prev.blank);
  const Q = { mode: m, ...g, a: g.terms[0], b: g.terms[1], c: g.terms[2], op: g.ops[0], o1: g.ops[0], o2: g.ops[1], mid: g.mids[0], input: '', miss: 0, done: false, word: false, tri: false, pt: 0, tier: jump ? 1 : 0, jump };
  Q.zoro = !jump && g.terms.length === 2 && g.blank < 0 && Q.op === '+' && Q.a === Q.b; // ゾロめ（7＋7 など）なら ボーナス
  Q.lucky = !jump && (Q.zoro || Math.random() < LUCKY_RATE);
  st.qSeen++;
  Q.open3 = m === 'mix' || m === 'chain'; // まぜまぜ・3つ いじょうの けいさん は はじめから 3つの かず
  st.prev = Q;
  return Q;
}

// ==== ぶんしょうもんだいの だん（B1〜B10。2026-11-30）====
// ① だいじな ことばを みつける → ② しきを つくる（文の 中の かずを タップして [かず][きごう][かず]）→ ③ けいさん
// sol：とくための 式（B5・B7 は ことばの むきと ぎゃくの 式。例：はじめは なんこ？ → 13−5）。nums：文の 中で タップできる かず（つかわない かずも ふくむ）
const C = (n, u) => cnt(n, u); // かずは 文の 中で そのまま タップできる かずに なる（tokenize で みつける）
const pair = (unit, dans) => { let t; do t = danGen(unit, pick(dans), 'plain').terms; while (t.some((x) => x < 2)); return t; }; // だんの かずの はんいを かりる（ぶんしょうでは 1は つかわない）
const SMALL = { add: [1], sub: [1] }, WIDE1 = { add: [2, 3, 4], sub: [2, 3, 4] }, WIDE2 = { add: [5, 6, 7], sub: [5, 6, 7] };
const ITEMS = [['あめ', 'こ'], ['シール', 'まい'], ['どんぐり', 'こ'], ['カード', 'まい'], ['いろがみ', 'まい'], ['おはじき', 'こ']];
// かたちごとの テンプレート：(かずの はんい) → { t：文, u：たんい, sol：{ terms, ops } }
const WT = {
  // 合併（あわせて）
  gappei: [
    (R) => { const [a, b] = pair('add', R.add), [t, u] = WP['+'][0](a, b); return { t, u, sol: T([a, b], ['+']) }; },
    (R) => { const [a, b] = pair('add', R.add); return { t: `はこに あかい ボールが ${C(a, 'こ')}、 しろい ボールが ${C(b, 'こ')} はいって います。 ボールは [ぜんぶで] なんこですか。`, u: 'こ', sol: T([a, b], ['+']) }; },
    (R) => { const [a, b] = pair('add', R.add); return { t: `ひだりの てに おはじきを ${C(a, 'こ')}、 みぎの てに ${C(b, 'こ')} もって います。 [あわせて] なんこですか。`, u: 'こ', sol: T([a, b], ['+']) }; },
  ],
  // 増加（ふえると）
  zoka: [1, 2, 3].map((i) => (R) => { const [a, b] = pair('add', R.add), [t, u] = WP['+'][i](a, b); return { t, u, sol: T([a, b], ['+']) }; }),
  // 求残（のこりは）
  kyuzan: [
    ...[0, 1].map((i) => (R) => { const [a, b] = pair('sub', R.sub), [t, u] = WP['-'][i](a, b); return { t, u, sol: T([a, b], ['-']) }; }),
    (R) => { const [a, b] = pair('sub', R.sub); return { t: `ジュースが ${C(a, 'ほん')} あります。 ${C(b, 'ほん')} のみました。 [のこりは] なんぼんですか。`, u: 'ほん', sol: T([a, b], ['-']) }; },
  ],
  // 求差・比較（ちがいは・どちらが おおい・すくない）
  kyusa: [
    ...[2, 3].map((i) => (R) => { const [a, b] = pair('sub', R.sub), [t, u] = WP['-'][i](a, b); return { t, u, sol: T([a, b], ['-']) }; }),
    (R) => { const [a, b] = pair('sub', R.sub); return { t: `あかぐみは ${C(a, 'にん')}、 しろぐみは ${C(b, 'にん')} です。 しろぐみは なんにん [すくない]ですか。`, u: 'にん', sol: T([a, b], ['-']) }; },
  ],
  // 求部分（ぜんぶ − そのうち）
  bubun: [
    (R) => { const [a, b] = pair('sub', R.sub), p = pick([['おはじき', 'こ', 'あか', 'あお'], ['いろがみ', 'まい', 'あか', 'きいろ'], ['はな', 'ほん', 'しろ', 'あか']]), u = p[1];
      return { t: `${p[0]}が [ぜんぶで] ${C(a, u)} あります。 [そのうち] ${p[2]}は ${C(b, u)} です。 ${p[3]}は ${NAN[u]}ですか。`, u, sol: T([a, b], ['-']) }; },
    (R) => { const [a, b] = pair('sub', R.sub); return { t: `こどもが [ぜんぶで] ${C(a, 'にん')} います。 [そのうち] おとこのこは ${C(b, 'にん')} です。 おんなのこは なんにんですか。`, u: 'にん', sol: T([a, b], ['-']) }; },
    (R) => { const [a, b] = pair('sub', R.sub); return { t: `どうぶつえんに さるが [ぜんぶで] ${C(a, 'ひき')} います。 [そのうち] こどもの さるは ${C(b, 'ひき')} です。 おとなの さるは なんびきですか。`, u: 'ひき', sol: T([a, b], ['-']) }; },
  ],
  // 変化未知（なんこか ふえた・へった）：ふえた → おわり − はじめ、へった → はじめ − おわり
  henka: [
    (R) => { const [a, b] = pair('add', R.add), r = a + b, [n, u] = pick(ITEMS); return { t: `${n}が ${C(a, u)} ありました。 ${NAN[u]}か [もらうと] ${C(r, u)}に なりました。 ${NAN[u]} もらいましたか。`, u, sol: T([r, a], ['-']) }; },
    (R) => { const [a, b] = pair('add', R.add), r = a + b; return { t: `バスに ${C(a, 'にん')} のって います。 なんにんか [のってきて] ${C(r, 'にん')}に なりました。 なんにん のって きましたか。`, u: 'にん', sol: T([r, a], ['-']) }; },
    (R) => { const [a, b] = pair('sub', R.sub), r = a - b; return { t: `クッキーが ${C(a, 'まい')} ありました。 なんまいか [たべると] ${C(r, 'まい')}に なりました。 なんまい たべましたか。`, u: 'まい', sol: T([a, r], ['-']) }; },
    (R) => { const [a, b] = pair('sub', R.sub), r = a - b; return { t: `ひろばに ねこが ${C(a, 'ひき')} いました。 なんびきか [いなくなって] ${C(r, 'ひき')}に なりました。 なんびき いなく なりましたか。`, u: 'ひき', sol: T([a, r], ['-']) }; },
  ],
  // 初項未知（はじめは なんこ？）：ふえて r → r − b、へって r → r ＋ b
  shoko: [
    (R) => { const [a, b] = pair('add', R.add), r = a + b, [n, u] = pick(ITEMS); return { t: `${n}が ${NAN[u]}か ありました。 ${C(b, u)} [もらうと] ${C(r, u)}に なりました。 [はじめは] ${NAN[u]}ですか。`, u, sol: T([r, b], ['-']) }; },
    (R) => { const [a, b] = pair('add', R.add), r = a + b; return { t: `バスに なんにんか のって いました。 ${C(b, 'にん')} [のってきて] ${C(r, 'にん')}に なりました。 [はじめに] なんにん のって いましたか。`, u: 'にん', sol: T([r, b], ['-']) }; },
    (R) => { const [a, b] = pair('sub', R.sub), r = a - b; return { t: `クッキーが なんまいか ありました。 ${C(b, 'まい')} [たべると] ${C(r, 'まい')}に なりました。 [はじめは] なんまい ありましたか。`, u: 'まい', sol: T([r, b], ['+']) }; },
    (R) => { const [a, b] = pair('sub', R.sub), r = a - b; return { t: `えんぴつが なんぼんか ありました。 ${C(b, 'ほん')} [あげると] ${C(r, 'ほん')}に なりました。 [はじめは] なんぼん ありましたか。`, u: 'ほん', sol: T([r, b], ['+']) }; },
  ],
  // 3つの かず（まえからの テンプレート。かずは まぜまぜの だんの はんい）
  // 第45弾：B8 は くりあがり・くりさがりが あわせて 1回 まで（TRI3_CROSS）。2回 いじょうは B10 の ミックス（tri3 5%）で だけ 出る
  tri3: [
    (R, dan) => { let g; do g = danGen('mix', pick([1, 2, 4, 5, 6]), 'plain'); while (!WP3[g.ops.join('')] || g.terms.some((x) => x < 2) || (dan < 10 && crossCount(g.terms, g.ops) > TRI3_CROSS)); const [t, u] = pick(WP3[g.ops.join('')])(...g.terms); return { t, u, sol: T(g.terms, g.ops) }; },
  ],
  // かけざん（1つぶん × いくつぶん）
  kake: [
    (R) => { const a = rnd(2, 9), b = rnd(2, 9); return { t: `ひとつの おさらに りんごが ${C(a, 'こ')}ずつ のって います。 おさらは ${C(b, 'まい')} あります。 りんごは [ぜんぶで] なんこですか。`, u: 'こ', sol: T([a, b], ['×']) }; },
    (R) => { const a = rnd(2, 9), b = rnd(2, 9); return { t: `ひとはこに えんぴつが ${C(a, 'ほん')}ずつ はいって います。 ${C(b, 'はこ')} では [ぜんぶで] なんぼんですか。`, u: 'ほん', sol: T([a, b], ['×']) }; },
    (R) => { const a = rnd(2, 9), b = rnd(2, 9); return { t: `こどもが ${C(b, 'にん')} います。 ひとりに あめを ${C(a, 'こ')}ずつ くばります。 あめは [ぜんぶで] なんこ いりますか。`, u: 'こ', sol: T([a, b], ['×']) }; },
    (R) => { const a = rnd(2, 6), b = rnd(2, 9); return { t: `ひとつの ながいすに ${C(a, 'にん')}ずつ すわります。 ながいすが ${C(b, 'だい')} あると [ぜんぶで] なんにん すわれますか。`, u: 'にん', sol: T([a, b], ['×']) }; },
  ],
  // おかいもの（2つの けいさん）
  okane: [
    (R) => { const a = tens(1, 5), b = tens(1, 4), c = pick([100, 200]); return { t: `${C(c, 'えん')} もって います。 ${C(a, 'えん')}の けしゴムと ${C(b, 'えん')}の ノートを [かいました]。 [のこりは] なんえんですか。`, u: 'えん', sol: T([c, a, b], ['-', '-']) }; },
    (R) => { const a = tens(2, 6), b = tens(1, 3), c = pick([100, 200]); return { t: `${C(a, 'えん')}の パンと ${C(b, 'えん')}の ジュースを かいました。 ${C(c, 'えん')} はらうと [おつりは] なんえんですか。`, u: 'えん', sol: T([c, a, b], ['-', '-']) }; },
    (R) => { const a = tens(3, 9), b = tens(1, 5), c = tens(2, 6); return { t: `おこづかいを ${C(a, 'えん')} もって います。 ${C(b, 'えん')} [もらって]、 ${C(c, 'えん')}の おかしを [かいました]。 [のこりは] なんえんですか。`, u: 'えん', sol: T([a, b, c], ['+', '-']) }; },
  ],
  // よぶんな かずが ある（つかわない かずも タップできる。式には つかわない）
  yobun: [
    (R) => { const [a, b] = pair('add', R.add), x = extra(a, b); return { t: `あかい はなが ${C(a, 'ほん')}、 しろい はなが ${C(b, 'ほん')}、 きいろい はなが ${C(x, 'ほん')} あります。 あかと しろを [あわせると] なんぼんですか。`, u: 'ほん', sol: T([a, b], ['+']), extra: [x] }; },
    (R) => { const [a, b] = pair('sub', R.sub), x = extra(a, b); return { t: `りんごが ${C(a, 'こ')}、 みかんが ${C(x, 'こ')} あります。 りんごを ${C(b, 'こ')} たべました。 りんごの [のこりは] なんこですか。`, u: 'こ', sol: T([a, b], ['-']), extra: [x] }; },
    (R) => { const [a, b] = pair('add', R.add), x = extra(a, b); return { t: `ねこが ${C(a, 'ひき')}、 いぬが ${C(x, 'ひき')} います。 ねこが ${C(b, 'ひき')} [きました]。 ねこは [ぜんぶで] なんびきですか。`, u: 'ひき', sol: T([a, b], ['+']), extra: [x] }; },
    // 第45弾：たんいの ちがう かずが わな
    (R) => { const [a, b] = pair('sub', R.sub), x = extra(a, b); return { t: `みかんが ${C(a, 'こ')} あります。 おさらが ${C(x, 'まい')} あります。 みかんを ${C(b, 'こ')} たべました。 [のこりは] なんこですか。`, u: 'こ', sol: T([a, b], ['-']), extra: [x] }; },
    (R) => { const [a, b] = pair('add', R.add), x = extra(a, b); return { t: `えんぴつが ${C(a, 'ほん')}、 けしゴムが ${C(x, 'こ')} あります。 えんぴつを ${C(b, 'ほん')} [もらいました]。 えんぴつは [ぜんぶで] なんぼんですか。`, u: 'ほん', sol: T([a, b], ['+']), extra: [x] }; },
    (R) => { const [a, b] = pair('add', R.add), x = extra(a, b); return { t: `おとこのこが ${C(a, 'にん')}、 おんなのこが ${C(b, 'にん')} います。 ボールは ${C(x, 'こ')} あります。 こどもは [ぜんぶで] なんにんですか。`, u: 'にん', sol: T([a, b], ['+']), extra: [x] }; },
  ],
  // ぎゃくむきの ことば（おおい なのに ひく・すくない なのに たす）
  gyaku: [
    (R) => { const [a, b] = pair('sub', R.sub); return { t: `おにいさんは あめを ${C(a, 'こ')} もって います。 おにいさんは おとうとより ${C(b, 'こ')} [おおい]です。 おとうとは なんこ もって いますか。`, u: 'こ', sol: T([a, b], ['-']) }; },
    (R) => { const [a, b] = pair('add', R.add); return { t: `いもうとは シールを ${C(a, 'まい')} もって います。 いもうとは おねえさんより ${C(b, 'まい')} [すくない]です。 おねえさんは なんまい もって いますか。`, u: 'まい', sol: T([a, b], ['+']) }; },
    (R) => { const [a, b] = pair('add', R.add); return { t: `くろい ねこは ${C(a, 'ひき')} います。 くろい ねこは しろい ねこより ${C(b, 'ひき')} [すくない]です。 しろい ねこは なんびき いますか。`, u: 'ひき', sol: T([a, b], ['+']) }; },
    // 第45弾：ながさ・としの くらべっこ
    (R) => { const [a, b] = pair('sub', R.sub); return { t: `あかい リボンは ${C(a, 'センチ')} です。 あかい リボンは あおい リボンより ${C(b, 'センチ')} [ながい] です。 あおい リボンは なんセンチですか。`, u: 'センチ', sol: T([a, b], ['-']) }; },
    () => { const [a, b] = pair('sub', SMALL.sub); return { t: `おねえさんは ${C(a, 'さい')} です。 おねえさんは わたしより ${C(b, 'さい')} [おおい] です。 わたしは なんさいですか。`, u: 'さい', sol: T([a, b], ['-']) }; }, // としは いつも 小さい かず
    (R) => { const [a, b] = pair('add', R.add); return { t: `たろうの つみきは ${C(a, 'こ')} です。 たろうは はなこより ${C(b, 'こ')} [すくない] です。 はなこは なんこですか。`, u: 'こ', sol: T([a, b], ['+']) }; },
  ],
  // 第45弾：とけない もんだい（こたえが「わからない」）。sol は からっぽ（どんな 式も まちがい）。why：わからない わけ
  tokenai: [
    (R) => { const [, b] = pair('sub', R.sub); return { t: `あめが いくつか ありました。 ${C(b, 'こ')} たべました。 [のこりは] いくつですか。`, u: 'こ', sol: T([], []), why: 'はじめに あめが いくつ あったか かいて いない' }; },
    (R) => { const [a] = pair('add', R.add); return { t: `シールが ${C(a, 'まい')} ありました。 なんまいか [もらいました]。 いま なんまいですか。`, u: 'まい', sol: T([], []), why: 'なんまい もらったか かいて いない' }; },
    (R) => { const [a, b] = pair('add', R.add); return { t: `りんごが ${C(a, 'こ')}、 みかんが ${C(b, 'こ')} あります。 [バナナは] なんこですか。`, u: 'こ', sol: T([], []), why: 'バナナの ことは ぶんに かいて いない' }; },
    (R) => { const [a] = pair('sub', R.sub); return { t: `あかぐみは ${C(a, 'にん')} です。 しろぐみは なんにんか わかりません。 [ちがいは] なんにんですか。`, u: 'にん', sol: T([], []), why: 'しろぐみが なんにんか わからない' }; },
  ],
};
// くりあがり・くりさがりの かず（ステップ ごとの あわせて）
export function crossCount(t, o) { let v = t[0], c = 0; for (let i = 0; i < o.length; i++) { c += o[i] === '+' ? carries(v, t[i + 1]) : o[i] === '-' ? borrows(v, t[i + 1]) : 0; v = step(v, o[i], t[i + 1]); } return c; }
export const TRI3_CROSS = 1; // B8 の 3つの かずの ぶんしょうもんだい：くりあがり・くりさがり あわせて 1回 まで
// つかわない かず：式の かず・こたえと かぶらない
function extra(a, b) { let x; do x = rnd(2, Math.max(9, Math.min(30, a))); while (x === a || x === b || x === a + b || x === Math.abs(a - b)); return x; }
// だんごとの かたちと かずの はんい
export const WORD_DAN = [
  { types: ['gappei', 'zoka', 'kyuzan'], R: SMALL }, { types: ['kyusa'], R: SMALL }, { types: ['gappei', 'zoka', 'kyuzan', 'kyusa'], R: WIDE1 },
  { types: ['bubun'], R: SMALL, wide: WIDE1 }, { types: ['henka'], R: SMALL, wide: WIDE1 }, { types: ['gappei', 'zoka', 'kyuzan', 'kyusa', 'bubun', 'henka'], R: WIDE2 },
  { types: ['shoko'], R: SMALL, wide: WIDE1 }, { types: ['tri3'], R: SMALL }, { types: ['kake', 'okane'], R: SMALL },
  // B10（第45弾）：yobun 30%・gyaku 30%・tokenai 20%・まえからの かた（bubun・henka・shoko・tri3）5%ずつ。B10 の tri3 は くりあがり・くりさがり 2回 いじょうも 出る
  { types: ['yobun', 'gyaku', 'tokenai', 'bubun', 'henka', 'shoko', 'tri3'], w: [30, 30, 20, 5, 5, 5, 5], R: SMALL, wide: WIDE1 },
];
const wpick = (xs, w) => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < xs.length; i++) if ((r -= w[i]) < 0) return xs[i]; return xs[xs.length - 1]; };
export const WIDE_RATE = 0.3; // 「かずを ひろげる」だんで 大きい かずに なる わりあい
// ぶんしょうもんだいを 1つ つくる（node で テストできる）
export function wordGen(dan) {
  const D = WORD_DAN[dan - 1], type = D.w ? wpick(D.types, D.w) : pick(D.types), R = D.wide && Math.random() < WIDE_RATE ? D.wide : D.R;
  for (;;) {
    const w = pick(WT[type])(R, dan), none = !w.sol.terms.length, e = none ? { r: null, mids: [] } : evalTerms(w.sol.terms, w.sol.ops);
    if (e.mids.some((x) => x < 0)) continue;
    const toks = tokenize(w.t), nums = toks.filter((x) => x.n != null).map((x) => x.n);
    if (new Set(nums).size !== nums.length) continue; // おなじ かずが 2つ ある 文は わかりにくいので つくりなおす
    return { type, dan, text: w.t, u: w.u, sol: { terms: w.sol.terms, ops: w.sol.ops }, ans: e.r, mids: e.mids, extra: w.extra || [], none, why: w.why || '', toks, nums, opsAvail: dan === 9 || w.sol.ops.includes('×') ? ['+', '-', '×'] : ['+', '-'] }; // B9 は いつも × も えらべる
  }
}
// 文を ことばに わける：[ことば] は「だいじな ことば」（ki）、かずの ある ことばは タップで しきに つかえる（n）
export function tokenize(text) {
  const kw = [];
  return text.split(' ').map((t) => {
    const k = /^\[(.+?)\](.*)$/.exec(t), num = /(\d+)/.exec(t);
    const o = k ? { k: k[1], t: k[2], ki: kw.push(k[1]) - 1 } : { t };
    if (num) o.n = +num[1];
    return o;
  });
}
// こどもが つくった 式が あって いるか：つかう かずが おなじ・こたえが おなじ・たす（かける）は いれかえて よい・ひく かずは ひく まま（はじめの かずは ひかない かず）・とちゅうで マイナスに ならない
export function exprOk(terms, ops, sol) {
  if (terms.length !== sol.terms.length || ops.length !== sol.ops.length || terms.some((x) => x == null) || ops.some((x) => !x)) return false;
  const e = evalTerms(terms, ops), s = evalTerms(sol.terms, sol.ops);
  if (e.r !== s.r || e.mids.some((x) => x < 0)) return false;
  if (ops.includes('×') || sol.ops.includes('×')) return ops.join() === sol.ops.join() && [...terms].sort((a, b) => a - b).join() === [...sol.terms].sort((a, b) => a - b).join();
  const sig = (t, o) => t.map((x, i) => `${i && o[i - 1] === '-' ? '-' : '+'}${x}`).sort().join();
  return sig(terms, ops) === sig(sol.terms, sol.ops);
}
// ぶんしょうもんだいの つぎの もんだい
function wordQ(st, d, jump) {
  let g; const prev = st.prev || {};
  do g = wordGen(d); while (g.text === prev.text);
  const tri = g.sol.terms.length === 3;
  const Q = { mode: 'word', unit: 'word', dan: d, word: true, tri, text: g.text, type: g.type, sol: g.sol, ans: g.ans, mids: g.mids, extra: g.extra, nums: g.nums, opsAvail: g.opsAvail, u: g.u,
    terms: g.sol.terms, ops: g.sol.ops, r: g.ans, blank: -1, a: g.sol.terms[0], b: g.sol.terms[1], c: g.sol.terms[2], op: g.sol.ops[0], o1: g.sol.ops[0], o2: g.sol.ops[1], mid: g.mids[0],
    input: '', miss: 0, done: false, pt: 0, tier: jump ? 1 : 0, jump, step: 0, bad: 0, build: [], zoro: false, none: g.none, why: g.why };
  Q.kw = []; Q.toks = g.toks.map((t) => { if (t.k) Q.kw.push(t.k); return t; });
  Q.lucky = !jump && Math.random() < LUCKY_RATE;
  st.qSeen++;
  Q.open3 = tri;
  st.prev = Q;
  return Q;
}

// ==== 第49弾：ひゃくます（百ます計算。docs/SANSU_ORIPA.md 49章）====
// たての じく（rows：左の かず）と よこの じく（cols：上の かず）の まじわる マスに こたえを 入れる。ひきざんは 左 − 上
// ・どちらの じくも おなじ かずは 出さない（1つの じくの 中で かさならない）
// ・ひきざんは 左の かずを 上の かず ぜんぶ いじょうに する（こたえが マイナスに ならない）
// ・10×10 は 1〜9 では 10こ ならべられないので 0〜9 を つかう（ひゃくます計算の いつもの かたち）
const sample = (lo, hi, n) => { const a = []; for (let x = lo; x <= hi; x++) a.push(x); for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
export const HY_COIN = 2; // 1マス（さいしょの 入力で せいかい）の コイン。フィーバーの ばいりつを かける
// だんごとの かたち：n（マスの かず n×n）・op・rows（左の じくの はんい）・cols（上の じくの はんい）・ok（つくった ものを のこす じょうけん）・max（こたえの うわげん）
export const HY_DAN = [
  { n: 5, op: '+', rows: [1, 5], cols: [1, 5], max: 10 },
  { n: 5, op: '+', rows: [1, 9], cols: [1, 9], ok: (g) => hyCount(g, (r, c) => r + c >= 10) >= 5 }, // くりあがりの マスが 5つ いじょう
  { n: 7, op: '+', rows: [1, 9], cols: [1, 9] },
  { n: 10, op: '+', rows: [0, 9], cols: [0, 9] },
  { n: 10, op: '+', rows: [10, 19], cols: [0, 9], max: 30 },
  { n: 5, op: '-', rows: [5, 10], cols: [1, 5] },
  { n: 7, op: '-', rows: [10, 18], cols: [1, 9] },
  { n: 10, op: '-', rows: [10, 19], cols: [0, 9] },
  { n: 10, op: '+', rows: [20, 40], cols: [0, 9], max: 50, ok: (g) => hyCount(g, (r, c) => (r % 10) + c >= 10) >= 20 }, // くりあがりの マスが 20 いじょう
  { n: 10, op: '-', rows: [21, 99], cols: [0, 9], ok: (g) => hyCount(g, (r, c) => r % 10 < c) >= 30 }, // くりさがりの マスが 30 いじょう
];
// 第54弾：かけざん（K1〜K5）。じくは かさならない。seq：1〜n を じゅんばんどおり（くくの ひょうの かたち）・ない とき：ばらばらの じゅん
export const HY_KDAN = [
  { n: 5, op: '×', rows: [1, 5], cols: [1, 5], seq: true, max: 25 },
  { n: 7, op: '×', rows: [1, 7], cols: [1, 7], seq: true, max: 49 },
  { n: 9, op: '×', rows: [1, 9], cols: [1, 9], seq: true, max: 81 },
  { n: 9, op: '×', rows: [1, 9], cols: [1, 9], max: 81 },
  { n: 10, op: '×', rows: [0, 9], cols: [0, 9], max: 81 },
];
// 第55弾：れんぞくタイムアタック。せいげん じかん 3ぷん・5×5（H1〜H2 くらい）。たしざんは くりあがりの マスが 5つ いじょう（H2 と おなじ）。
// ひきざんは こたえが マイナスに ならない ように 左（ひかれる かず）を 10〜18・上（ひく かず）を 1〜9（たしざんの はんたいの けいさん）。くりさがりの マスが 5つ いじょう
export const TA_MS = 3 * 60 * 1000;
export const TA_GRID = {
  add: { n: 5, op: '+', rows: [1, 9], cols: [1, 9], ok: (g) => hyCount(g, (r, c) => r + c >= 10) >= 5 },
  sub: { n: 5, op: '-', rows: [10, 18], cols: [1, 9], ok: (g) => hyCount(g, (r, c) => r % 10 < c) >= 5 },
};
// 第56弾：さかさま・あなうめ（U1〜U5）。kind：rev（さかさま：マスの こたえが ぜんぶ 出て いて、左の じくが ぜんぶ かくれて いる）・ana（あなうめ：左と 上の じくが 1つずつ かくれて いて、その ぎょう・れつの マスが 2つずつ 出て いる）。
// 左の じくは マスの こたえと 上の じくから 1つに きまる（たしざん：こたえ − 上・ひきざん：こたえ ＋ 上）
export const HY_UDAN = [
  { n: 5, op: '+', rows: [1, 9], cols: [1, 9], kind: 'rev' },
  { n: 7, op: '+', rows: [1, 9], cols: [1, 9], kind: 'rev' },
  { n: 5, op: '+', rows: [1, 9], cols: [1, 9], kind: 'ana', ok: (g) => hyCount(g, (r, c) => r + c >= 10) >= 5 },
  { n: 7, op: '-', rows: [10, 18], cols: [1, 9], kind: 'rev' },
  { n: 10, op: '+', rows: [0, 9], cols: [0, 9], kind: 'rev' },
];
export const HY_UCOIN = 4; // じく 1つ（さいしょの 入力で せいかい）の コイン（マス 2つ ぶん）。フィーバーの ばいりつを かける
export const HY_ANA_GIV = 2; // あなうめ：かくれた ぎょう・れつに さいしょから 出て いる マスの かず（それぞれ）
// あてる もの（key）の こたえ：'r3'＝左の じく 3ばんめ・'c2'＝上の じく 2ばんめ・'i-j'＝マス
export const hyKeyAns = (g, k) => (k[0] === 'r' ? g.rows[+k.slice(1)] : k[0] === 'c' ? g.cols[+k.slice(1)] : hyAns(g, ...k.split('-').map(Number)));
// あてる ものの じゅんばん：かくれた じく（左 → 上）→ マス（出て いない もの・左上から）
export const hyTargets = (g) => {
  const t = [...(g.hide?.r || []).map((i) => `r${i}`), ...(g.hide?.c || []).map((j) => `c${j}`)];
  for (let i = 0; i < g.n; i++) for (let j = 0; j < g.n; j++) if (!g.giv?.[`${i}-${j}`]) t.push(`${i}-${j}`);
  return t;
};
export const hyAns = (g, i, j) => (g.op === '+' ? g.rows[i] + g.cols[j] : g.op === '×' ? g.rows[i] * g.cols[j] : g.rows[i] - g.cols[j]);
const hyCount = (g, f) => { let k = 0; for (const r of g.rows) for (const c of g.cols) if (f(r, c)) k++; return k; };
export function hyakuGen(d, ser = 'H') {
  const T = ser === 'K' ? HY_KDAN : ser === 'U' ? HY_UDAN : HY_DAN, s = T[Math.max(1, Math.min(T.length, d)) - 1], g = hyGenOf(s, d, ser);
  if (s.kind === 'rev') Object.assign(g, { kind: 'rev', hide: { r: g.rows.map((_, i) => i), c: [] }, giv: Object.fromEntries(g.rows.flatMap((_, i) => g.cols.map((__, j) => [`${i}-${j}`, true]))) });
  if (s.kind === 'ana') { // 左と 上の じくを 1つずつ かくす。かくれた ぎょう・れつの マスを（こうさてんの マスを のぞいて）2つずつ 出す
    const hr = rnd(0, s.n - 1), hc = rnd(0, s.n - 1), giv = {};
    for (const j of sampleIdx(s.n, hc, HY_ANA_GIV)) giv[`${hr}-${j}`] = true;
    for (const i of sampleIdx(s.n, hr, HY_ANA_GIV)) giv[`${i}-${hc}`] = true;
    Object.assign(g, { kind: 'ana', hide: { r: [hr], c: [hc] }, giv });
  }
  return g;
}
const sampleIdx = (n, skip, k) => sample(0, n - 1, n).filter((x) => x !== skip).slice(0, k);
// 第55弾：れんぞくタイムアタックの グリッド（op：'add'／'sub'）
export const taGen = (op) => hyGenOf(TA_GRID[op === 'sub' ? 'sub' : 'add'], 0, 'T');
function hyGenOf(s, d, ser) {
  const ax = (r) => (s.seq ? Array.from({ length: s.n }, (_, i) => r[0] + i) : sample(r[0], r[1], s.n));
  for (;;) {
    const g = { n: s.n, op: s.op, rows: ax(s.rows), cols: ax(s.cols), dan: d, ser };
    if (s.seq) return g; // じゅんばんどおり：いつも おなじ（くくの ひょう）
    if (s.op === '-' && Math.min(...g.rows) < Math.max(...g.cols)) continue; // 左の かずは 上の かず ぜんぶ いじょう
    if (s.max != null && (s.op === '×' ? Math.max(...g.rows) * Math.max(...g.cols) : Math.max(...g.rows) + Math.max(...g.cols)) > s.max) continue;
    if (s.ok && !s.ok(g)) continue;
    return g;
  }
}
function hyakuQ(st, d, jump, ser = 'H') {
  const prev = st.prev || {};
  let g, t = 0;
  do g = hyakuGen(d, ser); while (prev.hyaku && g.rows.join() === prev.hyaku.rows.join() && g.cols.join() === prev.hyaku.cols.join() && ++t < 50); // じゅんばんどおりの だんは まいかい おなじ
  // inp：マスの 入力（'i-j' → もじ）・fix：せいかいで ロック・ng：まちがい（赤）・miss：いちど でも まちがえた マス（コイン・れんぞくは つかない）
  const Q = { mode: ser === 'K' ? HYK : ser === 'U' ? HYU : 'hyaku', unit: 'hyaku', ser, dan: d, hyaku: g, terms: [], ops: [], mids: [], blank: -1, r: null, ans: null, a: null, b: null, c: null, op: null,
    inp: {}, fix: {}, ng: {}, missed: {}, sel: hyTargets(g)[0], firstOk: 0, t0: 0, paused: 0, time: 0, input: '', miss: 0, done: false, word: false, tri: false, pt: 0, tier: jump ? 1 : 0, jump, lucky: false, zoro: false };
  st.qSeen++; st.prev = Q;
  return Q;
}
// 第55弾：れんぞくタイムアタックの つぎの グリッド（まえと おなじ グリッドは 出さない）。だんは ない（だんの すすみには かぞえない）
export function taQ(st, op) {
  const prev = st.prev || {};
  let g, t = 0;
  do g = taGen(op); while (prev.hyaku && g.rows.join() === prev.hyaku.rows.join() && g.cols.join() === prev.hyaku.cols.join() && ++t < 50);
  const Q = { mode: HYT, unit: 'hyaku', ser: 'T', ta: op, dan: 0, hyaku: g, terms: [], ops: [], mids: [], blank: -1, r: null, ans: null, a: null, b: null, c: null, op: null,
    inp: {}, fix: {}, ng: {}, missed: {}, sel: '0-0', firstOk: 0, t0: 0, paused: 0, time: 0, input: '', miss: 0, done: false, word: false, tri: false, pt: 0, tier: st.hell ? 1 : 0, jump: st.hell ? 2 : 0, lucky: false, zoro: false };
  st.qSeen++; st.prev = Q;
  return Q;
}

// ==== 第50弾：フラッシュあんざん（そろばん式。docs/SANSU_ORIPA.md 50章）====
// 「スタート」で かずが 1つずつ 大きく 出る（きりかえ だけ。てんめつ・ストロボの えんしゅつは しない）→ ぜんぶ 出おわったら 数字の ボタンで ごうけいを こたえる。たしざん だけ
// ・となりあう かずは おなじに しない（きりかえ だけ なので、おなじ かずが つづくと 1つに 見える）
// ・F10 の「1〜19 まじり」：10〜19 が 2〜4こ・のこりは 1〜9
export const FL_DAN = [
  // 第52弾：テンポを はやく。第53弾：こすうは 6こ まで・はんいを やさしく（かんかくは 第52弾の まま）。big：10〜19 の こすう［さいしょう, さいだい］
  { n: 3, lo: 1, hi: 5, ms: 900 }, { n: 3, lo: 1, hi: 9, ms: 800 }, { n: 4, lo: 1, hi: 5, ms: 700 }, { n: 4, lo: 1, hi: 9, ms: 700 }, { n: 5, lo: 1, hi: 9, ms: 600 },
  { n: 5, lo: 1, hi: 9, ms: 500 }, { n: 6, lo: 1, hi: 9, ms: 500 }, { n: 6, lo: 1, hi: 9, ms: 400 }, { n: 5, lo: 1, hi: 19, ms: 400, big: [1, 2] }, { n: 6, lo: 1, hi: 19, ms: 300, big: [2, 3] },
];
export function flashGen(d) {
  const s = FL_DAN[Math.max(1, Math.min(FL_DAN.length, d)) - 1];
  for (;;) {
    let nums;
    if (s.big) { const k = rnd(s.big[0], s.big[1]); nums = Array.from({ length: s.n }, (_, i) => (i < k ? rnd(10, 19) : rnd(1, 9))); for (let i = nums.length - 1; i > 0; i--) { const j = rnd(0, i); [nums[i], nums[j]] = [nums[j], nums[i]]; } }
    else nums = Array.from({ length: s.n }, () => rnd(s.lo, s.hi));
    if (nums.some((x, i) => i && x === nums[i - 1])) continue; // となりと おなじ かずは つかわない
    return { nums, ms: s.ms, sum: nums.reduce((a, b) => a + b, 0), dan: d };
  }
}
function flashQ(st, d, jump) {
  const prev = st.prev || {};
  let g;
  do g = flashGen(d); while (prev.flash && g.nums.join() === prev.flash.nums.join());
  // ph：ready（「スタート」を まつ）→ show（かずを 出して いる）→ ans（こたえる）。ラッキー・ゾロめは ない（コインは だんの きほん × フィーバー・スーパーの ばいりつ）
  const Q = { mode: 'flash', unit: 'flash', dan: d, flash: g, ph: 'ready', idx: -1, terms: g.nums, ops: g.nums.slice(1).map(() => '+'), mids: [], blank: -1, r: g.sum, ans: g.sum,
    a: null, b: null, c: null, op: '+', input: '', miss: 0, done: false, word: false, tri: false, pt: 0, tier: jump ? 1 : 0, jump, lucky: false, zoro: false };
  st.qSeen++; st.prev = Q;
  return Q;
}

// ==== 第51弾：ナンプレ（数独。docs/SANSU_ORIPA.md 51章）====
// n×n（4×4：ブロック 2×2・6×6：ブロック 2×3（たて 2・よこ 3））。たて・よこ・ブロックで 1〜n が 1つずつ
// ・こたえ（ぜんぶ うまった ばん）：きまった かたちを、ブロックの 中の ぎょう・ブロックの ぎょう・ブロックの 中の れつ・ブロックの れつ・かずの いれかえ で まぜる
// ・あきマス：ばらばらの じゅんに 1つずつ あけて、こたえが 1つ だけ の ときだけ のこす。きめた かずに とどかなければ はじめから
export const NP_DAN = [
  { n: 4, br: 2, bc: 2, holes: 4 }, { n: 4, br: 2, bc: 2, holes: 6 }, { n: 4, br: 2, bc: 2, holes: 8 }, { n: 4, br: 2, bc: 2, holes: 10 }, { n: 4, br: 2, bc: 2, holes: 11 },
  { n: 6, br: 2, bc: 3, holes: 8 }, { n: 6, br: 2, bc: 3, holes: 12 }, { n: 6, br: 2, bc: 3, holes: 16 }, { n: 6, br: 2, bc: 3, holes: 20 }, { n: 6, br: 2, bc: 3, holes: 24 },
];
const shuf = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// ブロックの ばんごう（左上から よこに 0, 1, …）
export const npBox = (n, br, bc, r, c) => Math.floor(r / br) * (n / bc) + Math.floor(c / bc);
// こたえの ばん（n×n の 1〜n）
export function npSolution(n, br, bc) {
  const base = (r, c) => ((bc * (r % br) + Math.floor(r / br) + c) % n) + 1; // 正しい ばんの もと
  const bandsR = shuf([...Array(n / br).keys()]), stacks = shuf([...Array(n / bc).keys()]);
  const rows = bandsR.flatMap((b) => shuf([...Array(br).keys()]).map((i) => b * br + i));
  const cols = stacks.flatMap((s) => shuf([...Array(bc).keys()]).map((i) => s * bc + i));
  const dig = [0, ...shuf([...Array(n).keys()].map((x) => x + 1))];
  return rows.map((r) => cols.map((c) => dig[base(r, c)]));
}
// こたえの かず（limit まで かぞえる）。g：0 が あき
export function npCount(g, br, bc, limit = 2) {
  const n = g.length, a = g.map((r) => r.slice());
  const ok = (r, c, v) => { for (let i = 0; i < n; i++) if (a[r][i] === v || a[i][c] === v) return false; const r0 = r - (r % br), c0 = c - (c % bc); for (let i = 0; i < br; i++) for (let j = 0; j < bc; j++) if (a[r0 + i][c0 + j] === v) return false; return true; };
  let cnt = 0;
  const go = () => {
    let br0 = -1, bc0 = -1, best = null;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!a[r][c]) { const cand = []; for (let v = 1; v <= n; v++) if (ok(r, c, v)) cand.push(v); if (!best || cand.length < best.length) { best = cand; br0 = r; bc0 = c; } }
    if (!best) { cnt++; return; }
    for (const v of best) { a[br0][bc0] = v; go(); a[br0][bc0] = 0; if (cnt >= limit) return; }
  };
  go();
  return cnt;
}
export function nanpureGen(d) {
  const s = NP_DAN[Math.max(1, Math.min(NP_DAN.length, d)) - 1];
  for (;;) {
    const sol = npSolution(s.n, s.br, s.bc), g = sol.map((r) => r.slice());
    let left = s.holes;
    for (const p of shuf([...Array(s.n * s.n).keys()])) {
      if (!left) break;
      const r = Math.floor(p / s.n), c = p % s.n, v = g[r][c];
      g[r][c] = 0;
      if (npCount(g, s.br, s.bc) === 1) left--; else g[r][c] = v;
    }
    if (!left) return { n: s.n, br: s.br, bc: s.bc, holes: s.holes, givens: g, sol, dan: d };
  }
}
function nanpureQ(st, d, jump) {
  const prev = st.prev || {};
  let g;
  do g = nanpureGen(d); while (prev.nanpure && JSON.stringify(g.givens) === JSON.stringify(prev.nanpure.givens));
  // inp：あきマスの 入力（'r-c' → もじ）・fix：こたえあわせで あって いた（みどりで ロック）・ng：ちがって いた（赤。なおせる）
  const sel = (() => { for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) if (!g.givens[r][c]) return `${r}-${c}`; return null; })();
  const Q = { mode: 'nanpure', unit: 'nanpure', dan: d, nanpure: g, inp: {}, fix: {}, ng: {}, sel, terms: [], ops: [], mids: [], blank: -1, r: null, ans: null, a: null, b: null, c: null, op: null,
    input: '', miss: 0, done: false, word: false, tri: false, pt: 0, tier: jump ? 1 : 0, jump, lucky: false, zoro: false };
  st.qSeen++; st.prev = Q;
  return Q;
}

// ==== 第60弾：なんばんめ（O1〜O8。docs/SANSU_ORIPA.md 60章）====
// ① だいじな ことば → ② ずを つくる（じぶんで ○●を ならべる）→ ③ しきを つくる（文の 中の かずと「1」を タップ）→ ④ けいさん
// ず（fig）：P ＝ ひとの ならび（左が まえ・右が うしろ）。o：ほかの ひと・m：その ひと（オレンジの ●）・b：2人め（あおい ●）
//            T ＝ ものの ならび（だん3 だけ。うえの だん）。t：もの（□）・s：その ひとが すわる／のる もの（■）
// はんていは ならびの ながさと しるし（m・b・s）の ばしょ だけ（ordFigOk）。ならびは どれも 15こ まで（OD_MAX）
// こたえは みんな 0 いじょう・とちゅうも マイナスに ならない。文の 中の かずは かさならない（wordGen と おなじ）
export const OD_MAX = 15;
export const OD_MARK = { P: ['m', 'b'], T: ['s'] }; // しるしの チップ（ばしょを はんていする）
const OD_PLAIN = { P: 'o', T: 't' };
const OD_ROW = { o: 'P', m: 'P', b: 'P', t: 'T', s: 'T' };
export const odRow = (k) => OD_ROW[k]; // チップの しゅるい → 入る ならび
export const OD_CHIPS = ['o', 'm', 'b', 't', 's']; // パレットの ならび
const ODN = ['ゆいさん', 'そうたさん', 'はなさん', 'けんたさん', 'りこさん', 'ゆうとさん', 'みおさん', 'はるとさん'];
const odNames = () => { const a = pick(ODN); let b; do b = pick(ODN); while (b === a); return [a, b]; };
const odLine = (n, at = {}) => Array.from({ length: Math.max(0, n) }, (_, i) => at[i] || 'o').join(''); // ひとの ならび（at：{ ばしょ: しるし }）
const P1 = (P, who) => ({ fig: { T: '', P }, who });
const OD_THING = [['いす', 'きゃく', 'すわりました', 'すわって', 'たって'], ['じてんしゃ', 'だい', 'のりました', 'のって', 'あるいて']];
// かたち（ok：かずの じょうけん。みたさなければ つくりなおす）
const OD_T = {
  // だん1：まえに なんにん ⇔ なんばんめ（その ひとは れつの いちばん うしろ）
  o1a: () => { const [A] = odNames(), n = rnd(1, 9); return { t: `${A}は れつの いちばん うしろに ならびました。 ${A}の [まえに] ${n}にん います。 ${A}は [まえから] なんばんめ ですか。`, u: 'ばんめ', sol: T([n, 1], ['+']), ...P1(odLine(n + 1, { [n]: 'm' }), { m: A }) }; },
  o1b: () => { const [A] = odNames(), k = rnd(2, 10); return { t: `${A}は れつの いちばん うしろに ならんで います。 ${A}は [まえから] ${k}ばんめ です。 ${A}の [まえには] なんにん いますか。`, u: 'にん', sol: T([k, 1], ['-']), ...P1(odLine(k, { [k - 1]: 'm' }), { m: A }) }; },
  // だん2：ぜんぶの かずと なんばんめ
  o2a: () => { const [A] = odNames(), k = rnd(2, 9), m = rnd(1, 6); return { t: `こどもが ならんで います。 ${A}は [まえから] ${k}ばんめ です。 ${A}の [うしろに] ${m}にん います。 こどもは [みんなで] なんにん ですか。`, u: 'にん', sol: T([k, m], ['+']), ...P1(odLine(k + m, { [k - 1]: 'm' }), { m: A }), ok: k + m <= 12 }; },
  o2b: () => { const [A] = odNames(), N = rnd(5, 12), k = rnd(2, N - 1); return { t: `こどもが ${N}にん ならんで います。 ${A}は [まえから] ${k}ばんめ です。 ${A}の [うしろには] なんにん いますか。`, u: 'にん', sol: T([N, k], ['-']), ...P1(odLine(N, { [k - 1]: 'm' }), { m: A }) }; },
  // だん3：ものと ひと（図は 2だん：うえ □ もの・した ○ ひと）
  o3a: () => { const [th, u, v] = pick(OD_THING), A = rnd(4, 12), B = rnd(1, A - 1); return { t: `${th}が ${A}${u} あります。 こどもが ${B}にん [${v}]。 [あいて]いる ${th}は なん${u} ですか。`, u, sol: T([A, B], ['-']), fig: { T: 't'.repeat(A), P: 'o'.repeat(B) }, who: { t: th } }; },
  o3b: () => { const [th, , , v, w] = pick(OD_THING), A = rnd(2, 8), B = rnd(1, 6); return { t: `${th}に こどもが ${A}にん ${v} います。 ${B}にん [${w}] います。 こどもは [みんなで] なんにん ですか。`, u: 'にん', sol: T([A, B], ['+']), fig: { T: 't'.repeat(A), P: 'o'.repeat(A + B) }, who: { t: th }, ok: A + B <= 12 }; },
  // だん4：うしろから なんばんめ ⇔ まえから なんばんめ（N − k ＋ 1）
  o4a: () => { const [A] = odNames(), N = rnd(6, 15), k = rnd(2, N - 1); return { t: `こどもが ${N}にん ならんで います。 ${A}は [うしろから] ${k}ばんめ です。 ${A}は [まえから] なんばんめ ですか。`, u: 'ばんめ', sol: T([N, k, 1], ['-', '+']), ...P1(odLine(N, { [N - k]: 'm' }), { m: A }) }; },
  o4b: () => { const [A] = odNames(), N = rnd(6, 15), k = rnd(2, N - 1); return { t: `こどもが ${N}にん ならんで います。 ${A}は [まえから] ${k}ばんめ です。 ${A}は [うしろから] なんばんめ ですか。`, u: 'ばんめ', sol: T([N, k, 1], ['-', '+']), ...P1(odLine(N, { [k - 1]: 'm' }), { m: A }) }; },
  // だん5：まえからと うしろから（おなじ ひと）→ ふたりぶん かぞえない（a ＋ b − 1）
  o5: () => {
    const [A] = odNames(), a = rnd(2, 9), b = rnd(2, 9), f = rnd(0, 1);
    const t = f ? `こどもが ならんで います。 ${A}は [うしろから] ${b}ばんめで、 [まえから] ${a}ばんめ です。 こどもは [みんなで] なんにん ですか。` : `こどもが ならんで います。 ${A}は [まえから] ${a}ばんめで、 [うしろから] ${b}ばんめ です。 こどもは [みんなで] なんにん ですか。`;
    return { t, u: 'にん', sol: T(f ? [b, a, 1] : [a, b, 1], ['+', '-']), ...P1(odLine(a + b - 1, { [a - 1]: 'm' }), { m: A }), ok: a + b - 1 <= OD_MAX };
  },
  // だん6：ふたりの あいだ（2人めの マーカー）
  o6a: () => { const [A, B] = odNames(), N = rnd(6, 15), p = rnd(1, N), q = rnd(1, N); return { t: `こどもが ${N}にん ならんで います。 ${A}は [まえから] ${p}ばんめ、 ${B}は [まえから] ${q}ばんめ です。 ふたりの [あいだに] なんにん いますか。`, u: 'にん', sol: T([Math.max(p, q), Math.min(p, q), 1], ['-', '-']), ...P1(odLine(N, { [p - 1]: 'm', [q - 1]: 'b' }), { m: A, b: B }), ok: Math.abs(p - q) >= 2 }; },
  o6b: () => { const [A, B] = odNames(), N = rnd(6, 15), a = rnd(1, 8), c = rnd(1, 8); return { t: `こどもが ${N}にん ならんで います。 ${A}は [まえから] ${a}ばんめ です。 ${B}は ${A}より [うしろ]に いて、 ふたりの [あいだには] ${c}にん います。 ${B}は [まえから] なんばんめ ですか。`, u: 'ばんめ', sol: T([a, c, 1], ['+', '+']), ...P1(odLine(N, { [a - 1]: 'm', [a + c]: 'b' }), { m: A, b: B }), ok: a + c + 1 <= N }; },
  // だん7：りょうはしと あいだ（a ＋ c ＋ b）。ぎゃくむき（ぜんぶと 2つの ぶぶんから のこりの 1つ）も まぜる
  o7a: () => { const [A, B] = odNames(), a = rnd(1, 7), b = rnd(1, 7), c = rnd(1, 7); return { t: `こどもが ならんで います。 ${A}は [まえから] ${a}ばんめ、 ${B}は [うしろから] ${b}ばんめ です。 ふたりの [あいだに] ${c}にん います。 こどもは [みんなで] なんにん ですか。`, u: 'にん', sol: T([a, c, b], ['+', '+']), ...P1(odLine(a + c + b, { [a - 1]: 'm', [a + c]: 'b' }), { m: A, b: B }), ok: a + b + c <= OD_MAX }; },
  o7b: () => {
    const [A, B] = odNames(), a = rnd(1, 7), b = rnd(1, 7), c = rnd(1, 7), N = a + b + c, ask = pick(['c', 'a', 'b']), head = `こどもが ${N}にん ならんで います。`;
    const t = ask === 'c' ? `${head} ${A}は [まえから] ${a}ばんめ、 ${B}は [うしろから] ${b}ばんめ です。 ふたりの [あいだには] なんにん いますか。`
      : ask === 'a' ? `${head} ${B}は [うしろから] ${b}ばんめ です。 ${A}は ${B}より [まえ]に いて、 ふたりの [あいだには] ${c}にん います。 ${A}は [まえから] なんばんめ ですか。`
      : `${head} ${A}は [まえから] ${a}ばんめ です。 ${B}は ${A}より [うしろ]に いて、 ふたりの [あいだには] ${c}にん います。 ${B}は [うしろから] なんばんめ ですか。`;
    return { t, u: ask === 'c' ? 'にん' : 'ばんめ', sol: T(ask === 'c' ? [N, a, b] : ask === 'a' ? [N, b, c] : [N, a, c], ['-', '-']), ...P1(odLine(N, { [a - 1]: 'm', [a + c]: 'b' }), { m: A, b: B }), ok: N <= OD_MAX };
  },
  // だん8：ならびが かわる（図は はじめの ならび）。まえの ひとが はなれる → まえに つめる（k − m。1ばんめより まえには ならない）／うしろに くる → ばんめは かわらない・ぜんぶが ふえる
  o8a: () => { const [A] = odNames(), N = rnd(6, 15), k = rnd(3, N), m = rnd(1, k - 1); return { t: `こどもが ${N}にん ならんで います。 ${A}は [まえから] ${k}ばんめ です。 ${A}より まえの ${m}にんが れつから [はなれました]。 ${A}は [まえから] なんばんめに なりましたか。`, u: 'ばんめ', sol: T([k, m], ['-']), ...P1(odLine(N, { [k - 1]: 'm' }), { m: A }), ok: k - m >= 1 }; },
  o8b: () => { const [A] = odNames(), N = rnd(4, 13), m = rnd(1, 6), k = rnd(1, N); return { t: `こどもが ${N}にん ならんで います。 ${A}は [まえから] ${k}ばんめ です。 れつの [うしろに] ${m}にん [きました]。 こどもは [みんなで] なんにんに なりましたか。`, u: 'にん', sol: T([N, m], ['+']), ...P1(odLine(N, { [k - 1]: 'm' }), { m: A }), ok: N + m <= OD_MAX }; },
};
// だんごとの かたち（O1〜O8。だん9・10 は ない）
export const OD_DAN = [['o1a', 'o1b'], ['o2a', 'o2b'], ['o3a', 'o3b'], ['o4a', 'o4b'], ['o5'], ['o6a', 'o6b'], ['o7a', 'o7b'], ['o8a', 'o8b']];
// パレットに 出す チップ：その もんだいの ずに ある しゅるい だけ（○・□ は ならびが あれば いつも）
export const ordPal = (fig) => OD_CHIPS.filter((k) => (k === 'o' ? !!fig.P : k === 't' ? !!fig.T : (fig[OD_ROW[k]] || '').includes(k)));
const odNorm = (s, r) => [...(Array.isArray(s) ? s.join('') : s || '')].map((k) => (OD_MARK[r].includes(k) ? k : OD_PLAIN[r])).join('');
// こどもの ず（got：{ P, T }。もじれつ か はいれつ）が あって いるか：ならびの ながさと しるしの ばしょ だけを みる
export const ordFigOk = (want, got) => ['P', 'T'].every((r) => odNorm(got?.[r], r) === odNorm(want[r], r));
// 2かい まちがえた ときに ひからせる ばしょ：しるしの ばしょ（しるしの ない ならびは さいごの ばしょ）
export const ordHint = (want) => Object.fromEntries(['P', 'T'].map((r) => { const s = want[r] || '', at = [...s].map((k, i) => (OD_MARK[r].includes(k) ? i : -1)).filter((i) => i >= 0); return [r, at.length || !s ? at : [s.length - 1]]; }));
// なんばんめの もんだいを 1つ つくる（node で テストできる）
export function ordGen(dan) {
  const d = Math.max(1, Math.min(OD_DAN.length, Math.floor(+dan) || 1)), type = pick(OD_DAN[d - 1]);
  for (;;) {
    const w = OD_T[type]();
    if (w.ok === false || !w.fig.P.length || w.fig.P.length > OD_MAX || w.fig.T.length > OD_MAX) continue;
    const e = evalTerms(w.sol.terms, w.sol.ops);
    if (e.r < 0 || e.mids.some((x) => x < 0)) continue;
    const toks = tokenize(w.t), nums = toks.filter((x) => x.n != null).map((x) => x.n);
    if (new Set(nums).size !== nums.length) continue; // おなじ かずが 2つ ある 文は わかりにくいので つくりなおす
    return { type, dan: d, text: w.t, u: w.u, sol: { terms: w.sol.terms, ops: w.sol.ops }, ans: e.r, mids: e.mids, extra: nums.filter((x) => !w.sol.terms.includes(x)), toks, nums, opsAvail: ['+', '-'], fig: w.fig, who: w.who || {}, pal: ordPal(w.fig) };
  }
}
function ordQ(st, d, jump) {
  let g; const prev = st.prev || {};
  do g = ordGen(d); while (g.text === prev.text);
  const s = g.sol;
  const Q = { mode: 'ord', unit: 'ord', dan: d, ord: true, word: false, tri: s.terms.length === 3, text: g.text, type: g.type, sol: s, ans: g.ans, mids: g.mids, extra: g.extra, nums: g.nums, opsAvail: g.opsAvail, u: g.u,
    fig: g.fig, pal: g.pal, who: g.who, mine: { P: [], T: [] }, fbad: 0, // mine：こどもが つくって いる ず・fbad：ずの まちがい
    terms: s.terms, ops: s.ops, r: g.ans, blank: -1, a: s.terms[0], b: s.terms[1], c: s.terms[2], op: s.ops[0], o1: s.ops[0], o2: s.ops[1], mid: g.mids[0],
    input: '', miss: 0, done: false, pt: 0, tier: jump ? 1 : 0, jump, step: 1, bad: 0, build: [], zoro: false }; // 第63弾：ことばの ステップ（step 0）は なくした。step 1 ず → step 2 こたえ
  Q.kw = []; Q.toks = g.toks.map((t) => { if (t.k) Q.kw.push(t.k); return t; });
  Q.lucky = !jump && Math.random() < LUCKY_RATE;
  st.qSeen++;
  st.prev = Q;
  return Q;
}
