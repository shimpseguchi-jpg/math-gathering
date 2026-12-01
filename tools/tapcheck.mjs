// タップできる ものどうしが かさなって いないか しらべる（ブラウザの 中で うごかす 関数。e2e_oripa・e2e_pb などから つかう。2026-12-01 第20弾）
// tapOverlaps(page, { full }) → [{ a, b, area }]（かさなった ふたつ と かさなりの 面積）。near：すきまが 4px より せまい ふたつ（けいこく）
// ・しらべる もの：見えて いる ボタン・リンク・入力・canvas・data-act／data-uid／data-hand／data-tok などの タップできる もの
// ・シート（#sheet）が ひらいて いる ときは シートの 中だけ、カットイン（#cutin）などの 上に かぶさる ものが ある ときは しらべない
// ・入れ子（ボタンの 中の ボタン など）は かぞえない
// ・full：ぜんがめんの とき、iPad の Safari の「ぜんがめんを やめる ×」が 出る 左上（64×64）に タップできる ものが ないかも しらべる（blocked）
export const TAP_SEL = 'button, a[href], input, select, textarea, canvas, [role="button"], [data-act], [data-uid], [data-hand], [data-tok], [data-key], [data-go], [data-foe], [data-card], [data-pp]';
export async function tapOverlaps(page, o = {}) {
  return page.evaluate(([sel, full]) => {
    if (document.getElementById('cutin') || document.getElementById('lq-up') || document.getElementById('bulk-leg')) return { skip: true, pairs: [], near: [], blocked: [] };
    const sheet = document.querySelector('#sheet:not([hidden]) .sheet-body');
    const scope = sheet || document.getElementById('app') || document.body;
    const vis = (e) => {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
        const cs = getComputedStyle(x);
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05 || x.hidden || x.inert) return null;
      }
      // 画面の そと（スクロールで かくれて いる）は かぞえない
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
      // スクロールする 箱の 中で 見えない ところは かぞえない
      return r;
    };
    const els = [...scope.querySelectorAll(sel)].filter((e) => !e.disabled && !(e.closest('[disabled]')) && e.getAttribute('aria-hidden') !== 'true').map((e) => ({ e, r: vis(e) })).filter((x) => x.r);
    const name = (e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.className && typeof e.className === 'string' ? `.${e.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''}[${(e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 14)}]`;
    const pairs = [], near = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i], b = els[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 1 && h > 1) pairs.push({ a: name(a.e), b: name(b.e), area: Math.round(w * h) });
      else if (w > -4 && h > -4) near.push({ a: name(a.e), b: name(b.e), gap: Math.round(-Math.min(w, h)) });
    }
    const blocked = full ? els.filter((x) => x.r.left < 64 && x.r.top < 64).map((x) => name(x.e)) : [];
    return { skip: false, pairs, near, blocked };
  }, [TAP_SEL, !!o.full]);
}
