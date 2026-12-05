const fs=require('fs');
const t=fs.readFileSync('public/MagnoliaClient-1.50.js','utf8');
const i=276625;
console.log(t.slice(i-700, i+300).replace(/\s+/g,' '));