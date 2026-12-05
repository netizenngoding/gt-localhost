const fs = require('fs');
const pd = JSON.parse(fs.readFileSync('data_store/players.json', 'utf8'));
const hits = [];
function walk(v, path) {
  if (typeof v === 'string') { if (v.includes('STARTSSS')) hits.push(path + ' = ' + v); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => walk(x, path + '[' + i + ']')); return; }
  if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], path ? path + '.' + k : k);
}
walk(pd, '');
console.log(JSON.stringify(hits));
const arr = Array.isArray(pd) ? pd : Object.values(pd);
const m = arr.find((p) => p && p.name === 'magnolia2');
console.log('progression keys', JSON.stringify(Object.keys(m.progression || {})));
console.log('progression', JSON.stringify(m.progression).slice(0, 400));