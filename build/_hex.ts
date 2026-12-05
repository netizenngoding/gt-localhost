import fs from "node:fs";
const bin = fs.readFileSync(process.argv[2]);
const off = 48;
for (let i = off; i < off + 96; i += 16) {
  const row = bin.subarray(i, i + 16);
  console.log(i.toString().padStart(6), [...row].map((b) => b.toString(16).padStart(2, "0")).join(" "), "|", row.toString("latin1").replace(/[^ -~]/g, "."));
}