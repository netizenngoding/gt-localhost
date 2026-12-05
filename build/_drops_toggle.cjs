const path = require('path');
const fs = require('fs');
const file = path.join(__dirname, '..', 'data_store', 'worlds.json');
const bak = path.join(__dirname, '..', 'data_store', 'STARTSSS.objects.json');
const ws = JSON.parse(fs.readFileSync(file, 'utf8'));
const w = ws.find((x) => x.name === 'STARTSSS');
if (process.argv[2] === 'restore') {
  w.objects = JSON.parse(fs.readFileSync(bak, 'utf8'));
  fs.writeFileSync(file, JSON.stringify(ws));
  console.log('restored drops', w.objects.length);
  process.exit(0);
}
fs.writeFileSync(bak, JSON.stringify(w.objects));
const n = w.objects.length;
w.objects = [];
w.lastObjectUid = w.lastObjectUid ?? 1;
fs.writeFileSync(file, JSON.stringify(ws));
console.log('STARTSSS drops', n, '-> 0 (backup', bak + ')');