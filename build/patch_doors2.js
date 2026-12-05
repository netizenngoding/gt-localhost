const fs = require('fs');
function load(p){return fs.readFileSync(p,'utf8');}
function save(p,s){fs.writeFileSync(p,s);console.log('patched',p);}

// 1) Doors never collide
let a = load('server/gamePacket/anticheat.ts');
const sm = 'if (def.isDoor || tile.fg === 6) {';
const em = 'return !hasTileAccess(world, tile, uid);';
let i = a.indexOf(sm), j = a.indexOf(em, i);
if (i < 0 || j < 0) throw new Error('door block not found');
const lineStart = a.lastIndexOf('\n', i) + 1;
const closeBrace = a.indexOf('}', j);
const closeNl = a.indexOf('\n', closeBrace);
const neu = [
  ' // Doors (screen doors, portals, the white door) are walk-through: access control',
  ' // only decides whether using one travels or answers "The door is locked.", never',
  ' // whether the block collides. Treating a private door as solid made walking into',
  ' // it look like a noclip and rewound the player with the anticheat.',
  ' if (def.isDoor || tile.fg === 6) return false;',
].join('\r\n');
a = a.slice(0, lineStart) + neu + a.slice(closeNl);
save('server/gamePacket/anticheat.ts', a);

// 2) single door sound
let t = load('server/gamePacket/tile_change_req.ts');
const k = t.indexOf(' ctx.travelThroughDoor');
if (k < 0) throw new Error('travel call not found');
t = t.slice(0, k) + ' OnPlayPositioned(session, "audio/door_open.wav");\r\n' + t.slice(k);
save('server/gamePacket/tile_change_req.ts', t);

let c = load('server/database/context.ts');
const oldB = 'broadcastPositionedSfx(world, session.netId, entrySfx, 250);';
if (c.indexOf(oldB) < 0) throw new Error('entry sfx not found');
c = c.replace(oldB, 'broadcastPositionedSfx(world, session.netId, entrySfx, 250, session);');
save('server/database/context.ts', c);

// 3) gazette sooner
let e = load('server/action/enter_game.ts');
const gIdx = e.indexOf('}, 1200);');
if (gIdx < 0) throw new Error('gazette timer not found');
e = e.slice(0, gIdx) + '}, 400);' + e.slice(gIdx + '}, 1200);'.length);
save('server/action/enter_game.ts', e);
