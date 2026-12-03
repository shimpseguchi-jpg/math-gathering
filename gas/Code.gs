// さんすうオリパ（Mathematics of the Gathering〜さんすうオリパ〜）専用の Google Apps Script ウェブアプリ（2026-12-02 第31弾。gas/README.md）
// ・この プロジェクトは オリパ だけ：本編（マスマティック・ザ・ギャザリング）の サーバーの きのうは 入って いない（本編の GAS は gas-main/）
// ・ゲームは oripa.html（node tools/build_gas.mjs で つくる 1ファイル版）。URL は そのまま（/exec でも ?app=oripa でも オリパが ひらく）
// ・データは この スクリプトが ついている スプレッドシートに おく：せってい・かんりしゃ・ひきつぎ（セーブ）・ゲーム本体
//   QR たいせんの ゆうびんうけ・リアルタイムたいせんの へやは シートでは なく キャッシュに おく
// ・学内（ドメイン内）だけに 公開する。ひらいた 人の 学校アカウントで 先生（かんりしゃ）か どうかと、セーブの もちぬしを 見わける
//   シートには 子どもの メールアドレスは 書かない（セーブの 行は 読めない 番号 ＋「:oripa」）
// ・【たいせつ】セーブは「ひきつぎ」シートの 行と、スクリプト プロパティ SALT（読めない 番号の たね）で よむ。
//   プロジェクトや スプレッドシートを つくりなおすと SALT と シートが かわって、いままでの セーブが よめなく なる。
//   かならず「いまの プロジェクトの Code.gs を はりかえる」こと（who_・saveTo_・saveOf_ は まえの 版と おなじ 書きかた）
function doGet(e) { return oripaPage_(); } // いつも オリパ（?app=oripa が ついて いても いなくても）

// さんすうオリパ（?app=oripa）の 画面：clasp で 上げた oripa.html か、「ゲームを 最新に する」で とった ほうが 新しければ そちら
function oripaPage_() {
  var h = oripaGame_(), out = null;
  if (h) out = HtmlService.createHtmlOutput(h);
  else {
    try { out = HtmlService.createHtmlOutputFromFile('oripa'); } catch (err) {
      var h2 = oripaGame_(true);
      if (!h2) return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px">じゅんびちゅう です。先生は スクリプトの エディタで 関数 <b>mtgAdminUpdate</b> を 1回 実行して ください（GitHub から さんすうオリパを とって きます）。</p>');
      out = HtmlService.createHtmlOutput(h2);
    }
  }
  out.setTitle('Mathematics of the Gathering〜さんすうオリパ〜').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  out.addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
  try { out.addMetaTag('apple-mobile-web-app-capable', 'yes'); } catch (err) { /* なくても うごく */ }
  try { out.addMetaTag('apple-mobile-web-app-title', 'さんすうオリパ'); } catch (err) { /* なくても うごく */ }
  return out;
}

