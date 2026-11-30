/**
 * GrowScan 9000 (6016) - World Stats.
 *
 * Placing the machine starts a full-world scan; the stats buttons only answer
 * once it finished, and until then they report the progress. Wrenching the
 * block always opens the stats menu.
 */

import type { ServerContext } from "../../database/context";
import type { PlayerSession } from "../../database/peer";
import type { WorldInstance } from "../../database/world";
import { OnDialogRequest } from "../../onVariant";
import { DialogBuilder } from "../../tools/create_dialog";
import { stripGtColors } from "../../tools/string";

export const GROWSCAN_ITEM_ID = 6016;

/** Time the machine spends on each tile of the world (fast: ~12 s per world). */
const SCAN_MS_PER_TILE = 2;
const SCAN_MIN_MS = 3_000;
const SCAN_MAX_MS = 30_000;

export interface GrowScanMachine {
  x: number;
  y: number;
  startedAtMs: number | undefined;
}

export function growScanDurationMs(world: WorldInstance): number {
  const tiles = Math.max(1, world.width * world.height);
  return Math.max(SCAN_MIN_MS, Math.min(SCAN_MAX_MS, tiles * SCAN_MS_PER_TILE));
}

export function findGrowScanMachine(world: WorldInstance): GrowScanMachine | undefined {
  for (let i = 0; i < world.tiles.length; i++) {
    const tile = world.tiles[i];
    if (tile.fg !== GROWSCAN_ITEM_ID || tile.extra?.kind !== "growscan") continue;
    return { x: i % world.width, y: Math.floor(i / world.width), startedAtMs: tile.extra.startedAtMs };
  }
  return undefined;
}

/** 0..100; saturates once the machine's scan window has elapsed. */
export function growScanProgress(world: WorldInstance, machine: GrowScanMachine, now = Date.now()): number {
  if (!machine.startedAtMs) return 100;
  const elapsed = now - machine.startedAtMs;
  if (elapsed <= 0) return 0;
  const pct = Math.floor((elapsed / growScanDurationMs(world)) * 100);
  return Math.max(0, Math.min(100, pct));
}

/** First machine of the world that is still walking the tiles, if any. */
export function findScanningGrowScan(world: WorldInstance, now = Date.now()): GrowScanMachine | undefined {
  for (let i = 0; i < world.tiles.length; i++) {
    const tile = world.tiles[i];
    if (tile.fg !== GROWSCAN_ITEM_ID || tile.extra?.kind !== "growscan") continue;
    const machine = { x: i % world.width, y: Math.floor(i / world.width), startedAtMs: tile.extra.startedAtMs };
    if (growScanProgress(world, machine, now) < 100) return machine;
  }
  return undefined;
}

function sendScanningDialog(session: PlayerSession, progress: number): void {
  // Same styling as the rest of the dialog, except the percentage: it stays
  // plain white instead of being painted green.
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wWorld Stats``", GROWSCAN_ITEM_ID)
    .addSpacer("small")
    .addTextbox("`wThis machine is scanning all the tiles in the world.|left")
    .addTextbox(`\`wCurrent progress is approximately ${progress}%.|left`)
    .addTextbox("`wPlease do not modify the tiles right now. Wait for a while and try again.|left")
    .addSpacer("small")
    .addButton("statsblock_scan_back", "Back")
    .addQuickExit()
    .endDialog("statsblock", "", "");

  OnDialogRequest(session, dlg);
}

export function openGrowScanDialog(ctx: ServerContext, session: PlayerSession, world: WorldInstance): void {
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wWorld Stats``", GROWSCAN_ITEM_ID)
    .addSpacer("small")
    .addTextbox("`wThis amazing block can show the stats for the whole world!|left")
    .addSpacer("small")
    .addTextbox("`wWhich stats would you like to view?|left")
    .addButton("worldBlocks", "World Blocks")
    .addButton("floatingItems", "Floating Items")
    .addSpacer("small")
    .addQuickExit()
    .endDialog("statsblock", "Cancel", "Apply");

  OnDialogRequest(session, dlg);
}

