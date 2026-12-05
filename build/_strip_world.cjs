const path = require('path');
const fs = require('fs');
const file = path.join(__dirname, '..', 'data_store', 'worlds.json');
const ws = JSON.parse(fs.readFileSync(file, 'utf8'));
const names = ['STARTSSS'];
for (const name of names) {
  const w = ws.find((x) => x.name === name);
  if (!w) { console.log('missing', name); continue; }
  const bak = path.join(__dirname, '..', 'data_store', `${name}.tiles.verbatim.json`);
  fs.writeFileSync(bak, JSON.stringify(w.tiles));
  const dropped = {};
  w.tiles = w.tiles.map((t) => {
    if (!t.extra || t.extra.kind !== 'raw') return t;
    const b = Buffer.from(t.extra.hex, 'hex');
    if (b[0] === 3) return t;
    dropped[b[0]] = (dropped[b[0]] || 0) + 1;
    return { fg: 0, bg: 0, parentIndex: 0, flags: 0, damage: 0 };
  });
  let badParent = 0;
  for (const t of w.tiles) if ((t.parentIndex | 0) >= w.tiles.length) { t.parentIndex = 0; badParent++; }
  for (const t of w.tiles) if (t.extra && t.extra.kind === 'raw') { const b = Buffer.from(t.extra.hex, 'hex'); if (b[0] === 3 && b.length >= 10) { const o = b.readUInt32LE(2); const c = b.readUInt32LE(6); const adm = []; for (let i = 0; i < c; i++) { const off = 10 + i * 4; if (off + 4 > b.length) break; const a = b.readUInt32LE(off); if (a > 0 && a < 0x80000000) adm.push(a); } const own = (w.ownerUserId | 0) > 0 ? w.ownerUserId : 1; const out = Buffer.alloc(10 + adm.length * 4); b.copy(out, 0, 0, 2); out.writeUInt32LE(own >>> 0, 2); out.writeUInt32LE(adm.length, 6); for (let i = 0; i < adm.length; i++) out.writeUInt32LE(adm[i], 10 + i * 4); t.extra.hex = out.toString('hex'); } }
  console.log(name, 'owner', w.ownerUserId, 'tiles', w.tiles.length, 'nonBlank', w.tiles.filter((t) => t.fg || t.bg).length, 'extras', w.tiles.filter((t) => t.extra).length, 'dropped', JSON.stringify(dropped), 'badParent', badParent);
}
fs.writeFileSync(file, JSON.stringify(ws));