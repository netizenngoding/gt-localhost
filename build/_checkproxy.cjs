const fs=require('fs');
const p=process.argv[2];
const good=JSON.parse(fs.readFileSync('build/world_TRADE_tiles.json','utf8')).tiles;
const rawIn=JSON.parse(fs.readFileSync(p,'utf8'));
const w=Array.isArray(rawIn)?rawIn[0]:rawIn;
const bad=w.tiles;
let first=-1,nb=0,exG=0,exB=0;
for(let i=0;i<Math.max(good.length,bad.length);i++){
  const g=good[i]||{},b=bad[i]||{};
  if(g.fg||g.bg) nb++;
  if(g.extra&&g.extra.hex) exG++;
  if(b.extra) exB++;
  if(first<0 && (g.fg!==b.fg||g.bg!==b.bg)) first=i;
}
console.log('name',w.name,'w',w.width,'h',w.height,'tiles',bad.length,'objects',(w.objects||[]).length);
console.log('goodTiles',good.length,'goodNonBlank',nb,'firstDiff',first,'extrasGood',exG,'extrasProxy',exB);
if(first>=0){for(let i=Math.max(0,first-1);i<first+3;i++){const g=good[i]||{},b=bad[i]||{};console.log(i,'good',JSON.stringify({f:g.fg,b:g.bg,p:g.parentIndex,fl:g.flags}),'bad',JSON.stringify({f:b.fg,b:b.bg,p:b.parentIndex,fl:b.flags,e:b.extra&&b.extra.type}));}}
process.exit(first<0?0:1);