import { ItemDatabase } from "../server/database/items";
(async () => {
const db = await ItemDatabase.loadFromUpstreamOrCache(process.cwd());
const want = ["Vending Machine", "Display Shelf", "Mannequin", "Donation Box", "Bulletin Board", "Steam Organ", "Cooking Oven", "Sun Gate", "Sign"];
const found: Record<string, string[]> = {};
for (let id = 1; id < 16600; id++) {
  const d = db.get(id);
  if (!d) continue;
  for (const w of want) if (d.name.includes(w)) (found[w] ||= []).push(id + ":" + d.name);
}
for (const w of want) console.log(w, "->", (found[w] || []).slice(0, 5).join(" | "));
})();