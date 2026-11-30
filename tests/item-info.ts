import assert from "node:assert/strict";
import { ItemDatabase, ITEM_FLAG_UNTRADABLE, ITEM_FLAG_LOCK } from "../server/database/items";
import { handleInfo } from "../server/action/info";

const db = new ItemDatabase();
const sent: string[] = [];
const session = {
  account: { borderColor: "Default" },
  peer: { sendPacket: (_t: number, pkt: Buffer) => sent.push(pkt.toString("utf8")) },
} as any;
const ctx = { itemsDb: db } as any;

function dialogFor(id: number): string {
  sent.length = 0;
  handleInfo(ctx, session, { itemID: String(id) });
  assert.equal(sent.length, 1, "every item must produce exactly one info dialog");
  return sent[0];
}

// Dirt: AstroVerse layout - element icon label with the id, text, properties.
const dirt = dialogFor(2);
assert.ok(dirt.includes("add_label_with_ele_icon|big|`wAbout Dirt`` (2)|left|2|0|"), "title shows About + name + id + chi icon");
assert.ok(dirt.includes("add_textbox|Yep, it's dirt.|left|"), "wiki About text is shown");
assert.ok(dirt.includes("This item can't be spliced."), "unspliceable blocks say so");
assert.ok(dirt.includes("end_dialog|||OK|"), "dialog ends like AstroVerse");

// Grass: rarity + seed + splice recipe, all in one property textbox.
const grass = dialogFor(16);
assert.ok(grass.includes("Rarity: `w2``<CR><CR>To grow, plant a `wGrass Seed``.   (Or splice a `wRock Seed`` with a `wDirt Seed``)"), "rarity and splice recipe match AstroVerse");

// Seeds: no id in the title, chi taken from the block, grow hint + rarity.
const seed = dialogFor(17);
assert.ok(seed.includes("add_label_with_ele_icon|big|`wAbout Grass Seed``|left|17|0|"), "seed title has no id and uses the block chi");
assert.ok(seed.includes("add_textbox|Plant this seed to grow a `0Grass Tree.``|left|"), "seed grow hint");
assert.ok(seed.includes("add_textbox|Rarity: `02``|left|"), "seed rarity in the AstroVerse colour");

// Property lines.
const untradable = [...db.items.values()].find((d) => !d.isSeed && (d.flags & ITEM_FLAG_UNTRADABLE) !== 0);
assert.ok(untradable, "an untradeable item exists");
assert.ok(dialogFor(untradable!.id).includes("`1This item cannot be dropped or traded.``"), "untradeable property line");
const lock = [...db.items.values()].find((d) => !d.isSeed && d.isLock);
assert.ok(lock, "a lock item exists");
assert.ok(dialogFor(lock!.id).includes("A lock makes it so only you (and designated friends) can edit an area."), "lock line");

// Every item renders.
let rendered = 0;
for (const def of db.items.values()) {
  if (def.name.startsWith("null_")) continue;
  sent.length = 0;
  handleInfo(ctx, session, { itemID: String(def.id) });
  assert.equal(sent.length, 1, "item " + def.id + " produced no dialog");
  assert.ok(sent[0].includes("end_dialog|||OK|"), "item " + def.id + " has no dialog end");
  rendered++;
}
assert.ok(rendered > 15000, "all items are covered (got " + rendered + ")");

console.log("PASS: AstroVerse style About dialog rendered for " + rendered + " items");
