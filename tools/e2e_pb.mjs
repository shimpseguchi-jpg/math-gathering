// パック＆バトル（js/ui/packbattle.js）の 通しテスト（Playwright）：ロボットが ひとまわり あそぶ
//   npx http-server -p 8124 -c-1 . &  →  node tools/e2e_pb.mjs
//   あく まえ → きそデッキで かつ（アンティ・ショップと デッキが あく）→ 4まい もって いる カードは ポイントに → ステージが ひらく
//   → もんだい → ショップ → デッキ（2つに わけた 画面・在庫）→ せいちょう（キャパシティ・パック・もんだい・デッキの わく）
//   → まける → よみこみなおし → まえの 形の セーブ。ぼうけん・こうちくの セーブには さわらない
// 環境変数：URL、OUT（スクリーンショットの保存先）、THEME（classic・gba・clear）、CHROME（つかう chromium の パス）
import { chromium } from 'playwright';
import { existsSync } from 'fs';
const url = process.env.URL || 'http://localhost:8124/';
const out = process.env.OUT || (await import('os')).tmpdir();
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const browser = await chromium.launch(existsSync(CHROME) ? { executablePath: CHROME } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
const errors = [], fails = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const check = (name, ok, got = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `（${got}）` : ''}`); if (!ok) fails.push(name); };
const shot = (name) => page.screenshot({ path: `${out}/pb_${name}.png` });
const tap = (sel) => (typeof sel === 'string' ? page.locator(sel).first() : sel).click({ timeout: 3000 }).then(() => true, (e) => { if (e.name === 'TimeoutError') return false; throw e; });
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('mtg-packbattle-v1') || 'null'));
const nextStep = () => page.evaluate(() => document.querySelector('.pb-steps .st-ep.next')?.dataset.go || '');
const sheetTitle = () => page.evaluate(() => document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || '');
const sheetClick = async (label) => { await page.locator(`#sheet:not([hidden]) button:has-text("${label}")`).first().click(); await page.waitForTimeout(150); };

await page.goto(url);
await page.evaluate((theme) => { localStorage.clear(); localStorage.setItem('mtg-unlock-all', '1'); if (theme) localStorage.setItem('mtg-theme', theme); }, process.env.THEME || '');
await page.reload();
const PB = await page.evaluate(async () => (await import('./js/data/packbattle.js')).PB);
const POOLS = await page.evaluate(async () => (await import('./js/data/antepools.js')).ANTE_POOLS); // アンティの あいてごとの 報酬プール（2026-11-30）

const theme0 = process.env.THEME || 'classic';
const look = () => page.evaluate(() => document.documentElement.dataset.theme);
const count = (st) => Object.values(st.cards).reduce((t, n) => t + n, 0);
// 在庫：どの カードも、ぜんぶの デッキで つかって いる まい数が もって いる まい数を こえない
const stockOk = (st) => { const used = {}; for (const d of st.decks) for (const id of d.cards) used[id] = (used[id] || 0) + 1; return Object.entries(used).every(([id, n]) => n <= (st.cards[id] || 0)); };


const edit = async (fn, arg) => { await page.evaluate(([f, a]) => { const s = JSON.parse(localStorage.getItem('mtg-packbattle-v1')); new Function('s', 'a', f)(s, a); localStorage.setItem('mtg-packbattle-v1', JSON.stringify(s)); }, [fn, arg]); await page.reload(); await page.click('[data-go=pb]'); };
const stockLine = (st) => `${st.pts}P・${count(st)}まい・せいちょう ${st.gp}`;

// ---- ホーム：はじめは 200P・きそデッキ・ドット。ショップ・デッキ・せいちょうは まだ あかない ----
await page.click('[data-go=pb]');
await shot('01_home_first');
let s = await state();
check(`はじめの ポイントは ${PB.start}P`, (await page.textContent('#pb-pts')) === String(PB.start));
check('きそデッキを もって いる（カードは もちものに 入って いる）', s.decks.length === 1 && s.active === s.decks[0].id && count(s) === s.decks[0].cards.length && stockOk(s), `${s.decks[0].name}・${count(s)}まい`);
check('この モードは ドットの みため（きりかえの ボタンは ない）', (await look()) === 'gba' && await page.locator('[data-look]').count() === 0);
check('はじめは「バトル」が つぎ', (await nextStep()) === 'battle');
const lockNote = await page.locator('.pb-steps [data-go=shop]').innerText();
check('あく まえ：ショップ・デッキ・せいちょうは おせない（わけが 出る）', await page.locator('.pb-steps [data-go=shop]:disabled, .pb-steps [data-go=deck]:disabled, .pb-steps [data-go=grow]:disabled').count() === 3 && /1たい たおすと あくよ/.test(lockNote), lockNote.replace(/\s+/g, ' '));
await page.locator('.pb-steps [data-go=shop]').click({ force: true }); await page.locator('.pb-steps [data-go=deck]').click({ force: true });
check('あく まえ：おしても ショップ・デッキに 入れない', await page.locator('.pb-steps').count() === 1 && await page.locator('.cs-sets, .cs-decks, .builder').count() === 0);
check('あく まえ：もんだいは つかえる', await page.locator('.pb-steps [data-go=quiz]:not([disabled])').count() === 1);
// リアルタイムたいせんの 入口（きそデッキでも・あく まえでも）。この テストの サーバーには GAS が ない ので「つながって いない」と 出る（通しの たしかめは tools/rt_e2e.mjs の PB=1）
{
  const rtRow = (await page.locator('.pb-steps [data-go=rt]').innerText()).replace(/\s+/g, ' ');
  const before0 = JSON.stringify(await state());
  await page.click('.pb-steps [data-go=rt]'); await page.waitForSelector('main.rt');
  const off = (await page.locator('main.rt').innerText()).replace(/\s+/g, ' ');
  await shot('02b_rt_offline');
  check('ホームに「リアルタイムたいせん」の 入口（はじめから おせる）。サーバーが ない ときは つながって いない ことが 出て、へやは つくれない', /リアルタイムたいせん/.test(rtRow) && /つながって いない/.test(rtRow) && /つながって いない/.test(off) && /GAS/.test(off) && await page.locator('[data-r=make], [data-r=join], [data-r=ghost]').count() === 0, off.slice(0, 80));
  await page.click('[data-r=back]');
  check('リアルタイムたいせんから ホームへ もどる。セーブは かわらない', await page.locator('.pb-steps').count() === 1 && JSON.stringify(await state()) === before0);
}

// ---- ステージ：はじめは ステージ 1 だけ。あいてを えらべる ----
await page.click('.pb-steps [data-go=battle]');
await shot('02_arena_first');
const faces = await page.evaluate(() => [...document.querySelectorAll('[data-foe] img.pb-face')].map((i) => [i.complete && i.naturalWidth, i.naturalHeight, i.src.startsWith('data:image/png;base64,'), Math.round(i.src.length * 3 / 4)]));
check('ステージ 1 の 5人に 顔グラ（96×96 の ドット絵・1まい 15KB いか）', faces.length === 5 && faces.every((f) => f[0] === 96 && f[1] === 96 && f[2] && f[3] < 15000), faces.map((f) => `${f[3]}B`).join(' '));
check('ステージ 1 の キャラクターが 5人 ならぶ（かった 回数・ひとこと つき）。ステージ 2〜6 は まだ', await page.locator('[data-foe]:not([disabled])').count() === 5 && await page.locator('.pb-dot.lock').count() === 6 && /☆☆☆/.test(await page.locator('[data-foe]').first().innerText()) && await page.locator('.pb-char .pb-line').count() === 5 && /とつげき/.test(await page.locator('[data-foe]').first().innerText()) && await page.locator('[data-go=deck]').count() === 0, (await page.locator('[data-foe]').first().innerText()).replace(/\s+/g, ' '));

// ロボット：passive なら なにも せずに ターンを おわる（まける ため）
async function battle(passive) {
  for (let i = 0; i < 4000; i++) {
    await page.waitForTimeout(30);
    if (!(await page.locator('.battle').count())) return;
    if (await page.locator('#term:not([hidden])').count()) { await page.click('#term'); continue; }
    if (await page.locator('#sheet:not([hidden]) .pick-list').count()) {
      await page.locator('#sheet .pick').first().click();
      if (await page.locator('#sheet [data-ok]:not([disabled])').count()) await page.click('#sheet [data-ok]'); else await page.click('#sheet [data-no]');
      continue;
    }
    if (await page.locator('#sheet:not([hidden]) .num-row').count() || await page.locator('#sheet:not([hidden]) .div-list').count()) { await page.click('#sheet [data-ok]'); continue; }
    if (await page.locator('#sheet:not([hidden]) .sheet-actions button').count()) {
      const title = await sheetTitle();
      if (/かった！|まけて しまった|ひきわけ/.test(title) && !/たいめ/.test(title)) return; // パック＆バトルの けっかの まど
      const btns = page.locator('#sheet .sheet-actions button:not([disabled])');
      if (await btns.count()) await btns.first().click(); else await page.click('#sheet .sheet-back');
      continue;
    }
    if (await page.locator('[data-act=blockauto]').count()) {
      if (!passive) await tap('[data-act=blockauto]');
      if (await tap('[data-act=blockdone]')) await page.locator('[data-act=blockdone]').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
      continue;
    }
    if (await page.locator('[data-act=pass]').count()) { await tap('[data-act=pass]'); continue; }
    if (await page.locator('[data-act=damage]').count()) { await tap('[data-act=damage]'); continue; }
    if (!passive) {
      if (await page.locator('[data-act=auto]').count()) { if (await tap('[data-act=auto]')) await tap('[data-act=declare]'); continue; }
      const hand = page.locator('.hand-slot');
      if (await hand.count() && Math.random() < 0.7) { await tap(hand.nth(Math.floor(Math.random() * await hand.count()))); continue; }
      if (await page.locator('[data-act=attack]').count()) { await tap('[data-act=attack]'); continue; }
    }
    if (await page.locator('[data-act=end]').count()) { await tap('[data-act=end]'); continue; }
  }
}

// かった あとの まど：かった！ → アンティ →（ステージが ひらいた）→（ショップと デッキが あいた）。まどの なまえと 中身を かえす
async function afterWin() {
  const seen = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(350);
    const t = await sheetTitle(); if (!t) break;
    seen.push({ title: t, text: (await page.locator('#sheet .sheet-body').innerText()).replace(/\s+/g, ' ') });
    await shot(`win_${seen.length}_${i}`);
    await page.locator('#sheet:not([hidden]) .sheet-actions button').first().click();
  }
  return seen;
}
// あいて k（0 から）に かつ：ライフを 1・デッキを きほんカードだけ に する（ロボットは でたらめに あそぶので、まけたら もう いちど）
async function winFoe(k) {
  await page.evaluate(async (i) => { const m = await import('./js/data/packbattle.js'); const f = m.foesOf(0, 1)[i].kihon; f.life = 1; f.ids = []; }, k);
  const w0 = (await state()).wins;
  for (let t = 0; t < 4 && (await state()).wins === w0; t++) {
    if (t) { await sheetClick('ホームへ'); await page.click('.pb-steps [data-go=battle]'); }
    await page.locator('[data-foe]').nth(k).click();
    await page.waitForTimeout(500);
    await battle(false);
  }
  return afterWin();
}

// ---- 1かちめ：ポイント・せいちょうポイント・アンティ（カード 1まい）。きそデッキで かったので ショップと デッキが あく ----
let before = await state();
let wins = await winFoe(0);
s = await state();
check('かつと ポイントが 入る', s.wins === 1 && s.pts >= before.pts + PB.win && s.pts <= before.pts + PB.win + PB.exact * PB.exactMax, `${before.pts}P → ${s.pts}P`);
check('かつと せいちょうポイント ＋1・あいての かった 回数 ＋1', s.gp === PB.gpWin && Object.values(s.beat).reduce((t, n) => t + n, 0) === 1, `せいちょう ${s.gp}`);
const got1 = Object.keys(s.cards).filter((id) => (s.cards[id] || 0) > (before.cards[id] || 0));
check('アンティ：かつと その あいて（ゴブリンの ガブ）の 報酬プール 18しゅるいの 中から カードを 1まい もらう（「〇〇を てに いれた！」）', count(s) === count(before) + 1 && got1.length === 1 && POOLS.kh1.includes(got1[0]) && wins.some((w) => /アンティ/.test(w.title) && /を てに いれた！/.test(w.text)), `${got1}・${wins.map((w) => w.title).join(' → ')}`);
check('きそデッキで 1たい たおすと あく（おしらせが 出る・セーブに のこる）', s.open === 1 && wins.some((w) => /ショップと デッキが かいほう された/.test(w.title)));
check('あいた あと：ショップ・デッキ・せいちょうが おせる', await page.locator('.pb-steps [data-go=shop]:not([disabled]), .pb-steps [data-go=deck]:not([disabled]), .pb-steps [data-go=grow]:not([disabled])').count() === 3);
// たたかう まえに 報酬プールが 見られる：あいての 行の「ほうしゅう」→ レジェンド・レア・アンコモン・コモンの じゅんに 1・2・5・10しゅるい。レジェンドは 目立つ。いま もって いる まい数
{
  await page.click('.pb-steps [data-go=battle]'); await page.waitForTimeout(150);
  const rows = await page.locator('.pb-foe-row').count(), btns = await page.locator('.pb-foe-row [data-pool]').count();
  await page.click('[data-pool="kihon:kh1"]'); await page.waitForTimeout(200);
  const pp = await page.evaluate(() => ({ title: document.querySelector('#sheet:not([hidden]) .sheet-title')?.innerText || '', secs: [...document.querySelectorAll('.pp-sec')].map((x) => `${x.querySelector('h4').innerText.replace(/\s+/g, '').replace(/しゅるい/, '')}:${x.querySelectorAll('.pp-card').length}`).join(' '), ids: [...document.querySelectorAll('.pp-card')].map((x) => x.dataset.pp), legend: [...document.querySelectorAll('.pp-L .pp-card')].map((x) => [x.classList.contains('legend'), getComputedStyle(x).boxShadow !== 'none']), counts: [...document.querySelectorAll('.pp-card')].map((x) => [x.dataset.pp, x.querySelector('.pp-n').innerText]) }));
  const sNow = await state();
  check('たたかう まえに 報酬プールが 見られる（あいての 行の「ほうしゅう」）：レジェンド 1・レア 2・アンコモン 5・コモン 10 の じゅん、18しゅるいは その あいての プール。レジェンドは 目立つ。いま もって いる まい数', rows === 5 && btns === 5 && /ガブ.*ほうしゅう/.test(pp.title) && pp.secs === 'レジェンド1:1 レア2:2 アンコモン5:5 コモン10:10' && [...pp.ids].sort().join() === [...POOLS.kh1].sort().join() && pp.legend.length === 1 && pp.legend[0].every(Boolean) && pp.counts.every(([id, t]) => t === ((sNow.cards[id] || 0) >= 4 ? '4まい' : `×${sNow.cards[id] || 0}`)), JSON.stringify({ rows, btns, ...pp, counts: pp.counts.slice(0, 3) }).slice(0, 300));
  await sheetClick('とじる'); await page.click('[data-back]'); await page.waitForTimeout(150);
}
{ // ぜんいんの 報酬プール：18しゅるい（コモン 10・アンコモン 5・レア 2・レジェンド 1）・かさならない・ステージ 1〜7 と むげんの たたかいの ぜんいんに ある
  const pp = await page.evaluate(async () => {
    const m = await import('./js/data/packbattle.js'), { BY_ID } = await import('./js/data/cards.js'), { ANTE_POOLS } = await import('./js/data/antepools.js');
    const bad = Object.entries(ANTE_POOLS).filter(([, ids]) => { const r = { C: 0, U: 0, R: 0, L: 0 }; ids.forEach((id) => r[BY_ID[id]?.rar]++); return ids.length !== 18 || new Set(ids).size !== 18 || `${r.C},${r.U},${r.R},${r.L}` !== '10,5,2,1'; }).map(([k]) => k);
    const keys = new Set(); for (let seed = 1; seed <= 60; seed++) for (let si = 0; si < m.PB_STAGES.length; si++) for (const f of m.foesOf(si, seed)) keys.add(m.anteKey(f));
    for (let n = 0; n < 40; n++) keys.add(m.anteKey(m.endlessAt(n, 1)));
    return { n: Object.keys(ANTE_POOLS).length, bad, foes: keys.size, missing: [...keys].filter((k) => !ANTE_POOLS[k]) };
  });
  check('報酬プール：あいて 39人 ぜんいん 18しゅるい（C10・U5・R2・L1）で かさならない。ステージ 1〜7・むげんの たたかいの ぜんいんに ある', pp.n === 39 && !pp.bad.length && pp.foes === 39 && !pp.missing.length, JSON.stringify(pp));
}
await shot('03_home_open');
await page.reload(); await page.click('[data-go=pb]');
check('よみこみなおしても あいた まま', (await state()).open === 1 && await page.locator('.pb-steps [data-go=shop]:not([disabled])').count() === 1);

