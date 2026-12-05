// Second data repair pass: values the 1.50 client treats as indices/tables.
// - parentIndex beyond the tile array: the client resolves a lock's parent tile by index.
// - world-lock extras carry the *real* server's user ids (owner 13827250, admin -100); this
//   client resolves negatives/garbage into its user tables and traps (same trap as the sign
//   id -1 documented in packet.ts). Re-point the owner at the world owner and drop bad admins.
const fs = require('fs');
const file = 'data_store/worlds.json';
const ws = JSON.parse(fs.readFileSync(file, 'utf8'));
let parents = 0, locks = 0, adminsDropped = 0;
const per = {};
for (const w of ws) {
  const n = (w.tiles || []).length;
  let changed = 0;
  for (const t of w.tiles || []) {
    if ((t.parentIndex | 0) >= n) { t.parentIndex = 0; parents++; changed++; }
    if (t.extra && t.extra.kind === 'raw') {
      const b = Buffer.from(t.extra.hex, 'hex');
      if (b[0] === 3 && b.length >= 10) {
        const owner = b.readUInt32LE(2);
        const cnt = b.readUInt32LE(6);
        const admins = [];
        for (let i = 0; i < cnt; i++) { const o = 10 + i * 4; if (o + 4 > b.length) break; const a = b.readUInt32LE(o); if (a > 0 && a < 0x80000000) admins.push(a); else adminsDropped++; }
        const newOwner = (w.ownerUserId | 0) > 0 ? w.ownerUserId : 1;
        if (owner !== newOwner || admins.length !== cnt) {
          const out = Buffer.alloc(10 + admins.length * 4);
          b.copy(out, 0, 0, 2);
          out.writeUInt32LE(newOwner >>> 0, 2);
          out.writeUInt32LE(admins.length, 6);
          for (let i = 0; i < admins.length; i++) out.writeUInt32LE(admins[i], 10 + i * 4);
          t.extra.hex = out.toString('hex');
          locks++; changed++;
        }
      }
    }
  }
  if (changed) per[w.name] = changed;
}
fs.writeFileSync(file, JSON.stringify(ws));
console.log(JSON.stringify({ parents, locks, adminsDropped, per }));