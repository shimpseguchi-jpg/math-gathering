// QR たいせんの「6けた コード」（第26弾）の 通しテスト（Playwright）：GAS 版（gas/oripa.html）を にせものの GAS（tools/gasmock.mjs）で うごかし、
// 2つの 端末が QR も 接続コードの 文字列も わたさず、6けたの コードだけで WebRTC で つながって、たいせんを さいごまで する
// つかいかた：node tools/build_gas.mjs && node tools/qr_code_e2e.mjs   （OUT=…）
// ・ホスト「コードを 出す」→ 画面の コード（6もじ）を テストが 読む → ゲスト「コードを 入れる」で アプリの キーボードを おして 入れる。テストが わたすのは この 6もじ だけ
// ・まちがった コード・じかんぎれ・つかい おわった コード の あんない、のこり時間、サーバーの ゆうびんうけ（キャッシュ）が つかい おわりで けされる ことも しらべる
import http from 'http';
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { makeGas } from './gasmock.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.OUT || (await import('os')).tmpdir();
const { G, setUser, cache } = makeGas('');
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
    rpc.push({ fn: q.fn, user: q.user, arg: q.arg });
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
const browser = await chromium.launch();
const fails = [], errors = [];
const check = (name, ok, got = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `（${got}）` : ''}`); if (!ok) fails.push(name); };
// 端末：その 学校アカウントで GAS 版を ひらき、TCGモードの「QR で たいせん」まで
const SEED = JSON.stringify({ v: 8, oripa: 1, open: 1, tcg: 1, pts: 200, gp: 0, cards: {}, decks: [], beat: {}, learn: { units: {} } });
async function device(user, no) {
  const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true });
  await ctx.addInitScript(([u, s]) => { window.__gasUser = u; if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('motg-sansu-oripa-v1', s); } }, [user, SEED]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${user}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${user}: ${m.text()}`); });
  await page.goto(url); await page.locator('.oripa-doors, .cn-pick').first().waitFor({ timeout: 20000 });
  if (await page.locator('.cn-pick').count()) { await page.click(`.cn-no[data-no="${no}"]`); await page.locator('#sheet:not([hidden]) button:has-text("これで いい")').click(); await page.locator('.oripa-doors').waitFor(); }
  await page.waitForTimeout(300);
  if (await page.locator('#sheet:not([hidden]) button').count()) await page.locator('#sheet:not([hidden]) button').first().click(); // とりこんだ おしらせ
  await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor();
  await page.click('main.tcg-menu [data-go=qr]'); await page.locator('main.qrb').waitFor();
  return { ctx, page };
}
const typeCode = async (p, c) => { for (const ch of c) await p.click(`.qrk-key[data-k="${ch}"]`); };
const sheetOpen = (p) => p.evaluate(() => !document.getElementById('sheet')?.hidden);
const sheetTitle = (p) => p.evaluate(() => document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || '');
const tap = (p, sel) => p.locator(sel).first().click({ timeout: 2000 }).then(() => true, () => false);
// 「コードを はりつけ」を ひらいて はりつける（カメラが つかえないと ゲームが じぶんで ひらく。ひらくのを まってから）
const paste = async (p, code) => {
  await p.locator('#qrb-paste').waitFor();
  await p.waitForFunction(() => document.getElementById('qrb-paste')?.open, null, { timeout: 8000 }).catch(() => {});
  if (!(await p.evaluate(() => document.getElementById('qrb-paste').open))) await p.click('#qrb-paste summary');
  await p.fill('#qrb-in', code); await p.click('[data-paste]');
};
// けっかの まどを とじて メニューに もどる（けっかの えんしゅつが きえるのを まつ）
const closeResult = async (p) => { for (let i = 0; i < 40 && !(await p.locator('main.qrb [data-q=host]').count()); i++) { await p.locator('#sheet:not([hidden]) .sheet-actions button').first().click({ timeout: 1000, force: true }).catch(() => {}); await p.waitForTimeout(250); } };
const isOver = async (p) => (await sheetOpen(p)) && /QR たいせんの けっか/.test(await sheetTitle(p));
async function swipe(p, from, to) {
  const a = await from.boundingBox().catch(() => null), b = await to.boundingBox().catch(() => null);
  if (!a || !b) return;
  const x0 = a.x + a.width / 2, y0 = a.y + a.height / 2, x1 = b.x + b.width / 2, y1 = b.y + b.height / 2;
  await p.mouse.move(x0, y0); await p.mouse.down();
  for (let i = 1; i <= 8; i++) await p.mouse.move(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8);
  await p.mouse.up(); await p.waitForTimeout(450);
}
// ロボットの 1手（tools/rt_e2e.mjs の step と おなじ）
async function step(p) {
  if (await p.locator('#term:not([hidden])').count()) { await p.click('#term', { timeout: 2000 }).catch(() => {}); return 'term'; }
  if (await p.locator('.foe-flash, .ff-who').count()) { await p.mouse.click(400, 300); return 'flash'; }
  if (await sheetOpen(p)) {
    if (await isOver(p)) return 'over';
    if (await p.locator('#sheet .pick-list').count()) {
      await p.locator('#sheet .pick').first().click().catch(() => {});
      if (await p.locator('#sheet [data-ok]:not([disabled])').count()) await tap(p, '#sheet [data-ok]'); else await tap(p, '#sheet [data-no]');
      return 'pick';
    }
    if (await p.locator('#sheet .num-row, #sheet .div-list').count()) { await tap(p, '#sheet [data-ok]'); return 'num'; }
    const btns = p.locator('#sheet .sheet-actions button:not([disabled])'), n = await btns.count();
    if (!n) { await p.locator('#sheet .sheet-back').click({ timeout: 1000 }).catch(() => {}); return 'sheet'; }
    await btns.nth(Math.random() < 0.85 ? 0 : n - 1).click({ timeout: 2000 }).catch(() => {});
    return 'sheet';
  }
  if (!(await p.locator('.battle').count())) return 'none';
  if (await p.locator('[data-act=auto]').count()) { if (await tap(p, '[data-act=auto]')) await tap(p, '[data-act=declare]'); return 'attack'; }
  if (await p.locator('[data-act=damage]').count()) { await tap(p, '[data-act=damage]'); return 'damage'; }
  if (!(await p.locator('[data-act=end]').count())) return 'wait';
  const r = Math.random();
  if (r < 0.6 && await p.locator('.hand-slot.ok').count()) { await tap(p, '.hand-slot.ok'); return 'card'; }
  if (r < 0.8 && await p.locator('.hand-slot').count()) { const h = p.locator('.hand-slot'); await h.nth(Math.floor(Math.random() * await h.count())).click({ timeout: 2000 }).catch(() => {}); return 'card'; }
  if (r < 0.9 && await p.locator('.zone.mine .perm.ab, .zone.mine .perm.ab-big').count()) { await tap(p, '.zone.mine .perm.ab, .zone.mine .perm.ab-big'); return 'ability'; }
  const dr = p.locator('.zone.mine .perm.drag:not(.att)'), face = p.locator('.zone.enemy [data-face]');
  if (await p.locator('[data-act=attack]').count() && await dr.count() && await face.count() && Math.random() < 0.5) { await swipe(p, dr.first(), face.first()); return 'swipe'; }
  if (await p.locator('[data-act=attack]').count()) { await tap(p, '[data-act=attack]'); return 'attack'; }
  await tap(p, '[data-act=end]');
  return 'end';
}
async function playOut(a, b, max = 8000) {
  let wa = 0, turns = 0;
  for (let i = 0; i < max; i++) {
    const guard = (p) => Promise.race([step(p), new Promise((ok) => setTimeout(() => ok('HANG'), 20000))]);
    const sa = await guard(a), sb = await guard(b);
    if (sa === 'end' || sb === 'end') turns++;
    if (sa === 'over' && sb === 'over') return { ok: true, turns };
    if (sa === 'wait' && sb === 'wait') { await a.waitForTimeout(150); if (++wa > 400) return { ok: false, turns, why: 'wait' }; } else wa = 0;
    if (sa === 'over' || sb === 'over') await a.waitForTimeout(200);
  }
  return { ok: false, turns, why: 'max' };
}


