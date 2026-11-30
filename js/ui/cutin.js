// イラストの ある カードが 場に 出た ときの カットイン（2026-11-30）
// よこ長の 帯が すべりこむ（やく 1.2びょう・タップで とばす）。うごきを へらす せってい（prefers-reduced-motion）では うごかさず、ふわっと 出て きえる だけ
// じぶんの カード：そのままの むき・明るい 金色。あいての カード（CPU・リアルタイムの あいても）：絵を 左右 はんてん（見た目 だけ）・こい 赤と 紫
import { CARD_ART } from '../data/cardart.js';
import { info, ruby } from './view.js';

const MS = 1200;
let queue = [], busy = false;
export const hasArt = (def) => !!CARD_ART[def?.id];
// def：カード、foe：あいての カード か
export function cutIn(def, foe = false) {
  if (!hasArt(def)) return;
  queue.push({ def, foe });
  if (!busy) next();
}
export function cutClear() { queue = []; document.getElementById('cutin')?.remove(); busy = false; }
function next() {
  const it = queue.shift();
  if (!it) { busy = false; return; }
  busy = true;
  const reduce = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('div');
  el.id = 'cutin';
  el.className = `cutin ${it.foe ? 'foe' : 'own'} ${reduce ? 'still' : 'move'}`;
  el.dataset.card = it.def.id;
  el.setAttribute('role', 'status');
  el.innerHTML = `<div class="ci-band"><div class="ci-art"><img src="${CARD_ART[it.def.id]}" alt="" draggable="false"></div>
    <p class="ci-name"><small>${it.foe ? 'あいての カード' : 'きみの カード'}</small>${ruby(info(it.def).name)}</p></div>`;
  let done = false;
  const end = () => { if (done) return; done = true; rec.ms = Math.round(performance.now() - rec.at); clearTimeout(t); el.remove(); next(); };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); end(); });
  el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
  const rec = { id: it.def.id, foe: it.foe, still: !!reduce, at: performance.now() }; (globalThis.__cutLog ||= []).push(rec); // テスト用の きろく（出た／きえた 時こく）
  document.body.append(el);
  const t = setTimeout(end, MS);
}
