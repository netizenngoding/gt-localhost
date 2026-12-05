import * as fs from "fs";
const b = fs.readFileSync(process.argv[2]);
const ver = b.readUInt16LE(0), count = b.readUInt32LE(2);
const u16 = (p: number) => b.readUInt16LE(p); const u32 = (p: number) => b.readUInt32LE(p);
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
const leads = new Map<number, number>(); const trails = new Map<number, number>(); let pos = 6; let n = 0;
const samples: string[] = [];
for (let i = 0; i < count; i++) {
  const p = coreEnd(pos);
  let q = -1;
  for (let s = 0; s <= 2000; s++) { if (u32(p + s) === i + 1) { q = p + s; break; } }
  if (q < 0) { console.log("lost at", i); break; }
  const tailLen = q - p;
  let best = -1;
  for (let k = 0; k + 2 < tailLen; k++) { const L = u16(p + k); if (k + 2 + L === tailLen - 10 && L >= 1 && L <= 400) { best = k; break; } }
  if (best < 0) { for (let k = 0; k + 2 < tailLen; k++) { const L = u16(p + k); if (k + 2 + L <= tailLen && L >= 1 && L <= 400) { best = k; break; } } }
  const trail = best >= 0 ? tailLen - best - 2 - u16(p + best) : -1;
  leads.set(best, (leads.get(best) || 0) + 1); trails.set(trail, (trails.get(trail) || 0) + 1);
  if (i < 5 || tailLen !== 68 && samples.length < 10) samples.push(`i=${i} tailLen=${tailLen} lead=${best} descLen=${best>=0?u16(p+best):-1} trail=${trail}`);
  pos = q; n++;
}
console.log("walked", n);
console.log("lead hist", JSON.stringify([...leads.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6)));
console.log("trail hist", JSON.stringify([...trails.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6)));
console.log(samples.join("\n"));