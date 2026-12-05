const q = require('./legendary.json');
const fs = require('fs');
const seen = new Map();
for (const c of q) for (const s of c.steps) {
  const k = (s.itemId ? 'ITEM ' + s.itemId + ' x' + s.count : 'TARGET ' + s.target) + ' :: ' + (s.text || '').slice(0, 90);
  if (!seen.has(k)) seen.set(k, 0);
  seen.set(k, seen.get(k) + 1);
}
fs.writeFileSync('build/stepkinds.txt', [...seen.keys()].join('\n'));