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
  const r = rule(fg);
  const out: { adv: number; cost: number; note: string }[] = [];
  const known = items.has(fg);
  let Lr = 0; if (r) { try { Lr = r.len(p + 8); } catch { Lr = 0; } }
  if (known) {
    if (r && Lr > 0) out.push({ adv: 8 + Lr, cost: 0, note: "rule" });
    else out.push({ adv: 8, cost: 0, note: "plain" });
    return out;
  }
  out.push({ adv: 8, cost: 1, note: "none" });
  const t = u8(p + 8);
  let Lt = -1; try { Lt = payLen(t, p + 9); } catch { Lt = -1; }
  if (Lt >= 0 && Lt <= 400) out.push({ adv: 8 + 1 + Lt, cost: 0, note: `type${t}` });
  return out.filter(o => o.adv > 0);
};
const fwd: Set<number>[] = [];
let cur = new Set<number>([90]);
for (let i = 0; i < N; i++) {
  fwd.push(cur);
  const next = new Set<number>();
  for (const p of cur) { for (const o of opts(p)) { const q = p + o.adv; if (q <= END) next.add(q); } }
  cur = next;
  if (cur.size === 0) { console.log("dead", i); break; }
}
const good: Set<number>[] = new Array(N + 1); good[N] = new Set<number>([END]);
for (let i = N - 1; i >= 0; i--) {
  const g = new Set<number>(); const ng = good[i + 1];
  for (const p of fwd[i]) { for (const o of opts(p)) if (ng.has(p + o.adv)) { g.add(p); break; } }
  good[i] = g;
}
console.log("start ok", good[0].has(90));
let front = new Map<number, { c: number; p: number; note: string }>(); front.set(90, { c: 0, p: -1, note: "" });
const layers: Map<number, { c: number; p: number; note: string }>[] = [];
for (let i = 0; i < N; i++) {
  const next = new Map<number, { c: number; p: number; note: string }>(); const gi = good[i + 1];
  for (const [p, st] of front) for (const o of opts(p)) {
    const q = p + o.adv; if (!gi.has(q)) continue;
    const c = st.c + o.cost; const e = next.get(q);
    if (!e || c < e.c) next.set(q, { c, p, note: o.note });
  }
  layers.push(next); front = next;
}
const fin = front.get(END);
console.log("mincost", fin ? fin.c : "none");
if (fin) {
  const offs: number[] = new Array(N); const notes: string[] = new Array(N);
  let p = END;
  for (let i = N - 1; i >= 0; i--) { const st = layers[i].get(p)!; offs[i] = st.p; notes[i] = st.note; p = st.p; }
  const startSet = new Set(offs);
  const anchors: number[] = [];
  for (let o = 90; o + 9 < END; o++) {
    if (u16(o) !== 3528) continue; if (b[o + 8] !== 35) continue;
    const id = b.readUInt32LE(o + 9), len = u16(o + 13);
    if (id > 400000 || len > 300) continue; anchors.push(o);
  }
  const uniq = [...new Set(anchors)].sort((x, y) => x - y);
  const hit = uniq.filter(a => startSet.has(a)).length;
  let unknown = 0; const out: any[] = [];
  for (let i = 0; i < N; i++) {
    const o = offs[i]; const adv = (i + 1 < N ? offs[i + 1] : END) - o;
    const fg = u16(o), bg = u16(o + 2), fl = b.readUInt32LE(o + 4);
    if (fg && !items.has(fg)) unknown++;
    out.push({ fg, bg, flags: fl, extra: adv > 8 ? b.subarray(o + 8, o + adv).toString("hex") : null, note: notes[i] });
  }
  console.log("anchors", uniq.length, "matched", hit, "unknownFg tiles", unknown);
  const suspicious = out.map((t, i) => ({ i, ...t })).filter(t => t.note === "none" && t.fg && !items.has(t.fg));
  console.log("unknown-without-extra", suspicious.length);
  require("fs").writeFileSync("build/world_TRADE_parsed.json", JSON.stringify(out));
  console.log("written build/world_TRADE_parsed.json");
  console.log(JSON.stringify(out.slice(0, 3)));
const N = 6000, END = 56866, S0 = 90;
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
const mkOpts = (p: number) => {
  const fg = u16(p);
  const r = rule(fg);
  const out: { adv: number; cost: number; note: string }[] = [];
  let Lr = 0; if (r) { try { Lr = r.len(p + 8); } catch { Lr = 0; } }
  if (r && Lr > 0) { out.push({ adv: 8 + Lr, cost: 0, note: "rule" }); return out; }
  if (items.has(fg)) { out.push({ adv: 8, cost: 0, note: "plain" }); return out; }
  const t = u8(p + 8);
  let Lt = -1; try { Lt = payLen(t, p + 9); } catch { Lt = -1; }
  out.push({ adv: 8, cost: 1, note: "none" });
  if (Lt >= 0 && Lt <= 400) out.push({ adv: 8 + 1 + Lt, cost: 0, note: `type${t}` });
  return out;
};
const fwd: Set<number>[] = [];
let cur = new Set<number>([S0]);
for (let i = 0; i < N; i++) {
  fwd.push(cur);
  const next = new Set<number>();
  for (const p of cur) for (const o of mkOpts(p)) { const q = p + o.adv; if (q <= END) next.add(q); }
  cur = next;
  if (cur.size === 0) { console.log("dead at", i); break; }
}
console.log("after 6000 tiles: size", cur.size, "hasEND", cur.has(END));
const good: Set<number>[] = new Array(N + 1); good[N] = new Set<number>([END]);
for (let i = N - 1; i >= 0; i--) {
  const g = new Set<number>(); const ng = good[i + 1];
  for (const p of fwd[i]) for (const o of mkOpts(p)) if (ng.has(p + o.adv)) { g.add(p); break; }
  good[i] = g;
}
console.log("startOk", good[0].has(S0));
let front = new Map<number, { c: number; p: number; note: string }>(); front.set(S0, { c: 0, p: -1, note: "" });
const layers: Map<number, { c: number; p: number; note: string }>[] = [];
for (let i = 0; i < N; i++) {
  const next = new Map<number, { c: number; p: number; note: string }>(); const gi = good[i + 1];
  for (const [p, st] of front) for (const o of mkOpts(p)) {
    const q = p + o.adv; if (!gi.has(q)) continue;
    const c = st.c + o.cost; const e = next.get(q);
    if (!e || c < e.c) next.set(q, { c, p, note: o.note });
  }
  layers.push(next); front = next;
}
const fin = front.get(END);
console.log("mincost", fin ? fin.c : "none");
if (fin) {
  const offs: number[] = new Array(N); const notes: string[] = new Array(N);
  let p = END;
  for (let i = N - 1; i >= 0; i--) { const st = layers[i].get(p)!; offs[i] = st.p; notes[i] = st.note; p = st.p; }
  const startSet = new Set(offs);
  const anchors: number[] = [];
  for (let o = S0; o + 9 < END; o++) {
    if (u16(o) !== 3528) continue; if (b[o + 8] !== 35) continue;
    const id = b.readUInt32LE(o + 9), len = u16(o + 13);
    if (id > 400000 || len > 300) continue; anchors.push(o);
  }
  const uniq = [...new Set(anchors)].sort((x, y) => x - y);
  const hit = uniq.filter(a => startSet.has(a)).length;
  let unknown = 0; const tilesOut: any[] = [];
  for (let i = 0; i < N; i++) {
    const o = offs[i]; const adv = (i + 1 < N ? offs[i + 1] : END) - o;
    const fg = u16(o), bg = u16(o + 2), fl = b.readUInt32LE(o + 4);
    if (fg && !items.has(fg)) unknown++;
    tilesOut.push({ fg, bg, flags: fl, extra: adv > 8 ? b.subarray(o + 8, o + adv).toString("hex") : null, note: notes[i] });
  }
  console.log("anchors", uniq.length, "matched", hit, "unknownFg", unknown);
  const locks = tilesOut.filter(t => t.extra && (t.extra as string).startsWith("03"));
  console.log("type-3 extras", locks.length, JSON.stringify(locks.slice(0, 3)));
  const nonBlank = tilesOut.filter(t => t.fg || t.bg).length;
  console.log("nonblank tiles", nonBlank);
  require("fs").writeFileSync("build/world_TRADE_parsed.json", JSON.stringify(tilesOut));
  console.log("sample", JSON.stringify(tilesOut.filter(t=>t.fg||t.bg).slice(0, 4)));
}