// さんすうオリパ（Mathematics of the Gathering〜さんすうオリパ〜）専用の Google Apps Script ウェブアプリ（2026-12-02 第31弾。gas/README.md）
// ・この プロジェクトは オリパ だけ：本編（マスマティック・ザ・ギャザリング）の サーバーの きのうは 入って いない（本編の GAS は gas-main/）
// ・ゲームは oripa.html（node tools/build_gas.mjs で つくる 1ファイル版）。URL は そのまま（/exec でも ?app=oripa でも オリパが ひらく）
// ・データは この スクリプトが ついている スプレッドシートに おく：せってい・かんりしゃ・ひきつぎ（セーブ）・ゲーム本体
//   QR たいせんの ゆうびんうけ・リアルタイムたいせんの へやは シートでは なく キャッシュに おく
// ・学内（ドメイン内）だけに 公開する。ひらいた 人の 学校アカウントで 先生（かんりしゃ）か どうかと、セーブの もちぬしを 見わける
//   シートには 子どもの メールアドレスは 書かない（セーブの 行は 読めない 番号 ＋「:oripa」）
// ・【たいせつ】セーブは「ひきつぎ」シートの 行と、スクリプト プロパティ SALT（読めない 番号の たね）で よむ。
//   プロジェクトや スプレッドシートを つくりなおすと SALT と シートが かわって、いままでの セーブが よめなく なる。
//   かならず「いまの プロジェクトの Code.gs を はりかえる」こと（who_・saveTo_・saveOf_ は まえの 版と おなじ 書きかた）
function doGet(e) { return oripaPage_(); } // いつも オリパ（?app=oripa が ついて いても いなくても）

// さんすうオリパ（?app=oripa）の 画面：clasp で 上げた oripa.html か、「ゲームを 最新に する」で とった ほうが 新しければ そちら
function oripaPage_() {
  var h = oripaGame_(), out = null;
  if (h) out = HtmlService.createHtmlOutput(h);
  else {
    try { out = HtmlService.createHtmlOutputFromFile('oripa'); } catch (err) {
      var h2 = oripaGame_(true);
      if (!h2) return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px">じゅんびちゅう です。先生は スクリプトの エディタで 関数 <b>mtgAdminUpdate</b> を 1回 実行して ください（GitHub から さんすうオリパを とって きます）。</p>');
      out = HtmlService.createHtmlOutput(h2);
    }
  }
  out.setTitle('Mathematics of the Gathering〜さんすうオリパ〜').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  out.addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
  try { out.addMetaTag('apple-mobile-web-app-capable', 'yes'); } catch (err) { /* なくても うごく */ }
  try { out.addMetaTag('apple-mobile-web-app-title', 'さんすうオリパ'); } catch (err) { /* なくても うごく */ }
  return out;
}

// カードの 点数と 色（build_gas.mjs が js/data/cards.js から 書きこむ）。リアルタイムたいせんの デッキの チェックに つかう
var CARDS = /*CARDS*/{};
var SERVER_VER = /*SERVER*/'';   // サーバーの しくみの 版（tools/gas_Code.gs の ハッシュ）。oripa.html と あって いないと 最新に できない
var ORIPA_BUILT = /*ORIPA_BUILT*/0; // oripa.html を つくった 時刻（build_gas.mjs）
var LEARN_CARDS = /*LEARN*/[]; // 第43弾：がくしゅうモードで あつめられる カード（おためしパックの プール ＋ とくべつ枠の レジェンド。がくしゅうモードの バインダーと おなじ はんい。build_gas.mjs）
var TCG_CARDS = /*TCG*/[]; // 第43弾：オリパで あつめられる カード（ぜんぶの パック ＋ おためしの プール。本編 だけの カードは 入れない。build_gas.mjs）
var NAME_A = 20, NAME_B = 20; // なまえの 定型語の 数（js/ui/online.js の NAME_A・NAME_B）
var DECK_SIZE = 20, CAPACITY = 30, CAP_MAX = 40; // デッキの きまり（リアルタイムたいせん）
var POINTS = { w: 2, d: 1, l: -1 };  // リアルタイムたいせんの けっかの しゅるい（かち・ひきわけ・まけ）
var JST = 9 * 3600 * 1000;
var SAVE_CELL = 45000;              // ひきつぎ：1マスに 入れる 文字数（1マスの 上限は 5万字）
var SAVE_MAX = 40 * SAVE_CELL;      // ひきつぎの 大きさの 上限（約 1.8MB）

// ───── スプレッドシート ─────
// [シートの なまえ, 見出し]。どの シートも 書式は「書式なしテキスト」（ID や 日時が 勝手に 数や 日付に ならないように）
// まえの 版（本編 いっしょ）で できた ほかの シート（ゴースト・ランキング など）は つかわない（けさない。そのまま のこる）
var SHEETS = {
  conf: ['せってい', ['こうもく', 'あたい', 'せつめい']],
  admin: ['かんりしゃ', ['メールアドレス', 'メモ']],
  save: ['ひきつぎ', ['ひと', '日時', 'おおきさ', 'データ']],
  rw: ['ごほうび', ['コード', '発行した 日時', 'しゅるい', 'かず', 'つかえる まで', '発行した 先生（読めない 番号）']], // 第40弾：先生が 発行した ごほうびの コード
  rwGot: ['ごほうびの うけとり', ['コード', '発行した 日時', 'ひと（読めない 番号）', 'うけとった 日時']], // 第40弾：だれが どの コードを うけとったか（1人 1回）
  ev: ['ミニイベント', ['ID', 'たんげん', 'はじまり', 'おわり', 'ばいりつ', 'つくった 日時', 'つくった 先生（読めない 番号）']], // 第57弾：先生が つくった ミニイベント（○日〜○日、○○で コイン ○ばい）
  tabi: ['たびびとの あいことば', ['あいことば', '発行した 日時', 'つかえる まで', '発行した 先生（読めない 番号）']], // 第58弾：「たびびとの ちょうせん」を ひらく あいことば
  tabiGot: ['たびびとの あいことばの うけとり', ['あいことば', '発行した 日時', 'ひと（読めない 番号）', 'つかった 日時']], // 第58弾：だれが どの あいことばを つかったか（1人 1回）
  game: ['ゲーム本体', ['index', 'cards', 'oripa']] // GitHub から とった さんすうオリパ（3れつめ。45000字ずつ 下へ）。1・2れつめは まえの 版の なごり（つかわない）。さわらない
};
// せってい シートの こうもく：[キー, はじめの あたい, せつめい]
var CONF = [
  ['読みこみ元', 'main', '「ゲームを 最新に する」で さんすうオリパを とる GitHub の ブランチ（ふつうは main）']
];

