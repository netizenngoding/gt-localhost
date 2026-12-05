const fs=require('fs');
const p='server/database/context.ts';
let s=fs.readFileSync(p,'utf8');
const a='    session.peer.sendPacket(\n      0,\n      makeWorldMapPacket(';
const b='        Date.now()\n      ),\n      true\n    );';
const lg='    console.log(`[enter] map sent @${world.name} ${world.width}x${world.height} tiles=${world.tiles.length} objects=${world.objects.length}`);';
if(!s.includes(a)||!s.includes(b)||!s.includes(lg)){
  console.log('MARKERS', s.includes(a), s.includes(b), s.includes(lg));
  process.exit(1);
}
s=s.replace(a,'    const __mapT0 = Date.now();\n    const __mapPkt = makeWorldMapPacket(');
s=s.replace(b,'      Date.now()\n    );\n    session.peer.sendPacket(0, __mapPkt, true);');
s=s.replace(lg, '    console.log(`[enter] map sent @${world.name} ${world.width}x${world.height} tiles=${world.tiles.length} objects=${world.objects.length} bytes=${__mapPkt.length} buildMs=${Date.now() - __mapT0}`);');
fs.writeFileSync(p,s);
console.log('timing added');