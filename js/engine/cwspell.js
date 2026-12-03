// ろうそくの森 第2段（2026-12-03 第42弾。docs/SANSU_ORIPA.md 42章）：かんたんバトル（engine/easy.js）の 上で 呪文を となえる
// 効果表は data/cwspells.js。じぶんの ターン だけ（わりこみ・うちけしは ない）。対象を えらぶ 効果は 1まいに 1こ まで
// 魔力カウンター（本編の addMP の 考え方）：青子（MY01）と 有珠（MY02）。くわしくは data/cwspells.js の CW_MP
// easy.js へは rules.spells（CW_HOOKS）で つなぐ：CPU の 呪文（ai）と、クリーチャーが ダメージを あたえた とき（dealt）
import { CW_SPELLS, CW_MP } from '../data/cwspells.js';
import { nextUid } from './easy.js';

const opp = (who) => (who === 'P' ? 'E' : 'P');
const TG = { pump: 'mine', ctr: 'mine', weak: 'foe', tap: 'foe', kill: 'foe' };
export const fxOf = (c) => (c?.spell ? CW_SPELLS[c.id] || null : null);
// 対象の しゅるい：mine（じぶんの クリーチャー）・foe（あいての クリーチャー）・any（あいての クリーチャーか あいて）・null（えらばない）
export function tgtKind(fx) {
  for (const e of fx || []) { if (TG[e.k]) return TG[e.k]; if (e.k === 'dmg' && e.to !== 'p') return e.to === 'any' ? 'any' : 'foe'; }
  return null;
}
const tapN = (fx) => fx.find((e) => e.k === 'tap')?.n || 0;
// えらべる 対象（クリーチャーの uid か 'face'＝あいて）。タップは まだ タップして いない 子 だけ
export function targetsOf(s, who, c) {
  const fx = fxOf(c), k = tgtKind(fx);
  if (!k) return [];
  if (k === 'mine') return s[who].bf.map((x) => x.uid);
  const foes = s[opp(who)].bf.filter((x) => !tapN(fx) || !x.tapped).map((x) => x.uid);
  return k === 'any' ? [...foes, 'face'] : foes;
}
export const needsTarget = (c) => !!tgtKind(fxOf(c));
export const tapMax = (c) => tapN(fxOf(c) || []);
export const canCast = (s, who, c) => !!fxOf(c) && s.who === who && !s.over && s[who].hand.includes(c) && c.cost <= s[who].mana && (!needsTarget(c) || targetsOf(s, who, c).length > 0);
const find = (s, uid) => [...s.P.bf, ...s.E.bf].find((x) => x.uid === uid) || null;

// ---- トークン ----
const COL = { W: '白', U: '青', K: '黒', R: '赤', G: '緑' };
export function tokenDef(p, t, color, name = 'トークン') { return { id: 'cw_tok', name, color: color || '', cost: 0, pow: p, tou: t, types: ['creature'], token: true, rar: 'B', sub: [], kw: [], cwToken: true, colorName: COL[color?.[0]] || '' }; }
function makeToken(s, who, p, t, color, name, msgs) {
  const c = { uid: nextUid(), id: 'cw_tok', def: tokenDef(p, t, color, name), side: who, cost: 0, p, t, dmg: 0, tapped: false, fresh: true, blocked: false, token: true };
  s[who].bf.push(c);
  for (const q of s[who].bf) if (q.id === 'MY02' && q !== c) addMP(s, q, 1, msgs); // 有珠：トークンが 出るたび
  return c;
}

// ---- 魔力カウンター ----
export function addMP(s, c, n, msgs = []) {
  const m = CW_MP[c.id]; if (!m || n <= 0) return;
  c.mp = (c.mp || 0) + n;
  if (c.mp < m.max) return;
  const k = c.mp; c.mp = 0;
  if (c.id === 'MY01') { const o = s[opp(c.side)]; o.life = Math.max(0, o.life - k); msgs.push(`青子の マジックガンナー！ 魔力 ${k}こで ${c.side === 'P' ? 'あいて' : 'きみ'}に ${k}ダメージ`); over(s); }
  if (c.id === 'MY02') { msgs.push('有珠の 魔力が 5こ！ 薔薇の猟犬が 出た'); makeToken(s, c.side, m.hound[0], m.hound[1], 'KG', '薔薇の猟犬', msgs); }
}
// クリーチャーが ダメージを あたえた（easy.js の resolve から）：青子は 魔力 ＋1
export function dealt(s, c, n) { if (c && n > 0 && c.id === 'MY01') { const msgs = []; addMP(s, c, 1, msgs); if (msgs.length) s.cwMsg = [...(s.cwMsg || []), ...msgs]; } }

