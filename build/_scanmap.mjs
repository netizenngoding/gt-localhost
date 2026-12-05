import fs from "node:fs";
import readline from "node:readline";
const rl = readline.createInterface({ input: fs.createReadStream("build/upstream.dis", { encoding: "utf8" }), crlfDelay: Infinity });
let cur = null, lineNo = 0;
const funcs = [];
for await (const line of rl) {
  lineNo++;
  const m = /^ \(func \$(\S+)/.exec(line);
  if (m) { cur = { name: m[1], start: lineNo, end: lineNo, marks: {} }; funcs.push(cur); }
  if (!cur) continue;
  cur.end = lineNo;
  for (const k of ["f32.load offset=2", "f32.load offset=6", "i32.load16_u", "i32.load offset=12", "(i32.const 16)", "(i32.const 6)", "(i32.const 12)", "(i32.const 32)"]) {
    if (line.includes(k)) cur.marks[k] = (cur.marks[k] || 0) + 1;
  }
}
const cand = funcs.filter(f => f.marks["f32.load offset=2"] && f.marks["f32.load offset=6"] && f.marks["i32.load16_u"] && f.marks["(i32.const 16)"]);
console.log("funcs", funcs.length, "candidates", cand.length);
for (const f of cand.slice(0, 25)) console.log(f.name, f.start, f.end - f.start, JSON.stringify(f.marks));