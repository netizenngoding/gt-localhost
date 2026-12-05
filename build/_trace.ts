import fs from "node:fs";
const bin = fs.readFileSync(process.argv[2]);
const u16 = (o: number) => bin.readUInt16LE(o);
const u32 = (o: number) => bin.readUInt32LE(o);
const i32 = (o: number) => bin.readInt32LE(o);
const unknownTypes: number[] = [];
export function skipExtra(b: Buffer, p0: number, t: number, fg: number): number {
  let p = p0;
  const str = () => { const n = u16(p); p += 2 + n; };
  switch (t) {
    case 1: str(); p += 1; break;
    case 2: str(); p += 4; break;
    case 3: { p += 1 + 4; const n = u32(p); p += 4 + n * 4 + 1 + 7; if (fg === 5814) p += 16; break; }
    case 4: p += 5; break;
    case 6: str(); str(); str(); p += 1; break;
    case 7: str(); str(); str(); p += 1; break;
    case 8: p += 1; break;
    case 9: p += 4; break;
    case 10: p += 5; break;
    case 11: p += 4; str(); break;
    case 12: str(); str(); str(); p += 1; break;
    case 14: str(); p += 1 + 4 + 9 * 2; break;
    case 15: p += 4; break;
    case 16: p += 1; break;
    case 17: break;
    case 18: p += 5; break;
    case 19: p += 9 * 2; break;
    case 20: str(); break;
    case 21: str(); p += 4 + 1; break;
    case 23: p += 4; break;
    case 24: p += 8; break;
    case 25: { p += 1; const n = u32(p); p += 4 + (n / 2) * 8; break; }
    case 26: p += 5; break;
    case 27: p += 4; break;
    case 28: p += 2 + 4; break;
    case 30: p += 1 + 4; break;
    case 31: { p += 1; str(); p += 4 + 4 + 4 + 1 + 4 * 4; break; }
    case 32: { const n = u16(p); p += 2 + n * 4; break; }
    case 33: str(); break;
    case 34: break;
    case 35: p += 4; str(); break;
    case 36: str(); p += 12; break;
    case 37: { str(); p += 4; const n = u32(p); p += 4 + n * 4; break; }
    case 38: p += 4; break;
    case 39: p += 4; break;
    case 40: p += 4; break;
    case 41: p += 4; break;
    case 42: p += 21; break;
    case 43: p += 16; break;
    case 44: { p += 1 + 4; const n = u32(p); p += 4 + n * 4; break; }
    case 45: break;
    case 47: { str(); p += 4 + 1; break; }
    case 48: { str(); p += 7 * 4 + 2 * 2; break; }
    case 49: p += 9; break;
    case 50: p += 4; break;
    case 51: break;
    case 52: break;
    case 53: p += 8; break;
    case 54: { const n = u16(p); p += 2 + (n / 13) * 13; break; }
    case 55: { p += 4; const n = u32(p); p += 4 + n * 8 + 12; break; }
    case 56: { str(); p += 4; break; }
    case 57: p += 4; break;
    case 58: break;
    case 59: break;
    case 60: p += 5; break;
    case 61: p += 4 + 2 + 4 + 4 + 4 + 4; break;
    case 62: p += 4 + 4 + 2 + 4; break;
    case 63: { p += 4 + 4; const n = u32(p); p += 4 + n * 15; break; }
    case 65: p += 17; break;
    case 66: p += 1; break;
    case 67: { p += 4; const n = u32(p); p += 4 + n * 4; break; }
    case 68: p += 12; break;
    case 69: p += 16; break;
    case 72: p += 12; break;
    case 73: p += 4; break;
    case 74: break;
    case 75: p += 7; break;
    case 77: { p += 4; const n = u32(p); p += 4 + n * 4; break; }
    case 79: break;
    case 80: p += 1 + 4 + 3; break;
    case 81: p += 8; break;
    default: unknownTypes.push(t); break;
  }
  return p;
}
const hits: string[] = [];
for (let s = 0; s < 140; s++) {
  try {
    const version = u16(s), flags = u32(s + 2), nameLen = u16(s + 6);
    if (nameLen < 1 || nameLen > 40) continue;
    const name = bin.subarray(s + 8, s + 8 + nameLen).toString("latin1");
    if (!/^[A-Za-z0-9_]+$/.test(name)) continue;
    const w = u32(s + 8 + nameLen), h = u32(s + 12 + nameLen), tc = u32(s + 16 + nameLen);
    if (w !== 100 || h !== 60 || tc !== 6000) continue;
    let p = s + 8 + nameLen + 12 + 5;
    let ok = 0, bad = -1, badType = -1; let suspicious = 0; const firstSusp: string[] = [];
    for (let i = 0; i < 6000; i++) {
      if (p + 8 > bin.length) { bad = i; break; }
      const fg = u16(p), bg = u16(p + 2), par = u16(p + 4), fl = u16(p + 6);
      const tileOff = p;
      p += 8;
      if (fl & 2) p += 2;
      if (fl & 1) { const t = bin[p]; p += 1; const np = skipExtra(bin, p, t, fg); if (np < 0) { bad = i; badType = t; break; } p = np; }
      if (i >= 2630) console.log(`tile ${i} off ${tileOff} fg=${fg} bg=${bg} par=${par} fl=0x${fl.toString(16)} type=${(fl & 1) ? bin[tileOff + 8 + ((fl & 2) ? 2 : 0)] : -1}`);
      if (fg > 25000 || bg > 25000 || par >= 6000) { suspicious++; if (firstSusp.length < 5) firstSusp.push(`tile${i} fg=${fg} bg=${bg} par=${par} fl=0x${fl.toString(16)}`); }
      ok++;
    }
    hits.push(`s=${s} ver=0x${version.toString(16)} tilesOk=${ok} bad=${bad} badType=${badType} end=${p} rest=${bin.length - p} susp=${suspicious} ${firstSusp.join(" ; ")} unk=${JSON.stringify([...new Set(unknownTypes)])}`);
  } catch { }
}
console.log(hits.join("\n") || "no header match");