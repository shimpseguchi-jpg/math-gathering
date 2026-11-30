// アンティ（かった ときに もらえる カード）の あいてごとの プールを つくる：node tools/gen_antepools.mjs → js/data/antepools.js を 書きなおす
// 2026-11-30。どの あいても コモン 10・アンコモン 5・レア 2・レジェンド 1 の 18しゅるい（おなじ カードは 1つ だけ）。かつと この 18しゅるいから 1まい（どれも おなじ 出やすさ）
// えらびかた（したがき。あとで 人が 見なおす。直す ときは ここの CPU の せってい か、できた antepools.js を じかに 直す）：
//   ① その ステージで 手に 入る はんいの 弾（sets）から ② あいての デッキに 入って いる カード（deck）を いちばん さきに
//   ③ あいての 色に あう カード ④ テーマの ことば（kw：名前・タイプ・文・タイプの なかま・キーワード）に あう カード
//   レジェンドは 人が えらんだ「かんばん」の 1まい（legend）
import { writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { SETS, BY_ID } from '../js/data/cards.js';
import { CARD_TEXT } from '../js/data/texts.js';
import { colorsOf } from '../js/engine/game.js';
import { POOL1 } from '../js/data/pool1.js';
import { PB_GUILD, PB_EX, foesOf } from '../js/data/packbattle.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const S1 = ['p1', 1, 2]; // ステージ 1〜3：さいしょから ひらいて いる みならい（1年生の プール）・第1弾・第2弾
const RAV = [9, 1, 2, 3, 4, 5]; // ラヴニカ（ステージ 4・5）：ラヴニカ の サブセット を 中心に 第1〜5弾
const HARD = [1, 2, 3, 4, 5]; // しゅうまつの しま（ステージ 6）
// id：セーブの あいての なまえ（ステージ 1 は kihon の id、ほかは floorId）。cols：色（'' ＝ むしょく）
const CPU = [
  // ステージ 1 みならいの みち
  { id: 'kh1', who: 'ゴブリンの ガブ', cols: 'R', sets: S1, legend: 'R26', kw: /ゴブリン|goblin|速攻|haste|とつげき/, small: true },
  { id: 'pb2', who: 'ひつじかいの メエ', cols: 'W', sets: S1, legend: 'W26', kw: /絆魂|lifelink|防衛|defender|ライフ|警戒|vigilance|まも/ },
  { id: 'kh2', who: 'そらの ソラ', cols: 'U', sets: S1, legend: 'U08', kw: /飛行|flying|鳥|bird/ },
  { id: 'pb1', who: 'もりの モリー', cols: 'G', sets: S1, legend: 'G102', kw: /\+1\/\+1|トランプル|trample|大き/, big: true },
  { id: 'kh3', who: 'テフェリーの でし ミラ', cols: 'WU', sets: S1, legend: 'W09', kw: /飛行|flying|防衛|defender|インスタント|ウィザード|wizard/ },
  // ステージ 2 テーロス（かんたん）
  { id: 'hydra', who: 'ハイドラ', cols: 'G', sets: S1, legend: 'G26', kw: /ハイドラ|hydra|\+1\/\+1|カウンター/ },
  { id: 'clock', who: 'からくり とけいとう', cols: '', sets: S1, legend: 'C10', kw: /アーティファクト|artifact|構築物|construct|12/ },
  { id: 'horde', who: 'ミノタウルスの たいぐん', cols: 'R', sets: S1, legend: 'R08', kw: /ミノタウルス|minotaur|トークン|token|召集|むれ|戦士|warrior/ },
  { id: 'factory', who: 'ゴーレム工場', cols: '', sets: S1, legend: 'C16', kw: /ゴーレム|golem|アーティファクト|artifact|構築物|construct/ },
  { id: 'dragon', who: 'たからの 山の ドラゴン', cols: 'R', sets: S1, legend: 'R37', kw: /ドラゴン|dragon|宝物|treasure|金|たから/ },
  // ステージ 3 テーロス（ふつう）。黒の あいては 黒の ある 第3弾（エレボスを たおすと ひらく パック）も
  { id: 'slime', who: 'ふえる スライム', cols: 'G', sets: S1, legend: 'G40', kw: /トークン|token|ウーズ|ooze|ふえ|コピー/ },
  { id: 'twins', who: 'ふたごの きょじん', cols: 'R', sets: S1, legend: 'R99', kw: /巨人|giant|2体|ふたり|もう 1体/ },
  { id: 'xenagos', who: 'ゼナゴス', cols: 'RG', sets: S1, legend: 'R40', kw: /サテュロス|satyr|速攻|haste|うたげ|宴/ },
  { id: 'gorgon', who: 'メドゥーサ', cols: 'KG', sets: [...S1, 3], legend: 'K41', kw: /ゴルゴン|gorgon|接死|deathtouch|石|タップ/ },
  { id: 'erebos', who: '死者の神 エレボス', cols: 'K', sets: [...S1, 3], legend: 'K36', kw: /エレボス|死|墓地|神|god|ライフを 失/ },
  // ステージ 4・5 ラヴニカ（ギルドの リーダーは じぶんの デッキの カード から）
  { id: 'boros', who: 'オレリア', cols: 'RW', sets: RAV, legend: 'RV05', kw: /大隊|兵士|soldier|速攻|二段攻撃|先制攻撃/ },
  { id: 'selesnya', who: 'トロスターニ', cols: 'GW', sets: RAV, legend: 'G69', kw: /苗木|トークン|token|ライフ|召集|絆魂/ },
  { id: 'simic', who: 'ヴォレル', cols: 'GU', sets: RAV, legend: 'GU06', kw: /\+1\/\+1|カウンター|適応|ミュータント|進化/ },
  { id: 'izzet', who: 'ニヴ＝ミゼット', cols: 'UR', sets: RAV, legend: 'RV20', kw: /インスタント|ソーサリー|ウィザード|wizard|ダメージ/ },
  { id: 'golgari', who: 'ジャラド', cols: 'KG', sets: RAV, legend: 'KG06', kw: /墓地|死亡|ゾンビ|ゴルゴン|昆虫|切削/ },
  { id: 'azorius', who: 'イスペリア', cols: 'WU', sets: RAV, legend: 'RV30', kw: /留置|タップ|防衛|飛行|スフィンクス/ },
  { id: 'rakdos', who: 'ラクドス', cols: 'KR', sets: RAV, legend: 'RV35', kw: /ダメージ|速攻|デーモン|悪魔|ライフを 失/ },
  { id: 'orzhov', who: 'テイサ', cols: 'WK', sets: RAV, legend: 'K66', kw: /絆魂|ライフ|ゆすり|強請|スピリット|クレリック/ },
  { id: 'gruul', who: 'ボルボルグミ', cols: 'RG', sets: RAV, legend: 'RV45', kw: /トランプル|大き|サイクロプス|ゴブリン|速攻/, big: true },
  { id: 'dimir', who: 'ラザーヴ', cols: 'UK', sets: RAV, legend: 'U57', kw: /コピー|まね|ならず者|ローグ|切削|カードを 引/ },
  { id: 'jace', who: 'ジェイス', cols: 'U', sets: [8, ...RAV], legend: 'PW02', kw: /ジェイス|ウィザード|wizard|カードを 引|コピー|インスタント/ },
  // ステージ 6 しゅうまつの しま
  { id: 'harisen', who: 'とげとげ ハリセン', cols: 'R', sets: HARD, legend: 'R43', kw: /ダメージ|1点|とげ|先制攻撃/ },
  { id: 'kameron', who: 'かたい カメロン', cols: 'G', sets: HARD, legend: 'G40', kw: /防衛|到達|カメ|亀|かた/, tough: true },
  { id: 'konkon', who: 'スナイパーギツネ コンコン', cols: 'W', sets: HARD, legend: 'W91', kw: /ダメージ|狐|キツネ|弓|射手|archer|到達|ねら/ },
  { id: 'rirara', who: 'うたう セイレーン リララ', cols: 'U', sets: HARD, legend: 'U44', kw: /タップ|ねむ|セイレーン|siren|マーフォーク|アンタップ しない/ },
  { id: 'owaron', who: 'しゅうまつの りゅう オワロン', cols: 'KR', sets: HARD, legend: 'R26', kw: /ドラゴン|dragon|デーモン|ダメージ|飛行/ },
  // ステージ 7 番外編の 挑戦者たち（じぶんの 番外編の 弾 から）
  { id: 'ex_touko', who: '青崎橙子', cols: 'UK', sets: [17], legend: 'MY04', kw: /人形|にんぎょう|トークン/ },
  { id: 'ex_fgo', who: 'カルデアの 挑戦者', cols: 'WU', sets: [10, 14], legend: 'FG20', kw: /宝具|NP|サーヴァント/ },
  { id: 'ex_hoshi', who: '星', cols: 'UR', sets: [11], legend: 'SR19', kw: /戦技|必殺技|開拓者/ },
  { id: 'ex_kyuu', who: '穹', cols: 'WK', sets: [15], legend: 'SR81', kw: /記憶|精霊|黄金裔|戦技/ },
  { id: 'ex_akira', who: 'アキラ', cols: 'WK', sets: [12, 16], legend: 'ZZ107', kw: /ブレイク|エージェント|連携/ },
  { id: 'ex_rin', who: 'リン', cols: 'UR', sets: [12, 16], legend: 'ZZ86', kw: /異常|紊乱|属性/ },
  { id: 'ex_aoko', who: '青崎青子', cols: 'UR', sets: [17], legend: 'MY01', kw: /魔弾|マジックガンナー|魔力|インスタント|ソーサリー/ },
  { id: 'ex_alice', who: '久遠寺有珠', cols: 'KG', sets: [17], legend: 'MY02', kw: /プロイ|トークン|魔力|グレートスリー/ },
];
const NEED = { C: 10, U: 5, R: 2, L: 1 };
const deckOf = (id) => new Set([...(PB_GUILD[id]?.ids || []), ...(PB_GUILD[id]?.hard || []), ...(PB_EX[id]?.ids || [])]);
const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const IN_P1 = new Set(POOL1);
function source(sets) {
  const ids = new Set();
  for (const s of sets) {
    if (s === 'p1') POOL1.forEach((id) => ids.add(id));
    else SETS.find((x) => x.id === s)?.cards.forEach((c) => !c.noPack && ids.add(c.id));
  }
  return [...ids].filter((id) => BY_ID[id] && !BY_ID[id].noPack);
}
function score(cpu, id, deck) {
  const d = BY_ID[id], t = CARD_TEXT[id] || {}, cols = colorsOf(d), want = [...cpu.cols];
  let s = 0;
  if (deck.has(id)) s += 100;
  if (!cols.length) s += want.length ? 8 : 30; // むしょく
  else if (cols.every((c) => want.includes(c))) s += 30 + (cols.length > 1 && cols.length === want.length ? 12 : 0);
  else s -= 100; // ほかの 色（たりない ときの ほけん だけ）
  const words = `${t.name || d.name} ${t.type || ''} ${t.text || ''} ${(d.sub || []).join(' ')} ${(d.kw || []).join(' ')} ${(d.types || []).join(' ')}`;
  s += Math.min(3, (words.match(new RegExp(cpu.kw.source, 'g')) || []).length) * 12;
  if (cpu.sets.includes('p1') && IN_P1.has(id)) s += 10; // ステージ 1〜3 は かんたんな カードを すこし さきに
  if (cpu.small && d.cost <= 2) s += 6;
  if (cpu.big && (d.pow || 0) >= 4) s += 8;
  if (cpu.tough && (d.tou || 0) >= 4) s += 8;
  if (cpu.sets.includes(9) && /^RV/.test(id)) s += 10; // ラヴニカの あいては ラヴニカの カードを さきに
  return s + hash(`${cpu.id}:${id}`) * 5; // おなじ 点の ときの じゅんばん（いつも おなじ）
}
const out = {}, report = [];
for (const cpu of CPU) {
  const deck = deckOf(cpu.id), ids = source(cpu.sets), pool = [];
  for (const r of ['C', 'U', 'R']) {
    const cand = ids.filter((id) => BY_ID[id].rar === r && id !== cpu.legend).map((id) => [id, score(cpu, id, deck)]).sort((a, b) => b[1] - a[1]);
    pool.push(...cand.slice(0, NEED[r]).map((x) => x[0]));
    if (cand.length < NEED[r]) throw new Error(`${cpu.id}：${r} が たりない`);
  }
  if (!BY_ID[cpu.legend] || BY_ID[cpu.legend].rar !== 'L') throw new Error(`${cpu.id}：レジェンド ${cpu.legend} が おかしい`);
  pool.push(cpu.legend);
  out[cpu.id] = pool;
  const off = pool.filter((id) => { const c = colorsOf(BY_ID[id]); return c.length && !c.every((x) => cpu.cols.includes(x)); });
  report.push(`${cpu.id}（${cpu.who}・${cpu.cols || 'むしょく'}）${off.length ? `　ほかの 色：${off.join(' ')}` : ''}`);
}
// ---- 「つよい」版（2026-11-30）：3回 かつと ひらく。プールは コモン 6・アンコモン 7・レア 3・レジェンド 2（ふつうの プールと かさなって よいが、テーマに あう つよい カードへ 格上げ）
//   点は ふつうと おなじ けいさんに「つよさ」（コスト・パワー＋タフネス）を 足す。レジェンドは かんばんの 1まい ＋ その はんいで いちばん 点の 高い レジェンド
const NEED_S = { C: 6, U: 7, R: 3, L: 2 };
// 人が きめた 入れかえ（じどうで うまく いかない あいて）
const STRONG_FIX = {
  pb2: [['W02', 'W105'], ['C02', 'W102'], ['W101', 'W38']],
  kh2: [['U14', 'U34'], ['C01', 'U10'], ['U02', 'U16']],
  simic: [['U01', 'GU03'], ['U18', 'GU10'], ['U34', 'GU02']],
  izzet: [['R14', 'UR08'], ['RV17', 'R53']], // じゅもんは のこす（じゅもんで ダメージの きまり）
  azorius: [['RV27', 'WU10'], ['U30', 'WU03'], ['W11', 'U07']],
  orzhov: [['K01', 'WK11'], ['W10', 'W105'], ['K04', 'W55']],
  ex_touko: [['MY15', 'MY18'], ['MY09', 'MY55']],
  ex_fgo: [['FG23', 'FG03'], ['FG21', 'FG50'], ['FG24', 'FG08']],
  ex_aoko: [['MY30', 'MY35'], ['MY31', 'MY45']],
  ex_alice: [['MY32', 'MY34'], ['MY08', 'MY33'], ['MY15', 'MY29']],
};
const power = (id) => { const d = BY_ID[id]; return (d.cost || 0) * 4 + (typeof d.pow === 'number' ? d.pow : 2) * 2 + (typeof d.tou === 'number' ? d.tou : 2); };
const outS = {};
for (const cpu of CPU) {
  const deck = deckOf(cpu.id), ids = source(cpu.sets), pool = [];
  const sc = (id) => score(cpu, id, deck) + power(id);
  for (const r of ['C', 'U', 'R']) {
    const cand = ids.filter((id) => BY_ID[id].rar === r).map((id) => [id, sc(id)]).sort((a, b) => b[1] - a[1]);
    if (cand.length < NEED_S[r]) throw new Error(`${cpu.id}：つよい ${r} が たりない`);
    pool.push(...cand.slice(0, NEED_S[r]).map((x) => x[0]));
  }
  const leg = ids.filter((id) => BY_ID[id].rar === 'L' && id !== cpu.legend).map((id) => [id, sc(id)]).sort((a, b) => b[1] - a[1]);
  if (!leg.length) throw new Error(`${cpu.id}：つよい レジェンドが たりない`);
  pool.push(cpu.legend, leg[0][0]);
  outS[cpu.id] = pool;
}
// ---- 「つよい」版の デッキ：デッキで たたかう あいて（ステージ 1・ギルド・番外編）は、デッキの よわい クリーチャー 3まいを
//   つよい プールの テーマの クリーチャー（色が あう・デッキに ない・ステージ 1 は コスト 4 まで、ほかは 6 まで）と 入れかえる
const val = (id) => { const d = BY_ID[id]; return (typeof d.pow === 'number' ? d.pow : 1) + (typeof d.tou === 'number' ? d.tou : 1) + (d.cost || 0); };
const isCr = (id) => BY_ID[id]?.types?.includes('creature');
const fit = (cpu, id) => { const c = colorsOf(BY_ID[id]); return c.every((x) => cpu.cols.includes(x)); };
const S1IDS = Object.fromEntries(foesOf(0).map((f) => [f.kihon.id, f.kihon.ids]));
const swaps = {};
for (const cpu of CPU) {
  const ids = S1IDS[cpu.id] || (PB_GUILD[cpu.id] ? [...PB_GUILD[cpu.id].ids, ...PB_GUILD[cpu.id].hard] : PB_EX[cpu.id]?.ids);
  if (!ids) continue; // とうの しくみで たたかう あいて：デッキは かえず、なかまと きめわざを ふやす（packbattle.js の strongFloor）
  const cap = S1IDS[cpu.id] ? 4 : 6, have = new Set(ids);
  // テーマの ことばに あう カード（入れる ほうは さきに、ぬく ほうからは のぞく：しくみの だいじな カードを ぬかない）
  const theme = (id) => { const d = BY_ID[id], t = CARD_TEXT[id] || {}; return cpu.kw.test(`${t.name || d.name} ${t.type || ''} ${t.text || ''} ${(d.sub || []).join(' ')} ${(d.kw || []).join(' ')}`); };
  const ins = outS[cpu.id].filter((id) => isCr(id) && fit(cpu, id) && !have.has(id) && BY_ID[id].cost <= cap && BY_ID[id].rar !== 'L').sort((a, b) => theme(b) - theme(a) || power(b) - power(a)).slice(0, 3);
  const outs = [...new Set(ids.filter((id) => isCr(id) && !theme(id) && BY_ID[id].rar !== 'L'))].sort((a, b) => val(a) - val(b) || (a < b ? -1 : 1)).slice(0, ins.length);
  swaps[cpu.id] = outs.map((o, i) => [o, ins[i]]);
  if (STRONG_FIX[cpu.id]) swaps[cpu.id] = STRONG_FIX[cpu.id];
}
const name = (id) => (CARD_TEXT[id]?.name || BY_ID[id].name).replace(/（[^）]*）/g, '');
const body = Object.entries(out).map(([k, v]) => `  ${k}: [${v.map((id) => `'${id}'`).join(', ')}], // ${CPU.find((c) => c.id === k).who}：${name(v[17])}`).join('\n');
writeFileSync(join(ROOT, 'js/data/antepools.js'), `// アンティ（かった ときに もらえる カード）の あいてごとの プール（2026-11-30。tools/gen_antepools.mjs で つくった したがき）
// どの あいても 18しゅるい：コモン 10・アンコモン 5・レア 2・レジェンド 1（ならびも この じゅん）。かつと この 中から 1まい（どれも おなじ 出やすさ）
// キーは あいての なまえ（ステージ 1 は kihon の id、ほかは floorId）。むげんの たたかいも おなじ あいての プール
export const ANTE_POOLS = {
${body}
};
export const ANTE_NEED = { C: 10, U: 5, R: 2, L: 1 };
// 「つよい」版（3回 かつと ひらく）の プール：コモン 6・アンコモン 7・レア 3・レジェンド 2（ならびも この じゅん）
export const ANTE_POOLS_STRONG = {
${Object.entries(outS).map(([k, v]) => `  ${k}: [${v.map((id) => `'${id}'`).join(', ')}], // ${CPU.find((c) => c.id === k).who}：${name(v[16])}・${name(v[17])}`).join('\n')}
};
export const ANTE_NEED_STRONG = { C: 6, U: 7, R: 3, L: 2 };
// 「つよい」版の デッキの 入れかえ（デッキで たたかう あいて）：[ぬく カード, 入れる カード]
export const STRONG_SWAPS = {
${Object.entries(swaps).map(([k, v]) => `  ${k}: [${v.map(([o, i]) => `['${o}', '${i}']`).join(', ')}], // ${v.map(([o, i]) => `${name(o)} → ${name(i)}`).join('・')}`).join('\n')}
};
`);
console.log(report.join('\n'));
console.log(`${Object.keys(out).length}人 → js/data/antepools.js`);
