const fs=require('fs'); const crypto=require('crypto');
const d=JSON.parse(fs.readFileSync('data_store/players.json','utf8'));
const arr=Array.isArray(d)?d:(d.players||Object.values(d));
const a=arr.find(x=>x&&x.name==='magnolia2');
const stored=a.passwordHash;
const okFormat=/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(stored);
const salt=stored.split('$')[1], digest=stored.split('$')[2];
const calc=crypto.scryptSync('magnolia123', salt, 32).toString('hex');
console.log('formatOK='+okFormat+' verifyOK='+(calc===digest));