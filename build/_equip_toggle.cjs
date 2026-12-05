const path = require('path');
const fs = require('fs');
const file = path.join(__dirname, '..', 'data_store', 'players.json');
const bak = path.join(__dirname, '..', 'data_store', 'magnolia2.equipped.json');
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
const arr = Array.isArray(d) ? d : Object.values(d);
const m = arr.find((x) => x && x.name === 'magnolia2');
const eq = m.inventory.filter((s) => s.equipped).map((s) => s.itemId);
if (process.argv[2] === 'restore') {
  const ids = JSON.parse(fs.readFileSync(bak, 'utf8'));
  for (const s of m.inventory) s.equipped = ids.includes(s.itemId);
  fs.writeFileSync(file, JSON.stringify(d));
  console.log('re-equipped', JSON.stringify(ids));
  process.exit(0);
}
fs.writeFileSync(bak, JSON.stringify(eq));
for (const s of m.inventory) s.equipped = false;
fs.writeFileSync(file, JSON.stringify(d));
console.log('unequipped', JSON.stringify(eq), '(backup', bak + ')');