const fs = require('fs');
const p = 'data_store/players.json';
const raw = fs.readFileSync(p, 'utf8');
const data = JSON.parse(raw);
let n = 0;
for (const acc of data) {
  if ('spawnWorld' in acc || 'spawnX' in acc || 'spawnY' in acc) {
    delete acc.spawnWorld; delete acc.spawnX; delete acc.spawnY; n++;
  }
}
fs.writeFileSync(p + '.bak-checkpoint2', raw);
fs.writeFileSync(p, JSON.stringify(data));
console.log('scrubbed accounts:', n);
