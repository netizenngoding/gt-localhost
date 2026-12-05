const fs=require('fs');
const files=fs.readdirSync('public').filter(f=>f.endsWith('.wasm'));
console.log('wasm files: '+files.join(','));
for(const f of files){
  const b=fs.readFileSync('public/'+f);
  const needle=Buffer.from("Don't know how to add this type");
  const i=b.indexOf(needle);
  console.log(f+' size='+b.length+' idx='+i);
  if(i>=0){ console.log(b.subarray(Math.max(0,i-320), i+140).toString('latin1').replace(/[^\x20-\x7e]/g,'.')); }
}