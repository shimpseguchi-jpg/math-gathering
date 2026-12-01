// QR で つなぐ（2026-12-01 第24弾。docs/SANSU_ORIPA.md 24章）：サーバーを つかわずに、ちかくの 2台を WebRTC の データチャネルで じかに つなぐ
// ・つなぐ ための やりとり（シグナリング）は QR コードの よみあい：ホストの「よびかけ」QR → ゲストが よむ → ゲストの「へんじ」QR → ホストが よむ → つながる
// ・QR に のせるのは「接続コード」（みじかい 文字列）：ICE の ufrag・pwd・DTLS の fingerprint・候補（ICE 候補は さいごまで あつめて から まとめて のせる）
//   うけとった がわは、じぶんの ブラウザが つくった SDP を ひな形に して、その 中身を いれかえて SDP に もどす（Safari・Chrome の どちらの 書きかたでも うごく ように）
// ・STUN・TURN は つかわない（インターネットに 出ない）。おなじ ネットワークの 中の 2台だけ。学校の ネットワークが 端末どうしの 通信を とめて いると つながらない
// ・カメラ：getUserMedia ＋ jsQR（js/vendor）。カメラが つかえない ときは 接続コードの コピー＆はりつけ
import qrcode from '../vendor/qrcode.mjs';
import jsQR from '../vendor/jsQR.js';

export const CODE_HEAD = 'MTGQR1'; // 接続コードの あたま（ほかの QR を よんでも まちがえない）
export const GATHER_MS = 4000; // ICE 候補を あつめる 時間の 上限

// ---- 接続コード ⇄ SDP ----
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const SETUP = { actpass: 'x', active: 'c', passive: 'p' }, SETUP_OF = { x: 'actpass', c: 'active', p: 'passive' }; // DTLS の やくわり
const line = (sdp, key) => (sdp.match(new RegExp(`^a=${key}:(.*)$`, 'm')) || [])[1]?.trim() || '';
// SDP → 接続コード。kind：'o'（よびかけ）か 'a'（へんじ）
export function packSdp(sdp, kind) {
  const ufrag = line(sdp, 'ice-ufrag'), pwd = line(sdp, 'ice-pwd'), fp = line(sdp, 'fingerprint'), setup = line(sdp, 'setup');
  const [algo, hex] = fp.split(/\s+/);
  if (!ufrag || !pwd || !hex || !/^sha-256$/i.test(algo)) throw new Error('接続コードを つくれなかった（SDP）');
  const fpb = b64(hex.split(':').map((h) => parseInt(h, 16)));
  // 候補：UDP だけ（TCP・リレーは つかわない）。「アドレス~ポート~種類」を 8つまで
  const cands = [...sdp.matchAll(/^a=candidate:\S+ \d+ (\S+) \d+ (\S+) (\d+) typ (\S+)/gm)]
    .filter((m) => /^udp$/i.test(m[1])).map((m) => `${m[2]}~${m[3]}~${m[4][0]}`).filter((c, i, a) => a.indexOf(c) === i).slice(0, 8);
  if (!cands.length) throw new Error('この 端末の アドレスが 見つからなかった（ネットワークに つながって いる？）');
  return [CODE_HEAD + kind, ufrag, pwd, fpb, SETUP[setup] || 'x', cands.join(',')].join('|');
}
// 接続コード → { kind, ufrag, pwd, fp, setup, cands }（へんな もの なら null）
export function unpackCode(text) {
  const t = String(text || '').trim();
  if (!t.startsWith(CODE_HEAD)) return null;
  const p = t.split('|');
  if (p.length !== 6) return null;
  const kind = p[0].slice(CODE_HEAD.length);
  if (kind !== 'o' && kind !== 'a') return null;
  let fp;
  try { fp = [...unb64(p[3])].map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(':'); } catch { return null; }
  const setup = SETUP_OF[p[4]] || 'actpass';
  const cands = p[5].split(',').map((c) => c.split('~')).filter((c) => c.length === 3 && c[0] && /^\d+$/.test(c[1]));
  if (!p[1] || !p[2] || fp.length !== 95 || !cands.length) return null;
  return { kind, ufrag: p[1], pwd: p[2], fp, setup, cands };
}
const TYP = { h: 'host', s: 'srflx', p: 'prflx', r: 'relay' };
// ひな形（じぶんの ブラウザの SDP）の 中身を、あいての 接続コードの 中身に いれかえる
export function buildSdp(template, info) {
  const out = [];
  let inMedia = false, put = false;
  const candLines = info.cands.map((c, i) => `a=candidate:${i + 1} 1 udp ${2122260223 - i} ${c[0]} ${c[1]} typ ${TYP[c[2]] || 'host'}`);
  for (const ln of template.replace(/\r/g, '').split('\n')) {
    if (!ln) continue;
    if (ln.startsWith('m=')) inMedia = true;
    if (/^a=(candidate|end-of-candidates)/.test(ln)) continue;
    if (ln.startsWith('a=ice-ufrag:')) { out.push(`a=ice-ufrag:${info.ufrag}`); continue; }
    if (ln.startsWith('a=ice-pwd:')) { out.push(`a=ice-pwd:${info.pwd}`); continue; }
    if (ln.startsWith('a=fingerprint:')) { out.push(`a=fingerprint:sha-256 ${info.fp}`); continue; }
    if (ln.startsWith('a=setup:')) { out.push(`a=setup:${info.setup}`); continue; }
    out.push(ln);
    if (inMedia && !put && ln.startsWith('c=')) { out.push(...candLines); put = true; }
  }
  if (!put) out.push(...candLines);
  return `${out.join('\r\n')}\r\n`;
}

