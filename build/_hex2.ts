import fs from "node:fs";
const bin = fs.readFileSync(process.argv[2]);
const from = Number(process.argv[3] ?? 24440);
const to = Number(process.argv[4] ?? 24580);
for (let o = from; o < to; o += 16) {
  const row = bin.subarray(o, o + 16);
  console.log(o.toString().padStart(6), [...row].map((b) => b.toString(16).padStart(2, "0")).join(" "), "|", row.toString("latin1").replace(/[^ -~]/g, "."));
}