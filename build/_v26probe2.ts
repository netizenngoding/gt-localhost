import * as fs from "fs";
const b = fs.readFileSync(process.argv[2]);
const ver = b.readUInt16LE(0), count = b.readUInt32LE(2);
const u16 = (p: number) => b.readUInt16LE(p); const u32 = (p: number) => b.readUInt32LE(p);
let pos = 6; const reps: string[] = [];
const deltas = new Map<number, number>();
for (let i = 0; i < count; i++) {
  const id = u32(pos);
  let p = pos + 8;
  const nl = u16(p); p += 2 + nl;
  const tl = u16(p); p += 2 + tl;
  p += 23;
  const el = u16(p); p += 2 + el;
  p += 8;
  for (let k = 0; k < 4; k++) { const L = u16(p); p += 2 + L; }
  p += 80;
  if (ver >= 11) { const L = u16(p); p += 2 + L; }
  if (ver >= 12) p += 13;
  if (ver >= 13) p += 4;
  if (ver >= 14) p += 4;
  if (ver >= 15) { p += 25; const L = u16(p); p += 2 + L; }
  if (ver >= 16) { const L = u16(p); p += 2 + L; }
  if (ver >= 17) p += 4;
  if (ver >= 18) p += 4;
  if (ver >= 19) p += 9;
  if (ver >= 21) p += 2;
  if (ver >= 22) { const L = u16(p); p += 2 + L; }
  if (ver >= 23) p += 2;
  if (ver >= 24) p += 1;
  let found = -1;
  for (let s = 0; s < 1000; s++) { if (u32(p + s) === i + 1) { found = p + s; break; } }
  if (found < 0) { reps.push(`LOST at item ${i}`); break; }
  const delta = found - p;
  deltas.set(delta, (deltas.get(delta) || 0) + 1);
  if (i < 6 || delta !== 68 && reps.length < 14) {
    const seg = b.subarray(p, found);
    letscan();
    reps.push(`item ${i} id=${id} delta=${delta} u16@0=${u16(p)} hex=${seg.toString("hex")}`);
  }
  pos = found;
  function letscan() {}
}
console.log(reps.join("\n"));
const top = [...deltas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log("delta histogram top", JSON.stringify(top), "distinct", deltas.size);