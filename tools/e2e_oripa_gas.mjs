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
  /コインいま,GPいま,コインきょう,コインこんしゅう,コインこんげつ,コインぜんぶ,GPぜんぶ,カードけいさん,カードTCG,さいごのほぞん$/.test(thd) && taro?.[14] === String(ptsA - 777) && taro?.[15] === String(ptsA - 777) && taro?.[16] === String(ptsA - 777) && taro?.[17] === String(ptsA) && +taro?.[18] >= 5 && hana?.[17] != null,
  JSON.stringify({ thd, taro: taro?.slice(11), ptsA }));
// 第43弾：カードの 収集率（けいさんモード＝がくしゅうモードの はんい 264しゅるい・TCGモード＝オリパで あつめられる カード 1365しゅるい）。「45%（118/264）」の かたち。カードの なまえは 出さない
{ const { trialPack, TRIAL_LEGENDS, packsFor } = await import(pathToFileURL(join(ROOT, 'js/data/packbattle.js')).href);
  const { BY_ID } = await import(pathToFileURL(join(ROOT, 'js/data/cards.js')).href);
  const LRN = new Set([...trialPack().ids, ...TRIAL_LEGENDS]), TCG = new Set([...packsFor().flatMap((p) => p.ids), ...LRN].filter((id) => BY_ID[id])), ALL = TCG.size;
  const rate = (mail, inR, n) => { const cs = mainOf(serverSave(mail))?.cards || {}; const h = Object.keys(cs).filter((id) => cs[id] > 0 && inR(id)).length; return `${Math.floor((h / n) * 100)}%（${h}/${n}）`; };
  const want = { tL: rate('taro@school.ed.jp', (id) => LRN.has(id), LRN.size), tT: rate('taro@school.ed.jp', (id) => TCG.has(id), ALL) };
  const ns = (x) => (x || '').replace(/\s/g, ''), tvCol = { L: ns(taro?.[19]), T: ns(taro?.[20]), hL: ns(hana?.[19]), hT: ns(hana?.[20]), th: await T.page.locator('#tv-table thead th.tv-col').count(), names: await T.page.evaluate(() => document.getElementById('tv-table').innerText) };
  const anyCardName = Object.keys(mainOf(serverSave('taro@school.ed.jp'))?.cards || {}).some((id) => BY_ID[id] && tvCol.names.includes(BY_ID[id].name));
  check('第43弾 先生画面：カードの 収集率を 2つ（けいさんモード：がくしゅうモードで あつめられる 264しゅるい・TCGモード：オリパで あつめられる 1365しゅるい）。「45%（118/264）」の ように 率と 内わけ。カードの なまえは 出さない',
    tvCol.th === 2 && tvCol.L === want.tL && tvCol.T === want.tT && /\/264）$/.test(tvCol.L) && ALL === 1365 && /\/1365）$/.test(tvCol.T) && /^\d+%（\d+\/264）$/.test(tvCol.hL || '') && /^\d+%（\d+\//.test(tvCol.hT || '') && !anyCardName,
    JSON.stringify({ ...tvCol, names: undefined, want, anyCardName })); }
