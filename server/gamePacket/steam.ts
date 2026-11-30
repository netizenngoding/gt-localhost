import fs from "node:fs";
import path from "node:path";
import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import { canModifyWorldTile, spawnOrMergeWorldDrop, type WorldInstance } from "../database/world";
import {
  buildTankPacket,
  makeParticleEffectPacket,
  PACKET_ITEM_CHANGE_OBJECT,
  makeTileUpdatePacket,
  TILE_FLAG_FLIPPED,
  TILE_FLAG_OPEN,
  type WorldTile,
} from "../proton/packet";
import { OnConsoleMessage, OnDialogRequest, OnTalkBubble } from "../onVariant";
import { broadcastPositionedSfx } from "../onVariant/OnPlayPositioned";
import { broadcastSetPos } from "../onVariant/OnSetPos";
import { stripGtColors } from "../tools/string";
import { notifyRenderWorldDirty } from "../world/render_events";
import { applyHazardHit } from "../action/hazards";
import { addEngineHeat, engineHeatOf, isSpikeRaised, markVentHot, toggleSpikeRaised } from "./steam_state";

// Item ids taken straight from the items database (actionType 69/70/71/79/82) and from
// the about-text of every Steam Pack block.
export const STEAM_GEAR = 3258;
export const STEAM_TUBES = 3260;
export const STEAM_PISTON = 3262;
export const STEAM_LIFTER_PISTON = 3264;
export const STEAM_BELLOWS = 3266;
export const STEAM_RISER_BELLOWS = 3268;
export const STEAM_STOMPER = 3270;
export const STEAM_VALVE = 3280;
export const STEAM_ORGAN = 3282;
export const STEAM_VENT = 3284;
export const STEAM_DOOR = 3286;
export const STEAM_COLLECTOR = 3412;
export const STEAM_SCRAMBLER = 3414;
export const STEAM_REVOLVER = 3496;
export const STEAM_LAUNCHER = 3498;
export const STEAM_ENGINE = 3558;
export const STEAM_PIPE = 3592;
export const STEAM_FUNNEL_A = 3752;
export const STEAM_FUNNEL_B = 3754;
export const STEAM_FUNNEL_C = 3756;
export const STEAM_CROSSOVER = 3766;
export const STEAM_CRANK = 3768;
export const STEAM_LAMP = 3770;
export const STEAM_SPIKES = 3772;
export const SPIRIT_STORAGE_UNIT = 3724;
export const DESTROYED_SPIRIT_UNIT = 3726;
export const GHOST_IN_A_JAR = 3722;
export const NUCLEAR_FUEL = 3196;

// Every block whose about-text says "links up to other Steam blocks and can conduct steam
// power" is actionType 69 in the items database, plus the Steam Organ (71), which conducts
// as well. The explicit set keeps the behaviour when a caller only has a thin item shim.
const CONDUCTOR_IDS = new Set<number>([
  STEAM_GEAR, STEAM_TUBES, STEAM_PISTON, STEAM_LIFTER_PISTON, STEAM_BELLOWS,
  STEAM_RISER_BELLOWS, STEAM_VALVE, STEAM_ORGAN, STEAM_COLLECTOR, STEAM_SCRAMBLER,
  STEAM_PIPE, STEAM_FUNNEL_A, STEAM_FUNNEL_B, STEAM_FUNNEL_C, STEAM_CROSSOVER, STEAM_CRANK,
]);
const CONDUCTOR_ACTION = 69;

// Blocks that react when the steam reaches them.
const SINK_IDS = new Set<number>([STEAM_DOOR, SPIRIT_STORAGE_UNIT, STEAM_SPIKES, STEAM_VENT, STEAM_LAMP, STEAM_LAUNCHER]);
// "It can only be powered from below." - Steam Spikes and the Steam Lamp.
const BELOW_POWERED = new Set<number>([STEAM_SPIKES, STEAM_LAMP]);

// AstroVerse server_pool.h:1361 echoes a type 32 packet for the activated tile so every
// peer replays the steam burst. Byte 3 of the tank header (count2 here) carries the scenario.
// netID stays 0 exactly like the reference (`data_.netID` is zero-initialised) - a -1 netID
// made the client drop the burst, which is why the Steam Stomper never animated.
const PACKET_STEAM_PUNCH = 32;

// How long the steam front needs for one tile. Growtopia does not document it, but a tile
// per ~70 ms makes a long tube run visibly fill up while a short stub still feels instant.
const DEFAULT_TILE_TRAVEL_MS = 70;
let tileTravelMs = DEFAULT_TILE_TRAVEL_MS;
const MAX_STEAM_STEPS = 256;
/** Overlapping steam-puff sprites that may be spawned by a single wave (client draw budget). */
const MAX_BURSTS_PER_WAVE = 48;

// AstroVerse has no explicit cooldown on the steam door, but the client sends the activate
// request on every touch, so a rate limit is required or the door flickers and gets stuck
// mid-animation. Same idea for the trigger itself.
const TRIGGER_COOLDOWN_MS = 900;
const DOOR_COOLDOWN_MS = 500;
const VENT_COOLDOWN_MS = 1000;
// The client asks the server to activate a block again on every frame it stands on it, and
// every activation makes the whole steam burst animation replay. The Spirit Storage Unit had
// no limit, so a single touch stacked dozens of burst grids plus explosion sprites on top of
// each other and the 1.50 client froze while drawing them. Every sink now has a rate limit.
const UNIT_COOLDOWN_MS = 800;
// Rate limit for the burst animation, kept per tile instead of per world: a long pipe run
// needs one burst on every tile it crosses, while the same tile must not replay the sprite
// dozens of times per second (that is what froze the client).
const BURST_TILE_COOLDOWN_MS = 120;
/** How long the stomper stays pressed, and the minimum gap before it can be pressed again. */
const STOMPER_PRESS_MS = 200;
const STOMPER_RECOVER_MS = 350;
const LAMP_BURN_MS = 10000;
const LAUNCHER_CHARGE_MS = 10000;

const SPIRIT_EXPLOSION_TABLE = [
  13020, 12464, 3734, 3732, 3748, 3712, 3706, 3708, 3718, 11136, 3728, 10056,
  3730, 3788, 3750, 3738, 6060, 3738, 6840, 3736, 7784, 9596, 9598, 12288,
];

