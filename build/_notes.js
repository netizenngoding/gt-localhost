const fs=require("node:fs");
const b=fs.readFileSync("data/client/upstream.wasm");
const s=b.toString("latin1");
const needle="audio/notes/piano_";
let i=-1, n=0;
while((i=s.indexOf(needle,i+1))>=0 && n<6){
  n++;
  console.log("=== at",i);
  const from=Math.max(0,i-300), to=Math.min(s.length,i+500);
  const chunk=s.slice(from,to).replace(/[^\x20-\x7e]/g,".");
  console.log(chunk);
}