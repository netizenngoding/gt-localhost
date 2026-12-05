const fs = require('fs');
const good = JSON.parse(fs.readFileSync('build/world_TRADE_tiles.json', 'utf8')).tiles;
let off = 85;
const rows = [];
for (let i = 0; i < 265; i++) {
  const t = good[i];
  const ex = t.extra && t.extra.hex ? Buffer.from(t.extra.hex, 'hex') : null;
  if (ex) rows.push({ i, off, type: ex[0], len: ex.length, hex: t.extra.hex.slice(0, 60), fg: t.fg });
  off += 8 + (ex ? ex.length : 0);
}
console.log('good tile 265 offset =', off, '(bad parse started 5 bytes earlier =>', off - 5, ')');
console.log(JSON.stringify(rows, null, 0));