// 合体版「Mathematics of the Gathering〜さんすうオリパ〜」の 入口（tools/build_oripa.mjs が sansu-oripa.html に まとめる）
// 土台は パック＆バトル 単体版。がくしゅう（けいさんオリパの 出題）を たした もの。docs/SANSU_ORIPA.md
// GAS の 上（?app=oripa）では、さきに サーバーの セーブを この 端末に うつしてから（oripa-gas.js）アプリを よみこむ（セーブは よみこむ ときに よまれる ため）
import './oripa-on.js'; // かならず いちばん はじめ
import { oripaSync, syncNote } from './oripa-gas.js';

(async () => {
  await oripaSync(); // GAS で ない ときは すぐ おわる
  const [{ pbMenu }, L, K, { sheet }] = await Promise.all([import('./packbattle.js'), import('./learn.js'), import('./kakikae.js'), import('./view.js')]);
  // どうさかくにん用：URL に #dbg を つけた とき だけ、いまの もんだいを そとから 見られる（tools/e2e_oripa.mjs が つかう）
  // 第30弾：あつめた きろくの「いま」（テスト用。よみこみなおしても のこる ように sessionStorage にも おく）
  const TT = /dbg/.test(location.hash) ? await import('../data/totals.js') : null, NOWK = '__oripaNow';
  if (TT && sessionStorage.getItem(NOWK)) TT.setNow(+sessionStorage.getItem(NOWK));
  const EVT = /dbg/.test(location.hash) ? await import('./oripa-event.js') : null; // 第57弾：ミニイベントを テストで いれる（GAS で ない ときは ふだんは ない）
  if (/dbg/.test(location.hash)) window.__oripaTest = { ev: (r) => EVT.setEvents(r), evClear: () => EVT.clearEvents(), evPeek: () => EVT.evPeek(), peek: L.learnPeek, poke: L.learnPoke, ups: L.learnUps, cross: L.learnCross, flashK: L.learnFlashK, taMs: L.learnTaMs, kaki: K.kakiPeek, ktest: K.ktestPeek, kakiWrite: K.kakiWrite, kakiModel: K.kakiModel, kakiPads: K.kakiPads, kumi: (x) => sessionStorage.setItem('kk-kumi', x == null ? 'auto' : String(x)), memo: L.memoPeek, now: (t) => { if (t == null) sessionStorage.removeItem(NOWK); else sessionStorage.setItem(NOWK, String(t)); TT.setNow(t); } };
  // GAS 版で サーバーに のこせて いて、まだ 出席番号が ない：がくしゅうを はじめる まえに 1回 だけ えらぶ（第19弾）
  const G = await import('./oripa-gas.js');
  if (G.gasOn() && !G.classNo() && !G.STATE.admin) { // 先生の アカウントには きかない
    const r = document.documentElement; r.classList.add('pb-on'); r.dataset.theme = 'pop';
    const { numberPick } = await import('./oripa-class.js');
    await new Promise((ok) => numberPick(() => document.getElementById('app'), ok, true));
  }
  // QR で たいせん（第24弾）：合体版 だけ（本編・単体版の ファイルには 入れない）
  const [{ setQrBattle }, { qrMenu }] = await Promise.all([import('./packbattle.js'), import('./qrbattle.js')]);
  setQrBattle(qrMenu);
  if (/dbg/.test(location.hash)) window.__qrTest = await import('./qrlink.js'); // テスト用：接続コード・QR の よみかえし（tools/qr_e2e.mjs）
  pbMenu(() => document.getElementById('app'), null);
  syncNote(sheet); // とりこんだ ときなどの おしらせ
})();
