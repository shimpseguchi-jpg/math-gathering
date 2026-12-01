// QR で たいせん（ちかくの あいて）：サーバーを つかわない 2台の たいせん（2026-12-01 第24弾。docs/SANSU_ORIPA.md 24章）
// ・つなぎかたは js/ui/qrlink.js（WebRTC の データチャネル。つなぐ やりとりは QR の よみあい・ゲームの 中の カメラ画面）
// ・たいせんの 中身は リアルタイムたいせん（js/ui/rt.js）と おなじ しくみ：おなじ 乱数の たね・おなじ ルールで、そうさの きろく（通し番号 つき）だけを おくりあう
//   （battle.js の rtCtl。デッキは「つかう デッキ」。ひきわけ・こうさん も おなじ）。ポイント・カード・きろくは かわらない（ごほうび なし）
// ・合体版（さんすうオリパ）だけ。oripa-main.js が packbattle.js に わたす（本編・単体版には 入らない）
import { BY_ID } from '../data/cards.js';
import { pvp } from '../data/enemies.js';
import { startBattle, rtCtl } from './battle.js';
import { sheet, esc, ruby, toast } from './view.js';
import { classNo, gasOn } from './oripa-gas.js';
import { call } from './server.js';
import { rtcOk, hostOffer, guestAnswer, opened, qrSvg, openCamera, closeCamera, startScan, unpackCode } from './qrlink.js';

export const QR = { OPEN_HOST: 25000, OPEN_GUEST: 180000, OPEN_CODE: 60000, POLL: 2000, HELLO: 15000, PING: 3000, SILENT: 30000, END_WAIT: 10000 };
const NET_HELP = '学校（がっこう）の ネットワークの せっていで、たんまつ どうしの つうしんが できないのかも しれません。ふたりとも おなじ Wi-Fi に つないで いるか たしかめてね。それでも つながらない ときは、先生（せんせい）に「ネットワークで たんまつ どうしの つうしん（WebRTC）が できるか」を きいて ください。';
let LINK = null, CAM = null, SCAN = null, CODE = null; // いまの つながり・カメラ・よみとり・6けた コード（{ c, k, timer }）
function cleanup() {
  if (CODE) { clearTimeout(CODE.timer); clearInterval(CODE.clock); if (!CODE.used) call('mtgQrEnd', { c: CODE.c, k: CODE.k }, 8000, true).catch(() => {}); CODE = null; } // つかわなかった コードは つかえなく する
  SCAN?.stop(); SCAN = null;
  closeCamera(CAM); CAM = null;
  if (LINK) { try { LINK.dc.close(); LINK.pc.close(); } catch { /* もう とじて いる */ } LINK = null; }
}
const myName = () => { const n = classNo(); return n ? `${n}ばん` : 'ともだち'; };

