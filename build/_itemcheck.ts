import { ItemDatabase } from '../server/database/items';
const db = new ItemDatabase();
(db as any).load?.();
const anyDb: any = db as any;
for (const id of [1204, 1460, 5480, 5496, 8352, 5638, 341]) {
  const d = anyDb.get ? anyDb.get(id) : undefined;
  console.log(id, d ? JSON.stringify({ name: d.name, act: d.actionType, clothing: d.clothingType, isClothing: d.isClothing }) : 'MISSING');
}
console.log('db size', anyDb.items?.length ?? anyDb.size ?? '?');