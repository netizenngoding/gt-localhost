const fs = require("node:fs");
const buf = fs.readFileSync(process.argv[2]);
const text = buf.toString("latin1");
const seen = new Set();
for (const re of [/[ -~]{3,}?piano[ -~]{0,60}/gi, /[ -~]{0,40}organ[ -~]{0,60}/gi, /[ -~]{0,30}drumloop[ -~]{0,40}/gi]) {
  let m;
  while ((m = re.exec(text))) { if (!seen.has(m[0])) { seen.add(m[0]); } }
}
console.log([...seen].join("\n"));