import { ItemDatabase } from "../server/database/items";
(async () => {
const db = await ItemDatabase.loadFromUpstreamOrCache(process.cwd());
for (const id of [1324, 1744, 14810, 8988, 2316, 8, 2, 14]) console.log(id, "=", db.get(id)?.name ?? "?");
})();