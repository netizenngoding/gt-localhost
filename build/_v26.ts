import * as fs from "fs";
const b = fs.readFileSync(process.argv[2]);
const KEY = "PBG892FXX982ABC*";
const ver = b.readUInt16LE(0);
const count = b.readUInt32LE(2);
let pos = 6;
let extra = 0;
const names = new Map<number, string>();
const acts = new Map<number, number>();
const u8 = (p: number) => b[p];
const u16 = (p: number) => b.readUInt16LE(p);
const u32 = (p: number) => b.readUInt32LE(p);
function rstr(p: number) { const L = u16(p); pos = p + 4 + L; return b.toString("utf8", p + 4, p + 4 + L); }
let lost = -1;
for (let i = 0; i < count; i++) {
  if (u32(pos) !== i) {
    let ok = false;
    for (let s = 1; s <= 60000; s++) { if (pos + s + 4 > b.length) break; if (u32(pos + s) === i) { extra += s; pos += s; ok = true; break; } }
    if (!ok) { lost = i; break; }
  }
  const id = u32(pos);
  const act = b.readInt8(pos + 6);
  const cat = u8(pos + 4);
  let p = pos + 8;
  const nl = u16(p);
  let nm = "";
  for (let k = 0; k < nl; k++) nm += String.fromCharCode(b[p + 2 + k] ^ KEY.charCodeAt((k + id) % KEY.length));
  p += 2 + nl;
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
  p += extra;
  names.set(id, nm); acts.set(id, act);
  pos = p;
  if (i % 10000 === 0) console.log("item", i, "pos", p, "extra", extra);
}
console.log("version", ver, "count", count, "loaded", names.size, "extraPerRecord", extra, "lost", lost);
for (const id of [3528, 7173, 7952, 8988, 202, 1, 26]) console.log(id, JSON.stringify(names.get(id)), "actionType", acts.get(id));
fs.writeFileSync("build/items_v26.json", JSON.stringify({ ver, count, names: [...names], acts: [...acts] }));
console.log("written build/items_v26.json");