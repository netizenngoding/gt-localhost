import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "lock-ranks-")));
import { handleItemActivateRequest } from "../server/gamePacket/item_activate";
const sent: any[] = [];
const ctx: any = {
  dirty: false,
  itemsDb: { get: (id: number) => [242, 1796, 7188].includes(id) ? { id, name: "x", actionType: 0 } : null },
  savePlayersNow() {},
  sendInventory() {},
  giveInventoryItem(session: any, itemId: number, qty: number, sync = true): number {
    const inv = session.account.inventory;
    let slot = inv.find((s: any) => s.itemId === itemId);
    let added = 0;
    if (slot) { const room = Math.max(0, 200 - slot.count); added = Math.min(qty, room); slot.count += added; }
    else if (inv.length < session.account.backpackSize) { added = Math.min(200, qty); inv.push({ itemId, count: added, equipped: false }); }
    if (added > 0 && sync) sent.push("give:" + itemId + "+" + added);
    return added;
  },
  consumeInventoryItem(session: any, itemId: number, qty: number, pkt = true): boolean {
    const inv = session.account.inventory;
    const idx = inv.findIndex((s: any) => s.itemId === itemId && s.count >= qty);
    if (idx === -1) return false;
    inv[idx].count -= qty;
    if (inv[idx].count <= 0) inv.splice(idx, 1);
    if (pkt) sent.push("consume:" + itemId + "-" + qty);
    return true;
  },
};
const session: any = {
  netId: 7,
  world: { name: "W", width: 100, height: 60, peers: new Set(), tiles: new Array(6000).fill(null).map(() => ({ fg: 0, bg: 0, parentIndex: 0, flags: 0 })) },
  peer: { sendPacket(_c: number, buf: Buffer) { sent.push("pkt type=" + buf.readUInt8(0) + " size=" + buf.length); } },
  account: { userId: 1, name: "T1", rank: "player", level: 20, gems: 0, backpackSize: 20, inventory: [{ itemId: 1796, count: 60, equipped: false }, { itemId: 1796, count: 60, equipped: false }] },
};
const log = console.log;
console.log = () => {};
handleItemActivateRequest(ctx, session, 1796);
console.log = log;
console.log("inventory:", session.account.inventory.map((s: any) => s.itemId + "x" + s.count).join(" "));
console.log("packets:", sent.join(" | "));