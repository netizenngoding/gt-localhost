const fs=require('fs');
const p='server/gamePacket/tile_change_req.ts';
let s=fs.readFileSync(p,'utf8');
s=s.replace('    OnSetFreezeState(session, 0);', '    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], session.netId), true);');
s=s.replace('    OnSetPos(session, session.x, session.y);', '    session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], session.netId, 250), true);');
fs.writeFileSync(p,s);
console.log('fixed helpers');
