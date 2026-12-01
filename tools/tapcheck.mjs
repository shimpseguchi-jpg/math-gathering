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

// 第23弾：「もどる」の おき場所（どの 画面でも 左上に 1つ）を しらべる。→ { ok, why, n, x, y }
// ・「もどる」＝ .nav-back（たたかいの 画面は ≡ の メニュー [data-act=menu]）。見えて いる ものが ちょうど 1つ
// ・左上：#app の なかみの 左はしから 24px いない、画面の 上から 80px いない（ぜんがめんの ときは 上を 56px あけるので 136px いない）。スクロールは いちばん 上で はかる
// ・ほかに「もどる」の しごとの ボタン（data-back・data-home・data-cancel・やめる／もどる／〜へ の ことば）が 画面の 下などに のこって いない（シートの 中は べつ）
export async function navCheck(page) {
  return page.evaluate(() => {
    scrollTo(0, 0);
    const app = document.getElementById('app'), cs = getComputedStyle(app), ar = app.getBoundingClientRect();
    const left = ar.left + parseFloat(cs.paddingLeft), full = document.documentElement.classList.contains('is-full');
    const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden') return false; } return true; };
    const navs = [...app.querySelectorAll('.nav-back, .battle [data-act=menu]')].filter(vis);
    if (navs.length !== 1) return { ok: false, why: `もどるが ${navs.length}こ`, n: navs.length };
    const r = navs[0].getBoundingClientRect(), x = Math.round(r.left - left), y = Math.round(r.top);
    const others = [...app.querySelectorAll('button[data-back], button[data-home], button[data-cancel]')].filter((b) => vis(b) && b !== navs[0]).map((b) => b.innerText.trim());
    const ok = x <= 24 && y <= (full ? 136 : 80) && !others.length;
    return { ok, why: ok ? '' : `x ${x}・y ${y}${others.length ? `・ほかの もどる ${others.join('/')}` : ''}`, n: 1, x, y, t: navs[0].innerText.trim() };
  });
}
