import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import { WEARABLE_MESSAGES } from "../playmods/wearable-messages";
import {
  WEARABLE_MOD_LABELS_BY_ITEM,
  WEARABLE_MOD_MESSAGES,
  WEARABLE_MODS_BY_ITEM,
} from "../playmods/wearable-mod-catalog";
import { broadcastSetClothing, OnConsoleMessage, OnTalkBubble, OnPlayPositioned, OnSetClothing } from "../onVariant";
import { notifyRenderWorldDirty } from "../world/render_events";
import { makeModifyInventoryPacket } from "../proton/packet";
import { sendSidebarHudState } from "../sidebar/service";

/**
 * Verified against ReGrowtopia-1.50.wasm:
 * - `Func #4836` (inventory double-click): sends `PACKET_ITEM_ACTIVATE_REQUEST` (`type = 10`, `value = itemId`)
 *   for `actionType == 20 || 107` (all 10 clothing slots `0..9`, including Ancestrals!) AND convertible locks (`242`, `1796`, `7188`).
 * - `Func #4579` (`OnSetClothing`):
 *   - Loop 1 clears bit 0 on all previously worn `m_clothes[0..9]` in `PlayerItems`.
 *   - Loop 2 sets `m_clothes[0..9]` and XORs `invSlot->flags ^= 1` (`0 ^ 1 = 1`) for every currently worn item!
 *   - Therefore we NEVER resend `PACKET_SEND_INVENTORY_STATE` during `toggleWearable`, and we immediately persist
 *     via `ctx.savePlayersNow()` so equipped clothes survive world switches, refreshes, and server restarts 100%!
 */
function notifyWearableMod(session: PlayerSession, itemId: number, equipped: boolean): void {
  const known = WEARABLE_MESSAGES[itemId];
  if (known) {
    const text = known[equipped ? 1 : 2];
    if (text) OnConsoleMessage(session, `${text} (\`$${known[0]}\`\` mod ${equipped ? "added" : "removed"})`);
    return;
  }

  const modMessage = WEARABLE_MOD_MESSAGES[itemId];
  if (modMessage) {
    const [added, removed, modName] = modMessage;
    const text = equipped ? added : removed;
    if (text && modName) {
      OnConsoleMessage(session, `${text} (\`$${modName}\`\` mod ${equipped ? "added" : "removed"})`);
    }
    return;
  }

  // No source Added/Removed line is available for this item; keep the notice
  // factual and generic rather than inventing an item-specific game message.
  for (const modName of WEARABLE_MODS_BY_ITEM[itemId] || []) {
    OnConsoleMessage(session, `\`$${modName}\`\` mod ${equipped ? "added" : "removed"}`);
  }
}

function wearableHasPlaymod(itemId: number): boolean {
  return !!WEARABLE_MOD_LABELS_BY_ITEM[itemId]
    || !!WEARABLE_MODS_BY_ITEM[itemId]?.length
    || !!WEARABLE_MESSAGES[itemId];
}

export function toggleWearableItem(
  ctx: ServerContext,
  session: PlayerSession,
  itemId: number,
): void {
  const slot = session.account.inventory.find((s) => s.itemId === itemId && s.count > 0);
  const def = ctx.itemsDb.get(itemId);
  if (!slot || !def || !def.isClothing) return;

  const targetSlotIndex = def.actionType === 107 ? 9 : def.clothingType; // 0..9 (`actionType == 107` -> 9)
  const equipping = !slot.equipped;
  const conflicting = equipping ? session.account.inventory.find(other => {
    if (other === slot || !other.equipped || other.count <= 0) return false;
    const otherDef = ctx.itemsDb.get(other.itemId);
    return !!otherDef?.isClothing && (otherDef.actionType === 107 ? 9 : otherDef.clothingType) === targetSlotIndex;
  }) : undefined;

  if (equipping) {
    for (const other of session.account.inventory) {
      if (other !== slot && other.equipped) {
        const otherDef = ctx.itemsDb.get(other.itemId);
        if (otherDef && otherDef.isClothing && (otherDef.actionType === 107 ? 9 : otherDef.clothingType) === targetSlotIndex) {
          other.equipped = false;
          notifyWearableMod(session, other.itemId, false);
        }
      }
    }
  }

  slot.equipped = equipping;
  notifyWearableMod(session, itemId, equipping);
  if (wearableHasPlaymod(itemId) || (conflicting && wearableHasPlaymod(conflicting.itemId))) {
    OnPlayPositioned(session, "audio/dialog_confirm.wav");
  }
  ctx.savePlayersNow();
  notifyRenderWorldDirty(session.world?.name ?? null, session.account.userId);

  if (session.world) {
    broadcastSetClothing(session.world, session, ctx.itemsDb, true);
  } else {
    OnSetClothing(session, session, ctx.itemsDb, true);
  }
  ctx.sendCharacterState(session);
}

