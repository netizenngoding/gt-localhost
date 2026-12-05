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
const S0 = 90, N = 6000;
let pos = S0; const rows: string[] = []; let unknownFg = 0; const distinct = new Map<number, number>();
let idx = 0; let firstBad = -1;
for (; idx < N; idx++) {
  if (pos + 8 > b.length) { console.log("overflow at tile", idx, pos); break; }
  const fg = u16(pos), bg = u16(pos + 2), fl = u32(pos + 4);
  if (fg && !at.has(fg)) { unknownFg++; if (firstBad < 0) firstBad = idx; }
  if (fg) distinct.set(fg, (distinct.get(fg) || 0) + 1);
  const r = rule(fg);
  let adv = 8;
  if (r) { try { adv = 8 + r.len(pos + 8); } catch { adv = 8; } }
  if (idx < 6 || (fg && rows.length < 12)) rows.push(`#${idx}@${pos} fg=${fg}(${nm.get(fg) ?? "?"}) bg=${bg} fl=${fl} adv=${adv}`);
  pos += adv;
}
console.log("tiles", idx, "endPos", pos, "target 56866", "unknownFg", unknownFg, "firstUnknownTile", firstBad, "distinctFg", distinct.size);
console.log(rows.join("\n"));
const unk = new Map<number, number>();
for (const [k, v] of distinct) if (!at.has(k)) unk.set(k, v);
console.log("unknown ids", JSON.stringify([...unk.entries()].sort((a,b)=>b[1]-a[1]).slice(0,40)));
const anchors: number[] = [];
for (let o = S0; o + 20 < b.length; o++) { if (u16(o) !== 3528) continue; if (b[o + 8] !== 35) continue; const L = u16(o + 13); if (L > 300) continue; anchors.push(o); }
const uniqA = [...new Set(anchors)];
let pos2 = S0; const seen = new Map<number, number>(); let ai = 0, miss = -1;
for (let i = 0; i < 6000; i++) { const fg = u16(pos2); const r = rule(fg); let adv = 8; if (r) { try { adv = 8 + r.len(pos2 + 8); } catch { adv = 8; } } seen.set(pos2, i); if (fg === 3528 && miss < 0 && !uniqA.includes(pos2)) miss = i; pos2 += adv; }
const hit = uniqA.filter(a => seen.has(a)).length;
console.log("easel anchors", uniqA.length, "hit", hit, "firstMissTile", miss);
const missingA = uniqA.filter(a => !seen.has(a));
console.log("first missing anchors", JSON.stringify(missingA.slice(0, 8)));
const posList = [...seen.keys()];
const near = (a: number) => posList.reduce((best, p) => Math.abs(p - a) < Math.abs(best - a) ? p : best, posList[0]);
for (const a of missingA.slice(0, 5)) console.log("anchor", a, "nearestParsePos", near(a), "diff", near(a) - a, "tileIdx", seen.get(near(a)));
const hitA = uniqA.filter(a => seen.has(a));
const before = hitA.filter(a => a < 27808).pop() ?? S0;
console.log("lastHitAnchorBefore", before);
const dump: string[] = [];
let pp = S0;
for (let i = 0; i < 6000; i++) {
  const fg = u16(pp), bg = u16(pp + 2), fl = u32(pp + 4); const r = rule(fg); let adv = 8; if (r) { try { adv = 8 + r.len(pp + 8); } catch { adv = 8; } }
  if (pp >= before - 80 && pp <= 27825) dump.push(`#${i}@${pp} fg=${fg}(${nm.get(fg) ?? "?"}) bg=${bg}(${nm.get(bg) ?? "?"}) fl=${fl} ty=${b[pp+8]} adv=${adv} hex=${b.subarray(pp+8, Math.min(pp+8+16, b.length)).toString("hex")}`);
  pp += adv;
}
console.log(dump.join("\n"));
const sus: string[] = [];
for (const [p, i] of seen) { const fg = u16(p), bg = u16(p + 2), fl = u32(p + 4); const bu = bg && !at.has(bg); if ((fg && !at.has(fg)) || bu) { sus.push(`#${i}@${p} fg=${fg}(${nm.get(fg) ?? "?"}) bg=${bg}(${nm.get(bg) ?? "?"}) fl=${fl}`); if (sus.length > 6) break; } }
console.log("suspect tiles\n" + sus.join("\n"));
const top = [...distinct.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k}:${nm.get(k)}x${v}`);
console.log("top fg", JSON.stringify(top));