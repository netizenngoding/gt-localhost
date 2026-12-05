import * as fs from "fs";
const b = fs.readFileSync(process.argv[2]);
const KEY = "PBG892FXX982ABC*";
const ver = b.readUInt16LE(0), count = b.readUInt32LE(2);
const u16 = (p: number) => b.readUInt16LE(p); const u32 = (p: number) => b.readUInt32LE(p);
function nameAt(p: number): string {
  const id = u32(p); const nl = u16(p + 8);
  let s = ""; for (let k = 0; k < nl; k++) s += String.fromCharCode(b[p + 10 + k] ^ KEY.charCodeAt((k + id) % KEY.length));
  return s;
}
function coreEnd(pos: number): number {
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
  return p;
}
let pos = 6;
for (let i = 0; i < 17; i++) { pos = 0, pos = 6; }
pos = 6;
for (let i = 0; i < 17; i++) { const p = coreEnd(pos); let q = -1; for (let s = 0; s <= 2000; s++) if (u32(p + s) === i + 1 && u16(p + s + 8) >= 1 && u16(p + s + 8) <= 300) { q = p + s; break; } pos = q; }
console.log("item17 at", pos, "name", JSON.stringify(nameAt(pos)), "at", b.readInt8(pos + 6), "coreEnd", coreEnd(pos));
const p = coreEnd(pos);
const hits: number[] = []; for (let s = 0; s <= 3000; s++) if (u32(p + s) === 18) hits.push(s);
console.log("u32==18 hits at offsets", hits.slice(0, 10).join(","));
console.log("hex from coreEnd", b.subarray(p, p + 160).toString("hex"));