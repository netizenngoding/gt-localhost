const fs = require('fs');
const bak = JSON.parse(fs.readFileSync('data_store/TRADE.tiles.verbatim.json', 'utf8'));
console.log('backup tiles', bak.length);
const sample = bak.find((t) => t.extra);
console.log('sample', JSON.stringify(sample).slice(0, 220));
const tiles = bak.map((t) => ({
  fg: t.fg, bg: t.bg, parentIndex: t.parentIndex || 0, flags: t.flags || 0,
  ...(t.extra && t.extra.kind === 'raw' ? { extraHex: t.extra.hex } : {}),
}));
const world = { name: 'TESTIMP', width: 100, height: 60, tiles, objects: [], lastObjectUid: 1, weatherId: 0 };
fs.mkdirSync('data_store/imports', { recursive: true });
fs.writeFileSync('data_store/imports/TESTIMP.json', JSON.stringify([world]));
console.log('wrote test file, extras', tiles.filter((t) => t.extraHex).length);