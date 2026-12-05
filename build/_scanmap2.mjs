import fs from "node:fs";
import readline from "node:readline";
const rl = readline.createInterface({ input: fs.createReadStream("build/upstream.dis", { encoding: "utf8" }), crlfDelay: Infinity });
const NEED = ["f32.load offset=2", "f32.load offset=6", "i32.load16_u", "i32.load offset=12", "(i32.const 16)"];
let cur = null, lineNo = 0;
const hits = [];
const recent = [];
for await (const line of rl) {
  lineNo++;
  const m = /^ \(func \$(\S+)/.exec(line);
  if (m) { cur = m[1]; }
  const isT = /i32\.const (6|10|12|14)\b/.test(line) || line.includes("br_table");
  recent.push({ lineNo, line, cur });
  if (recent.length > 70) recent.shift();
  if (!isT && !line.includes("f32.load offset=6")) continue;
  const win = recent.slice(-70);
  const found = NEED.filter(k => win.some(w => w.line.includes(k)));
  const hasBr = win.some(w => w.line.includes("br_table"));
  if (found.length >= 4) hits.push({ at: lineNo, fn: cur, found: found.length, hasBr, trigger: line.trim().slice(0, 60) });
}
const uniq = [];
for (const h of hits) { const last = uniq[uniq.length - 1]; if (last && h.at - last.at < 120) continue; uniq.push(h); }
console.log("raw hits", hits.length, "uniq", uniq.length);
for (const h of uniq.slice(0, 40)) console.log(h.at, "fn", h.fn, "found", h.found, "br", h.hasBr, "|", h.trigger);