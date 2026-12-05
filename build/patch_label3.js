const fs=require('fs');
const p='server/proton/packet.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '      // White doors and doors ticked "Is open to public" are open. Every other door is',
  '      // locked: its label is drawn in red and ends with <LOCKED>. The text carries the',
  '      // colour code, the tile keeps its own 0x08 "locked to visitors" bit, so the red',
  '      // appears on the door label itself (the same way GT colours tile text).',
  '      const isOpen = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0;',
  '      const labelText = String(tile.extra.label || fallback);',
  '      const shown = isOpen ? labelText : `${labelText}<LOCKED>`;',
].join('\r\n');
if(!s.includes(old)) throw new Error('label block missing');
const neu=[
  '      // White doors and doors ticked "Is open to public" are open. Every other door is',
  '      // locked to visitors: the door itself draws the purple/violet locked plate, and its',
  '      // label text keeps whatever the owner typed (nothing when they typed nothing).',
  '      const isOpen = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0;',
  '      const labelText = String(tile.extra.label || fallback);',
  '      const shown = labelText;',
].join('\r\n');
s=s.replace(old, neu);
fs.writeFileSync(p,s);
console.log('label text now verbatim');
