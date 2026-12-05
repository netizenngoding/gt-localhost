const fs = require('fs');
const p = 'server/gamePacket/tile_change_req.ts';
let s = fs.readFileSync(p, 'utf8');
const marker = 'if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) return;';
const idx = s.indexOf(marker);
if (idx < 0) throw new Error('marker missing');
const insert = [
  '',
  '  // Right after a respawn the avatar stands on the spawn door tile. The client asks to',
  '  // activate it while the world is still re-settling, and acting on it then re-loaded',
  '  // the world under the player and crashed the client. Hold the request until the',
  '  // respawn freeze is over, then run it once.',
  '  if (session.respawnUntil && Date.now() < session.respawnUntil) {',
  '    const delay = session.respawnUntil - Date.now() + 60;',
  '    const queuedWorld = world;',
  '    setTimeout(() => {',
  '      if (session.world !== queuedWorld) return;',
  '      handleTileActivateRequest(ctx, session, tank);',
  '    }, delay).unref?.();',
  '    return;',
  '  }',
].join('\n');
s = s.slice(0, idx) + insert + '\n  ' + s.slice(idx);
fs.writeFileSync(p, s);
console.log('patched');
