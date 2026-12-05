const fs = require('fs');
const ws = JSON.parse(fs.readFileSync('data_store/worlds.json', 'utf8'));
const names = new Set(ws.map((w) => w.name));
console.log('has STARTDS', names.has('STARTDS'));
const pd = JSON.parse(fs.readFileSync('data_store/players.json', 'utf8'));
let replaced = 0, fixedSpawn = 0;
function walk(v) {
  if (Array.isArray(v)) { for (const x of v) walk(x); return; }
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) {
      const val = v[k];
      if (typeof val === 'string' && val === 'STARTSSS') { v[k] = 'TRADE'; replaced++; }
      else if (typeof val === 'string' && (k === 'spawnWorld' || k === 'lastWorld') && !names.has(val)) { v[k] = 'TRADE'; fixedSpawn++; }
      else walk(val);
    }
  }
}
walk(pd);
fs.writeFileSync('data_store/players.json', JSON.stringify(pd));
console.log('strings repointed', replaced, 'missing-world spawns fixed', fixedSpawn);
const arr = Array.isArray(pd) ? pd : Object.values(pd);
const ms = arr.filter((p) => p && p.name === 'magnolia2');
console.log('magnolia2 entries', ms.length);
for (const m of ms) console.log(JSON.stringify({ uid: m.userId, lastWorld: m.progression && m.progression.lastWorld, spawnWorld: m.spawnWorld, equipped: m.inventory.filter((s) => s.equipped).map((s) => s.itemId) }));
console.log('STARTSSS left', (JSON.stringify(pd).match(/STARTSSS/g) || []).length);