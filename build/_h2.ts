import fs from "node:fs";
const bin = fs.readFileSync(process.argv[2]);
const N = 6000;
const rd16 = (o: number) => bin.readUInt16LE(o);
const rd32 = (o: number) => bin.readUInt32LE(o);
const typeCount: Record<number, number> = {};
let p = 85;
let i = 0;
for (; i < N; i++) {
  if (p + 9 > bin.length) { console.log("EOF", i, p); break; }
  const fg = rd16(p), bg = rd16(p + 2), par = rd16(p + 4), fl = rd16(p + 6);
  if (fg > 16568 || bg > 16568 || par >= 6000) { console.log("implausible tile", i, "at", p, fg, bg, par, fl); break; }
  const t = bin[p + 8];
  typeCount[t] = (typeCount[t] || 0) + 1;
  p += 9;
  if (t === 0) continue;
  if (t === 1) { p += 3 + rd16(p); }
  else if (t === 2) { p += 6 + rd16(p); }
  else if (t === 3) { p += 9 + rd32(p + 5) * 4; }
  else if (t === 4) p += 5;
  else if (t === 6) p += 7;
  else if (t === 9) p += 4;
  else if (t === 12) p += 7;
  else if (t === 14) { p += 2 + rd16(p) + 23; }
  else if (t === 20) p += 2;
  else if (t === 23) p += 4;
  else if (t === 24) p += 8;
  else if (t === 35) { p += 6 + rd16(p + 4); }
  else if (t === 40) p += 4;
  else if (t === 43) p += 16;
  else if (t === 48) { p += 2 + rd16(p) + 22; }
  else if (t === 49) p += 9;
  else if (t === 62) p += 14;
  else if (t === 66) p += 1;
  else if (t === 69 || t === 70) p += 12;
  else if (t === 77) { p += 8 + rd32(p + 4) * 4; }
  else { console.log("unknown type", t, "tile", i, "at", p - 1, "bytes", [...bin.subarray(p - 1, p + 20)].map((b) => b.toString(16).padStart(2, "0")).join(" ")); break; }
}
console.log("tiles", i, "end", p, "len", bin.length, "tail", bin.subarray(p, p + 16).toString("hex"));
console.log("types", JSON.stringify(typeCount));