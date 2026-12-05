const fs=require('fs');
const j=JSON.parse(fs.readFileSync('build/items_v26.json','utf8'));
for(const id of [858,6,762,1682]){console.log(id, JSON.stringify(j.acts[id]), JSON.stringify(j.names[id]));}
