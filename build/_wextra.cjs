const fs=require('fs');
const j=JSON.parse(fs.readFileSync('data_store/worlds.json','utf8'));
const arr=Array.isArray(j)?j:Object.values(j);
for(const n of ['START','TRADE']){
  const w=arr.find(x=>x.name===n);
  let ex=0, fg=0, bg=0;
  for(const t of (w.tiles||[])){ if(t.extra||t.extraHex) ex++; if(t.fg) fg++; if(t.bg) bg++; }
  console.log(n+' tiles='+w.tiles.length+' withExtra='+ex+' fgSet='+fg+' bgSet='+bg);
  const s=w.tiles.find(t=>t.extra||t.extraHex);
  if(s) console.log('  sample extra:', JSON.stringify(s.extra||s.extraHex).slice(0,80));
}