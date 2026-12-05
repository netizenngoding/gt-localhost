import { ItemDatabase } from "../server/database/items";
(async () => {
const db = await ItemDatabase.loadFromUpstreamOrCache(process.cwd());
for (const id of [10262, 3044, 10384, 3528, 2978, 3794, 20, 658, 1452]) console.log(id, "=", db.get(id)?.name ?? "?");
})();