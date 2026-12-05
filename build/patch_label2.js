const fs=require('fs');
const p='server/proton/packet.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '      // White doors and doors ticked "Is open to public" are open; every other door is',
  '      // locked: its label turns red (`4) and gets a <LOCKED> badge, and the extra keeps',
  '      // the 0x08 "locked to visitors" bit the client reads.',
  '      const isOpen = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0;',
  '      const labelText = String(tile.extra.label || fallback);',
  '      const shown = isOpen ? labelText : `${labelText === "" ? "" : "`4"}${labelText}<LOCKED>`;',
  '      const lb = Buffer.from(shown, "utf8");',
  '      extraBuf = Buffer.allocUnsafe(1 + 2 + lb.length + 1);',
  '      extraBuf[0] = 1;',
  '      extraBuf.writeUInt16LE(lb.length, 1);',
  '      lb.copy(extraBuf, 3);',
  '      extraBuf[3 + lb.length] = isOpen ? 0x00 : 0x08;',
].join('\r\n');
if(!s.includes(old)) throw new Error('door label block not found');
const neu=[
  '      // White doors and doors ticked "Is open to public" are open. Every other door is',
  '      // locked: its label is drawn in red and ends with <LOCKED>. The text carries the',
  '      // colour code, the tile keeps its own 0x08 "locked to visitors" bit, so the red',
  '      // appears on the door label itself (the same way GT colours tile text).',
  '      const isOpen = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0;',
  '      const labelText = String(tile.extra.label || fallback);',
  '      if (labelText !== "") flags |= TILE_FLAG_OPEN;',
  '      const shown = isOpen ? labelText : `${labelText}<LOCKED>`;',
  '      const lb = Buffer.from(shown, "utf8");',
  '      extraBuf = Buffer.allocUnsafe(1 + 2 + lb.length + 1);',
  '      extraBuf[0] = 1;',
  '      extraBuf.writeUInt16LE(lb.length, 1);',
  '      lb.copy(extraBuf, 3);',
  '      extraBuf[3 + lb.length] = isOpen ? 0x00 : 0x08;',
].join('\r\n');
s=s.replace(old, neu);
fs.writeFileSync(p,s);
console.log('door label updated');
