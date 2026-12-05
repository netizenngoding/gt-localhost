import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "lk-ranks-")));
import { handleItemActivateRequest } from "../server/gamePacket/item_activate";
import { handleTelephoneLockeDialogReturn } from "../server/action/dialog_return/telephone_locke";
import { parseTankPacket } from "../server/proton/packet";

const defs: Record<number, any> = {
  242: { id: 242, name: "World Lock", actionType: 0 },
  1796: { id: 1796, name: "Diamond Lock", actionType: 0 },
  7188: { id: 7188, name: "Blue Gem Lock", actionType: 0 },
  2272: { id: 2272, name: "Cap", actionType: 20, isClothing: true, clothingType: 0 },
};

function ctxFor(sent: any[]) {
  return {
    dirty: false,
    itemsDb: { get: (id: number) => defs[id] ?? null },
    savePlayersNow() {},
    sendInventory() {},
    sendCharacterState() {},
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
  } as any;
}

function sessionFor(inventory: Array<[number, number]>) {
  return {
    netId: 5, x: 320, y: 320, lastWrenchX: 10, lastWrenchY: 10,
    world: { name: "W", width: 100, height: 60, peers: new Set(), tiles: [] },
    peer: { sendPacket(_c: number, buf: Buffer) { const t: any = parseTankPacket(buf); const sfx = buf.toString("latin1").match(/audio\/[a-z_]+\.wav/g); ((globalThis as any).__pkts as string[]).push((t ? "t" + t.type : "var") + (sfx ? ":" + sfx.join(",") : "")); } },
    account: { userId: 1, name: "T1", rank: "player", level: 20, gems: 0, backpackSize: 20, inventory: inventory.map(([itemId, count]) => ({ itemId, count, equipped: false })) },
  } as any;
}

function run(label: string, inventory: Array<[number, number]>, fn: (ctx: any, s: any) => void) {
  (globalThis as any).__pkts = [];
  const sent: any[] = [];
  const ctx = ctxFor(sent);
  const s = sessionFor(inventory);
  s.world.peers.add(s);
  const log = console.log;
  console.log = () => {};
  try { fn(ctx, s); } finally { console.log = log; }
  const inv = s.account.inventory.map((x: any) => x.itemId + "x" + x.count + (x.equipped ? "*" : "")).join(" ") || "(empty)";
  console.log(`${label} -> ${inv} | pkts=${(globalThis as any).__pkts.join(",") || "-"} | ops=${sent.join(",") || "-"}`);
}

run("clothes 2272 double-click", [[2272, 1]], (c, s) => handleItemActivateRequest(c, s, 2272));
run("DL 100 double-click", [[1796, 100]], (c, s) => handleItemActivateRequest(c, s, 1796));
run("DL 250 double-click", [[1796, 200], [1796, 50]], (c, s) => handleItemActivateRequest(c, s, 1796));
run("telephone compress DL 120", [[1796, 120]], (c, s) => handleTelephoneLockeDialogReturn(c, s, "3898", { buttonClicked: "locks_compress" }));
run("telephone compress DL 60", [[1796, 60]], (c, s) => handleTelephoneLockeDialogReturn(c, s, "3898", { buttonClicked: "locks_compress" }));