const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data_store/worlds.json','utf8'));
const w=Array.isArray(d)?d.find(x=>x.name==='STARTDS'):d.worlds?.find(x=>x.name==='STARTDS');
if(!w){console.log('no world');process.exit(0);}
const W=w.width,H=w.height;
for(let y=33;y<=40;y++){let row=[];for(let x=46;x<=52;x++){const t=w.tiles[y*W+x];row.push(x+','+y+':'+(t&&t.fg?t.fg:0)+((t&&t.flags)||0?'/f'+t.flags:''));}console.log(row.join(' '));}
console.log('bg at 48,36',JSON.stringify(w.tiles[36*W+48]));
