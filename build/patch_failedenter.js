const fs=require('fs');
const p='server/gamePacket/tile_change_req.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '    // Using a door makes the client show its "Entering world..." overlay, and only a',
  '    // finished world load clears it. Replaying the current map in place un-sticks it.',
  '    ctx.resyncWorldToPlayer(session);',
].join('\r\n');
if(!s.includes(old)) throw new Error('resync call not found');
const neu=[
  '    // Using a door makes the client show its "Entering world..." overlay. The client',
  '    // only tears that panel down on OnFailedToEnterWorld (the same message a real',
  '    // server sends when a world refuses entry), so answer with it before anything else.',
  '    session.peer.sendPacket(0, makeVariantPacket(["OnFailedToEnterWorld"], session.netId), true);',
  '    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], session.netId), true);',
  '    session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], session.netId, 200), true);',
].join('\r\n');
s=s.replace(old, neu);
fs.writeFileSync(p,s);
console.log('OnFailedToEnterWorld wired');
