"use strict";

// server/proton/packet.ts
var TILE_FLAG_OPEN = 64;
var TILE_FLAG_PAINT_RED = 8192;
var TILE_FLAG_PAINT_YELLOW = 16384;
var TILE_FLAG_PAINT_BLUE = 32768;
var TILE_FLAG_PAINT_MASK = TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE;
var CHAR_STATE_NOCLIP = 1 << 0;
var CHAR_STATE_DOUBLE_JUMP = 1 << 1;
var CHAR_STATE_INVISIBLE = 1 << 2;
var CHAR_STATE_NO_HANDS = 1 << 3;
var CHAR_STATE_NO_EYES = 1 << 4;
var CHAR_STATE_NO_BODY = 1 << 5;
var CHAR_STATE_DEVIL_HORNS = 1 << 6;
var CHAR_STATE_GOLDEN_HALO = 1 << 7;
var CHAR_STATE_FROZEN = 1 << 11;
var CHAR_STATE_CURSED = 1 << 12;
var CHAR_STATE_DUCT_TAPE = 1 << 13;
var CHAR_STATE_CIGAR = 1 << 14;
var CHAR_STATE_SHINING = 1 << 15;
var CHAR_STATE_ZOMBIE = 1 << 16;
var CHAR_STATE_RED_BODY = 1 << 17;
var CHAR_STATE_HAUNTED = 1 << 18;
var CHAR_STATE_GEIGER = 1 << 19;
var CHAR_STATE_SPOTLIGHT = 1 << 20;
var CHAR_STATE_SUPPORTER = 1 << 24;
var DEFAULT_SKIN_COLOR = 2190853119 >>> 0;
var ALLOWLISTED_SKIN_COLORS = [
  1348237567 >>> 0,
  // #785c50  Skin #1
  1685231359 >>> 0,
  // #967264  Skin #2
  2022356223 >>> 0,
  // #b48a78  Skin #3
  2190853119 >>> 0,
  // #c39582  Skin #4
  2527912447 >>> 0,
  // #e1ac96  Skin #5
  2864971775 >>> 0,
  // #ffc3aa  Skin #6
  3033464831 >>> 0,
  // #ffceb4  Skin #7
  3370516479 >>> 0,
  // #ffe5c8  Skin #8
  2749215231 >>> 0,
  // #b1dda3  Unlockable #9
  3317842431 >>> 0,
  // #41c2c5  Unlockable #10
  726390783 >>> 0,
  // #d74b2b  Unlockable #11
  713703935 >>> 0,
  // #418a2a  Unlockable #12
  3578898943 >>> 0,
  // #a951d5  Unlockable #13
  4042322175 >>> 0,
  // #f0f0f0  Unlockable #14
  3531226367 >>> 0,
  // #3c7ad2  Unlockable #15
  4023103999 >>> 0,
  // #b1cbef  Unlockable #16
  194314239 >>> 0,
  // #ff940b  Unlockable #17
  1345519520 >>> 0,
  // #ff3250 @ 63% alpha  Unlockable #18 (translucent, like the planner)
  // Legacy palette values still saved on older accounts; accepted so re-picking keeps working.
  1365014783 >>> 0,
  1668454399 >>> 0,
  2039133695 >>> 0,
  2190853375 >>> 0,
  2544624127 >>> 0,
  2865037311 >>> 0,
  3016687359 >>> 0,
  3370582015 >>> 0,
  2749215487 >>> 0,
  3334619647 >>> 0,
  709613567 >>> 0,
  713638399 >>> 0,
  3548003839 >>> 0,
  1093379071 >>> 0,
  1345519615 >>> 0,
  // #ff3250 opaque (pre-translucency pick)
  852121599 >>> 0,
  // #57ca32 stock supporter green
  1348236543 >>> 0,
  1685230335 >>> 0,
  2022353151 >>> 0,
  2190853119 >>> 0,
  2527838207 >>> 0,
  2864831487 >>> 0,
  3033328383 >>> 0,
  3370254335 >>> 0,
  713704959 >>> 0,
  852123647 >>> 0,
  2749168127 >>> 0,
  726392831 >>> 0,
  1345523711 >>> 0,
  3317891071 >>> 0,
  3563862271 >>> 0,
  4006130431 >>> 0,
  8978431 >>> 0,
  924106384 >>> 0
];

