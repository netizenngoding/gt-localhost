const fs=require('fs');
const j=JSON.parse(fs.readFileSync('build/world_TRADE_tiles.json','utf8')).tiles;
const hits=[];
for(let i=0;i<265;i++){const t=j[i];if(t.extra)hits.push({i,fg:t.fg,bg:t.bg,extra:t.extra});}
console.log(JSON.stringify(hits).slice(0,1200));