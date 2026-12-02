import { recordProgress } from "../progression/service";
import { logCctvEvent } from "../database/world";
import { isIllegalItem } from "../database/items";
import { hasPermission } from "../ranks";
import { makeItemCollectPacket, makeItemModifyObjectPacket, type DroppedObject } from "../proton/packet";
import type { ServerContext } from "../database/context";
import { dropUidForPeer, type PlayerSession } from "../database/peer";
import type { WorldInstance } from "../database/world";
import { OnConsoleMessage, OnPlayPositioned, OnSetBux } from "../onVariant";
import { stripGtColors } from "../tools/string";
import { notifyRenderWorldDirty } from "../world/render_events";

const GEM_ITEM_ID = 112;

/**
 * Credit one gem pile and remove it for every peer. The client's native collect handler
 * adds the gems and plays audio/object_collect.wav for the collecting avatar.
 */
function collectGemDrop(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  uid: number
): boolean {
  const idx = world.objects.findIndex((o) => o.uid === uid);
  if (idx === -1) {
    console.log(`[take] MISS uid=${uid} world=${world.name} objs=${world.objects.length} uids=${world.objects.slice(0, 12).map((o) => o.uid).join(",")}`);
    return false;
  }
  const obj = world.objects[idx];
  if (obj.itemId !== GEM_ITEM_ID) return false;
  world.objects.splice(idx, 1);
  session.account.gems += obj.count;
  ctx.dirty = true;
  // Acknowledge the pickup first: the native collect packet removes the pile and
  // plays the sound locally. Progress bookkeeping and the debounced save must never
  // delay (or swallow) that packet, or the client keeps showing a ghost pile.
  for (const p of world.peers) {
    const clientUid = uidForPeer(p, obj.uid);
    p.peer.sendPacket(0, makeItemCollectPacket(session.netId, clientUid), true);
    markTaken(p, clientUid);
  }
  notifyRenderWorldDirty(world.name);
  // The pile is gone from memory the moment it is picked up: write it to disk on the
  // debounced world timer too, so a crash can never resurrect a collected gem.
  ctx.requestWorldSave();
  recordProgress(ctx, session, undefined, 0);
  return true;
}

/**
 * Fallback for pile uids the client numbers itself: take the drop on a neighbouring tile
 * (or the nearest one within 120 px) so a request still resolves to the pile the player
 * is standing on. Returns the index in `world.objects`, or -1 when nothing is in reach.
 */
function findDropNearPlayer(world: WorldInstance, session: PlayerSession): number {
  const px = Math.floor((session.x + 10) / 32);
  const py = Math.floor((session.y + 15) / 32);
  let bestTile = -1;
  let bestTileScore = Infinity;
  let bestAny = -1;
  let bestAnyDist = Infinity;
  for (let i = 0; i < world.objects.length; i++) {
    const o = world.objects[i];
    const pixels = Math.hypot(o.x + 8 - session.x, o.y + 8 - session.y);
    if (pixels < bestAnyDist) {
      bestAnyDist = pixels;
      bestAny = i;
    }
    const dx = Math.abs(Math.floor((o.x + 8) / 32) - px);
    const dy = Math.abs(Math.floor((o.y + 8) / 32) - py);
    if (dx > 1 || dy > 1 || pixels > 120) continue;
    const score = (dx + dy) * 1e3 + pixels;
    if (score < bestTileScore) {
      bestTileScore = score;
      bestTile = i;
    }
  }
  if (bestTile !== -1) return bestTile;
  return bestAnyDist <= 120 ? bestAny : -1;
}

/**
 * Verified against ReGrowtopia-1.50.wasm Func #2766 @ 10420..10680 & Func #1737:
 * - Full pickup (`netId = session.netId`): client natively calls `PlayerItems::Add(itemId, count)`
 *   and plays `audio/object_collect.wav`! Do NOT also send `makeModifyInventoryPacket` on full pickup!
 * - Partial pickup (when inventory stack hits 200): shrinks ground stack in-place via `netId = -3`
 *   (`makeItemModifyObjectPacket`) and adds `canTake` via `giveInventoryItem(..., true)`.
 */
/**
 * Outgoing pile packets must carry the uid the receiving client knows. Freshly spawned
 * piles are numbered by the client itself, so translate through the session alias map
 * (falling back to the canonical server uid, which is what the world map sent).
 */
function uidForPeer(peer: PlayerSession, serverUid: number): number {
  return dropUidForPeer(peer, serverUid);
}

/**
 * Remember that this peer received a collect for that pile, so the client's queued
 * take requests for piles that are already gone are dropped instead of being resolved
 * against a different nearby pile.
 */
function markTaken(peer: PlayerSession, clientUid: number): void {
  if (!peer.takenDropUids) peer.takenDropUids = new Set();
  if (peer.takenDropUids.size > 512) peer.takenDropUids.clear();
  peer.takenDropUids.add(clientUid);
}

