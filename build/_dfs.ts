import fs from "node:fs";
const b = fs.readFileSync(process.argv[2]);
const u16 = (o: number) => b.readUInt16LE(o);
const u32 = (o: number) => b.readUInt32LE(o);
const u8 = (o: number) => b[o];
const N = 6000, END = 81337;
function payLen(t: number, p: number): number {
  switch (t) {
    case 1: return 3 + u16(p);
    case 2: return 6 + u16(p);
    case 3: return 9 + 4 * u8(p + 5);
    case 4: return 5;
    case 5: return 0;
    case 6: return 7;
    case 8: return 1;
    case 9: return 4;
    case 11: return 6 + u32(p + 4);
    case 12: return 7;
    case 14: return 25 + u16(p);
    case 15: return 4;
    case 19: return 18;
    case 20: return 2;
    case 23: return 4;
    case 24: return 8;
    case 35: return 6 + u16(p + 4);
    case 40: return 4;
    case 41: return 4;
    case 43: return 16;
    case 44: return 9 + 4 * u16(p + 5);
    case 45: return 0;
    case 47: return 7;
    case 48: return 24 + u16(p);
    case 49: return 9;
    case 52: return 0;
    case 53: return 8;
    case 57: return 4;
    case 62: return 14;
    case 63: return 12;
    case 77: return 7 + 4 * u32(p + 4);
    default: return -1;
  }
}
const memo = new Map<string, boolean>();
const path: string[] = [];
function go(i: number, p: number): boolean {
  if (i === N) return p === END;
  if (p + 8 > END) return false;
  const key = i + ":" + p;
  const m = memo.get(key); if (m !== undefined) return m;
  const fl = u32(p + 4);
  let ok = false;
  if ((fl & 1) === 0) {
    ok = go(i + 1, p + 8);
  } else {
    const t = b[p + 8];
    let L = payLen(t, p + 9);
    if (L < 0) {
      for (let cand = 0; cand <= 70; cand++) { if (go(i + 1, p + 9 + cand)) { path.push(`tile${i}@${p} unknownType=${t} payload=${cand} fg=${u16(p)}`); ok = true; break; } }
    } else if (p + 9 + L <= END) {
      ok = go(i + 1, p + 9 + L);
    }
  }
  memo.set(key, ok);
  return ok;
}
const res = go(0, 85);
console.log("found", res);
console.log(path.slice(0, 20).join("\n"));