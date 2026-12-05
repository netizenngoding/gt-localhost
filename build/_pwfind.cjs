const fs=require('fs');
const files=fs.readdirSync('data_store').filter(f=>f.startsWith('players.json'));
for(const f of files){
  try{
    const d=JSON.parse(fs.readFileSync('data_store/'+f,'utf8'));
    const arr=Array.isArray(d)?d:(d.players||Object.values(d));
    const a=arr.find(x=>x&&x.name==='magnolia2');
    if(!a){ console.log(f+': no magnolia2'); continue; }
    console.log(f+': keys='+Object.keys(a).filter(k=>/pass/i.test(k)).join(',')+' value='+JSON.stringify(a.password||a.pass||null)+' hashPrefix='+String(a.passwordHash||'').slice(0,9));
  }catch(e){ console.log(f+': parse fail'); }
}