// さんすうオリパの GAS 版：出席番号の 登録と 先生画面（2026-12-01 第19弾。docs/SANSU_ORIPA.md 19章）
// ・出席番号：GAS 版で サーバーに のこせて いて、まだ 番号が ない とき、はじめに 1回 だけ 大きな 数字の ボタンで えらぶ（1〜40）。
//   セーブ（motg-sansu-oripa:no）に 入り サーバーに のこる。ホームの「ばんごうを かえる」で なおせる。かさなりの チェックは しない（目じるし）
// ・先生画面：先生（mtgConfig の admin）だけ。ぜんいんの がくしゅうの すすみを 出席番号の じゅんに ならべた 一覧（よむ だけ）
import { periodSums } from '../data/totals.js'; // 第30弾
import { classNo, setClassNo, classList, gameUpdate, STATE, rewardIssue, rewardList } from './oripa-gas.js';
import { sheet, esc } from './view.js';

const MAX_NO = 40;
// 出席番号を えらぶ。first：はじめての とき（「あとで」は 出さない）。done(番号 か 0)
export function numberPick(app, done, first = false) {
  const cur = classNo();
  app().innerHTML = `<main class="zukan construct pb oripa pop cn-pick">
    ${first ? '' : '<div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ もどる</button></div>'}
    <div class="oripa-head"><div><p class="pop-mode">がくしゅうモード</p><h2 class="oripa-title">しゅっせき ばんごう</h2></div></div>
    <p class="pb-guide">${first ? 'はじめに、じぶんの しゅっせき ばんごうを えらんでね。' : 'しゅっせき ばんごうを えらびなおしてね。'}${cur ? `（いまは <b>${cur}ばん</b>）` : ''}</p>
    <div class="cn-grid" id="cn-grid">${Array.from({ length: MAX_NO }, (_, i) => `<button type="button" class="cn-no ${cur === i + 1 ? 'on' : ''}" data-no="${i + 1}">${i + 1}</button>`).join('')}</div>
  </main>`;
  app().onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return done(cur);
    if (!b.dataset.no) return;
    const n = +b.dataset.no;
    const v = await sheet(`<p class="cn-big"><b>${n}</b>ばん</p><p>この ばんごうで いい？</p>`, [{ label: 'これで いい', value: 1, kind: 'primary' }, { label: 'えらびなおす', value: 0 }], { title: 'しゅっせき ばんごう' });
    if (!v) return;
    setClassNo(n);
    done(n);
  };
}