// ---- しんだ・ライフ ----
function sba(s, msgs) {
  for (const w of ['P', 'E']) {
    for (const c of [...s[w].bf]) if (c.t <= 0 || c.dmg >= c.t) { s[w].bf.splice(s[w].bf.indexOf(c), 1); msgs.push(`${nameOf(c)}が たおれた`); }
  }
  over(s);
}
function over(s) { if (s.over) return; if (s.E.life <= 0) s.over = 'win'; else if (s.P.life <= 0) s.over = 'lose'; }
let NAME = (c) => c.def?.name || c.id;
export const setNamer = (f) => { NAME = f; }; // 画面の なまえ（ルビ なし）を つかう ため（ui/candlewood.js）
const nameOf = (c) => NAME(c);
const tmp = (c, dp, dt) => { c.p += dp; c.t += dt; c.tmp = [(c.tmp?.[0] || 0) + dp, (c.tmp?.[1] || 0) + dt]; };

// となえる：tgts は 対象（uid か 'face'）の ならび（タップ n体 いがいは 1つ）。かえす あたい：画面に 出す ことばの ならび（できなかったら null）
export function cast(s, who, c, tgts = []) {
  if (!canCast(s, who, c)) return null;
  const fx = fxOf(c), me = s[who], foe = s[opp(who)], msgs = [], R = s.R || {};
  const ok = targetsOf(s, who, c), tg = tgts.filter((x) => ok.includes(x));
  if (needsTarget(c) && !tg.length) return null;
  me.mana -= c.cost; me.hand.splice(me.hand.indexOf(c), 1);
  s.log.push({ k: 'cast', who, id: c.id, tgts: tg });
  const t0 = tg[0] === 'face' ? null : find(s, tg[0]);
  for (const e of fx) {
    if (e.k === 'dmg') {
      if (e.to === 'p' || tg[0] === 'face') { foe.life = Math.max(0, foe.life - e.n); msgs.push(`${who === 'P' ? 'あいて' : 'きみ'}に ${e.n}ダメージ`); }
      else if (t0) { t0.dmg += e.n; msgs.push(`${nameOf(t0)}に ${e.n}ダメージ`); }
    } else if (e.k === 'kill' && t0) { foe.bf.splice(foe.bf.indexOf(t0), 1); msgs.push(`${nameOf(t0)}を たおした`); }
    else if (e.k === 'weak' && t0) { const dp = Math.min(e.p, t0.p); tmp(t0, -dp, -e.t); msgs.push(`${nameOf(t0)}は この ターン −${e.p}/−${e.t}`); }
    else if (e.k === 'tap') { for (const u of tg.slice(0, e.n)) { const x = find(s, u); if (x) { x.tapped = true; msgs.push(`${nameOf(x)}を タップした`); } } }
    else if (e.k === 'pump' && t0) { tmp(t0, e.p, e.t); msgs.push(`${nameOf(t0)}は この ターン ＋${e.p}/＋${e.t}`); }
    else if (e.k === 'ctr' && t0) { t0.p += e.n; t0.t += e.n; t0.ctr = (t0.ctr || 0) + e.n; msgs.push(`${nameOf(t0)}に ＋1/＋1カウンターが ${e.n}こ`); }
    else if (e.k === 'token') { for (let i = 0; i < e.n; i++) makeToken(s, who, e.p, e.t, c.color || '', 'トークン', msgs); msgs.push(`${e.p}/${e.t} の トークンが ${e.n}体 出た`); }
    else if (e.k === 'heal') { me.life += e.n; msgs.push(`ライフが ${e.n} ふえた`); }
    else if (e.k === 'lose') { me.life = Math.max(0, me.life - e.n); msgs.push(`${who === 'P' ? 'きみ' : 'あいて'}の ライフが ${e.n} へった`); }
    else if (e.k === 'redraw') { me.deck.push(...me.hand.splice(0)); while (me.hand.length < (R.hand || 2) && me.deck.length) me.hand.push(me.deck.shift()); msgs.push('手札を ひきなおした'); }
    else if (e.k === 'mp') { const a = me.bf.find((x) => x.id === 'MY01'); if (a) { msgs.push(`青子に 魔力カウンターが ${e.n}こ`); addMP(s, a, e.n, msgs); } }
    sba(s, msgs);
    if (s.over) break;
  }
  // 青子：呪文を となえるたび あいてに 1ダメージ（青子が あたえた ダメージ なので 魔力 ＋1）
  for (const a of [...me.bf]) if (a.id === 'MY01' && !s.over) { foe.life = Math.max(0, foe.life - 1); msgs.push(`青子の 魔法！ ${who === 'P' ? 'あいて' : 'きみ'}に 1ダメージ`); over(s); addMP(s, a, 1, msgs); }
  if (s.cwMsg) { msgs.push(...s.cwMsg); s.cwMsg = null; }
  return msgs;
}