// データを おく スプレッドシート。スクリプト プロパティ SHEET_ID が あれば その シート（学校の アカウントの ドライブに おく とき）、
// なければ スクリプトが ついて いる シート
var BOOK_ = null;
function book_() {
  if (BOOK_) return BOOK_;
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(String(id).trim()) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('スプレッドシートが ない');
  return (BOOK_ = ss);
}
var SH_ = {};
function sh_(k) {
  if (SH_[k]) return SH_[k];
  var d = SHEETS[k], ss = book_(), s = ss.getSheetByName(d[0]);
  if (!s) {
    s = ss.insertSheet(d[0]);
    var w = k === 'save' ? 4 + SAVE_MAX / SAVE_CELL : d[1].length;
    if (s.getMaxColumns() < w) s.insertColumnsAfter(s.getMaxColumns(), w - s.getMaxColumns());
    s.getRange(1, 1, s.getMaxRows(), w).setNumberFormat('@');
    s.getRange(1, 1, 1, d[1].length).setValues([d[1]]).setFontWeight('bold');
    s.setFrozenRows(1);
    if (k === 'conf') s.getRange(2, 1, CONF.length, 3).setValues(CONF);
    if (k === 'game') { if (s.getMaxRows() < 150) s.insertRowsAfter(s.getMaxRows(), 150 - s.getMaxRows()); s.getRange(1, 1, s.getMaxRows(), 3).setNumberFormat('@'); try { s.hideSheet(); } catch (err) { /* みえても よい */ } }
  }
  SH_[k] = s;
  return s;
}
// データの 行（見出しの 下）。[ [セル…] … ]
function rows_(k) {
  var s = sh_(k), n = s.getLastRow(), w = Math.max(s.getLastColumn(), SHEETS[k][1].length);
  return n < 2 ? [] : s.getRange(2, 1, n - 1, w).getValues();
}
function put_(k, i, row) { var r = sh_(k).getRange(i + 2, 1, 1, row.length); r.setNumberFormat('@'); r.setValues([row.map(str_)]); } // i：データの 何行目（0から）
function add_(k, row) {
  var s = sh_(k), n = Math.max(s.getLastRow(), 1);
  if (n + 1 > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 500); // シートの 行が たりなく なったら ふやす（書式は put_ で つける）
  put_(k, n - 1, row);
}
function str_(v) { return v === null || v === undefined ? '' : String(v); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
// 日時は「2026/10/27 15:00:00」（日本時間）で 書く
function time_(ms) { return Utilities.formatDate(new Date(ms), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss'); }
function ms_(v) {
  if (v instanceof Date) return v.getTime();
  var m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})(?:\D+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v || ''));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - JST : 0;
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// せってい（5分 おぼえておく。先生が かえたら すぐ わすれる）
function conf_() {
  var c = CacheService.getScriptCache(), v = c.get('conf');
  if (v) return JSON.parse(v);
  var o = {};
  CONF.forEach(function (r) { o[r[0]] = r[1]; });
  rows_('conf').forEach(function (r) { if (r[0]) o[String(r[0])] = str_(r[1]); });
  c.put('conf', JSON.stringify(o), 300);
  return o;
}

// ───── ひと（学校アカウント）─────
// メールアドレスは シートに 書かない。ひきつぎ・あいことばの 記録には 読めない 番号（ハッシュ）を つかう
function email_() { try { return String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (err) { return ''; } }
function owner_() { try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (err) { return ''; } }
function who_() {
  var e = email_();
  if (!e) return '';
  var p = PropertiesService.getScriptProperties(), salt = p.getProperty('SALT');
  if (!salt) { salt = Utilities.getUuid(); p.setProperty('SALT', salt); }
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + e).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 24);
}
// 先生（かんりしゃ）：この スクリプトを デプロイした 人と、かんりしゃ シートに 書いた 人
function isAdmin_() {
  var e = email_();
  if (!e) return false;
  if (e === owner_()) return true;
  return rows_('admin').some(function (r) { return String(r[0]).trim().toLowerCase() === e; });
}
function needAdmin_() { if (!isAdmin_()) throw new Error('先生だけが つかえる'); }

// ───── はじめに よぶ：先生か どうか ─────
// → { admin, login }（オリパは admin だけ つかう。js/ui/oripa-gas.js）
function mtgConfig() { return { admin: isAdmin_(), login: !!who_() }; }

// ───── デッキ・なまえの チェック（リアルタイムたいせん）─────
function idOk_(id) { return /^[1-6]-[0-9a-f]{8}$/.test(String(id || '')); }
// デッキが ルールどおりか（20まい・30点まで・2色まで。旗が あれば その 3色まで。きほんカードは 0点）
function checkDeck_(d) {
  if (!Array.isArray(d) || d.length !== DECK_SIZE) throw new Error('デッキは 20まい');
  var pts = 0, colors = {}, count = {}, banner = null;
  for (var i = 0; i < d.length; i++) {
    var c = cards_()[d[i]];
    if (!c) throw new Error('しらない カード');
    pts += c[0];
    if (c[2]) banner = c[2];
    for (var k = 0; k < c[1].length; k++) colors[c[1].charAt(k)] = 1;
    count[d[i]] = (count[d[i]] || 0) + 1;
    if (c[0] > 0 && count[d[i]] > 8) throw new Error('おなじ カードが おおすぎる');
  }
  if (pts > CAP_MAX) throw new Error('点数が おおすぎる'); // ゴーストの デッキ（とうの 上の 階ほど 点が ふえる）
  var cs = Object.keys(colors);
  if (cs.length > 2 && !(banner && cs.length <= 3 && cs.every(function (k) { return banner.indexOf(k) >= 0; }))) throw new Error('色が おおすぎる');
  return d.map(String);
}
function checkName_(n) {
  if (!Array.isArray(n) || n.length !== 2) return [0, 0];
  var a = Math.floor(Number(n[0])), b = Math.floor(Number(n[1]));
  return [a >= 0 && a < NAME_A ? a : 0, b >= 0 && b < NAME_B ? b : 0];
}
function findRow_(k, id) { var list = rows_(k); for (var i = 0; i < list.length; i++) if (String(list[i][0]) === id) return { i: i, r: list[i] }; return null; }

