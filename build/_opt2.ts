import * as fs from "fs";
const b = fs.readFileSync(process.argv[2]);
const db = JSON.parse(fs.readFileSync("build/items_v26.json", "utf8"));
const at = new Map<number, number>(db.acts as [number, number][]);
const nm = new Map<number, string>(db.names as [number, string][]);
const u16 = (o: number) => b.readUInt16LE(o);
const u32 = (o: number) => b.readUInt32LE(o);
const CAM = new Set([10258, 1436, 8246]);
function rule(fg: number): { t: number; len: (p: number) => number } | null {
  const a = at.get(fg) ?? 0; const odd = fg % 2 === 1;
  if ([5638, 6948, 6946].includes(fg)) return { t: 62, len: () => 15 };
  if (a === -115 || [3760, 6950, 6952, 6954].includes(fg)) return { t: 6, len: () => 8 };
  if (a === 76) return { t: 35, len: (p) => 7 + u16(p + 5) };
  if (a === 51) return { t: 15, len: () => 5 };
  if (a === 83) return { t: 43, len: () => 17 };
  if (a === 63) return { t: 63, len: () => 13 };
  if (a === 85) return { t: 45, len: () => 1 };
  if (a === 46) return { t: 11, len: (p) => 7 + u16(p + 5) };
  if (a === 54) return { t: 53, len: () => 9 };
  if (a === 93) return { t: 52, len: () => 1 };
  if (a === 100) return { t: 57, len: () => 5 };
  if (a === 82) return { t: 41, len: () => 5 };
  if (a === 55) return { t: 19, len: () => 19 };
  if (a === 49) return { t: 14, len: (p) => 26 + u16(p + 1) };
  if (a === 84) return { t: 44, len: (p) => 10 + u16(p + 6) * 4 };
  if (a === -122) return { t: 19, len: () => 19 };
  if (a === 88) return { t: 48, len: (p) => 25 + u16(p + 1) };
  if (a === 87) return { t: 47, len: () => 8 };
  if (a === 34 || a === 97 || a === -126 || fg === 6016 || CAM.has(fg) || a === 59 || fg === 4722) return { t: 6, len: () => 8 };
  if (a === 90) return { t: 12, len: () => 12 };
  if (odd || a === 19) return { t: 4, len: () => 6 };
  if (a === 3) return { t: 3, len: (p) => 10 + b[p + 6] * 4 };
  if (a === 2) return { t: 1, len: (p) => 4 + u16(p + 1) };
  if (a === 13) return { t: 1, len: () => 8 };
  if (a === 10) return { t: 2, len: (p) => 7 + u32(p + 1) };
  if (a === 38) return { t: 9, len: () => 5 };
  if (a === 62) return { t: 24, len: () => 9 };
  if (a === 61) return { t: 23, len: () => 5 };
  if (a === 36) return { t: 8, len: () => 2 };
  if (a === 47 || a === 33) return { t: 12, len: () => 8 };
  if (a === 41 || a === 89 || a === 81) {
    if (fg === 3694 || fg === 5000) return { t: 40, len: () => 5 };
    if (fg === 3832) return { t: 49, len: () => 10 };
    return { t: 5, len: () => 1 };
  }
  if (a === 56) return { t: 6, len: () => 8 };
  return null;
}
const S0 = 90, N = 6000, END = 56866;
const anchors: number[] = [];
for (let o = S0; o + 20 < b.length; o++) { if (u16(o) !== 3528) continue; if (b[o + 8] !== 35) continue; if (u16(o + 13) > 300) continue; anchors.push(o); }
const uniq = [...new Set(anchors)];
function run(ov: Map<number, number>) {
  let pos = S0; const starts: number[] = [];
  for (let idx = 0; idx < N; idx++) {
    if (pos + 8 > b.length) break;
    const fg = u16(pos); const a = at.get(fg) ?? 0;
    const r = rule(fg); let adv = 8;
    if (ov.has(fg)) adv = 8 + ov.get(fg)!;
    else if (ov.has(a)) adv = 8 + ov.get(a)!;
    else if (r) { try { adv = 8 + r.len(pos + 8); } catch { adv = 8; } }
    starts.push(pos); pos += adv;
  }
  const ss = new Set(starts);
  return { pos, miss: uniq.filter(x => !ss.has(x)).length, n: starts.length };
}
const ov = new Map<number, number>([[87, 10]]);
let cur = run(ov);
console.log("start", JSON.stringify({ end: cur.pos, miss: cur.miss }));
const types = new Set<number>();
for (let i = 0; i < N; i++) {} 
{ let pos = S0; for (let idx = 0; idx < N; idx++) { if (pos + 8 > b.length) break; const fg = u16(pos); const a = at.get(fg) ?? 0; if (fg && rule(fg)) types.add(a); const r = rule(fg); let adv = 8; if (ov.has(a)) adv = 8 + ov.get(a)!; else if (r) { try { adv = 8 + r.len(pos + 8); } catch { adv = 8; } } pos += adv; } }
const fgList = new Set<number>();
{ let pos = S0; const ov2 = new Map(ov); for (let idx = 0; idx < N; idx++) { if (pos + 8 > b.length) break; const fg = u16(pos); const a = at.get(fg) ?? 0; const r = rule(fg); if (fg && r) fgList.add(fg); let adv = 8; if (ov2.has(a)) adv = 8 + ov2.get(a)!; else if (r) { try { adv = 8 + r.len(pos + 8); } catch { adv = 8; } } pos += adv; } }
const typeList: number[] = [...fgList];
console.log("types", typeList.length, JSON.stringify(typeList));
for (let round = 0; round < 12; round++) {
  let bestKey = [cur.miss, Math.abs(END - cur.pos)] as number[]; let bestT = -1, bestV = 0, bestRun: any = null;
  for (const t of typeList) {
    const baseV = ov.has(t) ? ov.get(t)! : (curVal(t));
    for (let d = -4; d <= 12; d++) {
      const v = (ov.has(t) ? baseV : baseV) + d; if (v < 0 || v > 60) continue;
      const trial = new Map(ov); trial.set(t, v);
      const r = run(trial);
      const key = [r.miss, Math.abs(END - r.pos)];
      if (key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) { bestKey = key; bestT = t; bestV = v; bestRun = r; }
    }
  }
  if (bestT < 0) { console.log("no improvement in round", round); break; }
  ov.set(bestT, bestV); cur = bestRun;
  console.log("round", round, "set type", bestT, "len", bestV, "end", cur.pos, "miss", cur.miss);
  if (cur.miss === 0 && cur.pos === END) break;
}
console.log("final ov", JSON.stringify([...ov.entries()]), "end", cur.pos, "miss", cur.miss);
function curVal(t: number): number {
  const d0 = 0;
  { const r = rule(t); if (r) { try { const v = r.len(S0 + 8); return v; } catch { return 0; } } }
  return 0;
}