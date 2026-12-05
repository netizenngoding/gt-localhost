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
const OVFG = new Map<number, number>([[18776, 12], [3810, 18]]);
const OVAT = new Map<number, number>([[87, 10]]);
let pos = S0; const tiles: any[] = []; const hist = new Map<number, number>();
for (let idx = 0; idx < N; idx++) {
  const fg = u16(pos), bg = u16(pos + 2), fl = u32(pos + 4); const a = at.get(fg) ?? 0;
  const r = rule(fg); let adv = 8;
  if (OVFG.has(fg)) adv = 8 + OVFG.get(fg)!;
  else if (OVAT.has(a)) adv = 8 + OVAT.get(a)!;
  else if (r) { try { adv = 8 + r.len(pos + 8); } catch { adv = 8; } }
  let extra: any = null;
  if (adv > 8) { const ty = b[pos + 8]; hist.set(ty, (hist.get(ty) || 0) + 1); extra = { type: ty, hex: b.subarray(pos + 8, pos + adv).toString("hex") }; }
  tiles.push({ fg, bg, flags: fl, extra });
  pos += adv;
}
console.log("end", pos, "tiles", tiles.length, "nonblank", tiles.filter(t => t.fg || t.bg).length);
console.log("extra type hist", JSON.stringify([...hist.entries()].sort((x, y) => y[1] - x[1])));
const bad = tiles.filter(t => (t.fg && !at.has(t.fg)) || (t.bg && !at.has(t.bg)));
console.log("invalid ids", bad.length, JSON.stringify(bad.slice(0, 5)));
const easels = tiles.filter(t => t.extra && t.extra.type === 35).map(t => { const h = Buffer.from(t.extra.hex, "hex"); const L = h.readUInt16LE(5); return h.subarray(7, 7 + L).toString("latin1"); });
console.log("easels", easels.length, JSON.stringify(easels.slice(0, 4)));
const locks = tiles.filter(t => t.extra && t.extra.type === 3).map(t => ({ fg: t.fg, name: nm.get(t.fg), hex: t.extra.hex }));
console.log("locks", locks.length, JSON.stringify(locks.slice(0, 4)));
fs.writeFileSync("build/world_TRADE_tiles.json", JSON.stringify({ name: "TRADE", width: 100, height: 60, tiles }));
console.log("written build/world_TRADE_tiles.json");