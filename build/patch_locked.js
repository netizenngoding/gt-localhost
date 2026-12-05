const fs=require('fs');
function patch(p, fn){const s=fs.readFileSync(p,'utf8');const o=fn(s);if(o===s)throw new Error('no change '+p);fs.writeFileSync(p,o);console.log('patched',p);}

patch('server/proton/packet.ts',(s)=>{
  const old=[
    '      const lb = Buffer.from(String(tile.extra.label || fallback), "utf8");',
    '      extraBuf = Buffer.allocUnsafe(1 + 2 + lb.length + 1);',
    '      extraBuf[0] = 1;',
    '      extraBuf.writeUInt16LE(lb.length, 1);',
    '      lb.copy(extraBuf, 3);',
    '      // 0x08 is the client\'s "locked to visitors" bit: white doors and public doors are open.',
    '      extraBuf[3 + lb.length] =',
    '        tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0 ? 0x00 : 0x08;',
  ].join('\r\n');
  if (!s.includes(old)) throw new Error('door extra block not found');
  const neu=[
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
  return s.replace(old, neu);
});

patch('server/action/dialog_return/tile_edit.ts',(s)=>{
  const old = '    if (kv.checkbox_locked !== undefined && world.ownerUserId) {';
  const neu = [
    '    // The dialog only offers the checkbox in owned worlds; without an answer a new door',
    '    // keeps the private (locked) default instead of leaking its destination to visitors.',
    '    if (kv.checkbox_locked !== undefined) {',
  ].join('\r\n');
  if (!s.includes(old)) throw new Error('checkbox guard not found');
  return s.replace(old, neu);
});
