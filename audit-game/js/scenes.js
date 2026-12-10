/* 稽核現場圖（SVG）。可點選的檢查點以 data-hot 標示；.bad 為稽核前的現況，.good 為處置後的樣子。 */
(function () {
  "use strict";
  var S = window.SCENES = {};
  function svg(inner, h) { return '<svg viewBox="0 0 800 ' + (h || 460) + '" xmlns="http://www.w3.org/2000/svg" role="img">' + inner + "</svg>"; }
  function hit(x, y, w, h) { return '<rect class="hit" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8"/>'; }
  function hot(id, box, bad, good, always) { return '<g data-hot="' + id + '">' + (always || "") + (bad ? '<g class="bad">' + bad + "</g>" : "") + (good ? '<g class="good">' + good + "</g>" : "") + hit.apply(null, box) + "</g>"; }
  function person(x, y, badge, cls) {
    return '<g><circle class="sv-fill sv-l1" cx="' + x + '" cy="' + y + '" r="7"/><path class="' + (cls || "sv-metal") + ' sv-l1" d="M' + (x - 10) + " " + (y + 28) + "q10 -30 20 0z\"/>" +
      (badge ? '<rect class="sv-green" x="' + (x - 3) + '" y="' + (y + 13) + '" width="6" height="8" rx="1"/>' : "") + "</g>";
  }
  function cam(x, y, pts) { return '<polygon points="' + pts + '" fill="var(--sc-blue)" opacity=".16"/><circle class="sv-blue sv-l1" cx="' + x + '" cy="' + y + '" r="6"/><circle class="sv-dark" cx="' + x + '" cy="' + y + '" r="2.2"/>'; }
  function reader(x, y) { return '<rect class="sv-green sv-l1" x="' + x + '" y="' + y + '" width="8" height="12" rx="2"/>'; }
  function vdoor(x, y1, y2, open, dir) {
    var len = y2 - y1;
    return '<line class="sv-erase" x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + y2 + '"/>' +
      (open ? '<line class="sv-door" x1="' + x + '" y1="' + y1 + '" x2="' + (x + dir * len * 0.82) + '" y2="' + (y1 + len * 0.5) + '"/><path class="sv-l1 sv-none" stroke-dasharray="3 3" d="M' + (x + dir * len * 0.82) + " " + (y1 + len * 0.5) + "Q" + (x + dir * len * 0.6) + " " + y2 + " " + x + " " + y2 + '"/>'
        : '<line class="sv-door" x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + y2 + '"/>');
  }

  /* ---------- 廠區平面圖 ---------- */
  S.site = {
    svg: svg(
      '<rect class="sv-bg" width="800" height="460"/>' +
      '<rect class="sv-dash" x="20" y="20" width="760" height="420" rx="6"/>' +
      '<rect class="sv-bg" x="560" y="434" width="150" height="12"/><line class="sv-l" x1="560" y1="432" x2="560" y2="448"/><line class="sv-l" x1="710" y1="432" x2="710" y2="448"/>' +
      '<text class="sv-ts" x="635" y="455" text-anchor="middle">大門</text>' +
      '<rect class="sv-fill sv-l" x="90" y="60" width="620" height="300"/>' +
      '<path class="sv-l sv-none" d="M390 60V360M520 60V360M90 230H390M520 160H710M520 280H710"/>' +
      '<path class="sv-l1 sv-none" stroke-dasharray="5 4" d="M90 140H200V60"/>' +
      '<text class="sv-t" x="270" y="160" text-anchor="middle">產線（OT 機台）</text><text class="sv-ts" x="166" y="104" text-anchor="middle">卸貨區</text>' +
      '<text class="sv-t" x="240" y="300" text-anchor="middle">辦公區</text><text class="sv-t" x="455" y="320" text-anchor="middle">走道</text>' +
      '<text class="sv-t" x="640" y="112" text-anchor="middle">電腦機房</text><text class="sv-t" x="630" y="225" text-anchor="middle">研發區</text>' +
      '<text class="sv-ts" x="672" y="346" text-anchor="middle">接待大廳</text>' +
      vdoor(390, 280, 320, false) + vdoor(520, 300, 340, false) + vdoor(520, 95, 135, false) +
      '<line class="sv-erase" x1="600" y1="360" x2="640" y2="360"/><line class="sv-door" x1="600" y1="360" x2="640" y2="360"/>' + reader(646, 364) +
      cam(700, 290, "700,290 590,360 650,360") + cam(455, 352, "455,352 400,190 510,190") + cam(100, 220, "100,220 300,70 380,150") +
      person(560, 330, true) + person(300, 265, true) + person(330, 268, true) + person(160, 270, true) + person(600, 195, true) + person(660, 250, true) + person(250, 100, true) +
      hot("gate", [560, 376, 150, 62], "", "", '<rect class="sv-fill sv-l" x="590" y="386" width="84" height="38" rx="4"/><text class="sv-ts" x="632" y="402" text-anchor="middle">警衛室 24H</text><text class="sv-ts" x="632" y="417" text-anchor="middle">訪客換證</text>' + cam(580, 392, "580,392 600,440 700,440")) +
      hot("fence", [24, 24, 168, 26], "", "", '<text class="sv-ts" x="32" y="41">圍牆＋紅外線偵測（全周界）</text>') +
      hot("parking", [44, 372, 372, 64], "", "", '<rect class="sv-wall sv-l1" x="56" y="384" width="206" height="42" rx="4"/><path class="sv-l1" d="M108 384V426M160 384V426M212 384V426"/><text class="sv-ts" x="270" y="409">員工停車場（車牌辨識）</text><rect class="sv-metal sv-l1" x="64" y="392" width="36" height="26" rx="6"/><rect class="sv-metal sv-l1" x="168" y="392" width="36" height="26" rx="6"/>') +
      hot("prod", [358, 118, 64, 64], "", "", vdoor(390, 130, 170, false) + reader(396, 172)) +
      hot("dock", [26, 62, 104, 78],
        '<line class="sv-erase" x1="90" y1="80" x2="90" y2="122"/><line class="sv-door" x1="90" y1="80" x2="60" y2="98"/><path class="sv-l1 sv-none" stroke-dasharray="3 3" d="M60 98Q64 118 90 122"/><rect class="sv-wood sv-l1" x="94" y="112" width="12" height="10"/>',
        vdoor(90, 80, 122, false) + reader(78, 126) + cam(100, 70, "100,70 60,130 40,80"),
        '<rect class="sv-metal sv-l1" x="30" y="86" width="26" height="34" rx="3"/><rect class="sv-dark" x="34" y="74" width="18" height="12" rx="2"/><text class="sv-ts" x="43" y="136" text-anchor="middle">貨車</text>') +
      hot("visitor", [420, 196, 76, 76],
        person(455, 222, false, "sv-yellow") + '<text class="sv-ts" x="455" y="266" text-anchor="middle">訪客</text>',
        person(445, 222, true, "sv-yellow") + person(472, 222, true) + '<text class="sv-ts" x="458" y="266" text-anchor="middle">訪客＋陪同</text>') +
      hot("rd", [490, 188, 66, 64],
        '<line class="sv-erase" x1="520" y1="200" x2="520" y2="240"/><line class="sv-door" x1="520" y1="200" x2="552" y2="220"/><path class="sv-wood sv-l1" d="M524 240l12 0l-12 -8z"/>',
        vdoor(520, 200, 240, false) + reader(508, 244)) +
      hot("cctv", [484, 66, 70, 82], "", cam(506, 78, "506,78 498,150 540,150"), '<rect class="sv-green sv-l1" x="508" y="138" width="8" height="12" rx="2"/>') +
      hot("sign", [530, 284, 118, 34],
        '<rect class="sv-yellow sv-l1" x="536" y="288" width="106" height="26" rx="3"/><text class="sv-hand" x="589" y="299" text-anchor="middle" style="font-size:9px">← 電腦機房 SERVER ROOM</text><text class="sv-hand" x="589" y="310" text-anchor="middle" style="font-size:9px">↑ 研發中心 R&amp;D</text>',
        '<rect class="sv-fill sv-l1" x="536" y="288" width="106" height="26" rx="3"/><text class="sv-ts" x="589" y="305" text-anchor="middle">← A 區　↑ B 區</text>')
    )
  };

  /* ---------- 機房 ---------- */
  function rack(x, extra) {
    var u = "";
    for (var i = 0; i < 9; i++) u += '<rect class="sv-dark" x="' + (x + 8) + '" y="' + (132 + i * 26) + '" width="104" height="20" rx="2"/><circle class="sv-green" cx="' + (x + 18) + '" cy="' + (142 + i * 26) + '" r="2.5"/><rect class="sv-metal" x="' + (x + 30) + '" y="' + (139 + i * 26) + '" width="70" height="6" rx="1"/>';
    return '<rect class="sv-metal sv-l" x="' + x + '" y="120" width="120" height="260" rx="4"/>' + u + (extra || "");
  }
  S.serverroom = {
    svg: svg(
      '<rect class="sv-wall" width="800" height="380"/><rect class="sv-floor" y="380" width="800" height="80"/>' +
      '<path class="sv-l1" d="M0 380H800M0 420H800M100 380V460M260 380V460M420 380V460M580 380V460M740 380V460"/>' +
      '<text class="sv-ts" x="790" y="452" text-anchor="end">高架地板</text>' +
      rack(250) + rack(530) +
      hot("cctv", [196, 14, 70, 50], "", "", '<rect class="sv-dark sv-l1" x="210" y="24" width="34" height="16" rx="4"/><circle class="sv-blue" cx="244" cy="32" r="6"/><path class="sv-l1" d="M218 24V16"/><text class="sv-tg" x="232" y="56" text-anchor="middle">● REC</text>') +
      hot("log", [156, 132, 66, 84], "", "", '<rect class="sv-wood sv-l1" x="166" y="140" width="46" height="60" rx="3"/><rect class="sv-fill" x="171" y="150" width="36" height="46"/><path class="sv-l1" d="M175 160H203M175 168H203M175 176H203M175 184H196"/><text class="sv-ts" x="189" y="212" text-anchor="middle">進出登記簿</text>') +
      hot("ext", [156, 226, 44, 78], "", "", '<rect class="sv-red sv-l1" x="168" y="244" width="20" height="46" rx="6"/><rect class="sv-dark" x="173" y="236" width="10" height="8"/><rect class="sv-fill sv-l1" x="170" y="258" width="16" height="12"/><text class="sv-ts" x="178" y="302" text-anchor="middle" style="font-size:8px">效期 2027/11</text>') +
      hot("door", [30, 118, 122, 270],
        '<rect class="sv-dark sv-l" x="40" y="130" width="100" height="250"/><polygon class="sv-fill sv-l" points="40,130 96,146 96,396 40,380"/><circle class="sv-metal sv-l1" cx="88" cy="266" r="4"/><polygon class="sv-wood sv-l1" points="96,376 122,384 96,392"/>',
        '<rect class="sv-fill sv-l" x="40" y="130" width="100" height="250"/><circle class="sv-metal sv-l1" cx="128" cy="262" r="4"/><rect class="sv-fill sv-l1" x="64" y="150" width="52" height="34"/><text class="sv-ts" x="90" y="171" text-anchor="middle">管制區</text>',
        '<rect class="sv-green sv-l1" x="146" y="250" width="0" height="0"/>') +
      '<rect class="sv-dark sv-l1" x="144" y="226" width="10" height="16" rx="2"/><circle class="sv-green" cx="149" cy="231" r="2"/>' +
      hot("boxes", [150, 306, 96, 80],
        '<rect class="sv-wood sv-l" x="160" y="340" width="52" height="40"/><rect class="sv-wood sv-l" x="200" y="352" width="40" height="28"/><rect class="sv-wood sv-l" x="170" y="312" width="42" height="28"/><path class="sv-l1" d="M160 352H212M186 340V352M170 322H212"/>',
        '<path class="sv-l1" stroke-dasharray="4 4" d="M160 380H240"/>') +
      hot("temp", [396, 26, 124, 86],
        '<text class="sv-tr" x="458" y="72" text-anchor="middle" style="font-size:20px">31.5°C</text><text class="sv-tr" x="458" y="92" text-anchor="middle" style="font-size:9px">HIGH TEMP · 警報靜音</text>',
        '<text class="sv-tg" x="458" y="72" text-anchor="middle" style="font-size:20px">22.0°C</text><text class="sv-tg" x="458" y="92" text-anchor="middle" style="font-size:9px">RH 48% · NORMAL</text>',
        '<rect class="sv-fill sv-l" x="404" y="34" width="108" height="70" rx="6"/><rect class="sv-dark" x="412" y="52" width="92" height="46" rx="3"/><text class="sv-ts" x="458" y="47" text-anchor="middle">精密空調</text>') +
      hot("rack", [374, 112, 144, 276],
        '<rect class="sv-metal sv-l" x="390" y="120" width="120" height="260" rx="4"/><rect class="sv-dark" x="398" y="132" width="104" height="236" rx="2"/><polygon class="sv-fill sv-l" points="390,120 378,128 378,388 390,380" opacity=".85"/><path class="sv-l1 sv-none" d="M384 250q-10 8 -4 18"/><circle class="sv-yellow sv-l1" cx="379" cy="272" r="5"/><path class="sv-l1" d="M379 277V290M379 284H384"/>',
        '<rect class="sv-metal sv-l" x="390" y="120" width="120" height="260" rx="4"/><rect class="sv-dark" x="398" y="132" width="104" height="236" rx="2" opacity=".8"/><path class="sv-l1" d="M398 180H502M398 230H502M398 280H502M398 330H502"/><rect class="sv-yellow sv-l1" x="494" y="244" width="10" height="14" rx="2"/>',
        "") +
      hot("sticky", [262, 212, 100, 70],
        '<rect class="sv-yellow sv-l1" x="318" y="222" width="40" height="34" transform="rotate(6 338 239)"/><text class="sv-hand" x="338" y="236" text-anchor="middle" transform="rotate(6 338 239)">root</text><text class="sv-hand" x="338" y="249" text-anchor="middle" transform="rotate(6 338 239)">P@ss1234</text>',
        "",
        '<rect class="sv-fill sv-l1" x="262" y="232" width="56" height="40" rx="3"/><rect class="sv-blue" x="267" y="237" width="46" height="26"/><text class="sv-ts" x="290" y="282" text-anchor="middle" style="font-size:8px">KVM</text>') +
      hot("drink", [562, 74, 60, 50],
        '<path class="sv-fill sv-l1" d="M578 96h22l-3 24h-16z"/><path class="sv-l1" d="M592 96l6 -16"/><rect class="sv-wood" x="580" y="104" width="18" height="10"/>',
        "") +
      hot("cables", [506, 294, 40, 96],
        '<path class="sv-rl" d="M512 300q30 20 4 40t18 44"/><path class="sv-gl" d="M540 304q-34 14 -8 36t-20 44"/><path class="sv-l sv-none" d="M510 316q40 26 6 42t26 26"/><path class="sv-nl" d="M542 324q-20 30 -30 60"/>',
        '<path class="sv-nl" d="M520 300V384M528 300V384M536 300V384"/><rect class="sv-fill sv-l1" x="514" y="318" width="28" height="8"/><rect class="sv-fill sv-l1" x="514" y="352" width="28" height="8"/>') +
      hot("ups", [658, 250, 76, 138],
        '<text class="sv-tr" x="696" y="344" text-anchor="middle" style="font-size:9px">電池更換期限</text><text class="sv-tr" x="696" y="358" text-anchor="middle">2024/06</text>',
        '<text class="sv-tg" x="696" y="344" text-anchor="middle" style="font-size:9px">電池更換期限</text><text class="sv-tg" x="696" y="358" text-anchor="middle">2029/06</text>',
        '<rect class="sv-metal sv-l" x="664" y="258" width="64" height="122" rx="4"/><rect class="sv-dark" x="672" y="268" width="48" height="26" rx="2"/><text class="sv-tw" x="696" y="285" text-anchor="middle">UPS</text><rect class="sv-fill sv-l1" x="668" y="326" width="56" height="40"/>') +
      hot("gas", [740, 226, 52, 162], "", "", '<rect class="sv-red sv-l" x="750" y="250" width="32" height="130" rx="12"/><rect class="sv-dark" x="760" y="238" width="12" height="12"/><rect class="sv-fill sv-l1" x="754" y="292" width="24" height="34"/><text class="sv-ts" x="766" y="306" text-anchor="middle" style="font-size:8px">FM-200</text><text class="sv-ts" x="766" y="318" text-anchor="middle" style="font-size:7px">檢驗26/08</text>')
    )
  };

  /* ---------- 辦公區 ---------- */
  S.office = {
    svg: svg(
      '<rect class="sv-wall" width="800" height="350"/><rect class="sv-floor" y="350" width="800" height="110"/><path class="sv-l1" d="M0 350H800"/>' +
      '<rect class="sv-wood sv-l" x="280" y="262" width="360" height="16" rx="3"/><path class="sv-l" d="M300 278V400M620 278V400"/>' +
      '<rect class="sv-metal sv-l" x="400" y="336" width="90" height="12" rx="4"/><path class="sv-l" d="M445 348V396M420 400H470"/><rect class="sv-dark sv-l1" x="410" y="290" width="70" height="46" rx="8"/>' +
      hot("board", [50, 30, 250, 150],
        '<text class="sv-hand" x="76" y="70" style="font-size:15px">T 客戶 新機台專案</text><text class="sv-hand" x="76" y="96" style="font-size:13px">規格：EUV 載具 v3（未公開）</text><text class="sv-hand" x="76" y="120" style="font-size:13px">報價 NT$ 8,600 萬／交期 3/15</text><text class="sv-hand" x="76" y="144" style="font-size:13px">窗口：陳協理 09xx-xxx-xxx</text>',
        '<text class="sv-ts" x="176" y="106" text-anchor="middle" opacity=".5">（已擦拭）</text>',
        '<rect class="sv-fill sv-l" x="58" y="38" width="234" height="126" rx="4"/><rect class="sv-metal sv-l1" x="140" y="164" width="70" height="8"/>') +
      hot("cabinet", [44, 214, 116, 190], "", "", '<rect class="sv-metal sv-l" x="56" y="226" width="92" height="168" rx="3"/><path class="sv-l1" d="M56 282H148M56 338H148"/><rect class="sv-dark" x="92" y="248" width="20" height="5"/><rect class="sv-dark" x="92" y="304" width="20" height="5"/><rect class="sv-dark" x="92" y="360" width="20" height="5"/><circle class="sv-yellow sv-l1" cx="138" cy="238" r="4"/><text class="sv-ts" x="102" y="408" text-anchor="middle">公文櫃（已上鎖）</text>') +
      hot("shredder", [166, 300, 64, 104], "", "", '<rect class="sv-dark sv-l" x="174" y="330" width="48" height="64" rx="4"/><rect class="sv-metal sv-l1" x="170" y="318" width="56" height="14" rx="3"/><path class="sv-l1" d="M182 325H214"/><text class="sv-ts" x="198" y="408" text-anchor="middle">碎紙機</text>') +
      hot("bin", [232, 318, 62, 86],
        '<polygon class="sv-fill sv-l1" points="246,346 252,318 272,324 268,348"/><path class="sv-l1" d="M254 326l14 4M253 332l14 4"/><text class="sv-tr" x="262" y="343" text-anchor="middle" style="font-size:8px">合約</text><polygon class="sv-fill sv-l1" points="266,346 276,326 288,334 280,348"/>',
        "",
        '<path class="sv-metal sv-l" d="M240 346H290L284 394H246Z"/><path class="sv-l1" d="M252 352l3 36M265 352V388M278 352l-3 36"/>') +
      hot("laptop", [288, 206, 76, 60], "", "", '<rect class="sv-dark sv-l1" x="298" y="216" width="56" height="36" rx="3"/><rect class="sv-blue" x="302" y="220" width="48" height="28"/><rect class="sv-metal sv-l1" x="292" y="252" width="68" height="8" rx="2"/><path class="sv-l1 sv-none" d="M294 256q-14 4 -8 20"/><circle class="sv-yellow sv-l1" cx="286" cy="278" r="3"/>') +
      hot("screen", [372, 118, 186, 146],
        '<rect class="sv-fill" x="388" y="134" width="154" height="94"/><rect class="sv-blue" x="388" y="134" width="154" height="16"/><text class="sv-tw" x="394" y="146" style="font-size:9px">ERP 訂單查詢 — 王經理</text><path class="sv-l1" d="M396 164H534M396 178H534M396 192H534M396 206H500"/><text class="sv-ts" x="398" y="160" style="font-size:8px">客戶　　　品項　　　單價　　　數量</text>',
        '<rect class="sv-dark" x="388" y="134" width="154" height="94"/><rect class="sv-yellow sv-l1" x="454" y="170" width="22" height="18" rx="3"/><path class="sv-none" stroke="var(--sc-yellow)" stroke-width="3" d="M458 170v-6a7 7 0 0 1 14 0v6"/><text class="sv-tw" x="465" y="206" text-anchor="middle" style="font-size:9px">已鎖定</text>',
        '<rect class="sv-dark sv-l" x="380" y="126" width="170" height="110" rx="6"/><path class="sv-l" d="M465 236V258M430 260H500"/>') +
      hot("sticky", [546, 126, 56, 54],
        '<rect class="sv-yellow sv-l1" x="552" y="134" width="44" height="38" transform="rotate(-5 574 153)"/><text class="sv-hand" x="574" y="150" text-anchor="middle" transform="rotate(-5 574 153)">ERP 密碼</text><text class="sv-hand" x="574" y="163" text-anchor="middle" transform="rotate(-5 574 153)">Galaxy@26</text>',
        "") +
      hot("usb", [566, 226, 62, 40],
        '<rect class="sv-dark sv-l1" x="576" y="244" width="30" height="12" rx="3"/><rect class="sv-metal sv-l1" x="606" y="246" width="12" height="8"/>',
        "") +
      hot("printer", [652, 186, 124, 122],
        '<rect class="sv-fill sv-l1" x="682" y="262" width="64" height="30"/><path class="sv-l1" d="M690 272H738M690 280H738"/><text class="sv-tr" x="714" y="290" text-anchor="middle" style="font-size:9px">機密 報價單</text>',
        "",
        '<rect class="sv-metal sv-l" x="662" y="218" width="104" height="52" rx="6"/><rect class="sv-fill sv-l1" x="684" y="196" width="60" height="24"/><rect class="sv-dark" x="676" y="258" width="76" height="6"/><circle class="sv-green" cx="752" cy="230" r="3"/><path class="sv-l" d="M672 270V300M756 270V300"/>') +
      '<text class="sv-ts" x="714" y="324" text-anchor="middle">事務機</text><text class="sv-ts" x="460" y="420" text-anchor="middle">業務部 王經理座位（午休時間）</text>'
    )
  };

  /* ---------- 網路架構圖 ---------- */
  function node(x, y, w, h, t, s, cls) { return '<rect class="' + (cls || "sv-fill") + ' sv-l" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8"/><text class="sv-t" x="' + (x + w / 2) + '" y="' + (y + (s ? h / 2 - 1 : h / 2 + 5)) + '" text-anchor="middle">' + t + "</text>" + (s ? '<text class="sv-ts" x="' + (x + w / 2) + '" y="' + (y + h / 2 + 14) + '" text-anchor="middle">' + s + "</text>" : ""); }
  S.network = {
    svg: svg(
      '<rect class="sv-bg" width="800" height="460"/>' +
      '<path class="sv-nl" d="M410 66V96M410 132V160M410 200V236M460 180H560M410 272V300M290 254H170V330M410 300V330M530 254H650V330M290 254H350M470 254H530M410 300H410"/>' +
      '<path class="sv-fill sv-l" d="M350 56a24 24 0 0 1 24 -30a34 30 0 0 1 62 0a24 24 0 0 1 22 30z"/><text class="sv-t" x="405" y="48" text-anchor="middle">Internet</text>' +
      hot("isp", [336, 92, 150, 44], "", "", node(346, 98, 62, 32, "ISP-A") + node(414, 98, 62, 32, "ISP-B") + '<text class="sv-ts" x="492" y="118">雙線路備援・SLA 99.9%</text>') +
      hot("fw", [336, 156, 150, 48], "", "", node(346, 162, 130, 36, "防火牆 HA", "IPS 特徵碼每日更新", "sv-wall")) +
      hot("dmz", [556, 142, 214, 80], "", "", '<rect class="sv-none sv-dash" x="562" y="148" width="202" height="68" rx="8"/><text class="sv-ts" x="572" y="164">DMZ</text>' + node(574, 170, 84, 36, "官網", "WAF") + node(668, 170, 86, 36, "郵件閘道", "防毒過濾")) +
      hot("vpn", [30, 30, 200, 90],
        '<text class="sv-ts" x="130" y="102" text-anchor="middle">登入驗證：帳號＋密碼</text>',
        '<text class="sv-tg" x="130" y="102" text-anchor="middle">登入驗證：帳號＋密碼＋OTP</text>',
        '<rect class="sv-fill sv-l" x="40" y="40" width="180" height="70" rx="8"/><rect class="sv-dark sv-l1" x="54" y="52" width="34" height="22" rx="2"/><rect class="sv-metal sv-l1" x="48" y="74" width="46" height="5" rx="2"/><text class="sv-t" x="150" y="68" text-anchor="middle">遠端 VPN 使用者</text><text class="sv-ts" x="150" y="84" text-anchor="middle">員工 86 人、廠商 12 人</text><path class="sv-nl" stroke-dasharray="6 5" d="M220 76H300Q346 76 346 170"/>') +
      hot("core", [286, 232, 250, 62],
        '<text class="sv-ts" x="410" y="286" text-anchor="middle">管理介面：Telnet・帳號 admin / admin</text>',
        '<text class="sv-tg" x="410" y="286" text-anchor="middle">管理介面：SSH・個人帳號＋管理網段</text>',
        '<rect class="sv-bg" x="292" y="274" width="238" height="17"/>' + node(350, 238, 120, 32, "核心交換器 ×2", "", "sv-wall")) +
      hot("siem", [556, 232, 150, 56], "", "", node(566, 238, 130, 44, "日誌伺服器", "SIEM・保存 12 個月")) +
      '<rect class="sv-none sv-l" x="60" y="330" width="220" height="100" rx="10"/><text class="sv-t" x="72" y="350">辦公網 VLAN 10</text><text class="sv-ts" x="72" y="368">員工電腦 240 台・印表機</text>' +
      '<rect class="sv-dark sv-l1" x="76" y="384" width="34" height="24" rx="2"/><rect class="sv-dark sv-l1" x="122" y="384" width="34" height="24" rx="2"/><rect class="sv-dark sv-l1" x="168" y="384" width="34" height="24" rx="2"/><rect class="sv-metal sv-l1" x="220" y="382" width="40" height="28" rx="3"/>' +
      '<rect class="sv-none sv-l" x="300" y="330" width="220" height="100" rx="10"/><text class="sv-t" x="312" y="350">伺服器區 VLAN 20</text><text class="sv-ts" x="312" y="368">ERP・研發圖檔・AD・備份</text>' +
      '<rect class="sv-metal sv-l1" x="316" y="380" width="40" height="36" rx="3"/><rect class="sv-metal sv-l1" x="366" y="380" width="40" height="36" rx="3"/><rect class="sv-metal sv-l1" x="416" y="380" width="40" height="36" rx="3"/><rect class="sv-metal sv-l1" x="466" y="380" width="40" height="36" rx="3"/>' +
      hot("guest", [30, 196, 230, 140],
        '<path class="sv-nl" d="M130 262V330"/><text class="sv-ts" x="138" y="300">接在辦公網交換器</text>',
        '<path class="sv-nl" d="M210 232H300Q346 232 346 190"/><text class="sv-tg" x="262" y="224" text-anchor="middle">VLAN 99・僅能上網</text>',
        node(50, 206, 160, 56, "訪客 Wi-Fi", "會議室・大廳 AP ×6")) +
      hot("ot", [536, 290, 240, 148],
        '<rect class="sv-yellow sv-l" x="700" y="262" width="62" height="30" rx="5"/><text class="sv-ts" x="731" y="281" text-anchor="middle">4G 路由器</text><path class="sv-nl" stroke-dasharray="6 5" d="M740 262V60Q740 40 462 40"/><path class="sv-nl" d="M731 292V330"/><text class="sv-ts" x="786" y="250" text-anchor="end">廠商遠端維護用</text>',
        '<text class="sv-tg" x="660" y="322" text-anchor="middle">廠商維護：VPN → 跳板機（側錄）</text>',
        '<rect class="sv-none sv-l" x="540" y="330" width="230" height="100" rx="10"/><text class="sv-t" x="552" y="350">產線 OT VLAN 30</text><text class="sv-ts" x="552" y="368">機台控制電腦 38 台（Windows 7）</text><rect class="sv-metal sv-l1" x="556" y="380" width="44" height="36" rx="3"/><rect class="sv-metal sv-l1" x="610" y="380" width="44" height="36" rx="3"/><rect class="sv-metal sv-l1" x="664" y="380" width="44" height="36" rx="3"/>')
    )
  };

  /* ---------- 情境圖片（不可點選） ---------- */
  S.ransom = {
    cap: "情境：3 月 12 日上午，研發部一台工程師電腦出現這個畫面。",
    svg: svg(
      '<rect class="sv-bg" width="800" height="300"/><rect class="sv-dark sv-l" x="200" y="20" width="400" height="230" rx="10"/><rect x="214" y="34" width="372" height="202" fill="#7a0c1c"/>' +
      '<rect x="372" y="78" width="56" height="44" rx="6" fill="#fff"/><path d="M382 78v-14a18 18 0 0 1 36 0v14" fill="none" stroke="#fff" stroke-width="8"/><circle cx="400" cy="98" r="6" fill="#7a0c1c"/>' +
      '<text x="400" y="152" text-anchor="middle" fill="#fff" style="font:700 18px var(--font-mono)">YOUR FILES ARE ENCRYPTED</text>' +
      '<text x="400" y="176" text-anchor="middle" fill="#ffd3d9" style="font:500 12px var(--font-body)">所有設計圖檔（.dwg .step .pdf）已被加密，副檔名變成 .lock</text>' +
      '<text x="400" y="204" text-anchor="middle" fill="#ffe27a" style="font:700 16px var(--font-mono)">71:58:23　付款 2.5 BTC 以取得解密金鑰</text>' +
      '<path class="sv-l" d="M400 250V274M340 278H460"/>', 300)
  };
  S.phish = {
    cap: "情境：上一季社交工程演練寄給全體同仁的測試信。",
    svg: svg(
      '<rect class="sv-bg" width="800" height="300"/><rect class="sv-fill sv-l" x="120" y="16" width="560" height="268" rx="10"/><rect class="sv-wall" x="122" y="18" width="556" height="34" rx="8"/><circle class="sv-red" cx="142" cy="35" r="5"/><circle class="sv-yellow" cx="160" cy="35" r="5"/><circle class="sv-green" cx="178" cy="35" r="5"/>' +
      '<text class="sv-ts" x="140" y="76">寄件者：</text><text class="sv-tm" x="196" y="76">IT 服務台 &lt;it-support@ga1axy-precision.co&gt;</text>' +
      '<text class="sv-ts" x="140" y="98">主　旨：</text><text class="sv-t" x="196" y="98">【緊急】您的信箱容量已滿，24 小時內未驗證將停用</text><path class="sv-l1" d="M136 110H664"/>' +
      '<text class="sv-ts" x="140" y="136" style="font-size:13px">親愛的同仁您好：</text><text class="sv-ts" x="140" y="158" style="font-size:13px">系統偵測到您的信箱已達容量上限，請立即點選下方按鈕，</text><text class="sv-ts" x="140" y="178" style="font-size:13px">輸入帳號密碼完成驗證，以免影響郵件收發。</text>' +
      '<rect class="sv-blue sv-l1" x="140" y="196" width="130" height="34" rx="6"/><text class="sv-tw" x="205" y="218" text-anchor="middle" style="font-size:13px">立即驗證</text>' +
      '<rect class="sv-dark" x="140" y="238" width="330" height="20" rx="3"/><text x="148" y="252" fill="#fff" style="font:500 11px var(--font-mono)">http://galaxy-mail.verify-login.xyz/owa</text><text class="sv-ts" x="140" y="274">資訊處　敬上</text>', 300)
  };
})();
