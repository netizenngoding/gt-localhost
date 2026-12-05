const fs = require('fs');
const buf = fs.readFileSync('data/cache/items.dat');
const version = buf.readUInt16LE(0), count = buf.readUInt32LE(2);
let pos = 6; const KEY = (()=>{ const src = fs.readFileSync('server/database/items.ts','utf8'); const m = src.match(/SECRET_KEY\s*=\s*"([^"]+)"/); return m?m[1]:''; })();
function readStr(){ const len = buf.readUInt16LE(pos); pos += 2; const v = buf.toString('latin1', pos, pos+len); pos += len; return v; }
const hits = [];
for (let i=0;i<count;i++){
  const id = buf.readUInt32LE(pos); const actionType = buf[pos+6]; pos += 8;
  const nameLen = buf.readUInt16LE(pos); pos += 2; let nm='';
  for (let k=0;k<nameLen;k++) nm += String.fromCharCode(buf[pos+k] ^ KEY.charCodeAt((k+id)%16));
  pos += nameLen; readStr(); pos += 23; readStr(); pos += 8; readStr(); readStr(); readStr(); readStr();
  pos += 24; readStr(); readStr(); readStr(); pos += 80;
  if (version>=11) readStr(); if (version>=12) pos+=13; if (version>=13) pos+=4; if (version>=14) pos+=4;
  if (version>=15){ pos+=25; readStr(); } if (version>=16) readStr(); if (version>=17) pos+=4; if (version>=18) pos+=4;
  if (/steam/i.test(nm)) hits.push({id, nm, actionType});
}
console.log(hits.map(h=>h.id+' '+JSON.stringify(h.nm)+' at='+h.actionType).join('\n'));