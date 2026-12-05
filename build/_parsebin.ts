import fs from "node:fs";
const bin = fs.readFileSync(process.argv[2]);
const start = Number(process.argv[3] ?? 85);
const N = Number(process.argv[4] ?? 6000);
const W = 100;
let p = start;
const rd16 = (o: number) => bin.readUInt16LE(o);
const rd32 = (o: number) => bin.readUInt32LE(o);
let bad = 0, first = -1;
for (let i = 0; i < N; i++) {
  if (p + 8 > bin.length) { console.log("EOF at tile", i, p); break; }
  const at = p;
  const fg = rd16(p), bg = rd16(p + 2), par = rd16(p + 4), fl = rd16(p + 6);
  const plausible = (fg === 0 || fg <= 16568) && (bg === 0 || bg <= 16568) && par < 6000 && (fl & ~0x000f) === 0;
  if (!plausible && first < 0) {
    first = i;
    console.log(`first anomaly tile ${i} (${i % W},${Math.floor(i / W)}) at ${at}: fg=${fg} bg=${bg} par=${par} fl=0x${fl.toString(16)}`);
    const lo = Math.max(start, at - 24);
    for (let o = lo; o < at + 32; o += 8) {
      const row = bin.subarray(o, o + 8);
      console.log(o.toString().padStart(6), [...row].map((b) => b.toString(16).padStart(2, "0")).join(" "));
    }
  }
  if (!plausible) bad++;
  p += 8;
  if ((fl & 0x0002) !== 0) p += 2;
  if ((fl & 0x0001) !== 0) {
    if (p >= bin.length) break;
    const t = bin[p]; p += 1;
    if (t === 0) continue;
    if (t === 1) { const l = rd16(p); p += 3 + l; }
    else if (t === 2) { const l = rd16(p); p += 6 + l; }
    else if (t === 3) { const n = rd32(p + 5); p += 9 + n * 4; }
    else if (t === 4) p += 5;
    else if (t === 6) p += 7;
    else if (t === 9) p += 4;
    else if (t === 12) p += 7;
    else if (t === 14) { const l = rd16(p); p += 2 + l + 23; }
    else if (t === 20) p += 2;
    else if (t === 23) p += 4;
    else if (t === 24) p += 8;
    else if (t === 35) { const l = rd16(p + 4); p += 6 + l; }
    else if (t === 40) p += 4;
    else if (t === 43) p += 16;
    else if (t === 48) { const l = rd16(p); p += 2 + l + 22; }
    else if (t === 49) p += 9;
    else if (t === 62) p += 14;
    else if (t === 66) p += 1;
    else if (t === 69 || t === 70) p += 12;
    else if (t === 77) { const n = rd32(p + 4); p += 8 + n * 4; }
    else { console.log("unknown extra type", t, "at", p - 1, "tile", i); break; }
  }
}
console.log("bad", bad, "of", N, "endOffset", p, "binLen", bin.length);