// server/gamePacket/anticheat.ts
var GATE_IDS = /* @__PURE__ */ new Set([598, 4352, 4710, 4744, 6104, 10060]);
function solidAtPoint(ctx2, world2, px2, py2, uid = 0) {
  const tx = Math.floor((px2 + 10) / 32);
  const ty = Math.floor((py2 + 15) / 32);
  if (tx < 0 || ty < 0 || tx >= world2.width || ty >= world2.height) return false;
  const tile2 = world2.tiles[ty * world2.width + tx];
  if (!tile2?.fg) return false;
  const def = ctx2.itemsDb.get(tile2.fg);
  if (!def) return true;
  if (def.isDoor || tile2.fg === 6) return false;
  if (GATE_IDS.has(tile2.fg) || def.actionType === 9) return (tile2.flags & TILE_FLAG_OPEN) === 0;
  if (def.actionType === 14 || def.collisionType === 0) return false;
  return true;
}
function pathHitsSolid(ctx2, world2, x0, y0, x1, y1, uid = 0) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / 8));
  let sawFree = false;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const blocked = solidAtPoint(ctx2, world2, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, uid);
    if (!blocked) sawFree = true;
    else if (sawFree) return true;
  }
  return false;
}
function wrenchPathBlocked(world2, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / steps);
    const y = Math.round(y0 + (y1 - y0) * i / steps);
    if (x === x0 && y === y0 || x === x1 && y === y1) continue;
    if (world2.tiles[y * world2.width + x]?.fg) return true;
  }
  return false;
}

// build/anticheat_test.ts
var tile = (fg = 0, flags = 0) => ({ fg, bg: 0, flags, parentIndex: -1 });
var defs = /* @__PURE__ */ new Map([
  [10, { id: 10, collisionType: 1, actionType: 0, isDoor: false }],
  [6, { id: 6, collisionType: 1, actionType: 0, isDoor: true }],
  [7, { id: 7, collisionType: 1, actionType: 0, isDoor: true }],
  [598, { id: 598, collisionType: 1, actionType: 0, isDoor: false }],
  [20, { id: 20, collisionType: 2, actionType: 14, isDoor: false }],
  [30, { id: 30, collisionType: 0, actionType: 0, isDoor: false }]
]);
var ctx = { itemsDb: defs };
var W = 14;
var H = 14;
var tiles = Array.from({ length: W * H }, () => tile());
for (let y = 0; y < H; y++) tiles[y * W + 5] = tile(10);
for (let x = 0; x < W; x++) {
  tiles[1 * W + x] = tile(10);
  tiles[9 * W + x] = tile(10);
}
tiles[4 * W + 3] = tile(7);
tiles[4 * W + 4] = tile(598);
tiles[4 * W + 6] = tile(20);
tiles[4 * W + 7] = tile(30);
tiles[5 * W + 9] = tile(6);
var world = { width: W, height: H, tiles, ownerUserId: 777 };
var px = (tx) => tx * 32 - 10;
var py = (ty) => ty * 32 - 15;
var failed = 0;
function check(name, got, want) {
  const ok = got === want;
  if (!ok) failed++;
  console.log((ok ? "PASS " : "FAIL ") + name + " (got " + got + ", want " + want + ")");
}
check("air is walkable", solidAtPoint(ctx, world, px(3), py(6), 1), false);
check("solid wall blocks", solidAtPoint(ctx, world, px(5), py(6), 1), true);
check("main door is always walkable", solidAtPoint(ctx, world, px(9), py(5), 1), false);
check("private door is walk-through for a stranger", solidAtPoint(ctx, world, px(3), py(4), 1), false);
check("private door lets the owner through", solidAtPoint(ctx, world, px(3), py(4), 777), false);
tiles[4 * W + 3] = tile(7, 128);
check("public door lets anyone through", solidAtPoint(ctx, world, px(3), py(4), 1), false);
check("closed gate blocks", solidAtPoint(ctx, world, px(4), py(4), 1), true);
tiles[4 * W + 4] = tile(598, 64);
check("open gate is passable", solidAtPoint(ctx, world, px(4), py(4), 1), false);
check("platform is passable", solidAtPoint(ctx, world, px(6), py(4), 1), false);
check("liquids/pass-through are walkable", solidAtPoint(ctx, world, px(7), py(4), 1), false);
check("tunnelling through the wall is caught", pathHitsSolid(ctx, world, px(3), py(6), px(8), py(6), 1), true);
check("short clear step is allowed", pathHitsSolid(ctx, world, px(3), py(6), px(4), py(6), 1), false);
check("jump beside the wall is allowed", pathHitsSolid(ctx, world, px(1), py(6), px(1), py(3), 1), false);
check("falling through the floor is caught", pathHitsSolid(ctx, world, px(3), py(6), px(3), py(10), 1), true);
check("jumping through the ceiling is caught", pathHitsSolid(ctx, world, px(3), py(6), px(3), py(0), 1), true);
check("wrench through the wall is blocked", wrenchPathBlocked(world, 3, 6, 8, 6), true);
check("wrench adjacent is allowed", wrenchPathBlocked(world, 3, 6, 4, 6), false);
check("wrench across clear air is allowed", wrenchPathBlocked(world, 1, 6, 4, 6), false);
console.log(failed === 0 ? "\nALL ANTICHEAT TESTS PASSED" : "\n" + failed + " TEST(S) FAILED");
process.exit(failed === 0 ? 0 : 1);
