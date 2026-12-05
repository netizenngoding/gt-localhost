import fs from "node:fs";
import path from "node:path";
import { ItemDatabase } from "../server/database/items";
(async () => {
const db = await ItemDatabase.loadFromUpstreamOrCache(process.cwd());
const w = JSON.parse(fs.readFileSync(process.argv[2], "utf8"))[0];
const ids: Record<number, number> = {};
for (const t of w.tiles) for (const k of ["fg", "bg"]) if (t[k]) ids[t[k]] = (ids[t[k]] || 0) + 1;
const all = Object.entries(ids).map(([k, v]) => [Number(k), v] as [number, number]);
const missing = all.filter(([id]) => !db.get(id));
console.log("distinct ids", all.length, "invalid ids", missing.length);
console.log("invalid sample", missing.sort((a, b) => b[1] - a[1]).slice(0, 15).map(([id, n]) => id + "x" + n).join(" "));
for (const id of [14, 8, 3564, 336, 20480, 512, 60416, 2, 104, 2028, 1004, 3584]) console.log(id, "=", db.get(id)?.name ?? "INVALID");
const t = w.tiles.find((x: any) => x.fg === 20480);
console.log("sample 20480 tile", JSON.stringify(t));
})();