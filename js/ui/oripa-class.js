// さんすうオリパの GAS 版：出席番号の 登録と 先生画面（2026-12-01 第19弾。docs/SANSU_ORIPA.md 19章）
// ・出席番号：GAS 版で サーバーに のこせて いて、まだ 番号が ない とき、はじめに 1回 だけ 大きな 数字の ボタンで えらぶ（1〜40）。
//   セーブ（motg-sansu-oripa:no）に 入り サーバーに のこる。ホームの「ばんごうを かえる」で なおせる。かさなりの チェックは しない（目じるし）
// ・先生画面：先生（mtgConfig の admin）だけ。ぜんいんの がくしゅうの すすみを 出席番号の じゅんに ならべた 一覧（よむ だけ）
import { periodSums } from '../data/totals.js'; // 第30弾
import { classNo, setClassNo, classList } from './oripa-gas.js';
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
const UNITS = [['add', 'たしざん'], ['sub', 'ひきざん'], ['chain', '3つ いじょう'], ['mix', 'まぜまぜ'], ['word', 'ぶんしょう'], ['mul', 'かけざん']];
// あつめた きろく（第30弾）：きょう・こんしゅう（月曜 はじまり）・こんげつ・ぜんぶ の コインと、ぜんぶの GP
const recCells = (x) => { const r = periodSums(x.days, x.tot); return `${['today', 'week', 'month', 'all'].map((p) => `<td class="tv-n tv-rec">${r[p][0]}</td>`).join('')}<td class="tv-n tv-rec">${r.all[1]}</td>`; };
const when = (ms) => { if (!ms) return '—'; const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
export async function teacherView(app, back) {
  app().innerHTML = `<main class="zukan construct pb oripa pop tv"><div class="oripa-head"><div><p class="pop-mode">先生用</p><h2 class="oripa-title">がくしゅうの すすみ</h2></div></div><p class="pb-guide" id="tv-msg">よみこみちゅう…</p></main>`;
  let r = null, err = '';
  try { r = await classList(); } catch (e) { err = e?.message || String(e); }
  const rows = r?.rows || [];
  const cell = (u) => `<td class="tv-u ${u.clear ? 'clr' : ''}"><b>${u.dan}だん</b><small>${u.ok}もん${u.clear ? '<i class="tv-ok">クリア</i>' : ''}</small></td>`;
  const body = rows.map((x) => `<tr data-no="${esc(String(x.no))}"><th scope="row" class="tv-no">${typeof x.no === 'number' ? `${x.no}` : '<small>未登録</small>'}</th>
    ${UNITS.map(([id]) => cell(x.units[id])).join('')}
    <td class="tv-u ${x.kaki.clear ? 'clr' : ''}"><b>${x.kaki.ok}</b><small>ごうかく${x.kaki.clear ? '<i class="tv-ok">クリア</i>' : ''}</small></td>
    <td class="tv-n">${x.pts}</td><td class="tv-n">${x.gp}</td>${recCells(x)}<td class="tv-at">${when(x.at)}</td></tr>`).join('');
  app().innerHTML = `<main class="zukan construct pb oripa pop tv">
    <div class="nav-row"><button type="button" class="btn ghost nav-back" data-back="1">◀ ホームへ</button></div>
    <div class="oripa-head"><div><p class="pop-mode">先生用（よむ だけ）</p><h2 class="oripa-title">がくしゅうの すすみ</h2></div></div>
    <p class="pb-guide" id="tv-msg">${err ? `よみこめませんでした（${esc(err)}）` : `${rows.length}人。しゅっせき ばんごうの じゅん（未登録は さいご）。「だん」は いまの だん、「もん」は せいかいの かず、「クリア」は 10もん せいかい（初クリア）ずみ。「きょう・こんしゅう（月曜から）・こんげつ・ぜんぶ」は あつめた コイン・GP（つかっても へらない。この 端末の 日づけで かぞえる）。`}</p>
    <div class="tv-wrap"><table class="tv-table" id="tv-table">
      <thead><tr><th scope="col" class="tv-no">ばん<br>ごう</th>${UNITS.map(([, n]) => `<th scope="col">${n}</th>`).join('')}<th scope="col">かきかえ</th><th scope="col">コイン<br>いま</th><th scope="col">GP<br>いま</th><th scope="col" class="tv-rec">コイン<br>きょう</th><th scope="col" class="tv-rec">コイン<br>こんしゅう</th><th scope="col" class="tv-rec">コイン<br>こんげつ</th><th scope="col" class="tv-rec">コイン<br>ぜんぶ</th><th scope="col" class="tv-rec">GP<br>ぜんぶ</th><th scope="col">さいごの<br>ほぞん</th></tr></thead>
      <tbody>${body || `<tr><td colspan="${UNITS.length + 9}" class="tv-none">まだ だれも いません</td></tr>`}</tbody>
    </table></div>
    <div class="row-btns"><button type="button" class="btn" data-reload="1">さいしんに する</button></div>
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return back();
    if (b.dataset.reload) return teacherView(app, back);
  };
}
