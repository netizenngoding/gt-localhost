const fs = require("node:fs");
const arr = JSON.parse(fs.readFileSync("data_store/players.json", "utf8"));
const list = Array.isArray(arr) ? arr : Object.values(arr);
const hits = list.filter(p => /SSUTEST/i.test(p.name || ""));
for (const p of hits) console.log("SSUTEST", p.userId, p.name, "guest=", p.isGuest);
const maxId = list.reduce((m,p)=>Math.max(m,p.userId||0),0);
console.log("maxUserId", maxId);
const staff = list.filter(p => Number(p.moderator) > 0 || /owner|admin/i.test(String(p.rank||""))).slice(0,6);
for (const p of staff) console.log("staff", p.userId, p.name, "mod=", p.moderator, "rank=", p.rank);