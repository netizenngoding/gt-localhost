const fs=require('fs');
const txt=fs.readFileSync('build/autofill.txt','utf8').split(/\r?\n/);
for(const id of [858,756,6,1428]){console.log(id, JSON.stringify(txt[id]));}
