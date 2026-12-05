const fs=require("fs");
const text=fs.readFileSync("build/upstream.dis","utf8");
const lines=text.split("\n");
let cur=null, body=[], results=[];
function flush(){ if(!cur) return;
  const joined=body.join("\n");
  if(joined.includes("br_table")){
    const consts=new Set();
    for(const m of joined.matchAll(/i32\.const (\d+)\b/g)) consts.add(+m[1]);
    const small=[...consts].filter(v=>v>0&&v<64).length;
    const has32=consts.has(32)&&consts.has(5)&&consts.has(17);
    results.push({func:cur, lines:body.length, br:joined.split("br_table").length-1, small, has32});
  }
  cur=null; body=[]; }
for(let i=0;i<lines.length;i++){
  const l=lines[i];
  const fm=l.match(/^ \(func \$(\d+)/);
  if(fm){ flush(); cur=fm[1]; }
  if(cur) body.push(l);
}
flush();
const pick=results.filter(r=>r.br>=3&&r.small>=8).sort((a,b)=>b.br+b.small-(a.br+a.small)).slice(0,12);
for(const r of pick) console.log(JSON.stringify(r));