export function handleGrowScanDialogReturn(
  ctx: ServerContext,
  session: PlayerSession,
  kv: Record<string, string>
): boolean {
  const world = session.world;
  if (!world) return false;
  const btn = kv.buttonClicked || "";

  if (btn === "statsblock_scan_back") return true;

  // Stats stay locked while the machine is still scanning: only the two stats
  // buttons run into this, the wrench dialog itself always shows the menu.
  if (btn === "worldBlocks" || btn === "floatingItems") {
    const scanning = findScanningGrowScan(world);
    if (scanning) {
      sendScanningDialog(session, growScanProgress(world, scanning));
      return true;
    }
  }

  if (btn === "worldBlocks") {
    let totalBlocks = 0;
    let totalBg = 0;
    let totalSeeds = 0;
    let totalLocks = 0;

    for (const t of world.tiles) {
      if (t.fg > 0) totalBlocks++;
      if (t.bg > 0) totalBg++;
      if (t.extra?.kind === "seed") totalSeeds++;
      if (t.extra?.kind === "lock") totalLocks++;
    }

    const dlgStr = new DialogBuilder()
      .setDefaultColor("`o")
      .addLabelWithIcon("big", "`wWorld Blocks``", GROWSCAN_ITEM_ID)
      .addSpacer("small")
      .addTextbox(`\`wTotal Foreground Blocks: \`2${totalBlocks}\`\`|left`)
      .addTextbox(`\`wTotal Backgrounds: \`2${totalBg}\`\`|left`)
      .addTextbox(`\`wTotal Planted Trees/Seeds: \`2${totalSeeds}\`\`|left`)
      .addTextbox(`\`wTotal Placed Locks: \`2${totalLocks}\`\`|left`)
      .addSpacer("small")
      .addButton("statsblock_back", "Back")
      .addQuickExit()
      .endDialog("statsblock", "Close", "");

    OnDialogRequest(session, dlgStr);
    return true;
  }

  if (btn === "floatingItems") {
    const totalFloating = world.objects.length;
    let totalItemsCount = 0;
    const itemMap = new Map<number, number>();

    for (const obj of world.objects) {
      if (obj.itemId > 0 && obj.count > 0) {
        totalItemsCount += obj.count;
        itemMap.set(obj.itemId, (itemMap.get(obj.itemId) || 0) + obj.count);
      }
    }

    const dlg = new DialogBuilder()
      .setDefaultColor("`o")
      .addLabelWithIcon("big", "`wFloating Items``", GROWSCAN_ITEM_ID)
      .addSpacer("small")
      .addTextbox(`\`wTotal Floating Item Stacks: \`2${totalFloating}\`\`|left`)
      .addTextbox(`\`wTotal Items Dropped: \`2${totalItemsCount}\`\`|left`)
      .addSpacer("small");

    if (itemMap.size === 0) {
      dlg.addTextbox("No floating items found in this world.");
    } else {
      let count = 0;
      for (const [itemId, amt] of itemMap) {
        if (count >= 15) break; // Display top 15 items
        const def = ctx.itemsDb.get(itemId);
        const name = def ? stripGtColors(def.name) : `Item #${itemId}`;
        dlg.addLabelWithIcon("small", `\`w${name}\`\`: \`2${amt}\`\``, itemId);
        count++;
      }
    }

    const dlgStr = dlg
      .addSpacer("small")
      .addButton("statsblock_back", "Back")
      .addQuickExit()
      .endDialog("statsblock", "Close", "");

    OnDialogRequest(session, dlgStr);
    return true;
  }

  if (btn === "statsblock_back") {
    openGrowScanDialog(ctx, session, world);
    return true;
  }

  return true;
}
