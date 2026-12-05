const fs=require('fs');
const p='server/gamePacket/tile_change_req.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '  if (!isPublic && !hasAccess) {',
  '    OnTalkBubble(session, session.netId, "The door is locked.", 0, true);',
  '    OnPlayPositioned(session, "audio/punch_locked.wav");',
  '    // The client already showed its Entering world overlay for this door, so reply',
  '    // with the current state instead of leaving it waiting forever.',
  '    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], session.netId), true);',
  '    session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], session.netId, 250), true);',
  '    return true;',
  '  }',
].join('\r\n');
if(!s.includes(old)) throw new Error('deny block not found');
const neu=[
  '  if (!isPublic && !hasAccess) {',
  '    console.log(`[door] denied ${session.account.name} @${world.name} ${tx},${ty} fg=${tile.fg}`);',
  '    OnTalkBubble(session, session.netId, "The door is locked.", 0, true);',
  '    OnPlayPositioned(session, "audio/punch_locked.wav");',
  '    // Using a door makes the client show its "Entering world..." overlay, and only a',
  '    // finished world load clears it. Replaying the current map in place un-sticks it.',
  '    ctx.resyncWorldToPlayer(session);',
  '    return true;',
  '  }',
].join('\r\n');
s=s.replace(old, neu);
fs.writeFileSync(p,s);
console.log('deny path now resyncs');