/** Spirit Storage Unit charge, kept per world + tile (AstroVerse WorldBlock.c_). */
const spiritCharge = new WeakMap<WorldInstance, Map<number, number>>();
const triggerCooldown = new WeakMap<PlayerSession, number>();
const doorCooldown = new WeakMap<WorldInstance, Map<number, number>>();
const ventCooldown = new WeakMap<WorldInstance, Map<number, number>>();
const unitCooldown = new WeakMap<WorldInstance, Map<number, number>>();
const burstCooldown = new WeakMap<WorldInstance, Map<number, number>>();
const launcherCharge = new WeakMap<WorldInstance, Map<number, number>>();
const lampTimers = new WeakMap<WorldInstance, Map<number, ReturnType<typeof setTimeout>>>();
/** Bumped on every wave so a re-trigger cancels the wave that is still travelling. */
const waveGeneration = new WeakMap<WorldInstance, number>();
/** Wall clock of the last scheduled wave timer, used by tests to wait for a wave. */
const waveBusyUntil = new WeakMap<WorldInstance, number>();

export interface SteamItemLookup {
  get(id: number): { actionType: number } | undefined;
}

/** Tests (and future tuning) can flatten the travelling wave to run instantly. */
export function configureSteamTiming(opts: { tileTravelMs?: number }): void {
  if (opts.tileTravelMs !== undefined) tileTravelMs = Math.max(0, Math.floor(opts.tileTravelMs));
}

export function steamTravelMsPerTile(): number {
  return tileTravelMs;
}

/** True while a wave is still travelling through this world. */
export function steamWavePending(world: WorldInstance, now = Date.now()): boolean {
  return (waveBusyUntil.get(world) ?? 0) > now;
}

function chargeOf(world: WorldInstance, index: number): number {
  return spiritCharge.get(world)?.get(index) ?? 0;
}

function setCharge(world: WorldInstance, index: number, value: number): void {
  let map = spiritCharge.get(world);
  if (!map) {
    map = new Map();
    spiritCharge.set(world, map);
  }
  map.set(index, value);
}

function rateOk(store: WeakMap<WorldInstance, Map<number, number>>, world: WorldInstance, index: number, ms: number, now: number): boolean {
  let map = store.get(world);
  if (!map) {
    map = new Map();
    store.set(world, map);
  }
  const last = map.get(index) ?? 0;
  if (now - last < ms) return false;
  map.set(index, now);
  return true;
}

function tileAt(world: WorldInstance, x: number, y: number): WorldTile | undefined {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return undefined;
  return world.tiles[y * world.width + x];
}

export function isSteamConductor(tile: WorldTile | undefined, db?: SteamItemLookup): boolean {
  if (!tile || !tile.fg) return false;
  if (CONDUCTOR_IDS.has(tile.fg)) return true;
  return db?.get(tile.fg)?.actionType === CONDUCTOR_ACTION;
}

function isSteamSink(tile: WorldTile | undefined): boolean {
  return !!tile && SINK_IDS.has(tile.fg);
}

function isBelowPowered(tile: WorldTile | undefined): boolean {
  return !!tile && BELOW_POWERED.has(tile.fg);
}

function sendToWorld(world: WorldInstance, packet: Buffer): void {
  for (const p of world.peers) p.peer.sendPacket(0, packet, true);
}

function sendTile(world: WorldInstance, x: number, y: number): void {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  sendToWorld(world, makeTileUpdatePacket(x, y, tile, Date.now()));
}

export interface SteamStep {
  x: number;
  y: number;
  tile: WorldTile;
  /** Tiles between the trigger and this block. */
  dist: number;
  /** Direction the steam was travelling when it entered this tile. */
  dirX: number;
  dirY: number;
}

export interface SteamTrace {
  steps: SteamStep[];
  /** The sink the wave fires: the closest one it can reach, or null. */
  sink: SteamStep | null;
  /** Every sink in reach, closest first. */
  sinks: SteamStep[];
}

/**
 * AstroVerse WorldInfo.h:21929 track_steam(): breadth-first walk through Steam Tubes only,
 * returning the first Steam Door (3286) or Spirit Storage Unit (3724) it can reach.
 */
export function trackSteam(world: WorldInstance, startX: number, startY: number): { x: number; y: number } | null {
  const queue: number[] = [startY * world.width + startX];
  const scanned = new Set<number>(queue);
  for (let i = 0; i < queue.length; i++) {
    const index = queue[i];
    const x = index % world.width;
    const y = Math.floor(index / world.width);
    const here = world.tiles[index];
    if (here && (here.fg === SPIRIT_STORAGE_UNIT || here.fg === STEAM_DOOR)) return { x, y };
    const neighbours: Array<[number, number]> = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const [nx, ny] of neighbours) {
      const tile = tileAt(world, nx, ny);
      if (tile && (tile.fg === SPIRIT_STORAGE_UNIT || tile.fg === STEAM_DOOR)) return { x: nx, y: ny };
    }
    for (const [nx, ny] of neighbours) {
      const tile = tileAt(world, nx, ny);
      if (!tile || tile.fg !== STEAM_TUBES) continue;
      const next = ny * world.width + nx;
      if (scanned.has(next)) continue;
      scanned.add(next);
      queue.push(next);
    }
  }
  return null;
}


/**
 * AstroVerse WorldInfo.h:21929 track_steam() floods every Steam Tube that hangs off the
 * trigger, breadth first, and the real game does exactly that: a trigger powers the whole
 * connected network, whichever way the pipes turn. What real Growtopia does NOT do is open
 * the sink instantly - the steam visibly travels down the run. So the flood is kept (that is
 * what makes a long run reach its door at all) and every block keeps the distance at which
 * the wave reaches it, which `runSteamWave` turns into one burst per tile.
 */
const NEIGHBOURS: Array<[number, number]> = [[0, 1], [1, 0], [-1, 0], [0, -1]];

