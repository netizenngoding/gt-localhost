// Keep the world lock (ownership/RBAC) but drop every other tile extra: those payloads come
// from the v26 client, and a single layout mismatch desyncs the 1.50 tile parser (the wasm
// then aborts with 'memory access out of bounds' while drawing the world).
const path = require('path');
const fs = require('fs');
const file = path.join(__dirname, '..', 'data_store/worlds.json');
const ws = JSON.parse(fs.readFileSync(file, 'utf8'));
const w = ws.find((x) => x.name === 'TRADE');
if (process.argv[2] === 'restore') {
  const bak = path.join(__dirname, '..', 'data_store', 'TRADE.tiles.verbatim.json');
  w.tiles = JSON.parse(fs.readFileSync(bak, 'utf8'));
  fs.writeFileSync(file, JSON.stringify(ws));
  console.log('restored', w.tiles.length);
  process.exit(0);
}
const KEEP = new Set([3]);
const dropped = {};
w.tiles = w.tiles.map((t) => {
  if (!t.extra || t.extra.kind !== 'raw') return t;
  const b = Buffer.from(t.extra.hex, 'hex');
  if (KEEP.has(b[0])) return t;
  dropped[b[0]] = (dropped[b[0]] || 0) + 1;
  return { fg: 0, bg: 0, parentIndex: 0, flags: 0, damage: 0 };
});
fs.writeFileSync(file, JSON.stringify(ws));
console.log('dropped extras', JSON.stringify(dropped), 'nonBlank', w.tiles.filter((t) => t.fg || t.bg).length);