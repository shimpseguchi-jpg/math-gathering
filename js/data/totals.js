// あつめた コイン・せいちょうポイントの きろく（2026-12-02 第30弾。docs/SANSU_ORIPA.md 30章）：合体版 だけ
// ・セーブの tot：{ c：これまでに あつめた コイン, g：これまでに あつめた せいちょうポイント }。ふえる だけ（つかっても へらない）
// ・セーブの days：{ 'YYYY-MM-DD'（端末の ローカルの 日づけ）: [その日に あつめた コイン, その日に あつめた せいちょうポイント] }。さいきんの KEEP_DAYS 日 だけ のこす
// ・きかん：きょう・こんしゅう（月曜 はじまり）・こんげつ は days から、ぜんぶ は tot から
// ・つかう こと（パックを かう・せいちょうで ひらく など）・まえの せいちょうポイントを かえす こと（第22弾の ひきつぎ）は「あつめた」に 入らない
export const KEEP_DAYS = 400;
let NOW = null; // テスト用（#dbg）：いまの 時こくを きめる（null で ほんとうの 時こく）
export const setNow = (t) => { NOW = t == null ? null : Number(t); };
export const nowMs = () => (NOW == null ? Date.now() : NOW);
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DAY_RE = /^\d{4}-\d\d-\d\d$/;
const int = (x) => { const n = Math.floor(Number(x)); return Number.isFinite(n) && n > 0 ? n : 0; };

// セーブを ととのえる。tot が ない（まえの セーブ）：いま もって いる コイン・せいちょうポイントを「これまで」の はじめの 数に する（つかった 分は わからない）。
// days が ない：この 日から かぞえはじめる（まえの 日の 分は わからない）
export function fixTotals(s) {
  const t = s.tot && typeof s.tot === 'object' ? s.tot : { c: int(s.pts), g: int(s.gp) };
  s.tot = { c: int(t.c), g: int(t.g) };
  const days = {};
  if (s.days && typeof s.days === 'object') for (const [k, v] of Object.entries(s.days)) if (DAY_RE.test(k) && Array.isArray(v)) { const c = int(v[0]), g = int(v[1]); if (c || g) days[k] = [c, g]; }
  s.days = trimDays(days, nowMs());
  return s;
}
// ふるい 日を すてる：きょうから KEEP_DAYS 日 より まえ は すてる（時計が もどって「みらい」の 日が ある ときも、あたらしい ほうから KEEP_DAYS こ まで）
export function trimDays(days, now) {
  const d = new Date(now), from = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (KEEP_DAYS - 1)));
  const keys = Object.keys(days).filter((k) => k >= from).sort().slice(-KEEP_DAYS);
  return Object.fromEntries(keys.map((k) => [k, days[k]]));
}
// あつめた：コイン c・せいちょうポイント g を たす（0 や マイナスは なにも しない）
export function addEarn(s, c = 0, g = 0, now = nowMs()) {
  c = int(c); g = int(g); if (!c && !g) return;
  if (!s.tot || !s.days) fixTotals(s);
  s.tot.c += c; s.tot.g += g;
  const k = dayKey(new Date(now)), v = s.days[k] || [0, 0];
  const fresh = !s.days[k];
  s.days[k] = [v[0] + c, v[1] + g];
  if (fresh) s.days = trimDays(s.days, now); // あたらしい 日が ふえた ときだけ ふるい 日を すてる
}
// きかんの はじめの 日（YYYY-MM-DD）：きょう・こんしゅう（月曜 はじまり）・こんげつ
export function periodStarts(now = nowMs()) {
  const d = new Date(now), y = d.getFullYear(), m = d.getMonth(), dd = d.getDate(), dow = (d.getDay() + 6) % 7; // 月曜 0 … 日曜 6
  return { today: dayKey(d), week: dayKey(new Date(y, m, dd - dow)), month: dayKey(new Date(y, m, 1)) };
}
// きかんごとの 合計 → { today: [c, g], week, month, all }。days：{ 日: [c, g] }、tot：{ c, g }（ぜんぶ）
export function periodSums(days, tot, now = nowMs()) {
  const p = periodStarts(now), r = { today: [0, 0], week: [0, 0], month: [0, 0], all: [int(tot?.c), int(tot?.g)] };
  for (const [k, v] of Object.entries(days || {})) {
    if (k > p.today) continue; // みらいの 日（時計が もどった）は かぞえない
    for (const per of ['today', 'week', 'month']) if (k >= p[per]) { r[per][0] += int(v[0]); r[per][1] += int(v[1]); }
  }
  return r;
}
