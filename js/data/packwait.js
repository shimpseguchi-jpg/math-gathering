// パックを あける 間（第21弾：3じかん）と、もんだいで はやく する しくみ（2026-12-03 第37弾。docs/SANSU_ORIPA.md 37章）
// ・あけた 時刻は セーブの packAt（第21弾の まま。うごかさない）。はやく なる ぶんは べつに もつ：packOk ＝ いまの まつ 間に せいかいした もんだいの かず
// ・のこり ＝ packAt ＋ 3じかん − いま − （packOk ÷ 5 の きりすて）× 10ぷん（0 より 下は 0 ＝ あけられる）。180ぷん ÷ 10ぷん × 5もん ＝ 90もんで ぜんぶ
// ・端末の 時計が もどって いま が packAt より まえ の ときは、はやく ならない（第21弾の とおり あけられない がわ）
// ・まって いない ときに といても たまらない。パックを あけたら packOk は 0（あたらしい 3じかんは もとの まま から）
// ・かぞえるのは がくしゅうモードの もんだいの せいかい（けいさんの たんげん ぜんぶ ＋ かきかえ）。バトルは かぞえない
export const PACK_WAIT = 3 * 60 * 60 * 1000;
export const PACK_SHORT = { per: 5, cut: 10 * 60 * 1000 };

// はやく なった ミリ秒
export const packCut = (ok) => Math.floor(Math.max(0, Number(ok) || 0) / PACK_SHORT.per) * PACK_SHORT.cut;
// 第40弾：先生の ごほうびの コードで はやく した ミリ秒（セーブの packRw。パックを あけたら 0。packOk と おなじ あつかい）
export const rewardCut = (cut) => Math.max(0, Number(cut) || 0);
// のこりの ミリ秒（0 ＝ あけられる）。cut：ごほうびで はやく した ミリ秒（第40弾）
export function packWaitLeft(packAt, ok, now, cut = 0) {
  if (!(packAt > 0)) return 0;
  const raw = packAt + PACK_WAIT - now;
  if (raw <= 0) return 0;
  if (now < packAt) return raw; // 時計が もどった：はやく しない（あけられない がわ）
  return Math.max(0, raw - packCut(ok) - rewardCut(cut));
}
// 第40弾：ごほうびの「パックを はやく」を セーブに たす。min：分（0 ＝ ぜんぶ）。まって いない ときは たさない（false）
export function addRewardCut(s, min, now = Date.now()) {
  if (!s || !(s.packAt > 0) || packWaitLeft(s.packAt, s.packOk, now, s.packRw) <= 0) return false;
  s.packRw = rewardCut(s.packRw) + (min > 0 ? min * 60 * 1000 : PACK_WAIT);
  return true;
}
// つぎに はやく なる までの もんだいの かず（1〜5）
export const packNext = (ok) => PACK_SHORT.per - ((Math.max(0, Number(ok) || 0)) % PACK_SHORT.per);
// もんだいに せいかい した：まって いる とき だけ 1 たす（セーブ s を かえる）。たした とき true
export function notePackOk(s, now = Date.now()) {
  if (!s || !s.oripa || !(s.packAt > 0) || packWaitLeft(s.packAt, s.packOk, now, s.packRw) <= 0) return false;
  s.packOk = (Number(s.packOk) || 0) + 1;
  return true;
}
