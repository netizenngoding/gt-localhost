const fs = require('fs');
const file = 'data_store/worlds.json';
const ws = JSON.parse(fs.readFileSync(file, 'utf8'));
const w = ws.find(x => x.name === 'TRADE');
const mode = process.argv[2] || 'blank';
if (mode === 'blank') {
  w.tiles = w.tiles.map(() => ({ fg: 0, bg: 0, parentIndex: 0, flags: 0, damage: 0 }));
}
fs.writeFileSync(file, JSON.stringify(ws));
console.log('mode', mode, 'tiles', w.tiles.length, 'nonBlank', w.tiles.filter(t => t.fg || t.bg).length);