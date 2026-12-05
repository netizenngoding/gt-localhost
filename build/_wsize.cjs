const fs=require('fs');
const j=JSON.parse(fs.readFileSync('data_store/worlds.json','utf8'));
const arr=Array.isArray(j)?j:Object.values(j);
const rows=arr.map(w=>({n:w.name,w:w.width,h:w.height,t:(w.tiles||[]).length,o:(w.objects||[]).length})).sort((a,b)=>b.t-a.t);
console.log('total worlds', rows.length);
console.log('top by tiles:');
for(const r of rows.slice(0,8)) console.log('  '+r.n+' '+r.w+'x'+r.h+' tiles='+r.t+' objects='+r.o);
console.log('START:', JSON.stringify(rows.find(r=>r.n==='START')));