// ---- アンティの 変換と ステージの 解放：のこり 1かちで ステージ 1 を クリア・ステージ 1 の カードは ぜんぶ 4まい に して かつ ----
const pool1 = POOLS.kh1; // ゴブリンの ガブの 報酬プールを ぜんぶ 4まいに
await edit("for (const id of a) s.cards[id] = 4; s.beat = { 'kihon:kh1': 2, 'kihon:pb2': 3, 'kihon:kh2': 3, 'kihon:pb1': 3, 'kihon:kh3': 3 }; s.wins = 14; s.gp = 14;", pool1);
before = await state();
await page.click('.pb-steps [data-go=battle]');
check(`${PB.need}回ずつ：2回 かった だけでは つぎの ステージは あかない（あと 1回と 出る）`, PB.need === 3 && before.stage === 0 && /あと 1回/.test(await page.locator('.st-ch h3').first().innerText()) && /★★☆/.test(await page.locator('[data-foe]').first().innerText()) && await page.locator('.pb-dot.lock').count() === 6);
wins = await winFoe(0);
s = await state();
const ante = wins.find((w) => /アンティ/.test(w.title));
check(`アンティ：もう 4まい もって いる カードは ＋${PB.anteDupe}P に かわる（カードは ふえない・わかる ように 出る）`, count(s) === count(before) && s.pts >= before.pts + PB.win + PB.anteDupe && /かわった/.test(ante?.text || ''), ante?.text.slice(0, 60));
check(`ステージの ぜんいんを ${PB.need}回ずつ たおすと つぎの ステージが ひらく（おしらせ・せいちょうポイント ＋${PB.gpStage}）`, s.stage === 1 && s.gp === before.gp + PB.gpWin + PB.gpStage && wins.some((w) => /ステージ 2.*かいほう された/.test(w.title)), wins.map((w) => w.title).join(' → '));
// 顔グラの ならび：その ページの ぜんぶの 行に 96×96 の 絵が 72px で 出て、行から はみ出さず、文字と かさならず、よこに スクロール しない
const faceRows = () => page.evaluate(() => { const vw = document.documentElement.clientWidth; return [...document.querySelectorAll('[data-foe]')].map((b) => { const i = b.querySelector('img.pb-face'), t = b.querySelector('.st-title'); if (!i) return { ok: false, why: 'ない' }; const r = b.getBoundingClientRect(), q = i.getBoundingClientRect(), u = t.getBoundingClientRect(); const ok = i.complete && i.naturalWidth === 96 && i.naturalHeight === 96 && Math.round(q.width) === 76 && Math.round(q.height) === 76 && q.left >= r.left && q.right <= r.right && q.top >= r.top && q.bottom <= r.bottom && u.left >= q.right && r.left >= 0 && r.right <= vw && getComputedStyle(i).imageRendering !== 'auto' && document.documentElement.scrollWidth <= vw; return { ok, why: `${Math.round(q.width)}x${Math.round(q.height)} ${Math.round(r.right)}/${vw}`, src: i.src.length }; }); });
let fr = await faceRows();
check('ステージ 2 の あいてにも 顔グラ（5人・行が くずれない）', fr.length === 5 && fr.every((x) => x.ok) && new Set(fr.map((x) => x.src)).size >= 4, fr.map((x) => x.why).join(' '));
check('ひらいた ステージ 2 が えらばれて いる（ステージ 1 にも もどれる）', (await page.locator('.pb-page b').innerText()).trim() === 'ステージ 2' && await page.locator('.pb-dot:not(.lock)').count() === 2 && await page.locator('[data-foe]:not([disabled])').count() === 5);
await shot('04_arena_stage2');
// ---- ステージを めくる：スワイプ・やじるし・下の 点。まだの ステージも 見えるが えらべない ----
const pageName = async () => (await page.locator('.pb-page b').innerText()).trim();
const swipe = async (dir) => { await page.mouse.move(195 + dir * 110, 300); await page.mouse.down(); for (let i = 1; i <= 6; i++) await page.mouse.move(195 + dir * 110 - dir * 220 * i / 6, 300 + i); await page.mouse.up(); await page.waitForTimeout(450); };
await swipe(1); // 右から 左へ：つぎの ステージ
check('左へ スワイプすると つぎの ステージ（まだ あかない ステージも 見える）', (await pageName()) === 'ステージ 3');
await shot('04b_arena_locked');
fr = await faceRows();
check('スワイプで めくった まだの ステージ（ロック中）でも 顔グラが 出て、行が くずれない', fr.length === 5 && fr.every((x) => x.ok), fr.map((x) => x.why).join(' '));
check(`まだの ステージ：えらべない。あく 条件（${PB.need}かいずつ たおすと あく）が 出る`, await page.locator('[data-foe]').count() === 5 && await page.locator('[data-foe]:not([disabled])').count() === 0 && new RegExp(`ステージ 2の ぜんいんを ${PB.need}かいずつ たおすと あく`).test(await page.locator('.pb-lock').innerText()));
await page.locator('[data-foe]').first().click({ force: true }); await page.waitForTimeout(300);
check('まだの ステージの あいてを おしても たたかいに ならない', await page.locator('.pb-arena').count() === 1 && await page.locator('.battle').count() === 0 && !(await sheetTitle()));
await swipe(-1); await swipe(-1); // 左から 右へ：まえの ステージ
check('右へ スワイプすると まえの ステージ', (await pageName()) === 'ステージ 1' && await page.locator('[data-step="-1"]:disabled').count() === 1);
await page.click('[data-step="1"]');
const viaArrow = await pageName();
await page.click('.pb-dot[data-stage="6"]');
check('やじるしと 下の 点でも めくれる（はしでは やじるしが おせない。さいごは 特別ステージ 7）', viaArrow === 'ステージ 2' && (await pageName()) === 'ステージ 7' && await page.locator('[data-step="1"]:disabled').count() === 1);
{ // 特別ステージ「番外編の 挑戦者たち」：まだ あかない あいだも 見える（8人・ばんごう・ボスは 有珠）
  const ex = await page.evaluate(() => ({ name: document.querySelector('.pb-page').innerText.replace(/\s+/g, ' '), who: [...document.querySelectorAll('[data-foe] .st-title')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()), nums: document.querySelectorAll('[data-foe] > b > img.pb-face').length, dis: document.querySelectorAll('[data-foe][disabled]').length, h3h: Math.round(document.querySelector('.st-ch h3 > span').getBoundingClientRect().height), kindRows: Math.max(...[...document.querySelectorAll('.pb-kind > span')].map((x) => Math.round(x.getBoundingClientRect().height))), lock: document.querySelector('.pb-lock')?.innerText.replace(/\s+/g, ' ') || '', sig: document.querySelectorAll('.pb-char .pb-sig').length, fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth }));
  await shot('04d_arena_stage7');
  check('ステージ 7「番外編の 挑戦者たち」：8人（橙子・カルデアの 挑戦者・星・穹・アキラ・リン・青子・ボスの 有珠）。顔グラ つき。ステージ 6 を クリアするまで えらべない', /挑戦者/.test(ex.name) && ex.who.length === 8 && /橙子/.test(ex.who[0]) && /挑戦者/.test(ex.who[1]) && /星/.test(ex.who[2]) && /穹/.test(ex.who[3]) && /アキラ/.test(ex.who[4]) && /リン/.test(ex.who[5]) && /青子/.test(ex.who[6]) && /有珠.*ボス/.test(ex.who[7]) && ex.who.filter((w) => /ボス/.test(w)).length === 1 && ex.nums === 8 && ex.dis === 8 && ex.h3h <= 40 && ex.kindRows <= 80 && /ステージ 6の ぜんいんを/.test(ex.lock) && ex.sig === 8 && ex.fit, JSON.stringify(ex).slice(0, 300));
}
{ // ぜんぶの ステージ（ロック中も）の ぜんぶの 行に 顔グラ（31人）
  const bad = [], kinds = new Set();
  for (let si = 0; si < 7; si++) { await page.click(`.pb-dot[data-stage="${si}"]`); await page.waitForTimeout(120); const rows = await faceRows(); if (!rows.length || !rows.every((x) => x.ok)) bad.push(`${si + 1}:${rows.map((x) => x.why).join(',')}`); (await page.evaluate(() => [...document.querySelectorAll('img.pb-face')].map((i) => i.src))).forEach((u) => kinds.add(u)); }
  check('ぜんぶの ステージの ぜんぶの 行に 顔グラ（ロック中も・くずれない）', bad.length === 0 && kinds.size >= 25, bad.join(' ') || `${kinds.size}しゅるい`);
  const all = await page.evaluate(async () => { const m = await import('/js/data/pbfaces.js'), d = await import('/js/data/packbattle.js'); const ids = ['kh1', 'pb2', 'kh2', 'pb1', 'kh3', ...Object.keys(d.PB_CHARS)]; return { n: Object.keys(m.PB_FACES).length, miss: ids.filter((i) => !m.PB_FACES[i]), big: Object.values(m.PB_FACES).filter((u) => u.length * 3 / 4 > 15000).length }; });
  check('顔グラは 39人 ぜんいんぶん（1まい 15KB いか）', all.n === 39 && all.miss.length === 0 && all.big === 0, JSON.stringify(all));
  await page.click('.pb-dot[data-stage="5"]'); await page.waitForTimeout(120);
  await shot('04c_arena_stage6');
  const six = await page.evaluate(() => { const vw = document.documentElement.clientWidth; return { name: document.querySelector('.pb-page').innerText.replace(/\s+/g, ' '), faces: document.querySelectorAll('[data-foe] > b > img.pb-face').length, who: [...document.querySelectorAll('[data-foe] .st-title')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()), fit: [...document.querySelectorAll('[data-foe]')].every((b) => b.getBoundingClientRect().right <= vw) && document.documentElement.scrollWidth <= vw }; });
  check('ステージ 6 は あたらしい 5人（顔グラ つき・ボスは オワロン だけ・くずれない）', /しゅうまつの しま/.test(six.name) && six.faces === 5 && six.fit && /ハリセン/.test(six.who[0]) && /カメロン/.test(six.who[1]) && /コンコン/.test(six.who[2]) && /リララ/.test(six.who[3]) && /オワロン.*ボス/.test(six.who[4]) && six.who.filter((w) => /ボス/.test(w)).length === 1, JSON.stringify(six.who));
}
await page.click('.pb-dot[data-stage="1"]');

await page.click('.pb-dot[data-stage="0"]');
check('クリアした ステージの あいてとも なんどでも たたかえる', await page.locator('[data-foe]:not([disabled])').count() === 5 && /クリア/.test(await page.locator('[data-foe]').first().innerText()));
await page.click('[data-back]');

// ---- ① もんだい：たしざん・ひきざん だけに して、5もん せいかい → 1もん まちがい → 1もん せいかい ----
const base = (await state()).pts;
await page.click('.pb-steps [data-go=quiz]');
for (const c of ['three', 'ten', 'clock', 'kanji', 'particle']) await page.click(`.qz-cat[data-cat=${c}]`);
await shot('05_quiz_intro');
await page.click('[data-start]');
// しき（□ も）を といて こたえる
const solve = (t) => {
  const m = t.match(/^(\d+|□)([＋−])(\d+|□)(?:([＋−])(\d+))?(?:＝(\d+))?/);
  if (!m) return null;
  const op = (a, o, b) => (o === '＋' ? a + b : a - b);
  if (!m[6]) { let r = op(+m[1], m[2], +m[3]); if (m[4]) r = op(r, m[4], +m[5]); return r; }
  for (let x = 0; x < 100; x++) if (op(m[1] === '□' ? x : +m[1], m[2], m[3] === '□' ? x : +m[3]) === +m[6]) return x;
  return null;
};
const answer = async (right) => {
  await page.locator('.qz-mark[hidden]').waitFor({ state: 'attached', timeout: 5000 });
  // こたえを 書く ところ（.qz-ans）を □ に して よむ
  const text = await page.evaluate(() => { const el = document.querySelector('.qz-text').cloneNode(true); const a = el.querySelector('.qz-ans'); if (a) a.textContent = '□'; return el.textContent.replace(/\s/g, ''); });
  const v = solve(text.replace(/＝□$/, '')) + (right ? 0 : 1);
  for (const d of String(v)) await page.click(`.qz-pad [data-d="${d}"]`);
  await page.click('.qz-pad [data-ok]');
  const note = await page.locator('.qz-mark:not([hidden])').innerText();
  await page.waitForTimeout(right ? 650 : 1400);
  return note.replace(/\s+/g, ' ');
};
const notes = [];
for (const r of [1, 1, 1, 1, 1, 0, 1]) notes.push(await answer(!!r));
const want = base + 6 * PB.quiz + PB.streakBonus;
check('もんだい：せいかいで ポイントが ふえる（5もん れんぞくの ボーナスも）', (await state()).pts === want, `${(await state()).pts}P／${notes[0]}／${notes[4]}`);
await page.locator('main.study.done').waitFor({ timeout: 70000 });
await shot('06_quiz_result');
check('もんだいの けっかに もらった ポイントが 出る', (await page.locator('.qz-gain').innerText()).includes(`＋${want - base}P`));
await page.click('[data-back]');

// ---- ② ショップ：パックを あける（「〇〇を てに いれた！」）----
const openPack = async (id) => {
  let got = '';
  await page.click(`[data-buy=${id}]`); await sheetClick('あける');
  for (let i = 0; i < 400 && await page.locator('.gacha').count(); i++) {
    if (!got && await page.locator('.gacha-hint.got').count()) got = (await page.locator('.gacha-hint.got').innerText()).replace(/\s+/g, ' ');
    for (const [sel, wait] of [['[data-open]', 650], ['[data-flip]', 1100], ['.stage.shown', 400], ['[data-done]', 100]]) {
      if (await page.locator(sel).count()) { await page.click(sel, { force: true }); await page.waitForTimeout(wait); break; }
    }
  }
  return got;
};
await page.click('.pb-steps [data-go=shop]');
await shot('07_shop');
{
  const L = await page.evaluate(() => ({ rows: document.querySelectorAll('.cs-sets > .cs-set').length, tree: document.querySelectorAll('.pb-tree-wrap, .pb-nd, .pb-dia').length, fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    s5: document.querySelector('[data-lock=s5]').innerText.replace(/\s+/g, ' '), s17: document.querySelector('[data-lock=s17]').innerText.replace(/\s+/g, ' '), buyInLock: document.querySelectorAll('[data-lock] [data-buy]').length, growBtn: document.querySelectorAll('[data-lock] [data-go=grow]').length, dash: getComputedStyle(document.querySelector('[data-lock=s5]')).borderTopStyle }));
  check('ショップ：リスト（16行。横むきの 木は ない）。買えるのは ひらいて いる みならい・第1弾・第2弾 だけ', L.rows === 16 && L.tree === 0 && L.fit && (await page.locator('[data-buy]').evaluateAll((xs) => xs.map((x) => x.dataset.buy).join())) === 'p1,s1,s2', JSON.stringify(L).slice(0, 120));
  check('ショップ：ロックの パック 13こは 買えない 行（「あける」が ない・点線）。「あと ○回・○ポイント」と「せいちょうで かいほうできる」が 出る', (await page.locator('[data-lock]').evaluateAll((xs) => xs.map((x) => x.dataset.lock).join())) === 's3,s4,s5,s6,s7,s9,s10,s14,s11,s15,s12,s16,s17' && L.buyInLock === 0 && L.growBtn === 13 && L.dash === 'dashed' && /ロック/.test(L.s5) && /からくり とけいとうを あと 3回 たおす/.test(L.s5) && /せいちょうポイント 5/.test(L.s5) && /「せいちょう」で かいほうできる/.test(L.s5) && /あと 3回/.test(L.s17) && /せいちょうポイント 6/.test(L.s17), `${L.s5}｜${L.s17}`.slice(0, 260));
  await page.click('[data-lock=s5] [data-go=grow]'); await page.waitForTimeout(200);
  check('ロックの 行の ボタンで「せいちょう」の ページへ', (await page.locator('main.pb h2').innerText()).includes('せいちょう') && await page.locator('.em-node[data-pack=s5]').count() === 1);
  await page.click('[data-back]'); await page.click('.pb-steps [data-go=shop]');
}
s = await state();
const had = count(s), p0 = s.pts;
const gotLine = await openPack('s2');
s = await state();
check(`パックを あけると ${PB.pack}P へって カードが 8まい ふえる（めくると「〇〇を てに いれた！」）`, s.pts === p0 - PB.pack && count(s) === had + 8 && /を てに いれた！/.test(gotLine), `${s.pts}P・${count(s)}まい・${gotLine}`);
await openPack('s1');
while ((await state()).pts >= PB.pack) await openPack('s2'); // のこりの ポイントも つかう
check('ポイントが たりないと 買えない（もんだいへの あんないが 出る）', await page.locator('[data-buy]:not([disabled])').count() === 0 && await page.locator('.pb-need [data-go=quiz]').count() === 1);
await page.click('[data-back]');
check('あたらしい カードが 入ったら「デッキ」が つぎ', (await nextStep()) === 'deck');
const total = count(await state());

