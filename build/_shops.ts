import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "shops-")));
import { handleTelephoneLockeDialogReturn } from "../server/action/dialog_return/telephone_locke";
import { parseTankPacket } from "../server/proton/packet";

const defs: Record<number, any> = {};
for (const [id, name] of [[242,"World Lock"],[1796,"Diamond Lock"],[7188,"Blue Gem Lock"],[4450,"Zombie Brain"],[4452,"Zombie Brain Pile"],[4298,"Caduceus"],[4300,"Golden Caduceus"],[1486,"Growtoken"],[4482,"Test Item 4482"],[9510,"Zombie Item 9510"],[8950,"Zombie 8950"],[5176,"Big Ticket"]] as Array<[number,string]>) defs[id] = { id, name };
const sent: string[] = [];
const ctx: any = {
  dirty: false, itemsDb: { get: (id: number) => defs[id] ?? null }, savePlayersNow() {}, sendInventory() {},
  giveInventoryItem(s: any, itemId: number, qty: number) {
    const inv = s.account.inventory; let slot = inv.find((x: any) => x.itemId === itemId); let added = 0;
    if (slot) { const room = Math.max(0, 200 - slot.count); added = Math.min(qty, room); slot.count += added; }
    else if (inv.length < 40) { added = Math.min(200, qty); inv.push({ itemId, count: added, equipped: false }); }
    return added;
  },
  consumeInventoryItem(s: any, itemId: number, qty: number) {
    const inv = s.account.inventory; const i = inv.findIndex((x: any) => x.itemId === itemId && x.count >= qty);
    if (i === -1) return false; inv[i].count -= qty; if (inv[i].count <= 0) inv.splice(i, 1); return true;
  },
};

function run(label: string, inventory: Array<[number, number]>, dlgName: string, btn: string, kv: any, prep?: (s: any) => void) {
  sent.length = 0;
  const session: any = {
    netId: 5, x: 320, y: 320, lastWrenchX: 10, lastWrenchY: 10,
    world: { name: "W", width: 100, height: 60, peers: new Set(), tiles: [] },
    peer: { sendPacket(_c: number, buf: Buffer) {
      const t: any = parseTankPacket(buf);
      const text = buf.toString("latin1");
      const sfx = text.match(/audio\/[a-z_]+\.wav/g);
      let tag = t ? "t" + t.type + (t.type === 19 ? `(c2=${t.count2},px=${t.punchX},tgt=${t.targetNetId},val=${t.value})` : "") : "var";
      const dlg = text.match(/OnDialogRequest\u0000?([\s\S]*)$/);
      if (!t && text.includes("end_dialog|")) {
        const d = text.indexOf("set_default_color");
        tag = "DIALOG{" + text.slice(d).split("\u0000")[0].replace(/\n/g, "\\n").slice(0, 400) + "}";
      }
      sent.push(tag + (sfx ? ":" + sfx.join(",") : ""));
    } },
    account: { userId: 1, name: "T1", rank: "player", level: 20, gems: 0, backpackSize: 40, inventory: inventory.map(([itemId, count]) => ({ itemId, count, equipped: false })) },
  };
  session.world.peers.add(session);
  if (prep) prep(session);
  const log = console.log; console.log = () => {};
  try { handleTelephoneLockeDialogReturn(ctx, session, dlgName, { buttonClicked: btn, ...kv }); } finally { console.log = log; }
  const inv = session.account.inventory.map((x: any) => x.itemId + "x" + x.count).join(" ") || "(empty)";
  console.log("\n== " + label + "\n   INV: " + inv + "\n   " + sent.join("\n   "));
}

run("53785 menu", [], "3898", "53785", {});
run("chc3_1 zombie list", [[4450,120],[4452,3]], "3898", "chc3_1", {});
run("buy zombie 4482 (50 ZB)", [[4450,60]], "zombie_back", "zomb_price_4482", {});
run("buy zombie 8950 (1305 ZB, piles)", [[4450,0],[4452,20]], "zombie_back", "zomb_price_8950", {});
run("chc4_1 surgery list", [[4298,200]], "3898", "chc4_1", {});
run("buy surgery 1486 (100 Cd)", [[4298,200]], "zurgery_back", "zurg_price_1486", {});
run("locke menu", [[242,50],[1796,2]], "gazette", "locke", {});
run("lockm untradeable", [[242,50],[1796,2],[7188,1]], "gazette", "lockm", {});
run("lock_price_1486 confirm", [[242,50]], "gazette", "lock_price_1486", {});
run("buy 2 Growtoken (200 WL)", [[242,500]], "gazette", "lock_item_", { howmuch: "2" }, (s) => { s.lastLockeItem = 1486; });
run("buy Growtoken w/ 2 DL (change)", [[1796,2]], "gazette", "lock_item_", { howmuch: "1" }, (s) => { s.lastLockeItem = 1486; });
run("buy BigTicket x2 (BGL)", [[7188,3]], "gazette", "lock_item_", { howmuch: "2" }, (s) => { s.lastLockeItem = 5176; });
run("chc2_2_1 BGL", [[1796,120]], "3898", "chc2_2_1", {});
run("unknown number", [], "3898", "99999", {});