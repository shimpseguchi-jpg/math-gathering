// さんすうオリパ（合体版）を GAS の 上で ひらいた とき の セーブ（2026-12-01 第18弾。docs/SANSU_ORIPA.md 18章）
// ・GAS の 上（google.script.run が ある）：セーブを サーバー（スプレッドシートの「ひきつぎ」シート。本編の ひきつぎとは べつの 行）に のこす
//   ひらいた とき：サーバーの セーブを よんで この 端末に うつしてから 画面を 出す（本編の GAS 版が さいしょに mtgConfig を よむのと おなじ ながれ）
//   あそんで いる あいだ：セーブが かわる たびに（2.5びょう まとめて）サーバーへ。画面を とじる／うらに まわる ときも すぐ おくる
// ・はじめて GAS 版を ひらいた とき、サーバーに まだ セーブが なく、この 端末に セーブが あれば 1回 だけ とりこむ（サーバーに もう あれば とりこまない）
// ・GAS の 上で ない とき（ファイル・試遊リンク）は なにも しない（いままで どおり 端末の 中だけ）
// セーブ ＝ この アプリの キー ぜんぶ（motg-sansu-oripa で はじまる もの：コイン・GP・カード・デッキ・たんげん・TCGモード・かきかえ・おと など）
import { gasRun, call } from './server.js';
import { setEvents, evAge } from './oripa-event.js'; // 第57弾：ミニイベント

const PRE = 'motg-sansu-oripa', MAIN = 'motg-sansu-oripa-v1', SEEN = 'motg-sansu-oripa:gas-seen'; // SEEN：この 端末で GAS 版を ひらいた ことが ある（セーブには 入れない）
const SKIP = (k) => k === SEEN || k.endsWith(':mtg-server-conf') || k.endsWith(':mtg-debug'); // せっていの おぼえ・デバッグ・ひらいた しるしは のぞく
const own = (k) => k.startsWith(PRE) && !SKIP(k);
export function packOripa() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (own(k)) o[k] = localStorage.getItem(k); }
  return JSON.stringify(o);
}
function unpackOripa(json) {
  const o = JSON.parse(json || '{}'), old = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (own(k)) old.push(k); }
  quiet = true;
  try {
    old.forEach((k) => localStorage.removeItem(k));
    for (const [k, v] of Object.entries(o)) if (own(k) && typeof v === 'string') localStorage.setItem(k, v);
  } finally { quiet = false; }
}

let on = false, quiet = false, last = '', timer = 0, sending = false, again = false;
export const STATE = { mode: 'local', at: 0, sent: 0, fail: 0, admin: false }; // admin：先生（mtgConfig の admin。先生画面の 入口を 出す） // mode：local（GAS で ない）・server・imported・kept（サーバーに あった ので とりこまない）・new・offline
// サーバーへ おくる（かわって いなければ おくらない）
function flush() {
  clearTimeout(timer); timer = 0;
  if (!on) return;
  if (sending) { again = true; return; }
  if (!localStorage.getItem(MAIN)) return; // 第57弾：この 端末の セーブが からっぽ（ブラウザの データを けした など）の ときは おくらない（サーバーの セーブを から で 上書き しない）
  const data = packOripa();
  if (data === last) return;
  sending = true;
  call('mtgOripaSave', data, 30000, true)
    .then((r) => { last = data; STATE.at = r?.at || Date.now(); STATE.sent++; })
    .catch(() => { STATE.fail++; timer = setTimeout(flush, 15000); }) // つながらない ときは あとで もう いちど
    .finally(() => { sending = false; if (again) { again = false; flush(); } });
}
const later = () => { if (on && !quiet) { clearTimeout(timer); timer = setTimeout(flush, 2500); } };