// カードの 点数と 色（build_gas.mjs が js/data/cards.js から 書きこむ）。リアルタイムたいせんの デッキの チェックに つかう
var CARDS = {"W01":[1,"W"],"W02":[1,"W"],"W03":[1,"W"],"W04":[1,"W"],"W05":[1,"W"],"W06":[2,"W"],"W07":[2,"W"],"W08":[3,"W"],"W09":[4,"W"],"W10":[1,"W"],"W11":[1,"W"],"W12":[1,"W"],"W13":[1,"W"],"W14":[2,"W"],"W15":[2,"W"],"W16":[3,"W"],"W17":[1,"W"],"W18":[1,"W"],"W19":[1,"W"],"W20":[2,"W"],"W21":[2,"W"],"W22":[2,"W"],"W23":[3,"W"],"W24":[3,"W"],"W25":[3,"W"],"W26":[4,"W"],"U01":[1,"U"],"U02":[1,"U"],"U03":[1,"U"],"U04":[1,"U"],"U05":[2,"U"],"U06":[2,"U"],"U07":[3,"U"],"U08":[4,"U"],"U09":[1,"U"],"U10":[1,"U"],"U11":[1,"U"],"U12":[1,"U"],"U13":[2,"U"],"U14":[2,"U"],"U15":[2,"U"],"U16":[3,"U"],"U17":[4,"U"],"U18":[1,"U"],"U19":[1,"U"],"U20":[1,"U"],"U21":[1,"U"],"U22":[2,"U"],"U23":[2,"U"],"U24":[3,"U"],"U25":[3,"U"],"U26":[3,"U"],"G01":[1,"G"],"G02":[1,"G"],"G03":[1,"G"],"G04":[1,"G"],"G05":[1,"G"],"G06":[2,"G"],"G07":[2,"G"],"G08":[1,"G"],"G09":[1,"G"],"G10":[1,"G"],"G11":[1,"G"],"G12":[2,"G"],"G13":[2,"G"],"G14":[2,"G"],"G15":[3,"G"],"G16":[3,"G"],"G17":[4,"G"],"G18":[1,"G"],"G19":[1,"G"],"G20":[1,"G"],"G21":[2,"G"],"G22":[2,"G"],"G23":[3,"G"],"G24":[3,"G"],"G25":[3,"G"],"G26":[4,"G"],"R01":[1,"R"],"R02":[1,"R"],"R03":[1,"R"],"R04":[1,"R"],"R05":[2,"R"],"R06":[2,"R"],"R07":[3,"R"],"R08":[4,"R"],"R09":[1,"R"],"R10":[1,"R"],"R11":[1,"R"],"R12":[1,"R"],"R13":[2,"R"],"R14":[2,"R"],"R15":[2,"R"],"R16":[3,"R"],"R17":[3,"R"],"R18":[1,"R"],"R19":[1,"R"],"R20":[1,"R"],"R21":[1,"R"],"R22":[2,"R"],"R23":[2,"R"],"R24":[3,"R"],"R25":[3,"R"],"R26":[4,"R"],"WG01":[2,"WG"],"WG02":[3,"WG"],"WU01":[2,"WU"],"WU02":[3,"WU"],"RW01":[2,"RW"],"RW02":[3,"RW"],"UR01":[2,"UR"],"UR02":[3,"UR"],"RG01":[2,"RG"],"RG02":[3,"RG"],"GU01":[2,"GU"],"GU02":[3,"GU"],"C01":[1,""],"C02":[1,""],"C03":[1,""],"C04":[1,""],"C05":[2,""],"C06":[2,""],"C07":[2,""],"C08":[3,""],"C09":[3,""],"C10":[4,""],"W27":[1,"W"],"W28":[1,"W"],"W29":[1,"W"],"W30":[1,"W"],"W31":[1,"W"],"W32":[2,"W"],"W33":[2,"W"],"W34":[2,"W"],"W35":[3,"W"],"W36":[3,"W"],"W37":[4,"W"],"W38":[3,"W"],"W39":[3,"W"],"W40":[4,"W"],"U27":[1,"U"],"U28":[1,"U"],"U29":[1,"U"],"U30":[1,"U"],"U31":[1,"U"],"U32":[2,"U"],"U33":[2,"U"],"U34":[2,"U"],"U35":[3,"U"],"U36":[3,"U"],"U37":[4,"U"],"U38":[3,"U"],"U39":[3,"U"],"U40":[4,"U"],"G27":[1,"G"],"G28":[1,"G"],"G29":[1,"G"],"G30":[1,"G"],"G31":[1,"G"],"G32":[2,"G"],"G33":[2,"G"],"G34":[2,"G"],"G35":[3,"G"],"G36":[3,"G"],"G37":[4,"G"],"G38":[3,"G"],"G39":[3,"G"],"G40":[4,"G"],"R27":[1,"R"],"R28":[1,"R"],"R29":[1,"R"],"R30":[1,"R"],"R31":[1,"R"],"R32":[2,"R"],"R33":[2,"R"],"R34":[2,"R"],"R35":[3,"R"],"R36":[3,"R"],"R37":[4,"R"],"R38":[3,"R"],"R39":[3,"R"],"R40":[4,"R"],"WG03":[2,"WG"],"WG04":[3,"WG"],"WU03":[2,"WU"],"WU04":[3,"WU"],"RW03":[2,"RW"],"RW04":[3,"RW"],"UR03":[2,"UR"],"UR04":[3,"UR"],"RG03":[2,"RG"],"RG04":[3,"RG"],"GU03":[2,"GU"],"GU04":[3,"GU"],"C11":[1,""],"C12":[1,""],"C13":[2,""],"C14":[2,""],"C15":[3,""],"C16":[4,""],"W99":[1,"W"],"W100":[1,"W"],"W101":[1,"W"],"W102":[1,"W"],"W103":[1,"W"],"W104":[2,"W"],"W105":[2,"W"],"W106":[3,"W"],"W107":[4,"W"],"U93":[1,"U"],"U94":[1,"U"],"U95":[1,"U"],"U96":[1,"U"],"U97":[1,"U"],"U98":[2,"U"],"U99":[2,"U"],"U100":[3,"U"],"U101":[4,"U"],"G94":[1,"G"],"G95":[1,"G"],"G96":[1,"G"],"G97":[1,"G"],"G98":[1,"G"],"G99":[2,"G"],"G100":[2,"G"],"G101":[3,"G"],"G102":[4,"G"],"R91":[1,"R"],"R92":[1,"R"],"R93":[1,"R"],"R94":[1,"R"],"R95":[1,"R"],"R96":[2,"R"],"R97":[2,"R"],"R98":[3,"R"],"R99":[4,"R"],"WG10":[2,"GW"],"WU10":[2,"WU"],"RW10":[2,"RW"],"UR10":[2,"UR"],"RG10":[2,"RG"],"GU10":[2,"GU"],"C31":[1,""],"C32":[1,""],"C33":[2,""],"C34":[2,""],"K01":[1,"K"],"K02":[1,"K"],"K03":[1,"K"],"K04":[1,"K"],"K05":[1,"K"],"K06":[1,"K"],"K07":[1,"K"],"K08":[1,"K"],"K09":[1,"K"],"K10":[1,"K"],"K11":[1,"K"],"K12":[1,"K"],"K13":[1,"K"],"K14":[1,"K"],"K15":[1,"K"],"K16":[1,"K"],"K17":[1,"K"],"K18":[2,"K"],"K19":[2,"K"],"K20":[2,"K"],"K21":[2,"K"],"K22":[2,"K"],"K23":[2,"K"],"K24":[2,"K"],"K25":[2,"K"],"K26":[2,"K"],"K27":[2,"K"],"K28":[3,"K"],"K29":[3,"K"],"K30":[3,"K"],"K31":[3,"K"],"K32":[3,"K"],"K33":[3,"K"],"K34":[3,"K"],"K35":[4,"K"],"K36":[4,"K"],"K37":[4,"K"],"WK01":[2,"WK"],"WK02":[2,"WK"],"WK03":[3,"WK"],"WK04":[3,"WK"],"UK01":[2,"UK"],"UK02":[2,"UK"],"UK03":[3,"UK"],"UK04":[3,"UK"],"KR01":[2,"KR"],"KR02":[2,"KR"],"KR03":[3,"KR"],"KR04":[3,"KR"],"KG01":[2,"KG"],"KG02":[2,"KG"],"KG03":[3,"KG"],"KG04":[3,"KG"],"C17":[1,""],"C18":[1,""],"C19":[2,""],"C20":[2,""],"C21":[3,""],"W41":[1,"W"],"W42":[2,"W"],"U41":[1,"U"],"U42":[2,"U"],"G41":[1,"G"],"G42":[2,"G"],"R41":[1,"R"],"R42":[2,"R"],"W44":[4,"W"],"U44":[4,"U"],"K40":[4,"K"],"R43":[4,"R"],"G44":[4,"G"],"W43":[3,"W"],"U43":[3,"U"],"K38":[3,"K"],"G43":[3,"G"],"U45":[2,"U"],"K42":[2,"K"],"R44":[2,"R"],"G45":[2,"G"],"K39":[3,"K"],"K41":[4,"K"],"W82":[1,"W"],"W83":[1,"W"],"W84":[1,"W"],"W85":[1,"W"],"W86":[1,"W"],"W87":[2,"W"],"W88":[2,"W"],"W89":[2,"W"],"W90":[3,"W"],"W91":[4,"W"],"U76":[1,"U"],"U77":[1,"U"],"U78":[1,"U"],"U79":[1,"U"],"U80":[1,"U"],"U81":[2,"U"],"U82":[2,"U"],"U83":[2,"U"],"U84":[3,"U"],"U85":[4,"U"],"R74":[1,"R"],"R75":[1,"R"],"R76":[1,"R"],"R77":[1,"R"],"R78":[1,"R"],"R79":[2,"R"],"R80":[2,"R"],"R81":[2,"R"],"R82":[3,"R"],"R83":[4,"R"],"G77":[1,"G"],"G78":[1,"G"],"G79":[1,"G"],"G80":[1,"G"],"G81":[1,"G"],"G82":[2,"G"],"G83":[2,"G"],"G84":[2,"G"],"G85":[3,"G"],"G86":[4,"G"],"W45":[1,"W"],"W46":[1,"W"],"W47":[1,"W"],"W48":[1,"W"],"W49":[1,"W"],"W50":[2,"W"],"W51":[2,"W"],"W52":[2,"W"],"W53":[3,"W"],"W54":[3,"W"],"W55":[3,"W"],"W56":[4,"W"],"U46":[1,"U"],"U47":[1,"U"],"U48":[1,"U"],"U49":[1,"U"],"U50":[1,"U"],"U51":[2,"U"],"U52":[2,"U"],"U53":[2,"U"],"U54":[3,"U"],"U55":[3,"U"],"U56":[3,"U"],"U57":[4,"U"],"K43":[1,"K"],"K44":[1,"K"],"K45":[1,"K"],"K46":[1,"K"],"K47":[1,"K"],"K48":[2,"K"],"K49":[2,"K"],"K50":[2,"K"],"K51":[3,"K"],"K52":[3,"K"],"K53":[3,"K"],"K54":[4,"K"],"R45":[1,"R"],"R46":[1,"R"],"R47":[1,"R"],"R48":[1,"R"],"R49":[1,"R"],"R50":[2,"R"],"R51":[2,"R"],"R52":[2,"R"],"R53":[3,"R"],"R54":[3,"R"],"R55":[3,"R"],"R56":[4,"R"],"G46":[1,"G"],"G47":[1,"G"],"G48":[1,"G"],"G49":[1,"G"],"G50":[1,"G"],"G51":[2,"G"],"G52":[2,"G"],"G53":[2,"G"],"G54":[3,"G"],"G55":[3,"G"],"G56":[3,"G"],"G57":[4,"G"],"WG05":[2,"WG"],"WU05":[2,"WU"],"RW05":[2,"RW"],"UR05":[2,"UR"],"RG05":[2,"RG"],"GU05":[2,"GU"],"WK05":[2,"WK"],"UK05":[2,"UK"],"KR05":[2,"KR"],"KG05":[2,"KG"],"C22":[1,""],"C23":[2,""],"C24":[2,""],"C25":[3,""],"W92":[1,"W"],"W93":[1,"W"],"W94":[1,"W"],"W95":[1,"W"],"W96":[2,"W"],"W97":[2,"W"],"W98":[3,"W"],"U86":[1,"U"],"U87":[1,"U"],"U88":[1,"U"],"U89":[1,"U"],"U90":[2,"U"],"U91":[2,"U"],"U92":[3,"U"],"K73":[1,"K"],"K74":[1,"K"],"K75":[1,"K"],"K76":[1,"K"],"K77":[2,"K"],"K78":[2,"K"],"K79":[3,"K"],"R84":[1,"R"],"R85":[1,"R"],"R86":[1,"R"],"R87":[1,"R"],"R88":[2,"R"],"R89":[2,"R"],"R90":[3,"R"],"G87":[1,"G"],"G88":[1,"G"],"G89":[1,"G"],"G90":[1,"G"],"G91":[2,"G"],"G92":[2,"G"],"G93":[3,"G"],"WG09":[2,"WG"],"WU09":[2,"WU"],"RW09":[2,"RW"],"UR09":[2,"UR"],"RG09":[2,"RG"],"GU09":[2,"GU"],"WK11":[2,"WK"],"UK09":[2,"UK"],"KR09":[2,"KR"],"KG09":[2,"KG"],"C30":[1,""],"W57":[1,"W"],"W58":[1,"W"],"W59":[1,"W"],"W60":[1,"W"],"W61":[1,"W"],"W62":[2,"W"],"W63":[2,"W"],"W64":[2,"W"],"W65":[3,"W"],"W66":[3,"W"],"W67":[3,"W"],"W68":[4,"W"],"U58":[1,"U"],"U59":[1,"U"],"U60":[1,"U"],"U61":[1,"U"],"U62":[1,"U"],"U63":[2,"U"],"U64":[2,"U"],"U65":[2,"U"],"U66":[3,"U"],"U67":[3,"U"],"U68":[3,"U"],"U69":[4,"U"],"K55":[1,"K"],"K56":[1,"K"],"K57":[1,"K"],"K58":[1,"K"],"K59":[1,"K"],"K60":[2,"K"],"K61":[2,"K"],"K62":[2,"K"],"K63":[3,"K"],"K64":[3,"K"],"K65":[3,"K"],"K66":[4,"K"],"R57":[1,"R"],"R58":[1,"R"],"R59":[1,"R"],"R60":[1,"R"],"R61":[1,"R"],"R62":[2,"R"],"R63":[2,"R"],"R64":[2,"R"],"R65":[3,"R"],"R66":[3,"R"],"R67":[3,"R"],"R68":[4,"R"],"G58":[1,"G"],"G59":[1,"G"],"G60":[1,"G"],"G61":[1,"G"],"G62":[1,"G"],"G63":[2,"G"],"G64":[2,"G"],"G65":[2,"G"],"G66":[3,"G"],"G67":[3,"G"],"G68":[3,"G"],"G69":[4,"G"],"WK06":[4,"WK"],"UR06":[4,"UR"],"KG06":[4,"KG"],"RW06":[4,"RW"],"GU06":[4,"GU"],"WK07":[3,"WK"],"UR07":[3,"UR"],"KG07":[3,"KG"],"RW07":[3,"RW"],"GU07":[3,"GU"],"WK08":[2,"WK"],"UR08":[2,"UR"],"KG08":[2,"KG"],"RW08":[2,"RW"],"GU08":[2,"GU"],"WU06":[2,"WU"],"UK06":[2,"UK"],"KR06":[2,"KR"],"RG06":[2,"RG"],"WG06":[2,"WG"],"C26":[3,""],"C27":[1,""],"C28":[1,""],"C29":[2,""],"LS01":[1,""],"LS02":[1,"W"],"LS03":[1,"KG"],"LS04":[1,"GU"],"LS05":[1,""],"LS06":[1,""],"LS07":[1,"UR"],"LS08":[1,"U"],"LS09":[1,"K"],"LS10":[3,""],"W108":[1,"W"],"W109":[1,"W"],"W110":[1,"W"],"W111":[2,"W"],"W112":[2,"W"],"W113":[3,"W"],"U102":[1,"U"],"U103":[1,"U"],"U104":[1,"U"],"U105":[2,"U"],"U106":[2,"U"],"U107":[3,"U"],"K80":[1,"K"],"K81":[1,"K"],"K82":[1,"K"],"K83":[2,"K"],"K84":[2,"K"],"K85":[3,"K"],"R100":[1,"R"],"R101":[1,"R"],"R102":[1,"R"],"R103":[2,"R"],"R104":[2,"R"],"R105":[3,"R"],"G103":[1,"G"],"G104":[1,"G"],"G105":[1,"G"],"G106":[2,"G"],"G107":[2,"G"],"G108":[3,"G"],"WK12":[2,"WK"],"UR11":[2,"UR"],"KG10":[2,"KG"],"RW11":[2,"RW"],"GU11":[2,"GU"],"C35":[1,""],"K86":[1,"K"],"K87":[1,"K"],"K88":[1,"K"],"K89":[1,"K"],"K90":[1,"K"],"K91":[1,"K"],"K92":[1,"K"],"K93":[1,"K"],"K94":[1,"K"],"K95":[1,"K"],"K96":[1,"K"],"K97":[1,"K"],"K98":[2,"K"],"K99":[2,"K"],"K100":[2,"K"],"K101":[2,"K"],"K102":[2,"K"],"K103":[2,"K"],"K104":[2,"K"],"K105":[2,"K"],"K106":[2,"K"],"K107":[3,"K"],"K108":[3,"K"],"K109":[3,"K"],"K110":[3,"K"],"K111":[3,"K"],"K112":[4,"K"],"K113":[4,"K"],"W114":[1,"W"],"W115":[1,"W"],"W116":[2,"W"],"W117":[3,"W"],"U108":[1,"U"],"U109":[1,"U"],"U110":[2,"U"],"U111":[3,"U"],"R106":[1,"R"],"R107":[1,"R"],"R108":[2,"R"],"R109":[3,"R"],"G109":[1,"G"],"G110":[1,"G"],"G111":[2,"G"],"G112":[3,"G"],"WK13":[2,"WK"],"WK14":[3,"WK"],"UR12":[2,"UR"],"UR13":[3,"UR"],"KG11":[2,"KG"],"KG12":[3,"KG"],"RW12":[2,"RW"],"RW13":[3,"RW"],"GU12":[2,"GU"],"GU13":[3,"GU"],"WU11":[2,"WU"],"UK10":[2,"UK"],"KR10":[2,"KR"],"RG11":[2,"RG"],"WG11":[2,"WG"],"C36":[1,""],"AB01":[4,"","WKG"],"JE01":[4,"","URW"],"SU01":[4,"","KGU"],"MA01":[4,"","RWK"],"TE01":[4,"","GUR"],"AB02":[3,"WKG"],"JE02":[3,"URW"],"SU02":[3,"KGU"],"MA02":[3,"RWK"],"TE02":[3,"GUR"],"AB03":[2,"WKG"],"JE03":[2,"URW"],"SU03":[2,"KGU"],"MA03":[2,"RWK"],"TE03":[2,"GUR"],"RG07":[4,"RG"],"WG07":[4,"WG"],"KR07":[4,"KR"],"WU07":[4,"WU"],"UK07":[4,"UK"],"W76":[2,"W"],"W77":[1,"W"],"W78":[2,"W"],"U75":[1,"U"],"K71":[1,"K"],"K72":[1,"K"],"W79":[2,"W"],"WK09":[2,"WK"],"WK10":[2,"WK"],"G74":[1,"G"],"TE04":[2,"GUR"],"RG08":[2,"RG"],"WG08":[2,"WG"],"KR08":[2,"KR"],"WU08":[2,"WU"],"UK08":[2,"UK"],"R71":[1,"R"],"G72":[1,"G"],"W71":[1,"W"],"K69":[1,"K"],"R72":[1,"R"],"W72":[1,"W"],"W73":[2,"W"],"W74":[1,"W"],"U72":[1,"U"],"U73":[1,"U"],"K70":[2,"K"],"R73":[2,"R"],"W75":[1,"W"],"G73":[1,"G"],"U74":[2,"U"],"W80":[2,"W"],"W81":[3,"W"],"G75":[1,"G"],"G76":[1,"G"],"YW01":[1,"W"],"YW02":[2,"W"],"YW03":[1,"W"],"YW04":[3,"W"],"YW05":[3,"W"],"YU01":[1,"U"],"YU02":[2,"U"],"YU03":[2,"U"],"YU04":[3,"U"],"YU05":[4,"U"],"YK01":[1,"K"],"YK02":[2,"K"],"YK03":[2,"K"],"YK04":[3,"K"],"YK05":[4,"K"],"YR01":[1,"R"],"YR02":[1,"R"],"YR03":[2,"R"],"YR04":[2,"R"],"YR05":[3,"R"],"YG01":[1,"G"],"YG02":[1,"G"],"YG03":[2,"G"],"YG04":[3,"G"],"YG05":[4,"G"],"YM01":[3,"WU"],"YM02":[2,"RW"],"YM03":[4,"KG"],"YC01":[3,""],"YC02":[2,""],"YT01":[1,"W"],"PW01":[4,"W"],"PW02":[4,"U"],"PW03":[4,"K"],"PW04":[4,"R"],"PW05":[4,"G"],"PW06":[4,"WU"],"PW07":[4,"WK"],"PW08":[4,"RG"],"PW09":[4,"UR"],"PW10":[4,""],"PW31":[4,"RW"],"PW32":[2,"W"],"PW33":[2,"U"],"PW34":[2,"K"],"PW35":[2,"R"],"PW36":[2,"G"],"PW37":[3,"W"],"PW38":[3,"U"],"PW39":[3,"K"],"PW40":[3,"R"],"PW41":[3,"G"],"PW11":[2,"W"],"PW12":[2,"U"],"PW13":[2,"R"],"PW14":[1,"G"],"PW15":[3,"WK"],"PW16":[3,"WU"],"PW17":[1,"W"],"PW18":[1,"U"],"PW19":[1,"U"],"PW20":[3,"U"],"PW21":[1,"K"],"PW22":[1,"R"],"PW23":[1,"G"],"PW24":[1,"G"],"PW25":[2,"G"],"PW26":[3,"W"],"PW27":[3,"U"],"PW28":[3,"K"],"PW29":[3,"R"],"PW30":[3,"G"],"RV01":[1,""],"RV02":[1,"RW"],"RV03":[2,"RW"],"RV04":[2,"RW"],"RV05":[4,"RW"],"RV06":[1,""],"RV07":[1,"GW"],"RV08":[2,"GW"],"RV09":[2,"GW"],"RV10":[3,"GW"],"RV11":[1,""],"RV12":[1,"GU"],"RV13":[2,"GU"],"RV14":[2,"GU"],"RV15":[3,"GU"],"RV16":[1,""],"RV17":[1,"UR"],"RV18":[2,"UR"],"RV19":[2,"UR"],"RV20":[4,"UR"],"RV21":[1,""],"RV22":[1,"KG"],"RV23":[2,"KG"],"RV24":[2,"KG"],"RV25":[3,"KG"],"RV26":[1,""],"RV27":[1,"WU"],"RV28":[2,"WU"],"RV29":[2,"WU"],"RV30":[4,"WU"],"RV31":[1,""],"RV32":[1,"KR"],"RV33":[2,"KR"],"RV34":[2,"KR"],"RV35":[4,"KR"],"RV36":[1,""],"RV37":[1,"WK"],"RV38":[2,"WK"],"RV39":[2,"WK"],"RV40":[3,"WK"],"RV41":[1,""],"RV42":[1,"RG"],"RV43":[2,"RG"],"RV44":[2,"RG"],"RV45":[4,"RG"],"RV46":[1,""],"RV47":[1,"UK"],"RV48":[2,"UK"],"RV49":[2,"UK"],"RV50":[3,"UK"],"FG01":[2,"W"],"FG02":[4,"W"],"FG03":[3,"W"],"FG04":[2,"R"],"FG05":[4,"R"],"FG06":[3,"R"],"FG07":[2,"G"],"FG08":[3,"U"],"FG09":[2,"K"],"FG10":[2,"U"],"FG11":[4,"U"],"FG12":[4,"G"],"FG13":[2,"R"],"FG14":[3,"K"],"FG15":[4,"G"],"FG16":[2,""],"FG17":[3,""],"FG18":[1,"G"],"FG19":[1,"W"],"FG20":[4,""],"FG21":[1,"W"],"FG22":[1,"W"],"FG23":[1,"U"],"FG24":[1,"U"],"FG25":[1,"K"],"FG26":[1,"K"],"FG27":[1,"R"],"FG28":[1,"R"],"FG29":[1,"G"],"FG30":[1,"G"],"FG31":[1,"U"],"FG32":[1,"W"],"FG33":[1,"R"],"FG34":[1,"G"],"FG35":[2,"K"],"FG36":[2,"U"],"FG37":[2,"K"],"FG38":[3,"K"],"FG39":[2,"W"],"FG40":[1,""],"FG41":[1,"W"],"FG42":[1,"W"],"FG43":[2,"W"],"FG44":[2,"W"],"FG45":[3,"W"],"FG46":[1,"W"],"FG47":[1,"U"],"FG48":[1,"U"],"FG49":[2,"U"],"FG50":[3,"U"],"FG51":[1,"U"],"FG52":[4,"U"],"FG53":[1,"K"],"FG54":[1,"K"],"FG55":[2,"K"],"FG56":[1,"K"],"FG57":[3,"K"],"FG58":[4,"K"],"FG59":[1,"R"],"FG60":[1,"R"],"FG61":[2,"R"],"FG62":[1,"R"],"FG63":[3,"R"],"FG64":[4,"R"],"FG65":[1,"G"],"FG66":[1,"G"],"FG67":[2,"G"],"FG68":[1,"G"],"FG69":[3,"G"],"FG70":[3,"G"],"FG71":[2,"W"],"FG72":[2,"U"],"FG73":[2,"R"],"FG74":[2,"G"],"FG75":[2,"K"],"FG76":[4,"W"],"FG77":[3,"W"],"FG78":[3,"W"],"FG79":[4,"U"],"FG80":[3,"U"],"FG81":[3,"U"],"FG82":[4,"R"],"FG83":[3,"R"],"FG84":[3,"R"],"FG85":[4,"G"],"FG86":[3,"G"],"FG87":[3,"G"],"FG88":[4,"K"],"FG89":[3,"K"],"FG90":[3,"K"],"SR01":[3,"W"],"SR02":[2,"W"],"SR03":[2,"U"],"SR04":[3,"R"],"SR05":[3,"K"],"SR06":[4,"W"],"SR07":[4,"U"],"SR08":[3,"K"],"SR09":[4,"K"],"SR10":[3,"U"],"SR11":[3,"W"],"SR12":[3,"K"],"SR13":[3,"W"],"SR14":[4,"U"],"SR15":[4,"R"],"SR16":[3,"R"],"SR17":[3,"G"],"SR18":[2,""],"SR19":[4,""],"SR20":[2,"G"],"SR21":[4,"K"],"SR22":[4,"G"],"SR23":[2,"W"],"SR24":[2,"G"],"SR25":[2,"W"],"SR26":[2,"R"],"SR27":[2,"K"],"SR28":[2,"R"],"SR29":[2,"U"],"SR30":[2,"R"],"SR31":[2,"G"],"SR32":[2,"K"],"SR33":[3,"U"],"SR34":[4,"G"],"SR35":[2,"R"],"SR36":[2,"W"],"SR37":[2,"G"],"SR38":[2,"UR"],"SR39":[1,"W"],"SR40":[1,"W"],"SR41":[1,"W"],"SR42":[1,"U"],"SR43":[1,"U"],"SR44":[1,"U"],"SR45":[1,"K"],"SR46":[1,"K"],"SR47":[1,"K"],"SR48":[1,"K"],"SR49":[1,"R"],"SR50":[1,"R"],"SR51":[1,"R"],"SR52":[1,"G"],"SR53":[1,"G"],"SR54":[1,"G"],"SR55":[1,"G"],"SR56":[1,"W"],"SR57":[1,"W"],"SR58":[1,"W"],"SR59":[1,""],"SR60":[1,"U"],"SR61":[1,"U"],"SR62":[1,"K"],"SR63":[1,"K"],"SR64":[1,"K"],"SR65":[1,"R"],"SR66":[1,"R"],"SR67":[1,""],"SR68":[1,"G"],"SR69":[1,"G"],"SR70":[1,"G"],"SR71":[2,"W"],"SR72":[2,"W"],"SR73":[3,"U"],"SR74":[2,"U"],"SR75":[3,"K"],"SR76":[2,"K"],"SR77":[2,"K"],"SR78":[2,"R"],"SR79":[2,"R"],"SR80":[2,"G"],"ZZ01":[3,"W"],"ZZ02":[3,"K"],"ZZ03":[3,"G"],"ZZ04":[3,"G"],"ZZ05":[4,"U"],"ZZ06":[3,"U"],"ZZ07":[2,"W"],"ZZ08":[2,"G"],"ZZ09":[3,"R"],"ZZ10":[2,"W"],"ZZ11":[2,"W"],"ZZ12":[2,"R"],"ZZ13":[4,"U"],"ZZ14":[3,"W"],"ZZ15":[4,"W"],"ZZ16":[2,"U"],"ZZ17":[4,"K"],"ZZ18":[3,"W"],"ZZ19":[3,"G"],"ZZ20":[3,"W"],"ZZ21":[4,"G"],"ZZ22":[4,"R"],"ZZ23":[2,"G"],"ZZ24":[2,"R"],"ZZ25":[2,"R"],"ZZ26":[4,"R"],"ZZ27":[2,"K"],"ZZ28":[3,"R"],"ZZ29":[1,"W"],"ZZ30":[1,"W"],"ZZ31":[1,"U"],"ZZ32":[1,"U"],"ZZ33":[1,"K"],"ZZ34":[1,"K"],"ZZ35":[1,"K"],"ZZ36":[1,"K"],"ZZ37":[1,"R"],"ZZ38":[1,"R"],"ZZ39":[1,"R"],"ZZ40":[1,"G"],"ZZ41":[1,"G"],"ZZ42":[1,"G"],"ZZ43":[1,"U"],"ZZ44":[1,"W"],"ZZ45":[2,""],"ZZ46":[1,""],"ZZ47":[1,""],"ZZ48":[2,""],"ZZ49":[2,""],"ZZ50":[2,""],"ZZ51":[2,""],"ZZ52":[2,""],"ZZ53":[1,""],"ZZ54":[1,"W"],"ZZ55":[1,"R"],"ZZ56":[1,"G"],"ZZ57":[1,"W"],"ZZ58":[1,"K"],"ZZ59":[2,"R"],"ZZ60":[1,"K"],"ZZ61":[2,"K"],"ZZ62":[1,""],"ZZ63":[2,"G"],"ZZ64":[1,"R"],"ZZ65":[1,"W"],"ZZ66":[1,"W"],"ZZ67":[1,"G"],"ZZ68":[2,"G"],"ZZ69":[1,"U"],"ZZ70":[1,"U"],"ZZ71":[2,"W"],"ZZ72":[2,"W"],"ZZ73":[3,"U"],"ZZ74":[2,"U"],"ZZ75":[3,"K"],"ZZ76":[3,"K"],"ZZ77":[2,"R"],"ZZ78":[2,"R"],"ZZ79":[2,"G"],"ZZ80":[3,"G"],"ZZ81":[3,"U"],"FG91":[4,"W"],"FG92":[3,"W"],"FG93":[3,"W"],"FG94":[2,"W"],"FG95":[2,"W"],"FG96":[2,"W"],"FG97":[2,"W"],"FG98":[2,"W"],"FG99":[1,"W"],"FG100":[1,"W"],"FG101":[1,"W"],"FG102":[1,"W"],"FG103":[1,"W"],"FG104":[1,"W"],"FG105":[4,"U"],"FG106":[3,"U"],"FG107":[3,"U"],"FG108":[2,"U"],"FG109":[2,"U"],"FG110":[4,"U"],"FG111":[2,"U"],"FG112":[2,"U"],"FG113":[1,"U"],"FG114":[1,"U"],"FG115":[1,"U"],"FG116":[1,"U"],"FG117":[1,"U"],"FG118":[1,"U"],"FG119":[4,"K"],"FG120":[3,"K"],"FG121":[4,"K"],"FG122":[3,"K"],"FG123":[2,"K"],"FG124":[2,"K"],"FG125":[2,"K"],"FG126":[2,"K"],"FG127":[2,"K"],"FG128":[1,"K"],"FG129":[1,"K"],"FG130":[1,"K"],"FG131":[1,"K"],"FG132":[1,"K"],"FG133":[1,"K"],"FG134":[4,"R"],"FG135":[4,"R"],"FG136":[3,"R"],"FG137":[3,"R"],"FG138":[2,"R"],"FG139":[2,"R"],"FG140":[2,"R"],"FG141":[2,"R"],"FG142":[2,"R"],"FG143":[1,"R"],"FG144":[1,"R"],"FG145":[1,"R"],"FG146":[1,"R"],"FG147":[1,"R"],"FG148":[1,"R"],"FG149":[4,"G"],"FG150":[3,"G"],"FG151":[3,"G"],"FG152":[2,"G"],"FG153":[2,"G"],"FG154":[2,"G"],"FG155":[2,"G"],"FG156":[2,"G"],"FG157":[1,"G"],"FG158":[1,"G"],"FG159":[1,"G"],"FG160":[1,"G"],"FG161":[1,"G"],"FG162":[1,"G"],"FG163":[4,"WU"],"FG164":[4,"UK"],"FG165":[4,"RG"],"FG166":[3,""],"FG167":[3,""],"FG168":[2,""],"FG169":[1,""],"FG170":[1,""],"FG171":[4,"W"],"FG172":[3,"W"],"FG173":[3,"W"],"FG174":[4,"U"],"FG175":[3,"U"],"FG176":[3,"U"],"FG177":[4,"K"],"FG178":[3,"K"],"FG179":[3,"K"],"FG180":[4,"R"],"FG181":[3,"R"],"FG182":[3,"R"],"FG183":[4,"G"],"FG184":[3,"G"],"FG185":[3,"G"],"SR81":[4,"W"],"SR82":[4,"K"],"SR83":[4,"U"],"SR84":[4,"U"],"SR85":[4,"R"],"SR86":[4,"R"],"SR87":[4,"G"],"SR88":[4,"R"],"SR89":[3,"U"],"SR90":[3,"U"],"SR91":[3,"G"],"SR92":[3,"K"],"SR93":[3,"W"],"SR94":[3,"W"],"SR95":[3,"R"],"SR96":[3,"R"],"SR97":[3,"R"],"SR98":[3,"K"],"SR99":[3,"G"],"SR100":[2,"U"],"SR101":[2,"W"],"SR102":[2,"W"],"SR103":[2,"W"],"SR104":[2,"U"],"SR105":[2,"K"],"SR106":[2,"K"],"SR107":[2,"K"],"SR108":[2,"U"],"SR109":[2,"R"],"SR110":[2,"G"],"SR111":[2,"G"],"SR112":[2,"G"],"SR113":[4,""],"SR114":[2,"W"],"SR115":[2,"U"],"SR116":[2,"G"],"SR117":[2,"KR"],"SR118":[2,"K"],"SR119":[1,"W"],"SR120":[1,"W"],"SR121":[1,"W"],"SR122":[1,"W"],"SR123":[1,"U"],"SR124":[1,"U"],"SR125":[1,"U"],"SR126":[1,"K"],"SR127":[1,"K"],"SR128":[1,"K"],"SR129":[1,"R"],"SR130":[1,"R"],"SR131":[1,"R"],"SR132":[1,"R"],"SR133":[1,"G"],"SR134":[1,"G"],"SR135":[1,"G"],"SR136":[1,"W"],"SR137":[1,"W"],"SR138":[1,"U"],"SR139":[1,"U"],"SR140":[1,"K"],"SR141":[1,"K"],"SR142":[1,"K"],"SR143":[1,"R"],"SR144":[1,"R"],"SR145":[1,"G"],"SR146":[1,"G"],"SR147":[1,"G"],"SR148":[1,""],"SR149":[1,""],"SR150":[1,""],"SR151":[2,"W"],"SR152":[2,"W"],"SR153":[2,"U"],"SR154":[3,"U"],"SR155":[3,"K"],"SR156":[2,"K"],"SR157":[2,"R"],"SR158":[2,"R"],"SR159":[2,"G"],"SR160":[2,"G"],"SR161":[2,"U"],"ZZ82":[4,"W"],"ZZ83":[3,"W"],"ZZ84":[3,"W"],"ZZ85":[2,"W"],"ZZ86":[4,"U"],"ZZ87":[3,"U"],"ZZ88":[3,"U"],"ZZ89":[2,"U"],"ZZ90":[4,"K"],"ZZ91":[4,"K"],"ZZ92":[3,"K"],"ZZ93":[2,"K"],"ZZ94":[2,"K"],"ZZ95":[4,"R"],"ZZ96":[4,"R"],"ZZ97":[2,"R"],"ZZ98":[3,"R"],"ZZ99":[4,"G"],"ZZ100":[4,"G"],"ZZ101":[4,"U"],"ZZ102":[4,"WK"],"ZZ103":[2,"G"],"ZZ104":[2,"G"],"ZZ105":[2,"G"],"ZZ106":[2,"G"],"ZZ107":[4,""],"ZZ108":[1,"W"],"ZZ109":[1,"W"],"ZZ110":[1,"W"],"ZZ111":[1,"U"],"ZZ112":[1,"U"],"ZZ113":[1,"U"],"ZZ114":[1,"U"],"ZZ115":[1,"K"],"ZZ116":[1,"K"],"ZZ117":[1,"K"],"ZZ118":[1,"R"],"ZZ119":[1,"R"],"ZZ120":[1,"R"],"ZZ121":[1,"R"],"ZZ122":[1,"G"],"ZZ123":[1,"G"],"ZZ124":[2,""],"ZZ125":[2,""],"ZZ126":[2,""],"ZZ127":[2,""],"ZZ128":[1,""],"ZZ129":[1,""],"ZZ130":[2,""],"ZZ131":[2,""],"ZZ132":[1,""],"ZZ133":[1,"W"],"ZZ134":[1,"W"],"ZZ135":[2,"W"],"ZZ136":[1,"W"],"ZZ137":[2,"W"],"ZZ138":[1,"U"],"ZZ139":[1,"U"],"ZZ140":[2,"U"],"ZZ141":[1,"K"],"ZZ142":[1,"K"],"ZZ143":[1,"K"],"ZZ144":[2,"K"],"ZZ145":[1,"R"],"ZZ146":[1,"R"],"ZZ147":[1,"R"],"ZZ148":[2,"R"],"ZZ149":[1,"G"],"ZZ150":[1,"G"],"ZZ151":[2,"W"],"ZZ152":[3,"W"],"ZZ153":[3,"U"],"ZZ154":[2,"U"],"ZZ155":[2,"U"],"ZZ156":[3,"K"],"ZZ157":[2,"K"],"ZZ158":[3,"R"],"ZZ159":[2,"R"],"ZZ160":[2,"G"],"ZZ161":[3,"G"],"ZZ162":[4,""],"MY01":[4,"UR"],"MY02":[4,"KG"],"MY03":[4,"GW"],"MY04":[4,"UK"],"MY05":[4,"G"],"MY06":[3,"K"],"MY07":[2,"G"],"MY08":[2,"K"],"MY09":[3,"K"],"MY10":[2,"K"],"MY11":[1,"K"],"MY12":[2,"K"],"MY13":[3,"G"],"MY14":[1,"K"],"MY15":[1,"K"],"MY16":[1,"U"],"MY17":[2,"K"],"MY18":[2,"U"],"MY19":[1,"R"],"MY20":[1,"U"],"MY21":[2,"K"],"MY22":[2,"W"],"MY23":[1,"R"],"MY24":[2,"W"],"MY25":[3,"W"],"MY26":[2,"W"],"MY27":[1,"W"],"MY28":[1,"W"],"MY29":[1,"G"],"MY30":[1,"U"],"MY31":[1,"R"],"MY32":[1,"G"],"MY33":[2,"G"],"MY34":[1,"G"],"MY35":[2,"R"],"MY36":[3,"UR"],"MY37":[2,"W"],"MY38":[3,"U"],"MY39":[3,"U"],"MY40":[1,"W"],"MY41":[1,"U"],"MY42":[2,"U"],"MY43":[2,"K"],"MY44":[1,"R"],"MY45":[2,"R"],"MY46":[2,"R"],"MY47":[2,"W"],"MY48":[1,"G"],"MY49":[2,"G"],"MY50":[2,"U"],"MY51":[3,""],"MY52":[3,"KG"],"MY53":[2,""],"MY54":[3,"R"],"MY55":[2,"U"],"CM01":[1,"W"],"CM02":[1,"W"],"CM03":[2,"W"],"CM04":[2,"K"],"CM05":[1,"G"],"CM06":[1,"G"],"CM07":[1,"W"],"CM08":[3,"WKG"],"CM09":[1,"R"],"CM10":[2,"U"],"CM11":[1,"U"],"CM12":[2,"U"],"CM13":[1,"W"],"CM14":[1,"U"],"CM15":[1,"R"],"CM16":[3,"URW"],"CM17":[1,"G"],"CM18":[1,"K"],"CM19":[2,"K"],"CM20":[2,"KGU"],"CM21":[3,"K"],"CM22":[1,"KG"],"CM23":[1,"K"],"CM24":[1,"U"],"CM25":[1,"W"],"CM26":[2,"R"],"CM27":[1,"R"],"CM28":[1,"R"],"CM29":[1,"RWK"],"CM30":[2,"K"],"CM31":[1,"K"],"CM32":[3,"RWK"],"CM33":[1,"G"],"CM34":[1,"U"],"CM35":[1,"R"],"CM36":[1,"G"],"CM37":[2,"G"],"CM38":[1,"G"],"CM39":[2,"R"],"CM40":[3,"GUR"],"CM41":[3,"R"],"CM42":[1,"R"],"CM43":[1,"R"],"CM44":[1,"R"],"CM45":[1,"R"],"CM46":[1,"G"],"CM47":[2,"R"],"CM48":[2,"G"],"CM49":[1,"W"],"CM50":[1,"W"],"CM51":[2,"W"],"CM52":[1,"W"],"CM53":[1,"G"],"CM54":[1,"G"],"CM55":[2,"W"],"CM56":[3,"WG"],"CM57":[1,"R"],"CM58":[2,"R"],"CM59":[1,"R"],"CM60":[1,"K"],"CM61":[1,"R"],"CM62":[1,"K"],"CM63":[2,"K"],"CM64":[3,"KR"],"CM65":[1,"U"],"CM66":[1,"U"],"CM67":[1,"W"],"CM68":[1,"U"],"CM69":[2,"U"],"CM70":[1,"W"],"CM71":[2,"U"],"CM72":[3,"W"],"CM73":[1,"U"],"CM74":[1,"K"],"CM75":[1,"K"],"CM76":[1,"K"],"CM77":[2,"K"],"CM78":[1,"K"],"CM79":[2,"U"],"CM80":[3,"K"],"B01":[0,"W"],"B02":[0,"U"],"B03":[0,"G"],"B04":[0,"R"],"B05":[0,""],"B06":[0,"K"],"MS01":[3,""]};
var SERVER_VER = 'e7d4d476f80a';   // サーバーの しくみの 版（tools/gas_Code.gs の ハッシュ）。oripa.html と あって いないと 最新に できない
var ORIPA_BUILT = 1796304637181; // oripa.html を つくった 時刻（build_gas.mjs）
var NAME_A = 20, NAME_B = 20; // なまえの 定型語の 数（js/ui/online.js の NAME_A・NAME_B）
var DECK_SIZE = 20, CAPACITY = 30, CAP_MAX = 40; // デッキの きまり（リアルタイムたいせん）
var POINTS = { w: 2, d: 1, l: -1 };  // リアルタイムたいせんの けっかの しゅるい（かち・ひきわけ・まけ）
var JST = 9 * 3600 * 1000;
var SAVE_CELL = 45000;              // ひきつぎ：1マスに 入れる 文字数（1マスの 上限は 5万字）
var SAVE_MAX = 40 * SAVE_CELL;      // ひきつぎの 大きさの 上限（約 1.8MB）