// ───── リアルタイムたいせん（js/ui/rt.js・docs/REALTIME_PVP.md）─────
// あいことば（4けたの すうじ）の へやで、ふたりが その場で かわりばんこに たたかう。WebSocket は ないので、画面が 2〜3秒ごとに mtgRtSync を よぶ
// へやは キャッシュ（CacheService）だけに おく（シートには 書かない。はやい・じどうで きえる）。シートには 書かない
//   rt:<あいことば>            … へや { c, st: 'wait'|'play'|'over', at, h: せき, g: せき, seed, first, t0, claim, res, pts }。せき ＝ { k: ひみつの 番号, d: デッキ, n: なまえ, i: デッキID }
//   rt:<あいことば>:<h|g>:n    … その 人が おくった そうさの 数
//   rt:<あいことば>:<h|g>:o<k> … そうさ（RT_CHUNK こずつ）。書くのは 本人だけ なので ロックは いらない
//   rt:<あいことば>:<h|g>:s    … さいごに mtgRtSync を よんだ 時刻（あいてが いるかを 見る）
var RT_WAIT = 10 * 60 * 1000; // まちあい：だれも こないまま 10分 たったら へやを けす
var RT_LIFE = 2 * 3600;       // たいせん中の へやを おぼえて おく 秒（おわったら そうさは すぐ けす。キャッシュは ぜんぶで 1000こ まで）
var RT_KEEP = 15 * 60;        // おわった へやを のこす 秒（けっかを 読む ため）
var RT_AWAY = 45 * 1000;      // あいてが これだけ しずかなら「いなく なった」と いえる
var RT_CLAIM = 30 * 1000;     // かたほう だけが けっかを おくって きた とき、これだけ まって きめる
var RT_CHUNK = 40, RT_OPS_MAX = 4000, RT_OP_LEN = 1500, RT_SEND_MAX = 40;
function rtCode_(c) { c = String(c == null ? '' : c); return /^\d{4}$/.test(c) ? c : ''; }
function rtGet_(c) { var v = CacheService.getScriptCache().get('rt:' + c); return v ? JSON.parse(v) : null; }
function rtPut_(m) { CacheService.getScriptCache().put('rt:' + m.c, JSON.stringify(m), m.st === 'wait' ? RT_WAIT / 1000 + 30 : m.st === 'over' ? RT_KEEP : RT_LIFE); }
function rtDrop_(c) { CacheService.getScriptCache().remove('rt:' + c); }
// せき：デッキは ゴーストと おなじ きまりで しらべる（しらない カード・21まい・点や 色の こえすぎは うけとらない）
function rtSeat_(q) { return { k: Utilities.getUuid().replace(/-/g, ''), d: checkDeck_(q && q.d), n: checkName_(q && q.n), i: idOk_(q && q.i) ? String(q.i) : '' }; }
function rtSide_(m, k) { k = String(k || ''); if (k && m.h && m.h.k === k) return 'h'; if (k && m.g && m.g.k === k) return 'g'; throw new Error('この へやには 入って いない'); }
function rtOther_(side) { return side === 'h' ? 'g' : 'h'; }
// 画面に かえす もの（あいての ひみつの 番号は 出さない）
function rtOut_(m, side) {
  var o = { st: m.st, c: m.c, side: side };
  if (m.st === 'wait') { o.left = Math.max(0, m.at + RT_WAIT - Date.now()); return o; }
  var foe = m[rtOther_(side)];
  o.seed = m.seed; o.first = m.first; o.foe = { d: foe.d, n: foe.n };
  if (m.res) { o.res = m.res; o.pts = m.pts && side in m.pts ? m.pts[side] : null; }
  return o;
}
// へやを つくる：{ d: [カードID×20], n: [なまえ, なまえ], i: デッキID（なくても よい） } → { c: あいことば, k: ひみつの 番号 }
function mtgRtCreate(q) {
  var seat = rtSeat_(q);
  return withLock_(function () {
    for (var t = 0; t < 40; t++) {
      var c = ('000' + Math.floor(Math.random() * 10000)).slice(-4);
      if (rtGet_(c)) continue;
      rtPut_({ c: c, st: 'wait', at: Date.now(), h: seat, g: null });
      return { c: c, k: seat.k };
    }
    throw new Error('いまは へやが いっぱい。すこし まってね');
  });
}
// あいことばで 入る：{ c, d, n, i } → { k, st: 'play', side: 'g', seed, first: 'h'|'g', foe: { d, n } }。先手は サーバーが きめる
function mtgRtJoin(q) {
  var c = rtCode_(q && q.c);
  if (!c) throw new Error('あいことばは 4けたの すうじ');
  var seat = rtSeat_(q);
  return withLock_(function () {
    var m = rtGet_(c), now = Date.now();
    if (m && m.st === 'wait' && now - m.at > RT_WAIT) { rtDrop_(c); m = null; }
    if (!m) throw new Error('その あいことばの へやは ない（10分 たつと きえる）');
    if (m.st !== 'wait') throw new Error('その へやは もう はじまって いる');
    m.g = seat; m.st = 'play'; m.t0 = now;
    m.seed = Math.floor(Math.random() * 1e9);
    m.first = Math.random() < 0.5 ? 'h' : 'g';
    rtPut_(m);
    CacheService.getScriptCache().put('rt:' + c + ':g:s', String(now), RT_LIFE);
    var o = rtOut_(m, 'g'); o.k = seat.k;
    return o;
  });
}
// そうさ 1つ：{ n: 通し番号, e: [なにを したか], a: [えらんだ こたえ], h: たしかめの 数 }。なかみは 見ない（大きさだけ しらべる）
function rtOp_(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.e) || !Array.isArray(x.a)) return null;
  var o = { n: Math.floor(Number(x.n)), e: x.e, a: x.a, h: String(x.h || '').slice(0, 16) };
  return o.n >= 0 && JSON.stringify(o).length <= RT_OP_LEN ? o : null;
}
// かたほう だけが けっかを おくって きて、あいてが RT_CLAIM たっても おくって こない：その けっかで きめる（ロックの 中で よぶ）
function rtLate_(m, now) {
  if (m.st !== 'play' || !m.claim) return false;
  var ks = Object.keys(m.claim);
  if (ks.length !== 1 || now - m.claim[ks[0]].at < RT_CLAIM) return false;
  var r = m.claim[ks[0]].r;
  rtFinish_(m, { w: r === 'd' ? 'd' : r === 'w' ? ks[0] : rtOther_(ks[0]), why: 'play' });
  return true;
}
// けっかを きめる（ロックの 中で よぶ）。res ＝ { w: 'h'|'g'（かった がわ）|'d'（ひきわけ）|'x'（しょうぶなし）, why }
function rtFinish_(m, res) {
  m.st = 'over'; m.res = res; m.pts = {};
  // 本編の「デッキの点」（ぼうけんの デッキ）は オリパ専用の この プロジェクトには ない：点は つけない
  rtPut_(m);
  // そうさの きろくは もう いらない（キャッシュの 数を あけて おく）
  var cache = CacheService.getScriptCache(), keys = [];
  ['h', 'g'].forEach(function (side) {
    var base = 'rt:' + m.c + ':' + side + ':', n = num_(cache.get(base + 'n'));
    keys.push(base + 'n', base + 's');
    for (var k = 0; k <= Math.floor(n / RT_CHUNK); k++) keys.push(base + 'o' + k);
  });
  cache.removeAll(keys);
}
// 2〜3秒ごとに よぶ：じぶんの そうさを おくり、あいての そうさ（from 番め から）を もらう
// { c, k, ops: [そうさ…], from } → まちあい { st: 'wait', left } ／ たいせん { st, side, seed, first, foe, ops, n: うけとった じぶんの そうさの 数, away: あいてが しずかな ミリ秒 } ／ なくなった { st: 'gone' }
function mtgRtSync(q) {
  var c = rtCode_(q && q.c), m = c && rtGet_(c), now = Date.now();
  if (!m) return { st: 'gone' };
  var side = rtSide_(m, q.k);
  if (m.st === 'wait') {
    if (now - m.at > RT_WAIT) { rtDrop_(c); return { st: 'gone' }; }
    return rtOut_(m, side);
  }
  if (m.st === 'over') { var done = rtOut_(m, side); done.ops = []; return done; }
  var cache = CacheService.getScriptCache(), other = rtOther_(side), base = 'rt:' + c + ':';
  var got = cache.getAll([base + side + ':n', base + other + ':n', base + other + ':s']);
  var myN = num_(got[base + side + ':n']), foeN = num_(got[base + other + ':n']);
  // じぶんの そうさ：通し番号が つぎの 番号の ものだけ たす（おくりなおしが かさなっても 2回 入らない）
  var mine = Array.isArray(q.ops) ? q.ops.slice(0, RT_SEND_MAX).map(rtOp_) : [];
  if (mine.length && mine.every(function (x) { return x; })) {
    var put = {}, chunks = {};
    for (var i = 0; i < mine.length && myN < RT_OPS_MAX; i++) {
      if (mine[i].n !== myN) continue;
      var ck = base + side + ':o' + Math.floor(myN / RT_CHUNK);
      if (!(ck in chunks)) { var cur = myN % RT_CHUNK ? cache.get(ck) : '[]'; if (!cur) return { st: 'gone' }; chunks[ck] = JSON.parse(cur); }
      chunks[ck].push(mine[i]); myN++;
    }
    Object.keys(chunks).forEach(function (k2) { put[k2] = JSON.stringify(chunks[k2]); });
    put[base + side + ':n'] = String(myN);
    cache.putAll(put, RT_LIFE);
  }
  cache.put(base + side + ':s', String(now), RT_LIFE);
  // あいての そうさ
  var from = Math.max(0, Math.floor(Number(q.from) || 0)), ops = [];
  if (from < foeN) {
    var keys = [];
    for (var k = Math.floor(from / RT_CHUNK); k <= Math.floor((foeN - 1) / RT_CHUNK); k++) keys.push(base + other + ':o' + k);
    var cs = cache.getAll(keys);
    for (var j = 0; j < keys.length; j++) { if (!cs[keys[j]]) return { st: 'gone' }; ops = ops.concat(JSON.parse(cs[keys[j]])); }
    ops = ops.filter(function (x) { return x.n >= from; }).slice(0, RT_SEND_MAX);
  }
  if (m.claim && Object.keys(m.claim).length === 1) withLock_(function () { var cur2 = rtGet_(c); if (cur2 && rtLate_(cur2, Date.now())) m = cur2; });
  var o = rtOut_(m, side);
  o.ops = ops; o.n = myN;
  o.away = now - (num_(got[base + other + ':s']) || m.t0);
  return o;
}
// おわり：{ c, k, why: 'play'（r: 'w'|'l'|'d' じぶんから 見た けっか）|'resign'（こうさん）|'left'（あいてが いなく なった）|'desync'（画面が ずれた）|'cancel'（まつのを やめる） }
// 'play' は ふたりの けっかが そろったら きまる（くいちがったら しょうぶなし）。→ mtgRtSync と おなじ 形（まだ きまらない ときは st: 'play'）
function mtgRtEnd(q) {
  var c = rtCode_(q && q.c), why = String(q && q.why);
  if (!c) return { st: 'gone' };
  return withLock_(function () {
    var m = rtGet_(c), now = Date.now();
    if (!m) return { st: 'gone' };
    var side = rtSide_(m, q.k), other = rtOther_(side);
    if (m.st === 'wait') { rtDrop_(c); return { st: 'gone' }; }
    if (m.st === 'over') return rtOut_(m, side);
    if (why === 'resign') rtFinish_(m, { w: other, why: 'resign' });
    else if (why === 'desync') rtFinish_(m, { w: 'x', why: 'desync' });
    else if (why === 'left') {
      var seen = num_(CacheService.getScriptCache().get('rt:' + c + ':' + other + ':s')) || m.t0;
      if (now - seen < RT_AWAY) throw new Error('あいては まだ いる');
      rtFinish_(m, { w: side, why: 'left' });
    } else if (why === 'play') {
      var r = String(q.r);
      if (!(r in POINTS)) throw new Error('けっかが おかしい');
      m.claim = m.claim || {};
      if (!m.claim[side]) m.claim[side] = { r: r, at: now };
      var a = m.claim[side].r, b = m.claim[other] && m.claim[other].r;
      if (!b) { if (!rtLate_(m, now)) rtPut_(m); }
      else if ((a === 'd' && b === 'd') || (a === 'w' && b === 'l') || (a === 'l' && b === 'w')) rtFinish_(m, { w: a === 'd' ? 'd' : a === 'w' ? side : other, why: 'play' });
      else rtFinish_(m, { w: 'x', why: 'mismatch' });
    } else throw new Error('おわりかたが おかしい');
    return rtOut_(m, side);
  });
}

