const fs = require("fs");
const file = "data_store/worlds.json";
const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
const worlds = Array.isArray(parsed) ? parsed : (parsed.worlds || Object.values(parsed));
let touched = 0;
for (const w of worlds) {
  const tiles = w.tiles || [];
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!t || t.fg !== 3286) continue;
    if ((t.flags & 0x40) === 0) continue;
    t.flags &= ~0x40;
    console.log(`${w.name} ${i % w.width},${Math.floor(i / w.width)} -> 0x${(t.flags >>> 0).toString(16)}`);
    touched++;
  }
}
fs.writeFileSync(file, JSON.stringify(parsed));
console.log("patched doors:", touched);