// Run: node node_modules/esbuild/bin/esbuild tests/markers_steam.ts --bundle --platform=node --target=node20 --format=cjs --outfile=$env:TEMP\markers_steam.cjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "steam-ranks-")));
import { handleTileActivateRequest, handleTileChangeRequest } from "../server/gamePacket/tile_change_req";
import { handleTileEditDialogReturn } from "../server/action/dialog_return/tile_edit";
import { generateFreshWorld } from "../server/database/world";
import {
  configureSteamTiming,
  handleSteamOrganDialogReturn,
  maybeSteamStep,
  organSettingOf,
  steamEngineHeat,
  steamTravelMsPerTile,
  trackSteam,
} from "../server/gamePacket/steam";
import { isVentHot, isSpikeRaised } from "../server/gamePacket/steam_state";
import { ServerContext } from "../server/database/context";
import { parseTankPacket, serializeSingleTile, TILE_FLAG_PUBLIC } from "../server/proton/packet";

const MARKER = 1684;
const DOOR = 2;
const CHECKPOINT = 410;
const REVOLVER = 3496;
const STOMPER = 3270;
const TUBES = 3260;
const STEAM_DOOR = 3286;
const SPIRIT = 3724;
const JAR = 3722;
const GEAR = 3258;
const ORGAN = 3282;
const LAMP = 3770;
const LAUNCHER = 3498;
const CRANK = 3768;
const VENT = 3284;
const SPIKE = 3772;
const ENGINE = 3558;
const FUEL = 3196;

interface Burst { netId: number; x: number; y: number; scenario: number }

function def(name: string, extra: Record<string, unknown> = {}): any {
  return { name, actionType: 0, isDoor: false, isSign: false, isPathMarker: false, isCheckpoint: false, flags: 0, collisionType: 0, breakHits: 3, rarity: 1, ...extra };
}

