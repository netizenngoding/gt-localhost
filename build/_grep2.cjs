const fs=require('fs');
const files=['public/MagnoliaClient-1.50.js','public/ReGrowtopia-1.50.js'];// may be missing
for(const f of files){ if(!fs.existsSync(f))continue; const t=fs.readFileSync(f,'utf8'); const i=t.indexOf("Don't know how to add this type"); console.log(f+' idx='+i); if(i>=0){ console.log(t.slice(Math.max(0,i-600), i+200).replace(/\s+/g,' ')); } }