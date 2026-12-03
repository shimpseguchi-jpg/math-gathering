// ろうそくの森 第2段（2026-12-03 第42弾。docs/SANSU_ORIPA.md 42章）：森の バトルで はたらく 呪文の 効果表
// もとの カードの 文（js/data/texts.js）を、かんたんバトル（engine/easy.js）で あつかえる 少しの 効果に うつした もの。
// tools/cwspells_gen.mjs で 文から つくって、目で たしかめた（ここに ない 呪文は 森の プールに 入らない）。
// 「ランダムな」「たおせるなかで いちばん 大きい」などの えらびかたは、森では じぶんで えらぶ（対象えらび）。
// 「学習する」「フラッシュバック」「絢爛」「召集」「待機」「探査」「マッドネス」「脱出」など 森に ない しくみは はたらかない（森の 効果の 文には 出さない）
// 効果（1まいに 1〜3こ。対象を えらぶ ものは 1まいに 1こ まで）：
//   dmg   ダメージ（to：c＝あいての クリーチャー・p＝あいて・any＝あいての クリーチャーか あいて）
//   kill  あいての クリーチャー 1体を たおす      weak  あいての クリーチャー 1体を この ターン −p/−t
//   tap   あいての クリーチャーを n体まで タップ  pump  じぶんの クリーチャー 1体を この ターン ＋p/＋t
//   ctr   じぶんの クリーチャー 1体に ＋1/＋1カウンター n こ（ずっと）
//   token p/t の トークンを n体                  heal  ライフ ＋n      lose  じぶんの ライフ −n
//   redraw 手札を ぜんぶ やまふだの 下に もどして、手札の 数（2まい）まで ひく（「カードを ○枚 引く」は ぜんぶ これ）
//   mp    青子が いれば 青子に 魔力カウンター n こ（MY36）
export const CW_SPELLS = {
  FG18: [{ k: 'ctr', n: 2 }],
  G76: [{ k: 'dmg', to: 'c', n: 3 }],
  SR68: [{ k: 'pump', p: 3, t: 3 }],
  G04: [{ k: 'pump', p: 2, t: 2 }],
  G09: [{ k: 'pump', p: 4, t: 4 }],
  G104: [{ k: 'dmg', to: 'c', n: 5 }],
  MY48: [{ k: 'ctr', n: 2 }],
  G89: [{ k: 'token', p: 1, t: 1, n: 3 }],
  K04: [{ k: 'weak', p: 2, t: 2 }],
  PW21: [{ k: 'dmg', to: 'c', n: 2 }, { k: 'heal', n: 2 }],
  CM78: [{ k: 'dmg', to: 'c', n: 2 }, { k: 'heal', n: 2 }],
  K05: [{ k: 'weak', p: 4, t: 4 }],
  K93: [{ k: 'kill' }],
  SR63: [{ k: 'kill' }],
  K11: [{ k: 'dmg', to: 'p', n: 3 }, { k: 'heal', n: 3 }],
  K13: [{ k: 'kill' }],
  K97: [{ k: 'kill' }],
  K17: [{ k: 'token', p: 2, t: 2, n: 2 }],
  K56: [{ k: 'token', p: 1, t: 1, n: 1 }],
  K92: [{ k: 'dmg', to: 'p', n: 2 }, { k: 'lose', n: 2 }, { k: 'redraw' }],
  CM60: [{ k: 'kill' }],
  K70: [{ k: 'kill' }],
  LS03: [{ k: 'token', p: 1, t: 1, n: 2 }],
  RV33: [{ k: 'dmg', to: 'c', n: 3 }],
  SR117: [{ k: 'kill' }],
  FG33: [{ k: 'pump', p: 3, t: 0 }],
  MY19: [{ k: 'dmg', to: 'any', n: 2 }],
  R21: [{ k: 'pump', p: 3, t: 3 }],
  R29: [{ k: 'token', p: 1, t: 1, n: 1 }],
  SR65: [{ k: 'dmg', to: 'any', n: 3 }],
  SR66: [{ k: 'dmg', to: 'any', n: 2 }],
  ZZ146: [{ k: 'dmg', to: 'any', n: 2 }],
  ZZ64: [{ k: 'dmg', to: 'any', n: 3 }],
  CM15: [{ k: 'dmg', to: 'any', n: 2 }],
  MY35: [{ k: 'dmg', to: 'any', n: 3 }],
  MY46: [{ k: 'dmg', to: 'c', n: 4 }],
  R01: [{ k: 'token', p: 1, t: 1, n: 2 }],
  R11: [{ k: 'dmg', to: 'any', n: 4 }],
  R22: [{ k: 'dmg', to: 'c', n: 5 }],
  R41: [{ k: 'dmg', to: 'any', n: 3 }],
  R57: [{ k: 'dmg', to: 'c', n: 4 }],
  R58: [{ k: 'dmg', to: 'any', n: 3 }],
  CM61: [{ k: 'dmg', to: 'c', n: 4 }],
  R74: [{ k: 'redraw' }],
  R81: [{ k: 'dmg', to: 'p', n: 3 }],
  R88: [{ k: 'dmg', to: 'c', n: 5 }],
  ZZ55: [{ k: 'token', p: 1, t: 1, n: 3 }],
  ZZ77: [{ k: 'dmg', to: 'c', n: 4 }],
  CM44: [{ k: 'dmg', to: 'any', n: 5 }],
  R79: [{ k: 'token', p: 1, t: 1, n: 4 }],
  RV04: [{ k: 'dmg', to: 'c', n: 3 }, { k: 'heal', n: 3 }],
  SR138: [{ k: 'pump', p: 0, t: 3 }],
  U09: [{ k: 'weak', p: 5, t: 0 }],
  SR61: [{ k: 'dmg', to: 'any', n: 4 }, { k: 'lose', n: 2 }],
  U104: [{ k: 'weak', p: 4, t: 0 }],
  U12: [{ k: 'redraw' }],
  U19: [{ k: 'redraw' }],
  U58: [{ k: 'redraw' }],
  U78: [{ k: 'redraw' }],
  CM71: [{ k: 'redraw' }],
  SR38: [{ k: 'dmg', to: 'c', n: 2 }, { k: 'redraw' }],
  LS07: [{ k: 'token', p: 4, t: 4, n: 1 }],
  FG103: [{ k: 'pump', p: 0, t: 3 }, { k: 'heal', n: 2 }],
  MY40: [{ k: 'pump', p: 2, t: 2 }],
  W101: [{ k: 'pump', p: 2, t: 2 }],
  W108: [{ k: 'ctr', n: 1 }],
  ZZ66: [{ k: 'dmg', to: 'c', n: 3 }],
  MY37: [{ k: 'heal', n: 4 }, { k: 'redraw' }],
  MY47: [{ k: 'token', p: 1, t: 1, n: 2 }],
  W01: [{ k: 'token', p: 1, t: 1, n: 2 }],
  W109: [{ k: 'pump', p: 2, t: 2 }],
  W114: [{ k: 'tap', n: 2 }],
  ZZ57: [{ k: 'token', p: 1, t: 1, n: 2 }],
  LS02: [{ k: 'token', p: 1, t: 1, n: 1 }],
  W85: [{ k: 'token', p: 1, t: 1, n: 2 }],
  ZZ54: [{ k: 'token', p: 2, t: 2, n: 2 }],
  W04: [{ k: 'token', p: 1, t: 1, n: 3 }],
  MY36: [{ k: 'redraw' }, { k: 'mp', n: 3 }],
};
export const cwFx = (id) => CW_SPELLS[id] || null;

