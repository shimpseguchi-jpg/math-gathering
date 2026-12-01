// さんすうオリパの GAS 版（gas/oripa.html・?app=oripa）の セーブを、にせものの Google（tools/gasmock.mjs）で しらべる（Playwright。2026-12-01 第18弾）
// つかいかた：node tools/build_gas.mjs && node tools/e2e_oripa_gas.mjs   （OUT=… CHROME=…）
// ・この テストの 中で 小さな サーバーを たてて、gas/oripa.html に google.script.run の かわり（/rpc）を さしこむ。Code.gs は 1つ（スプレッドシートも 1つ）
// ・ブラウザの「コンテキスト」を 1つの 端末と みなす（localStorage が べつ）。おなじ 学校アカウントで べつの 端末から ひらくと つづきから
import http from 'http';
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { makeGas } from './gasmock.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.OUT || (await import('os')).tmpdir();
const { G, setUser, book } = makeGas('');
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
async function device(user, local = null) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([u, l]) => {
    window.__gasUser = u;
    if (l && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(l)) localStorage.setItem(k, v); }
  }, [user, local]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url); await page.locator('.oripa-doors').waitFor({ timeout: 20000 }); await page.waitForTimeout(300);
  return { ctx, page };
}
const note = async (page) => { const t = await page.evaluate(() => document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || ''); const b = t ? (await page.locator('#sheet .sheet-body').innerText()).replace(/\s+/g, ' ') : ''; return { t, b }; };
const closeNote = async (page) => { if (await page.locator('#sheet:not([hidden]) button').count()) await page.locator('#sheet:not([hidden]) button').first().click(); await page.waitForTimeout(150); };
const coins = (page) => page.locator('#pb-pts').innerText();
const waitSent = async (page, pred, ms = 8000) => { for (let t = 0; t < ms; t += 250) { await page.waitForTimeout(250); if (pred()) return true; } return false; };

// ① はじめて GAS 版を ひらく 端末（まえから この 端末に セーブが ある）→ サーバーへ 1回 だけ とりこむ
const local = { 'motg-sansu-oripa-v1': JSON.stringify({ v: 8, oripa: 1, open: 1, pts: 777, gp: 5, cards: { W10: 2, W02: 2, W03: 1, G01: 2, G11: 1, C18: 1, W31: 1, W101: 1, G09: 1 }, decks: [], beat: {}, tcg: 1, learn: { units: {}, kaki: { ok: 4, clear: 0 }, combo: 0 } }) };
const A = await device('taro@school.ed.jp', local);
const nA = await note(A.page);
await A.page.screenshot({ path: `${out}/oripa_gas_1_import.png` });
const sv1 = mainOf(serverSave('taro@school.ed.jp'));
check('① はじめて GAS 版を ひらいた 端末に セーブが あれば、サーバーへ 1回 だけ とりこむ。とりこんだ ことが わかる おしらせ（コイン・カードの 数）', nA.t === 'セーブを とりこんだ' && /とりこんだ/.test(nA.b) && /コイン 777/.test(nA.b) && sv1?.pts === 777 && sv1.tcg === 1 && sv1.learn.kaki.ok === 4 && rpc.includes('mtgOripaImport'), JSON.stringify({ nA, pts: sv1?.pts }));
await closeNote(A.page);
check('① 画面は いつもの ホーム（コインは とりこんだ セーブの まま）', (await coins(A.page)) === '777' && await A.page.locator('.oripa-doors [data-go=tcg]').count() === 1, await coins(A.page));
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
const D = await device('hanako@school.ed.jp');
check('⑥ ほかの 子の アカウントは べつの セーブ（はじめは 200コイン から）', (await coins(D.page)) === '200' && !(await note(D.page)).t, await coins(D.page));
// ⑦ サーバーに つながらない：この 端末の セーブで あそぶ（おしらせ）。サーバーの セーブは かわらない
down = true;
const E = await device('taro@school.ed.jp', { 'motg-sansu-oripa-v1': JSON.stringify({ v: 8, oripa: 1, open: 1, pts: 33, gp: 0, cards: {}, decks: [], beat: {}, learn: { units: {} } }) });
const nE = await note(E.page);
down = false;
check('⑦ サーバーに つながらない ときは、この 端末の セーブで あそぶ（おしらせ）。サーバーの セーブは かわらない', nE.t === 'サーバーに つながらない' && (await coins(E.page)) === '33' && mainOf(serverSave('taro@school.ed.jp')).pts === ptsA, JSON.stringify(nE));
// ⑧ 本編の ひきつぎとは べつ・シートに メールアドレスは 書かない
setUser('taro@school.ed.jp');
check('⑧ オリパの セーブは 本編の ひきつぎ（mtgSaveDownload）とは べつ。シートに メールアドレスは 書かない', G.mtgSaveDownload() === null && !JSON.stringify(book.sheets['ひきつぎ'].sh.cells).includes('taro') && book.sheets['ひきつぎ'].sh.cells.length >= 2);
// ⑨ あそびかたは かわらない：GAS の 上でも サーバーの きのう（リアルタイムたいせん など）は 出さない
check('⑨ GAS の 上でも あそびかたは ファイル版と おなじ（サーバーは セーブ だけ。セーブ いがいの サーバーの よびだしは しない）', rpc.every((f) => /^mtgOripa(Load|Save|Import)$/.test(f)), [...new Set(rpc)].join(','));
check('エラーが 出ない', errors.length === 0, errors.slice(0, 3).join(' ｜ '));
await browser.close(); server.close();
console.log(fails.length ? `FAILED: ${fails.length}\n${fails.join('\n')}` : 'ALL OK');
process.exit(fails.length ? 1 : 0);
