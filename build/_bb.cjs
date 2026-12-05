const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data_store/players.json','utf8'));
const arr=Array.isArray(d)?d:(d.players||Object.values(d));
for (const nm of ['magnolia2','PREVTEST1_137']) { const a=arr.find(x=>x&&x.name===nm); console.log(nm+' billboard='+JSON.stringify(a.billboard)); }