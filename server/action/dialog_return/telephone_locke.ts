import type { ServerContext } from "../../database/context";
import type { PlayerSession } from "../../database/peer";
import { DialogBuilder } from "../../tools/create_dialog";
import {
  broadcastConsoleMessage,
  broadcastPositionedSfx,
  OnConsoleMessage,
  OnDialogRequest,
  OnPlayPositioned,
  OnTalkBubble,
} from "../../onVariant";
import { buildTankPacket, PACKET_ITEM_EFFECT } from "../../proton/packet";
import {
  consumeInventoryTotal,
  giveInventoryTotal,
  inventoryTotal,
} from "../../gamePacket/item_activate";
import { sendSidebarHudState } from "../../sidebar/service";

/** GTPS3 `setGems` thousand separators. */
function fmtGems(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** GTPS3 `items[x].gtwl > 200 ? "Diamond Lock" : "World Locks"` price wording. */
function priceLabel(priceWl: number): string {
  return priceWl > 200 ? `${Math.floor(priceWl / 100)} Diamond Lock` : `${priceWl} World Locks`;
}

// ---------------------------------------------------------------- GTPS3 shop tables
// Locke shop: gtps3_ref/Base.h:2383-2417 (`items[i].gtwl`).
export const GTPS3_LOCKE_ITEMS: Array<{ itemId: number; priceWl: number }> = [
  { itemId: 8202, priceWl: 1 },
  { itemId: 2478, priceWl: 1 },
  { itemId: 2724, priceWl: 1 },
  { itemId: 10394, priceWl: 3 },
  { itemId: 4722, priceWl: 3 },
  { itemId: 3738, priceWl: 5 },
  { itemId: 1210, priceWl: 10 },
  { itemId: 2978, priceWl: 10 },
  { itemId: 2572, priceWl: 10 },
  { itemId: 8878, priceWl: 10 },
  { itemId: 10836, priceWl: 10 },
  { itemId: 10838, priceWl: 10 },
  { itemId: 12480, priceWl: 10 },
  { itemId: 12482, priceWl: 10 },
  { itemId: 12484, priceWl: 10 },
  { itemId: 3818, priceWl: 15 },
  { itemId: 1978, priceWl: 15 },
  { itemId: 6286, priceWl: 15 },
  { itemId: 6140, priceWl: 15 },
  { itemId: 3560, priceWl: 20 },
  { itemId: 3798, priceWl: 25 },
  { itemId: 6288, priceWl: 25 },
  { itemId: 5138, priceWl: 25 },
  { itemId: 4322, priceWl: 25 },
  { itemId: 3172, priceWl: 25 },
  { itemId: 2480, priceWl: 30 },
  { itemId: 2476, priceWl: 50 },
  { itemId: 3104, priceWl: 50 },
  { itemId: 6290, priceWl: 50 },
  { itemId: 12044, priceWl: 50 },
  { itemId: 2754, priceWl: 70 },
  { itemId: 3894, priceWl: 75 },
  { itemId: 8892, priceWl: 80 },
  { itemId: 8194, priceWl: 80 },
  { itemId: 3616, priceWl: 100 },
  { itemId: 4516, priceWl: 100 },
  { itemId: 1830, priceWl: 100 },
  { itemId: 2720, priceWl: 100 },
  { itemId: 2452, priceWl: 100 },
  { itemId: 1486, priceWl: 100 },
  { itemId: 12046, priceWl: 100 },
  { itemId: 5140, priceWl: 150 },
  { itemId: 11156, priceWl: 150 },
  { itemId: 8818, priceWl: 200 },
  { itemId: 4986, priceWl: 200 },
  { itemId: 8820, priceWl: 300 },
  { itemId: 5022, priceWl: 300 },
  { itemId: 5142, priceWl: 300 },
  { itemId: 5738, priceWl: 300 },
  { itemId: 2702, priceWl: 300 },
  { itemId: 8822, priceWl: 335 },
  { itemId: 9408, priceWl: 350 },
  { itemId: 5206, priceWl: 400 },
  { itemId: 3300, priceWl: 400 },
  { itemId: 5322, priceWl: 400 },
  { itemId: 10396, priceWl: 400 },
  { itemId: 9818, priceWl: 450 },
  { itemId: 9820, priceWl: 450 },
  { itemId: 9822, priceWl: 450 },
  { itemId: 9824, priceWl: 450 },
  { itemId: 3114, priceWl: 500 },
  { itemId: 8024, priceWl: 500 },
  { itemId: 8026, priceWl: 500 },
  { itemId: 7166, priceWl: 500 },
  { itemId: 6144, priceWl: 500 },
  { itemId: 5078, priceWl: 500 },
  { itemId: 5084, priceWl: 500 },
  { itemId: 5080, priceWl: 500 },
  { itemId: 5082, priceWl: 500 },
  { itemId: 4972, priceWl: 500 },
  { itemId: 4970, priceWl: 500 },
  { itemId: 5264, priceWl: 500 },
  { itemId: 2284, priceWl: 600 },
  { itemId: 11050, priceWl: 800 },
  { itemId: 11664, priceWl: 1000 },
  { itemId: 8834, priceWl: 1000 },
  { itemId: 3042, priceWl: 1000 },
  { itemId: 4948, priceWl: 1000 },
  { itemId: 5260, priceWl: 1000 },
  { itemId: 11134, priceWl: 1000 },
  { itemId: 5174, priceWl: 1100 },
  { itemId: 5160, priceWl: 1500 },
  { itemId: 1804, priceWl: 1500 },
  { itemId: 5194, priceWl: 1900 },
  { itemId: 8816, priceWl: 3000 },
  { itemId: 4956, priceWl: 5000 },
  { itemId: 5156, priceWl: 6400 },
  { itemId: 5154, priceWl: 6500 },
  { itemId: 2450, priceWl: 10000 },
  { itemId: 5176, priceWl: 10300 },
  { itemId: 7782, priceWl: 13000 },
];

// Sales-Man Zombie Defense: gtps3_ref/Base.h:2291-2303 (`items[i].zombieprice`).
export const GTPS3_ZOMBIE_ITEMS: Array<{ itemId: number; priceZb: number }> = [
  { itemId: 4492, priceZb: 25 },
  { itemId: 4494, priceZb: 30 },
  { itemId: 4482, priceZb: 50 },
  { itemId: 4466, priceZb: 65 },
  { itemId: 4472, priceZb: 65 },
  { itemId: 8980, priceZb: 65 },
  { itemId: 4460, priceZb: 85 },
  { itemId: 4456, priceZb: 130 },
  { itemId: 4458, priceZb: 130 },
  { itemId: 4462, priceZb: 260 },
  { itemId: 1486, priceZb: 300 },
  { itemId: 4464, priceZb: 520 },
  { itemId: 4538, priceZb: 520 },
  { itemId: 8950, priceZb: 1305 },
  { itemId: 4478, priceZb: 2615 },
  { itemId: 9500, priceZb: 3000 },
];

// Sales-Man Surgery: gtps3_ref/Base.h:2305-2312 (`items[i].surgeryprice`).
export const GTPS3_SURGERY_ITEMS: Array<{ itemId: number; priceCd: number }> = [
  { itemId: 1486, priceCd: 100 },
  { itemId: 2976, priceCd: 200 },
  { itemId: 4176, priceCd: 200 },
  { itemId: 4322, priceCd: 200 },
  { itemId: 3790, priceCd: 500 },
  { itemId: 4080, priceCd: 500 },
  { itemId: 4990, priceCd: 500 },
  { itemId: 1506, priceCd: 800 },
  { itemId: 8954, priceCd: 800 },
  { itemId: 1274, priceCd: 1300 },
  { itemId: 10112, priceCd: 2600 },
  { itemId: 12450, priceCd: 2600 },
  { itemId: 1252, priceCd: 13000 },
  { itemId: 8284, priceCd: 13000 },
];

// Sales-Man Untradeable: gtps3_ref/Base.h:2422-2439 (`items[i].u_gtwl`, stored as value * 1.2).
export const GTPS3_UNTRADEABLE_ITEMS: Array<{ itemId: number; priceWl: number }> = [
  { itemId: 6866, priceWl: 600 },
  { itemId: 6896, priceWl: 600 },
  { itemId: 6898, priceWl: 600 },
  { itemId: 6900, priceWl: 600 },
  { itemId: 6902, priceWl: 600 },
  { itemId: 6904, priceWl: 600 },
  { itemId: 7020, priceWl: 600 },
  { itemId: 1932, priceWl: 1200 },
  { itemId: 3174, priceWl: 1200 },
  { itemId: 6868, priceWl: 1200 },
  { itemId: 10500, priceWl: 1200 },
  { itemId: 10720, priceWl: 1200 },
  { itemId: 11240, priceWl: 1200 },
  { itemId: 1996, priceWl: 1800 },
  { itemId: 6028, priceWl: 1800 },
  { itemId: 6846, priceWl: 1800 },
  { itemId: 6870, priceWl: 1800 },
  { itemId: 8962, priceWl: 1800 },
  { itemId: 11094, priceWl: 1800 },
  { itemId: 10684, priceWl: 2400 },
  { itemId: 6872, priceWl: 3000 },
  { itemId: 8620, priceWl: 3000 },
  { itemId: 10694, priceWl: 3000 },
  { itemId: 10714, priceWl: 3000 },
  { itemId: 10890, priceWl: 3000 },
  { itemId: 11536, priceWl: 3000 },
  { itemId: 1874, priceWl: 3600 },
  { itemId: 1876, priceWl: 3600 },
  { itemId: 1986, priceWl: 3600 },
  { itemId: 7976, priceWl: 3600 },
  { itemId: 8030, priceWl: 3600 },
  { itemId: 9470, priceWl: 3600 },
  { itemId: 11120, priceWl: 3600 },
  { itemId: 1904, priceWl: 4800 },
  { itemId: 8308, priceWl: 4800 },
  { itemId: 7670, priceWl: 5400 },
  { itemId: 6874, priceWl: 6000 },
  { itemId: 8032, priceWl: 6000 },
  { itemId: 6876, priceWl: 9000 },
  { itemId: 6878, priceWl: 12000 },
  { itemId: 8306, priceWl: 12000 },
  { itemId: 9410, priceWl: 12000 },
  { itemId: 9006, priceWl: 15000 },
  { itemId: 7586, priceWl: 18000 },
  { itemId: 6026, priceWl: 36000 },
  { itemId: 11140, priceWl: 36000 },
  { itemId: 11142, priceWl: 36000 },
];

export function getDailyQuestForDate(date: Date) {
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const pool = [
    2, 3, 10, 11, 14, 15, 16, 17, 20, 22, 52, 54, 98, 112, 138, 142,
    148, 164, 186, 218, 224, 252, 284, 308, 340, 362, 454, 458, 506,
    526, 574, 598, 682, 778, 868, 874
  ];
  const idx1 = Math.abs(Math.sin(seed) * 10000) % pool.length | 0;
  const idx2 = (idx1 + 1 + (Math.abs(Math.cos(seed) * 10000) % (pool.length - 1) | 0)) % pool.length;
  const count1 = ((Math.abs(Math.sin(seed * 2) * 10000) % 50) | 0) + 10;
  const count2 = ((Math.abs(Math.cos(seed * 2) * 10000) % 50) | 0) + 10;
  return {
    dayKey: seed,
    item1: pool[idx1],
    count1,
    item2: pool[idx2],
    count2,
  };
}

// ---------------------------------------------------------------- item transfer effect
/**
 * `PACKET_ITEM_EFFECT` subtype 5 = "item pops out of a block and flies to the player".
 * Layout copied from GTPS3 `Source.cpp:1812-1826` / `Base.h:1751-1764`: `raw[3] = 5`,
 * `plantingTree = 500`, `punchX` = item, `punchY` = buyer netId, `targetNetId` = buyer,
 * `x/y` = the wrenched tile in pixels. Sent to every peer in the world.
 */
function sendItemFly(session: PlayerSession, itemId: number): void {
  const tx = session.lastWrenchX ?? Math.floor(session.x / 32);
  const ty = session.lastWrenchY ?? Math.floor(session.y / 32);
  const packet = buildTankPacket({
    type: PACKET_ITEM_EFFECT,
    count2: 5,
    netId: 0,
    targetNetId: session.netId,
    value: 500,
    punchX: itemId,
    punchY: session.netId,
    x: tx * 32 + 16,
    y: ty * 32 + 16,
  });
  if (session.world) {
    for (const peer of session.world.peers) peer.peer.sendPacket(0, packet, true);
  } else {
    session.peer.sendPacket(0, packet, true);
  }
}

/**
 * Purchase animation: the item flies out of the shop tile to the buyer, the currency flies
 * back (AstroVerse `dialog_return.h:1576-1593`, subtype 6), and the client plays the sound
 * a trade plays. `audio/use_clothes.wav` does not exist in the 1.50 asset cache - the real
 * file name is `audio/change_clothes.wav` (client logs "Unable to cache sound" otherwise).
 */
function playTelephoneTransfer(session: PlayerSession, itemId: number, payItemId = 242): void {
  const world = session.world;
  const tx = session.lastWrenchX ?? Math.floor(session.x / 32);
  const ty = session.lastWrenchY ?? Math.floor(session.y / 32);
  sendItemFly(session, itemId);
  const priceFly = buildTankPacket({
    type: PACKET_ITEM_EFFECT,
    count2: 6,
    netId: -1,
    x: tx * 32 + 16,
    y: ty * 32 + 16,
    speedX: session.x + 16,
    speedY: session.y + 16,
    punchX: payItemId,
  });
  if (world) {
    for (const peer of world.peers) peer.peer.sendPacket(0, priceFly, true);
    broadcastPositionedSfx(world, session.netId, "audio/change_clothes.wav");
  } else {
    session.peer.sendPacket(0, priceFly, true);
    OnPlayPositioned(session, "audio/change_clothes.wav");
  }
}

// ---------------------------------------------------------------- dialog builders
function moneyLine(session: PlayerSession): string {
  const wl = inventoryTotal(session, 242);
  const dl = inventoryTotal(session, 1796);
  if (wl + dl === 0) return "";
  return `You have ${wl !== 0 ? `${wl} World Locks` : ""}${dl !== 0 ? `, ${dl} Diamond Lock.` : "."}`;
}

/** Locke (item 9828) - exact GTPS3 `World.h:18158` dialog. */
export function openLockeDialog(ctx: ServerContext, session: PlayerSession): void {
  const day = new Date().getDay();
  // GTPS3: available on Sun (0), Mon (1), Fri (5), Sat (6)
  if (day !== 0 && day !== 1 && day !== 5 && day !== 6) {
    OnTalkBubble(session, session.netId, "`9Locke is on a break! Check later..``", 0, true);
    return;
  }
  const wl = inventoryTotal(session, 242);
  const dl = inventoryTotal(session, 1796);
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addSpacer("small")
    .addLabelWithIcon("big", "`9GTPS Salesman``", 9828)
    .addSpacer("small")
    .addSmalltext(
      "Ho there, friend! Locke's my name, and locks are my game. I Love 'em all, Diamond, Huge.. even Small! If you can part with some locks, I'll give you something special in return. Whaddya say?"
    )
    .addSpacer("small")
    .addSmalltext(
      wl + dl !== 0
        ? "`9(Hmm, smells like you care carrying " +
          (wl !== 0 ? `${wl} World Locks` : "") +
          (dl !== 0 ? `, and and ${dl} Diamond Lock` : "") +
          ")``"
        : "`9(Hmm, smells like you don't care any world locks)``"
    )
    .addSpacer("small");
  for (const item of [...GTPS3_LOCKE_ITEMS].sort((a, b) => a.priceWl - b.priceWl || a.itemId - b.itemId)) {
    const name = ctx.itemsDb.get(item.itemId)?.name || `Item ${item.itemId}`;
    dlg.raw(`add_button|lock_price_${item.itemId}|Buy ${name} for ${priceLabel(item.priceWl)}|noflags|0|0|`);
  }
  OnDialogRequest(session, dlg.addButton("chc0", "Close").endDialog("gazette", "", "OK"));
}

/** Sales-Man Untradeable (item 9528) - exact GTPS3 `World.h:20505` dialog. */
export function openSalesManUntradeableDialog(ctx: ServerContext, session: PlayerSession): void {
  const wl = inventoryTotal(session, 242);
  const dl = inventoryTotal(session, 1796);
  const bgl = inventoryTotal(session, 7188);
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addSpacer("small")
    .addLabelWithIcon("big", "`9Sales-Man Untradeable``", 9528)
    .addSpacer("small")
    .addSmalltext("Damn.. I hate LOCKE!! This guy takes all my diamond locks, i'm hungry so feed me more. The Untradeable Sales-Man")
    .addSpacer("small")
    .addSmalltext(
      wl + dl !== 0
        ? "`9(Hmm, smells like you care carrying " +
          (wl !== 0 ? `${wl} World Locks` : "") +
          (dl !== 0 ? `, and and ${dl} Diamond Lock` : "") +
          ")``"
        : "`9(Hmm, smells like you don't care any world locks)``"
    );
  if (bgl !== 0) dlg.addSmalltext(`\`9(You are also holding additional ${bgl} Blue Gem Locks)\`\``);
  dlg.addSpacer("small");
  for (const item of [...GTPS3_UNTRADEABLE_ITEMS].sort((a, b) => a.priceWl - b.priceWl || a.itemId - b.itemId)) {
    const name = ctx.itemsDb.get(item.itemId)?.name || `Item ${item.itemId}`;
    dlg.raw(`add_button|locm_price_${item.itemId}|Buy ${name} for ${priceLabel(item.priceWl)}|noflags|0|0|`);
  }
  OnDialogRequest(session, dlg.addButton("chc0", "Close").endDialog("gazette", "", "OK"));
}

/** Sales-Man main menu - exact GTPS3 `Source.cpp:1718`. */
function sendSalesManMenu(session: PlayerSession): void {
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wSales-Man``", 4358)
    .addTextbox(
      "It is I, Sales-Man, savior of the wealthy! Let me rescue you from your riches. What would you like to buy today?"
    )
    .addButton("chc4_1", "Surgery Items")
    .addButton("chc3_1", "Zombie Defense Items")
    .addButton("chc2_1", "Blue Gem Lock")
    .endDialog("3898", "Hang Up", "");
  OnDialogRequest(session, dlg);
}

/** Zombie Defense list - exact GTPS3 `Source.cpp:1854` (`zombie_list`, `end_dialog|zombie_back`). */
function sendZombieDialog(session: PlayerSession): void {
  const brains = inventoryTotal(session, 4450);
  const piles = inventoryTotal(session, 4452);
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wSales-Man: Zombie Defense``", 4358)
    .addTextbox("Excellent! I'm happy to sell you Zombie Defense supplies in exchange for Zombie Brains.")
    .addSmalltext(`You currently have ${fmtGems(brains + piles * 100)} Zombie Brains.`)
    .addSpacer("small")
    .raw("text_scaling_string|5,000ZB|");
  for (const item of [...GTPS3_ZOMBIE_ITEMS].sort((a, b) => a.priceZb - b.priceZb || a.itemId - b.itemId)) {
    dlg.raw(`add_button_with_icon|zomb_price_${item.itemId}|${fmtGems(item.priceZb)}ZB|noflags|${item.itemId}||`);
  }
  dlg.raw("add_button_with_icon||END_LIST|noflags|0||");
  dlg.addButton("53785", "Back");
  OnDialogRequest(session, dlg.endDialog("zombie_back", "Hang Up", ""));
}

/** Surgery list - exact GTPS3 `Source.cpp:1864` (`surgery_list`, `end_dialog|zurgery_back`). */
function sendSurgeryDialog(session: PlayerSession): void {
  const medals = inventoryTotal(session, 4298);
  const piles = inventoryTotal(session, 4300);
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wSales-Man: Surgery``", 4358)
    .addTextbox("Excellent! I'm happy to sell you rare and precious Surgery prizes in exchange for Caduceus medals.")
    .addSmalltext(`You currently have ${fmtGems(medals + piles * 100)} Caducei.`)
    .addSpacer("small")
    .raw("text_scaling_string|50,000ZB|");
  for (const item of [...GTPS3_SURGERY_ITEMS].sort((a, b) => a.priceCd - b.priceCd || a.itemId - b.itemId)) {
    dlg.raw(`add_button_with_icon|zurg_price_${item.itemId}|${fmtGems(item.priceCd)}ZB|noflags|${item.itemId}||`);
  }
  dlg.raw("add_button_with_icon||END_LIST|noflags|0||");
  dlg.addButton("53785", "Back");
  OnDialogRequest(session, dlg.endDialog("zurgery_back", "Hang Up", ""));
}

/** BGL purchase dialog - exact GTPS3 `Source.cpp:1783`. */
function sendBlueGemLockDialog(session: PlayerSession): void {
  const dl = inventoryTotal(session, 1796);
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wBlue Gem Lock``", 7188)
    .addTextbox("Excellent! I'm happy to sell you a Blue Gem Lock in exchange for 100 Diamond Lock..")
    .addSmalltext(`\`6You have ${dl} Diamond Lock.\`\``);
  if (dl >= 100) dlg.addButton("chc2_2_1", "Thank you!");
  OnDialogRequest(session, dlg.addButton("53785", "Back").endDialog("3898", "Hang Up", ""));
}

/** Purchase confirmation - exact GTPS3 `Source.cpp:2116` (locke) and `2128` (untradeable). */
function sendPurchaseDialog(
  ctx: ServerContext,
  session: PlayerSession,
  itemId: number,
  priceWl: number,
  untradeable: boolean
): void {
  const def = ctx.itemsDb.get(itemId);
  const name = def?.name || `Item ${itemId}`;
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", `\`9Buy ${name}?\`\``, itemId)
    .addSmalltext(untradeable ? `\`1Price: ${fmtGems(priceWl)} World Lock\`\`` : `\`1Price: ${priceLabel(priceWl)}\`\``)
    .addSpacer()
    .addTextbox(`How many ${name} do you want to buy, for ${priceLabel(priceWl)} each?`)
    .addTextInput("howmuch", "", "1", 5)
    .addSmalltext(moneyLine(session))
    .raw("add_button|lock_item_|`9Purchase``|noflags|0|0||small|")
    .addQuickExit()
    .addButton(untradeable ? "lockm" : "locke", "No thanks");
  OnDialogRequest(session, dlg.endDialog("gazette", "", "OK"));
}

function canHold(session: PlayerSession, itemId: number, count: number): boolean {
  const inv = session.account.inventory;
  const slot = inv.find((s) => s.itemId === itemId);
  const room = slot ? Math.max(0, 200 - slot.count) : 0;
  const freeSlots = Math.max(0, session.account.backpackSize - inv.length);
  return room + freeSlots * 200 >= count;
}

/**
 * Locke purchase - exact GTPS3 `Source.cpp:2157-2213`: `price = unit * count`,
 * `allwl = wl + dl * 100`, `allbgl = bgl * 10000`; prices up to 20,000 WL are paid in
 * World/Diamond Locks (with change), anything above is paid in whole Blue Gem Locks.
 */
function buyLockeItem(ctx: ServerContext, session: PlayerSession, itemId: number, count: number): void {
  const def = ctx.itemsDb.get(itemId);
  if (!def) return;
  const entry = GTPS3_LOCKE_ITEMS.find((i) => i.itemId === itemId);
  const untrade = GTPS3_UNTRADEABLE_ITEMS.find((i) => i.itemId === itemId);
  const unit = entry?.priceWl ?? untrade?.priceWl ?? 0;
  if (unit <= 0) return;
  const price = unit * count;
  const wl = inventoryTotal(session, 242);
  const dl = inventoryTotal(session, 1796);
  const bgl = inventoryTotal(session, 7188);
  const allwl = wl + dl * 100;
  const allbgl = bgl * 10000;
  if (price <= 20000) {
    if (allwl < price) {
      OnConsoleMessage(session, "`9You don't have enough wls!``");
      return;
    }
  } else if (allwl < price && allbgl < price) {
    OnConsoleMessage(session, "`9You don't have enough wls!``");
    return;
  }
  if (!canHold(session, itemId, count)) {
    OnConsoleMessage(session, "No inventory space.");
    return;
  }
  ctx.giveInventoryItem(session, itemId, count, true);
  if (price <= 20000) {
    if (wl >= price) {
      consumeInventoryTotal(ctx, session, 242, price);
    } else {
      consumeInventoryTotal(ctx, session, 242, wl);
      consumeInventoryTotal(ctx, session, 1796, dl);
      const change = allwl - price;
      const giveDl = Math.floor(change / 100);
      const giveWl = change - giveDl * 100;
      if (giveWl > 0) giveInventoryTotal(ctx, session, 242, giveWl);
      if (giveDl > 0) giveInventoryTotal(ctx, session, 1796, giveDl);
    }
  } else {
    const removeBgl = Math.floor(price / 10000);
    if (bgl < removeBgl) {
      OnConsoleMessage(session, "`9You don't have enough wls!``");
      return;
    }
    consumeInventoryTotal(ctx, session, 7188, removeBgl);
  }
  const payItem = price > 20000 ? 7188 : wl >= price ? 242 : 1796;
  playTelephoneTransfer(session, itemId, payItem);
  const purchaseLine = `\`9[${session.account.name} bought ${count} ${def.name} for ${price} World Lock]`;
  if (session.world) {
    broadcastConsoleMessage(session.world, purchaseLine);
    broadcastPositionedSfx(session.world, session.netId, "audio/cash_register.wav");
  } else {
    OnConsoleMessage(session, purchaseLine);
  }
}

/** Zombie Defense purchase: paid in Zombie Brains (4450) / Zombie Brain Piles (4452 = 100). */
function buyZombieItem(ctx: ServerContext, session: PlayerSession, itemId: number): void {
  const def = ctx.itemsDb.get(itemId);
  const entry = GTPS3_ZOMBIE_ITEMS.find((i) => i.itemId === itemId);
  if (!def || !entry) return;
  const brains = inventoryTotal(session, 4450);
  const piles = inventoryTotal(session, 4452);
  if (brains + piles * 100 < entry.priceZb) {
    OnConsoleMessage(session, "`9You don't have enough Zombie Brains!``");
    return;
  }
  if (!canHold(session, itemId, 1)) {
    OnConsoleMessage(session, "No inventory space.");
    return;
  }
  ctx.giveInventoryItem(session, itemId, 1, true);
  if (brains >= entry.priceZb) {
    consumeInventoryTotal(ctx, session, 4450, entry.priceZb);
  } else {
    consumeInventoryTotal(ctx, session, 4450, brains);
    const need = entry.priceZb - brains;
    const usedPiles = Math.ceil(need / 100);
    consumeInventoryTotal(ctx, session, 4452, usedPiles);
    const change = usedPiles * 100 - need;
    if (change > 0) giveInventoryTotal(ctx, session, 4450, change);
  }
  playTelephoneTransfer(session, itemId, 4450);
  if (session.world) {
    broadcastConsoleMessage(session.world, `\`9[${session.account.name} bought 1 ${def.name} for ${entry.priceZb} Zombie Brain]`);
  }
}

/** Surgery purchase: paid in Caduceus (4298) / Golden Caduceus (4300 = 100). */
function buySurgeryItem(ctx: ServerContext, session: PlayerSession, itemId: number): void {
  const def = ctx.itemsDb.get(itemId);
  const entry = GTPS3_SURGERY_ITEMS.find((i) => i.itemId === itemId);
  if (!def || !entry) return;
  const medals = inventoryTotal(session, 4298);
  const piles = inventoryTotal(session, 4300);
  if (medals + piles * 100 < entry.priceCd) {
    OnConsoleMessage(session, "`9You don't have enough Caducei!``");
    return;
  }
  if (!canHold(session, itemId, 1)) {
    OnConsoleMessage(session, "No inventory space.");
    return;
  }
  ctx.giveInventoryItem(session, itemId, 1, true);
  if (medals >= entry.priceCd) {
    consumeInventoryTotal(ctx, session, 4298, entry.priceCd);
  } else {
    consumeInventoryTotal(ctx, session, 4298, medals);
    const need = entry.priceCd - medals;
    const usedPiles = Math.ceil(need / 100);
    consumeInventoryTotal(ctx, session, 4300, usedPiles);
    const change = usedPiles * 100 - need;
    if (change > 0) giveInventoryTotal(ctx, session, 4298, change);
  }
  playTelephoneTransfer(session, itemId, 4298);
  if (session.world) {
    broadcastConsoleMessage(session.world, `\`9[${session.account.name} bought 1 ${def.name} for ${entry.priceCd} Caduceus]`);
  }
}

// ---------------------------------------------------------------- dialog handler
export function handleTelephoneLockeDialogReturn(
  ctx: ServerContext,
  session: PlayerSession,
  dlgName: string,
  kv: Record<string, string>
): boolean {
  let btn = (kv.buttonClicked || kv.phone_number || "").trim();

  // GTPS3 matches the shop buttons by name only (`Source.cpp:2107-2157`): its dialogs are
  // opened with an unnamed end_dialog, so the dialog name carries no meaning there.
  if (btn === "chc0" || btn === "") return dlgName === "gazette";
  if (btn === "53785") {
    sendSalesManMenu(session);
    return true;
  }
  if (btn === "locke") {
    openLockeDialog(ctx, session);
    return true;
  }
  if (btn === "lockm") {
    openSalesManUntradeableDialog(ctx, session);
    return true;
  }
  if (btn.startsWith("lock_price_") || btn.startsWith("locm_price_")) {
    const untradeable = btn.startsWith("locm_price_");
    const prefix = untradeable ? "locm_price_" : "lock_price_";
    const itemId = parseInt(btn.slice(prefix.length), 10);
    const entry = (untradeable ? GTPS3_UNTRADEABLE_ITEMS : GTPS3_LOCKE_ITEMS).find(
      (i) => i.itemId === itemId
    );
    if (!entry || !ctx.itemsDb.get(itemId)) return true;
    session.lastLockeItem = itemId;
    sendPurchaseDialog(ctx, session, itemId, entry.priceWl, untradeable);
    return true;
  }
  if (btn === "lock_item_") {
    const itemId = session.lastLockeItem;
    if (!itemId) return true;
    const count = Math.max(1, Math.min(200, parseInt(kv.howmuch || "1", 10) || 1));
    buyLockeItem(ctx, session, itemId, count);
    return true;
  }
  if (btn.startsWith("zomb_price_")) {
    buyZombieItem(ctx, session, parseInt(btn.slice("zomb_price_".length), 10));
    return true;
  }
  if (btn.startsWith("zurg_price_")) {
    buySurgeryItem(ctx, session, parseInt(btn.slice("zurg_price_".length), 10));
    return true;
  }

  if (dlgName === "zombie_back" || dlgName === "zurgery_back") return false;

  // Telephone dialogs (GTPS3 dialog `3898`).
  if (dlgName === "3898" || dlgName === "phone_dial" || dlgName === "phone_dialog") {
    if (btn === "12345") {
      const dlg = new DialogBuilder()
        .setDefaultColor("`o")
        .addLabelWithIcon("big", "`wCrazy Jim's Quest Emporium``", 3902)
        .addTextbox("HEEEEYYY there Growtopian! I'm Crazy Jim, and my quests are so crazy they're KERRRRAAAAZZY!! And that is clearly very crazy, so please, be cautious around them. What can I do ya for, partner?")
        .addButton("chc1_1", "Daily Quest")
        .endDialog("3898", "Hang Up", "");
      OnDialogRequest(session, dlg);
      return true;
    }

    if (btn === "chc1_1") {
      const quest = getDailyQuestForDate(new Date());
      const item1Name = ctx.itemsDb.get(quest.item1)?.name || "Dirt";
      const item2Name = ctx.itemsDb.get(quest.item2)?.name || "Rock";
      if (session.account.lastDailyQuestDay === quest.dayKey) {
        const dlg = new DialogBuilder()
          .setDefaultColor("`o")
          .addLabelWithIcon("big", "`wCrazy Jim's Daily Quest``", 3902)
          .addTextbox("You've already completed my Daily Quest for today! Call me back after midnight to hear about my next cravings.")
          .addButton("12345", "Back")
          .endDialog("3898", "Hang Up", "");
        OnDialogRequest(session, dlg);
        return true;
      }
      const have1 = inventoryTotal(session, quest.item1);
      const have2 = inventoryTotal(session, quest.item2);
      const dlg = new DialogBuilder()
        .setDefaultColor("`o")
        .addLabelWithIcon("big", "`wCrazy Jim's Daily Quest``", 3902)
        .addTextbox("I guess some people call me Crazy Jim because I'm a bit of a hoarder. But I'm very particular about what I want! And today, what I want is this:")
        .addLabelWithIcon("small", `\`2${quest.count1} ${item1Name}\`\``, quest.item1)
        .addSmalltext("and")
        .addLabelWithIcon("small", `\`2${quest.count2} ${item2Name}\`\``, quest.item2)
        .addSpacer("small")
        .addSmalltext("You shove all that through the phone (it works, I've tried it), and I will hand you one of the `2Growtokens`` from my personal collection!  But hurry, this offer is only good until midnight, and only one `2Growtoken`` per person!")
        .addSpacer("small")
        .addSmalltext(`\`6(You have ${have1} ${item1Name} and ${have2} ${item2Name})\`\``)
        .addSpacer("small");
      if (have1 >= quest.count1 && have2 >= quest.count2) dlg.addButton("turnin", "Turn in items");
      OnDialogRequest(session, dlg.addSpacer("small").addButton("12345", "Back").endDialog("3898", "Hang Up", ""));
      return true;
    }

    if (btn === "turnin") {
      const quest = getDailyQuestForDate(new Date());
      if (session.account.lastDailyQuestDay === quest.dayKey) {
        OnConsoleMessage(session, "`4You have already completed today's Daily Quest!``");
        return true;
      }
      const item1Name = ctx.itemsDb.get(quest.item1)?.name || "Dirt";
      const item2Name = ctx.itemsDb.get(quest.item2)?.name || "Rock";
      if (inventoryTotal(session, quest.item1) < quest.count1 || inventoryTotal(session, quest.item2) < quest.count2) {
        OnConsoleMessage(session, "`4You don't have enough items to complete this quest!``");
        return true;
      }
      consumeInventoryTotal(ctx, session, quest.item1, quest.count1);
      consumeInventoryTotal(ctx, session, quest.item2, quest.count2);
      // Tasks Day gives 3 Growtokens (GTPS3 `Source.cpp:1736`).
      const gTokens = new Date().getDay() === 4 ? 3 : 1;
      ctx.giveInventoryItem(session, 1486, gTokens, true);
      session.account.lastDailyQuestDay = quest.dayKey;
      ctx.dirty = true;
      ctx.savePlayersNow();
      sendSidebarHudState(ctx, session);
      sendItemFly(session, 1486);
      OnConsoleMessage(
        session,
        `[\`6You jammed ${quest.count1} ${item1Name} and ${quest.count2} ${item2Name} into the phone, and ${gTokens} \`2Growtoken\`\` popped out!\`\`]`
      );
      return true;
    }

    if (btn === "chc2_1") {
      sendBlueGemLockDialog(session);
      return true;
    }

    if (btn === "chc2_2_1") {
      if (inventoryTotal(session, 1796) < 100) return true;
      if (inventoryTotal(session, 7188) >= 200) {
        OnTalkBubble(session, session.netId, "You don't have room in your backpack!", 0, true);
        OnConsoleMessage(session, "You don't have room in your backpack!");
        return true;
      }
      const freeSlots = Math.max(0, session.account.backpackSize - session.account.inventory.length);
      if (freeSlots < 2) {
        OnConsoleMessage(session, "You don't have enough inventory space!");
        return true;
      }
      consumeInventoryTotal(ctx, session, 1796, 100);
      giveInventoryTotal(ctx, session, 7188, 1);
      playTelephoneTransfer(session, 7188, 1796);
      OnConsoleMessage(session, "[`6You spent 100 Diamond Lock to get 1 Blue Gem Lock``]");
      sendBlueGemLockDialog(session);
      return true;
    }

    if (btn === "chc3_1") {
      sendZombieDialog(session);
      return true;
    }

    if (btn === "chc4_1") {
      sendSurgeryDialog(session);
      return true;
    }

    if (btn === "call_locke") {
      openLockeDialog(ctx, session);
      return true;
    }

    // Disconnected number fallback - exact GTPS3 `Source.cpp:1867`.
    const dlg = new DialogBuilder()
      .setDefaultColor("`o")
      .addLabelWithIcon("big", "`wDisconnected``", 774)
      .addTextbox("The number you have tried to reach is disconnected. Please check yourself before you wreck yourself.")
      .endDialog("3898", "Hang Up", "");
    OnDialogRequest(session, dlg);
    return true;
  }

  return false;
}
