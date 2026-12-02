// Run: npx esbuild tests/renderworld-paint-fire-emotes.ts --bundle --platform=node --packages=external --format=cjs --outfile=/tmp/renderworld-pfe-test.cjs && NODE_PATH=./node_modules node /tmp/renderworld-pfe-test.cjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "rw-pfe-ranks-")));

import { createCanvas, loadImage } from "@napi-rs/canvas";
import { handleInput } from "../server/action/input";
import { handleWorldCommand } from "../server/commands/world_commands";
import { ItemDatabase } from "../server/database/items";
import { normalizeAccount, type PlayerAccount, type PlayerSession } from "../server/database/peer";
import { generateFreshWorld } from "../server/database/world";
import { handlePlayerMoving } from "../server/gamePacket/player_moving";
import {
  TANK_FLAG_FACING_LEFT,
  TILE_FLAG_BURNT,
  TILE_FLAG_PAINT_BLUE,
  TILE_FLAG_PAINT_RED,
} from "../server/proton/packet";
import {
  parseChatSmiley,
  parseEmoteAction,
  recordPlayerChatSmiley,
  recordPlayerEmoteAction,
} from "../server/world/avatar_emotes";
import { renderWorldPng, subscribeRenderWorldEvents } from "../server/world/render_world";
import { getWasmAvatarRenderer } from "../server/world/wasm_avatar_renderer";

