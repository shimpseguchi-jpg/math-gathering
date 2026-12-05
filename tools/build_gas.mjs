// Google Apps Script（GAS）で くばる ための「1ファイル版」を つくる
// つかいかた：node tools/build_gas.mjs
//   → gas/      ＝ さんすうオリパ専用（職場の GAS に はる もの）：Code.gs（tools/gas_Code.gs）・oripa.html・appsscript.json（2026-12-02 第31弾）
//   → gas-main/ ＝ 本編（マスマティック・ザ・ギャザリング）の GAS：Code.gs（tools/gas_main_Code.gs）・index.html・cards.json・appsscript.json
// しくみは リポジトリの tools/build_gas.mjs（アルカナンバー）と おなじ
import { execFileSync } from 'child_process';
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'fs';
import { createHash } from 'crypto';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'gas');
const esbuild = (args) => execFileSync('npx', ['-y', 'esbuild@0.24.0', ...args], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString();

// base64 を もどして CSS と JS を うごかす（この なかには「+」を つかわない）
const LOADER = `(function () {
  function unpack(id) {
    var el = document.getElementById(id);
    var t = el.textContent.replace(/[\\r\\n\\t]/g, '').replace(/ /g, '\\x2b');
    el.parentNode.removeChild(el);
    var bin = atob(t), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i = i - (-1)) u[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(u);
  }
  var st = document.createElement('style');
  st.textContent = unpack('pack-css');
  document.head.appendChild(st);
  var code = 'window.__packRan = 1;'.concat(unpack('pack-js'));
  var sc = document.createElement('script');
  sc.text = code;
  document.body.appendChild(sc);
  if (!window.__packRan) { try { (0, eval)(code); } catch (e) { /* エラーは がめんに でる */ } }
})();
`;

const OUT_MAIN = join(ROOT, 'gas-main');
mkdirSync(OUT, { recursive: true }); mkdirSync(OUT_MAIN, { recursive: true });
const BUILT = Date.now();
const ver = (t) => createHash('sha256').update(t).digest('hex').slice(0, 12); // サーバーの しくみの 版
const TEMPLATE = readFileSync(join(ROOT, 'tools/gas_main_Code.gs'), 'utf8'); // 本編
const SERVER = ver(TEMPLATE);
const O_TEMPLATE = readFileSync(join(ROOT, 'tools/gas_Code.gs'), 'utf8'); // さんすうオリパ専用
const O_SERVER = ver(O_TEMPLATE);
// JS：モジュールを 1つに まとめる（ふるい iPad でも うごくように safari14 むけ）
const js = esbuild(['js/ui/app.js', '--bundle', '--format=iife', '--minify', '--target=safari14', '--charset=utf8', '--legal-comments=none']);
// 絵（img/）は GAS に ファイルを おけないので、CSS の 中に data URL で うめこむ
const css = esbuild(['css/style.css', '--minify', '--target=safari14', '--charset=utf8'])
  .replace(/url\((["']?)\.\.\/img\/([^"')]+)\1\)/g, (_, q, f) => `url(data:image/${f.split('.').pop()};base64,${readFileSync(join(ROOT, 'img', f)).toString('base64')})`);
// GAS は くばる ときに おおきな スクリプトを こわす ことが あるので、英数字だけの base64 にして いれておく
const b64 = (str) => Buffer.from(str, 'utf8').toString('base64').replace(/.{1,100}/g, '$&\n');
let html = readFileSync(join(ROOT, 'index.html'), 'utf8')
  .replace(/<meta name="viewport"[^>]*>\n?/, '') // GAS では Code.gs の addMetaTag で つける
  .replace(/ *<link rel="(?:apple-touch-icon|manifest)"[^>]*>\n?/g, '') // GAS の iframe では ファイルが ない（ホーム画面の アイコン・manifest は WEB版 だけ）
  .replace(/ *<meta name="apple-mobile-web-app-status-bar-style"[^>]*>\n?/, '') // GAS は iframe なので 上の よけが きかない。ふつうの 時計の バーの まま
  .replace(/<link rel="stylesheet" href="css\/style\.css">\n?/, '')
  .replace(/<script type="module" src="js\/ui\/app\.js"><\/script>/, () => `<div id="pack-css" hidden>\n${b64(css)}</div>\n<div id="pack-js" hidden>\n${b64(js)}</div>\n<script>\n${LOADER}</script>`)
  .replace('<head>', '<head>\n<base target="_top">')
  .replace(/^(<!doctype html>\n)/i, `$1<!--mtg-built:${BUILT} server:${SERVER}-->\n`); // 「ゲームを 最新に する」で どちらが 新しいか・サーバーと あうかを 見る
if (!html.includes('<!--mtg-built:')) throw new Error('版の しるしが ない');
if (html.includes('src="js/') || html.includes('href="css/')) throw new Error('のこった ファイル よみこみが ある');
writeFileSync(join(OUT_MAIN, 'index.html'), html);

// さんすうオリパ（合体版）：オリパ専用の GAS の プロジェクトで くばる（第31弾。docs/SANSU_ORIPA.md 18章・31章）
//   sansu-oripa.html（build_oripa.mjs）を もとに、本編と おなじ ように CSS と JS を base64 に して LOADER で うごかす
execFileSync('node', ['tools/build_oripa.mjs'], { cwd: ROOT, stdio: 'ignore' });
const ORIPA_SRC = readFileSync(join(ROOT, 'sansu-oripa.html'), 'utf8');
const oripaHtml = (() => {
  const bodyAt = ORIPA_SRC.indexOf('<div id="sheet" hidden></div>'), sAt = ORIPA_SRC.indexOf('<script>', bodyAt), sEnd = ORIPA_SRC.lastIndexOf('</script>');
  if (bodyAt < 0 || sAt < 0 || sEnd < sAt) throw new Error('sansu-oripa.html の かたちが ちがう');
  const ojs = ORIPA_SRC.slice(sAt + '<script>'.length, sEnd);
  const head = ORIPA_SRC.slice(0, bodyAt), styles = [...head.matchAll(/<style>([\s\S]*?)<\/style>/g)];
  if (styles.length < 3) throw new Error('sansu-oripa.html の CSS が ない');
  const ocss = styles.slice(1).map((m) => m[1]).join('\n'); // 1つめ（よみこみちゅうの しるし）は そのまま
  let h = ORIPA_SRC.slice(0, sAt) + `<div id="pack-css" hidden>\n${b64(ocss)}</div>\n<div id="pack-js" hidden>\n${b64(ojs)}</div>\n<script>\n${LOADER}</script>` + ORIPA_SRC.slice(sEnd + '</script>'.length);
  for (const m of styles.slice(1)) h = h.replace(m[0], '');
  h = h.replace(/ *<meta name="viewport"[^>]*>\n?/, '') // GAS では Code.gs の addMetaTag で つける
    .replace('<head>', '<head>\n<base target="_top">')
    .replace(/^(<!doctype html>\n)/i, `$1<!--oripa-built:${BUILT} server:${O_SERVER}-->\n`);
  if (!h.includes('<!--oripa-built:') || /<style>[^<]{20000}/.test(h)) throw new Error('oripa.html の 版の しるし／CSS が おかしい');
  return h;
})();
writeFileSync(join(OUT, 'oripa.html'), oripaHtml);

// Code.gs：サーバーが デッキを チェック できるように、カードの 点数と 色を 書きこむ
const { BY_ID, SETS } = await import(join(ROOT, 'js/data/cards.js'));
const PTS = { C: 1, U: 2, R: 3, L: 4, B: 0 };
// [点数, 色, 旗の 3色（旗だけ）]
const cards = Object.fromEntries(Object.values(BY_ID).map((d) => [d.id, [d.pts ?? PTS[d.rar] ?? 0, [...(d.color || '')].filter((c) => 'WUKGR'.includes(c)).join(''), ...(d.banner ? [d.banner] : [])]]));
const sets = { // 弾：先生が せってい シートで えらべる もの
  main: SETS.filter((x) => !x.extra && !x.sub && !x.raid).map((x) => x.id),
  extra: SETS.filter((x) => x.extra || x.sub).map((x) => x.id),
  released: SETS.filter((x) => x.released).map((x) => x.id),
};
const code = TEMPLATE.replace('/*CARDS*/{}', JSON.stringify(cards))
  .replace('/*BUILT*/0', String(BUILT)).replace("/*SERVER*/''", `'${SERVER}'`).replace('/*ORIPA_BUILT*/0', String(BUILT))
  .replace(/\/\*SETS\*\/\{[^}]*\}/, JSON.stringify(sets));
writeFileSync(join(OUT_MAIN, 'Code.gs'), code);
// 「ゲームを 最新に する」で サーバーが とる カードの 一覧（新しい カードを サーバーの デッキ チェックが しって いるように）
writeFileSync(join(OUT_MAIN, 'cards.json'), JSON.stringify({ server: SERVER, built: BUILT, cards, sets }));
// さんすうオリパ専用の Code.gs：リアルタイムたいせんの デッキ チェック用に カードの 点数と 色だけ 書きこむ
// 第43弾：先生画面の 収集率（がくしゅうモードの はんい）。がくしゅうモードの バインダーと おなじ：おためしパックの プール ＋ とくべつ枠の レジェンド
const { trialPack, TRIAL_LEGENDS, packsFor } = await import(join(ROOT, 'js/data/packbattle.js'));
const learnCards = [...new Set([...trialPack().ids, ...TRIAL_LEGENDS])].filter((id) => BY_ID[id]).sort();
// TCGモードの はんい：オリパで あつめられる カード ＝ ぜんぶの パック と おためしの プール（とくべつ枠の レジェンドも）を あわせた もの。本編 だけの カード（CM・LS・PW など）は 入れない
const tcgCards = [...new Set([...packsFor().flatMap((p) => p.ids), ...learnCards])].filter((id) => BY_ID[id]).sort();
const ocode = O_TEMPLATE.replace('/*CARDS*/{}', JSON.stringify(cards)).replace('/*LEARN*/[]', JSON.stringify(learnCards)).replace('/*TCG*/[]', JSON.stringify(tcgCards)).replace("/*SERVER*/''", `'${O_SERVER}'`).replace('/*ORIPA_BUILT*/0', String(BUILT));
if (/\/\*(CARDS|SERVER|ORIPA_BUILT|LEARN|TCG)\*\//.test(ocode)) throw new Error('オリパの Code.gs に うめこみ わすれ');
writeFileSync(join(OUT, 'Code.gs'), ocode);
const manifest = JSON.stringify({
  timeZone: 'Asia/Tokyo', exceptionLogging: 'STACKDRIVER', runtimeVersion: 'V8',
  webapp: { executeAs: 'USER_DEPLOYING', access: 'DOMAIN' }, // 学内（ドメイン内）だけ。ひらいた 人の 学校アカウントが わかる
}, null, 2) + '\n';
writeFileSync(join(OUT, 'appsscript.json'), manifest); writeFileSync(join(OUT_MAIN, 'appsscript.json'), manifest);
// まえの 版で gas/ に あった 本編の ファイルは gas-main/ へ（gas/ は オリパ専用）
for (const f of ['index.html', 'cards.json']) { try { unlinkSync(join(OUT, f)); } catch { /* もう ない */ } }
console.log(`gas/（オリパ専用）に できた：oripa.html ${(Buffer.byteLength(oripaHtml) / 1024).toFixed(0)}KB、Code.gs ${(Buffer.byteLength(ocode) / 1024).toFixed(0)}KB（SERVER_VER ${O_SERVER}）／ gas-main/（本編）：index.html ${(Buffer.byteLength(html) / 1024).toFixed(0)}KB、Code.gs（カード ${Object.keys(cards).length}種・SERVER_VER ${SERVER}）`);