// 魔力カウンター（本編の addMP の 考え方。森では 2人の レジェンド だけ。図書館で かりる）
//   青子（MY01）：じぶんが 呪文を となえるたび あいてに 1ダメージ。青子が ダメージを あたえるたび 魔力 ＋1。3こ たまったら ぜんぶ とって、その 数の ダメージを あいてに
//   有珠（MY02）：じぶんの トークンが 出るたび 魔力 ＋1。5こ たまったら ぜんぶ とって、4/4 の 薔薇の猟犬（トークン）を 出す
export const CW_MP = { MY01: { max: 3 }, MY02: { max: 5, hound: [4, 4] } };
export const CW_ABIL = {
  MY01: '呪文を となえるたび、あいてに 1ダメージ。青子が ダメージを あたえるたび 魔力カウンターを 1こ。3こ たまったら ぜんぶ とって、その 数の ダメージを あいてに',
  MY02: 'じぶんの トークンが 出るたび 魔力カウンターを 1こ。5こ たまったら ぜんぶ とって、4/4 の 薔薇の猟犬（トークン）を 出す',
};

// 森での 効果の 文（カードを えらぶ ところ・カードの くわしく）と みじかい ことば（手札の カードの 下）
const ONE = {
  dmg: (e) => (e.to === 'p' ? `あいてに ${e.n}ダメージ` : e.to === 'any' ? `あいての クリーチャー 1体か あいてに ${e.n}ダメージ` : `あいての クリーチャー 1体に ${e.n}ダメージ`),
  kill: () => 'あいての クリーチャー 1体を たおす',
  weak: (e) => `あいての クリーチャー 1体を この ターン −${e.p}/−${e.t}`,
  tap: (e) => (e.n > 1 ? `あいての クリーチャーを ${e.n}体まで タップする（この ターン ブロック できない）` : 'あいての クリーチャー 1体を タップする（この ターン ブロック できない）'),
  pump: (e) => `じぶんの クリーチャー 1体を この ターン ＋${e.p}/＋${e.t}`,
  ctr: (e) => `じぶんの クリーチャー 1体に ＋1/＋1カウンターを ${e.n}こ（ずっと ＋${e.n}/＋${e.n}）`,
  token: (e) => `${e.p}/${e.t} の トークンを ${e.n}体 出す`,
  heal: (e) => `ライフを ${e.n} ふやす`,
  lose: (e) => `じぶんの ライフが ${e.n} へる`,
  redraw: () => '手札を ぜんぶ やまふだの 下に もどして、2まい ひく',
  mp: (e) => `青子が いれば、青子に 魔力カウンターを ${e.n}こ`,
};
const SHORT = {
  dmg: (e) => `${e.n}ダメージ`, kill: () => 'たおす', weak: (e) => `−${e.p}/−${e.t}`, tap: () => 'タップ', pump: (e) => `＋${e.p}/＋${e.t}`,
  ctr: (e) => `＋1/＋1×${e.n}`, token: (e) => `${e.p}/${e.t}×${e.n}`, heal: (e) => `ライフ＋${e.n}`, lose: (e) => `ライフ−${e.n}`, redraw: () => 'ひきなおし', mp: (e) => `魔力＋${e.n}`,
};
export const fxText = (id) => (CW_SPELLS[id] ? CW_SPELLS[id].map((e) => ONE[e.k](e)).join('。') + '。' : CW_ABIL[id] ? CW_ABIL[id] + '。' : '');
export const fxShort = (id) => (CW_SPELLS[id] || []).filter((e) => e.k !== 'mp').map((e) => SHORT[e.k](e)).join('・');
