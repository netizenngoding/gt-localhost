const fs = require('fs');
const fsB=require('fs');let cp=fsB.readFileSync('data_store/players.json','utf8');
function write(p,s){fs.writeFileSync(p,s);console.log('patched',p);}

// --- context.ts: warpWithinWorld ---
let c = read('server/database/context.ts');
const warpAt = c.indexOf('public warpWithinWorld');
if (warpAt < 0) throw new Error('warpWithinWorld missing');
const sndLine = 'session.peer.sendPacket(0, makeVariantPacket(["OnPlayPositioned", "audio/door_open.wav"], netId, doorDelay), true);';
let sndIdx = c.indexOf(sndLine);
if (sndIdx < 0) throw new Error('door sound line missing');
let sndStart = c.lastIndexOf('\n', sndIdx) + 1;
const ifIdx = c.lastIndexOf('if (!session.invis) {', sndStart);
let sndEnd = c.indexOf('\n', sndIdx) + 1;
let closIdx = c.indexOf('}', sndEnd);
let endLine = c.indexOf('\n', closIdx) + 1;
if (ifIdx > warpAt && c.slice(ifIdx, endLine).includes('door_open')) {
  c = c.slice(0, ifIdx) + ' // Sound already played by useDoorTile; a second packet doubled it.\r\n' + c.slice(endLine);
} else { throw new Error('door sound block not found'); }

const yLine = ' session.y = y;';
let yIdx = c.indexOf(yLine);
if (yIdx < 0) throw new Error('session.y = y; missing');
let yEnd = yIdx + yLine.length;
const grace = [
  '',
  ' // A door warp is a legitimate teleport: move the anticheat baseline with it and',
  ' // leave movement unchecked for a moment, otherwise the first packet after the',
  ' // OnSetPos gets rewound as a noclip teleport.',
  ' session.lastSafeX = x;',
  ' session.lastSafeY = y;',
  ' session.warpUntil = Date.now() + 1500;',
].join('\r\n');
c = c.slice(0, yEnd) + grace + c.slice(yEnd);
write('server/database/context.ts', c);

// --- tile_change_req.ts: drop the duplicate cross-world door sound ---
let t = read('server/gamePacket/tile_change_req.ts');
const snd2 = ' OnPlayPositioned(session, "audio/door_open.wav");';
const travelIdx = t.indexOf('ctx.travelThroughDoor');
if (travelIdx < 0) throw new Error('travelThroughDoor missing');
let s2 = t.lastIndexOf(snd2, travelIdx);
if (s2 < 0) throw new Error('door sound before travel missing');
let s2End = t.indexOf('\n', s2) + 1;
t = t.slice(0, s2) + t.slice(s2End);
write('server/gamePacket/tile_change_req.ts', t);

// --- peer.ts: warp grace field ---
let p = read('server/database/peer.ts');
const anchor = ' lastSafeY?: number;';
const aIdx = p.indexOf(anchor);
if (aIdx < 0) throw new Error('lastSafeY field missing');
const ins = anchor + '\r\n /** Door warp grace: movement checks pause while the client settles after OnSetPos. */\r\n warpUntil?: number;';
p = p.slice(0, aIdx) + ins + p.slice(aIdx + anchor.length);
write('server/database/peer.ts', p);

// --- player_moving.ts: accept the post-warp position ---
let m = read('server/gamePacket/player_moving.ts');
const mark = ' // The native Frozen state bit suppresses player input.';
const mIdx = m.indexOf(mark);
if (mIdx < 0) throw new Error('movement anchor missing');
const block = [
  ' // A door warp moved the player on purpose: take the new position, keep the',
  ' // anticheat baseline in sync and skip the rewind for a moment.',
  ' if (ctx && session.warpUntil && Date.now() < session.warpUntil) {',
  ' session.lastSafeX = nx;',
  ' session.lastSafeY = ny;',
  ' session.x = nx;',
  ' session.y = ny;',
  ' return;',
  ' }',
  '',
].join('\n');
m = m.slice(0, mIdx) + block + m.slice(mIdx);
write('server/gamePacket/player_moving.ts', m);