const H = await device('taro@school.ed.jp', 5), J = await device('hana@school.ed.jp', 9);
const menuT = (await H.page.locator('main.qrb').innerText()).replace(/\s+/g, ' ');
check('GAS 版：QR の ほかに「コードを 出す」「コードを 入れる」（6けたの コード）が ある', await H.page.locator('[data-q=chost]').count() === 1 && await H.page.locator('[data-q=cguest]').count() === 1 && await H.page.locator('[data-q=host]').count() === 1 && /6けたの コード/.test(menuT), menuT.slice(0, 80));
// まちがった コード（ない コード）・じかんぎれ の あんない
await J.page.click('[data-q=cguest]'); await J.page.locator('.qrk').waitFor();
const noOs = await J.page.evaluate(() => !document.querySelector('main.qrb input, main.qrb textarea, main.qrb [contenteditable]'));
const keys = await J.page.locator('.qrk-key[data-k]').evaluateAll((xs) => xs.map((x) => `${x.dataset.k}${x.disabled ? '×' : ''}`).join(' '));
await typeCode(J.page, '0000');
const keys4 = await J.page.locator('.qrk-key[data-k]').evaluateAll((xs) => xs.filter((x) => !x.disabled).map((x) => x.dataset.k).join(''));
await typeCode(J.page, 'AA'); const shown = (await J.page.locator('#qrk-code').innerText()).replace(/\s+/g, '');
await J.page.click('[data-go]'); await J.page.locator('.qrb-codemsg').waitFor();
const wrong = await J.page.locator('.qrb-codemsg').innerText();
check('ゲスト：アプリの キーボード（すうじ → A〜I。OS の キーボードは 出ない）。はじめの 4つは すうじ だけ、あとの 2つは A〜I だけ おせる。「0000-AA」と 出る', noOs && /^1 2 3 4 5 6 7 8 9 0 A× B× C× D× E× F× G× H× I× del×$/.test(keys) && keys4 === 'ABCDEFGHIdel' && shown === '0000-AA', `${keys}｜${keys4}｜${shown}`);
check('まちがった コード：「その コードは 見つからないよ。すうじと もじを もう いちど たしかめてね」', /見つからないよ/.test(wrong), wrong);
// じかんぎれ：ホストの コードを 5分 まえに した ことに する
await H.page.click('[data-q=chost]'); await H.page.locator('#qrb-code').waitFor({ timeout: 20000 });
const old = (await H.page.locator('#qrb-code').innerText()).replace('-', '');
const m = JSON.parse(cache['qr:' + old]); m.at -= 5 * 60 * 1000 + 1; cache['qr:' + old] = JSON.stringify(m);
for (let i = 0; i < 6; i++) await J.page.click('.qrk-key[data-k=del]');
await typeCode(J.page, old); await J.page.click('[data-go]'); await J.page.waitForFunction(() => /じかんが すぎて/.test(document.querySelector('.qrb-codemsg')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
const oldMsg = await J.page.locator('.qrb-codemsg').innerText().catch(() => '');
await H.page.locator('.qrb-codemsg').waitFor({ timeout: 10000 }).catch(() => {});
const hostOld = await H.page.locator('main.qrb').innerText().catch(() => '');
check('じかんぎれの コード：ゲストに「じかんが すぎて つかえなく なったよ…あたらしい コードを 出して もらってね」・ホストにも「じかんが すぎたよ」', /じかんが すぎて つかえなく なった/.test(oldMsg) && /じかんが すぎた/.test(hostOld), `${oldMsg}｜${hostOld.replace(/\s+/g, ' ').slice(0, 60)}`);
// ---- コード だけで つないで、さいごまで たたかう ----
await H.page.click('[data-back]'); await H.page.locator('[data-q=chost]').waitFor();
const t0 = Date.now();
await H.page.click('[data-q=chost]'); await H.page.locator('#qrb-code').waitFor({ timeout: 20000 });
const code = (await H.page.locator('#qrb-code').innerText()).replace('-', '');
const left = await H.page.locator('#qrb-left').innerText();
await H.page.screenshot({ path: join(OUT, 'qrcode_host.png') });
check('ホスト：「コードを 出す」で 6けたの コード（すうじ 4つ ＋ A〜I 2つ。4827-CE の 形）が 大きく 出る。のこり 5ふん', /^\d{4}[A-I]{2}$/.test(code) && /^のこり [45]:\d\d$/.test(left) && await H.page.locator('#qrb-qr').count() === 0, `${code} ${left}`);
for (let i = 0; i < 6; i++) await J.page.click('.qrk-key[data-k=del]').catch(() => {});
if (!(await J.page.locator('.qrk').count())) { await J.page.click('[data-back]'); await J.page.click('[data-q=cguest]'); }
await typeCode(J.page, code); await J.page.screenshot({ path: join(OUT, 'qrcode_guest.png') }); await J.page.click('[data-go]');
await Promise.all([H, J].map(({ page }) => page.waitForFunction(() => /つながった/.test(document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || ''), null, { timeout: 40000 }).catch(() => {})));
const both = await Promise.all([H, J].map(({ page }) => sheetTitle(page)));
check(`6けたの コード だけで WebRTC で つながる（QR も 接続コードの 文字列も わたさない。${((Date.now() - t0) / 1000).toFixed(1)}びょう）`, both.every((t) => /つながった/.test(t)), both.join(' / '));
const rec = JSON.parse(cache['qr:' + code] || 'null');
check('つかい おわった コード：サーバーの ゆうびんうけは おしまい（中身を けす）。もう いちど 入れても「もう つかわれたよ」', rec && rec.st === 'done' && !rec.h && !rec.a && G.mtgQrGet({ c: code }).st === 'used', JSON.stringify(rec));
const viaServer = rpc.filter((x) => /^mtgQr/.test(x.fn)).map((x) => x.fn);
check('サーバーを とおるのは コードと 接続コード だけ（mtgQrHost・Get・Answer・Poll）。たいせんの そうさは サーバーを とおらない', ['mtgQrHost', 'mtgQrGet', 'mtgQrAnswer', 'mtgQrPoll'].every((f) => viaServer.includes(f)) && !rpc.some((x) => /^mtgRt/.test(x.fn)), [...new Set(viaServer)].join(','));
for (const { page } of [H, J]) await page.click('#sheet .sheet-actions button');
for (const { page } of [H, J]) await page.locator('.battle').waitFor();
const nRpc = rpc.length;
const r = await playOut(H.page, J.page);
const res = await Promise.all([H, J].map(({ page }) => page.locator('#sheet .big-result').first().textContent().catch(() => '')));
const pair = res.join('/');
check(`さいごまで たたかえる（ターン ${r.turns}・ふたりの けっかが あう：${pair}）。たいせん中は サーバーを よばない（セーブ いがい）`, r.ok && ['かった！/まけた…', 'まけた…/かった！', 'ひきわけ/ひきわけ'].includes(pair) && rpc.slice(nRpc).every((x) => /^mtgOripa/.test(x.fn)), JSON.stringify({ ...r, rpc: [...new Set(rpc.slice(nRpc).map((x) => x.fn))] }));
check('エラーが 出ない', errors.length === 0, errors.slice(0, 3).join(' ｜ '));
await browser.close(); server.close();
console.log(fails.length ? `FAILED: ${fails.length}\n${fails.join('\n')}` : 'ALL OK');
process.exit(fails.length ? 1 : 0);
