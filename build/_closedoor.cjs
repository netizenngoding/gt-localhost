const fs = require("fs");
const file = "data_store/worlds.json";
const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
const worlds = Array.isArray(parsed) ? parsed : (parsed.worlds || Object.values(parsed));
for (const w of worlds) {
  const tiles = w.tiles || [];
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!t || t.fg !== 3286) continue;
    t.flags = 0;
    console.log(`${w.name} ${i % w.width},${Math.floor(i / w.width)} closed`);
  }
}
fs.writeFileSync(file, JSON.stringify(parsed));
console.log("size", fs.statSync(file).size);