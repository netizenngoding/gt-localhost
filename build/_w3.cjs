const fs=require('fs');
const j=JSON.parse(fs.readFileSync('data_store/worlds.json','utf8'));
const arr=Array.isArray(j)?j:Object.values(j);
const cats={};
for(const w of arr){ const c=(w.worldCategory||'(none)'); cats[c]=(cats[c]||0)+1; }
console.log(JSON.stringify(cats));
console.log(arr.filter(w=>w.worldCategory).slice(0,8).map(w=>w.name+'='+w.worldCategory).join(', '));