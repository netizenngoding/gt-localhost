const fs=require('fs');
const p=process.argv[2];
const raw=JSON.parse(fs.readFileSync(p,'utf8'));
const list=Array.isArray(raw)?raw:[raw];
console.log('worlds', list.map(w=>w.name+'('+w.tiles.length+')').join(', '));
const w=list[0];
let nb=0,ex=0,bad=0,dropped=0;
for(const t of w.tiles){ if(t.fg||t.bg)nb++; if(t.extra)ex++; if(t.fg>17720||t.bg>17720)bad++; if(t.parentIndex<0||t.parentIndex>=w.tiles.length)dropped++; }
console.log('name',w.name,'size',w.width+'x'+w.height,'tiles',w.tiles.length,'nonBlank',nb,'extras',ex,'objects',(w.objects||[]).length,'idOver17720',bad,'badParent',dropped);
const ws=JSON.parse(fs.readFileSync('data_store/worlds.json','utf8'));
const srv=ws.find(x=>String(x.name).toUpperCase()===String(w.name).toUpperCase());
if(!srv){console.log('server has no world named',w.name);process.exit(0);}
let first=-1,nbS=0;
for(let i=0;i<w.tiles.length;i++){const a=w.tiles[i]||{},b=srv.tiles[i]||{};if(b.fg||b.bg)nbS++;if(first<0&&(a.fg!==b.fg||a.bg!==b.bg))first=i;}
console.log('server world',srv.name,'tiles',srv.tiles.length,'nonBlank',nbS,'firstDiff',first);
if(first>=0)for(let i=Math.max(0,first-1);i<first+3;i++)console.log(i,'file',JSON.stringify({f:w.tiles[i]&&w.tiles[i].fg,b:w.tiles[i]&&w.tiles[i].bg}),'server',JSON.stringify({f:srv.tiles[i].fg,b:srv.tiles[i].bg}));