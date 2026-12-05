import fs from "node:fs";
import { ItemDatabase } from "../server/database/items";
(async () => {
const db = await ItemDatabase.loadFromUpstreamOrCache(process.cwd());
const w = JSON.parse(fs.readFileSync(process.argv[2], "utf8"))[0];
const fg: Record<number, number> = {}, bg: Record<number, number> = {};
for (const t of w.tiles) { if (t.fg) fg[t.fg] = (fg[t.fg] || 0) + 1; if (t.bg) bg[t.bg] = (bg[t.bg] || 0) + 1; }
const inv = (m: Record<number, number>) => Object.entries(m).map(([k, v]) => [Number(k), v] as [number, number]).filter(([id]) => !db.get(id));
const invFg = inv(fg), invBg = inv(bg);
console.log("fg invalid", invFg.length, "of", Object.keys(fg).length, "| bg invalid", invBg.length, "of", Object.keys(bg).length);
console.log("fg invalid sample", invFg.sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => id + "x" + n).join(" "));
console.log("bg invalid sample", invBg.sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => id + "x" + n).join(" "));
for (const id of [80, 194, 90, 208, 118, 120, 84, 66, 100, 24, 32, 1]) console.log("hi", id, "=", db.get(id)?.name ?? "INVALID");
const t = w.tiles.find((x: any) => x.fg === 20480);
console.log("tile", JSON.stringify(t), "idx", w.tiles.indexOf(t), "-> x", w.tiles.indexOf(t) % w.width, "y", Math.floor(w.tiles.indexOf(t) / w.width));
})();