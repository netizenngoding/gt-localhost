const fs = require('fs');
const p = 'data_store/players.json';
const data = JSON.parse(fs.readFileSync(p, 'utf8'));
const arr = Array.isArray(data) ? data : (data.players || Object.values(data));
for (const a of arr) if (a && a.name === 'PREVTEST1_137') { a.recentWorlds = ['STARTSS']; console.log('guest recent -> ' + JSON.stringify(a.recentWorlds)); }
for (const a of arr) if (a && a.name === 'magnolia2') console.log('mag2 recent -> ' + JSON.stringify(a.recentWorlds) + ' world=' + a.world);
fs.writeFileSync(p, JSON.stringify(data));