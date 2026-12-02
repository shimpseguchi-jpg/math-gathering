// さんすうオリパの GAS 版（gas/oripa.html・?app=oripa）の セーブを、にせものの Google（tools/gasmock.mjs）で しらべる（Playwright。2026-12-01 第18弾）
// つかいかた：node tools/build_gas.mjs && node tools/e2e_oripa_gas.mjs   （OUT=… CHROME=…）
// ・この テストの 中で 小さな サーバーを たてて、gas/oripa.html に google.script.run の かわり（/rpc）を さしこむ。Code.gs は 1つ（スプレッドシートも 1つ）
// ・ブラウザの「コンテキスト」を 1つの 端末と みなす（localStorage が べつ）。おなじ 学校アカウントで べつの 端末から ひらくと つづきから
import http from 'http';
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { makeGas } from './gasmock.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.OUT || (await import('os')).tmpdir();
const { G, setUser, book, props } = makeGas('');
let down = false;
// google.script.run の かわり：学校アカウントは window.__gasUser（テストが 端末ごとに きめる）
const SHIM = `<script>
window.google = { script: { run: (function mk(ok, ng) { return new Proxy({}, { get: function (_, fn) {
  if (fn === 'withSuccessHandler') return function (f) { return mk(f, ng); };
  if (fn === 'withFailureHandler') return function (f) { return mk(ok, f); };
  return function (arg) {
    fetch('/rpc', { method: 'POST', body: JSON.stringify({ fn: fn, arg: arg === undefined ? null : arg, user: window.__gasUser || '' }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j.ok) { if (ok) ok(j.r); } else if (ng) ng(new Error(j.e)); }, function (e) { if (ng) ng(e); });
  };
} }); })() } };
</script>`;
const PAGE = readFileSync(join(ROOT, 'gas/oripa.html'), 'utf8').replace('<head>', `<head>\n${SHIM}`).replace('<base target="_top">', '');
const body = (req) => new Promise((ok) => { let t = ''; req.on('data', (c) => { t += c; }); req.on('end', () => ok(t)); });
const rpc = [];
const server = http.createServer(async (req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (req.method === 'POST' && req.url === '/rpc') {
    const q = JSON.parse(await body(req) || '{}');
    if (down) { res.writeHead(503); return res.end(); }
    rpc.push(q.fn);
    if (q.fn === 'mtgAdminUpdate') await new Promise((r) => setTimeout(r, 1500)); // 第32弾：ほんものは 1分ほど かかる（じっこう中の 表示を 見る ため すこし まつ）
    try {
      if (typeof G[q.fn] !== 'function' || !/^mtg[A-Z]/.test(q.fn)) throw new Error(`Script function not found: ${q.fn}`);
      setUser(String(q.user || ''));
      const r = G[q.fn](q.arg == null ? undefined : JSON.parse(JSON.stringify(q.arg)));
      return json({ ok: true, r: r === undefined ? null : JSON.parse(JSON.stringify(r)) });
    } catch (e) { return json({ ok: false, e: String(e.message || e) }); }
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(PAGE);
}).listen(0);
const url = `http://localhost:${server.address().port}/oripa#dbg`;

const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const browser = await chromium.launch(existsSync(CHROME) ? { executablePath: CHROME } : {});
const fails = [], errors = [];
const check = (name, ok, got = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `（${got}）` : ''}`); if (!ok) fails.push(name); };
const serverSave = (user) => { setUser(user); const r = G.mtgOripaLoad(); return r && JSON.parse(r.data); };
const mainOf = (o) => (o ? JSON.parse(o['motg-sansu-oripa-v1'] || 'null') : null);
// 端末を 1つ ひらく：user＝学校アカウント、local＝その 端末に もとから ある セーブ（さいしょの 1回 だけ 入れる）
// no：出席番号の 画面が 出たら えらぶ 番号（第19弾）。dev.picked：その 画面が 出たか
const OWNER = 'sensei@school.ed.jp';
async function device(user, local = null, no = 1) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([u, l]) => {
    window.__gasUser = u;
    if (l && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(l)) localStorage.setItem(k, v); }
  }, [user, local]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url); await page.locator('.oripa-doors, .cn-pick').first().waitFor({ timeout: 20000 });
  let picked = null;
  if (await page.locator('.cn-pick').count()) {
    picked = { home: await page.locator('.oripa-doors').count(), btns: await page.locator('.cn-no').count(), guide: (await page.locator('.cn-pick .pb-guide').innerText()).replace(/\s+/g, ' '), back: await page.locator('.cn-pick [data-back]').count() };
    await page.click(`.cn-no[data-no="${no}"]`); await page.locator('#sheet:not([hidden]) button:has-text("これで いい")').click();
    await page.locator('.oripa-doors').waitFor({ timeout: 10000 });
  }
  await page.waitForTimeout(300);
  return { ctx, page, picked };
}
const note = async (page) => { const t = await page.evaluate(() => document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || ''); const b = t ? (await page.locator('#sheet .sheet-body').innerText()).replace(/\s+/g, ' ') : ''; return { t, b }; };
const closeNote = async (page) => { if (await page.locator('#sheet:not([hidden]) button').count()) await page.locator('#sheet:not([hidden]) button').first().click(); await page.waitForTimeout(150); };
const coins = (page) => page.locator('#pb-pts').innerText();
const waitSent = async (page, pred, ms = 8000) => { for (let t = 0; t < ms; t += 250) { await page.waitForTimeout(250); if (pred()) return true; } return false; };

// ① はじめて GAS 版を ひらく 端末（まえから この 端末に セーブが ある）→ サーバーへ 1回 だけ とりこむ
const local = { 'motg-sansu-oripa-v1': JSON.stringify({ v: 8, oripa: 1, open: 1, pts: 777, gp: 5, cards: { W10: 2, W02: 2, W03: 1, G01: 2, G11: 1, C18: 1, W31: 1, W101: 1, G09: 1 }, decks: [], beat: {}, tcg: 1, learn: { units: { chain: { dan: 7, ok: 12, clear: 1, up: 0, dn: 0 } }, kaki: { ok: 4, clear: 0 }, combo: 0 } }) };
const A = await device('taro@school.ed.jp', local, 12);
const nA = await note(A.page);
await A.page.screenshot({ path: `${out}/oripa_gas_1_import.png` });
const sv1 = mainOf(serverSave('taro@school.ed.jp'));
check('① はじめて GAS 版を ひらいた 端末に セーブが あれば、サーバーへ 1回 だけ とりこむ。とりこんだ ことが わかる おしらせ（コイン・カードの 数）', nA.t === 'セーブを とりこんだ' && /とりこんだ/.test(nA.b) && /コイン 777/.test(nA.b) && sv1?.pts === 777 && sv1.tcg === 1 && sv1.learn.kaki.ok === 4 && rpc.includes('mtgOripaImport'), JSON.stringify({ nA, pts: sv1?.pts }));
await closeNote(A.page);
check('① 画面は いつもの ホーム（コインは とりこんだ セーブの まま）', (await coins(A.page)) === '777' && await A.page.locator('.oripa-doors [data-go=tcg]').count() === 1, await coins(A.page));
check('①b GAS 版で はじめて ひらくと、がくしゅうを はじめる まえに 1回 だけ 出席番号を えらぶ（大きな 数字の ボタン 1〜40・もどる なし）', !!A.picked && A.picked.home === 0 && A.picked.btns === 40 && A.picked.back === 0 && /しゅっせき ばんごう/.test(A.picked.guide), JSON.stringify(A.picked));
await waitSent(A.page, () => serverSave('taro@school.ed.jp')?.['motg-sansu-oripa:no'] === '12');
check('①b 出席番号は セーブに 入って サーバーに のこる。ホームに「ばんごうを かえる（12ばん）」。先生で ない アカウントには「先生用」は 出ない', serverSave('taro@school.ed.jp')?.['motg-sansu-oripa:no'] === '12' && /12ばん/.test(await A.page.locator('[data-cno]').innerText()) && await A.page.locator('[data-teacher]').count() === 0, JSON.stringify(serverSave('taro@school.ed.jp')?.['motg-sansu-oripa:no']));
// ② あそぶと（がくしゅうで せいかい）セーブが サーバーへ（2.5びょう まとめて）
await A.page.click('[data-go=learn]'); await A.page.click('[data-unit=add]');
for (let i = 0; i < 80; i++) { const q = await A.page.evaluate(() => window.__oripaTest.peek()); if (q && !q.busy && !q.spin) break; await A.page.waitForTimeout(100); }
const q = await A.page.evaluate(() => window.__oripaTest.peek());
for (const d of String(q.ans)) await A.page.click(`[data-key="${d}"]`);
await A.page.click('[data-ent]'); await A.page.waitForTimeout(400);
const ptsA = JSON.parse(await A.page.evaluate(() => localStorage.getItem('motg-sansu-oripa-v1'))).pts;
const sent = await waitSent(A.page, () => mainOf(serverSave('taro@school.ed.jp'))?.pts === ptsA);
check('② あそぶと セーブが サーバーに のこる（がくしゅうで せいかい → コインが ふえた セーブ）', ptsA > 777 && sent && rpc.includes('mtgOripaSave'), `${ptsA}`);
// ③ べつの 端末（おなじ 学校アカウント・端末の 中は から）→ サーバーの セーブで つづきから
const B = await device('taro@school.ed.jp');
const nB = await note(B.page);
await B.page.screenshot({ path: `${out}/oripa_gas_2_restore.png` });
const lsB = JSON.parse(await B.page.evaluate(() => localStorage.getItem('motg-sansu-oripa-v1')));
check('③ べつの 端末で ひらくと サーバーの セーブで つづきから（コイン・GP・カード・TCGモード・かきかえ・たんげん）。おしらせは 出ない', (await coins(B.page)) === String(ptsA) && lsB.pts === ptsA && lsB.gp >= 5 && lsB.tcg === 1 && lsB.learn.kaki.ok === 4 && lsB.learn.units.add.ok >= 1 && !nB.t && await B.page.locator('.oripa-doors [data-go=tcg]').count() === 1, JSON.stringify({ c: await coins(B.page), nB }));
// ④ ブラウザの データを けしても（端末の 中を から に して ひらきなおす）サーバーから もどる
await B.page.evaluate(() => localStorage.clear()); await B.page.reload(); await B.page.locator('.oripa-doors').waitFor();
check('④ ブラウザの データを けしても、ひらきなおすと サーバーから もどる', (await coins(B.page)) === String(ptsA), await coins(B.page));
// ⑤ サーバーに もう セーブが ある アカウントで、べつの セーブが ある 端末を ひらく → とりこまない（上書き しない）
const other = { 'motg-sansu-oripa-v1': JSON.stringify({ v: 8, oripa: 1, open: 1, pts: 5, gp: 0, cards: {}, decks: [], beat: {}, tcg: 0, learn: { units: {} } }) };
const C = await device('taro@school.ed.jp', other);
const nC = await note(C.page);
check('⑤ サーバーに もう セーブが あれば、端末の セーブは とりこまない（サーバーの セーブで あそぶ・サーバーは かわらない）。この 端末で はじめて ひらいた ときは「とりこまなかった」と しらせる', nC.t === 'サーバーの セーブ' && /とりこまずに/.test(nC.b) && (await coins(C.page)) === String(ptsA) && mainOf(serverSave('taro@school.ed.jp')).pts === ptsA, JSON.stringify({ nC, c: await coins(C.page) }));
// ⑥ ほかの 子（べつの アカウント）は じぶんの セーブ（はじめは はじめから）
const D = await device('hanako@school.ed.jp', null, 3);
check('⑥ ほかの 子の アカウントは べつの セーブ（はじめは 200コイン から）', (await coins(D.page)) === '200' && !(await note(D.page)).t, await coins(D.page));
// ⑦ サーバーに つながらない：この 端末の セーブで あそぶ（おしらせ）。サーバーの セーブは かわらない
down = true;
const E = await device('taro@school.ed.jp', { 'motg-sansu-oripa-v1': JSON.stringify({ v: 8, oripa: 1, open: 1, pts: 33, gp: 0, cards: {}, decks: [], beat: {}, learn: { units: {} } }) });
const nE = await note(E.page);
down = false;
check('⑦ サーバーに つながらない ときは、この 端末の セーブで あそぶ（おしらせ）。サーバーの セーブは かわらない', nE.t === 'サーバーに つながらない' && (await coins(E.page)) === '33' && mainOf(serverSave('taro@school.ed.jp')).pts === ptsA, JSON.stringify(nE));
// ⑧ オリパ専用（本編の ひきつぎは ない）・シートに メールアドレスは 書かない
setUser('taro@school.ed.jp');
check('⑧ オリパ専用の サーバー（第31弾）：本編の ひきつぎ（mtgSaveDownload）は ない・セーブの 行は「読めない 番号:oripa」。シートに メールアドレスは 書かない', typeof G.mtgSaveDownload !== 'function' && book.sheets['ひきつぎ'].sh.cells.slice(1).filter((r) => r && r[0]).every((r) => /^[0-9a-f]{24}:oripa$/.test(r[0])) && !JSON.stringify(book.sheets['ひきつぎ'].sh.cells).includes('taro') && book.sheets['ひきつぎ'].sh.cells.length >= 2);
// ⑩ べつの 端末（おなじ アカウント）では もう きかない。「ばんごうを かえる」で なおせる
check('⑩ おなじ アカウントの べつの 端末では 出席番号を もう きかない（サーバーの セーブに ある）', B.picked === null && /12ばん/.test(await B.page.locator('[data-cno]').innerText()), JSON.stringify(B.picked));
await B.page.click('[data-cno]'); await B.page.locator('.cn-pick').waitFor();
const tapBad = []; // 第20弾：タップできる ものどうしの かさなり・ちかすぎ（tools/tapcheck.mjs）
const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
const navBad = []; // 第23弾：「もどる」は 左上に 1つ
const navLook = async (pg, where) => { const r = await navCheck(pg); if (!r.ok) navBad.push(`${where}：${r.why}`); };
const tapLook = async (pg, where) => { await pg.waitForTimeout(200); const r = await tapOverlaps(pg); for (const x of r.pairs) tapBad.push(`${where} かさなり ${x.a} × ${x.b}`); for (const x of r.near) tapBad.push(`${where} ちかい(${x.gap}px) ${x.a} × ${x.b}`); };
await tapLook(B.page, 'しゅっせき ばんごう'); await navLook(B.page, 'しゅっせき ばんごう（えらびなおし）');
const chg = { back: await B.page.locator('.cn-pick [data-back]').count(), on: await B.page.locator('.cn-no.on').getAttribute('data-no') };
await B.page.click('.cn-no[data-no="7"]'); await B.page.locator('#sheet:not([hidden]) button:has-text("これで いい")').click(); await B.page.locator('.oripa-doors').waitFor();
const sent7 = await waitSent(B.page, () => serverSave('taro@school.ed.jp')?.['motg-sansu-oripa:no'] === '7');
check('⑩「ばんごうを かえる」で えらびなおせる（いまの 番号が 光る・もどる あり）→ サーバーに のこる', chg.back === 1 && chg.on === '12' && sent7 && /7ばん/.test(await B.page.locator('[data-cno]').innerText()), JSON.stringify(chg));
// ⑪ 先生（管理者）の アカウント：出席番号は きかない・ホームに「先生用」→ 一覧に 出席番号の じゅんで 出る
const T = await device(OWNER);
const tHome = { cno: await T.page.locator('[data-cno]').count(), teacher: await T.page.locator('[data-teacher]').count() };
await tapLook(T.page, '先生の ホーム');
await T.page.click('[data-teacher]'); await T.page.locator('#tv-table').waitFor();
await T.page.screenshot({ path: `${out}/oripa_gas_3_teacher.png` });
await tapLook(T.page, '先生画面'); await navLook(T.page, '先生画面');
// 第34弾：先生画面は 画面の はば いっぱい（スマホ たて・よこ・iPad・PC）。ばんごうの 列は よこに スクロールしても 左に のこる
const tvWide = [];
for (const [w, h] of [[390, 844], [844, 390], [1180, 820], [1600, 900]]) {
  await T.page.setViewportSize({ width: w, height: h }); await T.page.waitForTimeout(150);
  tvWide.push(await T.page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect(), app = getComputedStyle(document.getElementById('app'));
    const inner = innerWidth - parseFloat(app.paddingLeft) - parseFloat(app.paddingRight), wrap = document.querySelector('.tv-wrap');
    const no0 = r('#tv-table tbody .tv-no').left, cell0 = r('#tv-table tbody td').left;
    wrap.scrollLeft = 400; const no1 = r('#tv-table tbody .tv-no').left, cell1 = r('#tv-table tbody td').left, hd1 = r('#tv-table thead .tv-no').left; wrap.scrollLeft = 0;
    return { w: innerWidth, main: Math.round(r('main.tv').width), msg: Math.round(r('#tv-msg').width), wrap: Math.round(r('.tv-wrap').width), inner: Math.round(inner), stick: Math.round(no1 - no0) === 0 && Math.round(hd1 - no0) === 0, moved: Math.round(cell0 - cell1), scrollable: wrap.scrollWidth > wrap.clientWidth, maxScroll: Math.min(400, wrap.scrollWidth - wrap.clientWidth), font: parseFloat(getComputedStyle(document.querySelector('#tv-table td')).fontSize) };
  }));
}
await T.page.setViewportSize({ width: 390, height: 844 }); await T.page.waitForTimeout(150);
check('第34弾 先生画面：どの はばでも 画面の はば いっぱい（説明の 囲み・表の わくも おなじ はば）。字は 14px いじょう', tvWide.every((x) => Math.abs(x.main - x.inner) <= 2 && x.msg === x.main && x.wrap === x.main && x.font >= 14), JSON.stringify(tvWide));
check('第34弾 先生画面：ばんごうの 列は よこに スクロールしても 左に のこる（sticky。ほかの 列は うごく）', tvWide.filter((x) => x.scrollable).every((x) => x.stick && x.moved > 0 && Math.abs(x.moved - x.maxScroll) <= 1) && tvWide.filter((x) => x.scrollable).length >= 3, JSON.stringify(tvWide.map((x) => [x.w, x.scrollable, x.stick, x.moved])));
const tv = await T.page.evaluate(() => [...document.querySelectorAll('#tv-table tbody tr')].map((tr) => [...tr.children].map((c) => c.innerText.replace(/\s+/g, ' ').trim())));
const taro = tv.find((r) => r[0] === '7'), hana = tv.find((r) => r[0] === '3');
const thd = await T.page.evaluate(() => [...document.querySelectorAll('#tv-table thead th')].map((c) => c.innerText.replace(/\s+/g, '')).join());
check('第30弾 先生画面：「コイン きょう・こんしゅう・こんげつ・ぜんぶ」「GP ぜんぶ」の 列。まえの セーブ（777コイン）は 777 から かぞえはじめ、あつめた ぶんが きょう・こんしゅう・こんげつに 入る',
  /コインいま,GPいま,コインきょう,コインこんしゅう,コインこんげつ,コインぜんぶ,GPぜんぶ,さいごのほぞん$/.test(thd) && taro?.[10] === String(ptsA - 777) && taro?.[11] === String(ptsA - 777) && taro?.[12] === String(ptsA - 777) && taro?.[13] === String(ptsA) && +taro?.[14] >= 5 && hana?.[13] != null,
  JSON.stringify({ thd, taro: taro?.slice(8), ptsA }));
check('第28弾 先生画面：ひきざんの つぎに「3つ いじょう」の 列（いまの だん・せいかい数・初クリア）', /^ばんごう,たしざん,ひきざん,3ついじょう,まぜまぜ,/.test(thd) && /7だん 12もん/.test(taro?.[3] || '') && /クリア/.test(taro?.[3] || ''), JSON.stringify({ thd, chain: taro?.[3] }));
check('⑪ 先生の アカウント：出席番号は きかない・ホームに「先生用」の 入口', T.picked === null && tHome.teacher === 1, JSON.stringify({ picked: T.picked, tHome }));
check('⑪ 先生画面：出席番号を 登録すると 一覧に 出る（出席番号の じゅん・単元ごとの だんと せいかい数・かきかえ・コイン）。よむ だけ', !!taro && !!hana && tv.indexOf(hana) < tv.indexOf(taro) && /1だん 1もん/.test(taro[1]) && /4/.test(taro[7]) && taro[8] === String(ptsA) && (await T.page.locator('#tv-table input, #tv-table button').count()) === 0, JSON.stringify(tv));
// 第32弾：先生画面の「ゲームを 最新に する」（先生だけ）
const up0 = props.ORIPA_META ?? null;
const upBtn = await T.page.locator('.tv [data-update]').count();
await T.page.click('.tv [data-update]');
const upRun = { dis: await T.page.locator('.tv [data-update]').isDisabled(), t: await T.page.locator('#tv-upd-msg').innerText() };
await T.page.waitForFunction(() => ['ok', 'ng'].includes(document.getElementById('tv-upd-msg')?.dataset.st), null, { timeout: 120000 });
const upEnd = { st: await T.page.locator('#tv-upd-msg').getAttribute('data-st'), t: await T.page.locator('#tv-upd-msg').innerText() };
const meta = props.ORIPA_META ? JSON.parse(props.ORIPA_META) : null;
await T.page.screenshot({ path: `${out}/oripa_gas_4_update.png` });
check('第32弾 先生画面：「ゲームを 最新に する」が ある → おすと「最新に して います」（ボタンは おせない）→ GitHub の oripa.html を とりこんで「最新に しました…ひらくと 新しい ゲーム」',
  upBtn === 1 && upRun.dis && /最新に して います/.test(upRun.t) && upEnd.st === 'ok' && /最新に しました/.test(upEnd.t) && /もう一度 ひらく/.test(upEnd.t) && !up0 && meta?.built > 0 && meta.size > 2000000 && rpc.includes('mtgAdminUpdate'),
  JSON.stringify({ upBtn, upRun, upEnd, meta: meta && { built: meta.built, size: meta.size } }));
await tapLook(T.page, '先生画面（最新に した あと）');
await T.page.click('.tv [data-back]'); await T.page.locator('.oripa-doors').waitFor();
check('タップの かさなり（GAS 版）：しゅっせき ばんごう・ホーム（ばんごうを かえる・先生用）・先生画面で、タップできる ものどうしが かさならず 4px いじょう はなれて いる', tapBad.length === 0, tapBad.slice(0, 6).join(' ｜ '));
check('第23弾「もどる」の おき場所（GAS 版）：しゅっせき ばんごうの えらびなおし・先生画面も「◀ いく さき」が 左上に 1つ だけ', navBad.length === 0, navBad.join(' ｜ '));
// 第32弾：先生で ない 子には 先生用・最新に する ボタンは ない。直接 よんでも 書きかえない
{ const meta1 = props.ORIPA_META;
  const kid = { teacher: await B.page.locator('[data-teacher]').count(), upd: await B.page.locator('[data-update]').count() };
  const direct = await B.page.evaluate(() => new Promise((ok) => google.script.run.withSuccessHandler(() => ok('ok')).withFailureHandler((e) => ok(`ng:${e.message}`)).mtgAdminUpdate()));
  check('第32弾：先生で ない 子には「先生用」も「ゲームを 最新に する」も 出ない。直接 mtgAdminUpdate を よんでも エラーで、何も 書きかえない', kid.teacher === 0 && kid.upd === 0 && /^ng:.*先生だけ/.test(direct) && props.ORIPA_META === meta1, JSON.stringify({ kid, direct })); }
// ⑫ パックを あける 間（第21弾）：さいごに あけた 時刻は セーブ（サーバー）に のこる → べつの 端末でも まつ
const J1 = await device('jiro@school.ed.jp', { 'motg-sansu-oripa-v1': JSON.stringify({ v: 8, oripa: 1, open: 1, pts: 500, gp: 0, cards: {}, decks: [], beat: {}, learn: { units: {} } }) }, 21);
await closeNote(J1.page);
await J1.page.click('.oripa-doors [data-go=trial]'); await J1.page.locator('.pop-trial').waitFor();
await J1.page.click('[data-buy=trial]'); await J1.page.locator('#sheet:not([hidden]) button:has-text("あける")').first().click();
const sentAt = await waitSent(J1.page, () => serverSave('jiro@school.ed.jp')?.['motg-sansu-oripa-v1'] && JSON.parse(serverSave('jiro@school.ed.jp')['motg-sansu-oripa-v1']).packAt > 0);
const J2 = await device('jiro@school.ed.jp');
await closeNote(J2.page);
await J2.page.click('.oripa-doors [data-go=trial]'); await J2.page.locator('.pop-trial').waitFor();
const j2 = { dis: await J2.page.locator('[data-buy=trial]').isDisabled(), w: (await J2.page.locator('#pack-wait').count()) ? (await J2.page.locator('#pack-wait').innerText()).replace(/\s+/g, ' ') : '' };
check('⑫ パックを あけた 時刻は サーバーに のこり、おなじ アカウントの べつの 端末でも 3じかん まつ（あける ボタンが おせない・のこりが 出る）', sentAt && j2.dis && /あと/.test(j2.w), JSON.stringify({ sentAt, j2 }));
// ⑨ あそびかたは かわらない：GAS の 上でも サーバーの きのう（リアルタイムたいせん など）は 出さない
check('⑨ GAS の 上でも あそびかたは ファイル版と おなじ（サーバーは セーブ・先生か どうか・先生画面 だけ。リアルタイムたいせん など ほかの サーバーの よびだしは しない）', rpc.every((f) => /^mtgOripa(Load|Save|Import|Class)$|^mtgConfig$|^mtgAdminUpdate$/.test(f)), [...new Set(rpc)].join(','));
check('エラーが 出ない', errors.length === 0, errors.slice(0, 3).join(' ｜ '));
await browser.close(); server.close();
console.log(fails.length ? `FAILED: ${fails.length}\n${fails.join('\n')}` : 'ALL OK');
process.exit(fails.length ? 1 : 0);
