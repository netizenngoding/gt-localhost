import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "dirt-farm-ranks-")));

import { createCanvas, loadImage } from "@napi-rs/canvas";
import { ItemDatabase } from "../server/database/items";
import { generateFreshWorld } from "../server/database/world";
import { ServerContext } from "../server/database/context";
import { handleDirtFarmCommand, applyDirtFarm, dirtFarmLayout, DIRT, WOODEN_PLATFORM } from "../server/commands/dirt_farm";
import { renderWorldPng } from "../server/world/render_world";

const root = process.cwd();
const itemsDb = new ItemDatabase();
const ctx = new ServerContext(itemsDb, root) as any;
ctx.dirty = false;
ctx.savePersistentState = () => { ctx.saved = true; };
const world = generateFreshWorld("DIRTFARM");
ctx.joinWorld = () => {};

function makeSession(rank: string): any {
  return {
    peer: { sendPacket() {} },
    account: { userId: 7, name: "Tester", growId: "Tester", rank },
    netId: 1,
    world,
    x: 48 * 32,
    y: 36 * 32,
    facingLeft: false,
    mstate: 0,
    smstate: 0,
    cheats: { noclip: false, speed: false, fly: false },
    pendingEditTile: null,
    pendingTradeOffer: null,
    lastItemSearchQuery: "",
  };
}

// 1. Layout: rows every other tile, dirt from x=2, platform column on x=1
const layout = dirtFarmLayout(100, 52);
assert.deepEqual(layout.rows.slice(0, 3), [2, 4, 6]);
assert.equal(layout.firstColumn, 2);
assert.equal(layout.lastColumn, 97);
assert.equal(layout.platformColumn, 1);
assert.equal(layout.rows[layout.rows.length - 1], 52);

// 2. Players cannot run the hidden command
const player = makeSession("player");
const before = world.tiles.map((t) => t.fg).join(",");
assert.equal(handleDirtFarmCommand(ctx, player, "makeworldasdirtfarm"), true);
assert.equal(world.tiles.map((t) => t.fg).join(","), before, "player leaves the world untouched");

// 3. Doors, locks and bedrock survive the rebuild
world.tiles[5 * world.width + 5].fg = 6;
world.tiles[5 * world.width + 6] = { ...world.tiles[5 * world.width + 6], fg: 0, extra: { kind: "lock", ownerUserId: 7, ownerName: "Tester", adminIds: [], settings: 0 } } as any;
const doorIdx = 5 * world.width + 5;
const lockIdx = 5 * world.width + 6;

// 4. Owner builds the farm
const owner = makeSession("owner");
assert.equal(handleDirtFarmCommand(ctx, owner, "makeworldasdirtfarm"), true);
assert.equal(ctx.dirty, true);
assert.equal(ctx.saved, true);
assert.equal(world.tiles[doorIdx].fg, 6, "main door kept");
assert.equal(world.tiles[lockIdx].extra?.kind, "lock", "lock kept");

for (const y of layout.rows) {
  assert.equal(world.tiles[y * world.width + 1].fg, WOODEN_PLATFORM, `platform column y=${y}`);
  assert.equal(world.tiles[y * world.width + 2].fg, DIRT, `dirt left edge y=${y}`);
  assert.equal(world.tiles[y * world.width + 97].fg, DIRT, `dirt right edge y=${y}`);
  assert.equal(world.tiles[y * world.width + 0].fg, 0, `left edge stays empty y=${y}`);
}
assert.equal(world.tiles[3 * world.width + 50].fg, 0, "gap row stays empty");
assert.equal(world.tiles[2 * world.width + 50].fg, DIRT, "row y=2 is dirt");
assert.equal(world.tiles[0 * world.width + 50].fg, 0, "sky stays empty");
assert.equal(world.tiles[59 * world.width + 50].fg, 8, "bedrock row untouched");

// 5. Visual proof: render the farm and count the dirt rows
async function main(): Promise<void> {
  const png = await renderWorldPng(ctx, world);
  const file = path.join(os.tmpdir(), "dirt-farm.png");
  fs.writeFileSync(file, png);
  const img = await loadImage(png);
  const c = createCanvas(img.width, img.height);
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  const { data } = g.getImageData(0, 0, img.width, img.height);
  const px = (x: number, y: number) => { const i = (y * img.width + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const isDirt = (x: number, y: number) => { const [r, gg, b] = px(x, y); return r > 50 && r < 160 && gg > 25 && gg < 120 && b < 90 && r > gg; };
  const col = 800;
  let rows = 0;
  let inside = false;
  for (let y = 0; y < img.height; y++) {
    const hit = isDirt(col, y);
    if (hit && !inside) rows++;
    inside = hit;
  }
  assert.ok(rows >= 25, `rendered dirt rows: ${rows}`);
  console.log("PASS: hidden owner dirt farm - layout, door/lock/bedrock kept, " + rows + " rendered rows -> " + file);
}
void main();
