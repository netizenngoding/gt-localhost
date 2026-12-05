const fs=require('fs');
const NL='\r\n';
const p='server/proton/packet.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '      // Doors that are not open to public are delivered with a red label: the colour code',
  '      // belongs to the text the client draws inside the label plate, so it is applied here',
  '      // and never stored - the saved label keeps the plain text the owner typed.',
  '      const rawLabel = String(tile.extra.label || fallback);',
  '      const labelText = isOpen || rawLabel === "" ? rawLabel : `4${rawLabel}`;',
  '      const shown = labelText;',
].join(NL);
if(!s.includes(old)) throw new Error('red text block missing');
const neu=[
  '      // The label plate takes the tile paint colour, so a door that is not open to public is',
  '      // delivered painted red: the plate behind the text turns red while the text stays as',
  '      // the owner typed it. Wire only - the stored tile keeps its real paint.',
  '      if (!isOpen) {',
  '        flags = (flags & ~(TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE)) | TILE_FLAG_PAINT_RED;',
  '      }',
  '      const labelText = String(tile.extra.label || fallback);',
  '      const shown = labelText;',
].join(NL);
s=s.replace(old,neu);
fs.writeFileSync(p,s);
console.log('private door plates delivered red again');
