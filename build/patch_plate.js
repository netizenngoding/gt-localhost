const fs=require('fs');
const NL='\r\n';
const pA='server/gamePacket/tile_change_req.ts';
let a=fs.readFileSync(pA,'utf8');
const oldA=[
  '  session.peer.sendPacket(0, makeVariantPacket(["OnFailedToEnterWorld"], netId), true);',
  '  session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, 250), true);',
].join(NL);
if(!a.includes(oldA)) throw new Error('answerDoorDenied body missing');
const newA=[
  '  // AstroVerse answers a refused DOOR jump with the freeze/zoom/freeze dance and nothing',
  '  // else; OnFailedToEnterWorld is for the world-select path and leaves the door box up',
  '  // forever (see cantEnter in context.ts).',
  '  session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, 250), true);',
].join(NL);
a=a.replace(oldA,newA);
fs.writeFileSync(pA,a);
const pB='server/proton/packet.ts';
let b=fs.readFileSync(pB,'utf8');
const oldB=[
  '      const isOpen = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0;',
  '      const labelText = String(tile.extra.label || fallback);',
].join(NL);
if(!b.includes(oldB)) throw new Error('door branch missing');
const newB=[
  '      const isOpen = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0;',
  '      if (!isOpen) {',
  '        // A door that is not open to public shows a red label plate: the plate takes the',
  '        // tile paint colour, so deliver this door painted red (wire only, the stored tile',
  '        // keeps whatever the owner painted).',
  '        flags = (flags & ~(TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE)) | TILE_FLAG_PAINT_RED;',
  '      }',
  '      const labelText = String(tile.extra.label || fallback);',
].join(NL);
b=b.replace(oldB,newB);
fs.writeFileSync(pB,b);
console.log('door answer + red plate patched');
