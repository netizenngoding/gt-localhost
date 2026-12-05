const fs = require("node:fs");
const buf = fs.readFileSync("data/cache/items.dat");
console.log("items.dat bytes", buf.length);