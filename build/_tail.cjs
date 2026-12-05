const fs=require('fs');
const ls=fs.readFileSync('logs/client.err.log','utf8').split(/\r?\n/).filter(Boolean).slice(-14);
for(const l of ls){const i=l.indexOf('{'); if(i<0)continue; let o; try{o=JSON.parse(l.slice(i));}catch{continue;}
console.log(o.t||l.slice(0,24)+' '+o.kind+' :: '+String(o.message||'').slice(0,70)+' || '+String(o.detail||'').replace(/\s+/g,' ').slice(0,220));}