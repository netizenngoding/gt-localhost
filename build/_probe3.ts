import fs from "node:fs";
const b = fs.readFileSync(process.argv[2]);
const u16 = (o: number) => b.readUInt16LE(o);
const u32 = (o: number) => b.readUInt32LE(o);
const F: Record<number, number> = { 1: 3, 2: 3, 3: 9, 4: 5, 6: 7, 9: 4, 12: 7, 14: 2, 20: 2, 23: 4, 24: 8, 35: 6, 40: 4, 43: 16, 48: 2, 49: 9, 62: 14, 66: 1, 69: 12, 70: 12, 77: 8 };
function probe(start: number, tileCount: number, END: number) {
  let p = start; const bad: string[] = []; const types = new Map<number, number>();
  for (let i = 0; i < tileCount; i++) {
    if (p + 8 > END) return { ok: false, why: `hdr@${i}`, p };
    const fl = u32(p + 4); p += 8;
    if ((fl & 1) === 0) continue;
    if (p + 1 > END) return { ok: false, why: `type@${i}`, p };
    const t = b[p]; p += 1; types.set(t, (types.get(t) || 0) + 1);
    let need = F[t];
    if (need === undefined) return { ok: false, why: `type${t}@${i}`, p };
    if (t === 1) need = 3 + u16(p);
    else if (t === 2) need = 6 + u16(p);
    else if (t === 14) need = 25 + u16(p);
    else if (t === 48) need = 24 + u16(p);
    else if (t === 35) need = 6 + u16(p + 4);
    else if (t === 3) need = 9 + u32(p + 5) * 4;
    else if (t === 77) need = 8 + u32(p + 4) * 4;
    if (p + need > END) return { ok: false, why: `len@${i}`, p };
    p += need;
  }
  return { ok: p === END, p, types };
}
const END = 81337;
for (let s = 60; s <= 200; s++) {
  const r = probe(s, 6000, END);
  if (r.ok) console.log("VALID start", s, "types", [...r.types!.entries()].map(([k,v])=>`${k}:${v}`).join(" "));
}
const r85 = probe(85, 6000, END);
console.log("start85 ok?", r85.ok, r85.p, r85.why ?? "");