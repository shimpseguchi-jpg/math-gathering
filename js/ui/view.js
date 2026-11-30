// 画面の部品：カードの見た目・ルビ・下から出るシート
import { CARD_ART } from '../data/cardart.js'; // カードID → イラスト（tools/gen_cardart.mjs。ない カードは 色の マーク）
import { LORE } from '../data/lore.js';
import { CARD_TEXT, ENEMY_TEXT, plainName } from '../data/texts.js';
import { colorsOf, pt, basePT as rawPT, hasKw, isCreature, COLOR_JA, ANOM_JA } from '../engine/game.js';
import { TERM, TERM_RE, termAt, KW_TERM } from './glossary.js';
import { mapRuby, stripRuby } from './ruby.js';

export const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 「漢字（よみ）」をルビにする
// 送りがなを はさむ ことば（割り振って（わりふって））も まとめて ルビに
export const ruby = (t) => mapRuby(String(t ?? ''), (b, y) => `<ruby>${esc(b)}<rt${/[ァ-ヶ]/.test(y) ? ' class="kr"' : ''}>${esc(y)}</rt></ruby>`, esc).replace(/\n/g, '<br>'); // rt.kr：宝具の カタカナの よみ（大人の 表記でも のこす）
export const noRuby = (t) => stripRuby(t);