async function main(): Promise<void> {
  // The wave travels one tile at a time in production (70 ms). The scenarios flatten it,
  // except for the timing scenario which drives the real clock.
  configureSteamTiming({ tileTravelMs: 0 });
  const world = generateFreshWorld("STEAMTEST");
  const defs: Record<number, any> = {
    18: def("Fist", { breakHits: 1 }),
    32: def("Wrench", { breakHits: 0 }),
    [DOOR]: def("Door", { actionType: 2, isDoor: true, breakHits: 0 }),
    [MARKER]: def("Path Marker", { actionType: 10, isSign: true, isPathMarker: true }),
    [CHECKPOINT]: def("Checkpoint", { actionType: 27, isCheckpoint: true, breakHits: 0 }),
    [REVOLVER]: def("Steam Revolver", { actionType: 17, breakHits: 0 }),
    [STOMPER]: def("Steam Stomper", { actionType: 17, breakHits: 0 }),
    [TUBES]: def("Steam Tubes", { actionType: 69 }),
    [STEAM_DOOR]: def("Steam Door", { actionType: 31 }),
    [SPIRIT]: def("Spirit Storage Unit", { actionType: 82 }),
    [JAR]: def("Ghost-In-A-Jar", { actionType: 8 }),
    [GEAR]: def("Steam Gear", { actionType: 69 }),
    [ORGAN]: def("Steam Organ", { actionType: 71 }),
    [LAMP]: def("Steam Lamp", { actionType: 17 }),
    [LAUNCHER]: def("Steam Launcher", { actionType: 17 }),
    [CRANK]: def("Steam Crank", { actionType: 69 }),
    [VENT]: def("Steam Vent", { actionType: 70 }),
    [SPIKE]: def("Steam Spikes", { actionType: 45 }),
    [ENGINE]: def("Steam Engine", { actionType: 79 }),
    [FUEL]: def("Nuclear Fuel", { actionType: 8 }),
  };
  const sent: Buffer[] = [];
  function makeSession(userId: number): any {
    return {
      x: 10 * 32, y: 10 * 32, netId: userId, facingLeft: false, invis: false, world,
      account: { userId, name: "Tester" + userId, rank: "player", backpackSize: 20, gems: 0, inventory: [] },
      peer: { sendPacket(_c: number, b: Buffer) { sent.push(Buffer.from(b)); } },
    };
  }
  const owner = makeSession(1);
  const stranger = makeSession(2);
  for (const p of [owner, stranger]) world.peers.add(p);
  world.ownerUserId = 1;
  const travel: string[] = [];
  const respawned: string[] = [];
  const ctx: any = {
    dirty: false,
    rootDir: process.cwd(),
    itemsDb: { get: (id: number) => defs[id] },
    savePlayersNow() {},
    requestPlayersSave() {},
    findAccountByUserId() { return null; },
    savePersistentState() {},
    sendInventory() {},
    sendCharacterState() {},
    exitToWorldSelect() {},
    travelThroughDoor(_s: any, dest: string) { travel.push(String(dest)); },
    findMainDoorPixel() { return { x: 48 * 32, y: 36 * 32 }; },
    respawnPlayer(s: any) { respawned.push(s.account.name); },
    consumeInventoryItem(s: any, itemId: number) {
      const slot = s.account.inventory.find((i: any) => i.itemId === itemId);
      if (!slot || slot.count < 1) return false;
      slot.count -= 1;
      return true;
    },
  };
  function texts(): string { return sent.map((b) => b.toString("latin1")).join("|"); }
  const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
  const settle = (): Promise<void> => sleep(40);
  let sessionSeq = 0;
  /** Activate a tile with a brand new session, so the per-session trigger cooldown never interferes. */
  function touch(x: number, y: number): any {
    const s = makeSession(100 + ++sessionSeq);
    s.x = x * 32;
    s.y = y * 32;
    world.peers.add(s);
    handleTileActivateRequest(ctx, s, { punchX: x, punchY: y } as any);
    return s;
  }
  /** A block counts as "open" for generic steam devices (0x40) or a Steam Door
   * (TILEFLAG_OPEN stored server-side as 0x00400000). */
  function openFlag(x: number, y: number): boolean {
    const flags = world.tiles[y * world.width + x].flags;
    return (flags & 0x0040) !== 0 || (flags & 0x00400000) !== 0;
  }
  /**
   * Every steam burst (tank type 32) the server sent, decoded once per burst. A broadcast
   * reaches every peer in the world, so runs of identical packets are collapsed.
   */
  function bursts(): Burst[] {
    const out: Burst[] = [];
    for (const b of sent) {
      const tank = parseTankPacket(b);
      if (!tank || tank.type !== 32) continue;
      const burst = { netId: tank.netId ?? -1, x: tank.punchX ?? 0, y: tank.punchY ?? 0, scenario: tank.count2 ?? 0 };
      const last = out[out.length - 1];
      if (last && last.netId === burst.netId && last.x === burst.x && last.y === burst.y && last.scenario === burst.scenario) continue;
      out.push(burst);
    }
    return out;
  }
  /** A row of steam blocks fed by a Steam Revolver underneath (a revolver shoots upward). */
  function steamRun(rx: number, ry: number, blocks: number[]): void {
    world.tiles[ry * world.width + rx].fg = REVOLVER;
    for (let i = 0; i < blocks.length; i++) world.tiles[(ry - 1) * world.width + rx + i].fg = blocks[i];
  }

  // 1. Wrench on a Path Marker asks for a Door ID and stores it uppercased.
  const mx = 30, my = 10;
  const mi = my * world.width + mx;
  world.tiles[mi].fg = MARKER;
  world.tiles[mi].flags = 0;
  world.tiles[mi].extra = { kind: "sign", label: "", id: "" };
  owner.x = mx * 32;
  owner.y = my * 32;
  sent.length = 0;
  handleTileChangeRequest(ctx, owner, { value: 32, punchX: mx, punchY: my } as any);
  assert.ok(texts().includes("save_marker_id"), "wrench opens the marker ID dialog");
  assert.ok(texts().includes("marker_id"), "dialog has the marker_id input");
  assert.equal(handleTileEditDialogReturn(ctx, owner, "save_marker_id", { tilex: String(mx), tiley: String(my), marker_id: "abc|123", buttonClicked: "OK" }), true);
  assert.equal(world.tiles[mi].extra.id, "ABC123", "marker stores the uppercased Door ID");
  assert.equal(world.tiles[mi].extra.label, "", "marker keeps no visible sign text");
  assert.equal(ctx.dirty, true, "marker edit marks the world dirty");

  // 2. A door id resolves to the marker position (same search as AstroVerse).
  const hit = ServerContext.prototype.findDoorPixelById.call({ itemsDb: ctx.itemsDb }, world, "abc123");
  assert.deepEqual(hit, { x: mx * 32, y: my * 32 }, "door destination resolves to the marker tile");

  // 3. A punch on a marker is a normal punch: no door dialog, no travel, no respawn.
  stranger.x = mx * 32;
  stranger.y = my * 32;
  sent.length = 0;
  handleTileChangeRequest(ctx, stranger, { value: 18, punchX: mx, punchY: my } as any);
  assert.equal(texts().includes("save_marker_id"), false, "punch never opens the marker dialog");
  assert.equal(texts().includes("SetRespawnPos"), false, "punch never saves a respawn");
  assert.equal(world.tiles[mi].fg, MARKER, "marker survives one punch (only damage)");
  assert.equal(world.tiles[mi].extra.id, "ABC123", "marker keeps its id after a punch");

  // 3b. Punching a door never enters it; the activate request (walk in) still does.
  const dx = 44, dy = 25;
  const di = dy * world.width + dx;
  world.tiles[di].fg = DOOR;
  world.tiles[di].flags = TILE_FLAG_PUBLIC;
  world.tiles[di].extra = { kind: "door", label: "", destination: "GREEN:5", id: "D1" };
  stranger.x = dx * 32;
  stranger.y = dy * 32;
  handleTileChangeRequest(ctx, stranger, { value: 18, punchX: dx, punchY: dy } as any);
  assert.deepEqual(travel, [], "a punch never teleports through a door");
  handleTileActivateRequest(ctx, stranger, { punchX: dx, punchY: dy } as any);
  assert.deepEqual(travel, ["GREEN:5"], "the activate request still enters the door");

  // 4. Every checkpoint item saves the respawn point when standing on it.
  const cx = 40, cy = 12;
  world.tiles[cy * world.width + cx].fg = CHECKPOINT;
  world.tiles[cy * world.width + cx].extra = null;
  owner.x = cx * 32;
  owner.y = cy * 32;
  sent.length = 0;
  handleTileActivateRequest(ctx, owner, { punchX: cx, punchY: cy } as any);
  assert.equal(owner.account.spawnWorld, world.name, "checkpoint saves the world");
  assert.equal(owner.account.spawnX, cx * 32, "checkpoint saves x");
  assert.equal(owner.account.spawnY, cy * 32, "checkpoint saves y");
  assert.ok(texts().includes("SetRespawnPos"), "checkpoint answers SetRespawnPos");

  // 5. trackSteam stays the reference breadth-first walk (AstroVerse WorldInfo.h:21929).
  const doorY = 20;
  world.tiles[doorY * world.width + 5].fg = REVOLVER;
  world.tiles[doorY * world.width + 6].fg = TUBES;
  world.tiles[doorY * world.width + 7].fg = TUBES;
  world.tiles[doorY * world.width + 8].fg = STEAM_DOOR;
  assert.deepEqual(trackSteam(world, 5, doorY), { x: 8, y: doorY }, "tubes lead to the steam door");
  assert.equal(trackSteam(world, 60, 40), null, "no steam sink without tubes");

  // 6. The trigger floods the whole connected network, whichever way the tubes turn - that is
  // what makes a long run reach its door (AstroVerse track_steam floods breadth first). The
  // flood still never reaches a sink that is not connected to the trigger.
  const farY = 30;
  world.tiles[farY * world.width + 40].fg = STEAM_DOOR;
  sent.length = 0;
  travel.length = 0;
  touch(5, doorY);
  await settle();
  assert.equal(openFlag(8, doorY), true, "the flood reaches the door beside the revolver");
  assert.deepEqual(travel, [], "steam never travels through a door like a door");
  await sleep(600);
  touch(5, doorY);
  await settle();
  assert.equal(openFlag(8, doorY), false, "a second pulse shuts the same door");
  assert.equal(openFlag(40, farY), false, "a door with no tubes attached stays shut");
  const stomperY = 56;
  world.tiles[stomperY * world.width + 70].fg = STOMPER;
  world.tiles[(stomperY + 1) * world.width + 70].fg = TUBES;
  world.tiles[(stomperY + 2) * world.width + 70].fg = STEAM_DOOR;
  touch(70, stomperY);
  await settle();
  assert.equal(openFlag(70, stomperY + 2), true, "a stomper shoots steam into its tubes");

  // 6b. Stepping onto a trigger fires it even when the client never sends a tile-activate
  // request - the movement path is what makes a Stomper/Revolver work in the real client.
  const mvY = 26;
  world.tiles[mvY * world.width + 10].fg = REVOLVER;
  world.tiles[(mvY - 1) * world.width + 10].fg = STEAM_DOOR;
  const walker = makeSession(300);
  walker.x = 9 * 32;
  walker.y = mvY * 32;
  world.peers.add(walker);
  maybeSteamStep(ctx, walker);
  await settle();
  assert.equal(openFlag(10, mvY - 1), false, "standing next to the trigger fires nothing");
  walker.x = 10 * 32;
  maybeSteamStep(ctx, walker);
  await settle();
  assert.equal(openFlag(10, mvY - 1), true, "stepping onto the revolver fires it");
  maybeSteamStep(ctx, walker);
  await settle();
  assert.equal(openFlag(10, mvY - 1), true, "standing still on the trigger does not re-fire it");
  world.peers.delete(walker);
  // A punch on the trigger only damages it: it must never fire the network.
  world.tiles[mvY * world.width + 70].fg = REVOLVER;
  world.tiles[(mvY - 1) * world.width + 70].fg = STEAM_DOOR;
  owner.x = 70 * 32;
  owner.y = mvY * 32;
  handleTileChangeRequest(ctx, owner, { value: 18, punchX: 70, punchY: mvY } as any);
  await settle();
  assert.equal(openFlag(70, mvY - 1), false, "punching the revolver only damages it, never fires it");
  owner.x = 10 * 32;
  owner.y = 10 * 32;

  // 6c. Position-only movement must not fake a Stomper press. The native collision path
  // starts the 500 ms local frame/bounce first, then sends a tile-activate request to the server.
  const smY = 20;
  const smX = 80;
  const stomperIndex = smY * world.width + smX;
  world.tiles[stomperIndex].fg = STOMPER;
  world.tiles[(smY + 1) * world.width + smX].fg = STEAM_DOOR;
  const stomper = makeSession(310);
  stomper.x = smX * 32;
  stomper.y = smY * 32;
  world.peers.add(stomper);
  sent.length = 0;
  maybeSteamStep(ctx, stomper, 0);
  maybeSteamStep(ctx, stomper, -120);
  maybeSteamStep(ctx, stomper, 120);
  await settle();
  assert.equal(openFlag(smX, smY + 1), false, "position updates alone never fake a Stomper press");
  assert.equal(bursts().length, 0, "position-only Stomper overlaps do not create a shadow-only puff");
  handleTileActivateRequest(ctx, stomper, { punchX: smX, punchY: smY } as any);
  await settle();
  assert.equal(openFlag(smX, smY + 1), true, "the native tile-activate request still fires the connected steam");
  assert.equal((world.tiles[stomperIndex].flags & 0x0040) !== 0, false, "the server does not use OPEN as a Stomper animation flag");
  assert.equal(
    sent.map(parseTankPacket).some((p) => p?.type === 5 && p.punchX === smX && p.punchY === smY),
    false,
    "the server does not resend the Stomper tile and overwrite its client-local timer"
  );
  world.peers.delete(stomper);

  // 7. The wave travels one tile at a time, and every burst is netID 0 (AstroVerse).
  assert.equal(steamTravelMsPerTile(), 0, "the batch scenarios flatten the wave");
  const wy = 50;
  configureSteamTiming({ tileTravelMs: 40 });
  steamRun(20, wy + 1, [TUBES, TUBES, TUBES, STEAM_DOOR]);
  sent.length = 0;
  touch(20, wy + 1);
  assert.equal(openFlag(23, wy), false, "the door is still shut right after the trigger");
  await sleep(60);
  assert.equal(openFlag(23, wy), false, "the wave has not reached the door yet");
  await sleep(300);
  assert.equal(openFlag(23, wy), true, "the wave reaches the door after the tube length");
  const waveBursts = bursts().filter((b) => b.y === wy || b.y === wy + 1);
  assert.deepEqual(waveBursts.map((b) => `${b.x},${b.y}`), ["20,51", "20,50", "21,50", "22,50", "23,50"], "one burst per tile, in travel order");
  assert.deepEqual(waveBursts.map((b) => b.netId), [0, 0, 0, 0, 0], "every steam burst carries netID 0");
  configureSteamTiming({ tileTravelMs: 0 });

  // 8. A Steam Door never closes on an avatar standing in it, and touching one never warps.
  const oy2 = 52;
  steamRun(30, oy2 + 1, [TUBES, STEAM_DOOR]);
  travel.length = 0;
  respawned.length = 0;
  sent.length = 0;
  touch(30, oy2 + 1);
  await settle();
  assert.equal(openFlag(31, oy2), true, "steam opens the door");
  assert.equal(texts().includes("audio/hiss3.wav"), true, "opening the door hisses (AstroVerse hiss3)");
  const stander = makeSession(900);
  stander.x = 31 * 32;
  stander.y = oy2 * 32;
  world.peers.add(stander);
  owner.x = 31 * 32;
  owner.y = oy2 * 32;
  sent.length = 0;
  handleTileChangeRequest(ctx, owner, { value: 18, punchX: 31, punchY: oy2 } as any);
  assert.equal(openFlag(31, oy2), true, "a punch never shuts (or opens) the door");
  owner.x = 10 * 32;
  owner.y = 10 * 32;
  // A second pulse now tries to shut it while the avatar is still in the doorway.
  await sleep(600);
  touch(30, oy2 + 1);
  await settle();
  assert.equal(openFlag(31, oy2), false, "a second pulse shuts the door even with the avatar in the doorway (AstroVerse toggles)");
  world.peers.delete(stander);
  await sleep(700);
  assert.equal(openFlag(31, oy2), false, "the door shuts once the doorway is clear");
  assert.equal(texts().includes("audio/hiss3.wav"), true, "shutting the door hisses (AstroVerse hiss3)");
  assert.deepEqual(travel, [], "walking through a steam door never travels");
  assert.deepEqual(respawned, [], "walking through a steam door never respawns");
  touch(31, oy2);
  await settle();
  assert.deepEqual(travel, [], "the activate request on a steam door is ignored");
  assert.deepEqual(respawned, [], "the activate request on a steam door never respawns");

  // 8b. The Steam Door breaks like any other block: normal punches, no special case.
  const by2 = 54;
  world.tiles[by2 * world.width + 34].fg = STEAM_DOOR;
  owner.x = 34 * 32;
  owner.y = by2 * 32;
  for (let i = 0; i < 3; i++) {
    handleTileChangeRequest(ctx, owner, { value: 18, punchX: 34, punchY: by2 } as any);
  }
  assert.equal(world.tiles[by2 * world.width + 34].fg, 0, "the steam door breaks under normal punches");

  // 9. Steam Gears (3258) conduct just like tubes.
  const gy = 22;
  steamRun(20, gy + 1, [GEAR, GEAR, STEAM_DOOR]);
  touch(20, gy + 1);
  await settle();
  assert.equal(openFlag(22, gy), true, "steam gears conduct steam to the door");

  // 10. Steam reaching the Spirit Storage Unit eats Ghost-In-A-Jar and can explode it.
  const sy = 30;
  steamRun(12, sy + 1, [TUBES, TUBES, SPIRIT]);
  world.objects.push({ uid: 900, itemId: JAR, x: 14 * 32 + 16, y: sy * 32 + 16, count: 21, flags: 0 });
  const randomBackup = Math.random;
  Math.random = () => 0;
  sent.length = 0;
  try {
    touch(12, sy + 1);
    await settle();
  } finally {
    Math.random = randomBackup;
  }
  assert.equal(world.objects.some((o: any) => o.itemId === JAR), false, "the jar stack is consumed");
  assert.equal(world.tiles[sy * world.width + 14].fg, 3726, "the unit turns into its destroyed form");
  assert.equal(world.objects.some((o: any) => o.itemId === 3734), true, "the explosion drops the prize");
  assert.ok(texts().includes("Spirit Storage Unit"), "the explosion is announced");

  // 11. Steam Spikes (3772): powered from below only, and they cut whatever stands on them.
  const py = 34;
  world.tiles[(py + 2) * world.width + 32].fg = REVOLVER;
  world.tiles[(py + 1) * world.width + 32].fg = TUBES;
  world.tiles[py * world.width + 32].fg = SPIKE;
  const victim = makeSession(500);
  victim.x = 32 * 32;
  victim.y = py * 32;
  world.peers.add(victim);
  touch(32, py + 2);
  await settle();
  assert.equal(isSpikeRaised(world, 32, py), true, "steam raises the spikes from below");
  assert.ok(respawned.includes("Tester500"), "raised spikes hit the player standing on them");
  await sleep(950);
  touch(32, py + 2);
  await settle();
  assert.equal(isSpikeRaised(world, 32, py), false, "steam lowers the spikes again");

  // 12. Steam Vent (3284) vents heat over itself and its neighbours for 3 seconds.
  const vy = 36;
  world.tiles[(vy + 1) * world.width + 41].fg = REVOLVER;
  world.tiles[vy * world.width + 41].fg = VENT;
  sent.length = 0;
  touch(41, vy + 1);
  await settle();
  assert.equal(isVentHot(world, 41, vy), true, "steam heats the vent");
  assert.equal(isVentHot(world, 40, vy), true, "the vent heats its neighbour");
  assert.ok(texts().includes("audio/hiss3.wav"), "the vent hisses");

  // 13. Steam Organ (3282): plays on arrival, and the wrench picks instrument + note.
  const oy = 38;
  steamRun(50, oy + 1, [ORGAN]);
  sent.length = 0;
  touch(50, oy + 1);
  await settle();
  assert.ok(texts().includes("audio/notes/piano_13.wav"), "the organ plays its stored note sample");
  owner.x = 50 * 32;
  owner.y = oy * 32;
  sent.length = 0;
  handleTileChangeRequest(ctx, owner, { value: 32, punchX: 50, punchY: oy } as any);
  assert.ok(texts().includes("end_dialog|steam_organ|"), "the wrench opens the organ dialog");
  assert.equal(handleSteamOrganDialogReturn(ctx, owner, "steam_organ", { buttonClicked: "organ_instrument", tilex: "50", tiley: String(oy) }), true, "the organ dialog return is handled");
  assert.ok(texts().includes("inst_sax"), "the instrument picker lists every instrument");
  assert.ok(texts().includes("inst_drum"), "the picker knows the drum pack");
  handleSteamOrganDialogReturn(ctx, owner, "steam_organ_instrument", { buttonClicked: "inst_sax", tilex: "50", tiley: String(oy) });
  handleSteamOrganDialogReturn(ctx, owner, "steam_organ_note", { buttonClicked: "note_7", tilex: "50", tiley: String(oy) });
  assert.deepEqual(organSettingOf(world.tiles[oy * world.width + 50]), { instrument: "sax", note: 7 }, "the wrench stores instrument and note on the tile");
  sent.length = 0;
  touch(50, oy + 1);
  await settle();
  assert.ok(texts().includes("audio/notes/sax_7.wav"), "the organ plays the picked instrument and note");
  const organBytes = serializeSingleTile(world.tiles[oy * world.width + 50], Date.now());
  assert.equal(organBytes.length, 8, "the organ stays an 8 byte tile on the wire (no client extra)");

  // 14. Steam Engine (3558) burns Nuclear Fuel (3196) to pump steam left and right.
  const ey = 40;
  world.tiles[ey * world.width + 60].fg = ENGINE;
  world.tiles[ey * world.width + 61].fg = TUBES;
  world.tiles[ey * world.width + 62].fg = STEAM_DOOR;
  const fueller = makeSession(600);
  fueller.x = 60 * 32;
  fueller.y = ey * 32;
  fueller.account.inventory.push({ itemId: FUEL, count: 2, equipped: false });
  world.peers.add(fueller);
  sent.length = 0;
  handleTileChangeRequest(ctx, fueller, { value: FUEL, punchX: 60, punchY: ey } as any);
  await settle();
  assert.equal(fueller.account.inventory.find((i: any) => i.itemId === FUEL).count, 1, "nuclear fuel is consumed");
  assert.equal(steamEngineHeat(world, 60, ey), 500, "the engine heats to 500 degrees");
  assert.equal(openFlag(62, ey), true, "the engine pumps steam into the network");

  // 15. Steam Lamp (3770): powered from below, lights up for 10 seconds.
  const ly = 44;
  world.tiles[(ly + 2) * world.width + 42].fg = REVOLVER;
  world.tiles[(ly + 1) * world.width + 42].fg = TUBES;
  world.tiles[ly * world.width + 42].fg = LAMP;
  touch(42, ly + 2);
  await settle();
  assert.equal((world.tiles[ly * world.width + 42].flags & 0x0040) !== 0, true, "steam lights the lamp from below");

  // 16. Steam Launcher (3498): charged by steam, then it bounces whoever stomps on it.
  const ay = 46;
  world.tiles[(ay + 1) * world.width + 52].fg = REVOLVER;
  world.tiles[ay * world.width + 52].fg = LAUNCHER;
  touch(52, ay + 1);
  await settle();
  const jumper = makeSession(700);
  jumper.x = 52 * 32;
  jumper.y = ay * 32;
  world.peers.add(jumper);
  handleTileActivateRequest(ctx, jumper, { punchX: 52, punchY: ay } as any);
  assert.equal(jumper.y, ay * 32 - 96, "the charged launcher bounces the player up");

  // 17. Steam Crank (3768) rotates between horizontal and vertical on a punch.
  const ky = 48;
  world.tiles[ky * world.width + 60].fg = CRANK;
  const cranker = makeSession(800);
  cranker.x = 60 * 32;
  cranker.y = ky * 32;
  world.peers.add(cranker);
  const before = world.tiles[ky * world.width + 60].flags & 0x0020;
  handleTileChangeRequest(ctx, cranker, { value: 18, punchX: 60, punchY: ky } as any);
  assert.equal((world.tiles[ky * world.width + 60].flags & 0x0020) !== before, true, "the crank rotates on a punch");

  // 18. Spirit Storage Unit wire format: the 1.50 client parses actionType 82 as
  // BlockTypes::Spirit_Storage and ALWAYS reads a 5 byte extra (type 41 + u16 charge +
  // 2 pad, AstroVerse WorldInfo.h:16407). Without it every following tile shifted by 5
  // bytes, the map decoded as garbage and the client trapped on world load.
  const ssuTile: any = { fg: SPIRIT, bg: 0, parentIndex: 0, flags: 0x0020 };
  const ssuBytes = serializeSingleTile(ssuTile, Date.now());
  assert.equal(ssuBytes.length, 13, "SSU tile is 8 header bytes + 5 extra bytes");
  assert.equal(ssuBytes[8], 41, "SSU extra type is 41");
  assert.equal(ssuBytes.readUInt16LE(9), 0, "SSU charge placeholder is 0");
  assert.equal(ssuBytes[11], 0, "SSU extra pad byte");
  assert.equal(ssuBytes[12], 0, "SSU extra pad byte");
  assert.equal(ssuBytes.readUInt16LE(6) & 0x0001, 0x0001, "SSU tile carries TILE_FLAG_HAS_EXTRA");
  const stomperBytes = serializeSingleTile({ fg: STOMPER, bg: 0, parentIndex: 0, flags: 0x0040 } as any, Date.now());
  assert.equal(stomperBytes.readUInt16LE(6) & 0x0040, 0, "a stale OPEN pulse is never serialized for the Stomper");
  const dirtBytes = serializeSingleTile({ fg: 2, bg: 14, parentIndex: 0, flags: 0 } as any, Date.now());
  assert.equal(dirtBytes.length, 8, "plain block stays 8 bytes");

  console.log("markers/checkpoints/steam: 21 scenarios PASS");
}

main().catch((err) => { console.error(err); process.exit(1); });
