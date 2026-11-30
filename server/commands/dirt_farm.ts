/**
 * /makeworldasdirtfarm - hidden owner-only world template.
 *
 * Rebuilds the current world into the classic dirt farm layout: rows of Dirt
 * every other tile with a column of Wooden Platforms on the left so every row
 * can be climbed. Main doors, locks and bedrock are left untouched.
 */

import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import type { WorldInstance } from "../database/world";
import type { WorldTile } from "../proton/packet";
import { OnConsoleMessage } from "../onVariant";
import { rankOf } from "../ranks";
import { notifyRenderWorldDirty } from "../world/render_world";

export const DIRT = 2;
export const WOODEN_PLATFORM = 102;
const MAIN_DOOR = 6;
const BEDROCK = 8;

/** First farmed row; the two rows above stay as open sky. */
const FIRST_ROW = 2;
const ROW_STEP = 2;
/** Dirt starts two tiles in from the left edge. */
const FIRST_COLUMN = 2;
/** Left column that carries the climbable Wooden Platforms. */
const PLATFORM_COLUMN = 1;

export interface DirtFarmLayout {
  rows: number[];
  firstColumn: number;
  lastColumn: number;
  platformColumn: number;
}

export function dirtFarmLayout(width: number, lastRow: number): DirtFarmLayout {
  const rows: number[] = [];
  for (let y = FIRST_ROW; y <= lastRow; y += ROW_STEP) rows.push(y);
  return {
    rows,
    firstColumn: FIRST_COLUMN,
    lastColumn: width - 3,
    platformColumn: PLATFORM_COLUMN,
  };
}

/** Highest row the farm may use: two rows above the first bedrock row. */
export function dirtFarmLastRow(world: WorldInstance): number {
  let firstBedrock = world.height;
  for (let y = world.height - 1; y >= 0; y--) {
    const tile = world.tiles[y * world.width];
    if (tile.fg === BEDROCK || tile.extra?.kind === "lock") firstBedrock = y;
    else break;
  }
  let lastRow = firstBedrock - 2;
  while (lastRow > FIRST_ROW && (lastRow - FIRST_ROW) % ROW_STEP !== 0) lastRow--;
  return lastRow;
}

function isProtected(tile: WorldTile): boolean {
  return (
    tile.fg === MAIN_DOOR ||
    tile.fg === BEDROCK ||
    tile.extra?.kind === "lock"
  );
}

function resetTile(tile: WorldTile): void {
  tile.fg = 0;
  tile.bg = 0;
  tile.flags = 0;
  tile.extra = undefined;
  tile.damage = undefined;
  tile.lastHitMs = undefined;
  tile.lastPunchWeatherMs = undefined;
}

/** Applies the layout in place. Returns the number of tiles that changed. */
export function applyDirtFarm(world: WorldInstance): number {
  const { rows, firstColumn, lastColumn, platformColumn } = dirtFarmLayout(world.width, dirtFarmLastRow(world));
  const before = world.tiles.map((t) => t.fg + ":" + t.bg + ":" + (t.extra ? t.extra.kind : ""));
  let lastRow = rows[rows.length - 1] ?? 0;
  let changed = 0;

  for (let y = 1; y < world.height - 1; y++) {
    for (let x = 0; x < world.width; x++) {
      const tile = world.tiles[y * world.width + x];
      if (isProtected(tile)) continue;
      resetTile(tile);
    }
  }

  for (const y of rows) {
    for (let x = firstColumn; x <= lastColumn; x++) {
      const tile = world.tiles[y * world.width + x];
      if (isProtected(tile)) continue;
      resetTile(tile);
      tile.fg = DIRT;
    }
  }

  for (const y of rows) {
    const tile = world.tiles[y * world.width + platformColumn];
    if (isProtected(tile)) continue;
    resetTile(tile);
    tile.fg = WOODEN_PLATFORM;
  }

  for (let i = 0; i < world.tiles.length; i++) {
    const t = world.tiles[i];
    if (t.fg + ":" + t.bg + ":" + (t.extra ? t.extra.kind : "") !== before[i]) changed++;
  }
  void lastRow;
  return changed;
}

export function handleDirtFarmCommand(
  ctx: ServerContext,
  session: PlayerSession,
  cmd: string
): boolean {
  if (cmd !== "makeworldasdirtfarm") return false;
  // Hidden command: everybody else gets the stock unknown-command reply.
  if (rankOf(session.account) !== "owner") {
    OnConsoleMessage(session, "`4Unknown command.`o Enter /? for a list of valid commands.");
    return true;
  }
  const world = session.world;
  if (!world) {
    OnConsoleMessage(session, "`4You must be in a world to use this command.``");
    return true;
  }

  const changed = applyDirtFarm(world);
  // Same reload trick as /resetworld: every peer gets the rebuilt world.
  const peers = [...world.peers];
  for (const peer of peers) {
    const spawn = ctx.findMainDoorPixel(world);
    ctx.moveToWorld(peer, world, spawn.x, spawn.y);
  }
  ctx.dirty = true;
  ctx.savePersistentState();
  notifyRenderWorldDirty(world.name);

  const rows = dirtFarmLayout(world.width, dirtFarmLastRow(world)).rows.length;
  const mark = String.fromCharCode(96);
  OnConsoleMessage(
    session,
    ">> Built a dirt farm in " + mark + "$" + world.name + mark + "o: " + rows + " rows of dirt, " + changed + " tiles changed."
  );
  return true;
}