// ---- QR たいせんの「6けた コード」（2026-12-01 第26弾。docs/SANSU_ORIPA.md 26章）----
// ちかくの 2台を WebRTC で つなぐ ための ゆうびんうけ（ランデブー）。6けたの コードと、つなぐ ための じょうほう（第24弾の 接続コード MTGQR1…）を むすびつける だけ。
// たいせんの そうさは サーバーを とおらない（つながった あとは 2台の あいだ だけ）。キャッシュ（CacheService）だけに おく。シートには 書かない
// コード：すうじ 4つ ＋ もじ 2つ（A〜I）。れい 4827CE（画面では 4827-CE）。つかえるのは 5分。つかい おわったら つかえなく する
var QR_TTL = 5 * 60 * 1000;   // コードが つかえる 時間
var QR_KEEP = 30 * 60;        // きえた コードを「じかんぎれ」と こたえる ため、キャッシュに のこす 秒
var QR_LEN = 1200;            // 接続コードの ながさの 上限（ふつうは 100〜300 もじ）
var QR_ABC = 'ABCDEFGHI';
function qrCode_(c) { c = String(c == null ? '' : c).toUpperCase().replace(/[^0-9A-I]/g, ''); return /^\d{4}[A-I]{2}$/.test(c) ? c : ''; }
function qrParam_(p, head) { p = String(p == null ? '' : p); if (!p || p.length > QR_LEN || p.indexOf(head) !== 0 || /[\s<>"']/.test(p)) throw new Error('つなぐ ための じょうほうが おかしい'); return p; }
function qrGet_(c) { var v = CacheService.getScriptCache().get('qr:' + c); return v ? JSON.parse(v) : null; }
function qrPut_(m) { CacheService.getScriptCache().put('qr:' + m.c, JSON.stringify(m), QR_KEEP); }
function qrLeft_(m) { return Math.max(0, m.at + QR_TTL - Date.now()); }
// ホスト：{ p: よびかけの 接続コード（MTGQR1o…）} → { c: 6けたの コード, k: ひみつの 番号, left: のこりの ミリ秒 }。コードが かさなったら つくりなおす
function mtgQrHost(q) {
  var p = qrParam_(q && q.p, 'MTGQR1o|');
  return withLock_(function () {
    for (var t = 0; t < 60; t++) {
      var c = ('000' + Math.floor(Math.random() * 10000)).slice(-4) + QR_ABC.charAt(Math.floor(Math.random() * 9)) + QR_ABC.charAt(Math.floor(Math.random() * 9));
      var old = qrGet_(c);
      if (old && old.st === 'wait' && qrLeft_(old) > 0) continue; // まだ つかえる コードと かさなった
      var m = { c: c, k: Utilities.getUuid().replace(/-/g, ''), h: p, a: '', st: 'wait', at: Date.now() };
      qrPut_(m);
      return { c: c, k: m.k, left: QR_TTL };
    }
    throw new Error('いまは コードが いっぱい。すこし まってね');
  });
}
// ゲスト：{ c } → { st: 'ok', p: よびかけ } か { st: 'none'（ない）| 'old'（じかんぎれ）| 'used'（もう つかわれた） }
function mtgQrGet(q) {
  var c = qrCode_(q && q.c);
  if (!c) return { st: 'bad' };
  var m = qrGet_(c);
  if (!m) return { st: 'none' };
  if (m.st !== 'wait') return { st: 'used' };
  if (!qrLeft_(m)) return { st: 'old' };
  return { st: 'ok', p: m.h };
}
// ゲスト：{ c, a: へんじの 接続コード（MTGQR1a…）} → { st: 'ok' } か mtgQrGet と おなじ st。さきに きた 1人 だけ
function mtgQrAnswer(q) {
  var c = qrCode_(q && q.c);
  if (!c) return { st: 'bad' };
  var a = qrParam_(q && q.a, 'MTGQR1a|');
  return withLock_(function () {
    var m = qrGet_(c);
    if (!m) return { st: 'none' };
    if (m.st !== 'wait') return { st: 'used' };
    if (!qrLeft_(m)) return { st: 'old' };
    m.a = a; m.st = 'answered'; qrPut_(m);
    return { st: 'ok' };
  });
}
// ホスト：{ c, k } → { st: 'ok', a: へんじ }（うけとったら コードは おしまい）・{ st: 'wait', left }・{ st: 'old' | 'none' }
function mtgQrPoll(q) {
  var c = qrCode_(q && q.c), k = String(q && q.k || '');
  if (!c) return { st: 'none' };
  return withLock_(function () {
    var m = qrGet_(c);
    if (!m || m.k !== k) return { st: 'none' };
    if (m.st === 'answered') { var a = m.a; m.st = 'done'; m.a = ''; m.h = ''; qrPut_(m); return { st: 'ok', a: a }; }
    if (m.st === 'done') return { st: 'none' };
    if (!qrLeft_(m)) return { st: 'old' };
    return { st: 'wait', left: qrLeft_(m) };
  });
}
// ホスト：やめた → コードを つかえなく する
function mtgQrEnd(q) {
  var c = qrCode_(q && q.c), k = String(q && q.k || '');
  if (!c) return { st: 'none' };
  return withLock_(function () {
    var m = qrGet_(c);
    if (m && m.k === k) { m.st = 'done'; m.a = ''; m.h = ''; qrPut_(m); }
    return { st: 'done' };
  });
}

// ───── ひきつぎ（セーブの バックアップ）─────
// 学校アカウントごとに 1つ。シートの 1行：[ひと（読めない 番号）, 日時, おおきさ, データを 45000字ずつ …]
function saveInfo_(me) { var h = findRow_('save', me); return h ? { at: ms_(h.r[1]), size: num_(h.r[2]) } : null; }
function needWho_() { var me = who_(); if (!me) throw new Error('学校の アカウントで ひらいて ください'); return me; }
// あずける：data は セーブの 文字列（JSON）→ { at, size }
function saveCheck_(data) {
  data = String(data || '');
  if (!data || data.length > SAVE_MAX) throw new Error('セーブが 大きすぎる');
  try { JSON.parse(data); } catch (err) { throw new Error('セーブが こわれて いる'); } // こわれた データは うけとらない
  return data;
}
// me の 行に 書く。onlyNew：まだ 行が ない とき だけ 書く（ある ときは 書かずに いまの セーブを かえす）
function saveTo_(me, data, onlyNew) {
  data = saveCheck_(data);
  var row = [me, time_(Date.now()), data.length];
  for (var k = 0; k < data.length; k += SAVE_CELL) row.push(data.slice(k, k + SAVE_CELL));
  return withLock_(function () {
    var h = findRow_('save', me), s = sh_('save');
    if (h && onlyNew) return { imported: false, at: ms_(h.r[1]), data: h.r.slice(3).map(str_).join('') };
    if (h) { s.getRange(h.i + 2, 1, 1, s.getLastColumn()).clearContent(); put_('save', h.i, row); } else add_('save', row);
    var info = saveInfo_(me);
    if (onlyNew) info.imported = true;
    return info;
  });
}
function saveOf_(me) {
  var h = findRow_('save', me);
  if (!h) return null;
  return { at: ms_(h.r[1]), data: h.r.slice(3).map(str_).join('') };
}

// ───── さんすうオリパ（?app=oripa）の セーブ ─────
// 「ひきつぎ」シートの 行を つかう。本編の ひきつぎとは べつの 行（ひと ＝ 読めない 番号 ＋「:oripa」）なので、まざらない
// オリパの 画面は ひらいた とき mtgOripaLoad で もどし、セーブが かわる たびに mtgOripaSave で あずける（js/ui/oripa-gas.js）
function oripaWho_() { return needWho_() + ':oripa'; }
// → { at, data }（まだ なければ null）
function mtgOripaLoad() { return saveOf_(oripaWho_()); }
// あずける：data は オリパの セーブ ぜんぶ（JSON）→ { at, size }
function mtgOripaSave(data) { return saveTo_(oripaWho_(), data, false); }
// はじめて GAS 版を ひらいた とき：端末の セーブを 1回 だけ とりこむ。もう サーバーに セーブが ある ときは 書かない（上書き しない）
// → { imported: true, at, size } か { imported: false, at, data（サーバーの セーブ） }
function mtgOripaImport(data) { return saveTo_(oripaWho_(), data, true); }

// ───── さんすうオリパの 先生画面（2026-12-01 第19弾）：先生だけ。ぜんいんの オリパの セーブから がくしゅうの すすみ だけを ぬきだす ─────
// カード・デッキ など がくしゅう いがいは かえさない。出席番号（ORIPA_NO）は 子どもが 登録した 目じるし（かさなりの チェックは しない）
var ORIPA_MAIN = 'motg-sansu-oripa-v1', ORIPA_NO = 'motg-sansu-oripa:no';
var ORIPA_UNITS = ['add', 'sub', 'chain', 'mix', 'word', 'mul', 'hyaku', 'flash', 'nanpure', 'ord']; // たしざん・ひきざん・3つ いじょうの けいさん（第28弾）・まぜまぜ・ぶんしょうもんだい・かけざん・ひゃくます（第49弾）・フラッシュあんざん（第50弾）・ナンプレ（第51弾）・なんばんめ（第60弾）（js/data/learn.js の UNITS）
// セーブ（オリパの キー ぜんぶの JSON）→ { no, units: { add: { dan, ok, clear } … }, kaki: { ok, clear }, pts, gp }
function oripaProgress_(data) {
  var o = JSON.parse(data || '{}'), m = JSON.parse(o[ORIPA_MAIN] || '{}'), l = m.learn || {}, u = l.units || {}, k = l.kaki || {};
  var no = Math.floor(num_(o[ORIPA_NO]));
  var units = {};
  ORIPA_UNITS.forEach(function (id) { var x = u[id] || {}; units[id] = { dan: Math.max(1, Math.floor(num_(x.dan)) || 1), ok: Math.max(0, Math.floor(num_(x.ok))), clear: x.clear ? 1 : 0 }; });
  // あつめた きろく（第30弾）：tot（ぜんぶ）と、さいきん 45日分の days（日づけ → [コイン, GP]）。きょう・こんしゅう・こんげつ は 先生の 端末で けいさん する（日づけは 端末の ローカル）
  //   tot が ない（まだ 新しい ゲームで ひらいて いない）セーブは、いま もって いる 数を ぜんぶ と する（ゲームの ひきつぎと おなじ きまり）
  var pos = function (x) { return Math.max(0, Math.floor(num_(x))); };
  var tt = m.tot && typeof m.tot === 'object' ? m.tot : { c: m.pts, g: m.gp }, days = {}, d0 = new Date(Date.now() - 45 * 864e5);
  var from = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);
  if (m.days && typeof m.days === 'object') Object.keys(m.days).forEach(function (key) { var v = m.days[key]; if (/^\d{4}-\d\d-\d\d$/.test(key) && key >= from && Array.isArray(v)) days[key] = [pos(v[0]), pos(v[1])]; });
  // カードの 収集率（第43弾）：もって いる しゅるいの かず と 分母だけ（どの カードか は かえさない）。learn：がくしゅうモードの はんい・tcg：オリパで あつめられる カード
  var cs = m.cards && typeof m.cards === 'object' ? m.cards : {};
  var have = function (ids) { var n = 0; ids.forEach(function (id) { if (num_(cs[id]) > 0) n++; }); return n; };
  var col = { learn: [have(LEARN_CARDS), LEARN_CARDS.length], tcg: [have(TCG_CARDS), TCG_CARDS.length] };
  return { no: no >= 1 && no <= 99 ? no : '未登録', units: units, kaki: { ok: Math.max(0, Math.floor(num_(k.ok))), clear: k.clear ? 1 : 0 }, pts: Math.floor(num_(m.pts)), gp: Math.floor(num_(m.gp)), tot: { c: pos(tt.c), g: pos(tt.g) }, days: days, col: col };
}
// → { rows: [{ no（数 か「未登録」）, at（さいごに あずけた 時刻 ミリ秒）, units, kaki, pts, gp, tot, days, col（第43弾：{ learn: [もって いる しゅるい, 分母], tcg: [同] }） }]（出席番号の じゅん・未登録は さいご）, at }
function mtgOripaClass() {
  needAdmin_();
  var rows = [];
  rows_('save').forEach(function (r) {
    if (!/:oripa$/.test(String(r[0]))) return;
    var p;
    try { p = oripaProgress_(r.slice(3).map(str_).join('')); } catch (err) { return; } // こわれた セーブは とばす
    p.at = ms_(r[1]);
    rows.push(p);
  });
  rows.sort(function (a, b) { var na = typeof a.no === 'number' ? a.no : 1e9, nb = typeof b.no === 'number' ? b.no : 1e9; return na - nb || b.at - a.at; });
  return { rows: rows, at: Date.now() };
}

// ───── ごほうびの コード（2026-12-03 第40弾。docs/SANSU_ORIPA.md 40章）─────
// 先生が 先生画面で 発行（mtgRewardIssue）→ 6けたの すうじ。子どもは「？？？」に 入れる（mtgRewardClaim）。
// ・しゅるい：coin（コイン）・gp（せいちょうポイント）・cut（パックを まつ 時間を はやく する。かず ＝ 分。0 ＝ ぜんぶ）
// ・つかえるのは 発行から 3じかん（サーバーの 時計で きめる）。1つの コードは 1人（1セーブ）1回。クラス ぜんいんに おなじ コードを 伝えて よい
// ・コードと 中身・発行した 日時は「ごほうび」シート、うけとった 人は「ごほうびの うけとり」シート（読めない 番号）
// ・TCGモードの パスワード（アルファベット）とは かたちで わける（こちらは すうじ 6けた）
var RW_TTL = 3 * 3600 * 1000;
var RW_MAX = { coin: 1000, gp: 30 }, RW_CUT = [30, 60, 0];
var RW_TRY = 10, RW_TRY_SEC = 600; // まちがいが 10分に 10回を こえたら しばらく うけつけない（あてずっぽう よけ）
function rwCode_(c) { c = String(c == null ? '' : c).replace(/[\s\-ー－]/g, '').replace(/[０-９]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xfee0); }); return /^\d{6}$/.test(c) ? c : ''; }
function rwItem_(r) { return { c: str_(r[0]), at: ms_(r[1]), k: str_(r[2]), n: num_(r[3]), until: ms_(r[1]) + RW_TTL }; }
// 発行：q = { k: 'coin'|'gp'|'cut', n } → { c, k, n, at, until }
function mtgRewardIssue(q) {
  needAdmin_();
  var k = String(q && q.k || ''), n = Math.floor(num_(q && q.n));
  if (k === 'coin' || k === 'gp') { if (!(n >= 1 && n <= RW_MAX[k])) throw new Error((k === 'coin' ? 'コイン' : 'せいちょうポイント') + 'は 1〜' + RW_MAX[k] + ' で えらんで ください'); }
  else if (k === 'cut') { if (RW_CUT.indexOf(n) < 0) throw new Error('はやく する 時間は 30分・60分・ぜんぶ から えらんで ください'); }
  else throw new Error('ごほうびの しゅるいが ちがいます');
  var me = who_();
  return withLock_(function () {
    var used = {};
    rows_('rw').forEach(function (r) { used[str_(r[0])] = 1; }); // いちど つかった コードは もう 出さない（まちがえて ふるい コードを 入れても まざらない）
    var c = '';
    for (var t = 0; t < 200 && (!c || used[c]); t++) c = String(100000 + Math.floor(Math.random() * 900000));
    if (used[c]) throw new Error('コードを つくれませんでした。もう いちど おして ください');
    var now = Date.now();
    add_('rw', [c, time_(now), k, n, time_(now + RW_TTL), me]);
    return { c: c, k: k, n: n, at: ms_(time_(now)), until: ms_(time_(now)) + RW_TTL };
  });
}
// うけとる：q = { c, wait（いま パックを まって いるか）} → { st, k, n, id }
//   st：ok（うけとった）・mine（もう うけとって いる。id で 2回 ふえない ように する）・nowait（まって いない ので つかえない。うけとった ことに しない）
//       old（3じかん すぎた）・none（ない）・bad（6けたの すうじ で ない）・many（まちがいが おおい）
function mtgRewardClaim(q) {
  var me = oripaWho_(), c = rwCode_(q && q.c), cache = CacheService.getScriptCache(), tk = 'rwtry:' + me, tries = num_(cache.get(tk));
  if (tries >= RW_TRY) return { st: 'many' };
  var miss = function (st) { cache.put(tk, String(tries + 1), RW_TRY_SEC); return { st: st }; };
  if (!c) return miss('bad');
  return withLock_(function () {
    var list = rows_('rw'), it = null;
    for (var i = list.length - 1; i >= 0; i--) if (str_(list[i][0]) === c) { it = rwItem_(list[i]); break; }
    if (!it) return miss('none');
    var id = it.c + ':' + it.at, now = Date.now();
    var got = rows_('rwGot').some(function (r) { return str_(r[0]) === it.c && ms_(r[1]) === it.at && str_(r[2]) === me; });
    if (now > it.until) return { st: got ? 'used' : 'old' };
    if (got) return { st: 'mine', k: it.k, n: it.n, id: id };
    if (it.k === 'cut' && !(q && q.wait)) return { st: 'nowait', k: it.k, n: it.n };
    add_('rwGot', [it.c, time_(it.at), me, time_(now)]);
    return { st: 'ok', k: it.k, n: it.n, id: id };
  });
}
// 先生画面：さいきん（24じかん）発行した コードと、うけとった 人数 → { rows: [{ c, k, n, at, until, got }]（あたらしい じゅん）, now }
function mtgRewardList() {
  needAdmin_();
  var now = Date.now(), cnt = {};
  rows_('rwGot').forEach(function (r) { var key = str_(r[0]) + ':' + ms_(r[1]); cnt[key] = (cnt[key] || 0) + 1; });
  var rows = rows_('rw').map(rwItem_).filter(function (x) { return x.c && x.at > now - 24 * 3600 * 1000; });
  rows.forEach(function (x) { x.got = cnt[x.c + ':' + x.at] || 0; });
  rows.sort(function (a, b) { return b.at - a.at; });
  return { rows: rows.slice(0, 20), now: now };
}

