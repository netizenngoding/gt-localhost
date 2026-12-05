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
const info = (p: number) => { const fg = u16(p); const r = rule(fg); let L = 0; if (r) { try { L = r.len(p + 8); } catch { L = 0; } } return { fg, r, L }; };
const anchors: number[] = [];
for (let o = 85; o + 9 < END; o++) {
  if (u16(o) !== 3528) continue;
  if (b[o + 8] !== 35) continue;
  const id = b.readUInt32LE(o + 9), len = u16(o + 13);
  if (id > 400000 || len > 300) continue;
  anchors.push(o);
}
const uniq = [...new Set(anchors)].filter(a => a >= 85 && a < END).sort((x, y) => x - y);
console.log("anchors", uniq.length, "first", uniq[0], "last", uniq[uniq.length - 1]);
const bounds = [START, ...uniq, END];
let tileIdx = 0; const anomalies: string[] = []; let segs = 0;
for (let bi = 0; bi + 1 < bounds.length; bi++) {
  const A = bounds[bi], B = bounds[bi + 1];
  if (B <= A) continue;
  const dist = new Map<number, number>(); dist.set(A, 0);
  const prevOf: Map<number, number>[] = [];
  let frontier = new Set<number>([A]);
  const layers: Map<number, number>[] = [];
  let ok = A === B;
  let steps = 0;
  while (!ok && frontier.size && steps < 20000) {
    steps++;
    const next = new Map<number, number>();
    for (const p of frontier) {
      if (p + 8 > B) continue;
      const { L } = info(p);
      const opts: number[] = [8];
      if (L > 0) opts.push(8 + L);
      for (const adv of opts) { const q = p + adv; if (q <= B && !next.has(q)) next.set(q, p); }
    }
    layers.push(next);
    frontier = new Set(next.keys());
    if (frontier.has(B)) ok = true;
  }
  if (!ok) { console.log(`SEG ${bi} ${A}->${B} UNSOLVED (frontier ${frontier.size})`); continue; }
  segs++;
  // reconstruct
  let p = B; const offs: number[] = [];
  for (let li = layers.length - 1; li >= 0; li--) { const q = layers[li].get(p); if (q === undefined) break; offs.push(q); p = q; }
  offs.reverse();
  if (p !== A) { console.log(`SEG ${bi} reconstruct mismatch ${p} vs ${A}`); }
  for (let k = 0; k < offs.length; k++) {
    const o = offs[k];
    const nxt = k + 1 < offs.length ? offs[k + 1] : B;
    const adv = nxt - o;
    const { fg, L } = info(o);
    if (L > 0 && adv !== 8 + L) anomalies.push(`idx${tileIdx + k}@${o} fg=${fg}(${items.get(fg)?.name ?? "?"}) ruleAdv=${8 + L} got=${adv} hex=${b.subarray(o + 8, o + adv).toString("hex")}`);
    if (L === 0 && adv !== 8) anomalies.push(`idx${tileIdx + k}@${o} fg=${fg}(${items.get(fg)?.name ?? "?"}) norule got=${adv} hex=${b.subarray(o + 8, o + adv).toString("hex")}`);
  }
  tileIdx += offs.length;
}
console.log("segments solved", segs, "of", bounds.length - 1, "tiles so far", tileIdx);
console.log("anomalies", anomalies.length);
console.log(anomalies.slice(0, 40).join("\n"));