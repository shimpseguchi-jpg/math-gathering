// バトルポイント（BP。2026-12-01 第27弾。docs/SANSU_ORIPA.md 27章）：合体版の CPU との バトルを はじめる たびに 1点 つかう（かっても まけても）
// ・プールは モードごと：かんたんバトル（がくしゅうモード）は 上限 3点、TCGモードの CPU バトル（ふつう・つよい・ステージ・むげん）は 上限 5点。べつべつに かいふく
// ・30分 ごとに 1点 かいふく（上限で とまる）。セーブには「n 点（at の 時こくの とき）」を のこし、いまの 点は 時間から けいさん する（第21弾の パックと おなじ やりかた）
// ・端末の 時計が もどって いま が at より まえ なら かいふく しない（fail closed）
// ・リアルタイムたいせん・QR たいせん（あいてが いる たいせん）・もんだい・がくしゅうは かんけい ない
export const BP = { step: 30 * 60 * 1000, max: { easy: 3, tcg: 5 } };

// いまの 点と、つぎの かいふくまでの ミリ秒（まんたん なら 0）。rec：セーブの { n, at }（なければ まんたん）
export function bpState(rec, max, now) {
  if (!rec || typeof rec.n !== 'number' || !Number.isFinite(rec.n)) return { n: max, next: 0 };
  const n = Math.max(0, Math.min(max, Math.floor(rec.n))), at = Number(rec.at) || 0;
  if (n >= max) return { n: max, next: 0 };
  if (now < at) return { n, next: at + BP.step - now }; // 時計が もどった：かいふく しない
  const k = Math.floor((now - at) / BP.step);
  if (n + k >= max) return { n: max, next: 0 };
  return { n: n + k, next: at + (k + 1) * BP.step - now };
}
// 1点 つかう → あたらしい { n, at }（つかえなければ null）。かいふくの とちゅうの 時間は むだに しない
export function bpUse(rec, max, now) {
  const st = bpState(rec, max, now);
  if (st.n < 1) return null;
  if (st.n >= max) return { n: max - 1, at: now }; // まんたん から：ここから 30分
  const at = Number(rec.at) || 0;
  if (now < at) return { n: st.n - 1, at }; // 時計が もどった まま：at は そのまま（かいふく しない）
  return { n: st.n - 1, at: at + Math.floor((now - at) / BP.step) * BP.step };
}
// 表示：●●○
export const bpDots = (n, max) => `${'●'.repeat(n)}${'○'.repeat(Math.max(0, max - n))}`;
