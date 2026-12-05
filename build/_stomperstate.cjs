const fs = require("fs");
const parsed = JSON.parse(fs.readFileSync("data_store/worlds.json", "utf8"));
const worlds = Array.isArray(parsed) ? parsed : (parsed.worlds || Object.values(parsed));
for (const w of worlds) {
  if (w.name !== "STARTSS") continue;
  for (const [x, y] of [[42,23],[41,23],[43,23],[38,23],[39,23]]) {
    const t = w.tiles[y * w.width + x];
    console.log(`${w.name} ${x},${y} fg=${t.fg} flags=0x${(t.flags >>> 0).toString(16)}`);
  }
}