// ---- ③ デッキ：もう 1つ つくる。左に ならび・右（上）に えらんだ カード。カードは デッキの あいだで わけあえない ----
await page.click('.pb-steps [data-go=deck]');
check(`デッキの わくは はじめ ${PB.deckBase}こ`, (await page.locator('[data-new]').innerText()).includes(`1 / ${PB.deckBase}こ`));
await page.click('[data-new]');
await page.locator('.builder.two').waitFor();
await shot('08_builder');
check('デッキを くむ 画面：カードの ならび（なまえ・点・もち・ほか・あと）と えらんだ カードの せつめい', await page.locator('.bp-list .bp-row').count() > 5 && await page.locator('.bp-row .stk.used').count() > 0 && await page.locator('.bp-detail .detail').count() === 1 && /点/.test(await page.locator('.bp-row').first().innerText()));
// ぜんぶ ほかの デッキに 入って いる カード：青く なって、入れられない（わけが 出る）
const locked = page.locator('.bp-row.no').filter({ hasText: 'あと0' }).filter({ has: page.locator('.stk.used') }).first();
const n0 = (await state()).decks[1].cards.length;
await locked.click();
const why = await page.locator('.bp-no').innerText();
check('ほかの デッキで つかって いる カードは 入れられない（青い 行・わけ・ボタンが おせない）', /ほかの デッキで \d+まい つかって いる/.test(why) && await page.locator('.bp-detail [data-pin]:disabled').count() === 1 && await page.locator('.bp-row.no.sel').count() === 1 && (await state()).decks[1].cards.length === n0, why);
await shot('09_builder_locked');
// 入って いる カードを 1まい はずして、また 入れる
await page.locator('.bp-row.in').first().click();
await page.click('.bp-detail [data-pout]');
const n1 = (await state()).decks[1].cards.length;
await page.click('.bp-detail [data-pin]');
check('えらんだ カードを 1まい はずす・入れる', n1 === n0 - 1 && (await state()).decks[1].cards.length === n0);
await page.click('[data-a=ok]');
await page.waitForTimeout(200);
if (await page.locator('#sheet:not([hidden]) button:has-text("デッキの いちらんへ")').count()) await sheetClick('デッキの いちらんへ');
s = await state();
check('2つめの デッキが くめる（在庫を こえない）', s.decks.length === 2 && s.decks[1].cards.length > 0 && stockOk(s), `${s.decks[1].name}・${s.decks[1].cards.length}まい`);
await page.click(`[data-deck=${s.decks[1].id}]`); await sheetClick('この デッキを つかう');
check('つかう デッキを えらべる', (await state()).active === s.decks[1].id && await page.locator('.cs-deck.on').count() === 1);
await page.click(`[data-deck=${s.decks[0].id}]`); await sheetClick('この デッキを つかう');
await page.click(`[data-deck=${s.decks[1].id}]`); await sheetClick('けす'); await sheetClick('けす');
s = await state();
check('デッキを けすと カードは もちものに もどる', s.decks.length === 1 && count(s) === total);
await page.click(`[data-deck=${s.decks[0].id}]`); await sheetClick('けす');
check('つかう デッキを けす まえに「バトルに 出られなく なる」と 出る', /バトルに 出られなく なる/.test(await page.locator('#sheet .sheet-body').innerText()));
await sheetClick('やめる');
await page.click('[data-back]');

// ---- ⑤ せいちょう：せいちょうポイントで できる ことを ふやす（4つの えだ）----
await edit('s.gp = 40;');
await page.click('.pb-steps [data-go=grow]');
await shot('10_grow');
{
  const G = await page.evaluate(() => { const q = (x) => [...document.querySelectorAll(x)]; return { br: q('.em-branch').map((x) => x.dataset.branch).join(), n: q('.em-node').length, packs: q('.em-branch[data-branch=pack] .em-node').map((x) => x.dataset.pack).join(), on: q('.em-branch[data-branch=pack] .em-node.on').length,
    s5: document.querySelector('.em-node[data-pack=s5]').innerText.replace(/\s+/g, ' '), s17: document.querySelector('.em-node[data-pack=s17]').innerText.replace(/\s+/g, ' '), arrow: getComputedStyle(document.querySelector('.em-branch[data-branch=pack] li + li'), '::before').content, arrow0: getComputedStyle(document.querySelector('.em-branch[data-branch=cap] li + li'), '::before').content, same: document.querySelector('.em-node[data-pack=s5]').className.includes('em-node') }; });
  check('せいちょう：4つの えだ（キャパシティ 5・パック 13・もんだい 2・デッキの わく 2）。いつもの 木の デザインの まま', G.br === 'cap,pack,quiz,deck' && G.n === 22 && (await page.textContent('#pb-gp')) === '40' && G.same, JSON.stringify(G).slice(0, 100));
  check('「パック」の えだ：ロックの パック 13こが ノード（ショップの ならび）。ねだんと「あと 何回」が 出る。じゅんばんの やじるしは ない', G.packs === 's3,s4,s5,s6,s7,s9,s10,s14,s11,s15,s12,s16,s17' && G.on === 0 && /5ポイント/.test(G.s5) && /からくり とけいとうを あと 3回/.test(G.s5) && /6ポイント/.test(G.s17) && /あと 3回/.test(G.s17) && G.arrow === 'none' && G.arrow0 !== 'none', `${G.s5}｜${G.s17}｜${G.arrow}`);
}
const take = async (b, i) => { await page.click(`.em-node[data-b=${b}][data-i="${i}"]`); await sheetClick('とる'); };
await page.click('.em-node[data-b=cap][data-i="1"]'); // じゅんばんを とばせない
check('せいちょう：左から じゅんばんに（とばして とれない）', await page.locator('#sheet:not([hidden]) .sheet-actions').count() === 0 && !(await state()).tree.cap);
await take('cap', 0); await take('quiz', 0); await take('deck', 0);
s = await state();
check('せいちょう：とると せいちょうポイントが へる', s.gp === 40 - 2 - 4 - 3 && s.tree.cap === 1 && !s.tree.pack && s.tree.quiz === 1 && s.tree.deck === 1, `のこり ${s.gp}`);
await page.click('[data-back]');
// キャパシティ：デッキの 点が 32点まで
await page.click('.pb-steps [data-go=deck]');
check(`デッキの わく：${PB.deckBase + 1}こまでに なる`, (await page.locator('[data-new]').innerText()).includes(`1 / ${PB.deckBase + 1}こ`));
await page.click(`[data-deck=${s.decks[0].id}]`); await sheetClick('なおす');
check(`キャパシティ：デッキの 点が ${PB.cap + PB.capStep}点までに なる`, (await page.locator('.builder .meter').first().innerText()).includes(`/${PB.cap + PB.capStep}点`), (await page.locator('.builder .meter').first().innerText()).replace(/\s+/g, ' '));
await page.click('[data-a=back]'); await page.click('[data-back]');
// パック：せいちょうの ノードから ポイントで ひらく（じゅんばんは じゆう：4ばんめの 三つの 旗 3ポイントを さきに）
await page.click('.pb-steps [data-go=grow]');
{
  const g0 = (await state()).gp;
  await page.click('.em-node[data-pack=s17]'); await page.waitForTimeout(300);
  const sh17 = (await page.locator('#sheet:not([hidden]) .sheet-body').innerText()).replace(/\s+/g, ' ');
  check('ノードの まど（まほよ）：名前・ねだん 6・「いま 0回・あと 3回」・まだ たたかえない ので「ステージ 7 が ひらくと たたかえる（いまは ポイントで ひらける）」', /まほよパック/.test(sh17) && /せいちょうポイント 6で ひらく/.test(sh17) && /いま 0回・あと 3回/.test(sh17) && /ステージ 7 が ひらくと たたかえる/.test(sh17) && new RegExp(`${g0} − 6 ＝ ${g0 - 6}`).test(sh17), sh17.slice(0, 200));
  await sheetClick('やめる');
  await page.click('.em-node[data-pack=s6]'); await page.waitForTimeout(300);
  const sh = (await page.locator('#sheet:not([hidden]) .sheet-body').innerText()).replace(/\s+/g, ' ');
  await sheetClick('ポイントで ひらく'); await page.waitForTimeout(300);
  const a1 = await state();
  await shot('10b_grow_pack');
  check('せいちょうの ノードから ポイントで ひらく（三つの 旗：3ポイント へる・ノードが「ひらいた」に・まえの ノードを とばしても よい・ほかは そのまま）', /たからの 山の ドラゴンを 3回 たおすと ひらく/.test(sh) && new RegExp(`${g0} − 3 ＝ ${g0 - 3}`).test(sh) && a1.gp === g0 - 3 && a1.packs.s6 === 1 && !a1.tree.pack && await page.locator('.em-node.on[data-pack=s6]').count() === 1 && /ひらいた/.test(await page.locator('.em-node[data-pack=s6]').innerText()) && await page.locator('.em-branch[data-branch=pack] .em-node.on').count() === 1 && (await page.textContent('#pb-gp')) === String(g0 - 3), `${g0} → ${a1.gp}`);
  await page.click('.em-node[data-pack=s6]'); await page.waitForTimeout(300);
  check('ひらいた ノードは もう とれない（まどが 出ない・ポイントは へらない）', await page.locator('#sheet:not([hidden]) .sheet-actions').count() === 0 && (await state()).gp === g0 - 3);
  await page.click('[data-back]'); await page.click('.pb-steps [data-go=shop]');
  check('ショップ：ひらいた 三つの 旗が 買える 行に なる（ほかの 12こは ロックの まま）', await page.locator('[data-buy=s6]').count() === 1 && await page.locator('[data-lock=s6]').count() === 0 && await page.locator('[data-lock]').count() === 12);
  await page.reload(); await page.click('[data-go=pb]'); await page.click('.pb-steps [data-go=shop]');
  check('よみこみなおしても ひらいた まま', await page.locator('[data-buy=s6]').count() === 1 && (await state()).gp === g0 - 3);
}
await page.click('[data-back]');
// もんだい：むずかしい（1もん 15P）
await page.click('.pb-steps [data-go=quiz]');
check('もんだい：むずかしさを えらぶ まどが 出る', /むずかしさ/.test(await sheetTitle()) && await page.locator('#sheet button:has-text("むずかしい")').count() === 1);
await sheetClick('むずかしい');
await page.click('[data-start]');
const hp = (await state()).pts;
const hardNote = await answer(true);
check(`もんだい：むずかしい もんだいは 1もん ${PB.quizTier[1]}P`, (await state()).pts === hp + PB.quizTier[1], `${hardNote}・${await page.textContent('.qz-cat-name').catch(() => '')}`);
await page.click('[data-quit]'); await sheetClick('やめる');
// とても むずかしい（文章題）
await edit('s.tree.quiz = 2;');
await page.click('.pb-steps [data-go=quiz]'); await sheetClick('とても むずかしい'); await page.click('[data-start]');
await page.waitForTimeout(300);
await shot('11_quiz_story');
check('もんだい：とても むずかしい は 文章題（こたえの たんい つき）', await page.locator('.qz-story').count() === 1 && /こたえ/.test(await page.locator('.qz-q').innerText()));
const vp = (await state()).pts;
for (const d of '99') await page.click(`.qz-pad [data-d="${d}"]`); // まちがい：ポイントは へらない
await page.click('.qz-pad [data-ok]'); await page.waitForTimeout(1400);
check('まちがえても ポイントは へらない', (await state()).pts === vp);
await page.click('[data-quit]'); await sheetClick('やめる');

// ---- まける：ステージ 1 の 2ばんめに なにも しないで まける → ホームへ。ポイントと カードは そのまま ----
await page.evaluate(async () => { const m = await import('./js/data/packbattle.js'); m.foesOf(0, 1)[1].kihon.life = 99; });
const keep = await state();
await page.click('.pb-steps [data-go=battle]'); await page.click('.pb-dot[data-stage="0"]');
await page.locator('[data-foe]').nth(1).click();
await page.waitForTimeout(600);
check('たたかいの 画面に 顔グラは 出ない', await page.locator('.battle').count() === 1 && await page.locator('img.pb-face').count() === 0);
await battle(true);
await shot('12_lose');
const title = await sheetTitle();
await sheetClick('ホームへ');
s = await state();
check('顔グラは ステージを えらぶ 画面 だけ（たたかいの あと・ホームには 出ない）', await page.locator('img.pb-face').count() === 0);
check('まけたら ホームへ。ポイント・カード・かった 回数は そのまま', /まけて|ひきわけ/.test(title) && await page.locator('.pb-steps').count() === 1 && s.pts === keep.pts && count(s) === count(keep) && s.wins === keep.wins && s.gp === keep.gp, `${title}・${stockLine(s)}`);

// ---- タイトルに もどると せっていの みために もどる。よみこみなおしても つづきから ----
await page.click('[data-back]');
check('タイトルに もどると せっていの みために もどる', (await look()) === theme0, await look());
await page.reload();
check('タイトルの タイルに ポイントと たおした てき', (await page.locator('[data-go=pb]').innerText()).includes(`${s.pts}P`));
await page.click('[data-go=pb]');
const again = await state();
check('よみこみなおしても つづきから', (await page.textContent('#pb-pts')) === String(s.pts) && again.wins === s.wins && count(again) === count(s) && again.stage === 1 && again.gp === s.gp && again.tree.cap === 1);
const other = await page.evaluate(() => [localStorage.getItem('mtg-adventure-v1'), JSON.parse(localStorage.getItem('mtg-collection') || 'null')]);
check('ぼうけん・こうちくの セーブは そのまま', other[0] === null && (!other[1] || (other[1].tickets === 0 && !Object.keys(other[1].cards).length)), JSON.stringify(other[1]));

// ---- まえの 形の セーブを うつす ----
const old = async (v) => { await page.evaluate((x) => localStorage.setItem('mtg-packbattle-v1', JSON.stringify(x)), v); await page.reload(); await page.click('[data-go=pb]'); return state(); };
// いちばん まえ（デッキが 1つ・きそデッキ なし）で 4たい たおして いた：ステージ 1 は クリア、ステージ 2 の 1たいめも クリア
let m = await old({ v: 1, pts: 30, cards: { U01: 2, U02: 2, R01: 3, C01: 1 }, deck: ['U01', 'U01', 'U02', 'U02', 'R01', 'R01', 'R01', 'C01'], wins: 4, seed: 7, quiz: { n: 9, ok: 8, sessions: 2 }, opened: 1, earned: 0, lost: 0 });
check('まえの セーブ（4たい たおした）：ステージ 2 が ひらいて いて、たおした あいては クリア・せいちょうポイントも もらう', m.open === 1 && m.pts === 30 && m.wins === 4 && m.stage === 1 && m.gp === 4 * PB.gpWin + PB.gpStage && Object.values(m.beat).filter((n) => n >= PB.need).length === 6 && m.decks.length === 2 && m.active === 'd1' && stockOk(m), `ステージ ${m.stage + 1}・せいちょう ${m.gp}・${Object.keys(m.beat).join(' ')}`);
await page.click('.pb-steps [data-go=battle]');
check('まえの セーブ：ステージ 2 の 画面に クリアが 1つ', await page.locator('.pb-dot:not(.lock)').count() === 2 && await page.locator('[data-foe].done').count() === 1);
// まだ 1たいも たおして いない：あいて いない。きそデッキで たたかう
m = await old({ v: 1, pts: 30, cards: { U01: 2, U02: 2, R01: 3, C01: 1 }, deck: ['U01', 'U01', 'U02', 'U02', 'R01', 'R01', 'R01', 'C01'], wins: 0, seed: 7, quiz: { n: 9, ok: 8, sessions: 2 }, opened: 1, earned: 0, lost: 0 });
check('まえの セーブ（まだ たおして いない）：あいて いない。きそデッキで たたかう（もとの デッキは のこる）', m.open !== 1 && m.active === 'd0' && m.decks.length === 2 && m.stage === 0 && m.gp === 0 && await page.locator('.pb-steps [data-go=shop]:disabled').count() === 1 && (await nextStep()) === 'battle');
// ひとつ まえ（デッキ 5こ・28たいを じゅんばんに）で 30たい たおして いた：ぜんぶ クリア・むげんの たたかい・デッキは とりあげない
const five = Array.from({ length: 5 }, (_, i) => ({ id: `d${i}`, name: i ? `デッキ ${i + 1}` : 'きそデッキ', cards: i ? [] : ['W10', 'W10', 'W02', 'W02', 'W03', 'W31', 'W101', 'G01', 'G01', 'G09', 'G11', 'G11', 'C18', 'C18'] }));
m = await old({ v: 2, pts: 500, cards: { W10: 2, W02: 2, W03: 1, W31: 1, W101: 1, G01: 2, G09: 1, G11: 2, C18: 2 }, decks: five, active: 'd0', wins: 30, seed: 7, quiz: { n: 9, ok: 8, sessions: 2 }, opened: 3, earned: 0, lost: 0, starter: 1, open: 1 });
check('まえの セーブ（30たい たおした）：ステージは ぜんぶ クリア・むげんの たたかいの つづきから', m.stage === 6 && m.endless === 2 && m.gp === 30 * PB.gpWin + 6 * PB.gpStage && m.wins === 30, `せいちょう ${m.gp}・むげん ${m.endless}`);
await page.click('.pb-steps [data-go=battle]');
check('まえの セーブ（ぜんぶ クリア）：あたらしい ステージ 7 が ひらいて えらばれて いる（かった 回数は 0・8人 えらべる）', (await page.locator('.pb-page b').innerText()).trim() === 'ステージ 7' && await page.locator('[data-foe]:not([disabled])').count() === 8 && await page.locator('[data-foe].done').count() === 0 && await page.locator('.pb-dot.lock').count() === 0 && await page.locator('.pb-dot').count() === 8);
await page.click('.pb-dot[data-stage="7"]');
check('むげんの たたかいに いどめる', (await page.locator('.pb-page b').innerText()).trim() === 'むげんの たたかい' && await page.locator('[data-foe=endless]:not([disabled])').count() === 1);
await page.click('[data-back]'); await page.click('.pb-steps [data-go=deck]');
check(`デッキが 5こ ある まえの セーブ：とりあげない。わく（${PB.deckBase}こ）が おいつくまで あたらしく つくれない だけ`, (await state()).decks.length === 5 && await page.locator('.cs-deck').count() === 5 && await page.locator('[data-new]:disabled').count() === 1);

