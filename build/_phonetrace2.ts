import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "ph2-")));
import { handleTelephoneLockeDialogReturn } from "../server/action/dialog_return/telephone_locke";
import { parseTankPacket } from "../server/proton/packet";

const defs: Record<number, any> = {
  242: { id: 242, name: "World Lock" }, 1796: { id: 1796, name: "Diamond Lock" }, 7188: { id: 7188, name: "Blue Gem Lock" },
  4450: { id: 4450, name: "Zombie Brain" },
};
const sent: string[] = [];
const ctx: any = {
  dirty: false, itemsDb: { get: (id: number) => defs[id] ?? null }, savePlayersNow() {}, sendInventory() {},
  giveInventoryItem(s: any, itemId: number, qty: number, sync = true) {
    const inv = s.account.inventory; let slot = inv.find((x: any) => x.itemId === itemId); let added = 0;
    if (slot) { const room = Math.max(0, 200 - slot.count); added = Math.min(qty, room); slot.count += added; }
    else if (inv.length < 20) { added = Math.min(200, qty); inv.push({ itemId, count: added, equipped: false }); }
    return added;
  },
  consumeInventoryItem(s: any, itemId: number, qty: number, pkt = true) {
    const inv = s.account.inventory; const i = inv.findIndex((x: any) => x.itemId === itemId && x.count >= qty);
    if (i === -1) return false; inv[i].count -= qty; if (inv[i].count <= 0) inv.splice(i, 1); return true;
  },
};

function run(label: string, inventory: Array<[number, number]>, dlgName: string, btn: string, kv: any, prep?: (s: any) => void) {
  sent.length = 0;
  const session: any = {
    netId: 5, x: 320, y: 320, lastWrenchX: 10, lastWrenchY: 10,
    world: { name: "W", width: 100, height: 60, peers: new Set(), tiles: [] },
    peer: { sendPacket(_c: number, buf: Buffer) { const t: any = parseTankPacket(buf); const sfx = buf.toString("latin1").match(/audio\/[a-z_]+\.wav/g); sent.push((t ? "t" + t.type + (t.type === 19 ? `(c1=${t.count1},c2=${t.count2},net=${t.netId},tgt=${t.targetNetId},val=${t.value},x=${t.x},y=${t.y},sx=${t.speedX},sy=${t.speedY},px=${t.punchX},py=${t.punchY})` : "") : "var") + (sfx ? ":" + sfx.join(",") : "")); } },
    account: { userId: 1, name: "T1", rank: "player", level: 20, gems: 0, backpackSize: 40, inventory: inventory.map(([itemId, count]) => ({ itemId, count, equipped: false })) },
  };
  session.world.peers.add(session);
  if (prep) prep(session);
  const log = console.log; console.log = () => {};
  try { handleTelephoneLockeDialogReturn(ctx, session, dlgName, { buttonClicked: btn, ...kv }); } finally { console.log = log; }
  const inv = session.account.inventory.map((x: any) => x.itemId + "x" + x.count).join(" ") || "(empty)";
  console.log(label + " -> " + inv + " | " + sent.join(" "));
}

run("53785 Blue Gem Lock (100 DL)", [[1796, 120]], "3898", "chc2_2_1", {});
run("Locke buy Zombie Brain (100 WL)", [[242, 500]], "locke_purchase", "lock_item_", { howmuch: "1" }, (s) => { s.lastLockeItem = 4450; });
run("Locke buy 3 Zombie Brain (300 WL)", [[242, 200], [1796, 2]], "locke_purchase", "lock_item_", { howmuch: "3" }, (s) => { s.lastLockeItem = 4450; });