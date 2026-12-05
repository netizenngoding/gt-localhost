const fs=require('fs');
const files=['data/client/upstream.wasm','build/patched_client.wasm','build/_cur_client.wasm','public/WebLoaderData/rmlui/rmlui_wasm.wasm'];
const needle=Buffer.from("Don't know how to add this type");
for(const f of files){
  if(!fs.existsSync(f)) { console.log(f+' missing'); continue; }
  const b=fs.readFileSync(f); const i=b.indexOf(needle);
  console.log(f+' size='+b.length+' idx='+i);
  if(i>=0) console.log('  ctx: '+b.subarray(Math.max(0,i-400), i+120).toString('latin1').replace(/[^\x20-\x7e]+/g,' | '));
}