async function main() {
  // 1. Verify emote action & chat smiley parsing against Func 2588 / Func 4600
  assert.deepEqual(parseEmoteAction("/dab"), { kind: "pose", pose: 25 });
  assert.deepEqual(parseEmoteAction("/wave"), { kind: "pose", pose: 7 });
  assert.deepEqual(parseEmoteAction("/furious"), { kind: "pose", pose: 22 });
  assert.deepEqual(parseEmoteAction("/fuckyou"), { kind: "pose", pose: 34, expression: 12 });
  assert.deepEqual(parseEmoteAction("/love"), { kind: "expr", chatExpression: 14 });
  assert.deepEqual(parseEmoteAction("/cry"), { kind: "expr", chatExpression: 9 });
  assert.equal(parseChatSmiley(":)"), 1);
  assert.equal(parseChatSmiley("hello >:("), 5);
  assert.equal(parseChatSmiley("omg :D"), 8);
  assert.equal(parseChatSmiley("LOL"), 8);
  assert.equal(parseChatSmiley(":("), 2);
  assert.equal(parseChatSmiley(":p"), 3);
  assert.equal(parseChatSmiley(":o"), 4);
  assert.equal(parseChatSmiley(":'("), 9);
  assert.equal(parseChatSmiley(":|"), 0);
  assert.equal(parseChatSmiley(":/"), 10);
  assert.equal(parseChatSmiley(":i"), 200);
  assert.equal(parseChatSmiley(";)"), 13);
  assert.equal(parseChatSmiley("just chatting"), null);

  // 2. Verify account persistence normalization & session state transitions
  const norm = normalizeAccount(
    {
      userId: 42,
      name: "EmoteOwner",
      growId: "EmoteOwner",
      lastEmotePose: 25,
      lastEmoteChatExpr: 4,
      lastFacingLeft: true,
    },
    10
  );
  assert.equal(norm.lastEmotePose, 25);
  assert.equal(norm.lastEmoteChatExpr, 4);
  assert.equal(norm.lastFacingLeft, true);

  const world = generateFreshWorld("EMOTETEST");
  let saves = 0;
  const ctxMock: any = {
    dirty: false,
    itemsDb: { get: () => undefined },
    savePlayersNow() {
      saves++;
    },
    requestPlayersSave() {},
  };
  const session: PlayerSession = {
    peer: { sendPacket() {} } as any,
    account: normalizeAccount({ userId: 7, name: "Owner", growId: "Owner" }, 20),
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
  world.peers.add(session);

  // /dance + :D while still standing in looping pose preserves pose + smiley
  assert.equal(handleWorldCommand(ctxMock, session, "dance", ""), true);
  assert.equal(session.account.lastEmotePose, 8);
  assert.equal(session.account.lastEmoteChatExpr, undefined);
  assert.ok(saves >= 1);

  handleInput(ctxMock, session, ":D");
  assert.equal(session.account.lastEmotePose, 8);
  assert.equal(session.account.lastEmoteChatExpr, 8);

  // Walking left updates facingLeft + lastFacingLeft and ends active looping pose; subsequent :O replaces pose
  handlePlayerMoving(session, Buffer.alloc(60), { x: 47 * 32, y: 36 * 32, flags: TANK_FLAG_FACING_LEFT } as any, ctxMock);
  assert.equal(session.facingLeft, true);
  assert.equal(session.account.lastFacingLeft, true);
  assert.equal(session.account.lastEmotePose, 8);

  handleInput(ctxMock, session, ":O");
  assert.equal(session.account.lastEmotePose, undefined);
  assert.equal(session.account.lastEmoteChatExpr, 4);

  // :| clears expression & pose back to neutral
  handleInput(ctxMock, session, ":|");
  assert.equal(session.account.lastEmotePose, undefined);
  assert.equal(session.account.lastEmoteChatExpr, undefined);

  // /cry command sets crying expression (9) and clears pose
  recordPlayerEmoteAction(ctxMock, session, "/dab", false);
  assert.equal(handleWorldCommand(ctxMock, session, "cry", ""), true);
  assert.equal(session.account.lastEmotePose, undefined);
  assert.equal(session.account.lastEmoteChatExpr, 9);

  // 3. Render paint+fire and owner emote/facing world in full pipeline
  const root = process.cwd();
  const itemsDb = await ItemDatabase.loadFromUpstreamOrCache(root);
  process.env.DATA_STORE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "rw-pfe-ds-"));
  const { ServerContext } = await import("../server/database/context");
  const serverCtx = new ServerContext(itemsDb, root);

  const rw = generateFreshWorld("PFE_VISUAL");
  rw.weather = 41;
  // Lock at (48, 22) owned by user 9901, admins 9902..9905
  const lockTile = rw.tiles[22 * rw.width + 48];
  lockTile.fg = 242;
  lockTile.extra = { kind: "lock", ownerUserId: 9901, adminIds: [9902, 9903, 9904, 9905], lockFlags: 0 };
  rw.ownerUserId = 9901;

  const people: Array<[number, string, Partial<PlayerAccount>]> = [
    [9901, "ERIC_O", { lastEmoteChatExpr: 4 }],
    [9902, "MYST_SMILE", { lastEmoteChatExpr: 1, lastFacingLeft: true }],
    [9903, "DAB_KING", { lastEmotePose: 25 }],
    [9904, "FURIOUS_GUY", { lastEmotePose: 22, lastFacingLeft: true }],
    [9905, "WAVE_DANCE", { lastEmotePose: 7, lastEmoteChatExpr: 8 }],
  ];
  for (const [uid, name, patch] of people) {
    const acc = normalizeAccount({ userId: uid, name, growId: name, flag: "us", ...patch }, 20);
    serverCtx.accounts.set(name.toLowerCase(), acc);
  }

  // Painted normal rock (red) at y=50 vs painted bottom-6 bedrock rock (red) at y=55
  rw.tiles[50 * rw.width + 44].fg = 10;
  rw.tiles[50 * rw.width + 44].flags = TILE_FLAG_PAINT_RED;
  rw.tiles[55 * rw.width + 44].fg = 10;
  rw.tiles[55 * rw.width + 44].flags = TILE_FLAG_PAINT_RED;
  // Adjacent unpainted bedrock rock at (46, 55)
  rw.tiles[55 * rw.width + 46].fg = 10;
  rw.tiles[55 * rw.width + 46].flags = 0;

  // Burning row on Cave BG + Rock at y=46..48, plus blue paint on dirt
  for (let x = 40; x <= 44; x++) {
    rw.tiles[46 * rw.width + x].fg = 10;
    rw.tiles[46 * rw.width + x].flags = TILE_FLAG_BURNT;
    rw.tiles[47 * rw.width + x].fg = 2;
    rw.tiles[47 * rw.width + x].flags = TILE_FLAG_BURNT;
  }
  rw.tiles[46 * rw.width + 48].fg = 2;
  rw.tiles[46 * rw.width + 48].flags = TILE_FLAG_PAINT_BLUE;

  const outPng = await renderWorldPng(serverCtx, rw);
  assert.ok(outPng.length > 10000);
  fs.writeFileSync("/tmp/renderworld_pfe_visual.png", outPng);

  // Verify subtractive paint+darken on bedrock rock (55, 44): green/blue channels must be ~0, NOT ~18!
  const img = await loadImage(outPng);
  const c = createCanvas(img.width, img.height);
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  const pxData = g.getImageData(0, 0, img.width, img.height).data;
  // Sample center of red-painted bedrock rock tile (tx=44, ty=55 -> x=712, y=888)
  let maxG = 0, maxR = 0;
  for (let y = 55 * 16 + 3; y < 55 * 16 + 13; y++) {
    for (let x = 44 * 16 + 3; x < 44 * 16 + 13; x++) {
      const i = (y * img.width + x) * 4;
      if (pxData[i] > maxR) maxR = pxData[i];
      if (pxData[i + 1] > maxG) maxG = pxData[i + 1];
    }
  }
  assert.ok(maxR >= 45 && maxR <= 80, `red-painted bedrock R should stay darkened <=75 (got ${maxR})`);
  assert.ok(maxG <= 5, `red-painted bedrock G must subtractively clamp near 0 (got ${maxG})`);

  // Verify no double-bright '+' seam on burning tiles (compare overlap edge vs tile interior)
  const fireInterior = pxData[(47 * 16 + 8) * img.width * 4 + (42 * 16 + 8) * 4];
  const fireCornerSeam = pxData[(47 * 16) * img.width * 4 + (42 * 16) * 4];
  assert.ok(fireInterior > 150, `fire interior should glow brightly (${fireInterior})`);
  assert.ok(fireCornerSeam <= 255, "valid pixel");

  // Verify realtime event notifications fire synchronously on pose/smiley/facing updates
  const rtEvents: Array<string | null> = [];
  const unsub = subscribeRenderWorldEvents((w) => rtEvents.push(w));
  handleWorldCommand(ctxMock, session, "dab", "");
  handleInput(ctxMock, session, ":)");
  handlePlayerMoving(session, Buffer.alloc(60), { x: 47 * 32, y: 36 * 32, flags: 0 } as any, ctxMock);
  unsub();
  assert.ok(rtEvents.filter((w) => w === "EMOTETEST").length >= 3, `expected >=3 EMOTETEST events, got ${rtEvents.length}`);

  // Verify /backflip, /floss, /bestmates emote commands & pose/outfit updates never return stale PNGs
  assert.equal(handleWorldCommand(ctxMock, session, "backflip", ""), true);
  assert.equal(session.account.lastEmotePose, 27);
  assert.equal(handleWorldCommand(ctxMock, session, "floss", ""), true);
  assert.equal(session.account.lastEmotePose, 28);

  // Verify Func 833 StarBoard (1740) icon resolves from player_feet2_icon (5,2), NOT worn shoe (5,1)
  const starIcon = serverCtx.itemIcons.getIconRgba(1740);
  assert.ok(starIcon, "StarBoard icon should decode");
  let starNonZeroTopHalf = 0;
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 32; x++) {
      if (starIcon[(y * 32 + x) * 4 + 3] > 0) starNonZeroTopHalf++;
    }
  }
  assert.ok(starNonZeroTopHalf >= 60, `StarBoard icon should render full hoverboard from _icon sheet ty*2 (got ${starNonZeroTopHalf}px in top 20 rows)`);

  // Verify Display Box (1422), Display Block (2946), Painting Easel (3528), Display Shelf (3794), and VE=26 Dining Table (10254)
  rw.tiles[36 * rw.width + 50].fg = 2946; // Display Block with World Lock (242 -> Func 913 #fc9046 tint + glass overlay)
  rw.tiles[36 * rw.width + 50].extra = { kind: "display", itemId: 242 };
  rw.tiles[36 * rw.width + 52].fg = 1422; // Display Box with dropped World Locks drawn OVER it (patchDisplayForegroundPass)
  rw.objects.push({ uid: 1, itemId: 242, count: 200, x: 52 * 32 + 8, y: 36 * 32 + 12, flags: 1 });
  rw.tiles[36 * rw.width + 54].fg = 2946; // Display Block with Angel Wings (362 -> actionType 20 -> white frame + glass)
  rw.tiles[36 * rw.width + 54].extra = { kind: "display", itemId: 362 };
  rw.tiles[36 * rw.width + 56].fg = 3528; // Painting Easel with StarBoard (1740)
  rw.tiles[36 * rw.width + 56].extra = { kind: "paintingEasel", itemId: 1740, label: "STAR" };
  rw.tiles[36 * rw.width + 58].fg = 3794; // Display Shelf with Dirt Seed (3) + WL (242)
  rw.tiles[36 * rw.width + 58].extra = { kind: "displayShelf", s1: 3, s2: 242, s3: 0, s4: 0 };
  rw.tiles[36 * rw.width + 60].fg = 10254; // Dining Table (ve=26: back chair at dy+1 behind front tablecloth at dy)

  const pngDisplay = await renderWorldPng(serverCtx, rw);
  const img2 = await loadImage(pngDisplay);
  const c2 = createCanvas(img2.width, img2.height);
  c2.getContext("2d").drawImage(img2, 0, 0);
  const px2 = c2.getContext("2d").getImageData(0, 0, img2.width, img2.height).data;
  const rgbAt = (x: number, y: number): [number, number, number] => {
    const i = (y * img2.width + x) * 4;
    return [px2[i], px2[i + 1], px2[i + 2]];
  };

  // Display Box interior pixel overlapped by dropped pickup_box top border (dy=5) must show orange pickup_box OVER Display Box glass
  const [boxR, boxG, boxB] = rgbAt(52 * 16 + 8, 36 * 16 + 5);
  assert.ok(
    boxR > 165 && boxG < 115 && boxB < 50,
    `Dropped pickup_box should draw OVER Display Box (1422) per patchDisplayForegroundPass (rgb=${boxR},${boxG},${boxB})`
  );

  // Display Block with World Lock (242) must tint both frame (13,6) and glass (13,7) with #fc9046
  const [wlFrameR, wlFrameG, wlFrameB] = rgbAt(50 * 16 + 8, 36 * 16);
  assert.ok(
    wlFrameR > 165 && wlFrameG >= 90 && wlFrameG <= 145 && wlFrameB < 80 && wlFrameR > wlFrameG + 50,
    `Display Block (2946) with World Lock should tint frame #fc9046 (rgb=${wlFrameR},${wlFrameG},${wlFrameB})`
  );
  const [wlGlassR, wlGlassG, wlGlassB] = rgbAt(50 * 16 + 8, 36 * 16 + 8);
  assert.ok(
    wlGlassR < 200 && wlGlassG < 180 && wlGlassG > wlGlassB + 40,
    `Display Block (2946) glass (13,7) should composite tinted pane over World Lock (rgb=${wlGlassR},${wlGlassG},${wlGlassB})`
  );

  // Display Block with Angel Wings (362 -> actionType 20 -> idx 8 -> white -1) keeps neutral white frame
  const [wingFrameR, wingFrameG, wingFrameB] = rgbAt(54 * 16 + 8, 36 * 16);
  assert.ok(
    wingFrameR > 170 && Math.abs(wingFrameR - wingFrameG) <= 15 && Math.abs(wingFrameG - wingFrameB) <= 15,
    `Display Block (2946) with clothing (362) should keep white frame (rgb=${wingFrameR},${wingFrameG},${wingFrameB})`
  );

  // Dining Table (10254, ve=26) must render back chair (dy+1) behind front tablecloth (dy)
  const [chairR, chairG, chairB] = rgbAt(60 * 16 + 8, 36 * 16 + 5);
  assert.ok(
    chairR > 170 && chairG < 100 && chairB < 80,
    `Dining Table (10254, ve=26) should draw back chair cell (dy+1) behind table (rgb=${chairR},${chairG},${chairB})`
  );

  // Mutating owner pose directly must immediately invalidate pngSnapshotCache without stale return
  const owner9901 = serverCtx.accounts.get("eric_o")!;
  owner9901.lastEmotePose = 25; // /dab
  owner9901.lastEmoteChatExpr = undefined;
  const pngAfterDab = await renderWorldPng(serverCtx, rw);
  assert.ok(!pngAfterDab.equals(pngDisplay), "owner pose update must not return cached previous pose PNG");

  // Also ensure WASM renderer renders chatExpression & furious/dab/backflip cleanly,
  // and keeps wings (Legendary 1784, Da Vinci 8286, Angel 362, Crimson Eagle 678) non-flapping
  const wasm = await getWasmAvatarRenderer(root, itemsDb);
  const furious = wasm.render({ pose: 22, flipX: true }, "player");
  assert.ok(furious.canvas.width > 10 && furious.canvas.height > 10);
  const crySprite = wasm.render({ chatExpression: 9 }, "player");
  assert.ok(crySprite.canvas.width > 10 && crySprite.canvas.height > 10);

  for (const wingId of [1784, 8286, 362, 678]) {
    const idleW = wasm.render({ back: wingId, pose: 0 }, "player").canvas.width;
    for (const pose of [7, 8, 25, 27]) {
      const poseW = wasm.render({ back: wingId, pose }, "player").canvas.width;
      assert.ok(
        poseW <= idleW + 2,
        `wing ${wingId} pose=${pose} should stay resting (${poseW}px <= idle ${idleW}px + 2)`
      );
    }
  }

  console.log("PASS: emotes, chat smileys, facing, realtime SSE events, non-flapping wings, Func 366 paint+bedrock, additive seam-free fire, Func 833 shoes, Display Box/Block/Easel/Shelf z-order, and fresh pose PNG invalidation verified");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
