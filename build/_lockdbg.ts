import { handleItemActivateRequest } from "../server/gamePacket/item_activate";
import { makeModifyInventoryPacket } from "../server/proton/packet";

const names: Record<number, string> = { 242: "World Lock", 1796: "Diamond Lock", 7188: "Blue Gem Lock" };

function makeCtx(sent: any[]) {
  const ctx: any = {
    dirty: false,
    itemsDb: { get: (id: number) => (names[id] ? { id, name: names[id], actionType: 0 } : null) },
    savePlayersNow() {},
    sendInventory() {},
    giveInventoryItem(session: any, itemId: number, qty: number, sync = true): number {
      const inv = session.account.inventory;
      let slot = inv.find((s: any) => s.itemId === itemId);
      let added = 0;
      if (slot) { const room = Math.max(0, 200 - slot.count); added = Math.min(qty, room); slot.count += added; }
      else if (inv.length < session.account.backpackSize) { added = Math.min(200, qty); inv.push({ itemId, count: added, equipped: false }); }
      if (added > 0 && sync) sent.push({ kind: "modify", itemId, add: added });
      return added;
    },
    consumeInventoryItem(session: any, itemId: number, qty: number, pkt = true, persist = true): boolean {
      const inv = session.account.inventory;
      const idx = inv.findIndex((s: any) => s.itemId === itemId && s.count >= qty);
      if (idx === -1) return false;
      inv[idx].count -= qty;
      if (inv[idx].count <= 0) inv.splice(idx, 1);
      if (pkt) sent.push({ kind: "modify", itemId, remove: qty });
      return true;
    },
  };
  return ctx;
}

function run(label: string, inventory: Array<[number, number]>, active: number) {
  const sent: any[] = [];
  const ctx = makeCtx(sent);
  const session: any = {
    netId: 1,
    world: null,
    peer: { sendPacket(_c: number, buf: Buffer) { sent.push({ kind: "packet", type: buf.readUInt8(0) }); } },
    account: { userId: 1, backpackSize: 20, inventory: inventory.map(([itemId, count]) => ({ itemId, count, equipped: false })) },
  };
  const msgs: string[] = [];
  const origLog = console.log;
  console.log = () => {};
  handleItemActivateRequest(ctx, session, active);
  console.log = origLog;
  const inv = session.account.inventory.map((s: any) => `${s.itemId}x${s.count}`).join(" ") || "(empty)";
  const sound = sent.filter((s) => s.kind === "packet" && s.type === 40).length;
  console.log(`${label} -> ${inv} | sound=${sound} | modifyPackets=${sent.filter((s) => s.kind === "modify").length}`);
}

run("WL 150 double-click", [[242, 150]], 242);
run("DL split 60+60 double-click", [[1796, 60], [1796, 60]], 1796);
run("DL 40 double-click", [[1796, 40]], 1796);
run("DL 199 + WL 0 double-click", [[1796, 199]], 1796);
run("BGL 1 double-click", [[7188, 1]], 7188);
run("WL 100 but DL already 200", [[242, 100], [1796, 200]], 242);
run("BGL 1 but DL 150", [[7188, 1], [1796, 150]], 7188);