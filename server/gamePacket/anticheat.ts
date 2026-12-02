import type { ServerContext } from "../database/context";
import type { WorldInstance } from "../database/world";
import type { WorldTile } from "../proton/packet";
import { TILE_FLAG_OPEN, TILE_FLAG_PUBLIC } from "../proton/packet";

// Gates that the client opens with a switch: solid until TILE_FLAG_OPEN is set.
const GATE_IDS = new Set([598, 4352, 4710, 4744, 6104, 10060]);

/** Owner, lock owner or lock admin of the tile? */
function hasTileAccess(world: WorldInstance, tile: WorldTile, uid: number): boolean {
  if (!uid) return false;
  if (world.ownerUserId === uid) return true;
  const parentIndex = tile.parentIndex;
  if (parentIndex >= 0 && parentIndex < world.tiles.length) {
    const parent = world.tiles[parentIndex];
    const extra = parent?.extra;
    if (extra?.kind === "lock" && (extra.ownerUserId === uid || (extra.adminIds ?? []).includes(uid))) {
      return true;
    }
  }
  return false;
}

/** True when the player centre point (x+10, y+15) sits inside a foreground block
 *  the client cannot legitimately walk through. uid is used for private doors. */
export function solidAtPoint(
  ctx: ServerContext,
  world: WorldInstance,
  px: number,
  py: number,
  uid = 0
): boolean {
  const tx = Math.floor((px + 10) / 32);
  const ty = Math.floor((py + 15) / 32);
  if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return false;
  const tile = world.tiles[ty * world.width + tx];
  if (!tile?.fg) return false;
  const def = ctx.itemsDb.get(tile.fg);
  if (!def) return true;
 // Doors: the main door (6) is the world exit and always walkable.
 // Doors (screen doors, portals, the white door) are walk-through: access control
 // only decides whether using one travels or answers "The door is locked.", never
 // whether the block collides. Treating a private door as solid made walking into
 // it look like a noclip and rewound the player with the anticheat.
 if (def.isDoor || tile.fg === 6) return false;
  // Gates (and switchable blocks) are solid until their open flag is set.
  if (GATE_IDS.has(tile.fg) || def.actionType === 9) return (tile.flags & TILE_FLAG_OPEN) === 0;
  // Platforms are one-way, liquids/pass-through blocks have no collision.
  if (def.actionType === 14 || def.collisionType === 0) return false;
  // Everything else with a foreground sprite blocks: no noclip.
  return true;
}

export function pathHitsSolid(
  ctx: ServerContext,
  world: WorldInstance,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  uid = 0
): boolean {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / 8));
  let sawFree = false;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const blocked = solidAtPoint(ctx, world, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, uid);
    if (!blocked) sawFree = true;
    else if (sawFree) return true;
  }
  return false;
}

export function wrenchPathBlocked(
  world: WorldInstance,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): boolean {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    if ((x === x0 && y === y0) || (x === x1 && y === y1)) continue;
    if (world.tiles[y * world.width + x]?.fg) return true;
  }
  return false;
}
