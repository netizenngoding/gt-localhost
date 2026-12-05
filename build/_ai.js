const fs = require("node:fs");
const raw = JSON.parse(fs.readFileSync("data_store/players.json", "utf8"));
const arr = Array.isArray(raw) ? raw : (raw.players || Object.values(raw));
console.log("count", arr.length, "keys", Object.keys(arr[0]||{}).slice(0,14).join(","));
for (const p of arr) { const n = p.name || ""; if (/SSUTEST|_\d+$/.test(n)) console.log(p.userId, JSON.stringify(n), "spawn=", p.spawnWorld); }