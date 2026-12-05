const path = require('path');
const fs = require('fs');
const dstore = path.join(__dirname, '..', 'data_store');
const wfile = path.join(dstore, 'worlds.json');
const pfile = path.join(dstore, 'players.json');
const NAME = 'STARTSSS';
const FALLBACK = 'TRADE';
const ws = JSON.parse(fs.readFileSync(wfile, 'utf8'));
const before = ws.length;
const idx = ws.findIndex((w) => w && w.name === NAME);
if (idx >= 0) {
  fs.writeFileSync(path.join(dstore, 'worlds.deleted-' + NAME + '.json'), JSON.stringify(ws[idx]));
  ws.splice(idx, 1);
}
fs.writeFileSync(wfile, JSON.stringify(ws));
console.log('worlds', before, '->', ws.length, 'deleted backup: data_store/worlds.deleted-' + NAME + '.json');
const pd = JSON.parse(fs.readFileSync(pfile, 'utf8'));
const arr = Array.isArray(pd) ? pd : Object.values(pd);
let touched = 0;
for (const p of arr) {
  if (!p) continue;
  let hit = false;
  const prog = p.progression || (p.progression = {});
  if (prog.lastWorld === NAME) { prog.lastWorld = FALLBACK; hit = true; }
  if (p.spawnWorld === NAME) { p.spawnWorld = FALLBACK; hit = true; }
  if (Array.isArray(p.recentWorlds) && p.recentWorlds.includes(NAME)) {
    p.recentWorlds = p.recentWorlds.filter((n) => n !== NAME);
    hit = true;
  }
  if (hit) { touched++; console.log('  repointed', p.name); }
}
fs.writeFileSync(pfile, JSON.stringify(pd));
console.log('players repointed', touched);
const eqBak = path.join(dstore, 'magnolia2.equipped.json');
if (fs.existsSync(eqBak)) {
  const ids = JSON.parse(fs.readFileSync(eqBak, 'utf8'));
  const m = arr.find((x) => x && x.name === 'magnolia2');
  if (m) { for (const s of m.inventory) s.equipped = ids.includes(s.itemId); fs.writeFileSync(pfile, JSON.stringify(pd)); console.log('magnolia2 outfit restored', JSON.stringify(ids)); }
}