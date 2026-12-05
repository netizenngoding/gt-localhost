const fs=require('fs');
function patch(p, fn){const s=fs.readFileSync(p,'utf8');const o=fn(s);if(o===s)throw new Error('no change '+p);fs.writeFileSync(p,o);console.log('patched',p);}

// 1) peer.ts: door grace field
patch('server/database/peer.ts',(s)=>s.replace(' warpUntil?: number;',' warpUntil?: number;\r\n /** Doors stay inert right after entering/warping/respawning so the client does not re-enter the world under itself. */\r\n doorGraceUntil?: number;'));

// 2) warpWithinWorld: start the grace window
patch('server/database/context.ts',(s)=>s.replace(' session.warpUntil = Date.now() + 1500;',' session.warpUntil = Date.now() + 1500;\r\n session.doorGraceUntil = Date.now() + 1200;'));

// 3) respawn: GTPS3 never sends OnSetPearl here, and the spawn door must stay inert
patch('server/database/context.ts',(s)=>{
  const before=s;
  s=s.replace('    const pearl = makeVariantPacket(["OnSetPearl", {type:"i32", value:100}], netId, 2000);\r\n    session.peer.sendPacket(0, pearl, true);\r\n','');
  s=s.replace('    session.respawnUntil = Date.now() + 1000;','    session.respawnUntil = Date.now() + 1000;\r\n    session.doorGraceUntil = Date.now() + 1500;');
  if(s===before)throw new Error('respawn changes not applied');
  return s;
});

// 4) useDoorTile: ignore activations during the grace window
patch('server/gamePacket/tile_change_req.ts',(s)=>s.replace(' const now = Date.now();\r\n if (now - (lastDoorUseAt.get(session) ?? 0) < DOOR_USE_COOLDOWN_MS) return true;',' const now = Date.now();\r\n if (session.doorGraceUntil && now < session.doorGraceUntil) return true;\r\n if (now - (lastDoorUseAt.get(session) ?? 0) < DOOR_USE_COOLDOWN_MS) return true;'));