// 文章の中の ことば（キーワード・用語）に 点線を つける。長おし・2回タップで せつめい（それぞれ 最初の1つだけ）
// alias：同じ ことばでも べつの せつめいを 出す とき（タイプ欄の「学習」は 学習呪文）
export function richText(raw, alias = {}) {
  const t = String(raw ?? '');
  const used = new Set();
  let out = '', last = 0;
  for (const m of t.matchAll(TERM_RE)) {
    let g = termAt(m.slice(1));
    if (g && alias[g.key]) g = TERM[alias[g.key]];
    if (!g || used.has(g.key)) continue;
    used.add(g.key);
    out += ruby(t.slice(last, m.index)) + `<span class="term" data-term="${esc(g.key)}">${ruby(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  // *…* は フレーバー（ななめの 小さい 文）
  return (out + ruby(t.slice(last))).replace(/\*([^*]+)\*/g, '<em class="flavor">$1</em>');
}
// タイプ欄（「ソーサリー — 学習」の 学習は「学習する」では なく 学習呪文の せつめい）
const richType = (t) => richText(t, { 学習: '学習呪文' });

export function showTerm(key) {
  const g = TERM[key]; if (!g) return;
  let el = document.getElementById('term');
  if (!el) { el = document.createElement('div'); el.id = 'term'; document.body.append(el); }
  el.innerHTML = `<div class="term-pop" role="dialog" aria-modal="true">
    <p class="term-name">${esc(g.key)}${g.yomi ? `<small>${esc(g.yomi)}</small>` : ''}</p>
    <p class="term-text">${ruby(g.text)}</p>
    <p class="term-hint">タップで とじる</p></div>`;
  el.hidden = false;
  setTimeout(() => {
    const close = (e) => { e.stopPropagation(); e.preventDefault(); el.hidden = true; document.removeEventListener('click', close, true); };
    document.addEventListener('click', close, true);
  }, 60);
}

// 長おし（0.45びょう）か 2回タップで せつめいを 出す
export function initTerms() {
  let timer = null, fired = false, last = { k: null, t: 0 };
  document.addEventListener('pointerdown', (e) => {
    clearTimeout(timer); fired = false;
    const t = e.target.closest?.('[data-term]'); if (!t) return;
    timer = setTimeout(() => { fired = true; showTerm(t.dataset.term); }, 450);
  }, true);
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => clearTimeout(timer), true);
  document.addEventListener('click', (e) => {
    // 長おしを はなした タップは、ほかの ボタンにも せつめいを とじる 処理にも わたさない
    if (fired) { fired = false; e.stopImmediatePropagation(); e.preventDefault(); return; }
    const t = e.target.closest?.('[data-term]'); if (!t) return;
    const now = Date.now();
    if (last.k === t.dataset.term && now - last.t < 400) { e.stopImmediatePropagation(); e.preventDefault(); last = { k: null, t: 0 }; showTerm(t.dataset.term); return; }
    last = { k: t.dataset.term, t: now };
  }, true);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest?.('[data-term]')) e.preventDefault(); });
}
// キーワードの 札：習わない 漢字には ふりがな（カードの 文章と おなじ）
// mod：装備品・オーラ・こうかで ついた 能力（もとの カードには ない）は 赤く する（2026-11-08）
const kwChip = (k, mod = false) => {
  const yomi = TERM[KW_TERM[k]]?.yomi;
  return `<span ${mod ? 'class="mod" ' : ''}${KW_TERM[k] ? `data-term="${esc(KW_TERM[k])}"` : ''}>${yomi && /[一-龯]/.test(k) ? ruby(`${k}（${yomi}）`) : esc(k)}</span>`;
};

export const COLOR_NAME = { W: '白', U: '青', K: '黒', G: '緑', R: '赤' };
const KW = {
  flying: '飛行', reach: '到達', haste: '速攻', vigilance: '警戒', first: '先制攻撃', double: '二段攻撃', trample: 'トランプル',
  defender: '防衛', lifelink: '絆魂', deathtouch: '接死', flash: '瞬速', indestructible: '破壊不能', convoke: '召集', prowess: '果敢', evolve: '進化',
  mentor: '教導', training: '訓練', battlecry: '喊声', hexproof: '呪禁', wither: '−1/−1',
};
export const RAR = { C: 'コモン', U: 'アンコモン', R: 'レア', L: 'レジェンド', B: 'きほん' };

// 元のカード：docs に 書いた メモ（名前だけ・言いかえ・かえた 日 など）は 画面に 出さない。メモは docs だけに のこす
const NOTE = /名前だけ|言いかえ|かえた|→|\d{4}-\d\d-\d\d|。/;
export function shownMotif(m) {
  if (!m || m === '−') return '';
  if (m.startsWith('（オリジナル')) return 'オリジナル';
  let out = '', buf = '', depth = 0;
  for (const ch of m) {
    if (ch === '（' && depth++ === 0) { buf = ch; continue; }
    if (depth) { buf += ch; if (ch === '）' && --depth === 0 && !NOTE.test(buf)) out += buf; continue; }
    if (ch === '。') break; // かっこの あとの せつめいも メモ
    out += ch;
  }
  return out.trim();
}

export function info(def) {
  const t = CARD_TEXT[def.id] || (def.custom ? null : ENEMY_TEXT[plainName(def.name || '')]); // カード工房の カード（custom）は 名前が てきと おなじでも べつの もの
  // textOver・typeOver：もんしょうで かわった きほんカード・もんしょうの カード（data/cards.js の boostBasic・SUN_RING）
  return {
    name: t?.name || def.name, type: def.typeOver || t?.type || (def.types || []).join('・'), text: def.textOver || (t?.text && t.text !== '−' ? t.text : ''), motif: shownMotif(t?.motif),
    math: t?.math || '', reward: t?.reward || '',
  };
}

export function colorClass(def, enemy = false) {
  if (enemy) return 'c-E';
  const c = colorsOf(def), x = extraClass(def);
  if (c.length === 3) return `c-gold c-tri ca-${c[0]} cb-${c[1]} cc-${c[2]}${x}`;
  if (c.length === 2) return `c-gold c-${c[0]}${c[1]} ca-${c[0]} cb-${c[1]}${x}`;
  return (c.length ? `c-${c[0]}` : 'c-C') + x;
}
// 番外編の カード（モブの クリーチャー いがい）：作品ごとの 枠の もよう（2026-11-07。FGO＝金の つる・ゼンゼロ＝黒い ギザギザ・スターレイル＝青い 線路。css の .x-fg など）
// モブ＝伝説でも キャラの タイプ（サーヴァント・エージェント・運命の行人）でも ない クリーチャー
const CHARA_SUB = ['servant', 'エージェント', '運命の行人']; // 黄金裔は みんな 運命の行人でも ある
export function extraClass(def) {
  const m = /^(FG|SR|ZZ)\d/.exec(def.id || '');
  if (!m) return '';
  const mob = (def.types || []).includes('creature') && !def.legend && !(def.sub || []).some((k) => CHARA_SUB.includes(k));
  return mob ? '' : ` x-${m[1].toLowerCase()}`;
}

// カードの ならべかた（デッキ構築・やまふだ・ぼち）：色（白・青・緑・赤・2色・無色）→ コスト → ID。きほんカードは さいご
const COLOR_ORDER = ['W', 'U', 'K', 'R', 'G'];
const colorKey = (d) => { const c = colorsOf(d); return c.length === 0 ? 9 : c.length >= 2 ? 5 + c.length + COLOR_ORDER.indexOf(c[0]) / 10 : COLOR_ORDER.indexOf(c[0]); };
export const byColorCost = (a, b) => !!a.basic - !!b.basic || colorKey(a) - colorKey(b) || (a.cost ?? 0) - (b.cost ?? 0) || String(a.id ?? a.name).localeCompare(String(b.id ?? b.name));

// もとの P/T。数で ない もの（ダクソスの タフネス＝白の パーマネントの 数 など）は ＊
const basePT = (def) => [def.pow, def.tou].map((v) => (typeof v === 'number' ? v : '＊')).join('/');

const costLabel = (def) => (def.x ? `${def.xMul > 1 ? def.xMul : ''}X+${def.cost}` : String(def.cost ?? 0));

// ---- がくしゅうモードの カード（2026-11-30 第15弾）：カードの 文・効果・キーワード・レアリティを 出さない ----
// 出すのは 名前・色・イラスト・マナコスト・パワー・タフネス だけ（パワー／タフネスの ない カードは「—」）。
// 合体版の がくしゅうモードの 画面（ui/packbattle.js の lookPop）で on、TCGモードの 画面（look）で off。単体版・本編は いつも off
let PLAIN = false;
export const setPlainCards = (v) => { PLAIN = !!v; };
export const plainCards = () => PLAIN;
const plainPT = (def) => (def.types?.includes('creature') ? basePT(def) : '—');
const colorWords = (def) => { const cs = colorsOf(def); return cs.length ? cs.map((c) => COLOR_NAME[c]).join('・') : 'むしょく'; };
function plainFace(def, o = {}) {
  const i = info(def);
  return `<div class="card plain ${colorClass(def, o.enemy)} ${o.cls || ''}" data-id="${esc(o.dataId ?? '')}">
    <div class="card-top"><span class="cost">${esc(costLabel(def))}</span>${pipsOf(def)}</div>
    <div class="card-name">${ruby(i.name)}</div>
    <div class="card-pt">${plainPT(def)}</div>
  </div>`;
}
function plainFull(def) {
  const i = info(def), cs = colorsOf(def);
  return `<div class="fcard plain ${colorClass(def)}${CARD_ART[def.id] ? ' art' : ''}">
    <div class="fc-head"><span class="fc-name">${ruby(i.name)}</span><span class="cost">${esc(costLabel(def))}</span></div>
    ${CARD_ART[def.id] ? `<div class="fc-art has-img"><img src="${CARD_ART[def.id]}" alt="" draggable="false"></div>` : `<div class="fc-art">${cs.length > 1 ? cs.map((c) => `<span class="emb m-${c}">${emblem(c)}</span>`).join('') : (cs.length ? cs : ['C']).map(emblem).join('')}</div>`}
    <div class="fc-plain"><span class="fc-color">いろ：${colorWords(def)}</span><b class="fc-pt">${plainPT(def)}</b></div>
  </div>`;
}

// 手札・プールのカード（def だけ）
export function cardFace(def, o = {}) {
  if (o.plain ?? PLAIN) return plainFace(def, o);
  const i = info(def);
  const pts = def.types?.includes('creature') ? basePT(def) : '';
  const kws = (def.kw || []).map((k) => (k === 'convoke' && /^ZZ/.test(def.id || '') ? '終結スキル' : KW[k])).filter(Boolean); // ゼンゼロの 召集は「終結スキル」
  return `<div class="card ${colorClass(def, o.enemy)} ${o.cls || ''}" data-id="${esc(o.dataId ?? '')}">
    <div class="card-top"><span class="cost">${esc(costLabel(def))}</span>${pipsOf(def)}<span class="rar r-${def.rar}">${def.rar && def.rar !== 'B' ? def.rar : ''}</span></div>
    <div class="card-name">${ruby(i.name)}</div>
    <div class="card-kw">${kws.slice(0, 3).map(kwChip).join('')}</div>
    ${pts ? `<div class="card-pt">${pts}</div>` : def.loyalty ? `<div class="card-pt loy" title="ちゅうせい">◆${def.loyalty}</div>` : `<div class="card-type">${esc(typeShort(def))}</div>`}
  </div>`;
}

// 色の マーク（MTG の マナ記号の ように）：白＝太陽・青＝しずく・黒＝月・緑＝木・赤＝ほのお・無色＝ひし形
const EMBLEM = {
  W: '<circle cx="12" cy="12" r="5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  U: '<path d="M12 2.5C9 7 6 10.5 6 14.5a6 6 0 0 0 12 0C18 10.5 15 7 12 2.5z"/>',
  K: '<path d="M15.5 2.5a9.5 9.5 0 1 0 6 16.8A8 8 0 0 1 15.5 2.5z"/>',
  G: '<path d="M12 2a6 6 0 0 0-5.6 8.2A5 5 0 0 0 9 19.5h2V22h2v-2.5h2a5 5 0 0 0 2.6-9.3A6 6 0 0 0 12 2z"/>',
  R: '<path d="M13 2c.5 3.5-2 5-3.5 7S7 12.5 7 15a5 5 0 0 0 10 0c0-2-1-3.5-2-4.5.2 1.6-.4 2.7-1.4 3.2.6-3.4-.2-7.6-.6-11.7z"/>',
  C: '<path d="M12 2l8 10-8 10-8-10z"/>',
};
const emblem = (c) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${EMBLEM[c]}</svg>`;
// 2色・3色の カードは、色の まるを ならべて 何色か わかるように する（旗は その 3色）
const pipsOf = (def) => { const cs = def.banner ? [...def.banner] : colorsOf(def); return cs.length > 1 ? `<span class="card-pips" aria-label="${cs.map((c) => COLOR_NAME[c]).join('・')}">${cs.map((c) => `<i class="m-${c}"></i>`).join('')}</span>` : ''; };

// 本物の カードの ような 大きい 表（パックを あけた とき）：名前・コスト・絵の わく・タイプ・文・算数・P/T
// 文が 長い カードは 字を 小さく する（それでも 入らなければ 文の ところだけ スクロール）
export function fullCard(def, o = {}) {
  if (o.plain ?? PLAIN) return plainFull(def);
  const i = info(def);
  const cs = colorsOf(def);
  const len = noRuby(i.text).replace(/\*/g, '').length;
  const size = len > 105 ? 'xs' : len > 70 ? 's' : len > 40 ? 'm' : 'l';
  const pts = def.types?.includes('creature') ? basePT(def) : '';
  return `<div class="fcard ${colorClass(def)}${CARD_ART[def.id] ? ' art' : ''}">
    <div class="fc-head"><span class="fc-name">${ruby(i.name)}</span><span class="cost">${esc(costLabel(def))}</span></div>
    ${CARD_ART[def.id] ? `<div class="fc-art has-img"><img src="${CARD_ART[def.id]}" alt="" draggable="false"></div>` : `<div class="fc-art">${cs.length > 1 ? cs.map((c) => `<span class="emb m-${c}">${emblem(c)}</span>`).join('') : (cs.length ? cs : ['C']).map(emblem).join('')}</div>`}
    <div class="fc-type"><span>${richType(i.type)}</span><span class="fc-rar r-${def.rar}">${esc(def.rar || '')}</span></div>
    <div class="fc-text ${size}">
      <p>${richText(i.text) || '（とくべつな のうりょくは ない）'}</p>
      ${i.reward && i.reward !== '−' ? `<p>${richText('えいゆうのほうしゅう')}：${richText(i.reward)}</p>` : ''}
      ${i.math && i.math !== '−' ? `<p class="fc-math">算数：${ruby(i.math.replace(/\*\*/g, ''))}</p>` : ''}
    </div>
    <div class="fc-foot"><small>${esc(RAR[def.rar] || '')}${i.motif && i.motif !== '−' ? ` ・ ${ruby(i.motif)}` : ''}</small>${pts ? `<b class="fc-pt">${pts}</b>` : ''}</div>
  </div>`;
}

const typeShort = (def) => {
  const t = def.types || [];
  if (t.includes('instant')) return 'インスタント';
  if (t.includes('sorcery')) return 'ソーサリー';
  if (t.includes('enchantment')) return 'エンチャント';
  if (t.includes('artifact')) return 'アーティファクト';
  return '';
};

// からくり時計の 文字盤（はりは 時の 数）
const clockFace = (h) => {
  const at = (n, r) => [Math.sin((n * Math.PI) / 6) * r, -Math.cos((n * Math.PI) / 6) * r].map((v) => v.toFixed(2));
  const ticks = Array.from({ length: 12 }, (_, i) => { const [x1, y1] = at(i + 1, 7.2), [x2, y2] = at(i + 1, 8.6); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${i === 11 ? ' class="top"' : ''}/>`; }).join('');
  const [hx, hy] = at(h, 5.6);
  return `<svg class="clock-face" viewBox="-10 -10 20 20" aria-hidden="true"><circle r="9.3"/>${ticks}<text y="-3.4">12</text><line class="hand" x1="0" y1="0" x2="${hx}" y2="${hy}"/><circle class="pin" r="0.9"/></svg>`;
};

// 戦場のパーマネント
export function permFace(s, p, o = {}) {
  const enemy = p.side === 'E';
  const i = info(p.def);
  let ptHtml = '';
  if (isCreature(p)) {
    const [P, T] = pt(s, p), [P0, T0] = rawPT(s, p);
    const left = T - p.dmg;
    // 修整が ある 数は 色を かえる（上がった：緑、下がった：赤）。もとの 数は ながおしの せつめいで
    const mod = (v, b) => (v > b ? 'up' : v < b ? 'down' : '');
    const num = (v, b) => (mod(v, b) ? `<b class="${mod(v, b)}">${v}</b>` : `${v}`);
    ptHtml = `<div class="card-pt ${p.dmg ? 'hurt' : ''}" ${P !== P0 || T !== T0 ? `title="もとは ${P0}/${T0}"` : ''}>${num(P, P0)}/${p.dmg ? left : num(T, T0)}${p.dmg ? `<small class="${mod(T, T0)}">/${T}</small>` : ''}</div>`;
  } else if (p.def.loyalty) ptHtml = `<div class="card-pt loy" title="ちゅうせい">◆${p.loy}</div>`; // プレインズウォーカーの ちゅうせい
  else if (p.def.factory) ptHtml = `<div class="card-pt key">かぎ ${s.E.key}</div>`;
  else if (p.def.clock) ptHtml = `${clockFace(s.E.hour)}<div class="card-pt key">${s.E.hour}時</div>`;
  else ptHtml = `<div class="card-type">${esc(typeShort(p.def))}</div>`;
  if (p.def.medusa) ptHtml = `<div class="card-pt key">ライフ ${s.E.life}</div>`;
  const baseKw = new Set(p.def.kw || []);
  const kwk = Object.keys(KW).filter((k) => hasKw(s, p, k) && k !== 'convoke').sort((a, b) => baseKw.has(a) - baseKw.has(b)); // ついた 能力を さきに（3つまで しか 出ない ので）
  const head = p.def.headDmg ? `<span class="cost dmg">${p.def.headDmg}</span>` : (enemy ? '' : `<span class="cost">${esc(costLabel(p.def))}</span>`);
  const badges = [
    p.ctr ? `<span class="b ctr">+${p.ctr}</span>` : '', // カウンターの くわしい ことは タップした ときの「いまの ようす」（permState）
    p.shieldCtr ? `<span class="b mark">たて${p.shieldCtr > 1 ? ' ' + p.shieldCtr : ''}</span>` : '', // 盾カウンター（FGO：ナイチンゲール・プレッジ）
    p.frozen && p.side === 'P' ? '<span class="b time">まひ</span>' : '',
    p.def.npFx ? `<span class="b np${(p.np || 0) >= 100 ? ' ready' : ''}">NP ${p.np || 0}${(p.np || 0) >= 100 ? '・ほうぐOK' : p.def.np ? `・あと${Math.ceil((100 - (p.np || 0)) / p.def.np)}回` : ''}</span>` : '', // 番外編 FGO：宝具の NP と あと なん回 攻撃で 宝具（100 いじょうで ボタンが つかえる）
    p.shin ? `<span class="b time">しんくん ${p.shin}</span>` : '',
    p.trial != null ? `<span class="b time">しれん ${p.trial}</span>` : '',
    p.seals != null ? `<span class="b time">れいじゅ ${p.seals}</span>` : '',
    p.def.levels ? `<span class="b lv">Lv${p.level}</span>` : '',
    p.def.saga ? `<span class="b lore">${['', 'I', 'II', 'III'][p.lore] || ''}/${['', 'I', 'II', 'III'][p.def.saga.length]}</span>` : '',
    p.def.vanishing ? `<span class="b time">じかん ${p.time || 0}</span>` : '',
    p.mp ? `<span class="b mark">まりょく ${p.mp}</span>` : '',
    p.stun ? `<span class="b time">まひ ${p.stun}</span>` : '', // 麻痺カウンター // 魔力カウンター（番外編「魔法使いの夜」）
    ...[...(p.kwc || [])].map((k) => `<span class="b mark">${KW[k] || k}</span>`), // キーワードカウンター
    p.marks ? `<span class="b mark">しるし ${p.marks}</span>` : '',
    p.def.hellbent && !(s[p.side].hand || [1]).length ? '<span class="b hell">ぼうゆう</span>' : '',
    p.tapped ? '<span class="b tap">タップ</span>' : '',
    p.sick && !enemy && isCreature(p) && !hasKw(s, p, 'haste') ? '<span class="b zz">zz</span>' : '',
    p.frozen ? '<span class="b ice">こおり</span>' : '',
    p.anom ? `<span class="b anom an-${p.anom}" title="${p.anom === 'L' ? 'どの 色の クリーチャーで ダメージを あたえても' : 'ちがう 色の クリーチャーで ダメージを あたえると'} 2ばい（びんらん）">${ruby(`${ANOM_JA[p.anom]}の 異常（いじょう）`)}</span>` : '', // ゼンゼロ 第2弾：属性異常（どの 色か 見える ように。2026-11-06）
    p.stone ? '<span class="b stone">石</span>' : '',
    p.def.dragon && !s.E.flags.awake ? '<span class="b zz">ねている</span>' : '',
    p.token ? '<span class="b tok">トークン</span>' : '',
  ].join('');
  return `<button type="button" class="card perm ${colorClass(p.def, enemy)} ${p.tapped ? 'tapped' : ''} ${(p.def.npFx && (p.np || 0) >= 100) ? 'hogu' : ''} ${o.cls || ''}" data-uid="${p.uid}" data-card="${esc(p.def.id || '')}"${o.style ? ` style="${o.style}"` : ''}>
    <div class="card-top">${head}<span class="badges">${badges}</span></div>
    <div class="card-name">${ruby(i.name)}</div>
    <div class="card-kw">${kwk.slice(0, 3).map((k) => kwChip(KW[k], !baseKw.has(k))).join('')}</div>
    ${ptHtml}
    ${o.label ? `<div class="card-label ${o.label[0] === '!' ? 'warn' : ''}">${ruby(o.label.replace(/^!/, ''))}</div>` : ''}
  </button>`;
}

// カードの説明（シートの中身）
// せつめいの 色：色の まると 名前（むしょく・旗の 3色も）
function colorRow(def) {
  const cs = colorsOf(def);
  const chip = (c, name) => `<span class="dc"><i class="m-${c}"></i>${name}</span>`;
  const chips = cs.length ? cs.map((c) => chip(c, COLOR_NAME[c])).join('') : chip('C', 'むしょく');
  const flag = def.banner ? `<span class="dc-note">はたが あれば ${[...def.banner].map((c) => COLOR_NAME[c]).join('・')}の 3色デッキに できる</span>` : '';
  return `<p class="detail-colors"><span class="dc-label">色</span>${chips}${flag}</p>`;
}

// うらの ある カード（パエトーン → イアス。2026-11-08）：オーラ・装備品と おなじ ように、右から 左へ スワイプで うらの せつめい
export function detail(def, o = {}) {
  if (o.plain ?? PLAIN) return plainFull(def); // がくしゅうモード：文を 出さない 大きい カード
  if (!def.flip) return detailOne(def, o);
  const b = info(def.flip).name;
  return `<p class="swipe-hint">${ruby(`← スワイプで うら「${b}」を 見る`)}</p><div class="swipe">
      <div class="swipe-pg">${detailOne(def, o)}</div>
      <div class="swipe-pg">${detailOne(def.flip, { ...o, back: true })}</div>
    </div><div class="swipe-dots"><i class="on"></i><i></i></div>`;
}
function detailOne(def, o = {}) {
  const i = info(def);
  const enemy = o.enemy;
  const pts = def.types?.includes('creature') ? `<span class="pt-big">${basePT(def)}</span>` : '';
  return `<div class="detail ${colorClass(def, enemy)}">
    <div class="detail-head">
      <h2>${o.back ? `<small class="detail-back">${ruby('うら')}</small>` : ''}${ruby(i.name)}</h2>
      ${enemy || o.back ? '' : `<span class="cost big">${esc(costLabel(def))}</span>`}
    </div>
    ${CARD_ART[def.id] ? `<div class="detail-art"><img src="${CARD_ART[def.id]}" alt="" draggable="false"></div>` : ''}
    ${enemy ? '' : colorRow(def)}
    <div class="detail-type">${richType(i.type)} ${pts}</div>
    <p class="detail-text">${richText(i.text) || '（とくべつなのうりょくはない）'}</p>
    ${loreHtml(def)}
    ${i.reward && i.reward !== '−' ? `<p class="detail-sub">${richText('えいゆうのほうしゅう')}：${richText(i.reward)}</p>` : ''}
    ${i.math && i.math !== '−' ? `<p class="detail-sub">算数：${ruby(i.math)}</p>` : ''}
    <p class="detail-meta">${def.rar ? esc(RAR[def.rar] || '') : ''}${i.motif && i.motif !== '−' ? `　元のカード：${ruby(i.motif)}` : ''}</p>
    <p class="detail-hint">点線の ことばは 長おし か 2回タップで せつめいが 出るよ</p>
  </div>`;
}

// いまの ようす（2026-11-06。ユーザーの たのみ）：カードを タップした ときの せつめいに、カウンター・異常・ダメージ・ついて いる もの を 出す。
// カードの 表には ぜんぶは 出さない（よめなく なる ので）
export function permState(s, p) {
  if (!p) return '';
  const rows = [];
  if (isCreature(p)) {
    const [P, T] = pt(s, p), [P0, T0] = rawPT(s, p);
    rows.push(`パワー／タフネス：${P}/${T}${P !== P0 || T !== T0 ? `（もとは ${P0}/${T0}）` : ''}`);
    if (p.dmg) rows.push(`うけた ダメージ：${p.dmg}（のこり ${T - p.dmg}。ターンの おわりに もどる）`);
  }
  if (p.ctr) rows.push(`＋1/＋1カウンター：${p.ctr}こ`);
  if (p.mctr) rows.push(`−1/−1カウンター：${p.mctr}こ`);
  if (p.shieldCtr) rows.push(`盾（たて）カウンター：${p.shieldCtr}こ`);
  if (p.anom) rows.push(`${ANOM_JA[p.anom]}の 異常（いじょう）：${p.anom === 'L' ? 'どの 色の クリーチャーで ダメージを あたえても' : `${COLOR_JA[p.anom]} いがいの 色の クリーチャーで ダメージを あたえると`} 2ばい（紊乱（びんらん））`);
  if (p.def.vanishing) rows.push(`じかんカウンター：${p.time || 0}こ（0に なると 墓地（ぼち）へ）`);
  if (p.mp) rows.push(`魔力（まりょく）カウンター：${p.mp}こ`);
  if (p.stun) rows.push(`麻痺（まひ）カウンター：${p.stun}こ（アンタップする かわりに 1こ 取（と）りのぞく）`);
  for (const k of p.kwc || []) rows.push(`${KW[k] || k}カウンター：1こ（${KW[k] || k}を もつ）`);
  if (p.marks) rows.push(`しるし：${p.marks}こ`);
  if (p.fire) rows.push(`ひだね：${p.fire}こ`);
  if (p.bud) rows.push(`しんらい：${p.bud}こ`);
  if (p.trial != null) rows.push(`しれんカウンター：${p.trial}こ`);
  if (p.shin) rows.push(`しんくん：${p.shin}`);
  if (p.seals != null) rows.push(`れいじゅ：${p.seals}画（かく）`);
  if (p.def.npFx) rows.push(`NP：${p.np || 0}`);
  if (p.loy != null && p.def.loyalty) rows.push(`ちゅうせい：${p.loy}`);
  if (p.tapped) rows.push('タップして いる（こうげき・ブロックが できない）');
  if (p.frozen) rows.push('こおり：つぎの ターンの はじめに おきない');
  if (p.stone) rows.push('石に なって いる');
  const on = [...s.P.bf, ...s.E.bf].filter((q) => q.attached === p.uid).map((q) => info(q.def).name);
  if (on.length) rows.push(`ついて いる もの：${on.join('・')}`);
  if (!rows.length) return '';
  return `<div class="perm-state"><p class="ps-h">いまの ようす</p><ul>${rows.map((r) => `<li>${ruby(r)}</li>`).join('')}</ul></div>`;
}

// とくべつな ルールの カード：せりふ と しくみ（data/lore.js）
export function loreHtml(def) {
  const l = LORE[def?.id];
  return l ? `<div class="lore">${sayParts(l.say).map((x) => `<p class="lore-say">${x.who ? `${ruby(x.who)}：` : ''}「${ruby(x.line)}」</p>`).join('')}${l.rule ? `<p class="lore-rule"><b>しくみ</b> ${ruby(l.rule)}</p>` : ''}</div>` : '';
}
// ふたり いっしょの カード（パエトーン：アキラと リン）：「名前：せりふ／名前：せりふ」を ひとりずつに わける
export function sayParts(say, name = '') {
  const parts = say.split('／').map((x) => x.match(/^([^：]{1,12})：(.+)$/));
  return parts.length > 1 && parts.every(Boolean) ? parts.map((m) => ({ who: m[1].trim(), line: m[2].trim() })) : [{ who: name, line: say }];
}

// キャラクターの ふきだし（場に 出た とき）。たたかいは とめない。じゅんばんに 1つずつ、タップで けせる
const SAY_MS = 3800;
let sayQ = [], sayOn = false;
export function speak(name, line, enemy = false) {
  const ps = sayParts(line, name); // ふたり いっしょの カードは ひとりずつ（あふれても すてない）
  if (sayQ.length >= 3 && ps.length < 2) return; // たくさん 出た ときは あふれた ぶんを すてる
  for (const x of ps) sayQ.push({ name: x.who, line: x.line, enemy });
  if (!sayOn) nextSay();
}
// スワイプの ページの 点（.swipe の すぐ あとの .swipe-dots）。シートの 中の どの スワイプでも うごく
if (typeof document !== 'undefined') document.addEventListener('scroll', (e) => {
  const sw = e.target;
  if (!sw?.classList?.contains('swipe')) return;
  const k = Math.round(sw.scrollLeft / Math.max(1, sw.clientWidth));
  const dots = sw.nextElementSibling?.classList.contains('swipe-dots') ? [...sw.nextElementSibling.children] : [];
  dots.forEach((d, i) => d.classList.toggle('on', i === k));
}, { capture: true, passive: true });
function nextSay() {
  const it = sayQ.shift();
  let el = document.getElementById('say');
  if (!it) { sayOn = false; if (el) el.hidden = true; return; }
  sayOn = true;
  if (!el) { el = document.createElement('div'); el.id = 'say'; el.setAttribute('role', 'status'); el.addEventListener('click', () => { clearTimeout(el._h); nextSay(); }); document.body.append(el); }
  el.className = it.enemy ? 'foe' : '';
  el.innerHTML = `<b>${ruby(it.name)}</b><p>「${ruby(it.line)}」</p>`;
  el.hidden = false;
  clearTimeout(el._h); el._h = setTimeout(nextSay, SAY_MS);
}

// 画面の 下に 少しだけ 出る おしらせ
export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; }, 1600);
}

// ---- 下から出るシート（選択肢を待つ） ----
const root = () => document.getElementById('sheet');
// シートは1つずつ。開いている間に来たものは順番待ち
let queue = Promise.resolve();
function enqueue(fn) {
  const p = queue.then(fn);
  queue = p.catch(() => {});
  return p;
}
export const sheet = (html, choices = [], o = {}) => enqueue(() => openSheet(html, choices, o));

// いくつか えらぶ（min〜max）。items = [{ label, value }]。やめたら null
export function pickMany(title, items, { min = 1, max = 1, note = '' } = {}) {
  return enqueue(() => new Promise((resolve) => {
    const el = root();
    const sel = new Set();
    const draw = () => {
      const ok = sel.size >= min && sel.size <= max;
      el.innerHTML = `<div class="sheet-back"></div><div class="sheet-body ${el.innerHTML ? 'still' : ''}" role="dialog" aria-modal="true">
        <h3 class="sheet-title">${title}</h3>
        <p class="pick-note">${note || (max > 1 ? `${max}つまで えらべる` : '')}</p>
        <div class="pick-list">${items.map((it, k) => `<button type="button" class="pick ${sel.has(k) ? 'on' : ''}" data-k="${k}" aria-pressed="${sel.has(k)}">${it.label}</button>`).join('')}</div>
        <div class="sheet-actions"><button type="button" class="btn primary" data-ok="1" ${ok ? '' : 'disabled'}>けってい（${sel.size}）</button><button type="button" class="btn" data-no="1">やめる</button></div>
      </div>`;
    };
    draw();
    el.hidden = false;
    const done = (v) => { el.hidden = true; el.innerHTML = ''; el.onclick = null; resolve(v); };
    el.onclick = (e) => {
      // 前のシートを とじた タップが ここまで 届いても むしする
      if (!el.contains(e.target)) return;
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.no) return done(null);
      if (b.dataset.ok) return done([...sel].map((k) => items[k].value));
      const k = +b.dataset.k;
      if (sel.has(k)) sel.delete(k);
      else if (max === 1) { sel.clear(); sel.add(k); }
      else if (sel.size < max) sel.add(k);
      draw();
    };
  }));
}

// 割り振る：n を えらんだ相手に（それぞれ1以上）
export function divideSheet(title, n, items) {
  return enqueue(() => new Promise((resolve) => {
    const el = root();
    const v = items.map(() => Math.floor(n / items.length));
    for (let i = 0; i < n % items.length; i++) v[i]++;
    const draw = () => {
      const left = n - v.reduce((t, x) => t + x, 0);
      el.innerHTML = `<div class="sheet-back"></div><div class="sheet-body ${el.innerHTML ? 'still' : ''}" role="dialog" aria-modal="true">
        <h3 class="sheet-title">${title}</h3>
        <p class="div-sum">${v.join(' ＋ ')} ＝ ${n - left}<span>（のこり ${left}）</span></p>
        <div class="div-list">${items.map((it, k) => `<div class="div-row"><span>${it.label}</span>
          <button type="button" class="step" data-k="${k}" data-d="-1" ${v[k] <= 1 ? 'disabled' : ''} aria-label="へらす">−</button><b>${v[k]}</b>
          <button type="button" class="step" data-k="${k}" data-d="1" ${left <= 0 ? 'disabled' : ''} aria-label="ふやす">＋</button></div>`).join('')}</div>
        <div class="sheet-actions"><button type="button" class="btn primary" data-ok="1" ${left === 0 ? '' : 'disabled'}>けってい</button></div>
      </div>`;
    };
    draw();
    el.hidden = false;
    el.onclick = (e) => {
      if (!el.contains(e.target)) return;
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.ok) { el.hidden = true; el.innerHTML = ''; el.onclick = null; return resolve(items.map((it, k) => ({ t: it.value, n: v[k] }))); }
      v[+b.dataset.k] += +b.dataset.d; draw();
    };
  }));
}
function openSheet(html, choices, o) {
  return new Promise((resolve) => {
    const el = root();
    el.innerHTML = `<div class="sheet-back"></div><div class="sheet-body ${o.cls || ''}" role="dialog" aria-modal="true">
      ${o.title ? `<h3 class="sheet-title">${o.title}</h3>` : ''}
      <div class="sheet-content">${html}</div>
      <div class="sheet-actions">${choices.map((c, k) => `<button type="button" class="btn ${c.kind || ''}" data-k="${k}" ${c.disabled ? 'disabled' : ''}>${c.label}${c.note ? `<small>${c.note}</small>` : ''}</button>`).join('')}</div>
    </div>`;
    el.hidden = false;
    el.onclick = null;
    o.onOpen?.(); // ひらいた とき（じゅんばん待ちの あとで おとを 出す など）
    const done = (v) => { el.hidden = true; el.innerHTML = ''; resolve(v); };
    el.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); done(choices[+b.dataset.k].value); }));
    // 中身の ボタン（data-sv）：o.values の その 番号を かえす（てきの ターンの まとめの カード など）
    el.querySelectorAll('[data-sv]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); done(o.values?.[+b.dataset.sv]); }));
    if (o.dismiss !== false) el.querySelector('.sheet-back').addEventListener('click', () => done(o.dismissValue ?? null));
  });
}

// ---- 数を えらぶ（X など）：−／＋で きめる。やめたら null ----
export function numberSheet(title, { min = 0, max = 9, value = min, note = '' } = {}) {
  return enqueue(() => new Promise((resolve) => {
    const el = root();
    let v = value;
    const draw = () => {
      el.innerHTML = `<div class="sheet-back"></div><div class="sheet-body ${el.innerHTML ? 'still' : ''}" role="dialog" aria-modal="true">
        <h3 class="sheet-title">${title}</h3>
        <p class="pick-note">${ruby(note)}</p>
        <div class="num-row"><button type="button" class="step" data-d="-1" ${v <= min ? 'disabled' : ''} aria-label="へらす">−</button><b class="num-val">${v}</b>
          <button type="button" class="step" data-d="1" ${v >= max ? 'disabled' : ''} aria-label="ふやす">＋</button></div>
        <div class="sheet-actions"><button type="button" class="btn primary" data-ok="1">けってい</button><button type="button" class="btn" data-no="1">やめる</button></div>
      </div>`;
    };
    draw();
    el.hidden = false;
    const done = (r) => { el.hidden = true; el.innerHTML = ''; el.onclick = null; resolve(r); };
    el.onclick = (e) => {
      if (!el.contains(e.target)) return;
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.ok) return done(v);
      if (b.dataset.no) return done(null);
      v = Math.max(min, Math.min(max, v + +b.dataset.d)); draw();
    };
  }));
}