// ───── スプレッドシート ─────
// [シートの なまえ, 見出し]。どの シートも 書式は「書式なしテキスト」（ID や 日時が 勝手に 数や 日付に ならないように）
// まえの 版（本編 いっしょ）で できた ほかの シート（ゴースト・ランキング など）は つかわない（けさない。そのまま のこる）
var SHEETS = {
  conf: ['せってい', ['こうもく', 'あたい', 'せつめい']],
  admin: ['かんりしゃ', ['メールアドレス', 'メモ']],
  save: ['ひきつぎ', ['ひと', '日時', 'おおきさ', 'データ']],
  rw: ['ごほうび', ['コード', '発行した 日時', 'しゅるい', 'かず', 'つかえる まで', '発行した 先生（読めない 番号）']], // 第40弾：先生が 発行した ごほうびの コード
  rwGot: ['ごほうびの うけとり', ['コード', '発行した 日時', 'ひと（読めない 番号）', 'うけとった 日時']], // 第40弾：だれが どの コードを うけとったか（1人 1回）
  game: ['ゲーム本体', ['index', 'cards', 'oripa']] // GitHub から とった さんすうオリパ（3れつめ。45000字ずつ 下へ）。1・2れつめは まえの 版の なごり（つかわない）。さわらない
};
// せってい シートの こうもく：[キー, はじめの あたい, せつめい]
var CONF = [
  ['読みこみ元', 'main', '「ゲームを 最新に する」で さんすうオリパを とる GitHub の ブランチ（ふつうは main）']
];

