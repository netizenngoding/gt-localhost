const fs = require('fs');
const p = 'C:/Users/User/Downloads/MagnoliaProxy/MagnoliaProxy/x64/Release/worlds/TRADE.json';
const arr = JSON.parse(fs.readFileSync(p, 'utf8'));
const w = arr[0];
console.log('name', w.name, 'w', w.width, 'h', w.height, 'tiles', w.tiles.length, 'objects', w.objects.length, 'weather', w.weatherId);
const withExtra = w.tiles.filter((t) => t.extra);
console.log('extras', withExtra.length);
for (const t of withExtra.slice(0, 3)) console.log(JSON.stringify(t).slice(0, 300));
const kinds = {};
for (const t of withExtra) { const k = (t.extra && (t.extra.kind || t.extra.type)); kinds[k] = (kinds[k] || 0) + 1; }
console.log('extra kinds', JSON.stringify(kinds));
let maxFg = 0, maxBg = 0, paint = 0;
for (const t of w.tiles) { if (t.fg > maxFg) maxFg = t.fg; if (t.bg > maxBg) maxBg = t.bg; }
console.log('maxFg', maxFg, 'maxBg', maxBg);