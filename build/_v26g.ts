import * as fs from "fs";
const b = fs.readFileSync(process.argv[2]);
const KEY = "PBG892FXX982ABC*";
const ver = b.readUInt16LE(0);
const u16 = (p: number) => b.readUInt16LE(p); const u32 = (p: number) => b.readUInt32LE(p);
function nameAt(p: number): string {
  const id = u32(p); const nl = u16(p + 8); if (nl < 1 || nl > 300) return "";
  let s = ""; for (let k = 0; k < nl; k++) s += String.fromCharCode(b[p + 10 + k] ^ KEY.charCodeAt((k + id) % KEY.length));
  return s;
}
const okName = (s: string) => /[A-Za-z]/.test(s) && !/[\x00-\x08\x0b-\x1f]/.test(s);
function coreEnd(pos: number): number {
  let p = pos + 8;
  const nl = u16(p); if (nl < 0 || nl > 300) return -1; p += 2 + nl;
  if (p + 2 > b.length) return -1;
  const tl = u16(p); if (tl > 400) return -1; p += 2 + tl;
  p += 23;
  const el = u16(p); if (el > 400) return -1; p += 2 + el;
  p += 8;
  for (let k = 0; k < 4; k++) { const L = u16(p); if (L > 2000) return -1; p += 2 + L; }
  p += 80;
  if (ver >= 11) { const L = u16(p); if (L > 4000) return -1; p += 2 + L; }
  if (ver >= 12) p += 13;
  if (ver >= 13) p += 4;
  if (ver >= 14) p += 4;
  if (ver >= 15) { p += 25; const L = u16(p); if (L > 4000) return -1; p += 2 + L; }
  if (ver >= 16) { const L = u16(p); if (L > 4000) return -1; p += 2 + L; }
  if (ver >= 17) p += 4;
  if (ver >= 18) p += 4;
  if (ver >= 19) p += 9;
  if (ver >= 21) p += 2;
  if (ver >= 22) { const L = u16(p); if (L > 4000) return -1; p += 2 + L; }
  if (ver >= 23) p += 2;
  if (ver >= 24) p += 1;
  return p <= b.length ? p : -1;
}
const plausible = (q: number) => {
  if (q + 14 >= b.length) return false;
  const nm = nameAt(q);
  return okName(nm) && coreEnd(q) > q + 8;
};
const ids = new Map<number, string>(); const acts = new Map<number, number>();
let pos = 6, lastId = -1, lost = 0; const gaps = new Map<number, number>();
for (let i = 0; i < 40000; i++) {
  if (pos >= b.length - 16) { console.log("eof at", i, "items", ids.size); break; }
  const id = u32(pos);
  const nm = nameAt(pos);
  if (!okName(nm) || id <= lastId) { lost = i; console.log("bad record at", pos, "id", id, "lastId", lastId, "name", JSON.stringify(nm)); break; }
  ids.set(id, nm); acts.set(id, b.readInt8(pos + 6));
  lastId = id;
  const p = coreEnd(pos); if (p < 0) { lost = i; break; }
  let q = -1;
  for (let s = 0; s <= 3000; s++) {
    const c = p + s;
    if (!plausible(c)) continue;
    if (u32(c) <= id) continue;
    const c2 = coreEnd(c); if (c2 < 0) continue;
    let ok2 = false;
    for (let t = 0; t <= 400; t++) { const d = c2 + t; if (plausible(d) && u32(d) > u32(c)) { ok2 = true; break; } }
    if (!ok2) continue;
    q = c; break;
  }
  if (q < 0) { lost = i; console.log("no next after id", id, "at", p); break; }
  const g = q - p; gaps.set(g, (gaps.get(g) || 0) + 1);
  pos = q;
}
console.log("items", ids.size, "lost", lost, "maxId", Math.max(...ids.keys()));
console.log("gap hist", JSON.stringify([...gaps.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5)));
for (const id of [0, 1, 26, 202, 3528, 7173, 7952, 8988, 1324, 8, 222]) console.log(id, JSON.stringify(ids.get(id)), "at", acts.get(id));
fs.writeFileSync("build/items_v26.json", JSON.stringify({ ver, acts: [...acts], names: [...ids] }));
console.log("written build/items_v26.json");