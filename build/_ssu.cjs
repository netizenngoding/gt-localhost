const fs = require("fs");
const parsed = JSON.parse(fs.readFileSync("data_store/worlds.json", "utf8"));
const worlds = Array.isArray(parsed) ? parsed : (parsed.worlds || Object.values(parsed));
const ids = new Set([3270,3496,3498,3284,3772,3592,3724,3286,3558,3768]);
for (const w of worlds) {
  if (!/STARTSS/.test(w.name)) continue;
  const out = [];
  w.tiles.forEach((t, i) => { if (t && ids.has(t.fg)) out.push(`${i % w.width},${Math.floor(i / w.width)}=${t.fg}/0x${(t.flags >>> 0).toString(16)}`); });
  console.log(w.name, "->", out.join(" "));
  for (const [x,y] of [[35,23],[34,23],[36,23],[35,22],[35,24]]) { const t = w.tiles[y*w.width+x]; console.log("  ", x+","+y, t ? `${t.fg}/0x${(t.flags>>>0).toString(16)} extra=${JSON.stringify(t.extra ?? null).slice(0,60)}` : "?"); }
}