// データを おく スプレッドシート。スクリプト プロパティ SHEET_ID が あれば その シート（学校の アカウントの ドライブに おく とき）、
// なければ スクリプトが ついて いる シート
var BOOK_ = null;
function book_() {
  if (BOOK_) return BOOK_;
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  var ss = id ? SpreadsheetApp.openById(String(id).trim()) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('スプレッドシートが ない');
  return (BOOK_ = ss);
}
var SH_ = {};
function sh_(k) {
  if (SH_[k]) return SH_[k];
  var d = SHEETS[k], ss = book_(), s = ss.getSheetByName(d[0]);
  if (!s) {
    s = ss.insertSheet(d[0]);
    var w = k === 'save' ? 4 + SAVE_MAX / SAVE_CELL : d[1].length;
    if (s.getMaxColumns() < w) s.insertColumnsAfter(s.getMaxColumns(), w - s.getMaxColumns());
    s.getRange(1, 1, s.getMaxRows(), w).setNumberFormat('@');
    s.getRange(1, 1, 1, d[1].length).setValues([d[1]]).setFontWeight('bold');
    s.setFrozenRows(1);
    if (k === 'conf') s.getRange(2, 1, CONF.length, 3).setValues(CONF);
    if (k === 'game') { if (s.getMaxRows() < 150) s.insertRowsAfter(s.getMaxRows(), 150 - s.getMaxRows()); s.getRange(1, 1, s.getMaxRows(), 3).setNumberFormat('@'); try { s.hideSheet(); } catch (err) { /* みえても よい */ } }
  }
  SH_[k] = s;
  return s;
}
// データの 行（見出しの 下）。[ [セル…] … ]
function rows_(k) {
  var s = sh_(k), n = s.getLastRow(), w = Math.max(s.getLastColumn(), SHEETS[k][1].length);
  return n < 2 ? [] : s.getRange(2, 1, n - 1, w).getValues();
}
function put_(k, i, row) { var r = sh_(k).getRange(i + 2, 1, 1, row.length); r.setNumberFormat('@'); r.setValues([row.map(str_)]); } // i：データの 何行目（0から）
function add_(k, row) {
  var s = sh_(k), n = Math.max(s.getLastRow(), 1);
  if (n + 1 > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 500); // シートの 行が たりなく なったら ふやす（書式は put_ で つける）
  put_(k, n - 1, row);
}
function str_(v) { return v === null || v === undefined ? '' : String(v); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
// 日時は「2026/10/27 15:00:00」（日本時間）で 書く
function time_(ms) { return Utilities.formatDate(new Date(ms), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss'); }
function ms_(v) {
  if (v instanceof Date) return v.getTime();
  var m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})(?:\D+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v || ''));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - JST : 0;
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// せってい（5分 おぼえておく。先生が かえたら すぐ わすれる）
function conf_() {
  var c = CacheService.getScriptCache(), v = c.get('conf');
  if (v) return JSON.parse(v);
  var o = {};
  CONF.forEach(function (r) { o[r[0]] = r[1]; });
  rows_('conf').forEach(function (r) { if (r[0]) o[String(r[0])] = str_(r[1]); });
  c.put('conf', JSON.stringify(o), 300);
  return o;
}

// ───── ひと（学校アカウント）─────
// メールアドレスは シートに 書かない。ひきつぎ・あいことばの 記録には 読めない 番号（ハッシュ）を つかう
function email_() { try { return String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (err) { return ''; } }
function owner_() { try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (err) { return ''; } }
function who_() {
  var e = email_();
  if (!e) return '';
  var p = PropertiesService.getScriptProperties(), salt = p.getProperty('SALT');
  if (!salt) { salt = Utilities.getUuid(); p.setProperty('SALT', salt); }
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + e).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 24);
}
// 先生（かんりしゃ）：この スクリプトを デプロイした 人と、かんりしゃ シートに 書いた 人
function isAdmin_() {
  var e = email_();
  if (!e) return false;
  if (e === owner_()) return true;
  return rows_('admin').some(function (r) { return String(r[0]).trim().toLowerCase() === e; });
}
function needAdmin_() { if (!isAdmin_()) throw new Error('先生だけが つかえる'); }

