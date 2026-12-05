const fs=require('fs');
const NL='\r\n';
const p='server/proton/packet.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '      if (!isOpen) {',
  '        // A door that is not open to public is delivered as a locked tile. The client draws',
  '        // its red lock plate (the rounded red badge with the keyhole) above the tile from',
  '        // TILE_FLAG_LOCKED, which is exactly the red label the owner asked for. Wire only:',
  '        // the stored tile keeps its flags, so unlocking the door restores the plain plate.',
  '        flags |= TILE_FLAG_LOCKED;',
  '      }',
  '      const labelText = String(tile.extra.label || fallback);',
].join(NL);
if(!s.includes(old)) throw new Error('locked-flag block missing');
const neu=[
  '      // Doors that are not open to public are delivered with a red label: the colour code',
  '      // belongs to the text the client draws inside the label plate, so it is applied here',
  '      // and never stored - the saved label keeps the plain text the owner typed.',
  '      const rawLabel = String(tile.extra.label || fallback);',
  '      const labelText = isOpen || rawLabel === "" ? rawLabel : `4${rawLabel}`;',
].join(NL);
s=s.replace(old,neu);
fs.writeFileSync(p,s);
console.log('private labels delivered red');
