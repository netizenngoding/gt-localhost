import fs from "node:fs";
const KEY = "PBG892FXX982ABC*";
const b = fs.readFileSync(process.argv[2]);
const ib = fs.readFileSync(process.argv[3]);
const valid = new Set<number>([0]);
{
  const version = ib.readUInt16LE(0), count = ib.readUInt32LE(2);
  let pos = 6;
  const rd = () => { const l = ib.readUInt16LE(pos); pos += 2; const s = ib.toString("latin1", pos, pos + l); pos += l; return s; };
  for (let i = 0; i < count; i++) {
    const id = ib.readUInt32LE(pos); pos += 8;
    const nl = ib.readUInt16LE(pos); pos += 2 + nl;
    rd(); pos += 23; rd(); pos += 8; rd(); rd(); rd(); rd(); pos += 24; rd(); rd(); rd(); pos += 80;
    if (version >= 11) rd();
    if (version >= 12) pos += 13;
    if (version >= 13) pos += 4;
    if (version >= 14) pos += 4;
    if (version >= 15) { pos += 25; rd(); }
    if (version >= 16) rd();
    if (version >= 17) pos += 4;
    if (version >= 18) pos += 4;
    valid.add(id);
  }
}
const u16 = (o: number) => b.readUInt16LE(o);
const u32 = (o: number) => b.readUInt32LE(o);
const u8 = (o: number) => b[o];
const N = 6000, END = 81337;
function payLen(t: number, p: number): number {
  switch (t) {
    case 1: return 3 + u16(p);
    case 2: return 6 + u16(p);
    case 3: return 9 + 4 * u8(p + 5);
    case 4: case 6: case 12: case 47: return t === 3 ? 0 : (t === 4 ? 5 : (t === 6 ? 7 : (t === 12 ? 7 : 7)));
    case 5: case 45: case 52: return 0;
    case 8: return 1;
    case 9: case 23: case 40: return 4;
    case 11: return 6 + u32(p + 4);
    case 14: return 25 + u16(p);
    case 15: return 4;
    case 19: return 18;
    case 20: return 2;
    case 24: return 8;
    case 35: return 6 + u16(p + 4);
    case 41: return 4;
    case 43: return 16;
    case 44: return 9 + 4 * u16(p + 5);
    case 48: return 24 + u16(p);
    case 49: return 9;
    case 53: return 8;
    case 57: return 4;
    case 62: return 14;
    case 63: return 12;
    case 77: return 7 + 4 * u32(p + 4);
    default: return -1;
  }
}
let cur = new Map<number, number>(); cur.set(85, -1);
const pv: Map<number, number>[] = [];
for (let i = 0; i < N; i++) {
  const next = new Map<number, number>();
  for (const p of cur.keys()) {
    if (p + 8 > END) continue;
    const fg = u16(p), bg = u16(p + 2);
    if (!valid.has(fg) || !valid.has(bg)) continue;
    const fl = u32(p + 4);
    const push = (q: number) => { if (q <= END && !next.has(q)) next.set(q, p); };
    if ((fl & 1) === 0) { push(p + 8); continue; }
    const t = b[p + 8];
    const L = payLen(t, p + 9);
    if (L >= 0) { push(p + 9 + L); }
    else { for (const cand of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 30]) push(p + 9 + cand); }
  }
  pv.push(next);
  cur = next;
  if (cur.size === 0) { console.log("dead at tile", i); break; }
  if (i % 1000 === 0) console.log("tile", i, "states", cur.size);
}
console.log("final states", cur.size, "END?", cur.has(END));
if (cur.has(END)) {
  const offs: number[] = []; let p = END;
  for (let i = N - 1; i >= 0; i--) { offs.push(p); const q = pv[i].get(p)!; p = q; }
  offs.reverse();
  const sample = offs.map((o, i) => `${i}@${o} fg=${u16(o)} type=${(u32(o + 4) & 1) ? b[o + 8] : "-"}`);
  console.log(sample.slice(0, 30).join("\n"));
}