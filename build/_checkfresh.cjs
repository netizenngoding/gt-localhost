const fs=require('fs');
const p=process.argv[2];
const raw=JSON.parse(fs.readFileSync(p,'utf8'));
const w=Array.isArray(raw)?raw[0]:raw;
let nb=0,ex=0,bad=0,bp=0;
for(const t of w.tiles){ if(t.fg||t.bg)nb++; if(t.extra)ex++; if(t.fg>17720||t.bg>17720)bad++; if(t.parentIndex<0||t.parentIndex>=w.tiles.length)bp++; }
console.log(w.name,'tiles',w.tiles.length,'nonBlank',nb,'extras',ex,'idOver17720',bad,'badParent',bp,'objects',(w.objects||[]).length);