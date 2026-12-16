// gas-main/Code.gs（本編）と gas/Code.gs（さんすうオリパ専用。第31弾）を Google の かわりの 「にせもの」で うごかして しらべる（スプレッドシート・キャッシュ・ロック・ログイン）
// つかいかた：node tools/build_gas.mjs && node tools/gastest.mjs
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import vm from 'vm';
import { readFileSync } from 'fs';
import { makeGas as makeGas0, OWNER } from './gasmock.mjs';
// 本編の GAS（gas-main/Code.gs）。さんすうオリパ専用（gas/Code.gs）の テストは うしろの 方（第31弾〜）
const MAIN_FILE = 'gas-main/Code.gs';
const makeGas = (u, o = {}) => makeGas0(u, { file: MAIN_FILE, ...o });

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { G, book, setUser, fetched, setWeb, cache, props } = makeGas();


let bad = 0;
const ok = (c, msg) => { if (!c) { bad++; console.log('NG', msg); } else console.log('OK', msg); };
const throws = (f, msg) => { try { f(); bad++; console.log('NG（エラーに ならない）', msg); } catch (e) { console.log('OK', msg, '→', e.message); } };
const rows = (n) => (book.sheets[n]?.sh.cells || []).slice(1).filter((r) => r && r.some((x) => x !== ''));

// ---- はじめ ----
const c0 = G.mtgConfig();
ok(c0.login && !c0.admin && c0.sets === null && c0.raid && c0.raid.id === 'tarkir-1', 'mtgConfig（子ども・はじめ）');
ok(rows('せってい').length === 9, 'せってい シートが できる');
throws(() => G.mtgAdminGet(), '子どもは 管理画面を ひらけない');

// ---- ゴースト ----
const { BY_ID } = await import(join(ROOT, 'js/data/cards.js'));
const deck = Array(20).fill('W01');
const deckOk = [...Array(4).fill('W01'), ...Array(16).fill(Object.values(BY_ID).find((d) => d.basic && d.color === 'W').id)];
const g1 = G.mtgSubmitGhost({ d: deckOk, t: 3, n: [1, 2] });
ok(/^3-[0-9a-f]{8}$/.test(g1.i), 'ゴーストを あずける');
throws(() => G.mtgSubmitGhost({ d: deck.slice(0, 5), t: 3, n: [0, 0] }), '5まいの デッキは うけとらない');
// キャパシティ：とうは 1階ごとに ＋2（5階 38点・ストリクスヘイヴンの 6階 40点）。ゴーストは 40点まで（2026-11-04）
{
  const { ptsOf } = await import(join(ROOT, 'js/engine/ai.js'));
  const basicW = Object.values(BY_ID).find((d) => d.basic && d.color === 'W').id;
  const pts = (d) => d.reduce((t, id) => t + ptsOf(BY_ID[id]), 0);
  const d38 = [...Array(8).fill('W06'), ...Array(8).fill('W07'), ...Array(3).fill('W14'), basicW];
  const d41 = [...Array(8).fill('W08'), ...Array(5).fill('W16'), 'W06', ...Array(6).fill(basicW)];
  ok(pts(d38) === 38 && pts(d41) === 41, `しらべる デッキの 点（${pts(d38)}点・${pts(d41)}点）`);
  const m = makeGas(); // べつの にせもの（ほかの しらべの ゴーストを ふやさない）
  ok(/^6-[0-9a-f]{8}$/.test(m.G.mtgSubmitGhost({ d: d38, t: 6, n: [0, 0] }).i), '5階の 38点の デッキは うけとる');
  throws(() => m.G.mtgSubmitGhost({ d: d41, t: 6, n: [0, 0] }), '41点の デッキは うけとらない');
}
ok(rows('ゴースト').length === 1 && rows('デッキの点').length === 1, 'ゴースト・デッキの点 シートに 1行');
ok(G.mtgRandomGhost({ x: [g1.i] }) === null, 'じぶんの ゴーストは あいてに ならない');
const r = G.mtgRandomGhost({ x: [] });
ok(r && r.i === g1.i && r.d.length === 20 && r.n[1] === 2, 'ゴーストを もらう');
for (let k = 0; k < 35; k++) G.mtgSubmitGhost({ d: deckOk, t: 5, n: [0, 0] });
ok(rows('ゴースト').filter((x) => x[1] === '5' || x[1] === 5).length === 30, '階ごとに 30人まで');
const res = G.mtgResult({ g: r.i, i: g1.i, r: 'w', n: [1, 2], p: 'W' });
ok(res.s === 2, 'かったら デッキの 点 ＋2');
ok(G.mtgMyGhosts([g1.i])[0].l === 1, 'あいての ゴーストに まけが 1');
G.mtgResult({ i: g1.i, r: 'l', n: [1, 2] });
ok(G.mtgMyGhosts([g1.i])[0].s === 1, 'まけで −1');
const rk = G.mtgRanking();
ok(rk.l.length === 1 && rk.l[0][0] === 1 && rk.l[0][4] === g1.i && rows('ランキング').length === 1, 'ランキング');

// ---- レイド ----
// せってい シートの はじめの「レイドのおわり」（2026/11/01 20:00）より まえの 時計で しらべる（きょうの 日付に よらない）
const GDate = vm.runInContext('Date', G), realNow = GDate.now;
GDate.now = () => Date.UTC(2026, 9, 31, 3);
const cmd = 'RG07';
const raidDeck = Array(20).fill(Object.values(BY_ID).find((d) => d.basic && d.color === 'R').id);
const rs = G.mtgRaidSubmit({ id: 'tarkir-1', f: 'dragon', c: cmd, d: raidDeck, n: [3, 4] });
ok(/^[0-9a-f]{12}$/.test(rs.i), 'レイドの ゴースト');
G.mtgRaidAdd({ id: 'tarkir-1', f: 'human', c: 'AB02', w: 1, fin: 1, q: 3 });
const rg = G.mtgRaidGhost({ id: 'tarkir-1', f: 'human' });
ok(rg && rg.i === rs.i && rg.d.length === 20, 'ちがう 陣営の ゴーストが あいて');
G.mtgRaidDefend({ id: 'tarkir-1', g: rs.i });
const st = G.mtgRaidState({ id: 'tarkir-1', me: rs.i, f: 'dragon' });
ok(st.f.human === 18 && st.f.dragon === 3 && st.c.RG07 === 3 && st.mine.w === 1 && st.mine.alive, `レイドの 点 ${JSON.stringify(st)}`);
G.mtgRaidSubmit({ id: 'tarkir-1', f: 'dragon', c: cmd, i: rs.i, d: raidDeck, n: [3, 4] });
ok(G.mtgRaidState({ id: 'tarkir-1', me: rs.i, f: 'dragon' }).mine.w === 1, '出しなおしても まもった 回数は のこる');
throws(() => G.mtgRaidAdd({ id: 'tarkir-9', f: 'human', c: 'AB02', w: 1 }), 'ちがう レイドIDは だめ');
GDate.now = () => Date.UTC(2026, 10, 1, 12); // おわって 1時間（30分の まちじかんも すぎた）
throws(() => G.mtgRaidAdd({ id: 'tarkir-1', f: 'human', c: 'AB02', w: 1 }), 'おわった レイドには 点を たせない');
GDate.now = realNow;

// ---- ひきつぎ ----
const big = JSON.stringify({ 'mtg-adventure-v1': 'x'.repeat(120000), 'mtg-emblem-v1': '{"a":1}' });
const up = G.mtgSaveUpload(big);
ok(up.size === big.length, 'セーブを あずける（3マスに わける）');
ok(G.mtgSaveDownload().data === big, 'セーブを もどす');
ok(!JSON.stringify(book.sheets['ひきつぎ'].sh.cells).includes('taro'), 'シートに メールアドレスが ない');
G.mtgSaveUpload('{"a":1}');
ok(G.mtgSaveDownload().data === '{"a":1}' && rows('ひきつぎ').length === 1, 'あずけなおすと 上書き（のこりの マスも けす）');
setUser('hanako@school.ed.jp');
ok(G.mtgSaveDownload() === null, 'ほかの 人の セーブは 見えない');
throws(() => G.mtgSaveUpload('こわれた'), 'こわれた セーブは うけとらない');
setUser('');
throws(() => G.mtgSaveDownload(), 'ログイン していないと ひきつぎ できない');
ok(G.mtgConfig().login === false, 'ログイン なし');

// ---- 先生 ----
setUser(OWNER);
ok(G.mtgConfig().admin, 'デプロイした 先生は かんりしゃ');
const a = G.mtgAdminSave({ conf: { 'パックの弾': '1,2,3', 'つかわない弾': '10,11', 'レイドのおわり': '2026/12/01 20:00' }, admins: [['Tanaka@School.ed.jp', '2組'], ['だめ', '']], codes: [['0-1-2', 'W01', '', '', '2', 'テスト'], ['x', 'W01'], ['1-1-1', 'NOPE']] });
ok(a.admins.length === 1 && a.admins[0][0] === 'tanaka@school.ed.jp' && a.codes.length === 1, '管理画面で 保存（まちがいは のぞく）');
setUser('tanaka@school.ed.jp');
const c1 = G.mtgConfig();
ok(c1.admin && String(c1.sets) === '1,2,3' && String(c1.ban) === '10,11' && c1.raid.ends === Date.UTC(2026, 11, 1, 11), `シートに 書いた 先生も かんりしゃ・せってい ${JSON.stringify(c1)}`);
// 開発モードで レイドを 出さない → レイドなし（点と ゴーストは のこる）
G.mtgAdminSave({ conf: { 'レイドを出す': '出さない' } });
ok(G.mtgConfig().raid === null, 'レイドを 出さない');
throws(() => G.mtgRaidAdd({ id: 'tarkir-1', f: 'human', c: 'AB02', w: 1 }), '出さない ときは レイドの 点を たせない');
G.mtgAdminSave({ conf: { 'レイドを出す': '出す' } });
ok(G.mtgConfig().raid?.id === 'tarkir-1' && G.mtgRaidState({ id: 'tarkir-1' }).f.human === 18, 'また 出すと つづきから');

