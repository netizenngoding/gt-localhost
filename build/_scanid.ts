import fs from "node:fs";
const bin = fs.readFileSync(process.argv[2]);
const target = Number(process.argv[3]);
const rd16 = (o: number) => bin.readUInt16LE(o);
const hits: number[] = [];
for (let o = 85; o < bin.length - 8; o++) if (rd16(o) === target) hits.push(o);
console.log("hits", hits.length);
for (const o of hits.slice(0, 12)) {
  const fg = rd16(o), bg = rd16(o + 2), par = rd16(o + 4), fl = rd16(o + 6);
  const br = [...bin.subarray(o, o + 28)].map((b) => b.toString(16).padStart(2, "0")).join(" ");
  console.log(`@${o} fg=${fg} bg=${bg} par=${par} fl=0x${fl.toString(16)} type=${bin[o + 8]} | ${br}`);
}