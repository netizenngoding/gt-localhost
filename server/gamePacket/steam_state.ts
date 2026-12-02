import type { WorldInstance } from "../database/world";
import { TILE_FLAG_OPEN } from "../proton/packet";

// Runtime state for the steam machinery. Kept outside WorldInstance so it is never
// serialized: vent heat and engine heat only live for the session. The raised spikes and
// the lit lamp use the 0x40 tile bit, because that is the bit the client renders.
const hotVents = new WeakMap<WorldInstance, Map<number, number>>();
const engineHeat = new WeakMap<WorldInstance, Map<number, number>>();

function mapFor(store: WeakMap<WorldInstance, Map<number, number>>, world: WorldInstance): Map<number, number> {
  let map = store.get(world);
  if (!map) {
    map = new Map();
    store.set(world, map);
  }
  return map;
}

/** Steam Spikes (3772) only: 0x40 = spikes up. Every other steam block reuses 0x40 for its
 *  own state (the stomper press, the door), so the item id has to be checked here. Without
 *  it the hazard pass read a pressed Steam Door as raised spikes and respawned the avatar
 *  that walked through it (log: "[respawn] magnolia2 @STARTSS px=1218,738 spike=true"). */
const STEAM_SPIKES_ID = 3772;
export function isSpikeRaised(world: WorldInstance, x: number, y: number): boolean {
  const tile = world.tiles[y * world.width + x];
  return !!tile && tile.fg === STEAM_SPIKES_ID && (tile.flags & TILE_FLAG_OPEN) !== 0;
}

export function toggleSpikeRaised(world: WorldInstance, x: number, y: number): boolean {
  const tile = world.tiles[y * world.width + x];
  if (!tile) return false;
  tile.flags ^= TILE_FLAG_OPEN;
  return (tile.flags & TILE_FLAG_OPEN) !== 0;
}

export function setSpikeRaised(world: WorldInstance, x: number, y: number, raised: boolean): boolean {
  const tile = world.tiles[y * world.width + x];
  if (!tile) return false;
  if (raised) tile.flags |= TILE_FLAG_OPEN;
  else tile.flags &= ~TILE_FLAG_OPEN;
  return (tile.flags & TILE_FLAG_OPEN) !== 0;
}

/** Steam Vent (3284): "Do not touch this for 3 seconds after steam has been through." */
export function markVentHot(world: WorldInstance, x: number, y: number, until: number): void {
  mapFor(hotVents, world).set(y * world.width + x, until);
}

export function isVentHot(world: WorldInstance, x: number, y: number, now = Date.now()): boolean {
  const map = hotVents.get(world);
  if (!map) return false;
  const index = y * world.width + x;
  const until = map.get(index);
  if (until === undefined) return false;
  if (until <= now) {
    map.delete(index);
    return false;
  }
  return true;
}

/** Steam Engine (3558): nuclear fuel heats it above 500 degrees, then it pumps steam. */
export function addEngineHeat(world: WorldInstance, x: number, y: number, degrees: number): number {
  const map = mapFor(engineHeat, world);
  const index = y * world.width + x;
  const next = (map.get(index) ?? 0) + degrees;
  map.set(index, next);
  return next;
}

export function engineHeatOf(world: WorldInstance, x: number, y: number): number {
  return engineHeat.get(world)?.get(y * world.width + x) ?? 0;
}