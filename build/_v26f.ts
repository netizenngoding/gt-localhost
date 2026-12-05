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
  if (ver >= 23) p += 4;
  if (ver >= 24) p += 1;
  return p;
}
function matches(q: number, want: number) {
  if (q + 12 >= b.length) return false;
  if (u32(q) !== want) return false;
  const nl = u16(q + 8); if (nl < 1 || nl > 300) return false;
  return true;
}
let pos = 6, lost = -1; const names = new Map<number, string>(); const acts = new Map<number, number>();
const gaps = new Map<number, number>();
for (let i = 0; i < count; i++) {
  if (u32(pos) !== i) { lost = i; break; }
  names.set(i, nameAt(pos)); acts.set(i, b.readInt8(pos + 6));
  if (i === count - 1) break;
  const p = coreEnd(pos);
  let q = -1;
  for (let s = 0; s <= 2000; s++) {
    const c = p + s;
    if (!matches(c, i + 1)) continue;
    if (i + 2 <= count - 1) {
      const c2 = coreEnd(c);
      let ok2 = false;
      for (let t = 0; t <= 120; t++) if (matches(c2 + t, i + 2)) { ok2 = true; break; }
      if (!ok2) continue;
    }
    q = c; break;
  }
  if (q < 0) { lost = i + 1; break; }
  const g = q - p; gaps.set(g, (gaps.get(g) || 0) + 1);
  pos = q;
}
console.log("loaded", names.size, "of", count, "lost", lost);
if (lost > 0) { const lp = pos; console.log("lostPos", lp, "id", u32(lp), "hex", b.subarray(lp - 60, lp + 120).toString("hex")); }
console.log("gap histogram", JSON.stringify([...gaps.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)));
for (const id of [0, 1, 26, 202, 3528, 7173, 7952, 8988, 1324, 8, 222]) console.log(id, JSON.stringify(names.get(id)), "at", acts.get(id));
fs.writeFileSync("build/items_v26.json", JSON.stringify({ ver, count, acts: [...acts], names: [...names] }));
console.log("written build/items_v26.json");