export function traceSteam(world: WorldInstance, startX: number, startY: number, db?: SteamItemLookup): SteamTrace {
  const steps: SteamStep[] = [];
  const sinks: SteamStep[] = [];
  const start = tileAt(world, startX, startY);
  if (!start) return { steps, sink: null, sinks };
  const scanned = new Set<number>([startY * world.width + startX]);
  const queue: SteamStep[] = [{ x: startX, y: startY, tile: start, dist: 0, dirX: 0, dirY: 0 }];
  for (let head = 0; head < queue.length && steps.length < MAX_STEAM_STEPS; head++) {
    const from = queue[head];
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = from.x + dx;
      const ny = from.y + dy;
      if (nx < 0 || ny < 0 || nx >= world.width || ny >= world.height) continue;
      const index = ny * world.width + nx;
      if (scanned.has(index)) continue;
      const tile = tileAt(world, nx, ny);
      if (!tile || !tile.fg) continue;
      const sink = isSteamSink(tile);
      // "It can only be powered from below" - the steam has to come up into the block.
      if (sink && isBelowPowered(tile) && dy !== -1) continue;
      if (!sink && !isSteamConductor(tile, db)) continue;
      scanned.add(index);
      const step: SteamStep = { x: nx, y: ny, tile, dist: from.dist + 1, dirX: dx, dirY: dy };
      steps.push(step);
      if (sink) {
        sinks.push(step);
        // A sink absorbs the steam: the wave does not continue through it.
        continue;
      }
      queue.push(step);
    }
  }
  sinks.sort((a, b) => a.dist - b.dist);
  return { steps, sink: sinks[0] ?? null, sinks };
}

/**
 * Build the whole reachable network as a node list with distances. Kept for callers that only
 * need to know what a trigger can reach (the wrench info, tests, the engine).
 */
export interface SteamNetwork {
  sinks: Array<{ x: number; y: number; tile: WorldTile }>;
  conductors: Array<{ x: number; y: number; tile: WorldTile }>;
}

export function collectSteamNetwork(world: WorldInstance, startX: number, startY: number, db?: SteamItemLookup): SteamNetwork {
  const trace = traceSteam(world, startX, startY, db);
  const conductors: SteamNetwork["conductors"] = [];
  const sinks: SteamNetwork["sinks"] = [];
  const sinkIds = new Set(trace.sinks.map((step) => step.y * world.width + step.x));
  for (const step of trace.steps) {
    if (sinkIds.has(step.y * world.width + step.x)) sinks.push({ x: step.x, y: step.y, tile: step.tile });
    else conductors.push({ x: step.x, y: step.y, tile: step.tile });
  }
  return { sinks, conductors };
}

/**
 * One steam burst on one tile: netID 0, punchX/punchY of the tile (AstroVerse server_pool.h:1361).
 * `force` skips the per-tile rate limit for the sink's own scenario burst: the wave already
 * burst that tile a few milliseconds earlier, and dropping the scenario 22 burst is exactly
 * the Spirit Storage Unit explosion animation (server_pool.h:1343-1353).
 */
function steamBurst(world: WorldInstance, x: number, y: number, scenario = 0, force = false): void {
  const index = y * world.width + x;
  if (!force && !rateOk(burstCooldown, world, index, BURST_TILE_COOLDOWN_MS, Date.now())) return;
  sendToWorld(world, buildTankPacket({ type: PACKET_STEAM_PUNCH, netId: 0, count2: scenario, punchX: x, punchY: y }));
}

/**
 * AstroVerse server_pool.h:1220 keeps the Steam Door's open state on 0x00400000 (its own bit,
 * not the generic door bit). The tile serializer maps it onto the bit the client can actually
 * see - see serializeSingleTile's 3286 branch - so this value is safe to store and persist.
 */
const TILE_FLAG_STEAM_OPEN = 0x00400000;

function applyDoorToggle(ctx: ServerContext, session: PlayerSession, world: WorldInstance, target: WorldTile, x: number, y: number): void {
  if ((target.flags & TILE_FLAG_STEAM_OPEN) !== 0) target.flags &= ~TILE_FLAG_STEAM_OPEN;
  else target.flags |= TILE_FLAG_STEAM_OPEN;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, x, y);
  // AstroVerse server_pool.h:1229 plays the steam hiss at the player for every toggle (100 ms,
  // audio/hiss3.wav) - this is the sound the door was missing.
  broadcastPositionedSfx(world, session.netId, "audio/hiss3.wav", 100);
  steamBurst(world, x, y, 0);
  const resend = (): void => {
    const live = tileAt(world, x, y);
    if (!live || live.fg !== STEAM_DOOR) return;
    sendTile(world, x, y);
  };
  for (const delay of [250, 800]) {
    const timer = setTimeout(resend, delay);
    if (typeof timer.unref === "function") timer.unref();
  }
}

/**
 * AstroVerse server_pool.h:1219-1234: flip TILEFLAG_OPEN and resend the tile to everyone
 * with characterState 0x8 (the audio/hiss3.wav cue there is deliberately not played).
 * The tile is re-sent twice more because
 * the client drops a single update that lands while the door is still animating, which is
 * what made the door stick on the way back.
 *
 * A steam door is a plain toggle in AstroVerse (server_pool.h:1219-1234); nothing shuts it on
 * a timer. Our old "deferred shut" closed the door on the avatar standing in it, and the
 * client answers a closed (solid) tile under the player by teleporting them to the white
 * door - the "walk through a steam door and respawn" report.
 */
function toggleSteamDoor(ctx: ServerContext, session: PlayerSession, world: WorldInstance, target: WorldTile, x: number, y: number): void {
  const index = y * world.width + x;
  const now = Date.now();
  if (!rateOk(doorCooldown, world, index, DOOR_COOLDOWN_MS, now)) return;
  applyDoorToggle(ctx, session, world, target, x, y);
  console.log(`[steam] door ${world.name} ${x},${y} ${(target.flags & TILE_FLAG_STEAM_OPEN) !== 0 ? "open" : "closed"}`);
}

