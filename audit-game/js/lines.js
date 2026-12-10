/* 共用台詞與文字工具：遊戲引擎與語音產生工具（tools/build-voice.js）共用，確保語音與畫面文字一致 */
(function (root) {
  "use strict";
  var A_LINE = [
    "這一項證據完整，我沒有發現。",
    "這一項符合要求，我留一個建議項目給你們參考。",
    "這一項目前還不算不符合，但我會開觀察項目，下次稽核會再看。",
    "這一項不符合要求，我會開立次要缺失，請提出矯正措施。",
    "這一項是重大缺失，我必須如實記錄在報告裡。"
  ];
  var C_LINE = [
    ["做得好，這就是稽核員要的客觀證據。", "很好，制度有落實，紀錄也對得上。", "漂亮。照這樣維持下去就對了。"],
    ["符合要求。建議項目不用回覆，但值得做，我把方向列在下面。"],
    ["觀察項目別輕忽，下次稽核一定會再看。改善方向我列在下面。"],
    ["這是次要缺失。回去先做根因分析，再照下面的方向提矯正措施。"],
    ["這是重大缺失，要優先處理。先止血，再照下面的方向把制度補起來。"]
  ];
  var C_VERDICT = [
    "這個流程守住了。記得把今天拿出來的證據整理成清單，明年監督稽核照樣用得上。",
    "沒有不符合，很好。建議項目我們排進明年的改善計畫就行。",
    "觀察項目代表稽核員已經看到苗頭。我們把它當成缺失來處理，下次就不會升級。",
    "次要缺失不可怕，重點是根因要找對。矯正措施計畫我陪你們一起寫。",
    "重大缺失要先處理。我們先把風險控制住，再補制度，最後準備複查的證據。"
  ];
  var R_LINE = [
    ["耶！漂亮過關！", "稽核員找不到問題，太帥了！", "這題穩穩的～"],
    ["還好還好，只是建議而已，我記下來了！", "建議項目不用回覆，不過做了會更棒喔！"],
    ["呼…好險，觀察項目，回去要趕快補強！", "稽核員大人，我們下次一定會做得更好啦！"],
    ["哎呀…被開缺失了。沒關係，矯正措施我幫你一起寫！", "稽核員～這個我們其實有在規劃了啦…（小聲）好啦，證據說話。"],
    ["糟糕了…重大缺失！這個要先矯正完才能發證耶…", "嗚嗚，這下總經理要找我們開會了…"]
  ];
  var FINAL = {
    A_ok: "稽核結論：<b>建議發證</b>。所有流程均無不符合事項，稽核組將向驗證機構建議核發 ISO/IEC 27001:2022 證書。",
    C: {
      ok: "恭喜！證書只是開始，把今天的做法維持下去，明年的監督稽核一樣輕鬆。",
      no: "先別灰心。重大缺失我們一項一項處理：先止血、補制度、留證據，複查時就能過關。",
      cond: "很接近了。次要缺失把根因找對、矯正措施寫具體，計畫被接受就能發證。"
    },
    R: {
      ok: "太棒了！我要去跟總經理報喜！",
      no: "嗚…沒關係，有 Allan 顧問在，複查一定過！",
      cond: "矯正計畫我已經開好範本了，30 天內交出去！",
      unfinished: "還沒結束啦！我們回行程表把剩下的流程跑完～"
    }
  };
  function strip(h) { return String(h).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); }
  function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); }
  /* 稽核員語氣：依台詞內容固定挑一句開頭語（同一句台詞每次都相同，語音才對得上） */
  function tone(aud, lv, text) {
    var pre = aud.pre && aud.pre[lv];
    return (pre && pre.length ? pre[parseInt(fnv(strip(text)), 16) % pre.length] + " " : "") + text;
  }
  function verdictClean(title) { return "「" + title + "」這個流程，我抽樣的證據都符合要求，判定為<b>無稽核發現</b>。做得很紮實！"; }
  function key(who, html) { return fnv(who + "|" + strip(html)); }
  var api = { A_LINE: A_LINE, C_LINE: C_LINE, C_VERDICT: C_VERDICT, R_LINE: R_LINE, FINAL: FINAL, strip: strip, fnv: fnv, tone: tone, verdictClean: verdictClean, key: key };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AUDIT_LINES = api;
})(this);
