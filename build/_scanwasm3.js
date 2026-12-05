const fs = require("node:fs");
const buf = fs.readFileSync(process.argv[2]);
const text = buf.toString("latin1");
const pats = [/[ -~]{0,20}(low_c|lowcb|low_cb)[ -~]{0,20}/gi, /[ -~]{0,20}hi_c[ -~]{0,20}/gi, /[ -~]{0,20}cs_db[ -~]{0,20}/gi, /[ -~]{0,30}Low Cb[ -~]{0,40}/g];
const out = new Set();
for (const re of pats) { let m; while ((m = re.exec(text))) out.add(JSON.stringify(m[0])); }
console.log([...out].slice(0,60).join("\n") || "none");