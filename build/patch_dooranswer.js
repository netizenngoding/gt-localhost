const fs=require('fs');
const p='server/gamePacket/tile_change_req.ts';
let s=fs.readFileSync(p,'utf8');

// 1) helper: a refused door must still finish the transition the client already began.
const anchor='export function useDoorTile(';
if(!s.includes(anchor)) throw new Error('useDoorTile anchor missing');
const helper=[
  '/**',
  ' * A door use starts the client transition (the "Entering world..." panel) before the',
  ' * server decides anything. Refusing the door has to close that transition the same way a',
  ' * real door warp does (freeze -> position -> zoom -> unfreeze) and tell the client the',
  ' * entry failed, otherwise the panel is left spinning forever.',
  ' */',
  'function answerDoorDenied(session: PlayerSession, bubble?: string): void {',
  '  if (bubble) OnTalkBubble(session, session.netId, bubble, 0, true);',
  '  const netId = session.netId;',
  '  session.peer.sendPacket(0, makeVariantPacket(["OnFailedToEnterWorld"], netId), true);',
  '  session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, 250), true);',
  '  session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], netId, 250), true);',
  '  session.peer.sendPacket(0, makeVariantPacket(["OnZoomCamera", { type: "f32", value: 10000 }, { type: "i32", value: 1000 }], -1, 250), true);',
  '  session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], netId, 250), true);',
  '}',
  '',
].join('\r\n');
s=s.replace(anchor, helper + anchor);

// 2) the grace + cooldown answers must not be silent either.
const graceOld=[
  '  if (tile.fg === 6 && session.doorGraceUntil && now < session.doorGraceUntil) return true;',
  '  if (now - (lastDoorUseAt.get(session) ?? 0) < DOOR_USE_COOLDOWN_MS) return true;',
].join('\r\n');
if(!s.includes(graceOld)) throw new Error('grace/cooldown block missing');
s=s.replace(graceOld,[
  '  // Never swallow a door activation: the client already opened its transition panel, so',
  '  // every early return has to answer with a finished (non-travelling) transition.',
  '  if (tile.fg === 6 && session.doorGraceUntil && now < session.doorGraceUntil) {',
  '    answerDoorDenied(session);',
  '    return true;',
  '  }',
  '  if (now - (lastDoorUseAt.get(session) ?? 0) < DOOR_USE_COOLDOWN_MS) {',
  '    answerDoorDenied(session);',
  '    return true;',
  '  }',
].join('\r\n'));

// 3) locked door: same finished transition, plus the locked flavour.
const denyOld=[
  '  if (!isPublic && !hasAccess) {',
  '    console.log(`[door] denied ${session.account.name} @${world.name} ${tx},${ty} fg=${tile.fg}`);',
  '    OnTalkBubble(session, session.netId, "The door is locked.", 0, true);',
  '    OnPlayPositioned(session, "audio/punch_locked.wav");',
  '    // Using a door makes the client show its "Entering world..." overlay. The client',
  '    // only tears that panel down on OnFailedToEnterWorld (the same message a real',
  '    // server sends when a world refuses entry), so answer with it before anything else.',
  '    session.peer.sendPacket(0, makeVariantPacket(["OnFailedToEnterWorld"], session.netId), true);',
  '    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], session.netId), true);',
  '    session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], session.netId, 200), true);',
  '    return true;',
  '  }',
].join('\r\n');
if(!s.includes(denyOld)) throw new Error('deny block missing');
s=s.replace(denyOld,[
  '  if (!isPublic && !hasAccess) {',
  '    console.log(`[door] denied ${session.account.name} @${world.name} ${tx},${ty} fg=${tile.fg}`);',
  '    OnPlayPositioned(session, "audio/punch_locked.wav");',
  '    answerDoorDenied(session, "The door is locked.");',
  '    return true;',
  '  }',
].join('\r\n'));
fs.writeFileSync(p,s);
console.log('door denial now answers with a full transition');
