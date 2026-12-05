const fs = require('fs');
const d = JSON.parse(fs.readFileSync('data_store/players.json', 'utf8'));
const arr = Array.isArray(d) ? d : Object.values(d);
const m = arr.find((x) => x && x.name === 'magnolia2');
const SKIP = /password|hash|device|discord|token|secret|ip$/i;
const hits = [];
function walk(v, path) {
  if (v == null) return;
  if (typeof v === 'number') { if ((v >= 17720 || v < 0) && !SKIP.test(path)) hits.push(path + ' = ' + v); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => walk(x, path + '[' + i + ']')); return; }
  if (typeof v === 'object') { for (const k of Object.keys(v)) { if (SKIP.test(k)) continue; walk(v[k], path ? path + '.' + k : k); } }
}
walk(m, '');
console.log('suspicious numbers', hits.length);
for (const h of hits.slice(0, 25)) console.log(' ', h);
console.log('scalars', JSON.stringify({ gems: m.gems, level: m.progression && m.progression.level, backpack: m.backpackSize, stored: (m.storedItems || []).length, unavail: (m.unavailableInventory || []).length, billboard: m.billboard, playmods: m.playmods, borderColor: m.borderColor, bgColor: m.bgColor, hairColor: m.hairColor, eyeColor: m.eyeColor, pupilColor: m.pupilColor, skinColor: m.skinColor, spawnWorld: m.spawnWorld, lastWorld: m.progression && m.progression.lastWorld }));