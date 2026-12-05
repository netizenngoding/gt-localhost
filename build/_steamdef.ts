import { ItemDatabase } from "../server/database/items";
const db = new ItemDatabase();
for (const id of [3270, 3496, 3498, 3284, 3286, 3772, 3592, 3724, 3558, 3768]) {
  const d = db.items.get(id);
  if (!d) { console.log(id, "MISSING"); continue; }
  console.log(id, JSON.stringify({ name: d.name, actionType: d.actionType, collisionType: d.collisionType, isHazard: d.isHazard, isDoor: d.isDoor, isPlatform: d.isPlatform, breakHits: d.breakHits }));
}