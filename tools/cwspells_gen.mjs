// 第42弾（ろうそくの森 第2段）：呪文の 文（js/data/texts.js）から 森の 効果表（js/data/cwspells.js の CW_SPELLS）の もとを つくる
// つかいかた：V=1 node tools/cwspells_gen.mjs（うつせた 呪文と 効果を 出す）／ J=1 node tools/cwspells_gen.mjs（JSON）
//   1文ずつ きまった かたちに あう ときだけ うつす（1つでも あわない 文が あれば 森には 入れない）。森に ない しくみ（学習・フラッシュバック など）は とばす
//   cwspells.js は これの 出力を 目で たしかめて はりつけた もの（コスト 7 いじょうは のぞいた。MY36 は 手で たした）
import { BY_ID } from '../js/data/cards.js';
import { CARD_TEXT } from '../js/data/texts.js';
const C=['W','U','K','R','G'];
const xs=Object.values(BY_ID).filter(d=>(d.types||[]).some(t=>t==='instant'||t==='sorcery')&&!d.token&&!/^t_/.test(d.id)&&d.rar!=='L'&&d.rar!=='B'&&[...(d.color||'')].filter(c=>C.includes(c)).length&&[...(d.color||'')].every(c=>C.includes(c))&&!d.x);
const clean=(t)=>t.replace(/（[ぁ-ゖー]+）/g,'').replace(/[*｜《》]/g,'').replace(/\s+/g,'').replace(/＋/g,'+').replace(/[−–]/g,'-').replace(/[(（][^)）]*[)）]/g,'');
const IGN=/^(学習する|マッドネス.*|絢爛\d+|フラッシュバック.*|召集|終結スキル|脱出―.*|待機\d+―.*|探査)$/;
const RND='(ランダムな|たおせるなかでパワーがいちばん大きい|パワーがいちばん大きい)?';
const S=[
 [new RegExp(`^${RND}(白でない|黒でない|飛行を持つ|飛行を持たない)?${RND}敵のクリーチャー1体か敵に(\\d+)点のダメージを与える$`), m=>({k:'dmg',to:'any',n:+m[4]})],
 [/^(\d+)点のダメージを、(敵の)?クリーチャー(と|か)敵(の本体)?(の中から)?(の)?(1つか2つ)?に好きなように割り振(る|って与える)$/, m=>({k:'dmg',to:'any',n:+m[1]})],
 [new RegExp(`^(飛行を持つ)?${RND}(白でない|黒でない|飛行を持つ|飛行を持たない)?敵のクリーチャー1体に(\\d+)点のダメージを与える$`), m=>({k:'dmg',to:'c',n:+m[4]})],
 [/^(\d+)点のダメージを、(飛行を持つ敵のクリーチャーランダムな1体|たおせるなかでパワーがいちばん大きい敵のクリーチャー1体)に与える$/, m=>({k:'dmg',to:'c',n:+m[1]})],
 [/^敵(\(本体\))?に(\d+)点のダメージを与え(る)?$/, m=>({k:'dmg',to:'p',n:+m[2]})],
 [/^カードを(\d+)枚引(く|き)$/, m=>({k:'redraw'})],
 [/^(その後)?カードを(\d+)枚引く$/, m=>({k:'redraw'})],
 [/^(あなたの|ランダムなあなたの)?クリーチャー1体(は|を対象とする。それは)、?ターン終了時まで\+(\d+)\/\+(\d+)の修整を受ける$/, m=>({k:'pump',p:+m[3],t:+m[4]})],
 [new RegExp(`^${RND}(敵の)?クリーチャー1体はターン終了時まで-(\\d+)\\/-(\\d+)の修整を受ける$`), m=>({k:'weak',p:+m[3],t:+m[4]})],
 [/^あなたは(\d+)点のライフを得る$/, m=>({k:'heal',n:+m[1]})],
 [/^あなたは(\d+)点のライフを失う$/, m=>({k:'lose',n:+m[1]})],
 [/^あなたに(\d+)点のダメージを与える$/, m=>({k:'lose',n:+m[1]})],
 [/^(ランダムな)?(あなたの)?クリーチャー1体(を対象とする。それ|を対象とし、それ)?(の上)?に\+1\/\+1カウンターを(\d+)個置く$/, m=>({k:'ctr',n:+m[5]})],
 [/^(ランダムな)?敵のクリーチャー1体をタップする$/, m=>({k:'tap',n:1})],
 [/^ランダムな敵のクリーチャーを(\d+)体までタップする$/, m=>({k:'tap',n:+m[1]})],
 [new RegExp(`^${RND}(白でない|黒でない|飛行を持つ)?敵のクリーチャー1体を(破壊|追放)する$`), m=>({k:'kill'})],
 [/^(白|赤|黒|緑|青|黒緑|白黒|青赤|赤白|緑白)?の?(\d+)\/(\d+)の([^・]*)・?クリーチャー・トークン(を|で[^を]*を)?(\d+)体出す$/, m=>({k:'token',p:+m[2],t:+m[3],n:+m[6]})],
 [/^(白|赤|黒|緑|青)の(\d+)\/(\d+)で[^・]*・クリーチャー・トークンを(\d+)体出す$/, m=>({k:'token',p:+m[2],t:+m[3],n:+m[4]})],
 [/^人間トークンを(\d+)体出す$/, m=>({k:'token',p:1,t:1,n:+m[1]})],
];
const TGT=new Set(['pump','weak','ctr','tap','kill']);
const out={}, miss=[];
for(const d of xs){
  const t0=clean(CARD_TEXT[d.id]?.text||'').replace(/クリーチャー1体を対象とする。それは/g,'クリーチャー1体は').replace(/クリーチャー1体を対象とし、それに/g,'クリーチャー1体に').replace(/クリーチャー1体を対象とする。それに/g,'クリーチャー1体に');
  const parts=t0.split(/。|、(?=あなたは)/).map(x=>x.replace(/^、/,'')).filter(Boolean).filter(x=>!IGN.test(x));
  const eff=[]; let ok=parts.length>0;
  for(const p of parts){ let m=null; for(const [re,f] of S){ const r=re.exec(p); if(r){ m=f(r); break; } } if(!m){ ok=false; break; } eff.push(m); }
  const tg=eff.filter(e=>TGT.has(e.k)||(e.k==='dmg'&&e.to!=='p')).length;
  if(ok&&tg<=1&&eff.length<=3){ out[d.id]=eff; } else miss.push(d.id+'|'+t0.slice(0,70));
}
if(process.env.V) for(const [id,e] of Object.entries(out)) console.log(id,BY_ID[id].color,BY_ID[id].cost,BY_ID[id].rar,JSON.stringify(e),'|',clean(CARD_TEXT[id].text).slice(0,60));
console.error(Object.keys(out).length, JSON.stringify(Object.keys(out).reduce((a,id)=>{for(const c of BY_ID[id].color)a[c]=(a[c]||0)+1;return a},{})));

if(process.env.J) console.log(JSON.stringify(out));