// ───── はじめに よぶ：先生か どうか ─────
// → { admin, login }（オリパは admin だけ つかう。js/ui/oripa-gas.js）
function mtgConfig() { return { admin: isAdmin_(), login: !!who_() }; }

// ───── デッキ・なまえの チェック（リアルタイムたいせん）─────
function idOk_(id) { return /^[1-6]-[0-9a-f]{8}$/.test(String(id || '')); }
// デッキが ルールどおりか（20まい・30点まで・2色まで。旗が あれば その 3色まで。きほんカードは 0点）
function checkDeck_(d) {
  if (!Array.isArray(d) || d.length !== DECK_SIZE) throw new Error('デッキは 20まい');
  var pts = 0, colors = {}, count = {}, banner = null;
  for (var i = 0; i < d.length; i++) {
    var c = cards_()[d[i]];
    if (!c) throw new Error('しらない カード');
    pts += c[0];
    if (c[2]) banner = c[2];
    for (var k = 0; k < c[1].length; k++) colors[c[1].charAt(k)] = 1;
    count[d[i]] = (count[d[i]] || 0) + 1;
    if (c[0] > 0 && count[d[i]] > 8) throw new Error('おなじ カードが おおすぎる');
  }
  if (pts > CAP_MAX) throw new Error('点数が おおすぎる'); // ゴーストの デッキ（とうの 上の 階ほど 点が ふえる）
  var cs = Object.keys(colors);
  if (cs.length > 2 && !(banner && cs.length <= 3 && cs.every(function (k) { return banner.indexOf(k) >= 0; }))) throw new Error('色が おおすぎる');
  return d.map(String);
}
function checkName_(n) {
  if (!Array.isArray(n) || n.length !== 2) return [0, 0];
  var a = Math.floor(Number(n[0])), b = Math.floor(Number(n[1]));
  return [a >= 0 && a < NAME_A ? a : 0, b >= 0 && b < NAME_B ? b : 0];
}
function findRow_(k, id) { var list = rows_(k); for (var i = 0; i < list.length; i++) if (String(list[i][0]) === id) return { i: i, r: list[i] }; return null; }

