const fs=require('fs');
const NL=String.fromCharCode(13,10);
const Q=String.fromCharCode(34);
const p='server/gamePacket/tile_change_req.ts';
let s=fs.readFileSync(p,'utf8');
const old=['    // GT: wrenching anything you have no access to only reports the owner - except your own',
  '    // tile, which says nothing at all.',
  '    if (!canModifyWorldTile(session, world, tile, tx, ty, '+Q+'wrench'+Q+')) {'].join(NL);
if(!s.includes(old)) throw new Error('guard missing');
const neu=['    // Blocks anyone may use in a locked world open their public dialog instead of the owner',
  '    // message: vending machines (buy), donation boxes, mailboxes, bulletin boards, display',
  '    // shelves/blocks, mannequins and portraits.',
  '    const publicWrench =',
  '      tile.fg === 2978 ||',
  '      tile.fg === 9268 ||',
  '      tile.fg === 2946 ||',
  '      DONATION_BOX_IDS.has(tile.fg) ||',
  '      MAILBOX_IDS.has(tile.fg) ||',
  '      BULLETIN_BOARD_IDS.has(tile.fg) ||',
  '      DISPLAY_SHELF_IDS.has(tile.fg) ||',
  '      MANNEQUIN_IDS.has(tile.fg) ||',
  '      PORTRAIT_IDS.has(tile.fg);',
  '    // GT: wrenching anything you have no access to only reports the owner - except your own',
  '    // tile, which says nothing at all.',
  '    if (!publicWrench && !canModifyWorldTile(session, world, tile, tx, ty, '+Q+'wrench'+Q+')) {'].join(NL);
s=s.replace(old,neu);
fs.writeFileSync(p,s);
console.log('public wrench blocks exempted');
