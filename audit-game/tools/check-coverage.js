// 檢查稽核流程內容：node audit-game/tools/check-coverage.js
// 1) 本文 4～10 章與附錄 A 93 項是否全部被涵蓋 2) 題目資料結構是否完整 3) 現場圖熱點是否對得上
const vm = require("vm"), fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../js");
const ctx = { window: {} }; ctx.window.window = ctx.window; vm.createContext(ctx);
const run = f => vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8").replace(/^window\.AUDIT = /m, "window.AUDIT = ").replace(/\bAUDIT\.processes/g, "window.AUDIT.processes"), ctx);
["controls.js", "scenes.js", "data-1.js", "data-2.js", "data-3.js"].forEach(run);
const { AUDIT, CONTROLS, SCENES } = ctx.window;
const errs = [], cover = {}, kinds = {};
let nItems = 0;
const mark = (refs, where) => (refs || []).forEach(r => { if (!CONTROLS[r]) errs.push(`${where}: 不存在的條文 ${r}`); (cover[r] = cover[r] || []).push(where); });
const lvOK = o => Number.isInteger(o.lv) && o.lv >= 0 && o.lv <= 4;
for (const p of AUDIT.processes) {
  for (const it of p.items) {
    nItems++; kinds[it.t] = (kinds[it.t] || 0) + 1;
    const w = `${p.id}/${it.id}`;
    if (!it.topic || !it.q || !it.ref || !it.ref.length) errs.push(`${w}: 缺 topic/q/ref`);
    mark(it.ref, w);
    const chkOpts = (opts, ww) => {
      if (!opts.some(o => o.lv === 0)) errs.push(`${ww}: 沒有「無發現」的選項`);
      opts.forEach((o, i) => { if (!lvOK(o) || !o.a || !o.fb) errs.push(`${ww} 選項${i}: 缺 a/fb/lv`); if (o.lv > 0 && !o.find) errs.push(`${ww} 選項${i}: 有發現但缺 find`); });
    };
    if (it.t === "ask") chkOpts(it.opts, w);
    else if (it.t === "trace") { if (!it.card) errs.push(`${w}: 缺 card`); it.steps.forEach((s, i) => { chkOpts(s.opts, `${w}#${i}`); mark(s.ref, w); }); }
    else if (it.t === "match") {
      const ids = new Set(it.docs.map(d => d.id));
      it.slots.forEach(s => { mark(s.ref, w); s.ok.forEach(d => ids.has(d) || errs.push(`${w}/${s.id}: 找不到文件 ${d}`)); Object.keys(s.alt || {}).forEach(d => ids.has(d) || errs.push(`${w}/${s.id}: alt 找不到文件 ${d}`)); if (!lvOK(s) || !s.find) errs.push(`${w}/${s.id}: 缺 lv/find`); });
    } else if (it.t === "place") {
      const z = new Set(it.zones.map(x => x.id));
      it.chips.forEach(c => { mark(c.ref, w); c.ok.forEach(x => z.has(x) || errs.push(`${w}/${c.id}: 找不到區域 ${x}`)); Object.keys(c.alt || {}).forEach(x => z.has(x) || errs.push(`${w}/${c.id}: alt 找不到區域 ${x}`)); if (!lvOK(c) || !c.find) errs.push(`${w}/${c.id}: 缺 lv/find`); });
    } else if (it.t === "order") { if (!it.findFew || !it.findMany || !lvOK({ lv: it.lvFew }) || !lvOK({ lv: it.lvMany })) errs.push(`${w}: order 缺設定`); }
    else if (it.t === "scene" || it.t === "screen") {
      const issues = it.hots.filter(h => h.issue);
      if (it.budget < issues.length) errs.push(`${w}: 處置次數 ${it.budget} 少於問題數 ${issues.length}`);
      if (it.budget >= it.hots.length) errs.push(`${w}: 處置次數足以全點，失去判斷意義`);
      it.hots.forEach(h => { mark(h.ref, w); if (h.issue && (!lvOK(h) || !h.find || !h.fix)) errs.push(`${w}/${h.id}: 缺 lv/find/fix`); if (!h.issue && !h.ok) errs.push(`${w}/${h.id}: 缺 ok`); if (it.t === "screen" && !h.val) errs.push(`${w}/${h.id}: 缺 val`); });
      if (it.t === "scene") { const svg = (SCENES[it.scene] || {}).svg || ""; if (!svg) errs.push(`${w}: 找不到場景 ${it.scene}`); it.hots.forEach(h => svg.includes(`data-hot="${h.id}"`) || errs.push(`${w}: 場景缺熱點 ${h.id}`)); (svg.match(/data-hot="([^"]+)"/g) || []).forEach(m => { const id = m.slice(10, -1); it.hots.some(h => h.id === id) || errs.push(`${w}: 場景熱點 ${id} 沒有對應資料`); }); }
    } else errs.push(`${w}: 未知題型 ${it.t}`);
    if (it.img && !SCENES[it.img]) errs.push(`${w}: 找不到圖片 ${it.img}`);
  }
}
const all = Object.keys(CONTROLS), miss = all.filter(c => !cover[c]);
console.log(`流程 ${AUDIT.processes.length} 個、稽核項目 ${nItems} 個`, kinds);
console.log(`條文與控制項 ${all.length} 項（本文 ${all.filter(c => c[0] !== "A").length}、附錄 A ${all.filter(c => c[0] === "A").length}），已涵蓋 ${all.length - miss.length} 項`);
if (miss.length) console.log("未涵蓋：", miss.join(", "));
if (errs.length) console.log("資料問題：\n  " + errs.join("\n  "));
process.exit(miss.length || errs.length ? 1 : 0);
