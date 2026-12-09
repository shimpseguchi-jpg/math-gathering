// 第58弾「たびびとの ちょうせん」の 限定レジェンド 4まい の うごき（名前・コスト・P/T・キーワードは skel.js、文は docs/TABI.md）
// たびびと（NPC）の 分身。パック・ショップ・アンティには 出ない（cards.js の SET18：noPack・tabi）
import { cr, hit, theirs, foeBest, chosen1 } from './kit.js';

const wolf = cr('t_wolfTB', '狼（おおかみ）', null, 'G', 0, 2, 2, ['wolf']);
export const S18 = {
  // チャンドラ：出たとき 敵の クリーチャー 1体に 2点（いなければ 敵に 2点）
  TB01: {
    tgt: [{ side: 'E', label: '2点を あたえる クリーチャー' }],
    etb: (s, p, E, o) => {
      if (p.side !== 'P') return;
      let t = chosen1(o);
      if (t === undefined || t === null) t = foeBest(s, E, 2)?.t || theirs(s, E).sort((a, b) => E.power(s, b) - E.power(s, a))[0] || null;
      if (t && E.onBf(s, t)) hit(s, E, t, 2); else E.hitEnemy(s, 2, p);
    },
  },
  // ジェイス：出たとき 2まい 引く
  TB02: { etb: (s, p, E) => { if (p.side === 'P') E.drawCard(s, 2); } },
  // ガラク：出たとき 2/2 の 狼 1体
  TB03: { etb: (s, p, E) => { E.token(s, p.side, wolf, 1); } },
  // ギデオン：ほかの じぶんの クリーチャーは ＋1/＋1
  TB04: { anthem: (s, q, p) => (q !== p && q.side === p.side ? [1, 1] : null) },
};
