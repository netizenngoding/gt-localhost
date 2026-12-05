import fs from "node:fs";
const b = fs.readFileSync(process.argv[2]);
const u16 = (o: number) => b.readUInt16LE(o);
const u32 = (o: number) => b.readUInt32LE(o);
const TYPE_FIXED: Record<number, number> = { 1: 3, 2: 3, 3: 9, 4: 5, 6: 7, 9: 4, 12: 7, 14: 2, 20: 2, 23: 4, 24: 8, 35: 6, 40: 4, 43: 16, 48: 2, 49: 9, 62: 14, 66: 1, 69: 12, 70: 12, 77: 8 };
function probe(start: number, flagOff: number, lockOn: boolean, tileCount = 6000) {
  let ptr = start; const end = b.length;
  for (let i = 0; i < tileCount; i++) {
    if (ptr + 8 > end) return { ok: false, why: `hdr@${i}` };
    const flags = u16(ptr + flagOff); ptr += 8;
    if (lockOn && (flags & 2)) { if (ptr + 2 > end) return { ok: false, why: `lock@${i}` }; ptr += 2; }
    if ((flags & 1) === 0) continue;
    if (ptr + 1 > end) return { ok: false, why: `type@${i}` };
    const t = b[ptr]; ptr += 1;
    let need = TYPE_FIXED[t];
    if (need === undefined) return { ok: false, why: `type${t}@${i}` };
    if (ptr + need > end) return { ok: false, why: `need@${i}` };
    if (t === 1) need = 3 + u16(ptr);
    else if (t === 2) need = 6 + u16(ptr);
    else if (t === 14) need = 25 + u16(ptr);
    else if (t === 48) need = 24 + u16(ptr);
    else if (t === 35) need = 6 + u16(ptr + 4);
    else if (t === 3) need = 9 + u32(ptr + 5) * 4;
    else if (t === 77) need = 8 + u32(ptr + 4) * 4;
    if (ptr + need > end) return { ok: false, why: `len@${i}` };
    ptr += need;
  }
  if (end - ptr < 8) return { ok: false, why: "tail" };
  const objCount = u32(ptr);
  if (objCount > 20000) return { ok: false, why: `obj${objCount}` };
  const expect = 8 + objCount * 16 + 6;
  return { ok: end - ptr === expect, ptr, objCount, rest: end - ptr, expect };
}
for (const [name, flagOff, lockOn] of [["B0", 6, false], ["B1", 6, true], ["D0", 4, false], ["D1", 4, true]] as [string, number, boolean][]) {
  for (let s = 60; s <= 200; s++) {
    const r = probe(s, flagOff, lockOn);
    if (r.ok) console.log("VALID", name, "start", s, "obj", r.objCount);
  }
}
console.log("done");