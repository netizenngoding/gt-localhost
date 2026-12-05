const path = require('path');
const w = require(path.join(__dirname, '..', 'data_store/worlds.json')).find((x) => x.name === 'TRADE');
const ext = w.tiles.filter((t) => t.extra && t.extra.kind === 'raw');
const byType = {};
for (const t of ext) { const b = Buffer.from(t.extra.hex, 'hex'); (byType[b[0]] = byType[b[0]] || []).push(b); }
for (const k of Object.keys(byType)) {
  const b = byType[k][0];
  console.log('type', k, 'count', byType[k].length, 'len', b.length, 'hex', b.toString('hex').slice(0, 120));
  console.log('  ascii', JSON.stringify(b.toString('latin1').slice(0, 90)));
}
const e = byType['35']; const lens = e.map((b) => b.length); console.log('35 lens', Math.min(...lens), Math.max(...lens), 'firstField', e[0].readUInt16LE(1));