// 2回ずつで ひらいた ころの セーブ（ステージ 1 は 4人を 2回ずつ・ステージ 2 が ひらいて いる）：とじない。かった 回数は そのまま
const starterCards = ['W10', 'W10', 'W02', 'W02', 'W03', 'W31', 'W101', 'G01', 'G01', 'G09', 'G11', 'G11', 'C18', 'C18'];
m = await old({ v: 3, pts: 80, cards: { W10: 2, W02: 2, W03: 1, W31: 1, W101: 1, G01: 2, G09: 1, G11: 2, C18: 2 }, decks: [{ id: 'd0', name: 'きそデッキ', cards: starterCards }], active: 'd0', wins: 9, seed: 7,
  quiz: { n: 9, ok: 8, sessions: 2 }, opened: 1, earned: 0, lost: 0, starter: 1, open: 1, beat: { 'kihon:kh1': 2, 'kihon:kh2': 2, 'kihon:pb1': 2, 'kihon:kh3': 2, 'th-e:0': 1 }, stage: 1, endless: 0, gp: 12, tree: { cap: 1 } });
check('2回ずつで ひらいた セーブ：ステージ 2 は ひらいた まま（とじない）。かった 回数・せいちょうは そのまま', m.stage === 1 && m.beat['kihon:kh1'] === 2 && !m.beat['kihon:pb2'] && m.beat['th-e:0'] === 1 && m.gp === 12 && m.tree.cap === 1 && m.wins === 9, JSON.stringify(m.beat));
await page.click('.pb-steps [data-go=battle]');
check('2回ずつで ひらいた セーブ：ステージ 2 の あいてを えらべる', (await page.locator('.pb-page b').innerText()).trim() === 'ステージ 2' && await page.locator('[data-foe]:not([disabled])').count() === 5 && await page.locator('.pb-dot:not(.lock)').count() === 2);
await page.click('.pb-dot[data-stage="0"]');
check('2回ずつで ひらいた セーブ：ステージ 1 は クリアの まま、あたらしい なかま（メエ）とも たたかえる', /クリア！/.test(await page.locator('.st-ch h3').first().innerText()) && await page.locator('[data-foe]:not([disabled])').count() === 5 && /メエ/.test(await page.locator('.st-ch').innerText()));
// ひらいた しるし（stage）が ない ときも、2回ずつの きまりで ひらいて いた ぶんは ひらく
m = await old({ v: 3, pts: 80, cards: { W10: 2, W02: 2, W03: 1, W31: 1, W101: 1, G01: 2, G09: 1, G11: 2, C18: 2 }, decks: [{ id: 'd0', name: 'きそデッキ', cards: starterCards }], active: 'd0', wins: 10, seed: 7,
  quiz: { n: 9, ok: 8, sessions: 2 }, opened: 1, earned: 0, lost: 0, starter: 1, open: 1, beat: { 'kihon:kh1': 2, 'kihon:pb2': 2, 'kihon:kh2': 2, 'kihon:pb1': 2, 'kihon:kh3': 2 }, endless: 0, gp: 10, tree: {} });
check('2回ずつ たおして いた ステージは、しるしが なくても ひらく', m.stage === 1);

// ---- ステージ 2〜6 の キャラクター：とうの しくみは そのまま、デッキに きめわざが まざる。ボスが いちばん てごわい ちょうせい ----
const sigCheck = await page.evaluate(async () => {
  const m = await import('./js/data/packbattle.js'), g = await import('./js/engine/game.js'), { AI } = await import('./js/engine/ai.js'), { fillDeck } = await import('./js/data/kihon.js'), { BY_ID } = await import('./js/data/cards.js');
  const deck = fillDeck(m.PB_STARTER.cards), bad = [], tower = new Set(), guild = new Set();
  for (let seed = 1; seed <= 12; seed++) for (let si = 1; si < m.PB_MAIN; si++) for (const f of m.foesOf(si, seed)) { // ステージ 2〜6（特別ステージ 7 は tools/mytest.mjs）
    if ((f.buff === 1) !== (f.boss && si >= 3)) bad.push(`buff ${f.key}`);
    if (f.ghost) {
      // ギルドの リーダー：ほんものの カードの デッキ（20まい）を 手札と マナで つかう・きまりが かちかたに 出る・ステージ 5 は カードが ふえる
      guild.add(f.floorId);
      const G = m.PB_GUILD[f.floorId], a = g.newGame({ deck, floor: m.guildFloor(f), diff: f.diff, seed: 5, ai: AI });
      const cards = [...a.E.lib, ...a.E.hand].map((c) => c.def), real = cards.filter((d) => !d.basic), want = G.ids.length + (f.diff === 'hard' ? G.hard.length : 0);
      if (a.floor.id !== 'pvp' || cards.length !== 20 || a.E.hand.length !== 5 || real.length !== want || !real.every((d) => BY_ID[d.id] === d) || a.E.life !== G.life[f.diff === 'hard' ? 1 : 0] || !a.floor.goal().includes(G.rule)) bad.push(`${f.key}:${f.floorId}`);
      continue;
    }
    // とうの しくみで たたかう あいて：しくみの こま・じゅもんは そのまま。きめわざと なかまが 2まいずつ（ボスは 3まいずつ）
    tower.add(f.floorId);
    const mk = (plain) => g.newGame({ deck, floor: m.towerFloor(f, { plain }), diff: f.diff, seed: 5, ai: AI });
    const a = mk(false), b = mk(true), want = (f.boss ? m.SIG_COPIES.boss : m.SIG_COPIES.foe) + (f.plus || 0), Q = m.PB_PAL[f.floorId];
    const n = (x, k) => x.E.lib.filter((c) => c.def[k]).length;
    const core = (x) => [...x.E.lib.map((c) => c.def), ...x.E.bf.map((p) => p.def)].filter((d) => !d.sig && !d.pal && !(d.types.includes('creature') && d.attacks === true && Object.keys(d).length <= 9)).map((d) => d.name).sort().join('|');
    if (n(a, 'sig') !== want || n(a, 'pal') !== want || a.E.lib.length !== b.E.lib.length + want + (Q.swap ? 0 : want) || core(a) !== core(b) || a.floor.id !== b.floor.id) bad.push(`${f.key}:${f.floorId}`);
  }
  return { bad, tower: tower.size, guild: guild.size };
});
check('ステージ 2〜6：ギルドの リーダー 8人は ほんものの カードの デッキ ＋ ギルドの きまり。のこり 18人（とうの 13人 ＋ ステージ 6 の 5人）は しくみの まま きめわざと なかまが まざる', !sigCheck.bad.length && sigCheck.guild === 8 && sigCheck.tower === 18, `ギルド ${sigCheck.guild}・とう ${sigCheck.tower} ${[...new Set(sigCheck.bad)].slice(0, 5).join(' ')}`);
// ギルドの きまりが うごく：ニヴ＝ミゼット（じゅもんで 1点）・トロスターニ（なえぎ）を AI どうしで 30回ずつ
const ruleCheck = await page.evaluate(async () => {
  const m = await import('./js/data/packbattle.js'), run = await import('./js/engine/run.js'), { fillDeck } = await import('./js/data/kihon.js');
  const deck = fillDeck(m.PB_STARTER.cards), t = m.PB_STAGES[3], out = {};
  for (const id of ['izzet', 'selesnya', 'golgari', 'boros']) {
    let hit = 0, over = 0;
    for (let i = 0; i < 30; i++) {
      const s = await run.fight(deck, null, { floor: m.guildFloor(m.towerFoe({ si: 3, k: 0, diff: t.diff, boss: false }, t, id)), diff: t.diff, seed: 11 + i, log: true });
      if (s.over) over++;
      if (s.logs.some((l) => /ニヴ＝ミゼット：じゅもんで|トロスターニ：なえぎが ふえた|ジャラド：ライフ ＋|大隊/.test(l))) hit++;
    }
    out[id] = [hit, over];
  }
  return out;
});
check('ギルドの きまりが たたかいの 中で うごく（30回ずつ・ぜんぶ さいごまで）', Object.values(ruleCheck).every(([hit, over]) => hit > 0 && over === 30), JSON.stringify(ruleCheck));
// ボルボルグミ（ステージ 5 の 4ばんめ）が 出る セーブ：てごわいので ライフ 26から
const gSeed = await page.evaluate(async () => { const m = await import('./js/data/packbattle.js'); for (let x = 1; x < 400; x++) if (m.foesOf(4, x)[3].floorId === 'gruul') return x; return 0; });
m = await old({ v: 4, pts: 80, cards: { W10: 2, W02: 2, W03: 1, W31: 1, W101: 1, G01: 2, G09: 1, G11: 2, C18: 2 }, decks: [{ id: 'd0', name: 'きそデッキ', cards: starterCards }], active: 'd0', wins: 70, seed: gSeed,
  quiz: { n: 9, ok: 8, sessions: 2 }, opened: 1, earned: 0, lost: 0, starter: 1, open: 1, beat: {}, stage: 4, endless: 0, gp: 0, tree: {} });
await page.click('.pb-steps [data-go=battle]');
await shot('20_arena_stage5');
const rows5 = (await page.locator('.st-ch ol').innerText()).replace(/\s+/g, ' ');
check('えらぶ 画面に きめわざ・ボスの 本気・てごわい あいての ライフが 出る', (await page.locator('.pb-page b').innerText()).trim() === 'ステージ 5' && await page.locator('.pb-char .pb-sig').count() === 5 && /きめわざ「じならし」×2/.test(rows5) && /なかま「あれ地の イノシシ」×2/.test(rows5) && /きみの ライフ ＋6/.test(rows5) && /きめわざ「ジェイスの よみ」×3/.test(rows5) && /じぶんの デッキ（カード \d+まい ＋ きほんカード）で たたかう/.test(rows5) && /きまり：/.test(rows5) && /＋1\/＋1/.test(rows5), rows5.slice(0, 80));
await page.locator('[data-foe]').nth(3).click();
await page.waitForTimeout(500);
const goalText = (await page.locator('#sheet .sheet-body').innerText()).replace(/\s+/g, ' ');
await sheetClick('はじめる');
await page.locator('.battle').waitFor();
check('ボルボルグミ：もとの かちかた（しくみ）の まま、きみの ライフは 26から', /ボルボルグミを たおす/.test(goalText) && /ライフは 26から/.test(goalText) && /きめわざ「じならし」/.test(goalText) && (await page.locator('.me-bar .life b, .life b').first().innerText()).trim() === '26', goalText.slice(0, 70));
await page.waitForTimeout(1500);
await page.click('[data-act=menu]'); await sheetClick('ホームへ もどる');
// ギルドの リーダーとの たたかい：かちかたの まどに きまりが 出て、あいては 手札を もって はじまる
await page.click('.pb-steps [data-go=battle]');
await page.locator('[data-foe]').first().click();
await page.waitForTimeout(500);
const gGoal = (await page.locator('#sheet .sheet-body').innerText()).replace(/\s+/g, ' ');
await sheetClick('はじめる');
await page.locator('.battle').waitFor();
const gTop = (await page.locator('.battle').innerText()).replace(/\s+/g, ' ');
check('ギルドの リーダー：かちかたに ライフと きまり・あいての 手札（てふだ 5）と ライフが 出る', /の ライフを 0に する/.test(gGoal) && /てふだ 5/.test(gTop) && /あいての ライフ/.test(gTop), gGoal.slice(0, 90));
await page.waitForTimeout(1500);
await page.click('[data-act=menu]'); await sheetClick('ホームへ もどる');

