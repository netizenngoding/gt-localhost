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
const opt = (p: number) => {
  const fg = u16(p);
  const r = rule(fg);
  let L = 0;
  if (r) { try { L = r.len(p + 8); } catch { L = 0; } }
  return { fg, ruleLen: L > 0 ? 8 + L : 0, t: r ? r.t : -1 };
};
const fwd: Set<number>[] = [];
let cur = new Set<number>([START]);
for (let i = 0; i < N; i++) {
  fwd.push(cur);
  const next = new Set<number>();
  for (const p of cur) {
    if (p + 8 > END) continue;
    const { ruleLen } = opt(p);
    if (!next.has(p + 8)) next.add(p + 8);
    if (ruleLen > 0 && p + ruleLen <= END) next.add(p + ruleLen);
  }
  cur = next;
  if (cur.size === 0) { console.log("dead at", i); break; }
}
const good: Set<number>[] = new Array(N + 1);
good[N] = new Set<number>([END]);
for (let i = N - 1; i >= 0; i--) {
  const g = new Set<number>();
  for (const p of fwd[i]) {
    const { ruleLen } = opt(p);
    if (good[i + 1] && good[i + 1].has(p + 8)) g.add(p);
    if (ruleLen > 0 && good[i + 1] && good[i + 1].has(p + ruleLen)) g.add(p);
  }
  good[i] = g;
}
console.log("reachable", good[0] && good[0].has(START));
const choices: string[] = [];
let p = START;
for (let i = 0; i < N; i++) {
  const { fg, ruleLen, t } = opt(p);
  const takeRule = ruleLen > 0 && good[i + 1].has(p + ruleLen);
  if (!takeRule && ruleLen > 0) choices.push(`tile${i}@${p} fg=${fg}(${items.get(fg)?.name ?? "?"}) ruleType=${t} ruleLen=${ruleLen} -> skipped, byte@type=${b[p + 8]}`);
  if (!takeRule && ruleLen === 0 && good[i + 1].has(p + 8)) { /* normal */ }
  p += takeRule ? ruleLen : 8;
}
console.log("end p", p);
console.log("skipped count", choices.length);
console.log(choices.slice(0, 80).join("\n"));