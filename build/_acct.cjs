const fs = require('fs');
const data = JSON.parse(fs.readFileSync('data_store/players.json','utf8'));
const arr = Array.isArray(data) ? data : (data.players || Object.values(data));
const a = arr.find(x => x && x.name === 'magnolia2');
console.log('keys: ' + Object.keys(a).join(','));
console.log('hasPassword=' + (typeof a.password) + ' len=' + (a.password ? String(a.password).length : 0));
console.log('name/mods: ' + JSON.stringify({name:a.name, mod:a.mod, role:a.role, gems:a.gems, level:a.level, skin:a.skin}));