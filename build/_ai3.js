const fs = require("node:fs");
const list = JSON.parse(fs.readFileSync("data_store/players.json", "utf8"));
const hits = (Array.isArray(list)?list:Object.values(list)).filter(p => /SSUTEST/i.test(p.name||""));
for (const p of hits) console.log(p.userId, p.name, "device=", String(p.deviceKey||"").slice(0,26), "spawn=", p.spawnWorld);