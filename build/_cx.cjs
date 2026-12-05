const fs=require('fs');
const t=fs.readFileSync('public/MagnoliaClient-1.50.js','utf8');
let i=-1, n=0;
while((i=t.indexOf('clientX', i+1))>=0 && n<6){ n++; console.log('=== at '+i+'\n'+t.slice(Math.max(0,i-320), i+220).replace(/\n/g,' ')); }