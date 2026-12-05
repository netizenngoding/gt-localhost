const fs=require('fs');
const W=JSON.parse(fs.readFileSync('data_store/worlds.json','utf8'));
const w=(Array.isArray(W)?W:W.worlds||[]).find(x=>x.name==='STARTDS');
console.log('world keys', Object.keys(w));
const tiles=w.tiles;
for(let i=0;i<tiles.length;i++){
  const t=tiles[i]; if(!t||!t.fg) continue;
  if([858,6,762,1682,50,20].includes(t.fg)|| (t.flags && (t.flags&0x0002))){
    console.log(i%100+','+Math.floor(i/100), 'fg='+t.fg, 'flags='+t.flags, 'parent='+t.parentIndex, 'extra='+JSON.stringify(t.extra||null));
  }
}
