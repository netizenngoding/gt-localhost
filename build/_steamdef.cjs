const fs = require("fs");
const buf = fs.readFileSync("data/cache/items.dat");
const version = buf.readUInt16LE(0);
const count = buf.readUInt32LE(2);
let pos = 6;
const KEY = (()=>{ const src = fs.readFileSync("server/database/items.ts","utf8"); const m = src.match(/SECRET_KEY\s*=\s*"([^"]+)"/); return m ? m[1] : null; })();
const want = new Set([3270,3496,3498,3284,3286,3772,3592,3724,3558]);
const out = [];
function readStr(){ const len = buf.readUInt16LE(pos); pos += 2; const v = buf.toString("latin1", pos, pos+len); pos += len; return v; }
for (let i=0;i<count;i++){
  const id = buf.readUInt32LE(pos);
  const actionType = buf[pos+6];
  pos += 8;
  const nameLen = buf.readUInt16LE(pos); pos += 2;
  let nm=""; for (let k=0;k<nameLen;k++){ nm += String.fromCharCode(buf[pos+k] ^ (KEY ? KEY.charCodeAt((k+id)%16) : 0)); }
  pos += nameLen; readStr(); pos += 23; readStr(); pos += 8; readStr(); readStr(); readStr(); readStr(); pos += 24; readStr(); readStr(); readStr(); pos += 80;
  if (version >= 11) readStr();
  if (version >= 12) pos += 13;
  if (version >= 13) pos += 13;
  if (version >= 14) pos += 1;
  if (want.has(id)) out.push(id + " " + nm + " actionType=" + actionType);
}
console.log(out.join("\n"));