const fs=require('fs');
const NL=String.fromCharCode(13,10);
const p='server/gamePacket/tile_change_req.ts';
let s=fs.readFileSync(p,'utf8');
const Q=String.fromCharCode(34);
const old=['    // GT: wrenching anything you have no access to only reports the owner.',
  '    if (!canModifyWorldTile(session, world, tile, tx, ty, '+Q+'wrench'+Q+')) {',
  '      OnPlayPositioned(session, '+Q+'audio/punch_locked.wav'+Q+');',
  '      OnTalkBubble(session, session.netId, lockedMessage(ctx, world, tile, tx, ty, '+Q+'wrench'+Q+', session.account.userId), 0, true);',
  '      return;',
  '    }'].join(NL);
if(!s.includes(old)) throw new Error('wrench access guard missing');
const neu=['    // Wrenching empty air, or the tile you are standing on (wrenching yourself), is not a',
  '    // build action: GT stays silent there and never reports who owns the area.',
  '    if (!tile.fg && !tile.bg) return;',
  '    const standingHere = Math.floor(playerTileX) === tx && Math.floor(playerTileY) === ty;',
  '    // GT: wrenching anything you have no access to only reports the owner - except your own',
  '    // tile, which says nothing at all.',
  '    if (!canModifyWorldTile(session, world, tile, tx, ty, '+Q+'wrench'+Q+')) {',
  '      if (standingHere) return;',
  '      OnPlayPositioned(session, '+Q+'audio/punch_locked.wav'+Q+');',
  '      OnTalkBubble(session, session.netId, lockedMessage(ctx, world, tile, tx, ty, '+Q+'wrench'+Q+', session.account.userId), 0, true);',
  '      return;',
  '    }'].join(NL);
s=s.replace(old,neu);
fs.writeFileSync(p,s);
console.log('self/air wrench no longer reports the owner');
