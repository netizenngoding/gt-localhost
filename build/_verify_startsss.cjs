const path = require('path');
const fs = require('fs');
const file = path.join(__dirname, '..', 'data_store', 'worlds.json');
const bakFile = path.join(__dirname, '..', 'data_store', 'STARTSSS.tiles.verbatim.json');
const ws = JSON.parse(fs.readFileSync(file, 'utf8'));
const w = ws.find((x) => x.name === 'STARTSSS');
const bak = JSON.parse(fs.readFileSync(bakFile, 'utf8'));
let diff = -1;
for (let i = 0; i < bak.length; i++) {
  const a = bak[i], b = w.tiles[i];
  if (!b) { diff = i; break; }
  const norm = (t) => ({ fg: t.fg, bg: t.bg, p: t.parentIndex || 0, f: t.flags || 0 });
  if (JSON.stringify(norm(a)) !== JSON.stringify(norm(b))) { diff = i; break; }
}
console.log('tiles', w.tiles.length, 'backup', bak.length, 'firstDiff', diff);
const drops = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data_store', 'STARTSSS.objects.json'), 'utf8'));
w.objects = drops;
fs.writeFileSync(file, JSON.stringify(ws));
console.log('drops restored', w.objects.length);