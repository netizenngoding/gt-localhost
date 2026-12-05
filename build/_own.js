const fs = require("node:fs");
const arr = JSON.parse(fs.readFileSync("data_store/worlds.json", "utf8"));
const w = arr.find(x => x.name === "STEAMLAB");
w.ownerUserId = 0;
fs.writeFileSync("data_store/worlds.json", JSON.stringify(arr));
console.log("owner reset", w.ownerUserId, arr.length);