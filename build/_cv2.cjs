const fs=require('fs');
const t=fs.readFileSync('public/MagnoliaClient-1.50.js','utf8');
const i=t.indexOf('updateCanvasDimensions(canvas,width,height){');
console.log('idx='+i);
if(i>=0) console.log(t.slice(i, i+900).replace(/\s+/g,' '));
const j=t.indexOf('getBoundingClientRect');
while(j>=0){ const seg=t.slice(j-200,j+260).replace(/\s+/g,' '); if(seg.includes('.width')) { console.log('--- rect use: '+seg); break; } break; }