// One-shot data repair: item ids the v18 client cannot resolve crash the 1.50 wasm
// (painting easels carry the painted item id; ids >= 17720 do not exist in our items.dat).
const fs = require('fs');
const MAX = 17720;
const file = 'data_store/worlds.json';
const ws = JSON.parse(fs.readFileSync(file, 'utf8'));
const drop = new Set([11, 47, 128]);
let paintFixed = 0, tilesBlanked = 0, fgBlanked = 0;
const perWorld = {};
for (const w of ws) {
  let changed = 0;
  for (const t of w.tiles || []) {
    if (t.extra && t.extra.kind === 'raw') {
      const b = Buffer.from(t.extra.hex, 'hex');
      if (b.length >= 5 && b[0] === 35) {
        const id = b.readUInt32LE(1);
        if (id >= MAX) { b.writeUInt32LE(0, 1); t.extra.hex = b.toString('hex'); paintFixed++; changed++; }
      } else if (drop.has(b[0])) {
        t.fg = 0; t.bg = 0; t.flags = 0; t.parentIndex = 0; t.damage = 0; delete t.extra; delete t.verbatim;
        tilesBlanked++; changed++;
      }
    }
    if ((t.fg | 0) >= MAX) { t.fg = 0; if (t.extra && t.extra.kind === 'raw') delete t.extra; delete t.verbatim; fgBlanked++; changed++; }
    if ((t.bg | 0) >= MAX) { t.bg = 0; changed++; }
  }
  if (changed) perWorld[w.name] = changed;
}
fs.writeFileSync(file, JSON.stringify(ws));
console.log(JSON.stringify({ paintFixed, tilesBlanked, fgBlanked, perWorld }, null, 1));