// ---- ステージの 顔ぶれ（2026-11-21）：テーロスがわは きまった 5人ずつ・ステージ 6 は あたらしい 5人・ラヴニカは まえの まま ----
const lineup = await page.evaluate(async () => {
  const m = await import('./js/data/packbattle.js'), { RAV_SLOTS } = await import('./js/data/ravnica.js'), { seeded } = await import('./js/engine/rng.js');
  const ids = (si, seed) => m.foesOf(si, seed).map((f) => f.floorId).join(), bad = [];
  for (let seed = 1; seed <= 40; seed++) {
    if (ids(1, seed) !== 'hydra,clock,horde,factory,dragon' || ids(2, seed) !== 'slime,twins,xenagos,gorgon,erebos' || ids(5, seed) !== 'harisen,kameron,konkon,rirara,owaron') bad.push(`th ${seed}`);
    for (const si of [3, 4]) if (ids(si, seed) !== RAV_SLOTS.map((x, k) => x[Math.floor(seeded((seed >>> 0) + (si * 10 + k) * 7919)() * x.length)]).join()) bad.push(`rv ${seed}`);
  }
  const boss = [1, 2, 3, 4, 5].map((si) => m.foesOf(si, 1).filter((f) => f.boss).map((f) => f.floorId).join());
  const s2 = m.foesOf(1, 1).map((f) => `${f.diff}${f.plus}`).join();
  return { bad, boss: boss.join('/'), s2, keys: [1, 2, 5].map((si) => m.foesOf(si, 1).map((f) => f.key).join()).join(' '), loop: Array.from({ length: 10 }, (_, n) => m.endlessAt(n, 1).floorId).slice(5).join() };
});
check('顔ぶれ：ステージ 2・3・6 は きまった 5人（エレボスは ステージ 3 だけ）。ラヴニカの えらばれかたは まえの まま。ステージ 2 の ボスは ドラゴン（さいご）', !lineup.bad.length && lineup.boss === 'dragon/erebos/jace/jace/owaron' && lineup.keys === 'th-e:0,th-e:1,th-e:2,th-e:3,th-e:4 th-n:0,th-n:1,th-n:2,th-n:3,th-n:4 th-h:0,th-h:1,th-h:2,th-h:3,th-h:4', `${lineup.boss} ${lineup.bad.slice(0, 3)}`);
check('ステージ 2 の とけいとうと ドラゴン だけ 少し てごわい（1つ 上の むずかしさ。とけいとうは きめわざと なかまが 多い）', lineup.s2 === 'easy0,normal2,easy0,easy0,normal0', lineup.s2);
// ドラゴンが ボスに なっても むずかしさは そのまま：きめわざ 3・なかま 3（まえは 2 ＋ 1）・ふつう・＋1/＋1 なし。もらえる ものは ほかの ボスと おなじ
const dragonBoss = await page.evaluate(async () => {
  const m = await import('./js/data/packbattle.js'), g = await import('./js/engine/game.js'), { AI } = await import('./js/engine/ai.js'), { fillDeck } = await import('./js/data/kihon.js');
  const f = m.foesOf(1, 1)[4], s = g.newGame({ deck: fillDeck(m.PB_STARTER.cards), floor: m.towerFloor(f), diff: f.diff, seed: 5, ai: AI });
  const n = (k) => s.E.lib.filter((c) => c.def[k]).length, P = (await import('./js/data/antepools.js')).ANTE_POOLS;
  const r = (() => { let x = 7; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
  const got = new Set(Array.from({ length: 400 }, () => m.antePick(f, r).id));
  return { id: f.floorId, boss: f.boss, key: f.key, sig: n('sig'), pal: n('pal'), diff: f.diff, buff: f.buff, life: f.lifeBonus, gain: m.battleGain(f).base, gain0: m.battleGain(m.foesOf(1, 1)[0]).base, gainB: m.battleGain(m.foesOf(2, 1)[4]).base, inPool: [...got].every((id) => P.dragon.includes(id)), kinds: got.size, legend: P.dragon[17] };
});
check(`ステージ 2 の ボスは ドラゴン：かつと ボスの ポイント（＋${PB.boss}P）・アンティは ドラゴンの 報酬プール（18しゅるい・レジェンドは 金づかいの ドラゴン）。むずかしさは そのまま（きめわざ 3・なかま 3・ふつう・＋1/＋1 なし）`, dragonBoss.id === 'dragon' && dragonBoss.boss && dragonBoss.key === 'th-e:4' && dragonBoss.sig === 3 && dragonBoss.pal === 3 && dragonBoss.diff === 'normal' && dragonBoss.buff === 0 && !dragonBoss.life && dragonBoss.gain === dragonBoss.gainB && dragonBoss.gain > dragonBoss.gain0 && dragonBoss.inPool && dragonBoss.kinds === 18 && dragonBoss.legend === 'R37', JSON.stringify(dragonBoss));
check('むげんの たたかいは ラヴニカ（むずかしい）→ ステージ 6 の 5人の じゅん', lineup.loop === 'harisen,kameron,konkon,rirara,owaron', lineup.loop);
// あたらしい 5人の しくみ（AI どうし 25回ずつ）：しくみが うごく・すがたが かわる・ぜんぶ さいごまで
const newCheck = await page.evaluate(async () => {
  const m = await import('./js/data/packbattle.js'), run = await import('./js/engine/run.js'), g = await import('./js/engine/game.js'), { AI } = await import('./js/engine/ai.js'), { fillDeck } = await import('./js/data/kihon.js');
  const deck = fillDeck(m.PB_STARTER.cards), t = m.PB_STAGES[5], out = {};
  const RE = { harisen: /とげ：.*に 1点 かえす/, kameron: /こうら（[34]）：/, konkon: /コンコンの ねらいうち：/, rirara: /リララの うた：.*ねむった/, owaron: /オワロン：こりゅうが ふえた/ };
  m.foesOf(5, 1).forEach((f) => { out[f.floorId] = { hit: 0, form: 0, form3: 0, over: 0, sig: 0, low: 0, n: 25 }; });
  for (const f of m.foesOf(5, 1)) for (let i = 0; i < 25; i++) {
    const s = await run.fight(deck, null, { floor: m.towerFloor(f), diff: 'easy', buff: 0, life: 60, seed: 31 + i, log: true }), o = out[f.floorId];
    if (s.over) o.over++;
    if (s.logs.some((l) => RE[f.floorId].test(l))) o.hit++;
    if (s.logs.some((l) => /すがたが かわった（2だんかいめ）/.test(l))) o.form++;
    if (s.logs.some((l) => /すがたが かわった（3だんかいめ）/.test(l))) o.form3++;
    if (s.E.said?.sig1 || s.E.said?.sig2 || s.E.said?.sig3) o.sig++;
    if (s.E.said?.low) o.low++;
  }
  // こうらと とげを じかに たしかめる：こうら 3 の カメロンに 5点 → 3点（半分・きりあげ）、3点 → 3点、1点 → 1点。ハリセンに クリーチャーで 2点 → その クリーチャーに 1点
  const mk = (id) => { const f = m.foesOf(5, 1).find((x) => x.floorId === id), s = g.newGame({ deck, floor: m.towerFloor(f), diff: 'hard', seed: 3, ai: AI }); return s; };
  const k = mk('kameron'), k0 = k.E.life; k.floor.face(k, 5, g.api, null); const d5 = k0 - k.E.life; k.floor.face(k, 3, g.api, null); const d3 = k0 - d5 - k.E.life; k.floor.face(k, 1, g.api, null); const d1 = k0 - d5 - d3 - k.E.life;
  const h = mk('harisen'); const me = g.enter(h, 'P', { name: 'テスト', types: ['creature'], pow: 2, tou: 3, kw: [], color: 'W', cost: 1 }); const h0 = h.E.life; h.floor.face(h, 2, g.api, me);
  // 2つめの すがた：ライフが 半分で のこりの きめわざが あたらしい きめわざに かわる
  const c = mk('konkon'); c.floor.face(c, Math.ceil(c.E.life / 2), g.api, null);
  return { out, shell: [d5, d3, d1].join(), thorn: `${h0 - h.E.life}/${me.dmg}`, form: `${c.phase}:${[...new Set(c.E.lib.filter((x) => x.def.sig).map((x) => x.def.name))].join()}:${c.floor.intent(c, g.api).join('／')}`, said: !!c.E.said?.form2 };
});
check('あたらしい 5人：しくみ（とげ・こうら・ねらいうち・うた・こりゅう）が たたかいの 中で うごき、ぜんぶ さいごまで', Object.values(newCheck.out).every((o) => o.hit >= 20 && o.over === o.n), JSON.stringify(newCheck.out));
check('あたらしい 5人：ライフ 半分で 2つめの すがた（オワロンは 3だんかい）。きめわざの セリフと ピンチの セリフも 出る', Object.entries(newCheck.out).every(([id, o]) => o.form >= 5 && o.sig >= 5 && o.low >= 3 && (id !== 'owaron' || o.form3 >= 3)), JSON.stringify(newCheck.out));
check('ぴったりガード：こうら 3 に 5点 → 3点・3点 → 3点・1点 → 1点。とげ：2点 あたえた クリーチャーが 1点 うける', newCheck.shell === '3,3,1' && newCheck.thorn === '2/1', `${newCheck.shell} ${newCheck.thorn}`);
check('2つめの すがた：きめわざが かわり（れんしゃ）、こうげきの くせも かわる（ぜんいんで こうげき）', /^2:れんしゃ:.*ぜんいんで こうげき/.test(newCheck.form) && newCheck.said, newCheck.form);
// テーロスの 10人の セリフ（AI どうし 15回ずつ）：とうじょう・きめわざ・ピンチ・まけた とき
const lineCheck = await page.evaluate(async () => {
  const m = await import('./js/data/packbattle.js'), { PB_LINES } = await import('./js/data/pbfoes.js'), run = await import('./js/engine/run.js'), { fillDeck } = await import('./js/data/kihon.js');
  const deck = fillDeck(m.PB_STARTER.cards), out = {};
  for (const si of [1, 2]) for (const f of m.foesOf(si, 1)) {
    const o = out[f.floorId] = { start: 0, sig: 0, low: 0, win: 0 }, L = PB_LINES[f.floorId];
    for (let i = 0; i < 15; i++) {
      const fl = m.towerFloor(f), s = await run.fight(deck, null, { floor: fl, diff: 'easy', life: 60, seed: 51 + i, log: true });
      if (fl.speaker && fl.goal(s).includes(L.start)) o.start++;
      if (s.logs.some((l) => l.includes(`「${L.sig}」`))) o.sig++;
      if (s.logs.some((l) => l.includes(`「${L.low}」`))) o.low++;
      if (s.over === 'win' && fl.lines.win === L.win) o.win++;
    }
  }
  return out;
});
check('テーロスの 10人：4つの セリフ（とうじょう・きめわざ・ピンチ・まけた とき）が たたかいの 中で 出る', Object.keys(lineCheck).length === 10 && Object.values(lineCheck).every((o) => o.start === 15 && o.sig > 0 && o.low > 0 && o.win > 0), JSON.stringify(lineCheck));

// ---- セーブの うつしかえ（v4 → v5）：まえの 顔ぶれで クリアした ステージは、あたらしい 顔ぶれでも クリア ----
const baseSave = { v: 4, pts: 345, cards: { W10: 2, W02: 2, W03: 1, W31: 1, W101: 1, G01: 2, G09: 1, G11: 2, C18: 2, R01: 3 }, decks: [{ id: 'd0', name: 'きそデッキ', cards: starterCards }], active: 'd0', wins: 40, seed: 7,
  quiz: { n: 9, ok: 8, sessions: 2 }, opened: 4, earned: 0, lost: 0, starter: 1, open: 1, endless: 0, gp: 9, tree: { cap: 2, pack: 1 } };
const kihon3 = { 'kihon:kh1': 3, 'kihon:pb2': 3, 'kihon:kh2': 3, 'kihon:pb1': 3, 'kihon:kh3': 3 };
// 2回ずつの ころに ステージ 2 を クリア（2回ずつ）して、ステージ 3 の とちゅう
m = await old({ ...baseSave, beat: { ...kihon3, 'th-e:0': 2, 'th-e:1': 2, 'th-e:2': 4, 'th-e:3': 2, 'th-e:4': 2, 'th-n:0': 3, 'th-n:1': 1 }, stage: 2 });
check('うつしかえ：クリアして いた ステージ 2 は ぜんいん クリア（3回に そろえる・多い ぶんは そのまま）。ステージ 3 の とちゅうの 回数・ポイント・カード・せいちょうは そのまま',
  m.v === 8 && m.stage === 2 && [0, 1, 3, 4].every((k) => m.beat[`th-e:${k}`] === 3) && m.beat['th-e:2'] === 4 && m.beat['th-n:0'] === 3 && m.beat['th-n:1'] === 1 && !m.beat['th-n:2'] && m.pts === 345 && m.gp === 9 && m.tree.cap === 2 && m.tree.pack === undefined && m.packs.s6 === 1 && !m.packs.s7 && m.cards.R01 === 3 && m.wins === 40 && m.beat['kihon:kh1'] === 3, JSON.stringify(m.beat));
await page.click('.pb-steps [data-go=battle]');
check('うつしかえの あと：ステージ 3（スライムから）が えらばれて いて、とちゅうの 回数が 出る', (await page.locator('.pb-page b').innerText()).trim() === 'ステージ 3' && /スライム/.test(await page.locator('[data-foe]').first().innerText()) && /クリア/.test(await page.locator('[data-foe]').first().innerText()) && /あと 2回/.test(await page.locator('[data-foe]').nth(1).innerText()));
await page.click('.pb-dot[data-stage="1"]');
const rows2 = (await page.locator('.st-ch ol').innerText()).replace(/\s+/g, ' ');
check('ステージ 2：きまった 5人（ハイドラ・とけいとう・たいぐん・工場・ボスの ドラゴン）が ぜんいん クリア。ボスの しるしは ドラゴン だけ。とけいとうは きめわざ ×4', await page.locator('[data-foe].done').count() === 5 && /ハイドラ.*からくり とけいとう.*ミノタウルスの たいぐん.*ゴーレム工場.*たからの 山の ドラゴン\s*ボス/.test(rows2) && await page.locator('.pb-boss').count() === 1 && /きめわざ「はりの いたずら」×4/.test(rows2) && /きめわざ「たからを まもる ほのお」×3/.test(rows2), rows2.slice(0, 60));
// テーロスの あいての セリフが たたかいの 画面に 出る（ハイドラ）
await page.locator('[data-foe]').first().click(); await page.waitForTimeout(500);
const hGoal = (await page.locator('#sheet .sheet-body').innerText()).replace(/\s+/g, ' ');
await sheetClick('はじめる'); await page.locator('.battle').waitFor();
await shot('21_battle_say');
check('たたかいの 画面に セリフの ふきだし（ハイドラ「あたまを たおしても…」）。かちかたの まどにも 出る', /ハイドラ「あたまを たおしても/.test(hGoal) && /あたまを たおしても、また はえて くるぞ/.test(await page.locator('.battle .say').innerText()), hGoal.slice(0, 50));
await page.waitForTimeout(800);
await page.click('[data-act=menu]'); await sheetClick('ホームへ もどる');
// ぜんぶ クリアして いた セーブ（まえの ステージ 6 は ハイドラたち）：ぜんぶ クリアの まま・むげんの たたかいが あたらしい ステージ 6 で うごく
const all3 = Object.fromEntries(['th-e', 'th-n', 'rv-n', 'rv-h', 'th-h'].flatMap((id) => [0, 1, 2, 3, 4].map((k) => [`${id}:${k}`, 3])));
m = await old({ ...baseSave, beat: { ...kihon3, ...all3 }, stage: 6, endless: 5, wins: 95 });
check('うつしかえ：ぜんぶ クリアして いた セーブは ぜんぶ クリアの まま（むげんの たたかいの つづき）', m.v === 8 && m.stage === 6 && m.endless === 5 && Object.entries(all3).every(([k, n]) => m.beat[k] === n) && m.pts === 345 && m.gp === 9);
await page.click('.pb-steps [data-go=battle]');
await page.click('.pb-dot[data-stage="7"]');
check('むげんの たたかい：あたらしい ステージ 6 の あいて（ハリセン）が 出る', (await page.locator('.pb-page b').innerText()).trim() === 'むげんの たたかい' && /ハリセン/.test(await page.locator('[data-foe=endless]').innerText()), (await page.locator('[data-foe=endless]').innerText()).replace(/\s+/g, ' ').slice(0, 60));
await page.click('.pb-dot[data-stage="5"]');
check('まえの ステージ 6 を クリアして いた セーブ：あたらしい 5人も ぜんいん クリア・なんどでも たたかえる', await page.locator('[data-foe].done:not([disabled])').count() === 5 && /ハリセン/.test(await page.locator('[data-foe]').first().innerText()));
await page.click(`.pb-dot[data-stage="7"]`);
await page.locator('[data-foe=endless]').click(); await page.waitForTimeout(500);
const eGoal = (await page.locator('#sheet .sheet-body').innerText()).replace(/\s+/g, ' ');
await sheetClick('はじめる'); await page.locator('.battle').waitFor();
await shot('22_battle_harisen');
const eTop = (await page.locator('.battle').innerText()).replace(/\s+/g, ' ');
check('むげんの たたかいで ハリセンと たたかえる（かちかた・セリフ・とげの きまり・ライフが 出る）', /とげとげ ハリセン「さわると いたいぞ/.test(eGoal) && /とげ/.test(eGoal) && /さわると いたいぞ/.test(await page.locator('.battle .say').innerText()) && /ハリセンの ライフ/.test(eTop), eGoal.slice(0, 70));
await page.waitForTimeout(800);
await page.click('[data-act=menu]'); await sheetClick('ホームへ もどる');
// 2回ずつで ひらいた ステージ（しるし だけ・回数は 2回）も、クリアして いた テーロスがわは 3回に そろう。ステージ 1 と ラヴニカの 回数は さわらない
m = await old({ ...baseSave, v: 3, beat: { 'kihon:kh1': 2, 'kihon:kh2': 2, 'kihon:pb1': 2, 'kihon:kh3': 2, ...Object.fromEntries(['th-e', 'th-n', 'rv-n'].flatMap((id) => [0, 1, 2, 3, 4].map((k) => [`${id}:${k}`, 2]))) }, stage: 4 });
check('うつしかえ：2回ずつで クリアして いた テーロスの ステージは 3回に。ステージ 1・ラヴニカの 回数は そのまま（ひらいた ステージは とじない）', m.stage === 4 && m.beat['th-e:1'] === 3 && m.beat['th-n:4'] === 3 && m.beat['rv-n:0'] === 2 && m.beat['kihon:kh1'] === 2 && !m.beat['kihon:pb2'], JSON.stringify(m.beat));

// v5 の セーブ（ドラゴンが 4ばんめ・工場が 5ばんめ だった）：ならびが かわっても、かった 回数は あいてに ついて いく
m = await old({ ...baseSave, v: 5, beat: { ...kihon3, 'th-e:0': 3, 'th-e:1': 2, 'th-e:3': 3, 'th-e:4': 1 }, stage: 1 });
await page.click('.pb-steps [data-go=battle]');
check('うつしかえ（v5 → いま）：ドラゴンの 3回・工場の 1回が あたらしい ばしょに うつる。ほかは そのまま', m.v === 8 && m.stage === 1 && m.beat['th-e:3'] === 1 && m.beat['th-e:4'] === 3 && m.beat['th-e:0'] === 3 && m.beat['th-e:1'] === 2 && m.pts === 345 && m.gp === 9 && /ゴーレム工場/.test(await page.locator('[data-foe]').nth(3).innerText()) && /あと 2回/.test(await page.locator('[data-foe]').nth(3).innerText()) && /ドラゴン/.test(await page.locator('[data-foe]').nth(4).innerText()) && /クリア/.test(await page.locator('[data-foe]').nth(4).innerText()), JSON.stringify(m.beat));
await page.click('[data-back]');

// ---- ステージ 7 が 6人 → 8人（v6 → v7）：かった 回数が あいてに ついて いく。クリアして いた セーブは クリアの まま ----
m = await old({ ...baseSave, v: 6, beat: { ...kihon3, ...all3, 'ex:0': 3, 'ex:1': 1, 'ex:2': 2, 'ex:3': 3, 'ex:4': 1, 'ex:5': 2 }, stage: 6, endless: 5, wins: 107 });
await page.click('.pb-steps [data-go=battle]'); await page.click('.pb-dot[data-stage="6"]');
{
  const rows = await page.locator('[data-foe]').evaluateAll((xs) => xs.map((x) => x.innerText.replace(/\s+/g, ' ')));
  check('うつしかえ（v6 → v7）：橙子 3・カルデア 1・星めぐり 2 → 星 2・ホロウ 3 → アキラ 3・青子 1・有珠 2。穹と リンは 0 から。ほかは そのまま',
    m.v === 8 && m.stage === 6 && m.endless === 5 && m.beat['ex:0'] === 3 && m.beat['ex:1'] === 1 && m.beat['ex:2'] === 2 && !m.beat['ex:3'] && m.beat['ex:4'] === 3 && !m.beat['ex:5'] && m.beat['ex:6'] === 1 && m.beat['ex:7'] === 2 && Object.entries(all3).every(([k, n]) => m.beat[k] === n) && m.pts === 345 && m.gp === 9
    && rows.length === 8 && /星/.test(rows[2]) && /あと 1回/.test(rows[2]) && /穹/.test(rows[3]) && /あと 3回/.test(rows[3]) && /アキラ/.test(rows[4]) && !/あと \d回/.test(rows[4]) && /リン/.test(rows[5]) && /あと 3回/.test(rows[5]) && /有珠/.test(rows[7]) && /あと 1回/.test(rows[7]), JSON.stringify(m.beat).slice(-120) + rows.map((r) => r.slice(0, 30)).join('｜'));
}
await page.click('[data-back]');
m = await old({ ...baseSave, v: 6, beat: { ...kihon3, ...all3, 'ex:0': 3, 'ex:1': 3, 'ex:2': 4, 'ex:3': 3, 'ex:4': 3, 'ex:5': 5 }, stage: 7, endless: 5, wins: 120 });
await page.click('.pb-steps [data-go=battle]');
{
  const dots = await page.evaluate(() => ({ n: document.querySelectorAll('.pb-dot').length, lock: document.querySelectorAll('.pb-dot.lock').length }));
  await page.click('.pb-dot[data-stage="6"]');
  const rows = await page.locator('[data-foe]').evaluateAll((xs) => xs.map((x) => ({ t: x.innerText.replace(/\s+/g, ' '), dis: x.disabled })));
  await shot('31b_stage7_migrated');
  check('うつしかえ（v6 → v7・ステージ 7 を クリアずみ）：クリアの まま（stage 7）・ロック なし・8人とも えらべる。穹と リンは 0 から、有珠は 5回の まま',
    m.v === 8 && m.stage === 7 && m.endless === 5 && !m.beat['ex:3'] && !m.beat['ex:5'] && m.beat['ex:2'] === 4 && m.beat['ex:4'] === 3 && m.beat['ex:7'] === 5 && m.gp === 9 && dots.lock === 0 && rows.length === 8 && rows.every((r) => !r.dis), JSON.stringify({ beat: m.beat['ex:7'], stage: m.stage, dots }));
}
await page.click('[data-back]');

// ---- 特別ステージ 7：たたかえる（橙子。セリフ・きまり）・かつと ボスの ポイントと その 番外編の アンティ ----
m = await old({ ...baseSave, v: 6, beat: { ...kihon3, ...all3 }, stage: 6, endless: 5, wins: 95 });
check('セーブ（ステージ 1〜6 クリア）：こわれない。ステージ 7 は ひらいて いて、かった 回数は 0。むげんの すすみも そのまま', m.stage === 6 && m.endless === 5 && !Object.keys(m.beat).some((k) => k.startsWith('ex:')) && Object.entries(all3).every(([k, n]) => m.beat[k] === n) && m.pts === 345 && m.gp === 9);
await page.click('.pb-steps [data-go=battle]');
await shot('31_arena_stage7_open');
const exRows = (await page.locator('.st-ch ol').innerText()).replace(/\s+/g, ' ');
check('ステージ 7 の 行：デッキで たたかう（カード 20まい）・きまり・ボスの しるし', /じぶんの デッキ（カード 20まい）で たたかう/.test(exRows) && /きまり：/.test(exRows) && await page.locator('.pb-boss').count() === 1 && /＋100P/.test(exRows.replace(/\s/g, '')));
await page.locator('[data-foe]').first().click(); await page.waitForTimeout(500);
const exGoal = (await page.locator('#sheet .sheet-body').innerText()).replace(/\s+/g, ' ');
await sheetClick('はじめる'); await page.locator('.battle').waitFor();
const exTop = (await page.locator('.battle').innerText()).replace(/\s+/g, ' ');
await shot('32_battle_touko');
check('ステージ 7 の 橙子と たたかえる：かちかたに セリフと きまり、画面に セリフの ふきだし・あいての 手札と ライフ', /あそんで いくかい/.test(exGoal) && /の ライフを 0に する/.test(exGoal) && /あそんで いくかい/.test(await page.locator('.battle .say').innerText()) && /てふだ 5/.test(exTop) && /あいての ライフ 28/.test(exTop), exGoal.slice(0, 80));
await page.waitForTimeout(800);
await page.click('[data-act=menu]'); await sheetClick('ホームへ もどる');
// ボスの 有珠に かつ（あいてを よわく して）：ボスの ポイント・アンティは まほよの カード・かった 回数が 1
await page.evaluate(async () => { const m = await import('./js/data/packbattle.js'); m.PB_EX.ex_alice.life = 1; m.PB_EX.ex_alice.ids.length = 0; });
let exWin = null;
const exB0 = await state();
for (let t = 0; t < 6 && (await state()).wins === exB0.wins; t++) {
  if (t) await sheetClick('ホームへ');
  await page.click('.pb-steps [data-go=battle]'); await page.click('.pb-dot[data-stage="6"]');
  await page.locator('[data-foe]').nth(7).click(); await page.waitForTimeout(500);
  await battle(false);
}
if ((await state()).wins > exB0.wins) {
  const seen = await afterWin(), a1 = await state();
  exWin = { won: seen.find((w) => /かった！/.test(w.title))?.text || '', ante: seen.find((w) => /アンティ/.test(w.title))?.text || '', pts: a1.pts - exB0.pts, beat: a1.beat['ex:7'], newIds: Object.keys(a1.cards).filter((id) => (a1.cards[id] || 0) > (exB0.cards[id] || 0)) };
}
check(`ステージ 7 の ボス（有珠）に かつ：ボスの ポイント（＋${PB.boss}P いじょう）・かった 回数 1・アンティは 有珠の 報酬プール（「魔法使いの夜」の カード）から`, !!exWin && /ボスを たおした/.test(exWin.won) && exWin.pts >= PB.boss && exWin.beat === 1 && !!exWin.ante && (exWin.newIds.length === 0 || exWin.newIds.every((id) => /^MY\d\d$/.test(id) && POOLS.ex_alice.includes(id))), JSON.stringify(exWin || {}).slice(0, 300));
await page.reload(); await page.click('[data-go=pb]');
// ---- 「つよい」版（2026-11-30）：3回 かつと えらべる・とくせい・デッキの 入れかえ・つよい プール（C6/U7/R3/L2）・＋80P（ボス ＋150P）----
{
  const POOLS_S = await page.evaluate(async () => (await import('./js/data/antepools.js')).ANTE_POOLS_STRONG);
  const NEED_S = await page.evaluate(async () => (await import('./js/data/antepools.js')).ANTE_NEED_STRONG);
  const rar = (ids) => page.evaluate(async (ids) => { const { BY_ID } = await import('./js/data/cards.js'); return ids.map((id) => BY_ID[id]?.rar).join(''); }, ids);
  let shapeOk = Object.keys(POOLS_S).length === 39 && NEED_S.C === 6 && NEED_S.U === 7 && NEED_S.R === 3 && NEED_S.L === 2;
  for (const [k, ids] of Object.entries(POOLS_S)) { const r = await rar(ids); if (r !== 'CCCCCCUUUUUUURRRLL' || new Set(ids).size !== 18) { shapeOk = false; console.log('bad strong pool', k, r); } }
  check('つよい版の プール：39人 ぜんいん コモン 6・アンコモン 7・レア 3・レジェンド 2（18しゅるい・かさなり なし）', shapeOk);
  // まだ 1回 しか かって いない（有珠）：つよい は えらべない
  await page.click('.pb-steps [data-go=battle]'); await page.click('.pb-dot[data-stage="6"]'); await page.waitForTimeout(200);
  const m0 = { modes: await page.locator('.pb-mode').count() };
  await page.click('[data-back]');
  await edit("s.beat['ex:7'] = 3; s.beat['ex:6'] = 2;");
  await page.click('.pb-steps [data-go=battle]'); await page.click('.pb-dot[data-stage="6"]'); await page.waitForTimeout(200);
  const rowMode = (n) => page.locator('.pb-foe-row').nth(n).locator('.pb-mode').count();
  const m1 = { alice: await rowMode(7), aoko: await rowMode(6), all: await page.locator('.pb-mode').count(), t0: (await page.locator('.pb-foe-row').nth(7).innerText()).replace(/\s+/g, ' ') };
  await page.locator('.pb-foe-row').nth(7).locator('[data-mode="s"]').click(); await page.waitForTimeout(200);
  const m2 = { t: (await page.locator('.pb-foe-row').nth(7).innerText()).replace(/\s+/g, ' '), strong: await page.locator('.pb-foe-row').nth(7).locator('.pb-char.strong').count() };
  await shot('40_strong_row');
  check('つよい版：3回 かつまでは「ふつう」だけ（2回の 青子・1回の 有珠には えらぶ ボタンが ない）。3回 かつと「ふつう／つよい」が えらべる。つよい を えらぶと とくせいの せつめいと ＋150P（ボス）', m0.modes === 0 && m1.alice === 1 && m1.aoko === 0 && m1.all === 1 && /＋100P/.test(m1.t0) && m2.strong === 1 && /＋150P/.test(m2.t) && /つよい：/.test(m2.t) && /プロイ/.test(m2.t), JSON.stringify({ m0, m1, m2 }));
  // 戦う まえの ほうしゅう：つよい プール
  await page.locator('.pb-foe-row').nth(7).locator('[data-pool]').click(); await page.waitForTimeout(300);
  const ps = { title: await sheetTitle(), secs: await page.locator('#sheet .pp-sec').evaluateAll((xs) => xs.map((x) => `${x.querySelector('h4').childNodes[0].textContent.trim()}:${x.querySelectorAll('.pp-card').length}`).join(' ')), ids: await page.locator('#sheet .pp-card').evaluateAll((xs) => xs.map((x) => x.dataset.pp)) };
  await shot('41_strong_pool');
  await sheetClick('とじる');
  check('つよい版：たたかう まえの「ほうしゅう」は つよい プール（レジェンド 2・レア 3・アンコモン 7・コモン 6）', /つよい/.test(ps.title) && ps.secs === 'レジェンド:2 レア:3 アンコモン:7 コモン:6' && ps.ids.length === 18 && ps.ids.every((id) => POOLS_S.ex_alice.includes(id)), JSON.stringify(ps));
  // 「ふつう」に もどすと ふつうの プール
  await page.locator('.pb-foe-row').nth(7).locator('[data-mode="n"]').click(); await page.waitForTimeout(150);
  await page.locator('.pb-foe-row').nth(7).locator('[data-pool]').click(); await page.waitForTimeout(300);
  const psN = await page.locator('#sheet .pp-card').count(); const tN = await sheetTitle(); await sheetClick('とじる');
  check('つよい版：「ふつう」に もどすと ふつうの プール（18しゅるい：1/2/5/10）', psN === 18 && !/つよい/.test(tN), tN);
  // つよい 有珠に かつ（あいてを よわく して）：＋150P・アンティは つよい プールから・かった 回数は ふつうと おなじ ところ（4回）・つよい 1回
  await page.locator('.pb-foe-row').nth(7).locator('[data-mode="s"]').click(); await page.waitForTimeout(150);
  await page.evaluate(async () => { const m = await import('./js/data/packbattle.js'); m.PB_EX.ex_alice.life = 1; m.PB_EX.ex_alice.ids.length = 0; });
  const sB0 = await state(); let sWin = null;
  for (let t = 0; t < 6 && (await state()).wins === sB0.wins; t++) {
    if (t) { await sheetClick('ホームへ'); await page.click('.pb-steps [data-go=battle]'); await page.click('.pb-dot[data-stage="6"]'); await page.locator('.pb-foe-row').nth(7).locator('[data-mode="s"]').click(); }
    await page.locator('.pb-foe-row').nth(7).locator('[data-foe]').click(); await page.waitForTimeout(500);
    const goal = await page.locator('#sheet .sheet-body').innerText().catch(() => '');
    if (!sWin) sWin = { goal: goal.replace(/\s+/g, ' ') };
    await battle(false);
  }
  if ((await state()).wins > sB0.wins) {
    const seen = await afterWin(), a1 = await state();
    Object.assign(sWin, { won: seen.find((w) => /かった！/.test(w.title))?.text || '', pts: a1.pts - sB0.pts, beat: a1.beat['ex:7'], sw: a1.strongWins?.['ex:7'], newIds: Object.keys(a1.cards).filter((id) => (a1.cards[id] || 0) > (sB0.cards[id] || 0)), ante: seen.find((w) => /アンティ/.test(w.title))?.text || '' });
  }
  check('つよい版に かつ：ボスは ＋150P（ぴったりの ボーナスは べつ）・アンティは つよい プールから・かった 回数は ふつうと いっしょに ふえる（3 → 4）・つよい 1回。かちかたの まどに とくせい', !!sWin?.won && /つよい あいてに ボスを たおした ＋150P/.test(sWin.won) && sWin.pts >= 150 && sWin.pts < 150 + 60 && sWin.beat === 4 && sWin.sw === 1 && (sWin.newIds.length === 0 || sWin.newIds.every((id) => POOLS_S.ex_alice.includes(id))) && /つよい あいて：/.test(sWin.goal), JSON.stringify(sWin || {}).slice(0, 400));
  await page.reload(); await page.click('[data-go=pb]');
  // とくせいが うごく・デッキの 入れかえ（AI どうしで 1回 たたかって しらべる）
  const pv = await page.evaluate(async () => {
    const m = await import('./js/data/packbattle.js'), { fight } = await import('./js/engine/run.js'), { BY_ID } = await import('./js/data/cards.js'), { STRONG_SWAPS } = await import('./js/data/antepools.js');
    const deck = m.PB_STARTER.cards.map((id) => BY_ID[id]);
    const f = m.foesOf(0, 1)[0], sf = m.strongFoe(f); // ゴブリンの ガブ
    const s = await fight(deck, null, { floor: m.pbFloor(sf), diff: sf.diff, seed: 7, maxTurns: 12 });
    const s0 = await fight(deck, null, { floor: m.pbFloor(f), diff: f.diff, seed: 7, maxTurns: 12 });
    const ids = m.strongIds(sf, f.char.ids), sw = STRONG_SWAPS.kh1;
    // とうの あいて（ハイドラ）：きめわざと なかまが 1まいずつ 多い
    const h = m.foesOf(1, 1)[0], hs = m.strongFoe(h);
    return { passive: s.E.pbPassive || 0, logs: s.logs.filter((l) => /つよい あいて：/.test(l)).length, toks: [...s.E.bf, ...s.E.gy].filter((p) => p.def.pbTok).length, normalPassive: s0.E.pbPassive || 0,
      swapped: sw.every(([o, i]) => !ids.includes(o) && ids.includes(i)) && ids.length === f.char.ids.length, plus: [h.plus || 0, hs.plus], life: [s.E.life0 ?? null] };
  });
  check('つよい版の とくせい：あいての ターンの はじめに うごく（ガブ：ゴブリンの こぶんが 出る）。ふつうでは うごかない。デッキの よわい カードが テーマの カードに 入れかわる（まい数は おなじ）。とうの あいては きめわざと なかまが 1まいずつ 多い', pv.passive >= 1 && pv.toks >= 1 && pv.normalPassive === 0 && pv.swapped && pv.plus[1] === pv.plus[0] + 1, JSON.stringify(pv));
}

// ---- 顔グラ（2026-11-30）：どの ステージの どの あいても 顔グラが よみこめる（naturalWidth 96）。よみこめない ときは ばんごうに もどる ----
{
  await page.click('.pb-steps [data-go=battle]');
  const faces = [];
  for (let si = 0; si < 7; si++) {
    await page.click(`.pb-dot[data-stage="${si}"]`); await page.waitForTimeout(200);
    await page.waitForFunction(() => [...document.querySelectorAll('img.pb-face')].every((i) => i.complete), null, { timeout: 5000 }).catch(() => {});
    faces.push(...await page.evaluate((si) => [...document.querySelectorAll('.pb-foe-row')].map((r) => { const im = r.querySelector('img.pb-face'); return { si: si + 1, img: !!im, w: im?.naturalWidth || 0, h: im?.naturalHeight || 0 }; }), si));
  }
  const all = await page.evaluate(async () => { const { PB_FACES } = await import('./js/data/pbfaces.js'); const r = []; for (const [k, v] of Object.entries(PB_FACES)) { const im = new Image(); im.src = v; try { await im.decode(); } catch { /* */ } r.push([k, im.naturalWidth, im.naturalHeight]); } return r; });
  check('顔グラ：ステージ 1〜7 の あいての 画面で、どの あいても 顔グラが よみこめる（96×96）', faces.length === 38 && faces.every((f) => f.img && f.w === 96 && f.h === 96), JSON.stringify(faces.filter((f) => !(f.img && f.w === 96))));
  check('顔グラ：39まい ぜんぶ（ラヴニカの えらばれかた ちがいも）よみこめる（96×96）', all.length === 39 && all.every(([, w, h]) => w === 96 && h === 96), JSON.stringify(all.filter(([, w]) => w !== 96)));
  // よみこめない 画像（こわれた データ）：こわれた 画像の しるしを 出さず、まえの ばんごうに もどる
  await page.click('.pb-dot[data-stage="0"]'); await page.waitForTimeout(200);
  await page.evaluate(() => { const im = document.querySelector('.pb-foe-row img.pb-face'); im.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAMAAADVRocKAAAA'; });
  await page.waitForTimeout(500);
  const fb = await page.evaluate(() => { const b = document.querySelector('.pb-foe-row .pb-char > b'); return { img: !!b.querySelector('img'), text: b.textContent.trim(), broken: [...document.querySelectorAll('img.pb-face')].filter((i) => i.complete && !i.naturalWidth).length }; });
  check('顔グラ：よみこめない ときは ばんごう（1）に もどる（こわれた 画像の しるしは 出ない）', !fb.img && fb.text === '1' && fb.broken === 0, JSON.stringify(fb));
  await page.click('[data-back]');
}

// ---- パックの ひらきかた（v7 → v8）：まえの セーブの うつしかえ ----
// 「パック」の 枝を 2つ とって いた・第5弾と まほよの カードを もって いる・みならい（きそデッキ）の わらの 魔女 C18（第3弾の カードでも ある）は かぞえない
{
  const s5id = await page.evaluate(async () => { const m = await import('./js/data/packbattle.js'); return m.packsFor().find((p) => p.id === 's5').ids[0]; });
  m = await old({ ...baseSave, v: 7, pts: 650, beat: { ...kihon3 }, stage: 1, tree: { cap: 2, pack: 2 }, cards: { ...baseSave.cards, MY01: 1, [s5id]: 2 } });
  await page.click('.pb-steps [data-go=shop]');
  await shot('22b_shop_migrated');
  const open = (await page.locator('[data-buy]').evaluateAll((xs) => xs.map((x) => x.dataset.buy).join()));
  check('うつしかえ（v7 → v8）：「パック」の 枝 2つ → 三つの 旗・アルケミーが ひらいて いる（ラヴニカは ロック）。枝は きえて、ほかの 枝・せいちょうポイントは そのまま', m.v === 8 && m.packs.s6 === 1 && m.packs.s7 === 1 && !m.packs.s9 && m.tree.pack === undefined && m.tree.cap === 2 && m.gp === 9, JSON.stringify(m.packs));
  check('うつしかえ：カードを もって いる パック（第5弾・まほよ）は ひらいて いる。きそデッキの カード だけでは 第3弾は ひらかない', m.packs.s5 === 1 && m.packs.s17 === 1 && !m.packs.s3 && !m.packs.s4 && open === 'p1,s1,s2,s5,s6,s7,s17', open);
  check('うつしかえ：ポイント・カード・かった 回数は そのまま', m.pts === 650 && m.cards.R01 === 3 && m.cards.MY01 === 1 && m.wins === 40 && Object.entries(kihon3).every(([k, n]) => m.beat[k] === n));
  // 番外編の パック（ひらいて いる まほよ）と、ポイントで ひらいた FGO を あける：その 弾の カード だけ 8まい
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('mtg-packbattle-v1')); s.packs.s10 = 1; s.packs.s16 = 1; localStorage.setItem('mtg-packbattle-v1', JSON.stringify(s)); });
  await page.reload(); await page.click('[data-go=pb]'); await page.click('.pb-steps [data-go=shop]');
  const bad = [];
  for (const set of [10, 16, 5]) {
    const b0 = await state();
    await openPack('s' + set);
    const b1 = await state();
    const got = Object.keys(b1.cards).filter((id) => (b1.cards[id] || 0) > (b0.cards[id] || 0));
    const sets = await page.evaluate(async (ids) => { const { SET_OF } = await import('./js/data/cards.js'); return ids.map((id) => SET_OF[id]); }, got);
    if (b1.pts !== b0.pts - PB.pack || count(b1) !== count(b0) + 8 || !got.length || !sets.every((x) => x === set)) bad.push(`${set}:${b0.pts - b1.pts}P・${count(b1) - count(b0)}まい・${sets.join('')}`);
  }
  check(`ひらいた パック（FGO・ゼンゼロ 第2弾・第5弾）：${PB.pack}P で あけると その 弾の カード だけ 8まい`, bad.length === 0, bad.join(' '));
  await page.click('[data-back]');
}
// 「パック」の 枝を 3つ とって いた：ラヴニカまで ひらいて いる
m = await old({ ...baseSave, v: 6, pts: 100, beat: { ...kihon3 }, stage: 1, tree: { cap: 2, pack: 3 } });
check('うつしかえ（v6 → v8・枝 3つ）：三つの 旗・アルケミー・ラヴニカが ひらいて いる', m.v === 8 && m.packs.s6 === 1 && m.packs.s7 === 1 && m.packs.s9 === 1 && m.tree.pack === undefined && m.gp === 9);

// ---- きまった あいてを 3回 たおすと パックが ひらく（有珠 → まほよパック。あわせて 3回）----
m = await old({ ...baseSave, v: 8, packs: {}, pts: 100, gp: 0, beat: { ...kihon3, ...all3, 'ex:6': 1, 'ex:7': 1, 'th-e:1': 2 }, stage: 6, tree: {} });
await page.click('.pb-steps [data-go=shop]');
{
  const open0 = (await page.locator('[data-buy]').evaluateAll((xs) => xs.map((x) => x.dataset.buy).join()));
  check('かった 回数で ひらく：ステージ 2〜6 の あいてを 3回ずつ たおして いる セーブは、第3〜5弾・サブセット 3つが ひらいて いる（とけいとう 2回の 第5弾は まだ）', open0 === 'p1,s1,s2,s3,s4,s6,s7,s9', open0);
  const t5 = (await page.locator('[data-lock=s5]').innerText()).replace(/\s+/g, ' '), t17 = (await page.locator('[data-lock=s17]').innerText()).replace(/\s+/g, ' ');
  check('ショップの ロックの 行：第5弾「あと 1回」・まほよ「あと 1回」（青子 1回 ＋ 有珠 1回）', /あと 1回/.test(t5) && /あと 1回/.test(t17) && /せいちょうポイント 6/.test(t17), `${t5}｜${t17}`.slice(0, 240));
  await page.click('[data-lock=s17] [data-go=grow]'); await page.waitForTimeout(200);
  const n17 = (await page.locator('.em-node[data-pack=s17]').innerText()).replace(/\s+/g, ' ');
  check('せいちょう：かった 回数で ひらいた パックの ノードは「ひらいた」。まほよの ノードは「あと 1回」', await page.locator('.em-branch[data-branch=pack] .em-node.on').evaluateAll((xs) => xs.map((x) => x.dataset.pack).join()) === 's3,s4,s6,s7,s9' && /あと 1回/.test(n17) && /6ポイント/.test(n17), n17);
  await page.click('.em-node[data-pack=s17]'); await page.waitForTimeout(300);
  const sh = (await page.locator('#sheet:not([hidden]) .sheet-body').innerText()).replace(/\s+/g, ' ');
  check('まど：「いま 2回・あと 1回」。もう たたかえる ので「ステージが ひらくと」は 出ない。ポイントが 0 なので ポイントでは ひらけない', /いま 2回・あと 1回/.test(sh) && !/ひらくと たたかえる/.test(sh) && await page.locator('#sheet:not([hidden]) button:has-text("ポイントで ひらく")').isDisabled(), sh.slice(0, 200));
  await sheetClick('やめる'); await page.click('[data-back]');
  // 有珠に かつ（あいてを よわく して）
  await page.evaluate(async () => { const m = await import('./js/data/packbattle.js'); m.PB_EX.ex_alice.life = 1; m.PB_EX.ex_alice.ids.length = 0; });
  const b0 = await state(); let seenNew = '';
  for (let t = 0; t < 6 && (await state()).wins === b0.wins; t++) {
    if (t) await sheetClick('ホームへ');
    await page.click('.pb-steps [data-go=battle]'); await page.click('.pb-dot[data-stage="6"]');
    await page.locator('[data-foe]').nth(7).click(); await page.waitForTimeout(500);
    await battle(false);
  }
  if ((await state()).wins > b0.wins) { const seen = await afterWin(); seenNew = seen.find((w) => /パックが ひらいた/.test(w.title))?.text || ''; }
  const a1 = await state();
  check('有珠を たおして あわせて 3回：「パックが ひらいた」の おしらせ（まほよパック）', a1.beat['ex:7'] === 2 && /まほよパック/.test(seenNew) && /ショップで 買える/.test(seenNew), seenNew.slice(0, 120) || `かち ${a1.beat['ex:7']}`);
  await page.reload(); await page.click('[data-go=pb]'); await page.click('.pb-steps [data-go=shop]');
  check('ショップ：まほよパックが 買える 行に なって いる（じどうで ひらく・せいちょうポイントは つかって いない）。ほかの 番外編は ロックの まま', await page.locator('[data-buy=s17]').count() === 1 && !(await state()).packs.s17 && await page.locator('[data-lock=s10]').count() === 1 && (await state()).gp === a1.gp);
  await page.click('[data-back]'); await page.click('.pb-steps [data-go=grow]');
  check('せいちょう：まほよの ノードも「ひらいた」に なって いる', await page.locator('.em-node.on[data-pack=s17]').count() === 1);
  await page.click('[data-back]');
}

// ---- v13（32ce1c6）の セーブ：ひらいて いた パックは ひらいた まま（うつしかえで ロックに もどらない）----
m = await old({ ...baseSave, v: 8, packs: { s4: 1, s10: 1, s9: 1 }, pts: 120, gp: 7, beat: { ...kihon3, 'th-e:1': 3 }, stage: 1, tree: { cap: 2 } });
await page.click('.pb-steps [data-go=shop]');
check('v13 の セーブ：ポイントで ひらいて いた 第4弾・ラヴニカ・FGO と、とけいとうを 3回 たおして いた 第5弾は ひらいた まま。形・ポイントも そのまま', m.v === 8 && m.packs.s4 === 1 && m.packs.s10 === 1 && m.packs.s9 === 1 && Object.keys(m.packs).length === 3 && m.gp === 7 && m.tree.cap === 2 && m.tree.pack === undefined && m.pts === 120 && (await page.locator('[data-buy]').evaluateAll((xs) => xs.map((x) => x.dataset.buy).join())) === 'p1,s1,s2,s4,s5,s9,s10', (await page.locator('[data-buy]').evaluateAll((xs) => xs.map((x) => x.dataset.buy).join())));
await page.click('[data-back]'); await page.click('.pb-steps [data-go=grow]');
check('v13 の セーブ：せいちょうの ノードも ひらいた まま（第4弾・第5弾・ラヴニカ・FGO）', await page.locator('.em-branch[data-branch=pack] .em-node.on').evaluateAll((xs) => xs.map((x) => x.dataset.pack).join()) === 's4,s5,s9,s10');
await page.click('[data-back]');

// ---- 番外編「魔法使いの夜」：まほよパック（100P）・たたかいの 画面で カウンターの しくみが うごく ----
m = await old({ ...baseSave, v: 8, packs: { s17: 1 }, pts: 250, beat: { ...kihon3 }, stage: 1 });
await page.click('.pb-steps [data-go=shop]');
await shot('23_shop_mahoyo');
const myBefore = await state();
const myGot = await openPack('s17');
s = await state();
const myNew = Object.keys(s.cards).filter((id) => (s.cards[id] || 0) > (myBefore.cards[id] || 0));
check(`まほよパック：${PB.pack}P で あけると「魔法使いの夜」の カードが 8まい（ID は MY）`, s.pts === 250 - PB.pack && count(s) === count(myBefore) + 8 && myNew.length > 0 && myNew.every((id) => /^MY\d\d$/.test(id)) && await page.evaluate(async () => (await import('./js/data/packbattle.js')).packsFor(0).find((p) => p.set === 17).ids.includes('MY55')) && /を てに いれた！/.test(myGot), `${myNew.join(' ')}・${myGot}`);
await page.click('[data-back]');
await page.click('.pb-steps [data-go=deck]');
await page.waitForTimeout(200);
check('まほよパックの カードを デッキに 入れられる（デッキの 画面が ひらく）', await page.locator('.cs-decks, .builder').count() >= 1);
await page.click('[data-back]').catch(() => {});
// たたかいの 画面（じかに はじめる）：青子の 魔弾（あいてを えらぶ）→ 魔力カウンター → マジックガンナー（割り振る）
const startMy = async (hand, mine, foes) => { await page.reload(); await page.waitForTimeout(900); return page.evaluate(async ([hand, mine, foes]) => {
  const b = await import('./js/ui/battle.js'), { BY_ID, BASICS } = await import('./js/data/cards.js'), { pvp } = await import('./js/data/enemies.js');
  b.startBattle({ deck: Array(20).fill(BASICS.U), floor: pvp({ deck: Array(20).fill(BASICS.C), first: 'P', life: 20, name: 'テスト' }), diff: 'easy', floorName: 'まほよの テスト', onEnd: () => {}, quit: { label: 'やめる', note: '', go: () => location.reload() },
    setup: (s, api) => {
      s.P.hand = hand.map((id) => api.card(BY_ID[id]));
      s.P.mana = [...'UUWWWWKK'].map((c) => ({ ...api.card(BASICS[c]), tapped: false }));
      for (const id of mine) { const p = api.enter(s, 'P', BY_ID[id]); p.sick = false; }
      for (const [name, pow, tou] of foes) api.enter(s, 'E', { id: `x_${name}`, name, types: ['creature'], pow, tou, sub: [], kw: [], color: 'R', cost: 2, attacks: false });
      s.E.hand = [];
      window.__s = s;
    } });
}, [hand, mine, foes]); };
const mp = () => page.evaluate(() => { const s = window.__s, a = s.P.bf.find((p) => p.def.id === 'MY01'); return { mp: a?.mp || 0, life: s.E.life, foes: s.E.bf.map((p) => `${p.def.name}:${p.dmg}`).join(), q: s.aimQ?.length || 0, hand: s.P.hand.length }; });
const pickSheet = async (label) => { await page.locator('#sheet:not([hidden]) .pick-list').waitFor({ timeout: 5000 }); const t = (await page.locator('#sheet .sheet-title').innerText()).replace(/\s+/g, ' '); await page.locator('#sheet .pick', { hasText: label }).first().click(); await page.click('#sheet [data-ok]'); await page.waitForTimeout(250); return t; };
// ---- カットイン（イラストの ある カードが 場に 出た とき。2026-11-30）----
// 単体版（この ブランチ）は イラストが まだ ない（js/data/cardart.js が から）：カットインが 出ない ことだけ しらべる
const ART_N = await page.evaluate(async () => Object.keys((await import('./js/data/cardart.js')).CARD_ART).length);
if (ART_N) {
  const startCut = async (mine, foes, hand = []) => { await page.reload(); await page.waitForTimeout(900); return page.evaluate(async ([mine, foes, hand]) => {
    window.__cutLog = [];
    const b = await import('./js/ui/battle.js'), { BY_ID, BASICS } = await import('./js/data/cards.js'), { pvp } = await import('./js/data/enemies.js');
    b.startBattle({ deck: Array(20).fill(BASICS.G), floor: pvp({ deck: Array(20).fill(BASICS.C), first: 'P', life: 20, name: 'テスト' }), diff: 'easy', floorName: 'カットインの テスト', onEnd: () => {}, quit: { label: 'やめる', note: '', go: () => location.reload() },
      setup: (s, api) => {
        s.P.hand = hand.map((id) => api.card(BY_ID[id]));
        s.P.mana = [...'GGGGGGGG'].map((c) => ({ ...api.card(BASICS[c]), tapped: false }));
        for (const id of mine) { const p = api.enter(s, 'P', BY_ID[id]); p.sick = false; }
        for (const id of foes) api.enter(s, 'E', BY_ID[id]);
        s.E.hand = []; window.__s = s;
      } });
  }, [mine, foes, hand]); };
  const cutNow = () => page.evaluate(() => { const c = document.getElementById('cutin'); if (!c) return null; const band = c.querySelector('.ci-band'), img = c.querySelector('.ci-art img'), bs = getComputedStyle(band); return { id: c.dataset.card, cls: c.className, tf: getComputedStyle(img).transform, bg: bs.backgroundImage, anim: bs.animationName, dur: bs.animationDuration, w: img.naturalWidth, name: c.querySelector('.ci-name').innerText.replace(/\s+/g, ' ') }; });
  // じぶん：ポルクラノス（イラスト あり）×2・森の ちいさな エルフ（なし）。あいて：金づかいの ドラゴン（あり）
  await startCut(['G17', 'G17', 'G01'], ['R37']);
  await page.locator('#cutin').waitFor({ timeout: 5000 });
  const c1 = await cutNow();
  const t0 = Date.now(); await page.locator('#cutin').click(); // タップで とばす → つぎ（あいての カード）
  await page.waitForFunction(() => document.getElementById('cutin')?.dataset.card === 'R37', null, { timeout: 3000 });
  const skipMs = Date.now() - t0, c2 = await cutNow();
  await shot('31_cutin_foe');
  await page.waitForFunction(() => !document.getElementById('cutin'), null, { timeout: 4000 }); const autoMs = await page.evaluate(() => window.__cutLog.find((x) => x.id === 'R37').ms);
  // もう いちど 描いても（場の カードを タップ → とじる）、おなじ カードは 出ない
  await page.locator('.zone.mine .perm', { hasText: 'ポルクラノス' }).first().click(); await page.waitForTimeout(300);
  const det = await page.evaluate(() => { const im = document.querySelector('#sheet:not([hidden]) .detail-art img'); return { w: im?.naturalWidth || 0, h: im?.naturalHeight || 0, box: im ? Math.round(im.getBoundingClientRect().width) : 0 }; });
  await shot('32_detail_art');
  await page.locator('#sheet:not([hidden]) .sheet-actions button').first().click().catch(() => {}); await page.waitForTimeout(300);
  await page.locator('.zone.mine .perm', { hasText: 'エルフ' }).first().click().catch(() => {}); await page.waitForTimeout(300);
  const detNo = await page.locator('#sheet:not([hidden]) .detail-art').count();
  await page.locator('#sheet:not([hidden]) .sheet-actions button').first().click().catch(() => {}); await page.waitForTimeout(300);
  const log1 = await page.evaluate(() => window.__cutLog);
  check('カットイン：イラストの ある カードが 場に 出ると、よこ長の 帯が すべりこむ（じぶん：金色・絵は そのままの むき。カードの 名前）', !!c1 && c1.id === 'G17' && /own/.test(c1.cls) && /move/.test(c1.cls) && c1.tf === 'none' && /248, 208, 56|255, 176, 0/.test(c1.bg) && c1.anim === 'ci-in-l' && c1.dur === '1.2s' && c1.w > 0 && /ポルクラノス/.test(c1.name), JSON.stringify(c1));
  check('カットイン：タップで とばせる（すぐ つぎへ）。あいての カードは 絵を 左右 はんてん・こい 赤と 紫。やく 1.2びょうで きえる', skipMs < 700 && !!c2 && /foe/.test(c2.cls) && /matrix\(-1, 0, 0, 1/.test(c2.tf) && /122, 12, 46|42, 0, 48/.test(c2.bg) && c2.anim === 'ci-in-r' && autoMs >= 1150 && autoMs < 1500 && /あいての カード/.test(c2.name), JSON.stringify({ skipMs, autoMs, c2 }));
  check('カットイン：1バトルで おなじ カードは 1回（2まい 出ても・描きなおしても）。イラストの ない カードは 出ない', log1.map((x) => `${x.id}:${x.foe ? 'E' : 'P'}`).join() === 'G17:P,R37:E', JSON.stringify(log1));
  check('たたかいの カードの くわしく：イラストを 大きく（バインダーと おなじ 4：3）。イラストの ない カードは いままで どおり', det.w > 0 && det.box >= 200 && detNo === 0, JSON.stringify({ det, detNo }));
  // あとから 出た カード（手札から となえる）でも 出る
  await startCut([], [], ['G17']);
  await page.locator('.battle').waitFor(); await page.waitForTimeout(400);
  const before = (await page.evaluate(() => window.__cutLog)).length;
  await page.locator('[data-hand="0"]').click(); await page.waitForTimeout(300);
  if (await page.locator('#sheet:not([hidden]) .sheet-actions button').count()) await page.locator('#sheet:not([hidden]) .sheet-actions button').first().click();
  await page.locator('#cutin').waitFor({ timeout: 5000 }).catch(() => {});
  const log2 = await page.evaluate(() => window.__cutLog);
  check('カットイン：手札から となえて 場に 出た ときも 出る（ポルクラノス）', before === 0 && log2.some((x) => x.id === 'G17' && !x.foe), JSON.stringify(log2));
  // うごきを へらす せってい：うごかさず ふわっと
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startCut(['W26'], []);
  await page.locator('#cutin').waitFor({ timeout: 5000 });
  const c3 = await cutNow();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  check('カットイン：うごきを へらす せってい では すべりこまず、ふわっと 出て きえる だけ', !!c3 && /still/.test(c3.cls) && c3.anim === 'ci-fade', JSON.stringify(c3));
  await page.waitForFunction(() => !document.getElementById('cutin'), null, { timeout: 4000 }).catch(() => {});
} else {
  await page.reload(); await page.waitForTimeout(900);
  await page.evaluate(async () => { window.__cutLog = []; const b = await import('./js/ui/battle.js'), { BY_ID, BASICS } = await import('./js/data/cards.js'), { pvp } = await import('./js/data/enemies.js');
    b.startBattle({ deck: Array(20).fill(BASICS.G), floor: pvp({ deck: Array(20).fill(BASICS.C), first: 'P', life: 20, name: 'テスト' }), diff: 'easy', floorName: 'カットインの テスト', onEnd: () => {}, quit: { label: 'やめる', note: '', go: () => location.reload() },
      setup: (s, api) => { for (const id of ['G17', 'R37']) api.enter(s, 'P', BY_ID[id]); s.E.hand = []; } }); });
  await page.locator('.battle').waitFor(); await page.waitForTimeout(1500);
  check('カットイン：単体版は イラストが まだ ない ので 出ない（こわれない）', (await page.evaluate(() => (window.__cutLog || []).length)) === 0 && !(await page.locator('#cutin').count()));
}
await startMy(['MY47', 'MY47'], ['MY01'], [['てきA', 2, 2], ['てきB', 1, 3]]);
await page.locator('.battle').waitFor();
await page.locator('[data-hand="0"]').click(); await sheetClick('使う');
const aimTitle = await pickSheet('てきB');
let st = await mp();
await shot('24_aoko_mp');
check('青子（画面）：クリーチャーでない 呪文を 使うと、魔弾の あいてを えらぶ まどが 出る → えらんだ あいてに 1点・魔力カウンター 1こ（バッジ）', /魔弾/.test(aimTitle) && st.mp === 1 && /てきB:1/.test(st.foes) && /てきA:0/.test(st.foes) && st.q === 0 && /まりょく 1/.test(await page.locator('.zone.mine').innerText()), `${aimTitle}・${JSON.stringify(st)}`);
await page.locator('[data-hand="0"]').click(); await sheetClick('使う');
await pickSheet('あいて');
st = await mp();
check('青子（画面）：敵（本体）も えらべる。2回で 魔力カウンター 2こ', st.mp === 2 && st.life === 19, JSON.stringify(st));
await page.evaluate(() => { window.__s.P.bf.find((p) => p.def.id === 'MY01').mp = 4; });
await page.locator('.zone.mine .perm', { hasText: '青崎青子' }).first().click();
await page.waitForTimeout(250);
await sheetClick('マジックガンナー');
await page.locator('#sheet:not([hidden]) .pick-list').waitFor({ timeout: 5000 });
await page.locator('#sheet .pick', { hasText: 'てきA' }).first().click(); await page.locator('#sheet .pick', { hasText: 'てきB' }).first().click();
await page.click('#sheet [data-ok]'); await page.waitForTimeout(300);
const divTitle = await sheetTitle();
await shot('25_gunner_divide');
await page.click('#sheet [data-ok]').catch(() => {}); await page.waitForTimeout(400);
st = await mp();
check('マジックガンナー（画面）：魔力カウンター 4こを ぜんぶ つかって、4点を 割り振る まどが 出る。あたえた あいての 数だけ また たまる', /4を わりふる/.test(divTitle) && st.mp >= 1 && st.mp <= 2 && !/てきA:0,てきB:1$/.test(st.foes), `${divTitle}・${JSON.stringify(st)}`);
// 草十郎：ターンの はじめに 時間カウンターを 取りのぞいて、カウンターを えらぶ まど
await startMy([], ['MY03'], []);
await page.locator('.battle').waitFor();
// さいしょの ターンの はじめに、もう 1こ 取りのぞく（えらぶ まどが すぐ 出る）
await page.locator('#sheet:not([hidden]) .sheet-actions button').first().waitFor({ timeout: 8000 });
const sojuTitle = (await sheetTitle()).replace(/\s+/g, '');
await shot('26_soju_choose');
const sojuBtns = (await page.locator('#sheet .sheet-actions').innerText()).replace(/\s+/g, ' ');
await sheetClick('呪禁');
await page.waitForTimeout(400);
const soju = await page.evaluate(() => { const p = window.__s.P.bf.find((q) => q.def.id === 'MY03'); return { time: p?.time, kw: [...(p?.kwc || [])].join(), ctr: p?.ctr }; });
check('草十郎（画面）：時間カウンターを 取りのぞくと 3つ（接死・呪禁・＋1/＋1）から えらぶ まど → 呪禁カウンター（バッジ）・のこり 2', /時間|じかん/.test(sojuTitle) && /接死/.test(sojuBtns) && /呪禁/.test(sojuBtns) && /＋1\/＋1/.test(sojuBtns) && soju.time === 2 && soju.kw === 'hexproof' && /じかん 2/.test(await page.locator('.zone.mine').innerText()) && /呪禁/.test(await page.locator('.zone.mine').innerText()), `${sojuTitle}・${JSON.stringify(soju)}`);
// 有珠：椋鳥を 出す プロイで カウンターが たまり、5こで グレートスリーが 出る（画面の 中で）
await startMy(['MY10', 'MY14'], ['MY02'], []);
await page.locator('.battle').waitFor();
await page.evaluate(() => { window.__s.P.bf.find((p) => p.def.id === 'MY02').mp = 2; });
await page.locator('[data-hand="0"]').click(); await sheetClick('出す');
await page.waitForTimeout(500);
const al1 = await page.evaluate(() => window.__s.P.bf.find((p) => p.def.id === 'MY02')?.mp);
await page.locator('[data-hand="0"]').click(); await sheetClick('出す');
await page.waitForTimeout(700);
const al2 = await page.evaluate(() => { const s = window.__s; return { great: s.P.bf.filter((p) => p.def.great).map((p) => p.def.id).join(), mp: s.P.bf.find((p) => p.def.id === 'MY02')?.mp ?? -1, birds: s.P.bf.filter((p) => p.def.muku).length, food: s.P.bf.filter((p) => p.def.food).length }; });
await shot('27_alice_great3');
check('有珠（画面）：椋鳥 2体で 2 ＋ 2 ＝ 4こ、つぎの 1体で 5こ → グレートスリーが 出る', al1 === 4 && al2.great.length > 0 && al2.birds === 3 && al2.food === 2, `${al1}・${JSON.stringify(al2)}`);
// チョコレイトの 椋鳥：タップすると 食物の ボタンが 出る
await page.evaluate(() => { for (const p of window.__s.P.bf) p.sick = false; });
await page.locator('.zone.mine .perm', { hasText: '椋鳥' }).first().click(); await page.waitForTimeout(300);
const foodBtn = (await page.locator('#sheet .sheet-actions').innerText()).replace(/\s+/g, ' ');
const lifeF = await page.evaluate(() => window.__s.P.life);
await sheetClick('3点の ライフ'); await page.waitForTimeout(400);
const afterF = await page.evaluate(() => ({ life: window.__s.P.life, food: window.__s.P.bf.filter((p) => p.def.food).length }));
check('チョコレイトの 椋鳥（画面）：食物の ボタン（2・タップ・墓地に 置く）で ライフ ＋3', /食物/.test(foodBtn) && afterF.life === lifeF + 3 && afterF.food === 1, `${foodBtn.slice(0, 40)}・${JSON.stringify(afterF)}`);
// 青子人形：ターンの はじめに 麻痺カウンターを 置く 敵を えらぶ
await startMy([], ['MY55'], [['てきA', 2, 2], ['てきB', 3, 3]]);
await page.locator('.battle').waitFor();
const stunTitle = await pickSheet('てきA');
const stun = await page.evaluate(() => { const s = window.__s; return { doll: s.P.bf.find((p) => p.def.id === 'MY55')?.stun, foes: s.E.bf.map((p) => `${p.def.name}:${p.stun || 0}`).join() }; });
await shot('28_aoko_doll_stun');
check('青子人形（画面）：ターンの はじめに 敵を えらぶ まど → えらんだ 敵と じぶんに 麻痺カウンター（「まひ 1」の バッジ）', /麻痺|まひ/.test(stunTitle) && stun.doll === 1 && stun.foes === 'てきA:1,てきB:0' && /まひ 1/.test(await page.locator('.zone.mine').innerText()) && ((await page.locator('.battle').innerText()).match(/まひ 1/g) || []).length >= 2, `${stunTitle}・${JSON.stringify(stun)}`);
// 文柄詠梨：ライフを 回復した ターンに 攻撃すると、追放する 敵を えらぶ まど（回復して いなければ 出ない）
const eiriAttack = async (gain) => {
  await startMy([], ['MY26'], [['てきA', 2, 2], ['てきB', 5, 5]]);
  await page.locator('.battle').waitFor();
  if (gain) await page.evaluate(async () => { const { api } = await import('./js/engine/game.js'); api.gain(window.__s, 2); });
  await page.click('[data-act=attack]'); await page.waitForTimeout(250);
  await page.click('[data-act=auto]'); await page.waitForTimeout(250);
  await page.click('[data-act=declare]');
  let title = '';
  for (let i = 0; i < 25 && !title; i++) { await page.waitForTimeout(100); if (await page.locator('#sheet:not([hidden]) .pick-list').count()) title = (await page.locator('#sheet .sheet-title').innerText()).replace(/\s+/g, ''); }
  if (title) { await page.locator('#sheet .pick', { hasText: 'てきA' }).first().click(); await page.click('#sheet [data-ok]'); await page.waitForTimeout(500); }
  return { title, ...(await page.evaluate(() => ({ foes: window.__s.E.bf.map((p) => p.def.name).join(), exile: window.__s.E.exile.map((c) => c.def.name).join() }))) };
};
const ei0 = await eiriAttack(false);
check('文柄詠梨（画面）：ライフを 回復して いない ターンは、えらぶ まどが 出ず 追放も しない', !ei0.title && !ei0.exile && /てきA/.test(ei0.foes) && /てきB/.test(ei0.foes), JSON.stringify(ei0));
const ei1 = await eiriAttack(true);
await shot('29_eiri_exile');
check('文柄詠梨（画面）：ライフを 回復した ターンに 攻撃すると、追放する 敵を えらぶ まど → えらんだ 敵を 追放', /追放/.test(ei1.title) && ei1.exile === 'てきA' && !/てきA/.test(ei1.foes), JSON.stringify(ei1));
// 星が瞬くこんな夜に：青子が いると、手札の カードが マナなしで 使える（画面）
await startMy(['MY05'], ['MY39', 'MY01'], []);
await page.locator('.battle').waitFor();
await page.evaluate(() => { for (const m of window.__s.P.mana) m.tapped = true; });
await page.locator('[data-hand="0"]').click(); await page.waitForTimeout(250);
const freeBtn = (await page.locator('#sheet .sheet-actions').innerText()).replace(/\s+/g, ' ');
await shot('30_night_free');
await sheetClick('出す'); await page.waitForTimeout(500);
const free = await page.evaluate(() => ({ lugh: window.__s.P.bf.some((p) => p.def.id === 'MY05'), tapped: window.__s.P.mana.every((m) => m.tapped) }));
check('星が瞬くこんな夜に（画面）：青子が いると、マナが ぜんぶ タップでも 5マナの カードを 出せる（5 − 5 ＝ 0マナ と 出る）', free.lugh && free.tapped && /0マナ/.test(freeBtn), `${freeBtn.slice(0, 50)}・${JSON.stringify(free)}`);
await page.reload(); await page.click('[data-go=pb]');

console.log(errors.length ? `ERRORS:\n${[...new Set(errors)].join('\n')}` : 'no errors');
console.log(fails.length ? `FAILED: ${fails.length}` : 'ALL OK');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
