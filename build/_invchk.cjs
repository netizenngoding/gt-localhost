const fs = require('fs');
const data = JSON.parse(fs.readFileSync('data_store/players.json','utf8'));
const arr = Array.isArray(data) ? data : (data.players || Object.values(data));
const about = fs.readFileSync('server/database/item-about.ts','utf8');
const known = new Set();
for (const m of about.matchAll(/^\s*(\d+):\s*\{/gm)) known.add(Number(m[1]));
console.log('item-about keys: ' + known.size);
for (const nm of ['magnolia2','PREVTEST1_137']) {
  const a = arr.find(x => x && x.name === nm); if (!a) { console.log(nm+': missing'); continue; }
  const ids = (a.inventory||[]).map(it => it && (it.id ?? it.itemId));
  const unknown = ids.filter(id => typeof id === 'number' && !known.has(id));
  console.log(nm + ': items=' + ids.length + ' unknownIds=[' + unknown.join(',') + ']');
  const st = (a.storedItems||[]).map(it => it && (it.id ?? it.itemId));
  console.log('   stored=' + st.length + ' storedUnknown=[' + st.filter(id=>typeof id==='number'&&!known.has(id)).join(',') + ']');
}