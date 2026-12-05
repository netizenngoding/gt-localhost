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
const ids = new Map<number, string>(); const acts = new Map<number, number>();
let pos = 6, lastId = -1, i = 0; let fallbacks = 0; const badTails: number[] = [];
for (; i < 40000; i++) {
  if (pos >= b.length - 16) break;
  const id = u32(pos); const nm = nameAt(pos);
  if (!okName(nm) || id <= lastId) { console.log("bad", i, pos, id, JSON.stringify(nm)); break; }
  ids.set(id, nm); acts.set(id, b.readInt8(pos + 6)); lastId = id;
  const p = coreEnd(pos);
  const L = u16(p + 25);
  const cand = p + 25 + 2 + L + 12;
  if (cand <= b.length - 16 && u32(cand) > id && okName(nameAt(cand)) && coreEnd(cand) > 0) { pos = cand; continue; }
  badTails.push(id); fallbacks++;
  let found = -1;
  for (let s2 = 0; s2 <= 4000 && p + s2 + 16 < b.length; s2++) {
    const c = p + s2; const d = u32(c);
    if (d > id && d <= id + 4000 && okName(nameAt(c)) && coreEnd(c) > 0) { found = c; break; }
  }
  if (found < 0) { console.log("stuck after id", id, "at", p); break; }
  pos = found;
}
console.log("items", ids.size, "maxId", Math.max(...ids.keys()), "endPos", pos, "fileLen", b.length, "fallbacks", fallbacks);
console.log("badTails first 20", badTails.slice(0, 20).join(","));
for (const id of [0, 1, 26, 202, 3528, 7173, 7952, 8988, 1324, 8, 222, 5158, 5159, 31078]) console.log(id, JSON.stringify(ids.get(id)), "at", acts.get(id));
fs.writeFileSync("build/items_v26.json", JSON.stringify({ ver, acts: [...acts], names: [...ids] }));
console.log("written build/items_v26.json");