import * as fs from "fs";
const b = fs.readFileSync(process.argv[2]);
const KEY = "PBG892FXX982ABC*";
const ver = b.readUInt16LE(0), count = b.readUInt32LE(2);
const u8 = (p: number) => b[p]; const u16 = (p: number) => b.readUInt16LE(p); const u32 = (p: number) => b.readUInt32LE(p);
let pos = 6;
const report: string[] = [];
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
  if (u32(p) === i + 1) { pos = p; continue; }
  let found = -1;
  for (let s = 0; s < 400; s++) if (u32(p + s) === i + 1) { found = p + s; break; }
  const hex = b.subarray(p - 4, (found < 0 ? p + 40 : found + 4)).toString("hex");
  report.push(`item ${i} id=${id} delta=${found < 0 ? "?" : found - p} u16@pos=${u16(p)} hex=${hex}`);
  if (found < 0) break;
  pos = found;
  if (report.length > 12) break;
}
console.log(report.join("\n"));