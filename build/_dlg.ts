import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "dlg-")));
import { handleTelephoneLockeDialogReturn } from "../server/action/dialog_return/telephone_locke";

const defs: Record<number, any> = {};
for (const [id, name] of [[242,"World Lock"],[1796,"Diamond Lock"],[7188,"Blue Gem Lock"],[4450,"Zombie Brain"],[4452,"Zombie Brain Pile"],[4298,"Caduceus"],[4300,"Golden Caduceus"],[1486,"Growtoken"],[4482,"Zombie Thing"],[5176,"Big Ticket"]] as Array<[number,string]>) defs[id] = { id, name };
const out: string[] = [];
const ctx: any = {
  dirty: false, itemsDb: { get: (id: number) => defs[id] ?? null }, savePlayersNow() {}, sendInventory() {},
  giveInventoryItem(s: any, itemId: number, qty: number) { const inv = s.account.inventory; let slot = inv.find((x: any) => x.itemId === itemId); let added = 0; if (slot) { added = Math.min(qty, Math.max(0, 200 - slot.count)); slot.count += added; } else if (inv.length < 40) { added = Math.min(200, qty); inv.push({ itemId, count: added, equipped: false }); } return added; },
  consumeInventoryItem(s: any, itemId: number, qty: number) { const inv = s.account.inventory; const i = inv.findIndex((x: any) => x.itemId === itemId && x.count >= qty); if (i === -1) return false; inv[i].count -= qty; if (inv[i].count <= 0) inv.splice(i, 1); return true; },
};

function run(label: string, inventory: Array<[number, number]>, dlgName: string, btn: string, kv: any, prep?: (s: any) => void) {
  out.length = 0;
  const session: any = {
    netId: 5, x: 320, y: 320, lastWrenchX: 10, lastWrenchY: 10,
    world: { name: "W", width: 100, height: 60, peers: new Set(), tiles: [] },
    peer: { sendPacket(_c: number, buf: Buffer) {
      const text = buf.toString("latin1");
      const i = text.indexOf("OnDialogRequest");
      if (i !== -1) {
        const payload = text.slice(i + "OnDialogRequest".length).replace(/[\u0000-\u0008\u000e-\u001f]/g, "~");
        out.push(payload);
      }
    } },
    account: { userId: 1, name: "T1", rank: "player", level: 20, gems: 0, backpackSize: 40, inventory: inventory.map(([itemId, count]) => ({ itemId, count, equipped: false })) },
  };
  session.world.peers.add(session);
  if (prep) prep(session);
  const log = console.log; console.log = () => {};
  try { handleTelephoneLockeDialogReturn(ctx, session, dlgName, { buttonClicked: btn, ...kv }); } finally { console.log = log; }
  console.log("######## " + label);
  for (const p of out) console.log(p.split("\n").join("\n  "));
}

run("menu 53785", [], "3898", "53785", {});
run("zombie list", [[4450,120],[4452,3]], "3898", "chc3_1", {});
run("surgery list", [[4298,200]], "3898", "chc4_1", {});
run("locke menu", [[242,50],[1796,2]], "gazette", "locke", {});
run("untradeable", [[242,50],[7188,1]], "gazette", "lockm", {});
run("confirm 1486", [[242,50]], "gazette", "lock_price_1486", {});
run("confirm untradeable 6866", [[242,50]], "gazette", "locm_price_6866", {});
run("bgl dialog", [[1796,120]], "3898", "chc2_1", {});
run("disconnected", [], "3898", "99999", {});