// KanjiVG（github.com/KanjiVG/kanjivg・CC BY-SA 3.0）の SVG を よむ 小道具（第47弾。gen_kumitate.mjs・gen_kakikae2.mjs で つかう）
//   svgOf(c, dir)：kanji/xxxxx.svg（dir に あれば そこから・なければ とりに いく）
//   parse(svg)：字の グループの 木（g：el・part・kids、path：s＝画の 番号（0から）・p0＝かきはじめの 点・d）
//   toPoly(d)：画の パス（M・C・S・L と 小文字）→ 0〜100 の 折れ線（109 → 100 に ちぢめて 整数・Douglas–Peucker で 点を へらす）
//   encStrokes(polys)：かきかえの 字形の もじれつ（1画 ＝ "xxyyxxyy…"・画は "," くぎり）
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export const hex = (c) => c.codePointAt(0).toString(16).padStart(5, '0');
export async function svgOf(c, dir) {
  if (dir && existsSync(join(dir, `${hex(c)}.svg`))) return readFileSync(join(dir, `${hex(c)}.svg`), 'utf8');
  const r = await fetch(`https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${hex(c)}.svg`);
  if (!r.ok) throw new Error(`KanjiVG が とれない：${c} ${r.status}`);
  return r.text();
}
export function parse(svg) {
  const body = svg.slice(svg.indexOf('<g id="kvg:StrokePaths'), svg.indexOf('<g id="kvg:StrokeNumbers'));
  const re = /<g\b([^>]*)>|<\/g>|<path\b([^>]*)\/?>/g, root = { kids: [] }, stack = [root];
  const at = (s, k) => (new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(s) || [])[1];
  let m;
  while ((m = re.exec(body))) {
    if (m[1] != null) { const g = { el: at(m[1], 'kvg:element'), part: at(m[1], 'kvg:part'), kids: [] }; stack.at(-1).kids.push(g); stack.push(g); }
    else if (m[0] === '</g>') stack.pop();
    else { const d = at(m[2], 'd'), p = /M\s*([-\d.]+)[,\s]*([-\d.]+)/.exec(d); stack.at(-1).kids.push({ s: +/-s(\d+)$/.exec(at(m[2], 'id'))[1] - 1, p0: [+p[1], +p[2]], d }); }
  }
  return root.kids[0].kids[0];
}
export const strokesOf = (n) => (n.s != null ? [n] : n.kids.flatMap(strokesOf));
// パス → 点の ならび（KanjiVG の 109 の ざひょう）
function sample(d) {
  const tok = d.match(/[MmCcSsLlHhVvZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g), pts = [];
  let i = 0, cmd = '', x = 0, y = 0, cx = 0, cy = 0, sx = 0, sy = 0;
  const num = () => +tok[i++];
  const cub = (x1, y1, x2, y2, x3, y3) => { for (let k = 1; k <= 16; k++) { const t = k / 16, u = 1 - t; pts.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]); } cx = x2; cy = y2; x = x3; y = y3; };
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const r = cmd === cmd.toLowerCase(), ox = r ? x : 0, oy = r ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M': x = num() + ox; y = num() + oy; sx = x; sy = y; cx = x; cy = y; pts.push([x, y]); cmd = r ? 'l' : 'L'; break;
      case 'L': x = num() + ox; y = num() + oy; cx = x; cy = y; pts.push([x, y]); break;
      case 'H': x = num() + (r ? x : 0); cx = x; cy = y; pts.push([x, y]); break;
      case 'V': y = num() + (r ? y : 0); cx = x; cy = y; pts.push([x, y]); break;
      case 'C': { const a = [num() + ox, num() + oy, num() + ox, num() + oy, num() + ox, num() + oy]; cub(...a); break; }
      case 'S': { const x1 = 2 * x - cx, y1 = 2 * y - cy, a = [num() + ox, num() + oy, num() + ox, num() + oy]; cub(x1, y1, ...a); break; }
      case 'Z': x = sx; y = sy; pts.push([x, y]); break;
      default: throw new Error(`しらない パスの 命令：${cmd}`);
    }
  }
  return pts;
}
function dp(p, eps) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  let mi = 0, md = -1;
  for (let i = 1; i < p.length - 1; i++) { const d = Math.abs(dy * p[i][0] - dx * p[i][1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > md) { md = d; mi = i; } }
  return md > eps ? [...dp(p.slice(0, mi + 1), eps).slice(0, -1), ...dp(p.slice(mi), eps)] : [a, b];
}
export function toPoly(d, eps = 1.2) {
  const q = (v) => Math.max(0, Math.min(99, Math.round((v * 100) / 109)));
  const pts = dp(sample(d).map(([x, y]) => [(x * 100) / 109, (y * 100) / 109]), eps).map(([x, y]) => [q((x * 109) / 100), q((y * 109) / 100)]);
  return pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
}
const two = (v) => String(v).padStart(2, '0');
export const encStrokes = (polys) => polys.map((st) => st.map(([x, y]) => two(x) + two(y)).join('')).join(',');
