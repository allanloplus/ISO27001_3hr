// 列出遊戲所有會說出口的台詞，產生語音腳本：node audit-game/tools/build-voice.js > audit-game/tools/voice-script.json
// 之後執行 python3 audit-game/tools/gen_voice.py 合成語音並產生 audio/manifest.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../js");
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ["scenes.js", "data-1.js", "data-2.js", "data-3.js"])
  vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8").replace(/\bAUDIT\.processes/g, "window.AUDIT.processes"), ctx);
const AUD = ctx.window.AUDIT, LN = require("../js/lines.js"), PS = require("../../js/play-script.js");

// 各角色的語音設定。全部使用台灣口音：Allan 與阿拉蕾沿用課程動畫版；
// 三位稽核員與 Allan 同為台灣男聲（YunJhe），以音高與語速區分。
const VOICES = {
  "A:devil": { voice: "zh-TW-YunJheNeural", pitch: "-20Hz", rate: "-8%" },   // 大魔王：低沉、慢、有壓迫感
  "A:fair": { voice: "zh-TW-YunJheNeural", pitch: "+10Hz", rate: "-3%" },    // 公正阿直：清楚平穩
  "A:nice": { voice: "zh-TW-YunJheNeural", pitch: "+22Hz", rate: "+5%" },    // 好先生：明亮輕快
  "C": { voice: "zh-TW-YunJheNeural", pitch: "-2Hz", rate: "+0%" },          // Allan 顧問（與課程相同）
  "R": { voice: "zh-TW-HsiaoYuNeural", pitch: "+55Hz", rate: "+6%" }         // 阿拉蕾（與課程相同）
};
const groups = {}, seen = {};
function speak(html) { return PS.speakify(html).replace(/（小聲）/g, "").replace(/[（(]吞口水[）)]/g, ""); }
function add(file, who, html) {
  const key = LN.key(who, html);
  if (seen[key]) return; seen[key] = 1;
  (groups[file] = groups[file] || { who, items: [] }).items.push({ key, speak: speak(html) });
}
const names = AUD.players.map(p => p.name);
const fillAll = (t, a) => { t = t.replace(/\{hello\}/g, a ? a.hello : "").replace(/\{auditor\}/g, a ? a.name : ""); return /\{name\}/.test(t) ? names.map(n => t.replace(/\{name\}/g, n)) : [t]; };

for (const a of AUD.auditors) {
  const who = "A:" + a.id, tone = (lv, t) => LN.tone(a, lv, t), cf = "a-" + a.id + "-common.mp3";
  for (const l of AUD.opening.concat(AUD.closing)) if (l[0] === "A") fillAll(l[1], a).forEach(t => add(cf, who, t));
  LN.A_LINE.forEach((t, lv) => add(cf, who, tone(lv, t)));
  add(cf, who, tone(0, LN.FINAL.A_ok));
  for (const p of AUD.processes) {
    const f = "a-" + a.id + "-" + p.id + ".mp3";
    p.intro.filter(l => l[0] === "A").forEach(l => add(f, who, l[1]));
    add(f, who, tone(0, LN.verdictClean(p.title)));
    for (const it of p.items) {
      if (it.t === "trace") {
        add(f, who, it.q + " " + it.steps[0].q);
        it.steps.forEach((s, i) => s.opts.forEach(o => add(f, who, i < it.steps.length - 1 ? tone(o.lv, o.fb) + " " + it.steps[i + 1].q : tone(o.lv, o.fb))));
      } else {
        add(f, who, it.q);
        if (it.t === "ask") it.opts.forEach(o => add(f, who, tone(o.lv, o.fb)));
      }
    }
  }
}
for (const l of AUD.opening.concat(AUD.closing)) if (l[0] !== "A") fillAll(l[1]).forEach(t => add(l[0] === "C" ? "c.mp3" : "r-common.mp3", l[0], t));
LN.C_LINE.forEach(g => g.forEach(t => add("c.mp3", "C", t))); LN.C_VERDICT.forEach(t => add("c.mp3", "C", t)); Object.values(LN.FINAL.C).forEach(t => add("c.mp3", "C", t));
LN.R_LINE.forEach(g => g.forEach(t => add("r-common.mp3", "R", t))); Object.values(LN.FINAL.R).forEach(t => add("r-common.mp3", "R", t));
for (const p of AUD.processes) {
  const f = "r-" + p.id + ".mp3";
  p.intro.filter(l => l[0] === "R").forEach(l => add(f, "R", l[1]));
  for (const it of p.items) { if (it.hint) add(f, "R", it.hint); (it.steps || []).forEach((s, i) => { if (i > 0 && s.hint) add(f, "R", s.hint); }); }
}
const out = { voices: VOICES, groups: Object.keys(groups).map(f => ({ file: f, who: groups[f].who, items: groups[f].items })) };
let n = 0, ch = 0; out.groups.forEach(g => g.items.forEach(i => { n++; ch += i.speak.length; }));
console.error(`語音檔 ${out.groups.length} 個、台詞 ${n} 句、約 ${ch} 字`);
process.stdout.write(JSON.stringify(out));