/** One item total across every slot (AstroVerse `Inventory::Modify(peer, id, total)`). */
export function inventoryTotal(session: PlayerSession, itemId: number): number {
  let total = 0;
  for (const slot of session.account.inventory) {
    if (slot.itemId === itemId) total += slot.count;
  }
  return total;
}

/** Remove `qty` of an item across slots and send a single inventory modify for the lot. */
export function consumeInventoryTotal(
  ctx: ServerContext,
  session: PlayerSession,
  itemId: number,
  qty: number
): boolean {
  let left = qty;
  while (left > 0) {
    const slot = session.account.inventory.find((s) => s.itemId === itemId && s.count > 0);
    if (!slot) return false;
    const take = Math.min(slot.count, left);
    if (!ctx.consumeInventoryItem(session, itemId, take, false, false)) return false;
    left -= take;
  }
  ctx.dirty = true;
  ctx.savePlayersNow();
  if (session.world) {
    session.peer.sendPacket(0, makeModifyInventoryPacket(itemId, 0, qty), true);
    sendSidebarHudState(ctx, session);
  } else {
    ctx.sendInventory(session, false);
  }
  return true;
}

/** Grant `qty` of an item across slots (200 per slot) and report how many actually landed. */
export function giveInventoryTotal(
  ctx: ServerContext,
  session: PlayerSession,
  itemId: number,
  qty: number
): number {
  let left = qty;
  let added = 0;
  while (left > 0) {
    const got = ctx.giveInventoryItem(session, itemId, Math.min(200, left), false);
    if (got <= 0) break;
    added += got;
    left -= got;
  }
  if (added > 0) {
    if (session.world) {
      session.peer.sendPacket(0, makeModifyInventoryPacket(itemId, added, 0), true);
      sendSidebarHudState(ctx, session);
    } else {
      ctx.sendInventory(session, false);
    }
  }
  return added;
}

export function handleItemActivateRequest(
  ctx: ServerContext,
  session: PlayerSession,
  itemId: number
): void {
  // Lock conversion (ReGrowtopia):
  //   100 WL (242) -> 1 DL (1796) by double-click; double-clicking a DL always shatters it
  //   back into 100 WL, a DL never becomes a Blue Gem Lock (7188) from the inventory;
  //   1 BGL -> 100 DL by double-click; 100 DL -> 1 BGL only over the Telephone.
  // Counts are summed across every slot, exactly like AstroVerse `Inventory::Modify(peer, id, total)`
  // (server_pool.h:1385-1402): a stack split over two slots used to make a 100+ lock pile read as
  // "fewer than 100" and shatter into World Locks instead of compressing.
  const wlTotal = inventoryTotal(session, 242);
  const dlTotal = inventoryTotal(session, 1796);
  const bglTotal = inventoryTotal(session, 7188);

  if (itemId === 242) {
    if (wlTotal < 100) return;
    // AstroVerse server_pool.h:1396: the received lock must stay inside the 200 stack cap.
    if (dlTotal > 199) {
      OnConsoleMessage(session, "`4You can't hold another Diamond Lock right now!``");
      return;
    }
    if (giveInventoryTotal(ctx, session, 1796, 1) > 0) {
      consumeInventoryTotal(ctx, session, 242, 100);
      const message = "You compressed 100 `2World Lock`` into a `2Diamond Lock``!";
      OnTalkBubble(session, session.netId, message, 0, true);
      OnConsoleMessage(session, message);
    }
    return;
  }

  if (itemId === 1796) {
    // ReGrowtopia: a Diamond Lock never compresses into a Blue Gem Lock from the inventory;
    // double-clicking one always shatters it into 100 World Locks. Blue Gem Locks are only
    // made over the Telephone.
    if (wlTotal <= 100) {
      consumeInventoryTotal(ctx, session, 1796, 1);
      giveInventoryTotal(ctx, session, 242, 100);
      const message = "You shattered a `2Diamond Lock`` into 100 `2World Lock``!";
      OnTalkBubble(session, session.netId, message, 0, true);
      OnConsoleMessage(session, message);
    } else {
      OnConsoleMessage(session, "`4You can't hold 100 more World Locks right now!``");
    }
    return;
  }

  if (itemId === 7188) {
    if (bglTotal < 1) return;
    if (dlTotal > 100) {
      OnConsoleMessage(session, "`4You can't hold 100 more Diamond Locks right now!``");
      return;
    }
    consumeInventoryTotal(ctx, session, 7188, 1);
    giveInventoryTotal(ctx, session, 1796, 100);
    const message = "You shattered a `2Blue Gem Lock`` into 100 `2Diamond Lock``!";
    OnTalkBubble(session, session.netId, message, 0, true);
    OnConsoleMessage(session, message);
    return;
  }

  toggleWearableItem(ctx, session, itemId);
}
