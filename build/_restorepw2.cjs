const fs = require('fs');
const cur = JSON.parse(fs.readFileSync('data_store/players.json','utf8'));
const bak = JSON.parse(fs.readFileSync('data_store/players.json.bak-pwtest2','utf8'));
const pick = d => { const arr = Array.isArray(d) ? d : (d.players || Object.values(d)); return arr.find(x => x && x.name === 'magnolia2'); };
const a = pick(cur), b = pick(bak);
if (!a || !b) { console.log('missing account'); process.exit(1); }
const same = a.passwordHash === b.passwordHash;
a.passwordHash = b.passwordHash;
fs.writeFileSync('data_store/players.json', JSON.stringify(cur));
console.log('passwordHash restored (tempWasDifferent=' + (!same) + ')');