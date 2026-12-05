import fs from "node:fs";
const b = fs.readFileSync(process.argv[2]);
const u32 = (o: number) => b.readUInt32LE(o);
const L = b.length;
for (let p = L - 8 - 16 * 300; p < L; p++) {
  const a = u32(p), c = u32(p + 4);
  if (a !== c) continue;
  const rest = L - p;
  if (rest === 8 + 16 * a) console.log("tail start", p, "drops", a, "rest", rest);
}
console.log("last 64 bytes:", b.subarray(L - 64).toString("hex"));