// Run: npx esbuild tests/gates.ts --bundle --platform=node --format=cjs --outfile=/tmp/gates-test.cjs && node /tmp/gates-test.cjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "gates-ranks-")));
import { handleTileChangeRequest } from "../server/gamePacket/tile_change_req";
import { handlePlayerMoving } from "../server/gamePacket/player_moving";
import { generateFreshWorld, serializeWorldForDisk, hydrateWorldFromDisk } from "../server/database/world";
import { ServerContext, replayOpenTileStates } from "../server/database/context";
import { ItemDatabase } from "../server/database/items";
import { TILE_FLAG_OPEN, TILE_FLAG_PUBLIC, PACKET_SEND_TILE_UPDATE_DATA } from "../server/proton/packet";

const DRAGON_GATE = 598;
const ANCIENT_STONE_GATE = 972;
const ADVENTURE_ITEM_ROPE = 1694;

async function main(): Promise<void> {
  const world = generateFreshWorld("GATETEST");
  const x = 50;
  const y = 20;
  const index = y * world.width + x;
  const tile = world.tiles[index];

  const sent: Buffer[][] = [[], []];
  function makeSession(userId: number): any {
    return {
      x: x * 32,
      y: y * 32,
      netId: userId,
      facingLeft: false,
      world,
      account: { userId, name: "Tester" + userId, rank: "player", backpackSize: 20, gems: 0, inventory: [] },
      peer: { sendPacket(_c: number, b: Buffer) { sent[0].push(b); } },
    };
  }
  const owner = makeSession(1);
  const stranger = makeSession(2);
  const viewer: any = { peer: { sendPacket(_c: number, b: Buffer) { sent[1].push(b); } } };
  world.peers.add(owner);
  world.peers.add(stranger);
  world.peers.add(viewer);

  const defs: Record<number, any> = {
    18: { name: "Fist", actionType: 0, flags: 0, collisionType: 0, breakHits: 1, rarity: 1 },
    598: { name: "Dragon Gate", actionType: 31, flags: 0, collisionType: 4, breakHits: 15, rarity: 50 },
    972: { name: "Ancient Stone Gate", actionType: 9, flags: 0, collisionType: 3, breakHits: 7, rarity: 30 },
    1694: { name: "Adventure Item - Rope", actionType: 31, flags: 0, collisionType: 0, breakHits: 1, rarity: 1 },
  };
  let saves = 0;
  const ctx: any = {
    dirty: false,
    itemsDb: { get: (id: number) => defs[id] },
    savePlayersNow() {},
    requestPlayersSave() {},
    findAccountByUserId() { return null; },
    savePersistentState() { saves++; ctx.dirty = false; },
  };
  function punch(session: any, id = 18) {
    handleTileChangeRequest(ctx, session, { value: id, punchX: x, punchY: y } as any);
  }
  function lastFlags(who: number): number {
    const pkt = sent[who].filter((p) => p[4] === PACKET_SEND_TILE_UPDATE_DATA).at(-1);
    assert.ok(pkt, "tile update broadcast");
    return pkt.readUInt16LE(66);
  }

  // 1. Owner punches the gate: it opens, the update is broadcast and the world is saved soon after.
  world.ownerUserId = 1;
  tile.fg = DRAGON_GATE;
  tile.flags = 0;
  assert.equal(tile.flags & TILE_FLAG_OPEN, 0);
  punch(owner);
  assert.ok(tile.flags & TILE_FLAG_OPEN, "Dragon Gate opens on punch");
  assert.equal(ctx.dirty, true, "world marked dirty so the change is saved");
  assert.equal(saves, 1, "gate toggle writes worlds.json immediately");
  assert.ok(lastFlags(0) & TILE_FLAG_OPEN);
  assert.ok(lastFlags(1) & TILE_FLAG_OPEN);

  // 2. The open state is written to worlds.json and comes back after a reload.
  const roundtrip = hydrateWorldFromDisk(JSON.parse(JSON.stringify(serializeWorldForDisk(world))));
  assert.ok(roundtrip.tiles[index].flags & TILE_FLAG_OPEN, "gate stays open after reload");

  // 3. Punching again shuts it.
  ctx.dirty = false;
  punch(owner);
  assert.equal(tile.flags & TILE_FLAG_OPEN, 0, "punching again shuts the gate");
  assert.equal(ctx.dirty, true);
  assert.equal(saves, 2);
  const closed = hydrateWorldFromDisk(JSON.parse(JSON.stringify(serializeWorldForDisk(world))));
  assert.equal(closed.tiles[index].flags & TILE_FLAG_OPEN, 0, "shut gate stays shut after reload");

  // 4. A stranger cannot open somebody else gate, unless it is public.
  tile.flags = 0;
  punch(stranger);
  assert.equal(tile.flags & TILE_FLAG_OPEN, 0, "no access means no toggle");
  tile.flags = TILE_FLAG_PUBLIC;
  punch(stranger);
  assert.ok(tile.flags & TILE_FLAG_OPEN, "public gate can be used by anyone");
  tile.flags = 0;

  // 5. actionType 9 switches (Ancient Stone Gate) toggle as well.
  tile.fg = ANCIENT_STONE_GATE;
  punch(owner);
  assert.ok(tile.flags & TILE_FLAG_OPEN, "Ancient Stone Gate opens on punch");
  punch(owner);
  assert.equal(tile.flags & TILE_FLAG_OPEN, 0);

  // 6. Other actionType 31 blocks (Adventure Items) are not gates.
  tile.fg = ADVENTURE_ITEM_ROPE;
  tile.flags = 0;
  punch(owner);
  assert.equal(tile.flags & TILE_FLAG_OPEN, 0, "Adventure Item is not a gate");

  // 7. Rejoining replays every open tile as a tile update, so a gate does not look shut again.
  const replayWorld = generateFreshWorld("REPLAYTEST");
  const gate = replayWorld.tiles[20 * replayWorld.width + 50];
  gate.fg = DRAGON_GATE;
  gate.flags = TILE_FLAG_OPEN;
  const replayed: Buffer[] = [];
  const joiner: any = { peer: { sendPacket(_c: number, b: Buffer) { replayed.push(b); } } };
  const count = replayOpenTileStates(joiner, replayWorld, Date.now());
  assert.equal(count, 1, "one open tile replayed");
  assert.equal(replayed.length, 1);
  assert.equal(replayed[0][4], PACKET_SEND_TILE_UPDATE_DATA);
  assert.ok(replayed[0].readUInt16LE(66) & TILE_FLAG_OPEN, "replayed tile carries the open bit");

  // 8. The first movement packet after a join replays the open tiles on top of the map packet.
  const moveWorld = generateFreshWorld("MOVETEST");
  const moveGate = moveWorld.tiles[5 * moveWorld.width + 5];
  moveGate.fg = DRAGON_GATE;
  moveGate.flags = TILE_FLAG_OPEN;
  const movePkts: Buffer[] = [];
  const mover: any = {
    x: 32,
    y: 32,
    netId: 9,
    world: moveWorld,
    facingLeft: false,
    mstate: 0,
    smstate: 0,
    cheats: { noclip: false, speed: false, fly: false },
    account: { userId: 9, name: "Mover", rank: "player", backpackSize: 20, gems: 0, inventory: [] },
    peer: { sendPacket(_c: number, b: Buffer) { movePkts.push(b); } },
    pendingOpenTileReplay: true,
  };
  handlePlayerMoving(mover, Buffer.alloc(0), { x: 64, y: 64, flags: 0 } as any, undefined);
  assert.equal(mover.pendingOpenTileReplay, false, "replay happens once per join");
  const replayedGate = movePkts.find((p) => p[4] === PACKET_SEND_TILE_UPDATE_DATA);
  assert.ok(replayedGate, "open gate is re-sent on the first movement packet");
  assert.ok(replayedGate.readUInt16LE(66) & TILE_FLAG_OPEN);
  handlePlayerMoving(mover, Buffer.alloc(0), { x: 96, y: 64, flags: 0 } as any, undefined);
  assert.equal(movePkts.filter((p) => p[4] === PACKET_SEND_TILE_UPDATE_DATA).length, 1, "no replay spam after the first packet");

  // 9. requestWorldSave coalesces rapid toggles into one write shortly after.
  const realCtx: any = new ServerContext(new ItemDatabase(), process.cwd());
  let writes = 0;
  realCtx.savePersistentState = () => { writes++; realCtx.dirty = false; };
  realCtx.dirty = false;
  realCtx.requestWorldSave(20);
  realCtx.requestWorldSave(20);
  realCtx.requestWorldSave(20);
  assert.equal(realCtx.dirty, true, "dirty set immediately");
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(writes, 1, "three rapid toggles flush once");

  console.log("PASS: gate blocks open/shut on punch, respect locks and public flag, keep state across save/reload, replay on rejoin and flush worlds.json quickly");
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});