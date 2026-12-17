// 合体版「Mathematics of the Gathering〜さんすうオリパ〜」（sansu-oripa.html）の 通しテスト（Playwright）
// つかいかた：node tools/build_oripa.mjs && node tools/e2e_oripa.mjs   （FILE=… OUT=… TRIES=…）
//   がくしゅう → コイン → せいちょう（たんげん・パックを ひらく）→ ショップ（100コイン）→ かいふう → デッキ → バトル の ひとまわり、
//   たんげんの ロック、がくしゅうの せいちょうポイント（1回 だけ）、えんしゅつの だんかい、セーブの キー、そとへの 通信が ない こと
import { chromium } from 'playwright';
import { existsSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const FILE = resolve(process.env.FILE || join(dirname(fileURLToPath(import.meta.url)), '..', 'sansu-oripa.html'));
const base = pathToFileURL(FILE).href, url = `${base}#dbg`;
const out = process.env.OUT || (await import('os')).tmpdir();
// おためしの レジェンド（イラスト つき 20まい。js/data/packbattle.js の TRIAL_LEGENDS と おなじ）
const TRIAL_IDS = ['W09', 'W40', 'FG02', 'SR06', 'ZZ82', 'U08', 'U40', 'FG110', 'SR84', 'ZZ13', 'R26', 'R37', 'FG135', 'SR88', 'ZZ22', 'G37', 'G102', 'FG12', 'ZZ99', 'MY05'];
// おためしパックの 中身（みならい・第1弾・第2弾）の レジェンドで、4だんめ（2026-11-30）で イラストが ついた 14まい。これで 中身の レジェンドは ぜんぶ イラスト つき
const POOL_ART_IDS = ['W26', 'R40', 'U17', 'G17', 'G26', 'R08', 'C10', 'W37', 'U37', 'G40', 'C16', 'W107', 'U101', 'R99'];
// カードの データ（まとめ開封で「レジェンドが 出ない」ばめんを つくる ため）
const ROOT = dirname(FILE);
const { packsFor, trialPack, TRIAL_LEGENDS } = await import(pathToFileURL(join(ROOT, 'js/data/packbattle.js')).href);
const TRIAL_SCOPE = new Set([...trialPack().ids, ...TRIAL_LEGENDS]); // がくしゅうモードの バインダーに のる カード（おためしで 手に 入る もの）
const { BY_ID } = await import(pathToFileURL(join(ROOT, 'js/data/cards.js')).href);
const { CARD_ART } = await import(pathToFileURL(join(ROOT, 'js/data/cardart.js')).href);
const ART_CRE = Object.keys(CARD_ART).filter((id) => BY_ID[id]?.types?.includes('creature')); // イラストの ある クリーチャー（第25弾：かんたんバトルの カットイン）
const { ANTE_POOLS } = await import(pathToFileURL(join(ROOT, 'js/data/antepools.js')).href); // アンティの あいてごとの 報酬プール
// がくしゅうモードの カード（第15弾）：カードの 文・効果・キーワード・レアリティを 出さない（名前・色・イラスト・コスト・P/T だけ）
const { CARD_TEXT } = await import(pathToFileURL(join(ROOT, 'js/data/texts.js')).href);
// カードの 文の はじめの 8もじ（ルビ・きごう・空白 なし）。8もじ ない カードは ''
const ruleBit = (id) => { const t = (CARD_TEXT[id]?.text || '').replace(/（[ぁ-ゖー]+）|[*｜《》\s]/g, ''); return t.length >= 8 ? t.slice(0, 8) : ''; };
// 画面の 文字（ルビ・空白 なし）
const shownText = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].map((e) => { const c = e.cloneNode(true); c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent; }).join('').replace(/\s/g, ''), sel);
// カードの 見た目が「名前・色・イラスト・コスト・P/T だけ」か：.plain で、文・キーワード・レアリティ・タイプの ところが ない
const plainOf = (sel) => page.evaluate((q) => { const els = [...document.querySelectorAll(q)]; return { n: els.length, plain: els.filter((e) => e.classList.contains('plain')).length, extra: els.reduce((t, e) => t + e.querySelectorAll('.card-kw, .rar, .card-type, .fc-text, .fc-type, .fc-foot, .fc-rar, .detail-text, .detail-type').length, 0), name: els.every((e) => !!e.querySelector('.card-name, .fc-name')), cost: els.every((e) => !!e.querySelector('.cost')), pt: els.every((e) => !!e.querySelector('.card-pt, .fc-pt')) }; }, sel);
const isPlainOk = (r) => r.n > 0 && r.plain === r.n && r.extra === 0 && r.name && r.cost && r.pt;
const TRIES = Number(process.env.TRIES || 12);
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const browser = await chromium.launch(existsSync(CHROME) ? { executablePath: CHROME } : {});
// 第46弾：かきかえの くみたて（漢字の 3わり）は、手書きを しらべる まえからの テストでは 出さない（#dbg の window.__kkKumi＝0。file: では はじめの スクリプトから sessionStorage に かけない）。第46弾の テストで わりあい・くみたてを しらべる
{ const np = browser.newPage.bind(browser); browser.newPage = async (o) => { const p = await np(o); await p.addInitScript(() => { window.__kkKumi = 0; }); return p; }; }
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
await page.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; }); // バトルポイント（第27弾）も この page では へらない（さいごの テストで しらべる）。 // パックの あける 間（第21弾）は この page では かぞえない（さいごの テストで しらべる）
const errors = [], fails = [], outside = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', (r) => { if (!/^(file:|data:|blob:|about:)/.test(r.url()) || (r.url().startsWith('file:') && r.url().split('#')[0] !== base)) outside.push(r.url()); });
const check = (name, ok, got = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== '' ? `（${got}）` : ''}`); if (!ok) fails.push(name); };
const shot = (name) => page.screenshot({ path: `${out}/oripa_${name}.png` });
const tap = (sel) => (typeof sel === 'string' ? page.locator(sel).first() : sel).click({ timeout: 3000 }).then(() => true, (e) => { if (e.name === 'TimeoutError') return false; throw e; });
const KEY = 'motg-sansu-oripa-v1';
const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const sheetTitle = () => page.evaluate(() => document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || '');
const sheetClick = async (label) => { await page.locator(`#sheet:not([hidden]) button:has-text("${label}")`).first().click(); await page.waitForTimeout(150); };
const count = (st) => Object.values(st.cards).reduce((t, n) => t + n, 0);
const kindsOf = (st) => Object.values(st.cards).filter((n) => n > 0).length;
const peek = () => page.evaluate(() => window.__oripaTest.peek());
const poke = (o) => page.evaluate((x) => window.__oripaTest.poke(x), o);
const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ');
const SF_MULT = { 2: 4, 3: 6 }; // はんいの そと：2だん 上 4ばい・3だん 上 6ばい（docs/SANSU_ORIPA.md 13章）
const danCoin = (d) => 10 + (Math.max(1, d || 1) - 1) * 5; // だんべつの きほんの コイン
const ups = () => page.evaluate(() => window.__oripaTest.ups());
const upSeen = []; // じどうで だんが あがった ときの えんしゅつ（タップで とばす）
const skipUp = async () => { if (await page.locator('#lq-up').count()) { const u = await page.evaluate(() => { const o = document.getElementById('lq-up'); return o && { cls: o.className, t: o.innerText.replace(/\s+/g, ' '), rays: o.querySelectorAll('.gx-rays').length, cf: o.querySelectorAll('.gx-cf').length, dark: o.querySelectorAll('.gx-dark').length }; }); if (u) { upSeen.push(u); await page.click('#lq-up', { force: true }).catch(() => {}); await page.waitForTimeout(80); } } };
// がくしゅうモードの 画面の ことば（TCGモード・パック（おためし いがい）・デッキ・バトル・せいちょう などに ふれない。せいちょうポイントの ざんだか・ごほうびは よい）
const learnTexts = [];
const tcgWords = (t) => { const x = t.replace(/せいちょうポイント/g, '').replace(/かんたんバトル/g, '').replace(/おためしパック|パック（おためし）/g, ''); return (x.match(/TCG|デッキ|バトル|ショップ|せいちょう|パック|てきと|たたか/g) || []); };
const grab = async (where, sel = 'main') => { learnTexts.push({ where, t: (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ') }); };
const multOf = (q, combo) => Math.max(q.lucky ? 3 : 1, combo >= 10 ? 3 : combo >= 5 ? 2 : 1, q.tier ? SF_MULT[q.jump] || 4 : 1);
const keys = async (v) => { for (const d of String(v)) await page.click(`[data-key="${d}"]`); await page.click('[data-ent]'); };
// いまの もんだいを 出るまで まつ（入力を うけない 0.35びょうと、せいかいの あとの 1.3びょう）
// いまの もんだいが 出おわる（出しかたの えんしゅつ・せいかいの あとの 1.3びょう）まで まつ
const ready = async () => { for (let i = 0; i < 160; i++) { await skipUp(); const q = await peek(); if (q && !q.busy && !q.spin && !(await page.locator('#lq-ask').count()) && !(await page.locator('#lq-up').count())) break; await page.waitForTimeout(60); } await page.waitForTimeout(60); return peek(); };
// せいかいする。もらえる はずの コインを かえす。ask：スーパーフィーバーを きかれたら どう こたえるか（null：きかれない はず）
let asked = 0;
// 入口へ（2026-11-29 改）：ホーム（がくしゅうモード）は がくしゅう・パック（おためし）・？？？（ひらくと TCGモード）。
// せいちょう・デッキ・バトル・パック（TCG）・コレクション・もんだいは TCGモードの メニューの 中。まだ ひらいて いなければ パスワードで ひらく
const TCG_GO = ['grow', 'deck', 'battle', 'shop', 'zukan', 'quiz'];
const toHome = async () => { if (await page.locator('main.tcg-menu').count()) await page.click('main.tcg-menu .nav-back'); await page.locator('.oripa-doors').waitFor(); };
// パスワードは アプリの 中の キーボードで 打つ（OS の キーボードは つかわない）
const typePw = async (w) => { for (const k of w) await page.click(`.pop-kb [data-key="${k}"]`); };
const pwText = async () => (await page.locator('#pop-pw').textContent()).trim();
async function unlockTcg() {
  await page.click('.oripa-doors [data-go=gate]'); await typePw('nozomi'); await page.click('[data-ok]');
  await page.locator('.pop-yay').waitFor(); await page.click('.pop-yay [data-go=home]'); await page.locator('.oripa-doors').waitFor();
}
async function go(x) {
  if (TCG_GO.includes(x)) {
    if (!(await page.locator('main.tcg-menu').count())) { await toHome(); if (!(await page.locator('.oripa-doors [data-go=tcg]').count())) await unlockTcg(); await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor(); }
    return page.click(`main.tcg-menu [data-go=${x}]`);
  }
  await toHome(); await page.click(`.oripa-doors [data-go=${x}]`);
}
const gacha = async () => { for (let i = 0; i < 400 && await page.locator('.gacha').count(); i++) for (const [sel, wait] of [['[data-open]', 650], ['[data-flip]', 1100], ['.stage.shown', 400], ['[data-done]', 100]]) if (await page.locator(sel).count()) { await page.click(sel, { force: true }); await page.waitForTimeout(wait); break; } };
// ぶんしょうもんだい ② しきを つくる：文の 中の かずを タップ → きごう → かず …（terms・ops を わたせば その 式）→ できた！
async function build(q, terms = q.sol.terms, ops = q.sol.ops) {
  const used = new Set();
  for (let j = 0; j < terms.length; j++) {
    const ti = q.numToks.find(([i, n]) => n === terms[j] && !used.has(i))[0]; used.add(ti);
    await page.click(`[data-tok="${ti}"]`);
    if (j < ops.length) await page.click(`[data-bop="${ops[j]}"]`);
  }
  await page.click('[data-bok]');
}
// だんを えらんで はじめる（がくしゅうの メニューから）
async function pickDan(unit, dan) { if (await page.locator('[data-menu]').count()) await page.click('[data-menu]'); await page.click(`[data-dpick=${unit}]`); await page.click(`.lq-dans [data-dan="${dan}"]`); }
async function solve({ ask = 0 } = {}) {
  const q = await ready(); let coin = 0;
  if (q.word) {
    await page.click(`[data-tok="${q.kw[0]}"]`); coin += 10; await page.waitForTimeout(120);
    await build(q); coin += 10; await page.waitForTimeout(120);
  }
  await keys(q.ans);
  const combo = q.combo + 1; coin += danCoin(q.dan) * multOf(q, combo); // だんべつの コイン（ぶんしょうもんだいは ③ だけ）
  await page.waitForTimeout(200);
  const pops = await page.evaluate(() => [...document.querySelectorAll('#lfx .lfx-pop:not(.gp):not(.mini)')].map((p) => ({ c: p.className, t: p.innerText.replace(/\s+/g, ' '), z: getComputedStyle(document.getElementById('lfx')).zIndex })));
  // スーパーフィーバーの しつもん（1.3びょう あと）
  for (let i = 0; i < 45; i++) { await page.waitForTimeout(100); await skipUp(); if (await page.locator('#lq-ask').count()) { asked++; await page.click(`#lq-ask [data-v="${ask}"]`); await page.waitForTimeout(ask ? 2000 : 100); break; } const p = await peek(); if (p && !p.busy) break; }
  return { q, coin, combo, pops };
}

await page.goto(url);
await page.evaluate(() => localStorage.clear());
// まえの アプリの セーブ（さわらない ことを しらべる ための しるし）。合体版は キーの あたまに motg-sansu-oripa: を つける ので、ほんものの キーは じかに 書く
await page.evaluate(() => { const set = Object.getPrototypeOf(Storage.prototype.setItem) && Storage.prototype.setItem; });
await page.reload();
await page.locator('.pb-steps').waitFor();

// ---- ① タイトルと ホーム ----
const home0 = await text('main.pb');
await shot('01_home');
check('① アプリの なまえ（タイトル・ホーム）', (await page.title()) === 'Mathematics of the Gathering〜さんすうオリパ〜' && /Mathematics of the Gathering/.test(home0) && /さんすうオリパ/.test(home0));
check('① ホームに「がくしゅう」の 入口。コインと せいちょうポイントが 見える（200コイン・0）', await page.locator('.pb-steps [data-go=learn]').count() === 1 && (await text('#pb-pts')) === '200' && (await text('#pb-gp-home')) === '0' && /コイン/.test(await text('.pb-stats')) && /せいちょうポイント/.test(await text('.pb-stats')));
const gos = async () => page.locator('.pb-steps [data-go]').evaluateAll((xs) => xs.map((x) => `${x.dataset.go}${x.disabled ? '×' : ''}`).join());
const homeGos = await gos(), learnBox = await page.locator('.pop-panel.p-learn').boundingBox(), trialBox = await page.locator('.pop-panel.p-trial').boundingBox();
check('① はじめは「がくしゅうモード」：ホームの パネルは がくしゅう・パック（おためし）・カードバインダー・かんたんバトル・？？？ の 5つ だけ（せいちょう・デッキ・バトル などは ない）。がくしゅうが いちばん 上・いちばん 大きい。モードの なまえ・ぜんがめんの ボタンが ある', homeGos === 'learn,trial,binder,easy,gate' && learnBox.y < trialBox.y && learnBox.height > trialBox.height && (await text('.pop-mode')) === 'がくしゅうモード' && await page.locator('.oripa-full').count() === 1 && /？？？/.test(await text('[data-go=gate]')), JSON.stringify({ homeGos, learnBox, trialBox }));
check('① がくしゅうモードの みためは ポップ（ドットでは ない）', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'pop' && (await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.pop-panel')).borderTopLeftRadius))) >= 20);
check('① はじめは「がくしゅう」が つぎ。ことばは「コイン」（「P」「ポイント」と 言わない。せいちょうポイントは べつ）', (await page.evaluate(() => document.querySelector('.pb-steps .next')?.dataset.go)) === 'learn' && !/\dP\b/.test(home0) && !/(?<!せいちょう)ポイント/.test(home0.replace(/\d+ポイント|せいちょうポイント ?\d* ?ポイント/g, '')), home0.slice(0, 60));
check('① ファイル版（GAS で ない）では 出席番号を きかない・「ばんごうを かえる」「先生用」は 出ない（第19弾）', await page.locator('.cn-pick, [data-cno], [data-teacher]').count() === 0 && !(await page.evaluate(() => Object.keys(localStorage).some((k) => /:no$/.test(k)))));
let s = await state();
await grab('ホーム（まだ ひらく まえ）');
// おと：はじめての ときは「なし」。きりかえは のこる（よみこみなおしても）
const snd0 = await text('main [data-snd]'), sndKey0 = await page.evaluate(() => Object.keys(localStorage).filter((k) => /sound/.test(k)));
await page.click('main [data-snd]'); const snd1 = await text('main [data-snd]');
await page.reload(); await page.locator('.pb-steps').waitFor(); const snd2 = await text('main [data-snd]');
await page.click('main [data-snd]'); await page.reload(); await page.locator('.pb-steps').waitFor(); const snd3 = await text('main [data-snd]');
check('① おと：はじめての ときは「おと なし」。きりかえると「あり」に なり、よみこみなおしても のこる（もどすと「なし」も のこる）', /おと なし/.test(snd0) && sndKey0.length === 0 && /おと あり/.test(snd1) && /おと あり/.test(snd2) && /おと なし/.test(snd3), [snd0, snd1, snd2, snd3, sndKey0].join(' / '));
await page.click('[data-reset]'); await page.waitForTimeout(150); learnTexts.push({ where: 'ホームの「はじめから やりなおす」', t: await text('#sheet .sheet-body') }); await sheetClick('やめる');
check('① セーブ：この アプリ だけの キー。がくしゅうの すすみ・コイン・せいちょうポイント・カード・デッキ', s && s.oripa === 1 && s.pts === 200 && s.gp === 0 && s.open === 1 && s.learn && s.tot?.c === 200 && s.tot?.g === 0 && s.days && !Object.keys(s.days).length && Object.keys(s.learn.units).join() === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && ['add', 'sub', 'chain', 'mix', 'word', 'mul', 'hyaku', 'flash', 'nanpure', 'ord'].every((u) => s.learn.units[u].dan === 1) && JSON.stringify(s.learn.units.hyaku.bt) === '{}' && count(s) === 14 && s.decks.length === 1 && s.tcg === 0);

// ---- ①b パック（おためし）：がくしゅうモードで ほんものの パックを 買う ----
await go('trial'); await page.locator('.pop-trial').waitFor(); await shot('01b_trial'); await grab('パック（おためし）');
const trialPool = /もって いる \d+ \/ (\d+)しゅるい/.exec(await text('.pop-trial'))?.[1];
check('①b まとめ開封の ボタン（×5・×10・×20・×30・×40・×50。第33弾）が ある。コインが たりない（200）ので どれも おせない', (await page.locator('.pop-trial [data-buyn=trial]').evaluateAll((xs) => xs.map((x) => `${x.dataset.n}${x.disabled ? '×' : ''}`).join())) === '5×,10×,20×,30×,40×,50×');
check('①b パック（おためし）：出るのは「おためしパック」1しゅるい だけ（ほかの パックの 行・ロックの 行・ほかの パックの ちゅうい書きは ない）。中身は みならい・第1弾・第2弾 あわせて 252しゅるい。1つ 100コイン。みためは ポップ', (await page.locator('[data-buy]').evaluateAll((xs) => xs.map((x) => x.dataset.buy).join())) === 'trial' && await page.locator('.pop-trial .pop-pack').count() === 1 && /おためしパック/.test(await text('.pop-trial .pop-pack')) && !/ほかの パック|ロック|せいちょう|第1弾|みならい/.test(await text('.pop-trial')) && await page.locator('.pop-trial .zk-note').count() === 0 && trialPool === '252' && /100コイン/.test(await text('.pop-trial')) && (await page.evaluate(() => document.documentElement.dataset.theme)) === 'pop', `${trialPool}・${(await text('.pop-trial')).slice(0, 120)}`);
await page.click('[data-buy=trial]'); const trialT = await text('#sheet .sheet-body'); await sheetClick('あける');
// おためしの あけかた：ふつうより はで（lavish）。レジェンドは くらく なって ため → 光の すじ・「レジェンド ゲット！！」・かみふぶき・ゆれ（4px・0.3びょう）
const fx = { lavish: await page.locator('main.gacha.lavish').count(), dark: 0, big: 0, rays: 0, cf: 0, shake: '', legend: 0 }, legArt = [], trialPlain = { big: [], grid: null };
for (let i = 0; i < 400 && await page.locator('.gacha').count(); i++) {
  const seen = await page.evaluate(() => ({ dark: !!document.querySelector('.gx-dark'), big: !!document.querySelector('.gx-big'), rays: !!document.querySelector('.gx-rays'), cf: !!document.querySelector('.gx-cf'), legend: !!document.querySelector('.big-card.legend'), art: (() => { const c = document.querySelector('.big-card.legend'); if (!c) return null; const im = c.querySelector('.fc-art.has-img img'); return { id: c.dataset.card, img: im ? `${im.getAttribute('src').slice(0, 22)} ${im.naturalWidth}x${im.naturalHeight} ${im.complete}` : '' }; })(), shake: document.querySelector('main.gacha.gx-shake') ? getComputedStyle(document.querySelector('main.gacha.gx-shake')).animationDuration : '' }));
  for (const k of ['dark', 'big', 'rays', 'cf', 'legend']) if (seen[k]) fx[k]++;
  if (seen.shake) fx.shake = seen.shake;
  // おためしの レジェンド（20まい）は イラスト つき：大きい リビールで 絵の わくに その 絵（160×120）が 出る（おなじ しゅんかんに しらべる）
  if (seen.art) legArt.push(seen.art);
  if (await page.locator('.big-card .fcard').count()) { const id = await page.locator('.big-card').first().getAttribute('data-card'); trialPlain.big.push({ id, r: await plainOf('.big-card .fcard'), bit: ruleBit(id), shown: await shownText('.big-card') }); }
  if (await page.locator('.pack-grid .card').count() && !trialPlain.grid) trialPlain.grid = await plainOf('.pack-grid .card');
  let did = false;
  for (const [sel, wait] of [['[data-open]', 900], ['[data-flip]', 250], ['.stage.shown', 400], ['[data-done]', 100]]) if (await page.locator(sel).count()) { await page.click(sel, { force: true }); await page.waitForTimeout(wait); did = true; break; }
  if (!did) await page.waitForTimeout(150);
}
const sT = await state();
const trialLeg = Object.keys(sT.trial?.got || {}).filter((id) => TRIAL_IDS.includes(id));
const artOk = (a) => a.img === 'data:image/png;base64, 160x120 true'; // 出る レジェンドは ぜんぶ イラスト つき（とくべつ枠 20まい・中身の レジェンド 22まい）
check('①b おためしの 大きい リビール：とくべつ枠の レジェンド（イラスト つき 20まい）は イラスト（160×120 の PNG）が 出る。中身から 出た レジェンドも イラスト つき', trialLeg.length >= 1 && legArt.some((a) => TRIAL_IDS.includes(a.id)) && legArt.every(artOk), JSON.stringify({ trialLeg, legArt: [...new Map(legArt.map((a) => [a.id, a])).values()] }));
check('①b おためしの あけかた：ふつうより はで（くらく なる・光の すじ・かみふぶき）。はじめての おためしは かならず レジェンド →「レジェンド ゲット！！」・ゆれは 0.3びょう', fx.lavish === 1 && fx.dark > 0 && fx.rays > 0 && fx.cf > 0 && fx.big > 0 && fx.legend > 0 && fx.shake === '0.3s', JSON.stringify(fx));
check('①b おためしの きろく：1パックめ・レジェンドが 出た（miss 0）・出た 8まいは trial.got に（パックの 解放には かぞえない）。パックの 解放は かわらない', sT.trial?.n === 1 && sT.trial.miss === 0 && Object.values(sT.trial.got).reduce((t, x) => t + x, 0) === 8 && Object.keys(sT.packs || {}).length === 0, JSON.stringify(sT.trial));
check('①b おためしで 買う：コインが 100 へって、カードが 8まい ふえる（ほんものの コレクションに 入る）。あけおわると おためしの 画面に もどる', sT.pts === 100 && count(sT) === 22 && sT.opened === 1 && await page.locator('.pop-trial').count() === 1 && /200コイン − 100コイン ＝ 100コイン/.test(trialT.replace(/\s/g, ' ')) && (await text('#pb-pts')) === '100', `${trialT.slice(0, 60)}・${sT.pts}・${count(sT)}`);
{ const bad = trialPlain.big.filter((x) => !isPlainOk(x.r) || (x.bit && x.shown.includes(x.bit)));
  check('①b おためしの 開封（がくしゅうモード）：大きい カードも 結果の ならびも 名前・色・イラスト・コスト・P/T だけ（カードの 文・キーワード・レアリティは 出ない。「NEW」などの 画面の 文字は そのまま）', trialPlain.big.length >= 1 && !bad.length && !!trialPlain.grid && isPlainOk(trialPlain.grid), JSON.stringify({ n: trialPlain.big.length, bad: bad.slice(0, 2), grid: trialPlain.grid })); }
await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
check('①b ホームの カード数も ふえて いる（TCGモードが ひらいても その まま つかえる）', /22/.test(await text('.pb-stats')));
// ---- ①c がくしゅうモード（まだ TCGモードが ひらく まえ）の「カードバインダー」：TCGモードと おなじ バインダー。TCGモードに ふれない ----
await page.click('.oripa-doors [data-go=binder]'); await page.locator('.binder').waitFor(); await shot('01c_binder_learn');
const bl0 = { h: await text('.bd-top h2'), back: await text('.nav-row [data-back]'), rate: await text('#bd-rate'), jumps: await page.locator('.bd-jump').count() };
await grab('カードバインダー（ひょうし）');
await page.click('[data-next]'); await page.waitForTimeout(120); learnTexts.push({ where: 'カードバインダー（ページ：カードの 文 いがい）', t: await page.evaluate(() => { const c = document.querySelector('main').cloneNode(true); c.querySelectorAll('.card').forEach((x) => x.remove()); return c.innerText.replace(/\s+/g, ' '); }) });
const bl1 = { pockets: await page.locator('.bd-grid > .bd-pocket').count(), has: await page.locator('.bd-pocket.has').count() };
for (let i = 0; i < 30 && !(await page.locator('.bd-pocket.has').count()); i++) await page.click('[data-next]');
await page.locator('.bd-pocket.has').first().click(); await page.waitForTimeout(250);
learnTexts.push({ where: 'カードバインダー（大きく 見る：カードの 文 いがい）', t: await page.evaluate(() => { const c = document.querySelector('#sheet:not([hidden])').cloneNode(true); c.querySelectorAll('.fcard, .card').forEach((x) => x.remove()); return c.innerText.replace(/\s+/g, ' '); }) });
const bl2 = await page.locator('#sheet:not([hidden]) .fcard').count();
{ const pk = await plainOf('#bd-page .bd-pocket.has .card'), big = await plainOf('#sheet:not([hidden]) .fcard');
  // ルールテキストの ある カードを 1まい：大きく 見ても 文が 出ない
  const withText = await page.evaluate((ids) => [...document.querySelectorAll('#bd-page .bd-pocket.has')].map((x) => x.dataset.card).find((id) => ids.includes(id)) || null, Object.keys(CARD_TEXT).filter((id) => ruleBit(id)));
  let bigT = null;
  if (withText) { await sheetClick('バインダーに もどる'); await page.click(`.bd-pocket[data-card="${withText}"]`); await page.waitForTimeout(250); bigT = { id: withText, bit: ruleBit(withText), shown: await shownText('#sheet:not([hidden]) .sheet-body'), r: await plainOf('#sheet:not([hidden]) .fcard') }; }
  check('①c がくしゅうモードの バインダー：ポケットも 大きい 表示も 名前・色・イラスト・コスト・P/T だけ（カードの 文・キーワード・レアリティは 出ない）', isPlainOk(pk) && isPlainOk(big) && (!bigT || (isPlainOk(bigT.r) && !bigT.shown.includes(bigT.bit))), JSON.stringify({ pk, big, bigT: bigT && { id: bigT.id, bit: bigT.bit, hit: bigT.shown.includes(bigT.bit) } })); }
await sheetClick('バインダーに もどる');
await page.click('.nav-row [data-back]'); await page.locator('.oripa-doors').waitFor();
const stB = await state();
check('①c がくしゅうモード（TCGモードが ひらく まえ）から カードバインダーが ひらける。TCGモードと おなじ バインダー（ひょうしの 所持率・9ポケット・大きく 見る）で、おためしで あつめた カードが 見られる。「ホームへ」で もどる', !stB.tcg && bl0.h === 'カードバインダー' && /ホームへ/.test(bl0.back) && new RegExp(`^${[...TRIAL_SCOPE].filter((id) => stB.cards[id] > 0).length} / ${TRIAL_SCOPE.size}しゅるい`).test(bl0.rate) && bl0.jumps === 0 && bl1.pockets === 9 && bl2 === 1 && (await gos()) === 'learn,trial,binder,easy,gate', JSON.stringify({ bl0, bl1, bl2 }));
// がくしゅうモードの バインダーは おためしで 手に 入る カード だけ（ふつうの 枠の プール ＋ とくべつ枠の レジェンド 20しゅ）。ぶんぼも その かず
{
  await page.click('.oripa-doors [data-go=binder]'); await page.locator('.binder').waitFor();
  const rate = await page.evaluate(() => { const m = /(\d+) \/ (\d+)/.exec(document.getElementById('bd-rate').innerText); return m && [+m[1], +m[2]]; });
  const sets = await page.locator('.bd-jump').count(), ids = [], pagesIds = [];
  for (let i = 0; i < 80 && !(await page.locator('[data-next]').isDisabled()); i++) { await page.click('[data-next]'); const pi = await page.locator('.bd-pocket[data-card], .bd-pocket[data-empty]').evaluateAll((xs) => xs.map((x) => x.dataset.card || x.dataset.empty)); pagesIds.push(pi); ids.push(...pi); }
  const outside = ids.filter((id) => !TRIAL_SCOPE.has(id)), stS = await state(), ownIn = [...TRIAL_SCOPE].filter((id) => stS.cards[id] > 0).length;
  check(`①c がくしゅうモードの バインダーは おためしパックで 手に 入る カード だけ（みならい・第1弾・第2弾の プール ＋ とくべつ枠の 番外編 レジェンド 12しゅ ＝ ${TRIAL_SCOPE.size}しゅるい）。プールの そとの カードは のらない。所持率の ぶんぼも ${TRIAL_SCOPE.size}`, !!rate && rate[1] === TRIAL_SCOPE.size && rate[0] === ownIn && outside.length === 0 && new Set(ids).size === TRIAL_SCOPE.size && ids.length === TRIAL_SCOPE.size, JSON.stringify({ rate, n: ids.length, outside: outside.slice(0, 5) }));
  // セットごとの ページわけ なし：ぜんぶを つづけて 9ポケットずつ（さいごの ページ いがいは ぜんぶ 9まい）。セットの きれめでも ページを かえない（1ページに 2つの セットの カードが ならぶ）。ひょうしに セットの もくじ なし
  const setOf = (id) => packsFor().find((p) => p.ids.includes(id))?.id;
  const mixed = pagesIds.filter((pi) => new Set(pi.map(setOf)).size >= 2);
  const p1n = packsFor().find((p) => p.id === 'p1').ids.filter((id) => TRIAL_SCOPE.has(id)).length;
  const brk = pagesIds.findIndex((pi) => pi.some((id) => setOf(id) !== 'p1')); // みならいの おわる ページ
  check('①c がくしゅうモードの バインダーは セットごとの ページわけ なし：セットの きれめで ページを かえず つづけて 9ポケットずつ（みならいの さいごと 第1弾の はじめが おなじ ページ）。ひょうしに セットの もくじ なし（所持率・まい数は ある）', sets === 0 && pagesIds.length === Math.ceil(TRIAL_SCOPE.size / 9) && pagesIds.slice(0, -1).every((pi) => pi.length === 9) && mixed.length >= 1 && brk === Math.floor((p1n - 1) / 9) && pagesIds[brk].some((id) => setOf(id) === 'p1') && pagesIds[brk].some((id) => setOf(id) === 's1'), JSON.stringify({ sets, pages: pagesIds.length, mixed: mixed.length, brk, p1n, brkSets: pagesIds[brk]?.map(setOf).join(',') }));
  await page.click('.nav-row [data-back]'); await page.locator('.oripa-doors').waitFor();
}


// ---- ①d かんたんバトル（がくしゅうモードの 中。TCGモードが ひらく まえでも あそべる。2026-11-30）----
{
  const { EASY_FOES } = await import(pathToFileURL(join(ROOT, 'js/engine/easy.js')).href);
  const isCr = (id) => !!BY_ID[id]?.types?.includes('creature');
  const eb = (f, a) => page.evaluate(f, a);
  const ebs = () => eb(() => { const s = globalThis.__eb?.s; return s && { turn: s.turn, who: s.who, over: s.over, P: { life: s.P.life, mana: s.P.mana, max: s.P.max, hand: s.P.hand.length, deck: s.P.deck.length, bf: s.P.bf.map((c) => ({ uid: c.uid, id: c.id, fresh: c.fresh, tapped: c.tapped, p: c.p, t: c.t })) }, E: { life: s.E.life, mana: s.E.mana, max: s.E.max, bf: s.E.bf.length } }; });
  // あいての ターンを すすめる（ブロックを きかれたら answer で こたえる）。きみの ターンか けっかの 画面まで
  const waitMine = async (answer = 'ブロック しない') => { const asked = []; for (let i = 0; i < 300; i++) { if (await page.locator('#sheet:not([hidden]) .eb-ask').count()) { asked.push(await text('#sheet:not([hidden]) .sheet-body')); await sheetClick(answer); continue; } if (await page.locator('.eb-end').count()) break; const st = await ebs(); if (st && st.who === 'P' && !(await page.locator('[data-end]').isDisabled().catch(() => true))) break; await page.waitForTimeout(50); } return asked; };
  const pts0 = (await state()).pts;
  await page.click('.oripa-doors [data-go=easy]'); await page.locator('.eb-menu').waitFor(); await shot('01d_easy_menu');
  const m0 = { foes: await page.locator('.eb-foe').count(), dis: await page.locator('.eb-foe:disabled').count(), names: await page.locator('.eb-foe .st-title').evaluateAll((xs) => xs.map((x) => x.innerText.replace(/\s+/g, ' '))), faces: await page.locator('.eb-foe img.pb-face').evaluateAll((xs) => xs.map((x) => x.naturalWidth)) };
  const menuT = await text('main');
  check('①d がくしゅうモードの ホームの「かんたんバトル」から 入れる（TCGモードは まだ ひらいて いない）。あいては ステージ 1 の 3人（顔グラ つき）。デッキを えらぶ まえは たたかえない。「TCGモード」の ことばは 出ない', (await state()).tcg === 0 && m0.foes === 3 && m0.dis === 3 && m0.names.join() === EASY_FOES.map((f) => f.who).join() && m0.faces.every((w) => w === 96) && !/TCG/.test(menuT), JSON.stringify(m0));
  // デッキを えらぶ：クリーチャー だけ えらべる（ほかは グレーで おせない）
  await page.click('[data-pick]'); await page.locator('.eb-pickscr').waitFor(); await shot('01d_easy_pick');
  const pk = await page.evaluate(() => ({ on: [...document.querySelectorAll('.eb-opt[data-id]')].map((x) => [x.dataset.id, x.disabled]), no: [...document.querySelectorAll('.eb-opt.eb-no')].map((x) => [x.dataset.no, x.disabled, getComputedStyle(x).filter]) }));
  const stP = await state(), ownIn = [...TRIAL_SCOPE].filter((id) => stP.cards[id] > 0);
  const pickPlain = await plainOf('.eb-opt .card');
  check('①d かんたんバトルの デッキを えらぶ：カードは 名前・色・イラスト・コスト・P/T だけ（クリーチャー いがいの P/T は「—」）', isPlainOk(pickPlain) && (await page.locator('.eb-opt.eb-no .card-pt').evaluateAll((xs) => xs.every((x) => x.textContent.trim() === '—'))), JSON.stringify(pickPlain));
  check('①d デッキを えらぶ：もって いる カード（がくしゅうモードの バインダーと おなじ はんい）を ならべ、クリーチャーは えらべる・クリーチャー いがいは グレーで えらべない', pk.on.length + pk.no.length === ownIn.length && pk.on.every(([id, d]) => isCr(id) && !d) && pk.no.length > 0 && pk.no.every(([id, d, f]) => !isCr(id) && d && /grayscale/.test(f)), JSON.stringify({ on: pk.on.length, no: pk.no.length, own: ownIn.length }));
  const picks = pk.on.map(([id]) => id).slice(0, 6);
  for (const id of picks.slice(0, 5)) await page.click(`.eb-opt[data-id="${id}"]`);
  const ok5 = !(await page.locator('[data-ok]').isDisabled());
  await page.click(`.eb-opt[data-id="${picks[5]}"]`); const six = await page.locator('.eb-opt.on').count();
  await page.click(`.eb-opt[data-id="${picks[0]}"]`); const ok4 = await page.locator('[data-ok]').isDisabled();
  await page.waitForTimeout(600); await page.click(`.eb-opt[data-id="${picks[0]}"]`);
  await page.click('[data-ok]'); await page.locator('.eb-menu').waitFor();
  const stK = await state();
  check('①d 5しゅるい えらぶと「けってい」できる（6しゅるいめは えらべない・4しゅるいでは けってい できない）。えらんだ 5しゅるいは セーブに のこる。たたかえる ように なる', ok5 && six === 5 && ok4 && stK.easy?.pick?.length === 5 && stK.easy.pick.every(isCr) && await page.locator('.eb-foe:disabled').count() === 0 && await page.locator('.eb-mini').count() === 5, JSON.stringify({ ok5, six, ok4, pick: stK.easy?.pick }));
  await page.reload(); await page.locator('.oripa-doors').waitFor(); await page.click('.oripa-doors [data-go=easy]'); await page.locator('.eb-menu').waitFor();
  check('①d よみこみなおしても えらんだ デッキの まま', await page.locator('.eb-mini').count() === 5 && await page.locator('.eb-foe:disabled').count() === 0);
  // バトル（いちばん やさしい あいて）：はじめ
  await page.locator('.eb-foe').nth(0).click(); await page.locator('.eb-battle').waitFor(); await shot('01d_easy_battle');
  const b1 = await ebs();
  check('①d バトルの はじめ：ライフ じぶん 10・あいて 8（やさしい）。デッキは 10まい（手札 3まい ＋ ターンの はじめに 1まい ひく → 手札 4・のこり 6）。マナ 1/1・ターン 1/10', b1.P.life === 10 && b1.E.life === EASY_FOES[0].life && b1.E.life === 8 && b1.P.hand === 4 && b1.P.deck === 6 && b1.P.mana === 1 && b1.P.max === 1 && b1.turn === 1 && /1 \/ 10/.test(await text('#eb-turn')), JSON.stringify(b1));
  // カードの くわしく：名前・色・イラスト・コスト・P/T だけ（カードの 文は 出ない ので「パワーと タフネスだけ」の ちゅうい書きも ない）
  const hid = await eb(() => globalThis.__eb.s.P.hand[0].id);
  await page.locator('#eb-hand .eb-info').first().click(); await page.waitForTimeout(200);
  const det = await text('#sheet:not([hidden]) .sheet-body'), detF = await plainOf('#sheet:not([hidden]) .fcard'), detS = await shownText('#sheet:not([hidden]) .sheet-body');
  await sheetClick('とじる');
  const hand = await plainOf('#eb-hand .eb-card .card'), field = await plainOf('#eb-pfield .eb-card .card, #eb-efield .eb-card .card');
  check('①d かんたんバトルの カード（手札・カードの くわしく）：名前・色・イラスト・コスト・P/T だけ（カードの 文・キーワード・レアリティは 出ない）。「パワーと タフネスだけ つかうよ」の ちゅうい書きも ない', isPlainOk(detF) && isPlainOk(hand) && (field.n === 0 || isPlainOk(field)) && !/パワーと タフネスだけ/.test(det) && (!ruleBit(hid) || !detS.includes(ruleBit(hid))), JSON.stringify({ detF, hand, det: det.slice(0, 60) }));
  // マナが たりない カードは 出せない。出せる カードを 出す
  const mana = await eb(() => { const s = globalThis.__eb.s; return s.P.hand.map((c) => c.cost); });
  // 出せる カードが 手札に ない ときは、コスト 1 の カードを 手札に 入れる（テストの ため）
  if (!mana.some((c) => c <= 1)) await eb(() => { const B = globalThis.__eb; const c = B.s.P.hand[0]; c.cost = 1; B.render(); });
  const big = await eb(() => globalThis.__eb.s.P.hand.find((c) => c.cost > 1)?.uid);
  if (big) { await page.click(`#eb-hand .eb-card[data-uid="${big}"] .eb-main`); await page.waitForTimeout(100); }
  const stillBig = big ? await page.locator(`#eb-hand .eb-card[data-uid="${big}"]`).count() : 1;
  const one = await eb(() => globalThis.__eb.s.P.hand.find((c) => c.cost <= 1).uid);
  await page.click(`#eb-hand .eb-card[data-uid="${one}"] .eb-main`); await page.waitForTimeout(150);
  const b2 = await ebs();
  // 出た ターンは こうげき できない
  await page.click(`#eb-pfield .eb-card[data-uid="${one}"] .eb-main`); await page.waitForTimeout(150);
  const toastT = await page.evaluate(() => document.getElementById('toast')?.textContent || ''), b3 = await ebs();
  check('①d コストぶんの マナで 出す（マナ 1 → 0）。マナが たりない カードは 出せない。出た ターンの クリーチャーは こうげき できない（タップしても こうげき しない）', stillBig === 1 && b2.P.mana === 0 && b2.P.bf.some((c) => c.uid === one && c.fresh) && /出た ターンは こうげき できない/.test(toastT) && b3.E.life === 8 && !b3.P.bf.find((c) => c.uid === one).tapped, JSON.stringify({ b2, toastT }));
  // ターンを おわる → あいての ターン → ターン 2（マナ 2/2）→ ターン 3（3/3）
  await page.click('[data-end]'); await waitMine();
  const t2 = await ebs();
  const alive = t2.P.bf.find((c) => c.uid === one);
  let atkOk = 'none';
  if (alive && !t2.over) {
    await eb(() => { const B = globalThis.__eb; B.s.E.bf.length = 0; B.render(); }); // ブロックされない ように
    await page.click(`#eb-pfield .eb-card[data-uid="${one}"] .eb-main`); await page.waitForTimeout(300);
    const t2b = await ebs(); atkOk = t2b.E.life === t2.E.life - alive.p && t2b.P.bf.find((c) => c.uid === one).tapped ? 'ok' : JSON.stringify(t2b);
  }
  await page.click('[data-end]'); await waitMine();
  const t3 = await ebs();
  check('①d ターンの はじめに 最大マナが 1 ふえて、マナは ぜんぶ もどる（ターン 2 → 2/2、ターン 3 → 3/3）。つぎの ターンには こうげき できる（ブロック されなければ あいての ライフが パワーぶん へる）', t2.turn === 2 && t2.P.max === 2 && t2.P.mana === 2 && t3.turn === 3 && t3.P.max === 3 && t3.P.mana === 3 && (atkOk === 'ok' || !alive), JSON.stringify({ t2: { turn: t2.turn, max: t2.P.max, mana: t2.P.mana }, t3: { turn: t3.turn, max: t3.P.max }, atkOk }));
  // ブロックの ながれ：あいての こうげき → ブロックするか きかれる → ブロック → たがいに ダメージ（タフネス いじょうで たおれる）
  await eb(() => { const B = globalThis.__eb, s = B.s; s.P.bf.length = 0; s.E.bf.length = 0; s.E.hand.length = 0; s.E.deck.length = 0; s.P.life = 10; s.E.life = 8;
    s.P.bf.push({ uid: 9001, id: 'G11', side: 'P', cost: 5, p: 5, t: 5, dmg: 0, tapped: false, fresh: false, blocked: false }, { uid: 9002, id: 'G01', side: 'P', cost: 1, p: 1, t: 1, dmg: 0, tapped: false, fresh: false, blocked: false });
    s.E.bf.push({ uid: 9101, id: 'R12', side: 'E', cost: 2, p: 2, t: 2, dmg: 0, tapped: false, fresh: false, blocked: false }, { uid: 9102, id: 'R03', side: 'E', cost: 3, p: 2, t: 2, dmg: 0, tapped: false, fresh: false, blocked: false }); B.render(); });
  await page.click('[data-end]');
  await page.locator('#sheet:not([hidden]) .eb-ask').waitFor();
  const ask1 = { t: await text('#sheet:not([hidden]) .sheet-body'), opts: await page.locator('#sheet:not([hidden]) .sheet-body button').evaluateAll((xs) => xs.map((x) => x.innerText.replace(/\s+/g, ' '))) };
  await shot('01d_easy_block');
  await page.locator('#sheet:not([hidden]) button:has-text("で ブロック（5/5）")').click(); await page.waitForTimeout(150);
  await page.locator('#sheet:not([hidden]) .eb-ask').waitFor();
  const ask2 = await page.locator('#sheet:not([hidden]) .sheet-body button').evaluateAll((xs) => xs.map((x) => x.innerText.replace(/\s+/g, ' ')));
  await sheetClick('ブロック しない');
  await waitMine();
  const bk = await ebs();
  check('①d ブロック：あいてが こうげき して くると、ブロックするか きかれる（じぶんの クリーチャー ＋「ブロック しない」）。5/5 で 2/2 を ブロック → 2/2 が たおれ、5/5 は のこる。1体が ブロック できるのは 1回（2体めの ときは のこりの 子だけ）。ブロック しないと ライフが パワーぶん へる', /こうげきして きた/.test(ask1.t) && ask1.opts.length === 3 && ask1.opts.some((o) => /ブロック しない/.test(o)) && ask2.length === 2 && bk.P.bf.some((c) => c.uid === 9001) && bk.P.life === 8 && (await eb(() => globalThis.__eb.s.E.bf.filter((c) => c.uid >= 9101).length)) === 1, JSON.stringify({ ask1, ask2, life: bk.P.life }));
  // かち：あいての ライフを 0 に → ＋30コイン
  await eb(() => { const B = globalThis.__eb, s = B.s; s.E.life = 2; s.E.bf.length = 0; B.render(); });
  await page.click('#eb-pfield .eb-card[data-uid="9001"] .eb-main');
  await page.locator('.eb-end').waitFor(); await shot('01d_easy_win');
  const w1 = { r: await text('#eb-result'), rw: await text('#eb-reward'), st: await state() };
  check('①d かち：あいての ライフを 0 に したら かち。ごほうびは コインだけ（やさしい ＋30）。カード・せいちょうポイントは ふえない', w1.r === 'かった！' && /＋30コイン/.test(w1.rw) && w1.st.pts === pts0 + 30 && w1.st.easy.wins.kh1 === 1 && w1.st.gp === stK.gp && count(w1.st) === count(stK), JSON.stringify({ r: w1.r, rw: w1.rw, pts: w1.st.pts, pts0 }));
  // まけ：じぶんの ライフが 0 → コインは ふえない
  await page.click('[data-again]'); await page.locator('.eb-battle').waitFor();
  await eb(() => { const B = globalThis.__eb, s = B.s; s.P.life = 1; s.P.bf.length = 0; s.E.bf.push({ uid: 9201, id: 'R12', side: 'E', cost: 2, p: 2, t: 2, dmg: 0, tapped: false, fresh: false, blocked: false }); B.render(); });
  await page.click('[data-end]'); await page.locator('.eb-end').waitFor(); await shot('01d_easy_lose');
  const l1 = { r: await text('#eb-result'), st: await state() };
  check('①d まけ：じぶんの ライフが 0 で まけ。コインは ふえない', l1.r === 'まけちゃった…' && l1.st.pts === pts0 + 30 && l1.st.easy.wins.kh1 === 1, JSON.stringify({ r: l1.r, pts: l1.st.pts }));
  // 10ターン：おわった ときに ライフの 多い ほうの かち（おなじは クリア）。いちばん つよい あいて（＋80）
  await page.click('[data-menu]'); await page.locator('.eb-menu').waitFor();
  const judge = async (n, pl, el) => { await page.locator('.eb-foe').nth(n).click(); await page.locator('.eb-battle').waitFor();
    await eb(([pl, el]) => { const B = globalThis.__eb, s = B.s; s.turn = 10; s.P.life = pl; s.E.life = el; s.P.bf.length = 0; s.E.bf.length = 0; s.E.hand.length = 0; s.E.deck.length = 0; B.render(); }, [pl, el]);
    await page.click('[data-end]'); await waitMine(); await page.locator('.eb-end').waitFor();
    const r = { r: await text('#eb-result'), j: await page.locator('.eb-judge').count() ? await text('.eb-judge') : '', rw: await text('#eb-reward'), st: await state() };
    await page.click('[data-menu]'); await page.locator('.eb-menu').waitFor(); return r; };
  const j1 = await judge(2, 6, 6), j2 = await judge(1, 3, 5), j3 = await judge(1, 7, 5);
  check('①d 10ターン おわり：ライフが おなじ ＝ クリア（いちばん つよい あいて ＋80コイン）・すくない ＝ まけ・多い ＝ かち（ふつうの あいて ＋50コイン）', j1.r === 'かった！' && /10ターン おわり/.test(j1.j) && /おなじ/.test(j1.j) && /＋80コイン/.test(j1.rw) && j1.st.pts === pts0 + 110 && j2.r === 'まけちゃった…' && j2.st.pts === pts0 + 110 && j3.r === 'かった！' && /＋50コイン/.test(j3.rw) && j3.st.pts === pts0 + 160 && j3.st.easy.wins.kh3 === 1 && j3.st.easy.wins.pb1 === 1 && j3.st.tcg === 0 && j3.st.gp === stK.gp, JSON.stringify({ j1: [j1.r, j1.j, j1.rw], j2: [j2.r, j2.j], j3: [j3.r, j3.rw], pts: j3.st.pts }));
  check('①d かんたんバトルの 画面に「TCGモード」の ことばが 出ない', !/TCG/.test(await text('main')) && !/TCG/.test(menuT));
  // ---- 第25弾：かんたんバトルの カットイン・むらさきの まるの コストを なくす ----
  {
    await page.locator('.eb-foe').first().click(); await page.locator('.eb-battle').waitFor();
    const costB = await page.locator('.eb-battle .eb-cost').count(), cardCost = await page.locator('#eb-hand .eb-card .card').first().evaluate((c) => !!c.querySelector('.card-cost, .cost, [class*="cost"]'));
    const [A1, A2, A3] = ART_CRE;
    const cut = () => page.evaluate(() => { const c = document.getElementById('cutin'); return c && { cls: c.className, id: c.dataset.card, t: c.innerText.replace(/\s+/g, ' '), img: !!c.querySelector('.ci-art img'), tf: getComputedStyle(c.querySelector('.ci-art img')).transform }; });
    const mk = (uid, id, side) => ({ uid, id, side, cost: 0, p: 2, t: 2, dmg: 0, tapped: false, fresh: true, blocked: false });
    // じぶんの カード：てふだから 出す → 金の 帯・そのままの むき・名前 だけ
    await eb(([c]) => { const B = globalThis.__eb, s = B.s; window.__cutLog = []; s.P.bf.length = 0; s.E.bf.length = 0; s.who = 'P'; s.P.mana = 5; s.P.hand.unshift(c); B.render(); }, [mk(9301, A1, 'P')]);
    await page.click('#eb-hand [data-act="9301"]'); await page.locator('#cutin').waitFor({ timeout: 3000 }).catch(() => {});
    const own = await cut();
    await shot('25_easy_cutin_own');
    await page.click('#cutin'); await page.waitForTimeout(150);
    const ownLog = await page.evaluate(() => window.__cutLog.slice());
    // CPU の カード：場に 出る → 赤／紫の 帯・左右 はんてん。タップ しなければ じぶんで きえる
    await eb(([c]) => { const B = globalThis.__eb; B.s.E.bf.push(c); B.render(); }, [mk(9302, A2, 'E')]);
    await page.locator('#cutin').waitFor({ timeout: 3000 }).catch(() => {});
    const foe = await cut();
    await shot('25_easy_cutin_foe');
    await page.waitForFunction(() => !document.getElementById('cutin'), null, { timeout: 4000 }).catch(() => {});
    // おなじ カードは かた がわ 1回：もう 1まい 出しても・かきなおしても 出ない（あいての がわで おなじ カードなら べつ）
    await eb(([a, b]) => { const B = globalThis.__eb; B.s.P.bf.push(a); B.render(); B.render(); B.s.E.bf.push(b); B.render(); }, [mk(9303, A1, 'P'), mk(9304, A2, 'E')]);
    await page.waitForTimeout(300);
    const again = await page.evaluate(() => window.__cutLog.slice());
    // うごきを へらす せってい：うごかさず ふわっと
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await eb(([c]) => { const B = globalThis.__eb; B.s.P.bf.push(c); B.render(); }, [mk(9305, A3, 'P')]);
    await page.locator('#cutin').waitFor({ timeout: 3000 }).catch(() => {});
    const still = await cut();
    await page.emulateMedia({ reducedMotion: null });
    await page.waitForFunction(() => !document.getElementById('cutin'), null, { timeout: 4000 }).catch(() => {});
    const log = await page.evaluate(() => window.__cutLog.slice());
    const nm = (id) => BY_ID[id] && (BY_ID[id].name || '');
    check('第25弾 かんたんバトルの カットイン（じぶん）：イラストの ある カードを 出すと 金の 帯（そのままの むき）。出るのは 絵と 名前 だけ（カードの 文・レアリティは 出ない）',
      !!own && /own/.test(own.cls) && /move/.test(own.cls) && own.id === A1 && own.img && own.tf === 'none' && /きみの カード/.test(own.t) && own.t.length < 60, JSON.stringify(own));
    check('第25弾 かんたんバトルの カットイン：タップで とばせる（すぐ きえる）', ownLog.length === 1 && ownLog[0].ms < 900, JSON.stringify(ownLog));
    check('第25弾 かんたんバトルの カットイン（CPU）：赤／紫の 帯・絵は 左右 はんてん。タップ しなければ じぶんで きえる', !!foe && /foe/.test(foe.cls) && foe.id === A2 && /あいての カード/.test(foe.t) && /matrix\(-1/.test(foe.tf) && log.find((x) => x.id === A2)?.ms >= 1000, JSON.stringify({ foe, ms: log.find((x) => x.id === A2)?.ms }));
    check('第25弾 かんたんバトルの カットイン：1バトルで おなじ がわの おなじ カードは 1回 だけ（もう 1まい 出しても・かきなおしても 出ない）', again.length === 2 && again.filter((x) => x.id === A1).length === 1 && again.filter((x) => x.id === A2).length === 1, JSON.stringify(again.map((x) => `${x.foe ? 'E' : 'P'}:${x.id}`)));
    check('第25弾 かんたんバトルの カットイン：うごきを へらす せっていでは うごかさず ふわっと 出る', !!still && /still/.test(still.cls) && still.id === A3, JSON.stringify(still));
    // むらさきの まるの コストは 出ない（カードの 左上の コストは のこる）。デッキえらびの 画面も
    await page.click('[data-quit]'); await sheetClick('やめる'); await page.locator('.eb-menu').waitFor();
    await page.click('[data-pick]'); await page.locator('.eb-pickscr').waitFor();
    const costP = await page.locator('.eb-pickscr .eb-cost').count(), purple = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => getComputedStyle(e).backgroundColor === 'rgb(58, 12, 163)').length);
    check('第25弾 かんたんバトル：むらさきの まるの コスト（.eb-cost）は 出ない（たいせん・デッキえらび）。カードの 左上の コストは のこる', costB === 0 && costP === 0 && purple === 0 && cardCost, JSON.stringify({ costB, costP, purple, cardCost }));
    await page.click('.eb-pickscr [data-cancel]'); await page.locator('.eb-menu').waitFor();
  }
  await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
  // テストで ふやした コインを もとに もどす（あとの テストの コインの けいさんを かえない）
  await page.evaluate(([k, p]) => { const v = JSON.parse(localStorage.getItem(k)); v.pts = p; localStorage.setItem(k, JSON.stringify(v)); }, [KEY, pts0]); await page.reload(); await page.locator('.oripa-doors').waitFor();
}
// ---- ② がくしゅう：たんげんの ロック ----
await go('learn');
await shot('02_learn_menu');
check('② たんげんは 10こ（第49弾：ひゃくます・第50弾：フラッシュあんざん・第51弾：ナンプレ。はじめから えらべる。第60弾：なんばんめ は さいご。2026-12-16 から はじめから えらべる）。はじめから たしざん・ひきざん・3つ いじょうの けいさん（第28弾。ひきざんの すぐ 下）・まぜまぜ・ぶんしょうもんだい が えらべる（第22弾）。かけざん だけ ロック（「まだ ひらいて いない」）', (await page.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => `${x.dataset.unit}${x.dataset.locked ? '×' : ''}`).join())) === 'add,sub,chain,mix,word,mul×,hyaku,flash,nanpure,ord' && /3つ いじょうの けいさん/.test(await text('[data-unit=chain]')) && !/まだ ひらいて いない/.test(await text('[data-unit=ord]')) && !/まだ ひらいて いない/.test(await text('[data-unit=chain]')) && /まだ ひらいて いない/.test(await text('[data-unit=mul]')) && !/まだ ひらいて いない/.test(await text('[data-unit=mix]')) && !/まだ ひらいて いない/.test(await text('[data-unit=word]')));
// ---- ②k かきかえ（第16弾）：ひらがなを 見て、おもいだして カタカナ・漢字を 手書きで かく ----
{
  const kk = () => page.evaluate(() => window.__oripaTest.kaki());
  const kst = await state(), save0 = { pts: kst.pts, gp: kst.gp, combo: kst.learn.combo, best: kst.learn.best, s20: kst.learn.s20 };
  const rowT = await text('[data-kaki]');
  check('②k かきかえ：がくしゅうの たんげんの さいご（11こめ。第49〜51弾で 7→10・第60弾で 11）に「かきかえ」。はじめから えらべる（ロック なし・だん なし・せいちょうで ひらかない）', await page.locator('[data-kaki]').count() === 1 && !(await page.locator('[data-kaki][data-locked]').count()) && /かきかえ/.test(rowT) && !/だん/.test(rowT) && /れんしゅう/.test(rowT) && (await page.locator('.pb-steps > li').count()) === 11, rowT); // 第48弾：「はじめる」→「れんしゅう」（よこに かんじテスト）
  await page.click('[data-kaki]'); await page.locator('main.kk').waitFor(); await shot('02k_kaki');
  // 2しゅるいの もんだい（「わからない」で どんどん すすめて しらべる）
  const seen = {};
  for (let i = 0; i < 40 && Object.keys(seen).length < 2; i++) {
    const q = await kk(); seen[q.form] ||= { ...q, pads: await page.locator('canvas.kk-pad').count(), prompt: await text('#kk-prompt') };
    await page.click('[data-skip]'); await page.locator('[data-next]').waitFor(); await page.click('[data-next]');
  }
  const ka = seen.kata, kj = seen.kanji;
  check('②k 2しゅるいの もんだいが 出る：① ひらがなの ことば → カタカナ（もじの 数だけ マス）② みじかい 文の 中の「ひらがな」の ことば → かんじ（1マス）', !!ka && !!kj && /^[ぁ-んー]+$/.test(ka.prompt) && /^[ァ-ヶー]+$/.test(ka.cells) && ka.pads === [...ka.cells].length && /「[ぁ-ん]+」/.test(kj.prompt) && /^[一-龯]$/.test(kj.cells) && kj.pads === 1, JSON.stringify({ ka: ka && [ka.prompt, ka.cells, ka.pads], kj: kj && [kj.prompt, kj.cells, kj.pads] }));
  // マス：お手本の 線は 出さない（かく まえの マスに あかい 線が ない）。指で かくと 画が ふえる・「けす」で きえる
  const red = () => page.evaluate(() => [...document.querySelectorAll('canvas.kk-pad')].reduce((t, c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i] > 220 && d[i + 1] > 100 && d[i + 1] < 200 && d[i + 2] < 190 && d[i] - d[i + 2] > 50) n++; return t + n; }, 0));
  const red0 = await red();
  const bx = await page.locator('canvas.kk-pad').first().boundingBox();
  await page.mouse.move(bx.x + bx.width * 0.2, bx.y + bx.height * 0.3); await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(bx.x + bx.width * (0.2 + k * 0.07), bx.y + bx.height * 0.3);
  await page.mouse.up(); await page.waitForTimeout(100);
  const drawn = (await kk()).pads[0];
  await page.locator('[data-clear="0"]').click(); const cleared = (await kk()).pads[0];
  check('②k マスは うすい 十字 だけ（お手本の 線・かきはじめの しるしは 出ない）。ゆびで かくと 画が かける・「けす」で きえる', red0 === 0 && drawn === 1 && cleared === 0, JSON.stringify({ red0, drawn, cleared }));
  // 不合格：ちがう 形 → その場で「おしい」。しからない ことば・こたえ・お手本（あかい うすい 字）を 見せる。コインは ふえない・れんぞくは 0
  let q = await kk(); const p0 = (await state()).pts;
  await page.evaluate(() => { const T = window.__oripaTest, q = T.kaki(); [...q.cells].forEach((c, i) => T.kakiWrite(i, [[[10, 10], [90, 90]]])); });
  await page.click('[data-done]'); await page.waitForTimeout(250);
  const f = { q: await kk(), fb: await text('#kk-fb'), red: await red(), pts: (await state()).pts }; await shot('02k_kaki_fail');
  check('②k 不合格：その場で「おしい！」・「こたえ：〇〇」と 正しい 字の お手本（あかい うすい 字）を 見せる。しからない。コインは ふえない', f.q.result === 'fail' && f.fb.includes(`こたえ：${q.cells}`) && /おしい/.test(f.fb) && !/ざんねん|ちがう|だめ|ばつ/.test(f.fb) && f.red > 0 && f.pts === p0 && f.q.combo === 0, JSON.stringify({ r: f.q.result, fb: f.fb, red: f.red }));
  await page.click('[data-next]');
  // 合格：お手本どおりに かく（テスト用の 書きこみ）→ 10コイン・合格の 数が ふえる
  let asks = 0; // 第47弾：5れんぞくの あとの「つぎへ」で スーパーフィーバーの さそい → ここでは「はいらない」
  const pass = async () => { const pts = (await state()).pts; await page.evaluate(() => { const T = window.__oripaTest, q = T.kaki(); [...q.cells].forEach((c, i) => T.kakiWrite(i, T.kakiModel(c))); }); await page.click('[data-done]'); await page.waitForTimeout(250); const r = { q: await kk(), fb: await text('#kk-fb'), d: (await state()).pts - pts, st: await state() }; await page.click('[data-next]'); await page.waitForTimeout(150); if (await page.locator('#lq-ask').count()) { asks++; r.asked = (await text('#lq-ask')).replace(/\s+/g, ' '); await page.click('#lq-ask [data-v="0"]'); await page.waitForTimeout(100); } return r; };
  const ok1 = await pass();
  check('②k 合格：その場で「できた！」・20コイン（かきかえの 素点）ふえる・合格の 数（kaki.ok）が ふえる・れんぞく ＋1', ok1.q.result === 'pass' && /できた/.test(ok1.fb) && ok1.d === 20 && ok1.st.learn.kaki.ok === 1 && ok1.q.combo === 1, JSON.stringify({ r: ok1.q.result, d: ok1.d, ok: ok1.st.learn.kaki.ok }));
  // れんぞく・フィーバーの ばいりつは ほかの たんげんと おなじ（5れんぞくから 2ばい）
  // フィーバー中も もんだいは おなじ（しゅるい・ことばの リスト・マスの 数）。スーパーフィーバーの さそいは 5れんぞくで 1回（第47弾）→「はいらない」なら 1年の まま
  const ds = [], fq = [], { KK_KATA_WORDS, KK_KANJI_WORDS } = await import(pathToFileURL(join(ROOT, 'js/data/kakikae.js')).href);
  for (let i = 0; i < 9; i++) { const r = await pass(); ds.push(r.d); fq.push({ asked: r.asked || '', combo: r.q.combo, form: r.q.form, cells: r.q.cells, ask: await page.locator('#lq-ask').count(), hell: await page.locator('main.kk.hell, .lq-tag, .lq-flames').count(), cls: await page.evaluate(() => document.querySelector('main.kk').className), next: await kk() }); }
  const inList = (q) => (q.form === 'kata' ? KK_KATA_WORDS.includes(q.cells) && [...q.cells].length === q.pads.length : KK_KANJI_WORDS.some((x) => x.c === q.cells) && q.pads.length === 1);
  const fev = fq.filter((x) => x.combo >= 5);
  check('②k フィーバーは ばいりつ だけ：素点 20、5れんぞくで ×2（40コイン）、10れんぞくで ×3（60コイン）。けいさんと おなじ ばいりつ', ds.join() === '20,20,20,40,40,40,40,40,60', ds.join());
  const askAt = fq.filter((x) => x.asked).map((x) => x.combo);
  check('②k ふつうの フィーバー中は もんだいは かわらない（2しゅるいの まま・1年の ことばの リスト・マスの 数も おなじ・スーパーの しるしや ほのおは 出ない）。スーパーフィーバーの さそいは 5れんぞくで 1回 だけ（第47弾）・「はいらない」なら そのまま', fev.length >= 5 && askAt.join() === '5' && asks === 1 && /2ねんせいの かんじ/.test(fq.find((x) => x.asked).asked) && fq.every((x) => x.ask === 0 && x.hell === 0 && inList(x.next) && !x.next.g2 && !x.next.hell) && fev.some((x) => /fv/.test(x.cls)), JSON.stringify(fq.map((x) => [x.combo, x.next.form, x.next.cells, !!x.asked, x.hell])));
  // 初クリア（合格 10もん）：せいちょうポイント ＋3（1回 だけ）
  await page.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.learn.kaki = { ok: 9, clear: 0 }; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
  await page.click('[data-menu]'); await page.reload(); await page.locator('.oripa-doors').waitFor(); await go('learn'); await page.click('[data-kaki]'); await page.locator('main.kk').waitFor();
  const g0 = (await state()).gp, c10 = await pass(), c11 = await pass();
  check('②k 初クリア（合格 10もん）で せいちょうポイント ＋3（1回 だけ）', c10.st.gp === g0 + 3 && c10.st.learn.kaki.clear === 1 && c11.st.gp === g0 + 3, JSON.stringify({ ds, gp: [g0, c10.st.gp, c11.st.gp] }));
  // 「ひょう」：カタカナの もんだいは 五十音（ひらがな・カタカナ）、かんじの もんだいは 1年の かんじ 80字
  const hy = {};
  for (let i = 0; i < 40 && Object.keys(hy).length < 2; i++) {
    const qq = await kk();
    if (!hy[qq.form]) { await page.click('[data-hyo]'); await page.waitForTimeout(200); hy[qq.form] = { t: await sheetTitle(), kana: await page.locator('#kk-hykana > span:not(.gap)').count(), kanji: await page.locator('#kk-hykanji > span').count() }; await sheetClick('とじる'); }
    await page.click('[data-skip]'); await page.click('[data-next]');
  }
  check('②k「ひょう」：カタカナの もんだいでは 五十音の ひょう（ひらがな・カタカナ 46）、かんじの もんだいでは 1ねんせいの かんじ（80字）。見るだけ', hy.kata?.kana === 46 && /ひょう/.test(hy.kata.t) && hy.kanji?.kanji === 80 && /かんじ/.test(hy.kanji.t), JSON.stringify(hy));
  await page.click('[data-menu]'); await page.locator('.lq-menu').waitFor();
  check('②k メニューに 合格の 数と クリアが 出る', /ごうかく 11もん（クリア）/.test(await text('[data-kaki]')), await text('[data-kaki]'));
  // テストで ふえた コイン・せいちょうポイント・れんぞくを もとに もどす（あとの テストの けいさんを かえない）
  await page.evaluate(([k, o]) => { const v = JSON.parse(localStorage.getItem(k)); Object.assign(v, { pts: o.pts, gp: o.gp }); Object.assign(v.learn, { combo: o.combo, best: o.best, s20: o.s20 }); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, save0]);
  await page.reload(); await page.locator('.oripa-doors').waitFor(); await go('learn');
}
await grab('がくしゅうメニュー');
check('② だんの ひょうじ：ひらいて いる たんげんに「1だん」と「だんを えらぶ」が ある（ロックの たんげんには ない。なんばんめは はじめから ひらいて いるので ある）', /1だん/.test(await text('[data-unit=add]')) && (await page.locator('[data-dpick]').evaluateAll((xs) => xs.map((x) => x.dataset.dpick).join())) === 'add,sub,chain,mix,word,hyaku,flash,nanpure,ord' && /1けた＋1けた（くりあがり）/.test(await text('[data-unit=add]')));
await page.click('[data-unit=mul]');
learnTexts.push({ where: 'ロックの たんげんを おした とき', t: await text('#sheet .sheet-body') });
check('② ロックの たんげんを おすと もんだいは 出ない（「まだ ひらいて いない」と 出る。せいちょう・TCGモードへの ボタンは ない）', await page.locator('.lq-board').count() === 0 && /まだ ひらいて いない/.test(await text('#sheet .sheet-body')) && (await peek()) === null && await page.locator('#sheet:not([hidden]) button').count() === 1);
await sheetClick('とじる');
// 第22弾：だんの さかいめ（たし A3・ひき S3・まぜ Z4・ぶんしょう B5）の 先を つかう テストが つづくので、ここで 4つとも ひらいた ことに する
//   （せいちょうで ひらく ながれ・さかいめで とまる ことは さいごの「第22弾」の ところで しらべる）
await page.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.lgate = { ...(v.lgate || {}), add: 1, sub: 1, chain: 1, mix: 1, word: 1 }; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
await page.reload(); await page.locator('.oripa-doors').waitFor(); await go('learn');

// ---- ③ たしざん（1だん）：まちがい → ヒント。せいかい → コイン ----
// 1だんは ふつうの 形（スロット など）と あなうめ（3わり）が まざる。ここでは ふつうの 形が 出るまで 入りなおす
for (let i = 0; i < 30; i++) {
  await page.click('[data-unit=add]'); await page.waitForTimeout(150);
  if ((await peek()).pm === 'reel') break;
  await ready(); await page.click('[data-menu]');
}
const sp = await page.evaluate(() => { const q = window.__oripaTest.peek(), e = document.getElementById('lq-eq'); return { spin: q.spin, pres: q.pres, cls: e.className, reels: document.querySelectorAll('#lq-eq .lq-reel').length, spinning: document.querySelectorAll('#lq-eq .lq-reel.spin').length, ans: q.ans }; });
await page.click('[data-key="1"]'); await page.click('[data-ent]');
const spIn = await page.evaluate(() => ({ t: document.getElementById('lq-ans').innerText.trim(), miss: document.querySelectorAll('#lq-hint').length }));
check('③ もんだいの 出しかた：スロット・ガチャだま・カードめくり・サイコロの どれかで 出る（3つの ます）。出て いる あいだは 入力できない', sp.spin === true && ['slot', 'gacha', 'card', 'dice'].includes(sp.pres) && sp.reels === 3 && sp.spinning >= 2 && new RegExp({ slot: 'slotq', gacha: 'gq', card: 'cq', dice: 'dq' }[sp.pres]).test(sp.cls) && spIn.t === '？' && spIn.miss === 0, JSON.stringify(sp));
let q = await ready();
const spEnd = await page.evaluate(() => ({ spinning: document.querySelectorAll('#lq-eq .lq-reel.spin').length, hit: document.querySelectorAll('#lq-eq .lq-reel.hit').length, t: document.getElementById('lq-eq').innerText.replace(/\s/g, '') }));
check('③ 出しおわると ますが とまって、式が そろう（数は もんだいと おなじ）', spEnd.spinning === 0 && (spEnd.hit === 3 || q.lucky) && spEnd.t === `${q.a}＋${q.b}＝？`, JSON.stringify(spEnd));
await shot('03_quiz'); await grab('もんだいの 画面');
const eqBox = await page.evaluate(() => { const e = document.getElementById('lq-eq'), b = document.getElementById('lq-board'); return { fs: parseFloat(getComputedStyle(e).fontSize), fit: e.scrollWidth <= b.clientWidth && document.documentElement.scrollWidth <= document.documentElement.clientWidth, t: e.innerText.replace(/\s/g, '') }; });
check('③ もんだい：式が 大きい 字で 出て、画面に おさまる（くりあがりの たしざん）', eqBox.fs >= 34 && eqBox.fit && q.op === '+' && !q.tri && q.ans >= 11 && q.ans <= 18 && eqBox.t === `${q.a}＋${q.b}＝？`, JSON.stringify(eqBox));
await keys(q.ans === 11 ? 12 : 11); await page.waitForTimeout(250);
const wrong = await page.evaluate(() => ({ pops: [...document.querySelectorAll('#lfx .lfx-pop')].map((p) => p.className + '|' + p.innerText.trim()), cf: document.querySelectorAll('#lfx .lfx-cf, #lfx .lfx-star, #lfx .lfx-beams').length, quake: !!document.querySelector('.lq-quake'), hint: document.getElementById('lq-hint')?.innerText.replace(/\s+/g, ' ') || '', skip: document.querySelectorAll('[data-skip]').length, fs: parseFloat(getComputedStyle(document.querySelector('#lfx .lfx-pop')).fontSize) }));
await shot('04_wrong');
check('③ まちがい：小さく やさしい 表示 だけ（大きい 字・ゆれ・かみふぶき なし）。コインは そのまま', wrong.pops.length === 1 && /mini/.test(wrong.pops[0]) && /おしい/.test(wrong.pops[0]) && (wrong.cf === 0 || q.lucky) && !wrong.quake && wrong.fs <= 20 && (await state()).pts === 100, JSON.stringify(wrong).slice(0, 200));
check('③ 1回 まちがえると ヒントが 出る（10の まとまり）。1回では パスは 出ない', /あと/.test(wrong.hint) && /10/.test(wrong.hint) && wrong.skip === 0, wrong.hint);
await keys(q.ans === 11 ? 12 : 11); await page.waitForTimeout(250);
check('③ 2回 まちがえると パスが 出る（だんの もんだいは むずかしい ものも ある ため）。だんの しるし「1だん」', await page.locator('[data-skip]').count() === 1 && /1だん/.test(await text('.lq-top h2')));
let pts = (await state()).pts, r = await solve();
pts += 10 * (r.q.lucky ? 3 : 1); // まちがえた あとの せいかい：れんぞくは 0 の まま
s = await state();
check('③ せいかい：10コイン（ラッキー・ゾロめは 3ばい）。まちがえた もんだい なので れんぞくは 0', s.pts === pts && s.learn.combo === 0 && s.learn.units.add.ok === 1 && /p0/.test(r.pops[0]?.c) && /できた/.test(r.pops[0]?.t) && /コイン ＋/.test(r.pops[0]?.t), `${s.pts} / ${pts}・${JSON.stringify(r.pops[0])}`);

// ---- ④ れんぞく せいかい：えんしゅつの だんかい・フィーバー・3つの かず・せいちょうポイント ----
const seen = [];
for (let i = 0; i < 9; i++) { // 2〜10もんめ。スーパーフィーバーは「はいらない」
  r = await solve({ ask: 0 }); pts += r.coin; seen.push(r);
}
s = await state();
const byCombo = (c) => seen.find((x) => x.combo === c);
check('④ コイン：1もん 10 × ばいりつ（5れんぞく から 2ばい。ラッキーは 3ばい。かさねない）で ぴったり ふえる', s.pts === pts && s.learn.combo === 9, `${s.pts} / ${pts}`);
check('④ えんしゅつ：1〜2れんぞくは 小さい 表示', /p0/.test(byCombo(1).pops[0].c) && /p0/.test(byCombo(2).pops[0].c));
check('④ えんしゅつ：3〜4れんぞくは まんなかに 大きい 字（ナイス！・いいね！）', /p1/.test(byCombo(3).pops[0].c) && /3コンボ.*ナイス/.test(byCombo(3).pops[0].t) && /いいね/.test(byCombo(4).pops[0].t));
check('④ えんしゅつ：5〜7れんぞくは フィーバー（大きい 字）、8れんぞく からは とくだい。ことばが だんかいで かわる', /p2/.test(byCombo(5).pops[0].c) && /フィーバー/.test(byCombo(5).pops[0].t) && /すごい/.test(byCombo(6).pops[0].t) && /p3/.test(byCombo(8).pops[0].c) && /すごすぎる/.test(byCombo(8).pops[0].t));
check('④ えんしゅつの そうは いちばん 手前', Number(seen[0].pops[0].z) >= 2147480000);
check('④ スーパーフィーバーは 5もん れんぞくで 1回 だけ きかれる（「はいらない」の あと、同じ フィーバーでは もう きかれない）', asked === 1 && (await peek()).hell === false);
check('④ だんアップの えんしゅつ：じどうで あがった とき（5もん れんぞくの しゅんかん）に 出る。くらく なる・光の すじ・かみふぶき・「2だんに アップ！！」・「コインが 15に アップ！」。タップで とばせる', upSeen.length === 1 && /2だんに アップ！！/.test(upSeen[0].t) && /コインが 15に アップ/.test(upSeen[0].t) && upSeen[0].dark === 1 && upSeen[0].rays === 1 && upSeen[0].cf === 1 && !/top/.test(upSeen[0].cls) && (await ups()) === 1 && await page.locator('#lq-up').count() === 0, JSON.stringify(upSeen));
check('④ だん：まちがえずに 5もん れんぞく せいかいで 1だん アップ（「2だんに アップ！」）。つぎの もんだいから 2だん', seen.slice(0, 5).every((x) => x.q.dan === 1) && seen.slice(5).every((x) => x.q.dan === 2) && s.learn.units.add.dan === 2 && s.learn.units.add.up === 4, seen.map((x) => `${x.q.dan}${x.q.blank >= 0 ? '□' : ''}`).join(' '));
// あなうめ（□）の もんだいも 出る：わりあいは 3わり（BLANK_RATE）なので 9もんでは 出ない ことが ある（やく 4%）。べつの ページで 出るまで とく（40もん。でない かくりつは 0.7^40）
{
  const bp = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await bp.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  bp.on('pageerror', (e) => errors.push(e.message));
  await bp.goto(url); await bp.evaluate(() => localStorage.clear()); await bp.reload(); await bp.locator('.oripa-doors').waitFor();
  await bp.click('.oripa-doors [data-go=learn]'); await bp.click('[data-unit=add]');
  const bpk = () => bp.evaluate(() => window.__oripaTest.peek());
  let bq = null, bv = null;
  for (let i = 0; i < 40 && !bv; i++) {
    for (let k = 0; k < 100; k++) { if (await bp.locator('#lq-up').count()) await bp.click('#lq-up').catch(() => {}); if (await bp.locator('#lq-ask').count()) await bp.click('#lq-ask [data-v="0"]').catch(() => {}); bq = await bpk(); if (bq && !bq.busy && !bq.spin && !bq.done && (await bp.locator('[data-ent]').count())) break; await bp.waitForTimeout(60); }
    if (bq.blank >= 0) bv = await bp.evaluate(() => ({ eq: document.getElementById('lq-eq').innerText.replace(/\s+/g, ''), q: document.querySelectorAll('#lq-eq #lq-ans').length }));
    for (const ch of String(bq.ans)) await bp.click(`[data-key="${ch}"]`); await bp.click('[data-ent]');
  }
  const bd = await bpk();
  check('④ だん：あなうめ（□）の もんだいも 出る（□の ばしょに こたえを 入れる・せいかい できる）', !!bv && bv.q === 1 && /？/.test(bv.eq) && bd.done, JSON.stringify({ bv, blank: bq?.blank, ans: bq?.ans }));
  await bp.close();
}
check('④ 出しかたは まいかい かわる（同じ 出しかたが つづかない）。4つの うち いくつも 出る', seen.every((x, i) => !i || x.q.pres !== seen[i - 1].q.pres) && new Set(seen.map((x) => x.q.pres)).size >= 3, seen.map((x) => x.q.pres).join(' '));
check('④ せいちょうポイント：たしざんの 初クリア（10もん せいかい）＋3（たしざんには もう 3つの かずの もんだいは ない）', s.gp === 3 && s.learn.units.add.tri === 0 && s.learn.units.add.clear === 1 && s.learn.units.add.ok === 10, `gp ${s.gp}`);
await shot('05_fever');
// まちがえる → フィーバーが きれる → また 5れんぞくで もう いちど きかれる → はいる
q = await ready(); await keys(q.ans + 1 > 18 ? 1 : q.ans + 1); await page.waitForTimeout(200);
check('④ まちがえると れんぞくが 0 に（セーブにも）', (await state()).learn.combo === 0 && (await peek()).combo === 0);
r = await solve(); pts = (await state()).pts;
const g0 = (await state()).gp;
let entered = null;
for (let i = 0; i < 5; i++) { r = await solve({ ask: 1 }); if (asked === 2 && !entered) entered = r; }
s = await state();
await shot('06_super');
check('④ フィーバーが きれた あとは また きかれる。「はいる」で スーパーフィーバー（タイトル・「ふつうに もどる」）', asked === 2 && (await peek()).hell === true && /スーパーフィーバー/.test(await text('.lq-top h2')) && await page.locator('[data-unhell]').count() === 1);
check('④ せいちょうポイント：スーパーフィーバー 初とつにゅう ＋2', s.gp === g0 + 2 && s.learn.sf === 1, `gp ${g0} → ${s.gp}`);
// スーパーフィーバー中：はんいの そとが まざる（20れんぞく より 少ない うちは 3けたが 出ない）・ばいりつ・2回 まちがえると パス
let tiers = [], pass = null, p0 = (await state()).pts, exp = 0;
for (let i = 0; i < 26 && tiers.filter(Boolean).length < 5; i++) {
  q = await ready(); if (q.combo >= 19) await poke({ combo: 12 });
  q = await peek(); tiers.push(q.tier);
  if (q.tier && !pass) { // はんいの そとで 2回 まちがえる → パス
    await keys(q.ans === 1 ? 2 : 1); await page.waitForTimeout(150); const one = await page.locator('[data-skip]').count();
    await keys(q.ans === 1 ? 2 : 1); await page.waitForTimeout(150);
    pass = { one, two: await page.locator('[data-skip]').count(), hint: await text('#lq-hint'), tag: await text('#lq-tag'), dcoin: await text('#lq-dcoin'), dan: q.dan, cur: q.cur, jump: q.jump };
    await shot('07_tier');
    await page.click('[data-skip]'); await page.waitForTimeout(100);
    pass.after = await peek(); pass.pts = (await state()).pts;
    break;
  }
  r = await solve(); exp += r.coin;
}
check('④ スーパーフィーバー中：はんいの そとの もんだいが 出る（いまの だんの 2〜3だん 上）。ばいりつ 4／6ばいの しるし。コインは 出た だんの きほん × ばいりつ', !!pass && /スーパー/.test(pass.tag) && /コイン (4|6)ばい/.test(pass.tag) && pass.dan === pass.cur + pass.jump && new RegExp(`せいかいすると ${danCoin(pass.dan) * (pass.jump === 3 ? 6 : 4)}コイン`).test(pass.dcoin), JSON.stringify(pass || tiers));
check('④ はんいの そとの もんだい：1回 まちがいで ヒント、2回 まちがいで パス。パスすると れんぞくが 0・コインは ふえない・スーパーフィーバーは おわる', !!pass && pass.one === 0 && pass.two === 1 && pass.hint.length > 5 && pass.after.combo === 0 && pass.after.hell === false && pass.pts === p0 + exp, JSON.stringify(pass || {}).slice(0, 200));
// 「ふつうに もどる」
for (let i = 0; i < 5; i++) await solve({ ask: 1 });
const inSf = (await peek()).hell;
await ready(); await page.click('[data-unhell]'); await page.waitForTimeout(100);
check('④ 「ふつうに もどる」で スーパーフィーバーが おわる（れんぞくは のこる・この フィーバーでは もう きかれない）', inSf && (await peek()).hell === false && (await peek()).combo >= 5);
const a3 = asked; for (let i = 0; i < 3; i++) await solve({ ask: 1 });
check('④ もどった あとは きかれない', asked === a3 && (await peek()).hell === false);
// 20もん れんぞく（はじめて）＋3
await poke({ combo: 19 }); const g1 = (await state()).gp; await solve();
s = await state();
check('④ せいちょうポイント：20もん れんぞくの 初たっせい ＋3。さいこう きろくが のこる', s.gp === g1 + 3 && s.learn.s20 === 1 && s.learn.best >= 20, `gp ${g1} → ${s.gp}`);
// ごほうびは 1回 だけ：たしざんに 入りなおして 12もん
await page.click('[data-menu]');
check('がくしゅうの メニュー：コイン・せいちょうポイント・れんぞく・たしざんの せいかい数（クリア）', /クリア/.test(await text('[data-unit=add]')) && (await text('#lq-coin')) === String(s.pts) && new RegExp(`せいちょうポイント ${s.gp}`).test(await text('.pb-stats')));
await page.click('[data-unit=add]'); await poke({ combo: 0 });
for (let i = 0; i < 6; i++) await solve({ ask: 0 });
await poke({ combo: 19 }); await solve({ ask: 0 }); await poke({ combo: 0 });
check('せいちょうポイントの ごほうびは 1回 だけ（もう いちど やっても ふえない）', (await state()).gp === s.gp, `gp ${s.gp} → ${(await state()).gp}`);
// ひきざん：1だんは くりさがり（11〜18 − ひとけた）。10もん れんぞくで 3だんまで あがる。初クリア ＋3（たんげんごと）
await page.click('[data-menu]'); await page.click('[data-unit=sub]'); await poke({ combo: 0 });
const gs = (await state()).gp, sb = [];
for (let i = 0; i < 10; i++) { r = await solve({ ask: 0 }); sb.push(r.q); }
check('ひきざん：1だんは くりさがり（11〜18 − ひとけた・□も まざる）。5もん れんぞくで 2だん、10もんで 3だん。初クリア ＋3', sb.slice(0, 5).every((x) => x.op === '-' && x.dan === 1 && x.a >= 11 && x.a <= 18 && x.b <= 9 && x.r <= 9) && sb.slice(5).every((x) => x.dan === 2) && (await state()).learn.units.sub.dan === 3 && (await state()).gp === gs + 3, `gp ${gs} → ${(await state()).gp}・${sb.map((x) => x.dan).join('')}`);
// だんを じぶんで えらぶ → その だんが いまの だん。3もん つづけて まちがえると 1だん ダウン
const addDan = (await state()).learn.units.add.dan;
await page.click('[data-menu]'); await page.click('[data-dpick=add]'); await page.locator('.lq-danpick').waitFor(); await shot('07b_danpick');
const dpick = { n: await page.locator('.lq-dans [data-dan]').count(), on: await page.locator('.lq-dan.on').getAttribute('data-dan'), t: await text('.lq-dans') };
const up0 = await ups(), us0 = upSeen.length;
await page.click('.lq-dans [data-dan="7"]'); await page.waitForTimeout(400); const upManual = await page.locator('#lq-up').count(); q = await ready(); await shot('07c_dan7');
const dcoin7 = await text('#lq-dcoin'), stars7 = await page.locator('#lq-dstars i').count(), lit7 = await page.locator('#lq-dstars i.on').count();
check('じぶんで だんを えらんだ ときは だんアップの えんしゅつは 出ない', upManual === 0 && (await ups()) === up0 && upSeen.length === us0);
check('問題画面：その だんの「せいかいすると ○コイン」（7だん ＝ 40）と だんアップまでの ほし 5つ（はじめは 0こ 光る）', new RegExp(`せいかいすると ${danCoin(7) * multOf(q, q.combo + 1)}コイン`).test(dcoin7) && stars7 === 5 && lit7 === 0, `${dcoin7}・${lit7}/${stars7}`);
check('だんを えらぶ：たしざんは 1〜10だん（いまの だんに しるし・れいも 出る）。えらぶと その だんで はじまり、セーブも その だん', dpick.n === 10 && dpick.on === String(addDan) && addDan >= 2 && /れい 8＋5/.test(dpick.t) && /3けたの たしざん/.test(dpick.t) && q.dan === 7 && q.cur === 7 && (await state()).learn.units.add.dan === 7 && /7だん/.test(await text('.lq-top h2')), JSON.stringify({ ...dpick, t: dpick.t.slice(0, 40) }));
const pd = []; for (let i = 0; i < 3; i++) { q = await ready(); const b0 = (await state()).pts; await keys(q.ans + 1); await page.waitForTimeout(150); await keys(q.ans); await page.waitForTimeout(300); pd.push({ got: (await state()).pts - b0, want: danCoin(q.dan) * (q.lucky ? 3 : 1) }); await page.waitForTimeout(1200); }
check('だんべつの コイン：7だんの もんだいは 1もん 40（ラッキーは 3ばい）', pd.every((x) => x.got === x.want) && pd.some((x) => x.want % 40 === 0), JSON.stringify(pd));
q = await ready();
check('3もん つづけて まちがえる（まちがえた あと せいかい しても）と 1だん ダウン（7 → 6だん）。ダウンでは ごうかな えんしゅつは 出ない', q.cur === 6 && q.dan === 6 && (await state()).learn.units.add.dan === 6 && upSeen.length === us0 && (await ups()) === up0, `${q.cur}`);
// さいごの だん（A10）に はじめて じどうで とどく：とくべつ ごうか（にじいろの 光・「さいこうの だんに たっした！！」）
await pickDan('add', 9); await poke({ combo: 0 });
for (let i = 0; i < 5; i++) await solve({ ask: 0 });
await ready();
const topUp = upSeen[upSeen.length - 1];
check('さいごの だん（A10）に はじめて とどくと とくべつ ごうか：にじいろの 光・「さいこうの だんに たっした！！」・「コインが 55に アップ！」', upSeen.length === us0 + 1 && /top/.test(topUp.cls) && /さいこうの だんに たっした/.test(topUp.t) && /コインが 55に/.test(topUp.t) && (await state()).learn.units.add.top === 1 && (await peek()).cur === 10 && /さいこうの だん/.test(await text('#lq-dstars')), JSON.stringify(topUp));
await page.click('[data-menu]'); await page.click('[data-back]');

// ---- ⑤ せいちょう：たんげんを ひらく ----
s = await state();
check('ホーム：がくしゅうの コインと せいちょうポイントが おなじ 数で 見える', (await text('#pb-pts')) === String(s.pts) && (await text('#pb-gp-home')) === String(s.gp));

// ---- ④b 「？？？」：パスワードで TCGモードを ひらく ----
await page.click('.oripa-doors [data-go=gate]'); await page.locator('.pop-gate').waitFor(); await shot('07a_gate'); await grab('パスワードの 画面');
{ const bad = learnTexts.map((x) => ({ where: x.where, w: tcgWords(x.t) })).filter((x) => x.w.length);
  check(`がくしゅうモードの 画面に TCGモード・デッキ・バトル・せいちょう・パック（おためし いがい）の ことばが 出ない（${learnTexts.map((x) => x.where).join('・')}）`, learnTexts.length >= 7 && !bad.length, JSON.stringify(bad)); }
const kbKeys = await page.locator('.pop-kb [data-key]').evaluateAll((xs) => xs.map((x) => x.dataset.key).join(''));
const noOsKb = await page.evaluate(() => !document.querySelector('main.pop-gate input, main.pop-gate textarea, main.pop-gate select, main.pop-gate [contenteditable]') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && !document.activeElement?.isContentEditable);
check('④b 「？？？」を おすと パスワードの 画面：アプリの 中の キーボード（すうじ 0〜9（第40弾：ごほうびの コード）・a〜z・1もじ けす）と「けってい」。もどるは 左上の「◀ ホームへ」（第23弾）。入力らん（input など）は ない ので OS の キーボードは 出ない', kbKeys === '1234567890abcdefghijklmnopqrstuvwxyzdel' && noOsKb && await page.locator('#pop-pw').count() === 1 && await page.locator('.pop-gate [data-ok]').count() === 1 && /◀ ホームへ/.test(await text('.pop-gate .nav-row [data-back]')) && await page.locator('.pop-gate [data-back]').count() === 1, kbKeys);
await typePw('nozomx'); const t1 = await pwText(); await page.click('.pop-kb [data-key=del]'); const t2 = await pwText(); await typePw('i'); const t3 = await pwText();
const noOsKb2 = await page.evaluate(() => !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && !document.activeElement?.isContentEditable);
check('④b 打った 文字は その まま 見える。「けす」で 1もじ けせる。打って いる あいだも OS の キーボードは 出ない', t1 === 'nozomx' && t2 === 'nozom' && t3 === 'nozomi' && noOsKb2, `${t1}→${t2}→${t3}`);
await page.click('.pop-gate [data-back]'); await page.locator('.oripa-doors').waitFor();
check('④b 「やめる」で ホームに もどる（ひらかない・打った 文字は のこらない）', (await gos()) === 'learn,trial,binder,easy,gate' && !(await state()).tcg);
await page.click('.oripa-doors [data-go=gate]'); await page.locator('.pop-gate').waitFor();
const t4 = await pwText(); await page.click('[data-ok]'); const emptyOk = await page.locator('.pop-err').count() === 0 && t4 === '';
await typePw('nozomu'); await page.click('[data-ok]'); await page.locator('.pop-err').waitFor(); await shot('07b_gate_err');
const errT = await text('.pop-err'), sE = await state();
check('④b まちがえると やさしい ことばで 出る（へる ものは ない・ひらかない）。からっぽでは なにも おきない', emptyOk && /ちがう みたい/.test(errT) && !sE.tcg && sE.pts === s.pts && sE.gp === s.gp && await page.locator('#pop-pw').count() === 1 && (await pwText()) === '', errT);
// 第40弾：ごほうびの コード（すうじ 6けた）は 学校の サーバー（GAS 版）だけ。ファイル版では つながって いない ことが わかる ことばを 出す（なにも ふえない）
await page.evaluate(() => document.querySelectorAll('.pop-gate .pop-err').forEach((e) => e.remove()));
for (const ch of '123456') await page.click(`.pop-kb [data-key="${ch}"]`); await page.click('[data-ok]'); await page.locator('.pop-err').waitFor();
{ const e40 = { k: await page.locator('.pop-err').getAttribute('data-err'), t: await text('.pop-err') }, s40 = await state();
  check('第40弾：サーバーに つながって いない（ファイル版）ときに ごほうびの コードを 入れると「学校の サーバーに つながって いる ときだけ」と わかる（なにも ふえない・ひらかない）', e40.k === 'nogas' && /学校の サーバー/.test(e40.t) && /つながって いない/.test(e40.t) && s40.pts === s.pts && s40.gp === s.gp && !s40.tcg && !s40.rwGot, JSON.stringify(e40)); }
await page.click('.pop-gate [data-back]'); await page.locator('.oripa-doors').waitFor();
check('④b まちがえた あとも ホームに もどれる（？？？の まま）', (await gos()) === 'learn,trial,binder,easy,gate');
// パソコンの キーボード：大文字・くうはくは きにしない（Enter で けってい）
await page.click('.oripa-doors [data-go=gate]'); await page.locator('.pop-gate').waitFor(); await page.keyboard.type(' NoZomI '); const tK = await pwText(); await page.keyboard.press('Enter'); await page.locator('.pop-yay').waitFor(); await shot('07c_yay');
const yayT = await text('.pop-yay');
check('④b あって いると「TCGモードが ひらいたよ！」の おいわい（パソコンの キーボードの 大文字・まえうしろの すきまは きにしない）', tK === 'nozomi' && /TCGモードが ひらいたよ/.test(yayT) && /パスワード、せいかい/.test(yayT) && (await state()).tcg === 1, yayT.slice(0, 80));
await page.click('.pop-yay [data-go=home]'); await page.locator('.oripa-doors').waitFor();
check('④b ホーム：「？？？」が「TCGモード」の パネルに かわる', (await gos()) === 'learn,trial,binder,easy,tcg' && /TCGモード/.test(await text('[data-go=tcg]')));
await page.reload(); await page.locator('.oripa-doors').waitFor();
check('④b ひらいた ことは セーブに のこる（よみこみなおしても TCGモード）', (await gos()) === 'learn,trial,binder,easy,tcg' && (await state()).tcg === 1);
await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor(); await shot('07d_tcg');
check('④b TCGの メニュー：せいちょう・デッキ・バトル・パック（TCG）の 4つ ＋ 小さい 入口（コレクション・QR で たいせん（第24弾）・もんだい・ろうそくの森（第36弾））。みためは ドット。「ホームへ もどる」が ある', (await page.locator('.tcg-grid [data-go]').evaluateAll((xs) => xs.map((x) => x.dataset.go).join())) === 'grow,deck,battle,shop' && (await page.locator('.tcg-small [data-go]').evaluateAll((xs) => xs.map((x) => x.dataset.go).join())) === 'zukan,qr,quiz,cw' && /パック（TCG）/.test(await text('[data-go=shop]')) && (await page.evaluate(() => document.documentElement.dataset.theme)) === 'gba' && await page.locator('main.tcg-menu [data-home]').count() === 1);
// ---- コレクション ＝ カードバインダー（ひょうし → 3×3 の ページ。セット じゅん・ID じゅん）----
await go('zukan'); await page.locator('.binder').waitFor(); await shot('07e_binder_cover');
const stZ = await state();
const cover = { rate: await text('#bd-rate'), total: await text('.bd-total'), no: await text('#bd-no'), jumps: await page.locator('.bd-jump').count() };
const allKinds = await page.evaluate(() => { const m = /(\d+) \/ (\d+)/.exec(document.getElementById('bd-rate').innerText); return m ? [+m[1], +m[2]] : null; });
check('④b コレクションは カードバインダー：ひょうしに もって いる しゅるい／ぜんぶ・ぜんぶの まい数・セットの もくじ', !!allKinds && allKinds[0] === kindsOf(stZ) && allKinds[1] > 1000 && new RegExp(`ぜんぶで ${count(stZ)}まい`).test(cover.total) && cover.no === 'ひょうし' && cover.jumps >= 16 && await page.locator('[data-prev]').isDisabled(), JSON.stringify(cover));
await page.click('[data-next]'); await page.waitForTimeout(150); await shot('07f_binder_page');
const pg1 = await page.evaluate(() => ({ head: document.querySelector('.bd-head').innerText.replace(/\s+/g, ' '), pockets: document.querySelectorAll('.bd-grid > .bd-pocket').length, has: [...document.querySelectorAll('.bd-pocket.has')].map((x) => [x.dataset.card, x.querySelector('.bd-n')?.innerText]), empty: [...document.querySelectorAll('.bd-pocket.bd-empty')].map((x) => [x.dataset.empty, getComputedStyle(x.querySelector('.bd-ghost')).color]), ids: [...document.querySelectorAll('.bd-pocket[data-card], .bd-pocket[data-empty]')].map((x) => x.dataset.card || x.dataset.empty), no: document.getElementById('bd-no').innerText }));
const idN = (id) => +/\d+/.exec(id)[0];
check('④b バインダーの 1ページ：ポケット 9つ（3×3）。みならいパックから ID じゅん。もって いる カードは まい数の バッジ、もって いない カードは からの ポケットに うすい グレーの なまえ', pg1.pockets === 9 && /みならいパック/.test(pg1.head) && pg1.ids.every((id, i) => !i || idN(id) >= idN(pg1.ids[i - 1]) || id.replace(/\d+/, '') !== pg1.ids[i - 1].replace(/\d+/, '')) && pg1.has.every(([id, n]) => n === `×${stZ.cards[id]}`) && pg1.empty.every(([id]) => !stZ.cards[id]) && pg1.has.length + pg1.empty.length === 9 && /^1 \//.test(pg1.no), JSON.stringify(pg1).slice(0, 300));
// スワイプ（左へ）で つぎ、右へ で まえ
const swipe = async (dx) => { const bx = await page.locator('#bd-page').boundingBox(); const y = bx.y + bx.height / 2, x = bx.x + bx.width / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y); await page.mouse.move(x + dx, y); await page.mouse.up(); await page.waitForTimeout(200); };
await swipe(-120); const sw1 = await page.locator('#bd-page').getAttribute('data-page'); await swipe(120); const sw2 = await page.locator('#bd-page').getAttribute('data-page');
await page.click('[data-next]'); await page.click('[data-next]'); const bt1 = await page.locator('#bd-page').getAttribute('data-page'); await page.click('[data-prev]'); const bt2 = await page.locator('#bd-page').getAttribute('data-page');
check('④b ページおくり：スワイプ（左で つぎ・右で まえ）と まえ／つぎ の ボタン', sw1 === '2' && sw2 === '1' && bt1 === '3' && bt2 === '2', [sw1, sw2, bt1, bt2].join(' '));
// もって いる カードを さがして タップ → 大きい 表示 → バインダーに もどる（おなじ ページ）
async function findCard(id) { if (await page.locator('.bd-tocover').count()) await page.click('.bd-tocover'); for (let i = 0; i < 200; i++) { if (await page.locator(`.bd-pocket[data-card="${id}"]`).count()) return true; if (await page.locator('[data-next]').isDisabled()) return false; await page.click('[data-next]'); } return false; }
const zArt = async (id) => { if (!(await findCard(id))) return { miss: id }; const pgNo = await page.locator('#bd-page').getAttribute('data-page'); await page.click(`.bd-pocket[data-card="${id}"]`); await page.waitForTimeout(300); const r = await page.evaluate(() => { const im = document.querySelector('#sheet:not([hidden]) .fcard .fc-art img'); const art = document.querySelector('#sheet:not([hidden]) .fcard .fc-art'); return { img: im ? im.naturalWidth + 'x' + im.naturalHeight : '', emb: art ? art.querySelectorAll('svg, .emb').length + art.textContent.trim().length : 0, has: art?.classList.contains('has-img') }; }); await sheetClick('バインダーに もどる'); r.back = (await page.locator('#bd-page').getAttribute('data-page')) === pgNo && await page.locator('.binder').count() === 1; return r; };
const plainId = Object.keys(stZ.cards).find((id) => stZ.cards[id] > 0 && !TRIAL_IDS.includes(id) && !POOL_ART_IDS.includes(id) && /^[WURGC]\d/.test(id));
const zl = await zArt(trialLeg[0]), zp = await zArt(plainId);
check('④b バインダーの カードを タップすると 大きい 表示（おためしの レジェンドは イラスト 160×120・イラストの ない カードは 色の マーク）。「バインダーに もどる」で おなじ ページへ', zl.img === '160x120' && zl.has && zl.back && !zp.img && !zp.has && zp.emb > 0 && zp.back, JSON.stringify({ id: trialLeg[0], zl, plainId, zp }));
// TCGモードの コレクションは いままで どおり カードの 文・キーワード・レアリティを ぜんぶ 出す（第15弾）
{ const tid = Object.keys(stZ.cards).find((id) => stZ.cards[id] > 0 && ruleBit(id));
  await findCard(tid); const pk = await plainOf('#bd-page .bd-pocket.has .card');
  await page.click(`.bd-pocket[data-card="${tid}"]`); await page.waitForTimeout(250);
  const r = { id: tid, bit: ruleBit(tid), shown: await shownText('#sheet:not([hidden]) .sheet-body'), text: await page.locator('#sheet:not([hidden]) .fcard .fc-text').count(), rar: await page.locator('#sheet:not([hidden]) .fcard .fc-rar').count(), plain: await page.locator('#sheet:not([hidden]) .fcard.plain').count() };
  await sheetClick('バインダーに もどる');
  check('TCGモードの コレクション：カードの 文・効果・レアリティは いままで どおり 出る（大きい 表示に ルールテキスト）', pk.plain === 0 && pk.n > 0 && r.plain === 0 && r.text === 1 && r.rar === 1 && r.shown.includes(r.bit), JSON.stringify({ id: r.id, bit: r.bit, hit: r.shown.includes(r.bit), pkPlain: pk.plain })); }
await page.click('[data-back]'); await page.locator('main.tcg-menu').waitFor();
await go('grow');
const lnodes = await page.locator('.em-node[data-b=learn]').evaluateAll((xs) => xs.map((x) => `${x.dataset.gate}:${x.classList.contains('on') ? 'on' : ''}:${x.innerText.replace(/\s+/g, ' ')}`));
check('② せいちょう（第22弾）：「がくしゅう」の 枝は さかいめを ひらく 5つ（たしざん 4だん〜・ひきざん 4だん〜・3つ いじょう 7だん〜（第28弾）・まぜまぜ 5だん〜・ぶんしょうもんだい 6だん〜）と かけざん（5ポイント）の 6こ。まぜまぜ・ぶんしょうもんだい・なんばんめ（第60弾。はじめから）の たんげんを ひらく ものは ない。「パック」の 枝とは べつ・まえからの 枝も そのまま',
  (await page.locator('.em-branch').evaluateAll((xs) => xs.map((x) => x.dataset.branch).join())) === 'learn,cap,pack,quiz,deck' && lnodes.length === 6 && /^add:on:.*たしざんの 4だんから/.test(lnodes[0]) && /^sub:on:.*ひきざんの 4だんから/.test(lnodes[1]) && /^chain:on:.*3つ いじょうの けいさんの 7だんから/.test(lnodes[2]) && /^mix:on:.*まぜまぜの 5だんから/.test(lnodes[3]) && /^word:on:.*ぶんしょうもんだいの 6だんから/.test(lnodes[4]) && /^mul::.*かけざん.*5ポイント/.test(lnodes[5]) && !lnodes.some((t) => /^ord:|なんばんめ|がくしゅうに「(まぜまぜ|ぶんしょうもんだい)」/.test(t)) && await page.locator('.em-branch[data-branch=pack] .em-node').count() === 13 && await page.locator('.em-node').count() === 28, JSON.stringify(lnodes));
await page.click('.em-node[data-b=learn][data-gate=mul]'); await sheetClick('ひらく');
await shot('08_grow');
const s2 = await state();
check('⑤ せいちょうポイントで かけざん（5）を ひらく（がくしゅうの 枝は どれからでも とれる。これで がくしゅうの 枝は 6こ ぜんぶ ひらいた）', s2.gp === s.gp - 5 && s2.lgate.mul === 1 && await page.locator('.em-node.on[data-b=learn]').count() === 6, `gp ${s.gp} → ${s2.gp}`);
// パックの 枝：第3弾を せいちょうポイントで ひらく
await page.click('.em-node[data-pack=s3]'); await page.waitForTimeout(200); await sheetClick('ポイントで ひらく');
check('⑤ パックの 枝：第3弾を 3ポイントで ひらく（ねだんは そのまま）', (await state()).gp === s2.gp - 3 && (await state()).packs.s3 === 1);
await page.click('[data-back]'); await go('learn');
check('⑤ ひらくと かけざんも えらべる（なんばんめは はじめから えらべる。これで ロックの たんげんは ない）', (await page.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => `${x.dataset.unit}${x.dataset.locked ? '×' : ''}`).join())) === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && (await page.locator('[data-dpick]').evaluateAll((xs) => xs.map((x) => x.dataset.dpick).join())) === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord');

// ---- ⑥ ぶんしょうもんだい：ことば → しきを つくる → けいさん（だん B1〜B10）----
await page.click('[data-unit=word]'); await poke({ combo: 0 });
q = await ready();
await shot('09_word');
const story = await page.evaluate(() => ({ fs: parseFloat(getComputedStyle(document.getElementById('lq-story')).fontSize), t: document.getElementById('lq-story').innerText.replace(/\s+/g, ' '), steps: document.querySelector('.lq-steps').innerText.replace(/\s+/g, ' '), pad: document.querySelectorAll('.lq-pad').length, fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth }));
check('⑥ 文しょう題（1だん）：文が 大きい 字（ひらがな）で 出る。3つの ステップ（① ことば ② しきを つくる ③ けいさん）。はじめは ことばを えらぶ', story.fs >= 20 && story.fit && !/[一-龥]/.test(story.t) && /① ことばを みつける.*② しきを つくる.*③ けいさん/.test(story.steps) && story.pad === 0 && q.step === 0 && !q.tri && q.dan === 1 && /1だん/.test(await text('.lq-top h2')), JSON.stringify(story).slice(0, 160));
let w0 = (await state()).pts;
const notKw = await page.evaluate((kw) => [...document.querySelectorAll('[data-tok]')].map((x) => +x.dataset.tok).find((i) => !kw.includes(i)), q.kw);
await page.click(`[data-tok="${notKw}"]`); await page.waitForTimeout(150);
check('⑥ ちがう ことばを おすと「おしい」（小さい 表示）。コインは ふえない', (await state()).pts === w0 && /mini/.test(await page.evaluate(() => document.querySelector('#lfx .lfx-pop')?.className || '')) && (await peek()).step === 0);
await page.click(`[data-tok="${q.kw[0]}"]`); await page.waitForTimeout(150);
await shot('09b_word_build');
check('⑥ ステップ ①：だいじな ことばを みつけると ＋10コイン。② では 文の 中の かずが タップできる・＋−の ボタン（× は まだ ない）', (await state()).pts === w0 + 10 && (await peek()).step === 1 && await page.locator('[data-bop]').count() === 2 && await page.locator('.lq-tok.num').count() === q.numToks.length && await page.locator('.lq-bslot').count() === 3);
// まちがった 式：ひきざんの じゅんばんを ぎゃくに・たしざんを ひきざんに
const [ta, tb] = q.sol.terms;
await build(q, q.sol.ops[0] === '-' ? [tb, ta] : [ta, tb], ['-']); await page.waitForTimeout(150);
check('⑥ ステップ ②：まちがった 式（ひきざんの じゅんばん ぎゃく／きごうが ちがう）では すすまない・コインも ふえない', (await peek()).step === 1 && (await state()).pts === w0 + 10, JSON.stringify(q.sol));
await page.click('[data-bslot="0"]'); const cl1 = await page.locator('.lq-bslot.on').count(); await page.click('[data-breset]'); const cl2 = await page.locator('.lq-bslot.on').count();
check('⑥ ステップ ②：うまった ますを タップすると けせる・「やりなおす」で ぜんぶ けせる', cl1 === 2 && cl2 === 0, `${cl1} ${cl2}`);
await build(q, q.sol.ops[0] === '+' ? [tb, ta] : [ta, tb], q.sol.ops); await page.waitForTimeout(150);
check('⑥ ステップ ②：とく 式が できると ＋10コイン（たしざんは いれかえても よい）。③ けいさんへ（数字の ボタン）', (await state()).pts === w0 + 20 && (await peek()).step === 2 && await page.locator('.lq-pad').count() === 1 && /しきが できた/.test(await text('.lq-note')));
await keys(q.ans); await page.waitForTimeout(250);
check('⑥ ステップ ③：けいさんが あうと ＋10コイン（ラッキーは 3ばい）。あわせて 30コイン', (await state()).pts === w0 + 20 + 10 * (q.lucky ? 3 : 1) && (await state()).learn.units.word.ok === 1, `${(await state()).pts - w0}`);
await page.waitForTimeout(1300);
// B7（はじめは なんこ？）：ことばの むきと ぎゃくの 式
await pickDan('word', 7); await poke({ combo: 0 }); q = await ready();
const b7 = { text: q.text, sol: q.sol, dan: q.dan }, p7 = (await state()).pts;
r = await solve({ ask: 0 });
check('⑥ ぶんしょうもんだいの コイン：①② は 10ずつ、③ だけ だんべつ（B7 ＝ 40。ラッキーは 3ばい）', (await state()).pts - p7 === 10 + 10 + danCoin(7) * (q.lucky ? 3 : 1) && r.coin === 20 + danCoin(7) * (q.lucky ? 3 : 1), `${(await state()).pts - p7}`);
check('⑥ B7 はじめは なんこ？：「もらうと」なら ひきざん、「たべると・あげると」なら たしざんの 式で とける', b7.dan === 7 && (/\[?(もらうと|のってきて)/.test(b7.text) ? b7.sol.ops[0] === '-' : b7.sol.ops[0] === '+') && (await state()).learn.units.word.ok === 2, JSON.stringify(b7).slice(0, 160));
// B8 3つの かず：[かず][きごう][かず][きごう][かず]
const gw = (await state()).gp;
await pickDan('word', 8); q = await ready();
await page.click(`[data-tok="${q.kw[0]}"]`); await page.waitForTimeout(150);
const slots8 = await page.locator('.lq-bslot').count();
await build(q); await page.waitForTimeout(150); await shot('10_word_tri');
const tri3 = { slots8, step: (await peek()).step };
await keys(q.ans + 1); await page.waitForTimeout(200); tri3.hint = await text('#lq-hint');
await keys(q.ans); await page.waitForTimeout(1500);
check('⑥ B8 3つの かず：ますが 5つ（かず・きごう・かず・きごう・かず）。ヒントは とちゅうの けいさんも 見せる', q.tri && tri3.slots8 === 5 && tri3.step === 2 && /ひだりから じゅんに/.test(tri3.hint) && /＝/.test(tri3.hint), JSON.stringify(tri3));
check('⑥ せいちょうポイント：ぶんしょうもんだいの 3つの かずの 初かいほう ＋2', (await state()).gp >= gw + 2 && (await state()).learn.units.word.tri === 1, `gp ${gw} → ${(await state()).gp}`);
// B9 かけざん・おかいもの（× の ボタン）／B10 つかわない かず
await pickDan('word', 9); q = await ready(); await page.click(`[data-tok="${q.kw[0]}"]`); await page.waitForTimeout(150);
const ops9 = await page.locator('[data-bop]').evaluateAll((xs) => xs.map((x) => x.dataset.bop).join(''));
await build(q); await page.waitForTimeout(150); const st9 = (await peek()).step; await keys(q.ans); await page.waitForTimeout(1500);
check('⑥ B9：＋ − × の ボタン（かけざん・おかいもの）。とく 式で ③ へ', ops9 === '+-×' && st9 === 2, `${ops9}・${q.type}`);
let yb = null;
for (let i = 0; i < 25 && !yb; i++) {
  await pickDan('word', 10); q = await ready();
  if (q.type === 'yobun') yb = q; else await page.click('[data-menu]');
}
if (yb) {
  await page.click(`[data-tok="${yb.kw[0]}"]`); await page.waitForTimeout(150);
  const nNum = await page.locator('.lq-tok.num').count();
  await build(yb, [yb.extra[0], yb.sol.terms[1]], yb.sol.ops); await page.waitForTimeout(150);
  const st10 = (await peek()).step, side10 = await text('.lq-side'); await page.click('[data-breset]');
  await build(yb); await page.waitForTimeout(150);
  check('⑥ B10 つかわない かず：その かずも タップできる かずとして ならび、それを つかった 式では すすまない。つかわない かずを のぞいた 式で すすむ', nNum === 3 && st10 === 1 && (await peek()).step === 2 && /つかわない かずも ある/.test(side10), `${nNum} ${st10} ${(await peek()).step} ${side10.slice(0, 60)} ${JSON.stringify(yb.sol)} ${yb.extra}`);
  await keys(yb.ans); await page.waitForTimeout(1500);
} else check('⑥ B10 つかわない かずの もんだいが 出る', false);
await page.click('[data-menu]'); await page.click('[data-unit=mix]');
const gm = (await state()).gp, mx = []; for (let i = 0; i < 12; i++) { r = await solve({ ask: 0 }); mx.push(r.q); }
check('⑥ まぜまぜ（1だんから）：3つの かず。1だんは 1けた 3つの たしざん、5もん れんぞくで 2だん（たす と ひく が まざる）。はじめて 3つの かずで ＋2・10もんで 初クリア ＋3', mx.every((x) => x.terms.length === 3) && mx.slice(0, 5).every((x) => x.dan === 1 && x.ops.join() === '+,+') && mx.slice(5, 10).every((x) => x.dan === 2 && x.ops.includes('-') && x.ops.includes('+')) && (await state()).gp === gm + 3 && (await state()).learn.units.mix.tri === 1, mx.map((x) => `${x.dan}:${x.ops.join('')}`).join(' '));
await page.click('[data-menu]'); await page.click('[data-back]');

// ---- ⑦ ショップ：がくしゅうの コインで パックを 買う（100コイン）→ かいふう ----
s = await state();
await go('shop');
const shopT = await text('main.pb');
await shot('11_shop');
check('⑦ ショップ：リスト（16行）。ことばは「コイン」。ひらいた 第3弾は 買える・ほかは ロック', await page.locator('.cs-sets > .cs-set').count() === 16 && (await page.locator('[data-buy]').evaluateAll((xs) => xs.map((x) => x.dataset.buy).join())) === 'p1,s1,s2,s3' && new RegExp(`コイン ${s.pts}コイン`).test(shopT) && /100コイン/.test(shopT) && !/\dP\b/.test(shopT) && /せいちょうポイント 4/.test(await text('[data-lock=s4]')), shopT.slice(0, 80));
await page.click('[data-buy=s3]'); await page.waitForTimeout(200);
const buyT = await text('#sheet .sheet-body');
await sheetClick('あける');
await gacha();
const s3 = await state();
const got = Object.keys(s3.cards).filter((id) => (s3.cards[id] || 0) > (s.cards[id] || 0));
check('⑦ パックを 100コインで 買う：コインが 100 へって、カードが 8まい ふえる（かいふうの 画面は いままでの まま）', new RegExp(`${s.pts}コイン − 100コイン ＝ ${s.pts - 100}コイン`).test(buyT.replace(/\s/g, ' ')) && s3.pts === s.pts - 100 && count(s3) === count(s) + 8 && got.length > 0, `${buyT.slice(0, 60)}・${s.pts} → ${s3.pts}`);
// もう 1パック（第1弾）
await page.click('[data-buy=s1]'); await sheetClick('あける');
await gacha();
s3.pts -= 100;
check('⑦ もう 1パック：また 100コイン へって 8まい ふえる', (await state()).pts === s3.pts && count(await state()) === count(s) + 16);
await page.click('[data-back]');
check('⑦ TCGの メニュー：コインが へって いる。あたらしい カードが 入ったら「デッキ」が つぎ', (await text('#pb-pts')) === String(s3.pts) && (await page.evaluate(() => document.querySelector('.pb-steps .next')?.dataset.go)) === 'deck');
// TCGモードで 第3弾を ひらいた あとも、おためしは「おためしパック」1しゅるい・中身は 252しゅるいの まま（ふえない）
await toHome(); await go('trial'); await page.locator('.pop-trial').waitFor();
const trialPool2 = /もって いる \d+ \/ (\d+)しゅるい/.exec(await text('.pop-trial'))?.[1];
check('⑦ TCGで ほかの パック（第3弾）を ひらいても、おためしは「おためしパック」1しゅるいの まま。中身も ふえない（252しゅるい）', (await state()).packs?.s3 && (await page.locator('[data-buy]').evaluateAll((xs) => xs.map((x) => x.dataset.buy).join())) === 'trial' && trialPool2 === '252' && !/第3弾/.test(await text('.pop-trial')), trialPool2);
await page.click('.pop-trial [data-back]'); await page.locator('.oripa-doors').waitFor(); await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor();

// ---- ⑧ デッキ ----
await go('deck');
await page.click('[data-new]'); await page.locator('.builder').waitFor();
await shot('12_builder');
await page.click('[data-a=ok]'); await page.waitForTimeout(200);
if (await page.locator('#sheet:not([hidden]) button:has-text("デッキの いちらんへ")').count()) await sheetClick('デッキの いちらんへ');
check('⑧ デッキ：もって いる カードで 2つめの デッキを くめる', (await state()).decks.length === 2 && (await state()).decks[1].cards.length >= 6);
await page.click('[data-back]');

// ---- ⑨ バトル：かつと コイン（おなじ コイン）と せいちょうポイント ----
async function battle(stop = null) {
  for (let i = 0; i < 4000; i++) {
    await page.waitForTimeout(30);
    if (stop && await stop()) return;
    if (!(await page.locator('.battle').count())) return;
    if (await page.locator('#term:not([hidden])').count()) { await page.click('#term'); continue; }
    if (await page.locator('#sheet:not([hidden]) .pick-list').count()) { await page.locator('#sheet .pick').first().click(); if (await page.locator('#sheet [data-ok]:not([disabled])').count()) await page.click('#sheet [data-ok]'); else await page.click('#sheet [data-no]'); continue; }
    if (await page.locator('#sheet:not([hidden]) .num-row').count() || await page.locator('#sheet:not([hidden]) .div-list').count()) { await page.click('#sheet [data-ok]'); continue; }
    if (await page.locator('#sheet:not([hidden]) .sheet-actions button').count()) {
      if (/かった！|まけて しまった|ひきわけ/.test(await sheetTitle())) return;
      const btns = page.locator('#sheet .sheet-actions button:not([disabled])');
      if (await btns.count()) await btns.first().click(); else await page.click('#sheet .sheet-back');
      continue;
    }
    if (await page.locator('[data-act=blockauto]').count()) { await tap('[data-act=blockauto]'); if (await tap('[data-act=blockdone]')) await page.locator('[data-act=blockdone]').waitFor({ state: 'detached', timeout: 10000 }).catch(() => {}); continue; }
    if (await page.locator('[data-act=pass]').count()) { await tap('[data-act=pass]'); continue; }
    if (await page.locator('[data-act=damage]').count()) { await tap('[data-act=damage]'); continue; }
    if (await page.locator('[data-act=auto]').count()) { if (await tap('[data-act=auto]')) await tap('[data-act=declare]'); continue; }
    const hand = page.locator('.hand-slot');
    if (await hand.count() && Math.random() < 0.92) { await tap(hand.nth(Math.floor(Math.random() * await hand.count()))); continue; }
    if (await page.locator('[data-act=attack]').count()) { await tap('[data-act=attack]'); continue; }
    if (await page.locator('[data-act=end]').count()) { await tap('[data-act=end]'); continue; }
  }
}
// きそデッキで たたかう（ロボットは でたらめに あそぶ ので、かつまで なんどか）
await go('deck'); await page.click('[data-deck=d0]'); if (await page.locator('#sheet:not([hidden]) button:has-text("この デッキを つかう")').count()) await sheetClick('この デッキを つかう'); else await sheetClick('とじる').catch(() => {});
await page.click('[data-back]');
const b0 = await state(); let tries = 0, lostOnce = null;
for (; tries < TRIES && (await state()).wins === 0; tries++) {
  if (tries) { if (!lostOnce) lostOnce = { t: await text('#sheet .sheet-body'), pts: (await state()).pts }; await sheetClick('TCGモードへ'); }
  await go('battle');
  if (!tries) check('⑨ バトル：ステージ 1 の 5人を えらべる（かつと ＋50コイン）', await page.locator('[data-foe]:not([disabled])').count() === 5 && /＋50コイン/.test(await text('[data-foe]')));
  if (!tries) { // たたかう まえの 報酬プール（コインの ことばで）
    await page.click('[data-pool="kihon:kh1"]'); await page.waitForTimeout(200);
    const pn = await text('#sheet .pp-note'), pc = await page.locator('#sheet .pp-card').count(), pl = await page.locator('#sheet .pp-L .pp-card.legend').count();
    check('⑨ たたかう まえに あいての 報酬プール（18しゅるい・レジェンドは 目立つ）が 見られる。ことばは「コイン」', pc === 18 && pl === 1 && /＋20コイン/.test(pn) && !/\dP\b/.test(pn), pn.slice(0, 80));
    await sheetClick('とじる');
  }
  await page.locator('[data-foe]').first().click(); await page.waitForTimeout(500);
  await battle();
}
await shot('13_win');
const winT = (await sheetTitle()) === 'かった！' ? await text('#sheet .sheet-body') : '';
const b1 = await state();
const m = winT.match(/(\d+)コイン ＋ (\d+)コイン ＝ (\d+)コイン/);
check(`⑨ バトルに かつ（${tries}回め）：おなじ コインが ふえる（かち ＋50、ぴったりの ボーナス）・せいちょうポイント ＋1`, b1.wins === 1 && !!m && +m[1] === b0.pts && +m[2] >= 50 && +m[3] === b0.pts + +m[2] && b1.gp === b0.gp + 1 && /かった ＋50コイン/.test(winT) && !/\dP\b/.test(winT), winT.slice(0, 120));
if (lostOnce) check('まけても コインと カードは そのまま', lostOnce.pts === b0.pts && /コインと カードは そのまま/.test(lostOnce.t));
await sheetClick('つぎへ'); await page.waitForTimeout(400);
const gotA = Object.keys(b1.cards).filter((id) => (b1.cards[id] || 0) > (b0.cards[id] || 0));
check('⑨ アンティ：かつと その あいて（ゴブリンの ガブ）の 報酬プールから カードを 1まい もらう', /アンティ/.test(await sheetTitle()) && (gotA.length === 1 ? ANTE_POOLS.kh1.includes(gotA[0]) : /かわった/.test(await text('#sheet .sheet-body'))), gotA.join());
await sheetClick('つぎへ'); await page.waitForTimeout(400);
if (await page.locator('#sheet:not([hidden]) .sheet-actions button').count()) await page.locator('#sheet:not([hidden]) .sheet-actions button').first().click();
await page.waitForTimeout(300);
if (await page.locator('[data-back]').count()) await page.click('[data-back]');
await page.locator('.pb-steps').waitFor();
const b2 = await state();
const inCards = await page.locator('main.tcg-menu').count(); await go('learn'); await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
check('⑨ バトルの あとは TCGの メニューに もどる。ホーム：バトルの コインが おなじ ところに 入って いる', inCards === 1 && (await text('#pb-pts')) === String(b2.pts) && b2.pts >= b0.pts + 50 && (await text('#pb-gp-home')) === String(b2.gp));

// ---- ⑩ まえからの「もんだい」：いままでの きまり（1もん 10・5もん れんぞくの ボーナス）で おなじ コインが ふえる ----
await go('quiz');
for (const c of ['three', 'ten', 'clock', 'kanji', 'particle']) if (await page.locator(`.qz-cat[data-cat=${c}]`).count()) await page.click(`.qz-cat[data-cat=${c}]`);
await page.click('[data-start]');
for (let k = 0; k < 5; k++) {
  await page.locator('.qz-mark[hidden]').waitFor({ state: 'attached', timeout: 5000 });
  const t = (await page.textContent('.qz-text')).replace(/\s/g, ''), mm = t.match(/^(\d+)([＋−])(\d+)/);
  for (const d of String(mm[2] === '＋' ? +mm[1] + +mm[3] : +mm[1] - +mm[3])) await page.click(`.qz-pad [data-d="${d}"]`);
  await page.click('.qz-pad [data-ok]'); await page.waitForTimeout(650);
}
check('⑩ もんだい：5もん せいかいで ＋60コイン（10 × 5 ＋ れんぞく ボーナス 10。いままでの きまり）', (await state()).pts === b2.pts + 60, `${(await state()).pts - b2.pts}`);
await page.click('[data-quit]'); await sheetClick('やめる');

// ---- まとめ開封（×5・×10）：コインを ふやして ためす ----
{
  const sv = await state(); sv.pts = 3400; await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(sv)]);
  await page.reload(); await page.locator('.pb-steps').waitFor();
  const bulk = async (sel, n, label) => {
    const s0 = await state(); await page.click(sel); await sheetClick(`${n}こ あける`);
    // レジェンド：① えんしゅつ（q：「…！？」→ get：「レジェンド ゲット！！」）→ ② カードを 大きく 見る（view・ボタンで すすむ）を 1まいずつ。
    // ながれを きろくする（1まいめの ① は タップで とばして ② に なる ことも たしかめる）
    const shows = [], flow = [];
    for (let i = 0; i < 600 && !(await page.locator('.bulk-res').count()); i++) {
      const o = await page.evaluate(() => { const e = document.getElementById('bulk-leg'); return e && { i: e.dataset.i, c: e.dataset.card, ph: e.dataset.phase, card: !!e.querySelector('.bl-card2 .fcard'), btn: e.querySelector('[data-blnext]')?.innerText.trim() || '', big: e.querySelector('.gx-big')?.innerText.replace(/\s+/g, '') || '' }; });
      if (o) {
        let x = shows.find((y) => y.i === o.i); if (!x) { x = { i: o.i, c: o.c, phases: [] }; shows.push(x); }
        const tag = `${o.i}:${o.ph}`; if (flow[flow.length - 1] !== tag) flow.push(tag);
        if (!x.phases.includes(o.ph)) x.phases.push(o.ph);
        if (o.ph === 'get') x.big = o.big;
        if (o.ph === 'q' && shows.length === 1 && label === 'trial10' && !x.skipped) { x.skipped = true; await page.click('#bulk-leg'); await page.waitForTimeout(120); continue; }
        if (o.ph === 'view') { x.card = o.card; x.btn = o.btn; if (shows.length === 1) await shot(`12_bulk_leg_${label}`); await page.click('[data-blnext]'); }
      } else if (shows.length && flow[flow.length - 1] !== 'gap') flow.push('gap');
      await page.waitForTimeout(70);
    }
    flow.push('result');
    await page.locator('.bulk-res').waitFor(); await shot(`12_bulk_${label}`);
    const r = await page.evaluate(() => ({ packs: document.querySelectorAll('.bulk-pack').length, cards: document.querySelectorAll('.bulk-card').length, per: [...document.querySelectorAll('.bulk-pack')].map((p) => ({ n: p.querySelectorAll('.bulk-card').length, sp: !!p.querySelector('[data-sp]'), spL: p.querySelector('[data-sp]')?.classList.contains('legend') })), legends: document.querySelectorAll('.bulk-card.legend').length, legendGlow: [...document.querySelectorAll('.bulk-card.legend')].every((x) => getComputedStyle(x).animationName === 'bulk-rainbow'), news: document.querySelectorAll('.bulk-card .new').length, newIds: [...document.querySelectorAll('.bulk-card')].filter((x) => x.querySelector('.new')).map((x) => x.dataset.card), ids: [...document.querySelectorAll('.bulk-card')].map((x) => x.dataset.card), sum: document.getElementById('bulk-sum').innerText.replace(/\s+/g, ' ') }));
    return { s0, s1: await state(), r, shows, flow };
  };
  // がくしゅうモード：おためしパック ×5
  await go('trial'); await page.locator('.pop-trial').waitFor();
  const t5 = await bulk('[data-buyn=trial][data-n="10"]', 10, 'trial10');
  const tr0 = t5.s0.trial, tr1 = t5.s1.trial;
  let miss = tr0.miss, okPity = true; for (const p of t5.r.per) { if (miss >= 2 && !p.sp) okPity = false; miss = p.sp ? 0 : miss + 1; }
  const gotN = Object.values(tr1.got).reduce((t, x) => t + x, 0) - Object.values(tr0.got).reduce((t, x) => t + x, 0);
  check('まとめ開封（おためし ×10）：10パック・80まい・1000コイン へる。カードは コレクションに 入り、ぜんぶ trial.got にも', t5.r.packs === 10 && t5.r.cards === 80 && t5.r.per.every((p) => p.n === 8) && t5.s1.pts === t5.s0.pts - 1000 && count(t5.s1) === count(t5.s0) + 80 && gotN === 80 && t5.s1.opened === t5.s0.opened + 10, JSON.stringify({ pts: [t5.s0.pts, t5.s1.pts], gotN }));
  const legIds = t5.r.ids.filter((id) => BY_ID[id]?.rar === 'L');
  const fl = t5.flow.filter((x) => x !== 'gap');
  check('まとめ開封で レジェンドが 出た とき だけ、出た じゅんに 1まいずつ：① えんしゅつ（「…！？」→「レジェンド ゲット！！」）→ ② その カードを 大きく 見る（「つぎへ」、さいごは「けっかへ」）→ つぎの レジェンドの ① … → グリッドの 結果', legIds.length >= 2 && t5.shows.length === legIds.length && t5.shows.every((x, i) => x.c === legIds[i] && x.card && x.btn === (i + 1 < legIds.length ? 'つぎへ' : 'けっかへ') && (i === 0 || (x.phases.join() === 'q,get,view' && /レジェンドゲット/.test(x.big)))) && fl.join(' ') === [...legIds.flatMap((_, i) => (i === 0 ? ['0:q', '0:view'] : [`${i}:q`, `${i}:get`, `${i}:view`])), 'result'].join(' ') && t5.r.legends === legIds.length, JSON.stringify({ legIds, flow: fl.join(' ') }));
  check('まとめ開封の レジェンドの えんしゅつ（①）は タップで とばせる（すぐ ② カードの 画面へ）', t5.shows[0].skipped && t5.shows[0].phases.join() === 'q,view', t5.shows[0].phases.join());
  check('まとめ開封（おためし）：とくべつ枠と はずれ ほしょうは 1パックごと（2れんぞく はずれの つぎは かならず レジェンド・かぞえは パックごとに すすむ）', tr1.n === tr0.n + 10 && okPity && miss === tr1.miss && t5.r.per.every((p) => !p.sp || p.spL), JSON.stringify({ tr0: [tr0.n, tr0.miss], tr1: [tr1.n, tr1.miss], per: t5.r.per.map((p) => (p.sp ? 'L' : '-')).join('') }));
  const seenB = new Set(Object.keys(t5.s0.cards).filter((id) => t5.s0.cards[id] > 0)), expNew = [];
  for (const id of t5.r.ids) if (!seenB.has(id)) { seenB.add(id); expNew.push(id); }
  check('まとめ開封の 結果：ぜんぶを グリッドで 1まいずつ の えんしゅつ なし。レジェンドは にじいろに 光る。はじめての しゅるいに NEW。上に あわせた かず（何まい中 レジェンド 何まい・あたらしい カード 何しゅるい）', await page.locator('.gacha').count() === 0 && t5.r.legendGlow && t5.r.news === expNew.length && t5.r.newIds.join() === expNew.join() && t5.r.sum === `レジェンド ${t5.r.legends}まい・あたらしい ${expNew.length}しゅるい`, t5.r.sum);
  const bulkPlain = await plainOf('.bulk-card .card');
  await page.locator('.bulk-card').first().click(); await page.waitForTimeout(250); const bigB = await page.locator('#sheet:not([hidden]) .fcard').count(); const bigBP = await plainOf('#sheet:not([hidden]) .fcard'); await sheetClick('もどる');
  check('まとめ開封（おためし・がくしゅうモード）：結果の ならびも 大きい 表示も 名前・色・イラスト・コスト・P/T だけ', isPlainOk(bulkPlain) && isPlainOk(bigBP), JSON.stringify({ bulkPlain, bigBP }));
  await page.click('.bulk-res [data-back]'); await page.locator('.pop-trial').waitFor();
  check('まとめ開封の 結果の カードを タップすると 大きく 見られる。「パック（おためし）へ」で もどる。のこり 2400コイン → ×10 も おせる', bigB === 1 && !(await page.locator('[data-buyn=trial][data-n="10"]').isDisabled()));
  // TCGモード：パック（TCG）×10・コイン不足
  await page.click('.pop-trial [data-back]'); await page.locator('.oripa-doors').waitFor();
  await go('shop'); await page.waitForTimeout(150);
  const sh10 = await bulk('[data-buyn=p1][data-n="10"]', 10, 'shop10');
  { const g = await plainOf('.bulk-card .card'); check('パック（TCG）の まとめ開封の 結果は いままで どおり（レアリティ・キーワード・タイプを 出す。がくしゅうモードの 見た目では ない）', g.n > 0 && g.plain === 0 && (await page.locator('.bulk-card .card .rar').count()) > 0, JSON.stringify(g)); }
  check('まとめ開封（パック（TCG）みならい ×10）：10パック・1000コイン。中身は ショップと おなじ（みならいパックの カードだけ・とくべつ枠 なし・trial は かわらない）', sh10.r.packs === 10 && sh10.s1.pts === sh10.s0.pts - 1000 && count(sh10.s1) === count(sh10.s0) + sh10.r.cards && sh10.r.per.every((p) => !p.sp) && JSON.stringify(sh10.s1.trial) === JSON.stringify(sh10.s0.trial), JSON.stringify({ pts: [sh10.s0.pts, sh10.s1.pts], cards: sh10.r.cards }));
  check('パック（TCG）の まとめ開封でも、出た レジェンドの かず だけ ①えんしゅつ → ②カード', sh10.shows.length === sh10.r.legends && sh10.shows.every((x) => BY_ID[x.c]?.rar === 'L' && x.phases.join() === 'q,get,view' && x.card), `${sh10.shows.length} / ${sh10.r.legends}`);
  // レジェンドが 出ない ばめん：みならいパックの レジェンドを ぜんぶ 4まい もって いる（4まい もって いる カードは 出ない）
  { const sv2 = await state(); for (const id of packsFor().find((p) => p.id === 'p1').ids.filter((id) => BY_ID[id]?.rar === 'L')) sv2.cards[id] = 4; await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(sv2)]); await page.reload(); await page.locator('.pb-steps').waitFor(); await go('shop'); await page.waitForTimeout(150); }
  const sh5 = await bulk('[data-buyn=p1][data-n="5"]', 5, 'shop5');
  check('レジェンドが 1まいも 出ない まとめ開封では えんしゅつ なしで すぐ グリッドの 結果', sh5.r.legends === 0 && sh5.shows.length === 0 && sh5.r.packs === 5, `${sh5.r.legends} ${sh5.shows.length}`);
  await page.click('.bulk-res [data-back]'); await page.waitForTimeout(200);
  const dis = await page.locator('[data-buyn=p1]').evaluateAll((xs) => xs.map((x) => `${x.dataset.n}${x.disabled ? '×' : ''}`).join());
  check('コインが たりない ときは まとめ開封の ボタンが おせない（のこり 900コイン：×5 は おせる・×10〜×50 は おせない。買える ぶん だけ あける ことは しない）', (await state()).pts === 900 && dis === '5,10×,20×,30×,40×,50×', dis);
  // ---- 第33弾：×20・×50（大きな まとめ開封）----
  const setPts = async (n) => { const sv3 = await state(); sv3.pts = n; await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(sv3)]); await page.reload(); await page.locator('.pb-steps').waitFor(); };
  await setPts(3500); await go('shop'); await page.waitForTimeout(150);
  const dis35 = await page.locator('[data-buyn=p1]').evaluateAll((xs) => xs.map((x) => `${x.dataset.n}${x.disabled ? '×' : ''}`).join());
  check('第33弾：のこり 3500コイン → ×5〜×30 は おせる・×40・×50 は おせない（代金 ＝ 100コイン × こ数）', dis35 === '5,10,20,30,40×,50×' && (await page.locator('[data-buyn=p1][data-n="30"]').innerText()).includes('3000'), dis35);
  const resInfo = () => page.evaluate(() => {
    const rows = [...document.querySelectorAll('.bulk-row')].map((r) => ({ id: r.dataset.card, n: +r.dataset.n, isNew: !!r.querySelector('.new') }));
    const rar = Object.fromEntries([...document.querySelectorAll('#bulk-rar li')].map((li) => [li.dataset.rar, +li.querySelector('b').textContent]));
    const head = [...document.querySelectorAll('.bulk-res > :not(.bulk-sumlist):not(.bulk-legs):not(.bulk-list)')].map((e) => e.innerText).join(' ').replace(/\s+/g, ' '); // カードの なまえ いがいの ことば
    const rarEl = !!document.getElementById('bulk-rar');
    const sum = document.getElementById('bulk-sum').innerText.replace(/\s+/g, '');
    return { head, rarEl, big: document.querySelector('.bulk-res').classList.contains('big'), packs: +document.querySelector('.bulk-res').dataset.packs, rows, rar, sum, cards: document.querySelectorAll('.bulk-card').length, legChips: [...document.querySelectorAll('.bulk-leg-chip')].map((b) => b.dataset.card), dom: document.querySelectorAll('#app *').length };
  });
  // まだ そろって いない パック（みならいは ここまでで ほぼ そろって いて とちゅうで コンプリートに なる）
  const p20 = await page.evaluate(() => [...document.querySelectorAll('[data-buyn][data-n="20"]:not([disabled])')].map((b) => b.dataset.buyn).find((id) => id !== 'p1' && id !== 'trial'));
  const sh20 = await bulk(`[data-buyn=${p20}][data-n="20"]`, 20, 'shop20');
  const r20 = await resInfo(), tot20 = r20.rows.reduce((t, x) => t + x.n, 0);
  check('第33弾 パック（TCG）×20：20パック・2000コイン・クールダウンは 1回（packAt 1つ）。結果は カードごとに まとめた ならび（合計・レアリティべつ・あたらしい しゅるい が あう）',
    sh20.s1.pts === sh20.s0.pts - 2000 && sh20.s1.opened === sh20.s0.opened + 20 && r20.big && r20.packs === 20 && r20.cards === 0 && tot20 === count(sh20.s1) - count(sh20.s0) && Object.values(r20.rar).reduce((t, x) => t + x, 0) === tot20 && new RegExp(`ぜんぶで${tot20}まい`).test(r20.sum) && r20.rows.filter((x) => x.isNew).length === +(/カード(\d+)しゅるい/.exec(r20.sum) || [])[1],
    JSON.stringify({ p20, pts: [sh20.s0.pts, sh20.s1.pts], tot20, rar: r20.rar, sum: r20.sum }));
  check('第35弾 パック（TCG）の 結果は いままで どおり：「ぜんぶで ○まい」と レアリティべつの まい数（コモン・アンコモン・レア・レジェンド）を 出す', r20.rarEl && Object.keys(r20.rar).length >= 2 && /コモン/.test(r20.head) && /ぜんぶで/.test(r20.sum), JSON.stringify({ rar: r20.rar, sum: r20.sum }));
  await page.click('.bulk-res [data-back]'); await page.waitForTimeout(200);
  // おためし ×50（最大 400まい）：レジェンドの えんしゅつは「まとめて みる」で とばして 結果へ
  await setPts(6000); await go('trial'); await page.locator('.pop-trial').waitFor();
  const s50a = await state(), t50 = Date.now();
  await page.click('[data-buyn=trial][data-n="50"]'); await sheetClick('50こ あける');
  await page.locator('#bulk-leg').waitFor();
  const legFirst = { all: await page.locator('#bulk-leg [data-blall]').count(), i: await page.locator('#bulk-leg').getAttribute('data-i') };
  await shot('33_bulk_leg_trial50'); await page.click('#bulk-leg [data-blall]');
  await page.locator('.bulk-res').waitFor(); const tRes = Date.now() - t50;
  const s50 = await state(), r50 = await resInfo(), tot50 = r50.rows.reduce((t, x) => t + x.n, 0);
  await shot('33_bulk_trial50');
  const legN = r50.rows.filter((x) => BY_ID[x.id]?.rar === 'L').reduce((t, x) => t + x.n, 0), legKinds = new Set(r50.rows.filter((x) => BY_ID[x.id]?.rar === 'L').map((x) => x.id));
  check('第33弾 おためし ×50：50パック・400まい・5000コイン。「まとめて みる」で のこりの レジェンドの えんしゅつを とばして すぐ 結果へ（えんしゅつは 1まいめ だけ）',
    s50.pts === s50a.pts - 5000 && s50.opened === s50a.opened + 50 && tot50 === 400 && count(s50) === count(s50a) + 400 && legFirst.all === 1 && legFirst.i === '0' && !(await page.locator('#bulk-leg').count()) && r50.big && r50.packs === 50,
    JSON.stringify({ pts: [s50a.pts, s50.pts], tot50, legFirst, tRes }));
  check('第33弾 おためし ×50：レジェンド枠は 1パックごと（50パック ぶん かぞえが すすむ・2れんぞく はずれの つぎは かならず → 50パックで 16まい いじょう。はずれの かぞえは 2 まで）',
    s50.trial.n === s50a.trial.n + 50 && s50.trial.miss <= 2 && legN >= 16 && Object.values(s50.trial.got).reduce((t, x) => t + x, 0) - Object.values(s50a.trial.got).reduce((t, x) => t + x, 0) === 400,
    JSON.stringify({ n: [s50a.trial.n, s50.trial.n], miss: s50.trial.miss, legN }));
  const new50 = r50.rows.filter((x) => x.isNew).length;
  check('第35弾 がくしゅうモード（おためし）の 結果：上は「レジェンド ○まい・あたらしい ○しゅるい」の 2つ だけ。レアリティべつの まい数（コモン・アンコモン・レア）は 出さない',
    r50.sum === `レジェンド${legN}まい・あたらしい${new50}しゅるい` && !r50.rarEl && !Object.keys(r50.rar).length && !/コモン|アンコモン|レア(?!ジェンド)|レアリティ/.test(r50.head) && !/ぜんぶで/.test(r50.head), JSON.stringify({ sum: r50.sum, rarEl: r50.rarEl, head: r50.head.slice(0, 200) }));
  check('第33弾 結果一覧（×50）：合計 400まい・あたらしい しゅるい・出た レジェンドの いちらん（しゅるいが あう）。カードの 絵は ならべず かるい（DOM 2000 いか）',
    tot50 === 400 && r50.legChips.length === legKinds.size && r50.legChips.every((id) => legKinds.has(id)) && r50.cards === 0 && r50.dom < 2000,
    JSON.stringify({ rar: r50.rar, legChips: r50.legChips.length, legKinds: legKinds.size, dom: r50.dom }));
  await page.locator('.bulk-leg-chip').first().click(); await page.waitForTimeout(250);
  const legBig = await page.locator('#sheet:not([hidden]) .fcard').count(); await sheetClick('もどる');
  await page.locator('.bulk-row').first().click(); await page.waitForTimeout(250);
  const rowBig = await page.locator('#sheet:not([hidden]) .fcard').count(); const rowPlain = await plainOf('#sheet:not([hidden]) .fcard'); await sheetClick('もどる');
  check('第33弾 結果一覧：レジェンドの いちらんも カードの ならびも タップで 大きく 見られる（がくしゅうモードの 見た目のまま）', legBig === 1 && rowBig === 1 && isPlainOk(rowPlain), JSON.stringify({ legBig, rowBig }));
  { const { tapOverlaps } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href); const tp = await tapOverlaps(page);
    check('第33弾 結果一覧（×50）：タップの かさなり なし', !tp.pairs.length && !tp.near.length, JSON.stringify(tp.pairs.concat(tp.near).slice(0, 3))); }
  await page.click('.bulk-res [data-back]'); await page.locator('.pop-trial').waitFor();
}
// ---- ⑪ セーブ ----
const ks = await page.evaluate(() => Object.keys(localStorage));
check('⑪ セーブの キーは この アプリの もの だけ（motg-sansu-oripa…）。まえの アプリの キー（mtg-…・keisan-…）を つくらない', ks.length > 0 && ks.every((k) => k.startsWith('motg-sansu-oripa')) && ks.includes(KEY), ks.join(' '));
const fin = await state();
check('⑪ セーブの 中身：コイン・せいちょうポイント・カード・デッキ・せいちょう（枝と パック）・がくしゅうの すすみ。名前などは 入らない', ['pts', 'gp', 'cards', 'decks', 'tree', 'packs', 'learn', 'lgate'].every((k) => k in fin) && fin.lgate.mul === 1 && fin.lgate.add === 1 && fin.learn.best >= 20 && ['sf', 's20'].every((k) => fin.learn[k] === 1) && !/name"\s*:\s*"(?!きそデッキ|デッキ)/.test(JSON.stringify({ ...fin, decks: [] })), Object.keys(fin).join(','));
// まえの アプリの キーが あっても 読まない・書かない
await page.evaluate(() => { const raw = Object.getPrototypeOf(localStorage); const set = (k, v) => Object.getOwnPropertyDescriptor(raw, 'setItem'); });
const iframeSet = async (k, v) => page.evaluate(([k, v]) => { const f = document.createElement('iframe'); document.body.appendChild(f); f.contentWindow.Storage.prototype.setItem.call(localStorage, k, v); f.remove(); }, [k, v]);
const iframeGet = async (k) => page.evaluate((k) => { const f = document.createElement('iframe'); document.body.appendChild(f); const v = f.contentWindow.Storage.prototype.getItem.call(localStorage, k); f.remove(); return v; }, k);
await iframeSet('mtg-packbattle-solo-v1', JSON.stringify({ v: 8, pts: 9999, gp: 99, cards: { W10: 4 }, decks: [], wins: 50, starter: 1, open: 1 }));
await iframeSet('keisan-oripa-v1', JSON.stringify({ coins: 7777, cards: { N0: 3 }, combo: 30 }));
await page.reload(); await page.locator('.pb-steps').waitFor();
const after = await state();
check('⑪ よみこみなおしても つづきから（コイン・せいちょうポイント・たんげん・れんぞく）', after.pts === fin.pts && after.gp === fin.gp && after.lgate.mul === 1 && after.learn.units.add.ok === fin.learn.units.add.ok && (await text('#pb-pts')) === String(fin.pts));
check('⑪ まえの アプリ（パック＆バトル 単体版・けいさんオリパ）の セーブは ひきつがない・書きかえない', after.pts !== 9999 && after.wins === fin.wins && JSON.parse(await iframeGet('mtg-packbattle-solo-v1')).pts === 9999 && JSON.parse(await iframeGet('keisan-oripa-v1')).coins === 7777);
// はじめから やりなおす
await page.click('[data-reset]'); await sheetClick('やりなおす');
const z = await state();
check('はじめから やりなおす：コイン 200・せいちょうポイント 0・たんげんは ロックに もどる。TCGモードも ロック（？？？）に もどる', z.pts === 200 && z.gp === 0 && !z.tree.learn && !Object.keys(z.lgate || {}).length && z.learn.units.add.ok === 0 && z.learn.combo === 0 && z.tcg === 0 && (await gos()) === 'learn,trial,binder,easy,gate');

// ---- ⑭ セーブの うつしかえ：まえの 合体版の セーブ（tcg が ない）----
{
  const base = { ...z }; delete base.tcg;
  const mig = async (o) => { await iframeSet(KEY, JSON.stringify({ ...base, ...o })); await page.reload(); await page.locator('.oripa-doors').waitFor(); return { tcg: (await state()).tcg, gos: await gos(), pts: (await state()).pts }; };
  const m0 = await mig({});
  const m1 = await mig({ opened: 2, cards: { ...base.cards, W10: (base.cards.W10 || 0) + 3 } });
  const m2 = await mig({ wins: 1, beat: { 'th-e:0': 1 } });
  const m3 = await mig({ cards: { ...base.cards, W10: (base.cards.W10 || 0) + 1 } });
  const m4 = await mig({ tcg: 0, opened: 3, wins: 2 });
  // まえの 形（v7）の うつしかえで「もって いる カードの パックは ひらく」：おためしで 出た カード（trial.got）は かぞえない
  const m5 = await mig({ v: 7, tcg: 1, cards: { ...base.cards, FG02: 1 }, trial: { n: 1, miss: 0, got: { FG02: 1 } } }); m5.packs = (await state()).packs;
  const m6 = await mig({ v: 7, tcg: 1, cards: { ...base.cards, FG02: 1 } }); m6.packs = (await state()).packs;
  check('⑭ おためしで 出た カード（trial.got）は「もって いる カードで パックが ひらく」に かぞえない（パックで 手に 入れた ときだけ ひらく）', !m5.packs.s10 && m6.packs.s10 === 1, JSON.stringify({ m5: m5.packs, m6: m6.packs }));
  check('⑭ まえの セーブ：まっさら（きそデッキ だけ・かち なし）は ロックの まま。パックを あけた・てきに かった・きそデッキより 多く カードを もって いる セーブは TCGモードが ひらいた ことに なる。tcg が もう ある セーブは その まま。コインなどは かわらない',
    m0.tcg === 0 && m0.gos === 'learn,trial,binder,easy,gate' && m1.tcg === 1 && m1.gos === 'learn,trial,binder,easy,tcg' && m2.tcg === 1 && m3.tcg === 1 && m4.tcg === 0 && [m0, m1, m2, m3].every((m) => m.pts === 200), JSON.stringify({ m0, m1, m2, m3, m4 }));
  await mig({ opened: 1, tcg: 1 }); // ここから さきは TCGモードが ひらいた セーブで
}

// ---- ⑫ ぜんがめんの ボタン ----
{
  const b0 = await text('.oripa-full');
  const can = await page.evaluate(() => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled));
  await page.click('.oripa-full'); await page.waitForTimeout(600);
  const on = await page.evaluate(() => ({ full: !!(document.fullscreenElement || document.webkitFullscreenElement), t: document.getElementById('full-exit')?.innerText.trim() || '', home: !!document.querySelector('.pb-steps'), hid: getComputedStyle(document.querySelector('.oripa-full')).display === 'none' }));
  await page.click('#full-exit'); await page.waitForTimeout(600); // 第38弾：ぜんがめんの あいだは 上の「✕ ぜんがめんを やめる」で やめる（見出しの ボタンは かくれる）
  const off = await page.evaluate(() => ({ full: !!(document.fullscreenElement || document.webkitFullscreenElement), t: document.querySelector('.oripa-full').innerText.trim() }));
  check('⑫ ホームに「ぜんがめん」の ボタン。おすと ぜんがめん（見出しの ボタンは かくれて、上に「✕ ぜんがめんを やめる」）。それを おすと もどる', b0 === 'ぜんがめん' && can && on.full && on.home && on.hid && /ぜんがめんを やめる/.test(on.t) && !off.full && off.t === 'ぜんがめん', JSON.stringify({ b0, can, on, off }));
  await go('learn');
  check('⑫ がくしゅうの メニューにも ぜんがめんの ボタン', await page.locator('.lq-menu .oripa-full').count() === 1);
  await page.click('[data-back]');
  // ブラウザが ぜんがめんを ゆるさない とき（iPhone など）：おしても こわれない・わけが 出る
  await page.evaluate(() => { for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(document, k, { configurable: true, get: () => false }); });
  await go('learn'); await page.click('[data-back]');
  const offCls = await page.locator('.oripa-full.off').count();
  await page.click('.oripa-full'); await page.waitForTimeout(300);
  const tip = await text('#sheet .sheet-body');
  check('⑫ ぜんがめんが つかえない ブラウザ：ボタンは うすく 出て、おすと「できない」と わかる（こわれない）', offCls === 1 && /ぜんがめんに できない/.test(tip) && errors.length === 0, tip.slice(0, 60));
  await sheetClick('とじる');
  await page.evaluate(() => { for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) delete document[k]; });
}

// ---- ⑬ よこ画面（iPad：1180×820）と たて画面 ----
{
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.pts = 900; s.gp = 12; s.tree = { learn: 2 }; for (const id of ['W11', 'W14', 'U01', 'U30', 'R02', 'R28', 'G09', 'G11']) s.cards[id] = 4; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await page.setViewportSize({ width: 1180, height: 820 }); await page.reload(); await page.locator('.pb-steps').waitFor();
  const box = (sel) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; }, sel);
  const doc = () => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: innerWidth, h: innerHeight }));
  const cols = (sel) => page.evaluate((q) => new Set([...document.querySelectorAll(q)].map((e) => Math.round(e.getBoundingClientRect().left))).size, sel);
  const L = {};
  L.home = { main: await box('main.pb'), stats: await box('.pb-stats'), steps: await box('.pb-steps'), doc: await doc() }; await shot('L1_home');
  check('⑬ よこ画面・ホーム：はばを 広く つかう（1000px いじょう）。左に ようす・右に 入口の 2れつ。横に はみ出さない', L.home.main.w >= 1000 && L.home.steps.x > L.home.stats.r && L.home.steps.y < L.home.stats.b && L.home.doc.sw <= 1180 && L.home.doc.sh <= 900, JSON.stringify(L.home));
  await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor(); L.cards = { stats: await box('.pb-stats'), grid: await box('.tcg-grid'), cols: await cols('.tcg-grid > li'), small: await box('.tcg-small'), back: await box('main.tcg-menu .nav-back'), doc: await doc() }; await shot('L1b_tcg');
  check('⑬ よこ画面・TCGの メニュー：左に ようす・右に 大きい 入口 4つ（2×2）と 小さい 入口。上に「ホームへ もどる」。1画面', L.cards.grid.x > L.cards.stats.r && L.cards.cols === 2 && L.cards.small.x > L.cards.stats.r && L.cards.back.y < L.cards.stats.y && L.cards.doc.sw <= 1180 && L.cards.doc.sh <= 820, JSON.stringify(L.cards));
  await page.click('main.tcg-menu .nav-back');
  await go('learn');
  L.menu = { stats: await box('.pb-stats'), steps: await box('.pb-steps'), doc: await doc() }; await shot('L2_learn');
  check('⑬ よこ画面・がくしゅうの メニュー：左に ようす・右に たんげん 4つ', L.menu.steps.x > L.menu.stats.r && L.menu.doc.sw <= 1180 && L.menu.doc.sh <= 900, JSON.stringify(L.menu));
  await page.click('[data-unit=add]'); await page.waitForTimeout(300); await shot('L3_quiz_pres');
  let lq = await ready();
  L.quiz = { board: await box('#lq-board'), pad: await box('.lq-pad'), key: await box('.lq-key'), doc: await doc(), fs: await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('lq-eq')).fontSize)) }; await shot('L4_quiz');
  check('⑬ よこ画面・もんだい：1画面（スクロール なし）。左に 式、右に 数字の ボタン。式の 字は 64px いじょう・ボタンは 大きい', L.quiz.pad.x >= L.quiz.board.r && L.quiz.board.w >= 600 && L.quiz.doc.sh <= 820 && L.quiz.doc.sw <= 1180 && L.quiz.pad.b <= 820 && L.quiz.fs >= 64 && L.quiz.key.h >= 100, JSON.stringify(L.quiz));
  await keys(lq.ans === 11 ? 12 : 11); await page.waitForTimeout(200);
  check('⑬ よこ画面・もんだい：ヒントが 出ても 1画面に おさまる', (await doc()).sh <= 820 && (await box('#lq-hint')).b <= (await box('#lq-board')).b);
  await page.click('[data-menu]'); await page.click('[data-unit=word]'); lq = await ready(); await page.waitForTimeout(1200);
  L.word = { board: await box('#lq-board'), side: await box('.lq-side'), story: await box('#lq-story'), doc: await doc(), fs: await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('lq-story')).fontSize)) }; await shot('L5_word');
  await page.click(`[data-tok="${lq.kw[0]}"]`); await page.waitForTimeout(200);
  L.word.ops = await box('.lq-ops'); await shot('L6_word_op');
  check('⑬ よこ画面・文しょう題：1画面。左に 文（字は 28px いじょう）、右に たす？ ひく？', L.word.side.x >= L.word.board.r && L.word.fs >= 28 && L.word.doc.sh <= 820 && L.word.story.b <= L.word.board.b && L.word.ops.x >= L.word.board.r && L.word.ops.b <= 820, JSON.stringify(L.word));
  await page.click('[data-menu]'); await page.click('[data-back]');
  await go('shop'); L.shop = { cols: await cols('.cs-sets > .cs-set'), doc: await doc() }; await shot('L7_shop'); await page.click('[data-back]');
  await go('grow'); L.grow = { w: (await box('.em-branch')).w, row: await page.evaluate(() => new Set([...document.querySelectorAll('.em-branch[data-branch=pack] .em-node')].map((e) => Math.round(e.getBoundingClientRect().top))).size), doc: await doc() }; await shot('L8_grow'); await page.click('[data-back]');
  await go('deck'); L.decks = { cols: await page.evaluate(() => getComputedStyle(document.querySelector('.cs-decks')).gridTemplateColumns.split(' ').length), doc: await doc() }; await shot('L9_decks');
  await page.click('[data-new]'); await page.locator('.builder').waitFor(); L.builder = { main: await box('main.builder'), list: await box('.bp-list'), detail: await box('.bp-detail'), doc: await doc() }; await shot('L10_builder');
  await page.click('[data-a=ok]'); await page.waitForTimeout(200);
  if (await page.locator('#sheet:not([hidden]) button:has-text("デッキの いちらんへ")').count()) await sheetClick('デッキの いちらんへ');
  await page.click('[data-back]');
  await go('battle'); L.arena = { cols: await cols('.st-ch > ol > li'), doc: await doc() }; await shot('L11_arena');
  check('⑬ よこ画面・ショップ／デッキの いちらん／あいての リスト：2れつ。せいちょう：はば いっぱい（パックの 枝は 3だん いない）。横に はみ出さない', L.shop.cols === 2 && L.decks.cols === 2 && L.arena.cols === 2 && L.grow.w >= 1000 && L.grow.row <= 3 && [L.shop, L.grow, L.decks, L.arena].every((x) => x.doc.sw <= 1180), JSON.stringify({ shop: L.shop, grow: L.grow, decks: L.decks, arena: L.arena }));
  check('⑬ よこ画面・デッキを くむ：はばを 広く つかう（カードの ならびと せつめいの 2まい）', L.builder.main.w >= 1000 && L.builder.detail.x >= L.builder.list.r - 2 && L.builder.doc.sw <= 1180, JSON.stringify(L.builder));
  await page.locator('[data-foe]').first().click(); await page.waitForTimeout(500);
  if (await page.locator('#sheet:not([hidden]) button:has-text("はじめる")').count()) await sheetClick('はじめる');
  await page.locator('.battle').waitFor(); await page.waitForTimeout(1500);
  L.battle = { b: await box('.battle'), doc: await doc() }; await shot('L12_battle');
  check('⑬ よこ画面・バトル：画面 いっぱい（スクロール なし）', L.battle.b.w >= 1100 && L.battle.doc.sh <= 820 && L.battle.doc.sw <= 1180, JSON.stringify(L.battle));
  await page.click('[data-act=menu]'); await sheetClick('TCGモードへ もどる'); await page.locator('main.tcg-menu').waitFor(); await page.click('main.tcg-menu .nav-back');
  // たて画面に もどす：まえの ならび（1れつ）
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  const P = { stats: await box('.pb-stats'), steps: await box('.pb-steps'), main: await box('main.pb'), doc: await doc() };
  await go('learn'); await page.click('[data-unit=add]'); await ready();
  P.board = await box('#lq-board'); P.pad = await box('.lq-pad'); P.q = await doc();
  await page.click('[data-menu]'); await page.click('[data-back]'); await go('shop'); P.shop = await cols('.cs-sets > .cs-set'); await page.click('[data-back]');
  check('⑬ たて画面（390×844）：いままでの ならび（入口は ようすの 下・数字の ボタンは 式の 下・ショップは 1れつ）。横に はみ出さない', P.steps.y >= P.stats.b && P.main.w <= 390 && P.pad.y >= P.board.b && P.shop === 1 && P.doc.sw <= 390 && P.q.sw <= 390, JSON.stringify(P));
}

// ---- カットイン（合体版でも：イラストの ある カードが 場に 出ると 帯が すべりこむ・たたかいの くわしくに イラスト。2026-11-30）----
{
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.tcg = 1; s.cards.W26 = 4; s.cards.W10 = (s.cards.W10 || 0) + 2; s.cards.W02 = (s.cards.W02 || 0) + 2; s.tree = { ...s.tree, cap: 5, deck: 2 }; s.decks.push({ id: 'dcut', name: 'カットイン', cards: [...Array(4).fill('W26'), 'W10', 'W10', 'W02', 'W02'] }); s.active = 'dcut'; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await page.reload(); await page.locator('.pb-steps').waitFor();
  // とまる ところ：ブリマーズの カットインが 出て、ブリマーズが 場に いて、まどが ない
  const ready = () => page.evaluate(() => (window.__cutLog || []).some((x) => x.id === 'W26') && [...document.querySelectorAll('.zone.mine .perm')].some((p) => /ブリマーズ/.test(p.textContent)) && document.getElementById('sheet').hidden);
  // ロボットは でたらめに あそぶ ので、ブリマーズを 出す まえに たたかいが おわる（まけ・ブリマーズが たおれる）ことが ある：5回まで
  let log = [], ci = null, det = 0;
  for (let t = 0; t < 5 && !det; t++) {
    if (await page.locator('#sheet:not([hidden]) button:has-text("TCGモードへ")').count()) await sheetClick('TCGモードへ');
    if (await page.locator('.battle').count()) { await page.locator('[data-act=menu]:not([disabled])').click({ timeout: 90000 }); await sheetClick('TCGモードへ もどる'); } // あいての ターンの あいだは メニューが おせない：おせる まで まつ（第37弾）
    await go('battle'); await page.locator('[data-foe]').first().click(); await page.waitForTimeout(500);
    if (await page.locator('#sheet:not([hidden]) button:has-text("はじめる")').count()) await sheetClick('はじめる');
    await page.locator('.battle').waitFor();
    await page.evaluate(() => { window.__cutLog = []; });
    await battle(ready);
    if (!(await ready())) continue;
    ci = await page.evaluate(() => { const c = document.getElementById('cutin'); return c ? { cls: c.className, id: c.dataset.card, tf: getComputedStyle(c.querySelector('.ci-art img')).transform } : null; });
    await page.waitForFunction(() => !document.getElementById('cutin'), null, { timeout: 4000 }).catch(() => {});
    log = await page.evaluate(() => window.__cutLog || []);
    await page.locator('.zone.mine .perm', { hasText: 'ブリマーズ' }).first().click().catch(() => {}); await page.waitForTimeout(300);
    det = await page.evaluate(() => { const im = document.querySelector('#sheet:not([hidden]) .detail-art img'); return im ? im.naturalWidth : 0; });
  }
  await shot('20_cutin_detail');
  check('カットイン（合体版）：イラストの ある カード（オレスコスの 王 ブリマーズ）が 場に 出ると、じぶんの 色（金）の 帯が 出る（1回）。たたかいの カードの くわしくに イラスト', log.filter((x) => x.id === 'W26' && !x.foe).length === 1 && (!ci || (/own/.test(ci.cls) && ci.tf === 'none')) && det > 0, JSON.stringify({ log, ci, det }));
  if (await page.locator('#sheet:not([hidden]) .sheet-actions button').count()) await page.locator('#sheet:not([hidden]) .sheet-actions button').first().click();
  await page.waitForTimeout(200);
  if (await page.locator('#sheet:not([hidden]) button:has-text("TCGモードへ")').count()) await sheetClick('TCGモードへ');
  else if (await page.locator('.battle').count()) { await page.locator('[data-act=menu]:not([disabled])').click({ timeout: 90000 }); await sheetClick('TCGモードへ もどる'); } // あいての ターンの あいだは メニューが おせない：おせる まで まつ（第37弾）
}

// ---- 第20弾：ぜんがめんと かきかえ・タップの かさなり（2026-12-01）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  pg.on('request', (r) => { if (!/^(file:|data:|blob:|about:)/.test(r.url()) || (r.url().startsWith('file:') && r.url().split('#')[0] !== base)) outside.push(r.url()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const full = () => pg.evaluate(() => ({ fs: !!document.fullscreenElement, cls: document.documentElement.classList.contains('is-full') }));
  const kq = () => pg.evaluate(() => window.__oripaTest.kaki());
  const pads = () => pg.evaluate(() => window.__oripaTest.kakiPads());
  // マスの 画素が いまの 大きさと そろって いるか（ずれ なし）
  const fitted = async () => (await pads()).every((p) => Math.abs(p.px - Math.round(p.w * p.dpr)) <= 1);
  // お手本の 線を マウスで ほんとうに かく（0〜100 → いまの マスの 画面の 位置）。mid(k, j)：k本めの 線の とちゅう（j てんめ）で よぶ
  const sizes = []; // かいた マスの 大きさ（第20弾：マスを 大きく）
  const drawModel = async (mid) => {
    sizes.push({ vw: pg.viewportSize().width, n: (await pads()).length, w: Math.round(Math.min(...(await pads()).map((p) => p.w))) });
    const q = await kq(), models = await pg.evaluate(() => { const T = window.__oripaTest; return [...T.kaki().cells].map((c) => T.kakiModel(c)); });
    // mid：もんだいの とちゅう（1本め を かいた あと、2本め の まえ。1本 だけの ときは かく まえ）で よぶ
    let k = 0; const total = models.reduce((t, m) => t + m.length, 0), midAt = Math.min(1, total - 1);
    for (let i = 0; i < models.length; i++) for (const st of models[i]) {
      if (mid && k === midAt) await mid();
      const at = async (p) => { const r = (await pads())[i]; return [r.x + (p[0] / 100) * r.w, r.y + (p[1] / 100) * r.w]; };
      await pg.mouse.move(...(await at(st[0]))); await pg.mouse.down();
      for (let j = 1; j < st.length; j++) await pg.mouse.move(...(await at(st[j])), { steps: 2 });
      await pg.mouse.up(); k++;
    }
    return q;
  };
  const judge = async () => { await pg.click('[data-done]'); await pg.waitForTimeout(250); const r = await kq(); return r.result; };
  // 1) がくしゅうメニューの 右上の「ぜんがめん」→ かきかえ → お手本どおりに かいて 合格
  await pg.click('[data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  const fb = await pg.locator('.lq-menu [data-full]').boundingBox(), hb = await pg.locator('.lq-menu .oripa-head').boundingBox(); // 見出しの 右上（よこ画面は 左の れつの 見出し）
  await pg.click('.lq-menu [data-full]'); await pg.waitForTimeout(400);
  const f1 = await full();
  await pg.click('[data-kaki]'); await pg.locator('main.kk').waitFor(); await pg.waitForTimeout(200);
  const kb = await pg.locator('main.kk [data-menu]').first().boundingBox();
  const fit1 = await fitted();
  await drawModel(); const r1 = await judge();
  await pg.screenshot({ path: `${out}/oripa_30_kaki_full.png` });
  check('ぜんがめん：がくしゅうメニューの 見出しの 右上の ボタンで ぜんがめんに なる（:root.is-full）。上を あけて「もどる」が 左上の ×（64×64）の 下に こない', f1.fs && f1.cls && fb.x + fb.width >= hb.x + hb.width - 30 && fb.y < hb.y + 80 && !(fb.x < 64 && fb.y < 64) && kb && kb.y >= 56, JSON.stringify({ f1, fb: [fb.x, fb.y], hb: [hb.x, hb.width], kb: kb && [kb.x, kb.y] }));
  check('ぜんがめん：かきかえで お手本どおりに ゆび（マウス）で かくと 合格（マスの 画素が いまの 大きさと そろって いる）', fit1 && r1 === 'pass', JSON.stringify({ fit1, r1 }));
  // 2) もんだいの とちゅう（1本めを かいた あと）で ぜんがめんを やめる（Safari の ×）＋ 画面の 大きさが かわる → そのまま かいて 合格
  await pg.click('[data-next]'); await pg.waitForTimeout(200); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); /* 第47弾：5れんぞくの さそいは はいらない */
  const before = await pads();
  await drawModel(async () => { await pg.evaluate(() => document.exitFullscreen()); await pg.waitForFunction(() => !document.fullscreenElement); await pg.waitForTimeout(300); await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(300); });
  const f2 = await full(), after = await pads(), fit2 = await fitted(), r2 = await judge();
  check('ぜんがめん：もんだいの とちゅう（1本め を かいた あと）で ぜんがめんを やめて 画面の 大きさが かわっても、線が ずれず 合格（マスを はかりなおす・かいた 線は のこる）', !f2.fs && !f2.cls && fit2 && r2 === 'pass' && after[0].px !== before[0].px, JSON.stringify({ f2, before: before[0], after: after[0], fit2, r2 }));
  // 2b) 線を かいて いる まさに その とちゅうで 画面の 大きさが かわる（まれ）：その 1本 だけ とりけす（マスが ゆびの 下から うごくので、とんだ 線を のこさない）。
  //     かいた ほかの 線は のこる。その あと かきなおせば 合格
  await pg.click('[data-next]'); await pg.waitForTimeout(200); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); /* 第47弾：5れんぞくの さそいは はいらない */
  {
    const st = (await pg.evaluate(() => { const T = window.__oripaTest; return T.kakiModel(T.kaki().cells[0]); }))[0];
    const at = async (p) => { const r = (await pads())[0]; return [r.x + (p[0] / 100) * r.w, r.y + (p[1] / 100) * r.w]; };
    const line = async (mid) => { await pg.mouse.move(...(await at(st[0]))); await pg.mouse.down(); for (let j = 1; j < st.length; j++) { if (mid && j === Math.ceil(st.length / 2)) await mid(); await pg.mouse.move(...(await at(st[j])), { steps: 2 }); } await pg.mouse.up(); };
    await line();
    const n0 = (await kq()).pads[0];
    await line(async () => { await pg.setViewportSize({ width: 1180, height: 820 }); await pg.waitForTimeout(300); });
    const n1 = (await kq()).pads[0];
    for (const b of await pg.locator('[data-clear]').all()) await b.click();
    await drawModel(); const r2b = await judge();
    check('かきかえ：線を かいて いる とちゅうで 画面の 大きさが かわると、その 1本 だけ とりけす（とんだ 線を のこさない・ほかの 線は のこる）。かきなおすと 合格', n0 === 1 && n1 === 1 && r2b === 'pass', JSON.stringify({ n0, n1, r2b }));
  }
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(200);
  // 3) もんだいの とちゅうで ぜんがめんに 入る（タップで 入る ときと おなじ）＋ 画面を まわす（たて → よこ）→ 合格
  await pg.click('[data-next]'); await pg.waitForTimeout(200); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); /* 第47弾：5れんぞくの さそいは はいらない */
  await drawModel(async () => { await pg.setViewportSize({ width: 1180, height: 820 }); await pg.waitForTimeout(200); await pg.evaluate(() => document.documentElement.requestFullscreen()); await pg.waitForTimeout(400); });
  const f3 = await full(), fit3 = await fitted(), r3 = await judge();
  check('ぜんがめん：もんだいの とちゅうで ぜんがめんに 入って 画面を まわしても、線が ずれず 合格', f3.fs && f3.cls && fit3 && r3 === 'pass', JSON.stringify({ f3, fit3, r3 }));
  // 4) 「はなした」が とどかなかった（ぜんがめんの 出入りで きえた）あとでも、つぎの 線が かける（かけなく ならない）
  await pg.click('[data-next]'); await pg.waitForTimeout(200); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); /* 第47弾：5れんぞくの さそいは はいらない */
  await pg.evaluate(() => { const c = document.querySelector('canvas.kk-pad'), r = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, pointerType: 'mouse', isPrimary: true, button: 0, clientX: r.left + 5, clientY: r.top + 5, bubbles: true, cancelable: true })); });
  await drawModel(); const r4 = await judge();
  check('かきかえ：まえの 線の「はなした」が とどかなくても、つぎの 線から ふつうに かけて 合格（ふれた だけの 点は のこさない）', r4 === 'pass', r4);
  // マスの 大きさ：1マスの ことばは 300px いじょう、2マス いじょうでも 1マス 104px いじょう（スマホは 2だんに おる）。大きな マスで かいて 合格して いる（1〜4）
  const sizeOk = sizes.length >= 4 && sizes.every((x) => x.w >= (x.n === 1 ? 300 : 104));
  check('かきかえの マスが 大きい（1マス：300px いじょう・2マス いじょう：1マス 104px いじょう）。大きな マスに ゆびで かいて 合格', sizeOk && [r1, r2, r3, r4].every((r) => r === 'pass'), JSON.stringify(sizes));
  // 5) かきかえの マスを タップしても ぜんがめんに 入らない（「いつも」の とき）
  await pg.evaluate(() => document.exitFullscreen()); await pg.waitForTimeout(200);
  await pg.click('[data-next]'); await pg.waitForTimeout(200); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); /* 第47弾：5れんぞくの さそいは はいらない */
  const cb = await pg.locator('canvas.kk-pad').first().boundingBox(); await pg.mouse.click(cb.x + 20, cb.y + 20); await pg.waitForTimeout(250);
  const f5 = await full();
  check('ぜんがめん「いつも」でも、かきかえの 画面を タップしたときは ぜんがめんに 入らない（かいて いる とちゅうで マスが うごかない）', !f5.fs, JSON.stringify(f5));
  // ---- 第38弾：ぜんがめんの「やめる」ボタン と 下スワイプ ----
  const { TAP_SEL } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  // ぜんがめんの やめる ボタンの 位置：上の あけた ところ（56px）の 右はし。#app の タップできる ものと かさならない・左上（Safari の ×）でない
  const exitLook = (where) => pg.evaluate(([sel, w]) => {
    const b = document.getElementById('full-exit'); if (!b) return { where: w, none: true };
    const r = b.getBoundingClientRect(), hit = [];
    for (const e of document.querySelectorAll(`#app :is(${sel})`)) { const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2 || getComputedStyle(e).visibility === 'hidden') continue; if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 0 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 0) hit.push(e.className || e.tagName); }
    const app = document.getElementById('app'), top = app.getBoundingClientRect().top + parseFloat(getComputedStyle(app).paddingTop);
    return { where: w, x: Math.round(r.left), y: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: innerWidth, top: Math.round(top), hit, txt: b.innerText.trim() };
  }, [TAP_SEL, where]);
  // touchstart → touchmove（dx, dy）を おこし、とめられたか（defaultPrevented）
  const swipe = (sel, dx, dy) => pg.evaluate(([q, x, y]) => {
    const el = document.querySelector(q); if (!el) return null;
    const r = el.getBoundingClientRect(), cx = r.left + Math.min(40, r.width / 2), cy = r.top + Math.min(40, r.height / 2);
    const t = (a, b) => new Touch({ identifier: 1, target: el, clientX: a, clientY: b });
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [t(cx, cy)], bubbles: true, cancelable: true }));
    const ev = new TouchEvent('touchmove', { touches: [t(cx + x, cy + y)], bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    el.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true, cancelable: true }));
    return ev.defaultPrevented;
  }, [sel, dx, dy]);
  const ob = () => pg.evaluate(() => [getComputedStyle(document.documentElement).overscrollBehaviorY, getComputedStyle(document.body).overscrollBehaviorY].join());
  await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.evaluate(() => scrollTo(0, 0)); // おなじ URL なので reload で ホームへ
  const g0 = { exit: await pg.locator('#full-exit').count(), ob: await ob(), pull: await swipe('main', 0, 120) };
  await pg.click('.oripa-head .oripa-full'); await pg.waitForTimeout(500);
  const looks = [await exitLook('ホーム')];
  const g1 = { full: (await full()).fs, ob: await ob(), down: await swipe('main', 0, 120), side: await swipe('main', 140, 20), up: await swipe('main', 0, -120) };
  await pg.click('[data-go=learn]'); await pg.locator('.lq-menu').waitFor(); looks.push(await exitLook('がくしゅうメニュー'));
  await pg.click('[data-unit=add]'); await pg.locator('#lq-board').waitFor(); await pg.waitForTimeout(400); looks.push(await exitLook('もんだい'));
  const g2 = { pad: await swipe('.lq-pad', 0, 120) };
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor(); await pg.click('[data-kaki]'); await pg.locator('main.kk').waitFor(); await pg.waitForTimeout(200); looks.push(await exitLook('かきかえ'));
  const g3 = { full: (await full()).fs, canvas: await swipe('canvas.kk-pad', 0, 120) };
  await pg.screenshot({ path: `${out}/oripa_38_full_exit.png` });
  const posOk = looks.every((l) => !l.none && l.b <= l.top && l.y >= 0 && l.r >= l.w - 30 && !(l.x < 64 && l.y < 64) && !l.hit.length && /ぜんがめんを やめる/.test(l.txt));
  check('第38弾 ぜんがめん：あいだ ずっと「✕ ぜんがめんを やめる」が 上の あけた ところ（ゲームの 画面より 上）の 右はしに 出る。左上（Safari の ×）では なく、ホーム・がくしゅう・もんだい・かきかえ の タップできる ものと かさならない', g0.exit === 0 && g1.full && posOk, JSON.stringify(looks));
  check('第38弾 ぜんがめん：下へ スワイプしても バウンド・ひっぱって こうしん しない（overscroll-behavior: none・いちばん 上で 下へ ひく うごきを とめる）。よこの スワイプ・ふつうの スクロールは とめない。ぜんがめんで ない ときは いままで どおり',
    g0.ob === 'auto,auto' && g0.pull === false && g1.ob === 'none,none' && g1.down === true && g1.side === false && g2.pad === true, JSON.stringify({ g0, g1, g2 }));
  check('第38弾 ぜんがめん：かきかえの マス（canvas）の 上の スワイプは マスに まかせる（ぜんがめんは そのまま・かく じゃまを しない）', g3.full && g3.canvas !== null, JSON.stringify(g3));
  // やめる：すぐ もどる（たしかめ なし）。「いつも」も「しない」に なり、つぎの タップで また ぜんがめんに ならない
  await pg.click('#full-exit'); await pg.waitForTimeout(400);
  const e1 = { full: (await full()).fs, cls: await pg.evaluate(() => document.documentElement.classList.contains('is-full')), btn: await pg.locator('#full-exit').count(), mode: await pg.evaluate(() => localStorage.getItem('mtg-fullscreen')) };
  await pg.click('main.kk [data-menu]'); await pg.locator('.lq-menu').waitFor(); await pg.waitForTimeout(400);
  const e2 = { full: (await full()).fs, btn: (await pg.locator('.lq-menu .oripa-full').innerText()).trim() };
  check('第38弾 ぜんがめん：「やめる」を おすと すぐ もとに もどる（たしかめ なし）・ボタンは きえる・「いつも」は「しない」に なって つぎの タップで また ぜんがめんに ならない・メニューの ボタンは「ぜんがめん」', !e1.full && !e1.cls && e1.btn === 0 && e1.mode === 'off' && !e2.full && e2.btn === 'ぜんがめん', JSON.stringify({ e1, e2 }));
  // 補足：やめるのは ボタン だけ。ボタン いがい（Safari の 下スワイプ・× など）で ぬけても「いつも」の まま、つぎの タップで すぐ もどる
  await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  await pg.click('.oripa-head .oripa-full'); await pg.waitForTimeout(400);
  const s1 = { full: (await full()).fs, mode: await pg.evaluate(() => localStorage.getItem('mtg-fullscreen')) };
  await pg.evaluate(() => document.exitFullscreen()); await pg.waitForTimeout(400); // ボタン いがいで ぬける（Safari の 下スワイプ・× の かわり）
  const s2 = { full: (await full()).fs, mode: await pg.evaluate(() => localStorage.getItem('mtg-fullscreen')), btn: await pg.locator('#full-exit').count() };
  await pg.click('.pb-guide'); await pg.waitForTimeout(400);
  const s3 = { full: (await full()).fs, btn: await pg.locator('#full-exit').count() };
  await pg.click('#full-exit'); await pg.waitForTimeout(400); await pg.click('.pb-guide'); await pg.waitForTimeout(400);
  const s4 = { full: (await full()).fs, mode: await pg.evaluate(() => localStorage.getItem('mtg-fullscreen')) };
  check('第38弾（補足）ぜんがめんを やめるのは ボタン だけ：ボタン いがい（Safari の 下スワイプ・× など）で ぬけても「いつも」の まま で、つぎの タップで すぐ ぜんがめんに もどる。「✕ ぜんがめんを やめる」で やめた ときだけ もどらない',
    s1.full && s1.mode === 'on' && !s2.full && s2.mode === 'on' && s2.btn === 0 && s3.full && s3.btn === 1 && !s4.full && s4.mode === 'off', JSON.stringify({ s1, s2, s3, s4 }));
  await pg.close();

  // 6) タップできる ものどうしの かさなり・ちかすぎ（4px より せまい）：おもな 画面 ぜんぶを 3つの 画面の 大きさで。ぜんがめんの ときは 左上（×）も
  const bad = [], navBad = [], navSeen = [];
  for (const vp of [{ width: 390, height: 844 }, { width: 1180, height: 820 }, { width: 820, height: 1180 }]) {
    const p = await browser.newPage({ viewport: vp, hasTouch: true });
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.locator('.oripa-doors').waitFor();
    await p.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.tcg = 1; v.pts = 9999; v.lgate = { add: 1, sub: 1, chain: 1, mix: 1, word: 1, mul: 1 }; v.opened = 3; for (const id of ['W10', 'W02', 'W03', 'G01', 'G11', 'C18', 'R26', 'U08', 'W26', 'R12', 'R03', 'G31']) v.cards[id] = 4; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
    await p.reload(); await p.locator('.oripa-doors').waitFor();
    const look = async (where) => {
      await p.waitForTimeout(500);
      const r = await tapOverlaps(p);
      await p.evaluate(() => document.documentElement.classList.add('is-full')); await p.waitForTimeout(60);
      const f = await tapOverlaps(p, { full: true });
      await p.evaluate(() => document.documentElement.classList.remove('is-full'));
      for (const x of [...r.pairs, ...f.pairs]) bad.push(`${vp.width} ${where} かさなり ${x.a} × ${x.b}`);
      for (const x of r.near) bad.push(`${vp.width} ${where} ちかい(${x.gap}px) ${x.a} × ${x.b}`);
      for (const x of f.blocked) bad.push(`${vp.width} ${where} ぜんがめんの 左上 ${x}`);
      // 第23弾：「もどる」は 左上に 1つ（ホームは いちばん 上の 画面なので なし）。ぜんがめんの ときも
      if (where !== 'ホーム') {
        const n0 = await navCheck(p);
        await p.evaluate(() => document.documentElement.classList.add('is-full')); await p.waitForTimeout(60);
        const n1 = await navCheck(p);
        await p.evaluate(() => document.documentElement.classList.remove('is-full'));
        navSeen.push(`${vp.width} ${where}:${n0.t || '?'}@${n0.x},${n0.y}`);
        if (!n0.ok) navBad.push(`${vp.width} ${where}：${n0.why}`);
        if (!n1.ok) navBad.push(`${vp.width} ${where}（ぜんがめん）：${n1.why}`);
      }
    };
    const t = (sel) => p.locator(sel).first().click({ timeout: 3000 }).catch(() => {});
    await look('ホーム');
    await t('[data-go=learn]'); await look('がくしゅうメニュー');
    for (const u of ['add', 'word', 'mul']) { await t(`[data-unit=${u}]`); await p.waitForTimeout(2500); await look(`もんだい ${u}`); await t('[data-menu]'); await p.waitForTimeout(300); }
    await t('[data-kaki]'); await look('かきかえ'); await t('[data-skip]'); await look('かきかえ こたえ');
    await t('[data-menu]'); await t('[data-back]'); await p.locator('.oripa-doors').waitFor();
    await t('[data-go=trial]'); await look('おためし'); await t('[data-back]');
    await t('[data-go=binder]'); await look('バインダー'); await t('[data-next]'); await look('バインダー ページ');
    await t('.bd-card, .bd-slot [data-card], [data-card]'); await p.waitForTimeout(300); await look('バインダー カード');
    await p.reload(); await p.locator('.oripa-doors').waitFor();
    await t('[data-go=easy]'); await look('かんたんバトル'); await t('[data-pick]'); await look('かんたんバトル デッキ');
    for (const id of ['W10', 'W02', 'W03', 'G01', 'G11']) await t(`.eb-opt[data-id="${id}"]`);
    await t('[data-ok]'); await p.waitForTimeout(200); await t('.eb-foe'); await look('かんたんバトル たたかい');
    await p.reload(); await p.locator('.oripa-doors').waitFor();
    await t('[data-go=tcg]'); await look('TCGメニュー');
    for (const g of ['grow', 'deck', 'shop', 'zukan', 'quiz', 'qr']) { if (await p.locator(`main.tcg-menu [data-go=${g}]`).count()) { await t(`main.tcg-menu [data-go=${g}]`); await look(`TCG ${g}`); await t('[data-back], .oripa-back'); await p.waitForTimeout(300); if (!(await p.locator('main.tcg-menu').count())) { await p.reload(); await p.locator('.oripa-doors').waitFor(); await t('[data-go=tcg]'); } } }
    await t('main.tcg-menu [data-go=battle]'); await look('アリーナ');
    await t('[data-foe]'); await p.waitForTimeout(500);
    if (await p.locator('#sheet:not([hidden]) button:has-text("はじめる")').count()) await t('#sheet:not([hidden]) button:has-text("はじめる")');
    await p.locator('.battle').waitFor({ timeout: 5000 }).catch(() => {}); await p.waitForTimeout(1500); await look('バトル');
    if (vp.width === 390) {
      // 第23弾：パックを あけた あとの まとめ・まとめ開封の けっか・TCGの もんだい（とちゅう）
      const home = async () => { await p.reload(); await p.locator('.oripa-doors').waitFor(); };
      const sheetOk = async (l) => { await t(`#sheet:not([hidden]) button:has-text("${l}")`); await p.waitForTimeout(200); };
      await home(); await t('[data-go=trial]'); await t('[data-buy=trial]'); await sheetOk('あける');
      for (let i = 0; i < 60 && !(await p.locator('.sum-title').count()); i++) { if (await p.locator('[data-skip]').count()) await t('[data-skip]'); else await t('[data-open], [data-flip], .stage.shown'); await p.waitForTimeout(250); }
      await look('パックの まとめ');
      await home(); await t('[data-go=trial]'); await t('[data-buyn=trial][data-n="5"]'); await sheetOk('5こ あける');
      for (let i = 0; i < 80 && !(await p.locator('.bulk-res').count()); i++) { if (await p.locator('[data-blnext]').count()) await t('[data-blnext]'); else if (await p.locator('#bulk-leg').count()) await t('#bulk-leg'); await p.waitForTimeout(150); }
      await look('まとめ開封の けっか');
      await home(); await t('[data-go=tcg]'); await t('main.tcg-menu [data-go=quiz]'); await t('[data-start]'); await p.waitForTimeout(400); await look('TCG もんだい（とちゅう）');
    }
    await p.close();
  }
  check('タップの かさなり：おもな 画面（ホーム・がくしゅう・もんだい・かきかえ・バインダー・かんたんバトル・TCG・バトル）で、タップできる ものどうしが かさならず 4px いじょう はなれて いる。ぜんがめんの とき 左上（×）に タップできる ものが ない', bad.length === 0, bad.slice(0, 6).join(' ｜ '));
  check('第23弾「もどる」の おき場所：おもな 画面（がくしゅう・だんを えらぶ・もんだい・かきかえ・おためし・バインダー・かんたんバトル・TCGの 画面・アリーナ・バトル）で、「◀ いく さき」の ボタンが 左上に 1つ だけ（下などに のこって いない）。ぜんがめんでも 左上（×の 下）', navBad.length === 0 && navSeen.length >= 3 * 18 + 3, navBad.slice(0, 8).join(' ｜ ') || `${navSeen.length}画面`);
}

// ---- 第21弾：パックを あける 間（3じかん。おためしと TCGで おなじ タイマー）----
{
  const W = 3 * 60 * 60 * 1000;
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }); // __pbNoWait なし（ほんとうの きまり）
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  await pg.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.tcg = 1; v.pts = 9999; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
  await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const home = async () => { await pg.reload(); await pg.locator('.oripa-doors').waitFor(); };
  const toTrial = async () => { await home(); await pg.click('.oripa-doors [data-go=trial]'); await pg.locator('.pop-trial').waitFor(); };
  const toShop = async () => { await home(); await pg.click('.oripa-doors [data-go=tcg]'); await pg.locator('main.tcg-menu').waitFor(); await pg.click('main.tcg-menu [data-go=shop]'); await pg.locator('.cs-sets').waitFor(); };
  // あける ボタン（1つ・×5・×10）が ぜんぶ おせない か／ひとつでも おせるか
  const btns = () => pg.evaluate(() => [...document.querySelectorAll('[data-buy], [data-buyn]')].filter((b) => !b.closest('.pb-pack-lock') && !/コンプリート/.test(b.innerText)).map((b) => b.disabled));
  const waitT = async () => ((await pg.locator('#pack-wait').count()) ? (await pg.locator('#pack-wait').innerText()).replace(/\s+/g, ' ') : '');
  const setAt = (ms) => pg.evaluate((x) => window.__pbPackAt(x), ms);
  const sheetOk = async (label) => { await pg.locator(`#sheet:not([hidden]) button:has-text("${label}")`).first().click(); await pg.waitForTimeout(200); };

  // 1) はじめは あけられる → おためしで 1パック あける → その 時刻が のこる
  await toTrial();
  const a0 = { b: await btns(), w: await waitT() };
  const t0 = Date.now(); await pg.click('[data-buy=trial]'); await sheetOk('あける');
  const s1 = await st();
  check('パックの 間：はじめは あけられる（おしらせ なし）。あけると その 時刻が セーブ（packAt）に のこる', a0.b.length >= 3 && a0.b.every((d) => !d) && !a0.w && s1.packAt >= t0 && s1.packAt <= Date.now(), JSON.stringify({ a0, packAt: s1.packAt - t0 }));
  // 2) あけた すぐ あと：おためしも TCGの パックも あけられない（おなじ タイマー）。のこりの 時間が 出る。ホームの パネルにも
  await home(); const hb = (await pg.locator('.oripa-doors [data-go=trial]').innerText()).replace(/\s+/g, ' ');
  await toTrial(); const a1 = { b: await btns(), w: await waitT() };
  await pg.click('[data-buy=trial]', { force: true }).catch(() => {}); await pg.waitForTimeout(200); const sh1 = await pg.locator('#sheet:not([hidden])').count();
  await toShop(); const a2 = { b: await btns(), w: await waitT() };
  check('パックの 間：あけた すぐ あとは おためしも パック（TCG）も ぜんぶの あける ボタン（1つ・×5・×10）が おせない。「あと 2じかん 59ふんで ひらけるよ」と 出る（ホームの パネルにも のこり）',
    a1.b.every((d) => d) && a2.b.length >= 3 && a2.b.every((d) => d) && /あと (2じかん 59ふん|3じかん)で ひらけるよ/.test(a1.w) && /あと/.test(a2.w) && !sh1 && /あと [23]じかん/.test(hb), JSON.stringify({ a1, a2, hb, sh1 }));
  // 3) 時刻を ずらす：3じかん たつ 1ぷん まえは まだ だめ・3じかん たてば あけられる
  await setAt(Date.now() - W + 60000); await toShop(); const a3 = { b: await btns(), w: await waitT() };
  await setAt(Date.now() - W - 1000); await toShop(); const a4 = { b: await btns(), w: await waitT() };
  check('パックの 間：3じかん たつ まえ（のこり 1ぷん）は まだ あけられない・3じかん たてば あけられる', a3.b.every((d) => d) && /あと 1ふん/.test(a3.w) && a4.b.every((d) => !d) && !a4.w, JSON.stringify({ a3, a4 }));
  // 4) まとめ開封（TCG ×5）も 1回：5パック あけて、時刻は 1つ。おためしも あけられなく なる
  const s4a = await st(); const t4 = Date.now();
  await pg.click('[data-buyn=p1][data-n="5"]'); await sheetOk('5こ あける');
  const s4 = await st();
  await toTrial(); const a5 = { b: await btns(), w: await waitT() };
  await toShop(); const a6 = { b: await btns(), w: await waitT() };
  check('パックの 間：まとめ開封（×5）も 1回。5パック あいて（500コイン）、その 時刻から 3じかん。おためし・TCG とも あけられない', s4.opened === s4a.opened + 5 && s4.pts === s4a.pts - 500 && s4.packAt >= t4 && a5.b.every((d) => d) && a6.b.every((d) => d) && /あと/.test(a5.w), JSON.stringify({ opened: [s4a.opened, s4.opened], pts: [s4a.pts, s4.pts], a5, a6 }));
  // 5) TCGで あけても おためしは まって いる（ぎゃくも 2で）。3じかん たてば ×10 も あけられる → また まつ
  await setAt(Date.now() - W - 1000); await toTrial(); const a7 = await btns();
  await pg.click('[data-buyn=trial][data-n="10"]'); await sheetOk('10こ あける'); const s7 = await st();
  await toShop(); const a8 = await btns();
  check('パックの 間：おためしの まとめ開封（×10）も 1回。そのあと TCGの パックも あけられない（おなじ タイマー）', a7.every((d) => !d) && s7.opened === s4.opened + 10 && s7.packAt > s4.packAt && a8.every((d) => d), JSON.stringify({ a7, opened: s7.opened, a8 }));
  // 6) 画面を ひらいた まま のこりが なくなると、ひらきなおさなくても あけられる
  await setAt(Date.now() - W + 2500); await toTrial(); const b0 = { b: await btns(), w: await waitT() };
  await pg.waitForFunction(() => !document.getElementById('pack-wait'), null, { timeout: 8000 }).catch(() => {});
  const b1 = { b: await btns(), w: await waitT(), still: await pg.locator('.pop-trial').count() };
  check('パックの 間：画面を ひらいた まま 時間に なると、ひらきなおさなくても おせる ように なる', b0.b.every((d) => d) && /あと 1ふん/.test(b0.w) && b1.still === 1 && b1.b.every((d) => !d) && !b1.w, JSON.stringify({ b0, b1 }));
  // 7) 端末の 時計が もどった（いまが あけた 時刻より まえ）：あけられない がわ
  await setAt(Date.now() + 60 * 60 * 1000); await toShop(); const c1 = { b: await btns(), w: await waitT() };
  check('パックの 間：端末の 時計が もどって 経過が マイナスの ときは あけられない（あけた 時刻＋3じかん まで）', c1.b.every((d) => d) && /あと 4じかん/.test(c1.w), JSON.stringify(c1));
  // 8) さいごに あけた 時刻は セーブに のこる（ひらきなおしても まって いる）
  await setAt(Date.now()); await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await toTrial(); const d1 = await btns();
  check('パックの 間：さいごに あけた 時刻は セーブに のこり、ひらきなおしても つづく', d1.every((d) => d) && (await st()).packAt > 0, JSON.stringify(d1));
  // 9) 第33弾：×50 も 1回の 開封（50パック あいて、時刻は 1つ。おためし・TCG とも あけられない）
  await setAt(Date.now() - W - 1000); await toTrial(); const e0 = await st(), te = Date.now();
  await pg.click('[data-buyn=trial][data-n="50"]'); await sheetOk('50こ あける');
  for (let i = 0; i < 200 && !(await pg.locator('.bulk-res').count()); i++) { if (await pg.locator('[data-blall]').count()) await pg.click('[data-blall]'); await pg.waitForTimeout(60); }
  const e1 = await st(); await toTrial(); const e2 = { b: await btns(), w: await waitT() }; await toShop(); const e3 = await btns();
  check('パックの 間（第33弾）：×50 の まとめ開封も 1回。50パック あいて（5000コイン）、その 時刻から 3じかん。おためし・TCG とも あけられない', e1.opened === e0.opened + 50 && e1.pts === e0.pts - 5000 && e1.packAt >= te && e2.b.every((d) => d) && e3.every((d) => d) && /あと/.test(e2.w), JSON.stringify({ opened: [e0.opened, e1.opened], e2 }));
  // 10) 第37弾：まって いる あいだに がくしゅうの もんだいを 5もん せいかい → のこりが 10ぷん へる
  const solveN = async (n) => {
    await home(); await pg.click('.oripa-doors [data-go=learn]'); await pg.click('[data-unit=add]');
    for (let i = 0; i < n; i++) {
      let q = null; for (let k = 0; k < 200; k++) { if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); if (await pg.locator('#lq-up').count()) await pg.click('#lq-up'); q = await pg.evaluate(() => window.__oripaTest.peek()); if (q && !q.spin && !q.busy && q.ans != null && !(await pg.locator('#lq-ask, #lq-up').count())) break; await pg.waitForTimeout(60); }
      const seen = q.qSeen;
      for (const d of String(q.ans)) await pg.click(`[data-key="${d}"]`); await pg.click('[data-ent]');
      for (let k = 0; k < 200 && (await pg.evaluate(() => window.__oripaTest.peek()))?.qSeen === seen; k++) { if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); await pg.waitForTimeout(60); }
    }
  };
  const leftMin = async () => +((await pg.locator('#pack-wait').getAttribute('data-left').catch(() => '0')) || 0) / 60000;
  await setAt(Date.now() - 60 * 60e3); await pg.evaluate(() => window.__pbPackOk(0));
  await toTrial(); const f0 = { left: await leftMin(), short: (await pg.locator('#pack-short').innerText()).replace(/\s+/g, ' ') };
  await solveN(5);
  const f1s = await st(); await toTrial(); const f1 = { left: await leftMin(), short: (await pg.locator('#pack-short').innerText()).replace(/\s+/g, ' '), ok: f1s.packOk, at: f1s.packAt };
  check('第37弾：まって いる あいだに がくしゅうの もんだいを 5もん せいかい すると のこりが 10ぷん へる（あけた 時刻は うごかない）。「あと ○もん せいかい すると 10ぷん はやく なるよ」',
    f1.ok === 5 && Math.abs((f0.left - f1.left) - 10) < 1.5 && /あと 5もん/.test(f0.short) && /10ぷん はやく なるよ/.test(f0.short) && /あと 5もん/.test(f1.short) && /いままでに 10ぷん はやく なった/.test(f1.short) && f1.at === f1s.packAt,
    JSON.stringify({ f0, f1 }));
  // 11) はやく して 0 → あけられる。あけると はやく した ぶんは 0 に もどり、また 3じかん
  // 15ふん まえに あけて 84もん（160ぷん）：のこり 5ふん → もう 1もんで 85もん（170ぷん）→ 0
  await setAt(Date.now() - 15 * 60e3); await pg.evaluate(() => window.__pbPackOk(84)); await toTrial(); const g00 = { left: await leftMin(), one: await pg.locator('[data-buy=trial]').isDisabled() };
  await solveN(1); const g0 = await st();
  await toTrial(); const g1 = { one: await pg.locator('[data-buy=trial]').isDisabled(), w: await waitT(), short: await pg.locator('#pack-short').count() };
  check('第37弾：はやく して のこりが 0 に なれば その とき あけられる（15ふん まえに あけて 84もん＝160ぷん で のこり 5ふん → もう 1もん で 85もん＝170ぷん → 0）', g00.left > 4 && g00.left < 6 && g00.one && g0.packOk === 85 && !g1.one && !g1.w && !g1.short, JSON.stringify({ g00, ok: g0.packOk, g1 }));
  await pg.click('[data-buy=trial]'); await sheetOk('あける');
  for (let i = 0; i < 80 && !(await pg.locator('.pop-trial').count()); i++) { if (await pg.locator('[data-done]').count()) await pg.click('[data-done]', { force: true }); else if (await pg.locator('[data-skip]').count()) await pg.click('[data-skip]', { force: true }); else await pg.locator('.gacha').click({ force: true }).catch(() => {}); await pg.waitForTimeout(120); }
  const g2 = await st(); await toTrial(); const g3 = { b: await btns(), w: await waitT(), left: await leftMin() };
  check('第37弾：あけると はやく した ぶんは 0 に もどり、また もとの 3じかん から', g2.packOk === 0 && g3.b.every((d) => d) && g3.left > 179 && /あと (2じかん 59ふん|3じかん)/.test(g3.w), JSON.stringify({ ok: g2.packOk, g3 }));
  // 12) まって いない ときは たまらない
  await setAt(Date.now() - W - 60000); await solveN(2); const h1 = await st();
  check('第37弾：まって いない（3じかん すぎた）ときに といても たまらない', h1.packOk === 0, JSON.stringify({ ok: h1.packOk }));
  // 13) 時計が もどった：はやく した ぶんが あっても あけられない（第21弾の とおり）
  await setAt(Date.now() + 60 * 60e3); await pg.evaluate(() => window.__pbPackOk(90)); await toShop(); const k1 = { b: await btns(), w: await waitT() };
  await toTrial(); const k2 = await pg.locator('#pack-short').count();
  check('第37弾：端末の 時計が もどって いる ときは、もんだいで はやく した ぶんが あっても あけられない（あと 4じかん）。はやく する あんないも 出さない', k1.b.every((d) => d) && /あと 4じかん/.test(k1.w) && k2 === 0, JSON.stringify({ k1, k2 }));
  await pg.close();
}

// ---- 第22弾：だんの さかいめ（せいちょうで ひらく）と セーブの ひきつぎ ----
{
  await page.setViewportSize({ width: 390, height: 844 });
  const seed = (f) => page.evaluate(([k, src]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', src)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, f]);
  const relearn = async () => { await page.reload(); await page.locator('.oripa-doors').waitFor(); await go('learn'); await page.locator('.lq-menu').waitFor(); };
  const dans = async (u) => { await page.click(`[data-dpick=${u}]`); await page.locator('.lq-danpick').waitFor(); const r = await page.evaluate(() => [...document.querySelectorAll('.lq-dans button')].map((b) => (b.dataset.dlock ? 'x' : 'o')).join('')); await page.click('.lq-danpick [data-back]'); return r; };
  // 1) まだ ひらいて いない：さかいめより 先の だんは えらべない（「まだ ひらいて いない」だけ・TCG・せいちょうに ふれない）
  await seed("v.lgate = {}; v.tcg = 1; v.gp = 20; for (const u of ['add','sub','chain','mix','word']) Object.assign(v.learn.units[u], { dan: 1, up: 0, dn: 0 });");
  await relearn();
  const dl = { add: await dans('add'), sub: await dans('sub'), mix: await dans('mix'), word: await dans('word') };
  check('第22弾：さかいめより 先の だんは「だんを えらぶ」でも えらべない（たし・ひき 4だん〜、まぜまぜ 5だん〜、ぶんしょうもんだい 6だん〜）。まぜまぜ・ぶんしょうもんだいは はじめから えらべる',
    dl.add === 'oooxxxxxxx' && dl.sub === 'oooxxxxxxx' && dl.mix === 'ooooxxxxxx' && dl.word === 'oooooxxxxx', JSON.stringify(dl));
  await page.click('[data-dpick=add]'); await page.click('.lq-dans [data-dlock="7"]', { force: true }); await page.waitForTimeout(200);
  const lockT = await text('#sheet .sheet-body'), lockB = await page.locator('#sheet:not([hidden]) button').count();
  learnTexts.push({ where: 'ひらいて いない だんを おした とき', t: lockT });
  await sheetClick('とじる');
  check('第22弾：ひらいて いない だんを おすと「まだ ひらいて いない」だけ（せいちょう・TCGモードへの ボタンは ない）。もんだいは はじまらない', /この だんは まだ ひらいて いない/.test(lockT) && lockB === 1 && !/TCG|せいちょう|ポイント/.test(lockT) && (await state()).learn.units.add.dan === 1, lockT);
  await page.click('.lq-danpick [data-back]');
  // 2) じどうの だんアップは さかいめで とまる（A3 で 5もん れんぞく せいかい → 3だんの まま。「つぎの だんは まだ ひらいて いない」）
  await seed("Object.assign(v.learn.units.add, { dan: 3, up: 0, dn: 0 });"); await relearn();
  await page.click('[data-unit=add]'); await poke({ combo: 0 });
  const ga = []; for (let i = 0; i < 7; i++) { const r2 = await solve({ ask: 0 }); ga.push(r2.q.dan); }
  q = await ready(); const gbar = await text('#lq-dstars');
  check('第22弾：じどうの だんアップは さかいめ（たしざん 3だん）で とまる。ほしの かわりに「つぎの だんは まだ ひらいて いない」', ga.every((d) => d === 3) && q.cur === 3 && (await state()).learn.units.add.dan === 3 && /まだ ひらいて いない/.test(gbar) && !/TCG|せいちょう/.test(gbar), JSON.stringify({ ga, gbar }));
  // 3) スーパーフィーバーの はんいの そとも さかいめを こえない（さかいめに いる ときは ふつうの もんだい）
  await poke({ combo: 12, hell: true });
  const sf = []; for (let i = 0; i < 12; i++) { q = await ready(); if (q.combo < 6) await poke({ combo: 12, hell: true }); q = await peek(); sf.push(`${q.dan}${q.tier ? '*' : ''}`); await solve({ ask: 1 }); }
  check('第22弾：スーパーフィーバー中も、まだ ひらいて いない さかいめの 先の だんは 出ない（3だんに いる ときは はんいの そとも 出ない）', sf.every((x) => x === '3'), sf.join(','));
  await page.click('[data-menu]');
  // 4) せいちょう（TCGモード）で たしざんの さかいめを ひらく → 先へ すすめる
  await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
  await go('grow'); const g0 = (await state()).gp;
  await page.click('.em-node[data-b=learn][data-gate=add]'); await sheetClick('ひらく');
  const g1 = await state();
  await page.click('[data-back]'); await toHome(); await go('learn');
  const dl2 = await dans('add');
  await page.click('[data-unit=add]'); await poke({ combo: 0 });
  const gb = []; for (let i = 0; i < 6; i++) { const r2 = await solve({ ask: 0 }); gb.push(r2.q.dan); }
  q = await ready();
  check('第22弾：せいちょうの「がくしゅう」の 枝で たしざんの さかいめを ひらく（3ポイント）と、4だん から 先も えらべ、じどうで 4だんに あがる', g1.gp === g0 - 3 && g1.lgate.add === 1 && dl2 === 'oooooooooo' && q.cur === 4 && (await state()).learn.units.add.dan === 4, JSON.stringify({ gp: [g0, g1.gp], dl2, gb, cur: q.cur }));
  await page.click('[data-menu]');
  // 5) まえの セーブ（tree.learn・lgate なし）：まぜまぜ・ぶんしょうもんだいに つかった ポイントは もどる。かけざんは ひらいた まま。さかいめの 先に いる たんげんは ひらいた ことに
  await seed("delete v.lgate; v.gp = 2; v.tree = { learn: 3, cap: 1 }; Object.assign(v.learn.units.add, { dan: 6 }); Object.assign(v.learn.units.sub, { dan: 2 }); Object.assign(v.learn.units.word, { dan: 7 }); Object.assign(v.learn.units.mix, { dan: 4 });");
  await relearn(); const m1 = await state();
  const dm = { add: await dans('add'), sub: await dans('sub'), mix: await dans('mix'), word: await dans('word') };
  const um = await page.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => `${x.dataset.unit}${x.dataset.locked ? '×' : ''}`).join());
  await seed("delete v.lgate; v.gp = 0; v.tree = { learn: 2 }; for (const u of ['add','sub','chain','mix','word']) Object.assign(v.learn.units[u], { dan: 1 });");
  await relearn(); const m2 = await state(); const um2 = await page.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => `${x.dataset.unit}${x.dataset.locked ? '×' : ''}`).join());
  await relearn(); const m3 = await state();
  check('第22弾 セーブの ひきつぎ：まぜまぜ（3）・ぶんしょうもんだい（5）に つかった せいちょうポイントが もどる。かけざんは ひらいた まま。さかいめの 先の だんに いる たんげん（たし 6だん・ぶんしょう 7だん）は ひらいた ことに なり、だんは そのまま。ほかの 枝は そのまま。いちど だけ',
    m1.gp === 2 + 8 && m1.lgate.mul === 1 && m1.lgate.add === 1 && m1.lgate.word === 1 && !m1.lgate.sub && !m1.lgate.mix && m1.learn.units.add.dan === 6 && m1.learn.units.word.dan === 7 && m1.tree.cap === 1 && m1.tree.learn == null
    && dm.add === 'oooooooooo' && dm.sub === 'oooxxxxxxx' && dm.mix === 'ooooxxxxxx' && dm.word === 'oooooooooo' && um === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && !m1.lgate.chain
    && m2.gp === 8 && !m2.lgate.mul && um2 === 'add,sub,chain,mix,word,mul×,hyaku,flash,nanpure,ord' && m3.gp === 8, JSON.stringify({ m1: { gp: m1.gp, lgate: m1.lgate, tree: m1.tree }, dm, um, m2: { gp: m2.gp, lgate: m2.lgate }, um2, m3: m3.gp }));
}

// ---- 第28弾：3つ いじょうの けいさん（T1〜T10。T7〜 は せいちょうの「がくしゅう」の 枝で ひらく）----
{
  await page.setViewportSize({ width: 390, height: 844 });
  const seed = (f) => page.evaluate(([k, src]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', src)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, f]);
  const relearn = async () => { await page.reload(); await page.locator('.oripa-doors').waitFor(); await go('learn'); await page.locator('.lq-menu').waitFor(); };
  const dans = async (u) => { await page.click(`[data-dpick=${u}]`); await page.locator('.lq-danpick').waitFor(); const r = await page.evaluate(() => [...document.querySelectorAll('.lq-dans button')].map((b) => (b.dataset.dlock ? 'x' : 'o')).join('')); await page.click('.lq-danpick [data-back]'); return r; };
  await seed("v.lgate = { mul: 1 }; v.tcg = 1; v.gp = 20; Object.assign(v.learn.units.chain, { dan: 5, up: 0, dn: 0, ok: 0, clear: 0 });");
  await relearn();
  const units = await page.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => x.dataset.unit).join());
  const home = await page.evaluate(() => document.querySelector('.lq-menu')?.innerText || '');
  const d0 = await dans('chain');
  check('第28弾：「3つ いじょうの けいさん」は ひきざんの すぐ 下（3つめ）・まぜまぜの 上。はじめから えらべる。T1〜T6 は えらべて T7〜 は ロック', units === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && d0 === 'ooooooxxxx', JSON.stringify({ units, d0 }));
  // じどうの だんアップ：T5 → T6 で とまる
  await page.click('[data-unit=chain]'); await poke({ combo: 0 });
  const ga = []; let eq = ''; for (let i = 0; i < 12; i++) { const r2 = await solve({ ask: 0 }); ga.push(r2.q.dan); if (r2.q.dan === 6 && !eq) eq = r2.q.terms?.length; }
  q = await ready(); const gbar = await text('#lq-dstars');
  check('第28弾：じどうの だんアップは さかいめ（T6）で とまる（5 → 6 → 6…）。「つぎの だんは まだ ひらいて いない」だけ（TCG・せいちょうに ふれない）', ga[0] === 5 && ga.slice(5).every((d) => d === 6) && q.cur === 6 && (await state()).learn.units.chain.dan === 6 && /まだ ひらいて いない/.test(gbar) && !/TCG|せいちょう/.test(gbar), JSON.stringify({ ga, gbar }));
  await poke({ combo: 12, hell: true });
  const sf = []; for (let i = 0; i < 12; i++) { q = await ready(); if (q.combo < 6) await poke({ combo: 12, hell: true }); q = await peek(); sf.push(q.dan); await solve({ ask: 1 }); }
  check('第28弾：スーパーフィーバーの はんいの そとも ひらいて いない T7 を こえない', sf.every((x) => x === 6), sf.join(','));
  await page.click('[data-menu]');
  await page.click('[data-dpick=chain]'); await page.click('.lq-dans [data-dlock="8"]', { force: true }); await page.waitForTimeout(200);
  const lockT = await text('#sheet .sheet-body'); learnTexts.push({ where: '3つ いじょうの ロックの だん', t: lockT });
  await sheetClick('とじる'); await page.click('.lq-danpick [data-back]');
  check('第28弾：ひらいて いない T8 を おすと「まだ ひらいて いない」だけ（せいちょう・TCG の 案内 なし）', /まだ ひらいて いない/.test(lockT) && !/TCG|せいちょう|ポイント/.test(lockT), lockT);
  // せいちょうで ひらく（4ポイント）→ T7 へ すすむ
  await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
  await go('grow'); const g0 = (await state()).gp;
  await page.click('.em-node[data-b=learn][data-gate=chain]'); await sheetClick('ひらく');
  const g1 = await state();
  await page.click('[data-back]'); await toHome(); await go('learn');
  const d1 = await dans('chain');
  await page.click('[data-unit=chain]'); await poke({ combo: 0 });
  const gb = []; for (let i = 0; i < 6; i++) { const r2 = await solve({ ask: 0 }); gb.push(r2.q.dan); }
  q = await ready();
  check('第28弾：せいちょうの「がくしゅう」の 枝で ひらく（4ポイント）と T7〜T10 も えらべ、じどうで T7 に あがる', g1.gp === g0 - 4 && g1.lgate.chain === 1 && d1 === 'oooooooooo' && q.cur === 7 && (await state()).learn.units.chain.dan === 7, JSON.stringify({ gp: [g0, g1.gp], d1, gb, cur: q.cur }));
  await page.click('[data-menu]');
  // まえの セーブ：chain が ない → 1だんから。T7 より 先に いれば ひらいた ことに（第22弾と おなじ）
  await seed("delete v.lgate; delete v.learn.units.chain; v.tree = {};"); await relearn();
  const m1 = await state();
  await seed("delete v.lgate; v.tree = {}; v.learn.units.chain = { dan: 8, ok: 30, up: 0, dn: 0, clear: 1 };"); await relearn();
  const m2 = await state();
  check('第28弾 セーブの ひきつぎ：まえの セーブには T1 から 入る（さかいめは とじて いる）。T7 より 先に いる ときは ひらいた ことに なり、だんは そのまま', m1.learn.units.chain.dan === 1 && !m1.lgate.chain && m2.lgate.chain === 1 && m2.learn.units.chain.dan === 8, JSON.stringify({ m1: m1.learn.units.chain, l1: m1.lgate, m2: m2.learn.units.chain, l2: m2.lgate }));
  await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
  const cnt = await page.evaluate(() => (document.body.innerText.match(/たんげん\s*(\d+)\s*[／/]\s*(\d+)/) || []).slice(1).join('/'));
  check('第28弾：ホームの「たんげん ○／○」は 3つ いじょうの けいさん も かぞえる（ぜんぶで 10。第49弾の ひゃくます・第50弾の フラッシュあんざん・第51弾の ナンプレ・第60弾の なんばんめ も）', /\/10$/.test(cnt), cnt);
}

// ---- 第29弾：けいさんの メモ欄（ゆびで ひっさん・とちゅうの けいさん。はんてい しない・セーブ しない）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  await page.setViewportSize({ width: 390, height: 844 });
  const memo = () => page.evaluate(() => window.__oripaTest.memo());
  const draw = async (k = 0) => { const b = (await memo()).box; await page.mouse.move(b.x + 30, b.y + 30 + k * 40); await page.mouse.down(); for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 30 + i * 12, b.y + 30 + k * 40 + (i % 3) * 8); await page.mouse.up(); await page.waitForTimeout(50); };
  const tapsOk = async () => { const r = await tapOverlaps(page); const n = await navCheck(page); return { pairs: r.pairs.map((x) => `${x.a}×${x.b}`), near: r.near.map((x) => `${x.a}×${x.b}`), nav: n.ok ? '' : n.why }; };
  await toHome(); await go('learn'); await page.click('[data-unit=add]');
  await poke({ combo: 6 }); q = await ready();
  const b0 = { btn: await page.locator('.lq-side [data-memo]').count(), memo: await page.locator('#lq-memo').count() };
  await page.click('[data-memo]'); await page.waitForTimeout(150);
  const m0 = await memo(); await draw(0); const m1 = await memo();
  const tp = await tapsOk(); await shot('29_memo_phone');
  const pad = await page.evaluate(() => { const r = document.querySelector('[data-ent]').getBoundingClientRect(); return Math.round(r.bottom) <= innerHeight; });
  check('第29弾 メモ：数字の ボタンの 上に「メモ」。おすと 式の 下に メモ欄（スマホ たて：かく ところ はば 300px・高さ 200px いじょう、数字の ボタンも 画面の 中）。ゆびで かくと 線が のこる',
    b0.btn === 1 && b0.memo === 0 && m0.open && m0.shown && m0.n === 0 && m0.ink === 0 && m0.box.w >= 300 && m0.box.h >= 200 && pad && m1.n === 1 && m1.ink > 50, JSON.stringify({ b0, m0: m0.box, n: m1.n, ink: m1.ink, pad }));
  check('第29弾 メモ：タップの かさなり なし・「もどる」は 左上に 1つ（メモの「とじる」は もどるでは ない）', !tp.pairs.length && !tp.near.length && !tp.nav, JSON.stringify(tp));
  // まちがえて 画面が かきなおされても、おなじ もんだいの あいだは のこる。メモを ひらいた まま こたえを 入れられる
  const before = await state();
  await keys(q.ans + 1 > 99 ? q.ans - 1 : q.ans + 1); await page.waitForTimeout(250);
  const m2 = await memo(), q2 = await peek();
  await draw(1); const m3 = await memo();
  await page.click('[data-memoclr]'); await page.waitForTimeout(80); const m4 = await memo();
  check('第29弾 メモ：まちがえて 画面が かわっても おなじ もんだいの あいだは のこる（ひらいた まま 入力 できる）・「ぜんぶ けす」で ぜんぶ きえる', q2.qSeen === q.qSeen && m2.shown && m2.n === 1 && m2.ink > 50 && m3.n === 2 && m4.n === 0 && m4.ink === 0 && m4.shown, JSON.stringify({ m2: [m2.n, m2.ink], m3: m3.n, m4: [m4.n, m4.ink] }));
  // こたえを 入れて つぎの もんだい → メモは まっさら（ひらいた まま）
  await draw(0); await keys(q.ans); await page.waitForTimeout(200);
  q = await ready(); const m5 = await memo();
  check('第29弾 メモ：つぎの もんだいでは まっさら（メモ欄は ひらいた まま）。かいた ものは こたえ・コインに かんけい しない', q.qSeen === q2.qSeen + 1 && m5.open && m5.shown && m5.n === 0 && m5.ink === 0, JSON.stringify({ q: [q2.qSeen, q.qSeen], m5: [m5.n, m5.ink] }));
  // とじても こたえを つづけて 入れられる
  await draw(0); await page.click('[data-memox]'); await page.waitForTimeout(80);
  const m6 = await memo(), b6 = await page.locator('#lq-memo').count();
  const seen = q.qSeen; await keys(q.ans); q = await ready();
  const sv = JSON.stringify(await state());
  check('第29弾 メモ：「とじる」で とじる。とじても こたえを つづけて 入れられる。セーブには のこらない', !m6.open && !m6.shown && b6 === 0 && q.qSeen === seen + 1 && !/memo|strokes/i.test(sv) && sv.length < JSON.stringify(before).length + 400, JSON.stringify({ m6: m6.open, b6, seen: [seen, q.qSeen] }));
  // iPad よこ：左に 式と メモ・右に 数字の ボタン
  await page.setViewportSize({ width: 1180, height: 820 }); await page.waitForTimeout(200);
  await page.click('[data-memo]'); await page.waitForTimeout(200);
  const mi = await memo(), lay = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const c = r('#lq-memo-c'), p = r('.lq-pad'), e = r('[data-ent]'), bd = r('#lq-board'); return { right: c.right <= p.left, below: c.top >= bd.bottom, fit: e.bottom <= innerHeight && c.bottom <= innerHeight, sh: document.scrollingElement.scrollHeight <= innerHeight + 1 }; });
  await draw(0); const mi2 = await memo(); const tpi = await tapsOk(); await shot('29_memo_ipad');
  check('第29弾 メモ：iPad よこ：左に 式と メモ欄（はば 500px・高さ 400px いじょう）・右に 数字の ボタン。スクロール なしで ぜんぶ 見える。タップの かさなり なし',
    mi.box.w >= 500 && mi.box.h >= 400 && Object.values(lay).every(Boolean) && mi2.n === 1 && mi2.ink > 50 && !tpi.pairs.length && !tpi.near.length && !tpi.nav, JSON.stringify({ box: mi.box, lay, tpi }));
  await page.click('[data-memox]'); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(150);
  // ぶんしょうもんだい：① ② には ない・③ けいさん で つかえる
  await page.click('[data-menu]'); await page.click('[data-unit=word]');
  q = await ready(); const w0 = await page.locator('[data-memo]').count();
  await page.click(`[data-tok="${q.kw[0]}"]`); await page.waitForTimeout(150); const w1 = await page.locator('[data-memo]').count();
  await build(q); await page.waitForTimeout(150); const w2 = await page.locator('[data-memo]').count();
  await page.click('[data-memo]'); await page.waitForTimeout(100); await draw(0); const wm = await memo();
  await keys(q.ans); q = await ready(); const wm2 = await memo(), w3 = await page.locator('[data-memo]').count();
  check('第29弾 メモ：ぶんしょうもんだいは ③ けいさん だけ（① ことば・② しきを つくる には 出ない）。つぎの もんだいの ① では メモ欄も 出ない', w0 === 0 && w1 === 0 && w2 === 1 && wm.n === 1 && wm.ink > 50 && !wm2.shown && w3 === 0, JSON.stringify({ w0, w1, w2, wm: wm.n, wm2: wm2.shown, w3 }));
  // かきかえ には メモは ない
  await page.click('[data-menu]'); await page.click('[data-kaki]'); await page.waitForTimeout(300);
  const kk = await page.locator('[data-memo], #lq-memo').count();
  check('第29弾 メモ：かきかえ（もともと 手書き）には メモは ない', kk === 0 && await page.locator('canvas.kk-pad').count() > 0, String(kk));
  await page.click('[data-menu]'); await page.locator('.lq-menu').waitFor();
  await page.click('[data-unit=add]'); q = await ready(); const ka = await memo();
  check('第29弾 メモ：ひらいて いたら、べつの たんげんに うつっても ひらいた まま（まっさら）', ka.open && ka.shown && ka.n === 0, JSON.stringify(ka));
  await page.click('[data-memox]'); await page.click('[data-menu]'); await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
}

// ---- 第30弾：あつめた きろく（つかっても へらない。きょう・こんしゅう（月曜 はじまり）・こんげつ・ぜんぶ）----
{
  await page.setViewportSize({ width: 390, height: 844 });
  const seed = (f) => page.evaluate(([k, src]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', src)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, f]);
  const at = (m, d, h = 10) => new Date(2026, m - 1, d, h, 0).getTime(); // 2026-11-30 は 月曜
  const setNow = (t) => page.evaluate((x) => window.__oripaTest.now(x), t);
  const rec = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-rec]')].map((e) => [e.dataset.rec, +e.textContent])));
  const home = async () => { await page.reload(); await page.locator('.oripa-doors').waitFor(); };
  // まえの セーブ（tot・days が ない）：いまの コイン・GP から かぞえはじめる
  await seed('delete v.tot; delete v.days; v.pts = 640; v.gp = 7; v.learn.units.chain.tri = 0;'); await home();
  const m0 = await state(), r0 = await rec(), head = await text('#pb-rec');
  check('第30弾 ひきつぎ：まえの セーブは いま もって いる コイン（640）・GP（7）を「ぜんぶ」の はじめに する。きょう・こんしゅう・こんげつ は 0 から（ホームに「あつめた きろく」）',
    m0.tot.c === 640 && m0.tot.g === 7 && !Object.keys(m0.days).length && r0['c-all'] === 640 && r0['g-all'] === 7 && r0['c-today'] === 0 && r0['c-week'] === 0 && r0['c-month'] === 0 && /あつめた きろく/.test(head) && /きょう/.test(head) && /こんしゅう/.test(head) && /こんげつ/.test(head) && /ぜんぶ/.test(head) && /げつようび/.test(head), JSON.stringify({ tot: m0.tot, r0 }));
  // 月曜 11/30：がくしゅうで あつめる（コイン と、3つの かずの もんだいの GP ＋2）
  await setNow(at(11, 30)); await go('learn'); await page.click('[data-unit=chain]');
  for (let i = 0; i < 3; i++) await solve({ ask: 0 });
  await page.click('[data-menu]'); await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
  const m1 = await state(), r1 = await rec(), got1 = m1.pts - 640;
  check('第30弾：あつめると ふえる（コイン・GP）。ホームの「きょう・こんしゅう・こんげつ・ぜんぶ」に 入る（11/30 は 月曜：こんしゅう も こんげつ（11月）も おなじ）',
    got1 > 0 && m1.tot.c === 640 + got1 && m1.tot.g === m1.gp && m1.gp >= 9 && m1.days['2026-11-30']?.[0] === got1 && m1.days['2026-11-30']?.[1] === m1.gp - 7 && r1['c-today'] === got1 && r1['c-week'] === got1 && r1['c-month'] === got1 && r1['c-all'] === 640 + got1 && r1['g-today'] === m1.gp - 7,
    JSON.stringify({ got1, tot: m1.tot, days: m1.days, r1 }));
  // つかっても へらない：おためしパックを かう
  await go('trial'); await page.click('[data-buy=trial]'); await sheetClick('あける'); await gacha();
  const m2 = await state();
  await home(); const r2 = await rec();
  check('第30弾：つかっても（パックを かう）へらない。いまの コインは へる', m2.pts < m1.pts && m2.tot.c === m1.tot.c && r2['c-all'] === r1['c-all'] && r2['c-today'] === r1['c-today'], JSON.stringify({ pts: [m1.pts, m2.pts], tot: [m1.tot.c, m2.tot.c] }));
  // 火曜 12/1（つぎの 日・つぎの 月）：きょう は 0 に もどる。こんしゅうは つづく・こんげつは 12月で 0 から
  await setNow(at(12, 1)); await home();
  const r3 = await rec();
  await go('learn'); await page.click('[data-unit=add]'); await solve({ ask: 0 }); await page.click('[data-menu]'); await page.click('[data-back]'); await page.locator('.oripa-doors').waitFor();
  const m4 = await state(), r4 = await rec(), got2 = m4.days['2026-12-01']?.[0] || 0;
  check('第30弾 きかん：日づけが かわると「きょう」は 0（11/30 の 分は こんしゅうに のこる）。こんげつは 12月 から。12/1 に あつめた 分は きょう・こんしゅう・こんげつ に 入る',
    r3['c-today'] === 0 && r3['c-week'] === got1 && r3['c-month'] === 0 && r3['c-all'] === r1['c-all'] && got2 > 0 && r4['c-today'] === got2 && r4['c-week'] === got1 + got2 && r4['c-month'] === got2 && r4['c-all'] === m4.tot.c, JSON.stringify({ r3, r4, got2 }));
  // 月曜 12/7：あたらしい 週（こんしゅう 0）・こんげつは つづく
  await setNow(at(12, 7)); await home(); const r5 = await rec();
  check('第30弾 きかん：つぎの 月曜（12/7）で こんしゅう は 0 から。こんげつ（12月）は つづく', r5['c-today'] === 0 && r5['c-week'] === 0 && r5['c-month'] === got2 && r5['c-all'] === m4.tot.c, JSON.stringify(r5));
  // TCGモードの メニューにも おなじ きろく
  await seed('v.tcg = 1;'); await home(); await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor();
  const tr = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('main.tcg-menu [data-rec]')].map((e) => [e.dataset.rec, +e.textContent])));
  check('第30弾：TCGモードの メニューにも おなじ「あつめた きろく」', tr['c-all'] === r5['c-all'] && tr['c-month'] === r5['c-month'] && tr['g-all'] === r5['g-all'], JSON.stringify(tr));
  await setNow(null); await toHome();
}

// ---- 第36弾：ろうそくの森（TCGモード。かんたんバトル ＋ 手札 2まいの 連戦）----
{
  const { navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  await page.setViewportSize({ width: 390, height: 844 });
  const LEG = Object.values(BY_ID).find((d) => d.rar === 'L' && d.types.includes('creature') && typeof d.pow === 'number' && typeof d.tou === 'number' && d.pow > 0).id;
  const seed = (f) => page.evaluate(([k, src]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', src)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, f]);
  await seed(`v.tcg = 1; v.cards['${LEG}'] = 1; delete v.cw; v.bp = {};`);
  await page.reload(); await page.locator('.oripa-doors').waitFor();
  await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor();
  const entry = (await page.locator('main.tcg-menu [data-go=cw]').innerText()).replace(/\s+/g, ' ');
  await page.click('main.tcg-menu [data-go=cw]'); await page.locator('main.cw-menu').waitFor();
  const navOk = (await navCheck(page)).ok;
  const CW42 = await import(pathToFileURL(join(ROOT, 'js/data/cwspells.js')).href);
  // はじめる：バトルポイントを 1点（TCG の プール）
  await page.evaluate(() => { window.__pbNoBp = false; });
  const bp0 = (await state()).bp?.tcg; await page.click('[data-start]'); await page.locator('main.cw-color').waitFor();
  const bp1 = (await state()).bp?.tcg; await page.evaluate(() => { window.__pbNoBp = true; });
  check('第36弾：TCGモードの メニューに「ろうそくの森」の 入口（ベスト 0/7）。はじめると バトルポイント（TCG）を 1点 つかう', /ろうそくの森/.test(entry) && /ベスト 0\/7/.test(entry) && navOk && !bp0 && bp1?.n === 4, JSON.stringify({ entry, bp0, bp1 }));
  // 1. 色（2色まで）
  await page.click('[data-col=R]'); await page.click('[data-col=G]'); await page.click('[data-col=U]'); await page.waitForTimeout(150);
  const col = { on: await page.locator('.cw-colbtn.on').evaluateAll((xs) => xs.map((x) => x.dataset.col).join()), ok: !(await page.locator('[data-ok]').isDisabled()) };
  await page.click('[data-ok]'); await page.locator('main.cw-lib').waitFor();
  // 2. 図書館
  const libN = await page.locator('[data-leg]').count(), libHas = await page.locator(`[data-leg="${LEG}"]`).count();
  // 第41弾（つづき）：えらぶ カードは 効果の 文も 出す（TCGモード）。P/T は 1まいに 1つ
  const pickUi = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => { const c = b.querySelector('.cw-tc-text')?.cloneNode(true); c?.querySelectorAll('rt').forEach((r) => r.remove()); return { pt: b.querySelectorAll('.cw-tc-pt, .card-pt, .fc-pt').length, ptTxt: b.querySelector('.cw-tc-pt')?.textContent, text: c?.textContent.replace(/\s/g, '') || '', small: b.querySelectorAll('small').length, fx: b.querySelectorAll('.cw-fxt').length }; }), sel);
  const libUi = await pickUi('[data-leg]');
  await page.click(`[data-leg="${LEG}"]`);
  // 3. ドラフト × 4
  const drafts = [];
  for (let i = 0; i < 4; i++) {
    await page.locator('main.cw-draft').waitFor();
    const o = { head: (await page.locator('.cw-draft .pop-mode').innerText()).replace(/\s+/g, ' '), ids: await page.locator('[data-take]').evaluateAll((xs) => xs.map((x) => x.dataset.take)) };
    if (i === 0) o.ui = await pickUi('[data-take]');
    drafts.push(o); await page.click(`[data-take="${o.ids[1]}"]`);
  }
  await page.locator('main.cw-map').waitFor(); await shot('36_cw_map');
  // 第41弾：見せ方（夜の 森 ＋ 7本の ろうそく）。いま 何人目か・あと 何人か
  const trailOf = (sel) => page.evaluate((q) => { const li = [...document.querySelectorAll(`${q} li`)]; return { n: li.length, lit: li.filter((l) => l.querySelector('.cw-candle.done')).length, now: li.findIndex((l) => l.classList.contains('now')), just: li.findIndex((l) => l.querySelector('.cw-candle.just')), out: li.findIndex((l) => l.classList.contains('out')), boss: li.findIndex((l) => l.classList.contains('boss')) }; }, sel);
  const leftOf = () => page.evaluate(() => { const e = document.querySelector('.cw-left'); if (!e) return ''; const c = e.cloneNode(true); c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent.replace(/\s/g, ''); });
  const ui41 = { map: await trailOf('#cw-path'), left: await leftOf(), dark: await page.evaluate(() => getComputedStyle(document.body).backgroundColor), ink: await page.evaluate(() => getComputedStyle(document.querySelector('main.cw')).color) };
  const s1 = await state(), run = s1.cw.run;
  const offerOk = drafts.every((o, i) => o.ids.length === 2 && o.head.includes(`ドラフト ${i + 1} / 4`) && o.ids.every((id) => (BY_ID[id].types.includes('creature') || CW42.CW_SPELLS[id]) && [...BY_ID[id].color].every((c) => 'RG'.includes(c)))); // 第42弾：呪文（効果表に ある もの）も まざる
  check('第36弾：色を えらぶ（2色まで。3つめは えらべない）→ 図書館（もって いる レジェンドを かりる）→ 2まいから 1まい × 4（えらんだ 色の クリーチャー）→ デッキ 11まい（はじめの 6・レジェンド 1・ドラフト 4）',
    col.on === 'R,G' && col.ok && libN >= 1 && libHas === 1 && offerOk && run.cols.join() === 'R,G' && run.leg === LEG && run.deck.length === 11 && run.deck.includes(LEG) && drafts.every((o) => run.deck.includes(o.ids[1])) && s1.cards[LEG] === 1 && run.step === 'map' && run.wins === 0,
    JSON.stringify({ col, libN, deck: run.deck.length, drafts: drafts.map((o) => o.head) }));
  // 4. バトル：手札 2まい・ライフ 6
  await page.click('[data-fight]'); await page.locator('main.eb-battle').waitFor();
  const b0 = await page.evaluate(() => { const s = globalThis.__eb.s; return { hand: s.P.hand.length, life: s.P.life, elife: s.E.life, turns: s.R.turns, deck: s.P.deck.length + s.P.hand.length, turnTxt: document.getElementById('eb-turn').innerText.replace(/\s+/g, '') }; });
  await shot('36_cw_battle');
  ui41.bhead = (await text('.cw-bhead')).replace(/\s/g, ''); ui41.btrail = await trailOf('.cw-bhead .cw-path');
  ui41.bpt = await page.evaluate(() => [...document.querySelectorAll('#eb-hand .eb-card')].map((c) => [...c.querySelectorAll('.card-pt, .eb-pt, .eb-fx')].filter((e) => getComputedStyle(e).display !== 'none').length)); // 第42弾：呪文は P/T の かわりに みじかい 効果
  const { easyPT } = await import(pathToFileURL(join(ROOT, 'js/engine/easy.js')).href);
  const legText = (await import(pathToFileURL(join(ROOT, 'js/data/texts.js')).href)).CARD_TEXT[LEG]?.text || '';
  check('第41弾：図書館・ドラフトの カードは 効果の 文が 読める（TCGモード）。P/T は 1まいに 1つ（この 森の 数）で、下の「コスト・P/T」の 行は ない。バトルの 手札も P/T は 1つ',
    libUi.length >= 1 && libUi.every((u) => u.pt === 1 && u.small === 0 && u.text.length > 0) && (!legText || libUi.some((u) => u.text.length >= 8)) && libUi.some((u, k) => u.ptTxt === easyPT(BY_ID[LEG]).join('/'))
    && drafts[0].ui.length === 2 && drafts[0].ui.every((u, k) => u.small === 0 && u.text.length > 0 && (CW42.CW_SPELLS[drafts[0].ids[k]] ? u.pt === 0 && u.fx === 1 : u.pt === 1 && u.ptTxt === easyPT(BY_ID[drafts[0].ids[k]]).join('/'))) // 第42弾：呪文は P/T の かわりに「森の 効果」
    && ui41.bpt.length === 2 && ui41.bpt.every((n) => n === 1), JSON.stringify({ libUi, d0: drafts[0].ui, bpt: ui41.bpt }));
  check('第36弾：バトルは 手札 2まい・じぶんの ライフ 6・あいて 1人目は ライフ 4・10ターン（ターン 1/10）', b0.hand === 2 && b0.life === 6 && b0.elife === 4 && b0.turns === 10 && b0.deck === 11 && b0.turnTxt === 'ターン1/10', JSON.stringify(b0));
  // 勝つ → 2まいから 1まい
  // 勝ちを きめる：10ターン目の おわりの はんてい（ライフの 多い ほうの 勝ち）
  await page.evaluate(() => { const s = globalThis.__eb.s; s.turn = 10; s.P.life = 99; s.E.life = 1; }); await page.click('[data-end]');
  await page.locator('main.cw-reward').waitFor();
  const rw = await page.locator('[data-take]').evaluateAll((xs) => xs.map((x) => x.dataset.take)); await shot('36_cw_reward');
  ui41.rw = await trailOf('main.cw-reward .cw-path'); ui41.rwLeft = await leftOf(); ui41.or = await page.locator('main.cw-reward .cw-two .cw-or').count();
  await page.click(`[data-take="${rw[0]}"]`); await page.locator('main.cw-map').waitFor();
  const s2 = await state();
  check('第36弾：勝つと ごほうび（2まいから 1まい・えらんだ 色の クリーチャー）→ デッキに 入って つぎの あいて（2人目）', rw.length === 2 && rw.every((id) => [...BY_ID[id].color].every((c) => 'RG'.includes(c))) && s2.cw.run.deck.length === 12 && s2.cw.run.deck.includes(rw[0]) && s2.cw.run.wins === 1 && /2人目/.test(await text('main.cw-map h2')), JSON.stringify({ rw, deck: s2.cw.run.deck.length }));
  // よみこみなおしても つづきから
  await page.reload(); await page.locator('.oripa-doors').waitFor(); await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor(); await page.click('[data-go=cw]'); await page.locator('main.cw-menu').waitFor();
  const cont = await page.locator('[data-cont]').count(); await page.click('[data-cont]'); await page.locator('main.cw-map').waitFor();
  // まける → おわり・ベスト 1
  await page.click('[data-fight]'); await page.locator('main.eb-battle').waitFor();
  const e2 = await page.evaluate(() => globalThis.__eb.s.E.life);
  await page.evaluate(() => { const s = globalThis.__eb.s; s.turn = 10; s.P.life = 1; s.E.life = 99; }); await page.click('[data-end]');
  await page.locator('main.cw-end').waitFor(); const endT = await text('#cw-endsum'); await shot('36_cw_end');
  ui41.end = await trailOf('main.cw-end .cw-path'); ui41.endBig = await page.locator('main.cw-end .cw-endbig .cw-candle.out').count();
  check('第41弾：ろうそくの森の 見せ方：夜の 森（くらい 背景・あかるい 文字）。森の みちは 7本の ろうそく（勝った ぶん ともる・いまの あいて・さいごは ボス）と「あと 何人」。バトルの 上にも「何人目 / 7人」と 7本。勝つと 1本 ともり、まけると その 1本が きえる',
    ui41.dark === 'rgb(14, 26, 21)' && ui41.ink === 'rgb(246, 236, 214)' && ui41.map.n === 7 && ui41.map.lit === 0 && ui41.map.now === 0 && ui41.map.boss === 6 && ui41.left === 'あと7人勝てば森をぬける'
    && ui41.bhead.includes('1人目/7人') && ui41.btrail.n === 7 && ui41.btrail.now === 0
    && ui41.rw.lit === 1 && ui41.rw.just === 0 && ui41.rw.now === -1 && ui41.rwLeft === 'あと6人勝てば森をぬける' && ui41.or === 1
    && ui41.end.lit === 1 && ui41.end.out === 1 && ui41.endBig === 1, JSON.stringify(ui41));
  const s3 = await state();
  check('第36弾：よみこみなおしても「つづきから」。2人目は ライフ 5。まけると ランは おわり（セーブから きえる）・ベスト（勝った かず 1）が のこる', cont === 1 && e2 === 5 && s3.cw.run === null && s3.cw.best === 1 && s3.cw.runs === 1 && /1人に 勝った/.test(endT) && /ベスト 1人/.test(endT), JSON.stringify({ e2, cw: s3.cw, endT }));
  await page.click('[data-menu]'); await page.locator('main.cw-menu').waitFor();
  const best = await text('#cw-best'); const startOk = await page.locator('[data-start]').count();
  await page.click('[data-back]'); await page.locator('main.tcg-menu').waitFor();
  check('第36弾：ろうそくの森の 入口に ベストが のこり、また はじめられる。TCGモードの メニューに もどれる', best === '1' && startOk === 1 && /ベスト 1\/7/.test(await text('main.tcg-menu [data-go=cw]')));
  await page.click('main.tcg-menu .nav-back'); await page.locator('.oripa-doors').waitFor();
  check('第41弾：森の いろは ろうそくの森の 中 だけ（ホームに もどると いつもの あかるい 背景）', (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(255, 248, 238)');
}

// ---- 第42弾：ろうそくの森 第2段（呪文の 効果・魔力カウンター）----
{
  const SP = await import(pathToFileURL(join(ROOT, 'js/data/cwspells.js')).href);
  const CWD = await import(pathToFileURL(join(ROOT, 'js/data/candlewood.js')).href);
  const EZ = await import(pathToFileURL(join(ROOT, 'js/engine/easy.js')).href);
  const ENG = await import(pathToFileURL(join(ROOT, 'js/engine/cwspell.js')).href);
  // プールの きまり：森に 出る 呪文は ぜんぶ 効果表に ある。図書館・はじめの 6まいは クリーチャー。あいての デッキに 呪文が spells まい
  const combos = [...CWD.CW_COLS.map((c) => [c]), ...CWD.CW_COLS.flatMap((x, i) => CWD.CW_COLS.slice(i + 1).map((y) => [x, y]))];
  let r = 7; const rng = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const offered = new Set(); for (const c of combos) for (let i = 0; i < 300; i++) for (const id of CWD.offer2(c, rng)) offered.add(id);
  const offSp = [...offered].filter((id) => !EZ.isCreature(BY_ID[id]));
  const allSp = new Set(combos.flatMap((c) => CWD.cwSpellPool(c).map((d) => d.id)));
  const libOk = CWD.libraryOf(Object.fromEntries(Object.keys(BY_ID).map((id) => [id, 1]))).every((d) => EZ.isCreature(d));
  const startOk = CWD.CW_COLS.every((c) => CWD.startDeck([c]).every((id) => EZ.isCreature(BY_ID[id])));
  const foeSp = CWD.CW_FOES.map((f, n) => CWD.cwFoe(n).deck.filter((id) => SP.CW_SPELLS[id]).length);
  check('第42弾：森の プール：ドラフト・ごほうびに 呪文も まざり、ぜんぶ 効果表に ある（はたらかない 呪文は 出ない）。図書館と はじめの 6まいは クリーチャー。あいての デッキに 呪文',
    offSp.length >= 20 && offSp.every((id) => SP.CW_SPELLS[id]) && [...allSp].every((id) => SP.CW_SPELLS[id]) && libOk && startOk && foeSp.every((n, i) => n === CWD.CW_FOES[i].spells) && Object.keys(SP.CW_SPELLS).every((id) => SP.fxText(id)), JSON.stringify({ offSp: offSp.length, foeSp }));
  // エンジン（ページの 外）：この ターンだけの ＋X/＋X は もどる・青子の マジックガンナー・有珠の 猟犬・CPU の えらびかた
  {
    const foe = { deck: ['R12', 'R12', 'R12'], life: 8 };
    const s = EZ.easyStart([], foe, () => 0.5, { ...CWD.CW_RULES, deck: ['FG33', 'R12', 'R12', 'MY01', 'MY02'], spells: ENG.CW_HOOKS });
    const mkc = (id, side) => ({ uid: EZ.nextUid(), id, side, cost: BY_ID[id].cost, p: EZ.easyPT(BY_ID[id])[0], t: EZ.easyPT(BY_ID[id])[1], dmg: 0, tapped: false, fresh: false, blocked: false, ...(EZ.isCreature(BY_ID[id]) ? {} : { spell: true }) });
    const a = mkc('R12', 'P'); s.P.bf = [a]; s.P.mana = 9; const sp = mkc('FG33', 'P'); s.P.hand = [sp];
    ENG.cast(s, 'P', sp, [a.uid]); const up = a.p; EZ.endTurn(s); const back = a.p;
    // 青子：こうげきで ダメージ → 魔力 ＋1。3こで あいてに 3
    const s2 = EZ.easyStart([], foe, () => 0.5, { ...CWD.CW_RULES, deck: ['R12', 'R12'], spells: ENG.CW_HOOKS });
    const ao = mkc('MY01', 'P'); ao.mp = 2; s2.P.bf = [ao]; s2.E.bf = []; const l0 = s2.E.life; EZ.declare(s2, 'P', ao); EZ.resolve(s2, ao, null);
    const gun = { mp: ao.mp, dmg: l0 - s2.E.life };
    // 有珠：トークン 5体で 猟犬
    const s3 = EZ.easyStart([], foe, () => 0.5, { ...CWD.CW_RULES, deck: ['R12', 'R12'], spells: ENG.CW_HOOKS });
    const al = mkc('MY02', 'P'); s3.P.bf = [al]; s3.P.mana = 9; const t1 = mkc('R79', 'P'); s3.P.hand = [t1]; ENG.cast(s3, 'P', t1, []);
    const alice = { mp: al.mp || 0, n: s3.P.bf.length, hound: s3.P.bf.some((x) => x.def?.pow === 4) };
    al.mp = 4; const t2 = mkc('R01', 'P'); s3.P.mana = 9; s3.P.hand = [t2]; ENG.cast(s3, 'P', t2, []);
    alice.after = { mp: al.mp, hound: s3.P.bf.filter((x) => x.def?.name === '薔薇の猟犬').length };
    // CPU：たおせる なかで いちばん 大きい 子に ダメージ。ライフが へって いない ときは かいふく だけの 呪文を つかわない
    const s4 = EZ.easyStart([], foe, () => 0.5, { ...CWD.CW_RULES, deck: ['R12', 'R12'], spells: ENG.CW_HOOKS });
    const small = mkc('R76', 'P'), mid = mkc('R12', 'P'), huge = mkc('G29', 'P'); huge.t = 9; s4.P.bf = [small, mid, huge]; s4.who = 'E'; s4.E.mana = 9;
    const bolt = mkc('R57', 'E'); s4.E.hand = [bolt, mkc('MY37', 'E')]; s4.E.life = 99; const used = ENG.aiSpells(s4, 'E');
    const cpu = { used: used.map((c) => c.id), dead: !s4.P.bf.includes(mid), small: s4.P.bf.includes(small) };
    check('第42弾：エンジン：この ターンだけの ＋X/＋0 は ターンの おわりに もどる。青子は ダメージで 魔力 ＋1・3こで あいてに 3ダメージ。有珠は トークンが 出るたび 魔力 ＋1・5こで 4/4 の 猟犬（猟犬も トークン なので また ＋1）。CPU は たおせる いちばん 大きい 子を ねらい、ライフが へって いない ときは かいふくの 呪文を つかわない',
      up === 5 && back === 2 && gun.mp === 0 && gun.dmg === 2 + 3 && alice.mp === 4 && alice.after.mp === 2 && alice.after.hound === 1 && cpu.used.join() === 'R57' && cpu.dead && cpu.small, JSON.stringify({ up, back, gun, alice, cpu }));
  }
  // 画面：効果の しゅるいごとに 唱える（対象を えらぶ ものは 対象えらびまで）
  await page.setViewportSize({ width: 390, height: 844 });
  // 第41弾との あわせ：えらぶ カード（呪文は P/T なし・「森の 効果」。クリーチャーは P/T 1つ）・注意書き・くわしく
  await page.evaluate(([k]) => { const v = JSON.parse(localStorage.getItem(k)); v.tcg = 1; v.cw = { best: 0, runs: 1, clears: 0, run: { step: 'draft', cols: ['R'], drafts: [], wins: 0, leg: null, offer: ['R57', 'R12'] } }; localStorage.setItem(k, JSON.stringify(v)); }, [KEY]);
  await page.reload(); await page.locator('.oripa-doors').waitFor(); await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor(); await page.click('[data-go=cw]'); await page.click('[data-cont]'); await page.locator('main.cw-draft').waitFor();
  const noRt = (el) => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent.replace(/\s/g, ''); };
  const pk42 = await page.evaluate((src) => { const noRt = new Function('return ' + src)(); return { cards: [...document.querySelectorAll('[data-take]')].map((b) => ({ id: b.dataset.take, spell: b.classList.contains('spell'), pt: b.querySelectorAll('.cw-tc-pt').length, fx: noRt(b.querySelector('.cw-fxt')), text: noRt(b.querySelector('.cw-tc-text')) })), note: noRt(document.querySelector('.cw-fx')) }; }, noRt.toString());
  await shot('42_cw_pick');
  await page.evaluate(([k]) => { const v = JSON.parse(localStorage.getItem(k)); v.cw.run = { step: 'map', cols: ['R'], drafts: [], wins: 0, leg: null, deck: ['R12', 'R12', 'R12', 'R12', 'R12', 'R57'] }; localStorage.setItem(k, JSON.stringify(v)); }, [KEY]);
  await page.reload(); await page.locator('.oripa-doors').waitFor(); await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor(); await page.click('[data-go=cw]'); await page.click('[data-cont]'); await page.locator('main.cw-map').waitFor();
  const seeTxt = async (id) => { await page.click(`[data-see="${id}"]`); const sh = page.locator('#sheet:not([hidden])'); await sh.waitFor(); const t = await sh.evaluate((e, src) => { const noRt = new Function('return ' + src)(); return { stat: noRt(e.querySelector('.eb-stat')), pt: e.querySelectorAll('.fc-pt').length }; }, noRt.toString()); await sh.locator('button:has-text("とじる")').click(); await page.waitForTimeout(150); return t; };
  const see42 = { sp: await seeTxt('R57'), cr: await seeTxt('R12'), dsp: await page.locator('.cw-dcard.spell i').first().innerText() };
  check('第42弾：第41弾の えらぶ カードと あわせ：呪文は P/T なしで「森の 効果」、クリーチャーは P/T 1つで 森の 効果は なし。注意書きは「呪文は 文の とおり」。くわしくは 呪文＝森の 効果・クリーチャー＝効果は はたらかない',
    pk42.cards.length === 2 && pk42.cards[0].spell && pk42.cards[0].pt === 0 && /^森の効果/.test(pk42.cards[0].fx) && pk42.cards[0].fx.includes(SP.fxText('R57').replace(/\s/g, '').slice(0, 4)) && pk42.cards[0].text.length > 0
    && !pk42.cards[1].spell && pk42.cards[1].pt === 1 && pk42.cards[1].fx === '' && /呪文/.test(pk42.note)
    && /森の効果/.test(see42.sp.stat) && !/はたらかない/.test(see42.sp.stat) && /はたらかない/.test(see42.cr.stat) && see42.cr.pt === 1 && see42.dsp === SP.fxShort('R57'),
    JSON.stringify({ pk42, see42 }));
  await page.evaluate(([k]) => { const v = JSON.parse(localStorage.getItem(k)); v.tcg = 1; v.cw = { best: 0, runs: 1, clears: 0, run: { step: 'map', cols: ['R'], drafts: [], wins: 0, leg: null, deck: ['R12', 'R12', 'R12', 'R12', 'R12', 'R12'] } }; localStorage.setItem(k, JSON.stringify(v)); }, [KEY]);
  await page.reload(); await page.locator('.oripa-doors').waitFor(); await page.click('.oripa-doors [data-go=tcg]'); await page.locator('main.tcg-menu').waitFor(); await page.click('[data-go=cw]'); await page.click('[data-cont]'); await page.locator('main.cw-map').waitFor();
  await page.click('[data-fight]'); await page.locator('main.eb-battle').waitFor();
  const C = (id) => { const d = BY_ID[id], [p, t] = EZ.easyPT(d); return { id, cost: d.cost, p, t, spell: !EZ.isCreature(d) }; };
  const cast42 = async (id, { foes = [], mine = [], pick = [], hand = [] } = {}) => {
    await page.evaluate(([c, foes, mine, hand]) => {
      const B = globalThis.__eb, s = B.s; let u = 90000 + s.log.length * 100;
      const mk = (x, side) => ({ uid: ++u, id: x.id, side, cost: x.cost, p: x.p, t: x.t, dmg: 0, tapped: false, fresh: false, blocked: false, ...(x.spell ? { spell: true } : {}), ...(x.mp ? { mp: x.mp } : {}) });
      s.over = null; s.who = 'P'; s.P.mana = s.P.max = 10; s.P.hand = [mk(c, 'P'), ...hand.map((h) => mk(h, 'P'))]; s.E.bf = foes.map((f) => mk(f, 'E')); s.P.bf = mine.map((f) => mk(f, 'P')); s.P.life = 6; s.E.life = 8; s.P.deck = [1, 2, 3, 4].map(() => mk({ id: 'R12', cost: 2, p: 2, t: 2 }, 'P')); B.busy = false; B.render();
    }, [C(id), foes.map(C), mine.map((m) => (typeof m === 'string' ? C(m) : { ...C(m.id), ...m })), hand.map(C)]);
    await page.click('#eb-hand .eb-card:first-child .eb-main');
    const asked = [];
    for (const label of pick) { const sh = page.locator('#sheet:not([hidden])'); await sh.waitFor(); asked.push((await sh.locator('.sheet-title').innerText()).trim()); await sh.locator(`button:has-text("${label}")`).first().click(); await page.waitForTimeout(200); }
    await page.waitForTimeout(250);
    return page.evaluate((asked) => { const s = globalThis.__eb.s; return { asked, el: s.E.life, pl: s.P.life, ebf: s.E.bf.map((c) => ({ id: c.id, p: c.p, t: c.t, dmg: c.dmg, tapped: c.tapped })), pbf: s.P.bf.map((c) => ({ id: c.id, p: c.p, t: c.t, ctr: c.ctr || 0, mp: c.mp || 0, tok: !!c.def })), hand: s.P.hand.length, mana: s.P.mana, msg: document.getElementById('eb-msg').innerText.replace(/\s+/g, ' '), fx: document.querySelectorAll('#eb-hand .eb-fx').length }; }, asked);
  };
  const R = {};
  R.dmgC = await cast42('R57', { foes: ['R12', 'G29'], pick: ['あいての'] });
  R.face = await cast42('SR65', { foes: ['R12'], pick: ['あいて（ライフ'] });
  R.dmgP = await cast42('R81');
  R.kill = await cast42('K13', { foes: ['G29'], pick: ['あいての'] });
  R.weak = await cast42('K05', { foes: ['G29'], pick: ['あいての'] });
  R.tap = await cast42('W114', { foes: ['R12', 'G29', 'R76'], pick: ['あいての', 'あいての'] });
  R.pump = await cast42('FG33', { mine: ['R12'], pick: ['じぶんの'] });
  R.ctr = await cast42('FG18', { mine: ['R12'], pick: ['じぶんの'] });
  R.token = await cast42('R01');
  R.heal = await cast42('MY37');
  R.lose = await cast42('K92');
  R.redraw = await cast42('U12', { hand: ['R12'] });
  R.mp = await cast42('MY36', { mine: ['MY01'] });
  R.cancel = await cast42('R57', { foes: ['R12'], pick: ['やめる'] });
  R.noTgt = await cast42('R57');
  await shot('42_cw_spell');
  check('第42弾：唱える（ダメージ：クリーチャーを えらぶ・あいてを えらぶ・あいてだけ／たおす／−X/−X／タップ 2体まで／＋X/＋X／＋1/＋1カウンター／トークン／かいふく／ライフを うしなう／ひきなおし／魔力カウンター）',
    R.dmgC.asked.join() === '呪文の 対象' && R.dmgC.ebf.length === 1 && R.dmgC.ebf[0].id === 'G29' && R.dmgC.mana === 10 - BY_ID.R57.cost
    && R.face.el === 8 - 3 && R.face.ebf.length === 1 && R.dmgP.el === 5 && R.dmgP.asked.length === 0
    && R.kill.ebf.length === 0 && R.weak.ebf.length === 0
    && R.tap.ebf.filter((c) => c.tapped).length === 2 && R.tap.asked.length === 2
    && R.pump.pbf[0].p === EZ.easyPT(BY_ID.R12)[0] + 3 && R.ctr.pbf[0].p === EZ.easyPT(BY_ID.R12)[0] + 2 && R.ctr.pbf[0].ctr === 2
    && R.token.pbf.length === 2 && R.token.pbf.every((c) => c.tok && c.p === 1 && c.t === 1)
    && R.heal.pl === 10 && R.heal.hand === 2 && R.lose.pl === 4 && R.lose.el === 6 && R.lose.hand === 2 && R.redraw.hand === 2
    && R.mp.el === 8 - 3 - 1 && R.mp.pbf[0].mp === 1 && /マジックガンナー/.test(R.mp.msg)
    && R.cancel.ebf.length === 1 && R.cancel.hand === 1 && R.cancel.mana === 10 && R.noTgt.hand === 1 && R.noTgt.mana === 10,
    JSON.stringify(R).slice(0, 1500));
  // CPU も 呪文を つかう（あいての ターン）
  await page.evaluate(([b]) => { const B = globalThis.__eb, s = B.s; s.over = null; s.who = 'P'; s.turn = 2; s.E.max = 8; s.E.life = 8; s.P.life = 6; s.P.hand = []; s.P.bf = [{ uid: 99901, id: 'R12', side: 'P', cost: 2, p: 2, t: 2, dmg: 0, tapped: false, fresh: false, blocked: false }]; s.E.bf = []; s.E.hand = [{ uid: 99902, id: 'R57', side: 'E', cost: b, p: 0, t: 1, dmg: 0, tapped: false, fresh: false, blocked: false, spell: true }]; s.E.deck = []; B.busy = false; B.render(); }, [BY_ID.R57.cost]);
  await page.click('[data-end]'); await page.waitForFunction(() => globalThis.__eb?.s?.who === 'P' && !globalThis.__eb.busy, null, { timeout: 15000 });
  const cpu = await page.evaluate(() => { const s = globalThis.__eb.s; return { cast: s.log.filter((l) => l.k === 'cast' && l.who === 'E').map((l) => l.id), pbf: s.P.bf.length }; });
  check('第42弾：CPU も じぶんの ターンに 呪文を つかう（たおせる 子に ダメージ）', cpu.cast.join() === 'R57' && cpu.pbf === 0, JSON.stringify(cpu));
  await page.click('[data-quit]'); await page.locator('#sheet:not([hidden]) button:has-text("やめる")').first().click(); await page.locator('main.cw-end').waitFor();
  await page.click('[data-menu]'); await page.locator('main.cw-menu').waitFor(); await page.click('[data-back]'); await page.locator('main.tcg-menu').waitFor();
  await page.click('main.tcg-menu .nav-back'); await page.locator('.oripa-doors').waitFor();
}

// ---- 第27弾：バトルポイント（かんたんバトル 3点・TCG 5点。30分で 1点 かいふく）----
{
  const H = 30 * 60 * 1000;
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }); // __pbNoBp なし（ほんとうの きまり）
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  await pg.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.tcg = 1; for (const id of ['W10', 'W02', 'W03', 'G01', 'G11']) v.cards[id] = 2; v.easy = { pick: ['W10', 'W02', 'W03', 'G01', 'G11'], wins: {} }; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
  const home = async () => { await pg.reload(); await pg.locator('.oripa-doors').waitFor(); };
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)).bp || {}, KEY);
  const setBp = (mode, rec) => pg.evaluate(([m, r]) => window.__pbBp(m, r), [mode, rec]);
  const line = async (mode) => ((await pg.locator(`#bp-${mode}`).count()) ? (await pg.locator(`#bp-${mode}`).innerText()).replace(/\s+/g, ' ') : '');
  const toEasy = async () => { await home(); await pg.click('.oripa-doors [data-go=easy]'); await pg.locator('.eb-menu').waitFor(); };
  const toArena = async () => { await home(); await pg.click('.oripa-doors [data-go=tcg]'); await pg.locator('main.tcg-menu').waitFor(); await pg.click('main.tcg-menu [data-go=battle]'); await pg.locator('main.pb-arena').waitFor(); };
  const easyFoes = () => pg.locator('.eb-foe').evaluateAll((xs) => xs.map((x) => x.disabled));
  const arenaFoes = () => pg.locator('main.pb-arena [data-foe]').evaluateAll((xs) => xs.map((x) => x.disabled));
  // 1) はじめは まんたん（かんたん ●●● 3/3・TCG ●●●●● 5/5）。入口にも
  await home(); const panel = (await pg.locator('.oripa-doors [data-go=easy]').innerText()).replace(/\s+/g, ' ');
  await toEasy(); const e0 = await line('easy'), ef0 = await easyFoes();
  await toArena(); const t0 = await line('tcg'), tf0 = await arenaFoes();
  check('BP：はじめは まんたん。かんたんバトル ●●● 3/3（ホームの 入口にも）・TCG ●●●●● 5/5（あいて えらびに）', /●●●/.test(panel) && /●●● バトルポイント 3\/3/.test(e0) && ef0.every((d) => !d) && /●●●●● バトルポイント 5\/5/.test(t0) && tf0.some((d) => !d), `${panel}｜${e0}｜${t0}`);
  // 2) かんたんバトルを はじめると 1点（やめても もどらない）。TCG は そのまま（べつの プール）
  await toEasy(); await pg.click('.eb-foe >> nth=0'); await pg.locator('.eb-battle').waitFor();
  await pg.click('[data-quit]'); await pg.locator('#sheet:not([hidden]) button:has-text("やめる")').first().click(); await pg.locator('.eb-menu').waitFor();
  const e1 = await line('easy'), s1 = await st();
  await toArena(); const t1 = await line('tcg');
  check('BP：かんたんバトルを はじめると 1点 へる（やめても もどらない）。「つぎの かいふくまで あと 30ふん」。TCG の 点は かわらない（モードごとに べつ）', /●●○ バトルポイント 2\/3/.test(e1) && /あと 30ふん/.test(e1) && s1.easy?.n === 2 && /5\/5/.test(t1) && !s1.tcg, `${e1}｜${t1}`);
  // 3) TCG の バトルを はじめると TCG だけ 1点
  await pg.locator('main.pb-arena [data-foe]:not([disabled])').first().click(); await pg.waitForTimeout(300);
  if (await pg.locator('#sheet:not([hidden]) button:has-text("はじめる")').count()) await pg.locator('#sheet:not([hidden]) button:has-text("はじめる")').click();
  await pg.locator('.battle').waitFor({ timeout: 10000 });
  const s2 = await st();
  await home(); await toArena(); const t2 = await line('tcg'); await toEasy(); const e2 = await line('easy');
  check('BP：TCG の CPU バトルを はじめると TCG だけ 1点 へる（4/5）。かんたんバトルは 2/3 の まま', s2.tcg?.n === 4 && s2.easy?.n === 2 && /●●●●○ バトルポイント 4\/5/.test(t2) && /2\/3/.test(e2), `${t2}｜${e2}`);
  // 4) 0点：あいてを えらべない・やさしい あんない（TCG の 入口の しるしも）
  await setBp('easy', { n: 0, at: Date.now() }); await setBp('tcg', { n: 0, at: Date.now() });
  await toEasy(); const e3 = await line('easy'), ef3 = await easyFoes();
  await toArena(); const t3 = await line('tcg'), tf3 = await arenaFoes();
  await home(); await pg.click('.oripa-doors [data-go=tcg]'); const tb = (await pg.locator('main.tcg-menu [data-go=battle]').innerText()).replace(/\s+/g, ' ');
  check('BP：0点の ときは あいてを えらべない（かんたん・TCG とも）。「バトルポイントが たまったら また あそべるよ」', ef3.every((d) => d) && tf3.every((d) => d) && /○○○/.test(e3) && /たまったら また あそべるよ/.test(e3) && /○○○○○/.test(t3) && /たまったら/.test(t3) && /○○○○○/.test(tb), `${e3}｜${t3}｜${tb}`);
  // 5) 30分 たつと 1点。上限で とまる。45分 たつと 1点（のこり 15ふん）
  await setBp('easy', { n: 0, at: Date.now() - H - 1000 }); await toEasy(); const e4 = await line('easy');
  await setBp('easy', { n: 1, at: Date.now() - 10 * H }); await toEasy(); const e5 = await line('easy');
  await setBp('tcg', { n: 1, at: Date.now() - 45 * 60000 }); await toArena(); const t5 = await line('tcg');
  check('BP：30分で 1点 かいふく・上限（3）で とまる・45分なら 1点 ＋ のこり 15ふん', /1\/3/.test(e4) && /3\/3/.test(e5) && !/つぎの/.test(e5) && /2\/5/.test(t5) && /あと 15ふん/.test(t5), `${e4}｜${e5}｜${t5}`);
  // 6) 端末の 時計が もどった（いまが まえに つかった 時こくより まえ）：かいふく しない
  await setBp('easy', { n: 0, at: Date.now() + 2 * H }); await toEasy(); const e6 = await line('easy'), ef6 = await easyFoes();
  check('BP：端末の 時計が もどって いても かいふく しない（0点の まま・あいては えらべない）', /0\/3/.test(e6) && ef6.every((d) => d) && /あと (8[5-9]|90)ふん/.test(e6), e6);
  // 7) 画面を ひらいた まま 時間に なると、その場で かいふく して えらべる
  await setBp('easy', { n: 0, at: Date.now() - H + 2500 }); await toEasy(); const ef7a = await easyFoes();
  await pg.waitForFunction(() => document.querySelector('#bp-easy')?.dataset.n === '1', null, { timeout: 10000 }).catch(() => {});
  const ef7b = await easyFoes(), still = await pg.locator('.eb-menu').count();
  await setBp('tcg', { n: 0, at: Date.now() - H + 2500 }); await toArena(); const tf7a = await arenaFoes();
  await pg.waitForFunction(() => document.querySelector('#bp-tcg')?.dataset.n === '1', null, { timeout: 10000 }).catch(() => {});
  const tf7b = await arenaFoes();
  check('BP：あいて えらびの 画面を ひらいた まま 30分に なると、その場で 1点 かいふく して えらべる（かんたん・TCG）', ef7a.every((d) => d) && ef7b.every((d) => !d) && still === 1 && tf7a.every((d) => d) && tf7b.some((d) => !d), JSON.stringify({ ef7a, ef7b, tf7a, tf7b }));
  // 8) セーブに のこる（ひらきなおしても つづく）
  await setBp('easy', { n: 0, at: Date.now() }); await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await toEasy();
  check('BP：セーブに のこる（ひらきなおしても 0点の まま）', /0\/3/.test(await line('easy')) && (await st()).easy.n === 0);
  await pg.close();
}

// ---- 第39弾：スーパー（スーパーフィーバーの くらい わく）でも ぶんしょうもんだいの チップの 文字が 読める ----
// チップの 文字色と 背景色（いちばん ちかい 色の ある 親）の コントラストを 計算した スタイルで しらべる。ふだん・フィーバーの 色は かわらない
{
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  await pg.click('.oripa-doors [data-go=learn]'); await pg.click('[data-unit=word]');
  const peek = () => pg.evaluate(() => window.__oripaTest.peek());
  const ready = async () => { for (let i = 0; i < 200; i++) { if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="1"]'); if (await pg.locator('#lq-up').count()) await pg.click('#lq-up'); const q = await peek(); if (q && !q.busy && !q.spin && !(await pg.locator('#lq-ask, #lq-up').count())) return q; await pg.waitForTimeout(60); } return peek(); };
  // 文字色・背景色・コントラスト（WCAG の 計算）
  const cr = (sel) => pg.evaluate((s) => {
    const rgba = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { m, a: m[3] ?? 1 }; };
    const L = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const { m } = rgba(c); return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; if (rgba(c).a > 0.5) return c; } return 'rgb(255, 255, 255)'; };
    return [...document.querySelectorAll(s)].map((e) => { const fg = getComputedStyle(e).color, bg = bgOf(e), a = L(fg), b = L(bg); return { fg, bg, cr: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) }; });
  }, sel);
  const minCr = (xs) => (xs.length ? Math.min(...xs.map((x) => x.cr)) : 0);
  const fgs = (xs) => [...new Set(xs.map((x) => x.fg))].join(',');
  const pickKw = async (q) => { await pg.click(`[data-tok="${q.kw[0]}"]`); await pg.waitForTimeout(150); };
  const buildEq = async (q) => { const used = new Set(); for (let j = 0; j < q.sol.terms.length; j++) { const ti = q.numToks.find(([i, n]) => n === q.sol.terms[j] && !used.has(i))[0]; used.add(ti); await pg.click(`[data-tok="${ti}"]`); if (j < q.sol.ops.length) await pg.click(`[data-bop="${q.sol.ops[j]}"]`); } await pg.click('[data-bok]'); await pg.waitForTimeout(150); };
  const solve = async (q) => { if (q.step === 0) { await pickKw(q); q = await peek(); } if (q.step === 1) { await buildEq(q); } for (const d of String(q.ans)) await pg.click(`[data-key="${d}"]`); await pg.click('[data-ent]'); return ready(); };
  // ある 状態の ぶんしょうもんだい（① の はじめ）まで すすめる
  const reach = async (poke, want) => { let q = await ready(); for (let i = 0; i < 16 && !(q.word && q.step === 0 && want(q)); i++) { await pg.evaluate((p) => window.__oripaTest.poke(p), poke); q = await solve(q); } return q; };
  // 3つの 場面（① チップ・② 数の チップ と みつけた ことば・③ ひとこと）を はかる
  const look = async (q) => { const r = { tok: await cr('.lq-story.pick .lq-tok') }; await pickKw(q); r.num = await cr('.lq-story.nums .lq-tok.num'); r.kw = await cr('.lq-story.nums .lq-tok.found .kw'); await buildEq(await peek()); r.note = await cr('.lq-note'); r.board = await pg.evaluate(() => document.querySelector('#lq-board')?.className || ''); return r; };
  const qn = await reach({ combo: 0, hell: false }, (q) => !q.tier && q.combo < 2); const n = await look(qn);
  const qf = await reach({ combo: 6, hell: false }, (q) => !q.tier && q.combo >= 5); const f = await look(qf);
  const qs = await reach({ combo: 12, hell: true }, (q) => q.tier > 0); const s = await look(qs);
  await pg.screenshot({ path: `${out}/oripa_39_super_word.png` });
  const fmt = (r) => `tok ${minCr(r.tok).toFixed(2)}・num ${minCr(r.num).toFixed(2)}・kw ${minCr(r.kw).toFixed(2)}・note ${minCr(r.note).toFixed(2)}`;
  check('第39弾：スーパーの ぶんしょうもんだいを 出せた（くらい わく・① の はじめ）', qs.tier > 0 && qs.word && /tier/.test(s.board) && s.tok.length > 0, `tier ${qs.tier}・${s.board}`);
  check('第39弾：スーパーでも ① の ことばの チップ・② の 数の チップの 文字が 読める（コントラスト 4.5 いじょう）', s.tok.length > 0 && s.num.length > 0 && minCr(s.tok) >= 4.5 && minCr(s.num) >= 4.5, fmt(s));
  check('第39弾：スーパーでも みつけた ことば・「しきが できたね」の ひとことが 読める（4.5 いじょう）', s.kw.length > 0 && s.note.length > 0 && minCr(s.kw) >= 4.5 && minCr(s.note) >= 4.5, fmt(s));
  check('第39弾：ふだん・フィーバーの 色は いままで どおり（チップ こい 紺・みつけた ことば 赤・ひとこと むらさき）',
    /c5/.test(f.board) && !/tier/.test(n.board + f.board) && [n, f].every((r) => fgs(r.tok) === 'rgb(26, 20, 54)' && fgs(r.num) === 'rgb(26, 20, 54)' && fgs(r.kw) === 'rgb(232, 54, 12)' && fgs(r.note) === 'rgb(106, 31, 208)' && minCr(r.tok) >= 4.5),
    `ふだん ${fmt(n)}｜フィーバー ${fmt(f)}`);
  await pg.close();
}

// ---- 第44弾：けいさんクロス（まぜまぜ Z4〜Z10。docs/SANSU_ORIPA.md 44章）----
// テスト用に __oripaTest.cross(1) で かならず クロスを 出す（ふだんは 2わり）。Z7 で d が 〜30 まで ひろがる
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  await pg.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.lgate = { ...(v.lgate || {}), mix: 1 }; v.learn.units.mix = { ...(v.learn.units.mix || {}), dan: 7, ok: 30, clear: 1, tri: 1 }; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
  await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  await pg.evaluate(() => window.__oripaTest.cross(1));
  const peek = () => pg.evaluate(() => window.__oripaTest.peek());
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const ready = async () => { for (let i = 0; i < 200; i++) { if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); if (await pg.locator('#lq-up').count()) await pg.click('#lq-up', { force: true }); const q = await peek(); if (q && !q.busy && !q.spin && !(await pg.locator('#lq-ask, #lq-up').count())) return q; await pg.waitForTimeout(60); } return peek(); };
  const cells = () => pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-xcell]')].map((b) => [b.dataset.xcell, { t: b.textContent.trim(), c: b.className }])));
  const put = async (k, v) => { await pg.click(`[data-xcell=${k}]`); await pg.click('[data-del]'); for (const ch of String(v)) await pg.click(`[data-key="${ch}"]`); };
  const tapsOk = async () => { const r = await tapOverlaps(pg); const n = await navCheck(pg); return { pairs: r.pairs.map((x) => `${x.a}×${x.b}`), near: r.near.map((x) => `${x.a}×${x.b}`), nav: n.ok ? '' : n.why }; };
  await pg.click('.oripa-doors [data-go=learn]'); await pg.click('[data-unit=mix]');
  let q = await ready(); const x = q.cross || {};
  // ひょうじ：空きマス 4・黒マス 1・あたえる かず 4（A・C・D・E）・「こたえあわせ」ボタン（＝ ボタンの かわり）
  const g = await pg.evaluate(() => { const gr = document.querySelector('#lx-grid'); const n = [...document.querySelectorAll('#lx-grid .lx-n')].map((e) => +e.textContent); return gr && { x: gr.querySelectorAll('.lx-x').length, blk: gr.querySelectorAll('.lx-blk').length, n, eq: gr.querySelectorAll('.lx-eq').length, op: gr.querySelectorAll('.lx-op').length, chk: document.querySelectorAll('[data-xchk]').length, ent: document.querySelectorAll('[data-ent]').length, keys: document.querySelectorAll('.lq-side [data-key]').length, bot: Math.round(document.querySelector('[data-xchk]').getBoundingClientRect().bottom) <= innerHeight }; });
  const eqOk = (x.eqs || []).every(([l, o, r, e]) => (o === '+' ? l + r : l - r) === e);
  check('第44弾 クロス：まぜまぜ Z7 で けいさんクロスが 出る（4つの 式が なりたつ・d は 〜30・1もんと して かぞえる）', !!q.cross && q.dan === 7 && x.wide && eqOk && x.d <= 30 && [x.a, x.b, x.c].every((v) => v >= 1 && v <= 20), JSON.stringify(x));
  check('第44弾 クロス：空きマス 4・中央の 黒マス 1・あたえる かず 4（A C D E）・式の きごう 4・＝ 4。テンキーの「＝」は「こたえあわせ」に（スマホ たてで 画面の 中）',
    g && g.x === 4 && g.blk === 1 && g.n.slice().sort((a, b) => a - b).join() === [x.A, x.C, x.D, x.E].sort((a, b) => a - b).join() && g.op === 4 && g.eq === 4 && g.chk === 1 && g.ent === 0 && g.keys === 10 && g.bot, JSON.stringify(g));
  await pg.screenshot({ path: `${out}/oripa_44_cross.png` });
  // 入力：はじめは a を えらんで いる。2けたまで・けす で けせる・タップで えらびなおし
  const sel0 = q.cross.sel;
  for (const ch of '123') await pg.click(`[data-key="${ch}"]`);
  const i1 = (await peek()).cross.inp.a; await pg.click('[data-del]'); const i2 = (await peek()).cross.inp.a;
  await pg.click('[data-xcell=c]'); await pg.click('[data-key="7"]'); const q3 = await peek(), c3 = await cells();
  check('第44弾 クロス：空きマスを タップで えらぶ → テンキーで 入る（2けたまで）・「けす」で けせる',
    sel0 === 'a' && i1 === '12' && i2 === '' && q3.cross.sel === 'c' && q3.cross.inp.c === '7' && /sel/.test(c3.c.c) && c3.c.t === '7' && !/sel/.test(c3.a.c), JSON.stringify({ sel0, i1, i2, sel: q3.cross.sel, c: c3.c }));
  // あいて いる ますが あると はんてい しない
  const s0 = await st();
  await put('a', x.a); await put('c', x.c); await pg.click('[data-xchk]'); await pg.waitForTimeout(150);
  const q4 = await peek();
  check('第44弾 クロス：あいて いる ますが あると はんてい しない（その ますを えらぶ・まちがい あつかい に しない）', q4.miss === 0 && !Object.keys(q4.cross.fix).length && ['b', 'd'].includes(q4.cross.sel), JSON.stringify({ miss: q4.miss, sel: q4.cross.sel }));
  // 1つ まちがえて こたえあわせ：あって いる ますは こてい・まちがいは あかく・なおせる
  const wb = x.b === 20 ? 19 : x.b + 1;
  await put('b', wb); await put('d', x.d); await pg.click('[data-xchk]'); await pg.waitForTimeout(250);
  const q5 = await peek(), c5 = await cells(), s5 = await st();
  check('第44弾 クロス：1マス まちがえて「こたえあわせ」→ あって いる 3マスは こてい（みどり）・まちがいの マスは あかく 分かる・まちがいの マスを えらぶ。コインは まだ ふえない',
    q5.miss === 1 && !q5.done && q5.cross.fix.a && q5.cross.fix.c && q5.cross.fix.d && !q5.cross.fix.b && q5.cross.ng.b && q5.cross.sel === 'b' && /ok/.test(c5.a.c) && /ok/.test(c5.d.c) && /ng/.test(c5.b.c) && s5.pts === s0.pts && s5.learn.units.mix.ok === s0.learn.units.mix.ok,
    JSON.stringify({ fix: q5.cross.fix, ng: q5.cross.ng, b: c5.b }));
  await pg.click('[data-xcell=a]'); await pg.click('[data-key="9"]'); const q6 = await peek();
  check('第44弾 クロス：こてい した マスは えらべない・かわらない（えらんで いる まちがいの マス b に 入る）', q6.cross.sel === 'b' && q6.cross.inp.a === String(x.a) && q6.cross.inp.b === (String(wb).length < 2 ? `${wb}9` : String(wb)) && !q6.cross.ng.b, JSON.stringify(q6.cross.inp));
  // メモ（第29弾と おなじ）：ひらける・かける・まちがえても のこる
  const memo = () => pg.evaluate(() => window.__oripaTest.memo());
  const m0 = { btn: await pg.locator('.lq-side [data-memo]').count() };
  await pg.click('[data-memo]'); await pg.waitForTimeout(150);
  const mb = (await memo()).box; await pg.mouse.move(mb.x + 30, mb.y + 30); await pg.mouse.down(); for (let i = 1; i <= 12; i++) await pg.mouse.move(mb.x + 30 + i * 12, mb.y + 30 + (i % 3) * 8); await pg.mouse.up(); await pg.waitForTimeout(50);
  const m1 = await memo(); const tpm = await tapsOk();
  await pg.click('[data-xcell=b]'); await pg.click('[data-key="1"]'); const m2 = await memo();
  check('第44弾 クロス：メモ ボタンで メモ欄が ひらく・かける。マスに 入力しても メモは のこる', m0.btn === 1 && m1.open && m1.shown && m1.n === 1 && m1.ink > 50 && m2.shown && m2.n === 1, JSON.stringify({ m0, m1: [m1.open, m1.n, m1.ink], m2: [m2.shown, m2.n] }));
  check('第44弾 クロス：メモを ひらいても タップの かさなり なし・「もどる」は 左上に 1つ', !tpm.pairs.length && !tpm.near.length && !tpm.nav, JSON.stringify(tpm));
  await pg.click('[data-memox]'); await pg.waitForTimeout(80);
  const tp = await tapsOk();
  check('第44弾 クロス：スマホ たて：マス・テンキー・こたえあわせ の タップの かさなり なし', !tp.pairs.length && !tp.near.length && !tp.nav, JSON.stringify(tp));
  // なおして ぜんぶ せいかい → クリア（まぜまぜの 1もん：ok ＋1・コインは だんの コイン × ばいりつ）
  await put('b', x.b); await pg.click('[data-xchk]'); await pg.waitForTimeout(250);
  const q7 = await peek(), c7 = await cells(), s7 = await st(), gr7 = await pg.evaluate(() => document.querySelector('#lx-grid')?.className || '');
  const want = danCoin(7) * multOf(q7, 0);
  check('第44弾 クロス：まちがいを なおして 4マス ぜんぶ あうと クリア（ぜんぶ みどり）・まぜまぜ ok ＋1・コインは だんの コイン×ばいりつ（いちど まちがえたので れんぞくは 0）',
    q7.done && Object.keys(q7.cross.fix).length === 4 && Object.values(c7).every((c) => /ok/.test(c.c)) && /done/.test(gr7) && s7.learn.units.mix.ok === s0.learn.units.mix.ok + 1 && s7.pts - s0.pts === want && s7.learn.combo === 0,
    `コイン +${s7.pts - s0.pts}（めやす ${want}）・ok ${s0.learn.units.mix.ok}→${s7.learn.units.mix.ok}`);
  // 1かいで ぜんぶ せいかい → れんぞく ＋1・つぎの もんだいへ
  q = await ready(); const y = q.cross;
  for (const k of ['a', 'b', 'c', 'd']) await put(k, y[k]);
  await pg.click('[data-memo]'); await pg.waitForTimeout(100); { const b = (await memo()).box; await pg.mouse.move(b.x + 30, b.y + 30); await pg.mouse.down(); await pg.mouse.move(b.x + 150, b.y + 60); await pg.mouse.up(); } await pg.click('[data-memox]'); await pg.waitForTimeout(80);
  const s8 = await st(); await pg.click('[data-xchk]'); await pg.waitForTimeout(250);
  const q9 = await peek(), s9 = await st();
  check('第44弾 クロス：1かいで 4マス ぜんぶ せいかい → クリア・れんぞく ＋1・コイン ＋ だんの コイン×ばいりつ', !!y && q9.done && q9.miss === 0 && s9.learn.combo === 1 && s9.pts - s8.pts === danCoin(7) * multOf(q9, 1) && s9.learn.units.mix.ok === s8.learn.units.mix.ok + 1, `コイン +${s9.pts - s8.pts}`);
  q = await ready(); const m10 = await memo();
  check('第44弾 クロス：つぎの もんだいでは マスも メモも まっさら', !!q.cross && Object.values(q.cross.inp).every((v) => v === '') && !Object.keys(q.cross.fix).length && q.cross.sel === 'a' && q.qSeen === q9.qSeen + 1 && m10.n === 0 && m10.ink === 0, JSON.stringify({ inp: q.cross?.inp, qs: [q9.qSeen, q.qSeen], memo: [m10.n, m10.ink] }));
  // iPad よこ：はみださない・タップの かさなり なし
  await pg.setViewportSize({ width: 1180, height: 820 }); await pg.waitForTimeout(200);
  const tpi = await tapsOk(), ov = await pg.evaluate(() => { const b = document.querySelector('.lq-board').getBoundingClientRect(), gr = document.querySelector('#lx-grid').getBoundingClientRect(); return gr.left >= b.left && gr.right <= b.right && gr.bottom <= b.bottom && document.scrollingElement.scrollHeight <= innerHeight + 1; });
  await pg.screenshot({ path: `${out}/oripa_44_cross_ipad.png` });
  check('第44弾 クロス：iPad よこ：盤面が わくの 中・スクロール なし・タップの かさなり なし', ov && !tpi.pairs.length && !tpi.near.length && !tpi.nav, JSON.stringify({ ov, tpi }));
  await pg.evaluate(() => window.__oripaTest.cross(null));
  await pg.close();
}

// ---- 第45弾：とけない もんだい（tokenai）と ② の「わからない」ボタン（B10。docs/SANSU_ORIPA.md 45章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  await pg.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.learn.units.word = { ...(v.learn.units.word || {}), dan: 10, ok: 30, clear: 1 }; v.tree = { ...(v.tree || {}), cap: 9 }; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
  await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const peek = () => pg.evaluate(() => window.__oripaTest.peek());
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const ready = async () => { for (let i = 0; i < 200; i++) { if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); if (await pg.locator('#lq-up').count()) await pg.click('#lq-up', { force: true }); const q = await peek(); if (q && !q.busy && !(await pg.locator('#lq-ask, #lq-up').count())) return q; await pg.waitForTimeout(60); } return peek(); };
  const tapsOk = async () => { const r = await tapOverlaps(pg); const n = await navCheck(pg); return { pairs: r.pairs.map((x) => `${x.a}×${x.b}`), near: r.near.map((x) => `${x.a}×${x.b}`), nav: n.ok ? '' : n.why }; };
  // もんだいを えらびなおして ほしい かたちが 出るまで（メニュー → ぶんしょうもんだい）
  const find = async (want) => { let q; for (let i = 0; i < 80; i++) { q = await ready(); if (q.step === 0 && want(q)) return q; await pg.click('[data-menu]'); await pg.click('[data-unit=word]'); } return null; };
  await pg.click('.oripa-doors [data-go=learn]'); await pg.click('[data-unit=word]');
  let q = await find((x) => x.none);
  check('第45弾 tokenai：B10 で とけない もんだいが 出る（こたえ なし・わけ つき）', !!q && q.dan === 10 && q.type === 'tokenai' && q.ans === null && !!q.why && q.sol.terms.length === 0, q ? q.text : 'でない');
  if (q) {
    // ① は いつもどおり：だいじな ことばを おす
    const s0 = await st();
    const ng0 = q.numToks.length ? q.numToks[0][0] : -1;
    await pg.click(`[data-tok="${q.kw[0]}"]`); await pg.waitForTimeout(150);
    const q1 = await peek();
    const b1 = await pg.evaluate(() => ({ unk: document.querySelectorAll('.lq-side [data-unk]').length, slots: document.querySelectorAll('#lq-build .lq-bslot').length, ok: document.querySelector('[data-bok]')?.disabled, bot: Math.round(document.querySelector('[data-unk]').getBoundingClientRect().bottom) <= innerHeight, t: document.querySelector('[data-unk]').textContent.trim() }));
    check('第45弾 tokenai：① は いつもどおり（だいじな ことばで ② へ）。② に「わからない」ボタン（スマホ たてで 画面の 中）・ますは ふつうと おなじ 3つ', q1.step === 1 && b1.unk === 1 && b1.t === 'わからない' && b1.slots === 3 && b1.ok === true && b1.bot, JSON.stringify(b1));
    const tp = await tapsOk();
    check('第45弾 tokenai：② の 画面（たす・ひく・やりなおす・わからない・できた！）の タップの かさなり なし', !tp.pairs.length && !tp.near.length && !tp.nav, JSON.stringify(tp));
    // かずを 1つ 入れても 式が できない（たりない）
    if (ng0 >= 0) { await pg.click(`[data-tok="${ng0}"]`); await pg.click('[data-bop="-"]'); }
    const dis = await pg.evaluate(() => document.querySelector('[data-bok]')?.disabled);
    const n2 = q.numToks.length >= 2;
    if (n2) { await pg.click(`[data-tok="${q.numToks[1][0]}"]`); await pg.click('[data-bok]'); await pg.waitForTimeout(250); }
    const q2 = await peek();
    check('第45弾 tokenai：文の かずで 式を つくっても すすまない（かずが 1つ なら「できた！」が おせない・2つ なら まちがい）', n2 ? q2.step === 1 && q2.bad === 1 : dis === true && q2.step === 1 && q2.bad === 0, `nums ${q.numToks.length}・bad ${q2.bad}`);
    // 「わからない」→ せいかい（③ けいさん なし）
    const s1 = await st();
    await pg.click('[data-unk]'); await pg.waitForTimeout(250);
    const q3 = await peek(), s3 = await st();
    const note = await pg.evaluate(() => document.getElementById('lq-unk')?.innerText.replace(/\s+/g, ' ') || '');
    const want = danCoin(10) * multOf(q3, q2.bad ? 0 : q3.combo);
    await pg.screenshot({ path: `${out}/oripa_45_tokenai.png` });
    check('第45弾 tokenai：「わからない」で せいかい（③ けいさん なしで クリア・わけを 出す・ぶんしょうもんだい ok ＋1・コインは だんの コイン×ばいりつ）',
      q3.busy && q3.okSeen === q1.okSeen + 1 && q3.step === 2 && note.includes(q.why) && /わからない/.test(note) && s3.learn.units.word.ok === s0.learn.units.word.ok + 1 && s3.pts - s1.pts === want && s1.pts - s0.pts === 10,
      `${note}｜コイン ① +${s1.pts - s0.pts}・わからない +${s3.pts - s1.pts}（めやす ${want}）`);
    check('第45弾 tokenai：まちがえて いなければ れんぞく ＋1（まちがえたら 0）', s3.learn.combo === (q2.bad ? 0 : q.combo + 1), `combo ${q.combo}→${s3.learn.combo}`);
  }
  // ふつうの もんだいで「わからない」→ まちがい（コイン なし・れんぞくが きれる・ヒント）。その あと 式を つくれば すすめる
  await pg.waitForTimeout(2300);
  q = await find((x) => !x.none);
  if (q) {
    await pg.click(`[data-tok="${q.kw[0]}"]`); await pg.waitForTimeout(150);
    await pg.evaluate(() => window.__oripaTest.poke({ combo: 3 }));
    const s0 = await st();
    await pg.click('[data-unk]'); await pg.waitForTimeout(200);
    const q1 = await peek(), s1 = await st();
    await pg.click('[data-unk]'); await pg.waitForTimeout(200);
    const q2 = await peek(), hint = await pg.evaluate(() => document.getElementById('lq-hint')?.innerText || '');
    check('第45弾：ふつうの もんだいで「わからない」は まちがい（② の まま・コイン なし・れんぞく 0）。2かいで「つかう かずは …」の ヒント',
      q1.step === 1 && !q1.done && q1.bad === 1 && q1.combo === 0 && s1.pts === s0.pts && q2.bad === 2 && /つかう かずは/.test(hint), `bad ${q1.bad}/${q2.bad}・combo ${q1.combo}・${hint.slice(0, 30)}`);
    const used = new Set();
    for (let j = 0; j < q.sol.terms.length; j++) { const ti = q.numToks.find(([i, n]) => n === q.sol.terms[j] && !used.has(i))[0]; used.add(ti); await pg.click(`[data-tok="${ti}"]`); if (j < q.sol.ops.length) await pg.click(`[data-bop="${q.sol.ops[j]}"]`); }
    await pg.click('[data-bok]'); await pg.waitForTimeout(200);
    const q3 = await peek();
    for (const d of String(q.ans)) await pg.click(`[data-key="${d}"]`); await pg.click('[data-ent]'); await pg.waitForTimeout(250);
    const q4 = await peek(), s4 = await st();
    check('第45弾：「わからない」を まちがえても、ただしい 式で ③ へ すすみ クリア できる（れんぞくは 0 の まま）', q3.step === 2 && q4.okSeen === q3.okSeen + 1 && s4.learn.units.word.ok === s1.learn.units.word.ok + 1 && s4.learn.combo === 0, `step ${q3.step}・okSeen ${q3.okSeen}→${q4.okSeen}`);
  } else check('第45弾：B10 の ふつうの もんだいが 出る', false);
  // iPad よこ：② の ボタンが 1画面・タップの かさなり なし
  await pg.waitForTimeout(1500); await pg.setViewportSize({ width: 1180, height: 820 });
  q = await find(() => true);
  await pg.click(`[data-tok="${q.kw[0]}"]`); await pg.waitForTimeout(150);
  const tpi = await tapsOk(), fit = await pg.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.querySelector('[data-unk]').getBoundingClientRect().bottom <= innerHeight);
  check('第45弾：iPad よこ：② の「わからない」も 1画面・タップの かさなり なし', fit && !tpi.pairs.length && !tpi.near.length && !tpi.nav, JSON.stringify({ fit, tpi }));
  await pg.close();
}

// ---- 第46弾：かきかえの くみたて（部品タイルを えらんで 漢字を くみたてる。docs/SANSU_ORIPA.md 46章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const { KK_STROKES } = await import(pathToFileURL(join(ROOT, 'js/data/kakikae.js')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const kq = () => pg.evaluate(() => window.__oripaTest.kaki());
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const tapsOk = async () => { const r = await tapOverlaps(pg); const n = await navCheck(pg); return { pairs: r.pairs.map((x) => `${x.a}×${x.b}`), near: r.near.map((x) => `${x.a}×${x.b}`), nav: n.ok ? '' : n.why }; };
  await pg.click('.oripa-doors [data-go=learn]'); await pg.click('[data-kaki]'); await pg.locator('main.kk').waitFor();
  // わりあい：ほんとうの きまり（kk-kumi＝auto）で 220もん。くみたては 漢字の もんだいの やく 3わり・カタカナには 出ない
  await pg.evaluate(() => window.__oripaTest.kumi(null));
  const seen = [];
  for (let i = 0; i < 220; i++) { await pg.click('[data-next]').catch(() => {}); const q = await kq(); seen.push({ form: q.form, kumi: q.kumi, c: q.cells, g2: q.g2 }); await pg.click('[data-skip]'); }
  const kan = seen.filter((x) => x.form === 'kanji'), ku = kan.filter((x) => x.kumi), r = ku.length / kan.length;
  check('第46弾 くみたて：漢字の もんだいの やく 3わりが くみたて（カタカナは いつも 手書き）・くみたては 部品に 分けられる 字だけ', r > 0.15 && r < 0.45 && !seen.some((x) => x.form === 'kata' && x.kumi) && !seen.some((x) => x.g2) && ku.every((x) => '右音下花貝気九休玉空犬見校四字七出上森正青千早草足村男中町天百文名林六'.includes(x.c)), `漢字 ${kan.length}もん中 くみたて ${ku.length}（${(r * 100).toFixed(0)}%）`);
  // ここからは かならず くみたて（kk-kumi＝1）・カタカナは とばす
  await pg.evaluate(() => window.__oripaTest.kumi(1));
  const noAsk = async () => { if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); }; // 第47弾：5れんぞくの さそいは「はいらない」
  const kumiQ = async () => { for (let i = 0; i < 30; i++) { await pg.click('[data-next]').catch(() => {}); await noAsk(); const q = await kq(); if (q.kumi && !q.done) return q; await pg.click('[data-skip]'); } return null; };
  await pg.click('[data-next]').catch(() => {});
  let q = await kumiQ();
  const need = q.tiles.filter((t) => t.ok), dec = q.tiles.filter((t) => !t.ok);
  const v0 = await pg.evaluate(() => ({ slots: document.querySelectorAll('#kk-kslots .kk-kslot').length, tiles: document.querySelectorAll('#kk-ktiles .kk-ktile').length, parts: document.querySelectorAll('#kk-frame .kk-kp').length, done: document.querySelector('[data-done]').disabled, pads: document.querySelectorAll('canvas.kk-pad').length, prompt: document.getElementById('kk-prompt')?.innerText || '', sub: document.querySelector('.kk-sub')?.innerText || '' }));
  check('第46弾 くみたて：ことばと よみを 出し、した に 部品タイル（正しい 部品 2〜3 ＋ おとり 1〜2）。うえの わくは からっぽ・わくの 数 ＝ 正しい 部品の 数・「できた！」は まだ おせない・手書きの マスは ない',
    need.length >= 2 && need.length <= 3 && dec.length >= 1 && dec.length <= 2 && v0.slots === need.length && v0.tiles === q.tiles.length && v0.parts === 0 && v0.done === true && v0.pads === 0 && /「.+」/.test(v0.prompt) && /くみたて/.test(v0.sub), JSON.stringify({ c: q.cells, tiles: q.tiles.map((t) => `${t.el}${t.ok ? '' : '×'}`), v0 }));
  await pg.screenshot({ path: `${out}/oripa_46_kumi.png` });
  const tp = await tapsOk();
  check('第46弾 くみたて：スマホ たて：タイル・わく・「できた！」の タップの かさなり なし', !tp.pairs.length && !tp.near.length && !tp.nav, JSON.stringify(tp));
  // タップした じゅんに わくへ くみあがる
  const s0 = await st();
  await pg.click(`[data-ktile="${need[0].id}"]`);
  const q1 = await kq(), f1 = await pg.evaluate(() => ({ parts: document.querySelectorAll('#kk-frame .kk-kp').length, on: document.querySelectorAll('#kk-kslots .kk-kslot.on').length, used: document.querySelectorAll('#kk-ktiles .kk-ktile.used').length }));
  check('第46弾 くみたて：タイルを おすと うえの わくに くみあがる（1つめの わく・わくの 中に その 部品）', q1.slots.join() === String(need[0].id) && f1.parts === 1 && f1.on === 1 && f1.used === 1, JSON.stringify(f1));
  // おとりを えらぶと その場で ×（ミスは まだ かぞえない）→ もう いちど おすと はずれて えらびなおせる
  await pg.click(`[data-ktile="${dec[0].id}"]`);
  const q2 = await kq(), f2 = await pg.evaluate(() => ({ x: document.querySelectorAll('.kk-x').length, ngT: document.querySelectorAll('#kk-ktiles .kk-ktile.ng').length, ngS: document.querySelectorAll('#kk-kslots .kk-kslot.ng').length, ngP: document.querySelectorAll('#kk-frame .kk-kp.ng').length })), s2 = await st();
  check('第46弾 くみたて：ちがう 部品を えらぶと その場で ×（タイル・わく とも）。ミスは まだ かぞえない（れんぞく・コイン・ごうかく そのまま）', q2.slots.length === 2 && f2.x >= 2 && f2.ngT === 1 && f2.ngS === 1 && f2.ngP === 1 && !q2.done && s2.learn.combo === s0.learn.combo && s2.pts === s0.pts && s2.learn.kaki.ok === s0.learn.kaki.ok, JSON.stringify(f2));
  await pg.click(`[data-ktile="${dec[0].id}"]`);
  const q3 = await kq(), f3 = await pg.evaluate(() => document.querySelectorAll('.kk-x').length);
  check('第46弾 くみたて：× の 部品を もう いちど おすと はずれて えらびなおせる', q3.slots.join() === String(need[0].id) && f3 === 0 && !q3.done);
  // わくの 部品を おしても はずせる → もどして のこりを えらぶ → 「できた！」で せいかい（本物の 字形）
  await pg.click('[data-kslot="0"]'); const q4 = await kq();
  for (const t of need) await pg.click(`[data-ktile="${t.id}"]`);
  const en = await pg.evaluate(() => !document.querySelector('[data-done]').disabled);
  await pg.click('[data-done]'); await pg.waitForTimeout(300);
  const q5 = await kq(), s5 = await st(), f5 = await pg.evaluate(() => { const p = document.querySelector('#kk-frame .kk-kf'); return { ok: !!p && p.classList.contains('ok'), n: p ? (p.getAttribute('d').match(/M/g) || []).length : 0, fb: document.getElementById('kk-fb')?.innerText.replace(/\s+/g, ' ') || '', tiles: document.querySelectorAll('.kk-ktile').length }; });
  check('第46弾 くみたて：わくの 部品を おしても はずせる。正しい 部品を ぜんぶ えらぶと「できた！」が おせて せいかい（わくは 本物の 字形・タイルは しまう）', q4.slots.length === 0 && en && q5.done && q5.result === 'pass' && f5.ok && f5.n === KK_STROKES[q.cells].split(',').length && /できた/.test(f5.fb) && f5.tiles === 0, JSON.stringify(f5));
  check('第46弾 くみたて：せいかいの コインは かきかえと おなじ（20 × ばいりつ）・ごうかくの 数（kaki.ok）に たす・れんぞく ＋1', s5.pts - s0.pts === 20 && s5.learn.kaki.ok === s0.learn.kaki.ok + 1 && s5.learn.combo === s0.learn.combo + 1 && Object.keys(s5.learn.kaki).sort().join() === 'clear,ok', `コイン +${s5.pts - s0.pts}・ok ${s0.learn.kaki.ok}→${s5.learn.kaki.ok}・${Object.keys(s5.learn.kaki)}`);
  // まちがい：おとりを 入れた まま「できた！」→ ふごうかく（ここで ミス）・こたえを 見せる
  q = await kumiQ();
  const n2 = q.tiles.filter((t) => t.ok), d2 = q.tiles.find((t) => !t.ok), s6 = await st();
  for (const t of [...n2.slice(1), d2]) await pg.click(`[data-ktile="${t.id}"]`);
  await pg.click('[data-done]'); await pg.waitForTimeout(300);
  const q7 = await kq(), s7 = await st(), f7 = await pg.evaluate(() => ({ ans: !!document.querySelector('#kk-frame .kk-kf.ans'), fb: document.getElementById('kk-fb')?.innerText.replace(/\s+/g, ' ') || '' }));
  await pg.screenshot({ path: `${out}/oripa_46_kumi_ng.png` });
  check('第46弾 くみたて：おとりが 入った まま「できた！」→ まちがい（ここで ミス：れんぞく 0・コイン なし・ごうかく そのまま）。わくに こたえの 字形・こたえの 部品の なまえ', q7.done && q7.result === 'fail' && s7.learn.combo === 0 && s7.pts === s6.pts && s7.learn.kaki.ok === s6.learn.kaki.ok && f7.ans && f7.fb.includes(`こたえ：${q.cells}`) && n2.every((t) => f7.fb.includes(t.el)), f7.fb);
  // フィーバーの ばいりつ：5れんぞく めで ×2（もんだいは かわらない）
  // カタカナは 手本で かいて ごうかく（とばすと れんぞくが 0 に なる）。4れんぞくの つぎが くみたて に なるまで やりなおす
  const solveAny = async () => { const x = await kq(); if (x.kumi) { for (const t of x.tiles.filter((y) => y.ok)) await pg.click(`[data-ktile="${t.id}"]`); } else await pg.evaluate(() => { const T = window.__oripaTest, z = T.kaki(); [...z.cells].forEach((c, i) => T.kakiWrite(i, T.kakiModel(c))); }); await pg.click('[data-done]'); await pg.waitForTimeout(250); await pg.click('[data-next]').catch(() => {}); await noAsk(); };
  for (let i = 0; i < 80; i++) { const x = await kq(); if (x.done) { await pg.click('[data-next]').catch(() => {}); await noAsk(); continue; } if (x.combo === 4 && x.kumi) break; if (x.combo >= 4) { await pg.click('[data-skip]'); await pg.click('[data-next]').catch(() => {}); continue; } await solveAny(); }
  q = await kq(); const s8 = await st();
  for (const t of q.tiles.filter((x) => x.ok)) await pg.click(`[data-ktile="${t.id}"]`);
  await pg.click('[data-done]'); await pg.waitForTimeout(300); const s9 = await st(), sk = await pg.evaluate(() => document.querySelectorAll('#lq-ask').length);
  check('第46弾 くみたて：フィーバーは ばいりつ だけ（5れんぞくで 20×2＝40）・こたえあわせの 画面では スーパーフィーバーの さそいは まだ 出ない（「つぎへ」で きく：第47弾）', s9.pts - s8.pts === 40 && s9.learn.combo === 5 && sk === 0, `+${s9.pts - s8.pts}・combo ${s9.learn.combo}`);
  // iPad よこ：1画面・タップの かさなり なし
  await pg.setViewportSize({ width: 1180, height: 820 }); q = await kumiQ(); await pg.waitForTimeout(200);
  const tpi = await tapsOk(), fit = await pg.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && [...document.querySelectorAll('.kk-ktile, [data-done], #kk-frame')].every((e) => e.getBoundingClientRect().bottom <= innerHeight));
  await pg.screenshot({ path: `${out}/oripa_46_kumi_ipad.png` });
  check('第46弾 くみたて：iPad よこ：わく・タイル・「できた！」が 1画面・タップの かさなり なし', fit && !tpi.pairs.length && !tpi.near.length && !tpi.nav, JSON.stringify({ fit, tpi }));
  await pg.close();
}

// ---- 第47弾：かきかえの スーパーフィーバー（5れんぞくで さそい → 2年漢字の 手書き・くみたて → おわると 1年。docs/SANSU_ORIPA.md 47章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const { KK2_KANJI } = await import(pathToFileURL(join(ROOT, 'js/data/kakikae2.js')).href);
  const { KK_KANJI } = await import(pathToFileURL(join(ROOT, 'js/data/kakikae.js')).href);
  const { KM_PARTS2 } = await import(pathToFileURL(join(ROOT, 'js/data/kumitate.js')).href);
  const G1 = KK_KANJI.map((k) => k[0]).join(''), G2 = KK2_KANJI.map((k) => k[0]).join('');
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const kq = () => pg.evaluate(() => window.__oripaTest.kaki());
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  await pg.click('.oripa-doors [data-go=learn]'); await pg.click('[data-kaki]'); await pg.locator('main.kk').waitFor();
  await pg.evaluate(() => window.__oripaTest.kumi('auto')); // ほんとうの きまり（漢字の 3わりが くみたて）
  const log = [];
  // いまの もんだいを とく（手書きは お手本・くみたては 正しい 部品）→ こたえあわせ。「つぎへ」は べつ
  const solve = async () => { const q = await kq(); if (q.kumi) { for (const t of q.tiles.filter((x) => x.ok)) await pg.click(`[data-ktile="${t.id}"]`); } else await pg.evaluate(() => { const T = window.__oripaTest, z = T.kaki(); [...z.cells].forEach((c, i) => T.kakiWrite(i, T.kakiModel(c))); }); const p0 = (await st()).pts; await pg.click('[data-done]'); await pg.waitForTimeout(200); const r = await kq(); log.push({ ...q, res: r.result, combo: r.combo, d: (await st()).pts - p0 }); return r; };
  const nxt = async (ans) => { await pg.click('[data-next]'); const a = await pg.locator('#lq-ask').count(); if (a) { if (ans == null) return 'ask'; await pg.click(`#lq-ask [data-v="${ans}"]`); if (ans) await pg.locator('main.kk.hell').waitFor({ timeout: 5000 }); await pg.waitForTimeout(ans ? 300 : 100); } /* はいる：あんてん → ひかり（やく 1.8びょう）の あと ほのおの 画面 */ return a ? 'asked' : ''; };
  // ① ふつう → 5れんぞく：その あいだの 漢字は 1年 だけ。5れんぞくの「つぎへ」で さそい
  for (let i = 0; i < 5; i++) { await solve(); if (i < 4) await nxt(0); }
  const pre = log.slice(), ask1 = await nxt(null), askTxt = (await pg.locator('#lq-ask').innerText()).replace(/\s+/g, ' ');
  check('第47弾 かきかえ：ふつうの とき（1〜5れんぞく）の 漢字は 1年 だけ・5れんぞくの「つぎへ」で スーパーフィーバーの さそい（2ねんせいの かんじ）', ask1 === 'ask' && pre.every((x) => x.res === 'pass' && !x.g2 && (x.form === 'kata' || G1.includes(x.cells))) && /2ねんせいの かんじ/.test(askTxt), JSON.stringify({ ask1, askTxt, pre: pre.map((x) => [x.form, x.cells, x.g2]) }));
  // ② 「はいらない」→ ふつうの フィーバーの まま：2年は 出ない
  await pg.click('#lq-ask [data-v="0"]'); await pg.waitForTimeout(100);
  const fv = []; for (let i = 0; i < 12; i++) { const q = await kq(); fv.push({ ...q, cls: await pg.evaluate(() => document.querySelector('main.kk').className) }); await solve(); await nxt(0); }
  check('第47弾 かきかえ：「はいらない」→ ふつうの フィーバー（ばいりつ だけ）の まま。漢字は 1年 だけ・スーパーの しるしは 出ない・もう きかない', fv.every((x) => !x.g2 && !x.hell && !/hell/.test(x.cls) && (x.form === 'kata' || G1.includes(x.cells))) && fv.filter((x) => x.form === 'kanji').length >= 3 && log.slice(5).every((x) => x.d === 20 * (x.combo >= 10 ? 3 : 2)), JSON.stringify(fv.map((x) => [x.form, x.cells, x.combo])));
  // ③ まちがい（わからない）で れんぞく 0 → また 5れんぞく →「はいる」
  await pg.click('[data-skip]'); await pg.click('[data-next]');
  for (let i = 0; i < 5; i++) { await solve(); if (i < 4) await nxt(0); }
  const gp0 = (await st()).gp; await nxt(1);
  const q0 = await kq(), s0 = await st(), h0 = await pg.evaluate(() => ({ hell: document.querySelector('main.kk').classList.contains('hell'), h2: document.querySelector('.lq-top h2').innerText, un: document.querySelectorAll('[data-unhell]').length }));
  check('第47弾 かきかえ：「はいる」で スーパーフィーバー（ほのおの 画面・「スーパーフィーバー！」・ふつうに もどる ボタン）。はじめての スーパーフィーバーで せいちょうポイント ＋2（けいさんと おなじ）', q0.hell && h0.hell && /スーパーフィーバー/.test(h0.h2) && h0.un === 1 && s0.gp === gp0 + 2 && s0.learn.sf === 1, JSON.stringify({ h0, gp: [gp0, s0.gp] }));
  // ④ スーパーフィーバー中：漢字は 2年（手書き・くみたて の りょうほう）。カタカナは いつもどおり
  const sf = []; let shotW = false, shotK = false, hy = null;
  for (let i = 0; i < 40 && !(sf.filter((x) => x.form === 'kanji' && !x.kumi).length >= 3 && sf.some((x) => x.kumi) && sf.some((x) => x.form === 'kata')); i++) {
    const q = await kq(); sf.push(q);
    if (q.form === 'kanji' && !q.kumi && !shotW) { shotW = true; await pg.screenshot({ path: `${out}/oripa_47_sf_kaki.png` }); await pg.click('[data-hyo]'); await pg.waitForTimeout(250); hy = await pg.evaluate(() => ({ t: document.querySelector('.kk-sheet')?.innerText.slice(0, 40) || '', n: document.querySelectorAll('#kk-hykanji span').length })); await pg.screenshot({ path: `${out}/oripa_47_sf_hyo.png` }); await pg.click('.kk-sheet .btn.primary, .sheet .btn.primary'); await pg.waitForTimeout(200); }
    if (q.kumi && !shotK) { shotK = true; await pg.screenshot({ path: `${out}/oripa_47_sf_kumi.png` }); }
    await solve(); await nxt(0);
  }
  const sfK = sf.filter((x) => x.form === 'kanji'), sfL = log.slice(-sf.length);
  check('第47弾 かきかえ：スーパーフィーバー中の 漢字は ぜんぶ 2年（手書きも くみたても 出る）・カタカナは いつもどおり', sfK.length >= 4 && sfK.every((x) => x.g2 && G2.includes(x.cells)) && sfK.some((x) => !x.kumi) && sfK.some((x) => x.kumi) && sf.filter((x) => x.form === 'kata').every((x) => !x.g2 && /^[ァ-ヶー]+$/.test(x.cells)), JSON.stringify(sf.map((x) => [x.form, x.cells, x.kumi])));
  check('第47弾 かきかえ：2年の くみたては 2年の 部品で 分けられる 字だけ・おとりも 2年の 字の 部品', sfK.filter((x) => x.kumi).every((x) => KM_PARTS2[x.cells] && x.tiles.every((t) => G2.includes(t.c)) && x.tiles.filter((t) => t.ok).length === KM_PARTS2[x.cells].length));
  check('第47弾 かきかえ：2年の 手書きも くみたても お手本どおりで ごうかく・コインは かきかえと おなじ（20 × フィーバーの ばいりつ。4ばい などは ない）', sfL.every((x) => x.res === 'pass' && x.d === 20 * (x.combo >= 10 ? 3 : 2)), JSON.stringify(sfL.map((x) => [x.cells, x.combo, x.d])));
  check('第47弾 かきかえ：スーパーフィーバー中の「ひょう」は 2年の 漢字 160字', !!hy && hy.n === 160 && /2ねんせい/.test(hy.t), JSON.stringify(hy));
  const sx = await st();
  check('第47弾 かきかえ：2年の ごうかくも かきかえの 合格数（kaki.ok）に たす・内訳は ふやさない', Object.keys(sx.learn.kaki).sort().join() === 'clear,ok' && sx.learn.kaki.ok === log.filter((x) => x.res === 'pass').length, `${Object.keys(sx.learn.kaki)}・ok ${sx.learn.kaki.ok}`);
  const tp = await tapOverlaps(pg), nv = await navCheck(pg);
  check('第47弾 かきかえ：スーパーフィーバー中 スマホ たて：タップの かさなり なし', !tp.pairs.length && !tp.near.length && nv.ok, JSON.stringify({ tp: tp.pairs.concat(tp.near).map((x) => `${x.a}×${x.b}`), nv: nv.why }));
  // ⑤ まちがえると おわり → つぎから 1年
  await pg.evaluate(() => window.__oripaTest.kumi(0));
  for (let i = 0; i < 12; i++) { const q = await kq(); if (q.form === 'kanji' && !q.kumi) break; await solve(); await nxt(0); } // kumi(0) は つぎの もんだいから。いまの もんだいが くみたて なら とばす（手書きで まちがえる ため）
  const qa = await kq(); await pg.evaluate(() => { const T = window.__oripaTest; T.kakiWrite(0, [[[10, 10], [90, 90]]]); }); await pg.click('[data-done]'); await pg.waitForTimeout(200);
  const qb = await kq(), hb = await pg.evaluate(() => document.querySelector('main.kk').classList.contains('hell'));
  await pg.click('[data-next]'); const after = [];
  for (let i = 0; i < 16; i++) { const q = await kq(); after.push(q); await pg.click('[data-skip]'); await pg.click('[data-next]'); }
  check('第47弾 かきかえ：スーパーフィーバー中に まちがえると おわり（ほのお なし）→ つぎからは 1年の 漢字に もどる', qa.g2 && qb.result === 'fail' && !qb.hell && !hb && after.every((x) => !x.g2 && !x.hell && (x.form === 'kata' || G1.includes(x.cells))) && after.some((x) => x.form === 'kanji'), JSON.stringify({ qa: qa.cells, after: after.map((x) => x.cells) }));
  // ⑥「ふつうに もどる」でも おわる（その フィーバーの あいだは もう きかない）
  await pg.evaluate(() => window.__oripaTest.kumi('auto'));
  for (let i = 0; i < 5; i++) { await solve(); if (i < 4) await nxt(0); }
  await nxt(1); const qc = await kq(); await pg.click('[data-unhell]'); await pg.waitForTimeout(100);
  const qd = await kq(); await solve(); const re = await nxt(null);
  check('第47弾 かきかえ：「ふつうに もどる」で スーパーフィーバーを やめると 1年に もどる・その フィーバーの あいだは もう きかない', qc.hell && !qd.hell && !qd.g2 && re === '' && !(await kq()).g2, JSON.stringify({ qc: [qc.cells, qc.hell], qd: [qd.cells, qd.hell], re }));
  // ⑦ iPad よこ（スーパーフィーバー中の くみたて）
  await pg.setViewportSize({ width: 1180, height: 820 });
  await pg.click('[data-skip]'); await pg.click('[data-next]'); await pg.evaluate(() => window.__oripaTest.kumi(1));
  for (let i = 0; i < 5; i++) { await solve(); if (i < 4) await nxt(0); }
  await nxt(1); for (let i = 0; i < 6 && !(await kq()).kumi; i++) { await solve(); await nxt(0); }
  const qi = await kq(), fit = await pg.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && [...document.querySelectorAll('.kk-ktile, [data-done], #kk-frame')].every((e) => e.getBoundingClientRect().bottom <= innerHeight));
  const tpi = await tapOverlaps(pg); await pg.screenshot({ path: `${out}/oripa_47_sf_ipad.png` });
  check('第47弾 かきかえ：iPad よこ：スーパーフィーバーの くみたて（2年）も 1画面・タップの かさなり なし', qi.kumi && qi.g2 && fit && !tpi.pairs.length && !tpi.near.length, JSON.stringify({ c: qi.cells, fit, tpi: tpi.pairs.concat(tpi.near).map((x) => `${x.a}×${x.b}`) }));
  await pg.evaluate(() => window.__oripaTest.kumi(null));
  await pg.close();
}
// ---- 第48弾：かきかえの かんじテスト（たんげんえらび → 7もん → けっか → ふくしゅう。docs/SANSU_ORIPA.md 48章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const { KT_UNITS } = await import(pathToFileURL(join(ROOT, 'js/data/kanjitest.js')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const kt = () => pg.evaluate(() => window.__oripaTest.ktest());
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const txt = (sel) => pg.evaluate((s) => document.querySelector(s)?.innerText.replace(/\s+/g, ' ') || '', sel);
  await pg.click('.oripa-doors [data-go=learn]');
  const ent = await pg.evaluate(() => { const b = document.querySelector('[data-ktest]'), k = document.querySelector('[data-kaki]'); return { same: !!b && b.parentElement === k?.parentElement, t: b?.innerText.replace(/\s+/g, ' ') || '', k: k?.innerText.replace(/\s+/g, ' ') || '' }; });
  check('第48弾 かんじテスト：かきかえの 入口に「れんしゅう」と ならべて「かんじテスト」の 入口（おなじ 行）', ent.same && /かんじテスト/.test(ent.t) && /0\/9/.test(ent.t) && /れんしゅう/.test(ent.k), JSON.stringify(ent));
  await pg.click('[data-ktest]'); await pg.locator('#kt-units').waitFor();
  const menu = await pg.evaluate(() => [...document.querySelectorAll('[data-ktunit]')].map((b) => [b.dataset.ktunit, b.innerText.replace(/\s+/g, ' ')]));
  check('第48弾 かんじテスト：たんげんえらびに 9たんげん（なまえと ベストスコア。まだ やって いない ものは「まだ」）', menu.length === 9 && menu.map((x) => x[0]).join() === KT_UNITS.map((u) => u.id).join() && menu.every(([id, t]) => t.includes(KT_UNITS.find((u) => u.id === +id).name) && /まだ/.test(t)), JSON.stringify(menu));
  await pg.screenshot({ path: `${out}/oripa_48_units.png` });
  // こたえる：mode ＝ マスごとに 'ok'（お手本）／'ng'（ななめ 1本）。skip ＝「わからない」
  const answer = async (modes) => { await pg.evaluate((m) => { const T = window.__oripaTest, q = T.ktest().q; [...q.cells].forEach((c, i) => T.kakiWrite(i, m[i] === 'ok' ? T.kakiModel(c) : [[[10, 10], [90, 90]]])); }, modes); await pg.click('[data-done]'); await pg.waitForTimeout(150); return (await kt()).q; };
  const ask = async () => (await pg.locator('#lq-ask').count()) + (await pg.locator('main.kk.hell').count());
  // ① くじらぐも（1）：1もんめ まちがい・2もんめ わからない・3もんめ「先生」は 1字 だけ あって まちがい・のこり 4もん せいかい
  const s0 = await st(); await pg.click('[data-ktunit="14"]');
  const q1 = (await kt()).q, v1 = await pg.evaluate(() => ({ boxes: document.querySelectorAll('#kt-sent .kt-box').length, hint: document.querySelector('#kt-sent .kt-hint')?.innerText || '', sent: document.getElementById('kt-sent')?.innerText.replace(/\s+/g, '') || '', pads: document.querySelectorAll('canvas.kk-pad').length, hyo: document.querySelectorAll('[data-hyo]').length, no: document.getElementById('kt-no')?.innerText || '' }));
  check('第48弾 かんじテスト：文の □ の うえに 小さい よみ・□ に 入る 漢字を 手書き（お手本・ガイド なし・「ひょう」は ない）・1 / 7もんめ', q1.ans === '子' && v1.boxes === 1 && v1.hint === 'こ' && /どもたち/.test(v1.sent) && v1.pads === 1 && v1.hyo === 0 && /1 \/ 7/.test(v1.no), JSON.stringify(v1));
  await pg.screenshot({ path: `${out}/oripa_48_q.png` });
  const tp = await tapOverlaps(pg), nv = await navCheck(pg);
  check('第48弾 かんじテスト：もんだいの 画面 スマホ たて：タップの かさなり なし', !tp.pairs.length && !tp.near.length && nv.ok, JSON.stringify({ tp: tp.pairs.concat(tp.near).map((x) => `${x.a}×${x.b}`), nv: nv.why }));
  const r1 = await answer(['ng']); await pg.click('[data-ktnext]');
  await pg.click('[data-skip]'); await pg.waitForTimeout(150); const r2 = (await kt()).q; await pg.click('[data-ktnext]');
  const q3 = (await kt()).q, v3 = await pg.evaluate(() => ({ boxes: document.querySelectorAll('#kt-sent .kt-box').length, pads: document.querySelectorAll('canvas.kk-pad').length, hint: document.querySelector('#kt-sent .kt-hint')?.innerText || '' }));
  await pg.screenshot({ path: `${out}/oripa_48_two.png` });
  const r3 = await answer(['ok', 'ng']); await pg.screenshot({ path: `${out}/oripa_48_two_ng.png` }); await pg.click('[data-ktnext]');
  check('第48弾 かんじテスト：2字の もんだい（先生）は 箱を 2つ（よみ せんせい）・マスも 2つ。1字 だけ あっても まちがい', q3.ans === '先生' && v3.boxes === 2 && v3.pads === 2 && v3.hint === 'せんせい' && r3.result === 'fail' && r3.ok.join() === 'true,false', JSON.stringify({ v3, r3 }));
  const mid = await st(), cmb = [];
  for (let i = 3; i < 7; i++) { await answer(['ok', 'ok']); cmb.push((await st()).learn.combo); await pg.click('[data-ktnext]'); }
  const s1 = await st(), res1 = await kt();
  check('第48弾 かんじテスト：まちがい・わからない は れんぞく 0・コイン なし／せいかいは かきかえと おなじ（20 × ばいりつ・kaki.ok に たす）', r1.result === 'fail' && r2.result === 'skip' && mid.learn.combo === 0 && mid.pts === s0.pts && cmb.join() === '1,2,3,4' && s1.pts - s0.pts === 80 && s1.learn.kaki.ok === s0.learn.kaki.ok + 4 && Object.keys(s1.learn.kaki).sort().join() === 'clear,ok', `+${s1.pts - s0.pts}・ok ${s0.learn.kaki.ok}→${s1.learn.kaki.ok}・${cmb}`);
  const v5 = await pg.evaluate(() => ({ score: document.getElementById('kt-score')?.innerText.replace(/\s+/g, ' ') || '', rows: [...document.querySelectorAll('#kt-res .kt-r')].map((r) => ({ ng: r.classList.contains('ng'), ans: r.querySelector('.kt-ra b')?.innerText || '', aka: !!r.querySelector('.kt-aka') })), rev: document.querySelectorAll('[data-ktrev]').length }));
  await pg.screenshot({ path: `${out}/oripa_48_result.png`, fullPage: true });
  check('第48弾 かんじテスト：けっか ○/7（4/7）。まちがえた もんだいは 正しい 漢字を 見せる・赤の もんだい（先生）には「まちがえやすい かんじ」', res1.res && /4 \/ 7/.test(v5.score) && v5.rows.length === 7 && v5.rows.map((r) => r.ng).join() === 'true,true,true,false,false,false,false' && v5.rows.slice(0, 3).map((r) => r.ans).join() === '子,空,先生' && v5.rows.map((r) => r.aka).join() === 'false,false,true,false,false,false,false' && v5.rev === 1, JSON.stringify(v5));
  check('第48弾 かんじテスト：ベストスコアを たんげんべつに セーブ（learn.ktest.u14 ＝ 4）', JSON.stringify(s1.learn.ktest) === '{"u14":4}', JSON.stringify(s1.learn.ktest));
  // ② ふくしゅう：まちがえた 3もん だけ（手書き）。コイン・すすみ・れんぞく・スコア は かわらない
  await pg.click('[data-ktrev]'); const rv = []; let hdr = '';
  for (let i = 0; i < 3; i++) { const q = (await kt()).q; if (!i) hdr = await txt('.lq-bar'); rv.push(q.ans); await answer(['ok', 'ok']); await pg.click('[data-ktnext]'); }
  const s2 = await st(), res2 = await kt(), sc2 = await txt('#kt-score'), rr = await txt('#kt-revres');
  check('第48弾 かんじテスト：ふくしゅうは まちがえた もんだい だけ（子・空・先生）・2字は 2つ とも あって せいかい', rv.join() === '子,空,先生' && res2.rok.join() === 'true,true,true' && /ふくしゅう/.test(hdr) && /3 \/ 3/.test(rr), JSON.stringify({ rv, rok: res2.rok, hdr, rr }));
  check('第48弾 かんじテスト：ふくしゅうは コイン・すすみ（kaki.ok）・れんぞく・スコア・ベストを かえない', s2.pts === s1.pts && s2.learn.kaki.ok === s1.learn.kaki.ok && s2.learn.combo === s1.learn.combo && /4 \/ 7/.test(sc2) && s2.learn.ktest.u14 === 4, JSON.stringify({ pts: [s1.pts, s2.pts], ok: [s1.learn.kaki.ok, s2.learn.kaki.ok], combo: [s1.learn.combo, s2.learn.combo], sc2 }));
  // ③ もう いちど：ぜんぶ せいかい → 7/7・ふくしゅうの ボタン なし・ベスト こうしん。れんぞくが 5 いじょうでも スーパーフィーバーの さそいは 出ない・2年に ならない
  await pg.click('[data-ktagain]'); const ds = [], asks = []; let p = (await st()).pts;
  for (let i = 0; i < 7; i++) { const q = (await kt()).q; await answer(['ok', 'ok']); const s = await st(); ds.push([s.learn.combo, s.pts - p]); p = s.pts; await pg.click('[data-ktnext]'); await pg.waitForTimeout(150); asks.push(await ask()); asks.push(q.cells.length === [...q.ans].length && KT_UNITS.find((u) => u.id === 14).qs.some((x) => x.ans === q.ans) ? 0 : 1); }
  const s3 = await st(), v6 = await pg.evaluate(() => ({ score: document.getElementById('kt-score')?.innerText.replace(/\s+/g, ' ') || '', rev: document.querySelectorAll('[data-ktrev]').length, ng: document.querySelectorAll('#kt-res .kt-r.ng').length }));
  check('第48弾 かんじテスト：テスト中は れんぞく 5 いじょうでも スーパーフィーバーの さそいが 出ない・2年に ならない（コインは フィーバーの ばいりつ）', ds.length === 7 && asks.every((x) => x === 0) && ds.every(([c, d]) => d === 20 * (c >= 10 ? 3 : c >= 5 ? 2 : 1)) && ds.some(([c]) => c >= 5), JSON.stringify({ ds, asks }));
  check('第48弾 かんじテスト：ぜんぶ せいかい → 7/7・ふくしゅうの ボタンは 出ない・ベスト こうしん（u14 ＝ 7）', /7 \/ 7/.test(v6.score) && /ベスト こうしん/.test(v6.score) && v6.rev === 0 && v6.ng === 0 && s3.learn.ktest.u14 === 7, JSON.stringify(v6));
  // ④ たんげんえらびに ベスト・よみこみ なおしても のこる（まえの セーブの かたち・へんな あたいも だいじょうぶ）
  await pg.click('[data-ktunits]'); const b14 = await txt('[data-ktunit="14"]');
  await pg.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.learn.ktest.u9 = 99; v.learn.ktest.zz = 3; v.learn.ktest.u4 = 'x'; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
  await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]');
  const ent2 = await txt('[data-ktest]'); await pg.click('[data-ktest]');
  const m2 = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-ktunit]')].map((b) => [b.dataset.ktunit, b.querySelector('.kt-best').innerText])));
  check('第48弾 かんじテスト：たんげんえらびに ベスト（7/7）・よみこみ なおしても のこる・へんな あたいは なおす（99 → 7・しらない たんげんは すてる）', /ベスト 7\/7/.test(b14) && m2['14'] === 'ベスト 7/7' && m2['9'] === 'ベスト 7/7' && m2['4'] === 'まだ' && /2\/9/.test(ent2), JSON.stringify({ b14, m2, ent2 }));
  // ⑤ もどる：テスト → たんげんえらび → がくしゅう。「れんしゅう」は いままで どおり
  await pg.click('[data-ktunit="38"]'); const q38 = (await kt()).q; await pg.click('[data-ktback]'); const back1 = await pg.locator('#kt-units').count();
  await pg.click('[data-ktback]'); const back2 = await pg.locator('[data-kaki]').count();
  await pg.click('[data-kaki]'); await pg.locator('main.kk').waitFor(); const pk = await pg.evaluate(() => window.__oripaTest.kaki());
  check('第48弾 かんじテスト：もどる で たんげんえらび → がくしゅうの メニュー。「れんしゅう」は いままで どおりの かきかえ', q38.ans === '正月' && back1 === 1 && back2 === 1 && !!pk && !(await pg.locator('#kt-sent').count()), JSON.stringify({ q38: q38.ans, back1, back2 }));
  // ⑥ iPad よこ
  await pg.setViewportSize({ width: 1180, height: 820 }); await pg.click('[data-menu]'); await pg.click('[data-ktest]'); await pg.click('[data-ktunit="38"]'); await pg.waitForTimeout(200);
  const fit = await pg.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && [...document.querySelectorAll('canvas.kk-pad, [data-done], #kt-sent')].every((e) => e.getBoundingClientRect().bottom <= innerHeight)), tpi = await tapOverlaps(pg);
  await pg.screenshot({ path: `${out}/oripa_48_ipad.png` });
  check('第48弾 かんじテスト：iPad よこ：2字の もんだいも 1画面・タップの かさなり なし', fit && !tpi.pairs.length && !tpi.near.length, JSON.stringify({ fit, tpi: tpi.pairs.concat(tpi.near).map((x) => `${x.a}×${x.b}`) }));
  await pg.close();
}
// ---- 第49弾：ひゃくます（百ます計算 H1〜H10。マスを タップ → 数字の ボタン → その場で はんてい。docs/SANSU_ORIPA.md 49章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const seed = async (src) => { await pg.evaluate(([k, s]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', s)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, src]); await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); };
  const pk = () => pg.evaluate(() => window.__oripaTest.peek());
  const ansOf = (g, k) => { const [i, j] = k.split('-').map(Number); return g.op === '+' ? g.rows[i] + g.cols[j] : g.rows[i] - g.cols[j]; };
  const wrongOf = (a) => (String(a + 1).length === String(a).length ? a + 1 : a - 1); // おなじ けたの ちがう かず
  const typeIn = async (v) => { for (const c of String(v)) await pg.click(`[data-key="${c}"]`); };
  const closeUp = async () => { await pg.waitForTimeout(450); if (await pg.locator('#lq-up').count()) await pg.click('#lq-up'); };
  const cur = async () => { const q = await pk(); return { q, g: q.hyaku, k: q.hyaku.sel, a: ansOf(q.hyaku, q.hyaku.sel) }; };
  // のこりの マスを ぜんぶ せいかいで うめる（はやく：ボタンを じかに おす）
  const fillAll = () => pg.evaluate(() => { for (let s = 0; s < 400; s++) { const q = window.__oripaTest.peek(); if (q.done) break; const g = q.hyaku, k = g.sel, [i, j] = k.split('-').map(Number), a = g.op === '+' ? g.rows[i] + g.cols[j] : g.rows[i] - g.cols[j]; if (g.ng[k]) document.querySelector('[data-del]').click(); for (const c of String(a)) document.querySelector(`[data-key="${c}"]`).click(); document.getElementById('lq-up')?.click(); } });
  // ⓪ まえの セーブ（ひゃくますが ない・bt が へん）でも ひらける。はじめから えらべる（ロック なし・成長の さかいめ なし）
  await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  await seed('delete v.learn.units.hyaku;');
  const s0 = await st(), row0 = (await pg.locator('[data-unit=hyaku]').innerText()).replace(/\s+/g, ' ');
  check('第49弾 ひゃくます：がくしゅうの たんげんの さいご（かけざんの 下）に「ひゃくます」。はじめから えらべる（ロック なし）・1だん・だんを えらべる。まえの セーブ（ひゃくます なし）でも 1だんから',
    (await pg.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => x.dataset.unit).join())) === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && !(await pg.locator('[data-unit=hyaku][data-locked]').count()) && /ひゃくます/.test(row0) && /1だん/.test(row0) && /せいかい 0ます/.test(row0) && await pg.locator('[data-dpick=hyaku]').count() === 1 && (!s0.learn.units.hyaku || s0.learn.units.hyaku.dan === 1), row0);
  await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor();
  const dp = await pg.evaluate(() => [...document.querySelectorAll('.lq-dans button')].map((b) => (b.dataset.dlock ? 'x' : 'o')).join(''));
  const dpt = (await pg.locator('.lq-dans').innerText()).replace(/\s+/g, ' ');
  check('第49弾 ひゃくます：だんは 10（H1〜H10）。ぜんぶ えらべる（成長の さかいめ なし）', dp === 'oooooooooo' && /5×5 たしざん/.test(dpt) && /10×10 ひきざん（2けた − 1けた/.test(dpt), dp);
  await pg.click('.lq-danpick [data-back]'); await pg.locator('.lq-menu').waitFor();
  // ① 1だん：5×5 の グリッド（じくは 1〜5）・タイマー
  const c0 = (await st()).pts;
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor();
  const q0 = await pk(), g0 = q0.hyaku, t0 = await pg.locator('#hy-time').innerText();
  const v0 = await pg.evaluate(() => ({ cells: document.querySelectorAll('#hy-grid .hy-x').length, top: [...document.querySelectorAll('#hy-grid .hy-top')].map((e) => +e.textContent), left: [...document.querySelectorAll('#hy-grid .hy-left')].map((e) => +e.textContent), pad: document.querySelectorAll('.lq-pad [data-key]').length, memo: document.querySelectorAll('[data-memo]').length, sel: document.querySelector('.hy-x.sel')?.dataset.hyc }));
  check('第49弾 ひゃくます 1だん：5×5 の マス（上と 左に じくの かず）・数字の ボタン（けいさんクロスと おなじ）。じくは 1〜5 が 1つずつ・さいしょは 左上の マスを えらんで いる',
    q0.mode === 'hyaku' && q0.dan === 1 && g0.n === 5 && g0.op === '+' && v0.cells === 25 && v0.top.join() === g0.cols.join() && v0.left.join() === g0.rows.join() && [...g0.rows].sort().join() === '1,2,3,4,5' && [...g0.cols].sort().join() === '1,2,3,4,5' && v0.pad === 10 && v0.sel === '0-0' && g0.sel === '0-0', JSON.stringify(v0));
  await pg.waitForTimeout(1100);
  const t1 = await pg.locator('#hy-time').innerText();
  check('第49弾 ひゃくます：タイマーは グリッドを 出した ときから うごく', /0:00\.[0-4]/.test(t0) && /0:01\.\d/.test(t1), `${t0} → ${t1}`);
  await pg.screenshot({ path: `${out}/oripa_49_grid.png` });
  const tp = await tapOverlaps(pg), nv = await navCheck(pg);
  check('第49弾 ひゃくます スマホ たて：タップの かさなり なし', !tp.pairs.length && !tp.near.length && nv.ok, JSON.stringify({ tp: tp.pairs.concat(tp.near).map((x) => `${x.a}×${x.b}`), nv: nv.why }));
  // ② すきな マスを タップ・「けす」・「こたえる」（けたが たりなくても はんてい）：こたえが 10 の マス（5＋5）で
  const k10 = (() => { for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if (g0.rows[i] + g0.cols[j] === 10) return `${i}-${j}`; return ''; })();
  await pg.click(`[data-hyc="${k10}"]`); await pg.click('[data-key="1"]'); const q4 = await pk();
  await pg.click('[data-del]'); const q4b = await pk();
  await pg.click('[data-key="1"]'); await pg.click('[data-ent]'); const q4c = await pk(), s4 = await st();
  check('第49弾 ひゃくます：すきな マスを タップで えらべる・けたが たりない あいだは はんてい しない・「けす」で けせる・「こたえる」で はんてい（10 の マスに 1 → まちがい）',
    q4.hyaku.sel === k10 && q4.hyaku.inp[k10] === '1' && !q4.hyaku.fix[k10] && !q4.hyaku.ng[k10] && !q4b.hyaku.inp[k10] && q4c.hyaku.ng[k10] && s4.learn.combo === 0 && s4.pts === c0, JSON.stringify({ k10, s: q4.hyaku.sel, i: q4.hyaku.inp[k10], i2: q4b.hyaku.inp[k10], ng: q4c.hyaku.ng[k10] }));
  await typeIn(10); const q4d = await pk();
  // ③ せいかい：けたの かずだけ 入れたら すぐ はんてい → みどりで ロック・つぎの マスへ・コイン 2・れんぞく
  const order = Array.from({ length: 25 }, (_, p) => `${Math.floor(p / 5)}-${p % 5}`), first = order.find((k) => !q4d.hyaku.fix[k]);
  await pg.click(`[data-hyc="${first}"]`); let c = await cur(); await typeIn(c.a);
  const q1 = await pk(), s1 = await st(), cls1 = await pg.locator(`[data-hyc="${c.k}"]`).getAttribute('class');
  const nextK = order.slice(order.indexOf(first) + 1).find((k) => !q1.hyaku.fix[k]);
  await pg.click(`[data-hyc="${c.k}"]`); const q1b = await pk();
  check('第49弾 ひゃくます：せいかいは その場で みどり（ロック。タップしても えらべない）・つぎの マスへ。さいしょの 入力で せいかい → コイン 2・れんぞく 1・せいかい 1ます。なおした マス（10）は かぞえない',
    q4d.hyaku.fix[k10] && q1.hyaku.fix[c.k] && /\bok\b/.test(cls1) && q1.hyaku.sel === nextK && q1b.hyaku.sel === nextK && s1.pts === c0 + 2 && s1.learn.combo === 1 && s1.learn.units.hyaku.ok === 1 && q1.hyaku.firstOk === 1, JSON.stringify({ cls1, sel: q1.hyaku.sel, nextK, pts: s1.pts - c0, combo: s1.learn.combo }));
  // ④ まちがい：赤（ロック しない）・れんぞく 0・コイン なし → なおす（せいかいでも コイン・れんぞくは つかない）
  c = await cur(); await typeIn(wrongOf(c.a));
  const q2 = await pk(), s2 = await st(), cls2 = await pg.locator(`[data-hyc="${c.k}"]`).getAttribute('class');
  check('第49弾 ひゃくます：まちがいは その場で 赤（なおせる。マスは その まま）・れんぞく 0・コイン なし', q2.hyaku.ng[c.k] && !q2.hyaku.fix[c.k] && /\bng\b/.test(cls2) && q2.hyaku.sel === c.k && s2.learn.combo === 0 && s2.pts === s1.pts && q2.hyaku.missed[c.k], cls2);
  await pg.screenshot({ path: `${out}/oripa_49_ng.png` });
  await typeIn(c.a);
  const q3 = await pk(), s3 = await st(), cls3 = await pg.locator(`[data-hyc="${c.k}"]`).getAttribute('class');
  check('第49弾 ひゃくます：赤い マスを なおして せいかい → みどりで ロック。でも コイン・れんぞく・せいかいの かずには 入らない', q3.hyaku.fix[c.k] && /\bok\b/.test(cls3) && s3.pts === s1.pts && s3.learn.combo === 0 && s3.learn.units.hyaku.ok === 1 && q3.hyaku.firstOk === 1, cls3);
  // ⑤ フィーバー：れんぞく 5 から 2ばい（1マス 4コイン）。とちゅうでは スーパーフィーバーに さそわない
  await pg.evaluate(() => window.__oripaTest.poke({ combo: 4 }));
  c = await cur(); const p5 = (await st()).pts; await typeIn(c.a); await closeUp();
  const s5 = await st();
  await pg.waitForTimeout(1500);
  check('第49弾 ひゃくます：フィーバーの ばいりつ（れんぞく 5 → 1マス 2×2＝4コイン）。グリッドの とちゅうでは スーパーフィーバーに さそわない', s5.pts === p5 + 4 && s5.learn.combo === 5 && !(await pg.locator('#lq-ask').count()), `${s5.pts - p5}`);
  // ⑥ ぜんぶ うめる → かんそう画面（タイム・さいしょで せいかいした マスの かず）・だんごとの ベストタイム
  await fillAll(); await closeUp(); await pg.locator('#hy-res').waitFor();
  const q7 = await pk(), s7 = await st(), res = (await pg.locator('#hy-res').innerText()).replace(/\s+/g, ' ');
  check('第49弾 ひゃくます：ぜんぶ うまると かんそう画面（ぜんぶ できた・タイム・さいしょで せいかい ○ / 25 マス・ベスト）。タイムを だんごとに セーブ',
    q7.done && q7.hyaku.time >= 1100 && /ぜんぶ できた/.test(res) && res.includes(`${q7.hyaku.firstOk} / 25 マス`) && q7.hyaku.firstOk === 23 && /タイム/.test(res) && /はじめての きろく/.test(res) && s7.learn.units.hyaku.bt[1] === q7.hyaku.time && q7.hyaku.rec, `${res}｜${q7.hyaku.time}`);
  await pg.screenshot({ path: `${out}/oripa_49_done.png` });
  check('第49弾 ひゃくます：がくしゅうモードの 画面に TCGの ことばが ない', !tcgWords(res + (await pg.locator('main').innerText())).length);
  // ⑦ フィーバー中に かんそう → 「つぎの ひゃくます」で スーパーフィーバーに さそう（はいらない → ふつうの つぎの グリッド）
  const cmb = s7.learn.combo;
  await pg.click('[data-hynext]'); await pg.waitForTimeout(300);
  const ask = await pg.locator('#lq-ask').count();
  if (ask) await pg.click('#lq-ask [data-v="0"]');
  await pg.locator('#hy-grid').waitFor(); const q8 = await pk();
  check('第49弾 ひゃくます：スーパーフィーバーの さそいは グリッドが おわった あと（「つぎの ひゃくます」）だけ。はいらない → つぎの グリッド（タイムは 0から）', cmb >= 5 && ask === 1 && !q8.hell && !q8.done && q8.hyaku.firstOk === 0 && Object.keys(q8.hyaku.fix).length === 0, `${cmb} ${ask}`);
  // ⑧ だんの すすみ（マスごと）：さいしょの 入力で 5マス れんぞく せいかい → 1だん アップ（つぎの グリッドから）。そのあとの マスは つぎの だんに かぞえない
  await pg.click('[data-menu]'); await seed("Object.assign(v.learn.units.hyaku, { dan: 1, up: 0, dn: 0 }); v.learn.combo = 0;");
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor();
  const ups0 = await ups2();
  async function ups2() { return pg.evaluate(() => window.__oripaTest.ups()); }
  const upTrail = [];
  for (let i = 0; i < 5; i++) { c = await cur(); await typeIn(c.a); if (i === 4) await closeUp(); upTrail.push((await st()).learn.units.hyaku.up); }
  const s8 = await st(); c = await cur(); await typeIn(c.a); const s8b = await st(), q8b = await pk();
  check('第49弾 ひゃくます：だんは マスごと：5マス れんぞく せいかいで 2だんに アップ（いまの グリッドは 1だんの まま。のこりの マスは かぞえない）',
    upTrail.join() === '1,2,3,4,0' && s8.learn.units.hyaku.dan === 2 && (await ups2()) === ups0 + 1 && s8b.learn.units.hyaku.up === 0 && q8b.dan === 1 && q8b.cur === 2, JSON.stringify({ upTrail, dan: s8.learn.units.hyaku.dan }));
  await fillAll(); await pg.locator('#hy-res').waitFor(); await pg.click('[data-hynext]'); await pg.waitForTimeout(200); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]');
  await pg.locator('#hy-grid').waitFor(); const q9 = await pk();
  // 3マス つづけて さいしょに まちがえる → 1だん ダウン（おなじ マスの 2かいめの まちがいは かぞえない）
  const dnTrail = [];
  for (let i = 0; i < 3; i++) {
    c = await cur(); await typeIn(wrongOf(c.a));
    if (i === 0) { await typeIn(wrongOf(c.a)); } // おなじ マスで もう いちど まちがい（かぞえない）
    dnTrail.push((await st()).learn.units.hyaku.dn); await typeIn(c.a);
  }
  await pg.waitForTimeout(200);
  const s9 = await st();
  check('第49弾 ひゃくます：つぎの グリッドは 2だん（5×5・くりあがり）。3マス つづけて まちがえると 1だん ダウン（1マスで 1かい だけ かぞえる）',
    q9.dan === 2 && q9.hyaku.n === 5 && dnTrail.join() === '1,2,0' && s9.learn.units.hyaku.dan === 1, JSON.stringify({ d: q9.dan, dnTrail, dan: s9.learn.units.hyaku.dan }));
  // ⑨ ベストタイム：はやく なった ときだけ かきかえる（セーブを よみなおしても のこる。へんな あたいは なおす）
  await pg.click('[data-menu]'); await seed("Object.assign(v.learn.units.hyaku, { dan: 3, up: 0, dn: 0, bt: { 1: 777, 3: 1, 2: -5, 4: 'x', 11: 100, 5: 1234.7 } }); v.learn.combo = 0;");
  const row3 = (await pg.locator('[data-unit=hyaku]').innerText()).replace(/\s+/g, ' ');
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor(); const g3 = (await pk()).hyaku;
  await fillAll(); await pg.locator('#hy-res').waitFor();
  const qa = await pk(), sa = await st(), resA = (await pg.locator('#hy-res').innerText()).replace(/\s+/g, ' ');
  check('第49弾 ひゃくます：ベストより おそい ときは ベストを かえない（3だん 7×7）。へんな あたいは なおす',
    g3.n === 7 && !qa.hyaku.rec && sa.learn.units.hyaku.bt[3] === 1 && !/こうしん|はじめて/.test(resA) && JSON.stringify(sa.learn.units.hyaku.bt) === '{"1":777,"3":1,"5":1234}' && /ベスト 0:00\.0/.test(row3), `${JSON.stringify(sa.learn.units.hyaku.bt)}｜${row3}`);
  await pg.click('[data-menu]'); await seed("Object.assign(v.learn.units.hyaku, { dan: 3, bt: { 3: 5000000 } });");
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor(); await fillAll(); await pg.locator('#hy-res').waitFor();
  const qb = await pk(), sb = await st(), resB = (await pg.locator('#hy-res').innerText()).replace(/\s+/g, ' ');
  await pg.click('[data-menu]'); await pg.click('[data-dpick=hyaku]'); const rowB = (await pg.locator('.lq-dans [data-dan="3"]').innerText()).replace(/\s+/g, ' '); await pg.click('.lq-danpick [data-back]');
  check('第49弾 ひゃくます：はやく なったら ベスト こうしん（セーブ・メニューに ベスト）', qb.hyaku.rec && sb.learn.units.hyaku.bt[3] === qb.hyaku.time && qb.hyaku.time < 5000000 && /ベスト こうしん/.test(resB) && rowB.includes(`ベスト ${resB.match(/タイム (\d:\d\d\.\d)/)?.[1]}`), `${resB}｜${rowB}`);
  // ⑩ 10×10（H8 ひきざん・H10）：マスが 画面に おさまる（スマホ たて・iPad よこ）
  const fits = {};
  for (const [w, h, d] of [[390, 844, 8], [390, 844, 10], [1180, 820, 10], [1024, 768, 4]]) {
    await pg.setViewportSize({ width: w, height: h });
    await pg.click('[data-dpick=hyaku]'); await pg.click(`.lq-dans [data-dan="${d}"]`); await pg.locator('#hy-grid').waitFor(); await pg.waitForTimeout(450); // 出る ときの うごき（0.3びょう）が おわってから
    const q = await pk();
    fits[`${w}_${d}`] = await pg.evaluate(() => { const b = document.getElementById('lq-board').getBoundingClientRect(), xs = [...document.querySelectorAll('#hy-grid .hy-c')].map((e) => e.getBoundingClientRect()); return xs.length === 121 && xs.every((r) => r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom && r.bottom <= innerHeight && r.width >= 20) && document.scrollingElement.scrollHeight <= innerHeight + 1; }) && q.hyaku.n === 10 && q.dan === d;
    await pg.screenshot({ path: `${out}/oripa_49_${w}_${d}.png` });
    if (w > 900) { const t = await tapOverlaps(pg); fits[`${w}_${d}_tap`] = !t.pairs.length && !t.near.length; if (!fits[`${w}_${d}_tap`]) fits[`${w}_${d}_why`] = t.pairs.concat(t.near).slice(0, 3).map((x) => `${x.a}×${x.b}`).join(' / '); }
    await pg.click('[data-menu]');
  }
  check('第49弾 ひゃくます：10×10 が 1画面に おさまる（スマホ たて H8・H10／iPad よこ H10・H4）。iPad よこ：タップの かさなり なし', Object.values(fits).every(Boolean), JSON.stringify(fits));
  await pg.close();
}
// ---- 第50弾：フラッシュあんざん（そろばん式。スタート → かずが 1つずつ → ごうけいを こたえる。docs/SANSU_ORIPA.md 50章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const seed = async (src) => { await pg.evaluate(([k, s]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', s)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, src]); await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); };
  const pk = () => pg.evaluate(() => window.__oripaTest.peek());
  const typeIn = async (v) => { for (const c of String(v)) await pg.click(`[data-key="${c}"]`); };
  // つぎの もんだい（「スタート」）まで まつ：だんアップの えんしゅつ・スーパーフィーバーの さそい（はいらない）は とばす
  const toReady = async () => { for (let i = 0; i < 100; i++) { if (await pg.locator('#lq-up').count()) await pg.click('#lq-up'); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); const q = await pk(); if (q?.flash?.ph === 'ready' && !q.busy && !(await pg.locator('#lq-up').count())) return q; await pg.waitForTimeout(100); } return pk(); };
  const toAns = async () => { await pg.click('[data-flstart]'); await pg.locator('#lq-ans').waitFor({ timeout: 20000 }); return pk(); };
  const play = async (ok) => { await toReady(); const q = await toAns(); await typeIn(ok ? q.ans : q.ans + 1); await pg.click('[data-ent]'); await pg.waitForTimeout(100); return q; };
  await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  // ① メニュー：ひゃくますの 下に「フラッシュあんざん」。はじめから えらべる・1だん・だんは F1〜F10 ぜんぶ えらべる
  const row = (await pg.locator('[data-unit=flash]').innerText()).replace(/\s+/g, ' ');
  await pg.click('[data-dpick=flash]'); await pg.locator('.lq-danpick').waitFor();
  const dp = await pg.evaluate(() => [...document.querySelectorAll('.lq-dans button')].map((b) => (b.dataset.dlock ? 'x' : 'o')).join('')), dpt = (await pg.locator('.lq-dans').innerText()).replace(/\s+/g, ' ');
  await pg.click('.lq-danpick [data-back]'); await pg.locator('.lq-menu').waitFor();
  check('第50弾 フラッシュあんざん：ひゃくますの 下に「フラッシュあんざん」。はじめから えらべる（ロック なし）・1だん。だんは F1〜F10 ぜんぶ えらべる',
    (await pg.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => x.dataset.unit).join())) === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && !(await pg.locator('[data-unit=flash][data-locked]').count()) && /フラッシュあんざん/.test(row) && /1だん/.test(row) && dp === 'oooooooooo' && /3こ・1〜5・0\.9びょう/.test(dpt) && /4こ・1〜5・0\.7びょう/.test(dpt) && /5こ・1〜19 まじり・0\.4びょう/.test(dpt) && /6こ・1〜19 まじり・0\.3びょう/.test(dpt) && !/[7-9]こ|10こ/.test(dpt), `${row}｜${dp}`);
  // ② はじめ：「スタート」を まつ（何こ・何びょう）。数字の ボタンは まだ つかえない
  const c0 = (await st()).pts;
  await pg.click('[data-unit=flash]'); await pg.locator('[data-flstart]').waitFor();
  const q0 = await pk(), g0 = (await pg.locator('#fl-guide').innerText()).replace(/\s+/g, ' ');
  await pg.click('[data-key="5"]', { force: true }); const q0b = await pk();
  check('第50弾 フラッシュあんざん：はじめは「スタート」（3この かずが 0.9びょう ずつ。第52弾）。数字の ボタンは まだ うすく つかえない', q0.mode === 'flash' && q0.dan === 1 && q0.flash.ph === 'ready' && q0.flash.nums.length === 3 && /3この かず/.test(g0) && /0\.9びょう/.test(g0) && await pg.locator('.lq-side.fl-off').count() === 1 && q0b.flash && !(await pg.evaluate(() => document.getElementById('lq-ans'))), g0);
  await pg.screenshot({ path: `${out}/oripa_50_ready.png` });
  const tp0 = await tapOverlaps(pg), nv0 = await navCheck(pg);
  // ③ スタート → 「よーい」→ かずが 1つずつ（きりかえ だけ：おなじ 要素の 字が かわる・あいだに からっぽ なし・うごきなし）→ こたえる
  await pg.click('[data-flstart]');
  const rec = await pg.evaluate(() => new Promise((res) => {
    const e = document.getElementById('fl-num'), seen = [{ t: e.textContent, at: performance.now() }], cs0 = getComputedStyle(e), cs = { animationName: cs0.animationName, transitionDuration: cs0.transitionDuration };
    const side = () => document.querySelector('.lq-side'), mo = new MutationObserver(() => seen.push({ t: e.textContent, at: performance.now(), op: getComputedStyle(e).opacity, vis: getComputedStyle(e).visibility, off: side().classList.contains('fl-off'), pe: getComputedStyle(side().querySelector('.lq-pad')).pointerEvents }));
    mo.observe(e, { childList: true, characterData: true, subtree: true });
    const look = setInterval(() => { if (seen.length === 2 && !cs.got) { cs.got = 1; const c = getComputedStyle(e); cs.animationName += `/${c.animationName}`; cs.transitionDuration += `/${c.transitionDuration}`; } if (!e.isConnected) { clearInterval(look); mo.disconnect(); res({ seen, anim: cs.animationName, tr: cs.transitionDuration, end: performance.now() }); } }, 5);
  }));
  const q1 = await pk(), shown = rec.seen.slice(1).map((x) => x.t), gaps = rec.seen.slice(2).map((x, i) => Math.round(x.at - rec.seen[i + 1].at));
  const yoi = Math.round(rec.seen[1].at - rec.seen[0].at), tail = Math.round(rec.end - rec.seen[rec.seen.length - 1].at), offs = rec.seen.slice(1).map((x) => (x.off ? 'x' : 'o') + (x.pe === 'none' ? 'x' : 'o'));
  check('第50弾・第52弾 フラッシュあんざん：スタートで「よーい」（0.5びょう）→ かずが 1つずつ 大きく（その だんの かんかく 0.9びょう）。字を きりかえる だけ（からっぽの あいだ・てんめつ・うごく えんしゅつ なし）',
    rec.seen[0].t === 'よーい' && yoi > 400 && yoi < 700 && shown.join() === q1.flash.nums.join() && gaps.every((g) => g > 800 && g < 1100) && rec.seen.every((x) => x.t !== '' && (x.op == null || x.op === '1') && (x.vis == null || x.vis === 'visible')) && /^none\/none$/.test(rec.anim) && /^0s\/0s$/.test(rec.tr) && q1.flash.ph === 'ans',
    JSON.stringify({ seen: rec.seen.map((x) => x.t), yoi, gaps, anim: rec.anim, tr: rec.tr }));
  check('第52弾 フラッシュあんざん：数字の ボタンは かずを 出して いる あいだ うすく つかえない。さいごの かずが 出た とき すぐ つかえる（かずは その だんの かんかく だけ 見えて、そのあと すぐ こたえの 画面）',
    offs.slice(0, -1).every((x) => x === 'xx') && offs[offs.length - 1] === 'oo' && tail > 800 && tail < 1100 && q1.flash.ph === 'ans' && q1.flash.early, JSON.stringify({ offs, tail }));
  // ④ せいかい：コイン 10（1だん）・れんぞく・せいかいの かず
  await typeIn(q1.ans); await pg.click('[data-ent]'); await pg.waitForTimeout(200);
  const s1 = await st();
  check('第50弾 フラッシュあんざん：ぜんぶ 出おわったら 数字の ボタンで ごうけい → せいかい：コイン 10（10＋(だん−1)×5）・れんぞく 1・せいかい 1もん', s1.pts === c0 + 10 && s1.learn.combo === 1 && s1.learn.units.flash.ok === 1, `${s1.pts - c0}`);
  // ⑤ まちがい：出た かずの ならびと 正しい ごうけい。こたえなおし・見なおしの さいせいは ない →「つぎの もんだい」
  await toReady(); const q2 = await toAns(); await typeIn(q2.ans + 2); await pg.click('[data-ent]'); await pg.locator('#fl-rev').waitFor();
  const s2 = await st(), rv = await pg.evaluate(() => ({ seq: document.getElementById('fl-seq').innerText.replace(/\s+/g, ''), sum: document.getElementById('fl-sum').innerText, all: document.getElementById('fl-rev').innerText.replace(/\s+/g, ' '), pad: document.querySelectorAll('.lq-pad').length, next: document.querySelectorAll('[data-flnext]').length, replay: document.querySelectorAll('[data-flstart], #fl-num').length }));
  await pg.screenshot({ path: `${out}/oripa_50_rev.png` });
  const tp1 = await tapOverlaps(pg), nv1 = await navCheck(pg);
  check('第50弾 フラッシュあんざん：まちがえると 出た かずの ならび（＋で つなぐ）と 正しい ごうけい・きみの こたえ。れんぞく 0・コイン なし・こたえなおし／見なおしの さいせい なし',
    rv.seq === q2.flash.nums.join('＋') && rv.sum === String(q2.flash.sum) && rv.all.includes(`きみの こたえ ${q2.ans + 2}`) && rv.pad === 0 && rv.next === 1 && rv.replay === 0 && s2.learn.combo === 0 && s2.pts === s1.pts && s2.learn.units.flash.ok === 1, JSON.stringify(rv));
  check('第50弾 フラッシュあんざん スマホ たて：「スタート」・まちがいの 画面で タップの かさなり なし・もどるは 左上', !tp0.pairs.length && !tp0.near.length && nv0.ok && !tp1.pairs.length && !tp1.near.length && nv1.ok, JSON.stringify({ tp: tp0.pairs.concat(tp0.near, tp1.pairs, tp1.near).map((x) => `${x.a}×${x.b}`), nv: [nv0.why, nv1.why] }));
  check('第50弾 フラッシュあんざん：がくしゅうモードの 画面に TCGの ことばが ない', !tcgWords(rv.all + row + g0 + (await pg.locator('main').innerText())).length);
  await pg.click('[data-flnext]'); const q3 = await toReady();
  check('第50弾 フラッシュあんざん：「つぎの もんだい」で あたらしい もんだい（また「スタート」から）', q3.flash.ph === 'ready' && q3.flash.nums.join() !== q2.flash.nums.join() && q3.qSeen === q2.qSeen + 1);
  // ⑤b 第52弾：さいごの かずが 出て いる あいだに 数字を おすと、すぐ こたえの 画面（まって いなくて よい）→ こたえる → せいかい
  { await pg.click('[data-flstart]'); const t0 = Date.now();
    let qe; for (let i = 0; i < 300; i++) { qe = await pk(); if (qe.flash.early) break; await pg.waitForTimeout(10); }
    const lastAt = qe.flash.shown[qe.flash.shown.length - 1].t, d0 = String(qe.ans)[0];
    await pg.click(`[data-key="${d0}"]`); const qk = await pk(), tk = Date.now() - lastAt, numGone = !(await pg.locator('#fl-num').count()), ansT = await pg.locator('#lq-ans').innerText();
    await typeIn(String(qe.ans).slice(1)); const pb = (await st()).pts; await pg.click('[data-ent]'); await pg.waitForTimeout(150); const se = await st();
    check('第52弾 フラッシュあんざん：さいごの かずが 出て いる あいだに 数字を おすと すぐ こたえの 画面（かずは きえて、おした 数字が 入る）→ そのまま こたえて せいかい',
      qe.flash.ph === 'show' && qe.flash.idx === qe.flash.nums.length - 1 && qk.flash.ph === 'ans' && numGone && ansT === d0 && tk < qe.flash.ms && se.pts > pb && se.learn.units.flash.ok === s2.learn.units.flash.ok + 1, JSON.stringify({ ph: [qe.flash.ph, qk.flash.ph], tk, ms: qe.flash.ms, ansT, t: Date.now() - t0 })); }
  // ⑥ だんの すすみ：5もん れんぞく せいかいで 2だん（つぎの もんだいから 3こ・1〜9・コイン 15）→ 3もん つづけて まちがいで 1だん
  await pg.evaluate(() => window.__oripaTest.flashK(0.02)); // ひょうじを はやく（テスト だけ）
  await pg.click('[data-menu]'); await seed("Object.assign(v.learn.units.flash, { dan: 1, up: 0, dn: 0 }); v.learn.combo = 0;");
  await pg.evaluate(() => window.__oripaTest.flashK(0.02));
  await pg.click('[data-unit=flash]'); await pg.locator('[data-flstart]').waitFor();
  const ups0 = await pg.evaluate(() => window.__oripaTest.ups()), upT = [];
  for (let i = 0; i < 5; i++) { const q = await play(true); upT.push(q.dan); }
  const qd2 = await toReady(), sd2 = await st(), p0 = sd2.pts;
  const qa = await toAns(); await typeIn(qa.ans); await pg.click('[data-ent]'); await pg.waitForTimeout(150); const sd2b = await st();
  check('第50弾 フラッシュあんざん：5もん れんぞく せいかいで 2だんに アップ（つぎの もんだいから 2だん：3こ・1〜9）。2だんの コインは 15（いまは 6れんぞくで フィーバー×2 → 30）',
    upT.join() === '1,1,1,1,1' && sd2.learn.units.flash.dan === 2 && (await pg.evaluate(() => window.__oripaTest.ups())) === ups0 + 1 && qd2.dan === 2 && qd2.flash.nums.length === 3 && qd2.flash.ms === 800 && sd2b.pts === p0 + 15 * 2 && sd2b.learn.combo === 6, JSON.stringify({ upT, dan: sd2.learn.units.flash.dan, coin: sd2b.pts - p0 }));
  const dnT = [];
  for (let i = 0; i < 3; i++) { await play(false); await pg.locator('#fl-rev').waitFor(); dnT.push((await st()).learn.units.flash.dn); await pg.click('[data-flnext]'); }
  const qd1 = await toReady(), sd1 = await st();
  check('第50弾 フラッシュあんざん：3もん つづけて まちがえると 1だん ダウン（つぎの もんだいから 1だん）', dnT.join() === '1,2,0' && sd1.learn.units.flash.dan === 1 && qd1.dan === 1, JSON.stringify({ dnT, dan: sd1.learn.units.flash.dan, q: qd1.dan }));
  // ⑦ 10だん（6こ・1〜19 まじり（2けたは 2〜3こ）・0.3びょう。第52弾・第53弾）・iPad よこ：1画面・タップの かさなり なし
  await pg.evaluate(() => window.__oripaTest.flashK(null));
  await pg.setViewportSize({ width: 1180, height: 820 }); await pg.click('[data-menu]');
  await pg.click('[data-dpick=flash]'); await pg.click('.lq-dans [data-dan="10"]'); await pg.locator('[data-flstart]').waitFor();
  const q10 = await pk(); const tpi = await tapOverlaps(pg);
  await pg.click('[data-flstart]'); await pg.waitForTimeout(1100);
  const fit = await pg.evaluate(() => { const b = document.getElementById('lq-board').getBoundingClientRect(), n = document.getElementById('fl-num').getBoundingClientRect(); return document.scrollingElement.scrollHeight <= innerHeight + 1 && n.top >= b.top && n.bottom <= b.bottom && n.height >= 150; });
  await pg.screenshot({ path: `${out}/oripa_50_ipad.png` });
  await pg.locator('#lq-ans').waitFor({ timeout: 15000 }); const q10b = await pk();
  const gaps10 = q10b.flash.shown.slice(1).map((x, i) => x.t - q10b.flash.shown[i].t);
  check('第50弾・第52弾・第53弾 フラッシュあんざん 10だん・iPad よこ：6こ（2けたが 2〜3こ まじる）を 0.3びょう ずつ。1画面・かずは 大きく・タップの かさなり なし',
    q10.flash.nums.length === 6 && [2, 3].includes(q10.flash.nums.filter((x) => x >= 10).length) && q10b.flash.shown.length === 6 && gaps10.every((g) => g > 220 && g < 450) && fit && !tpi.pairs.length && !tpi.near.length, JSON.stringify({ gaps10, fit }));
  await pg.close();
}
// ---- 第51弾：ナンプレ（たて・よこ・ふとい わくに 1〜n が 1つずつ。マスを えらんで 数字パッド → こたえあわせ。docs/SANSU_ORIPA.md 51章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const seed = async (src) => { await pg.evaluate(([k, s]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', s)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, src]); await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); };
  const pk = () => pg.evaluate(() => window.__oripaTest.peek());
  const empties = (g) => { const a = []; for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) if (!g.givens[r][c]) a.push(`${r}-${c}`); return a; };
  const solOf = (g, k) => { const [r, c] = k.split('-').map(Number); return g.sol[r][c]; };
  const put = async (k, v) => { await pg.click(`[data-npc="${k}"]`); await pg.click(`[data-key="${v}"]`); };
  const cls = (k) => pg.locator(`[data-npc="${k}"]`).getAttribute('class');
  // のこりの あきマスを ぜんぶ せいかいで うめて こたえあわせ（はやく：ボタンを じかに おす）
  const solve = () => pg.evaluate(() => { const q = window.__oripaTest.peek(), g = q.nanpure; for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) { const k = `${r}-${c}`; if (g.givens[r][c] || g.fix[k]) continue; document.querySelector(`[data-npc="${k}"]`).click(); document.querySelector(`[data-key="${g.sol[r][c]}"]`).click(); } document.querySelector('[data-npchk]').click(); });
  // 1マス だけ ちがう かずを 入れて こたえあわせ → なおして ぜんぶ せいかい（1もんで 1かい まちがい）
  const missOnce = async () => { const g = (await pk()).nanpure, k = empties(g)[0]; await put(k, (solOf(g, k) % g.n) + 1); await pg.click('[data-npchk]'); await solve(); };
  // つぎの パズルまで まつ：だんアップの えんしゅつ・スーパーフィーバーの さそい（はいらない）は とばす
  const toNext = async () => { for (let i = 0; i < 100; i++) { if (await pg.locator('#lq-up').count()) await pg.click('#lq-up'); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); const q = await pk(); if (q?.nanpure && !q.done && !q.busy && !(await pg.locator('#lq-up').count())) return q; await pg.waitForTimeout(100); } return pk(); };
  await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  // ① メニュー：さいご（フラッシュあんざんの 下）に「ナンプレ」。はじめから えらべる・1だん・だんは P1〜P10 ぜんぶ えらべる
  const row = (await pg.locator('[data-unit=nanpure]').innerText()).replace(/\s+/g, ' ');
  await pg.click('[data-dpick=nanpure]'); await pg.locator('.lq-danpick').waitFor();
  const dp = await pg.evaluate(() => [...document.querySelectorAll('.lq-dans button')].map((b) => (b.dataset.dlock ? 'x' : 'o')).join('')), dpt = (await pg.locator('.lq-dans').innerText()).replace(/\s+/g, ' ');
  await pg.click('.lq-danpick [data-back]'); await pg.locator('.lq-menu').waitFor();
  check('第51弾 ナンプレ：たんげんの さいご（フラッシュあんざんの 下）に「ナンプレ」。はじめから えらべる（ロック なし）・1だん・だんは P1〜P10（4×4・あき 4マス 〜 6×6・あき 24マス）ぜんぶ えらべる',
    (await pg.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => x.dataset.unit).join())) === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && !(await pg.locator('[data-unit=nanpure][data-locked]').count()) && /ナンプレ/.test(row) && /1だん/.test(row) && dp === 'oooooooooo' && /4×4・あき 4マス/.test(dpt) && /4×4・あき 11マス/.test(dpt) && /6×6・あき 8マス/.test(dpt) && /6×6・あき 24マス/.test(dpt),
    JSON.stringify({ row, dp, dpt }));
  // ② 1だん：4×4・あき 4マス。おいて ある かずは ボタンで ない（かえられない）・パッドは 1〜4 だけ
  const c0 = (await st()).pts;
  await pg.click('[data-unit=nanpure]'); await pg.locator('#np-grid').waitFor();
  const q0 = await pk(), g0 = q0.nanpure, E0 = empties(g0);
  const keys0 = await pg.locator('.np-pad [data-key]').evaluateAll((xs) => xs.map((x) => x.dataset.key).join());
  const given0 = Object.keys(g0.givens).length && (await pg.locator('#np-grid [data-npg]').count()), btn0 = await pg.locator('#np-grid button').count();
  const gk = await pg.locator('#np-grid [data-npg]').first().getAttribute('data-npg');
  await pg.click(`[data-npg="${gk}"]`); const q0b = await pk(); await pg.click('[data-key="1"]'); const q0c = await pk(); await pg.click('[data-del]');
  const rule = await pg.locator('#np-rule').innerText();
  await pg.screenshot({ path: `${out}/oripa_51_p1.png` });
  check('第51弾 ナンプレ 1だん：4×4・あき 4マス（あきマス だけ ボタン・おいて ある かずは タップしても えらべない・かえられない）。パッドは 1〜4・「けす」・「こたえあわせ」',
    q0.mode === 'nanpure' && q0.dan === 1 && g0.n === 4 && E0.length === 4 && given0 === 12 && btn0 === 4 && keys0 === '1,2,3,4' && (await pg.locator('.np-pad [data-del]').count()) === 1 && (await pg.locator('.np-pad [data-npchk]').count()) === 1
    && q0b.nanpure.sel === q0.nanpure.sel && E0.includes(q0.nanpure.sel) && JSON.stringify(q0c.nanpure.givens) === JSON.stringify(g0.givens) && Object.keys(q0c.nanpure.inp).join() === q0.nanpure.sel && (await pg.locator(`[data-npg="${gk}"]`).innerText()) === String(g0.givens[+gk[0]][+gk[2]]) && /1〜4/.test(rule) && /たて・よこ/.test(rule),
    JSON.stringify({ E0, given0, btn0, keys0, sel: [q0.nanpure.sel, q0b.nanpure.sel], inp: q0c.nanpure.inp }));
  // ③ からっぽで こたえあわせ → はんてい しない（まちがい に しない）
  await pg.click('[data-npchk]'); await pg.waitForTimeout(150);
  const q1 = await pk(), pop1 = await pg.evaluate(() => document.body.innerText.includes('かずを 入れてから'));
  check('第51弾 ナンプレ：からっぽの まま「こたえあわせ」→ はんてい しない（まちがいに ならない・れんぞくも そのまま）。「かずを 入れてから」と おしえる',
    !Object.keys(q1.nanpure.fix).length && !Object.values(q1.nanpure.ng).some(Boolean) && q1.miss === 0 && !q1.done && pop1, JSON.stringify(q1.nanpure));
  // ④ 1マス だけ せいかいを 入れて こたえあわせ → その マスは みどりで ロック。からの マスは はんてい しない
  const [ka, kb, kc] = E0;
  await put(ka, solOf(g0, ka)); await pg.click('[data-npchk]'); await pg.waitForTimeout(150);
  const q2 = await pk(), ca = await cls(ka), pop2 = await pg.evaluate(() => document.body.innerText.includes('ここまで あって いるよ'));
  await pg.click(`[data-npc="${ka}"]`); await pg.click(`[data-key="${(solOf(g0, ka) % 4) + 1}"]`); const q2b = await pk();
  check('第51弾 ナンプレ：入れた マス だけ はんてい。あって いる マスは みどり（ok）で ロック（タップしても えらべない・かわらない）。からの マスは はんてい しない・まちがいに ならない',
    q2.nanpure.fix[ka] && /\bok\b/.test(ca) && Object.keys(q2.nanpure.fix).length === 1 && !Object.values(q2.nanpure.ng).some(Boolean) && q2.miss === 0 && !q2.done && pop2 && q2.nanpure.sel !== ka
    && q2b.nanpure.inp[ka] === String(solOf(g0, ka)) && q2b.nanpure.sel === q2.nanpure.sel, JSON.stringify({ q2: q2.nanpure, ca }));
  // ⑤ ちがう かずを 入れて こたえあわせ → 赤（ng）・その マスを えらぶ・ヒント。れんぞく 0
  await put(kb, (solOf(g0, kb) % 4) + 1); await put(kc, solOf(g0, kc)); await pg.click('[data-npchk]'); await pg.waitForTimeout(150);
  const q3 = await pk(), cb3 = await cls(kb), cc3 = await cls(kc), hint = await pg.locator('#lq-hint').count();
  const tp3 = await tapOverlaps(pg), sh3 = await pg.evaluate(() => document.scrollingElement.scrollHeight);
  await pg.screenshot({ path: `${out}/oripa_51_ng.png` });
  check('第51弾 ナンプレ：ちがう マスは 赤（ng）で なおせる（えらばれた まま）・あって いる マスは みどり。まちがい 1・れんぞく 0・ヒントが 出る。まだ おわらない',
    q3.nanpure.ng[kb] && /\bng\b/.test(cb3) && q3.nanpure.sel === kb && q3.nanpure.fix[kc] && /\bok\b/.test(cc3) && q3.miss === 1 && q3.combo === 0 && !q3.done && hint === 1 && !(await pg.locator('[data-skip]').count()),
    JSON.stringify({ q3: q3.nanpure, cb3 }));
  // ⑥ なおす：「けす」→ 正しい かず → こたえあわせ → ぜんぶ みどり・せいかい（まちがえた パズルは れんぞく 0 だが コインは もらえる：10）
  await pg.click('[data-del]'); const q4a = await pk();
  await pg.click(`[data-key="${solOf(g0, kb)}"]`); const q4b = await pk();
  const left = empties(g0).filter((k) => ![ka, kb, kc].includes(k));
  for (const k of left) await put(k, solOf(g0, k));
  await pg.click('[data-npchk]'); await pg.waitForTimeout(150);
  const q4 = await pk(), s4 = await st(), allOk = await pg.locator('#np-grid button.ok').count();
  check('第51弾 ナンプレ：赤い マスは「けす」で からに・入れなおすと 赤が きえる → こたえあわせで ぜんぶ みどり・せいかい。コイン 10（10＋(1−1)×5）・まちがえた パズルなので れんぞくは 0',
    !q4a.nanpure.inp[kb] && !q4a.nanpure.ng[kb] && q4b.nanpure.inp[kb] === String(solOf(g0, kb)) && !q4b.nanpure.ng[kb] && q4.done && allOk === 4 && s4.pts === c0 + 10 && s4.learn.combo === 0 && s4.learn.units.nanpure.ok === 1 && s4.learn.units.nanpure.up === 0,
    JSON.stringify({ coin: s4.pts - c0, combo: s4.learn.combo, u: s4.learn.units.nanpure }));
  check('第51弾 ナンプレ スマホ たて：まちがいの 画面で タップの かさなり なし・1画面（よこにも たてにも はみださない）・もどるは 左上', !tp3.pairs.length && !tp3.near.length && sh3 <= 844 && (await navCheck(pg)).ok, JSON.stringify({ tp3, sh3 }));
  // ⑦ まちがい なしで ぜんぶ せいかい → れんぞく 1・コイン 10
  const q5 = await toNext(), p5 = (await st()).pts;
  await solve(); await pg.waitForTimeout(150); const s5 = await st();
  check('第51弾 ナンプレ：つぎの パズル（ちがう もんだい）。まちがえずに とくと コイン 10・れんぞく 1', JSON.stringify(q5.nanpure.givens) !== JSON.stringify(g0.givens) && !Object.keys(q5.nanpure.inp).length && s5.pts === p5 + 10 && s5.learn.combo === 1 && s5.learn.units.nanpure.up === 1, JSON.stringify({ coin: s5.pts - p5, u: s5.learn.units.nanpure }));
  // ⑧ だんの すすみ：5パズル れんぞくで 2だん（つぎの パズルから 4×4・あき 6マス）。2だんの コインは 15（6れんぞくで フィーバー×2 → 30）
  const ups0 = await pg.evaluate(() => window.__oripaTest.ups()), upT = [1];
  for (let i = 0; i < 4; i++) { await toNext(); await solve(); await pg.waitForTimeout(100); upT.push((await st()).learn.units.nanpure.up); }
  const qd2 = await toNext(), sd2 = await st(), pd2 = sd2.pts;
  await solve(); await pg.waitForTimeout(150); const sd2b = await st();
  check('第51弾 ナンプレ：5パズル れんぞく せいかいで 2だんに アップ（つぎの パズルから 2だん：4×4・あき 6マス）。2だんの コインは 15（いまは 6れんぞくで フィーバー×2 → 30）',
    upT.join() === '1,2,3,4,0' && sd2.learn.units.nanpure.dan === 2 && (await pg.evaluate(() => window.__oripaTest.ups())) === ups0 + 1 && qd2.dan === 2 && qd2.nanpure.n === 4 && empties(qd2.nanpure).length === 6 && sd2b.pts === pd2 + 15 * 2 && sd2b.learn.combo === 6,
    JSON.stringify({ upT, dan: sd2.learn.units.nanpure.dan, coin: sd2b.pts - pd2 }));
  // ⑨ 3パズル つづけて まちがえると 1だん ダウン（1パズルで なんかい まちがえても 1かい）。2かい まちがえると「パス」できる
  const dnT = [];
  await toNext(); await missOnce(); await pg.waitForTimeout(100); dnT.push((await st()).learn.units.nanpure.dn);
  await toNext();
  { const g = (await pk()).nanpure, k = empties(g)[0], w = (solOf(g, k) % g.n) + 1; await put(k, w); await pg.click('[data-npchk]'); await pg.waitForTimeout(100); await pg.click('[data-del]'); await pg.click(`[data-key="${(w % g.n) + 1 === solOf(g, k) ? (((w % g.n) + 1) % g.n) + 1 : (w % g.n) + 1}"]`); await pg.click('[data-npchk]'); await pg.waitForTimeout(100); }
  const qsk = await pk(), skip = await pg.locator('[data-skip]').count(); dnT.push((await st()).learn.units.nanpure.dn);
  await pg.click('[data-skip]'); await pg.waitForTimeout(150); const qsk2 = await pk();
  await toNext(); await missOnce(); await pg.waitForTimeout(100); dnT.push((await st()).learn.units.nanpure.dn);
  const qd1 = await toNext(), sd1 = await st();
  check('第51弾 ナンプレ：2かい まちがえると「パス」（つぎの パズルへ）。まちがいは 1パズルで 1かい だけ かぞえる',
    qsk.miss === 2 && skip === 1 && JSON.stringify(qsk2.nanpure.givens) !== JSON.stringify(qsk.nanpure.givens) && qsk2.combo === 0, JSON.stringify({ miss: qsk.miss, skip }));
  check('第51弾 ナンプレ：3パズル つづけて まちがえると 1だん ダウン（つぎの パズルから 1だん）', dnT.join() === '1,2,0' && sd1.learn.units.nanpure.dan === 1 && qd1.dan === 1, JSON.stringify({ dnT, dan: sd1.learn.units.nanpure.dan, q: qd1.dan }));
  check('第51弾 ナンプレ：がくしゅうモードの 画面に TCGの ことばが ない', !tcgWords(row + dpt + rule + (await pg.locator('main').innerText())).length);
  // ⑩ 6だん（6×6・ブロック たて2×よこ3）・10だん（あき 24マス）：スマホで 1画面・パッドは 1〜6・タップの かさなり なし
  const lay = [];
  for (const d of [6, 10]) {
    await pg.click('[data-menu]'); await pg.click('[data-dpick=nanpure]'); await pg.click(`.lq-dans [data-dan="${d}"]`); await pg.locator('#np-grid').waitFor();
    const q = await pk(), g = q.nanpure, k = empties(g)[0]; await put(k, (solOf(g, k) % 6) + 1); await pg.click('[data-npchk]'); await pg.waitForTimeout(150);
    const bx = await pg.evaluate(() => { const cs = [...document.querySelectorAll('#np-grid > *')].map((e) => e.getBoundingClientRect()); const R = (i) => cs[i]; return { w: Math.round(R(0).width), gapIn: Math.round(R(1).left - R(0).right), gapBlk: Math.round(R(3).left - R(2).right), gapRow: Math.round(R(6).top - R(0).bottom), gapBand: Math.round(R(12).top - R(6).bottom) }; });
    const clip = await pg.evaluate(() => { const g = document.getElementById('np-grid'), cs = [...g.children].map((e) => e.getBoundingClientRect()), b = g.getBoundingClientRect(), bd = document.getElementById('lq-board').getBoundingClientRect(); return g.scrollHeight > g.clientHeight + 1 || cs.some((r) => r.bottom > b.bottom || Math.abs(r.height - cs[0].height) > 1) || b.bottom > bd.bottom; });
    lay.push({ clip, d, n: g.n, br: g.br, bc: g.bc, holes: empties(g).length, keys: await pg.locator('.np-pad [data-key]').count(), sh: await pg.evaluate(() => document.scrollingElement.scrollHeight), tp: await tapOverlaps(pg), bx });
    await pg.screenshot({ path: `${out}/oripa_51_p${d}.png` });
  }
  check('第51弾 ナンプレ 6だん・10だん スマホ：6×6（ふとい わくは たて2×よこ3）・あき 8／24マス・パッドは 1〜6。1画面・タップの かさなり なし・マスは 44px いじょう・ばんが きれない',
    lay.every((x) => !x.clip && x.n === 6 && x.br === 2 && x.bc === 3 && x.keys === 6 && x.sh <= 844 && !x.tp.pairs.length && !x.tp.near.length && x.bx.w >= 44 && x.bx.gapBlk > x.bx.gapIn && x.bx.gapBand > x.bx.gapRow && x.bx.gapIn === x.bx.gapRow) && lay[0].holes === 8 && lay[1].holes === 24,
    JSON.stringify(lay.map((x) => ({ ...x, tp: x.tp.pairs.length + x.tp.near.length }))));
  // ⑪ iPad よこ：4×4・6×6 とも 1画面・タップの かさなり なし
  await pg.setViewportSize({ width: 1180, height: 820 });
  const ip = [];
  for (const d of [1, 10]) {
    await pg.click('[data-menu]'); await pg.click('[data-dpick=nanpure]'); await pg.click(`.lq-dans [data-dan="${d}"]`); await pg.locator('#np-grid').waitFor();
    const g = (await pk()).nanpure, k = empties(g)[0]; await put(k, (solOf(g, k) % g.n) + 1); await pg.click('[data-npchk]'); await pg.waitForTimeout(150);
    const clip = await pg.evaluate(() => { const g = document.getElementById('np-grid'), cs = [...g.children].map((e) => e.getBoundingClientRect()), b = g.getBoundingClientRect(), bd = document.getElementById('lq-board').getBoundingClientRect(); return g.scrollHeight > g.clientHeight + 1 || cs.some((r) => r.bottom > b.bottom || Math.abs(r.height - cs[0].height) > 1) || b.bottom > bd.bottom; });
    ip.push({ clip, d, sh: await pg.evaluate(() => document.scrollingElement.scrollHeight), tp: await tapOverlaps(pg), w: await pg.evaluate(() => Math.round(document.querySelector('#np-grid > *').getBoundingClientRect().width)) });
    await pg.screenshot({ path: `${out}/oripa_51_ipad${d}.png` });
  }
  check('第51弾 ナンプレ iPad よこ：4×4・6×6 とも 1画面・タップの かさなり なし・ばんが きれない・マスは 大きく（60px いじょう）', ip.every((x) => !x.clip && x.sh <= 820 && !x.tp.pairs.length && !x.tp.near.length && x.w >= 60), JSON.stringify(ip.map((x) => ({ ...x, tp: x.tp.pairs.concat(x.tp.near) }))));
  await pg.close();
}
// ---- 第54弾：かけざん ひゃくます（K1〜K5。ひゃくますの なかの べつの だん。「かけざん」の たんげんが ひらいて いる 子だけ。docs/SANSU_ORIPA.md 54章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const seed = async (src) => { await pg.evaluate(([k, s]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', s)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, src]); await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); };
  const pk = () => pg.evaluate(() => window.__oripaTest.peek());
  const ansOf = (g, k) => { const [i, j] = k.split('-').map(Number); return g.rows[i] * g.cols[j]; };
  const wrongOf = (a) => (String(a + 1).length === String(a).length ? a + 1 : a - 1);
  const typeIn = async (v) => { for (const ch of String(v)) await pg.click(`[data-key="${ch}"]`); };
  const closeUp = async () => { await pg.waitForTimeout(450); if (await pg.locator('#lq-up').count()) await pg.click('#lq-up'); };
  const cur = async () => { const q = await pk(); return { q, g: q.hyaku, k: q.hyaku.sel, a: ansOf(q.hyaku, q.hyaku.sel) }; };
  const fillAll = () => pg.evaluate(() => { for (let s = 0; s < 400; s++) { const q = window.__oripaTest.peek(); if (q.done) break; const g = q.hyaku, k = g.sel, [i, j] = k.split('-').map(Number), a = g.rows[i] * g.cols[j]; if (g.ng[k]) document.querySelector('[data-del]').click(); for (const ch of String(a)) document.querySelector(`[data-key="${ch}"]`).click(); document.getElementById('lq-up')?.click(); } });
  const menuRow = async () => (await pg.locator('[data-unit=hyaku]').innerText()).replace(/\s+/g, ' ');
  // ① 「かけざん」が まだ ひらいて いない 子：だんを えらぶ 画面の 下に K1〜K5 が 鍵つきで 出る（どこで ひらくかの あんない）。えらべない
  await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  await seed('delete v.learn.units.hyaku; v.lgate = { ...(v.lgate || {}), mul: 0 };');
  await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor();
  const lk = await pg.evaluate(() => ({ sec: document.querySelector('#lq-ksec')?.textContent || '', note: document.querySelector('#lq-klock')?.textContent || '', locks: [...document.querySelectorAll('[data-klock]')].map((b) => b.getAttribute('aria-disabled') + '|' + b.textContent.replace(/\s+/g, ' ')), kdan: document.querySelectorAll('[data-kdan]').length, hdan: document.querySelectorAll('[data-dan]').length }));
  await pg.locator('#lq-ksec').scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${out}/oripa_54_lock.png` });
  await pg.locator('[data-klock="1"]').click({ force: true }); await pg.waitForTimeout(300);
  const lkPop = await pg.evaluate(() => document.body.innerText.includes('「かけざん」の たんげんが ひらくと えらべるよ'));
  const lkMain = await pg.locator('main').innerText();
  check('第54弾 かけざん ひゃくます：「かけざん」が まだの 子は K1〜K5 が 鍵つき（あんない「かけざん」の たんげんが ひらくと えらべるよ）。おしても はじまらない（あんないが 出る）・たしざんの だん（H1〜H10）は その まま',
    /かけざんの ひゃくます（K1〜K5）/.test(lk.sec) && /「かけざん」の たんげんが ひらくと えらべるよ/.test(lk.note) && lk.locks.length === 5 && lk.locks.every((t, i) => t.startsWith('true|') && t.includes(`K${i + 1}`) && t.includes('かけざんが ひらくと えらべる')) && lk.kdan === 0 && lk.hdan === 10 && lkPop && (await pg.locator('.lq-danpick').count()) === 1 && !(await pg.locator('#hy-grid').count()), JSON.stringify(lk));
  check('第54弾 かけざん ひゃくます：鍵の あんないに TCGの ことばが ない', !tcgWords(lkMain + lk.note).length);
  await pg.click('.lq-danpick [data-back]'); await pg.locator('.lq-menu').waitFor();
  // まえに K を えらんで いても（ser K）、かけざんが とじて いれば メニューの ひゃくますは たしざん（H）で はじまる
  await seed("v.learn.units.hyaku = { ok: 0, clear: 0, tri: 0, dan: 2, up: 0, dn: 0, top: 0, bt: {}, k: { dan: 3, up: 0, dn: 0, top: 0, bt: {} }, ser: 'K' }; v.lgate = { ...(v.lgate || {}), mul: 0 };");
  const rowL = await menuRow();
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor(); const qL = await pk();
  check('第54弾 かけざん ひゃくます：かけざんが とじて いる ときは メニューから はじめても たしざんの ひゃくます（2だん）', qL.mode === 'hyaku' && qL.dan === 2 && qL.hyaku.op === '+' && /2だん/.test(rowL) && !/K3/.test(rowL), rowL);
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  // ② 「かけざん」が ひらいた 子：K1〜K5 を えらべる。まえの セーブ（k・ser なし）でも K1 から
  await seed('delete v.learn.units.hyaku; v.lgate = { ...(v.lgate || {}), mul: 1 }; v.learn.combo = 0;');
  await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor();
  const op = await pg.evaluate(() => ({ kdan: [...document.querySelectorAll('[data-kdan]')].map((b) => b.dataset.kdan + ':' + b.textContent.replace(/\s+/g, ' ')), klock: document.querySelectorAll('[data-klock]').length, note: !!document.querySelector('#lq-klock') }));
  await pg.locator('#lq-ksec').scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${out}/oripa_54_open.png` });
  check('第54弾 かけざん ひゃくます：「かけざん」が ひらいた 子は K1〜K5 を えらべる（鍵・あんない なし）。だんの せつめい（5×5・7×7・九九の ひょう・ばらばら・×0）',
    op.kdan.length === 5 && op.klock === 0 && !op.note && /K1.*5×5 かけざん/.test(op.kdan[0]) && /K2.*7×7/.test(op.kdan[1]) && /K3.*くくの ひょう/.test(op.kdan[2]) && /K4.*ばらばら/.test(op.kdan[3]) && /K5.*10×10.*×0/.test(op.kdan[4]), JSON.stringify(op.kdan));
  const c0 = (await st()).pts, hd0 = (await st()).learn.units.hyaku?.dan ?? 1;
  await pg.click('[data-kdan="1"]'); await pg.locator('#hy-grid').waitFor();
  const q0 = await pk(), g0 = q0.hyaku;
  const v0 = await pg.evaluate(() => ({ cells: document.querySelectorAll('#hy-grid .hy-x').length, top: [...document.querySelectorAll('#hy-grid .hy-top')].map((e) => +e.textContent), left: [...document.querySelectorAll('#hy-grid .hy-left')].map((e) => +e.textContent), corner: document.querySelector('#hy-grid .hy-op, #hy-grid .hy-corner')?.textContent || '', chip: document.querySelector('#lq-dan')?.textContent || '', h2: document.querySelector('.lq-top h2')?.textContent || '' }));
  check('第54弾 かけざん ひゃくます K1：5×5・じくは 1〜5 じゅんばん・かけざん（×）。見出しは「かけざん ひゃくます」・しるしは K1',
    q0.mode === 'hyakuK' && q0.dan === 1 && g0.op === '×' && g0.n === 5 && v0.cells === 25 && g0.rows.join() === '1,2,3,4,5' && g0.cols.join() === '1,2,3,4,5' && v0.top.join() === '1,2,3,4,5' && v0.left.join() === '1,2,3,4,5' && v0.chip === 'K1' && /かけざん ひゃくます/.test(v0.h2), JSON.stringify(v0));
  // ③ マスの 入力と はんてい：せいかい → みどりで ロック・コイン 2・れんぞく。まちがい → 赤（なおせる・コイン なし）
  let c = await cur(); await typeIn(c.a);
  const q1 = await pk(), s1 = await st(), cls1 = await pg.locator(`[data-hyc="${c.k}"]`).getAttribute('class');
  check('第54弾 かけざん ひゃくます：せいかい（かけざんの こたえ）は その場で みどりで ロック・つぎの マスへ。さいしょで せいかい → コイン 2・れんぞく 1',
    q1.hyaku.fix[c.k] && /\bok\b/.test(cls1) && q1.hyaku.sel !== c.k && s1.pts === c0 + 2 && s1.learn.combo === 1 && q1.hyaku.firstOk === 1, JSON.stringify({ k: c.k, a: c.a, cls1, d: s1.pts - c0 }));
  c = await cur(); await typeIn(wrongOf(c.a));
  const q2 = await pk(), s2 = await st(), cls2 = await pg.locator(`[data-hyc="${c.k}"]`).getAttribute('class');
  await typeIn(c.a); const q3 = await pk(), s3 = await st();
  check('第54弾 かけざん ひゃくます：まちがいは 赤（ロック しない・れんぞく 0・コイン なし）→ なおして せいかいで みどり（コイン・れんぞくは つかない）',
    q2.hyaku.ng[c.k] && !q2.hyaku.fix[c.k] && /\bng\b/.test(cls2) && s2.learn.combo === 0 && s2.pts === s1.pts && q3.hyaku.fix[c.k] && s3.pts === s1.pts && s3.learn.combo === 0 && q3.hyaku.firstOk === 1, cls2);
  // フィーバー（れんぞく 5 → 1マス 4コイン）・とちゅうでは スーパーフィーバーに さそわない
  await pg.evaluate(() => window.__oripaTest.poke({ combo: 4 }));
  c = await cur(); const p5 = (await st()).pts; await typeIn(c.a); await closeUp(); const s5 = await st();
  await pg.waitForTimeout(1200);
  check('第54弾 かけざん ひゃくます：フィーバーの ばいりつ（れんぞく 5 → 1マス 2×2＝4コイン）。とちゅうでは スーパーフィーバーに さそわない', s5.pts === p5 + 4 && !(await pg.locator('#lq-ask').count()), `${s5.pts - p5}`);
  const tp = await tapOverlaps(pg), nv = await navCheck(pg);
  check('第54弾 かけざん ひゃくます スマホ たて：タップの かさなり なし', !tp.pairs.length && !tp.near.length && nv.ok, JSON.stringify({ tp: tp.pairs.concat(tp.near).map((x) => `${x.a}×${x.b}`), nv: nv.why }));
  // ④ ぜんぶ うめる → かんそう画面（タイム・さいしょで せいかいした マスの かず・K1の ベスト）・ベストは k.bt に セーブ
  await fillAll(); await closeUp(); await pg.locator('#hy-res').waitFor();
  const q7 = await pk(), s7 = await st(), res = (await pg.locator('#hy-res').innerText()).replace(/\s+/g, ' ');
  await pg.screenshot({ path: `${out}/oripa_54_done.png` });
  const h7 = s7.learn.units.hyaku;
  check('第54弾 かけざん ひゃくます：ぜんぶ うまると かんそう画面（タイム・さいしょで せいかい ○ / 25 マス・はじめての きろく）。ベストタイムは K の だんごとに セーブ（たしざんの ベストとは べつ）',
    q7.done && /ぜんぶ できた/.test(res) && res.includes(`${q7.hyaku.firstOk} / 25 マス`) && q7.hyaku.firstOk === 24 && /タイム/.test(res) && /はじめての きろく/.test(res) && /K1の ベスト/.test(res) && h7.k.bt[1] === q7.hyaku.time && q7.hyaku.time > 0 && JSON.stringify(h7.bt) === '{}' && h7.ser === 'K', `${res}｜${JSON.stringify(h7.k)}`);
  check('第54弾 かけざん ひゃくます：先生の ひょうの「ひゃくます」（たしざんの だん）は かわらない・せいかいの マスは ひゃくますの きろくに 入る',
    h7.dan === hd0 && h7.ok === q7.hyaku.firstOk && !tcgWords(res + (await pg.locator('main').innerText())).length, JSON.stringify({ dan: h7.dan, hd0, ok: h7.ok }));
  // ⑤ セーブを よみなおしても のこる・メニューの ひゃくますは さいごの K（K1・ベスト）で つづきから
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  const rowK = await menuRow(), s8 = await st();
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor(); const q8 = await pk();
  check('第54弾 かけざん ひゃくます：よみなおしても ベストが のこる。K の だんも マスごとに じどうで すすむ（5マス れんぞく せいかい → K2）。メニューの ひゃくますは さいごに えらんだ かけざん（K2）で つづきから',
    s8.learn.units.hyaku.k.bt[1] === q7.hyaku.time && s8.learn.units.hyaku.k.dan === 2 && /K2/.test(rowK) && /7×7 かけざん/.test(rowK) && q8.mode === 'hyakuK' && q8.dan === 2 && q8.hyaku.n === 7 && q8.hyaku.op === '×', rowK);
  // ベストより おそい ときは かえない
  await pg.click('[data-menu]'); await seed("Object.assign(v.learn.units.hyaku.k, { dan: 1, up: 0, dn: 0, bt: { 1: 1 } });");
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor(); await fillAll(); await pg.locator('#hy-res').waitFor();
  const qa = await pk(), sa = await st(), resA = (await pg.locator('#hy-res').innerText()).replace(/\s+/g, ' ');
  check('第54弾 かけざん ひゃくます：ベストより おそい ときは ベストを かえない', qa.dan === 1 && !qa.hyaku.rec && sa.learn.units.hyaku.k.bt[1] === 1 && !/こうしん|はじめて/.test(resA), resA);
  // ⑥ K3（九九の ひょう）・K5（10×10・0〜9 ばらばら）。たしざんの だんを えらぶと たしざんに もどる
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor(); await pg.click('[data-kdan="3"]'); await pg.locator('#hy-grid').waitFor();
  const q9 = await pk(), sh9 = await pg.evaluate(() => document.scrollingElement.scrollHeight);
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor(); await pg.click('[data-kdan="5"]'); await pg.locator('#hy-grid').waitFor();
  const q10 = await pk(), sh10 = await pg.evaluate(() => document.scrollingElement.scrollHeight), tp10 = await tapOverlaps(pg);
  await pg.screenshot({ path: `${out}/oripa_54_k5.png` });
  check('第54弾 かけざん ひゃくます K3：九九の ひょう（9×9・1〜9 じゅんばん）。K5：10×10・0〜9 ばらばら（×0 も）。スマホでも 1画面・タップの かさなり なし',
    q9.dan === 3 && q9.hyaku.n === 9 && q9.hyaku.rows.join() === '1,2,3,4,5,6,7,8,9' && q9.hyaku.cols.join() === '1,2,3,4,5,6,7,8,9' && q10.dan === 5 && q10.hyaku.n === 10 && [...q10.hyaku.rows].sort().join() === '0,1,2,3,4,5,6,7,8,9' && [...q10.hyaku.cols].sort().join() === '0,1,2,3,4,5,6,7,8,9' && sh9 <= 844 && sh10 <= 844 && !tp10.pairs.length && !tp10.near.length, JSON.stringify({ sh9, sh10, r: q10.hyaku.rows.join('') }));
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor(); await pg.click('[data-dan="1"]'); await pg.locator('#hy-grid').waitFor();
  const q11 = await pk(), s11 = await st();
  check('第54弾 かけざん ひゃくます：たしざんの だん（H1）を えらぶと たしざんの ひゃくますに もどる（K の すすみは のこる）', q11.mode === 'hyaku' && q11.hyaku.op === '+' && q11.dan === 1 && s11.learn.units.hyaku.ser === 'H' && s11.learn.units.hyaku.k.dan === 5, JSON.stringify(s11.learn.units.hyaku.k));
  await pg.close();
  // ⑦ iPad よこ：K5（10×10）が 1画面・タップの かさなり なし
  const ip = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  await ip.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  ip.on('pageerror', (e) => errors.push(e.message));
  await ip.goto(url); await ip.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k) || '{}'); v.lgate = { ...(v.lgate || {}), mul: 1 }; localStorage.setItem(k, JSON.stringify(v)); }, KEY); await ip.reload(); await ip.locator('.oripa-doors').waitFor();
  await ip.click('.oripa-doors [data-go=learn]'); await ip.locator('.lq-menu').waitFor();
  await ip.click('[data-dpick=hyaku]'); await ip.locator('.lq-danpick').waitFor(); await ip.click('[data-kdan="5"]'); await ip.locator('#hy-grid').waitFor();
  const ipq = await ip.evaluate(() => window.__oripaTest.peek()), ipsh = await ip.evaluate(() => document.scrollingElement.scrollHeight), iptp = await tapOverlaps(ip);
  await ip.screenshot({ path: `${out}/oripa_54_ipad.png` });
  check('第54弾 かけざん ひゃくます iPad よこ：K5（10×10）が 1画面・タップの かさなり なし', ipq.mode === 'hyakuK' && ipq.hyaku.n === 10 && ipsh <= 820 && !iptp.pairs.length && !iptp.near.length, JSON.stringify({ ipsh, tp: iptp.pairs.concat(iptp.near).map((x) => `${x.a}×${x.b}`) }));
  await ip.close();
}
// ---- 第55弾：ひゃくます れんぞくタイムアタック（3ぷん・5×5 を つぎつぎ。docs/SANSU_ORIPA.md 55章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.clock.install(); // じかんを すすめて「3ぷんで おわる」を たしかめる（ふだんは ふつうに すすむ）
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const seed = async (src) => { await pg.evaluate(([k, s]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', s)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, src]); await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); };
  const pk = () => pg.evaluate(() => window.__oripaTest.peek());
  const ansOf = (g, k) => { const [i, j] = k.split('-').map(Number); return g.op === '+' ? g.rows[i] + g.cols[j] : g.rows[i] - g.cols[j]; };
  const wrongOf = (a) => (String(a + 1).length === String(a).length ? a + 1 : a - 1);
  const typeIn = async (v) => { for (const ch of String(v)) await pg.click(`[data-key="${ch}"]`); };
  const cur = async () => { const q = await pk(); return { q, g: q.hyaku, k: q.hyaku.sel, a: ansOf(q.hyaku, q.hyaku.sel) }; };
  // いまの グリッドの のこりを ぜんぶ せいかいで うめる（はやく）
  const fillGrid = () => pg.evaluate(() => { const g0 = window.__oripaTest.peek().ta.grids; for (let s = 0; s < 60; s++) { const q = window.__oripaTest.peek(); if (q.done || q.ta.grids > g0) break; const g = q.hyaku, k = g.sel, [i, j] = k.split('-').map(Number), a = g.op === '+' ? g.rows[i] + g.cols[j] : g.rows[i] - g.cols[j]; if (g.ng[k]) document.querySelector('[data-del]').click(); for (const ch of String(a)) document.querySelector(`[data-key="${ch}"]`).click(); } });
  const toPick = async () => { if (await pg.locator('[data-menu]').count()) await pg.locator('[data-menu]').first().click(); await pg.locator('.lq-menu').waitFor(); await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor(); };
  // ① 入口：ひゃくますの「だんを えらぶ」の 下に「れんぞくタイムアタック（3ぷん）」・たしざん／ひきざんを えらぶ
  await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  await seed('delete v.learn.units.hyaku; v.learn.combo = 0;');
  await toPick();
  const tp0 = await pg.evaluate(() => ({ sec: document.querySelector('#lq-tsec')?.textContent || '', btn: [...document.querySelectorAll('[data-ta]')].map((b) => b.dataset.ta + ':' + b.textContent.replace(/\s+/g, ' ')) }));
  await pg.locator('#lq-tsec').scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${out}/oripa_55_pick.png` });
  check('第55弾 タイムアタック：ひゃくますの だんを えらぶ 画面に「れんぞくタイムアタック（3ぷん）」。たしざん・ひきざんを えらんで はじめる（かけざんが まだでも えらべる）',
    /れんぞくタイムアタック（3ぷん）/.test(tp0.sec) && tp0.btn.length === 2 && /^add:たしざん/.test(tp0.btn[0]) && /^sub:ひきざん/.test(tp0.btn[1]) && !/ベスト/.test(tp0.btn.join()), JSON.stringify(tp0));
  const c0 = (await st()).pts, hd0 = (await st()).learn.units.hyaku?.dan ?? 1;
  // ② たしざんで スタート：3ぷん・5×5（1〜9）・のこり じかんの ひょうじ
  await pg.click('[data-ta=add]'); await pg.locator('#hy-grid').waitFor();
  const q0 = await pk(), t0 = await pg.locator('#hy-time').innerText(), h0 = (await pg.locator('.lq-top h2').innerText()).replace(/\s+/g, '');
  check('第55弾 タイムアタック：はじめると 3ぷん（のこり 3:00 から へる）・5×5 の たしざん（じくは 1〜9）・見出しは「れんぞくタイムアタック」と「たしざん」',
    q0.mode === 'hyakuT' && q0.ta.op === 'add' && q0.ta.ms === 180000 && q0.ta.left > 179000 && q0.ta.grids === 0 && q0.ta.ok === 0 && q0.hyaku.n === 5 && q0.hyaku.op === '+' && [...q0.hyaku.rows, ...q0.hyaku.cols].every((x) => x >= 1 && x <= 9) && /のこり (3:00|2:59)/.test(t0) && /れんぞくタイムアタック/.test(h0) && /たしざん/.test(h0) && (await pg.locator('#hy-grid .hy-x').count()) === 25, `${t0}｜${h0}`);
  // ③ マスの はんてい：せいかい（みどり・コイン 2・スコア 1）／まちがい（赤・れんぞく 0・コイン なし）→ なおしても スコアに 入らない
  let c = await cur(); await typeIn(c.a);
  const q1 = await pk(), s1 = await st();
  c = await cur(); await typeIn(wrongOf(c.a)); const q2 = await pk(), s2 = await st(), cls2 = await pg.locator(`[data-hyc="${c.k}"]`).getAttribute('class');
  await typeIn(c.a); const q3 = await pk(), s3 = await st();
  check('第55弾 タイムアタック：せいかいは みどり（コイン 2・スコア 1）。まちがいは 赤（れんぞく 0・コイン なし）・なおしても スコア・コインに 入らない',
    q1.hyaku.fix['0-0'] && s1.pts === c0 + 2 && q1.ta.ok === 1 && s1.learn.combo === 1 && q2.hyaku.ng[c.k] && /\bng\b/.test(cls2) && s2.learn.combo === 0 && s2.pts === s1.pts && q3.hyaku.fix[c.k] && q3.ta.ok === 1 && s3.pts === s1.pts && s3.learn.units.hyaku.ok === 1, JSON.stringify({ d: s1.pts - c0, ok: q3.ta.ok }));
  // フィーバー（れんぞく 5 → 1マス 4コイン）
  await pg.evaluate(() => window.__oripaTest.poke({ combo: 4 }));
  c = await cur(); const p5 = (await st()).pts; await typeIn(c.a); const s5 = await st();
  check('第55弾 タイムアタック：フィーバーの ばいりつ（れんぞく 5 → 1マス 2×2＝4コイン）', s5.pts === p5 + 4 && s5.learn.combo === 5, `${s5.pts - p5}`);
  const tp = await tapOverlaps(pg), nv = await navCheck(pg), sh = await pg.evaluate(() => document.scrollingElement.scrollHeight);
  await pg.screenshot({ path: `${out}/oripa_55_play.png` });
  check('第55弾 タイムアタック スマホ たて：1画面・タップの かさなり なし', sh <= 844 && !tp.pairs.length && !tp.near.length && nv.ok, JSON.stringify({ sh, tp: tp.pairs.concat(tp.near).map((x) => `${x.a}×${x.b}`), nv: nv.why }));
  // ④ グリッドを ぜんぶ うめる → すぐ つぎの グリッド（かんそう画面は 出ない・じかんは つづく・とちゅうで スーパーフィーバーに さそわない）
  const g1 = (await pk()).hyaku;
  await fillGrid(); await pg.waitForTimeout(200);
  const q4 = await pk(), s4 = await st();
  await pg.clock.runFor(1500);
  check('第55弾 タイムアタック：5×5 を ぜんぶ うめると すぐ つぎの グリッド（からっぽ・ちがう グリッド・左上から）。かんそう画面は 出ない・じかんは つづく・さそわない',
    q4.ta.grids === 1 && !q4.done && !(await pg.locator('#ta-res').count()) && !(await pg.locator('#hy-res').count()) && Object.keys(q4.hyaku.fix).length === 0 && q4.hyaku.sel === '0-0' && (q4.hyaku.rows.join() + q4.hyaku.cols.join()) !== (g1.rows.join() + g1.cols.join()) && q4.ta.ok === 24 && q4.ta.left < q0.ta.left && q4.ta.t0 === q0.ta.t0 && !(await pg.locator('#lq-ask').count()) && s4.learn.units.hyaku.ok === 24, JSON.stringify({ g: q4.ta.grids, ok: q4.ta.ok, left: q4.ta.left }));
  c = await cur(); await typeIn(c.a); // 2こめの グリッドに 1マス（スコア 25）
  // ⑤ 3ぷんで おわる：のこり 0 → かんそう画面（できた グリッド・さいしょで せいかい・ベスト）。ベストは えんざん べつに セーブ
  await pg.clock.runFor(170000); const q5a = await pk();
  await pg.clock.runFor(10000); await pg.locator('#ta-res').waitFor();
  const q5 = await pk(), s6 = await st(), res = (await pg.locator('#ta-res').innerText()).replace(/\s+/g, ' ');
  await pg.screenshot({ path: `${out}/oripa_55_res.png` });
  check('第55弾 タイムアタック：3ぷんで おわる（2:59 すぎでは まだ・3:00 で タイムアップ）。かんそう画面に できた グリッド・さいしょで せいかいした マス・たしざんの ベスト（はじめての きろく）',
    !q5a.done && q5a.ta.left > 0 && q5.done && q5.ta.end && q5.ta.left === 0 && /タイムアップ/.test(res) && /できた グリッド 1 こ/.test(res) && /さいしょで せいかい 25 マス/.test(res) && /たしざんの ベスト 25 マス/.test(res) && /はじめての きろく/.test(res), `${res}｜${q5a.ta.left}`);
  check('第55弾 タイムアタック：ベストは えんざん べつに セーブ（たしざん：25マス・1グリッド）。ひゃくますの だん（先生画面の 列）は かわらない・せいかいの マスは ひゃくますの きろくに 入る',
    JSON.stringify(s6.learn.units.hyaku.ta) === '{"add":{"s":25,"g":1}}' && (s6.learn.units.hyaku.dan ?? 1) === hd0 && s6.learn.units.hyaku.ok === 25 && !tcgWords(res + (await pg.locator('main').innerText())).length, JSON.stringify(s6.learn.units.hyaku));
  await pg.click('[data-key="1"]', { force: true }).catch(() => {}); const q5b = await pk();
  check('第55弾 タイムアタック：おわった あとは マスに 入力 できない（数字の ボタンも ない）', !(await pg.locator('.lq-pad [data-key]').count()) && q5b.ta.ok === 25);
  // ⑥ スーパーフィーバー：さそいは おわった あと（「もういちど」）だけ。はいると つぎの かいは 1マス 4ばい・まちがえると ふつうに もどる
  const cmb = (await st()).learn.combo;
  await pg.click('[data-tanext]'); await pg.locator('#lq-ask').waitFor();
  const askT = await pg.locator('#lq-ask').innerText();
  await pg.click('#lq-ask [data-v="1"]'); await pg.clock.runFor(2000); await pg.locator('#hy-grid').waitFor();
  const q7 = await pk(), p7 = (await st()).pts;
  c = await cur(); await typeIn(c.a); const s7 = await st();
  c = await cur(); await typeIn(wrongOf(c.a)); const q8 = await pk();
  await typeIn(c.a); c = await cur(); const p8 = (await st()).pts; await typeIn(c.a); const s8 = await st();
  check('第55弾 タイムアタック：フィーバー中に おわる →「もういちど」で スーパーフィーバーに さそう（タイムアタックの せつめい）→ はいる：つぎの かいは 1マス 2×4＝8コイン・まちがえると ふつうに もどる（つぎの マスは 2コイン）',
    cmb >= 5 && /スーパーフィーバー/.test(askT) && /4ばい/.test(askT) && q7.hell && q7.tier === 1 && q7.ta.grids === 0 && q7.ta.ok === 0 && q7.ta.left > 179000 && s7.pts === p7 + 8 && !q8.hell && q8.tier === 0 && s8.pts === p8 + 2, JSON.stringify({ cmb, d7: s7.pts - p7, d8: s8.pts - p8 }));
  // とちゅうで もどる → その かいは おしまい（きろく しない）
  await toPick(); await pg.clock.runFor(181000); const s9 = await st();
  check('第55弾 タイムアタック：とちゅうで もどると その かいは おわり（ベストは かわらない・かんそう画面も 出ない）', JSON.stringify(s9.learn.units.hyaku.ta) === '{"add":{"s":25,"g":1}}' && !(await pg.locator('#ta-res').count()) && (await pg.locator('.lq-danpick').count()) === 1, JSON.stringify(s9.learn.units.hyaku.ta));
  // ⑦ ひきざん：こたえが マイナスに ならない・ベストは たしざんと べつ。おそい（すくない）ときは かえない
  const tpB = (await pg.locator('[data-ta=add]').innerText()).replace(/\s+/g, ' ');
  await pg.click('[data-ta=sub]'); await pg.locator('#hy-grid').waitFor();
  const subG = [];
  for (let k = 0; k < 3; k++) { subG.push((await pk()).hyaku); await fillGrid(); }
  await pg.clock.runFor(181000); await pg.locator('#ta-res').waitFor();
  const qs = await pk(), ss = await st(), resS = (await pg.locator('#ta-res').innerText()).replace(/\s+/g, ' ');
  const subOk = subG.every((g) => g.op === '-' && g.rows.every((r) => r >= 10 && r <= 18) && g.cols.every((x) => x >= 1 && x <= 9) && g.rows.every((r) => g.cols.every((x) => r - x >= 0)));
  check('第55弾 タイムアタック ひきざん：グリッドが つぎつぎ かわる（3こ）・こたえは マイナスに ならない（左 10〜18 − 上 1〜9）。ベストは たしざんと べつ（ひきざん 75マス・3グリッド）。だんを えらぶ 画面に ベスト',
    subOk && qs.ta.grids === 3 && qs.ta.ok === 75 && /ひきざんの ベスト 75 マス/.test(resS) && JSON.stringify(ss.learn.units.hyaku.ta) === '{"add":{"s":25,"g":1},"sub":{"s":75,"g":3}}' && /ベスト 25マス/.test(tpB), `${resS}｜${tpB}`);
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor(); await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor();
  await pg.click('[data-ta=sub]'); await pg.locator('#hy-grid').waitFor(); c = await cur(); await typeIn(c.a);
  await pg.clock.runFor(181000); await pg.locator('#ta-res').waitFor();
  const sl = await st(), resL = (await pg.locator('#ta-res').innerText()).replace(/\s+/g, ' ');
  check('第55弾 タイムアタック：ベストより すくない ときは ベストを かえない（ひきざんの ベスト 75 の まま）', sl.learn.units.hyaku.ta.sub.s === 75 && /ひきざんの ベスト 75 マス/.test(resL) && !/こうしん|はじめて/.test(resL), resL);
  // ⑧ セーブの よみなおし：へんな あたいは なおす（まえの セーブ（ta なし）でも よめる）
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  await seed("v.learn.units.hyaku.ta = { add: { s: -3 }, sub: { s: 12.7, g: 'x' }, mul: { s: 5 } };");
  await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor(); await pg.click('[data-ta=add]'); await pg.locator('#hy-grid').waitFor();
  await pg.clock.runFor(181000); await pg.locator('#ta-res').waitFor(); const sf = await st();
  check('第55弾 タイムアタック：セーブの へんな あたいは なおす（マイナス・しらない えんざんは すてる・はした は きりすて）', JSON.stringify(sf.learn.units.hyaku.ta) === '{"sub":{"s":12,"g":0},"add":{"s":0,"g":0}}', JSON.stringify(sf.learn.units.hyaku.ta));
  await pg.close();
  // ⑨ iPad よこ：1画面・タップの かさなり なし
  const ip = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  await ip.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  ip.on('pageerror', (e) => errors.push(e.message));
  await ip.goto(url); await ip.locator('.oripa-doors').waitFor();
  await ip.click('.oripa-doors [data-go=learn]'); await ip.locator('.lq-menu').waitFor();
  await ip.click('[data-dpick=hyaku]'); await ip.locator('.lq-danpick').waitFor(); await ip.click('[data-ta=sub]'); await ip.locator('#hy-grid').waitFor(); await ip.waitForTimeout(450);
  const ipsh = await ip.evaluate(() => document.scrollingElement.scrollHeight), iptp = await tapOverlaps(ip);
  await ip.screenshot({ path: `${out}/oripa_55_ipad.png` });
  check('第55弾 タイムアタック iPad よこ：1画面・タップの かさなり なし', ipsh <= 820 && !iptp.pairs.length && !iptp.near.length, JSON.stringify({ ipsh, tp: iptp.pairs.concat(iptp.near).map((x) => `${x.a}×${x.b}`) }));
  await ip.close();
}
// ---- 第56弾：ひゃくます さかさま・あなうめ（U1〜U5。マスの こたえから じくの かずを あてる。docs/SANSU_ORIPA.md 56章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const seed = async (src) => { await pg.evaluate(([k, s]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', s)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, src]); await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); };
  const pk = () => pg.evaluate(() => window.__oripaTest.peek());
  const keyAns = (g, k) => (k[0] === 'r' ? g.rows[+k.slice(1)] : k[0] === 'c' ? g.cols[+k.slice(1)] : (([i, j]) => (g.op === '+' ? g.rows[i] + g.cols[j] : g.rows[i] - g.cols[j]))(k.split('-').map(Number)));
  const wrongOf = (a) => (String(a + 1).length === String(a).length ? a + 1 : a - 1);
  const typeIn = async (v) => { for (const ch of String(v)) await pg.click(`[data-key="${ch}"]`); };
  const closeUp = async () => { await pg.waitForTimeout(450); if (await pg.locator('#lq-up').count()) await pg.click('#lq-up'); };
  const cur = async () => { const q = await pk(); return { q, g: q.hyaku, k: q.hyaku.sel, a: keyAns(q.hyaku, q.hyaku.sel) }; };
  const fillAll = () => pg.evaluate(() => { for (let s = 0; s < 400; s++) { const q = window.__oripaTest.peek(); if (q.done) break; const g = q.hyaku, k = g.sel, a = k[0] === 'r' ? g.rows[+k.slice(1)] : k[0] === 'c' ? g.cols[+k.slice(1)] : (([i, j]) => (g.op === '+' ? g.rows[i] + g.cols[j] : g.rows[i] - g.cols[j]))(k.split('-').map(Number)); if (g.ng[k]) document.querySelector('[data-del]').click(); for (const ch of String(a)) document.querySelector(`[data-key="${ch}"]`).click(); document.getElementById('lq-up')?.click(); } });
  const pickU = async (d) => { if (await pg.locator('[data-menu]').count()) { await pg.locator('[data-menu]').first().click(); await pg.locator('.lq-menu').waitFor(); } await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor(); await pg.click(`[data-udan="${d}"]`); await pg.locator('#hy-grid').waitFor(); };
  // ① 入口：ひゃくますの「だんを えらぶ」に「さかさま・あなうめ（U1〜U5）」。はじめから えらべる（かぎ なし）。まえの セーブ（u なし）でも U1 から
  await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  await seed('delete v.learn.units.hyaku; v.learn.combo = 0; v.lgate = { ...(v.lgate || {}), mul: 0 };');
  await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor();
  const up0 = await pg.evaluate(() => ({ sec: document.querySelector('#lq-usec')?.textContent || '', b: [...document.querySelectorAll('[data-udan]')].map((b) => b.textContent.replace(/\s+/g, ' ')), lock: document.querySelectorAll('.lq-udans .lock').length }));
  await pg.locator('#lq-usec').scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${out}/oripa_56_pick.png` });
  check('第56弾 さかさま・あなうめ：ひゃくますの だんを えらぶ 画面に「さかさま・あなうめ（U1〜U5）」。かけざんが まだでも はじめから えらべる（かぎ なし）。だんの せつめい',
    /さかさま・あなうめ（U1〜U5）/.test(up0.sec) && up0.b.length === 5 && !up0.lock && /U1.*5×5 たしざん さかさま/.test(up0.b[0]) && /U2.*7×7 たしざん さかさま/.test(up0.b[1]) && /U3.*5×5 たしざん あなうめ/.test(up0.b[2]) && /U4.*7×7 ひきざん さかさま/.test(up0.b[3]) && /U5.*10×10 たしざん さかさま/.test(up0.b[4]), JSON.stringify(up0.b));
  await pg.click('.lq-danpick [data-back]'); await pg.locator('.lq-menu').waitFor();
  const c0 = (await st()).pts, hd0 = (await st()).learn.units.hyaku?.dan ?? 1;
  // ② U1 さかさま：マスの こたえは ぜんぶ 出て いて、左の じくが ？（ボタン）。上の じくは 出て いる
  await pickU(1); await pg.waitForTimeout(400);
  const q0 = await pk(), g0 = q0.hyaku;
  const v0 = await pg.evaluate(() => ({ giv: [...document.querySelectorAll('#hy-grid .hy-x.giv')].map((e) => +e.textContent), cellBtn: document.querySelectorAll('#hy-grid button.hy-x').length, q: [...document.querySelectorAll('#hy-grid .hy-left.hy-q')].map((e) => e.textContent), top: [...document.querySelectorAll('#hy-grid .hy-top')].map((e) => +e.textContent), chip: document.querySelector('#lq-dan')?.textContent, h2: document.querySelector('.lq-top h2')?.textContent || '', coin: document.querySelector('#lq-dcoin')?.textContent || '' }));
  const givOk = v0.giv.length === 25 && v0.giv.every((a, p) => a === g0.rows[Math.floor(p / 5)] + g0.cols[p % 5]);
  check('第56弾 さかさま U1：5×5 の マスの こたえが ぜんぶ 出て いて、左の じくが ぜんぶ ？（えらべる ボタン）。上の じくは 出て いる。さいしょは 左の いちばん 上を えらぶ・じく 1つ 4コイン',
    q0.mode === 'hyakuU' && q0.dan === 1 && g0.kind === 'rev' && givOk && v0.cellBtn === 0 && v0.q.join('') === '？？？？？' && v0.top.join() === g0.cols.join() && v0.chip === 'U1' && /さかさま/.test(v0.h2) && g0.sel === 'r0' && /じく 1つ 4コイン/.test(v0.coin), JSON.stringify(v0));
  await pg.screenshot({ path: `${out}/oripa_56_u1.png` });
  // ③ じくの 入力と はんてい：せいかい → みどりで ロック（かずが 出る）・つぎの じくへ・コイン 4・れんぞく。まちがい → 赤（なおせる・コイン なし）
  let c = await cur(); await typeIn(c.a);
  const q1 = await pk(), s1 = await st(), cls1 = await pg.locator('[data-hyc="r0"]').getAttribute('class'), t1 = await pg.locator('[data-hyc="r0"]').innerText();
  check('第56弾 さかさま：じくの せいかい（こたえ − 上の じく）は その場で みどりで ロック（じくの かずが 出る）・つぎの じくへ。さいしょの 入力で せいかい → コイン 4（マス 2つ ぶん）・れんぞく 1',
    q1.hyaku.fix.r0 && /\bok\b/.test(cls1) && +t1 === g0.rows[0] && q1.hyaku.sel === 'r1' && s1.pts === c0 + 4 && s1.learn.combo === 1 && q1.hyaku.firstOk === 1 && s1.learn.units.hyaku.ok === 1, JSON.stringify({ cls1, t1, d: s1.pts - c0 }));
  c = await cur(); await typeIn(wrongOf(c.a));
  const q2 = await pk(), s2 = await st(), cls2 = await pg.locator('[data-hyc="r1"]').getAttribute('class');
  await typeIn(c.a); const q3 = await pk(), s3 = await st();
  check('第56弾 さかさま：じくの まちがいは 赤（なおせる・れんぞく 0・コイン なし）→ なおして せいかいで みどり（コイン・れんぞくは つかない）',
    q2.hyaku.ng.r1 && !q2.hyaku.fix.r1 && /\bng\b/.test(cls2) && s2.learn.combo === 0 && s2.pts === s1.pts && q3.hyaku.fix.r1 && s3.pts === s1.pts && q3.hyaku.firstOk === 1, cls2);
  await pg.evaluate(() => window.__oripaTest.poke({ combo: 4 }));
  c = await cur(); const p5 = (await st()).pts; await typeIn(c.a); await closeUp(); const s5 = await st();
  check('第56弾 さかさま：フィーバーの ばいりつ（れんぞく 5 → じく 1つ 4×2＝8コイン）', s5.pts === p5 + 8, `${s5.pts - p5}`);
  const tp = await tapOverlaps(pg), nv = await navCheck(pg);
  check('第56弾 さかさま スマホ たて：タップの かさなり なし', !tp.pairs.length && !tp.near.length && nv.ok, JSON.stringify({ tp: tp.pairs.concat(tp.near).map((x) => `${x.a}×${x.b}`), nv: nv.why }));
  // ④ ぜんぶ あてる → かんそう画面（タイム・さいしょで せいかい ○ / 5 こ・U1の ベスト）。ベストは U の だんごとに セーブ
  await fillAll(); await closeUp(); await pg.locator('#hy-res').waitFor();
  const q7 = await pk(), s7 = await st(), res = (await pg.locator('#hy-res').innerText()).replace(/\s+/g, ' ');
  await pg.screenshot({ path: `${out}/oripa_56_done.png` });
  const h7 = s7.learn.units.hyaku;
  check('第56弾 さかさま：ぜんぶ あてると かんそう画面（ぜんぶ できた・タイム・さいしょで せいかい 4 / 5 こ・U1の ベスト はじめての きろく）。ベストタイムは U の だんごとに セーブ（たしざん・かけざんとは べつ）',
    q7.done && /ぜんぶ できた/.test(res) && /4 \/ 5 こ/.test(res) && /U1の ベスト/.test(res) && /はじめての きろく/.test(res) && h7.u.bt[1] === q7.hyaku.time && q7.hyaku.time > 0 && JSON.stringify(h7.bt) === '{}' && JSON.stringify(h7.k.bt) === '{}' && h7.ser === 'U', `${res}｜${JSON.stringify(h7.u)}`);
  check('第56弾 さかさま：先生画面の「ひゃくます」（たしざんの だん）は かわらない・あてた じくは ひゃくますの せいかいの かずに 入る・TCGの ことば なし',
    (h7.dan ?? 1) === hd0 && h7.ok === 4 && !tcgWords(res + (await pg.locator('main').innerText())).length, JSON.stringify({ dan: h7.dan, ok: h7.ok }));
  // よみなおしても のこる・メニューの ひゃくますは さいごの U で つづきから
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  const rowU = (await pg.locator('[data-unit=hyaku]').innerText()).replace(/\s+/g, ' '), s8 = await st();
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor(); const q8 = await pk();
  check('第56弾 さかさま：よみなおしても ベストが のこる。メニューの ひゃくますは さいごに えらんだ さかさま（U1・ベスト）で つづきから',
    s8.learn.units.hyaku.u.bt[1] === q7.hyaku.time && /U1/.test(rowU) && /さかさま/.test(rowU) && /ベスト/.test(rowU) && q8.mode === 'hyakuU' && q8.dan === 1, rowU);
  // ベストより おそい ときは かえない
  await pg.click('[data-menu]'); await seed("Object.assign(v.learn.units.hyaku.u, { dan: 1, up: 0, dn: 0, bt: { 1: 1 } });");
  await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor(); await fillAll(); await closeUp(); await pg.locator('#hy-res').waitFor();
  const qa = await pk(), sa = await st(), resA = (await pg.locator('#hy-res').innerText()).replace(/\s+/g, ' ');
  check('第56弾 さかさま：ベストより おそい ときは ベストを かえない', qa.dan === 1 && !qa.hyaku.rec && sa.learn.units.hyaku.u.bt[1] === 1 && !/こうしん|はじめて/.test(resA), resA);
  // ⑤ U3 あなうめ：左と 上の じくが 1つずつ ？。その ぎょう・れつの マスが 2つずつ 出て いる。じくを あてる まで その ぎょう・れつの マスは えらべない
  await pickU(3); await pg.evaluate(() => window.__oripaTest.poke({ combo: 0 })); await pg.waitForTimeout(400);
  const qA = await pk(), gA = qA.hyaku, [hr] = gA.hide.r, [hc] = gA.hide.c;
  const vA = await pg.evaluate(() => ({ q: [...document.querySelectorAll('#hy-grid .hy-q')].map((e) => (e.classList.contains('hy-left') ? 'L' : 'T') + e.dataset.hyc), giv: [...document.querySelectorAll('#hy-grid .hy-x.giv')].length, wait: [...document.querySelectorAll('#hy-grid .hy-x.wait')].map((e) => e.dataset.hyc) }));
  const waitK = (() => { for (let j = 0; j < 5; j++) if (j !== hc && !gA.giv[`${hr}-${j}`]) return `${hr}-${j}`; })();
  await pg.click(`[data-hyc="${waitK}"]`); await pg.waitForTimeout(200);
  const qW = await pk(), popW = await pg.evaluate(() => document.body.innerText.includes('さきに ？の じくの かずを あてよう'));
  await pg.screenshot({ path: `${out}/oripa_56_ana.png` });
  check('第56弾 あなうめ U3：5×5・左と 上の じくが 1つずつ ？・その ぎょう・れつの マスが 2つずつ 出て いる。じくを あてるまで その ぎょう・れつの マスは えらべない（あんないが 出る）',
    qA.mode === 'hyakuU' && qA.dan === 3 && gA.kind === 'ana' && [...vA.q].sort().join() === `Lr${hr},Tc${hc}` && vA.giv === 4 && vA.wait.includes(waitK) && vA.wait.length === 5 && qW.hyaku.sel === `r${hr}` && popW, JSON.stringify({ vA, waitK, hr, hc }));
  // 左の じく（出て いる マス − 上）→ 上の じく（出て いる マス − 左）→ のこりの マス（2コイン）
  const pA = (await st()).pts;
  c = await cur(); await typeIn(c.a); const qB = await pk(), sB = await st();
  c = await cur(); await typeIn(c.a); const qC = await pk(), sC = await st();
  c = await cur(); await typeIn(c.a); const sD = await st(), qD = await pk();
  check('第56弾 あなうめ：かくれた 左の じく → 上の じくの じゅんに あてる（それぞれ 4コイン）。あてると その ぎょう・れつの マスが えらべる・のこりの マスは 1マス 2コイン',
    qB.hyaku.fix[`r${hr}`] && qB.hyaku.sel === `c${hc}` && sB.pts === pA + 4 && qC.hyaku.fix[`c${hc}`] && sC.pts === sB.pts + 4 && !/\bwait\b/.test(await pg.locator(`[data-hyc="${waitK}"]`).getAttribute('class')) && qD.hyaku.fix[qC.hyaku.sel] && sD.pts === sC.pts + 2, JSON.stringify({ b: sB.pts - pA, c: sC.pts - sB.pts, d: sD.pts - sC.pts }));
  await fillAll(); await closeUp(); await pg.locator('#hy-res').waitFor();
  const qE = await pk(), sE = await st(), resE = (await pg.locator('#hy-res').innerText()).replace(/\s+/g, ' ');
  check('第56弾 あなうめ：じく 2つ ＋ のこりの マス 21 を ぜんぶ とくと かんそう画面（○ / 23 こ・U3の ベスト）。ベストは U3 に セーブ', qE.done && /23 \/ 23 こ/.test(resE) && /U3の ベスト/.test(resE) && sE.learn.units.hyaku.u.bt[3] === qE.hyaku.time, resE);
  // ⑥ U4 ひきざん さかさま：左の じく（10〜18）＝ こたえ ＋ 上。2けたを 入れて はんてい
  await pickU(4); const qF = await pk(), gF = qF.hyaku;
  c = await cur(); await typeIn(String(c.a)[0]); const qF1 = await pk(); await typeIn(String(c.a)[1]); const qF2 = await pk();
  check('第56弾 さかさま U4：7×7 ひきざん・左の じくは 10〜18（こたえ ＋ 上）。2けたは 2つ 入れてから はんてい',
    gF.kind === 'rev' && gF.op === '-' && gF.n === 7 && gF.rows.every((r) => r >= 10 && r <= 18) && gF.rows.every((r, i) => gF.cols.every((x, j) => r - x >= 0)) && !qF1.hyaku.fix.r0 && !qF1.hyaku.ng.r0 && qF1.hyaku.inp.r0 === String(c.a)[0] && qF2.hyaku.fix.r0, JSON.stringify(gF.rows));
  // ⑦ U5 10×10：スマホで 1画面・タップの かさなり なし
  await pickU(5); await pg.waitForTimeout(450);
  const qG = await pk(), shG = await pg.evaluate(() => document.scrollingElement.scrollHeight), tpG = await tapOverlaps(pg);
  await pg.screenshot({ path: `${out}/oripa_56_u5.png` });
  check('第56弾 さかさま U5：10×10 たしざん（0〜9）・左の じく 10こを あてる。スマホでも 1画面・タップの かさなり なし', qG.hyaku.n === 10 && qG.hyaku.kind === 'rev' && Object.keys(qG.hyaku.giv).length === 100 && shG <= 844 && !tpG.pairs.length && !tpG.near.length, JSON.stringify({ shG, tp: tpG.pairs.concat(tpG.near).map((x) => `${x.a}×${x.b}`) }));
  // たしざんの だんを えらぶと たしざんに もどる（U の すすみは のこる）
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor(); await pg.click('[data-dpick=hyaku]'); await pg.locator('.lq-danpick').waitFor(); await pg.click('.lq-dans [data-dan="1"]'); await pg.locator('#hy-grid').waitFor();
  const qH = await pk(), sH = await st();
  check('第56弾 さかさま・あなうめ：たしざんの だん（H1）を えらぶと ふつうの ひゃくますに もどる（U の すすみは のこる）', qH.mode === 'hyaku' && !qH.hyaku.kind && sH.learn.units.hyaku.ser === 'H' && sH.learn.units.hyaku.u.dan === 5, JSON.stringify(sH.learn.units.hyaku.u));
  await pg.close();
  // ⑧ iPad よこ：U5（10×10）・U3 が 1画面・タップの かさなり なし
  const ip = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  await ip.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  ip.on('pageerror', (e) => errors.push(e.message));
  await ip.goto(url); await ip.locator('.oripa-doors').waitFor(); await ip.click('.oripa-doors [data-go=learn]'); await ip.locator('.lq-menu').waitFor();
  const ipr = [];
  for (const d of [5, 3]) {
    await ip.click('[data-dpick=hyaku]'); await ip.locator('.lq-danpick').waitFor(); await ip.click(`[data-udan="${d}"]`); await ip.locator('#hy-grid').waitFor(); await ip.waitForTimeout(450);
    ipr.push({ d, sh: await ip.evaluate(() => document.scrollingElement.scrollHeight), tp: await tapOverlaps(ip) });
    await ip.screenshot({ path: `${out}/oripa_56_ipad${d}.png` });
    await ip.click('[data-menu]'); await ip.locator('.lq-menu').waitFor();
  }
  check('第56弾 さかさま・あなうめ iPad よこ：U5・U3 が 1画面・タップの かさなり なし', ipr.every((x) => x.sh <= 820 && !x.tp.pairs.length && !x.tp.near.length), JSON.stringify(ipr.map((x) => ({ d: x.d, sh: x.sh, tp: x.tp.pairs.concat(x.tp.near).map((y) => `${y.a}×${y.b}`) }))));
  await ip.close();
}
// ---- 第57弾：ミニイベント（先生が つくった「○日〜○日、○○を とくと コイン ○ばい」。単体版では ない。#dbg で いれて しらべる。docs/SANSU_ORIPA.md 57章）----
{
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const pk = () => pg.evaluate(() => window.__oripaTest.peek());
  const jst = (n = 0) => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
  const md = (d) => `${+d.slice(5, 7)}月${+d.slice(8, 10)}日`;
  const setEv = (rows) => pg.evaluate((r) => window.__oripaTest.ev({ rows: r, today: '', now: Date.now() }), rows);
  const home = async () => { if (await pg.locator('.lq-menu [data-back]').count()) await pg.click('.lq-menu [data-back]'); else { await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); await pg.click('.lq-menu [data-back]'); } await pg.locator('.oripa-doors').waitFor(); };
  const menu = async () => { if (await pg.locator('[data-menu]').count()) { await qReady(); await pg.locator('[data-menu]').first().click(); } else await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); };
  const qReady = async () => { for (let i = 0; i < 120; i++) { if (await pg.locator('#lq-up').count()) await pg.click('#lq-up').catch(() => {}); const q = await pk(); if (q && !q.busy && !q.spin && !q.done && !q.word && q.ans != null && (await pg.locator('[data-ent]').count()) && !(await pg.locator('#lq-ask').count())) return q; await pg.waitForTimeout(80); } return pk(); };
  const solve = async () => { const q = await qReady(); const c = (await st()).learn.combo; for (const d of String(q.ans)) await pg.click(`[data-key="${d}"]`); const p0 = (await st()).pts; await pg.click('[data-ent]'); await pg.waitForTimeout(250); return { q, combo: c, d: (await st()).pts - p0 }; };
  // ① 単体版（GAS で ない）：イベントは ない
  const b0 = await pg.locator('#oripa-ev').count(), e0 = await pg.evaluate(() => window.__oripaTest.evPeek());
  check('第57弾 ミニイベント：単体版（サーバーに つながって いない）では イベントは ない（バナー なし）', b0 === 0 && !e0.rows.length && e0.today === '', JSON.stringify(e0));
  // ② やって いる イベント：ホームに バナー「イベントちゅう！ ○○ を とくと コイン ○ばい（○月○日まで）」
  await setEv([{ id: 'a1', u: 'add', s: jst(-1), e: jst(2), n: 3 }, { id: 'f1', u: 'mul', s: jst(1), e: jst(3), n: 10 }]);
  await home();
  const ban = (await pg.locator('#oripa-ev').innerText().catch(() => '')).replace(/\s+/g, ' ');
  await pg.screenshot({ path: `${out}/oripa_57_home.png` });
  check('第57弾 ミニイベント：やって いる ときは ホームに バナー「イベントちゅう！ たしざん を とくと コイン 3ばい（○月○日まで）」。これからの イベント（かけざん）は まだ 出さない・TCGの ことば なし',
    ban.includes(`イベントちゅう！ たしざん を とくと コイン 3ばい（${md(jst(2))}まで）`) && !/かけざん/.test(ban) && !tcgWords(ban).length, ban);
  // ③ がくしゅうの メニューと もんだい画面にも ばいりつ
  await menu();
  const rowAdd = (await pg.locator('[data-unit=add]').innerText()).replace(/\s+/g, ' '), rowMul = (await pg.locator('[data-unit=mul]').innerText()).replace(/\s+/g, ' ');
  await pg.evaluate(() => window.__oripaTest.cross(0));
  await pg.click('[data-unit=add]'); await pg.locator('#lq-board').waitFor();
  const q0 = await qReady(), chip = await pg.locator('#lq-ev').innerText().catch(() => ''), dc = (await pg.locator('#lq-dcoin').textContent()).replace(/\s+/g, ' '); // スマホの はばでは（）の 中は かくれる
  await pg.screenshot({ path: `${out}/oripa_57_unit.png` });
  check('第57弾 ミニイベント：がくしゅうの メニューの たしざんに「イベント コイン 3ばい」（ほかの たんげんには ない）。もんだい画面にも しるしと「せいかいすると ○コイン（○×イベント3ばい）」',
    /イベント コイン 3ばい/.test(rowAdd) && !/イベント/.test(rowMul) && /イベント コイン 3ばい/.test(chip) && dc.includes(`${danCoin(q0.dan) * multOf(q0, 1) * 3}`) && /イベント3ばい/.test(dc), `${rowAdd}｜${chip}｜${dc}`);
  // ④ せいかいの コイン：きほん × ばいりつ（フィーバー など）× イベント
  const r1 = await solve();
  check('第57弾 ミニイベント：せいかいの コインが イベントの ばいりつで ふえる（きほん × ばいりつ × 3）', r1.d === danCoin(r1.q.dan) * multOf(r1.q, r1.combo + 1) * 3, `${r1.d} q.dan=${r1.q.dan} combo=${r1.combo}`);
  await qReady(); await pg.evaluate(() => window.__oripaTest.poke({ combo: 4 }));
  const r2 = await solve(), gp2 = (await st()).gp;
  check('第57弾 ミニイベント：フィーバー（5れんぞく 2ばい）の あとに イベント 3ばい（きほん × 2 × 3）', r2.d === danCoin(r2.q.dan) * multOf(r2.q, 5) * 3 && multOf(r2.q, 5) >= 2, `${r2.d} q.dan=${r2.q.dan} lucky=${r2.q.lucky}`);
  // ⑤ かさなった ときは 大きい ほう だけ（2ばい と 5ばい → 5ばい）
  await setEv([{ id: 'a2', u: 'add', s: jst(0), e: jst(0), n: 2 }, { id: 'a3', u: 'add', s: jst(-2), e: jst(1), n: 5 }]);
  await pg.evaluate(() => window.__oripaTest.poke({ combo: 0 }));
  const r3 = await solve();
  check('第57弾 ミニイベント：おなじ たんげんで かさなった ときは 大きい ばいりつ だけ（5ばい。2×5 に しない）', r3.d === danCoin(r3.q.dan) * multOf(r3.q, 1) * 5, `${r3.d}`);
  // ⑥ 端末の 時計を かえても かわらない（サーバーの 時刻 ＋ たった 時間）
  await pg.evaluate(() => { const r = Date.now; Date.now = () => r() + 30 * 86400e3; });
  const r4 = await solve();
  await pg.evaluate(() => { const r = Date.now; Date.now = () => r() - 30 * 86400e3; });
  check('第57弾 ミニイベント：端末の 時計を 30日 すすめても イベントは そのまま（サーバーの 日づけで きめる）', r4.d === danCoin(r4.q.dan) * multOf(r4.q, r4.combo + 1) * 5, `${r4.d}`);
  // ⑦ きかんの そと（もう おわった・まだ はじまって いない）：ふつうの コイン・バナーも しるしも ない
  await setEv([{ id: 'o1', u: 'add', s: jst(-5), e: jst(-1), n: 10 }, { id: 'o2', u: 'add', s: jst(1), e: jst(5), n: 10 }]);
  await pg.evaluate(() => window.__oripaTest.poke({ combo: 0 }));
  const r5 = await solve(), chip5 = await pg.locator('#lq-ev').count();
  check('第57弾 ミニイベント：きかんの そと（きのうまで・あしたから）は ふつうの コイン・しるし なし', r5.d === danCoin(r5.q.dan) * multOf(r5.q, 1) && !chip5, `${r5.d}`);
  await menu(); await home();
  check('第57弾 ミニイベント：きかんの そとは ホームの バナーも ない', !(await pg.locator('#oripa-ev').count()));
  // ⑧ ひゃくます（タイムアタックなど の けいれつも）は「ひゃくます」の イベント。せいちょうポイントは かけない
  await setEv([{ id: 'h1', u: 'hyaku', s: jst(0), e: jst(0), n: 2 }]);
  await menu(); await pg.click('[data-unit=hyaku]'); await pg.locator('#hy-grid').waitFor();
  const hc = await pg.locator('#lq-ev').innerText().catch(() => ''), hd = (await pg.locator('#lq-dcoin').textContent()).replace(/\s+/g, ' ');
  check('第57弾 ミニイベント：ひゃくますの もんだい画面にも しるし（1マス 2コイン → 4コイン）', /イベント コイン 2ばい/.test(hc) && /1マス 4コイン/.test(hd), `${hc}｜${hd}`);
  check('第57弾 ミニイベント：せいちょうポイントは イベントで ふえない', (await st()).gp === gp2);
  await pg.evaluate(() => window.__oripaTest.evClear());
  await pg.close();
}
// ---- 第58弾：たびびとの ちょうせん（単体版では あいことばは つかえない。#dbg で セーブに 1じかんを 入れて しらべる。docs/SANSU_ORIPA.md 58章）----
{
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; window.__tabiCutMs = 80; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const sheetT = () => pg.evaluate(() => document.querySelector('#sheet:not([hidden]) .sheet-title')?.textContent || '');
  const sheetOk = async () => { for (let i = 0; i < 20 && !(await pg.locator('#sheet:not([hidden]) button').count()); i++) await pg.waitForTimeout(100); const t = await sheetT(); await pg.locator('#sheet:not([hidden]) button').first().click(); await pg.waitForTimeout(200); return t; };
  const tabi = (t) => pg.evaluate((x) => { window.__tabiTest.set(x); window.__tabiTest.home(); }, t);
  const log = () => pg.evaluate(() => (globalThis.__tabiLog || []).map((x) => `${x.npc}:${x.scene}`));
  // ① 単体版：あいことば（ひらがな）は つかえない（サーバーが ない）。かなの キーボードも 出さない
  await pg.click('.oripa-doors [data-go=gate]'); await pg.locator('main.pop-gate').waitFor();
  const kb0 = await pg.locator('[data-kb]').count();
  await pg.evaluate(() => { for (const k of 'あかいねこ') document.dispatchEvent(new KeyboardEvent('keydown', { key: k })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); });
  await pg.waitForTimeout(200);
  const e0 = await pg.locator('.pop-err').getAttribute('data-err').catch(() => '');
  check('第58弾 たびびと：単体版では あいことば（ひらがな）は つかえない（かなの キーボード なし・「サーバーに つながって いる ときだけ」）', kb0 === 0 && e0 === 'tbgas' && !(await st()).tabi, e0);
  await pg.click('[data-back]');
  // ② 1じかんの あいだ だけ ホームに パネル（のこり 時間）。TCGの ことば なし
  const now = await pg.evaluate(() => Date.now());
  check('第58弾 たびびと：あそべる 時間で ない ときは ホームに パネルが ない', !(await pg.locator('[data-go=tabi]').count()));
  await tabi({ until: now + 3600e3, seen: now, got: ['a:1'], wins: {} });
  const pnl = (await pg.locator('[data-go=tabi]').innerText().catch(() => '')).replace(/\s+/g, ' ');
  check('第58弾 たびびと：あそべる 1じかんは ホームに「たびびとの ちょうせん」（のこり ○ふん）・TCGの ことば なし', /たびびとの ちょうせん/.test(pnl) && /のこり 60ふん/.test(pnl) && !tcgWords(pnl).length, pnl);
  // ③ デッキ：色 → 3しゅるい（こうかの 文が 出る）→ 10しゅるい × 2
  const w0 = Object.entries((await st()).cards).filter(([id, n]) => n > 0 && BY_ID[id]?.color === 'W' && !BY_ID[id].basic).length; // はじめの デッキの 白の カード（w0しゅるい）
  await pg.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.cards = { ...s.cards, WU01: 1, U08: 1, U40: 1, U17: 1, U37: 1 }; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  await pg.click('[data-go=tabi]'); await pg.locator('main.tb-menu').waitFor();
  const m0 = (await pg.locator('main').innerText()).replace(/\s+/g, ' ');
  check('第58弾 たびびと：メニュー（のこり 時間・たびびと 4人・★0／3・デッキが ない うちは えらべない）', /のこり 5\dふん|のこり 60ふん/.test(m0) && (await pg.locator('[data-npc]').count()) === 4 && (await pg.locator('[data-npc]:disabled').count()) === 4 && /★0／3/.test(m0), m0.slice(0, 120));
  await pg.click('[data-build]'); await pg.locator('.tb-cols').waitFor();
  const colW = await pg.locator('[data-col=W]').innerText(), colU = await pg.locator('[data-col=U]').innerText();
  check('第58弾 たびびと：多色（白青）の カードは 白にも 青にも かぞえる', colW.replace(/\s+/g, ' ').includes(`もって いる ${w0 + 1}しゅるい`) && /もって いる 5しゅるい/.test(colU.replace(/\s+/g, ' ')), `${colW} / ${colU}`.replace(/\s+/g, ' '));
  await pg.click('[data-col=U]'); await pg.locator('main.tb-pick').waitFor();
  const full = await pg.evaluate(() => [...document.querySelectorAll('.tb-pool .card')].filter((e) => !e.classList.contains('plain')).length);
  check('第58弾 たびびと：この モードでは カードの こうかを ぜんぶ 出す（plain で ない）', full === 5 && (await pg.locator('.tb-pool .card.plain').count()) === 0, String(full));
  await pg.click('[data-info="U08"]'); await pg.waitForTimeout(200);
  const sh = await pg.evaluate(() => { const c = document.querySelector('#sheet:not([hidden])').cloneNode(true); c.querySelectorAll('rt').forEach((r) => r.remove()); return c.textContent.replace(/\s+/g, ''); });
  await sheetOk();
  check('第58弾 たびびと：「？」で カードの こうかの 文を ぜんぶ 見られる', !!ruleBit('U08') && sh.includes(ruleBit('U08')), ruleBit('U08'));
  for (const id of ['WU01', 'U08', 'U40']) await pg.click(`[data-pick="${id}"]`);
  await pg.click('[data-make]'); await sheetOk(); await pg.locator('main.tb-menu').waitFor();
  const d1 = (await st()).tabi.deck;
  check('第58弾 たびびと：えらんだ 3しゅるい ＋ もって いる のこり 2しゅるい ＋ 青の きほんカード 5しゅるい（2まいずつ 20まい）', d1.col === 'U' && ['WU01', 'U08', 'U40'].every((id) => d1.ids.includes(id)) && d1.ids.filter((id) => id === 'TB12').length === 5 && d1.basic === 5 && (await pg.locator('.tb-dc').count()) === 10, JSON.stringify(d1));
  await pg.click('[data-build]'); await pg.click('[data-col=W]'); await pg.click('[data-pick="WU01"]');
  for (const b of (await pg.locator('[data-pick]:not([data-pick="WU01"])').all()).slice(0, 2)) await b.click();
  await pg.click('[data-make]'); await sheetOk(); await pg.locator('main.tb-menu').waitFor();
  const d2 = (await st()).tabi.deck;
  check('第58弾 たびびと：色を かえて つくりなおせる（白：多色の WU01 も えらべる・たりない ぶんは 白の きほんカード）', d2.col === 'W' && d2.ids[0] === 'WU01' && d2.basic === Math.max(0, 10 - (w0 + 1)) && d2.ids.filter((id) => id === 'TB11').length === d2.basic, JSON.stringify(d2));
  // ④ しょうぶ：えらんだ とき・はじめの カットイン（たびびとの 絵 ＋ せりふ）→ 本編の バトル
  await pg.evaluate(() => { window.__tabiCutMs = 4000; });
  await pg.click('[data-npc=jace]');
  await pg.locator('#tabi-cut[data-scene=pick]').waitFor();
  const cut = await pg.evaluate(() => { const c = document.getElementById('tabi-cut'); return { img: c.querySelector('img')?.naturalWidth || 0, who: c.querySelector('.tc-who').textContent, line: c.querySelector('.tc-line').textContent }; });
  await pg.screenshot({ path: `${out}/oripa_58_cut.png` });
  await pg.locator('#tabi-cut').click(); await pg.evaluate(() => { window.__tabiCutMs = 80; });
  check('第58弾 たびびと：えらんだ ときの カットイン（ジェイスの 絵・名前・せりふ）・タップで とじる', cut.img > 0 && cut.who === 'ジェイス' && cut.line.length > 5 && !(await pg.locator('#tabi-cut').count()), JSON.stringify(cut));
  const vs = await sheetT();
  await sheetOk();
  await pg.locator('.battle').waitFor(); await pg.waitForTimeout(600);
  const bt = (await pg.locator('.bt-title').innerText()).replace(/\s+/g, ' ');
  check('第58弾 たびびと：しょうぶ → 本編の バトル（あいて ジェイス）・はじめの カットイン', /ジェイスと しょうぶ/.test(vs) && /ジェイス/.test(bt) && (await log()).join() === 'jace:pick,jace:start', `${vs} ${bt} ${(await log()).join()}`);
  await pg.screenshot({ path: `${out}/oripa_58_battle.png` });
  // ⑤ バトルの とちゅうで 1じかんが おわっても、その バトルは つづく（かったら ほうしゅうも もらえる）→ おわった あと メニューで「じかん おわり」
  await pg.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); window.__tabiTest.set({ ...s.tabi, until: Date.now() - 1000 }); }, KEY);
  await pg.waitForTimeout(1500);
  const still = await pg.locator('.battle').count();
  const gp0 = (await st()).gp;
  await pg.evaluate(() => { window.__tabiTest.end('jace', true); });
  const t1 = await sheetOk(); const t2 = await sheetOk();
  const s5 = await st();
  check('第58弾 たびびと：とちゅうで 時間に なっても バトルは つづく・かったら GP ＋2・そのあと「じかん おわり」で ホームへ', still === 1 && t1 === 'かった！' && t2 === 'じかん おわり' && s5.gp === gp0 + 2 && s5.tabi.wins.jace === 1 && (await pg.locator('.oripa-doors').count()) === 1 && !(await pg.locator('[data-go=tabi]').count()), `${still} ${t1} ${t2} ${s5.gp - gp0}`);
  // ⑥ 3回 かつと 分身の レジェンド（ずっと のこる・バインダーにも）・★3／3。コインは ふえない
  await tabi({ ...s5.tabi, until: Date.now() + 3600e3, seen: Date.now() });
  await pg.click('[data-go=tabi]'); await pg.locator('main.tb-menu').waitFor();
  const pts0 = (await st()).pts, gp1 = (await st()).gp;
  await pg.evaluate(() => { window.__tabiTest.end('jace', true); }); await sheetOk(); await pg.locator('main.tb-menu').waitFor();
  await pg.evaluate(() => { window.__tabiTest.end('jace', true); });
  const k1 = await sheetOk();
  await pg.locator('#tabi-cut[data-scene=legend], .sheet .tb-legend').first().waitFor().catch(() => {});
  const k2 = await sheetOk(); await pg.locator('main.tb-menu').waitFor();
  const s6 = await st(), star = (await pg.locator('[data-npc=jace] .tb-star').innerText()).replace(/\s+/g, ' ');
  check('第58弾 たびびと：3回めの かちで GP ＋5 と ジェイスの 分身（TB02）・★3／3・コインは ふえない', k1 === 'かった！' && k2 === 'レジェンド ゲット！' && s6.cards.TB02 === 1 && s6.gp === gp1 + 2 + 5 && s6.pts === pts0 && /★3／3/.test(star) && s6.tabi.wins.jace === 3, `${k1} ${k2} ${s6.gp - gp1} ${star}`);
  const lg = await log();
  check('第58弾 たびびと：かち・レジェンドの せりふ', lg.filter((x) => x === 'jace:win').length === 3 && lg.includes('jace:legend'), lg.join());
  await pg.evaluate(() => { window.__tabiTest.end('jace', false); }); const k3 = await sheetOk(); await pg.locator('main.tb-menu').waitFor();
  check('第58弾 たびびと：まけた ときは せりふ と おしらせ だけ（なにも へらない・ふえない）', k3 === 'まけて しまった' && (await st()).gp === s6.gp && (await log()).includes('jace:lose'));
  await pg.click('[data-back]'); await pg.locator('.oripa-doors').waitFor();
  await pg.click('.oripa-doors [data-go=binder]'); await pg.waitForTimeout(300);
  let bd = false;
  for (let i = 0; i < 40 && !bd; i++) { bd = (await pg.locator('[data-card="TB02"]').count()) > 0; if (!bd) { if (!(await pg.locator('[data-next]:not([disabled])').count())) break; await pg.click('[data-next]'); await pg.waitForTimeout(60); } }
  check('第58弾 たびびと：もらった レジェンドは がくしゅうモードの カードバインダーにも のる', bd);
  await pg.close();
}
// ---- 第60弾：なんばんめ（O1〜O8。① ずを つくる → ② こたえを だす（第63弾：ことばの ステップは ない・第62弾：しきは つくらない）。docs/SANSU_ORIPA.md 60章）----
{
  const { tapOverlaps, navCheck } = await import(pathToFileURL(join(ROOT, 'tools/tapcheck.mjs')).href);
  const { ordHint, DAN: LD } = await import(pathToFileURL(join(ROOT, 'js/data/learn.js')).href);
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await pg.addInitScript(() => { window.__pbNoWait = true; window.__pbNoBp = true; });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await pg.goto(url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.locator('.oripa-doors').waitFor();
  const st = () => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const toLearn = async () => { await pg.reload(); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor(); };
  const seed = async (src) => { await pg.evaluate(([k, s]) => { const v = JSON.parse(localStorage.getItem(k)); new Function('v', s)(v); localStorage.setItem(k, JSON.stringify(v)); }, [KEY, src]); await toLearn(); };
  const pk = () => pg.evaluate(() => window.__oripaTest.peek());
  const unitsOf = () => pg.locator('[data-unit]').evaluateAll((xs) => xs.map((x) => `${x.dataset.unit}${x.dataset.locked ? '×' : ''}`).join());
  const sh = () => pg.evaluate(() => document.scrollingElement.scrollHeight);
  const box = (sel, i = 0) => pg.locator(sel).nth(i).boundingBox();
  // ドラッグ（Pointer Events）：from の まんなかで おして、すこし うごかして から to で はなす
  const drag = async (from, to) => { await pg.mouse.move(from.x, from.y); await pg.mouse.down(); await pg.mouse.move(from.x + 12, from.y - 12, { steps: 3 }); await pg.mouse.move(to.x, to.y, { steps: 8 }); await pg.mouse.up(); await pg.waitForTimeout(120); };
  const mid = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  // 第63弾：ゆびの ドラッグ・タップ（タッチの Pointer Events。iPad・スマホと おなじ）
  const cdp = await pg.context().newCDPSession(pg);
  const touch = async (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [] });
  const tdrag = async (from, to) => { await touch('touchStart', from); for (let i = 1; i <= 8; i++) await touch('touchMove', { x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }); await touch('touchEnd'); await pg.waitForTimeout(150); };
  const ttap = async (p, wob = 0) => { await touch('touchStart', p); if (wob) await touch('touchMove', { x: p.x + wob, y: p.y + wob / 2 }); await touch('touchEnd'); await pg.waitForTimeout(150); };
  const mtap = async (p, wob = 0) => { await pg.mouse.move(p.x, p.y); await pg.mouse.down(); if (wob) await pg.mouse.move(p.x + wob, p.y, { steps: 2 }); await pg.mouse.up(); await pg.waitForTimeout(150); };
  // ② ず：ただしい ならびを パレットの タップで つくる（うえの だん → したの だん）
  const buildFig = async (fig) => { for (const k of [...fig.T, ...fig.P]) await pg.click(`[data-pal="${k}"]`); };
  const answer = async (q) => { for (const ch of String(q.ans)) await pg.click(`[data-key="${ch}"]`); await pg.click('[data-ent]'); };
  // つぎの もんだいまで まつ：だんアップの えんしゅつ・スーパーフィーバーの さそい（はいらない）は とばす
  const toNext = async (prev) => { for (let i = 0; i < 100; i++) { if (await pg.locator('#lq-up').count()) await pg.click('#lq-up'); if (await pg.locator('#lq-ask').count()) await pg.click('#lq-ask [data-v="0"]'); const q = await pk(); if (q?.ord && !q.done && !q.busy && q.step === 1 && q.qSeen !== prev && !(await pg.locator('#lq-up').count())) return q; await pg.waitForTimeout(100); } return pk(); };
  const solveAll = async () => { let q = await pk(); await buildFig(q.ord.fig); await pg.click('[data-odok]'); q = await pk(); await answer(q); return q; };

  // ① まっさらな セーブ：なんばんめ（ord）は 1だん。メニューの さいご（ナンプレの 下・かきかえの 上）で、はじめから ひらいて いる（2026-12-16。ユーザーが きめた。せいちょうで ひらく ものでは ない）
  const s0 = await st();
  await pg.click('.oripa-doors [data-go=learn]'); await pg.locator('.lq-menu').waitFor();
  const row0 = (await pg.locator('[data-unit=ord]').innerText()).replace(/\s+/g, ' ');
  const lastTwo = await pg.evaluate(() => [...document.querySelectorAll('.lq-menu .pb-steps > li')].slice(-2).map((li) => (li.querySelector('[data-unit]')?.dataset.unit || (li.querySelector('[data-kaki]') ? 'kaki' : '?'))).join());
  check('第60弾 なんばんめ：まっさらな セーブに ord（1だん）。メニューの さいご（ナンプレの 下・かきかえの 上）に「なんばんめ」。はじめから ひらいて いる（ロック なし・だんを えらべる・lgate は から。かけざん だけ ロック）',
    s0.learn.units.ord?.dan === 1 && !Object.keys(s0.lgate || {}).length && (await unitsOf()) === 'add,sub,chain,mix,word,mul×,hyaku,flash,nanpure,ord' && lastTwo === 'ord,kaki' && /なんばんめ/.test(row0) && /1だん/.test(row0) && !/まだ ひらいて いない/.test(row0) && await pg.locator('[data-dpick=ord]').count() === 1, JSON.stringify({ row0, lastTwo, ord: s0.learn.units.ord, lgate: s0.lgate }));
  // ② まえの セーブ（learn.units に ord が ない）でも こわれない：ord は はじめの あたいで おぎなう・ほかの たんげんは そのまま・セーブの キーは おなじ
  await seed("delete v.learn.units.ord; Object.assign(v.learn.units.add, { dan: 4, ok: 9 });");
  const s1 = await st(), keys1 = await pg.evaluate(() => Object.keys(localStorage).filter((k) => /oripa/.test(k)).join());
  check('第60弾 なんばんめ：まえの セーブ（ord が ない）でも こわれない（ord を 1だんで おぎなう・ほかは そのまま・セーブの キーは かわらない）',
    s1.learn.units.ord?.dan === 1 && s1.learn.units.ord.ok === 0 && s1.learn.units.add.dan === 4 && s1.learn.units.add.ok === 9 && keys1.split(',').includes(KEY) && (await unitsOf()).endsWith('nanpure,ord'), JSON.stringify({ ord: s1.learn.units.ord, keys1 }));
  // ③ せいちょうツリー：がくしゅうの 枝に なんばんめの ノードは ない（はじめから ひらいて いる ため。かけざんの ノードは そのまま）
  //    第60弾の はじめ（ノードが あった ころ）に 5ポイントで ひらいた セーブ（lgate.ord が ある）も こわれない：ひらいた まま・ポイントは かわらない（lgate.ord は よみすて）
  await seed('v.gp = 7; v.tcg = 1; v.lgate = { ...(v.lgate || {}), ord: 1 };');
  const ul = await unitsOf();
  await pg.click('[data-back]'); await pg.locator('.oripa-doors').waitFor(); await pg.click('.oripa-doors [data-go=tcg]'); await pg.locator('main.tcg-menu').waitFor(); await pg.click('main.tcg-menu [data-go=grow]');
  await pg.locator('.em-branch[data-branch=learn]').waitFor();
  const gates = await pg.locator('.em-node[data-b=learn]').evaluateAll((xs) => xs.map((x) => x.dataset.gate).join()), tree = (await pg.locator('.em-branch[data-branch=learn]').innerText()).replace(/\s+/g, ' ');
  const s2 = await st();
  check('第60弾 なんばんめ：TCGモードの せいちょうの「がくしゅう」の 枝に なんばんめの ノードは ない（6こ。かけざんは 5ポイントの まま）。まえに 5ポイントで ひらいた セーブ（lgate.ord）でも こわれない（ひらいた まま・ポイントは かわらない）',
    gates === 'add,sub,chain,mix,word,mul' && !/なんばんめ/.test(tree) && /かけざん.*5ポイント/.test(tree) && s2.gp === 7 && s2.lgate.ord === 1 && ul === 'add,sub,chain,mix,word,mul×,hyaku,flash,nanpure,ord', JSON.stringify({ gates, tree, gp: s2.gp, ul }));
  // lgate.ord が なくても（まっさらな セーブと おなじ）えらべる。この あとの もんだいも lgate.ord なしで とく
  await seed('delete v.lgate.ord;');
  const row1 = (await pg.locator('[data-unit=ord]').innerText()).replace(/\s+/g, ' ');
  await pg.click('[data-dpick=ord]'); await pg.locator('.lq-danpick').waitFor();
  const dp = await pg.evaluate(() => [...document.querySelectorAll('.lq-dans button')].map((b) => (b.dataset.dlock ? 'x' : 'o')).join('')), dpt = (await pg.locator('.lq-dans').innerText()).replace(/\s+/g, ' ');
  await pg.click('.lq-danpick [data-back]'); await pg.locator('.lq-menu').waitFor();
  check('第60弾 なんばんめ：はじめから えらべる（1だん。lgate.ord は いらない）。だんは O1〜O8 の 8つ（だん9・10 は ない）・ぜんぶ えらべる',
    !(await st()).lgate.ord && (await unitsOf()).endsWith('nanpure,ord') && /1だん/.test(row1) && dp === 'oooooooo' && LD.ord.every(([t]) => dpt.includes(t)) && /まえに なんにん/.test(dpt) && /ならびが かわる/.test(dpt), JSON.stringify({ row1, dp, dpt }));
  // ④ 1だん：はじめから ① ずを つくる（第63弾：ことばを えらぶ ステップは ない。文は よむ だけ）
  const c0 = (await st()).pts;
  await pg.click('[data-unit=ord]'); await pg.locator('.lq-story').waitFor();
  let q = await pk();
  const steps = (await pg.locator('.lq-steps').textContent()).replace(/\s+/g, ' '), stepsShown = (await pg.locator('.lq-steps').innerText()).replace(/\s+/g, ' ');
  await pg.screenshot({ path: `${out}/oripa_60_s0.png` });
  check('第60弾 なんばんめ 1だん（第63弾）：2つの ステップ（① ずを つくる・② こたえを だす）。ことばを みつける ステップは ない（文は 出るが おせない）。はじめから ずを つくる。スマホ たてでは いまの ステップ だけ ことばを 出す',
    q.mode === 'ord' && q.dan === 1 && ['o1a', 'o1b'].includes(q.type) && q.step === 1 && /① ずを つくる/.test(steps) && /② こたえを だす/.test(steps) && !/ことば|しき|けいさん|③/.test(steps) && /① ずを つくる/.test(stepsShown) && !/こたえを だす/.test(stepsShown) && (await pg.locator('[data-tok]').count()) === 0 && (await pg.locator('.lq-story').isVisible()) && (await pg.locator('#od-area').count()) === 1, JSON.stringify({ steps, stepsShown, step: q.step }));
  const c1 = (await st()).pts;
  const pal = await pg.locator('[data-pal]').evaluateAll((xs) => xs.map((x) => x.dataset.pal).join());
  const palBox = await pg.locator('.od-pb').evaluateAll((xs) => xs.map((x) => { const r = x.querySelector('.od-chip').getBoundingClientRect(); return Math.min(r.width, r.height); }));
  const area0 = await pg.locator('#od-area').innerText();
  await pg.screenshot({ path: `${out}/oripa_60_s1.png` });
  check('第60弾 なんばんめ ①ず：ずを つくる（できあがりの ずは 見せない）。パレットは いる チップ だけ（1だん：○ ほかの ひと・● その ひと）・44px いじょう。まえ／うしろの ラベル。まだ コインは ふえない',
    q.step === 1 && q.ord.mine.P === '' && pal === q.ord.pal.join() && pal === 'o,m' && palBox.every((w) => w >= 44) && /まえ/.test(area0) && /うしろ/.test(area0) && !(await pg.locator('#od-area .od-chip').count()) && c1 === c0, JSON.stringify({ pal, palBox, c: c1 - c0 }));
  // タップ：右はしに ふえる。かずの ひょうじ・とおし番号は 出さない
  await pg.click('[data-pal="o"]'); await pg.click('[data-pal="o"]'); await pg.click('[data-pal="m"]');
  const t1 = (await pk()).ord.mine.P, txt1 = await pg.locator('#od-area').innerText();
  // バーから ドラッグ：ならびの とちゅう（0ばんめの まえ）に 入る
  await drag(mid(await box('[data-pal="o"]')), { x: (await box('#od-cols .od-col', 0)).x + 3, y: mid(await box('#od-cols .od-col', 0)).y });
  const t2 = (await pk()).ord.mine.P;
  // おいた チップを よこに ドラッグ：いれかえ（さいごの ● を いちばん まえへ）
  await drag(mid(await box('#od-cols .od-chip', 3)), { x: (await box('#od-cols .od-col', 0)).x + 3, y: mid(await box('#od-cols .od-col', 0)).y });
  const t3 = (await pk()).ord.mine.P;
  // おいた チップを したへ ドラッグ：けす
  const ab = await box('#od-area');
  await drag(mid(await box('#od-cols .od-chip', 1)), { x: ab.x + ab.width / 2, y: ab.y + ab.height + 70 });
  const t4 = (await pk()).ord.mine.P;
  check('第60弾 なんばんめ ①ず：タップで 右はしに ふえる・バーから ドラッグで とちゅうに 入る・おいた チップは よこに ドラッグで いれかえ・したへ ドラッグで けせる。かずや 番号は 出さない',
    t1 === 'oom' && t2 === 'ooom' && t3 === 'mooo' && t4 === 'moo' && !/\d/.test(txt1), JSON.stringify({ t1, t2, t3, t4, txt1 }));
  // 第63弾：ならべた チップは うごかさずに はなすと（タップ）けす・うごかすと（ドラッグ）うごく。マウスも ゆびも。すこし ふるえても（8px まで）タップ
  const tip = (await pg.locator('#od-area .od-tip').innerText().catch(() => '')).replace(/\s+/g, ' ');
  for (const k of ['m', 'o', 'm']) await pg.click(`[data-pal="${k}"]`); const u0 = (await pk()).ord.mine.P; // moo + mom → moomom
  await mtap(mid(await box('#od-cols .od-chip', 1))); const u1 = (await pk()).ord.mine.P; // マウスで タップ：1ばんめ（o）を けす → momom
  await ttap(mid(await box('#od-cols .od-chip', 0))); const u2 = (await pk()).ord.mine.P; // ゆびで タップ：0ばんめ（m）を けす → omom
  await ttap(mid(await box('#od-cols .od-chip', 3)), 4); const u3 = (await pk()).ord.mine.P; // ゆびが すこし ふるえても タップ：3ばんめ（m）を けす → omo
  const before4 = (await pk()).ord.mine.P;
  await tdrag(mid(await box('#od-cols .od-chip', 2)), { x: (await box('#od-cols .od-col', 0)).x + 3, y: mid(await box('#od-cols .od-col', 0)).y }); const u4 = (await pk()).ord.mine.P; // ゆびで ドラッグ：さいごの o を いちばん まえへ（けさない）→ oom
  await tdrag(mid(await box('#od-cols .od-chip', 0)), { x: (await box('#od-cols .od-col', 2)).x + (await box('#od-cols .od-col', 2)).width - 3, y: mid(await box('#od-cols .od-col', 2)).y }); const u5 = (await pk()).ord.mine.P; // ゆびで ドラッグ：いちばん まえを いちばん うしろへ → omo
  const ab2 = await box('#od-area');
  await tdrag(mid(await box('#od-cols .od-chip', 1)), { x: ab2.x + ab2.width / 2, y: ab2.y + ab2.height + 70 }); const u6 = (await pk()).ord.mine.P; // ゆびで したへ ドラッグ：けす → oo
  const pal0 = (await pk()).ord.mine.P; await ttap(mid(await box('[data-pal="m"]'))); const u7 = (await pk()).ord.mine.P; // パレットを ゆびで タップ：右はしに ふえる（かわらない）
  const st7 = await pk();
  await pg.screenshot({ path: `${out}/oripa_60_tapdel.png` });
  check('第60弾 なんばんめ ①ず（第63弾）：ならべた チップを タップすると きえる（マウス・ゆび。すこし ふるえても タップ）・ドラッグすると うごく（ゆびで まえへ・うしろへ。きえない）・したへ ドラッグでも けせる。パレットの タップは 右はしに ふえる。ずの したに「タップで けす・ドラッグで うごかす」',
    u0 === 'moomom' && u1 === 'momom' && u2 === 'omom' && u3 === 'omo' && before4 === 'omo' && u4 === 'oom' && u5 === 'omo' && u6 === 'oo' && pal0 === 'oo' && u7 === 'oom' && st7.step === 1 && st7.bad === 0 && /タップで けす/.test(tip) && /ドラッグで うごかす/.test(tip), JSON.stringify({ u0, u1, u2, u3, u4, u5, u6, u7, tip }));
  await pg.click('[data-odclr]'); for (const k of ['m', 'o', 'o']) await pg.click(`[data-pal="${k}"]`); // つぎの チェック（まちがいの ず moo）に もどす
  // まちがい 2かい → しるしの ばしょ だけ ひかる（ながさは おしえない）。ずは のこる（つくりなおす）
  const bad0 = (await pk()).bad;
  await pg.click('[data-odok]'); const w1 = await pk(); const h1 = await pg.locator('#od-area .hint').count();
  await pg.click('[data-odok]'); const w2 = await pk();
  const hints = await pg.evaluate(() => [...document.querySelectorAll('#od-area .od-col')].flatMap((c, j) => [...c.children].filter((e) => e.classList.contains('hint')).map((e) => `${j}:${e.className.match(/h-(\w)/)?.[1]}`)).join());
  const want = ordHint(q.ord.fig).P.map((j) => `${j}:${q.ord.fig.P[j]}`).join();
  await pg.screenshot({ path: `${out}/oripa_60_hint.png` });
  check('第60弾 なんばんめ ①ず：ちがう ずは とおらない（まちがい・ずは のこる）。2かい まちがえると しるし（●）の ばしょ だけ ひかる',
    w1.step === 1 && w1.bad === bad0 + 1 && w1.ord.fbad === 1 && w1.ord.mine.P === 'moo' && h1 === 0 && w2.ord.fbad === 2 && hints === want && (await pg.locator('#lq-hint').count()) === 1, JSON.stringify({ hints, want, fbad: w2.ord.fbad }));
  // ぜんぶけす → ただしい ず → ② こたえ（コイン ＋10）
  await pg.click('[data-odclr]'); const t5 = (await pk()).ord.mine.P;
  const c2 = (await st()).pts;
  await buildFig(q.ord.fig); await pg.click('[data-odok]');
  const q3 = await pk(), c3 = (await st()).pts;
  await pg.screenshot({ path: `${out}/oripa_60_s2.png` });
  check('第60弾 なんばんめ ①ず：「ぜんぶ けす」で からっぽ。ただしい ず（ながさと ● の ばしょ）で ② こたえへ（コイン ＋10）。② では じぶんの ずが 見える（タップしても きえない）',
    t5 === '' && q3.step === 2 && q3.ord.mine.P === q.ord.fig.P && c3 - c2 === 10 && (await pg.locator('#od-view .od-chip').count()) === q.ord.fig.P.length && !(await pg.locator('[data-pal]').count()) && !(await pg.locator('#od-view [data-od]').count()), JSON.stringify({ t5, step: q3.step, c: c3 - c2 }));
  // ② こたえを だす（第62弾）：しきの くみたても しきの ひょうじも ない。文は 見えた まま（かずは おせない）・ずの したに「こたえ ？」と 数字の パッド
  const v3 = await pg.evaluate(() => ({ eq: document.getElementById('lq-eq')?.innerText.replace(/\s+/g, ' ') || '', op: document.querySelectorAll('#lq-eq .lq-op').length, story: !!document.getElementById('lq-story') && getComputedStyle(document.getElementById('lq-story')).display !== 'none', tok: document.querySelectorAll('[data-tok]').length, build: document.querySelectorAll('#lq-build, [data-bslot], [data-bop], [data-one], [data-bok], [data-unk]').length, pad: document.querySelectorAll('[data-key]').length, ent: document.querySelectorAll('[data-ent]').length }));
  // まちがえると：れんぞく 0・ヒント（しきは 見せない。ずを 見て かぞえる）・② の まま。もう いちど こたえて せいかい
  for (const ch of String(q3.ans + 1)) await pg.click(`[data-key="${ch}"]`); await pg.click('[data-ent]');
  const qm = await pk(), hintM = (await pg.locator('#lq-hint').innerText().catch(() => '')).replace(/\s+/g, ' ');
  await pg.screenshot({ path: `${out}/oripa_60_s2_miss.png` });
  const c4 = (await st()).pts;
  await answer(q3); const q5 = await pk(), s5 = await st();
  check('第60弾 なんばんめ ②こたえ（第62弾）：ずが できたら そのまま こたえを だす。しきを つくる ボタン（かず・＋−・1・できた！）は ない・しきも 出ない（「こたえ ？」だけ）。文は 見えた まま（おせない）。数字の パッドで こたえる',
    q3.step === 2 && v3.op === 0 && /こたえ/.test(v3.eq) && !/[＋−+\-＝=]/.test(v3.eq) && v3.story && v3.tok === 0 && v3.build === 0 && v3.pad === 10 && v3.ent === 1 && (q3.ord.build || []).length === 0, JSON.stringify(v3));
  check('第60弾 なんばんめ ②こたえ：まちがえると ② の まま（ミス 1・れんぞく 0）・ヒントは ずを 見て かぞえる（しきは 見せない）。こたえ なおして せいかい（コインが ふえる・せいかい数 ＋1）',
    qm.step === 2 && qm.miss === 1 && !qm.done && qm.combo === 0 && /かぞえ/.test(hintM) && !/[＋−＝]/.test(hintM) && s5.pts > c4 && q5.done && s5.learn.units.ord.ok === 1 && s5.learn.units.ord.dan === 1, JSON.stringify({ miss: qm.miss, hintM, ans: q3.ans }));
  check('第60弾 なんばんめ：がくしゅうモードの 画面に TCGの ことばが ない', !tcgWords(row1 + dpt + steps + area0 + (await pg.locator('main').innerText())).length);
  // ⑤ まちがえずに 5もん → だんが あがる（O2）。おなじ もんだいは つづかない
  let prev = q5.qSeen, texts = [q5.text];
  for (let i = 0; i < 5; i++) { const n = await toNext(prev); prev = n.qSeen; texts.push(n.text); await solveAll(); }
  const up = await toNext(prev), sU = await st();
  check('第60弾 なんばんめ：まちがえずに 5もん で だんが あがる（O2：ぜんぶの かずと なんばんめ）・おなじ もんだいが つづけて 出ない',
    sU.learn.units.ord.dan === 2 && up.dan === 2 && ['o2a', 'o2b'].includes(up.type) && texts.every((t, i) => !i || t !== texts[i - 1]), JSON.stringify({ dan: sU.learn.units.ord.dan, type: up.type }));
  // ⑥ 15こ まで：それより おくと「もう ならべられないよ」
  for (let i = 0; i < 16; i++) await pg.click('[data-pal="o"]');
  const full = await pk(), msg = await pg.locator('body').innerText();
  check('第60弾 なんばんめ ①ず：ならびは 15こ まで（16こめは おけない）', full.ord.mine.P.length === 15 && /もう ならべられないよ/.test(msg), full.ord.mine.P.length);
  // スマホ たて：15こ ならべても 1画面・タップの かさなり なし
  await pg.waitForTimeout(500);
  const tpF = await tapOverlaps(pg), shF = await sh(), rowF = await pg.evaluate(() => { const a = document.getElementById('od-area').getBoundingClientRect(), cs = [...document.querySelectorAll('#od-cols .od-chip')].map((e) => e.getBoundingClientRect()); return { out: cs.some((r) => r.right > a.right + 1 || r.left < a.left - 1), min: Math.min(...cs.map((r) => r.width)) }; });
  await pg.screenshot({ path: `${out}/oripa_60_full.png` });
  check('第60弾 なんばんめ スマホ たて：15こ ならべても ずが はみださない・1画面・タップの かさなり なし', !rowF.out && rowF.min >= 30 && shF <= 844 && !tpF.pairs.length && !tpF.near.length && (await navCheck(pg)).ok, JSON.stringify({ rowF, shF, tpF }));
  // ⑦ だん3：ものと ひと（2だん：うえ □・した ○）。パレットは ○ と □
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  await seed("Object.assign(v.learn.units.ord, { dan: 3, up: 0, dn: 0 });");
  await pg.click('[data-unit=ord]'); await pg.locator('.lq-story').waitFor();
  let q6 = await pk();
  const pal3 = await pg.locator('[data-pal]').evaluateAll((xs) => xs.map((x) => x.dataset.pal).join());
  await buildFig({ T: q6.ord.fig.T, P: q6.ord.fig.P.slice(1) }); await pg.click('[data-odok]'); const w3 = await pk();
  await pg.click('[data-odclr]'); await buildFig(q6.ord.fig);
  const rows3 = await pg.evaluate(() => { const c = document.querySelector('#od-cols .od-col'); return [...c.children].map((e) => e.className.match(/k-(\w)|sq/)?.[0] || e.className).join(); });
  await pg.screenshot({ path: `${out}/oripa_60_d3.png` });
  await pg.click('[data-odok]'); const q7 = await pk();
  check('第60弾 なんばんめ 3だん：ものと ひと。ずは 2だん（うえ □ もの・した ○ ひと）・パレットは ○ と □。ひとの かずが ちがうと とおらない',
    ['o3a', 'o3b'].includes(q6.type) && pal3 === 'o,t' && q6.ord.fig.T.length > 0 && w3.step === 1 && w3.ord.fbad === 1 && /k-t/.test(rows3) && q7.step === 2, JSON.stringify({ pal3, rows3, fig: q6.ord.fig }));
  await answer(q7); await toNext((await pk()).qSeen);
  // ⑧ だん6：2人めの しるし（あおい ●）。iPad よこでも 1画面
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor();
  await seed("Object.assign(v.learn.units.ord, { dan: 6, up: 0, dn: 0 });");
  await pg.click('[data-unit=ord]'); await pg.locator('.lq-story').waitFor();
  let q8 = await pk();
  const pal6 = await pg.locator('[data-pal]').evaluateAll((xs) => xs.map((x) => x.dataset.pal).join());
  await buildFig({ T: '', P: q8.ord.fig.P.replace('m', 'X').replace('b', 'm').replace('X', 'b') }); await pg.click('[data-odok]'); await pg.click('[data-odok]');
  const hint6 = await pg.evaluate(() => [...document.querySelectorAll('#od-area .hint')].map((e) => e.className.match(/h-(\w)/)?.[1]).sort().join());
  await pg.click('[data-odclr]'); await buildFig(q8.ord.fig);
  const tp6 = await tapOverlaps(pg), sh6 = await sh();
  await pg.screenshot({ path: `${out}/oripa_60_d6.png` });
  check('第60弾 なんばんめ 6だん：ふたりの あいだ。パレットに あおい ●（2人め）。● の ばしょが ちがうと とおらない・ヒントは オレンジと あおの ばしょ。スマホで 1画面・タップの かさなり なし',
    ['o6a', 'o6b'].includes(q8.type) && pal6 === 'o,m,b' && hint6 === 'b,m' && sh6 <= 844 && !tp6.pairs.length && !tp6.near.length, JSON.stringify({ pal6, hint6, sh6, tp6 }));
  await pg.click('[data-odok]'); const q9 = await pk();
  // ② こたえ は 文・ず・こたえ・数字の パッドが ならぶ。いちばん たかく なる「まちがえて ヒントが 出た とき」で はかる（第62弾）
  for (const ch of String(q9.ans + 1)) await pg.click(`[data-key="${ch}"]`); await pg.click('[data-ent]'); await pg.waitForTimeout(1300);
  const lay = [];
  for (const [w, h] of [[390, 844], [1180, 820], [820, 1180]]) {
    await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(300);
    lay.push({ w, h, sh: await sh(), tp: await tapOverlaps(pg), hint: await pg.locator('#lq-hint').count() });
  }
  // スマホ たて：メモを ひらいても 1画面（文と ステップは かくれる・とじると もどる）
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(200);
  await pg.click('[data-memo]'); await pg.waitForTimeout(400);
  const memoL = { sh: await sh(), story: await pg.locator('#lq-story').isVisible(), memo: await pg.locator('#lq-memo-c').isVisible(), keys: await pg.locator('[data-key]').count() };
  await pg.click('[data-memox]'); await pg.waitForTimeout(300);
  memoL.back = await pg.locator('#lq-story').isVisible();
  check('第60弾 なんばんめ ②こたえ スマホ たて（第62弾）：まちがえて ヒントが 出ても・メモを ひらいても 1画面（メモの あいだは 文・ステップ・ヒントを かくし、とじると もどる）', lay[0].hint === 1 && lay[0].sh <= 844 && memoL.sh <= 844 && !memoL.story && memoL.memo && memoL.keys === 10 && memoL.back, JSON.stringify({ lay0: lay[0].sh, memoL }));
  await pg.screenshot({ path: `${out}/oripa_60_ipad_s2.png` });
  await pg.setViewportSize({ width: 1180, height: 820 }); await pg.waitForTimeout(200);
  await answer(q9);
  // iPad よこ：② ずを つくる（15こ）
  const nx = await toNext((await pk()).qSeen);
  for (let i = 0; i < 15; i++) await pg.click('[data-pal="o"]');
  await pg.waitForTimeout(300);
  const ipF = await pg.evaluate(() => { const a = document.getElementById('od-area').getBoundingClientRect(), cs = [...document.querySelectorAll('#od-cols .od-chip')].map((e) => e.getBoundingClientRect()); return { out: cs.some((r) => r.right > a.right + 1), min: Math.min(...cs.map((r) => r.width)) }; });
  lay.push({ w: 1180, s: 1, sh: await sh(), tp: await tapOverlaps(pg), ipF });
  await pg.screenshot({ path: `${out}/oripa_60_ipad_s1.png` });
  check('第60弾 なんばんめ スマホ・iPad（よこ・たて）：② こたえを だす（第62弾）と ① ず（15こ）が 1画面・タップの かさなり なし・ずが はみださない', lay.every((x) => x.sh <= (x.h || 820) && !x.tp.pairs.length && !x.tp.near.length) && !ipF.out && ipF.min >= 44, JSON.stringify(lay.map((x) => ({ ...x, tp: x.tp.pairs.concat(x.tp.near) }))));
  // iPad よこ：たんげんの メニュー（11ぎょう）も 1画面
  await pg.click('[data-menu]'); await pg.locator('.lq-menu').waitFor(); await pg.waitForTimeout(200);
  const shM = await sh(), tpM = await tapOverlaps(pg);
  check('第60弾 なんばんめ iPad よこ：たんげんの メニュー（なんばんめ・かきかえ まで 11ぎょう）が 1画面・タップの かさなり なし', shM <= 820 && !tpM.pairs.length, JSON.stringify({ shM, tpM }));
  await pg.close();
}
check('そとへの 通信が ない（この ファイル 1つ だけ）', outside.length === 0, outside.slice(0, 3).join(' '));
check('エラーが 出ない', errors.length === 0, errors.slice(0, 3).join(' ｜ '));
await browser.close();
console.log(errors.length ? errors.join('\n') : 'no errors');
console.log(fails.length ? `FAILED: ${fails.length}\n${fails.join('\n')}` : 'ALL OK');
process.exit(fails.length ? 1 : 0);
