import * as fs from "fs";
const b = fs.readFileSync("C:\\Users\\User\\AppData\\Local\\Growtopia\\cache\\items.dat");
const KEY = "PBG892FXX982ABC*";
const u16 = (p: number) => b.readUInt16LE(p); const u32 = (p: number) => b.readUInt32LE(p);
function nameAt(p: number): string {
  const id = u32(p); const nl = u16(p + 8); if (nl < 1 || nl > 300) return "";
  let s = ""; for (let k = 0; k < nl; k++) s += String.fromCharCode(b[p + 10 + k] ^ KEY.charCodeAt((k + id) % KEY.length));
  return s;
}
for (const id of [12610, 7522, 38572, 51300]) {
  const cands: string[] = [];
  for (let p = 6; p < b.length - 16; p++) {
    if (b[p] !== (id & 0xff) || b[p + 1] !== ((id >> 8) & 0xff) || b[p + 2] !== ((id >> 16) & 0xff)) continue;
    if (u32(p) !== id) continue;
    const nm2 = nameAt(p); if (!/[A-Za-z]/.test(nm2)) continue;
    if (/[\x00-\x08\x0b-\x1f]/.test(nm2)) continue;
    cands.push(p + ":" + JSON.stringify(nm2) + ":at" + b.readInt8(p + 6));
  }
  console.log(id, "candidates", cands.length, cands.slice(0, 4).join(" | "));
}