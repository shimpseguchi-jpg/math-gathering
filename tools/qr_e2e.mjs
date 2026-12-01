// QR で たいせん（ちかくの あいて。第24弾）の 通しテスト（Playwright）：2つの ブラウザで ほんとうに WebRTC で つないで、たいせんを さいごまで する
// つかいかた：node tools/build_oripa.mjs && node tools/qr_e2e.mjs   （FILE=… OUT=… GAMES=…）
// ・ホスト（ブラウザ A）：「QR を 出す」→ 出た QR の 画を とって、
// ・ゲスト（ブラウザ B）：その 画を「にせものの カメラ」（Chromium の --use-file-for-fake-video-capture）に うつして、ゲームの 中の カメラ画面で ほんとうに よむ → へんじの QR
// ・ホストは カメラが ない ので「コードを はりつけ」で へんじを よむ（カメラが つかえない ときの みち）
// ・つながったら ロボットが ふたりとも うごかして、さいごまで たたかう（tools/rt_e2e.mjs と おなじ うごかしかた）。ふたりの けっかが あう こと
// ・サーバー（GAS）は つかわない（そとへの 通信が ない こと）
import { chromium } from 'playwright';
import { execFileSync } from 'child_process';
import { existsSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const FILE = resolve(process.env.FILE || join(dirname(fileURLToPath(import.meta.url)), '..', 'sansu-oripa.html'));
const base = pathToFileURL(FILE).href, url = `${base}#dbg`;
const OUT = process.env.OUT || (await import('os')).tmpdir();
const GAMES = Number(process.env.GAMES || 1);
const KEY = 'motg-sansu-oripa-v1';
const fails = [], errors = [], outside = [];
const check = (name, ok, got = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `（${got}）` : ''}`); if (!ok) fails.push(name); };

async function open(name, args = [], perms = []) {
  const browser = await chromium.launch({ args });
  const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true });
  if (perms.length) await ctx.grantPermissions(perms);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  page.on('request', (r) => { if (!/^(file:|data:|blob:|about:)/.test(r.url())) outside.push(r.url()); });
  await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.locator('.oripa-doors').waitFor();
  await page.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.tcg = 1; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
  await page.reload(); await page.locator('.oripa-doors').waitFor();
  await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor();
  return { browser, page };
}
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

// ---- 1) ホスト：QR を 出す ----
const A = await open('A');
await A.page.click('main.tcg-menu [data-go=qr]'); await A.page.locator('main.qrb').waitFor();
const intro = (await A.page.locator('main.qrb').innerText()).replace(/\s+/g, ' ');
check('TCGメニューに「QR で たいせん（ちかくの あいて）」の 入口。せつめいと「QR を 出す」「QR を よむ」・左上に「◀ TCGモードへ」', /QR で たいせん/.test(intro) && await A.page.locator('[data-q=host]').count() === 1 && await A.page.locator('[data-q=guest]').count() === 1 && /◀ TCGモードへ/.test(await A.page.locator('main.qrb .nav-back').innerText()), intro.slice(0, 80));
check('ファイル版（GAS に つながって いない）：6けたの コードの 入口は 出さず「この しかたは 学校の ページでだけ つかえるよ」（QR は つかえる）（第26弾）', await A.page.locator('[data-q=chost], [data-q=cguest]').count() === 0 && /学校.{0,8}の ページでだけ つかえるよ/.test(intro) && await A.page.locator('[data-q=host]:not([disabled])').count() === 1, intro.slice(0, 40));
for (let game = 1; game <= GAMES; game++) {
  const t0 = Date.now();
  await A.page.click('[data-q=host]'); await A.page.locator('#qrb-qr svg').waitFor({ timeout: 20000 });
  const offer = await A.page.locator('#qrb-text').inputValue();
  // QR の 画を よみかえせるか（ゲームの jsQR で）・接続コードの 中身
  const qrBack = await A.page.evaluate(async () => { const svg = document.querySelector('#qrb-qr svg').outerHTML; const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"'))}`; await img.decode(); return window.__qrTest.decodeImage(img); });
  const info = await A.page.evaluate((c) => window.__qrTest.unpackCode(c), offer);
  if (game === 1) check('ホスト：接続コード（よびかけ）が QR に なって 出る。QR を よみかえすと おなじ コード。ICE 候補を ふくむ（サーバーへの 通信 なし）', offer.startsWith('MTGQR1o|') && qrBack === offer && info?.cands?.length >= 1 && offer.length < 600, `${offer.length}もじ・候補 ${info?.cands?.length}`);
  // QR の 画を ゲストの「カメラ」に する
  const png = join(OUT, 'qr_offer.png'), y4m = join(OUT, 'qr_offer.y4m');
  await A.page.locator('#qrb-qr').screenshot({ path: png });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', png, '-vf', 'scale=480:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2:color=white,format=yuv420p', '-t', '2', '-r', '10', y4m]);
  // ---- 2) ゲスト：ゲームの 中の カメラで よむ ----
  const B = await open('B', ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`], ['camera']);
  await B.page.click('main.tcg-menu [data-go=qr]'); await B.page.locator('main.qrb').waitFor();
  await B.page.click('[data-q=guest]'); await B.page.locator('#qrb-video').waitFor();
  await B.page.locator('#qrb-qr svg').waitFor({ timeout: 30000 }).catch(() => {});
  const camRead = await B.page.locator('#qrb-qr svg').count() === 1;
  if (game === 1) check('ゲスト：ゲームの 中の カメラ画面で ホストの QR を よむと、へんじの QR が 出る（にせものの カメラに QR の 画を うつして、jsQR で ほんとうに よむ）', camRead);
  if (!camRead) { await B.page.screenshot({ path: join(OUT, 'qr_guest_fail.png') }); break; }
  const answer = await B.page.locator('#qrb-text').inputValue();
  if (game === 1) check('ゲスト：へんじの 接続コード（MTGQR1a…）', answer.startsWith('MTGQR1a|') && answer.length < 600, `${answer.length}もじ`);
  // ---- 3) ホスト：へんじを はりつけ（カメラが ない ときの みち）→ つながる ----
  await A.page.click('[data-read]'); await A.page.locator('#qrb-paste').waitFor();
  await A.page.waitForFunction(() => document.getElementById('qrb-paste')?.open, null, { timeout: 15000 }).catch(() => {});
  const pasteOpen = await A.page.evaluate(() => document.getElementById('qrb-paste').open);
  if (game === 1) check('ホスト：カメラが つかえない ときは「コードを はりつけ」が ひらく', pasteOpen);
  if (!pasteOpen) await A.page.click('#qrb-paste summary');
  await A.page.fill('#qrb-in', answer); await A.page.click('[data-paste]');
  await Promise.all([A, B].map(({ page }) => page.waitForFunction(() => /つながった/.test(document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || ''), null, { timeout: 30000 }).catch(() => {})));
  const both = await Promise.all([A, B].map(({ page }) => sheetTitle(page)));
  check(`${game}かいめ：WebRTC で つながって「つながった！」（あいての なまえ・先手）が ふたりに 出る（${((Date.now() - t0) / 1000).toFixed(1)}びょう）`, both.every((t) => /つながった/.test(t)), both.join(' / '));
  if (!both.every((t) => /つながった/.test(t))) { for (const [n, x] of [['a', A], ['b', B]]) await x.page.screenshot({ path: join(OUT, `qr_conn_${n}.png`) }); break; }
  for (const { page } of [A, B]) await page.click('#sheet .sheet-actions button');
  for (const { page } of [A, B]) await page.locator('.battle').waitFor();
  const seeds = await Promise.all([A, B].map(({ page }) => page.evaluate(() => document.querySelector('.battle') ? 1 : 0)));
  // ---- 4) さいごまで たたかう ----
  const r = await playOut(A.page, B.page);
  const res = await Promise.all([A, B].map(({ page }) => page.locator('#sheet .big-result').first().textContent().catch(() => '')));
  const pair = res.join('/');
  const okPair = ['かった！/まけた…', 'まけた…/かった！', 'ひきわけ/ひきわけ'].includes(pair);
  check(`${game}かいめ：さいごまで たたかえる（ターン ${r.turns}・ふたりの けっかが あう：${pair}）。ポイント・カードは かわらない`, r.ok && okPair && seeds.every(Boolean), JSON.stringify(r));
  if (game === 1) {
    const st = await Promise.all([A, B].map(({ page }) => page.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); return { pts: v.pts, cards: Object.values(v.cards).reduce((t, n) => t + n, 0), gp: v.gp }; }, KEY)));
    check('QR たいせんの あとも コイン・カード・せいちょうポイントは そのまま（ごほうび なし）', st[0].pts === 200 && st[1].pts === 200 && st[0].gp === 0 && st[1].gp === 0, JSON.stringify(st));
  }
  for (const { page } of [A, B]) await closeResult(page);
  await A.page.locator('main.qrb [data-q=host]').waitFor();
  await B.browser.close();
}

// ---- 5) こうさん：ひとりが こうさん → あいては かち ----
{
  const t0 = Date.now();
  await A.page.click('[data-q=host]'); await A.page.locator('#qrb-qr svg').waitFor({ timeout: 20000 });
  const offer = await A.page.locator('#qrb-text').inputValue();
  // C：はりつけ だけで つなぐ（カメラの 画には QR が ない）。カメラの ゆるしは ある（ゆるしが ないと Chromium は じぶんの アドレスを mDNS の なまえで かくす。
  //    この テストの 環境には mDNS が ないので、ふたりとも かくすと つながらない。iPad でも おなじ なので、ゲームは つなぐ まえに カメラを ひらく）
  const C = await open('C', ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], ['camera']);
  await C.page.click('main.tcg-menu [data-go=qr]'); await C.page.click('[data-q=guest]');
  await paste(C.page, offer); await C.page.locator('#qrb-qr svg').waitFor({ timeout: 20000 });
  const answer = await C.page.locator('#qrb-text').inputValue();
  await A.page.click('[data-read]'); await paste(A.page, answer);
  for (const { page } of [A, C]) { await page.waitForFunction(() => /つながった/.test(document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || ''), null, { timeout: 30000 }); await page.click('#sheet .sheet-actions button'); await page.locator('.battle').waitFor(); }
  check(`はりつけ だけ（カメラ なし）でも つながる（${((Date.now() - t0) / 1000).toFixed(1)}びょう）`, true);
  await A.page.click('[data-act=menu]'); await A.page.locator('#sheet:not([hidden]) button:has-text("こうさん")').first().click();
  await A.page.waitForTimeout(200);
  if (await A.page.locator('#sheet:not([hidden]) button:has-text("こうさん")').count()) await A.page.locator('#sheet:not([hidden]) button:has-text("こうさん")').first().click();
  await Promise.all([A, C].map(({ page }) => page.waitForFunction(() => /QR たいせんの けっか/.test(document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || ''), null, { timeout: 20000 }).catch(() => {})));
  const res = await Promise.all([A, C].map(({ page }) => page.locator('#sheet .big-result').first().textContent().catch(() => '')));
  check('こうさん：こうさんした ほうは まけ、あいては かち（こうさん した と 出る）', res[0] === 'まけた…' && res[1] === 'かった！' && /こうさん/.test(await C.page.locator('#sheet .rt-why').textContent().catch(() => '')), res.join('/'));
  for (const { page } of [A, C]) await closeResult(page);
  await C.browser.close();
}

// ---- 6) つながらない とき：へんじを よんでも あいてが いない（ゲストが いなく なった）→ 学校の ネットワークの あんない ----
{
  const D = await open('D', ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], ['camera']);
  await A.page.locator('main.qrb [data-q=host]').waitFor();
  await A.page.click('[data-q=host]'); await A.page.locator('#qrb-qr svg').waitFor({ timeout: 20000 });
  const offer = await A.page.locator('#qrb-text').inputValue();
  await D.page.click('main.tcg-menu [data-go=qr]'); await D.page.click('[data-q=guest]');
  await paste(D.page, offer); await D.page.locator('#qrb-qr svg').waitFor({ timeout: 20000 });
  const answer = await D.page.locator('#qrb-text').inputValue();
  await D.browser.close(); // ゲストが いなく なる（ネットワークで とどかない のと おなじ）
  await A.page.click('[data-read]'); await paste(A.page, answer);
  await A.page.locator('.qrb-fail').waitFor({ timeout: 40000 }).catch(() => {});
  const fail = (await A.page.locator('main.qrb').innerText().catch(() => '')).replace(/\s+/g, ' ');
  check('つながらない とき：「学校の ネットワークの せっていで、たんまつ どうしの つうしんが できないのかも しれません」と 先生への あんない・「もう いちど ためす」', /学校.*ネットワーク.*たんまつ どうし.*できないのかも しれません/.test(fail) && /先生/.test(fail) && await A.page.locator('[data-again]').count() === 1, fail.slice(0, 120));
  await A.page.screenshot({ path: join(OUT, 'qr_fail.png') });
}

check('そとへの 通信が ない（サーバーを つかわない）', outside.length === 0, outside.slice(0, 3).join(' '));
check('エラーが 出ない', errors.length === 0, errors.slice(0, 3).join(' ｜ '));
await A.browser.close();
console.log(fails.length ? `FAILED: ${fails.length}\n${fails.join('\n')}` : 'ALL OK');
process.exit(fails.length ? 1 : 0);
