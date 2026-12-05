const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data_store/players.json','utf8'));
for (const a of d) {
  if ((a.name||'').toLowerCase().includes('notamod') || (a.name||'').toLowerCase().includes('magnolia2')) {
    console.log(JSON.stringify({name:a.name,userId:a.userId,spawnWorld:a.spawnWorld,spawnX:a.spawnX,spawnY:a.spawnY,isGuest:a.isGuest}));
  }
}
