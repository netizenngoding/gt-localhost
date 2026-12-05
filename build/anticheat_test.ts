import { pathHitsSolid, solidAtPoint, wrenchPathBlocked } from "../server/gamePacket/anticheat";

type Tile = { fg: number; bg: number; flags: number; parentIndex: number };
const tile = (fg = 0, flags = 0): Tile => ({ fg, bg: 0, flags, parentIndex: -1 });

const defs = new Map<number, any>([
  [10, { id: 10, collisionType: 1, actionType: 0, isDoor: false }],
  [6, { id: 6, collisionType: 1, actionType: 0, isDoor: true }],
  [7, { id: 7, collisionType: 1, actionType: 0, isDoor: true }],
  [598, { id: 598, collisionType: 1, actionType: 0, isDoor: false }],
  [20, { id: 20, collisionType: 2, actionType: 14, isDoor: false }],
  [30, { id: 30, collisionType: 0, actionType: 0, isDoor: false }],
]);
const ctx: any = { itemsDb: defs };

const W = 14, H = 14;
const tiles: Tile[] = Array.from({ length: W * H }, () => tile());
for (let y = 0; y < H; y++) tiles[y * W + 5] = tile(10);
for (let x = 0; x < W; x++) { tiles[1 * W + x] = tile(10); tiles[9 * W + x] = tile(10); }
tiles[4 * W + 3] = tile(7);
tiles[4 * W + 4] = tile(598);
tiles[4 * W + 6] = tile(20);
tiles[4 * W + 7] = tile(30);
tiles[5 * W + 9] = tile(6);
const world: any = { width: W, height: H, tiles, ownerUserId: 777 };

const px = (tx: number) => tx * 32 - 10;
const py = (ty: number) => ty * 32 - 15;

let failed = 0;
function check(name: string, got: boolean, want: boolean) {
  const ok = got === want;
  if (!ok) failed++;
  console.log((ok ? "PASS " : "FAIL ") + name + " (got " + got + ", want " + want + ")");
}

check("air is walkable", solidAtPoint(ctx, world, px(3), py(6), 1), false);
check("solid wall blocks", solidAtPoint(ctx, world, px(5), py(6), 1), true);
check("main door is always walkable", solidAtPoint(ctx, world, px(9), py(5), 1), false);
check("private door is walk-through for a stranger", solidAtPoint(ctx, world, px(3), py(4), 1), false);
check("private door lets the owner through", solidAtPoint(ctx, world, px(3), py(4), 777), false);
tiles[4 * W + 3] = tile(7, 0x80);
check("public door lets anyone through", solidAtPoint(ctx, world, px(3), py(4), 1), false);
check("closed gate blocks", solidAtPoint(ctx, world, px(4), py(4), 1), true);
tiles[4 * W + 4] = tile(598, 0x40);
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
