import fs from "node:fs";
const bin = fs.readFileSync(process.argv[2]);
const rd16 = (o: number) => bin.readUInt16LE(o);
const rd32 = (o: number) => bin.readUInt32LE(o);
let p = 85;
for (let i = 0; i < 6000; i++) {
  if (p + 8 > bin.length) break;
  const fg = rd16(p), bg = rd16(p + 2), par = rd16(p + 4), fl = rd16(p + 6);
  if (fg > 16568 || bg > 16568 || par >= 6000) { console.log("bad", i, p, fg, bg, par, fl); break; }
  p += 8;
  if ((fl & 1) === 0) continue;
  const t = bin[p]; p += 1;
  const start = p;
  let size = 0;
  if (t === 1) size = 3 + rd16(p);
  else if (t === 2) size = 6 + rd16(p);
  else if (t === 3) size = 9 + rd32(p + 5) * 4;
  else if (t === 4) size = 5;
  else if (t === 6) size = 7;
  else if (t === 9) size = 4;
  else if (t === 12) size = 7;
  else if (t === 14) size = 2 + rd16(p) + 23;
  else if (t === 20) size = 2;
  else if (t === 23) size = 4;
  else if (t === 24) size = 8;
  else if (t === 35) size = 6 + rd16(p + 4);
  else if (t === 40) size = 4;
  else if (t === 43) size = 16;
  else if (t === 48) size = 2 + rd16(p) + 22;
  else if (t === 49) size = 9;
  else if (t === 62) size = 14;
  else if (t === 66) size = 1;
  else if (t === 69 || t === 70) size = 12;
  else if (t === 77) size = 8 + rd32(p + 4) * 4;
  else { console.log("unknown", t, i, p); break; }
  console.log(`tile ${i} (${i % 100},${Math.floor(i / 100)}) @${p - 9} fg=${fg} bg=${bg} par=${par} fl=0x${fl.toString(16)} type=${t} labelLen=${rd16(p)} size=${size}`);
  const lab = bin.subarray(p + 2, p + 2 + Math.min(rd16(p), 40)).toString("latin1");
  if (rd16(p) > 0 && rd16(p) < 200) console.log("   label:", JSON.stringify(lab));
  p = start + size;
}