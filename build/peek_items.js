const fs=require('fs');
const j=JSON.parse(fs.readFileSync('build/items_v26.json','utf8'));
console.log(Object.keys(j).slice(0,10));
console.log(JSON.stringify(j).slice(0,300));