// ───── ミニイベント（2026-12-09 第57弾。docs/SANSU_ORIPA.md 57章）─────
// 先生が 先生画面で つくる（mtgEventCreate）：「○月○日から ○月○日まで、○○（がくしゅうの たんげん）を とくと コイン ○ばい」
// ・日づけは 日本時間の「YYYY-MM-DD」。はじまりの 日の 0じ 〜 おわりの 日の 24じ。きょうか どうかは サーバーの 日づけで きめる（端末の 時計は つかわない）
// ・ばいりつは 2・3・5・10。コイン だけ（せいちょうポイントは かけない）。おなじ たんげんで かさなった ときは 大きい ほう だけ（ゲームが きめる）
// ・「ミニイベント」シートに のこす（クラスの みんなの 端末で おなじ）。先生は いつでも けせる
var EV_MUL = [2, 3, 5, 10];
function evDay_(v) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v == null ? '' : v).trim());
  if (!m) return '';
  var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? m[0] : ''; // 2月30日 など ない 日は だめ
}
function evToday_(now) { return time_(now).slice(0, 10).replace(/\//g, '-'); } // 日本時間の きょう（YYYY-MM-DD）
function evItem_(r) { return { id: str_(r[0]), u: str_(r[1]), s: evDay_(r[2]), e: evDay_(r[3]), n: num_(r[4]), at: ms_(r[5]) }; }
function evSt_(x, today) { return x.e < today ? 'end' : x.s > today ? 'soon' : 'now'; } // end：おわった・soon：これから・now：やって いる
// つくる：q = { u: たんげん, s: はじまり, e: おわり, n: ばいりつ } → { id, u, s, e, n, at, st }
function mtgEventCreate(q) {
  needAdmin_();
  var u = String(q && q.u || ''), s = evDay_(q && q.s), e = evDay_(q && q.e), n = Math.floor(num_(q && q.n)), now = Date.now(), today = evToday_(now);
  if (ORIPA_UNITS.indexOf(u) < 0) throw new Error('たんげんを えらんで ください');
  if (!s || !e) throw new Error('日づけを えらんで ください');
  if (s > e) throw new Error('はじまりの 日が おわりの 日より あとに なって います');
  if (e < today) throw new Error('おわりの 日が もう すぎて います');
  if (EV_MUL.indexOf(n) < 0) throw new Error('ばいりつは 2・3・5・10 から えらんで ください');
  var me = who_();
  return withLock_(function () {
    var id = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    add_('ev', [id, u, s, e, n, time_(now), me]);
    var x = { id: id, u: u, s: s, e: e, n: n, at: ms_(time_(now)) };
    x.st = evSt_(x, today);
    return x;
  });
}
// 先生画面の 一覧：ぜんぶ（やって いる・これから・おわった）→ { rows: [{ id, u, s, e, n, at, st }], today }
//   ならび：やって いる → これから（はじまりが ちかい じゅん）→ おわった（あたらしい じゅん。30こ まで）
function mtgEventList() {
  needAdmin_();
  var today = evToday_(Date.now()), rank = { now: 0, soon: 1, end: 2 };
  var rows = rows_('ev').map(evItem_).filter(function (x) { return x.id && x.u && x.s && x.e; });
  rows.forEach(function (x) { x.st = evSt_(x, today); });
  rows.sort(function (a, b) { return rank[a.st] - rank[b.st] || (a.st === 'end' ? (b.e < a.e ? -1 : b.e > a.e ? 1 : 0) : (a.s < b.s ? -1 : a.s > b.s ? 1 : 0)) || b.at - a.at; });
  var ended = 0;
  return { rows: rows.filter(function (x) { return x.st !== 'end' || ++ended <= 30; }), today: today };
}
// けす：q = { id } → { ok: true, id }（もう ない ときも ok：2つの 画面から けしても こまらない）
function mtgEventDelete(q) {
  needAdmin_();
  var id = String(q && q.id || '');
  if (!id) throw new Error('けす イベントが ない');
  return withLock_(function () {
    var list = rows_('ev'), s = sh_('ev');
    for (var i = list.length - 1; i >= 0; i--) if (str_(list[i][0]) === id) s.deleteRow(i + 2);
    return { ok: true, id: id };
  });
}
// 子ども（ゲームを ひらいた とき）：やって いる・これからの イベントと、サーバーの いまの 時刻 → { rows: [{ id, u, s, e, n }], today, now }
//   ゲームは now と ひらいてから たった 時間で きょうを きめる（端末の 時計を かえても かわらない）。ログイン しなくても よい（コインの ばいりつ だけ）
function mtgEvents() {
  var now = Date.now(), today = evToday_(now);
  var rows = rows_('ev').map(evItem_).filter(function (x) { return x.id && x.u && x.s && x.e && x.e >= today && EV_MUL.indexOf(x.n) >= 0; })
    .map(function (x) { return { id: x.id, u: x.u, s: x.s, e: x.e, n: x.n }; });
  return { rows: rows.slice(0, 50), today: today, now: now };
}

// ───── たびびとの ちょうせんの あいことば（2026-12-09 第58弾。docs/SANSU_ORIPA.md 58章）─────
// 先生が 先生画面で 発行（mtgTabiIssue）→ ひらがなの ことば（だくてん・小さい 字 なし）。子どもは「？？？」に 入れる（mtgTabiClaim）
// ・つかえるのは 発行から 3じかん（サーバーの 時計）。1つの あいことばは 1人（1セーブ）1回。クラス ぜんいんに おなじ ことばを 伝えて よい
// ・ゲームは つかった ときから 1じかん「たびびとの ちょうせん」で あそべる（1じかんは ゲームが はかる）
// ・すうじ だけ ＝ ごほうびの コード・アルファベット ＝ TCGモードの パスワード と かたちで わける
var TABI_TTL = 3 * 3600 * 1000;
var TABI_A = ['あかい', 'あおい', 'しろい', 'くろい', 'きいろい', 'ちいさな', 'おおきな', 'まるい', 'ひかる', 'ねむい', 'やさしい', 'たのしい', 'うれしい', 'ふしぎな', 'あたたかい', 'つめたい', 'あまい', 'すてきな', 'かしこい', 'はやい'];
var TABI_B = ['ねこ', 'いぬ', 'くま', 'とり', 'さかな', 'いるか', 'たぬき', 'きつね', 'ふくろう', 'りす', 'かえる', 'ほたる', 'くも', 'ほし', 'つき', 'たいよう', 'はな', 'さくら', 'みかん', 'すいか', 'もも', 'ふね', 'ゆき', 'やま'];
function tabiWord_(w) { w = String(w == null ? '' : w).replace(/[\s　]/g, ''); return /^[ぁ-ゖー]{2,12}$/.test(w) ? w : ''; }
function tabiItem_(r) { return { w: str_(r[0]), at: ms_(r[1]), until: ms_(r[1]) + TABI_TTL }; }
// 発行 → { w, at, until }
function mtgTabiIssue() {
  needAdmin_();
  var me = who_();
  return withLock_(function () {
    var now = Date.now(), live = {};
    rows_('tabi').forEach(function (r) { var x = tabiItem_(r); if (x.until > now) live[x.w] = 1; }); // まだ つかえる ことばとは かさねない
    var w = '';
    for (var t = 0; t < 300 && (!w || live[w]); t++) w = TABI_A[Math.floor(Math.random() * TABI_A.length)] + TABI_B[Math.floor(Math.random() * TABI_B.length)];
    if (live[w]) throw new Error('あいことばを つくれませんでした。もう いちど おして ください');
    add_('tabi', [w, time_(now), time_(now + TABI_TTL), me]);
    return { w: w, at: ms_(time_(now)), until: ms_(time_(now)) + TABI_TTL };
  });
}
// つかう：q = { w } → { st, id }
//   st：ok（つかえた）・mine（もう この 人が つかった。id で ゲームが 2回 ひらかない）・old（3じかん すぎた）・none（ない）・bad（ひらがなで ない）・many（まちがいが おおい）
function mtgTabiClaim(q) {
  var me = oripaWho_(), w = tabiWord_(q && q.w), cache = CacheService.getScriptCache(), tk = 'tbtry:' + me, tries = num_(cache.get(tk));
  if (tries >= RW_TRY) return { st: 'many' };
  var miss = function (st) { cache.put(tk, String(tries + 1), RW_TRY_SEC); return { st: st }; };
  if (!w) return miss('bad');
  return withLock_(function () {
    var list = rows_('tabi'), it = null, now = Date.now();
    for (var i = list.length - 1; i >= 0; i--) if (str_(list[i][0]) === w) { var x = tabiItem_(list[i]); if (!it || x.until > now) { it = x; if (x.until > now) break; } }
    if (!it) return miss('none');
    var id = it.w + ':' + it.at;
    var got = rows_('tabiGot').some(function (r) { return str_(r[0]) === it.w && ms_(r[1]) === it.at && str_(r[2]) === me; });
    if (got) return { st: 'mine', id: id };
    if (now > it.until) return { st: 'old' };
    add_('tabiGot', [it.w, time_(it.at), me, time_(now)]);
    return { st: 'ok', id: id };
  });
}
// 先生画面：さいきん（24じかん）発行した あいことばと、つかった 人数 → { rows: [{ w, at, until, got }]（あたらしい じゅん）, now }
function mtgTabiList() {
  needAdmin_();
  var now = Date.now(), cnt = {};
  rows_('tabiGot').forEach(function (r) { var key = str_(r[0]) + ':' + ms_(r[1]); cnt[key] = (cnt[key] || 0) + 1; });
  var rows = rows_('tabi').map(tabiItem_).filter(function (x) { return x.w && x.at > now - 24 * 3600 * 1000; });
  rows.forEach(function (x) { x.got = cnt[x.w + ':' + x.at] || 0; });
  rows.sort(function (a, b) { return b.at - a.at; });
  return { rows: rows.slice(0, 20), now: now };
}

// ───── さんすうオリパを 最新に する（GitHub → スプレッドシート）─────
// 先生が エディタで mtgAdminUpdate を 実行する（または ウェブアプリから）。Google の サーバーが 公開リポジトリから gas/oripa.html を とって「ゲーム本体」シートの 3れつめに おく
// iPad は GitHub に つながらなくて よい。Code.gs（サーバーの しくみ）が かわった ときは Code.gs の はりかえ と 新バージョンの デプロイが いる
var REPO = 'shimpseguchi-jpg/math-gathering', GAME_DIR = 'gas/';
var CHUNK_CACHE = 30000; // キャッシュ 1つの 大きさ（上限 100KB。日本語も あるので 小さめ）
// とって ある さんすうオリパ（「ゲーム本体」シートの 3れつめ）。clasp で 上げた ほうが 新しければ ''（any：おなじ 版でも）
function oripaMeta_() { var v = PropertiesService.getScriptProperties().getProperty('ORIPA_META'); return v ? JSON.parse(v) : null; }
function oripaGame_(any) {
  var meta = oripaMeta_();
  if (!meta || !(any || meta.built >= ORIPA_BUILT)) return ''; // おなじ 版なら とった ほう（まえの 版で 上げた ふるい oripa ファイルが のこって いても つかわない）
  var c = CacheService.getScriptCache(), keys = [];
  for (var i = 0; i < (meta.parts || 0); i++) keys.push('oripa:' + meta.sha + ':' + i);
  var got = keys.length ? c.getAll(keys) : {};
  if (keys.length && keys.every(function (k) { return k in got; })) return keys.map(function (k) { return got[k]; }).join('');
  var s = sh_('game'), n = s.getLastRow(), html = n < 2 ? '' : s.getRange(2, 3, n - 1, 1).getValues().map(function (r) { return str_(r[0]); }).join(''), put = {};
  for (var k = 0, j = 0; k < html.length; k += CHUNK_CACHE, j++) put['oripa:' + meta.sha + ':' + j] = html.slice(k, k + CHUNK_CACHE);
  try { c.putAll(put, 21600); meta.parts = Object.keys(put).length; PropertiesService.getScriptProperties().setProperty('ORIPA_META', JSON.stringify(meta)); } catch (err) { /* キャッシュ できなくても シートから よめる */ }
  return html;
}
function cards_() { return CARDS; }
function fetch_(url) {
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'User-Agent': 'mathgathering-gas' } });
  if (res.getResponseCode() !== 200) throw new Error('GitHub から とれなかった（' + res.getResponseCode() + '）：' + url);
  return res.getContentText('UTF-8');
}
// → { at, sha, branch, size, built, oripa: { from, built, sha } }
function mtgAdminUpdate() {
  needAdmin_();
  var branch = String(conf_()['読みこみ元'] || 'main').trim();
  var sha = branch;
  try { sha = JSON.parse(fetch_('https://api.github.com/repos/' + REPO + '/commits/' + encodeURIComponent(branch))).sha || branch; } catch (err) { /* API が だめでも ブランチ名で とる */ }
  var oh = fetch_('https://raw.githubusercontent.com/' + REPO + '/' + sha + '/' + GAME_DIR + 'oripa.html');
  var om = /<!--oripa-built:(\d+) server:(\w*)-->/.exec(oh);
  if (!om || oh.indexOf('pack-js') < 0) throw new Error('さんすうオリパの ファイルが おかしい');
  if (om[2] !== SERVER_VER) throw new Error('サーバー（Code.gs）が かわって います。さきに 新しい Code.gs に はりかえて、デプロイを 新バージョンに して ください');
  var at = Date.now();
  withLock_(function () {
    var s = sh_('game'), rows = [], n = Math.ceil(oh.length / SAVE_CELL);
    for (var i = 0; i < n; i++) rows.push(['', '', oh.slice(i * SAVE_CELL, (i + 1) * SAVE_CELL)]);
    if (s.getMaxRows() < n + 1) s.insertRowsAfter(s.getMaxRows(), n + 1 - s.getMaxRows());
    if (s.getMaxColumns() < 3) s.insertColumnsAfter(s.getMaxColumns(), 3 - s.getMaxColumns());
    if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 3).clearContent(); // まえの 版の 本編（1・2れつめ）も けす
    s.getRange(2, 1, n, 3).setNumberFormat('@').setValues(rows);
    var p = PropertiesService.getScriptProperties();
    p.setProperty('ORIPA_META', JSON.stringify({ at: at, sha: String(sha).slice(0, 40), branch: branch, size: oh.length, built: Number(om[1]), parts: 0 }));
    p.deleteProperty('GAME_META'); // まえの 版の 本編の しるし（もう つかわない）
  });
  return gameInfo_();
}
// いま 出して いる オリパの 版 → { from: 'github'|'file', at, sha, branch, built }
function gameInfo_() {
  var om = oripaMeta_();
  if (om && om.built >= ORIPA_BUILT) return { from: 'github', at: om.at, sha: om.sha, branch: om.branch, built: om.built, oripa: { from: 'github', built: om.built, sha: om.sha } };
  return { from: 'file', built: ORIPA_BUILT, branch: String(conf_()['読みこみ元'] || ''), oripa: { from: 'file', built: ORIPA_BUILT } };
}