// ---- 先生画面（よむ だけ）----
const UNITS = [['add', 'たしざん'], ['sub', 'ひきざん'], ['chain', '3つ いじょう'], ['mix', 'まぜまぜ'], ['word', 'ぶんしょう'], ['mul', 'かけざん'], ['hyaku', 'ひゃくます'], ['flash', 'フラッシュ'], ['nanpure', 'ナンプレ']]; // 第51弾：ナンプレ // 第50弾：フラッシュあんざん // 第49弾：ひゃくます（「もん」は さいしょの 入力で せいかいした マスの かず）
// あつめた きろく（第30弾）：きょう・こんしゅう（月曜 はじまり）・こんげつ・ぜんぶ の コインと、ぜんぶの GP
const recCells = (x) => { const r = periodSums(x.days, x.tot); return `${['today', 'week', 'month', 'all'].map((p) => `<td class="tv-n tv-rec">${r[p][0]}</td>`).join('')}<td class="tv-n tv-rec">${r.all[1]}</td>`; };
// 第43弾：カードの 収集率（けいさんモード＝がくしゅうモードの はんい・TCGモード＝オリパで あつめられる カード）。率と 内わけ だけ（どの カードか は 出さない）。まえの サーバー（col が ない）は —
const colCell = (v) => { if (!Array.isArray(v) || !(v[1] > 0)) return '<td class="tv-n tv-col">—</td>'; const [h, n] = v; return `<td class="tv-n tv-col"><b>${Math.floor((h / n) * 100)}%</b><small>（${h}/${n}）</small></td>`; };
const when = (ms) => { if (!ms) return '—'; const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
export async function teacherView(app, back) {
  app().innerHTML = `<main class="zukan construct pb oripa pop tv"><div class="oripa-head"><div><p class="pop-mode">先生用</p><h2 class="oripa-title">がくしゅうの すすみ</h2></div></div><p class="pb-guide" id="tv-msg">よみこみちゅう…</p></main>`;
  let r = null, err = '';
  try { r = await classList(); } catch (e) { err = e?.message || String(e); }
  const rows = r?.rows || [];
  const cell = (u) => (!u ? '<td class="tv-u">—</td>' : `<td class="tv-u ${u.clear ? 'clr' : ''}"><b>${u.dan}だん</b><small>${u.ok}もん${u.clear ? '<i class="tv-ok">クリア</i>' : ''}</small></td>`); // まえの サーバー（その たんげんが ない）は —
  const body = rows.map((x) => `<tr data-no="${esc(String(x.no))}"><th scope="row" class="tv-no">${typeof x.no === 'number' ? `${x.no}` : '<small>未登録</small>'}</th>
    ${UNITS.map(([id]) => cell(x.units[id])).join('')}
    <td class="tv-u ${x.kaki.clear ? 'clr' : ''}"><b>${x.kaki.ok}</b><small>ごうかく${x.kaki.clear ? '<i class="tv-ok">クリア</i>' : ''}</small></td>
    <td class="tv-n">${x.pts}</td><td class="tv-n">${x.gp}</td>${recCells(x)}${colCell(x.col?.learn)}${colCell(x.col?.tcg)}<td class="tv-at">${when(x.at)}</td></tr>`).join('');
  app().innerHTML = `<main class="zukan construct pb oripa pop tv">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ ホームへ</button></div>
    <div class="oripa-head"><div><p class="pop-mode">先生用（よむ だけ）</p><h2 class="oripa-title">がくしゅうの すすみ</h2></div></div>
    <p class="pb-guide" id="tv-msg">${err ? `よみこめませんでした（${esc(err)}）` : `${rows.length}人。しゅっせき ばんごうの じゅん（未登録は さいご）。「だん」は いまの だん、「もん」は せいかいの かず、「クリア」は 10もん せいかい（初クリア）ずみ。「きょう・こんしゅう（月曜から）・こんげつ・ぜんぶ」は あつめた コイン・GP（つかっても へらない。この 端末の 日づけで かぞえる）。「カード」は あつめた カードの しゅるいの わりあい（けいさん：がくしゅうモードで あつめられる しゅるい・TCG：オリパで あつめられる ぜんぶの しゅるい）。`}</p>
    <div class="tv-wrap"><table class="tv-table" id="tv-table">
      <thead><tr><th scope="col" class="tv-no">ばん<br>ごう</th>${UNITS.map(([, n]) => `<th scope="col">${n}</th>`).join('')}<th scope="col">かきかえ</th><th scope="col">コイン<br>いま</th><th scope="col">GP<br>いま</th><th scope="col" class="tv-rec">コイン<br>きょう</th><th scope="col" class="tv-rec">コイン<br>こんしゅう</th><th scope="col" class="tv-rec">コイン<br>こんげつ</th><th scope="col" class="tv-rec">コイン<br>ぜんぶ</th><th scope="col" class="tv-rec">GP<br>ぜんぶ</th><th scope="col" class="tv-col">カード<br>けいさん</th><th scope="col" class="tv-col">カード<br>TCG</th><th scope="col">さいごの<br>ほぞん</th></tr></thead>
      <tbody>${body || `<tr><td colspan="${UNITS.length + 12}" class="tv-none">まだ だれも いません</td></tr>`}</tbody>
    </table></div>
    <div class="row-btns"><button type="button" class="btn" data-reload="1">さいしんに する</button></div>
    ${rwHTML()}
    ${STATE.admin ? `<section class="tv-upd" aria-label="ゲームを 最新に する"><h3>ゲームを 最新に する</h3>
      <p class="zk-note">GitHub から あたらしい さんすうオリパを とって きます（1分ほど）。子どもの セーブは かわりません。先生の アカウント だけ（サーバーでも しらべます）。</p>
      <button type="button" class="btn primary" data-update="1">ゲームを 最新に する</button><p class="tv-upd-msg" id="tv-upd-msg" role="status"></p></section>` : ''}
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return back();
    if (b.dataset.reload) return teacherView(app, back);
    if (b.dataset.update) return update(b);
    if (b.dataset.rwk || b.dataset.rwn || b.dataset.rwgo || b.dataset.rwlist) return rwTap(b);
  };
  app().oninput = (e) => { if (e.target.id === 'rw-free') rwFree(); };
  rwListLoad();
}

// ---- 第40弾：ごほうびの コードを 発行する（先生だけ。サーバーでも しらべる）----
// しゅるい：コイン・せいちょうポイント・パックを はやく。かずは プリセット（＋ じぶんで 入れる）。コードは すうじ 6けた・発行から 3じかん
// プリセットの めやす：パック 1つ ＝ 100コイン・1もん 10〜50コイン／せいちょうの 枝 1つ ＝ 3〜6ポイント（docs/SANSU_ORIPA.md 40章）
export const RW_KINDS = {
  coin: { name: 'コイン', unit: 'コイン', pre: [50, 100, 200, 300], max: 1000 },
  gp: { name: 'せいちょうポイント', unit: 'ポイント', pre: [1, 3, 5, 10], max: 30 },
  cut: { name: 'パックを はやく', unit: '', pre: [30, 60, 0], max: 0 },
};
const RW = { k: 'coin', n: 100, last: null, msg: '' };
const rwLabel = (k, n) => (k === 'cut' ? (n > 0 ? `${n}ぷん はやく` : 'ぜんぶ（すぐ あけられる）') : `${n}${RW_KINDS[k].unit}`);
function rwHTML() {
  return `<section class="tv-rw" id="tv-rw" aria-label="ごほうび はっこう"><h3>ごほうび はっこう</h3>
    <p class="zk-note">えらんで「はっこう」を おすと、すうじ 6けたの コードが 出ます。子どもは ホームの「？？？」に 入れて うけとります。つかえるのは 発行から 3じかん・1人 1回（クラス ぜんいんに おなじ コードを つたえて だいじょうぶ）。「パックを はやく」は パックを まって いる 子 だけ うけとれます。</p>
    <div id="rw-body">${rwBody()}</div><div class="rw-list" id="rw-list"></div></section>`;
}
function rwBody() {
  const K = RW_KINDS[RW.k], free = document.getElementById('rw-free')?.value || '';
  const n = RW.n || Math.floor(+free) || 0, okN = RW.k === 'cut' ? K.pre.includes(RW.n) : n >= 1 && n <= K.max;
  return `<div class="rw-row" role="group" aria-label="しゅるい">${Object.entries(RW_KINDS).map(([k, x]) => `<button type="button" class="btn rw-k ${RW.k === k ? 'primary' : ''}" data-rwk="${k}" aria-pressed="${RW.k === k}">${x.name}</button>`).join('')}</div>
    <div class="rw-row" role="group" aria-label="かず">${K.pre.map((v) => `<button type="button" class="btn rw-n ${RW.n === v ? 'primary' : ''}" data-rwn="${v}" aria-pressed="${RW.n === v}">${rwLabel(RW.k, v)}</button>`).join('')}
      ${K.max ? `<label class="rw-free">じぶんで <input id="rw-free" type="number" inputmode="numeric" min="1" max="${K.max}" step="1" value="${RW.n ? '' : free}" placeholder="1〜${K.max}"> ${K.unit}</label>` : ''}</div>
    <div class="rw-row"><button type="button" class="btn primary rw-go" data-rwgo="1" ${okN ? '' : 'disabled'}>はっこう：${okN ? rwLabel(RW.k, n) : 'かずを えらんで ください'}</button></div>
    ${RW.msg ? `<p class="rw-msg" id="rw-msg" role="status">${esc(RW.msg)}</p>` : ''}
    ${RW.last ? `<div class="rw-code" id="rw-code" data-code="${RW.last.c}"><p>コード</p><b>${RW.last.c.slice(0, 3)} ${RW.last.c.slice(3)}</b><p>${RW.last.k === 'cut' ? `パックを ${rwLabel('cut', RW.last.n)}` : `${RW_KINDS[RW.last.k].name} ${RW.last.n}`}・${when(RW.last.until)} まで つかえます</p></div>` : ''}`;
}
function rwPaint() { const el = document.getElementById('rw-body'); if (el) el.innerHTML = rwBody(); }
// じぶんで 入れた かず：プリセットの えらびを はずして「はっこう」ボタンだけ かえる（入れて いる とちゅうで 画面を かきかえない）
function rwFree() {
  RW.n = 0;
  for (const x of document.querySelectorAll('.rw-n')) { x.classList.remove('primary'); x.setAttribute('aria-pressed', 'false'); }
  const go = document.querySelector('[data-rwgo]'), n = Math.floor(+(document.getElementById('rw-free')?.value || 0)), max = RW_KINDS[RW.k].max, ok = n >= 1 && n <= max && String(n) === String(+document.getElementById('rw-free').value);
  if (go) { go.disabled = !ok; go.textContent = `はっこう：${ok ? rwLabel(RW.k, n) : `1〜${max} の せいすうで 入れて ください`}`; }
}
async function rwTap(b) {
  if (b.dataset.rwk) { RW.k = b.dataset.rwk; RW.n = RW_KINDS[RW.k].pre[RW.k === 'cut' ? 0 : 1]; RW.msg = ''; return rwPaint(); }
  if (b.dataset.rwn) { RW.n = +b.dataset.rwn; const f = document.getElementById('rw-free'); if (f) f.value = ''; return rwPaint(); }
  if (b.dataset.rwgo) {
    const n = RW.k === 'cut' ? RW.n : RW.n || Math.floor(+(document.getElementById('rw-free')?.value || 0));
    b.disabled = true; b.textContent = 'はっこう して います…';
    try { RW.last = await rewardIssue(RW.k, n); RW.msg = ''; } catch (e) { RW.msg = `はっこう できませんでした（${e?.message || e}）`; }
    rwPaint(); return rwListLoad();
  }
}
let rwSeq = 0;
async function rwListLoad() {
  const el = document.getElementById('rw-list'); if (!el) return;
  const my = ++rwSeq;
  let r = null; try { r = await rewardList(); } catch { /* 一覧が よめなくても 発行は できる */ }
  if (my !== rwSeq || !document.getElementById('rw-list') || !r?.rows?.length) return;
  const now = r.now || Date.now();
  document.getElementById('rw-list').innerHTML = `<h4>さいきん はっこうした コード（24じかん）</h4><table class="tv-table rw-table"><thead><tr><th scope="col">コード</th><th scope="col">ごほうび</th><th scope="col">つかえる まで</th><th scope="col">うけとった 人</th></tr></thead>
    <tbody>${r.rows.map((x) => `<tr data-rwc="${esc(x.c)}" class="${x.until < now ? 'rw-old' : ''}"><td>${esc(x.c)}</td><td>${esc(x.k === 'cut' ? `パックを ${rwLabel('cut', x.n)}` : `${RW_KINDS[x.k]?.name || x.k} ${x.n}`)}</td><td>${x.until < now ? 'おわり' : when(x.until)}</td><td class="tv-n" data-got="${x.got}">${x.got}人</td></tr>`).join('')}</tbody></table>`;
}
// 第32弾：先生画面の「ゲームを 最新に する」。じっこう中・できた・できなかった を 出す。できたら ひらきなおしを たのむ（GAS の 画面は 中から よみこみなおせない ため）
async function update(b) {
  const msg = document.getElementById('tv-upd-msg'), say = (t, k) => { if (msg) { msg.textContent = t; msg.dataset.st = k; } };
  b.disabled = true; say('最新に して います…（1分ほど まってね。この 画面を とじないで）', 'run');
  try {
    const r = await gameUpdate();
    say(`最新に しました（${r?.sha ? `${String(r.sha).slice(0, 7)}・` : ''}${when(r?.at || Date.now())}）。この 画面を とじて、もう一度 ひらくと 新しい ゲームに なります（子どもも ひらきなおすと 新しく なります）。`, 'ok');
  } catch (e) {
    say(`最新に できませんでした（${e?.message || e}）`, 'ng'); b.disabled = false;
  }
}