check('第28弾 先生画面：ひきざんの つぎに「3つ いじょう」の 列（いまの だん・せいかい数・初クリア）', /^ばんごう,たしざん,ひきざん,3ついじょう,まぜまぜ,/.test(thd) && /7だん 12もん/.test(taro?.[3] || '') && /クリア/.test(taro?.[3] || ''), JSON.stringify({ thd, chain: taro?.[3] }));
check('第49弾 先生画面：かけざんの つぎに「ひゃくます」の 列（いまの だん・さいしょで せいかいした マスの かず。ほかの 単元と おなじ かたち）', /,かけざん,ひゃくます,/.test(thd) && /^\d+だん \d+もん/.test(taro?.[7] || ''), JSON.stringify({ thd, hy: taro?.[7] }));
check('第50弾 先生画面：ひゃくますの つぎに「フラッシュ」の 列（いまの だん・せいかい数。ほかの 単元と おなじ かたち）', /,ひゃくます,フラッシュ,/.test(thd) && /^\d+だん \d+もん/.test(taro?.[8] || ''), JSON.stringify({ thd, fl: taro?.[8] }));
check('第51弾 先生画面：フラッシュの つぎに「ナンプレ」の 列（いまの だん・せいかい数。ほかの 単元と おなじ かたち）', /,フラッシュ,ナンプレ,/.test(thd) && /^\d+だん \d+もん/.test(taro?.[9] || ''), JSON.stringify({ thd, np: taro?.[9] }));
check('第60弾 先生画面：ナンプレの つぎに「なんばんめ」の 列（いまの だん・せいかい数。まだ して いない 子は 1だん 0もん）', /,ナンプレ,なんばんめ,かきかえ,/.test(thd) && /^1だん 0もん/.test(taro?.[10] || ''), JSON.stringify({ thd, od: taro?.[10] }));
check('⑪ 先生の アカウント：出席番号は きかない・ホームに「先生用」の 入口', T.picked === null && tHome.teacher === 1, JSON.stringify({ picked: T.picked, tHome }));
check('⑪ 先生画面：出席番号を 登録すると 一覧に 出る（出席番号の じゅん・単元ごとの だんと せいかい数・かきかえ・コイン）。よむ だけ', !!taro && !!hana && tv.indexOf(hana) < tv.indexOf(taro) && /1だん 1もん/.test(taro[1]) && /4/.test(taro[11]) && taro[12] === String(ptsA) && (await T.page.locator('#tv-table input, #tv-table button').count()) === 0, JSON.stringify(tv));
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
// ---- 第40弾：ごほうびの コード（先生が 先生画面で 発行 → 子どもが「？？？」で うけとる。1人 1回・発行から 3じかん）----
{
  const st = async (pg) => JSON.parse(await pg.evaluate(() => localStorage.getItem('motg-sansu-oripa-v1')));
  const typeCode = async (pg, code) => { await pg.evaluate(() => document.querySelectorAll('.pop-gate .pop-err').forEach((e) => e.remove())); for (const ch of code) await pg.click(`.pop-kb [data-key="${ch}"]`); await pg.click('.pop-gate [data-ok]'); };
  const toGate = async (pg) => { await pg.click('.oripa-doors [data-go=gate]'); await pg.locator('.pop-gate').waitFor(); };
  const result = async (pg) => { await pg.locator('.pop-rw, .pop-gate .pop-err').first().waitFor({ timeout: 15000 }); return (await pg.locator('.pop-rw').count()) ? { ok: true, t: (await pg.locator('.pop-rw').innerText()).replace(/\s+/g, ' ') } : { ok: false, err: await pg.locator('.pop-err').getAttribute('data-err'), t: (await pg.locator('.pop-err').innerText()).replace(/\s+/g, ' ') }; };
  const goHome = async (pg) => { const b = pg.locator('.pop-rw [data-go=home], .pop-gate [data-back]').first(); await b.click(); await pg.locator('.oripa-doors').waitFor(); };
  // 先生：先生画面の「ごほうび はっこう」
  await T.page.click('[data-teacher]'); await T.page.locator('#tv-rw').waitFor();
  const kinds = await T.page.locator('#tv-rw [data-rwk]').evaluateAll((xs) => xs.map((x) => x.innerText).join('・'));
  const coinPre = await T.page.locator('#tv-rw [data-rwn]').evaluateAll((xs) => xs.map((x) => x.innerText).join('・'));
  const issue = async () => { const before = await T.page.locator('#rw-code').getAttribute('data-code').catch(() => null); await T.page.click('[data-rwgo]'); await T.page.waitForFunction((b) => { const c = document.querySelector('#rw-code')?.dataset.code; return c && c !== b; }, before, { timeout: 15000 }); return T.page.locator('#rw-code').getAttribute('data-code'); };
  await T.page.click('[data-rwn="100"]'); const cCoin = await issue();
  const codeText = (await T.page.locator('#rw-code').innerText()).replace(/\s+/g, ' ');
  await T.page.screenshot({ path: `${out}/oripa_gas_5_reward_issue.png` });
  await T.page.click('[data-rwk=gp]'); const gpPre = await T.page.locator('#tv-rw [data-rwn]').evaluateAll((xs) => xs.map((x) => x.innerText).join('・'));
  await T.page.fill('#rw-free', '40'); const over = { dis: await T.page.locator('[data-rwgo]').isDisabled(), t: await T.page.locator('[data-rwgo]').innerText() };
  await T.page.fill('#rw-free', '7'); const cGp = await issue();
  await T.page.click('[data-rwk=cut]'); const cutPre = await T.page.locator('#tv-rw [data-rwn]').evaluateAll((xs) => xs.map((x) => x.innerText).join('・'));
  await T.page.click('[data-rwn="30"]'); const cCut = await issue();
  const tb0 = tapBad.length; await tapLook(T.page, '先生画面（ごほうび はっこう）');
  check('第40弾 先生画面：ごほうび はっこうの ボタンどうしが かさならない（4px いじょう はなれる）', tapBad.length === tb0, tapBad.slice(tb0, tb0 + 4).join(' ｜ '));
  check('第40弾 先生画面：「ごほうび はっこう」で コイン・せいちょうポイント・パックを はやく を えらび、かずを プリセット（＋ じぶんで 入れる）で えらぶ → すうじ 6けたの コードと つかえる 時間が 出る',
    /^コイン・せいちょうポイント・パックを はやく$/.test(kinds) && coinPre === '50コイン・100コイン・200コイン・300コイン' && gpPre === '1ポイント・3ポイント・5ポイント・10ポイント' && /30ぷん はやく・60ぷん はやく・ぜんぶ/.test(cutPre)
    && [cCoin, cGp, cCut].every((c) => /^\d{6}$/.test(c)) && new Set([cCoin, cGp, cCut]).size === 3 && /コイン 100/.test(codeText) && /まで つかえます/.test(codeText) && over.dis && /1〜30/.test(over.t),
    JSON.stringify({ kinds, coinPre, gpPre, cutPre, cCoin, cGp, cCut, codeText, over }));
  // 子ども（はなこ：TCGモードは まだ。がくしゅうモードの「？？？」）
  const h0 = await st(D.page);
  await toGate(D.page); const gateKeys = await D.page.locator('.pop-kb [data-key]').evaluateAll((xs) => xs.map((x) => x.dataset.key).join(''));
  await typeCode(D.page, cCoin); const r1 = await result(D.page);
  await D.page.screenshot({ path: `${out}/oripa_gas_6_reward_get.png` });
  await goHome(D.page); const h1 = await st(D.page), hc = await coins(D.page);
  const hSent = await waitSent(D.page, () => mainOf(serverSave('hanako@school.ed.jp'))?.pts === h0.pts + 100);
  check('第40弾 子ども：「？？？」の キーボードに すうじ（いちばん 上）。コードを 入れると「コインを 100 もらったよ！」→ コインが ふえて サーバーにも のこる',
    gateKeys.startsWith('1234567890abc') && r1.ok && /コインを 100 もらったよ/.test(r1.t) && hc === String(h0.pts + 100) && h1.pts === h0.pts + 100 && hSent, JSON.stringify({ r1, hc, h0: h0.pts }));
  check('第40弾：ごほうびの コイン・GP は いま もって いる 数 だけ（あつめた きろく tot・days には 入れない）', JSON.stringify(h1.tot) === JSON.stringify(h0.tot) && JSON.stringify(h1.days || {}) === JSON.stringify(h0.days || {}), JSON.stringify({ t0: h0.tot, t1: h1.tot }));
  await toGate(D.page); await typeCode(D.page, cCoin); const r2 = await result(D.page);
  check('第40弾：おなじ コードは 1人 1回（2回めは「もう もらったよ」・ふえない）', !r2.ok && r2.err === 'used' && /もう もらった/.test(r2.t) && (await st(D.page)).pts === h0.pts + 100, JSON.stringify(r2));
  await D.page.click('.pop-gate [data-back]'); await D.page.locator('.oripa-doors').waitFor();
  await toGate(D.page); await typeCode(D.page, cGp); const r3 = await result(D.page); await goHome(D.page); const h3 = await st(D.page);
  check('第40弾：せいちょうポイントの コード → GP が ふえる（tot は そのまま）', r3.ok && /せいちょうポイントを 7 もらったよ/.test(r3.t) && h3.gp === h0.gp + 7 && JSON.stringify(h3.tot) === JSON.stringify(h0.tot), JSON.stringify({ r3, gp: h3.gp }));
  // パックを はやく：はなこは まって いない → うけとれない（コードは のこる）
  await toGate(D.page); await typeCode(D.page, cCut); const r4 = await result(D.page);
  setUser(OWNER); const got4 = book.sheets['ごほうびの うけとり'].sh.cells.slice(1).filter((r) => r && r[0] === cCut).length;
  check('第40弾：「パックを はやく」は パックを まって いない ときは うけとれない（わけを 出す・コードは つかわない まま）', !r4.ok && r4.err === 'nowait' && /まって いない/.test(r4.t) && got4 === 0, JSON.stringify(r4));
  await D.page.click('.pop-gate [data-back]'); await D.page.locator('.oripa-doors').waitFor();
  // じろう（⑫で パックを あけて まって いる・TCGモードは まだ）→ 30ぷん はやく なる（第37弾の しくみに たす）
  await J2.page.click('.pop-trial [data-back]').catch(() => {}); await J2.page.locator('.oripa-doors').waitFor();
  const j0 = await st(J2.page);
  await toGate(J2.page); await typeCode(J2.page, cCut); const r5 = await result(J2.page);
  const j5 = await st(J2.page);
  await J2.page.click('.pop-rw [data-go=trial]'); await J2.page.locator('.pop-trial').waitFor();
  const w5 = (await J2.page.locator('#pack-wait').innerText()).replace(/\s+/g, ' '), left5 = +(await J2.page.locator('#pack-wait').getAttribute('data-left'));
  const raw5 = j0.packAt + 3 * 3600e3 - Date.now();
  check('第40弾：パックを まって いる 子は「パックが 30ぷん はやく なったよ！」→ のこりが 30ぷん へる（第37弾の しくみに たす。packAt は そのまま）',
    r5.ok && /30ぷん はやく なったよ/.test(r5.t) && j5.packRw === 30 * 60000 && j5.packAt === j0.packAt && Math.abs(raw5 - 30 * 60000 - left5) < 120000 && /あと 2じかん/.test(w5), JSON.stringify({ r5, w5, left5, raw5 }));
  // じかんぎれ（発行から 3じかん すぎた）・ない コード・6けた で ない
  await J2.page.click('.pop-trial [data-back]'); await J2.page.locator('.oripa-doors').waitFor();
  await T.page.click('[data-rwk=coin]'); await T.page.click('[data-rwn="50"]'); const cOld = await issue();
  const rw = book.sheets['ごほうび'].sh.cells, row = rw.find((r) => r && r[0] === cOld);
  const t4h = new Date(Date.now() - 4 * 3600e3 + 9 * 3600e3).toISOString().replace('T', ' ').slice(0, 19).replace(/-/g, '/'); row[1] = t4h; // 4じかん まえに 発行した ことに する
  await toGate(J2.page); await typeCode(J2.page, cOld); const r6 = await result(J2.page);
  const all = new Set(rw.slice(1).map((r) => r && r[0])); let free = 100000; while (all.has(String(free))) free++;
  await typeCode(J2.page, String(free)); const r7 = await result(J2.page);
  await typeCode(J2.page, '12345'); const r8 = await result(J2.page);
  await J2.page.screenshot({ path: `${out}/oripa_gas_7_reward_err.png` });
  check('第40弾：じかんぎれ（3じかん）・ない コード・6けた で ない ときは、子ども むけの ことばで わけが わかる（コインは ふえない）',
    r6.err === 'old' && /じかんぎれ/.test(r6.t) && r7.err === 'none' && /みつからない/.test(r7.t) && r8.err === 'bad' && /6けた/.test(r8.t) && (await st(J2.page)).pts === j5.pts, JSON.stringify({ r6, r7, r8 }));
  await J2.page.click('.pop-gate [data-back]'); await J2.page.locator('.oripa-doors').waitFor();
  // 先生の 一覧：うけとった 人数
  await T.page.click('.tv [data-reload]'); await T.page.locator('#rw-list table').waitFor({ timeout: 15000 });
  const lst = await T.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#rw-list tr[data-rwc]')].map((r) => [r.dataset.rwc, r.querySelector('[data-got]').dataset.got])));
  check('第40弾 先生画面：さいきん 発行した コードと うけとった 人数（コイン 1人・GP 1人・はやく 1人・じかんぎれ 0人）', lst[cCoin] === '1' && lst[cGp] === '1' && lst[cCut] === '1' && lst[cOld] === '0', JSON.stringify(lst));
  // 子どもは 発行 できない（ボタンも ない・直接 よんでも だめ）
  const kidIssue = await D.page.evaluate(() => new Promise((ok) => google.script.run.withSuccessHandler(() => ok('ok')).withFailureHandler((e) => ok(`ng:${e.message}`)).mtgRewardIssue({ k: 'coin', n: 1000 })));
  check('第40弾：子どもには 発行の 入口が なく、直接 よんでも 発行 できない', kidIssue.startsWith('ng:') && /先生だけ/.test(kidIssue) && await D.page.locator('#tv-rw, [data-teacher]').count() === 0, kidIssue);
  // TCGモードが ひらいた 子（たろう）にも、GAS 版では ホームに「？？？」が のこる（ごほうびの コード）
  await B.page.reload(); await B.page.locator('.oripa-doors').waitFor();
  const bGos = await B.page.locator('.oripa-doors [data-go]').evaluateAll((xs) => xs.map((x) => x.dataset.go).join());
  await toGate(B.page); const bGuide = await B.page.locator('.pop-gate .pb-guide').innerText(); await typeCode(B.page, cCoin); const r9 = await result(B.page);
  check('第40弾：TCGモードが ひらいた あとも GAS 版では ホームに「？？？」（ごほうびの コード）。ほかの 子と おなじ コードを うけとれる', bGos.endsWith('tcg,gate') && /ごほうびの コード/.test(bGuide) && r9.ok, JSON.stringify({ bGos, r9 }));
  await goHome(B.page);
  await T.page.click('.tv [data-back]'); await T.page.locator('.oripa-doors').waitFor();
}
// ---- 第57弾：ミニイベント（先生が 先生画面で つくる → 子どもの ホームに バナー・コインが ○ばい。先生は いつでも けせる）----
{
  const jst = (n = 0) => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
  const md = (d) => `${+d.slice(5, 7)}月${+d.slice(8, 10)}日`;
  const kidCall = (pg, fn, arg) => pg.evaluate(([f, a]) => new Promise((ok) => google.script.run.withSuccessHandler((r) => ok(`ok:${JSON.stringify(r)}`)).withFailureHandler((e) => ok(`ng:${e.message}`))[f](a)), [fn, arg]);
  const listRows = () => T.page.evaluate(() => [...document.querySelectorAll('#ev-list tr[data-evid]')].map((r) => ({ id: r.dataset.evid, st: r.dataset.st, t: r.innerText.replace(/\s+/g, ' ') })));
  const waitList = (n) => T.page.waitForFunction((k) => document.querySelectorAll('#ev-list tr[data-evid]').length === k, n, { timeout: 15000 });
  // 先生画面の「ミニイベント」
  await T.page.click('[data-teacher]'); await T.page.locator('#tv-ev').waitFor(); await T.page.locator('#ev-list h4').waitFor({ timeout: 15000 });
  const units = await T.page.locator('#tv-ev [data-evu]').evaluateAll((xs) => xs.map((x) => x.innerText).join('・'));
  const muls = await T.page.locator('#tv-ev [data-evn]').evaluateAll((xs) => xs.map((x) => x.innerText).join('・'));
  const d0 = await T.page.evaluate(() => [document.getElementById('ev-s').value, document.getElementById('ev-e').value]);
  check('第57弾 先生画面：「ミニイベント」に がくしゅうの たんげん（10こ。第60弾の なんばんめ も）・はじまり／おわりの 日づけ（はじめは きょう〜6日ご）・ばいりつ 2・3・5・10。一覧は まだ ない',
    units === 'たしざん・ひきざん・3つ いじょうの けいさん・まぜまぜ・ぶんしょうもんだい・かけざん・ひゃくます・フラッシュあんざん・ナンプレ・なんばんめ' && muls === 'コイン 2ばい・コイン 3ばい・コイン 5ばい・コイン 10ばい' && d0[0] === jst(0) && d0[1] === jst(6) && await T.page.locator('#ev-none').count() === 1, `${units}｜${muls}｜${d0}`);
  // 画面でも さきに 日づけを 見る（はじまり ＞ おわり・おわりが すぎて いる → おせない）
  await T.page.fill('#ev-s', jst(3)); await T.page.fill('#ev-e', jst(1));
  const g1 = await T.page.evaluate(() => { const b = document.querySelector('[data-evgo]'); return { dis: b.disabled, t: b.textContent }; });
  await T.page.fill('#ev-s', jst(-4)); await T.page.fill('#ev-e', jst(-1));
  const g2 = await T.page.evaluate(() => { const b = document.querySelector('[data-evgo]'); return { dis: b.disabled, t: b.textContent }; });
  check('第57弾 先生画面：はじまりが おわりより あと・おわりが すぎて いる ときは「つくる」が おせない（わけを 出す）', g1.dis && /はじまりの 日が おわりの 日より あと/.test(g1.t) && g2.dis && /おわりの 日が もう すぎて/.test(g2.t), `${g1.t}｜${g2.t}`);
  // サーバーでも しらべる（画面を とおさずに よんでも だめ）
  const srvBad = await kidCall(T.page, 'mtgEventCreate', { u: 'add', s: jst(-4), e: jst(-1), n: 5 }), srvBad2 = await kidCall(T.page, 'mtgEventCreate', { u: 'add', s: jst(2), e: jst(1), n: 5 });
  check('第57弾 サーバー：先生でも おわりが すぎた・はじまりが あとの イベントは つくれない', /^ng:.*すぎて/.test(srvBad) && /^ng:.*はじまりの 日が/.test(srvBad2), `${srvBad}｜${srvBad2}`);
  // つくる：きょう〜あさって たしざん 5ばい（開催中）・あした〜 ひゃくます 10ばい（予定）
  await T.page.click('[data-evu=add]'); await T.page.click('[data-evn="5"]'); await T.page.fill('#ev-s', jst(0)); await T.page.fill('#ev-e', jst(2));
  const goT = await T.page.locator('[data-evgo]').innerText();
  await T.page.click('[data-evgo]'); await waitList(1);
  const msg1 = await T.page.locator('#ev-msg').innerText().catch(() => '');
  await T.page.click('[data-evu=hyaku]'); await T.page.click('[data-evn="10"]'); await T.page.fill('#ev-s', jst(1)); await T.page.fill('#ev-e', jst(3));
  await T.page.click('[data-evgo]'); await waitList(2);
  const L1 = await listRows();
  await T.page.locator('#tv-ev').scrollIntoViewIfNeeded(); await T.page.screenshot({ path: `${process.env.OUT || '/tmp'}/oripa_57_teacher.png`, fullPage: false });
  check('第57弾 先生画面：つくると 一覧に 出る（開催中 → 予定 の じゅん。たんげん・きかん・ばいりつ・けす ボタン）',
    /つくる：.*たしざんで コイン 5ばい/.test(goT) && /つくりました/.test(msg1) && /開催中/.test(msg1) && L1.length === 2 && L1[0].st === 'now' && /開催中 たしざん/.test(L1[0].t) && L1[0].t.includes(`${md(jst(0))}〜${md(jst(2))}`) && /5ばい/.test(L1[0].t) && L1[1].st === 'soon' && /予定 ひゃくます/.test(L1[1].t) && /10ばい/.test(L1[1].t), JSON.stringify(L1));
  const evRows = book.sheets['ミニイベント'].sh.cells.slice(1).filter((r) => r && r[0]);
  check('第57弾 サーバー：「ミニイベント」シートに のこる（メールアドレスは 書かない）', evRows.length === 2 && evRows[0][1] === 'add' && evRows[0][4] === '5' && !JSON.stringify(evRows).includes('@'));
  // 子ども：ひらきなおすと ホームに バナー（やって いる ものだけ）・たしざんに しるし
  await D.page.reload(); await D.page.locator('.oripa-doors').waitFor(); await D.page.locator('#oripa-ev').waitFor({ timeout: 10000 });
  const ban = (await D.page.locator('#oripa-ev').innerText()).replace(/\s+/g, ' ');
  await D.page.screenshot({ path: `${process.env.OUT || '/tmp'}/oripa_57_kid.png` });
  await D.page.click('.oripa-doors [data-go=learn]'); await D.page.locator('.lq-menu').waitFor();
  const rowAdd = (await D.page.locator('[data-unit=add]').innerText()).replace(/\s+/g, ' '), rowHy = (await D.page.locator('[data-unit=hyaku]').innerText()).replace(/\s+/g, ' ');
  check('第57弾 子ども：ひらくと サーバーの イベントを もらい、ホームに「イベントちゅう！ たしざん を とくと コイン 5ばい（○月○日まで）」。予定の ひゃくますは まだ 出ない',
    ban.includes(`イベントちゅう！ たしざん を とくと コイン 5ばい（${md(jst(2))}まで）`) && !/ひゃくます/.test(ban) && /イベント コイン 5ばい/.test(rowAdd) && !/イベント/.test(rowHy) && rpc.includes('mtgEvents'), `${ban}｜${rowAdd}`);
  await D.page.click('[data-unit=add]'); await D.page.locator('#lq-board').waitFor();
  const qd = await D.page.evaluate(() => window.__oripaTest.peek()), p0 = JSON.parse(await D.page.evaluate(() => localStorage.getItem('motg-sansu-oripa-v1'))).pts;
  for (let i = 0; i < 60 && (await D.page.evaluate(() => { const q = window.__oripaTest.peek(); return q.busy || q.spin || q.word || q.ans == null; })); i++) await D.page.waitForTimeout(80);
  const q1 = await D.page.evaluate(() => window.__oripaTest.peek());
  for (const ch of String(q1.ans)) await D.page.click(`[data-key="${ch}"]`); await D.page.click('[data-ent]'); await D.page.waitForTimeout(300);
  const p1 = JSON.parse(await D.page.evaluate(() => localStorage.getItem('motg-sansu-oripa-v1'))).pts, base = (10 + (Math.max(1, q1.dan) - 1) * 5) * Math.max(q1.lucky ? 3 : 1, q1.tier ? 4 : 1, q1.combo + 1 >= 10 ? 3 : q1.combo + 1 >= 5 ? 2 : 1);
  check('第57弾 子ども：イベント中の たしざんは コインが 5ばい（GAS 版）', qd && p1 - p0 === base * 5, `${p1 - p0} base=${base}`);
  // 子どもは つくれない・一覧も 見られない・けせない（直接 よんでも）
  const kc = await kidCall(D.page, 'mtgEventCreate', { u: 'add', s: jst(0), e: jst(1), n: 10 }), kl = await kidCall(D.page, 'mtgEventList'), kd = await kidCall(D.page, 'mtgEventDelete', { id: L1[0].id });
  check('第57弾：子どもは ミニイベントを つくれない・一覧を 見られない・けせない（サーバーが 先生か しらべる）', [kc, kl, kd].every((x) => /^ng:.*先生だけ/.test(x)) && (await listRows()).length === 2, `${kc}｜${kl}｜${kd}`);
  // 先生は いつでも けせる（開催中でも）→ 子どもが ひらきなおすと バナーは きえる
  await T.page.click(`[data-evdel="${L1[0].id}"]`); await T.page.locator('#sheet:not([hidden])').waitFor();
  const sh = (await T.page.locator('#sheet:not([hidden])').innerText()).replace(/\s+/g, ' ');
  await T.page.locator('#sheet:not([hidden]) button:has-text("けす")').click(); await waitList(1);
  const L2 = await listRows();
  for (let i = 0; i < 60 && (await D.page.evaluate(() => !!window.__oripaTest.peek()?.busy)); i++) await D.page.waitForTimeout(80);
  await D.page.click('[data-menu]'); await D.page.locator('.lq-menu').waitFor(); await D.page.reload(); await D.page.locator('.oripa-doors').waitFor(); await D.page.waitForTimeout(500);
  check('第57弾：先生は 開催中でも けせる（たしかめの おしらせ つき）→ 一覧から きえ、子どもが ひらきなおすと バナーも きえる',
    /けしますか/.test(sh) && /たしざんで コイン 5ばい/.test(sh) && L2.length === 1 && L2[0].st === 'soon' && !(await D.page.locator('#oripa-ev').count()), JSON.stringify(L2));
  await T.page.click(`[data-evdel="${L2[0].id}"]`); await T.page.locator('#sheet:not([hidden]) button:has-text("けす")').click(); await T.page.locator('#ev-none').waitFor({ timeout: 15000 });
  check('第57弾：予定の イベントも けせる', !(await listRows()).length);
  await T.page.click('.tv [data-back]'); await T.page.locator('.oripa-doors').waitFor();
}
// ---- 第58弾：たびびとの あいことば（先生が 先生画面で 発行 → 子どもが「？？？」で ひらがなを 入れる → 1じかん「たびびとの ちょうせん」。1人 1回・発行から 3じかん）----
{
  const st = async (pg) => JSON.parse(await pg.evaluate(() => localStorage.getItem('motg-sansu-oripa-v1')));
  const kidCall = (pg, fn, arg) => pg.evaluate(([f, a]) => new Promise((ok) => google.script.run.withSuccessHandler((r) => ok(`ok:${JSON.stringify(r)}`)).withFailureHandler((e) => ok(`ng:${e.message}`))[f](a)), [fn, arg]);
  const toGate = async (pg) => { await pg.click('.oripa-doors [data-go=gate]'); await pg.locator('.pop-gate').waitFor(); };
  const typeKana = async (pg, w) => { await pg.evaluate(() => document.querySelectorAll('.pop-gate .pop-err').forEach((e) => e.remove())); if (!(await pg.locator('.pop-kb-kana').count())) await pg.click('[data-kb=kana]'); for (const ch of w) { const [c0, m] = [...ch.normalize('NFD')]; await pg.click(`.pop-kb-kana [data-key="${c0}"]`); for (let i = 0; i < (m === '\u309a' ? 2 : m === '\u3099' ? 1 : 0); i++) await pg.click('.pop-kb-kana [data-key="゛"]'); } /* 第62弾：にごる 字は もとの 字 ＋「゛」（ぱ行は 2かい） */ await pg.click('.pop-gate [data-ok]'); };
  const result = async (pg) => { await pg.locator('.pop-tabi, .pop-gate .pop-err').first().waitFor({ timeout: 15000 }); return (await pg.locator('.pop-tabi').count()) ? { ok: true, t: (await pg.locator('.pop-tabi').innerText()).replace(/\s+/g, ' ') } : { ok: false, err: await pg.locator('.pop-err').getAttribute('data-err'), t: (await pg.locator('.pop-err').innerText()).replace(/\s+/g, ' ') }; };
  // 先生：先生画面の「たびびとの あいことば」→ はっこう
  await T.page.click('[data-teacher]'); await T.page.locator('#tv-tb').waitFor();
  await T.page.click('[data-tbgo]'); await T.page.locator('#tb-word').waitFor({ timeout: 15000 });
  const w1 = await T.page.locator('#tb-word').getAttribute('data-word'), wt = (await T.page.locator('#tb-word').innerText()).replace(/\s+/g, ' ');
  await T.page.screenshot({ path: `${out}/oripa_gas_58_issue.png` });
  check('第58弾 先生画面：「たびびとの あいことば」の はっこう → ひらがなの あいことばと つかえる 時間', /^[ぁ-ゖー]{2,12}$/.test(w1) && wt.includes(w1) && /まで つかえます/.test(wt), wt);
  // 子ども（はなこ：TCGモードは まだ）：「？？？」で かなの キーボード → あいことば → ひらく
  const h0 = await st(D.page);
  await toGate(D.page);
  const guide = await D.page.locator('.pop-gate .pb-guide').innerText();
  await D.page.click('[data-kb=kana]');
  const kana = await D.page.locator('.pop-kb-kana [data-key]').evaluateAll((xs) => xs.map((x) => x.dataset.key).join(''));
  await D.page.screenshot({ path: `${out}/oripa_gas_58_kana.png` });
  check('第58弾 子ども：「？？？」に「かな」の キーボード（あいうえお〜ん・ー・゛。あいことばの 字が ぜんぶ 入れられる：にごる 字は もとの 字 ＋ ゛）', kana.startsWith('あいうえおかきくけこ') && kana.includes('゛') && [...w1].every((c) => kana.includes(c.normalize('NFD')[0])) && /かな/.test(guide), kana);
  // 第62弾：「゛」の キー。サーバーの あいことばの ことばは ぜんぶ この キーボードで 入れられる（「ふしぎな」が 入れられなかった）
  const pwOf = () => D.page.locator('#pop-pw').innerText();
  const dk = [];
  for (const k of ['ふ', 'し', 'き', '゛']) await D.page.click(`.pop-kb-kana [data-key="${k}"]`); dk.push(await pwOf());
  await D.page.click('.pop-kb-kana [data-key="゛"]'); dk.push(await pwOf());
  for (const k of ['は', '゛']) await D.page.click(`.pop-kb-kana [data-key="${k}"]`); dk.push(await pwOf());
  await D.page.click('.pop-kb-kana [data-key="゛"]'); dk.push(await pwOf()); await D.page.click('.pop-kb-kana [data-key="゛"]'); dk.push(await pwOf());
  for (const k of ['あ', '゛']) await D.page.click(`.pop-kb-kana [data-key="${k}"]`); dk.push(await pwOf());
  for (let i = 0; i < 6; i++) await D.page.click('.pop-kb-kana [data-key="del"]');
  const SRC = readFileSync(join(ROOT, 'tools/gas_Code.gs'), 'utf8'), words = [...SRC.match(/var TABI_A = (\[[^\]]*\])/)[1].matchAll(/'([^']+)'/g), ...SRC.match(/var TABI_B = (\[[^\]]*\])/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const untypable = words.filter((w) => [...w].some((c) => !kana.includes(c.normalize('NFD')[0]) || !/^[\u3099\u309a]?$/.test(c.normalize('NFD').slice(1))));
  check('第62弾：かなの キーボードの「゛」：さいごの 字が にごる（ふしき → ふしぎ）・もう いちど おすと もどる・は行は は→ば→ぱ→は・にごれない 字は そのまま。あいことばの ことばは ぜんぶ 入れられる',
    dk.join() === 'ふしぎ,ふしき,ふしきば,ふしきぱ,ふしきは,ふしきはあ' && words.length > 30 && !untypable.length && (await pwOf()) === '', JSON.stringify({ dk, untypable, n: words.length }));
  await typeKana(D.page, w1); const r1 = await result(D.page);
  const h1 = await st(D.page);
  check('第58弾 子ども：あいことばを 入れると「たびびとの ちょうせん」が ひらく（入れた ときから 1じかん）', r1.ok && /ひらいた/.test(r1.t) && h1.tabi && Math.abs(h1.tabi.until - Date.now() - 3600e3) < 120000 && h1.tabi.got.length === 1 && h1.pts === h0.pts, JSON.stringify({ r1, tabi: h1.tabi }));
  await D.page.click('.pop-tabi [data-go=tabi]'); await D.page.locator('main.tb-menu').waitFor();
  check('第58弾 子ども：ひらいた 画面から「たびびとの ちょうせん」へ', (await D.page.locator('[data-npc]').count()) === 4);
  await D.page.click('main.tb-menu [data-back]'); await D.page.locator('.oripa-doors').waitFor();
  check('第58弾 子ども：ホームに「たびびとの ちょうせん」の パネル', (await D.page.locator('[data-go=tabi]').count()) === 1);
  // 2回めは つかえない（1人 1回）・ほかの 子は つかえる
  await toGate(D.page); await typeKana(D.page, w1); const r2 = await result(D.page);
  check('第58弾：おなじ あいことばは 1人 1回（2回めは「もう つかったよ」・1じかんは のびない）', !r2.ok && r2.err === 'tbused' && /もう つかった/.test(r2.t) && (await st(D.page)).tabi.until === h1.tabi.until, JSON.stringify(r2));
  await D.page.click('.pop-gate [data-back]'); await D.page.locator('.oripa-doors').waitFor();
  await B.page.reload(); await B.page.locator('.oripa-doors').waitFor();
  await toGate(B.page); await typeKana(B.page, w1); const r3 = await result(B.page);
  check('第58弾：ほかの 子（TCGモードが ひらいた たろう）も おなじ あいことばで ひらく', r3.ok, JSON.stringify(r3));
  await B.page.click('.pop-tabi [data-go=home]'); await B.page.locator('.oripa-doors').waitFor();
  // じかんぎれ（発行から 3じかん すぎた）・ない あいことば・いつもの パスワード（nozomi）は さきに みる
  await T.page.click('[data-tbgo]'); await T.page.waitForFunction((b) => { const c = document.querySelector('#tb-word')?.dataset.word; return c && c !== b; }, w1, { timeout: 15000 });
  const wOld = await T.page.locator('#tb-word').getAttribute('data-word');
  const rows = book.sheets['たびびとの あいことば'].sh.cells, row = rows.find((r) => r && r[0] === wOld);
  row[1] = new Date(Date.now() - 4 * 3600e3 + 9 * 3600e3).toISOString().replace('T', ' ').slice(0, 19).replace(/-/g, '/'); // 4じかん まえに 発行
  await toGate(J2.page); await typeKana(J2.page, wOld); const r4 = await result(J2.page);
  await typeKana(J2.page, 'んんんん'); const r5 = await result(J2.page);
  await J2.page.screenshot({ path: `${out}/oripa_gas_58_err.png` });
  check('第58弾：じかんぎれ（3じかん）・ない あいことばは 子ども むけの ことばで わけが わかる（ひらかない）', r4.err === 'tbold' && /じかんぎれ/.test(r4.t) && r5.err === 'tbnone' && /みつからない/.test(r5.t) && !(await st(J2.page)).tabi?.until, JSON.stringify({ r4, r5 }));
  await J2.page.click('.pop-gate [data-back]'); await J2.page.locator('.oripa-doors').waitFor();
  // 先生の 一覧：つかった 人数
  await T.page.click('.tv [data-reload]'); await T.page.locator('#tb-list table').waitFor({ timeout: 15000 });
  const lst = await T.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#tb-list tr[data-tbw]')].map((r) => [r.dataset.tbw, r.querySelector('[data-got]').dataset.got])));
  check('第58弾 先生画面：さいきん 発行した あいことばと つかった 人数（2人・じかんぎれ 0人）', lst[w1] === '2' && lst[wOld] === '0', JSON.stringify(lst));
  // 子どもは 発行・一覧 できない
  const ki = await kidCall(D.page, 'mtgTabiIssue'), kl = await kidCall(D.page, 'mtgTabiList');
  check('第58弾：子どもには 発行の 入口が なく、直接 よんでも 発行・一覧 できない', ki.startsWith('ng:') && kl.startsWith('ng:') && await D.page.locator('#tv-tb').count() === 0, `${ki} ${kl}`);
  await T.page.click('.tv [data-back]'); await T.page.locator('.oripa-doors').waitFor();
}
// ⑨ あそびかたは かわらない：GAS の 上でも サーバーの きのう（リアルタイムたいせん など）は 出さない
check('⑨ GAS の 上でも あそびかたは ファイル版と おなじ（サーバーは セーブ・先生か どうか・先生画面 だけ。リアルタイムたいせん など ほかの サーバーの よびだしは しない）', rpc.every((f) => /^mtgOripa(Load|Save|Import|Class)$|^mtgConfig$|^mtgAdminUpdate$|^mtgReward(Issue|Claim|List)$|^mtgEvents?(Create|List|Delete)?$|^mtgTabi(Issue|Claim|List)$/.test(f)), [...new Set(rpc)].join(','));
check('エラーが 出ない', errors.length === 0, errors.slice(0, 3).join(' ｜ '));
await browser.close(); server.close();
console.log(fails.length ? `FAILED: ${fails.length}\n${fails.join('\n')}` : 'ALL OK');
process.exit(fails.length ? 1 : 0);
