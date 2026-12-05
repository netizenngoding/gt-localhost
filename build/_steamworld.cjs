const fs = require("fs");
const db = JSON.parse(fs.readFileSync("data_store/worlds.json", "utf8"));
const worlds = Array.isArray(db) ? db : (db.worlds || Object.values(db));
const ids = new Set([3270, 3496, 3498, 3284, 3772, 3592, 3724, 3286, 3558, 3768]);
for (const w of worlds) {
  const tiles = w.tiles || [];
  const hits = [];
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!t || !ids.has(t.fg)) continue;
    hits.push(`${i % w.width},${Math.floor(i / w.width)}=${t.fg}${t.flags ? " f=0x" + (t.flags >>> 0).toString(16) : ""}`);
  }
  if (hits.length) console.log(`${w.name} (${w.width}x${w.height}) locks=${(w.locks||[]).length}: ` + hits.slice(0, 40).join(" "));
}