export function handleItemActivateObject(
  ctx: ServerContext,
  session: PlayerSession,
  uid: number,
  forceDistance = false
): void {
  const world = session.world;
  if (!world) return;

  // The client fires take requests for piles the sweep already collected in this same
  // tick. Those uids are dead: never let the proximity fallback resolve them against a
  // different pile that is still on the floor.
  if (uid > 0 && session.takenDropUids?.has(uid)) return;

  let idx = world.objects.findIndex((o) => o.uid === uid);
  if (idx === -1 && uid > 0xffff) {
    // Map-created piles are numbered by the client as (prefix << 16) | (mapIndex + 1).
    // Resolve the low half against the map table this client received and learn the
    // prefix, so every later pile packet for this client can be addressed correctly.
    const pos = (uid & 0xffff) - 1;
    const cand = pos >= 0 && pos < world.objects.length ? world.objects[pos] : undefined;
    if (cand && Math.hypot(cand.x - session.x, cand.y - session.y) <= 160) {
      idx = pos;
      session.dropUidPrefix = uid >>> 16;
      if (!session.dropUidAlias) session.dropUidAlias = new Map();
      session.dropUidAlias.set(cand.uid, uid);
      console.log(`[take] map-uid ${uid} -> ${cand.uid} prefix=${session.dropUidPrefix}`);
    }
  }
  if (idx === -1) {
    // The client names piles it spawned itself, so a plain uid lookup can miss. Fall
    // back to the AstroVerse reach rule (drop on a neighbouring tile) and remember the
    // client's number for that pile, so the collect/remove packets this client receives
    // carry the uid it can resolve. The stored world keeps its canonical uid.
    idx = findDropNearPlayer(world, session);
    if (idx === -1) {
      console.log(`[take] MISS(no-obj) uid=${uid} world=${world.name} objs=${world.objects.length} pos=${Math.round(session.x)},${Math.round(session.y)}`);
      return;
    }
    const near = world.objects[idx];
    if (uid > 0 && uid !== near.uid) {
      // Remember the client's own number for this pile; the world data keeps the
      // canonical (small) uid so the world map stays consistent for everyone.
      if (!session.dropUidAlias) session.dropUidAlias = new Map();
      session.dropUidAlias.set(near.uid, uid);
      console.log(`[take] alias ${near.uid} -> ${uid} item=${near.itemId} n=${near.count}`);
    }
  }
  const obj = world.objects[idx];
  const dist = Math.hypot(session.x - obj.x, session.y - obj.y);
  console.log(`[take] req uid=${uid} item=${obj.itemId} n=${obj.count} d=${Math.round(dist)} pos=${Math.round(session.x)},${Math.round(session.y)} obj=${Math.round(obj.x)},${Math.round(obj.y)}`);

  if (!forceDistance && dist > 160) {
    console.log(`[take] FAR uid=${uid} d=${Math.round(dist)}`);
    return;
  }

  // Illegal items never leave the ground for normal accounts: no collect
  // packet, no `object_collect` sound, no console line. It simply is not
  // collectable, exactly like the client's own locked-item handling.
  if (isIllegalItem(ctx.itemsDb.get(obj.itemId)) && !hasPermission(session.account, "debug")) return;

  // One take request takes exactly the pile the client asked for: manual pickup, no
  // area vacuum. The pile is credited and removed in this tick, so the collect packet
  // that makes it disappear leaves immediately (no server-side queue, no re-take).
  if (obj.itemId === GEM_ITEM_ID) {
    if (!collectGemDrop(ctx, session, world, obj.uid)) return;
    OnSetBux(session);
    ctx.requestPlayersSave();
    return;
  }
  takeGroundItem(ctx, session, world, obj);
}

/**
 * Inventory item pickup for one ground pile (up to 200 per stack). Handles the partial
 * stack case (shrink in place) and the full pickup case (collect packet).
 */
function takeGroundItem(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  obj: DroppedObject
): boolean {
  const idx = world.objects.findIndex((o) => o.uid === obj.uid);
  if (idx === -1) return false;
  if (obj.itemId === GEM_ITEM_ID) return false;

  // Inventory item pickup (up to 200 per stack)
  const existingSlot = session.account.inventory.find((s) => s.itemId === obj.itemId);
  let canTake = 0;
  if (existingSlot) {
    canTake = Math.max(0, 200 - existingSlot.count);
  } else if (session.account.inventory.length < session.account.backpackSize) {
    canTake = Math.min(200, obj.count);
  }
  if (canTake <= 0) return false;

  const def = ctx.itemsDb.get(obj.itemId);
  const itemName = def ? stripGtColors(def.name) : `Item #${obj.itemId}`;

  // Partial stack pickup (ground stack has more than player can carry up to 200)
  if (canTake < obj.count) {
    obj.count -= canTake;
    ctx.giveInventoryItem(session, obj.itemId, canTake, true, false);
    ctx.dirty = true;

    for (const p of world.peers) {
      const shrinkPkt = makeItemModifyObjectPacket(
        uidForPeer(p, obj.uid),
        obj.itemId,
        obj.count,
        obj.x,
        obj.y,
        obj.flags
      );
      p.peer.sendPacket(0, shrinkPkt, true);
    }
    notifyRenderWorldDirty(world.name);
    OnPlayPositioned(session, "audio/object_collect.wav");
    OnConsoleMessage(session, `Collected \`w${canTake} ${itemName}\`\`.`);
    ctx.requestPlayersSave();
    return true;
  }

  // Full stack pickup
  const taken = obj.count;
  world.objects.splice(idx, 1);
  if (existingSlot) {
    existingSlot.count = Math.min(200, existingSlot.count + taken);
  } else {
    session.account.inventory.push({
      itemId: obj.itemId,
      count: Math.min(200, taken),
      equipped: false,
    });
  }
  ctx.dirty = true;

  // Same ordering rule as gems: the collect packet goes out before any disk work.
  for (const p of world.peers) {
    const clientUid = uidForPeer(p, obj.uid);
    p.peer.sendPacket(0, makeItemCollectPacket(session.netId, clientUid), true);
    markTaken(p, clientUid);
  }
  notifyRenderWorldDirty(world.name);
  logCctvEvent(world, session, "took", `${taken} ${itemName}`);
  OnConsoleMessage(session, `Collected \`w${taken} ${itemName}\`\`.`);
  ctx.requestPlayersSave();
  return true;
}
