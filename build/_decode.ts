import fs from "node:fs";
import { ItemDatabase } from "../server/database/items";
(async () => {
const db = await ItemDatabase.loadFromUpstreamOrCache(process.cwd());
const w = JSON.parse(fs.readFileSync(process.argv[2], "utf8"))[0];
const nm = (id: number) => (id ? (db.get(id)?.name ?? "INVALID") : "-");
const sw = (v: number) => ((v & 0xff) << 8) | (v >> 8);
const seen = new Set<number>();
for (let i = 0; i < w.tiles.length; i++) {
  const t = w.tiles[i];
  for (const k of ["fg", "bg"] as const) {
    const v = t[k];
    if (!v || db.get(v) || seen.has(v)) continue;
    seen.add(v);
    const x = i % w.width, y = Math.floor(i / w.width);
    console.log(`${k}=${v} @${x},${y} | as-is:${nm(v)} | hi8:${v >> 8}=${nm(v >> 8)} | lo8:${v & 255}=${nm(v & 255)} | swap:${sw(v)}=${nm(sw(v))}`);
    if (seen.size >= 12) return;
  }
}
})();