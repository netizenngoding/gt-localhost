// Run: npx esbuild tests/respawn-checkpoint.ts --bundle --platform=node --format=cjs --external:@napi-rs/canvas --outfile=/tmp/respawn-test.cjs && node /tmp/respawn-test.cjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "respawn-ranks-")));
import { ItemDatabase } from "../server/database/items";
import { generateFreshWorld } from "../server/database/world";
import { ServerContext } from "../server/database/context";

const root = process.cwd();
const itemsDb = new ItemDatabase();
const ctx = new ServerContext(itemsDb, root) as any;
ctx.dirty = false;
ctx.joins = 0;
ctx.joinWorld = () => { ctx.joins++; };

const world = generateFreshWorld("RESPAWNTEST");
symbolify(world);
function symbolify(w: any) {
  for (let y = 0; y < w.height; y++) for (let x = 0; x < w.width; x++) w.tiles[y * w.width + x].symbol = w.tiles[y * w.width + x].fg;
}
ctx.worlds.set(world.name, world);

const sent: Buffer[] = [];
const session: any = {
  peer: { sendPacket(_c: number, b: Buffer) { sent.push(b); } },
  account: { userId: 7, name: "Tester", growId: "Tester", rank: "player", inventory: [], backpackSize: 20, gems: 0, clothing: {} },
  netId: 1, world, x: 48 * 32, y: 36 * 32, facingLeft: false, chin: 0, feet: 0,
  mstate: 0, smstate: 0, cheats: { noclip: false, speed: false, fly: false },
  pendingEditTile: null, pendingTradeOffer: null, lastItemSearchQuery: "", hp: 100,
};
world.peers.add(session);
ctx.sessions.add(session);

// 1. Leave a world that had a saved checkpoint: respawn state must be cleared.
session.account.spawnWorld = world.name;
session.account.spawnX = 32 * 10;
session.account.spawnY = 32 * 10;
ctx.leaveCurrentWorld(session);
assert.equal(session.account.spawnWorld, undefined, "spawnWorld cleared on leave");
assert.equal(session.world, null, "session.world null after leave");

// 2. Re-enter the same world with a fresh session object (new login).
const again: any = { ...session, world, netId: 2 };
again.peer = { sendPacket(_c: number, b: Buffer) { sent.push(b); } };
world.peers.add(again);
ctx.sessions.add(again);
sent.length = 0;
assert.equal(again.account.spawnWorld, undefined, "stale checkpoint never survives a re-login");

// 3. Respawn with a checkpoint stored on a tile OUTSIDE the map must fall back to the door.
again.account.spawnWorld = world.name;
again.account.spawnX = 10 * 32;
again.account.spawnY = 1e9;
ctx.itemsDb = { get: (id: number) => (id === 6 ? { isCheckpoint: false } : itemsDb.get(id)) };
ctx.respawnPlayer(again, false);
assert.ok(Number.isFinite(again.x) && Number.isFinite(again.y), "respawn position is finite");
assert.ok(again.x >= 0 && again.x < world.width * 32, "respawn x inside the world");
assert.ok(again.y >= 0 && again.y < world.height * 32, "respawn y inside the world");

// 4. Respawn immediately after leaving (world=null) must be a silent no-op, not a throw.
const homeless: any = { ...again, world: null };
ctx.respawnPlayer(homeless, false);

// 5. Spam: three requests inside the window must send exactly one respawn burst, and
//    the death sequence is sent exactly once.
sent.length = 0;
again.account.spawnWorld = undefined;
again.respawnUntil = 0;
again.hp = 100;
ctx.respawnPlayer(again, false);
ctx.respawnPlayer(again, false);
ctx.respawnPlayer(again, false);
const text = sent.map((b: Buffer) => b.toString("latin1")).join("\n");
const killed = text.split("OnKilled").length - 1;
const positions = text.split("SetRespawnPos").length - 1;
assert.equal(killed, 1, "menu respawn kills the avatar once (Growtopia death effect)");
assert.equal(positions, 1, "respawn spam is throttled to one burst");

// 6. A real death still gets the death sequence.
sent.length = 0;
again.hp = 0;
again.respawnUntil = 0;
ctx.respawnPlayer(again, false);
const deathText = sent.map((b: Buffer) => b.toString("latin1")).join("\n");
assert.equal(deathText.split("OnKilled").length - 1, 1, "a real death sends OnKilled once");

console.log("respawn/checkpoint guards OK");