function pickSpiritPrize(charge: number, exploChance: number): number {
  const value = charge * 5;
  if (value <= 115) return 3734;
  if (value <= 130) return 3732;
  if (value <= 140) return 3748;
  if (value <= 150) return 12464;
  if (value <= 170) return [3712, 3706, 3708, 3718, 11136][Math.floor(Math.random() * 5)];
  if (value <= 190) return 3728;
  if (value <= 205) return 10056;
  if (value <= 220) return 3730;
  if (value === 225) return 3788;
  if (value <= 240) return 3750;
  if (value === 245) return 3738;
  if (value <= 255) return 6060;
  if (value <= 265 || exploChance * 5 >= 265) {
    if (exploChance * 5 >= 265) return SPIRIT_EXPLOSION_TABLE[Math.floor(Math.random() * SPIRIT_EXPLOSION_TABLE.length)];
    return 3738;
  }
  const drops = [6840];
  if (value >= 270) drops.push(3736);
  if (value >= 295) drops.push(7784);
  if (value >= 369) drops.push(9598);
  if (value >= 500) drops.push(9596);
  if (value >= 850) drops.push(12288);
  return drops[Math.floor(Math.random() * drops.length)];
}

/**
 * AstroVerse server_pool.h:1236-1359: feed Ghost-In-A-Jar (3722) drops into the unit that
 * the steam reached. Every jar adds its stack size to the charge; from 21 jars on, each
 * jar rolls (charge*5-100)*0.5% for an explosion that destroys the unit and drops a prize.
 * The explosion plays the client effect from server_pool.h:1304-1317: effect 97 with the
 * unit sprite (3724) plus audio/bigboom.wav.
 */
function feedSpiritUnit(ctx: ServerContext, session: PlayerSession, world: WorldInstance, target: WorldTile, x: number, y: number): void {
  const index = y * world.width + x;
  if (!rateOk(unitCooldown, world, index, UNIT_COOLDOWN_MS, Date.now())) return;
  let scenario = 20;
  const drop = world.objects.find(
    (obj) => obj.itemId === GHOST_IN_A_JAR && Math.floor(obj.x / 32) === x && Math.floor(obj.y / 32) === y
  );

  if (drop) {
    const exploChance = drop.count;
    world.objects = world.objects.filter((obj) => obj.uid !== drop.uid);
    // server_pool.h:1243-1253: the jar leaves with PlayerMoving{packetType=14, netID=-2},
    // item=-1 at +8 and the drop uid in plantingTree (+20). A netId 0 modify left the jar
    // lying on the client while the server had already eaten it.
    sendToWorld(world, buildTankPacket({
      type: PACKET_ITEM_CHANGE_OBJECT,
      netId: -2,
      targetNetId: -1,
      value: drop.uid,
    }));
    ctx.dirty = true;
    const charge = chargeOf(world, index) + exploChance;
    setCharge(world, index, charge);
    if (charge * 5 >= 105) {
      const explosionChance = (charge * 5 - 100) * 0.5;
      if (explosionChance > Math.random() * 100) {
        target.fg = DESTROYED_SPIRIT_UNIT;
        const prize = pickSpiritPrize(charge, exploChance);
        const prizeName = stripGtColors(ctx.itemsDb.get(prize)?.name || "prize");
        // server_pool.h:1299-1300 scatters the prize inside the tile (rand()%17).
        spawnOrMergeWorldDrop(world, prize, 1, x * 32 + (Math.floor(Math.random() * 17)), y * 32 + (Math.floor(Math.random() * 17)));
        const line = "`#[A `9Spirit Storage Unit`` exploded, bringing forth an `9" + prizeName + "`` from The Other Side!]``";
        OnConsoleMessage(session, line);
        for (const p of world.peers) {
          if (p === session) continue;
          OnConsoleMessage(p, line);
        }
        broadcastPositionedSfx(world, -1, "audio/bigboom.wav", 0);
        sendToWorld(world, makeParticleEffectPacket(97, x * 32 + 16, y * 32 + 16, SPIRIT_STORAGE_UNIT, 0));
        // server_pool.h:1308-1317 sends a second effect (YSpeed 108) right after the 97 one.
        sendToWorld(world, makeParticleEffectPacket(108, x * 32 + 16, y * 32 + 16, 0, 0));
        scenario = 22;
      }
      setCharge(world, index, 0);
      notifyRenderWorldDirty(world.name);
      sendTile(world, x, y);
    }
  }

  steamBurst(world, x, y, scenario, scenario !== 0);
}

/** Steam Spikes (3772): raised spikes live on the 0x40 tile bit the client renders. */
function toggleSpikes(ctx: ServerContext, world: WorldInstance, x: number, y: number): void {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  const raised = toggleSpikeRaised(world, x, y);
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, x, y);
  // The client plays hiss3 when the spikes come up and hiss4 when they go back down.
  broadcastPositionedSfx(world, -1, raised ? "audio/hiss3.wav" : "audio/hiss4.wav", 0);
  steamBurst(world, x, y, 0);
  if (!raised) return;
  for (const p of world.peers) {
    const px = Math.floor((p.x + 10) / 32);
    // Torso and feet, the same contact test the hazard probe uses.
    const rows = [Math.floor((p.y + 15) / 32), Math.floor((p.y + 33) / 32)];
    if (px === x && rows.includes(y)) applyHazardHit(ctx, p, "spike");
  }
}

/** Steam Vent (3284): vents the steam out with intense heat for the next 3 seconds. */
function ventSteam(world: WorldInstance, x: number, y: number): void {
  const index = y * world.width + x;
  if (!rateOk(ventCooldown, world, index, VENT_COOLDOWN_MS, Date.now())) return;
  const until = Date.now() + 3000;
  for (const [nx, ny] of [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as Array<[number, number]>) {
    if (!tileAt(world, nx, ny)) continue;
    markVentHot(world, nx, ny, until);
  }
  sendTile(world, x, y);
  broadcastPositionedSfx(world, -1, "audio/hiss3.wav", 0);
  steamBurst(world, x, y, 0);
}

/** Steam Lamp (3770): "burns for 10 seconds each time it gets charged". */
function chargeLamp(ctx: ServerContext, world: WorldInstance, x: number, y: number): void {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  tile.flags |= TILE_FLAG_OPEN;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, x, y);
  broadcastPositionedSfx(world, -1, "audio/switch.wav", 0);
  steamBurst(world, x, y, 0);
  let timers = lampTimers.get(world);
  if (!timers) {
    timers = new Map();
    lampTimers.set(world, timers);
  }
  const index = y * world.width + x;
  const previous = timers.get(index);
  if (previous) clearTimeout(previous);
  const timer = setTimeout(() => {
    const live = tileAt(world, x, y);
    timers?.delete(index);
    if (!live || live.fg !== STEAM_LAMP) return;
    live.flags &= ~TILE_FLAG_OPEN;
    ctx.dirty = true;
    notifyRenderWorldDirty(world.name);
    sendTile(world, x, y);
  }, LAMP_BURN_MS);
  if (typeof timer.unref === "function") timer.unref();
  timers.set(index, timer);
}

