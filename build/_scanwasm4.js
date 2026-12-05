const fs = require("node:fs");
const buf = fs.readFileSync(process.argv[2]);
const text = buf.toString("latin1");
const idx = text.indexOf("audio/notes/piano_");
console.log("piano idx", idx);
const slice = text.slice(Math.max(0, idx - 3000), idx + 3000);
const runs = slice.match(/[ -~]{4,}/g) || [];
console.log(runs.filter(r => !/^[A-Za-z ]+$/.test(r) || r.length < 40).slice(0, 80).map(r => JSON.stringify(r)).join("\n"));