// 第57弾：ミニイベント（ゲームの がわ。docs/SANSU_ORIPA.md 57章）
// ・GAS 版：ひらいた とき サーバーの mtgEvents で「やって いる・これからの イベント」と サーバーの 時刻を もらう（oripa-gas.js）
//   きょうは「もらった サーバーの 時刻 ＋ ひらいてから たった 時間（performance.now）」で きめる ＝ 端末の 時計を かえても かわらない
// ・GAS で ない とき（ファイル・試遊リンク）：イベントは ない
// ・画面を ひらいた まま 10分 いじょう たってから もどって きた ときは もう いちど もらう（先生が あとから つくった イベントも 出る）
import { evBest, evUnit, evDay, evLive, UNIT_NAME } from '../data/learn.js';

const EV = { rows: [], now: 0, t0: 0 };
const mono = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
export function setEvents(r) {
  if (!r || !Array.isArray(r.rows) || !(+r.now > 0)) return;
  EV.rows = r.rows.filter((x) => x && x.u && x.s && x.e).map((x) => ({ id: String(x.id || ''), u: String(x.u), s: String(x.s), e: String(x.e), n: +x.n }));
  EV.now = +r.now; EV.t0 = mono();
}
export const clearEvents = () => { EV.rows = []; EV.now = 0; EV.t0 = 0; };
export const evNow = () => (EV.now ? EV.now + (mono() - EV.t0) : 0);
export const evToday = () => (EV.now ? evDay(evNow()) : '');
export const evAge = () => (EV.now ? mono() - EV.t0 : Infinity);
// その たんげん（st.mode）で いま やって いる イベント（いちばん 大きい ばいりつ）。ない ときは null
export const evFor = (mode) => (EV.now ? evBest(EV.rows, evUnit(mode), evToday()) : null);
// いま やって いる イベント（たんげんごとに 1つ）
export function evActive() {
  const t = evToday(), seen = {};
  for (const x of EV.rows) if (evLive(x, t)) { const b = evBest(EV.rows, x.u, t); if (b) seen[x.u] = b; }
  return Object.values(seen);
}
const md = (d) => `${+d.slice(5, 7)}月${+d.slice(8, 10)}日`;
export const evLine = (x) => `イベントちゅう！ ${UNIT_NAME[x.u] || x.u} を とくと コイン ${x.n}ばい（${md(x.e)}まで）`;
// ホームの バナー（やって いる ときだけ）
export function evBannerHTML() {
  const a = evActive();
  return a.length ? `<div class="oripa-ev" id="oripa-ev" role="status">${a.map((x) => `<p class="oripa-ev-line" data-evu="${x.u}"><b>★</b>${evLine(x)}</p>`).join('')}</div>` : '';
}
// もんだい画面の しるし
export const evChipHTML = (mode) => { const x = evFor(mode); return x ? `<span class="lq-ev" id="lq-ev">イベント コイン ${x.n}ばい</span>` : ''; };
// テスト用（#dbg）
export const evPeek = () => ({ rows: EV.rows.slice(), today: evToday(), now: evNow() });
