/* 嵌入相容：網頁被嵌在 Google 協作平台等網站的 iframe 裡時，瀏覽器的沙箱常會封鎖「列印」與「下載」，
 * 按了沒有任何反應。偵測到被嵌入時，改為開一個新視窗顯示內容，並在新視窗提供列印與下載按鈕
 * （新視窗不受原網站沙箱限制）。沒有被嵌入時，呼叫端照原本方式直接列印或下載。 */
(function (root) {
  "use strict";
  var framed = false;
  try { framed = root.self !== root.top; } catch (e) { framed = true; }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var BAR_CSS = "#fs-bar{position:sticky;top:0;z-index:9;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:10px;background:#16181d;color:#fff;font:14px 'Noto Sans TC','Microsoft JhengHei',sans-serif}" +
    "#fs-bar button,#fs-bar a{font:inherit;font-weight:700;border:2px solid #fff;background:#c8102e;color:#fff;border-radius:8px;padding:5px 14px;cursor:pointer;text-decoration:none}" +
    "#fs-bar .ghost{background:transparent}#fs-bar span{opacity:.8}@media print{#fs-bar{display:none}}";

  /* 開新視窗顯示內容。opts: { title, html(內文), css, filename(下載 .html 用), png(dataURL，提供下載圖片), pngName, action: "print"|"download"|"png" }
   * 回傳 true 表示已開啟；false 表示新視窗被擋（呼叫端應顯示提示）。 */
  function openDoc(opts) {
    var base = root.location.href.replace(/[#?].*$/, "");
    /* 新視窗內的按鈕與自動動作由頁內腳本處理，下載的檔名才會保留 */
    var script = "(function(){var o=" + JSON.stringify({ png: opts.png || "", pngName: opts.pngName || "image.png", filename: opts.filename || "", action: opts.action || "" }).replace(/</g, "\\u003c") + ";" +
      "function save(n,h){var a=document.createElement('a');a.href=h;a.download=n;document.body.appendChild(a);a.click();a.remove();}" +
      "function dl(){var c=document.documentElement.cloneNode(true);['#fs-bar','#fs-js'].forEach(function(s){var e=c.querySelector(s);if(e)e.remove();});" +
      "save(o.filename+'.html',URL.createObjectURL(new Blob(['<!doctype html>\\n'+c.outerHTML],{type:'text/html;charset=utf-8'})));}" +
      "function pr(){window.focus();window.print();}" +
      "document.getElementById('fs-print').onclick=pr;document.getElementById('fs-close').onclick=function(){window.close();};" +
      "if(o.png)document.getElementById('fs-png').onclick=function(){save(o.pngName,o.png);};if(o.filename)document.getElementById('fs-dl').onclick=dl;" +
      "function ready(fn){var im=[].slice.call(document.images),n=im.filter(function(i){return !i.complete;}).length,d=false;function go(){if(!d){d=true;setTimeout(fn,300);}}" +
      "if(!n)return go();im.forEach(function(i){if(!i.complete){i.addEventListener('load',function(){if(--n<=0)go();});i.addEventListener('error',function(){if(--n<=0)go();});}});setTimeout(go,3000);}" +
      "if(o.action==='print')ready(pr);else if(o.action==='download'&&o.filename)ready(dl);else if(o.action==='png'&&o.png)ready(function(){save(o.pngName,o.png);});})();";
    var docHTML = '<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<base href="' + esc(base) + '"><title>' + esc(opts.title || "") + "</title>" +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@700;900&family=LXGW+WenKai+TC&display=swap">' +
      "<style>" + (opts.css || "") + BAR_CSS + "</style></head><body>" +
      '<div id="fs-bar"><span>' + esc(opts.title || "") + '</span><button id="fs-print">列印 / 另存 PDF</button>' +
      (opts.png ? '<button id="fs-png">下載圖片（PNG）</button>' : "") +
      (opts.filename ? '<button id="fs-dl">下載檔案（HTML）</button>' : "") +
      '<button class="ghost" id="fs-close">關閉</button></div>' + opts.html +
      '<script id="fs-js">' + script + "<\/script></body></html>";
    var w = null, url = "";
    try { url = URL.createObjectURL(new Blob([docHTML], { type: "text/html;charset=utf-8" })); w = root.open(url, "_blank"); } catch (e) { w = null; }
    if (w) { setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { } }, 60000); return true; }
    /* blob 網址被擋時，改開空白視窗寫入內容（下載檔名可能變成預設名稱） */
    try { w = root.open("", "_blank"); } catch (e) { w = null; }
    if (!w) return false;
    try { w.document.open(); w.document.write(docHTML); w.document.close(); } catch (e) { try { w.close(); } catch (e2) { } return false; }
    return true;
  }

  /* 新視窗也被擋時的提示（顯示在按鈕附近） */
  function blockedNotice(anchor) {
    var old = document.getElementById("fs-blocked"); if (old) old.remove();
    var div = document.createElement("div");
    div.id = "fs-blocked"; div.setAttribute("role", "alert");
    div.style.cssText = "margin:10px 0;padding:10px 14px;border:2px solid #c8102e;border-radius:10px;background:#fff4f4;color:#16181d;font-size:14px;line-height:1.7";
    var url = root.location.href.replace(/#.*$/, "");
    div.innerHTML = "<b>目前的網站環境不允許列印、下載或開新視窗。</b><br>請直接開啟課程網址後再操作：<br><span style=\"font-family:monospace;user-select:all;word-break:break-all\">" + esc(url) + "</span>";
    (anchor && anchor.parentNode ? anchor.parentNode : document.body).appendChild(div);
  }

  root.FrameSafe = { framed: framed, openDoc: openDoc, blockedNotice: blockedNotice };
})(this);
