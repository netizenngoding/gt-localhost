const fs = require('fs');
const d = JSON.parse(fs.readFileSync('data_store/players.json', 'utf8'));
const arr = Array.isArray(d) ? d : Object.values(d);
const m = arr.find((x) => x && x.name === 'magnolia2');
console.log('inv', JSON.stringify(m.inventory));
const db = JSON.parse(fs.readFileSync('build/items_v26.json', 'utf8'));
const names = db.names || {}; const acts = db.acts || {};
const ids = (db.ids || []);
for (const s of m.inventory) {
  if (!s.equipped) continue;
  console.log('EQUIPPED', s.itemId, names[String(s.itemId)] ?? names[s.itemId] ?? '?', 'act', acts[String(s.itemId)] ?? acts[s.itemId]);
}
console.log('equipped count', m.inventory.filter((s) => s.equipped).length);
console.log('other fields', JSON.stringify(Object.keys(m)));