/** Steam Launcher (3498): charged by steam, then bounces whoever stomps on it. */
function chargeLauncher(ctx: ServerContext, world: WorldInstance, x: number, y: number): void {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  let map = launcherCharge.get(world);
  if (!map) {
    map = new Map();
    launcherCharge.set(world, map);
  }
  map.set(y * world.width + x, Date.now() + LAUNCHER_CHARGE_MS);
  tile.flags |= TILE_FLAG_OPEN;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, x, y);
  broadcastPositionedSfx(world, -1, "audio/hiss3.wav", 0);
  steamBurst(world, x, y, 0);
}

function launcherIsCharged(world: WorldInstance, x: number, y: number, now = Date.now()): boolean {
  const until = launcherCharge.get(world)?.get(y * world.width + x) ?? 0;
  return until > now;
}

function bounceFromLauncher(world: WorldInstance, session: PlayerSession, x: number, y: number): void {
  // A trampoline hop: three tiles up, then the client physics brings the player back down.
  session.y = Math.max(0, y * 32 - 3 * 32);
  session.x = x * 32;
  broadcastSetPos(world, session.netId, session.x, session.y);
  broadcastPositionedSfx(world, session.netId, "audio/jump.wav", 0);
  steamBurst(world, x, y, 0);
}

// ============================================================================
// Steam Organ (3282): "When steam passes through this block, it plays a
// beautiful music! Use your wrench to adjust what note comes out."
//
// The web client ships audio/notes/<instrument>_<0..25>.wav (see upstream.wasm:
// audio/notes/piano_, audio/notes/bass_, audio/notes/drum_, ...). The note is
// stored on the tile so it survives a restart, exactly like a sign or a lock.
// ============================================================================

export interface SteamOrganSetting {
  instrument: string;
  note: number;
}

export const STEAM_ORGAN_INSTRUMENTS: Array<{ id: string; label: string; maxNote: number }> = [
  { id: "silent", label: "Silent", maxNote: 0 },
  { id: "piano", label: "Piano", maxNote: 25 },
  { id: "bass", label: "Bass", maxNote: 25 },
  { id: "drum", label: "Drum", maxNote: 6 },
  { id: "sax", label: "Sax", maxNote: 25 },
  { id: "flute", label: "Flute", maxNote: 25 },
  { id: "lyre", label: "Lyre", maxNote: 25 },
  { id: "violin", label: "Violin", maxNote: 25 },
  { id: "electric_guitar", label: "Electric Guitar", maxNote: 25 },
  { id: "spanish_guitar", label: "Spanish Guitar", maxNote: 25 },
  { id: "mexican_trumpet", label: "Mexican Trumpet", maxNote: 25 },
];

/** Note 0 to 25, the range covered by the client's audio/notes files. */
export const STEAM_ORGAN_NOTE_LABELS: string[] = [
  "Low Cb", "Low C", "Low C# / Db", "Low D", "Low D# / Eb", "Low E", "Low F", "Low F# / Gb",
  "Low G", "Low G# / Ab", "Low A", "Low A# / Bb", "Low B", "Mid C", "Mid C# / Db", "Mid D",
  "Mid D# / Eb", "Mid E", "Mid F", "Mid F# / Gb", "Mid G", "Mid G# / Ab", "Mid A", "Mid A# / Bb",
  "Hi C", "Hi C# / Db",
];

const DEFAULT_ORGAN_SETTING: SteamOrganSetting = { instrument: "piano", note: 13 };

export function organSettingOf(tile: WorldTile): SteamOrganSetting {
  const extra = tile.extra as { kind?: string; instrument?: string; note?: number } | undefined;
  if (!extra || extra.kind !== "steamOrgan") return { ...DEFAULT_ORGAN_SETTING };
  const instrument = STEAM_ORGAN_INSTRUMENTS.some((i) => i.id === extra.instrument)
    ? String(extra.instrument)
    : DEFAULT_ORGAN_SETTING.instrument;
  const maxNote = STEAM_ORGAN_INSTRUMENTS.find((i) => i.id === instrument)?.maxNote ?? 25;
  const note = Number.isFinite(extra.note) ? Math.max(0, Math.min(maxNote, Math.floor(Number(extra.note)))) : 0;
  return { instrument, note };
}

export function setOrganSetting(tile: WorldTile, setting: SteamOrganSetting): void {
  const maxNote = STEAM_ORGAN_INSTRUMENTS.find((i) => i.id === setting.instrument)?.maxNote ?? 25;
  tile.extra = {
    kind: "steamOrgan",
    instrument: setting.instrument,
    note: Math.max(0, Math.min(maxNote, Math.floor(setting.note))),
  };
}

const noteFileCache = new Map<string, boolean>();

/** Resolve an asset path such as audio/notes/piano_3.wav against data/cache. */
function assetExists(rootDir: string, rel: string): boolean {
  const cached = noteFileCache.get(rel);
  if (cached !== undefined) return cached;
  let exists = false;
  try {
    exists = fs.existsSync(path.join(rootDir, "data", "cache", rel));
  } catch {
    exists = false;
  }
  noteFileCache.set(rel, exists);
  return exists;
}

/**
 * The exact file the client plays for this instrument + note. Falls back to the piano
 * sample when an instrument has fewer notes (the drum pack stops at 6) and to the stock
 * piano sting when no note pack is installed at all.
 */