// ───── リアルタイムたいせん（js/ui/rt.js・docs/REALTIME_PVP.md）─────
// あいことば（4けたの すうじ）の へやで、ふたりが その場で かわりばんこに たたかう。WebSocket は ないので、画面が 2〜3秒ごとに mtgRtSync を よぶ
// へやは キャッシュ（CacheService）だけに おく（シートには 書かない。はやい・じどうで きえる）。シートには 書かない
//   rt:<あいことば>            … へや { c, st: 'wait'|'play'|'over', at, h: せき, g: せき, seed, first, t0, claim, res, pts }。せき ＝ { k: ひみつの 番号, d: デッキ, n: なまえ, i: デッキID }
//   rt:<あいことば>:<h|g>:n    … その 人が おくった そうさの 数
//   rt:<あいことば>:<h|g>:o<k> … そうさ（RT_CHUNK こずつ）。書くのは 本人だけ なので ロックは いらない
//   rt:<あいことば>:<h|g>:s    … さいごに mtgRtSync を よんだ 時刻（あいてが いるかを 見る）
var RT_WAIT = 10 * 60 * 1000; // まちあい：だれも こないまま 10分 たったら へやを けす
var RT_LIFE = 2 * 3600;       // たいせん中の へやを おぼえて おく 秒（おわったら そうさは すぐ けす。キャッシュは ぜんぶで 1000こ まで）
var RT_KEEP = 15 * 60;        // おわった へやを のこす 秒（けっかを 読む ため）
var RT_AWAY = 45 * 1000;      // あいてが これだけ しずかなら「いなく なった」と いえる
var RT_CLAIM = 30 * 1000;     // かたほう だけが けっかを おくって きた とき、これだけ まって きめる
var RT_CHUNK = 40, RT_OPS_MAX = 4000, RT_OP_LEN = 1500, RT_SEND_MAX = 40;
function rtCode_(c) { c = String(c == null ? '' : c); return /^\d{4}$/.test(c) ? c : ''; }
function rtGet_(c) { var v = CacheService.getScriptCache().get('rt:' + c); return v ? JSON.parse(v) : null; }
function rtPut_(m) { CacheService.getScriptCache().put('rt:' + m.c, JSON.stringify(m), m.st === 'wait' ? RT_WAIT / 1000 + 30 : m.st === 'over' ? RT_KEEP : RT_LIFE); }
function rtDrop_(c) { CacheService.getScriptCache().remove('rt:' + c); }
// せき：デッキは ゴーストと おなじ きまりで しらべる（しらない カード・21まい・点や 色の こえすぎは うけとらない）
function rtSeat_(q) { return { k: Utilities.getUuid().replace(/-/g, ''), d: checkDeck_(q && q.d), n: checkName_(q && q.n), i: idOk_(q && q.i) ? String(q.i) : '' }; }
function rtSide_(m, k) { k = String(k || ''); if (k && m.h && m.h.k === k) return 'h'; if (k && m.g && m.g.k === k) return 'g'; throw new Error('この へやには 入って いない'); }
function rtOther_(side) { return side === 'h' ? 'g' : 'h'; }
// 画面に かえす もの（あいての ひみつの 番号は 出さない）
function rtOut_(m, side) {
  var o = { st: m.st, c: m.c, side: side };
  if (m.st === 'wait') { o.left = Math.max(0, m.at + RT_WAIT - Date.now()); return o; }
  var foe = m[rtOther_(side)];
  o.seed = m.seed; o.first = m.first; o.foe = { d: foe.d, n: foe.n };
  if (m.res) { o.res = m.res; o.pts = m.pts && side in m.pts ? m.pts[side] : null; }
  return o;
}
// へやを つくる：{ d: [カードID×20], n: [なまえ, なまえ], i: デッキID（なくても よい） } → { c: あいことば, k: ひみつの 番号 }
function mtgRtCreate(q) {
  var seat = rtSeat_(q);
  return withLock_(function () {
    for (var t = 0; t < 40; t++) {
      var c = ('000' + Math.floor(Math.random() * 10000)).slice(-4);
      if (rtGet_(c)) continue;
      rtPut_({ c: c, st: 'wait', at: Date.now(), h: seat, g: null });
      return { c: c, k: seat.k };
    }
    throw new Error('いまは へやが いっぱい。すこし まってね');
  });
}
// あいことばで 入る：{ c, d, n, i } → { k, st: 'play', side: 'g', seed, first: 'h'|'g', foe: { d, n } }。先手は サーバーが きめる
function mtgRtJoin(q) {
  var c = rtCode_(q && q.c);
  if (!c) throw new Error('あいことばは 4けたの すうじ');
  var seat = rtSeat_(q);
  return withLock_(function () {
    var m = rtGet_(c), now = Date.now();
    if (m && m.st === 'wait' && now - m.at > RT_WAIT) { rtDrop_(c); m = null; }
    if (!m) throw new Error('その あいことばの へやは ない（10分 たつと きえる）');
    if (m.st !== 'wait') throw new Error('その へやは もう はじまって いる');
    m.g = seat; m.st = 'play'; m.t0 = now;
    m.seed = Math.floor(Math.random() * 1e9);
    m.first = Math.random() < 0.5 ? 'h' : 'g';
    rtPut_(m);
    CacheService.getScriptCache().put('rt:' + c + ':g:s', String(now), RT_LIFE);
    var o = rtOut_(m, 'g'); o.k = seat.k;
    return o;
  });
}
// そうさ 1つ：{ n: 通し番号, e: [なにを したか], a: [えらんだ こたえ], h: たしかめの 数 }。なかみは 見ない（大きさだけ しらべる）
function rtOp_(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.e) || !Array.isArray(x.a)) return null;
  var o = { n: Math.floor(Number(x.n)), e: x.e, a: x.a, h: String(x.h || '').slice(0, 16) };
  return o.n >= 0 && JSON.stringify(o).length <= RT_OP_LEN ? o : null;
}
// かたほう だけが けっかを おくって きて、あいてが RT_CLAIM たっても おくって こない：その けっかで きめる（ロックの 中で よぶ）
function rtLate_(m, now) {
  if (m.st !== 'play' || !m.claim) return false;
  var ks = Object.keys(m.claim);
  if (ks.length !== 1 || now - m.claim[ks[0]].at < RT_CLAIM) return false;
  var r = m.claim[ks[0]].r;
  rtFinish_(m, { w: r === 'd' ? 'd' : r === 'w' ? ks[0] : rtOther_(ks[0]), why: 'play' });
  return true;
}
// けっかを きめる（ロックの 中で よぶ）。res ＝ { w: 'h'|'g'（かった がわ）|'d'（ひきわけ）|'x'（しょうぶなし）, why }
function rtFinish_(m, res) {
  m.st = 'over'; m.res = res; m.pts = {};
  // 本編の「デッキの点」（ぼうけんの デッキ）は オリパ専用の この プロジェクトには ない：点は つけない
  rtPut_(m);
  // そうさの きろくは もう いらない（キャッシュの 数を あけて おく）
  var cache = CacheService.getScriptCache(), keys = [];
  ['h', 'g'].forEach(function (side) {
    var base = 'rt:' + m.c + ':' + side + ':', n = num_(cache.get(base + 'n'));
    keys.push(base + 'n', base + 's');
    for (var k = 0; k <= Math.floor(n / RT_CHUNK); k++) keys.push(base + 'o' + k);
  });
  cache.removeAll(keys);
}
// 2〜3秒ごとに よぶ：じぶんの そうさを おくり、あいての そうさ（from 番め から）を もらう
// { c, k, ops: [そうさ…], from } → まちあい { st: 'wait', left } ／ たいせん { st, side, seed, first, foe, ops, n: うけとった じぶんの そうさの 数, away: あいてが しずかな ミリ秒 } ／ なくなった { st: 'gone' }
function mtgRtSync(q) {
  var c = rtCode_(q && q.c), m = c && rtGet_(c), now = Date.now();
  if (!m) return { st: 'gone' };
  var side = rtSide_(m, q.k);
  if (m.st === 'wait') {
    if (now - m.at > RT_WAIT) { rtDrop_(c); return { st: 'gone' }; }
    return rtOut_(m, side);
  }
  if (m.st === 'over') { var done = rtOut_(m, side); done.ops = []; return done; }
  var cache = CacheService.getScriptCache(), other = rtOther_(side), base = 'rt:' + c + ':';
  var got = cache.getAll([base + side + ':n', base + other + ':n', base + other + ':s']);
  var myN = num_(got[base + side + ':n']), foeN = num_(got[base + other + ':n']);
  // じぶんの そうさ：通し番号が つぎの 番号の ものだけ たす（おくりなおしが かさなっても 2回 入らない）
  var mine = Array.isArray(q.ops) ? q.ops.slice(0, RT_SEND_MAX).map(rtOp_) : [];
  if (mine.length && mine.every(function (x) { return x; })) {
    var put = {}, chunks = {};
    for (var i = 0; i < mine.length && myN < RT_OPS_MAX; i++) {
      if (mine[i].n !== myN) continue;
      var ck = base + side + ':o' + Math.floor(myN / RT_CHUNK);
      if (!(ck in chunks)) { var cur = myN % RT_CHUNK ? cache.get(ck) : '[]'; if (!cur) return { st: 'gone' }; chunks[ck] = JSON.parse(cur); }
      chunks[ck].push(mine[i]); myN++;
    }
    Object.keys(chunks).forEach(function (k2) { put[k2] = JSON.stringify(chunks[k2]); });
    put[base + side + ':n'] = String(myN);
    cache.putAll(put, RT_LIFE);
  }
  cache.put(base + side + ':s', String(now), RT_LIFE);
  // あいての そうさ
  var from = Math.max(0, Math.floor(Number(q.from) || 0)), ops = [];
  if (from < foeN) {
    var keys = [];
    for (var k = Math.floor(from / RT_CHUNK); k <= Math.floor((foeN - 1) / RT_CHUNK); k++) keys.push(base + other + ':o' + k);
    var cs = cache.getAll(keys);
    for (var j = 0; j < keys.length; j++) { if (!cs[keys[j]]) return { st: 'gone' }; ops = ops.concat(JSON.parse(cs[keys[j]])); }
    ops = ops.filter(function (x) { return x.n >= from; }).slice(0, RT_SEND_MAX);
  }
  if (m.claim && Object.keys(m.claim).length === 1) withLock_(function () { var cur2 = rtGet_(c); if (cur2 && rtLate_(cur2, Date.now())) m = cur2; });
  var o = rtOut_(m, side);
  o.ops = ops; o.n = myN;
  o.away = now - (num_(got[base + other + ':s']) || m.t0);
  return o;
}
// おわり：{ c, k, why: 'play'（r: 'w'|'l'|'d' じぶんから 見た けっか）|'resign'（こうさん）|'left'（あいてが いなく なった）|'desync'（画面が ずれた）|'cancel'（まつのを やめる） }
// 'play' は ふたりの けっかが そろったら きまる（くいちがったら しょうぶなし）。→ mtgRtSync と おなじ 形（まだ きまらない ときは st: 'play'）
function mtgRtEnd(q) {
  var c = rtCode_(q && q.c), why = String(q && q.why);
  if (!c) return { st: 'gone' };
  return withLock_(function () {
    var m = rtGet_(c), now = Date.now();
    if (!m) return { st: 'gone' };
    var side = rtSide_(m, q.k), other = rtOther_(side);
    if (m.st === 'wait') { rtDrop_(c); return { st: 'gone' }; }
    if (m.st === 'over') return rtOut_(m, side);
    if (why === 'resign') rtFinish_(m, { w: other, why: 'resign' });
    else if (why === 'desync') rtFinish_(m, { w: 'x', why: 'desync' });
    else if (why === 'left') {
      var seen = num_(CacheService.getScriptCache().get('rt:' + c + ':' + other + ':s')) || m.t0;
      if (now - seen < RT_AWAY) throw new Error('あいては まだ いる');
      rtFinish_(m, { w: side, why: 'left' });
    } else if (why === 'play') {
      var r = String(q.r);
      if (!(r in POINTS)) throw new Error('けっかが おかしい');
      m.claim = m.claim || {};
      if (!m.claim[side]) m.claim[side] = { r: r, at: now };
      var a = m.claim[side].r, b = m.claim[other] && m.claim[other].r;
      if (!b) { if (!rtLate_(m, now)) rtPut_(m); }
      else if ((a === 'd' && b === 'd') || (a === 'w' && b === 'l') || (a === 'l' && b === 'w')) rtFinish_(m, { w: a === 'd' ? 'd' : a === 'w' ? side : other, why: 'play' });
      else rtFinish_(m, { w: 'x', why: 'mismatch' });
    } else throw new Error('おわりかたが おかしい');
    return rtOut_(m, side);
  });
}

