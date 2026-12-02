// Run: npx esbuild tests/doors.ts --bundle --platform=node --format=cjs --outfile=/tmp/doors-test.cjs && node /tmp/doors-test.cjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "doors-ranks-")));
import { handleTileActivateRequest, handleTileChangeRequest } from "../server/gamePacket/tile_change_req";
import {
  handleAdventureGatewayReturn,
  handlePasswordDoorReturn,
  handleTileEditDialogReturn,
  openAdventureGatewayDialog,
} from "../server/action/dialog_return/tile_edit";
import { generateFreshWorld, serializeWorldForDisk, hydrateWorldFromDisk } from "../server/database/world";
import { ServerContext } from "../server/database/context";
import { serializeSingleTile, TILE_FLAG_PUBLIC } from "../server/proton/packet";

const DOOR = 2;
const PASSWORD_DOOR = 762;
const MAIN_DOOR = 6;

async function main(): Promise<void> {
  const world = generateFreshWorld("DOORTEST");
  const x = 50;
  const y = 20;
  const index = y * world.width + x;
  const tile = world.tiles[index];
  const doorIndex = 21 * world.width + 52;
  const doorTile = world.tiles[doorIndex];
  doorTile.fg = DOOR;
  doorTile.flags = 0;
  doorTile.extra = { kind: "door", label: "", destination: "", id: "DOORID" };

  const sent: Buffer[] = [];
  function makeSession(userId: number): any {
    return {
      x: x * 32,
      y: y * 32,
      netId: userId,
      facingLeft: false,
      world,
      account: { userId, name: "Tester" + userId, rank: "player", backpackSize: 20, gems: 0, inventory: [] },
      peer: { sendPacket(_c: number, b: Buffer) { sent.push(b); } },
    };
  }
  const owner = makeSession(1);
  const stranger = makeSession(2);
  const visitor = makeSession(3);
  const passwordUser = makeSession(4);
  const unsetUser = makeSession(5);
  for (const p of [owner, stranger, visitor, passwordUser, unsetUser]) world.peers.add(p);

  const defs: Record<number, any> = {
    18: { name: "Fist", actionType: 0, isDoor: false, flags: 0, collisionType: 0, breakHits: 1, rarity: 1 },
    [DOOR]: { name: "Door", actionType: 2, isDoor: true, flags: 0, collisionType: 0, breakHits: 0, rarity: 10 },
    [PASSWORD_DOOR]: { name: "Password Door", actionType: 2, isDoor: true, flags: 0, collisionType: 0, breakHits: 0, rarity: 10 },
    [MAIN_DOOR]: { name: "White Door", actionType: 13, isDoor: true, flags: 0, collisionType: 0, breakHits: 0, rarity: 1 },
    1682: { name: "Gateway To Adventure", actionType: 2, isDoor: true, flags: 0, collisionType: 0, breakHits: 0, rarity: 10 },
  };
  const travelled: string[] = [];
  const ctx: any = {
    dirty: false,
    itemsDb: { get: (id: number) => defs[id] },
    savePlayersNow() {},
    requestPlayersSave() {},
    findAccountByUserId() { return null; },
    savePersistentState() {},
    exitToWorldSelect() { travelled.push("EXIT"); },
    travelThroughDoor(_session: any, destination: string) { travelled.push(String(destination).toUpperCase()); },
    findMainDoorPixel() { return { x: 48 * 32, y: 36 * 32 }; },
    sendInventory() {},
    syncWorldPeersForJoiner() {},
    schedulePostSpawnSkinSync() {},
    sendCharacterState() {},
  };
  function punch(session: any): void {
    handleTileChangeRequest(ctx, session, { value: 18, punchX: x, punchY: y } as any);
  }
  // Walking into a door is the tile activate request; a punch is never an activation.
  function activate(session: any): void {
    handleTileActivateRequest(ctx, session, { value: 18, punchX: x, punchY: y } as any);
  }
  function packedText(needle: string): boolean {
    return sent.some((p) => p.includes(Buffer.from(needle, "utf8")));
  }

  // 1. A door in a locked world stays shut for visitors until it is open to public.
  world.ownerUserId = 1;
  tile.fg = DOOR;
  tile.flags = 0;
  tile.extra = { kind: "door", label: "", destination: "BLUE:7", id: "A" };
  punch(stranger);
  assert.deepEqual(travelled, [], "a punch never teleports through a door");
  activate(stranger);
  assert.deepEqual(travelled, [], "locked door does not teleport");
  assert.ok(packedText("The door is locked."), "locked door bubble");
  activate(owner);
  assert.deepEqual(travelled, ["BLUE:7"], "owner walks through the door destination");
  tile.flags |= TILE_FLAG_PUBLIC;
  activate(visitor);
  assert.deepEqual(travelled, ["BLUE:7", "BLUE:7"], "public door is usable by anyone");

  // 2. The Password Door asks for its password and only teleports on a match.
  travelled.length = 0;
  tile.fg = PASSWORD_DOOR;
  tile.flags = TILE_FLAG_PUBLIC;
  tile.extra = { kind: "door", label: "", destination: "BLUE:7", id: "SECRET" };
  activate(passwordUser);
  assert.deepEqual(travelled, [], "password door does not teleport on activate");
  assert.ok(packedText("Password Door"), "password dialog request");
  assert.ok(packedText("The door requires a password."), "password dialog body");
  handlePasswordDoorReturn(ctx, passwordUser, { dialog_name: "password_reply", buttonClicked: "OK", password: "nope" } as any);
  assert.deepEqual(travelled, [], "wrong password is rejected");
  assert.ok(packedText("Wrong password!"), "wrong password bubble");
  passwordUser.pendingDoorTile = { x, y };
  handlePasswordDoorReturn(ctx, passwordUser, { dialog_name: "password_reply", buttonClicked: "OK", password: "secret" } as any);
  assert.deepEqual(travelled, ["BLUE:7"], "password is case insensitive and opens the door");
  assert.ok(packedText("The door opens!"), "door opens bubble");

  // 3. A door without a password set tells the player instead of opening a dialog.
  tile.extra = { kind: "door", label: "", destination: "", id: "" };
  activate(unsetUser);
  assert.ok(packedText("No password has been set yet!"), "unset password bubble");

  // 4. The wrench dialog saves Label / Destination / ID and the public checkbox.
  tile.fg = DOOR;
  tile.flags = 0;
  tile.extra = { kind: "door", label: "", destination: "", id: "" };
  owner.pendingEditTile = { x, y };
  const handled = handleTileEditDialogReturn(ctx, owner, "door_edit", {
    dialog_name: "door_edit",
    buttonClicked: "OK",
    tilex: String(x),
    tiley: String(y),
    door_name: "My Door",
    door_target: "blue:7",
    door_id: "abc",
    checkbox_locked: "1",
  } as any);
  assert.equal(handled, true);
  assert.equal(tile.extra?.kind, "door");
  assert.equal((tile.extra as any).label, "My Door");
  assert.equal((tile.extra as any).destination, "BLUE:7", "destination is uppercased");
  assert.equal((tile.extra as any).id, "ABC", "door ID is uppercased");
  assert.ok(tile.flags & TILE_FLAG_PUBLIC, "checkbox sets the public flag");
  const reopened = hydrateWorldFromDisk(JSON.parse(JSON.stringify(serializeWorldForDisk(world))));
  assert.equal((reopened.tiles[index].extra as any).id, "ABC", "door ID survives a world reload");

  // 5. The serialized tile extra labels the door and carries the locked byte.
  const closed = serializeSingleTile({ fg: DOOR, bg: 0, parentIndex: 0, flags: 0, extra: { kind: "door", label: "", destination: "BLUE:7", id: "A" } } as any, Date.now());
  assert.ok(closed.includes(Buffer.from("BLUE...", "utf8")), "empty label falls back to the destination world");
  assert.equal(closed[closed.indexOf(Buffer.from("BLUE...")) + 7], 0x08, "private door is serialized locked");
  const open = serializeSingleTile({ fg: DOOR, bg: 0, parentIndex: 0, flags: TILE_FLAG_PUBLIC, extra: { kind: "door", label: "Home", destination: "BLUE:7", id: "A" } } as any, Date.now());
  assert.equal(open[open.indexOf(Buffer.from("Home")) + 4], 0x00, "public door is serialized open");

  // 6. Server-side routing: WORLD:ID enters at that door, ":ID" stays in this world.
  const target = generateFreshWorld("GREEN");
  const targetDoor = target.tiles[10 * target.width + 30];
  targetDoor.fg = DOOR;
  targetDoor.extra = { kind: "door", label: "", destination: "", id: "5" };
  const enters: string[] = [];
  const router: any = Object.create(ServerContext.prototype);
  router.itemsDb = ctx.itemsDb;
  router.sessions = new Set();
  router.getOrCreateWorld = (name: string) => {
    if (name === "GREEN") return target;
    if (name === "DOORTEST") return world;
    throw new Error("unexpected world " + name);
  };
  router.leaveCurrentWorld = () => enters.push("leave");
  router.enterWorldAtPixel = (_s: any, w: any, px: number, py: number, sfx: string) => enters.push(w.name + ":" + px + "," + py + ":" + sfx);
  router.joinWorld = ServerContext.prototype.joinWorld;
  router.findDoorPixelById = ServerContext.prototype.findDoorPixelById;
  router.warpWithinWorld = ServerContext.prototype.warpWithinWorld;
  router.travelThroughDoor(owner, "GREEN:5");
  assert.deepEqual(enters, ["leave", "GREEN:" + 30 * 32 + "," + 10 * 32 + ":audio/door_open.wav"], "door ID routes the spawn");
  enters.length = 0;
  const sameWorldDoor = world.tiles[12 * world.width + 40];
  sameWorldDoor.fg = DOOR;
  sameWorldDoor.extra = { kind: "door", label: "", destination: "", id: "9" };
  router.travelThroughDoor(owner, ":9");
  assert.deepEqual(enters, [], "same-world door never leaves the world");
  assert.equal(owner.x, 40 * 32);
  assert.equal(owner.y, 12 * 32, "same-world door moves the player onto the target door");


  // 7. Gateway To Adventure (1682): story dialog, adventure item gating and button routing.
  const gwX = 44;
  const gwY = 30;
  const gwTile = world.tiles[gwY * world.width + gwX];
  gwTile.fg = 1682;
  gwTile.flags = TILE_FLAG_PUBLIC;
  gwTile.extra = {
    kind: "door",
    label: "",
    destination: "",
    id: "",
    stories: ["Line one", "+R NeedRope", "-R NoRope"],
    buttons: ["Enter"],
    buttonDests: ["GREEN:2"],
  };
  const gwUser = makeSession(1);
  world.peers.add(gwUser);
  gwUser.x = gwX * 32;
  gwUser.y = gwY * 32;
  travelled.length = 0;
  handleTileActivateRequest(ctx, gwUser, { value: 18, punchX: gwX, punchY: gwY } as any);
  assert.deepEqual(travelled, [], "gateway never teleports on activate");
  assert.ok(packedText("Gateway to Adventure"), "gateway dialog opens");
  assert.ok(packedText("Line one"), "plain story line is shown");
  assert.ok(!packedText("NeedRope"), "adventure item gate hides the +R line");
  assert.ok(packedText("NoRope"), "adventure item gate shows the -R line");
  gwUser.account.inventory.push({ itemId: 1694, count: 1 });
  sent.length = 0;
  openAdventureGatewayDialog(gwUser, gwX, gwY);
  assert.ok(packedText("NeedRope"), "+R line needs the Rope in the backpack");
  assert.ok(!packedText("NoRope"), "-R line hides once the Rope is carried");
  handleAdventureGatewayReturn(ctx, gwUser, { tilex: String(gwX), tiley: String(gwY), buttonClicked: "button0" } as any);
  assert.deepEqual(travelled, ["GREEN:2"], "adventure button follows its door target");
  gwUser.pendingEditTile = { x: gwX, y: gwY };
  handleTileEditDialogReturn(ctx, gwUser, "adventure_edit", {
    dialog_name: "adventure_edit",
    buttonClicked: "OK",
    tilex: String(gwX),
    tiley: String(gwY),
    story0: "New story",
    button0: "Go",
    doorid0: "green:3",
  } as any);
  assert.equal((gwTile.extra as any).stories[0], "New story");
  assert.equal((gwTile.extra as any).buttonDests[0], "GREEN:3", "gateway target is uppercased");
  gwUser.pendingEditTile = { x: gwX, y: gwY };
  handleTileEditDialogReturn(ctx, gwUser, "adventure_edit", {
    dialog_name: "adventure_edit",
    buttonClicked: "clear",
    tilex: String(gwX),
    tiley: String(gwY),
  } as any);
  assert.deepEqual((gwTile.extra as any).stories, ["", "", "", "", ""], "clear wipes the gateway text");
  assert.deepEqual((gwTile.extra as any).buttons, ["", "", "", "", ""]);

  console.log("doors: PASS");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
