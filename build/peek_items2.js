const fs=require('fs');
const j=JSON.parse(fs.readFileSync('build/items_v26.json','utf8'));
for(const id of [858,756,6,762,1682,50,2488,1490]){console.log(id, JSON.stringify(j.names[id]));}
