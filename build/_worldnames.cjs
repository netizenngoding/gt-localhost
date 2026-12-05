const fs=require('fs');
const j=JSON.parse(fs.readFileSync('data_store/worlds.json','utf8'));
const arr=Array.isArray(j)?j:Object.values(j);
console.log('worlds', arr.length);
console.log(arr.slice(0,6).map(w=>w.name).join(', '));
const wanted=['TRADE','MARKET','COMBINE','MINES','EZ','EVENT'];
console.log('featured present:', wanted.map(n=>n+'='+arr.some(w=>w.name===n)).join(' '));