// 入口。opt：{ deck: { label, sub, d }, problems, navTop(ことば) → HTML }
export function qrMenu(app, back, opt) {
  cleanup();
  const nav = (l) => opt.navTop(l);
  const leave = () => { cleanup(); back(); };
  const bad = opt.problems?.length ? opt.problems[0] : '';
  app().innerHTML = `<main class="zukan construct pb qrb">
    ${nav('TCGモードへ')}
    <p class="eyebrow">サーバーを つかわない</p>
    <h2>QR で たいせん<small>（ちかくの あいて）</small></h2>
    <ol class="rt-steps">
      <li>${ruby('ふたりで ならんで すわる。さきに はじめる 人が「QR を 出す」、もう ひとりが「QR を よむ」。')}</li>
      <li>${ruby('よむ 人は、ゲームの 中の カメラで あいての QR を うつす。こんどは よむ 人の 画面に「へんじ」の QR が 出る。')}</li>
      <li>${ruby('さきに はじめた 人が その「へんじ」を カメラで よむと つながって、たいせんが はじまる。')}</li>
    </ol>
    <h3 class="ol-h">つかう デッキ</h3>
    <p class="deckline">${esc(opt.deck.label)}　${esc(opt.deck.sub)}</p>
    ${bad ? `<p class="ol-news" role="alert">${ruby(`デッキが まだ くめて いない：${bad}。もどって「デッキ」で なおそう。`)}</p>` : ''}
    ${rtcOk() ? '' : `<p class="ol-news" role="alert">${ruby('この ブラウザでは つかえない（WebRTC が ない）。')}</p>`}
    <div class="qrb-go">
      <button type="button" class="btn primary" data-q="host" ${bad || !rtcOk() ? 'disabled' : ''}>QR を 出す<small>さきに はじめる 人</small></button>
      <button type="button" class="btn primary" data-q="guest" ${bad || !rtcOk() ? 'disabled' : ''}>QR を よむ<small>あとから 入る 人</small></button>
    </div>
    <h3 class="ol-h">6けたの コードで つなぐ</h3>
    ${gasOn() ? `<div class="qrb-go">
      <button type="button" class="btn" data-q="chost" ${bad || !rtcOk() ? 'disabled' : ''}>コードを 出す<small>さきに はじめる 人</small></button>
      <button type="button" class="btn" data-q="cguest" ${bad || !rtcOk() ? 'disabled' : ''}>コードを 入れる<small>あとから 入る 人</small></button>
    </div><p class="ol-help">${ruby('QR の かわりに、6けたの コード（すうじ 4つ と もじ 2つ）を 入れて つなぐ。学校（がっこう）の ページの サーバーで コードを うけわたす だけで、たいせんは 2台の あいだ だけで する。')}</p>`
    : `<p class="ol-help qrb-nocode">${ruby('この しかたは 学校（がっこう）の ページでだけ つかえるよ。いまは QR で つないでね。')}</p>`}
    <p class="ol-help">${ruby('インターネットや サーバーは つかわない。おなじ Wi-Fi の ちかくの 2台で あそぶ。かっても まけても ポイント・カードは かわらない。こうさんは たいせん中の 左上（ひだりうえ）の ≡ から。')}</p>
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) return leave();
    if (b.dataset.q === 'host') return host(app, back, opt);
    if (b.dataset.q === 'guest') return guest(app, back, opt);
    if (b.dataset.q === 'chost' && gasOn()) return codeHost(app, back, opt);
    if (b.dataset.q === 'cguest' && gasOn()) return codeGuest(app, back, opt);
  };
}

// 接続コード（QR）を 見せる ところ ＋ コピー
const codeBox = (code, what) => `<div class="qrb-qr" id="qrb-qr">${qrSvg(code)}</div>
  <details class="qrb-code"><summary>${ruby(`カメラが つかえない とき（${what}の コードを コピー）`)}</summary>
    <textarea class="qrb-text" id="qrb-text" readonly rows="3">${esc(code)}</textarea>
    <button type="button" class="btn" data-copy="1">コードを コピー</button></details>`;
// カメラで よむ ところ ＋ はりつけ
const scanBox = (what) => `<div class="qrb-cam" id="qrb-cam"><video id="qrb-video" playsinline muted autoplay></video><p class="qrb-cam-msg" id="qrb-cam-msg">${ruby('カメラを じゅんび して いる…')}</p></div>
  <details class="qrb-code" id="qrb-paste"><summary>${ruby(`カメラが つかえない とき（${what}の コードを はりつけ）`)}</summary>
    <textarea class="qrb-text" id="qrb-in" rows="3" placeholder="MTGQR1…"></textarea>
    <button type="button" class="btn" data-paste="1">はりつけた コードで すすむ</button></details>`;
const copyCode = async () => {
  const t = document.getElementById('qrb-text'); if (!t) return;
  try { await navigator.clipboard.writeText(t.value); toast('コピー した'); } catch { t.select(); try { document.execCommand('copy'); toast('コピー した'); } catch { toast('コードを えらんで コピー してね'); } }
};
// カメラを ひらいて よむ。onCode(文字列) → true で おわり。カメラが つかえなければ はりつけを ひらく
async function scanInto(onCode) {
  const v = document.getElementById('qrb-video'), msg = document.getElementById('qrb-cam-msg');
  try {
    if (!CAM) CAM = await openCamera();
    if (!document.getElementById('qrb-video')) return; // もう べつの 画面
    msg.textContent = 'QR コードを わくの 中に うつしてね';
    SCAN = startScan(v, CAM, onCode);
  } catch (err) {
    const why = err?.name === 'NotAllowedError' ? 'カメラを つかう ことが ゆるされて いない' : 'カメラが つかえない';
    if (msg) msg.textContent = `${why}。下の「コードを はりつけ」で すすめてね。`;
    document.getElementById('qrb-cam')?.classList.add('off');
    const p = document.getElementById('qrb-paste'); if (p) p.open = true;
  }
}
// つながらない ときの 画面
function failScreen(app, back, opt, title) {
  cleanup();
  app().innerHTML = `<main class="zukan construct pb qrb">
    ${opt.navTop('もどる')}
    <h2>${esc(title)}</h2>
    <p class="ol-news qrb-fail" role="alert">${ruby(NET_HELP)}</p>
    <div class="row-btns"><button type="button" class="btn primary" data-again="1">もう いちど ためす</button></div>
  </main>`;
  app().onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.back || b.dataset.again) return qrMenu(app, back, opt); };
}

// ---- ホスト：QR を 出す → へんじを よむ → つながる ----
async function host(app, back, opt) {
  cleanup();
  const busy = (t) => { app().innerHTML = `<main class="zukan construct pb qrb">${opt.navTop('もどる')}<h2>QR を 出す</h2><p class="rt-wait" role="status">${ruby(t)}</p></main>`; app().onclick = (e) => { if (e.target.closest('[data-back]')) qrMenu(app, back, opt); }; };
  busy('じゅんび して いる…（カメラを つかって いいか きかれたら「許可」してね。あとで あいての へんじを よむ ときに つかうよ）');
  try { CAM = await openCamera(); } catch { CAM = null; } // さきに ひらく（iPad で つながりやすく なる）。だめでも すすむ
  let link;
  try { link = await hostOffer(); } catch (err) { return failScreen(app, back, opt, `QR を つくれなかった（${err?.message || err}）`); }
  if (!document.querySelector('main.qrb')) { closeCamera(CAM); try { link.pc.close(); } catch { /* */ } return; }
  LINK = link;
  const show = () => {
    app().innerHTML = `<main class="zukan construct pb qrb qrb-host">
      ${opt.navTop('もどる')}
      <h2>QR を 出す</h2>
      <p class="pb-guide">${ruby('① あいてに この QR を よんで もらう。')}</p>
      ${codeBox(link.code, 'よびかけ')}
      <p class="pb-guide">${ruby('② あいての 画面に「へんじ」の QR が 出たら、下の ボタンで よむ。')}</p>
      <div class="row-btns"><button type="button" class="btn primary" data-read="1">へんじの QR を よむ</button></div>
    </main>`;
  };
  const read = () => {
    app().innerHTML = `<main class="zukan construct pb qrb qrb-host">
      ${opt.navTop('もどる')}
      <h2>へんじの QR を よむ</h2>
      ${scanBox('へんじ')}
      <div class="row-btns"><button type="button" class="btn" data-show="1">じぶんの QR を もう いちど 出す</button></div>
    </main>`;
    scanInto((t) => { const i = unpackCode(t); if (i?.kind === 'a') { connect(t); return true; } if (i) toast('それは「よびかけ」の QR。あいての「へんじ」を よんでね'); return false; });
  };
  const connect = async (text) => {
    SCAN?.stop(); SCAN = null; closeCamera(CAM); CAM = null;
    busy('つないで いる…');
    try { await link.accept(text); } catch (err) { toast(`よめなかった：${err?.message || err}`); return read(); }
    if (!(await opened(link.dc, QR.OPEN_HOST))) return failScreen(app, back, opt, 'つながらなかった');
    handshake(app, back, opt, link, 'h');
  };
  show();
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return qrMenu(app, back, opt);
    if (b.dataset.copy) return copyCode();
    if (b.dataset.read) return read();
    if (b.dataset.show) { SCAN?.stop(); SCAN = null; return show(); }
    if (b.dataset.paste) { const t = document.getElementById('qrb-in')?.value || ''; const i = unpackCode(t); if (i?.kind === 'a') return connect(t); return toast('「へんじ」の コード（MTGQR1a…）を はりつけてね'); }
  };
}

// ---- ゲスト：QR を よむ → へんじの QR を 出す → つながる ----
async function guest(app, back, opt) {
  cleanup();
  app().innerHTML = `<main class="zukan construct pb qrb qrb-guest">
    ${opt.navTop('もどる')}
    <h2>QR を よむ</h2>
    <p class="pb-guide">${ruby('あいての 画面の QR を、わくの 中に うつしてね。')}</p>
    ${scanBox('よびかけ')}
  </main>`;
  let done = false;
  const answer = async (text) => {
    if (done) return; done = true;
    SCAN?.stop(); SCAN = null;
    app().querySelector('.pb-guide').textContent = 'へんじを つくって いる…';
    let link;
    try { link = await guestAnswer(text); } catch (err) { done = false; toast(`よめなかった：${err?.message || err}`); return guest(app, back, opt); }
    closeCamera(CAM); CAM = null; // へんじを つくりおわるまで カメラを あけて おく（iPad で つながりやすく なる）
    if (!document.querySelector('main.qrb-guest')) { try { link.pc.close(); } catch { /* */ } return; }
    LINK = link;
    app().innerHTML = `<main class="zukan construct pb qrb qrb-guest">
      ${opt.navTop('もどる')}
      <h2>へんじの QR</h2>
      <p class="pb-guide">${ruby('この QR を、さきに はじめた 人に よんで もらってね。よめたら つながって はじまるよ。')}</p>
      ${codeBox(link.code, 'へんじ')}
      <p class="rt-wait" role="status">${ruby('あいてが よむのを まって いる…')}</p>
    </main>`;
    if (!(await opened(link.dc, QR.OPEN_GUEST))) { if (LINK === link) failScreen(app, back, opt, 'つながらなかった'); return; }
    if (LINK === link) handshake(app, back, opt, link, 'g');
  };
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return qrMenu(app, back, opt);
    if (b.dataset.copy) return copyCode();
    if (b.dataset.paste) { const t = document.getElementById('qrb-in')?.value || ''; const i = unpackCode(t); if (i?.kind === 'o') return answer(t); return toast('「よびかけ」の コード（MTGQR1o…）を はりつけてね'); }
  };
  scanInto((t) => { const i = unpackCode(t); if (i?.kind === 'o') { answer(t); return true; } if (i) toast('それは「へんじ」の QR。あいての「よびかけ」を よんでね'); return false; });
}

// ---- つながった：あいさつ（なまえ・デッキ。ホストは 乱数の たね と 先手）→ たいせん ----
function handshake(app, back, opt, link, side) {
  const { dc } = link;
  const me = { t: 'hi', v: 1, n: myName(), d: opt.deck.d };
  if (side === 'h') { me.seed = Math.floor(Math.random() * 2 ** 31); me.first = Math.random() < 0.5 ? 'h' : 'g'; }
  let foe = null, started = false;
  const early = [];
  dc.onmessage = (e) => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.t === 'hi' && !foe) { foe = m; go(); } else early.push(m);
  };
  dc.onclose = () => { if (!started) failScreen(app, back, opt, 'つながりが きれた'); };
  try { dc.send(JSON.stringify(me)); } catch { /* onclose へ */ }
  app().innerHTML = `<main class="zukan construct pb qrb"><p class="rt-wait" role="status">${ruby('つながった！ あいての デッキを まって いる…')}</p></main>`;
  const t = setTimeout(() => { if (!foe) failScreen(app, back, opt, 'あいてから へんじが こない'); }, QR.HELLO);
  async function go() {
    clearTimeout(t);
    const seed = side === 'h' ? me.seed : foe.seed, first = side === 'h' ? me.first : foe.first;
    if (!Array.isArray(foe.d) || !foe.d.length || !foe.d.every((id) => BY_ID[id]) || seed == null) {
      try { dc.send(JSON.stringify({ t: 'bye', why: 'deck' })); } catch { /* */ }
      await sheet(`<p>${ruby('あいての デッキに、この 画面（がめん）が 知（し）らない カードが ある。ふたりとも ゲームを 最新（さいしん）に して、もう いちど ためして みよう。')}</p>`, [{ label: 'もどる', value: 0, kind: 'primary' }], { title: 'たいせん できない' });
      return qrMenu(app, back, opt);
    }
    started = true;
    const match = runPeer(app, back, opt, link, side, { seed, first, foeName: foe.n || 'あいて', foeDeck: foe.d }, early);
    const mine = first === side;
    await sheet(`<p class="ol-found">${esc(foe.n || 'あいて')}</p><p class="rt-first">${ruby(mine ? 'きみが 先（さき）に うごく' : 'あいてが 先（さき）に うごく。きみは その あと')}</p>
      <p class="ol-help">${ruby('あいての ばんの あいだは、カードを 見る ことは できるが うごかせない。')}</p>`,
      [{ label: 'はじめる', value: 1, kind: 'primary' }], { title: 'つながった！', dismiss: false });
    match.go();
  }
}

// ---- たいせん：データチャネルで そうさを おくりあう ----
function runPeer(app, back, opt, link, side, g, early) {
  const { dc } = link;
  const st = { from: 0, queue: [], draining: false, over: false, started: false, lastFoe: Date.now(), lastAny: Date.now(), mine: null, foe: null, timer: 0, ping: 0, waitEnd: 0 };
  const send = (m) => { try { if (dc.readyState === 'open') dc.send(JSON.stringify(m)); } catch { /* きれたら ping で わかる */ } };
  const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const rt = {
    flip: side === 'g', first: g.first === side,
    send(op) { send({ t: 'op', op }); st.lastFoe = Date.now(); if (rtCtl.state()?.over) settle(); },
    ready() { /* 「はじめる」で go() */ },
    waitText() { return `あいての ばん　まちじかん ${mmss(Date.now() - st.lastFoe)}`; },
  };
  const stop = () => { st.over = true; clearInterval(st.ping); clearTimeout(st.waitEnd); };
  const onMsg = (m) => {
    st.lastAny = Date.now();
    if (m.t === 'op' && m.op?.n === st.from) { st.queue.push(m.op); st.from++; st.lastFoe = Date.now(); drain(); }
    else if (m.t === 'end') { st.foe = m.r; decide(); }
    else if (m.t === 'resign') finish('w', 'resign');
    else if (m.t === 'bye') finish('', m.why === 'desync' ? 'desync' : 'gone');
  };
  dc.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
  dc.onclose = () => { if (!st.over && !st.pending) finish(st.mine && st.foe == null ? st.mine : '', 'net'); }; // けっかが もう きまって いれば それを 出す
  early.forEach(onMsg);
  // 3びょう ごとに あいずを おくる。30びょう なにも こなければ つながりが きれた
  st.ping = setInterval(() => { send({ t: 'ping' }); if (Date.now() - st.lastAny > QR.SILENT && !st.over && !st.pending) finish('', 'net'); }, QR.PING);
  async function drain() {
    if (st.draining) return;
    st.draining = true;
    while (st.queue.length && !st.over && st.started) {
      const res = await rtCtl.apply(st.queue.shift());
      if (res.over) settle();
      if (res.bad && !st.over) { send({ t: 'bye', why: 'desync' }); finish('', 'desync'); }
    }
    st.draining = false;
  }
  // たたかいが おわった：じぶんから 見た けっかを おくる。ふたりの けっかが あえば きまる
  function settle() {
    const ov = rtCtl.state()?.over;
    if (!ov || st.over || st.mine) return;
    st.mine = ov === 'draw' ? 'd' : ov === 'win' ? 'w' : 'l';
    send({ t: 'end', r: st.mine });
    decide();
    st.waitEnd = setTimeout(() => { if (!st.over) finish(st.mine, 'local'); }, QR.END_WAIT);
  }
  function decide() {
    if (!st.mine || st.foe == null || st.over) return;
    const ok = (st.mine === 'd' && st.foe === 'd') || (st.mine === 'w' && st.foe === 'l') || (st.mine === 'l' && st.foe === 'w');
    finish(ok ? st.mine : '', ok ? 'play' : 'mismatch');
  }
  // battle.js の けっかの まどを とじた あと（けっかが もう きまって いれば それを 出す）
  function report() {
    st.reported = true;
    if (st.pending) { const [r, why] = st.pending; st.pending = null; return finish(r, why); }
    if (st.over) return;
    app().innerHTML = `<main class="zukan construct pb qrb"><p class="rt-wait" role="status">${ruby('あいての けっかを まって いる…')}</p></main>`;
    settle();
  }
  function resign() {
    if (st.over) return;
    send({ t: 'resign' });
    finish('l', 'resign');
  }
  async function finish(r, why) {
    if (st.over) return;
    // たたかいが ふつうに おわった とき：battle.js の けっかの まど（えんしゅつ）を とじるのを まってから 出す（リアルタイムたいせんと おなじ じゅん）
    if (['play', 'mismatch', 'local'].includes(why) && !st.reported) { st.pending = [r, why]; clearTimeout(st.waitEnd); return; }
    stop(); rtCtl.stop();
    document.getElementById('fx')?.replaceChildren(); // こうさん・きれた ときは たたかいの えんしゅつが のこらない ように
    setTimeout(() => { if (LINK === link) cleanup(); }, 1500); // さいごの おしらせが とどく ように すこし まって とじる
    const WHY = {
      resign: r === 'w' ? `${g.foeName}が こうさん した。` : 'こうさん した。',
      desync: 'ふたりの 画面（がめん）が ずれて しまった ので、しょうぶなし。',
      mismatch: 'ふたりの けっかが くいちがった ので、しょうぶなし。',
      net: 'つながりが きれた ので、たいせんを おわった。',
      gone: 'あいてが たいせんを やめた。',
      local: 'あいての けっかが とどかなかった。この 画面の けっかを 出すよ。',
    }[why] || '';
    const cls = r === 'w' ? 'win' : r === 'l' ? 'lose' : 'draw';
    await sheet(`<p class="big-result ${cls}">${{ w: 'かった！', l: 'まけた…', d: 'ひきわけ', '': 'しょうぶなし' }[r]}</p>${WHY ? `<p class="rt-why">${ruby(WHY)}</p>` : ''}<p class="ol-help">${ruby('QR たいせんでは ポイント・カードは かわらない。')}</p>`,
      [{ label: 'つぎへ', value: 1, kind: 'primary' }], { title: 'QR たいせんの けっか', dismiss: false });
    qrMenu(app, back, opt);
  }
  const hostIds = side === 'h' ? opt.deck.d : g.foeDeck, guestIds = side === 'h' ? g.foeDeck : opt.deck.d;
  startBattle({
    deck: hostIds.map((id) => BY_ID[id]), floor: pvp({ deck: guestIds.map((id) => BY_ID[id]), name: g.foeName, first: 'P', smartBlock: false }), floorName: `${g.foeName}と たいせん`, diff: 'normal',
    seed: g.seed, rt,
    quit: { label: 'こうさんする（まけに なる）', note: 'こうさんすると、この たいせんは まけに なるよ。ほんとうに やめる？', go: resign },
    onEnd: () => report(),
  });
  return {
    go() {
      if (st.over) return;
      st.started = true; st.lastFoe = Date.now();
      if (rt.first) rtCtl.begin(); else toast(`${g.foeName}の ばんから はじまる`);
      drain();
    },
  };
}

// ---- 6けたの コード（第26弾。GAS 版 だけ）：サーバー（GAS）を ゆうびんうけ に して、コード ⇔ 接続コード（第24弾）を うけわたす ----
// コード：すうじ 4つ ＋ もじ 2つ（A〜I）。画面では「4827-CE」。つかえるのは 5分・つかい おわったら つかえなく なる（gas/Code.gs の mtgQr…）
export const showCode = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const CODE_MSG = {
  bad: 'コードは すうじ 4つ と もじ 2つ だよ。',
  none: 'その コードは 見つからないよ。すうじと もじを もう いちど たしかめてね。',
  old: 'その コードは じかんが すぎて つかえなく なったよ（コードは 5ふんで きえる）。あいてに あたらしい コードを 出して もらってね。',
  used: 'その コードは もう つかわれたよ。あいてに あたらしい コードを 出して もらってね。',
  net: 'サーバーに つながらなかった。もう いちど ためしてね。',
};
// ホスト：コードを 出す → あいてが 入れるのを まつ（2びょう ごとに しらべる）→ つながる
async function codeHost(app, back, opt) {
  cleanup();
  const busy = (t) => { app().innerHTML = `<main class="zukan construct pb qrb qrb-chost">${opt.navTop('もどる')}<h2>コードを 出す</h2><p class="rt-wait" role="status">${ruby(t)}</p></main>`; };
  app().onclick = (e) => { if (e.target.closest('[data-back]')) qrMenu(app, back, opt); };
  busy('コードを つくって いる…');
  let link, r;
  try { link = await hostOffer(); } catch (err) { return failScreen(app, back, opt, `コードを つくれなかった（${err?.message || err}）`); }
  try { r = await call('mtgQrHost', { p: link.code }, 15000, true); } catch { try { link.pc.close(); } catch { /* */ } return codeFail(app, back, opt, CODE_MSG.net); }
  if (!document.querySelector('main.qrb-chost')) { try { link.pc.close(); } catch { /* */ } call('mtgQrEnd', { c: r.c, k: r.k }, 8000, true).catch(() => {}); return; }
  LINK = link;
  const code = CODE = { c: r.c, k: r.k, until: Date.now() + r.left, timer: 0, clock: 0, used: false };
  app().innerHTML = `<main class="zukan construct pb qrb qrb-chost">
    ${opt.navTop('もどる')}
    <h2>コードを 出す</h2>
    <p class="pb-guide">${ruby('あいてに この コードを 「コードを 入れる」で 入れて もらってね。')}</p>
    <p class="qrb-bigcode" id="qrb-code" aria-label="コード ${esc(r.c.split('').join(' '))}">${esc(showCode(r.c))}</p>
    <p class="qrb-left" id="qrb-left">のこり ${mmss(r.left)}</p>
    <p class="rt-wait" role="status">${ruby('あいてが コードを 入れるのを まって いる…')}</p>
  </main>`;
  code.clock = setInterval(() => { const el = document.getElementById('qrb-left'); if (el) el.textContent = `のこり ${mmss(code.until - Date.now())}`; }, 1000);
  const poll = async () => {
    if (CODE !== code) return;
    let x = null;
    try { x = await call('mtgQrPoll', { c: code.c, k: code.k }, 8000, true); } catch { /* つぎに もう いちど */ }
    if (CODE !== code) return;
    if (x?.st === 'ok') {
      code.used = true; clearInterval(code.clock); CODE = null;
      busy('あいてが コードを 入れた！ つないで いる…');
      try { await link.accept(x.a); } catch { return failScreen(app, back, opt, 'つながらなかった'); }
      if (!(await opened(link.dc, QR.OPEN_HOST))) return failScreen(app, back, opt, 'つながらなかった');
      return handshake(app, back, opt, link, 'h');
    }
    if (x?.st === 'old' || x?.st === 'none' || Date.now() > code.until + 5000) { code.used = true; return codeFail(app, back, opt, 'コードの じかんが すぎたよ（5ふん）。もう いちど 「コードを 出す」から やりなおしてね。', 'chost'); }
    code.timer = setTimeout(poll, QR.POLL);
  };
  code.timer = setTimeout(poll, QR.POLL);
}
// コードの まちがい・じかんぎれ など：やさしい あんない
function codeFail(app, back, opt, msg, again = 'cguest') {
  cleanup();
  app().innerHTML = `<main class="zukan construct pb qrb">
    ${opt.navTop('もどる')}
    <h2>${again === 'chost' ? 'コードを 出す' : 'コードを 入れる'}</h2>
    <p class="ol-news qrb-codemsg" role="alert">${ruby(msg)}</p>
    <div class="row-btns"><button type="button" class="btn primary" data-q="${again}">もう いちど</button></div>
  </main>`;
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back) return qrMenu(app, back, opt);
    if (b.dataset.q === 'chost') return codeHost(app, back, opt);
    if (b.dataset.q === 'cguest') return codeGuest(app, back, opt);
  };
}
// ゲスト：アプリの 中の キーボード（すうじ 0〜9 と A〜I。OS の キーボードは 出さない）で 6けた → つながる
const NUM = '1234567890', ABC = 'ABCDEFGHI';
function codeGuest(app, back, opt, pre = '') {
  cleanup();
  let v = pre;
  const slot = (i) => `<span class="qrk-slot ${i === v.length ? 'cur' : ''} ${i >= 4 ? 'abc' : ''}">${esc(v[i] || '')}</span>`;
  const draw = (msg = '') => {
    const pos = v.length, wantNum = pos < 4, full = pos >= 6;
    app().innerHTML = `<main class="zukan construct pb qrb qrb-cguest">
      ${opt.navTop('もどる')}
      <h2>コードを 入れる</h2>
      <p class="pb-guide">${ruby('あいての 画面の コード（すうじ 4つ と もじ 2つ）を 入れてね。')}</p>
      <p class="qrk-code" id="qrk-code" role="status" aria-label="入れた コード ${esc(v.split('').join(' '))}">${[0, 1, 2, 3].map(slot).join('')}<i class="qrk-dash">-</i>${[4, 5].map(slot).join('')}</p>
      ${msg ? `<p class="ol-news qrb-codemsg" role="alert">${ruby(msg)}</p>` : ''}
      <div class="qrk" role="group" aria-label="コードの キーボード">
        <div class="qrk-row">${[...NUM].map((k) => `<button type="button" class="qrk-key" data-k="${k}" ${!wantNum || full ? 'disabled' : ''}>${k}</button>`).join('')}</div>
        <div class="qrk-row">${[...ABC].map((k) => `<button type="button" class="qrk-key abc" data-k="${k}" ${wantNum || full ? 'disabled' : ''}>${k}</button>`).join('')}</div>
        <div class="qrk-row"><button type="button" class="qrk-key del" data-k="del" ${pos ? '' : 'disabled'}>1もじ けす</button><button type="button" class="btn primary qrk-go" data-go="1" ${full ? '' : 'disabled'}>つなぐ</button></div>
      </div>
    </main>`;
  };
  draw();
  const go = async () => {
    const c = v;
    app().innerHTML = `<main class="zukan construct pb qrb qrb-cguest">${opt.navTop('もどる')}<h2>コードを 入れる</h2><p class="rt-wait" role="status">${ruby('コードを しらべて いる…')}</p></main>`;
    let g;
    try { g = await call('mtgQrGet', { c }, 15000, true); } catch { v = c; return draw(CODE_MSG.net); }
    if (!document.querySelector('main.qrb-cguest')) return;
    if (g?.st !== 'ok') { v = c; return draw(CODE_MSG[g?.st] || CODE_MSG.none); }
    let link;
    try { link = await guestAnswer(g.p); } catch (err) { return failScreen(app, back, opt, `つなげなかった（${err?.message || err}）`); }
    let a;
    try { a = await call('mtgQrAnswer', { c, a: link.code }, 15000, true); } catch { a = { st: 'net' }; }
    if (a?.st !== 'ok') { try { link.pc.close(); } catch { /* */ } v = c; return draw(CODE_MSG[a?.st] || CODE_MSG.net); }
    if (!document.querySelector('main.qrb-cguest')) { try { link.pc.close(); } catch { /* */ } return; }
    LINK = link;
    app().querySelector('.rt-wait').textContent = 'つないで いる…';
    if (!(await opened(link.dc, QR.OPEN_CODE))) { if (LINK === link) failScreen(app, back, opt, 'つながらなかった'); return; }
    if (LINK === link) handshake(app, back, opt, link, 'g');
  };
  app().onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.back) return qrMenu(app, back, opt);
    if (b.dataset.go && v.length === 6) return go();
    const k = b.dataset.k; if (!k) return;
    if (k === 'del') v = v.slice(0, -1);
    else if (v.length < 4 && NUM.includes(k)) v += k;
    else if (v.length >= 4 && v.length < 6 && ABC.includes(k)) v += k;
    draw();
  };
}