export function organSoundFile(ctx: Pick<ServerContext, "rootDir">, setting: SteamOrganSetting): string | null {
  if (setting.instrument === "silent") return null;
  const maxNote = STEAM_ORGAN_INSTRUMENTS.find((i) => i.id === setting.instrument)?.maxNote ?? 25;
  const note = Math.max(0, Math.min(maxNote, Math.floor(setting.note)));
  const direct = `audio/notes/${setting.instrument}_${note}.wav`;
  if (assetExists(ctx.rootDir, direct)) return direct;
  const piano = `audio/notes/piano_${Math.min(25, note)}.wav`;
  if (assetExists(ctx.rootDir, piano)) return piano;
  return "audio/piano_nice.wav";
}

function playOrganNote(ctx: ServerContext, world: WorldInstance, tile: WorldTile, x: number, y: number): void {
  const file = organSoundFile(ctx, organSettingOf(tile));
  if (file) broadcastPositionedSfx(world, -1, file, 0);
  steamBurst(world, x, y, 0);
}

/** Wrench dialog: the instrument and the note of a Steam Organ. */
export function openSteamOrganDialog(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  tile: WorldTile,
  tx: number,
  ty: number
): void {
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
    OnTalkBubble(session, session.netId, "You must be in a world you have access to!", 0, true);
    return;
  }
  const setting = organSettingOf(tile);
  const inst = STEAM_ORGAN_INSTRUMENTS.find((i) => i.id === setting.instrument) ?? STEAM_ORGAN_INSTRUMENTS[1];
  const noteLabel = STEAM_ORGAN_NOTE_LABELS[setting.note] ?? String(setting.note);
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`wSteam Organ\`\`|left|${STEAM_ORGAN}|`,
    "add_textbox|When steam passes through this block it plays a note. Use your wrench to pick the instrument and the note.|left|",
    `add_textbox|Instrument: \`2${inst.label}\`\`    Note: \`2${noteLabel}\`\`|left|`,
    "add_spacer|small|",
    "add_button|organ_instrument|Change instrument|",
    "add_button|organ_note|Change note|",
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`,
    "end_dialog|steam_organ|Cancel|OK|",
  ];
  OnDialogRequest(session, lines.join("\n"));
}

function openOrganInstrumentDialog(session: PlayerSession, setting: SteamOrganSetting, tx: number, ty: number): void {
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`wSteam Organ - Instrument\`\`|left|${STEAM_ORGAN}|`,
    "add_textbox|Pick the instrument the organ plays with.|left|",
  ];
  for (const inst of STEAM_ORGAN_INSTRUMENTS) {
    const mark = inst.id === setting.instrument ? "`2> " : "`o   ";
    lines.push(`add_button|inst_${inst.id}|${mark}${inst.label}\`\`|`);
  }
  lines.push(`embed_data|tilex|${tx}`, `embed_data|tiley|${ty}`, "end_dialog|steam_organ_instrument|Back|", "");
  OnDialogRequest(session, lines.join("\n"));
}

function openOrganNoteDialog(session: PlayerSession, setting: SteamOrganSetting, tx: number, ty: number): void {
  const maxNote = STEAM_ORGAN_INSTRUMENTS.find((i) => i.id === setting.instrument)?.maxNote ?? 25;
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`wSteam Organ - Note\`\`|left|${STEAM_ORGAN}|`,
    "add_textbox|Pick the note the organ plays.|left|",
  ];
  for (let note = 0; note <= maxNote; note++) {
    const label = STEAM_ORGAN_NOTE_LABELS[note] ?? String(note);
    const mark = note === setting.note ? "`2> " : "`o   ";
    lines.push(`add_button|note_${note}|${mark}${label}\`\`|`);
  }
  lines.push(`embed_data|tilex|${tx}`, `embed_data|tiley|${ty}`, "end_dialog|steam_organ_note|Back|", "");
  OnDialogRequest(session, lines.join("\n"));
}

/** dialog_return for steam_organ / steam_organ_instrument / steam_organ_note. */
export function handleSteamOrganDialogReturn(
  ctx: ServerContext,
  session: PlayerSession,
  dlg: string,
  kv: Record<string, string>
): boolean {
  const name = (dlg || "").toLowerCase();
  if (!name.startsWith("steam_organ")) return false;
  const world = session.world;
  if (!world) return true;
  const rawX = kv.tilex;
  const rawY = kv.tiley;
  if (rawX === undefined || rawY === undefined) return true;
  const tx = Number(rawX);
  const ty = Number(rawY);
  if (!Number.isInteger(tx) || !Number.isInteger(ty)) return true;
  const tile = tileAt(world, tx, ty);
  if (!tile || tile.fg !== STEAM_ORGAN) return true;
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) return true;

  const setting = organSettingOf(tile);
  const btn = (kv.buttonClicked || "").trim();
  if (name === "steam_organ_instrument") {
    if (btn.startsWith("inst_")) {
      const id = btn.slice(5);
      if (STEAM_ORGAN_INSTRUMENTS.some((i) => i.id === id)) {
        setting.instrument = id;
        setOrganSetting(tile, setting);
        ctx.dirty = true;
        sendTile(world, tx, ty);
      }
    }
    openOrganInstrumentDialog(session, organSettingOf(tile), tx, ty);
    return true;
  }
  if (name === "steam_organ_note") {
    if (btn.startsWith("note_")) {
      const note = Number(btn.slice(5));
      if (Number.isFinite(note)) {
        setting.note = note;
        setOrganSetting(tile, setting);
        ctx.dirty = true;
        sendTile(world, tx, ty);
      }
    }
    openOrganNoteDialog(session, organSettingOf(tile), tx, ty);
    return true;
  }

  if (btn === "organ_instrument") {
    openOrganInstrumentDialog(session, setting, tx, ty);
    return true;
  }
  if (btn === "organ_note") {
    openOrganNoteDialog(session, setting, tx, ty);
    return true;
  }
  ctx.dirty = true;
  sendTile(world, tx, ty);
  return true;
}

type SteamSinkHandler = (tile: WorldTile, x: number, y: number) => void;

/**
 * Schedule the arriving wave: one burst per tile, TILE_TRAVEL_MS apart, so a long pipe run
 * visibly fills up and the sink only reacts when the steam actually gets there. A new
 * trigger cancels the wave that is still travelling.
 */
