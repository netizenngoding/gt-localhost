const fs = require('fs');
const d = JSON.parse(fs.readFileSync('data_store/players.json', 'utf8'));
const arr = Array.isArray(d) ? d : Object.values(d);
const m = arr.find((x) => x && x.name === 'magnolia2');
const g = arr.find((x) => x && x.name === 'PREVTEST1_137');
const pick = (p) => ({ name: p.name, uid: p.userId, level: p.level, clothing: p.clothing, appearance: p.appearance, clothes: p.clothes, inv: (p.inventory || []).map((s) => s.itemId) });
console.log(JSON.stringify(pick(m), null, 1).slice(0, 1500));
console.log('--- guest');
console.log(JSON.stringify(pick(g), null, 1).slice(0, 900));