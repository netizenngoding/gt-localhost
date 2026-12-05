const path = require('path');
const fs = require('fs');
const ws = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data_store', 'worlds.json'), 'utf8'));
const w = ws.find((x) => x.name === 'STARTSSS');
console.log('meta', JSON.stringify({ name: w.name, width: w.width, height: w.height, tiles: w.tiles.length, owner: w.ownerUserId, spawn: [w.spawnX, w.spawnY], weather: w.weather, music: w.music, lastObjectUid: w.lastObjectUid, locks: w.locks }));
const objs = w.objects || [];
console.log('objects', objs.length);
const db = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build', 'items_v26.json'), 'utf8'));
const names = db.names || {};
let hi = 0; const bad = [];
for (const o of objs) { const id = o.itemId | 0; if (id >= 17720 || id < 0) { hi++; bad.push(id); } }
console.log('object ids >=17720', hi, JSON.stringify(bad.slice(0, 10)));
console.log('sample objects', JSON.stringify(objs.slice(0, 3)));
const fgIds = new Set(); let maxFg = 0; let maxBg = 0; const fgHi = new Set();
for (const t of w.tiles) { if (t.fg) { fgIds.add(t.fg); if (t.fg > maxFg) maxFg = t.fg; if (t.fg >= 17720) fgHi.add(t.fg); } if (t.bg > maxBg) maxBg = t.bg; }
console.log('distinct fg', fgIds.size, 'maxFg', maxFg, 'maxBg', maxBg, 'fgHi', JSON.stringify([...fgHi].slice(0, 10)));
const fl = {}; for (const t of w.tiles) fl[t.flags] = (fl[t.flags] || 0) + 1; console.log('flags', JSON.stringify(fl));
const par = new Set(); for (const t of w.tiles) if (t.parentIndex) par.add(t.parentIndex); console.log('parents', JSON.stringify([...par]));
console.log('extras', JSON.stringify(w.tiles.filter((t) => t.extra).map((t) => t.extra.hex)));