// ---- QR たいせんの「6けた コード」（2026-12-01 第26弾。docs/SANSU_ORIPA.md 26章）----
// ちかくの 2台を WebRTC で つなぐ ための ゆうびんうけ（ランデブー）。6けたの コードと、つなぐ ための じょうほう（第24弾の 接続コード MTGQR1…）を むすびつける だけ。
// たいせんの そうさは サーバーを とおらない（つながった あとは 2台の あいだ だけ）。キャッシュ（CacheService）だけに おく。シートには 書かない
// コード：すうじ 4つ ＋ もじ 2つ（A〜I）。れい 4827CE（画面では 4827-CE）。つかえるのは 5分。つかい おわったら つかえなく する
var QR_TTL = 5 * 60 * 1000;   // コードが つかえる 時間
var QR_KEEP = 30 * 60;        // きえた コードを「じかんぎれ」と こたえる ため、キャッシュに のこす 秒
var QR_LEN = 1200;            // 接続コードの ながさの 上限（ふつうは 100〜300 もじ）
var QR_ABC = 'ABCDEFGHI';
function qrCode_(c) { c = String(c == null ? '' : c).toUpperCase().replace(/[^0-9A-I]/g, ''); return /^\d{4}[A-I]{2}$/.test(c) ? c : ''; }
function qrParam_(p, head) { p = String(p == null ? '' : p); if (!p || p.length > QR_LEN || p.indexOf(head) !== 0 || /[\s<>"']/.test(p)) throw new Error('つなぐ ための じょうほうが おかしい'); return p; }
function qrGet_(c) { var v = CacheService.getScriptCache().get('qr:' + c); return v ? JSON.parse(v) : null; }
function qrPut_(m) { CacheService.getScriptCache().put('qr:' + m.c, JSON.stringify(m), QR_KEEP); }
function qrLeft_(m) { return Math.max(0, m.at + QR_TTL - Date.now()); }
// ホスト：{ p: よびかけの 接続コード（MTGQR1o…）} → { c: 6けたの コード, k: ひみつの 番号, left: のこりの ミリ秒 }。コードが かさなったら つくりなおす
function mtgQrHost(q) {
  var p = qrParam_(q && q.p, 'MTGQR1o|');
  return withLock_(function () {
    for (var t = 0; t < 60; t++) {
      var c = ('000' + Math.floor(Math.random() * 10000)).slice(-4) + QR_ABC.charAt(Math.floor(Math.random() * 9)) + QR_ABC.charAt(Math.floor(Math.random() * 9));
      var old = qrGet_(c);
      if (old && old.st === 'wait' && qrLeft_(old) > 0) continue; // まだ つかえる コードと かさなった
      var m = { c: c, k: Utilities.getUuid().replace(/-/g, ''), h: p, a: '', st: 'wait', at: Date.now() };
      qrPut_(m);
      return { c: c, k: m.k, left: QR_TTL };
    }
    throw new Error('いまは コードが いっぱい。すこし まってね');
  });
}
// ゲスト：{ c } → { st: 'ok', p: よびかけ } か { st: 'none'（ない）| 'old'（じかんぎれ）| 'used'（もう つかわれた） }
function mtgQrGet(q) {
  var c = qrCode_(q && q.c);
  if (!c) return { st: 'bad' };
  var m = qrGet_(c);
  if (!m) return { st: 'none' };
  if (m.st !== 'wait') return { st: 'used' };
  if (!qrLeft_(m)) return { st: 'old' };
  return { st: 'ok', p: m.h };
}
// ゲスト：{ c, a: へんじの 接続コード（MTGQR1a…）} → { st: 'ok' } か mtgQrGet と おなじ st。さきに きた 1人 だけ
function mtgQrAnswer(q) {
  var c = qrCode_(q && q.c);
  if (!c) return { st: 'bad' };
  var a = qrParam_(q && q.a, 'MTGQR1a|');
  return withLock_(function () {
    var m = qrGet_(c);
    if (!m) return { st: 'none' };
    if (m.st !== 'wait') return { st: 'used' };
    if (!qrLeft_(m)) return { st: 'old' };
    m.a = a; m.st = 'answered'; qrPut_(m);
    return { st: 'ok' };
  });
}
// ホスト：{ c, k } → { st: 'ok', a: へんじ }（うけとったら コードは おしまい）・{ st: 'wait', left }・{ st: 'old' | 'none' }
function mtgQrPoll(q) {
  var c = qrCode_(q && q.c), k = String(q && q.k || '');
  if (!c) return { st: 'none' };
  return withLock_(function () {
    var m = qrGet_(c);
    if (!m || m.k !== k) return { st: 'none' };
    if (m.st === 'answered') { var a = m.a; m.st = 'done'; m.a = ''; m.h = ''; qrPut_(m); return { st: 'ok', a: a }; }
    if (m.st === 'done') return { st: 'none' };
    if (!qrLeft_(m)) return { st: 'old' };
    return { st: 'wait', left: qrLeft_(m) };
  });
}
// ホスト：やめた → コードを つかえなく する
function mtgQrEnd(q) {
  var c = qrCode_(q && q.c), k = String(q && q.k || '');
  if (!c) return { st: 'none' };
  return withLock_(function () {
    var m = qrGet_(c);
    if (m && m.k === k) { m.st = 'done'; m.a = ''; m.h = ''; qrPut_(m); }
    return { st: 'done' };
  });
}

// ───── ひきつぎ（セーブの バックアップ）─────
// 学校アカウントごとに 1つ。シートの 1行：[ひと（読めない 番号）, 日時, おおきさ, データを 45000字ずつ …]
function saveInfo_(me) { var h = findRow_('save', me); return h ? { at: ms_(h.r[1]), size: num_(h.r[2]) } : null; }
function needWho_() { var me = who_(); if (!me) throw new Error('学校の アカウントで ひらいて ください'); return me; }
// あずける：data は セーブの 文字列（JSON）→ { at, size }
function saveCheck_(data) {
  data = String(data || '');
  if (!data || data.length > SAVE_MAX) throw new Error('セーブが 大きすぎる');
  try { JSON.parse(data); } catch (err) { throw new Error('セーブが こわれて いる'); } // こわれた データは うけとらない
  return data;
}
// me の 行に 書く。onlyNew：まだ 行が ない とき だけ 書く（ある ときは 書かずに いまの セーブを かえす）
function saveTo_(me, data, onlyNew) {
  data = saveCheck_(data);
  var row = [me, time_(Date.now()), data.length];
  for (var k = 0; k < data.length; k += SAVE_CELL) row.push(data.slice(k, k + SAVE_CELL));
  return withLock_(function () {
    var h = findRow_('save', me), s = sh_('save');
    if (h && onlyNew) return { imported: false, at: ms_(h.r[1]), data: h.r.slice(3).map(str_).join('') };
    if (h) { s.getRange(h.i + 2, 1, 1, s.getLastColumn()).clearContent(); put_('save', h.i, row); } else add_('save', row);
    var info = saveInfo_(me);
    if (onlyNew) info.imported = true;
    return info;
  });
}
function saveOf_(me) {
  var h = findRow_('save', me);
  if (!h) return null;
  return { at: ms_(h.r[1]), data: h.r.slice(3).map(str_).join('') };
}

// ───── さんすうオリパ（?app=oripa）の セーブ ─────
// 「ひきつぎ」シートの 行を つかう。本編の ひきつぎとは べつの 行（ひと ＝ 読めない 番号 ＋「:oripa」）なので、まざらない
// オリパの 画面は ひらいた とき mtgOripaLoad で もどし、セーブが かわる たびに mtgOripaSave で あずける（js/ui/oripa-gas.js）
function oripaWho_() { return needWho_() + ':oripa'; }
// → { at, data }（まだ なければ null）
function mtgOripaLoad() { return saveOf_(oripaWho_()); }
// あずける：data は オリパの セーブ ぜんぶ（JSON）→ { at, size }
function mtgOripaSave(data) { return saveTo_(oripaWho_(), data, false); }
// はじめて GAS 版を ひらいた とき：端末の セーブを 1回 だけ とりこむ。もう サーバーに セーブが ある ときは 書かない（上書き しない）
// → { imported: true, at, size } か { imported: false, at, data（サーバーの セーブ） }
function mtgOripaImport(data) { return saveTo_(oripaWho_(), data, true); }

// ───── さんすうオリパの 先生画面（2026-12-01 第19弾）：先生だけ。ぜんいんの オリパの セーブから がくしゅうの すすみ だけを ぬきだす ─────
// カード・デッキ など がくしゅう いがいは かえさない。出席番号（ORIPA_NO）は 子どもが 登録した 目じるし（かさなりの チェックは しない）
var ORIPA_MAIN = 'motg-sansu-oripa-v1', ORIPA_NO = 'motg-sansu-oripa:no';
var ORIPA_UNITS = ['add', 'sub', 'chain', 'mix', 'word', 'mul']; // たしざん・ひきざん・3つ いじょうの けいさん（第28弾）・まぜまぜ・ぶんしょうもんだい・かけざん（js/data/learn.js の UNITS）
// セーブ（オリパの キー ぜんぶの JSON）→ { no, units: { add: { dan, ok, clear } … }, kaki: { ok, clear }, pts, gp }
function oripaProgress_(data) {
  var o = JSON.parse(data || '{}'), m = JSON.parse(o[ORIPA_MAIN] || '{}'), l = m.learn || {}, u = l.units || {}, k = l.kaki || {};
  var no = Math.floor(num_(o[ORIPA_NO]));
  var units = {};
  ORIPA_UNITS.forEach(function (id) { var x = u[id] || {}; units[id] = { dan: Math.max(1, Math.floor(num_(x.dan)) || 1), ok: Math.max(0, Math.floor(num_(x.ok))), clear: x.clear ? 1 : 0 }; });
  // あつめた きろく（第30弾）：tot（ぜんぶ）と、さいきん 45日分の days（日づけ → [コイン, GP]）。きょう・こんしゅう・こんげつ は 先生の 端末で けいさん する（日づけは 端末の ローカル）
  //   tot が ない（まだ 新しい ゲームで ひらいて いない）セーブは、いま もって いる 数を ぜんぶ と する（ゲームの ひきつぎと おなじ きまり）
  var pos = function (x) { return Math.max(0, Math.floor(num_(x))); };
  var tt = m.tot && typeof m.tot === 'object' ? m.tot : { c: m.pts, g: m.gp }, days = {}, d0 = new Date(Date.now() - 45 * 864e5);
  var from = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);
  if (m.days && typeof m.days === 'object') Object.keys(m.days).forEach(function (key) { var v = m.days[key]; if (/^\d{4}-\d\d-\d\d$/.test(key) && key >= from && Array.isArray(v)) days[key] = [pos(v[0]), pos(v[1])]; });
  return { no: no >= 1 && no <= 99 ? no : '未登録', units: units, kaki: { ok: Math.max(0, Math.floor(num_(k.ok))), clear: k.clear ? 1 : 0 }, pts: Math.floor(num_(m.pts)), gp: Math.floor(num_(m.gp)), tot: { c: pos(tt.c), g: pos(tt.g) }, days: days };
}
// → { rows: [{ no（数 か「未登録」）, at（さいごに あずけた 時刻 ミリ秒）, units, kaki, pts, gp }]（出席番号の じゅん・未登録は さいご）, at }
function mtgOripaClass() {
  needAdmin_();
  var rows = [];
  rows_('save').forEach(function (r) {
    if (!/:oripa$/.test(String(r[0]))) return;
    var p;
    try { p = oripaProgress_(r.slice(3).map(str_).join('')); } catch (err) { return; } // こわれた セーブは とばす
    p.at = ms_(r[1]);
    rows.push(p);
  });
  rows.sort(function (a, b) { var na = typeof a.no === 'number' ? a.no : 1e9, nb = typeof b.no === 'number' ? b.no : 1e9; return na - nb || b.at - a.at; });
  return { rows: rows, at: Date.now() };
}

// ───── ごほうびの コード（2026-12-03 第40弾。docs/SANSU_ORIPA.md 40章）─────
// 先生が 先生画面で 発行（mtgRewardIssue）→ 6けたの すうじ。子どもは「？？？」に 入れる（mtgRewardClaim）。
// ・しゅるい：coin（コイン）・gp（せいちょうポイント）・cut（パックを まつ 時間を はやく する。かず ＝ 分。0 ＝ ぜんぶ）
// ・つかえるのは 発行から 3じかん（サーバーの 時計で きめる）。1つの コードは 1人（1セーブ）1回。クラス ぜんいんに おなじ コードを 伝えて よい
// ・コードと 中身・発行した 日時は「ごほうび」シート、うけとった 人は「ごほうびの うけとり」シート（読めない 番号）
// ・TCGモードの パスワード（アルファベット）とは かたちで わける（こちらは すうじ 6けた）
var RW_TTL = 3 * 3600 * 1000;
var RW_MAX = { coin: 1000, gp: 30 }, RW_CUT = [30, 60, 0];
var RW_TRY = 10, RW_TRY_SEC = 600; // まちがいが 10分に 10回を こえたら しばらく うけつけない（あてずっぽう よけ）
function rwCode_(c) { c = String(c == null ? '' : c).replace(/[\s\-ー－]/g, '').replace(/[０-９]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xfee0); }); return /^\d{6}$/.test(c) ? c : ''; }
function rwItem_(r) { return { c: str_(r[0]), at: ms_(r[1]), k: str_(r[2]), n: num_(r[3]), until: ms_(r[1]) + RW_TTL }; }
// 発行：q = { k: 'coin'|'gp'|'cut', n } → { c, k, n, at, until }
function mtgRewardIssue(q) {
  needAdmin_();
  var k = String(q && q.k || ''), n = Math.floor(num_(q && q.n));
  if (k === 'coin' || k === 'gp') { if (!(n >= 1 && n <= RW_MAX[k])) throw new Error((k === 'coin' ? 'コイン' : 'せいちょうポイント') + 'は 1〜' + RW_MAX[k] + ' で えらんで ください'); }
  else if (k === 'cut') { if (RW_CUT.indexOf(n) < 0) throw new Error('はやく する 時間は 30分・60分・ぜんぶ から えらんで ください'); }
  else throw new Error('ごほうびの しゅるいが ちがいます');
  var me = who_();
  return withLock_(function () {
    var used = {};
    rows_('rw').forEach(function (r) { used[str_(r[0])] = 1; }); // いちど つかった コードは もう 出さない（まちがえて ふるい コードを 入れても まざらない）
    var c = '';
    for (var t = 0; t < 200 && (!c || used[c]); t++) c = String(100000 + Math.floor(Math.random() * 900000));
    if (used[c]) throw new Error('コードを つくれませんでした。もう いちど おして ください');
    var now = Date.now();
    add_('rw', [c, time_(now), k, n, time_(now + RW_TTL), me]);
    return { c: c, k: k, n: n, at: ms_(time_(now)), until: ms_(time_(now)) + RW_TTL };
  });
}
// うけとる：q = { c, wait（いま パックを まって いるか）} → { st, k, n, id }
//   st：ok（うけとった）・mine（もう うけとって いる。id で 2回 ふえない ように する）・nowait（まって いない ので つかえない。うけとった ことに しない）
//       old（3じかん すぎた）・none（ない）・bad（6けたの すうじ で ない）・many（まちがいが おおい）
function mtgRewardClaim(q) {
  var me = oripaWho_(), c = rwCode_(q && q.c), cache = CacheService.getScriptCache(), tk = 'rwtry:' + me, tries = num_(cache.get(tk));
  if (tries >= RW_TRY) return { st: 'many' };
  var miss = function (st) { cache.put(tk, String(tries + 1), RW_TRY_SEC); return { st: st }; };
  if (!c) return miss('bad');
  return withLock_(function () {
    var list = rows_('rw'), it = null;
    for (var i = list.length - 1; i >= 0; i--) if (str_(list[i][0]) === c) { it = rwItem_(list[i]); break; }
    if (!it) return miss('none');
    var id = it.c + ':' + it.at, now = Date.now();
    var got = rows_('rwGot').some(function (r) { return str_(r[0]) === it.c && ms_(r[1]) === it.at && str_(r[2]) === me; });
    if (now > it.until) return { st: got ? 'used' : 'old' };
    if (got) return { st: 'mine', k: it.k, n: it.n, id: id };
    if (it.k === 'cut' && !(q && q.wait)) return { st: 'nowait', k: it.k, n: it.n };
    add_('rwGot', [it.c, time_(it.at), me, time_(now)]);
    return { st: 'ok', k: it.k, n: it.n, id: id };
  });
}
// 先生画面：さいきん（24じかん）発行した コードと、うけとった 人数 → { rows: [{ c, k, n, at, until, got }]（あたらしい じゅん）, now }
function mtgRewardList() {
  needAdmin_();
  var now = Date.now(), cnt = {};
  rows_('rwGot').forEach(function (r) { var key = str_(r[0]) + ':' + ms_(r[1]); cnt[key] = (cnt[key] || 0) + 1; });
  var rows = rows_('rw').map(rwItem_).filter(function (x) { return x.c && x.at > now - 24 * 3600 * 1000; });
  rows.forEach(function (x) { x.got = cnt[x.c + ':' + x.at] || 0; });
  rows.sort(function (a, b) { return b.at - a.at; });
  return { rows: rows.slice(0, 20), now: now };
}

