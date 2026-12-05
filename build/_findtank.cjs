const fs=require("fs");
const lines=fs.readFileSync("build/upstream.dis","utf8").split("\n");
const funcs=new Map();
let cur=null;
for(const l of lines){
  const fm=l.match(/^ \(func \$(\d+)/);
  if(fm){ cur=fm[1]; funcs.set(cur,[]); continue; }
  if(cur) funcs.get(cur).push(l);
}
const out=[];
for(const [id,body] of funcs){
  const j=body.join("\n");
  const c44=j.includes("i32.const 44)");
  const c52=j.includes("i32.const 52)");
  const c48=j.includes("i32.const 48)");
  const br=j.includes("br_table");
  if(!(c44&&c52&&c48&&br)) continue;
  const consts=new Set([...j.matchAll(/i32\.const (\d+)\b/g)].map(m=>+m[1]));
  out.push({func:id, len:body.length, c5:consts.has(5), c8:consts.has(8), c17:consts.has(17), c32:consts.has(32), c11:consts.has(11)});
}
out.sort((a,b)=>b.len-a.len);
for(const r of out.slice(0,10)) console.log(JSON.stringify(r));