// ひらいた とき（画面を 出す まえ）に よぶ。→ STATE
export async function oripaSync() {
  if (!gasRun()) return STATE;
  const local = packOripa(), hasLocal = !!localStorage.getItem(MAIN), first = !localStorage.getItem(SEEN);
  let r;
  try { r = await call('mtgOripaLoad', undefined, 20000, true); } catch {
    STATE.mode = 'offline'; return STATE; // サーバーに つながらない：この 端末の セーブで あそぶ（サーバーへは おくらない。つぎに ひらいた とき サーバーの セーブが つかわれる）
  }
  // サーバーに セーブが ある：サーバーの セーブで あそぶ。この 端末で はじめて GAS 版を ひらいて、ちがう セーブが あった ときは「とりこまなかった」と しらせる
  if (r && r.data) { const differ = first && hasLocal && JSON.parse(r.data)[MAIN] !== localStorage.getItem(MAIN); unpackOripa(r.data); last = r.data; STATE.mode = differ ? 'kept' : 'server'; STATE.at = r.at; }
  else if (hasLocal) {
    // はじめての GAS 版：端末の セーブを 1回 だけ とりこむ。そのあいだに ほかで セーブが できて いたら とりこまない
    try {
      const x = await call('mtgOripaImport', local, 30000, true);
      if (x && x.imported) { last = local; STATE.mode = 'imported'; STATE.at = x.at; }
      else if (x && x.data) { unpackOripa(x.data); last = x.data; STATE.mode = 'kept'; STATE.at = x.at; }
    } catch { STATE.mode = 'offline'; return STATE; }
  } else STATE.mode = 'new';
  on = true;
  localStorage.setItem(SEEN, '1');
  // 先生か どうか（本編の GAS 版と おなじ mtgConfig の admin）。わからない ときは 先生で ない
  // 第57弾：ミニイベント（やって いる・これから）と サーバーの 時刻も いっしょに もらう（まって いる 時間を ふやさない）。もらえない ときは イベント なし
  const [cf, ev] = await Promise.all([call('mtgConfig', undefined, 10000, true).catch(() => null), loadEvents()]);
  STATE.admin = !!cf?.admin; STATE.ev = ev;
  // セーブが かわったら おくる：localStorage の 書きこみを 見はる（oripa-on.js の キーの つけかえの あと）
  const P = Storage.prototype, set = P.setItem, del = P.removeItem;
  P.setItem = function (k, v) { const x = set.call(this, k, v); if (this === localStorage) later(); return x; };
  P.removeItem = function (k) { const x = del.call(this, k); if (this === localStorage) later(); return x; };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else if (evAge() > EV_AGAIN) loadEvents(); });
  window.addEventListener('pagehide', flush);
  return STATE;
}
// サーバーに のこせて いる（GAS 版で サーバーに つながった）か
export const gasOn = () => on;
// 出席番号（第19弾）：セーブの キー motg-sansu-oripa:no（サーバーに のこる）。目じるし だけ（かさなりの チェックは しない）
const NO_KEY = 'motg-sansu-oripa:no';
export const classNo = () => { const n = Math.floor(+localStorage.getItem(NO_KEY)); return n >= 1 && n <= 99 ? n : 0; };
export const setClassNo = (n) => { localStorage.setItem(NO_KEY, String(n)); };
// 第57弾：ミニイベント。子どもは ひらいた とき（と 10分 いじょう たって もどった とき）に もらう。つくる・一覧・けすは 先生だけ（サーバーでも しらべる）
const EV_AGAIN = 10 * 60 * 1000;
const loadEvents = () => call('mtgEvents', undefined, 10000, true).then((r) => { setEvents(r); return true; }).catch(() => false);
export const eventCreate = (q) => call('mtgEventCreate', q, 30000);
export const eventList = () => call('mtgEventList', undefined, 30000);
export const eventDelete = (id) => call('mtgEventDelete', { id }, 30000);
// 先生画面の 一覧（先生だけ。サーバーが 先生か しらべる）
export const classList = () => call('mtgOripaClass', undefined, 30000);
// 先生：ゲームを 最新に する（第32弾）。サーバーの mtgAdminUpdate（先生か どうかは サーバーでも しらべる）→ { from, at, sha, built }。GitHub から 7MB を とるので まちじかんは ながめ
export const gameUpdate = () => call('mtgAdminUpdate', undefined, 300000);
// 第40弾：ごほうびの コード。発行・一覧は 先生だけ（サーバーでも しらべる）。うけとりは ログイン して いる 子ども（サーバーで 照合・1人 1回）
export const rewardIssue = (k, n) => call('mtgRewardIssue', { k, n }, 30000);
export const rewardList = () => call('mtgRewardList', undefined, 30000);
export const rewardClaim = (c, wait) => call('mtgRewardClaim', { c, wait: !!wait }, 30000);
// 第58弾：たびびとの あいことば（先生が 発行・子どもが ？？？で 入れる）
export const tabiIssue = () => call('mtgTabiIssue', undefined, 30000);
export const tabiList = () => call('mtgTabiList', undefined, 30000);
export const tabiClaim = (w) => call('mtgTabiClaim', { w }, 30000);
// いまの セーブで おわらせる（テスト・「はじめから やりなおす」の あとなど）
export const oripaFlush = flush;

// ひらいた あとに 出す おしらせ（とりこんだ か どうか）。sheet は view.js の もの
export function syncNote(sheet) {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(MAIN) || 'null'); } catch { /* */ }
  const what = s ? `コイン ${s.pts ?? 0}・カード ${Object.values(s.cards || {}).reduce((t, n) => t + n, 0)}まい` : '';
  if (STATE.mode === 'imported') return sheet(`<p>この たんまつの セーブを サーバーに とりこんだよ。</p><p class="zk-note">${what}。これからは サーバーに のこるので、たんまつを かえても つづきから あそべるよ。</p>`, [{ label: 'わかった', value: 1, kind: 'primary' }], { title: 'セーブを とりこんだ', dismiss: false });
  if (STATE.mode === 'kept') return sheet(`<p>サーバーに もう セーブが あったので、この たんまつの セーブは とりこまずに、サーバーの セーブで あそぶよ。</p><p class="zk-note">${what}</p>`, [{ label: 'わかった', value: 1, kind: 'primary' }], { title: 'サーバーの セーブ', dismiss: false });
  if (STATE.mode === 'offline') return sheet('<p>サーバーに つながらなかったので、いまは この たんまつの セーブで あそぶよ。</p><p class="zk-note">つながる ときに ひらきなおすと、サーバーの セーブで あそべるよ。</p>', [{ label: 'わかった', value: 1, kind: 'primary' }], { title: 'サーバーに つながらない', dismiss: false });
  return null;
}
