const fs = require('fs');
const pd = JSON.parse(fs.readFileSync('data_store/players.json', 'utf8'));
const arr = Array.isArray(pd) ? pd : Object.values(pd);
for (const name of ['magnolia2', 'notamod123_275']) {
  const p = arr.find((x) => x && x.name === name);
  if (!p) { console.log('missing', name); continue; }
  p.spawnWorld = 'TRADE';
  p.spawnX = 1600; p.spawnY = 960;
  p.progression = p.progression || {};
  p.progression.lastWorld = 'TRADE';
  console.log(name, '-> spawnWorld', p.spawnWorld, 'lastWorld', p.progression.lastWorld, 'equipped', JSON.stringify(p.inventory.filter((s) => s.equipped).map((s) => s.itemId)));
}
fs.writeFileSync('data_store/players.json', JSON.stringify(pd));