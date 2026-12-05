const fs=require('fs');
const t=fs.readFileSync('public/MagnoliaClient-1.50.js','utf8');
let i=-1,n=0; while((i=t.indexOf('innerWidth',i+1))>=0 && n<4){n++; console.log('=== '+i+'\n'+t.slice(Math.max(0,i-400),i+400).replace(/\s+/g,' '));}
let k=-1,m=0; while((k=t.indexOf('.width=',k+1))>=0 && m<6){m++; const seg=t.slice(Math.max(0,k-160),k+160).replace(/\s+/g,' '); if(/canvas/i.test(seg)) console.log('### '+k+' :: '+seg);}