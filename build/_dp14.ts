import fs from "node:fs";
const KEY = "PBG892FXX982ABC*";
const b = fs.readFileSync(process.argv[2]);
const itemsBuf = fs.readFileSync(process.argv[3]);
type Item = { id: number; at: number; name: string };
const items = new Map<number, Item>();
{
  const version = itemsBuf.readUInt16LE(0), count = itemsBuf.readUInt32LE(2);
  let pos = 6;
  const rd = () => { const l = itemsBuf.readUInt16LE(pos); pos += 2; const s = itemsBuf.toString("latin1", pos, pos + l); pos += l; return s; };
  for (let i = 0; i < count; i++) {
    const id = itemsBuf.readUInt32LE(pos);
    let at = itemsBuf[pos + 6]; if (at > 127) at -= 256;
    pos += 8;
    const nl = itemsBuf.readUInt16LE(pos); pos += 2;
    let name = "";
    for (let j = 0; j < nl; j++) name += String.fromCharCode(itemsBuf[pos + j] ^ KEY.charCodeAt((j + id) % KEY.length));
    pos += nl; rd(); pos += 23; rd(); pos += 8; rd(); rd(); rd(); rd(); pos += 24; rd(); rd(); rd(); pos += 80;
    if (version >= 11) rd();
    if (version >= 12) pos += 13;
    if (version >= 13) pos += 4;
    if (version >= 14) pos += 4;
    if (version >= 15) { pos += 25; rd(); }
    if (version >= 16) rd();
    if (version >= 17) pos += 4;
    if (version >= 18) pos += 4;
    items.set(id, { id, at, name });
  }
}
const u16 = (o: number) => b.readUInt16LE(o);
const u32 = (o: number) => b.readUInt32LE(o);
const CAM = new Set([10258, 1436, 8246]);
// returns [typeByte, fixedBase, lenFn] where lenFn reads variable tail from payload offset
function rule(fg: number): { t: number; len: (p: number) => number } | null {
  const it = items.get(fg);
  const at = it ? it.at : 0;
  const odd = fg % 2 === 1;
  if ([5638, 6948, 6946].includes(fg)) return { t: 62, len: () => 15 };
  if (at === -115 || [3760, 6950, 6952, 6954].includes(fg)) return { t: 6, len: () => 8 };
  if (at === 76) return { t: 35, len: (p) => 7 + u16(p + 5) };
  if (at === 51) return { t: 15, len: () => 5 };
  if (at === 83) return { t: 43, len: () => 17 };
  if (at === 63) return { t: 63, len: () => 13 };
  if (at === 85) return { t: 45, len: () => 1 };
  if (at === 46) return { t: 11, len: (p) => 7 + u16(p + 5) };
  if (at === 54) return { t: 53, len: () => 9 };
  if (at === 93) return { t: 52, len: () => 1 };
  if (at === 100) return { t: 57, len: () => 5 };
  if (at === 82) return { t: 41, len: () => 5 };
  if (at === 55) return { t: 19, len: () => 19 };
  if (at === 49) return { t: 14, len: (p) => 26 + u16(p + 1) };
  if (at === 84) return { t: 44, len: (p) => 10 + u16(p + 6) * 4 };
  if (at === -122) return { t: 19, len: () => 19 };
  if (at === 88) return { t: 48, len: (p) => 25 + u16(p + 1) };
  if (at === 87) return { t: 47, len: () => 8 };
  if (at === 34 || at === 97 || at === -126 || fg === 6016 || CAM.has(fg) || at === 59 || fg === 4722) return { t: 6, len: () => 8 };
  if (at === 90) return { t: 12, len: () => 12 };
  if (odd || at === 19) return { t: 4, len: () => 6 };
  if (at === 3) return { t: 3, len: (p) => 10 + b[p + 6] * 4 };
  if (at === 2) return { t: 1, len: (p) => 4 + u16(p + 1) };
  if (at === 13) return { t: 1, len: () => 8 };
  if (at === 10) return { t: 2, len: (p) => 7 + u32(p + 1) };
  if (at === 38) return { t: 9, len: () => 5 };
  if (at === 62) return { t: 24, len: () => 9 };
  if (at === 61) return { t: 23, len: () => 5 };
  if (at === 36) return { t: 8, len: () => 2 };
  if (at === 47 || at === 33) return { t: 12, len: () => 8 };
  if (at === 41 || at === 89 || at === 81) {
    if (fg === 3694 || fg === 5000) return { t: 40, len: () => 5 };
    if (fg === 3832) return { t: 49, len: () => 10 };
    return { t: 5, len: () => 1 };
  }
  if (at === 56) return { t: 6, len: () => 8 };
  if (at === 26) return { t: 1, len: (p) => 4 + u16(p + 1) };
  return null;
}
const N = 6000, START = 85, END = 56868;
const u8 = (o: number) => b[o];
function payLen(t: number, p: number): number {
  switch (t) {
    case 1: return 3 + u16(p);
    case 2: return 6 + u16(p);
    case 3: return 9 + 4 * u8(p + 5);
    case 4: return 5;
    case 5: case 45: case 52: return 0;
    case 6: case 12: return 7;
    case 8: return 1;
    case 9: case 23: case 40: case 41: return 4;
    case 11: return 6 + u32(p + 4);
    case 14: return 25 + u16(p);
    case 15: return 4;
    case 19: return 18;
    case 20: return 2;
    case 24: return 8;
    case 35: return 6 + u16(p + 4);
    case 43: return 16;
    case 44: return 9 + 4 * u16(p + 5);
    case 47: return 7;
    case 48: return 24 + u16(p);
    case 49: return 9;
    case 53: return 8;
    case 57: return 4;
    case 62: return 14;
    case 63: return 12;
    case 66: return 1;
    case 77: return 8 + 4 * u32(p + 4);
    default: return -1;
  }
}
const opts = (p: number) => {
  const fg = u16(p);
  const bg = u16(p + 2);
  if (fg !== 0 && !items.has(fg)) return [];
  if (bg !== 0 && !items.has(bg)) return [];
  const r = rule(fg);
  const out: { adv: number; cost: number; note: string }[] = [];
  out.push({ adv: 8, cost: r ? 2 : 0, note: "none" });
  let Lr = 0; if (r) { try { Lr = r.len(p + 8); } catch { Lr = 0; } }
  if (r && Lr > 0) out.push({ adv: 8 + Lr, cost: 0, note: "rule" });
  const t = u8(p + 8);
  let Lt = -1; try { Lt = payLen(t, p + 9); } catch { Lt = -1; }
  if (Lt >= 0 && Lt <= 300) out.push({ adv: 8 + 1 + Lt, cost: (r && Lr > 0 && t === r.t) ? 0 : 1, note: `type${t}` });
  return out.filter(o => o.adv > 0);
};
const fwd: Set<number>[] = [];
let cur = new Set<number>([START]);
for (let i = 0; i < N; i++) {
  fwd.push(cur);
  const next = new Set<number>();
  for (const p of cur) {
    for (const o of opts(p)) { const q = p + o.adv; if (q <= END) next.add(q); }
  }
  cur = next;
  if (cur.size === 0) { console.log("dead", i); break; }
}
console.log("fwd done, last size", cur.size);
const good: Set<number>[] = new Array(N + 1);
good[N] = new Set<number>([END]);
let tot = 1;
for (let i = N - 1; i >= 0; i--) {
  const g = new Set<number>(); const ng = good[i + 1];
  for (const p of fwd[i]) { for (const o of opts(p)) if (ng.has(p + o.adv)) { g.add(p); break; } }
  good[i] = g; tot += g.size;
}
console.log("good total", tot, "start", good[0].has(START));
type St = { cost: number; prev: number; note: string };
let front = new Map<number, St>(); front.set(START, { cost: 0, prev: -1, note: "" });
const layers: Map<number, St>[] = [];
for (let i = 0; i < N; i++) {
  const next = new Map<number, St>(); const gi = good[i + 1];
  for (const [p, st] of front) {
    for (const o of opts(p)) {
      const q = p + o.adv; if (!gi.has(q)) continue;
      const c = st.cost + o.cost; const e = next.get(q);
      if (!e || c < e.cost) next.set(q, { cost: c, prev: p, note: o.note });
    }
  }
  layers.push(next); front = next;
}
const fin = front.get(END);
console.log("mincost", fin ? fin.cost : "none");
if (fin) {
  const offs: number[] = new Array(N); const notes: string[] = new Array(N);
  let p = END;
  for (let i = N - 1; i >= 0; i--) { const st = layers[i].get(p)!; offs[i] = st.prev; notes[i] = st.note; p = st.prev; }
  const an: string[] = [];
  for (let i = 0; i < N; i++) { const o = offs[i]; const adv = (i + 1 < N ? offs[i + 1] : END) - o; const os = opts(o); const hit = os.find(x => x.adv === adv); const c = hit ? hit.cost : -1; if (c !== 0) an.push(`t${i}@${o} fg=${u16(o)}(${items.get(u16(o))?.name ?? "?"}) adv=${adv} note=${notes[i]} cost=${c} hex=${b.subarray(o + 8, Math.min(o + adv, o + 40)).toString("hex")}`); }
  console.log("costly tiles", an.length);
  console.log(an.slice(0, 40).join("\n"));
}