// ───── さんすうオリパを 最新に する（GitHub → スプレッドシート）─────
// 先生が エディタで mtgAdminUpdate を 実行する（または ウェブアプリから）。Google の サーバーが 公開リポジトリから gas/oripa.html を とって「ゲーム本体」シートの 3れつめに おく
// iPad は GitHub に つながらなくて よい。Code.gs（サーバーの しくみ）が かわった ときは Code.gs の はりかえ と 新バージョンの デプロイが いる
var REPO = 'shimpseguchi-jpg/math-gathering', GAME_DIR = 'gas/';
var CHUNK_CACHE = 30000; // キャッシュ 1つの 大きさ（上限 100KB。日本語も あるので 小さめ）
// とって ある さんすうオリパ（「ゲーム本体」シートの 3れつめ）。clasp で 上げた ほうが 新しければ ''（any：おなじ 版でも）
function oripaMeta_() { var v = PropertiesService.getScriptProperties().getProperty('ORIPA_META'); return v ? JSON.parse(v) : null; }
function oripaGame_(any) {
  var meta = oripaMeta_();
  if (!meta || !(any || meta.built >= ORIPA_BUILT)) return ''; // おなじ 版なら とった ほう（まえの 版で 上げた ふるい oripa ファイルが のこって いても つかわない）
  var c = CacheService.getScriptCache(), keys = [];
  for (var i = 0; i < (meta.parts || 0); i++) keys.push('oripa:' + meta.sha + ':' + i);
  var got = keys.length ? c.getAll(keys) : {};
  if (keys.length && keys.every(function (k) { return k in got; })) return keys.map(function (k) { return got[k]; }).join('');
  var s = sh_('game'), n = s.getLastRow(), html = n < 2 ? '' : s.getRange(2, 3, n - 1, 1).getValues().map(function (r) { return str_(r[0]); }).join(''), put = {};
  for (var k = 0, j = 0; k < html.length; k += CHUNK_CACHE, j++) put['oripa:' + meta.sha + ':' + j] = html.slice(k, k + CHUNK_CACHE);
  try { c.putAll(put, 21600); meta.parts = Object.keys(put).length; PropertiesService.getScriptProperties().setProperty('ORIPA_META', JSON.stringify(meta)); } catch (err) { /* キャッシュ できなくても シートから よめる */ }
  return html;
}
function cards_() { return CARDS; }
function fetch_(url) {
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'User-Agent': 'mathgathering-gas' } });
  if (res.getResponseCode() !== 200) throw new Error('GitHub から とれなかった（' + res.getResponseCode() + '）：' + url);
  return res.getContentText('UTF-8');
}
// → { at, sha, branch, size, built, oripa: { from, built, sha } }
function mtgAdminUpdate() {
  needAdmin_();
  var branch = String(conf_()['読みこみ元'] || 'main').trim();
  var sha = branch;
  try { sha = JSON.parse(fetch_('https://api.github.com/repos/' + REPO + '/commits/' + encodeURIComponent(branch))).sha || branch; } catch (err) { /* API が だめでも ブランチ名で とる */ }
  var oh = fetch_('https://raw.githubusercontent.com/' + REPO + '/' + sha + '/' + GAME_DIR + 'oripa.html');
  var om = /<!--oripa-built:(\d+) server:(\w*)-->/.exec(oh);
  if (!om || oh.indexOf('pack-js') < 0) throw new Error('さんすうオリパの ファイルが おかしい');
  if (om[2] !== SERVER_VER) throw new Error('サーバー（Code.gs）が かわって います。さきに 新しい Code.gs に はりかえて、デプロイを 新バージョンに して ください');
  var at = Date.now();
  withLock_(function () {
    var s = sh_('game'), rows = [], n = Math.ceil(oh.length / SAVE_CELL);
    for (var i = 0; i < n; i++) rows.push(['', '', oh.slice(i * SAVE_CELL, (i + 1) * SAVE_CELL)]);
    if (s.getMaxRows() < n + 1) s.insertRowsAfter(s.getMaxRows(), n + 1 - s.getMaxRows());
    if (s.getMaxColumns() < 3) s.insertColumnsAfter(s.getMaxColumns(), 3 - s.getMaxColumns());
    if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 3).clearContent(); // まえの 版の 本編（1・2れつめ）も けす
    s.getRange(2, 1, n, 3).setNumberFormat('@').setValues(rows);
    var p = PropertiesService.getScriptProperties();
    p.setProperty('ORIPA_META', JSON.stringify({ at: at, sha: String(sha).slice(0, 40), branch: branch, size: oh.length, built: Number(om[1]), parts: 0 }));
    p.deleteProperty('GAME_META'); // まえの 版の 本編の しるし（もう つかわない）
  });
  return gameInfo_();
}
// いま 出して いる オリパの 版 → { from: 'github'|'file', at, sha, branch, built }
function gameInfo_() {
  var om = oripaMeta_();
  if (om && om.built >= ORIPA_BUILT) return { from: 'github', at: om.at, sha: om.sha, branch: om.branch, built: om.built, oripa: { from: 'github', built: om.built, sha: om.sha } };
  return { from: 'file', built: ORIPA_BUILT, branch: String(conf_()['読みこみ元'] || ''), oripa: { from: 'file', built: ORIPA_BUILT } };
}
