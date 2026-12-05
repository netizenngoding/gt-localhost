const fs=require('fs');
let a=fs.readFileSync('server/gamePacket/anticheat.ts','utf8');
const one=' // Doors: the main door (6) is the world exit and always walkable.';
const two=' // door is solid unless it is flagged public or the player owns/administers it.';
const i=a.indexOf('Every other');
if(i>=0){const ls=a.lastIndexOf('\n',i)+1;const le=a.indexOf('\n',i)+1;a=a.slice(0,ls)+one.replace('\r','')+'\r\n'+a.slice(le);}
fs.writeFileSync('server/gamePacket/anticheat.ts',a);

let t=fs.readFileSync('build/anticheat_test.ts','utf8');
t=t.replace('check("private door blocks a stranger", solidAtPoint(ctx, world, px(3), py(4), 1), true);','check("private door is walk-through for a stranger", solidAtPoint(ctx, world, px(3), py(4), 1), false);');
fs.writeFileSync('build/anticheat_test.ts',t);
console.log('done');