// ---- きょうの ぼうけん ----
{ const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  setUser('taro@school.ed.jp');
  const b1 = G.mtgDailySubmit({ d: today, f: 3, e: 2, t: 21, n: [1, 2] });
  ok(b1.n === 1 && b1.rank === 1 && b1.hist[3] === 1 && b1.top[0].me === 1, 'きょうの ぼうけん：けっかを おくる');
  const b2 = G.mtgDailySubmit({ d: today, f: 5, e: 9, t: 10, n: [1, 2] });
  ok(b2.n === 1 && b2.top[0].f === 3, 'きょうの ぼうけん：おなじ 人の 2回めは かぞえない');
  setUser('jiro@school.ed.jp');
  const b3 = G.mtgDailySubmit({ d: today, f: 5, e: 1, t: 30, n: [3, 4] });
  ok(b3.n === 2 && b3.rank === 1 && b3.top[1].f === 3 && b3.hist[5] === 1, 'きょうの ぼうけん：のぼった 階の 多い じゅん');
  setUser('');
  const b4 = G.mtgDailySubmit({ d: today, f: 9, e: -3, t: 5, n: [0, 0], g: '0123456789ab' });
  ok(b4.n === 3 && b4.top.some((x) => x.me && x.f === 5 && x.e === 0), 'きょうの ぼうけん：アカウントが なくても 端末の 番号で（数は はんいに おさめる）');
  ok(G.mtgDailyBoard({ d: today, g: '0123456789ab' }).rank > 0 && G.mtgDailyBoard({ d: today }).rank === 0, 'きょうの ぼうけん：みんなの けっか');
  throws(() => G.mtgDailySubmit({ d: '2020-01-01', f: 1, e: 0, t: 1, n: [0, 0], g: '0123456789ab' }), 'きょうで ない 日づけは だめ');
  throws(() => G.mtgDailySubmit({ d: today, f: 1, e: 0, t: 1, n: [0, 0] }), 'アカウントも 番号も ない ときは だめ'); }

// ---- リアルタイムたいせん（docs/REALTIME_PVP.md）----
{ const m = makeGas(''), R = m.G, D = vm.runInContext('Date', R), real = D.now; let skew = 0; D.now = () => real() + skew;
  const { SAMPLE, sampleIds } = await import(join(ROOT, 'js/data/samples.js'));
  for (const k of Object.keys(SAMPLE)) { const x = R.mtgRtCreate({ d: sampleIds(k), n: [0, 0] }); ok(/^\d{4}$/.test(x.c) && x.k.length === 32, `スターターデッキ ${k} で へやを つくれる（あいことば ${x.c}）`); R.mtgRtEnd({ c: x.c, k: x.k, why: 'cancel' }); }
  throws(() => R.mtgRtCreate({ d: [...sampleIds('WG').slice(0, 19), 'NOPE'], n: [0, 0] }), 'しらない カードの デッキでは へやを つくれない');
  throws(() => R.mtgRtCreate({ d: sampleIds('WG').slice(0, 5), n: [0, 0] }), '5まいの デッキでは へやを つくれない');
  // ほかんした デッキ（デッキID つき）どうし
  const ha = R.mtgSubmitGhost({ d: deckOk, t: 3, n: [1, 2] }).i, gb = R.mtgSubmitGhost({ d: deckOk, t: 2, n: [3, 4] }).i;
  const h = R.mtgRtCreate({ d: deckOk, n: [1, 2], i: ha });
  ok(R.mtgRtSync({ c: h.c, k: h.k }).st === 'wait' && R.mtgRtSync({ c: h.c, k: h.k }).left > 9 * 60 * 1000, 'まちあい：のこり時間');
  throws(() => R.mtgRtSync({ c: h.c, k: 'x' }), 'ひみつの 番号が ちがうと 入れない');
  throws(() => R.mtgRtJoin({ c: h.c, d: ['W01'], n: [0, 0] }), 'おかしな デッキでは 入れない');
  throws(() => R.mtgRtJoin({ c: 'ab12', d: deckOk, n: [0, 0] }), 'あいことばは 4けたの すうじ');
  const g = R.mtgRtJoin({ c: h.c, d: sampleIds('UR'), n: [3, 4], i: gb });
  ok(g.st === 'play' && g.side === 'g' && g.foe.d.length === 20 && g.foe.n[1] === 2 && ['h', 'g'].includes(g.first) && g.seed >= 0 && !('k' in g.foe), `入る：あいての デッキと なまえ・たね・先手（${g.first}）を もらう（ひみつの 番号は もらわない）`);
  throws(() => R.mtgRtJoin({ c: h.c, d: deckOk, n: [0, 0] }), '3人めは 入れない');
  const hs = R.mtgRtSync({ c: h.c, k: h.k });
  ok(hs.st === 'play' && hs.side === 'h' && hs.seed === g.seed && hs.first === g.first && hs.foe.d[0] === sampleIds('UR')[0] && hs.ops.length === 0, 'つくった 人にも はじまりが つたわる（おなじ たね・先手）');
  // そうさ：通し番号の じゅん・かさなっても 2回 入らない・あいては まだの ぶん だけ もらう
  const op = (n) => ({ n, e: ['hand', n], a: [['s', 'c', 0]], h: 'abc' });
  ok(R.mtgRtSync({ c: h.c, k: h.k, ops: [op(0), op(1)], from: 0 }).n === 2, 'そうさを 2つ おくる');
  ok(R.mtgRtSync({ c: h.c, k: h.k, ops: [op(1), op(2)], from: 0 }).n === 3, 'おくりなおしが かさなっても 2回 入らない');
  ok(R.mtgRtSync({ c: h.c, k: h.k, ops: [op(5)], from: 0 }).n === 3, '番号が とんだ そうさは 入れない');
  const g1 = R.mtgRtSync({ c: h.c, k: g.k, from: 0 });
  ok(g1.ops.length === 3 && g1.ops[2].n === 2 && g1.ops[1].e[1] === 1 && g1.n === 0, 'あいてが そうさを もらう');
  ok(R.mtgRtSync({ c: h.c, k: g.k, from: 2 }).ops.length === 1 && R.mtgRtSync({ c: h.c, k: g.k, from: 3 }).ops.length === 0, 'まだ もらって いない ぶん だけ');
  for (let k = 3; k < 130; k += 30) R.mtgRtSync({ c: h.c, k: h.k, ops: Array.from({ length: 30 }, (_, j) => op(k + j)), from: 0 });
  { let from = 0, n = 0; for (let t = 0; t < 10; t++) { const r = R.mtgRtSync({ c: h.c, k: g.k, from }); if (!r.ops.length) break; ok(r.ops[0].n === from, `つづきから もらう（${from}〜）`); from += r.ops.length; n += r.ops.length; } ok(n === 153, `たくさんの そうさも ぜんぶ とどく（${n}）`); }
  ok(R.mtgRtSync({ c: h.c, k: h.k, ops: [{ n: 153, e: ["x"], a: ["y".repeat(3000)], h: "" }], from: 0 }).n === 153, '大きすぎる そうさは 入れない');
  // けっか：ふたりが そろって きまる。デッキID が あれば デッキの 点（ゴーストたいせんと おなじ 表）
  ok(R.mtgRtEnd({ c: h.c, k: h.k, why: 'play', r: 'w' }).st === 'play', 'かたほう だけの けっかでは まだ きまらない');
  const e2 = R.mtgRtEnd({ c: h.c, k: g.k, why: 'play', r: 'l' });
  ok(e2.st === 'over' && e2.res.w === 'h' && e2.res.why === 'play' && e2.pts === 0, 'ふたりの けっかが そろって きまる（まけた がわは 0点の まま）');
  const e1 = R.mtgRtSync({ c: h.c, k: h.k, from: 0 });
  ok(e1.st === 'over' && e1.pts === 2 && R.mtgMyGhosts([ha])[0].s === 2 && R.mtgMyGhosts([gb])[0].s === 0, 'かった デッキに ＋2（デッキの点 シート）');
  ok(R.mtgRtEnd({ c: h.c, k: g.k, why: 'resign' }).res.w === 'h', 'きまった あとは かわらない');
  const mk = (ia, ib) => { const x = R.mtgRtCreate({ d: deckOk, n: [1, 2], i: ia }), y = R.mtgRtJoin({ c: x.c, d: deckOk, n: [3, 4], i: ib }); return { c: x.c, h: x.k, g: y.k }; };
  { const r = mk(ha, gb); const x = R.mtgRtEnd({ c: r.c, k: r.g, why: 'resign' }); ok(x.res.w === 'h' && x.res.why === 'resign' && R.mtgMyGhosts([ha])[0].s === 4, 'こうさん：あいての かち（＋2）'); }
  { const r = mk(ha, gb); R.mtgRtEnd({ c: r.c, k: r.h, why: 'play', r: 'd' }); const x = R.mtgRtEnd({ c: r.c, k: r.g, why: 'play', r: 'd' }); ok(x.res.w === 'd' && x.pts === 1 && R.mtgMyGhosts([ha])[0].s === 5, 'ひきわけ：どちらも ＋1'); }
  { const r = mk(ha, gb); R.mtgRtEnd({ c: r.c, k: r.h, why: 'play', r: 'w' }); const x = R.mtgRtEnd({ c: r.c, k: r.g, why: 'play', r: 'w' }); ok(x.res.w === 'x' && x.res.why === 'mismatch' && x.pts === null && R.mtgMyGhosts([ha])[0].s === 5, 'けっかが くいちがう：しょうぶなし（点は かわらない）'); }
  { const r = mk(ha, gb); ok(R.mtgRtEnd({ c: r.c, k: r.h, why: 'desync' }).res.w === 'x', '画面が ずれた：しょうぶなし'); }
  { const r = mk(ha, gb); R.mtgRtSync({ c: r.c, k: r.g, from: 0 }); throws(() => R.mtgRtEnd({ c: r.c, k: r.h, why: 'left' }), 'あいてが いる あいだは「いなく なった」と いえない');
    skew += 30000; R.mtgRtSync({ c: r.c, k: r.h, from: 0 }); skew += 30000;
    ok(R.mtgRtSync({ c: r.c, k: r.h, from: 0 }).away >= 45000, 'あいてが しずかな 時間が わかる');
    const x = R.mtgRtEnd({ c: r.c, k: r.h, why: 'left' }); ok(x.res.w === 'h' && x.res.why === 'left' && R.mtgMyGhosts([ha])[0].s === 7, '45秒 しずかなら のこった がわの かち'); }
  { const r = mk(ha, gb); R.mtgRtEnd({ c: r.c, k: r.g, why: 'play', r: 'w' }); skew += 31000; const x = R.mtgRtSync({ c: r.c, k: r.g, from: 0 }); ok(x.st === 'over' && x.res.w === 'g' && x.pts === 2, 'かたほうが けっかを おくらない まま 30秒：とどいた けっかで きまる'); }
  // まちあい：10分で きえる
  { const x = R.mtgRtCreate({ d: deckOk, n: [0, 0] }); skew += 10 * 60 * 1000 + 1000; ok(R.mtgRtSync({ c: x.c, k: x.k }).st === 'gone', 'まちあいが 10分 つづいた へやは きえる'); throws(() => R.mtgRtJoin({ c: x.c, d: deckOk, n: [0, 0] }), 'きえた へやには 入れない'); }
  { const x = R.mtgRtCreate({ d: deckOk, n: [0, 0] }); skew += 10 * 60 * 1000 + 1000; throws(() => R.mtgRtJoin({ c: x.c, d: deckOk, n: [0, 0] }), 'つくった 人が 見て いなくても、10分 すぎた へやには 入れない'); }
  { const x = R.mtgRtCreate({ d: deckOk, n: [0, 0] }); ok(R.mtgRtEnd({ c: x.c, k: x.k, why: 'cancel' }).st === 'gone' && R.mtgRtSync({ c: x.c, k: x.k }).st === 'gone', 'まつのを やめると へやは きえる'); }
  ok(!Object.keys(m.book.sheets).some((n) => /リアル|rt/i.test(n)), 'へやは シートに 書かない（キャッシュ だけ）'); }