function runSteamWave(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  trace: SteamTrace,
  fireSink: SteamSinkHandler
): void {
  const generation = (waveGeneration.get(world) ?? 0) + 1;
  waveGeneration.set(world, generation);
  const furthest = trace.steps.reduce((max, step) => Math.max(max, step.dist), 0);
  waveBusyUntil.set(world, Date.now() + (furthest + 1) * tileTravelMs + 40);
  const alive = (): boolean => (waveGeneration.get(world) ?? 0) === generation;
  // configureSteamTiming({ tileTravelMs: 0 }) is the documented "run instantly" hook used by
  // the test suite, so a zero delay has to execute inline instead of on the next timer tick.
  const runAt = (delayMs: number, fn: () => void): void => {
    if (delayMs <= 0) {
      fn();
      return;
    }
    const timer = setTimeout(fn, delayMs);
    if (typeof timer.unref === "function") timer.unref();
  };
  // Cap the visual puffs: a long network plus a spammed trigger used to spawn hundreds of
  // overlapping burst sprites on the 1.50 client (GL emulation) until it froze. The wave and
  // the sink still fire in full, only the sprite tail is trimmed.
  let bursts = 0;
  for (const step of trace.steps) {
    runAt(step.dist * tileTravelMs, () => {
      if (!alive()) return;
      const live = tileAt(world, step.x, step.y);
      if (!live || live.fg !== step.tile.fg) return;
      if (live.fg === STEAM_ORGAN) playOrganNote(ctx, world, live, step.x, step.y);
      if (bursts >= MAX_BURSTS_PER_WAVE) return;
      bursts++;
      steamBurst(world, step.x, step.y, 0);
    });
  }
  if (!trace.sink) return;
  const sink = trace.sink;
  runAt(sink.dist * tileTravelMs, () => {
    if (!alive()) return;
    const live = tileAt(world, sink.x, sink.y);
    if (!live || live.fg !== sink.tile.fg) return;
    fireSink(live, sink.x, sink.y);
  });
  void session;
}

/**
 * Steam Stomper press. AstroVerse (server_pool.h:1214) never re-sends the stomper block, so
 * there it just sits still; the only pressed frame this client knows is the tile OPEN bit
 * (TILEFLAG_OPEN = 0x00400000, server-side 0x40 - our serializer writes the u16 at packet
 * +6, i.e. the high half of the client u32, so 0x40 lands exactly on OPEN).
 * The press is therefore a short OPEN pulse, then the block rises again.
 *
 * The release is repeated for two seconds: the client drops a tile update that lands while
 * the block is still animating (the very thing that made the Steam Door stick on the way
 * back, see toggleSteamDoor), and a single release at +200 ms was swallowed, leaving the
 * stomper flattened forever ("ga balik normal"). Every press owns a token, so a newer press
 * cancels the older release timers instead of being un-pressed by them.
 */
const stomperTokens = new WeakMap<WorldInstance, Map<number, number>>();
const stomperLastPress = new WeakMap<WorldInstance, Map<number, number>>();
/** Absolute offsets after the press at which the release is (re)sent. */
const STOMPER_RELEASE_AT_MS = [STOMPER_PRESS_MS, 500, 800, 1100, 1500, 2000];

function stomperMap(
  store: WeakMap<WorldInstance, Map<number, number>>,
  world: WorldInstance
): Map<number, number> {
  let map = store.get(world);
  if (!map) {
    map = new Map();
    store.set(world, map);
  }
  return map;
}

function releaseStomper(ctx: ServerContext, world: WorldInstance, x: number, y: number): void {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  if ((tile.flags & TILE_FLAG_OPEN) !== 0) {
    tile.flags &= ~TILE_FLAG_OPEN;
    ctx.dirty = true;
    notifyRenderWorldDirty(world.name);
  }
  sendTile(world, x, y);
  console.log(`[steam] release ${world.name} ${x},${y}`);
}

function pressStomper(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  x: number,
  y: number
): void {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  const key = y * world.width + x;
  const now = Date.now();
  const lastPress = stomperMap(stomperLastPress, world);
  if (now < (lastPress.get(key) ?? 0)) return;
  lastPress.set(key, now + STOMPER_PRESS_MS + STOMPER_RECOVER_MS);
  const tokens = stomperMap(stomperTokens, world);
  const token = (tokens.get(key) ?? 0) + 1;
  tokens.set(key, token);
  tile.flags |= TILE_FLAG_OPEN;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, x, y);
  console.log(`[steam] press ${world.name} ${x},${y}`);
  for (const delay of STOMPER_RELEASE_AT_MS) {
    const timer = setTimeout(() => {
      // A newer press owns this tile now: its own release schedule must not be cut short.
      if (tokens.get(key) !== token) return;
      releaseStomper(ctx, world, x, y);
    }, delay);
    if (typeof timer.unref === "function") timer.unref();
  }
  void session;
}

/**
 * Push steam through the network that starts at (x, y) and fire the sink it reaches: the
 * whole connected tube network carries the burst tile by tile, and the closest sink reacts
 * only when the wave gets to it (AstroVerse floods the network the same way).
 */
export function propagateSteam(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  x: number,
  y: number
): SteamTrace {
  const trace = traceSteam(world, x, y, ctx.itemsDb);
  // The activated block reacts first: the stomper presses down, then the little steam puff.
  if (tileAt(world, x, y)?.fg === STEAM_STOMPER) pressStomper(ctx, session, world, x, y);
  broadcastPositionedSfx(world, -1, "audio/lil_hiss.wav", 0);
  steamBurst(world, x, y, 0);
  runSteamWave(ctx, session, world, trace, (tile, sx, sy) => {
    if (tile.fg === STEAM_DOOR) toggleSteamDoor(ctx, session, world, tile, sx, sy);
    else if (tile.fg === SPIRIT_STORAGE_UNIT) feedSpiritUnit(ctx, session, world, tile, sx, sy);
    else if (tile.fg === STEAM_SPIKES) toggleSpikes(ctx, world, sx, sy);
    else if (tile.fg === STEAM_VENT) ventSteam(world, sx, sy);
    else if (tile.fg === STEAM_LAMP) chargeLamp(ctx, world, sx, sy);
    else if (tile.fg === STEAM_LAUNCHER) chargeLauncher(ctx, world, sx, sy);
  });
  return trace;
}

