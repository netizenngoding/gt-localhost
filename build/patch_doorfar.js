const fs=require('fs');
const NL='\r\n';
const p='server/gamePacket/tile_change_req.ts';
let s=fs.readFileSync(p,'utf8');
const old=[
  '      // A white door is activated only while the avatar\'s center is in its tile.',
  '      if (Math.floor((session.x + 10) / 32) !== tx || Math.floor((session.y + 15) / 32) !== ty) return;',
  '    } else if (Math.abs(session.x + 10 - (tx * 32 + 16)) > 48 || Math.abs(session.y + 15 - (ty * 32 + 16)) > 64) return;',
].join(NL);
if(!s.includes(old)) throw new Error('distance guards missing');
const neu=[
  '      // A white door is activated only while the avatar\'s center is in its tile. Spamming a',
  '      // door makes the client ask for a tile the avatar has already walked off, and the',
  '      // client already opened its "Entering world" box for that request, so answer with a',
  '      // finished transition instead of silently dropping it.',
  '      if (Math.floor((session.x + 10) / 32) !== tx || Math.floor((session.y + 15) / 32) !== ty) {',
  '        answerDoorDenied(session);',
  '        return;',
  '      }',
  '    } else if (Math.abs(session.x + 10 - (tx * 32 + 16)) > 48 || Math.abs(session.y + 15 - (ty * 32 + 16)) > 64) {',
  '      answerDoorDenied(session);',
  '      return;',
  '    }',
].join(NL);
s=s.replace(old,neu);
fs.writeFileSync(p,s);
console.log('distance rejects now answer the client');