// ---- あいことば ----
setUser('taro@school.ed.jp');
ok(G.mtgRedeem({ w: [0, 1, 2] }).card === 'W01', 'あいことばで カード');
throws(() => G.mtgRedeem({ w: [0, 1, 2] }), 'おなじ 人は 2回 もらえない');
setUser('jiro@school.ed.jp'); G.mtgRedeem({ w: [0, 1, 2] });
setUser('saburo@school.ed.jp');
throws(() => G.mtgRedeem({ w: [0, 1, 2] }), '回数が おわった');
throws(() => G.mtgRedeem({ w: [5, 5, 5] }), 'ない あいことば');

// ---- 行が 1000を こえても ----
setUser('taro@school.ed.jp');
for (let k = 0; k < 1100; k++) G.mtgResult({ i: `2-${k.toString(16).padStart(8, '0')}`, r: 'w', n: [0, 0], p: 'R' });
ok(rows('デッキの点').length > 1100, `デッキの点が 1000行を こえても 書ける（${rows('デッキの点').length}）`);

// ---- ゲームを 最新に する（GitHub → シート）----
setUser(OWNER);
ok(G.doGet().content === 'FILE:index', 'はじめは clasp で 上げた index を 出す');
let info = G.mtgAdminUpdate();
ok(info.from === 'file' && fetched.some((u) => u.includes('/abc1234def/gas-main/index.html')), 'おなじ 版なら ファイルの まま（コミットの sha で とる）');
const bump = (n, s) => (n === 'index.html' ? s.replace(/<!--mtg-built:(\d+)/, (_, b) => `<!--mtg-built:${+b + 1000}`) : s.replace(/"cards":\{/, '"cards":{"NEW1":[2,"R"],'));
setWeb(bump);
info = G.mtgAdminUpdate();
ok(info.from === 'github' && info.sha === 'abc1234def', 'あたらしい 版を とる');
const html = G.doGet().content;
ok(html.startsWith('<!doctype html>') && html.length > 2000000 && html.includes('pack-js'), `シートから 出す（${html.length}字）`);
ok(Object.keys(cache).some((k) => k.startsWith('game:')), 'キャッシュに のる');
for (const k of Object.keys(cache)) if (k.startsWith('game:')) delete cache[k];
ok(G.doGet().content === html, 'キャッシュが きえても シートから おなじ もの');
ok(G.mtgAdminGet().game.from === 'github', '管理画面に 版が 出る');
const nd = [...Array(4).fill('NEW1'), ...Array(16).fill(Object.values(BY_ID).find((d) => d.basic && d.color === 'R').id)];
ok(/^1-/.test(G.mtgSubmitGhost({ d: nd, t: 1, n: [0, 0] }).i), 'GitHub から とった あたらしい カードも デッキの チェックを とおる');
setWeb((n, s) => bump(n, s).replace(/server:\w+/, 'server:zzzz').replace(/"server":"\w+"/, '"server":"zzzz"'));
throws(() => G.mtgAdminUpdate(), 'サーバーが ふるい ときは 最新に しない');
setWeb((n, s) => (n === 'index.html' ? 'こわれた' : s));
throws(() => G.mtgAdminUpdate(), 'こわれた ファイルは とらない');
setUser('taro@school.ed.jp');
throws(() => G.mtgAdminUpdate(), '子どもは 最新に できない');

// ---- SHEET_ID（データを 学校の ドライブの シートに）----
{ const m = makeGas(); m.props.SHEET_ID = ' SCHOOL '; ok(m.G.mtgConfig().login, 'SHEET_ID の シートを つかう'); }
{ const m = makeGas(); m.props.SHEET_ID = 'NOPE'; throws(() => m.G.mtgRanking(), 'SHEET_ID が まちがって いたら エラー'); }

// ---- ひっこし（エディタで 実行する）は 先生だけ ----
{ const m = makeGas('taro@school.ed.jp'); m.props['deck:2-00000001'] = JSON.stringify({ s: 3, n: [1, 2], p: 'R', u: 0 });
  throws(() => m.G.mtgMigrate(), '子どもは ひっこしを よべない');
  m.setUser(OWNER); m.G.mtgMigrate();
  ok((m.book.sheets['デッキの点']?.sh.cells || []).slice(1).some((r) => r && r[0] === '2-00000001'), '先生は ひっこしできる'); }

// ---- index.html を 上げて いない とき（エディタに Code.gs だけ）----
{ const m = makeGas(OWNER); m.setNoFile(true);
  ok(/mtgAdminUpdate/.test(m.G.doGet().content), 'index が ない ときは あんないを 出す');
  m.G.mtgAdminUpdate();
  ok(m.G.doGet().content.includes('pack-js'), 'mtgAdminUpdate の あとは とって きた ゲームを 出す（おなじ 版でも）'); }

// ---- さんすうオリパ専用の Code.gs（gas/Code.gs。2026-12-02 第31弾）：本編の きのうは ない・いつも オリパ ----
const OG = (u, o = {}) => makeGas0(u, o); // gas/Code.gs
{ const m = OG('taro@school.ed.jp'), O = m.G;
  const keepFns = ['doGet', 'mtgConfig', 'mtgOripaLoad', 'mtgOripaSave', 'mtgOripaImport', 'mtgOripaClass', 'mtgQrHost', 'mtgQrGet', 'mtgQrAnswer', 'mtgQrPoll', 'mtgQrEnd', 'mtgRtCreate', 'mtgRtJoin', 'mtgRtSync', 'mtgRtEnd', 'mtgAdminUpdate', 'mtgRewardIssue', 'mtgRewardClaim', 'mtgRewardList', 'mtgEventCreate', 'mtgEventList', 'mtgEventDelete', 'mtgEvents', 'mtgTabiIssue', 'mtgTabiClaim', 'mtgTabiList']; // 第40弾：ごほうびの コード
  const goneFns = ['mtgSaveUpload', 'mtgSaveDownload', 'mtgSubmitGhost', 'mtgRandomGhost', 'mtgReport', 'mtgResult', 'mtgRanking', 'mtgMyGhosts', 'mtgRaidAdd', 'mtgRaidState', 'mtgRaidDefend', 'mtgRaidSubmit', 'mtgRaidGhost', 'mtgDailySubmit', 'mtgDailyBoard', 'mtgRedeem', 'mtgAdminGet', 'mtgAdminSave', 'mtgMigrate'];
  const pub = Object.keys(O).filter((k) => /^(mtg|doGet)/.test(k) && typeof O[k] === 'function');
  ok(keepFns.every((f) => typeof O[f] === 'function') && goneFns.every((f) => typeof O[f] !== 'function') && pub.sort().join() === keepFns.slice().sort().join(),
    `オリパ専用：のこす きのう（オリパの セーブ・先生画面・QR の ゆうびんうけ・リアルタイムたいせん・最新に する）だけ。本編の きのう（ひきつぎ・ゴースト・ランキング・レイド・きょうの ぼうけん・あいことば・開発モード・ひっこし）は ない（${pub.join(',')}）`);
  ok(O.doGet().content === 'FILE:oripa' && O.doGet({ parameter: {} }).content === 'FILE:oripa' && O.doGet({ parameter: { app: 'oripa' } }).content === 'FILE:oripa' && O.doGet({ parameter: { app: 'main' } }).content === 'FILE:oripa', 'オリパ専用：doGet は いつも オリパ（/exec でも ?app=oripa でも）');
  const cf = O.mtgConfig();
  ok(cf.login === true && cf.admin === false && Object.keys(cf).sort().join() === 'admin,login', 'オリパ専用：mtgConfig は 先生か どうか だけ');
  ok(!/index\.html|mtgSubmitGhost|mtgRaid|ランキング|ゴースト/.test(readFileSync(join(ROOT, 'gas/Code.gs'), 'utf8').replace(/\/\/.*$/gm, '')), 'オリパ専用：Code.gs に 本編の しくみ（index.html・ゴースト・レイド・ランキング）が ない');
  ok(O.mtgOripaLoad() === null, 'オリパ：はじめは サーバーに セーブが ない');
  const dev = JSON.stringify({ 'motg-sansu-oripa-v1': JSON.stringify({ pts: 777, gp: 3, cards: { W10: 2 }, learn: { kaki: { ok: 4, clear: 0 } }, tcg: 1 }), 'motg-sansu-oripa:mtg-sound-v1': '1' });
  const oRows = () => (m.book.sheets['ひきつぎ']?.sh.cells || []).slice(1).filter((r) => r && r.some((x) => x !== ''));
  const im = O.mtgOripaImport(dev);
  ok(im.imported === true && im.size === dev.length && O.mtgOripaLoad().data === dev, 'オリパ：はじめて ひらいた 端末の セーブを とりこむ');
  const im2 = O.mtgOripaImport(JSON.stringify({ 'motg-sansu-oripa-v1': JSON.stringify({ pts: 5 }) }));
  ok(im2.imported === false && im2.data === dev && O.mtgOripaLoad().data === dev, 'オリパ：サーバーに もう セーブが ある ときは とりこまない（上書き しない）');
  const later = JSON.stringify({ 'motg-sansu-oripa-v1': JSON.stringify({ pts: 990, gp: 6, cards: { W10: 3, G01: 1 } }) });
  O.mtgOripaSave(later);
  ok(O.mtgOripaLoad().data === later && oRows().length === 1 && /^[0-9a-f]{24}:oripa$/.test(oRows()[0][0]), 'オリパ：あずけなおすと 上書き（1人 1行・ひと ＝ 読めない 番号 ＋「:oripa」）');
  const big = JSON.stringify({ 'motg-sansu-oripa-v1': 'y'.repeat(130000) });
  O.mtgOripaSave(big); ok(O.mtgOripaLoad().data === big && oRows()[0].length >= 6, 'オリパ：大きな セーブも 45000字ずつ わけて のこす'); O.mtgOripaSave(later);
  ok(!JSON.stringify(m.book.sheets['ひきつぎ'].sh.cells).includes('taro'), 'オリパ：シートに メールアドレスが ない');
  m.setUser('hanako@school.ed.jp'); ok(O.mtgOripaLoad() === null, 'オリパ：ほかの 人の セーブは 見えない');
  throws(() => O.mtgOripaSave('こわれた'), 'オリパ：こわれた セーブは うけとらない');
  m.setUser(''); throws(() => O.mtgOripaLoad(), 'オリパ：ログイン していないと つかえない');
  // さんすうオリパを 最新に する：oripa.html だけ とる
  // 第32弾：ゲームの 中の「ゲームを 最新に する」ボタンが よぶ mtgAdminUpdate は、サーバーでも 先生か どうかを しらべる（先生で ない ときは 何も 書きかえない）
  const snap = () => JSON.stringify({ meta: m.props.ORIPA_META ?? null, game: m.book.sheets['ゲーム本体']?.sh.cells ?? null, raw: m.fetched.filter((u) => u.includes('raw.githubusercontent.com')).length });
  const s0 = snap();
  for (const u of ['taro@school.ed.jp', '', 'nise@other.example.com']) { m.setUser(u); throws(() => O.mtgAdminUpdate(), `第32弾：先生で ない アカウント（${u || 'ログイン なし'}）が 直接 よんでも 最新に できない`); }
  ok(snap() === s0, '第32弾：先生で ない ときは GitHub から とらず・シートも スクリプト プロパティも 書きかえない');
  { m.setUser(OWNER); O.mtgOripaClass(); m.book.sheets['かんりしゃ'].sh.cells[1] = ['kyoto@school.ed.jp', '3組'];
    const t = OG('kyoto@school.ed.jp', { share: m }); const r = t.G.mtgAdminUpdate();
    ok(r && r.from === 'github' && !!m.props.ORIPA_META, '第32弾：「かんりしゃ」シートに 書いた 先生は 最新に できる'); delete m.props.ORIPA_META; m.book.sheets['かんりしゃ'].sh.cells[1] = ['', '']; }
  m.setUser(OWNER);
  const bumpO = (n, t) => (n === 'oripa.html' ? t.replace(/<!--oripa-built:(\d+)/, (_, b) => `<!--oripa-built:${+b + 1000}`) : t);
  m.setWeb(bumpO);
  const inf = O.mtgAdminUpdate(), got = m.fetched.filter((u) => u.includes('raw.githubusercontent.com'));
  const oh = O.doGet().content;
  ok(inf.from === 'github' && got.length === 1 && got[0].endsWith('/abc1234def/gas/oripa.html') && oh.includes('<!--oripa-built:') && oh.includes('pack-js') && oh.length > 2000000 && !m.props.GAME_META, `最新に する：oripa.html だけ とって シートから 出す（${got.join(' ')}）`);
  for (const k of Object.keys(m.cache)) if (k.startsWith('oripa:')) delete m.cache[k];
  ok(O.doGet().content === oh, 'オリパ：キャッシュが きえても シートから おなじ もの');
  m.setWeb((n, t) => (n === 'oripa.html' ? t.replace(/server:\w+/, 'server:zzzz') : t));
  throws(() => O.mtgAdminUpdate(), 'オリパの サーバーの 版が あわない ときは 最新に しない');
  m.setWeb((n, t) => (n === 'oripa.html' ? null : t));
  throws(() => O.mtgAdminUpdate(), 'oripa.html が とれない ときは エラー（シートは そのまま）');
  ok(O.doGet().content === oh, 'とれなかった ときも まえに とった オリパを 出す');
  // リアルタイムたいせん：へやを つくって 入れる（デッキの チェックは Code.gs の カード）
  const basic = Object.values(BY_ID).find((d) => d.basic && d.color === 'R').id, deck = Array(20).fill(basic);
  m.setUser('taro@school.ed.jp'); const room = O.mtgRtCreate({ d: deck, n: [1, 2] });
  m.setUser('hanako@school.ed.jp'); const j = O.mtgRtJoin({ c: room.c, d: deck, n: [3, 4] });
  ok(/^\d{4}$/.test(room.c) && j.st === 'play' && j.foe.d.length === 20, 'オリパ専用：リアルタイムたいせんの へやは つかえる');
  const e1 = O.mtgRtEnd({ c: room.c, k: room.k, why: 'resign' });
  ok(e1.st === 'over' && e1.pts === null && !m.book.sheets['デッキの点'], 'オリパ専用：けっかで 本編の「デッキの点」は つけない（シートも つくらない）');
  throws(() => O.mtgRtCreate({ d: deck.slice(0, 19), n: [0, 0] }), 'オリパ専用：デッキの チェックは そのまま（19まいは だめ）'); }
{ const m = OG(OWNER); m.setNoFile(true);
  ok(/mtgAdminUpdate/.test(m.G.doGet().content), 'oripa.html が ない（Code.gs だけ はった）ときは あんないを 出す');
  m.G.mtgAdminUpdate();
  ok(m.G.doGet().content.includes('oripa-built'), 'mtgAdminUpdate の あとは とって きた オリパを 出す'); }

// ---- 第31弾：セーブ互換（まえの 統合版 Code.gs → オリパ専用 Code.gs を おなじ プロジェクトに はりかえる）----
// まえの 版（本編 いっしょ。OLD_GAS で ファイルを えらべる。きまりは gas-main/Code.gs）が 書いた セーブ・SALT・シートを、あたらしい オリパ専用が そのまま よみかきできるか
{ const OLD = process.env.OLD_GAS || MAIN_FILE;
  const old = makeGas0('taro@school.ed.jp', { file: OLD });
  const sv = (pts) => JSON.stringify({ 'motg-sansu-oripa-v1': JSON.stringify({ pts, gp: 4, cards: { W10: 2 }, learn: { units: { add: { ok: 12, clear: 1, dan: 3 } } }, tot: { c: pts, g: 4 }, days: {} }), 'motg-sansu-oripa:no': '7' });
  const a = sv(1234), b = sv(56), big = JSON.stringify({ 'motg-sansu-oripa-v1': 'z'.repeat(100000) });
  old.G.mtgOripaSave(a);
  old.setUser('hanako@school.ed.jp'); old.G.mtgOripaSave(b); old.G.mtgSaveUpload('{"mtg-adventure-v1":"main"}'); // 本編の ひきつぎも ある シート
  old.setUser('jiro@school.ed.jp'); old.G.mtgOripaSave(big);
  // まえの 版の「ゲームを 最新に する」：まえの GitHub（gas/ に index.html・cards.json・oripa.html。サーバーの 版は まえの 版の もの）を まねる
  old.setUser(OWNER);
  old.setMissing((n) => { try { return readFileSync(join(ROOT, n === 'oripa.html' ? 'gas' : 'gas-main', n), 'utf8'); } catch { return null; } });
  const OV = old.G.SERVER_VER;
  old.setWeb((n, t) => (n === 'oripa.html' ? t.replace(/<!--oripa-built:(\d+) server:\w*/, (_, x) => `<!--oripa-built:${+x + 5000} server:${OV}`)
    : n === 'index.html' ? t.replace(/<!--mtg-built:(\d+) server:\w*/, (_, x) => `<!--mtg-built:${+x + 5000} server:${OV}`) : t.replace(/"server":"\w*"/, `"server":"${OV}"`)));
  let oldUpd = ''; try { old.G.mtgAdminUpdate(); oldUpd = 'ok'; } catch (e) { oldUpd = e.message; }
  const salt = old.props.SALT, rows0 = JSON.stringify(old.book.sheets['ひきつぎ'].sh.cells);
  // おなじ スプレッドシート・スクリプト プロパティ（SALT）で、Code.gs だけ オリパ専用に はりかえる
  const neu = OG('taro@school.ed.jp', { share: old }); neu.setNoFile(true);
  const ra = neu.G.mtgOripaLoad(); neu.setUser('hanako@school.ed.jp'); const rb = neu.G.mtgOripaLoad(); neu.setUser('jiro@school.ed.jp'); const rbig = neu.G.mtgOripaLoad();
  ok(salt && neu.props.SALT === salt && ra?.data === a && rb?.data === b && rbig?.data === big && JSON.stringify(neu.book.sheets['ひきつぎ'].sh.cells) === rows0,
    `セーブ互換：まえの 版（${OLD}）が 書いた オリパの セーブを、オリパ専用が そのまま よめる（SALT・読めない 番号・45000字ずつの 行 が おなじ。よむ だけでは シートは かわらない）`);
  neu.setUser('taro@school.ed.jp'); const a2 = sv(2000); neu.G.mtgOripaSave(a2);
  old.setUser('taro@school.ed.jp');
  const cells = neu.book.sheets['ひきつぎ'].sh.cells.slice(1).filter((r) => r && r[0]);
  ok(old.G.mtgOripaLoad().data === a2 && cells.filter((r) => /:oripa$/.test(r[0])).length === 3 && cells.length === 4 && old.G.mtgSaveDownload() === null,
    'セーブ互換：オリパ専用が 書いた セーブを まえの 版も よめる（もどしても だいじょうぶ）。1人 1行の まま・本編の ひきつぎの 行は さわらない');
  neu.setUser(OWNER); const cl = neu.G.mtgOripaClass();
  ok(cl.rows.length === 2 && cl.rows[0].no === 7 && cl.rows[0].units.add.dan === 3, 'セーブ互換：先生画面も まえの 版の セーブから 出る');
  ok(oldUpd === 'ok' && neu.G.doGet().content.includes('oripa-built'), `セーブ互換：まえの 版の「ゲームを 最新に する」で とって あった オリパを、Code.gs だけ はりかえた あとも 出せる（${oldUpd}）`);
  neu.setUser(''); throws(() => neu.G.mtgOripaLoad(), 'セーブ互換：ログイン なしでは よめない（まえと おなじ）'); }

// ---- さんすうオリパの 先生画面（第19弾）：先生だけ・がくしゅうの すすみ だけ ----
{ const m = OG('taro@school.ed.jp'), O = m.G;
  const dk = (ago) => { const d = new Date(Date.now() - ago * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const DAYS = { [dk(0)]: [40, 2], [dk(3)]: [25, 0], [dk(60)]: [999, 9], 'x-1': [5, 5], [dk(1)]: ['7', -3] }; // 第30弾：あつめた きろく（60日 まえ・へんな キーは わたさない）
  const sv = (no, learn, pts, gp, extra = {}) => JSON.stringify({ 'motg-sansu-oripa-v1': JSON.stringify({ pts, gp, cards: { W10: 3, R26: 1 }, decks: [{ id: 'd0', cards: ['W10'] }], tcg: 1, learn, ...extra }), ...(no ? { 'motg-sansu-oripa:no': String(no) } : {}) });
  O.mtgOripaSave(sv(12, { units: { add: { ok: 31, clear: 1, dan: 4 }, sub: { ok: 3, clear: 0, dan: 1 }, mix: { ok: 0, dan: 1 }, word: { ok: 12, clear: 1, dan: 2 }, mul: { ok: 0 }, hyaku: { ok: 57, clear: 1, dan: 6, bt: { 6: 81234 } }, flash: { ok: 8, clear: 0, dan: 3 }, nanpure: { ok: 4, clear: 0, dan: 2 }, ord: { ok: 6, clear: 0, dan: 3 } }, kaki: { ok: 11, clear: 1 } }, 410, 9, { tot: { c: 1234.7, g: 21 }, days: DAYS }));
  m.setUser('hanako@school.ed.jp'); O.mtgOripaSave(sv(3, { units: { add: { ok: 5, dan: 2 } }, kaki: { ok: 2, clear: 0 } }, 120, 0));
  m.setUser('jiro@school.ed.jp'); O.mtgOripaSave(sv(0, { units: {} }, 200, 0));
  { const mm = makeGas('saburo@school.ed.jp', { share: m }); mm.G.mtgSaveUpload('{"mtg-adventure-v1":"x"}'); } // まえの 版で あずけた 本編の ひきつぎ（一覧には 出ない）
  m.setUser('taro@school.ed.jp');
  throws(() => O.mtgOripaClass(), '先生画面：先生で ない アカウントは よべない');
  m.setUser('');
  throws(() => O.mtgOripaClass(), '先生画面：ログイン なしも よべない');
  m.setUser(OWNER);
  const cl = O.mtgOripaClass(), rs = cl.rows;
  ok(rs.length === 3 && rs.map((r) => r.no).join() === '3,12,未登録', `先生画面：先生は よべる。オリパの セーブ だけ（本編の ひきつぎは 出ない）・出席番号の じゅん・未登録は さいご（${rs.map((r) => r.no).join()}）`);
  const t = rs[1];
  ok(t.units.add.dan === 4 && t.units.add.ok === 31 && t.units.add.clear === 1 && t.units.sub.dan === 1 && t.units.sub.ok === 3 && t.units.sub.clear === 0 && t.units.word.clear === 1 && t.units.mix.ok === 0 && t.units.mul.dan === 1 && t.kaki.ok === 11 && t.kaki.clear === 1 && t.pts === 410 && t.gp === 9 && t.at > 0,
    `先生画面：セーブから 単元ごとの だん・せいかい数・初クリア、かきかえの 合格数、コイン・GP を ぬきだす ${JSON.stringify(t)}`);
  ok(Object.keys(t).sort().join() === 'at,col,days,gp,kaki,no,pts,tot,units' && !JSON.stringify(cl).includes('W10') && !JSON.stringify(cl).includes('decks'), '先生画面：カード・デッキは かえさない（がくしゅうの すすみ だけ）');
  ok(t.tot.c === 1234 && t.tot.g === 21 && Object.keys(t.days).sort().join() === [dk(3), dk(1), dk(0)].sort().join() && t.days[dk(0)].join() === '40,2' && t.days[dk(1)].join() === '7,0'
    && rs[0].tot.c === 120 && rs[0].tot.g === 0 && !Object.keys(rs[0].days).length && rs[2].tot.c === 200,
    `第30弾 先生画面：あつめた きろく（ぜんぶ の コイン・GP と さいきん 45日の 日べつ）を わたす。へんな 日・ふるい 日は わたさない。tot が ない セーブは いまの コイン・GP を ぜんぶ と する ${JSON.stringify({ tot: t.tot, days: t.days, h: rs[0].tot })}`);
  ok(Object.keys(t.units).join() === 'add,sub,chain,mix,word,mul,hyaku,flash,nanpure,ord' && JSON.stringify(t.units.flash) === '{"dan":3,"ok":8,"clear":0}' && JSON.stringify(t.units.nanpure) === '{"dan":2,"ok":4,"clear":0}' && rs[2].units.nanpure.dan === 1 && rs[2].units.nanpure.ok === 0 && rs[2].units.flash.dan === 1 && rs[2].units.chain.dan === 1 && rs[2].units.chain.ok === 0 && rs[2].units.add.dan === 1 && rs[2].units.add.ok === 0 && rs[2].units.hyaku.dan === 1 && rs[2].units.hyaku.ok === 0, '先生画面：単元は 10こ（第28弾の 3つ いじょうの けいさん・第49弾の ひゃくます・第50弾の フラッシュあんざん・第51弾の ナンプレ・第60弾の なんばんめ も。まだ ない 単元は 1だん・0もん）');
  ok(JSON.stringify(t.units.ord) === '{"dan":3,"ok":6,"clear":0}' && JSON.stringify(rs[0].units.ord) === '{"dan":1,"ok":0,"clear":0}' && JSON.stringify(rs[2].units.ord) === '{"dan":1,"ok":0,"clear":0}', `第60弾 先生画面：なんばんめも ほかの 単元と おなじ かたち。まえの セーブ（ord が ない）は 1だん・0もん ${JSON.stringify([t.units.ord, rs[0].units.ord, rs[2].units.ord])}`);
  ok(JSON.stringify(t.units.hyaku) === '{"dan":6,"ok":57,"clear":1}', `第49弾 先生画面：ひゃくますも ほかの 単元と おなじ かたち（だん・せいかい数・初クリア。ベストタイムは かえさない）${JSON.stringify(t.units.hyaku)}`);
  m.setUser('ume@school.ed.jp'); O.mtgOripaSave('{"motg-sansu-oripa-v1":"こわれた"}');
  m.setUser(OWNER); ok(O.mtgOripaClass().rows.length === 3, '先生画面：こわれた セーブは とばす（ほかの 子は 出る）');
  m.book.sheets['かんりしゃ'].sh.cells[1] = ['Tanaka@school.ed.jp ', '2組']; m.setUser('tanaka@school.ed.jp'); // オリパ専用には 開発モードが ない：先生は シートに じかに 書く
  ok(O.mtgOripaClass().rows.length === 3, '先生画面：かんりしゃ シートに 書いた 先生も よべる');
  // 第43弾：カードの 収集率（けいさんモード＝がくしゅうモードの はんい 264しゅるい・TCGモード＝オリパで あつめられる カード 1365しゅるい）。しゅるいの かず だけ（どの カードか は かえさない）
  { const { trialPack, TRIAL_LEGENDS, packsFor } = await import(join(ROOT, 'js/data/packbattle.js'));
    const LRN = new Set([...trialPack().ids, ...TRIAL_LEGENDS]), TCG = new Set([...packsFor().flatMap((p) => p.ids), ...LRN].filter((id) => BY_ID[id])), ALL = TCG.size;
    // W10・G01（プール）・FG02（とくべつ枠の レジェンド。プールの そと）・SR01（TCG だけ）・CM01（本編 だけ：どちらにも かぞえない）・R26 は 0まい・U150 は ない カード・XX は へんな 数
    const cards = { W10: 3, G01: 1, FG02: 1, CM01: 2, SR01: 1, R26: 0, U150: 4, W02: 'x', W03: -1 };
    m.setUser('kiku@school.ed.jp'); O.mtgOripaSave(JSON.stringify({ 'motg-sansu-oripa-v1': JSON.stringify({ pts: 1, gp: 0, cards, learn: {} }), 'motg-sansu-oripa:no': '30' }));
    m.setUser('nashi@school.ed.jp'); O.mtgOripaSave(JSON.stringify({ 'motg-sansu-oripa-v1': JSON.stringify({ pts: 1, cards: 'こわれ' }), 'motg-sansu-oripa:no': '31' }));
    m.setUser('tanaka@school.ed.jp'); const rr = O.mtgOripaClass().rows, k = rr.find((r) => r.no === 30), n = rr.find((r) => r.no === 31), tz = rr.find((r) => r.no === 12);
    const want = (ids) => ids.filter((id) => (typeof cards[id] === 'number' && cards[id] > 0)).length;
    const wl = want(Object.keys(cards).filter((id) => LRN.has(id))), wt = want(Object.keys(cards).filter((id) => TCG.has(id)));
    ok(LRN.size === 264 && k.col.learn.join() === `${wl},264` && wl === 3 && k.col.tcg.join() === `${wt},${ALL}` && wt === 4 && ALL === 1365 && Object.keys(BY_ID).length > ALL && n.col.learn.join() === '0,264' && n.col.tcg.join() === `0,${ALL}`
      && tz.col.learn.join() === '2,264' && tz.col.tcg.join() === `2,${ALL}` && Object.keys(k.col).sort().join() === 'learn,tcg' && !JSON.stringify(k).includes('FG02') && !JSON.stringify(k).includes('CM01'),
      `第43弾 先生画面：カードの 収集率（もって いる しゅるい / 分母）。けいさんモードは がくしゅうモードの はんい（264）、TCGモードは オリパで あつめられる カード（ぜんぶの パック ＋ おためしの プール ＝ ${ALL}。本編 だけの カードは 入れない）。0まい・ない カード・へんな 数は かぞえない。カードの id は かえさない ${JSON.stringify({ k: k.col, n: n.col, t: tz.col })}`);
  }
}


// ---- 第40弾：ごほうびの コード（先生が 発行・子どもが うけとる。1人 1回・発行から 3じかん）----
{ const m = OG('taro@school.ed.jp'), O = m.G, D = vm.runInContext('Date', O), real = D.now; let skew = 0; D.now = () => real() + skew;
  const shRows = (n) => (m.book.sheets[n]?.sh.cells || []).slice(1).filter((r) => r && r.some((x) => x !== ''));
  // 発行は 先生だけ
  for (const u of ['taro@school.ed.jp', '', 'nise@other.example.com']) { m.setUser(u); throws(() => O.mtgRewardIssue({ k: 'coin', n: 100 }), `第40弾：先生で ない アカウント（${u || 'ログイン なし'}）は 発行 できない`); }
  m.setUser('taro@school.ed.jp'); throws(() => O.mtgRewardList(), '第40弾：先生で ない アカウントは 一覧を 見られない');
  ok(!shRows('ごほうび').length, '第40弾：先生で ない ときは シートに 書かない');
  m.setUser(OWNER);
  for (const [q, why] of [[{ k: 'coin', n: 0 }, 'コイン 0'], [{ k: 'coin', n: 1001 }, 'コイン 1001'], [{ k: 'gp', n: 31 }, 'GP 31'], [{ k: 'cut', n: 45 }, 'はやく 45分'], [{ k: 'card', n: 1 }, 'しゅるいが ない']]) throws(() => O.mtgRewardIssue(q), `第40弾：へんな 中身は 発行 しない（${why}）`);
  const c1 = O.mtgRewardIssue({ k: 'coin', n: 100 }), g1 = O.mtgRewardIssue({ k: 'gp', n: 5 }), t1 = O.mtgRewardIssue({ k: 'cut', n: 30 }), tAll = O.mtgRewardIssue({ k: 'cut', n: 0 });
  ok(/^\d{6}$/.test(c1.c) && c1.k === 'coin' && c1.n === 100 && c1.until - c1.at === 3 * 3600e3 && new Set([c1.c, g1.c, t1.c, tAll.c]).size === 4, `第40弾：先生は 発行 できる（すうじ 6けた・3じかん）${c1.c}`);
  const r0 = shRows('ごほうび');
  ok(r0.length === 4 && r0[0][0] === c1.c && r0[0][2] === 'coin' && r0[0][3] === '100' && !JSON.stringify(r0).includes('@'), '第40弾：コード・中身・発行した 日時を「ごほうび」シートに のこす（メールアドレスは 書かない）');
  // かさならない
  const many = new Set(); for (let i = 0; i < 200; i++) many.add(O.mtgRewardIssue({ k: 'gp', n: 1 }).c);
  ok(many.size === 200 && ![c1.c, g1.c, t1.c, tAll.c].some((c) => many.has(c)), '第40弾：発行した ことの ある コードとは かさならない（200こ）');
  // 子どもが うけとる
  m.setUser(''); throws(() => O.mtgRewardClaim({ c: c1.c }), '第40弾：ログイン なしでは うけとれない');
  m.setUser('taro@school.ed.jp');
  const a1 = O.mtgRewardClaim({ c: c1.c });
  ok(a1.st === 'ok' && a1.k === 'coin' && a1.n === 100 && a1.id === `${c1.c}:${c1.at}`, `第40弾：子どもが コードで うけとる（コイン 100）${JSON.stringify(a1)}`);
  const a2 = O.mtgRewardClaim({ c: c1.c });
  ok(a2.st === 'mine' && a2.id === a1.id && shRows('ごほうびの うけとり').length === 1, '第40弾：おなじ 子は 2回めは うけとれない（mine：記録は 1行の まま。ゲームは id で 2回 たさない）');
  ok(O.mtgRewardClaim({ c: `${c1.c.slice(0, 3)} ${c1.c.slice(3)}` }).st === 'mine' && O.mtgRewardClaim({ c: c1.c.replace(/\d/g, (d) => String.fromCharCode(0xff10 + +d)) }).st === 'mine', '第40弾：すきま・ぜんかくの すうじでも おなじ コード');
  m.setUser('hanako@school.ed.jp'); const b1 = O.mtgRewardClaim({ c: c1.c });
  m.setUser('jiro@school.ed.jp'); const j1 = O.mtgRewardClaim({ c: c1.c }), j2 = O.mtgRewardClaim({ c: g1.c });
  ok(b1.st === 'ok' && j1.st === 'ok' && j2.st === 'ok' && j2.k === 'gp' && j2.n === 5, '第40弾：おなじ コードを クラスの ほかの 子も 1回ずつ うけとれる（GP も）');
  const got = shRows('ごほうびの うけとり');
  ok(got.length === 4 && got.every((r) => /^[0-9a-f]{24}:oripa$/.test(r[2])) && !JSON.stringify(got).includes('school'), '第40弾：うけとった 人は 読めない 番号で「ごほうびの うけとり」シートに のこす');
  // パックを はやく：まって いない ときは うけとらない（コードは つかわない まま）
  const n1 = O.mtgRewardClaim({ c: t1.c, wait: false });
  ok(n1.st === 'nowait' && !n1.id && shRows('ごほうびの うけとり').length === 4, '第40弾：「パックを はやく」は パックを まって いない とき うけとらない（nowait・記録 しない）');
  const n2 = O.mtgRewardClaim({ c: t1.c, wait: true });
  ok(n2.st === 'ok' && n2.k === 'cut' && n2.n === 30 && O.mtgRewardClaim({ c: tAll.c, wait: true }).n === 0, '第40弾：まって いる ときは うけとれる（30分・ぜんぶ ＝ 0）');
  // ない・かたちが ちがう
  const all = new Set([...many, c1.c, g1.c, t1.c, tAll.c]); let free = 100000; while (all.has(String(free))) free++;
  const none = O.mtgRewardClaim({ c: String(free) });
  ok(none.st === 'none' && O.mtgRewardClaim({ c: '12345' }).st === 'bad' && O.mtgRewardClaim({ c: 'nozomi' }).st === 'bad', '第40弾：ない コード（none）・すうじ 6けた で ない（bad）');
  // 一覧（先生）
  m.setUser(OWNER); const L = O.mtgRewardList();
  ok(L.rows.length === 20 && L.rows.every((x, i) => typeof x.got === 'number' && (!i || L.rows[i - 1].at >= x.at)), '第40弾：先生の 一覧は あたらしい じゅんに 20こ まで');
  const L2 = (() => { const mm = OG(OWNER); const x = mm.G.mtgRewardIssue({ k: 'coin', n: 50 }); mm.setUser('taro@school.ed.jp'); mm.G.mtgRewardClaim({ c: x.c }); mm.setUser('hanako@school.ed.jp'); mm.G.mtgRewardClaim({ c: x.c }); mm.setUser(OWNER); return mm.G.mtgRewardList().rows; })();
  ok(L2.length === 1 && L2[0].got === 2 && L2[0].k === 'coin' && L2[0].n === 50, '第40弾：一覧に うけとった 人数が 出る');
  // 3じかん たつと つかえない（サーバーの 時計）
  skew = 3 * 3600e3 + 1000;
  m.setUser('saburo@school.ed.jp'); const o1 = O.mtgRewardClaim({ c: c1.c });
  m.setUser('taro@school.ed.jp'); const o2 = O.mtgRewardClaim({ c: c1.c });
  ok(o1.st === 'old' && o2.st === 'used' && !o1.k, '第40弾：発行から 3じかん すぎると じかんぎれ（old）。もう うけとった 子には used');
  skew = 0;
  // まちがいの 回数：10分に 10回で しばらく うけつけない（ほかの 子は かんけい ない）
  m.setUser('ume@school.ed.jp'); for (let i = 0; i < 10; i++) O.mtgRewardClaim({ c: '000000' });
  const mm1 = O.mtgRewardClaim({ c: g1.c }); m.setUser('kiku@school.ed.jp'); const mm2 = O.mtgRewardClaim({ c: g1.c });
  ok(mm1.st === 'many' && mm2.st === 'ok', '第40弾：まちがいが 10回 つづくと しばらく うけつけない（many。ほかの 子は うけとれる）');
  ok(!(m.book.sheets['ひきつぎ']?.sh.cells || []).length || !JSON.stringify(m.book.sheets['ひきつぎ'].sh.cells).includes(c1.c), '第40弾：子どもの セーブ（ひきつぎ）は サーバーでは さわらない（ゲームが たして あずける）');
  D.now = real; }
// ---- 第57弾：ミニイベント（先生が つくる・一覧・けす。子どもは やって いる・これからを もらう。きょうは サーバーの 日づけ）----
{ const m = OG('taro@school.ed.jp'), O = m.G, D = vm.runInContext('Date', O), real = D.now;
  const at = (iso) => { D.now = () => Date.parse(iso); }; // サーバーの 時計
  const day = (n) => { const t = new Date(Date.UTC(2026, 11, 9 + n)); return t.toISOString().slice(0, 10); }; // 2026-12-09 から n日
  const evRows = () => (m.book.sheets['ミニイベント']?.sh.cells || []).slice(1).filter((r) => r && r.some((x) => x !== ''));
  at('2026-12-09T03:00:00Z'); // 日本時間 12/9 12:00
  // 先生だけ
  for (const u of ['taro@school.ed.jp', '', 'nise@other.example.com']) {
    m.setUser(u);
    throws(() => O.mtgEventCreate({ u: 'add', s: day(0), e: day(3), n: 2 }), `第57弾：先生で ない アカウント（${u || 'ログイン なし'}）は ミニイベントを つくれない`);
    throws(() => O.mtgEventList(), `第57弾：先生で ない アカウント（${u || 'ログイン なし'}）は 一覧を 見られない`);
    throws(() => O.mtgEventDelete({ id: 'x' }), `第57弾：先生で ない アカウント（${u || 'ログイン なし'}）は けせない`);
  }
  ok(!evRows().length, '第57弾：先生で ない ときは シートに 書かない');
  m.setUser(OWNER);
  // 日づけ・たんげん・ばいりつの チェック
  for (const [q, why] of [[{ u: 'add', s: day(3), e: day(1), n: 2 }, 'はじまりが おわりより あと'], [{ u: 'add', s: day(-5), e: day(-1), n: 2 }, 'おわりが きのう（すぎて いる）'], [{ u: 'add', s: '2026-02-30', e: day(1), n: 2 }, 'ない 日（2/30）'],
    [{ u: 'add', s: '12/9', e: day(1), n: 2 }, '日づけの かたちが ちがう'], [{ u: 'add', s: day(0), e: '', n: 2 }, 'おわりが ない'], [{ u: 'kaki', s: day(0), e: day(1), n: 2 }, 'がくしゅうの たんげんで ない（かきかえ）'], [{ u: 'pack', s: day(0), e: day(1), n: 2 }, 'ない たんげん'],
    [{ u: 'add', s: day(0), e: day(1), n: 4 }, 'ばいりつ 4'], [{ u: 'add', s: day(0), e: day(1), n: 1 }, 'ばいりつ 1'], [{ u: 'add', s: day(0), e: day(1), n: 20 }, 'ばいりつ 20']]) throws(() => O.mtgEventCreate(q), `第57弾：つくれない（${why}）`);
  ok(!evRows().length, '第57弾：だめな ときは シートに 書かない');
  const a = O.mtgEventCreate({ u: 'add', s: day(0), e: day(0), n: 2 }); // きょう 1日 だけ
  const b = O.mtgEventCreate({ u: 'add', s: day(-3), e: day(2), n: 5 }); // きのうより まえから（おわりが すぎて いなければ よい）
  const c = O.mtgEventCreate({ u: 'hyaku', s: day(2), e: day(4), n: 10 }); // これから
  ok(a.st === 'now' && b.st === 'now' && c.st === 'soon' && a.n === 2 && a.u === 'add' && a.s === day(0) && /^[0-9a-f]{10}$/.test(a.id) && new Set([a.id, b.id, c.id]).size === 3, `第57弾：先生は つくれる（きょう 1日・まえから・これから）${JSON.stringify(a)}`);
  const r0 = evRows();
  ok(r0.length === 3 && r0[0][1] === 'add' && r0[0][2] === day(0) && r0[0][4] === '2' && !JSON.stringify(r0).includes('@'), '第57弾：「ミニイベント」シートに のこす（メールアドレスは 書かない）');
  // 子どもが もらう（ログイン なしでも よい）・きょうは サーバーの 日づけ
  m.setUser('taro@school.ed.jp');
  const k0 = O.mtgEvents();
  ok(k0.today === '2026-12-09' && k0.now === Date.parse('2026-12-09T03:00:00Z') && k0.rows.length === 3 && k0.rows.every((x) => x.id && x.u && x.s && x.e && x.n && !('at' in x)), `第57弾：子どもは やって いる・これからの イベントと サーバーの きょう・時刻を もらう ${k0.today}`);
  m.setUser(''); ok(O.mtgEvents().rows.length === 3, '第57弾：ログイン して いなくても もらえる（コインの ばいりつ だけ）');
  // 日本時間で 日が かわる（UTC では まだ 12/9）
  at('2026-12-09T15:30:00Z'); // 日本時間 12/10 0:30
  const k1 = O.mtgEvents();
  ok(k1.today === '2026-12-10' && k1.rows.length === 2 && !k1.rows.some((x) => x.id === a.id), '第57弾：日本時間の 0じで 日が かわる（きのうで おわった イベントは もう 出さない）');
  m.setUser(OWNER);
  const L1 = O.mtgEventList();
  ok(L1.today === '2026-12-10' && L1.rows.map((x) => x.st).join() === 'now,soon,end' && L1.rows[0].id === b.id && L1.rows[2].id === a.id, `第57弾：先生の 一覧は 開催中 → 予定 → 終了（サーバーの 日づけで きめる）${L1.rows.map((x) => x.st)}`);
  throws(() => O.mtgEventCreate({ u: 'add', s: '2026-12-09', e: '2026-12-09', n: 3 }), '第57弾：日本時間で きょうが 12/10 なら おわりが 12/9 は つくれない');
  ok(O.mtgEventCreate({ u: 'add', s: '2026-12-10', e: '2026-12-10', n: 3 }).st === 'now', '第57弾：おわりが きょう（12/10）なら つくれる');
  at('2026-12-11T03:00:00Z'); ok(O.mtgEventList().rows.find((x) => x.id === c.id).st === 'now', '第57弾：はじまりの 日に なると 開催中');
  at('2026-12-14T03:00:00Z'); ok(O.mtgEventList().rows.every((x) => x.st === 'end') && !O.mtgEvents().rows.length, '第57弾：ぜんぶ おわると 子どもには 出さない（一覧には 終了で のこる）');
  at('2026-12-09T03:00:00Z');
  // けす（いつでも）
  const n0 = evRows().length;
  ok(O.mtgEventDelete({ id: b.id }).ok === true && evRows().length === n0 - 1 && !O.mtgEvents().rows.some((x) => x.id === b.id) && !O.mtgEventList().rows.some((x) => x.id === b.id), '第57弾：先生は 開催中でも けせる（子どもにも もう 出ない）');
  ok(O.mtgEventDelete({ id: c.id }).ok && O.mtgEventDelete({ id: c.id }).ok && evRows().length === n0 - 2, '第57弾：予定も けせる・もう ない ものを けしても こまらない');
  ok(O.mtgEventDelete({ id: a.id }).ok && evRows().length === n0 - 3, '第57弾：終了も けせる');
  throws(() => O.mtgEventDelete({}), '第57弾：けす イベントを えらんで いない ときは エラー');
  // かんりしゃ シートの 先生も つかえる（ごほうびと おなじ しくみ）
  O.mtgOripaClass(); m.book.sheets['かんりしゃ'].sh.cells[1] = ['kyoto@school.ed.jp', '3組'];
  m.setUser('kyoto@school.ed.jp'); ok(O.mtgEventCreate({ u: 'mul', s: day(0), e: day(1), n: 3 }).u === 'mul' && O.mtgEventList().rows.length >= 1, '第57弾：「かんりしゃ」シートに 書いた 先生も つくれる');
  ok(O.mtgEventCreate({ u: 'ord', s: day(0), e: day(1), n: 2 }).u === 'ord', '第60弾：なんばんめも ミニイベントに できる');
  m.book.sheets['かんりしゃ'].sh.cells[1] = ['', ''];
  D.now = real; }
// ---- 第58弾：たびびとの ちょうせんの あいことば（先生が 発行・子どもが つかう。ひらがな・3じかん・1人 1回）----
{ const m = OG('taro@school.ed.jp'), O = m.G, D = vm.runInContext('Date', O), real = D.now; let skew = 0; D.now = () => real() + skew;
  const shRows = (n) => (m.book.sheets[n]?.sh.cells || []).slice(1).filter((r) => r && r.some((x) => x !== ''));
  for (const u of ['taro@school.ed.jp', '', 'nise@other.example.com']) {
    m.setUser(u);
    throws(() => O.mtgTabiIssue(), `第58弾：先生で ない アカウント（${u || 'ログイン なし'}）は あいことばを 発行 できない`);
    throws(() => O.mtgTabiList(), `第58弾：先生で ない アカウント（${u || 'ログイン なし'}）は 一覧を 見られない`);
  }
  ok(!shRows('たびびとの あいことば').length, '第58弾：先生で ない ときは シートに 書かない');
  m.setUser(OWNER);
  const a1 = O.mtgTabiIssue();
  ok(/^[ぁ-ゖ]{4,12}$/.test(a1.w) && !/[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽぁぃぅぇぉっゃゅょゎ]/.test(a1.w) && a1.until - a1.at === 3 * 3600e3, `第58弾：先生は ひらがなの あいことばを 発行 できる（だくてん・小さい 字 なし・3じかん）${a1.w}`);
  const many = new Set([a1.w]); for (let i = 0; i < 150; i++) many.add(O.mtgTabiIssue().w);
  ok(many.size === 151, '第58弾：まだ つかえる あいことばとは かさならない（151こ）');
  const r0 = shRows('たびびとの あいことば');
  ok(r0.length === 151 && r0[0][0] === a1.w && !JSON.stringify(r0).includes('@'), '第58弾：あいことばと 発行した 日時を シートに のこす（メールアドレスは 書かない）');
  // 子どもが つかう
  m.setUser(''); throws(() => O.mtgTabiClaim({ w: a1.w }), '第58弾：ログイン なしでは つかえない');
  m.setUser('taro@school.ed.jp');
  const c1 = O.mtgTabiClaim({ w: a1.w });
  ok(c1.st === 'ok' && c1.id === `${a1.w}:${a1.at}`, `第58弾：子どもが あいことばを つかう ${JSON.stringify(c1)}`);
  const c2 = O.mtgTabiClaim({ w: ` ${a1.w} ` });
  ok(c2.st === 'mine' && c2.id === c1.id && shRows('たびびとの あいことばの うけとり').length === 1, '第58弾：おなじ 子（セーブ）は 2回めは つかえない（mine。記録は 1行の まま）');
  m.setUser('hanako@school.ed.jp'); const h1 = O.mtgTabiClaim({ w: a1.w });
  ok(h1.st === 'ok', '第58弾：おなじ あいことばを クラスの ほかの 子も 1回ずつ つかえる');
  ok(shRows('たびびとの あいことばの うけとり').every((r) => /^[0-9a-f]{24}:oripa$/.test(r[2])), '第58弾：つかった 人は 読めない 番号で のこす');
  // ない・かたち
  let free = 'ありがとう'; while (many.has(free)) free += 'あ';
  ok(O.mtgTabiClaim({ w: free }).st === 'none' && O.mtgTabiClaim({ w: 'abc' }).st === 'bad' && O.mtgTabiClaim({ w: '123456' }).st === 'bad' && O.mtgTabiClaim({ w: 'あ' }).st === 'bad', '第58弾：ない ことば（none）・ひらがなで ない／みじかい（bad）');
  // 3じかん（サーバーの 時計）
  skew = 3 * 3600e3 + 1000;
  m.setUser('jiro@school.ed.jp'); const o1 = O.mtgTabiClaim({ w: a1.w });
  m.setUser('taro@school.ed.jp'); const o2 = O.mtgTabiClaim({ w: a1.w });
  ok(o1.st === 'old' && o2.st === 'mine', '第58弾：発行から 3じかん すぎると じかんぎれ（old）。もう つかった 子には mine');
  // じかんぎれの あとは おなじ ことばを また 発行 できる（あたらしい ほうが つかえる）
  m.setUser(OWNER); const again = []; for (let i = 0; i < 400 && !again.length; i++) { const x = O.mtgTabiIssue(); if (x.w === a1.w) again.push(x); }
  if (again.length) { m.setUser('taro@school.ed.jp'); const n2 = O.mtgTabiClaim({ w: a1.w }); ok(n2.st === 'ok' && n2.id !== c1.id, '第58弾：じかんぎれの あとに おなじ ことばが また 出たら、あたらしい ほうとして つかえる'); }
  skew = 0;
  // 一覧
  m.setUser(OWNER); const L = O.mtgTabiList();
  ok(L.rows.length === 20 && L.rows.every((x, i) => typeof x.got === 'number' && (!i || L.rows[i - 1].at >= x.at)), '第58弾：先生の 一覧は あたらしい じゅんに 20こ まで（つかった 人数 つき）');
  // まちがいの 回数
  m.setUser('ume@school.ed.jp'); for (let i = 0; i < 10; i++) O.mtgTabiClaim({ w: free });
  ok(O.mtgTabiClaim({ w: [...many][5] }).st === 'many', '第58弾：まちがいが 10回 つづくと しばらく うけつけない（many）');
  // かんりしゃ シートの 先生も 発行 できる
  m.setUser(OWNER); O.mtgOripaClass(); m.book.sheets['かんりしゃ'].sh.cells[1] = ['kyoto@school.ed.jp', '3組'];
  m.setUser('kyoto@school.ed.jp'); ok(/^[ぁ-ゖ]+$/.test(O.mtgTabiIssue().w), '第58弾：「かんりしゃ」シートに 書いた 先生も 発行 できる'); m.book.sheets['かんりしゃ'].sh.cells[1] = ['', ''];
  D.now = real; }
// ---- QR たいせんの 6けた コード（第26弾）：ゆうびんうけ（オリパ専用の Code.gs で）----
{ const QG = OG('taro@school.ed.jp'), G = QG.G, cache = QG.cache;
  const OF = 'MTGQR1o|ab12|pwpwpwpwpwpwpwpwpwpwpwpw|' + 'A'.repeat(43) + '|x|192.168.1.5~5000~h', AN = 'MTGQR1a|cd34|qwqwqwqwqwqwqwqwqwqwqwqw|' + 'B'.repeat(43) + '|c|192.168.1.6~5001~h';
  const h = G.mtgQrHost({ p: OF });
  ok(/^\d{4}[A-I]{2}$/.test(h.c) && h.k.length >= 16 && h.left === 5 * 60 * 1000, `QR コード：ホストが よびかけを あずけると 6けた（すうじ 4つ＋A〜I 2つ）の コードと ひみつの 番号・のこり 5分 ${h.c}`);
  ok(G.mtgQrPoll({ c: h.c, k: h.k }).st === 'wait', 'QR コード：へんじが まだ なら wait');
  const g = G.mtgQrGet({ c: h.c.toLowerCase() });
  ok(g.st === 'ok' && g.p === OF, 'QR コード：ゲストが コードで よびかけを うけとる（小さい 文字でも よい）');
  ok(G.mtgQrGet({ c: '12345' }).st === 'bad' && G.mtgQrGet({ c: '1234JJ' }).st === 'bad' && G.mtgQrGet({ c: h.c.slice(0, 4) + (h.c[4] === 'A' ? 'B' : 'A') + h.c[5] }).st === 'none', 'QR コード：かたちが ちがう（bad）・ない コード（none）');
  ok(G.mtgQrAnswer({ c: h.c, a: AN }).st === 'ok', 'QR コード：ゲストが へんじを あずける');
  ok(G.mtgQrAnswer({ c: h.c, a: AN }).st === 'used' && G.mtgQrGet({ c: h.c }).st === 'used', 'QR コード：つかった コードは もう つかえない（2人めは used）');
  ok(G.mtgQrPoll({ c: h.c, k: 'ちがう' }).st === 'none', 'QR コード：ひみつの 番号が ちがうと へんじは もらえない');
  const p1 = G.mtgQrPoll({ c: h.c, k: h.k });
  ok(p1.st === 'ok' && p1.a === AN && G.mtgQrPoll({ c: h.c, k: h.k }).st === 'none' && !JSON.parse(cache['qr:' + h.c]).h, 'QR コード：ホストが へんじを うけとると コードは おしまい（中身は けす）');
  throws(() => G.mtgQrHost({ p: 'MTGQR1a|x' }), 'QR コード：よびかけ で ない ものは あずからない');
  throws(() => G.mtgQrHost({ p: 'MTGQR1o|' + 'x'.repeat(2000) }), 'QR コード：ながすぎる ものは あずからない');
  // じかんぎれ（5分）：コードは「old」・へんじも うけとらない
  const h2 = G.mtgQrHost({ p: OF }), m2 = JSON.parse(cache['qr:' + h2.c]); m2.at -= 5 * 60 * 1000 + 1; cache['qr:' + h2.c] = JSON.stringify(m2);
  ok(G.mtgQrGet({ c: h2.c }).st === 'old' && G.mtgQrAnswer({ c: h2.c, a: AN }).st === 'old' && G.mtgQrPoll({ c: h2.c, k: h2.k }).st === 'old', 'QR コード：5分 たつと じかんぎれ（old）');
  // やめた コードは つかえない
  const h3 = G.mtgQrHost({ p: OF }); G.mtgQrEnd({ c: h3.c, k: h3.k });
  ok(G.mtgQrGet({ c: h3.c }).st === 'used', 'QR コード：ホストが やめた コードは つかえない');
  // かさなり：まだ つかえる コードとは かさならない（つくりなおす）
  const seen = new Set(); let dup = 0;
  for (let i = 0; i < 300; i++) { const x = G.mtgQrHost({ p: OF }); if (seen.has(x.c)) dup++; seen.add(x.c); }
  ok(dup === 0, `QR コード：まだ つかえる コードと かさならない（300こ）`);
  ok(!rows('ひきつぎ').some((r) => JSON.stringify(r).includes('MTGQR1')), 'QR コード：シートには 書かない（キャッシュ だけ）');
}

console.log(bad ? `\n${bad}こ NG` : '\nぜんぶ OK');
process.exit(bad ? 1 : 0);
