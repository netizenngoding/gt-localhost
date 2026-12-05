const fs = require("node:fs");
const buf = fs.readFileSync(process.argv[2]);
const text = buf.toString("latin1");
const out = new Set();
const re = /[ -~]{0,40}notes\/[ -~]{0,40}/g;
let m;
while ((m = re.exec(text))) out.add(m[0]);
console.log([...out].join("\n"));