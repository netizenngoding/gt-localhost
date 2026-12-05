import fs from "node:fs";
const b = fs.readFileSync(process.argv[2]);
const u16 = (o) => b.readUInt16LE(o);
const u32 = (o) => b.readUInt32LE(o);
const f32 = (o) => b.readFloatLE(o);
const TYPE_FIXED = { 1: 3, 2: 3, 3: 9, 4: 5, 6: 7, 9: 4, 12: 7, 14: 2, 20: 2, 23: 4, 24: 8, 35: 6, 40: 4, 43: 16, 48: 2, 49: 9, 62: 14, 66: 1, 69: 12, 70: 12, 77: 8 };
function walk(start, tc) {
  let ptr = start;
  for (let i = 0; i < tc; i++) {
    if (ptr + 8 > b.length) return null;
    const flags = u16(ptr + 6); ptr += 8;
    if (flags & 2) { if (ptr + 2 > b.length) return null; ptr += 2; }
    if ((flags & 1) === 0) continue;
    if (ptr + 1 > b.length) return null;
    const t = b[ptr]; ptr += 1;
    let need = TYPE_FIXED[t];
    if (need === undefined) return null;
    if (ptr + need > b.length) return null;
    if (t === 1) need = 3 + u16(ptr);
    else if (t === 2) need = 6 + u16(ptr);
    else if (t === 14) need = 25 + u16(ptr);
    else if (t === 48) need = 24 + u16(ptr);
    else if (t === 35) need = 6 + u16(ptr + 4);
    else if (t === 3) need = 9 + u32(ptr + 5) * 4;
    else if (t === 77) need = 8 + u32(ptr + 4) * 4;
    if (ptr + need > b.length) return null;
    ptr += need;
  }
  return ptr;
}
for (let start = 40; start < 220; start++) {
  const nameLen = u16(start + 6);
  if (nameLen < 1 || nameLen > 40) continue;
  const name = b.subarray(start + 8, start + 8 + nameLen).toString("latin1");
  if (!/^[A-Z0-9_]{1,40}$/.test(name)) continue;
  const w = u32(start + 8 + nameLen), h = u32(start + 12 + nameLen), tc = u32(start + 16 + nameLen);
  if (w < 1 || w > 200 || h < 1 || h > 200 || tc !== w * h) continue;
  const end = walk(start + 20 + nameLen, tc);
  if (end === null) continue;
  console.log("start", start, "name", name, w + "x" + h, "tiles", tc, "tileEnd", end, "rest", b.length - end);
  console.log("hex", b.subarray(end, Math.min(b.length, end + 72)).toString("hex"));
  for (const pad of [6, 12]) {
    const ct = u32(end + pad), lu = u32(end + pad + 4);
    const recStart = end + pad + 8;
    const fin = recStart + ct * 16 + 4;
    console.log(" pad", pad, "count", ct, "last", lu, "recStart", recStart, "fin", fin, "endOK", fin === b.length);
    if (fin === b.length && ct > 0 && ct < 60) {
      for (let i = 0; i < ct; i++) {
        const o = recStart + i * 16;
        console.log("   rec", i, "item", u16(o), "x", f32(o + 2), "y", f32(o + 6), "cnt", b[o + 10], "uid", u32(o + 12));
      }
    }
  }
}