// ---- WebRTC ----
export const rtcOk = () => typeof RTCPeerConnection === 'function';
const newPc = () => new RTCPeerConnection({ iceServers: [] });
const channel = (pc) => pc.createDataChannel('mtg', { negotiated: true, id: 0, ordered: true });
// ICE 候補を ぜんぶ あつめるまで まつ（あつまらなくても GATHER_MS で すすむ）
const gathered = (pc) => new Promise((ok) => {
  if (pc.iceGatheringState === 'complete') return ok();
  const t = setTimeout(ok, GATHER_MS);
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } });
});
// ホスト：よびかけを つくる → { pc, dc, code, accept(へんじの コード) }
export async function hostOffer() {
  const pc = newPc(), dc = channel(pc);
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  const code = packSdp(pc.localDescription.sdp, 'o');
  return {
    pc, dc, code,
    async accept(text) {
      const info = unpackCode(text);
      if (!info || info.kind !== 'a') throw new Error('へんじの コードでは ない');
      if (info.setup === 'actpass') info.setup = 'active';
      await pc.setRemoteDescription({ type: 'answer', sdp: buildSdp(pc.localDescription.sdp, info) });
    },
  };
}
// ゲスト：よびかけの コードを よんで へんじを つくる → { pc, dc, code }
export async function guestAnswer(text) {
  const info = unpackCode(text);
  if (!info || info.kind !== 'o') throw new Error('よびかけの コードでは ない');
  // ひな形：この ブラウザが つくる よびかけの SDP（つかい すて）
  const tmp = newPc(); channel(tmp);
  const tpl = (await tmp.createOffer()).sdp; tmp.close();
  const pc = newPc(), dc = channel(pc);
  await pc.setRemoteDescription({ type: 'offer', sdp: buildSdp(tpl, { ...info, setup: 'actpass' }) });
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  return { pc, dc, code: packSdp(pc.localDescription.sdp, 'a') };
}
// データチャネルが ひらくのを まつ（ms で あきらめる）→ true / false
export const opened = (dc, ms) => new Promise((ok) => {
  if (dc.readyState === 'open') return ok(true);
  const t = setTimeout(() => ok(false), ms);
  dc.addEventListener('open', () => { clearTimeout(t); ok(true); });
});

// ---- QR コードを かく（SVG）----
export function qrSvg(text) {
  const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make();
  const n = q.getModuleCount(), m = 4;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg class="qr-svg" viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges" role="img" aria-label="接続コードの QR コード"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

// ---- カメラで QR を よむ（ゲームの 中の 画面）----
// カメラを ひらく（さきに ひらいて おくと、iPad の Safari は ICE 候補に ほんとうの アドレスを 出す。ひらけなければ Error）
export async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) { const e = new Error('この ブラウザでは カメラが つかえない'); e.name = 'NoCamera'; throw e; }
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
}
export const closeCamera = (stream) => { stream?.getTracks().forEach((t) => t.stop()); };
// video（<video playsinline muted>）に カメラ（stream）を うつし、0.2びょう ごとに jsQR で よむ。onCode(文字列) が true を かえしたら よむのを やめる
// （カメラは とめない。とめるのは closeCamera）→ { stop() }：よむのを やめる
export function startScan(video, stream, onCode) {
  video.setAttribute('playsinline', ''); video.muted = true; video.srcObject = stream;
  video.play?.().catch(() => {});
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let live = true, timer = 0;
  const stop = () => { live = false; clearTimeout(timer); };
  const tick = () => {
    if (!live) return;
    const w = video.videoWidth, h = video.videoHeight;
    if (w && h) {
      const k = Math.min(1, 720 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
      cv.width = W; cv.height = H; cx.drawImage(video, 0, 0, W, H);
      const r = jsQR(cx.getImageData(0, 0, W, H).data, W, H, { inversionAttempts: 'attemptBoth' });
      if (r?.data && onCode(r.data)) return stop();
    }
    timer = setTimeout(tick, 200);
  };
  tick();
  return { stop };
}
// テスト用：QR の 画（SVG）を jsQR で よみかえせるか（data URL の 画像 → 文字列）
export async function decodeImage(img) {
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height;
  const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
  return jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height)?.data || null;
}
