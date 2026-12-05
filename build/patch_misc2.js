const fs=require('fs');
let a=fs.readFileSync('server/gamePacket/anticheat.ts','utf8');
const bad=' // door is solid unless it is flagged public or the player owns/administers it.';
const k=a.indexOf(bad);
if(k>=0){a=a.slice(0,k)+a.slice(k+bad.length+2);}
fs.writeFileSync('server/gamePacket/anticheat.ts',a);
console.log('removed stale line');
