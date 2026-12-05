const fs=require('fs');
const p=process.argv[2];
const good=JSON.parse(fs.readFileSync('build/world_TRADE_tiles.json','utf8')).tiles;
const rawIn=JSON.parse(fs.readFileSync(p,'utf8'));
const list=Array.isArray(rawIn)?rawIn:[rawIn];
console.log('worlds in file:', list.map(w=>w.name+'('+w.tiles.length+')').join(', '));
const w=list.find(x=>String(x.name).toUpperCase()==='TRADE');
if(!w){console.log('TRADE not found');process.exit(2);}
const bad=w.tiles;let first=-1,exG=0,exB=0,nb=0;
for(let i=0;i<good.length;i++){const g=good[i]||{},b=bad[i]||{};if(g.fg||g.bg)nb++;if(g.extra&&g.extra.hex)exG++;if(b.extra)exB++;if(first<0&&(g.fg!==b.fg||g.bg!==b.bg))first=i;}
console.log('TRADE tiles',bad.length,'objects',(w.objects||[]).length,'nonBlankGood',nb,'firstDiff',first,'extrasGood',exG,'extrasProxy',exB);
if(first>=0){for(let i=Math.max(0,first-2);i<first+4;i++){const g=good[i]||{},b=bad[i]||{};console.log(i,'good',JSON.stringify({f:g.fg,b:g.bg,p:g.parentIndex,fl:g.flags}),'bad',JSON.stringify({f:b.fg,b:b.bg,p:b.parentIndex,fl:b.flags,e:b.extra&&b.extra.type}));}}