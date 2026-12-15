/* ISMS 稽核實戰：遊戲引擎
 * 題型：ask 問答、trace 追查、match 證據配對（拖拉）、place 分區配置（拖拉）、order 流程排序（拖拉）、
 *       scene 現場圖巡檢（SVG 熱點）、screen 系統畫面檢視（面板熱點）
 * 每個稽核流程結束後依發現事項判定結果並產生報告。 */
(function () {
  "use strict";

  var AUD = window.AUDIT, CTRL = window.CONTROLS || {}, SC = window.SCENES || {}, VOICE = window.AUDIT_VOICE || { keys: {} }, ALLAN = window.AUDIT_VOICE_ALLAN || null;
  if (!AUD) return;
  var app = document.getElementById("app");
  var STORE = "isms-audit-game-v2";
  var CREDIT = "教材規劃製作：Allan Lo 顧問（http://www.123hi.org）";
  var COPYRIGHT = "Copyright © 2026 Allan Lo. All rights reserved.";

  var LV = [
    { name: "無稽核發現", short: "無發現", en: "No Finding" },
    { name: "建議項目", short: "建議", en: "OFI" },
    { name: "觀察項目", short: "觀察", en: "Observation" },
    { name: "次要缺失", short: "次要", en: "Minor NC" },
    { name: "重大缺失", short: "重大", en: "Major NC" }
  ];
  var LV_DEF = [
    "所抽樣的證據均符合要求。",
    "符合要求，但有可以做得更好的地方，供受稽方參考，不要求回覆。",
    "目前尚未構成不符合，但若不處理可能演變為缺失，下次稽核會再確認。",
    "單一、偶發或局部未符合要求，不影響管理系統整體有效性。須提出矯正措施。",
    "要求事項完全未實施或系統性失效，或已對資訊安全造成重大風險。須完成矯正並經確認後才能發證。"
  ];
  var LN = window.AUDIT_LINES, A_LINE = LN.A_LINE, C_LINE = LN.C_LINE, C_VERDICT = LN.C_VERDICT, R_LINE = LN.R_LINE;
  var A_MOOD = ["wink", "smile", "think", "point", "worried"], R_MOOD = ["thumb", "fight", "think", "confused", "sad"];

  /* ---------- 工具 ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var strip = LN.strip;
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  var fnv = LN.fnv;
  function face(who, mood) {
    if (who === "A") return "assets/aud-" + aud().id + "-face.webp";
    if (who === "P") return "assets/pl-" + player().id + "-face.webp";
    return "assets/" + (who === "C" ? "allan-" : "arale-") + (mood || (who === "C" ? "smile" : "explain")) + ".webp";
  }
  function aud(id) { id = id || st.auditor; return AUD.auditors.filter(function (a) { return a.id === id; })[0] || AUD.auditors[1]; }
  function player(id) { id = id || st.player; return AUD.players.filter(function (a) { return a.id === id; })[0] || AUD.players[0]; }
  function tone(lv, text) { return LN.tone(aud(), lv, text); }
  function fill(t) { return String(t).replace(/\{name\}/g, esc(playerName())).replace(/\{auditor\}/g, esc(aud().name)).replace(/\{hello\}/g, aud().hello); }
  function fmtDate(t) { var d = new Date(t); return d.getFullYear() + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0"); }
  function refText(r) { return (r || []).map(function (x) { return x; }).join("、"); }
  function refFull(r) { return (r || []).map(function (x) { return x + " " + (CTRL[x] || ""); }).join("；"); }
  function proc(id) { return AUD.processes.filter(function (p) { return p.id === id; })[0]; }
  function procRefs(p) {
    var seen = {}, out = [];
    function add(r) { (r || []).forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.push(x); } }); }
    p.items.forEach(function (it) {
      add(it.ref);
      ["steps", "slots", "chips", "hots"].forEach(function (k) { (it[k] || []).forEach(function (s) { if (s && s.ref) add(s.ref); }); });
    });
    return out.sort(refSort);
  }
  function refKey(x) { var a = x.charAt(0) === "A"; return (a ? 1000 : 0) + x.replace("A.", "").split(".").reduce(function (s, n, i) { return s + (+n) / Math.pow(100, i); }, 0); }
  function refSort(a, b) { return refKey(a) - refKey(b); }

  /* ---------- 儲存 ---------- */
  var st = { player: "", auditor: "", results: {}, opened: false, mute: false, yunjhe: false };
  try { var sv = JSON.parse(localStorage.getItem(STORE) || "null"); if (sv) st = Object.assign(st, sv); } catch (e) { }
  /* Allan 顧問的聲音：預設本人聲音（audio/manifest-allan.js），網址 ?v=yunjhe 或按鈕切回雲哲系統語音 */
  var vq = /[?&]v=(yunjhe|allan)\b/.exec(location.search); if (vq) st.yunjhe = vq[1] === "yunjhe";
  function save() { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch (e) { } }
  function playerName() { return player().name; }

  /* ---------- 對話（打字效果＋選配語音） ---------- */
  var talkTok = 0, audio = new Audio(), blobs = {}, seg = null;
  function hasVoice() { return VOICE.keys && Object.keys(VOICE.keys).length > 0; }
  function endSeg() { var x = seg; seg = null; try { audio.pause(); } catch (e) { } if (x) x.cb(); }
  function stopTalk() { talkTok++; seg = null; try { audio.pause(); } catch (e) { } }
  /* 語音：每個檔案含多句，依 manifest 的起訖時間播放其中一段；整檔先抓成 blob 以便精準跳轉 */
  function loadFile(f) { return blobs[f] || (blobs[f] = fetch("audio/" + f).then(function (r) { if (!r.ok) throw new Error(f); return r.blob(); }).then(function (b) { return URL.createObjectURL(b); })); }
  audio.addEventListener("timeupdate", function () { if (seg && audio.currentTime >= seg.end) endSeg(); });
  audio.addEventListener("ended", function () { if (seg) endSeg(); });
  audio.addEventListener("error", function () { if (seg) endSeg(); });
  function say(who, html, mood, tok) {
    return new Promise(function (res) {
      var el = app.querySelector(".spk." + who);
      if (!el) return res();
      el.querySelector("img").src = face(who, mood);
      var txt = el.querySelector(".txt"), plain = strip(html), n = 0, typed = false, audioDone = true, done = false, tick = 26;
      app.querySelectorAll(".spk").forEach(function (e) { e.classList.toggle("talking", e === el); e.classList.toggle("dim", e !== el); });
      el.hidden = false;
      delete el.dataset.skip;
      function finish() { if (done || !typed || !audioDone) return; done = true; el.classList.remove("talking"); res(); }
      var vk = LN.key(who === "A" ? "A:" + aud().id : who, html), cue = VOICE.keys[vk], vf = cue && VOICE.files[cue[0]];
      if (who === "C" && ALLAN && !st.yunjhe && ALLAN.keys[vk]) { cue = [-1].concat(ALLAN.keys[vk]); vf = ALLAN.file; }
      if (cue && !st.mute) {
        audioDone = false;
        tick = Math.max(18, Math.min(90, (cue[2] - cue[1]) * 1000 / Math.max(1, plain.length / 2) * 0.92));
        var aDone = function () { audioDone = true; finish(); };
        loadFile(vf).then(function (url) {
          if (tok !== talkTok || el.dataset.skip) return aDone();
          var go = function () {
            if (tok !== talkTok) return aDone();
            seg = { end: cue[2], cb: aDone };
            try { audio.currentTime = cue[1]; } catch (e) { }
            var p = audio.play(); if (p && p.catch) p.catch(function () { seg = null; aDone(); });
          };
          if (audio.dataset.url !== url) { audio.dataset.url = url; audio.src = url; audio.addEventListener("loadedmetadata", go, { once: true }); }
          else go();
        }).catch(aDone);
      }
      (function step() {
        if (tok !== talkTok) { txt.innerHTML = html; return res(); }
        n += 2;
        if (n >= plain.length || el.dataset.skip) { txt.innerHTML = html; typed = true; if (el.dataset.skip) { seg = null; try { audio.pause(); } catch (e) { } audioDone = true; } finish(); }
        else { txt.textContent = plain.slice(0, n); setTimeout(step, tick); }
      })();
    });
  }
  function talk(lines) {
    var tok = ++talkTok, i = 0;
    seg = null; try { audio.pause(); } catch (e) { }
    return (function next() {
      if (tok !== talkTok || i >= lines.length) return Promise.resolve();
      var l = lines[i++];
      return say(l[0], l[1], l[2], tok).then(next);
    })();
  }
  function spkHTML(who, hidden) {
    var nm = who === "A" ? aud().name + " · 主導稽核員" : (who === "C" ? "Allan · 輔導顧問" : "阿拉蕾 · AI 小助理");
    return '<div class="spk ' + who + '"' + (hidden ? " hidden" : "") + ' title="點一下可略過打字"><img src="' + face(who) + '" alt="' + nm + '"><div class="bub"><b>' + nm + '</b><div class="txt"></div></div></div>';
  }
  function talkHTML(withC) { return '<div class="talk">' + spkHTML("A") + spkHTML("R", true) + (withC ? spkHTML("C", true) : "") + "</div>"; }
  app.addEventListener("click", function (e) { var s = e.target.closest(".spk"); if (s) s.dataset.skip = "1"; });

  /* ---------- 拖拉工具：拖曳或「點選→點目標」皆可 ---------- */
  /* 拖曳中手指靠近畫面上下緣時自動捲動頁面（手機上目標常在畫面外） */
  var edgeY = null, edgeRaf = 0, edgeBox = null;
  function edgeScroll(y, box) {
    edgeY = y; if (box) edgeBox = box;
    if (edgeRaf || y == null) return;
    (function loop() {
      if (edgeY == null) { edgeRaf = 0; return; }
      var h = window.innerHeight, zone = Math.min(110, h * 0.22), dy = 0;
      if (edgeY < zone) dy = -Math.ceil((zone - edgeY) / 6) - 2;
      else if (edgeY > h - zone) dy = Math.ceil((edgeY - (h - zone)) / 6) + 2;
      /* 只在互動區的範圍內捲動，不會捲過頭 */
      if (dy && edgeBox) { var r = edgeBox.getBoundingClientRect(); if ((dy < 0 && r.top >= 96) || (dy > 0 && r.bottom <= h - 8)) dy = 0; }
      if (dy) window.scrollBy(0, dy);
      edgeRaf = requestAnimationFrame(loop);
    })();
  }
  function dragBoard(root, onDrop) {
    var selected = null, drag = null;
    function setSel(id) {
      selected = id;
      root.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("sel", c.dataset.chip === id); });
      root.classList.toggle("placing", !!id);
      var tip = root.querySelector(".tray-tip");
      if (tip) { var c = id && root.querySelector('.chip[data-chip="' + id + '"] b'); tip.textContent = c ? "已選取「" + c.textContent + "」，請點上方要放的位置" : ""; }
    }
    root.addEventListener("pointerdown", function (e) {
      var chip = e.target.closest(".chip");
      if (!chip || root.classList.contains("locked")) return;
      drag = { chip: chip, id: chip.dataset.chip, x: e.clientX, y: e.clientY, ghost: null, pid: e.pointerId };
    });
    window.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.pid) return;
      if (!drag.ghost) {
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 8) return;
        var r = drag.chip.getBoundingClientRect();
        drag.ghost = drag.chip.cloneNode(true);
        drag.ghost.classList.add("ghost");
        drag.ghost.style.width = r.width + "px";
        drag.ox = drag.x - r.left; drag.oy = drag.y - r.top;
        document.body.appendChild(drag.ghost);
        drag.chip.classList.add("dragging");
      }
      drag.ghost.style.transform = "translate(" + (e.clientX - drag.ox) + "px," + (e.clientY - drag.oy) + "px)";
      edgeScroll(e.clientY, root);
      var over = document.elementFromPoint(e.clientX, e.clientY);
      over = over && over.closest(".drop");
      root.querySelectorAll(".drop.over").forEach(function (d) { if (d !== over) d.classList.remove("over"); });
      if (over && root.contains(over)) over.classList.add("over");
    }, { passive: true });
    function end(e) {
      if (!drag || (e && e.pointerId !== drag.pid)) return;
      var d = drag; drag = null; edgeScroll(null);
      root.querySelectorAll(".drop.over").forEach(function (x) { x.classList.remove("over"); });
      if (!d.ghost) return;
      d.ghost.remove(); d.chip.classList.remove("dragging");
      d.chip.dataset.dragged = "1"; setTimeout(function () { delete d.chip.dataset.dragged; }, 0);
      var over = e && document.elementFromPoint(e.clientX, e.clientY);
      over = over && over.closest(".drop");
      if (over && root.contains(over)) { setSel(null); onDrop(d.id, over.dataset.drop); }
    }
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    root.addEventListener("click", function (e) {
      if (root.classList.contains("locked")) return;
      var chip = e.target.closest(".chip");
      if (chip) {
        if (chip.dataset.dragged) return;
        var host = chip.closest(".drop");
        // 已選取一個項目時，點到目標區內的其他項目，視為放進該目標區
        if (selected && selected !== chip.dataset.chip && host && host.dataset.drop !== "tray") { var sid = selected; setSel(null); onDrop(sid, host.dataset.drop); return; }
        setSel(selected === chip.dataset.chip ? null : chip.dataset.chip); return;
      }
      var drop = e.target.closest(".drop");
      if (drop && selected) { var id = selected; setSel(null); onDrop(id, drop.dataset.drop); }
    });
    return { clear: function () { setSel(null); } };
  }

  /* ---------- 題型 ---------- */
  var KIND = {};

  function optsHTML(opts, order, sel) {
    return '<div class="opts">' + order.map(function (oi, k) {
      return '<button class="opt' + (sel === oi ? " sel" : "") + '" data-o="' + oi + '"><span class="k">' + "ABCDE"[k] + "</span><span>" + opts[oi].a + "</span></button>";
    }).join("") + "</div>";
  }
  function bestOpt(opts) { return opts.slice().sort(function (a, b) { return a.lv - b.lv; })[0]; }
  function sceneImg(id) { return id && SC[id] ? '<figure class="shot">' + SC[id].svg + (SC[id].cap ? "<figcaption>" + SC[id].cap + "</figcaption>" : "") + "</figure>" : ""; }

  KIND.ask = function (it) {
    var sel = null, order = shuffle(it.opts.map(function (_, i) { return i; })), root;
    return {
      label: "你的回答（受稽方）",
      render: function (b) {
        root = b;
        b.innerHTML = sceneImg(it.img) + (it.card ? '<div class="sample">' + it.card + "</div>" : "") + optsHTML(it.opts, order, sel);
        b.querySelectorAll(".opt").forEach(function (o) {
          o.addEventListener("click", function () { if (b.classList.contains("locked")) return; sel = +o.dataset.o; b.querySelectorAll(".opt").forEach(function (x) { x.classList.toggle("sel", x === o); }); ctl.refresh(); });
        });
      },
      ready: function () { return sel != null; },
      submit: function () {
        var o = it.opts[sel], best = bestOpt(it.opts);
        root.querySelectorAll(".opt").forEach(function (x) { var oo = it.opts[+x.dataset.o]; if (oo === best) x.classList.add("best"); if (+x.dataset.o === sel && o !== best) x.classList.add("lv" + o.lv); });
        return {
          findings: o.lv ? [{ lv: o.lv, ref: it.ref, text: o.find, adv: it.good || strip(best.a) }] : [],
          lines: [{ lv: o.lv, html: o.lv ? o.find : "回答內容與證據符合要求。" }],
          allan: o.fb, mood: o.mood
        };
      }
    };
  };

  KIND.trace = function (it) {
    var i = 0, picks = [], sel = null, order, root;
    function newOrder() { order = shuffle(it.steps[i].opts.map(function (_, k) { return k; })); sel = null; }
    newOrder();
    function draw() {
      var done = picks.map(function (p, k) {
        var s = it.steps[k], o = s.opts[p];
        return '<div class="tr-done"><div class="tr-q">' + (k + 1) + ". " + s.q + '</div><div class="tr-a"><span class="stamp s' + o.lv + '">' + LV[o.lv].short + "</span>" + o.a + "</div></div>";
      }).join("");
      root.innerHTML = '<div class="sample">' + it.card + "</div>" + done +
        (i < it.steps.length ? '<div class="tr-cur"><div class="tr-q">追查 ' + (i + 1) + " / " + it.steps.length + "：" + it.steps[i].q + "</div>" + optsHTML(it.steps[i].opts, order, sel) + "</div>" : "");
      root.querySelectorAll(".opt").forEach(function (o) {
        o.addEventListener("click", function () { if (root.classList.contains("locked")) return; sel = +o.dataset.o; root.querySelectorAll(".opt").forEach(function (x) { x.classList.toggle("sel", x === o); }); ctl.refresh(); });
      });
    }
    return {
      label: "稽核軌跡追查：依序回答",
      render: function (b) { root = b; draw(); },
      ready: function () { return sel != null; },
      btn: function () { return i < it.steps.length - 1 ? "回答，繼續追查" : "回答"; },
      submit: function () {
        var s = it.steps[i], o = s.opts[sel];
        picks.push(sel); i++;
        if (i < it.steps.length) {
          newOrder(); draw(); ctl.refresh();
          talk([["A", tone(o.lv, o.fb) + " " + it.steps[i].q, "think"]].concat(it.steps[i].hint ? [["R", it.steps[i].hint, "explain"]] : []));
          return null;
        }
        draw();
        var findings = [], lines = [], worst = 0, last = o.fb;
        picks.forEach(function (p, k) {
          var st2 = it.steps[k], oo = st2.opts[p];
          if (oo.lv) findings.push({ lv: oo.lv, ref: st2.ref || it.ref, text: oo.find, adv: st2.good || strip(bestOpt(st2.opts).a) });
          lines.push({ lv: oo.lv, html: oo.lv ? oo.find : "追查 " + (k + 1) + "：證據符合。" });
          worst = Math.max(worst, oo.lv);
        });
        return { findings: findings, lines: lines, allan: tone(o.lv, last), toned: true };
      }
    };
  };

  KIND.match = function (it) {
    var at = {}, docs = shuffle(it.docs), root, dz;
    function draw() {
      var used = {}; Object.keys(at).forEach(function (s) { used[at[s]] = s; });
      function chip(d) { return '<button class="chip doc" data-chip="' + d.id + '"><b>' + d.name + "</b>" + (d.desc ? "<small>" + d.desc + "</small>" : "") + "</button>"; }
      root.innerHTML = '<div class="match"><div class="slots">' + it.slots.map(function (s, k) {
        var d = at[s.id] && it.docs.filter(function (x) { return x.id === at[s.id]; })[0];
        return '<div class="slot drop" data-drop="' + s.id + '"><div class="slot-q"><span class="no">' + (k + 1) + "</span>" + s.ask + '</div><div class="slot-a">' + (d ? chip(d) : '<span class="ph">把文件拖到這裡</span>') + "</div></div>";
      }).join("") + '</div><div class="tray drop" data-drop="tray"><div class="tray-h">文件櫃<span class="tray-how">拖到上方的要求，或先點文件、再點要求</span><span class="tray-tip"></span></div><div class="tray-b">' +
        docs.filter(function (d) { return !used[d.id]; }).map(chip).join("") + "</div></div></div>";
    }
    return {
      label: "證據配對：把正確的文件交給稽核員",
      render: function (b) {
        root = b; draw();
        dz = dragBoard(b, function (id, to) {
          Object.keys(at).forEach(function (s) { if (at[s] === id) delete at[s]; });
          if (to !== "tray") at[to] = id;
          draw(); ctl.refresh();
        });
      },
      ready: function () { return Object.keys(at).length > 0; },
      submit: function () {
        var findings = [], lines = [];
        it.slots.forEach(function (s) {
          var d = at[s.id], el = root.querySelector('.slot[data-drop="' + s.id + '"]'), lv, text;
          if (d && s.ok.indexOf(d) >= 0) { lv = 0; text = "「" + strip(s.ask) + "」證據符合。"; }
          else if (d && s.alt && s.alt[d]) { lv = s.alt[d].lv; text = s.alt[d].find; }
          else { lv = s.lv; text = d ? s.find : (s.none || s.find); }
          el.classList.add("r" + lv);
          var okDoc = it.docs.filter(function (x) { return x.id === s.ok[0]; })[0];
          if (lv) { findings.push({ lv: lv, ref: s.ref || it.ref, text: text, adv: s.good || "應能提供：" + okDoc.name + (okDoc.desc ? "（" + okDoc.desc + "）" : "") }); el.querySelector(".slot-a").insertAdjacentHTML("beforeend", '<div class="should">應提供：' + okDoc.name + "</div>"); }
          lines.push({ lv: lv, html: text });
        });
        return { findings: findings, lines: lines };
      }
    };
  };

  KIND.place = function (it) {
    var at = {}, chips = shuffle(it.chips), root;
    function chip(c) { return '<button class="chip" data-chip="' + c.id + '"><b>' + c.name + "</b>" + (c.desc ? "<small>" + c.desc + "</small>" : "") + "</button>"; }
    function draw() {
      root.innerHTML = '<div class="place ' + (it.layout || "") + '"><div class="zones">' + it.zones.map(function (z) {
        return '<div class="zone drop z-' + z.id + '" data-drop="' + z.id + '"><div class="zone-h"><b>' + z.name + "</b>" + (z.desc ? "<small>" + z.desc + "</small>" : "") + '</div><div class="zone-b">' +
          chips.filter(function (c) { return at[c.id] === z.id; }).map(chip).join("") + "</div></div>";
      }).join("") + '</div><div class="tray drop" data-drop="tray"><div class="tray-h">' + (it.trayName || "待配置項目") + '<span class="tray-how">拖到上方的區域，或先點項目、再點區域</span><span class="tray-tip"></span></div><div class="tray-b">' +
        chips.filter(function (c) { return !at[c.id]; }).map(chip).join("") + "</div></div></div>";
    }
    return {
      label: it.label || "拖拉配置",
      render: function (b) {
        root = b; draw();
        dragBoard(b, function (id, to) { if (to === "tray") delete at[id]; else at[id] = to; draw(); ctl.refresh(); });
      },
      ready: function () { return Object.keys(at).length === it.chips.length; },
      wait: "請把所有項目都配置完",
      submit: function () {
        var bad = [], lines = [], worst = 0, refs = {};
        it.chips.forEach(function (c) {
          var z = at[c.id], el = root.querySelector('.chip[data-chip="' + c.id + '"]'), lv = 0, text = "";
          if (c.ok.indexOf(z) < 0) {
            var alt = c.alt && c.alt[z];
            lv = alt ? alt.lv : c.lv; text = alt ? alt.find : c.find;
            bad.push(text); worst = Math.max(worst, lv); (c.ref || it.ref).forEach(function (r) { refs[r] = 1; });
            var okz = it.zones.filter(function (x) { return x.id === c.ok[0]; })[0];
            el.insertAdjacentHTML("beforeend", '<em class="should">→ ' + okz.name + "</em>");
            lines.push({ lv: lv, html: text });
          }
          el.classList.add("r" + lv);
        });
        if (!bad.length) lines.push({ lv: 0, html: "配置全部正確。" });
        return {
          findings: bad.length ? [{ lv: worst, ref: Object.keys(refs).sort(refSort), text: (it.findLead || "") + bad.join("；"), adv: it.good }] : [],
          lines: lines
        };
      }
    };
  };

  KIND.order = function (it) {
    var seq = shuffle(it.steps.map(function (_, i) { return i; })), root;
    if (seq.every(function (v, i) { return v === i; })) seq.reverse();
    function draw() {
      root.innerHTML = '<ol class="order">' + seq.map(function (si, k) {
        return '<li class="ord" data-k="' + k + '"><span class="grip" aria-hidden="true">⋮⋮</span><span class="ord-t">' + it.steps[si] + '</span><span class="ord-b"><button data-mv="-1" aria-label="上移"' + (k === 0 ? " disabled" : "") + '>▲</button><button data-mv="1" aria-label="下移"' + (k === seq.length - 1 ? " disabled" : "") + ">▼</button></span></li>";
      }).join("") + "</ol>";
    }
    function bind() {
      var drag = null;
      root.addEventListener("click", function (e) {
        var b = e.target.closest("[data-mv]"); if (!b || root.classList.contains("locked")) return;
        var k = +b.closest(".ord").dataset.k, j = k + (+b.dataset.mv);
        var t = seq[k]; seq[k] = seq[j]; seq[j] = t; draw();
      });
      root.addEventListener("pointerdown", function (e) {
        var li = e.target.closest(".ord"); if (!li || e.target.closest("button") || root.classList.contains("locked")) return;
        if (e.pointerType !== "mouse" && !e.target.closest(".grip")) return;
        drag = { k: +li.dataset.k, y: e.clientY, pid: e.pointerId, moved: false };
      });
      window.addEventListener("pointermove", function (e) {
        if (!drag || e.pointerId !== drag.pid) return;
        if (!drag.moved && Math.abs(e.clientY - drag.y) < 8) return;
        drag.moved = true;
        var items = root.querySelectorAll(".ord"), to = drag.k;
        items.forEach(function (li, i) { var r = li.getBoundingClientRect(); if (e.clientY > r.top + r.height / 2) to = Math.max(to, i); if (e.clientY < r.top + r.height / 2 && i < drag.k) to = Math.min(to, i); });
        items.forEach(function (li, i) { var r = li.getBoundingClientRect(); if (e.clientY >= r.top && e.clientY <= r.bottom) to = i; });
        edgeScroll(e.clientY, root);
        if (to !== drag.k) { var v = seq.splice(drag.k, 1)[0]; seq.splice(to, 0, v); drag.k = to; draw(); }
        var cur = root.querySelector('.ord[data-k="' + drag.k + '"]'); if (cur) cur.classList.add("dragging");
      }, { passive: true });
      function end() { edgeScroll(null); if (drag) { drag = null; root.querySelectorAll(".ord.dragging").forEach(function (x) { x.classList.remove("dragging"); }); } }
      window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
    }
    return {
      label: "流程排序：拖曳或用 ▲▼ 排出正確順序",
      render: function (b) { root = b; draw(); bind(); },
      ready: function () { return true; },
      submit: function () {
        var wrong = 0;
        root.querySelectorAll(".ord").forEach(function (li, k) { var ok = seq[k] === k; if (!ok) wrong++; li.classList.add(ok ? "r0" : "rx"); li.querySelector(".ord-b").innerHTML = ok ? "✓" : "應為第 " + (seq[k] + 1) + " 步"; });
        var lv = wrong === 0 ? 0 : (wrong <= (it.few || 2) ? it.lvFew : it.lvMany);
        var text = wrong === 0 ? "流程順序正確。" : (wrong <= (it.few || 2) ? it.findFew : it.findMany);
        return { findings: lv ? [{ lv: lv, ref: it.ref, text: text, adv: it.good || "正確順序：" + it.steps.map(function (s, i) { return (i + 1) + ". " + strip(s); }).join(" → ") }] : [], lines: [{ lv: lv, html: text }] };
      }
    };
  };

  function hotKind(isScreen) {
    return function (it) {
      var nIssue = it.hots.filter(function (h) { return h.issue; }).length;
      var fixed = {}, checked = {}, left = Math.max(nIssue, Math.min(it.hots.length - 1, it.budget + (aud().budget || 0))), root, log = [];
      function el(id) { return root.querySelector('[data-hot="' + id + '"]'); }
      function bar() {
        root.querySelector(".scene-bar").innerHTML = "<span>" + (it.task || "稽核員到場前，點選你認為有問題、要立刻處置的地方。") + '</span><b class="budget">剩餘處置次數 <i>' + left + "</i></b>";
        root.querySelector(".scene-log").innerHTML = log.length ? log.map(function (l) { return '<li class="' + l[0] + '">' + l[1] + "</li>"; }).join("") : '<li class="na">尚未處置任何項目。點錯沒問題的地方也會消耗次數，請判斷後再點。</li>';
      }
      function hit(h) {
        if (root.classList.contains("locked") || fixed[h.id] || checked[h.id]) return;
        if (left <= 0) { var b = root.querySelector(".budget"); b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake"); return; }
        left--;
        var e = el(h.id);
        if (h.issue) { fixed[h.id] = 1; e.classList.add("fixed"); if (isScreen && h.fixVal) e.querySelector(".tv").innerHTML = h.fixVal; log.unshift(["ok", "<b>已處置｜" + h.name + "</b>：" + h.fix]); }
        else { checked[h.id] = 1; e.classList.add("checked"); log.unshift(["na", "<b>無異常｜" + h.name + "</b>：" + h.ok]); }
        bar(); ctl.refresh();
      }
      return {
        label: isScreen ? "系統畫面檢視：點選需要處置的項目" : "現場巡檢：點選圖中需要處置的地方",
        render: function (b) {
          root = b;
          var inner = isScreen
            ? '<div class="screen"><div class="screen-h"><span class="led"></span>' + it.screen + '</div><div class="tiles">' + it.hots.map(function (h) {
              return '<button class="tile hot" data-hot="' + h.id + '"><span class="tl">' + h.name + '</span><span class="tv">' + h.val + "</span></button>";
            }).join("") + "</div></div>"
            : '<div class="scene">' + SC[it.scene].svg + "</div>";
          b.innerHTML = '<div class="scene-wrap"><div class="scene-bar"></div>' + inner + '<ul class="scene-log" aria-live="polite"></ul></div>';
          it.hots.forEach(function (h) {
            var e = el(h.id); if (!e) return;
            e.classList.add("hot");
            if (!isScreen) { e.setAttribute("tabindex", "0"); e.setAttribute("role", "button"); e.setAttribute("aria-label", h.name); }
            e.addEventListener("click", function () { hit(h); });
            e.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); hit(h); } });
          });
          bar();
        },
        ready: function () { return true; },
        btn: function () { return isScreen ? "把畫面交給稽核員查看" : "陪同稽核員查看現場"; },
        submit: function () {
          var findings = [], lines = [], nFixed = 0;
          it.hots.forEach(function (h) {
            if (!h.issue) return;
            if (fixed[h.id]) { nFixed++; return; }
            el(h.id).classList.add("missed");
            findings.push({ lv: h.lv, ref: h.ref || it.ref, text: h.find, adv: h.fix });
            lines.push({ lv: h.lv, html: "<b>" + h.name + "</b>：" + h.find });
          });
          if (nFixed) lines.unshift({ lv: 0, html: "稽核前已處置 " + nFixed + " 處，稽核員查看時符合要求。" });
          if (!findings.length && !nFixed) lines.push({ lv: 0, html: "現場符合要求。" });
          return { findings: findings, lines: lines };
        }
      };
    };
  }
  KIND.scene = hotKind(false);
  KIND.screen = hotKind(true);

  /* ---------- 判定 ---------- */
  function judge(items) {
    var c = [0, 0, 0, 0, 0], lv = 0;
    items.forEach(function (it) { it.findings.forEach(function (f) { c[f.lv]++; lv = Math.max(lv, f.lv); }); });
    var esc2 = false;
    if (lv === 3 && c[3] >= aud().esc) { lv = 4; esc2 = true; }
    return { lv: lv, counts: c, escalated: esc2, clean: items.filter(function (i) { return !i.findings.length; }).length, total: items.length };
  }
  function overall() {
    var c = [0, 0, 0, 0, 0], worst = 0, done = 0;
    AUD.processes.forEach(function (p) { var r = st.results[p.id]; if (!r) return; done++; worst = Math.max(worst, r.verdict.lv); r.verdict.counts.forEach(function (n, i) { c[i] += n; }); });
    return { counts: c, worst: worst, done: done, total: AUD.processes.length };
  }
  function tallyHTML(c) {
    return '<div class="tally">' + [4, 3, 2, 1].map(function (i) { return '<span class="tl' + i + (c[i] ? " on" : "") + '">' + LV[i].short + " <b>" + c[i] + "</b></span>"; }).join("") + "</div>";
  }

  /* ---------- 進行稽核 ---------- */
  var ctl = { refresh: function () { } };
  function runProcess(p) {
    var idx = 0, recs = [], cur = null, answered = false;
    function counts() { return judge(recs).counts; }
    function frame() {
      app.innerHTML = '<div class="wrap run">' +
        '<header class="run-head"><div><div class="eyebrow">稽核流程 ' + p.no + " / " + AUD.processes.length + " · " + p.where + '</div><h1>' + p.title + '</h1></div>' +
        '<div class="run-meta"><div class="dots">' + p.items.map(function (_, i) { return '<i data-i="' + i + '"></i>'; }).join("") + '</div><div id="tally"></div></div></header>' +
        talkHTML() +
        '<section class="card"><div class="card-h"><span class="topic" id="topic"></span><span class="refs" id="refs"></span></div><div class="kind"><img class="me" src="' + face("P") + '" alt=""><span><b>' + esc(playerName()) + '</b>（你）　<span id="kind"></span></span></div><div class="board" id="board"></div><div id="results"></div>' +
        '<div class="actions"><span class="wait" id="wait"></span><button class="btn primary" id="go"></button></div></section></div>';
      document.getElementById("go").addEventListener("click", onGo);
    }
    function dots() {
      app.querySelectorAll(".dots i").forEach(function (d, i) {
        d.className = i < recs.length ? "d" + recs[i].lv : (i === idx ? "cur" : "");
      });
      document.getElementById("tally").innerHTML = tallyHTML(counts());
    }
    function show() {
      var it = p.items[idx];
      answered = false;
      cur = KIND[it.t](it);
      document.getElementById("topic").textContent = (idx + 1) + ". " + it.topic;
      document.getElementById("refs").innerHTML = (it.ref || []).map(function (r) { return '<span class="ref" title="' + esc(CTRL[r] || "") + '">' + r + "</span>"; }).join("");
      document.getElementById("kind").textContent = cur.label;
      var b = document.getElementById("board"); b.className = "board k-" + it.t;
      document.getElementById("results").innerHTML = "";
      cur.render(b);
      ctl.refresh = refresh; refresh(); dots();
      var q = it.t === "trace" ? it.q + " " + it.steps[0].q : it.q;
      talk([["A", fill(q), it.mood || "think"]].concat(it.hint ? [["R", it.hint, it.rmood || "explain"]] : []));
      app.querySelector(".card").scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    function refresh() {
      var go = document.getElementById("go"), w = document.getElementById("wait");
      if (answered) { go.disabled = false; go.textContent = idx < p.items.length - 1 ? "下一個稽核項目 →" : "結束本流程，聽取判定 →"; w.textContent = ""; return; }
      var ok = cur.ready();
      go.disabled = !ok; go.textContent = cur.btn ? cur.btn() : "確定回答";
      w.textContent = ok ? "" : (cur.wait || "");
    }
    function onGo() {
      if (answered) { idx++; if (idx < p.items.length) show(); else finish(); return; }
      var it = p.items[idx], r = cur.submit();
      if (!r) return;
      answered = true;
      document.getElementById("board").classList.add("locked");
      var worst = r.findings.reduce(function (m, f) { return Math.max(m, f.lv); }, 0);
      recs.push({ id: it.id, topic: it.topic, ref: it.ref, lv: worst, findings: r.findings });
      document.getElementById("results").innerHTML = '<div class="results"><div class="res-h">稽核員紀錄</div><ul>' + r.lines.map(function (l) {
        return '<li><span class="stamp s' + l.lv + '">' + LV[l.lv].short + "</span><span>" + l.html + "</span></li>";
      }).join("") + '</ul><div class="adv">' + spkHTML("C") + (r.findings.length ? '<b>Allan 顧問整理：稽核員期待看到的作法</b>' + uniq(r.findings.map(function (f) { return f.adv; })).map(function (a) { return "<p>" + a + "</p>"; }).join("") : "") + "</div></div>";
      refresh(); dots();
      talk([["A", r.toned ? r.allan : tone(worst, r.allan || A_LINE[worst]), A_MOOD[worst]], ["C", pick(C_LINE[worst]), A_MOOD[worst] === "wink" ? "wink" : (worst >= 3 ? "point" : "smile")], ["R", (it.react && it.react[worst]) || pick(R_LINE[worst]), R_MOOD[worst]]]);
      document.getElementById("results").scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    function finish() {
      stopTalk();
      var v = judge(recs);
      st.results[p.id] = { at: Date.now(), items: recs, verdict: v, name: playerName(), auditor: aud().id, player: player().id };
      save();
      verdictView(p);
    }
    frame(); show();
  }
  function uniq(a) { var s = {}; return a.filter(function (x) { if (!x || s[x]) return false; s[x] = 1; return true; }); }

  /* ---------- 流程判定畫面 ---------- */
  function verdictSay(p, v) {
    if (v.lv === 0) return LN.verdictClean(p.title);
    if (v.lv === 4 && v.escalated) return "「" + p.title + "」累計 " + v.counts[3] + " 項次要缺失，已經不是偶發，而是系統性的問題，合併升級，判定為<b>重大缺失</b>。";
    if (v.lv === 4) return "「" + p.title + "」有 " + v.counts[4] + " 項重大缺失，這個流程判定為<b>重大缺失</b>。必須完成矯正並經確認，才能進入發證程序。";
    if (v.lv === 3) return "「" + p.title + "」有 " + v.counts[3] + " 項次要缺失，判定為<b>次要缺失</b>。請做根因分析並提出矯正措施計畫。";
    if (v.lv === 2) return "「" + p.title + "」沒有不符合，但有 " + v.counts[2] + " 項觀察項目，判定為<b>觀察項目</b>。下次稽核我會再確認。";
    return "「" + p.title + "」符合要求，我留了 " + v.counts[1] + " 項建議，判定為<b>建議項目</b>，供你們持續改善參考。";
  }
  function verdictView(p) {
    var r = st.results[p.id], v = r.verdict;
    app.innerHTML = '<div class="wrap verdict">' + talkHTML(true) +
      '<section class="card vcard"><div class="eyebrow">流程 ' + p.no + " 稽核結果判定</div><h1>" + p.title + '</h1>' +
      '<div class="bigstamp s' + v.lv + '"><span>' + LV[v.lv].name + "</span><small>" + LV[v.lv].en + "</small></div>" +
      tallyHTML(v.counts) + '<p class="note">' + v.total + " 個稽核項目中，" + v.clean + " 項無發現。" + (v.escalated ? "同一流程累計 " + aud(r.auditor).esc + " 項以上次要缺失，" + aud(r.auditor).name + "合併升級為重大缺失。" : "") + "</p>" +
      '<div class="row center"><a class="btn primary" href="#r-' + p.id + '">查看流程稽核報告</a><a class="btn" href="#map">回稽核行程</a><button class="btn" id="again">重新稽核本流程</button></div></section></div>';
    document.getElementById("again").addEventListener("click", function () { runProcess(p); });
    if (v.lv === 0) confetti();
    talk([["A", tone(v.lv, verdictSay(p, v))], ["C", C_VERDICT[v.lv], v.lv >= 3 ? "point" : "smile"], ["R", pick(R_LINE[v.lv]), R_MOOD[v.lv]]]);
    window.scrollTo(0, 0);
  }
  function confetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cv = document.createElement("canvas"); cv.className = "confetti"; cv.width = innerWidth; cv.height = innerHeight; document.body.appendChild(cv);
    var g = cv.getContext("2d"), cols = ["#c8102e", "#f2b705", "#0d6e66", "#3a35a0", "#16181d"], ps = [];
    for (var i = 0; i < 120; i++) ps.push({ x: cv.width / 2, y: cv.height * .35, vx: (Math.random() - .5) * 16, vy: -Math.random() * 13 - 3, r: Math.random() * 6.28, c: cols[i % 5], s: Math.random() * 7 + 4 });
    var t0 = performance.now();
    (function f(now) { g.clearRect(0, 0, cv.width, cv.height); ps.forEach(function (q) { q.x += q.vx; q.y += q.vy; q.vy += .4; q.r += .2; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = q.c; g.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2); g.restore(); }); if (now - t0 < 2200) requestAnimationFrame(f); else cv.remove(); })(t0);
  }

  /* ---------- 報告 ---------- */
  /* 稽核員圖像（簽章用）：轉成 data URL，下載的報告檔才能離線顯示 */
  var faceData = {};
  AUD.auditors.map(function (a) { return { id: a.id, src: "assets/aud-" + a.id + "-face.webp" }; }).concat(AUD.players.map(function (a) { return { id: "pl-" + a.id, src: "assets/pl-" + a.id + "-face.webp" }; })).forEach(function (a) {
    var im = new Image();
    im.onload = function () { try { var c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); faceData[a.id] = c.toDataURL("image/jpeg", 0.9); } catch (e) { } };
    im.src = a.src;
  });
  function licLine() { return window.LICENSE && window.licenseText ? esc(window.licenseText()) : ""; }
  function signBlock(r) {
    var a = aud(r.auditor), pid = r.player || player().id;
    return '<div class="rp-sign"><div><span>受稽方代表</span><img class="rp-seal me" src="' + (faceData["pl-" + pid] || "assets/pl-" + pid + "-face.webp") + '" alt="' + esc(r.name || playerName()) + ' 簽章"><b>' + esc(r.name || playerName()) + '</b><small>' + AUD.company.role + '</small></div><div><span>主導稽核員</span>' +
      '<img class="rp-seal" src="' + (faceData[a.id] || "assets/aud-" + a.id + "-face.webp") + '" alt="' + a.name + ' 簽章"><b>' + a.name + '</b><small>ISO/IEC 27001 主導稽核員</small></div></div>';
  }
  function reportHTML(p) {
    var r = st.results[p.id], v = r.verdict, n = 0;
    var rows = "";
    r.items.forEach(function (it) {
      it.findings.forEach(function (f) {
        n++;
        rows += '<tr><td class="mono">' + p.code + "-" + String(n).padStart(2, "0") + '</td><td><span class="stamp s' + f.lv + '">' + LV[f.lv].name + '</span></td><td class="mono">' + refText(f.ref) + "</td><td><b>" + esc(it.topic) + "</b><br>" + f.text + (f.adv ? '<div class="rp-adv">改善方向：' + f.adv + "</div>" : "") + "</td></tr>";
      });
    });
    var clean = r.items.filter(function (i) { return !i.findings.length; }).map(function (i) { return esc(i.topic); });
    return '<article class="report">' +
      '<header class="rp-head"><div><div class="eyebrow">ISO/IEC 27001:2022 第三方驗證稽核（模擬）</div><h1>流程稽核報告：' + p.title + '</h1></div><div class="bigstamp small s' + v.lv + '"><span>' + LV[v.lv].name + "</span><small>" + LV[v.lv].en + "</small></div></header>" +
      '<table class="rp-meta"><tr><th>受稽組織</th><td>' + AUD.company.name + "</td><th>稽核日期</th><td>" + fmtDate(r.at) + "</td></tr>" +
      "<tr><th>稽核流程</th><td>" + p.no + ". " + p.title + "</td><th>稽核地點</th><td>" + p.where + "</td></tr>" +
      "<tr><th>受稽人員</th><td>" + esc(r.name || playerName()) + "（" + AUD.company.role + "）、" + p.who + "；輔導顧問 Allan Lo 陪同</td><th>稽核員</th><td>" + aud(r.auditor).name + "（主導稽核員）</td></tr>" +
      "<tr><th>稽核準則</th><td colspan=\"3\">ISO/IEC 27001:2022（含 Amd 1:2024）、受稽組織 ISMS 文件、適用法規與契約要求</td></tr>" +
      '<tr><th>稽核範圍</th><td colspan="3">' + procRefs(p).map(function (x) { return '<span class="ref">' + x + "</span>"; }).join(" ") + "</td></tr></table>" +
      "<h2>一、稽核結果判定</h2><p>本流程共稽核 " + v.total + " 個項目，" + v.clean + " 項無發現；開立重大缺失 " + v.counts[4] + " 項、次要缺失 " + v.counts[3] + " 項、觀察項目 " + v.counts[2] + " 項、建議項目 " + v.counts[1] + " 項。" +
      "本流程判定為<b>「" + LV[v.lv].name + "」</b>。" + (v.escalated ? "（同一流程累計 " + aud(r.auditor).esc + " 項以上次要缺失，顯示為系統性問題，合併升級為重大缺失。）" : "") + "</p>" +
      "<p class=\"rp-say\">稽核員說明：" + strip(verdictSay(p, v)) + "</p>" +
      "<h2>二、稽核發現事項</h2>" + (rows ? '<div class="tblwrap"><table class="rp-find"><thead><tr><th>編號</th><th>等級</th><th>條文／控制項</th><th>發現事實與改善方向</th></tr></thead><tbody>' + rows + "</tbody></table></div>" : "<p>本流程無稽核發現事項。</p>") +
      "<h2>三、符合事項</h2><p>" + (clean.length ? "下列稽核項目經抽樣查證符合要求：" + clean.join("、") + "。" : "本流程每個稽核項目均有發現事項。") + "</p>" +
      "<h2>四、後續要求</h2><ul>" +
      (v.lv === 4 ? "<li>重大缺失：請於 90 天內完成矯正與矯正措施，並提交證據經稽核組確認（必要時現場複查），確認前不得進入發證程序。</li>" : "") +
      (v.counts[3] ? "<li>次要缺失：請於 30 天內提出根因分析與矯正措施計畫，執行有效性於下次稽核確認。</li>" : "") +
      (v.counts[2] ? "<li>觀察項目：不要求回覆，建議評估處理；下次稽核將再確認，惡化時可能開立缺失。</li>" : "") +
      (v.counts[1] ? "<li>建議項目：不要求回覆，供持續改善參考。</li>" : "") +
      (v.lv === 0 ? "<li>無後續要求，請維持現行作法。</li>" : "") + "</ul>" +
      signBlock(r) +
      '<footer class="rp-foot">' + (licLine() ? licLine() + "<br>" : "") + "本報告為教學模擬，稽核採抽樣方式進行，未發現不代表不存在缺失。<br>" + CREDIT + "　" + COPYRIGHT + "</footer></article>";
  }
  function conclusion(o) {
    if (o.done < o.total) return ["尚未完成", "還有 " + (o.total - o.done) + " 個流程未稽核，目前的結論僅供參考。"];
    var majors = AUD.processes.filter(function (p) { return st.results[p.id].verdict.lv === 4; }).length;
    if (majors) return ["不建議發證", "共有 " + majors + " 個流程判定為重大缺失。須於 90 天內完成矯正，並經稽核組複查確認後，才能進入發證程序。"];
    if (o.counts[3]) return ["有條件建議發證", "無重大缺失，但有 " + o.counts[3] + " 項次要缺失。於 30 天內提交矯正措施計畫並經稽核組接受後，建議發證。"];
    return ["建議發證", "所有流程均無不符合事項，稽核組將向驗證機構建議核發 ISO/IEC 27001:2022 證書。"];
  }
  function finalHTML() {
    var o = overall(), c = conclusion(o), at = 0;
    var rows = AUD.processes.map(function (p) {
      var r = st.results[p.id]; if (r) at = Math.max(at, r.at);
      return "<tr><td>" + p.no + "</td><td>" + p.title + "</td>" + (r ? '<td><span class="stamp s' + r.verdict.lv + '">' + LV[r.verdict.lv].name + "</span></td>" + [4, 3, 2, 1].map(function (i) { return '<td class="num">' + r.verdict.counts[i] + "</td>"; }).join("") : '<td colspan="5" class="muted">尚未稽核</td>') + "</tr>";
    }).join("");
    var finds = "";
    AUD.processes.forEach(function (p) {
      var r = st.results[p.id]; if (!r) return; var n = 0;
      r.items.forEach(function (it) { it.findings.forEach(function (f) { n++; if (f.lv >= 3) finds += '<tr><td class="mono">' + p.code + "-" + String(n).padStart(2, "0") + '</td><td><span class="stamp s' + f.lv + '">' + LV[f.lv].short + '</span></td><td class="mono">' + refText(f.ref) + "</td><td>" + f.text + "</td></tr>"; }); });
    });
    return '<article class="report">' +
      '<header class="rp-head"><div><div class="eyebrow">ISO/IEC 27001:2022 第三方驗證稽核（模擬）</div><h1>稽核總結報告</h1></div><div class="bigstamp small s' + (o.done < o.total ? 2 : (c[0] === "建議發證" ? 0 : (c[0] === "不建議發證" ? 4 : 3))) + '"><span>' + c[0] + "</span></div></header>" +
      '<table class="rp-meta"><tr><th>受稽組織</th><td>' + AUD.company.name + "</td><th>報告日期</th><td>" + fmtDate(at || Date.now()) + "</td></tr>" +
      "<tr><th>驗證範圍</th><td colspan=\"3\">" + AUD.company.scope + "</td></tr>" +
      "<tr><th>主導稽核員</th><td>" + aud().name + "</td><th>受稽方代表</th><td>" + esc(playerName()) + "（" + AUD.company.role + "）</td></tr>" +
      "<tr><th>稽核準則</th><td colspan=\"3\">ISO/IEC 27001:2022（含 Amd 1:2024）本文第 4～10 章及附錄 A 全部 93 項控制措施</td></tr></table>" +
      "<h2>一、稽核結論</h2><p><b>" + c[0] + "</b>：" + c[1] + "</p>" +
      "<p>已稽核 " + o.done + " / " + o.total + " 個流程，累計重大缺失 " + o.counts[4] + " 項、次要缺失 " + o.counts[3] + " 項、觀察項目 " + o.counts[2] + " 項、建議項目 " + o.counts[1] + " 項。</p>" +
      '<h2>二、各流程稽核結果</h2><div class="tblwrap"><table class="rp-find"><thead><tr><th>#</th><th>稽核流程</th><th>判定</th><th>重大</th><th>次要</th><th>觀察</th><th>建議</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      "<h2>三、不符合事項彙總</h2>" + (finds ? '<div class="tblwrap"><table class="rp-find"><thead><tr><th>編號</th><th>等級</th><th>條文／控制項</th><th>發現事實</th></tr></thead><tbody>' + finds + "</tbody></table></div>" : "<p>無不符合事項。</p>") +
      "<h2>四、發現事項分級定義</h2><ul>" + [4, 3, 2, 1, 0].map(function (i) { return "<li><b>" + LV[i].name + "</b>：" + LV_DEF[i] + "</li>"; }).join("") + "<li>同一流程累計 " + aud().esc + " 項以上次要缺失，視為系統性問題，合併升級為重大缺失（本次主導稽核員 " + aud().name + " 之判定原則）。</li></ul>" +
      signBlock({ name: playerName(), auditor: aud().id }) +
      '<footer class="rp-foot">' + (licLine() ? licLine() + "<br>" : "") + "本報告為教學模擬，稽核採抽樣方式進行，未發現不代表不存在缺失。<br>" + CREDIT + "　" + COPYRIGHT + "</footer></article>";
  }
  var RP_CSS = "body{font-family:'Noto Sans TC','Microsoft JhengHei',sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#16181d;line-height:1.7}h1{font-size:22px;margin:0}h2{font-size:16px;border-bottom:2px solid #16181d;padding-bottom:2px;margin:20px 0 8px}table{border-collapse:collapse;width:100%;font-size:13.5px}th,td{border:1px solid #c9cdd6;padding:5px 8px;text-align:left;vertical-align:top}th{background:#f1f2f5;white-space:nowrap}.rp-head{display:flex;justify-content:space-between;gap:16px;align-items:center;border-bottom:3px solid #16181d;padding-bottom:10px;margin-bottom:12px}.eyebrow{font-size:12px;letter-spacing:.1em;color:#c8102e;font-weight:700}.stamp{display:inline-block;border:2px solid;border-radius:5px;padding:0 6px;font-weight:700;font-size:12px;white-space:nowrap}.bigstamp{border:4px double;border-radius:10px;padding:6px 16px;text-align:center;font-weight:900;font-size:20px;transform:rotate(-4deg)}.bigstamp small{display:block;font-size:10px;letter-spacing:.1em}.s0{color:#157a3c}.s1{color:#2a62b8}.s2{color:#a85107}.s3{color:#c8102e}.s4{color:#fff;background:#c8102e;border-color:#c8102e}.bigstamp.s4{color:#c8102e;background:none}.ref{display:inline-block;font-family:monospace;font-size:12px;border:1px solid #c9cdd6;border-radius:4px;padding:0 4px;margin:1px}.mono{font-family:monospace;white-space:nowrap}.num{text-align:center}.rp-adv{margin-top:4px;color:#0d6e66;font-size:13px}.rp-say{background:#f4f5f7;padding:8px 12px;border-radius:6px}.rp-sign{display:flex;justify-content:space-around;gap:20px;margin-top:28px;text-align:center}.rp-sign div{display:grid;gap:2px;justify-items:center;min-width:200px}.rp-sign span{font-size:12px;color:#5a6170}.rp-seal{width:84px;height:84px;border-radius:50%;border:3px double #c8102e;object-fit:cover}.rp-seal.me{border-color:#16181d}.rp-sign em{font-family:'LXGW WenKai TC',cursive;font-style:normal;font-size:28px;line-height:1.2}.rp-sign b{border-top:1.5px solid #16181d;padding-top:4px;min-width:180px}.rp-sign small{color:#5a6170}.rp-foot{margin-top:24px;font-size:11.5px;color:#5a6170;text-align:center}.muted{color:#888}";
  function download(name, html) {
    var blob = new Blob(['<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><title>' + esc(name) + "</title><style>" + RP_CSS + "</style></head><body>" + html + "</body></html>"], { type: "text/html;charset=utf-8" });
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name + ".html"; document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 3000);
  }
  function reportView(html, name, back) {
    stopTalk();
    app.innerHTML = '<div class="wrap"><div class="row rp-actions">' + back + '<span class="grow"></span><button class="btn" id="rpPrint">列印 / 另存 PDF</button><button class="btn" id="rpDl">下載報告（HTML）</button></div>' + html + "</div>";
    /* 被嵌入（如 Google 協作平台）時，沙箱會擋下載與列印：改開新視窗處理 */
    var FS = window.FrameSafe;
    function viaWindow(action, btn) { if (!FS.openDoc({ title: name, css: RP_CSS, html: html, filename: name, action: action })) FS.blockedNotice(btn); }
    document.getElementById("rpPrint").addEventListener("click", function () {
      if (FS && FS.framed) return viaWindow("print", this);
      document.getElementById("printArea").innerHTML = html; window.print();
    });
    document.getElementById("rpDl").addEventListener("click", function () {
      if (FS && FS.framed) return viaWindow("download", this);
      download(name, html);
    });
    window.scrollTo(0, 0);
  }

  /* ---------- 畫面：首頁、開場、行程、流程說明、涵蓋表、總結 ---------- */
  function homeView() {
    stopTalk();
    var o = overall(), selP = st.player, selA = st.auditor;
    function cards(list, kind, sel) {
      return list.map(function (c) {
        return '<button type="button" class="pick' + (sel === c.id ? " on" : "") + '" data-' + kind + '="' + c.id + '" aria-pressed="' + (sel === c.id) + '"><img src="assets/' + (kind === "pl" ? "pl-" : "aud-") + c.id + '-face.webp" alt=""><span class="pick-b"><span class="pick-n">' + c.name + '</span><span class="pick-t">' + c.tag + '</span><span class="pick-d">' + c.desc + "</span></span></button>";
      }).join("");
    }
    app.innerHTML = '<div class="wrap home">' +
      '<section class="hero"><figure class="who"><img src="assets/allan.webp" alt="輔導顧問 Allan" width="560" height="651"><figcaption>輔導顧問 Allan</figcaption></figure>' +
      '<div class="copy"><div class="eyebrow">ISO/IEC 27001:2022 稽核互動遊戲</div><h1>ISMS 稽核實戰</h1>' +
      "<p>稽核員來了！你是受稽方的窗口，稽核員會一個流程一個流程地查。回答提問、交出證據、陪同巡視機房與網路架構，每個流程結束當場判定結果並產生稽核報告。Allan 顧問會在每一項之後講評，阿拉蕾在旁邊幫腔。</p>" +
      '<div class="stats"><span><b>' + AUD.processes.length + "</b> 個稽核流程</span><span><b>" + AUD.processes.reduce(function (s, p) { return s + p.items.length; }, 0) + "</b> 個稽核項目</span><span>本文 4～10 章＋附錄 A <b>93</b> 項全涵蓋</span></div></div>" +
      '<figure class="who"><img src="assets/arale.webp" alt="AI 小助理阿拉蕾" width="440" height="623"><figcaption>AI 小助理 阿拉蕾</figcaption></figure></section>' +
      '<section class="choose"><h2>1. 選擇你的角色（受稽方）</h2><p class="note">' + AUD.company.name + " " + AUD.company.role + '，本次稽核的受稽窗口。</p><div class="picks two">' + cards(AUD.players, "pl", selP) + "</div>" +
      '<h2>2. 選擇稽核員</h2><p class="note">三位稽核員對同一件事實開立的等級相同，差別在語氣、現場巡檢的處置次數，以及幾項次要缺失會合併升級為重大缺失。</p><div class="picks three">' + cards(AUD.auditors, "aud", selA) + "</div>" +
      '<div class="row center"><span class="wait" id="pickWait"></span><button class="btn primary" id="startBtn"></button></div><div id="pickBox"></div></section>' +
      '<section class="brief"><div><h2>受稽組織</h2><p><b>' + AUD.company.name + "</b>　" + AUD.company.about + "</p><p><b>驗證範圍：</b>" + AUD.company.scope + "</p></div>" +
      "<div><h2>怎麼玩</h2><ul><li>題型有問答、稽核軌跡追查、證據拖拉配對、分區拖拉配置、流程排序、<b>現場圖巡檢</b>（廠區、機房、辦公區、網路架構圖）與<b>系統畫面檢視</b>。</li><li>每個回答與處置都會成為稽核證據，稽核員依此判定：重大缺失、次要缺失、觀察項目、建議項目、無稽核發現。</li><li>阿拉蕾會提醒你稽核員想看什麼；每一項結束後，Allan 顧問會告訴你該怎麼改善。</li></ul></div></section>" +
      '<section class="levels"><h2>稽核發現分級</h2><div class="lvgrid">' + [4, 3, 2, 1, 0].map(function (i) { return '<div><span class="stamp s' + i + '">' + LV[i].name + "</span><p>" + LV_DEF[i] + "</p></div>"; }).join("") + "</div></section></div>";
    var btn = document.getElementById("startBtn");
    function sync() {
      app.querySelectorAll(".pick").forEach(function (b) {
        var on = b.dataset.pl ? b.dataset.pl === selP : b.dataset.aud === selA;
        b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
      });
      btn.disabled = !(selP && selA);
      btn.textContent = o.done && selA === st.auditor ? "繼續稽核" : "開始稽核";
      document.getElementById("pickWait").textContent = selP && selA ? player(selP).name + " × " + aud(selA).name : "請先選擇角色與稽核員";
    }
    app.querySelectorAll(".pick").forEach(function (b) {
      b.addEventListener("click", function () { if (b.dataset.pl) selP = b.dataset.pl; else selA = b.dataset.aud; document.getElementById("pickBox").innerHTML = ""; sync(); });
    });
    function go(reset) {
      if (reset) { st.results = {}; st.opened = false; }
      st.player = selP; st.auditor = selA; save();
      location.hash = st.opened ? "map" : "open";
    }
    btn.addEventListener("click", function () {
      if (o.done && st.auditor && selA !== st.auditor) {
        document.getElementById("pickBox").innerHTML = '<div class="confirm">已有 ' + o.done + " 個流程由「" + aud().name + "」稽核完成。更換稽核員會清除這些結果，重新開始。<button class=\"btn small primary\" id=\"chgYes\">更換並重新開始</button><button class=\"btn small\" id=\"chgNo\">取消</button></div>";
        document.getElementById("chgYes").addEventListener("click", function () { go(true); });
        document.getElementById("chgNo").addEventListener("click", function () { selA = st.auditor; document.getElementById("pickBox").innerHTML = ""; sync(); });
        return;
      }
      go(false);
    });
    sync();
  }
  function dialogView(title, lines, btnText, next) {
    var i = 0;
    app.innerHTML = '<div class="wrap dialog"><div class="eyebrow">' + title + "</div>" + talkHTML(true) + '<div class="row center"><button class="btn primary" id="dnext"></button><button class="btn small" id="dskip">略過</button></div></div>';
    var b = document.getElementById("dnext");
    function step() {
      if (i >= lines.length) return next();
      var l = lines[i++];
      b.textContent = i >= lines.length ? btnText : "繼續 ▶";
      talk([[l[0], fill(l[1]), l[2]]]);
    }
    b.addEventListener("click", step);
    document.getElementById("dskip").addEventListener("click", next);
    step();
  }
  function mapView() {
    stopTalk();
    var o = overall(), days = {};
    AUD.processes.forEach(function (p) { (days[p.day] = days[p.day] || []).push(p); });
    app.innerHTML = '<div class="wrap map"><header class="map-head"><div><div class="eyebrow">' + AUD.company.name + ' · 第二階段稽核</div><h1>稽核行程表</h1></div><div class="map-sum"><b>' + o.done + " / " + o.total + "</b> 個流程已稽核" + tallyHTML(o.counts) + "</div></header>" +
      Object.keys(days).map(function (d) {
        return '<h2 class="day">' + d + '</h2><div class="pgrid">' + days[d].map(function (p) {
          var r = st.results[p.id];
          return '<a class="pcard' + (r ? " done" : "") + '" href="#p-' + p.id + '"><div class="pc-top"><span class="pno">' + String(p.no).padStart(2, "0") + '</span><span class="ptime">' + p.time + "</span></div><h3>" + p.title + '</h3><p>' + p.sub + '</p><div class="pc-bot"><span class="pwhere">' + p.where + "</span>" + (r ? '<span class="stamp s' + r.verdict.lv + '">' + LV[r.verdict.lv].name + "</span>" : '<span class="todo">待稽核</span>') + "</div></a>";
        }).join("") + "</div>";
      }).join("") +
      '<div class="row center map-end"><a class="btn primary" href="#final">結束會議與稽核總結報告</a><a class="btn" href="#coverage">控制項涵蓋表</a><button class="btn small" id="reset">清除全部紀錄重新開始</button></div><div id="resetBox"></div></div>';
    document.getElementById("reset").addEventListener("click", function () {
      document.getElementById("resetBox").innerHTML = '<div class="confirm">確定要清除所有流程的稽核結果嗎？<button class="btn small primary" id="resetYes">確定清除</button><button class="btn small" id="resetNo">取消</button></div>';
      document.getElementById("resetYes").addEventListener("click", function () { st.results = {}; st.opened = false; save(); location.hash = "home"; });
      document.getElementById("resetNo").addEventListener("click", function () { document.getElementById("resetBox").innerHTML = ""; });
    });
    window.scrollTo(0, 0);
  }
  var KIND_NAME = { ask: "問答", trace: "軌跡追查", match: "證據配對", place: "拖拉配置", order: "流程排序", scene: "現場巡檢", screen: "畫面檢視" };
  function briefView(p) {
    stopTalk();
    var r = st.results[p.id], kinds = {};
    p.items.forEach(function (it) { kinds[KIND_NAME[it.t]] = (kinds[KIND_NAME[it.t]] || 0) + 1; });
    app.innerHTML = '<div class="wrap brief-p">' + talkHTML() +
      '<section class="card"><div class="eyebrow">稽核流程 ' + p.no + " / " + AUD.processes.length + " · " + p.day + " " + p.time + "</div><h1>" + p.title + "</h1><p>" + p.sub + "</p>" +
      '<table class="rp-meta"><tr><th>稽核地點</th><td>' + p.where + "</td></tr><tr><th>稽核員</th><td>" + aud().name + "（" + aud().tag + "）</td></tr><tr><th>受稽人員</th><td>" + esc(playerName()) + "（你，" + AUD.company.role + "）、" + p.who + "；輔導顧問 Allan 陪同</td></tr>" +
      "<tr><th>稽核方式</th><td>" + Object.keys(kinds).map(function (k) { return k + " × " + kinds[k]; }).join("、") + "（共 " + p.items.length + " 項）</td></tr>" +
      '<tr><th>涵蓋條文<br>與控制項</th><td>' + procRefs(p).map(function (x) { return '<span class="ref" title="' + esc(CTRL[x] || "") + '">' + x + " " + (CTRL[x] || "") + "</span>"; }).join(" ") + "</td></tr></table>" +
      (r ? '<p class="note">上次稽核（' + fmtDate(r.at) + '）判定：<span class="stamp s' + r.verdict.lv + '">' + LV[r.verdict.lv].name + "</span>　重新稽核會覆蓋上次結果。</p>" : "") +
      '<div class="row"><button class="btn primary" id="startP">' + (r ? "重新稽核本流程" : "開始稽核本流程") + "</button>" + (r ? '<a class="btn" href="#r-' + p.id + '">查看上次報告</a>' : "") + '<a class="btn" href="#map">回稽核行程</a></div></section></div>';
    document.getElementById("startP").addEventListener("click", function () { runProcess(p); window.scrollTo(0, 0); });
    talk(p.intro.map(function (l) { return [l[0], fill(l[1]), l[2]]; }));
    window.scrollTo(0, 0);
  }
  function coverageView() {
    stopTalk();
    var map = {};
    AUD.processes.forEach(function (p) {
      p.items.forEach(function (it) {
        var refs = {}; (it.ref || []).forEach(function (r) { refs[r] = 1; });
        ["steps", "slots", "chips", "hots"].forEach(function (k) { (it[k] || []).forEach(function (s) { (s.ref || []).forEach(function (r) { refs[r] = 1; }); }); });
        Object.keys(refs).forEach(function (r) { (map[r] = map[r] || []).push({ p: p, it: it }); });
      });
    });
    var ids = Object.keys(CTRL).sort(refSort), miss = ids.filter(function (x) { return !map[x]; });
    function group(title, f) {
      return "<h2>" + title + '</h2><div class="tblwrap"><table class="rp-find cov"><thead><tr><th>條文／控制項</th><th>名稱</th><th>稽核流程與項目</th></tr></thead><tbody>' + ids.filter(f).map(function (x) {
        return '<tr><td class="mono">' + x + "</td><td>" + CTRL[x] + "</td><td>" + (map[x] ? map[x].map(function (m) { return '<a href="#p-' + m.p.id + '">' + m.p.no + ". " + m.p.title + "</a>｜" + esc(m.it.topic) + '<span class="kindtag">' + KIND_NAME[m.it.t] + "</span>"; }).join("<br>") : '<b class="s3">未涵蓋</b>') + "</td></tr>";
      }).join("") + "</tbody></table></div>";
    }
    app.innerHTML = '<div class="wrap"><div class="eyebrow">ISO/IEC 27001:2022</div><h1>控制項涵蓋表</h1><p>本文第 4～10 章共 ' + ids.filter(function (x) { return x[0] !== "A"; }).length + " 個條款、附錄 A 共 " + ids.filter(function (x) { return x[0] === "A"; }).length + " 項控制措施，" + (miss.length ? "尚有 " + miss.length + " 項未涵蓋。" : "<b>全部涵蓋</b>在 " + AUD.processes.length + " 個稽核流程中。") + '</p><div class="row"><a class="btn" href="#map">回稽核行程</a></div>' +
      group("本文（管理面）", function (x) { return x[0] !== "A"; }) +
      group("A.5 組織控制措施", function (x) { return x.indexOf("A.5.") === 0; }) + group("A.6 人員控制措施", function (x) { return x.indexOf("A.6.") === 0; }) +
      group("A.7 實體控制措施", function (x) { return x.indexOf("A.7.") === 0; }) + group("A.8 技術控制措施", function (x) { return x.indexOf("A.8.") === 0; }) + "</div>";
    window.scrollTo(0, 0);
  }
  function finalView() {
    var o = overall(), c = conclusion(o), fk = c[0] === "建議發證" ? "ok" : (c[0] === "不建議發證" ? "no" : "cond");
    var lines = o.done < o.total
      ? [["A", "還有 " + (o.total - o.done) + " 個流程沒稽核完，我先給你目前的彙總，正式結論要等全部流程稽核完成。"], ["R", LN.FINAL.R.unfinished, "fight"]]
      : AUD.closing.concat([["A", tone(fk === "ok" ? 0 : (fk === "no" ? 4 : 3), fk === "ok" ? LN.FINAL.A_ok : "稽核結論：<b>" + c[0] + "</b>。" + c[1])],
        ["C", LN.FINAL.C[fk], fk === "ok" ? "laugh" : "point"], ["R", LN.FINAL.R[fk], fk === "ok" ? "laugh" : (fk === "no" ? "sad" : "fight")]]);
    dialogView("結束會議", lines, "查看稽核總結報告", function () {
      reportView(finalHTML(), "ISMS稽核總結報告_" + AUD.company.short, '<a class="btn" href="#map">← 回稽核行程</a>');
      if (o.done === o.total && c[0] === "建議發證") confetti();
    });
  }

  /* ---------- 路由 ---------- */
  function route() {
    var h = (location.hash || "#home").slice(1), p;
    if (!st.player || !st.auditor) { if (h !== "home" && h !== "coverage") { location.hash = "home"; return; } }
    if (h === "open") return dialogView("開場會議", AUD.opening, "前往稽核行程表", function () { st.opened = true; save(); location.hash = "map"; });
    if (h === "map") return mapView();
    if (h === "coverage") return coverageView();
    if (h === "final") return finalView();
    if (h.indexOf("p-") === 0 && (p = proc(h.slice(2)))) return briefView(p);
    if (h.indexOf("r-") === 0 && (p = proc(h.slice(2))) && st.results[p.id]) return reportView(reportHTML(p), "ISMS流程稽核報告_" + p.no + "_" + p.title, '<a class="btn" href="#map">← 回稽核行程</a><a class="btn" href="#p-' + p.id + '">重新稽核</a>');
    homeView();
  }
  window.addEventListener("hashchange", route);

  var mb = document.getElementById("muteBtn");
  if (mb && hasVoice()) {
    mb.hidden = false;
    var syncMute = function () { mb.textContent = st.mute ? "🔇" : "🔊"; mb.setAttribute("aria-pressed", st.mute ? "true" : "false"); mb.title = st.mute ? "語音已關閉" : "語音已開啟"; };
    syncMute();
    mb.addEventListener("click", function () { st.mute = !st.mute; save(); syncMute(); if (st.mute) { try { audio.pause(); } catch (e) { } } });
  }
  var vb = document.getElementById("voiceBtn");
  if (vb && ALLAN) {
    vb.hidden = false;
    var syncVoice = function () { vb.textContent = st.yunjhe ? "Allan：雲哲語音 ⇄" : "Allan：本人聲音 ⇄"; vb.title = "切換 Allan 顧問的聲音（目前：" + (st.yunjhe ? "雲哲系統語音" : "Allan 本人聲音") + "）"; };
    syncVoice();
    vb.addEventListener("click", function () { st.yunjhe = !st.yunjhe; save(); syncVoice(); });
  }
  route();
})();
