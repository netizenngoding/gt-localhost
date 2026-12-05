const fs=require('fs');
const NL='\r\n';
const p='server/proton/packet.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '      if (!isOpen) {',
  '        // A door that is not open to public shows a red label plate: the plate takes the',
  '        // tile paint colour, so deliver this door painted red (wire only, the stored tile',
  '        // keeps whatever the owner painted).',
  '        flags = (flags & ~(TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE)) | TILE_FLAG_PAINT_RED;',
  '      }',
].join(NL);
if(!s.includes(old)) throw new Error('paint block missing');
const neu=[
  '      if (!isOpen) {',
  '        // A door that is not open to public is delivered as a locked tile. The client draws',
  '        // its red lock plate (the rounded red badge with the keyhole) above the tile from',
  '        // TILE_FLAG_LOCKED, which is exactly the red label the owner asked for. Wire only:',
  '        // the stored tile keeps its flags, so unlocking the door restores the plain plate.',
  '        flags |= TILE_FLAG_LOCKED;',
  '      }',
].join(NL);
s=s.replace(old,neu);
fs.writeFileSync(p,s);
console.log('private doors now ride the locked-tile plate');
