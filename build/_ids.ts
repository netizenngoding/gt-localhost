import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "ids-")));
import { ItemDatabase } from "../server/database/items";
import { GTPS3_LOCKE_ITEMS, GTPS3_ZOMBIE_ITEMS, GTPS3_SURGERY_ITEMS, GTPS3_UNTRADEABLE_ITEMS } from "../server/action/dialog_return/telephone_locke";

(async () => {
const db = await ItemDatabase.loadFromUpstreamOrCache(process.cwd());
const groups: Array<[string, number[]]> = [
  ["locke", GTPS3_LOCKE_ITEMS.map((i) => i.itemId)],
  ["zombie", GTPS3_ZOMBIE_ITEMS.map((i) => i.itemId)],
  ["surgery", GTPS3_SURGERY_ITEMS.map((i) => i.itemId)],
  ["untradeable", GTPS3_UNTRADEABLE_ITEMS.map((i) => i.itemId)],
];
for (const [name, ids] of groups) {
  const missing = ids.filter((id) => !db.get(id));
  console.log(name + ": " + ids.length + " ids, missing " + missing.length + (missing.length ? " -> " + missing.join(",") : ""));
  console.log("  sample names: " + ids.slice(0, 6).map((id) => id + "=" + (db.get(id)?.name ?? "?")).join(", "));
}
for (const id of [242, 1796, 7188, 4450, 4452, 4298, 4300, 774, 3902, 4358, 9828, 9528]) console.log("icon " + id + " = " + (db.get(id)?.name ?? "MISSING"));
})();
