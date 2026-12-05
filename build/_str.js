const fs=require("node:fs");
const b=fs.readFileSync("data/client/upstream.wasm");
const s=b.toString("latin1");
const re=/[ -~]{4,}/g; const out=new Set(); let m;
while((m=re.exec(s))){ if(/steam|organ|instrument|note/i.test(m[0])) out.add(m[0]); }
const arr=[...out];
console.log(arr.join("\n"));