/**
 * Tile-activate entry for the steam machinery (AstroVerse server_pool.h:1213-1216, inside
 * PACKET_TILE_ACTIVATE_REQUEST). The client activates these blocks when the avatar touches
 * them - Steam Stomper: "Jump on this to shoot steam below it!", Steam Revolver: "Run
 * through this to shoot steam upward!" - so no punch is involved.
 */
export function handleSteamActivate(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  tile: WorldTile,
  tx: number,
  ty: number
): boolean {
  if (tile.fg === STEAM_LAUNCHER) {
    if (!launcherIsCharged(world, tx, ty)) return true;
    bounceFromLauncher(world, session, tx, ty);
    return true;
  }
  if (tile.fg !== STEAM_STOMPER && tile.fg !== STEAM_REVOLVER && tile.fg !== STEAM_PIPE) return false;
  fireSteamTrigger(ctx, session, world, tx, ty);
  return true;
}

/** Fire the trigger once, throttled per player so a held block cannot spam the network. */
function fireSteamTrigger(ctx: ServerContext, session: PlayerSession, world: WorldInstance, x: number, y: number): boolean {
  const now = Date.now();
  if (now - (triggerCooldown.get(session) ?? 0) < TRIGGER_COOLDOWN_MS) return false;
  triggerCooldown.set(session, now);
  console.log(`[steam] trigger ${world.name} ${x},${y} fg=${tileAt(world, x, y)?.fg ?? 0}`);
  propagateSteam(ctx, session, world, x, y);
  return true;
}


/** Vertical speed of the previous movement packet, used to detect the landing frame. */
const lastVerticalSpeed = new WeakMap<PlayerSession, number>();
/** Last trigger tile the avatar stepped onto; walking off and back fires the block again. */
const lastSteamStandingTile = new WeakMap<PlayerSession, number>();

/**
 * The movement path fires the triggers too, once per tile the avatar steps onto. The real
 * game fires these blocks when the avatar touches them, and the client's tile-activate
 * request is not dependable for them, so walking/jumping onto a Stomper or Revolver has to
 * work on its own - otherwise the machine sits there and nothing ever fires.
 */
export function maybeSteamStep(ctx: ServerContext, session: PlayerSession, verticalSpeed = 0): void {
  const world = session.world;
  if (!world) return;
  const x = Math.floor((session.x + 10) / 32);
  // Airborne means the avatar jumped into the block or is falling onto it. The Steam Stomper
  // has to be stomped ("Jump on this to shoot steam below it!"); walking through it on the
  // ground must not fire it, which is exactly what used to toggle doors under the players.
  const airborne = Math.abs(verticalSpeed) > 0.5;
  // Landing frame: the client reports the fall speed while airborne and 0 once the feet hit.
  // The stomper has to fire on that transition as well, otherwise a jump that lands between
  // two movement packets never presses it (the block just sat there).
  const previousVertical = lastVerticalSpeed.get(session) ?? 0;
  lastVerticalSpeed.set(session, verticalSpeed);
  const justLanded = !airborne && Math.abs(previousVertical) > 0.5;
  let hitY = -1;
  for (const y of [Math.floor((session.y + 24) / 32), Math.floor((session.y + 33) / 32)]) {
    const tile = tileAt(world, x, y);
    if (!tile) continue;
    if (tile.fg === STEAM_STOMPER) {
      if (!airborne && !justLanded) continue;
      hitY = y;
      break;
    }
    if (tile.fg === STEAM_REVOLVER) {
      hitY = y;
      break;
    }
  }
  if (hitY < 0) {
    lastSteamStandingTile.delete(session);
    return;
  }
  const index = hitY * world.width + x;
  if (lastSteamStandingTile.get(session) === index) return;
  lastSteamStandingTile.set(session, index);
  fireSteamTrigger(ctx, session, world, x, hitY);
}

/**
 * Steam Engine (3558): "Feed Nuclear Fuel to heat this above 500 degrees, and it will
 * generate steam toward the left or right!" Each Nuclear Fuel (3196) used on the engine
 * adds 500 degrees; once it is above 500 it pumps steam into the surrounding network.
 */
export function handleSteamEngine(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  tile: WorldTile,
  tx: number,
  ty: number,
  usedItemId: number
): boolean {
  if (tile.fg !== STEAM_ENGINE) return false;
  const carryingFuel =
    usedItemId === NUCLEAR_FUEL ||
    session.account.inventory.some((slot) => slot.itemId === NUCLEAR_FUEL && slot.count > 0);
  // A bare punch keeps the normal damage rules; only fuel in hand fires the boiler.
  if (!carryingFuel) return false;
  if (!ctx.consumeInventoryItem(session, NUCLEAR_FUEL, 1)) return false;
  const heat = addEngineHeat(world, tx, ty, 500);
  if (heat < 500) {
    OnConsoleMessage(session, "`oThe Steam Engine is at " + heat + " degrees.``");
    return true;
  }
  OnConsoleMessage(session, "`2The Steam Engine roars and pumps steam!``");
  broadcastPositionedSfx(world, session.netId, "audio/hiss3.wav", 100);
  propagateSteam(ctx, session, world, tx, ty);
  return true;
}

/**
 * Steam Crank (3768): "When punched, this pipe rotates between horizontal and vertical."
 * The orientation lives on the 0x20 flipped bit so it survives a restart.
 */
export function handleSteamPunch(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  tile: WorldTile,
  tx: number,
  ty: number
): boolean {
  if (tile.fg !== STEAM_CRANK) return false;
  tile.flags ^= TILE_FLAG_FLIPPED;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, tx, ty);
  broadcastPositionedSfx(world, session.netId, "audio/switch.wav", 0);
  return true;
}

export function steamEngineHeat(world: WorldInstance, x: number, y: number): number {
  return engineHeatOf(world, x, y);
}

export function steamSpikesAreRaised(world: WorldInstance, x: number, y: number): boolean {
  return isSpikeRaised(world, x, y);
}

