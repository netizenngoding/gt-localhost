const fs=require('fs');
const NL='\r\n';
const p='server/proton/packet.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '      // The label plate takes the tile paint colour, so a door that is not open to public is',
  '      // delivered painted red: the plate behind the text turns red while the text stays as',
  '      // the owner typed it. Wire only - the stored tile keeps its real paint.',
  '      if (!isOpen) {',
  '        flags = (flags & ~(TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE)) | TILE_FLAG_PAINT_RED;',
  '      }',
  '      const labelText = String(tile.extra.label || fallback);',
].join(NL);
if(!s.includes(old)) throw new Error('paint block missing');
const neu=[
  '      const labelText = String(tile.extra.label || fallback);',
].join(NL);
s=s.replace(old,neu);
fs.writeFileSync(p,s);
console.log('paint reverted');