// ---- CPU（あいて。シミュレーションでは じぶんの がわも）の 呪文：つかえる ばめん だけ。高い カードから ----
//   ダメージ：たおせる クリーチャーが いれば いちばん 大きい 子。いなければ（あいてにも うてる なら）あいてに
//   たおす：いちばん 大きい 子。−X/−X：たおせる 子、いなければ パワーの いちばん 大きい 子（ブロックを よわく）
//   タップ：こうげき できる 子が いる とき、いちばん 大きい ブロッカーから。＋X/＋X：こうげき できる いちばん パワーの 大きい 子
//   ＋1/＋1カウンター：いちばん 大きい 子。ライフ ＋：ライフが へって いる とき。ライフ −：のこりが ゆとり ある とき。トークン・ひきなおし：いつでも
const size = (x) => x.p + x.t;
export function aiPick(s, who, c) {
  const fx = fxOf(c), k = tgtKind(fx), me = s[who], foe = s[opp(who)];
  const lose = fx.find((e) => e.k === 'lose'); if (lose && me.life <= lose.n + 2) return null;
  if (fx.some((e) => e.k === 'heal') && fx.every((e) => e.k === 'heal' || e.k === 'redraw') && me.life >= (s.R?.life || 6)) return null; // かいふく（＋ひきなおし）だけの 呪文は ライフが へって いる とき
  if (!k) return [];
  const big = (xs) => [...xs].sort((a, b) => size(b) - size(a) || b.cost - a.cost)[0];
  const ready = me.bf.filter((x) => !x.fresh && !x.tapped);
  const dmg = fx.find((e) => e.k === 'dmg'), weak = fx.find((e) => e.k === 'weak');
  if (dmg) { const kill = foe.bf.filter((x) => x.t - x.dmg <= dmg.n); if (kill.length) return [big(kill).uid]; return dmg.to === 'any' ? ['face'] : null; }
  if (fx.some((e) => e.k === 'kill')) return foe.bf.length ? [big(foe.bf).uid] : null;
  if (weak) { const kill = foe.bf.filter((x) => x.t <= weak.t); if (kill.length) return [big(kill).uid]; const up = foe.bf.filter((x) => !x.tapped && x.p > 0); return up.length && ready.length ? [[...up].sort((a, b) => b.p - a.p)[0].uid] : null; }
  if (k === 'foe') { const up = foe.bf.filter((x) => !x.tapped); if (!ready.length || !up.length) return null; return [...up].sort((a, b) => size(b) - size(a)).slice(0, tapN(fx) || 1).map((x) => x.uid); }
  if (fx.some((e) => e.k === 'pump')) return ready.length ? [[...ready].sort((a, b) => b.p - a.p)[0].uid] : null;
  return me.bf.length ? [big(me.bf).uid] : null; // ctr
}
export function aiSpells(s, who) {
  const out = [];
  for (let g = 0; g < 10 && !s.over; g++) {
    const cs = s[who].hand.filter((x) => canCast(s, who, x)).sort((a, b) => b.cost - a.cost);
    let done = false;
    for (const c of cs) { const t = aiPick(s, who, c); if (!t) continue; const m = cast(s, who, c, t); if (m) { c.fxMsg = m; out.push(c); done = true; break; } }
    if (!done) break;
  }
  return out;
}
// easy.js の rules.spells に わたす もの
export const CW_HOOKS = { ai: aiSpells, dealt };
