import fs from "node:fs";
import path from "node:path";
import { createCanvas, ImageData, loadImage, type Canvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { ServerContext } from "../database/context";
import { getClothingVector, type PlayerSession } from "../database/peer";
import { DISCORD_ICON_ITEM_ID } from "../database/items";
import type { DecodedRtFont, DecodedSheet, RawItemSpriteMeta } from "../items/iconRenderer";
import { getWasmAvatarRenderer, type WasmAvatarRenderer } from "./wasm_avatar_renderer";
import {
  TILE_FLAG_BURNT,
  TILE_FLAG_FLIPPED,
  TILE_FLAG_GLUE,
  TILE_FLAG_LOCKED,
  TILE_FLAG_OPEN,
  TILE_FLAG_PAINT_BLUE,
  TILE_FLAG_PAINT_RED,
  TILE_FLAG_PAINT_YELLOW,
  TILE_FLAG_PUBLIC,
  TILE_FLAG_SEED,
  TILE_FLAG_WATER,
  type WorldTile,
} from "../proton/packet";
import { getWorldLockTile, type WorldInstance } from "../database/world";
import { assignmentOf, rankDef, rankOf } from "../ranks";
import { discordConfigured, discordStatus, sendWorldRenderToDiscord } from "../discord/service";
import { OnConsoleMessage, OnDialogRequest } from "../onVariant";
import { DialogBuilder } from "../tools/create_dialog";

/**
 * /renderworld — 100% native, VFS-backed world renderer verified directly
 * against upstream.wasm (WorldRenderer 5029/4240, RenderTile 886/887/2432,
 * AutoTile 812/1726/2424/2425/2426, Water/Fire 1727, Weather 960/5411/1931/
 * 705/2795, RTFont 4429) and VFS assets in data/client/parts/.
 * Zero static or manually-authored image assets.
 */

const OUT_W = 1600;
const OUT_H = 960;
const TILE_PX = 32;
const RENDER_COOLDOWN_MS = 60 * 1000;
const WORLD_RENDER_ICON = 656;

/** Shown in the console while the picture is being rendered. */
export const WORLD_RENDER_MESSAGE =
  "`oRendering world into a picture. It might take a few minutes, keep playing and we'll let you know when it's ready.``";

import {
  getRenderWorldSeq,
  notifyRenderWorldDirty,
  subscribeRenderWorldEvents,
} from "./render_events";

export { getRenderWorldSeq, notifyRenderWorldDirty, subscribeRenderWorldEvents };

const lastRenderMs = new WeakMap<PlayerSession, number>();

const sheetCanvasCache = new Map<string, Canvas | null>();
let sheetCanvasPixels = 0;
const MAX_SHEET_CACHE_PIXELS = 6_000_000; // ~24 MB RGBA ceiling across cached sheet canvases
const cellCanvasCache = new Map<string, Canvas | null>();
const tintedCanvasCache = new Map<string, Canvas>();
const shadowCanvasCache = new Map<string, Canvas>();

// Exact 256-entry 8-neighbor auto-tiler LUT extracted directly from upstream.wasm Func 1726
// Bit layout: 0=N, 1=NE, 2=E, 3=SE, 4=S, 5=SW, 6=W, 7=NW
const LUT256 = new Uint8Array([
  12, 11, 12, 11, 29, 43, 29, 7, 12, 11, 12, 11, 29, 43, 29, 7,
  10, 9, 10, 9, 45, 33, 45, 32, 10, 9, 10, 9, 5, 31, 5, 3,
  12, 11, 12, 11, 29, 43, 29, 7, 12, 11, 12, 11, 29, 43, 29, 7,
  10, 9, 10, 9, 45, 33, 45, 32, 10, 9, 10, 9, 5, 31, 5, 3,
  30, 44, 30, 44, 28, 42, 28, 40, 30, 44, 30, 44, 28, 42, 28, 40,
  46, 36, 46, 36, 39, 27, 39, 24, 46, 36, 46, 36, 37, 26, 37, 19,
  30, 44, 30, 44, 28, 42, 28, 40, 30, 44, 30, 44, 28, 42, 28, 40,
  6, 34, 6, 34, 38, 25, 38, 21, 6, 34, 6, 34, 1, 17, 1, 13,
  12, 11, 12, 11, 29, 43, 29, 7, 12, 11, 12, 11, 29, 43, 29, 7,
  10, 9, 10, 9, 45, 33, 45, 32, 10, 9, 10, 9, 5, 31, 5, 3,
  12, 11, 12, 11, 29, 43, 29, 7, 12, 11, 12, 11, 29, 43, 29, 7,
  10, 9, 10, 9, 45, 33, 45, 32, 10, 9, 10, 9, 5, 31, 5, 3,
  30, 8, 30, 8, 28, 41, 28, 2, 30, 8, 30, 8, 28, 41, 28, 2,
  46, 35, 46, 35, 39, 23, 39, 18, 46, 35, 46, 35, 37, 22, 37, 15,
  30, 8, 30, 8, 28, 41, 28, 2, 30, 8, 30, 8, 28, 41, 28, 2,
  6, 4, 6, 4, 38, 20, 38, 16, 6, 4, 6, 4, 1, 14, 1, 0,
]);

// Exact 16-entry 4-neighbor LUT from upstream.wasm Func 2424 (mem[0x5a610])
// Bits: 3=R, 2=B, 1=L, 0=T
const LUT16 = new Uint8Array([12, 11, 15, 8, 10, 9, 6, 4, 14, 7, 13, 2, 5, 3, 1, 0]);

// Tree fruit offsets from upstream.wasm Func 4240:4380..4393 (32px tile coords)
const FRUIT_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [10, 3],
  [22, 3],
  [4, 14],
  [15, 14],
  [28, 14],
];

// WeatherTypes.yaml ID -> WeatherRenderers/*.xml mapping for XML-driven weathers
const XML_WEATHER_NAMES: Record<number, string> = {
  74: "EnchantedLock",
  75: "RoyalEnchantedLock",
  76: "NeptunesAtlantis",
  77: "PinuskisPetalPurrfectHaven",
  78: "CandyLandBlast",
  79: "DraconicDragonsKeep",
  80: "EmeraldCity",
  81: "RealmOfTheAncestors",
  83: "SouthPoleWinterFest",
};

function boundCache<K, V>(cache: Map<K, V>, max: number): void {
  while (cache.size > max) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function sheetToCanvas(sheet: DecodedSheet): Canvas {
  const c = createCanvas(sheet.width, sheet.height);
  const g = c.getContext("2d");
  const px = new Uint8ClampedArray(sheet.rgba.buffer, sheet.rgba.byteOffset, sheet.rgba.length);
  g.putImageData(new ImageData(px, sheet.width, sheet.height), 0, 0);
  return c;
}

function setSheetCache(key: string, canvas: Canvas | null): void {
  const prev = sheetCanvasCache.get(key);
  if (prev) {
    sheetCanvasPixels -= prev.width * prev.height;
    sheetCanvasCache.delete(key);
  }
  sheetCanvasCache.set(key, canvas);
  if (canvas) sheetCanvasPixels += canvas.width * canvas.height;
  while (sheetCanvasCache.size > 32 || sheetCanvasPixels > MAX_SHEET_CACHE_PIXELS) {
    const oldest = sheetCanvasCache.keys().next().value;
    if (oldest === undefined) break;
    const oldVal = sheetCanvasCache.get(oldest);
    if (oldVal) sheetCanvasPixels -= oldVal.width * oldVal.height;
    sheetCanvasCache.delete(oldest);
  }
}

function getVfsCanvas(ctx: ServerContext, vfsPath: string): Canvas | null {
  if (sheetCanvasCache.has(vfsPath)) return sheetCanvasCache.get(vfsPath) || null;
  const tex = ctx.itemIcons.getPackedTexture(vfsPath);
  const canvas = tex ? sheetToCanvas(tex) : null;
  setSheetCache(vfsPath, canvas);
  return canvas;
}

function getVfsOrigCanvas(ctx: ServerContext, vfsPath: string): Canvas | null {
  const cacheKey = `orig:${vfsPath}`;
  if (sheetCanvasCache.has(cacheKey)) return sheetCanvasCache.get(cacheKey) || null;
  const tex = ctx.itemIcons.getPackedTexture(vfsPath);
  if (!tex) {
    setSheetCache(cacheKey, null);
    return null;
  }
  const ow = tex.origWidth ?? tex.width;
  const oh = tex.origHeight ?? tex.height;
  let canvas: Canvas;
  if (ow === tex.width && oh === tex.height) {
    canvas = sheetToCanvas(tex);
  } else {
    canvas = createCanvas(ow, oh);
    const cropped = Buffer.allocUnsafe(ow * oh * 4);
    for (let y = 0; y < oh; y++) {
      tex.rgba.copy(cropped, y * ow * 4, y * tex.width * 4, y * tex.width * 4 + ow * 4);
    }
    const px = new Uint8ClampedArray(cropped.buffer, cropped.byteOffset, cropped.length);
    canvas.getContext("2d").putImageData(new ImageData(px, ow, oh), 0, 0);
  }
  setSheetCache(cacheKey, canvas);
  return canvas;
}

function getSheetCellCanvas(
  ctx: ServerContext,
  vfsPath: string,
  cellX: number,
  cellY: number,
  cellW = 32,
  cellH = 32
): Canvas | null {
  const key = `${vfsPath}:${cellW}x${cellH}:${cellX},${cellY}`;
  if (cellCanvasCache.has(key)) return cellCanvasCache.get(key) || null;
  const sheet = getVfsCanvas(ctx, vfsPath);
  if (!sheet) {
    cellCanvasCache.set(key, null);
    return null;
  }
  const sx = cellX * cellW;
  const sy = cellY * cellH;
  if (sx < 0 || sy < 0 || sx + cellW > sheet.width || sy + cellH > sheet.height) {
    cellCanvasCache.set(key, null);
    return null;
  }
  const sg = sheet.getContext("2d");
  const imgData = sg.getImageData(sx, sy, cellW, cellH);
  let hasAlpha = false;
  for (let i = 3; i < imgData.data.length; i += 4) {
    if (imgData.data[i] > 0) {
      hasAlpha = true;
      break;
    }
  }
  if (!hasAlpha) {
    cellCanvasCache.set(key, null);
    return null;
  }
  const out = createCanvas(cellW, cellH);
  out.getContext("2d").putImageData(imgData, 0, 0);
  cellCanvasCache.set(key, out);
  boundCache(cellCanvasCache, 4096);
  return out;
}

function getItemCellCanvas(
  ctx: ServerContext,
  meta: RawItemSpriteMeta,
  dx: number,
  dy: number
): Canvas | null {
  const tex = meta.texture || "game/tiles_page1.rttex";
  return getSheetCellCanvas(ctx, tex, meta.tx + dx, meta.ty + dy, 32, 32);
}

function getItemIconCanvas(ctx: ServerContext, itemId: number): Canvas | null {
  const key = `icon:${itemId}`;
  if (cellCanvasCache.has(key)) return cellCanvasCache.get(key) || null;
  const rgba = ctx.itemIcons.getIconRgba(itemId);
  if (!rgba) {
    cellCanvasCache.set(key, null);
    return null;
  }
  const out = createCanvas(32, 32);
  const px = new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length);
  out.getContext("2d").putImageData(new ImageData(px, 32, 32), 0, 0);
  cellCanvasCache.set(key, out);
  boundCache(cellCanvasCache, 4096);
  return out;
}

function tintCanvas(src: Canvas, keyTag: string, r: number, g: number, b: number, a = 255): Canvas {
  if (r === 255 && g === 255 && b === 255 && a === 255) return src;
  const key = `${keyTag}:${r},${g},${b},${a}`;
  const cached = tintedCanvasCache.get(key);
  if (cached) return cached;
  const out = createCanvas(src.width, src.height);
  const og = out.getContext("2d");
  const img = src.getContext("2d").getImageData(0, 0, src.width, src.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    d[i] = (d[i] * r) >> 8;
    d[i + 1] = (d[i + 1] * g) >> 8;
    d[i + 2] = (d[i + 2] * b) >> 8;
    if (a < 255) d[i + 3] = (d[i + 3] * a) >> 8;
  }
  og.putImageData(img, 0, 0);
  tintedCanvasCache.set(key, out);
  boundCache(tintedCanvasCache, 2048);
  return out;
}

function silhouetteShadow(src: Canvas, keyTag: string): Canvas {
  const cached = shadowCanvasCache.get(keyTag);
  if (cached) return cached;
  const out = createCanvas(src.width, src.height);
  const img = src.getContext("2d").getImageData(0, 0, src.width, src.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    d[i] = 0;
    d[i + 1] = 0;
    d[i + 2] = 0;
    d[i + 3] = (d[i + 3] * 128) >> 8;
  }
  out.getContext("2d").putImageData(img, 0, 0);
  shadowCanvasCache.set(keyTag, out);
  boundCache(shadowCanvasCache, 2048);
  return out;
}

function paintRgbFromFlags(flags: number): [number, number, number] | null {
  const p = flags & (TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE);
  if (p === 0) return null;
  if ((p & (TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_YELLOW)) === (TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_YELLOW)) {
    return (p & TILE_FLAG_PAINT_BLUE) !== 0 ? [60, 60, 60] : [255, 255, 60]; // Charcoal vs Yellow
  }
  return [
    (p & TILE_FLAG_PAINT_RED) !== 0 ? 255 : 60,
    (p & TILE_FLAG_PAINT_YELLOW) !== 0 ? 255 : 60,
    (p & TILE_FLAG_PAINT_BLUE) !== 0 ? 255 : 60,
  ];
}

function unpackArgb(argb: number): [number, number, number] {
  return [(argb >>> 16) & 0xff, (argb >>> 8) & 0xff, argb & 0xff];
}

function getSeedIconCanvas(ctx: ServerContext, meta: RawItemSpriteMeta): Canvas | null {
  const key = `seedicon:${meta.id}`;
  if (cellCanvasCache.has(key)) return cellCanvasCache.get(key) || null;
  const baseCell = getSheetCellCanvas(ctx, "game/seed.rttex", meta.seedBase & 15, 0, 16, 16);
  const overCell = getSheetCellCanvas(ctx, "game/seed.rttex", meta.seedOverlay & 15, 1, 16, 16);
  if (!baseCell && !overCell) {
    cellCanvasCache.set(key, null);
    return null;
  }
  const out = createCanvas(16, 16);
  const og = out.getContext("2d");
  const [r1, g1, b1] = unpackArgb(meta.seedColor);
  const [r2, g2, b2] = unpackArgb(meta.seedColor2);
  if (baseCell) og.drawImage(tintCanvas(baseCell, `seed1:${meta.id}`, r1, g1, b1), 0, 0, 16, 16);
  if (overCell) og.drawImage(tintCanvas(overCell, `seed2:${meta.id}`, r2, g2, b2, 153), 0, 0, 16, 16);
  cellCanvasCache.set(key, out);
  boundCache(cellCanvasCache, 4096);
  return out;
}

function getDropRenderInfo(
  ctx: ServerContext,
  itemId: number
): { canvas: Canvas; scaleMult: number } | null {
  const meta = ctx.itemIcons.getItemSpriteMeta(itemId);
  if (!meta || meta.name === "Unavailable Item") return null;
  if (meta.actionType === 19) {
    const seed = getSeedIconCanvas(ctx, meta);
    if (seed) return { canvas: seed, scaleMult: 0.5 };
  }
  if (meta.actionType === 20 || meta.actionType === 107) {
    const cleanTex = (meta.texture || "")
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/^game\//i, "");
    if (cleanTex.endsWith(".rttex") && !cleanTex.endsWith("_icon.rttex")) {
      const iconPath = `game/${cleanTex.slice(0, -6)}_icon.rttex`;
      // Func 833: shoes (actionType=20, clothingType=3) double cy (ty * 2) in *_icon.rttex
      const iconCell =
        meta.actionType === 20 && meta.clothingType === 3
          ? getSheetCellCanvas(ctx, iconPath, meta.tx, meta.ty * 2, 32, 32) ??
            getSheetCellCanvas(ctx, iconPath, meta.tx, meta.ty, 32, 32)
          : getSheetCellCanvas(ctx, iconPath, meta.tx, meta.ty, 32, 32);
      if (iconCell) return { canvas: iconCell, scaleMult: 0.5 };
      const bodyCell = getItemCellCanvas(ctx, meta, 0, 0);
      if (bodyCell) return { canvas: bodyCell, scaleMult: 0.5 };
    }
  }
  const ic = getItemIconCanvas(ctx, itemId);
  return ic ? { canvas: ic, scaleMult: 0.5 } : null;
}

function getDropVisualCanvas(ctx: ServerContext, itemId: number): Canvas | null {
  return getDropRenderInfo(ctx, itemId)?.canvas ?? null;
}

// Exact pickup_box column table from upstream.wasm Func 1095 (mem[370688])
const PICKUP_BOX_BY_ACTION = [
  0, 0, 0, 6, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 3, 8,
] as const;

function getDropPickupBoxCol(actionType: number): number {
  if (actionType >= 0 && actionType < PICKUP_BOX_BY_ACTION.length) {
    return PICKUP_BOX_BY_ACTION[actionType];
  }
  return actionType === 220 ? 4 : 0;
}

// Exact Display Block (2946) item-type tint table from upstream.wasm Func 913 + Func 886:628 (mem[0x5a8c0])
const DISPLAY_BLOCK_TINTS: ReadonlyArray<readonly [number, number, number]> = [
  [0x7c, 0xbb, 0xd4], // 0: #7cbbd4 (blocks/default)
  [0xd4, 0xc9, 0x7c], // 1: #d4c97c (actionType 18 background)
  [0xff, 0x12, 0x17], // 2: #ff1217
  [0x96, 0xd4, 0x7c], // 3: #96d47c (actionType 19 seed)
  [0xff, 0xeb, 0x16], // 4: #ffeb16 (actionType 220)
  [0xbb, 0x7c, 0xd4], // 5: #bb7cd4 (actionType 8 consumable)
  [0xfc, 0x90, 0x46], // 6: #fc9046 (actionType 3 lock)
  [0xa1, 0xa1, 0xa1], // 7: #a1a1a1 (actionType 37 crystal)
];

// visualEffect=26 uses an additional sprite-sheet row in the static RenderWorld too.
// Steam machines use that row for their mechanical pieces (e.g. Steam Revolver levers,
// piston rods and bellows rails); omitting it leaves the base tile looking incomplete.
export function hasVisualEffectSublayer(itemId: number, visualEffect: number, tileFlags = 0): boolean {
  if (visualEffect !== 26) return false;
  // Steam Spikes (3772) only shows its white spike row when 0x40 is set (spikes raised).
  // Keep the sublayer for other visualEffect=26 machines regardless of their state flag.
  return itemId !== 3772 || (tileFlags & TILE_FLAG_OPEN) !== 0;
}

export function hasOpenStateSpriteFrame(itemId: number, actionType: number): boolean {
  // Steam Spikes' actionType=45 dx+1 frame at atlas cell (3,8) is an Atomic Fireball.
  // The real raised-spike art is the separate visualEffect=26 row at cell (2,9).
  return itemId !== 3772 && [2, 9, 13, 26, 31, 45, 51, 56, 77, 126].includes(actionType);
}

function getDisplayBlockTintRgb(
  ctx: ServerContext,
  displayedItemId: number
): readonly [number, number, number] {
  if (displayedItemId <= 0) return [255, 255, 255];
  const meta = ctx.itemIcons.getItemSpriteMeta(displayedItemId);
  if (!meta) return [255, 255, 255];
  let act = meta.actionType;
  if (act > 20) {
    if (act === 107) {
      // Func 913:13..35 loops via item 34 (actionType 20 -> palette 8 -> white)
      act = ctx.itemIcons.getItemSpriteMeta(34)?.actionType ?? 20;
    } else if (act === 37) {
      return DISPLAY_BLOCK_TINTS[7];
    } else if (act === 220) {
      return DISPLAY_BLOCK_TINTS[4];
    } else {
      return DISPLAY_BLOCK_TINTS[0];
    }
  }
  const idx = getDropPickupBoxCol(act);
  return idx <= 7 ? DISPLAY_BLOCK_TINTS[idx] : [255, 255, 255];
}

function getDropPickupBox(ctx: ServerContext, itemId: number): Canvas | null {
  const meta = ctx.itemIcons.getItemSpriteMeta(itemId);
  if (!meta) return null;
  if (meta.actionType === 4 || meta.actionType === 19 || itemId === 2034 || itemId === 2036) {
    return null;
  }
  const boxCol = getDropPickupBoxCol(meta.actionType);
  return getSheetCellCanvas(ctx, "game/pickup_box.rttex", boxCol, 0, 20, 20);
}

function worldOwnerId(world: WorldInstance): number {
  if (world.ownerUserId) return world.ownerUserId;
  const lock = getWorldLockTile(world);
  return lock?.extra?.kind === "lock" ? lock.extra.ownerUserId : 0;
}

function isMannequinCustomized(tile: WorldTile): boolean {
  const ex = tile.extra;
  if (!ex || ex.kind !== "mannequin") return false;
  if (
    ex.hair ||
    ex.shirt ||
    ex.pants ||
    ex.feet ||
    ex.face ||
    ex.hand ||
    ex.back ||
    ex.mask ||
    ex.neck
  ) {
    return true;
  }
  if (ex.pose && ex.pose !== 0) return true;
  if (ex.skinColor && ex.skinColor !== 0 && ex.skinColor !== 0xe6e6e6ff) return true;
  if (ex.expression && ex.expression !== 0 && ex.expression !== 25) return true;
  return false;
}

// --- WASM-Verified Auto-Tiling (Func 812 / 1726 / 2424 / 2425 / 2426) ------

function isCaveDirtGroup(id: number): boolean {
  return id === 3572 || (id >= 3580 && id <= 3584) || id === 3586;
}

function isBedrockGroup(id: number): boolean {
  return id === 8 || id === 3760;
}

function neighborMatches(
  world: WorldInstance,
  selfId: number,
  nx: number,
  ny: number,
  isBg: boolean,
  outOfBoundsMatches: boolean
): boolean {
  if (nx < 0 || nx >= world.width || ny < 0 || ny >= world.height) return outOfBoundsMatches;
  const nt = world.tiles[ny * world.width + nx];
  if (!nt) return outOfBoundsMatches;
  const nid = isBg ? nt.bg : nt.fg;
  if (nid === 0) return false;
  if (!isBg && (nid & 1) !== 0) return false; // odd = seed never merges
  // Block Glue (upstream.wasm Func 1726/2424/2425/2426): any non-empty,
  // non-seed glued neighbor matches unconditionally so adjacent blocks attach to it.
  if ((nt.flags & TILE_FLAG_GLUE) !== 0) return true;
  if (selfId === 3564) {
    if (isCaveDirtGroup(nid)) return true;
  }
  if (isBedrockGroup(selfId) && isBedrockGroup(nid)) return true;
  return nid === selfId;
}

function computeSpreadOffset(
  world: WorldInstance,
  x: number,
  y: number,
  selfId: number,
  meta: Pick<RawItemSpriteMeta, "spreadType">,
  isBg: boolean
): [number, number] {
  const sp = meta.spreadType;
  if (sp === 2) {
    // 47-tile 8-neighbor auto-tiler (Func 1726) + Block Glue isolation
    const n = neighborMatches(world, selfId, x, y - 1, isBg, true);
    const e = neighborMatches(world, selfId, x + 1, y, isBg, true);
    const s = neighborMatches(world, selfId, x, y + 1, isBg, true);
    const w = neighborMatches(world, selfId, x - 1, y, isBg, true);
    const ne = n && e && neighborMatches(world, selfId, x + 1, y - 1, isBg, true);
    const se = s && e && neighborMatches(world, selfId, x + 1, y + 1, isBg, true);
    const sw = s && w && neighborMatches(world, selfId, x - 1, y + 1, isBg, true);
    const nw = n && w && neighborMatches(world, selfId, x - 1, y - 1, isBg, true);
    const mask =
      (n ? 1 : 0) |
      (ne ? 2 : 0) |
      (e ? 4 : 0) |
      (se ? 8 : 0) |
      (s ? 16 : 0) |
      (sw ? 32 : 0) |
      (w ? 64 : 0) |
      (nw ? 128 : 0);
    const cell = LUT256[mask];
    return [cell & 7, cell >> 3];
  }
  if (sp === 5) {
    // 16-tile 4-neighbor auto-tiler (Func 2424 -> mem[0x5a610])
    const t = neighborMatches(world, selfId, x, y - 1, isBg, true) ? 1 : 0;
    const l = neighborMatches(world, selfId, x - 1, y, isBg, true) ? 2 : 0;
    const b = neighborMatches(world, selfId, x, y + 1, isBg, true) ? 4 : 0;
    const r = neighborMatches(world, selfId, x + 1, y, isBg, true) ? 8 : 0;
    const cell = LUT16[t | l | b | r];
    return [cell & 7, cell >> 3];
  }
  if (sp === 3) {
    // Horizontal L/R auto-tiler (Func 2426)
    const hasL = neighborMatches(world, selfId, x - 1, y, isBg, true);
    const hasR = neighborMatches(world, selfId, x + 1, y, isBg, true);
    const idx = hasL ? (hasR ? 1 : 2) : hasR ? 0 : 3;
    return [idx, 0];
  }
  if (sp === 7) {
    // Vertical T/B auto-tiler (Func 2425)
    const hasT = neighborMatches(world, selfId, x, y - 1, isBg, true);
    const hasB = neighborMatches(world, selfId, x, y + 1, isBg, true);
    const idx = hasT ? (hasB ? 1 : 2) : hasB ? 0 : 3;
    return [idx, 0];
  }
  if (sp === 6) {
    // Deterministic 0..3 texture variant (Func 886:838..848)
    const seed = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    const v = (((seed * 214013 + 2531011) >>> 16) & 3);
    return [v, 0];
  }
  if (sp === 20) {
    return [x & 1, 0];
  }
  return [0, 0];
}

/** Steam Tubes use a separate 47-cell frame atlas starting one cell after their pipe sprite. */
export function computeSteamTubeFrameOffset(world: WorldInstance, x: number, y: number): [number, number] {
  return computeSpreadOffset(world, x, y, 3260, { spreadType: 2 }, false);
}

function computeOverlayBitmask47(
  world: WorldInstance,
  x: number,
  y: number,
  flagMask: number,
  oobMatches: boolean
): [number, number] {
  const hasFlag = (nx: number, ny: number): boolean => {
    if (nx < 0 || nx >= world.width || ny < 0 || ny >= world.height) return oobMatches;
    return ((world.tiles[ny * world.width + nx]?.flags ?? 0) & flagMask) !== 0;
  };
  const n = hasFlag(x, y - 1);
  const e = hasFlag(x + 1, y);
  const s = hasFlag(x, y + 1);
  const w = hasFlag(x - 1, y);
  const ne = n && e && hasFlag(x + 1, y - 1);
  const se = s && e && hasFlag(x + 1, y + 1);
  const sw = s && w && hasFlag(x - 1, y + 1);
  const nw = n && w && hasFlag(x - 1, y - 1);
  const mask =
    (n ? 1 : 0) |
    (ne ? 2 : 0) |
    (e ? 4 : 0) |
    (se ? 8 : 0) |
    (s ? 16 : 0) |
    (sw ? 32 : 0) |
    (w ? 64 : 0) |
    (nw ? 128 : 0);
  const cell = LUT256[mask];
  return [cell & 7, cell >> 3];
}

// --- Native Weather Backdrop (Func 960 / 5411 / 1931 / 705 / 2795 / XML) ----

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function drawTiledParallaxLayer(
  g: SKRSContext2D,
  tex: Canvas | null,
  bottomY: number,
  scale: number,
  alpha = 1
): void {
  if (!tex) return;
  const dw = tex.width * scale;
  const dh = tex.height * scale;
  const topY = bottomY - dh;
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  for (let x = 0; x < OUT_W + dw; x += dw) {
    g.drawImage(tex, x, topY, dw, dh);
  }
  g.restore();
}

function renderCloudsBand(
  g: SKRSContext2D,
  cloudTex: Canvas | null,
  clouds: Array<{ x: number; y: number; z: number }>,
  zMin: number,
  zMax: number,
  depthSkyTint: boolean
): void {
  if (!cloudTex) return;
  for (const c of clouds) {
    if (c.z < zMin || c.z >= zMax) continue;
    const dw = cloudTex.width * c.z;
    const dh = cloudTex.height * c.z;
    let src = cloudTex;
    if (depthSkyTint) {
      // WASM Func 705: distant clouds tint toward sky RGB(96,215,242) with quantized cache keys
      const q = Math.round(c.z * 20) / 20;
      const cr = Math.min(255, Math.round(96 + 159 * q));
      const cg = Math.min(255, Math.round(215 + 40 * q));
      const cb = Math.min(255, Math.round(242 + 13 * q));
      src = tintCanvas(cloudTex, `cldz:${q}`, cr, cg, cb);
    }
    g.save();
    g.globalAlpha = Math.max(0.05, Math.min(1, c.z));
    g.drawImage(src, c.x, c.y, dw, dh);
    g.restore();
  }
}

function renderXmlWeather(
  ctx: ServerContext,
  g: SKRSContext2D,
  xmlName: string,
  pass: "RenderBackground" | "RenderForeground" = "RenderBackground"
): boolean {
  const raw = ctx.itemIcons.readVfsFile(`/GameData/WeatherRenderers/${xmlName}.xml`);
  if (!raw) return false;
  const xml = raw.toString("utf8");
  const sprites = new Map<string, string>();
  const spRe = /<Sprite\s+[^>]*name="([^"]+)"[^>]*fileName="([^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = spRe.exec(xml)) !== null) {
    sprites.set(m[1], m[2]);
  }
  const bgBody = /<RenderBackground>([\s\S]*?)<\/RenderBackground>/.exec(xml)?.[1] ?? "";
  const fgBody = /<RenderForeground>([\s\S]*?)<\/RenderForeground>/.exec(xml)?.[1] ?? "";
  if (pass === "RenderBackground" && !bgBody) return false;
  if (pass === "RenderForeground" && !fgBody) return true;

  let refScale = 1;
  let wrapHorizontal = false;
  const tokenRe = /<(ContextUpdate|SpriteRender)\b([\s\S]*?)(?:\/>|<\/ContextUpdate>)/g;
  const runBody = (body: string, drawSprites: boolean): void => {
    tokenRe.lastIndex = 0;
    while ((m = tokenRe.exec(body)) !== null) {
      const tag = m[1];
      const inner = m[2];
      if (tag === "ContextUpdate") {
        if (/type="ScaleScreenHeight"/.test(inner)) {
          const spName = /<Set\s+name="sprite">([^<]+)<\/Set>/.exec(inner)?.[1];
          const pad = Number(/<Set\s+name="padding">([^<]+)<\/Set>/.exec(inner)?.[1] ?? "0") || 0;
          const fn = spName ? sprites.get(spName) : undefined;
          const tex = fn ? getVfsOrigCanvas(ctx, fn) : null;
          if (tex && tex.height > 0) refScale = Math.max(0.05, OUT_H - pad) / tex.height;
        } else if (/type="ScaleScreenSize"/.test(inner)) {
          const spName = /<Set\s+name="sprite">([^<]+)<\/Set>/.exec(inner)?.[1];
          const fn = spName ? sprites.get(spName) : undefined;
          const tex = fn ? getVfsOrigCanvas(ctx, fn) : null;
          if (tex && tex.width > 0 && tex.height > 0) {
            refScale = Math.max(OUT_W / tex.width, OUT_H / tex.height);
          }
        } else if (/type="PositionParallax"/.test(inner)) {
          const wrap = /<Set\s+name="wrapHorizontal">([^<]+)<\/Set>/.exec(inner)?.[1]?.trim();
          if (wrap === "true") wrapHorizontal = true;
          else if (wrap === "false") wrapHorizontal = false;
        }
      } else if (tag === "SpriteRender" && drawSprites) {
        const name = /name="([^"]+)"/.exec(inner)?.[1];
        const fn = name ? sprites.get(name) : undefined;
        const tex = fn ? getVfsOrigCanvas(ctx, fn) : null;
        if (!tex) continue;
        const offStr = /offset="([^"]+)"/.exec(inner)?.[1] || "0, 1";
        const [oxN, oyN] = offStr.split(",").map((s) => Number(s.trim()) || 0);
        const scaleStr = /scale="([^"]+)"/.exec(inner)?.[1] || "1, 1";
        const [sxN, syN] = scaleStr.split(",").map((s) => Number(s.trim()) || 1);
        const align = /alignment="([^"]+)"/.exec(inner)?.[1] || "DOWN_LEFT";
        const blend = /blend="([^"]+)"/.exec(inner)?.[1] || "PREMULTIPLIED_ALPHA";

        const isBgSky = tex.width <= 64;
        const dw = isBgSky ? OUT_W : tex.width * refScale * sxN;
        const dh = isBgSky ? OUT_H : tex.height * refScale * syN;
        const ax = oxN * OUT_W;
        const ay = oyN * OUT_H;

        let drawX = ax;
        let drawY = ay;
        if (align === "DOWN_LEFT") {
          drawY = ay - dh;
        } else if (align === "DOWN_CENTER") {
          drawX = ax - dw / 2;
          drawY = ay - dh;
        } else if (align === "DOWN_RIGHT") {
          drawX = ax - dw;
          drawY = ay - dh;
        } else if (align === "UPPER_CENTER") {
          drawX = ax - dw / 2;
        } else if (align === "UPPER_RIGHT") {
          drawX = ax - dw;
        } else if (align === "CENTER") {
          drawX = ax - dw / 2;
          drawY = ay - dh / 2;
        }

        g.save();
        if (blend === "ADDITIVE") g.globalCompositeOperation = "lighter";
        if (!isBgSky && wrapHorizontal && dw > 0) {
          const firstX = (((drawX % dw) + dw) % dw) - dw;
          for (let tx = firstX; tx < OUT_W; tx += dw) {
            g.drawImage(tex, tx, drawY, dw, dh);
          }
        } else {
          g.drawImage(tex, drawX, drawY, dw, dh);
        }
        g.restore();
      }
    }
  };

  if (pass === "RenderForeground") {
    runBody(bgBody, false);
    runBody(fgBody, true);
  } else {
    runBody(bgBody, true);
  }
  return true;
}

interface WeatherLayerSpec {
  tex: string;
  yFrac?: number;      // off=16 (default 1.0)
  yOff?: number;       // off=24 (scaled by OUT_W * 0.001, e.g. -92 / +120)
  scale?: number;      // off=28 (multiplied by OUT_W * 0.001)
  fitHeight?: boolean; // off=91 (scale = OUT_H / tex.height)
  xFrac?: number;      // off=12 (default 0.0)
  centered?: boolean;  // off=87 (CENTER align)
  upper?: boolean;     // off=88 (UPPER_LEFT align)
  tiled?: boolean;     // off=85 (default true when !centered)
  rgba?: number;       // off=68 (r<<24 | g<<16 | b<<8 | a)
  additive?: boolean;  // off=72 == 2
  fg?: boolean;        // off=86 == 1 (drawn after world tiles/drops!)
  frame?: [number, number, number, number]; // [col, row, cols, rows]
}

function getWeatherLayerCanvas(ctx: ServerContext, layer: WeatherLayerSpec): Canvas | null {
  const raw = getVfsOrigCanvas(ctx, layer.tex);
  if (!raw) return null;
  if (!layer.frame) return raw;
  const [col, row, cols, rows] = layer.frame;
  const key = `wframe:${layer.tex}:${col},${row}/${cols}x${rows}`;
  const cached = cellCanvasCache.get(key);
  if (cached) return cached;
  const cw = Math.max(1, Math.floor(raw.width / cols));
  const ch = Math.max(1, Math.floor(raw.height / rows));
  const c = createCanvas(cw, ch);
  c.getContext("2d").drawImage(raw, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
  cellCanvasCache.set(key, c);
  boundCache(cellCanvasCache, 4096);
  return c;
}

function drawWeatherLayerSpec(ctx: ServerContext, g: SKRSContext2D, layer: WeatherLayerSpec): void {
  const raw = getWeatherLayerCanvas(ctx, layer);
  if (!raw) return;

  let src = raw;
  let alpha = 1;
  if (layer.rgba !== undefined && layer.rgba !== -1 && (layer.rgba >>> 0) !== 0xffffffff) {
    const c = layer.rgba >>> 0;
    const r = (c >>> 24) & 0xff;
    const gr = (c >>> 16) & 0xff;
    const b = (c >>> 8) & 0xff;
    const a = c & 0xff;
    alpha = a / 255;
    if (r !== 255 || gr !== 255 || b !== 255) {
      src = tintCanvas(raw, `wl:${layer.tex}:${r},${gr},${b}`, r, gr, b);
    }
  }
  if (alpha <= 0) return;

  const wUnit = OUT_W * 0.001; // 1.6 at 1600x960 (upstream.wasm Func 2836)
  const scale = layer.fitHeight
    ? OUT_H / Math.max(1, src.height)
    : wUnit * (layer.scale ?? 1.0);
  const dw = src.width * scale;
  const dh = src.height * scale;
  if (dw <= 0 || dh <= 0) return;

  const ax = (layer.xFrac ?? 0) * OUT_W;
  const ay = (layer.yFrac ?? 1.0) * OUT_H + (layer.yOff ?? 0) * wUnit;

  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  if (layer.additive) g.globalCompositeOperation = "lighter";

  const tiled = layer.tiled ?? !layer.centered;
  if (layer.centered) {
    const drawX = ax - dw / 2;
    const drawY = ay - dh / 2;
    if (tiled) {
      const firstX = (((drawX % dw) + dw) % dw) - dw;
      for (let tx = firstX; tx < OUT_W; tx += dw) {
        g.drawImage(src, tx, drawY, dw, dh);
      }
    } else {
      g.drawImage(src, drawX, drawY, dw, dh);
    }
  } else {
    const drawY = layer.upper ? ay : ay - dh;
    if (tiled) {
      const firstX = (((ax % dw) + dw) % dw) - dw;
      for (let tx = firstX; tx < OUT_W; tx += dw) {
        g.drawImage(src, tx, drawY, dw, dh);
      }
    } else {
      g.drawImage(src, ax, drawY, dw, dh);
    }
  }
  g.restore();
}

function drawWeatherScene(
  ctx: ServerContext,
  g: SKRSContext2D,
  worldName: string,
  scene: {
    skyColor?: string;
    skyTex?: string;
    stars?: boolean;
    sunTex?: string | null;
    sunYFrac?: number;
    sunScaleMult?: number;
    sunTint?: [number, number, number];
    cloudTex?: string | null;
    cloudTint?: [number, number, number];
    cloudCount?: number;
    layers?: WeatherLayerSpec[];
  },
  isForegroundPass: boolean
): void {
  if (!isForegroundPass) {
    if (scene.skyTex) {
      const sky = getVfsCanvas(ctx, scene.skyTex);
      if (sky) g.drawImage(sky, 0, 0, OUT_W, OUT_H);
      else {
        g.fillStyle = scene.skyColor ?? "#60d7f2";
        g.fillRect(0, 0, OUT_W, OUT_H);
      }
    } else {
      g.fillStyle = scene.skyColor ?? "#60d7f2";
      g.fillRect(0, 0, OUT_W, OUT_H);
    }

    if (scene.stars) {
      const rng = mulberry32(hashString(worldName + ":stars"));
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 65; i++) {
        const sx = rng() * OUT_W;
        const sy = rng() * OUT_H * 0.55;
        const sr = 1 + rng() * 1.8;
        g.globalAlpha = 0.4 + rng() * 0.6;
        g.fillRect(sx, sy, sr, sr);
      }
      g.globalAlpha = 1;
    }

    if (scene.sunTex) {
      let sun = getVfsOrigCanvas(ctx, scene.sunTex);
      if (sun) {
        if (scene.sunTint) {
          sun = tintCanvas(sun, `sun:${scene.sunTex}`, scene.sunTint[0], scene.sunTint[1], scene.sunTint[2]);
        }
        const sunScale = (OUT_W / 161 / 6) * (scene.sunScaleMult ?? 1);
        const sw = sun.width * sunScale;
        const sh = sun.height * sunScale;
        g.drawImage(sun, 0.7 * OUT_W - sw / 2, (scene.sunYFrac ?? 0.15) * OUT_H - sh / 2, sw, sh);
      }
    }

    if (scene.cloudTex) {
      let cloudTex = getVfsOrigCanvas(ctx, scene.cloudTex);
      if (cloudTex) {
        if (scene.cloudTint) {
          cloudTex = tintCanvas(
            cloudTex,
            `cloud:${scene.cloudTex}`,
            scene.cloudTint[0],
            scene.cloudTint[1],
            scene.cloudTint[2]
          );
        }
        const rng = mulberry32(hashString(worldName + ":clouds") || 0x13579bdf);
        const count = scene.cloudCount ?? 12;
        const depthTint = !scene.cloudTint && (!scene.skyTex || scene.skyColor === "#60d7f2");
        const clouds: Array<{ x: number; y: number; z: number }> = [];
        for (let i = 0; i < count; i++) {
          clouds.push({
            x: rng() * (OUT_W - 120),
            y: (0.04 + rng() * 0.25) * OUT_H,
            z: 0.25 + rng() * 0.65,
          });
        }
        clouds.sort((a, b) => a.z - b.z);
        renderCloudsBand(g, cloudTex, clouds, 0, 2, depthTint);
      }
    }
  }

  for (const layer of scene.layers ?? []) {
    if (Boolean(layer.fg) !== isForegroundPass) continue;
    drawWeatherLayerSpec(ctx, g, layer);
  }
}

function makeLayerWeatherLayers(prefix: string, layers: Array<[string, number?, number?]>): WeatherLayerSpec[] {
  return layers.map(([suffix, scale, yFrac]) => ({
    tex: `${prefix}${suffix}`,
    yFrac: yFrac ?? 1.0,
    scale: scale ?? 1.0,
    fitHeight: scale === undefined,
    tiled: true,
  }));
}

function renderDefaultStyleWeather(
  ctx: ServerContext,
  g: SKRSContext2D,
  worldName: string,
  opts: {
    skyColor?: string;
    skyTex?: string;
    sunTex?: string | null;
    sunTint?: [number, number, number] | null;
    sunYFrac?: number;
    cloudTex?: string | null;
    cloudTint?: [number, number, number] | null;
    hills3?: string | null;
    hills2?: string | null;
    hills1?: string | null;
    hillsTint?: [number, number, number] | null;
    stars?: boolean;
  }
): void {
  if (opts.skyTex) {
    const sky = getVfsCanvas(ctx, opts.skyTex);
    if (sky) {
      g.drawImage(sky, 0, 0, OUT_W, OUT_H);
    } else {
      g.fillStyle = opts.skyColor ?? "#60d7f2";
      g.fillRect(0, 0, OUT_W, OUT_H);
    }
  } else {
    g.fillStyle = opts.skyColor ?? "#60d7f2";
    g.fillRect(0, 0, OUT_W, OUT_H);
  }

  if (opts.stars) {
    const rng = mulberry32(hashString(worldName + ":stars"));
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 65; i++) {
      const sx = rng() * OUT_W;
      const sy = rng() * OUT_H * 0.55;
      const sr = 1 + rng() * 1.8;
      g.globalAlpha = 0.4 + rng() * 0.6;
      g.fillRect(sx, sy, sr, sr);
    }
    g.globalAlpha = 1;
  }

  // Sun (Func 5411:66..100 -> pos=(0.7W, 0.1H), scale=(W/161)/6 using origWidth/origHeight)
  if (opts.sunTex) {
    let sun = getVfsOrigCanvas(ctx, opts.sunTex);
    if (sun) {
      if (opts.sunTint) {
        sun = tintCanvas(sun, `sun:${opts.sunTex}`, opts.sunTint[0], opts.sunTint[1], opts.sunTint[2]);
      }
      const sunScale = OUT_W / 161 / 6;
      const sw = sun.width * sunScale;
      const sh = sun.height * sunScale;
      g.drawImage(sun, 0.7 * OUT_W, (opts.sunYFrac ?? 0.1) * OUT_H, sw, sh);
    }
  }

  // Deterministic clouds (Func 2795 -> 20 clouds, + Func 705 depth tint & alpha)
  let cloudTex = opts.cloudTex ? getVfsOrigCanvas(ctx, opts.cloudTex) : null;
  if (cloudTex && opts.cloudTint) {
    cloudTex = tintCanvas(
      cloudTex,
      `cloud:${opts.cloudTex}`,
      opts.cloudTint[0],
      opts.cloudTint[1],
      opts.cloudTint[2]
    );
  }
  const rng = mulberry32(hashString(worldName + ":clouds") || 0x13579bdf);
  const clouds: Array<{ x: number; y: number; z: number }> = [];
  if (cloudTex) {
    for (let i = 0; i < 20; i++) {
      const z = 0.16 + rng() * 0.72;
      const cx = rng() * (OUT_W - 120);
      const cy = (0.02 + rng() * 0.38) * OUT_H;
      clouds.push({ x: cx, y: cy, z });
    }
    clouds.sort((a, b) => a.z - b.z);
  }

  const hillScale = OUT_W * 0.002; // WASM Func 5411..5413: w * 0.002
  const loadHill = (fn: string | null | undefined): Canvas | null => {
    if (!fn) return null;
    const h = getVfsOrigCanvas(ctx, fn);
    if (!h) return null;
    return opts.hillsTint
      ? tintCanvas(h, `hill:${fn}`, opts.hillsTint[0], opts.hillsTint[1], opts.hillsTint[2])
      : h;
  };

  const depthSkyTint = !opts.cloudTint && (!opts.skyTex || opts.skyColor === "#60d7f2");
  renderCloudsBand(g, cloudTex, clouds, 0, 0.2, depthSkyTint);
  drawTiledParallaxLayer(g, loadHill(opts.hills3), OUT_H + 2 - 46 * hillScale, hillScale);
  renderCloudsBand(g, cloudTex, clouds, 0.2, 0.4, depthSkyTint);
  drawTiledParallaxLayer(g, loadHill(opts.hills2), OUT_H + 2 + 60 * hillScale, hillScale);
  renderCloudsBand(g, cloudTex, clouds, 0.4, 1.0, depthSkyTint);
  drawTiledParallaxLayer(g, loadHill(opts.hills1), OUT_H + 2, hillScale);
}

function renderSteampunkWeather(ctx: ServerContext, g: SKRSContext2D, isForegroundPass: boolean): void {
  drawWeatherScene(
    ctx,
    g,
    "STEAMPUNK",
    {
      skyTex: "game/bg_vd_radsky.rttex",
      skyColor: "#546e82",
      layers: [
        { tex: "game/bg_vd_stpk_layer7.rttex", yFrac: 1.0, fitHeight: true },
        { tex: "game/bg_vd_stpk_layer6.rttex", yFrac: 1.0, fitHeight: true },
        { tex: "game/bg_vd_stpk_layer5.rttex", yFrac: 1.0, fitHeight: true },
        { tex: "game/bg_vd_stpk_layer4a.rttex", yFrac: 1.0, fitHeight: true },
        { tex: "game/bg_vd_stpk_layer4b.rttex", yFrac: 1.0, fitHeight: true },
        { tex: "game/bg_vd_stpk_layer2a.rttex", yFrac: 1.0, fitHeight: true },
        { tex: "game/bg_vd_stpk_layer2b.rttex", yFrac: 1.0, fitHeight: true },
        { tex: "game/bg_vd_stpk_layer1.rttex", yFrac: 1.0, fitHeight: true },
      ],
    },
    isForegroundPass
  );
}

function renderWeatherPass(
  ctx: ServerContext,
  g: SKRSContext2D,
  world: WorldInstance,
  isForegroundPass: boolean
): void {
  const wid = world.weatherId | 0;
  const xmlName = XML_WEATHER_NAMES[wid];
  if (xmlName && renderXmlWeather(ctx, g, xmlName, isForegroundPass ? "RenderForeground" : "RenderBackground")) {
    return;
  }

  switch (wid) {
    case 1: // SUNSET
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/sunset.rttex",
          sunTex: "game/sun.rttex",
          sunTint: [255, 195, 150],
          sunYFrac: 0.22,
          cloudTex: "game/cloud_red.rttex",
          hills3: "game/hills3.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
          hillsTint: [175, 120, 145],
        });
      }
      return;
    case 2: // NIGHT
    case 16: // COMET
    case 17: // COMET_BLUE
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/new_sky.rttex",
          skyColor: "#0b1426",
          sunTex: null,
          cloudTex: "game/cloud.rttex",
          cloudTint: [80, 95, 130],
          hills3: "game/hills3.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
          hillsTint: [60, 72, 115],
          stars: true,
        });
      }
      return;
    case 3: // DESERT
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/desert_sky.rttex",
          sunTex: "game/sun.rttex",
          sunTint: [255, 225, 180],
          cloudTex: null,
          hills3: "game/desert_hills2.rttex",
          hills2: "game/desert_hills.rttex",
          hills1: null,
        });
      }
      return;
    case 4: // SUNNY
    case 41: // MASCOT / INFINITY
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyColor: "#60d7f2",
          sunTex: "game/sun.rttex",
          cloudTex: "game/cloud.rttex",
          hills3: "game/hills3.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
        });
      }
      return;
    case 5: // RAINY_CITY
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/city_sky.rttex",
          sunTex: null,
          cloudTex: "game/city_clouds1.rttex",
          hills3: "game/city_skyline.rttex",
          hills2: null,
          hills1: null,
        });
      }
      return;
    case 6: // HARVEST
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/sunset.rttex",
          skyColor: "#c47040",
          layers: [
            { tex: "game/moon2.rttex", xFrac: 0.7, yFrac: 0.25, scale: 1.0, centered: true, tiled: false },
            { tex: "game/field_back.rttex", yFrac: 1.0, yOff: -92, scale: 2.0 },
            { tex: "game/field_front.rttex", yFrac: 1.0, scale: 2.0 },
          ],
        },
        isForegroundPass
      );
      return;
    case 7: // MARS (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/mars_back.rttex",
          skyColor: "#6e2618",
          layers: [
            { tex: "game/moon.rttex", xFrac: 0.7, yFrac: 0.13, scale: 0.32, centered: true, tiled: false },
            { tex: "game/hills3.rttex", yFrac: 1.0, yOff: -92, scale: 2.0, rgba: 0x000000ff },
            { tex: "game/hills2.rttex", yFrac: 1.0, yOff: 120, scale: 2.0, rgba: 0x000000ff },
            { tex: "game/hills1.rttex", yFrac: 1.0, scale: 2.0, rgba: 0x000000ff },
          ],
        },
        isForegroundPass
      );
      return;
    case 8: // SPOOKY
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/evil_sky.rttex",
          skyColor: "#181022",
          cloudTex: "game/city_clouds1.rttex",
          layers: [
            { tex: "game/moon3.rttex", xFrac: 0.72, yFrac: 0.22, scale: 0.85, centered: true, tiled: false },
            { tex: "game/spook_house.rttex", xFrac: 0.25, yFrac: 0.82, scale: 1.0, centered: true, tiled: false },
            { tex: "game/field2_back.rttex", yFrac: 1.0, scale: 1.2 },
            { tex: "game/field2_front.rttex", yFrac: 1.0, scale: 1.0 },
          ],
        },
        isForegroundPass
      );
      return;
    case 9: // MAW
      if (!isForegroundPass) {
        g.fillStyle = "#190a22";
        g.fillRect(0, 0, OUT_W, OUT_H);
      }
      return;
    case 10: // BLANK
      if (!isForegroundPass) {
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, OUT_W, OUT_H);
      }
      return;
    case 11: // SNOWY
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/b_skybg.rttex",
          sunTex: null,
          cloudTex: "game/snow_clouds1.rttex",
          hills3: "game/snowy_hill.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
        });
      }
      return;
    case 12: // GROWCH
    case 13: // GROWCH_HAPPY
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/city_sky.rttex",
          skyColor: "#4b6982",
          layers: [
            { tex: "game/snowy_hill.rttex", yFrac: 1.0, yOff: -92, scale: 2.0, rgba: wid === 12 ? 0x3dceefff : -1 },
            { tex: "game/hills2.rttex", yFrac: 1.0, yOff: 120, scale: 2.0, rgba: wid === 12 ? 0x3dceefff : -1 },
            { tex: "game/hills1.rttex", yFrac: 1.0, scale: 2.0, rgba: wid === 12 ? 0x3dceefff : -1 },
            { tex: "game/snow_clouds1.rttex", yFrac: 0.06, scale: 1.0, upper: true },
          ],
        },
        isForegroundPass
      );
      return;
    case 14: // UNDERSEA
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/under_back.rttex",
          skyColor: "#0e4d7a",
          layers: [{ tex: "game/water_ray.rttex", yFrac: 0, scale: 2.0, upper: true, rgba: 0xffffff60 }],
        },
        isForegroundPass
      );
      return;
    case 15: // WARP
    case 48: // STARS
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyColor: "#050713",
          sunTex: null,
          cloudTex: null,
          hills3: null,
          hills2: null,
          hills1: null,
          stars: true,
        });
      }
      return;
    case 20: // SNOWY_NIGHT
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/new_sky.rttex",
          skyColor: "#0b1426",
          sunTex: null,
          cloudTex: "game/city_clouds2.rttex",
          hills3: "game/snowy_hill.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
          hillsTint: [85, 100, 145],
          stars: true,
        });
      }
      return;
    case 21: // SPRING
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyColor: "#60d7f2",
          sunTex: "game/sun.rttex",
          cloudTex: "game/cloud.rttex",
          hills3: "game/green_hills3.rttex",
          hills2: "game/green_hills2.rttex",
          hills1: "game/green_hills1.rttex",
        });
      }
      return;
    case 22: // WOLF (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/new_sky.rttex",
          skyColor: "#14182a",
          layers: [
            { tex: "game/sky_wlf.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/moon.rttex", xFrac: 0.7, yFrac: 0.15, scale: 0.75, centered: true, tiled: false },
            { tex: "game/hills3.rttex", yFrac: 1.0, yOff: -92, scale: 2.0, rgba: 0x242424ff },
            { tex: "game/hills2.rttex", yFrac: 1.0, yOff: 120, scale: 2.0, rgba: 0x242424ff },
            { tex: "game/hills1.rttex", yFrac: 1.0, scale: 2.0, rgba: 0x242424ff },
          ],
        },
        isForegroundPass
      );
      return;
    case 24: // PURPLE_HAZE
    case 25: // FIRE_HAZE
    case 26: // GREEN_HAZE
    case 27: // AQUA_HAZE
      if (!isForegroundPass) {
        const hazeColor: Record<number, string> = {
          24: "#4b2c68",
          25: "#7a2c18",
          26: "#1d5c32",
          27: "#1d5e72",
        };
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyColor: hazeColor[wid] ?? "#60d7f2",
          sunTex: "game/sun.rttex",
          cloudTex: "game/cloud.rttex",
          hills3: "game/hills3.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
        });
      }
      return;
    case 31: // APOCALYPSE
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyColor: "#481010",
          sunTex: null,
          cloudTex: "game/cloud_red.rttex",
          hills3: "game/hills3.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
          hillsTint: [90, 35, 35],
        });
      }
      return;
    case 30: // PAGODA (Func 5331)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/sky_pg.rttex",
          skyColor: "#281e3b",
          stars: true,
          layers: [
            { tex: "game/moon.rttex", xFrac: 0.7, yFrac: 0.15, scale: 0.7, centered: true, tiled: false },
            { tex: "game/hills3_pg.rttex", yFrac: 1.0, yOff: -92, scale: 2.0 },
            { tex: "game/hills2_pg.rttex", yFrac: 1.0, yOff: 120, scale: 2.0 },
            { tex: "game/hills1_pg.rttex", yFrac: 1.0, scale: 2.0 },
          ],
        },
        isForegroundPass
      );
      return;
    case 32: // JUNGLE (Func 5248 exact layer stack + FG layers)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/jungle_sky.rttex",
          skyColor: "#3d7a5e",
          layers: [
            { tex: "game/jungle_hills2.rttex", yFrac: 1.0, scale: 2.0 },
            { tex: "game/jungle_hills.rttex", yFrac: 1.0, scale: 2.0 },
            { tex: "game/jungle_zigarat.rttex", xFrac: 0.65, yFrac: 0.75, scale: 2.0, centered: true, tiled: false },
            { tex: "game/jungle_tree02.rttex", yFrac: 1.0, scale: 1.0 },
            { tex: "game/jungle_tree.rttex", yFrac: 1.0, scale: 1.0 },
            { tex: "game/haze.rttex", yFrac: 1.0, scale: 1.0, rgba: 0xffffff40 },
            { tex: "game/jungle_forground.rttex", yFrac: 1.0, scale: 1.0, fg: true },
            { tex: "game/jungle_fern.rttex", yFrac: 1.0, scale: 1.0, fg: true },
          ],
        },
        isForegroundPass
      );
      return;
    case 33: // BALLOON_WARZ
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyColor: "#60d7f2",
          sunTex: "game/sun.rttex",
          cloudTex: "game/cloud.rttex",
          hills3: "game/hills3.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
        });
      }
      return;
    case 35: // AUTUMN (Func 5445)
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/autumnsunset.rttex",
          sunTex: "game/sun.rttex",
          sunTint: [255, 200, 140],
          cloudTex: "game/cloud_red.rttex",
          hills3: "game/hills3.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
          hillsTint: [195, 130, 100],
        });
      } else {
        drawWeatherLayerSpec(ctx, g, { tex: "game/autumn_front.rttex", yFrac: 1.0, scale: 1.0, fg: true });
      }
      return;
    case 36: // HEART
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/a_heartbg.rttex",
          skyColor: "#f392b4",
          sunTex: "game/sun.rttex",
          cloudTex: "game/cloud_red.rttex",
          hills3: null,
          hills2: null,
          hills1: null,
        });
      }
      return;
    case 37: // STPATRICKS
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyTex: "game/b_skybg.rttex",
          sunTex: "game/sun.rttex",
          cloudTex: "game/cloud.rttex",
          hills3: "game/green_hills3.rttex",
          hills2: "game/green_hills2.rttex",
          hills1: "game/green_hills1.rttex",
        });
      }
      return;
    case 38: // ICE_AGE
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/icebg_skybg.rttex",
          skyColor: "#8ecae6",
          layers: [
            { tex: "game/icebg_aora.rttex", yFrac: 0.0, upper: true, fitHeight: true, rgba: 0xffffffa0 },
            { tex: "game/icebg_1.rttex", yFrac: 1.0, scale: 1.5 },
            { tex: "game/icebg_2.rttex", yFrac: 1.0, scale: 1.5 },
            { tex: "game/icebg_3.rttex", yFrac: 1.0, scale: 1.5 },
          ],
        },
        isForegroundPass
      );
      return;
    case 39: // VOLCANO (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/mtn_skybg.rttex",
          skyColor: "#3b1713",
          layers: [
            { tex: "game/mtn_vulbg4.rttex", yFrac: 1.0, scale: 1.0 },
            { tex: "game/mtn_vulbg3.rttex", yFrac: 1.0, scale: 1.0 },
            { tex: "game/mtn_cloud_01.rttex", yFrac: 0.4, scale: 1.0, upper: true },
            { tex: "game/mtn_vulbg2.rttex", yFrac: 1.0, scale: 1.0 },
            { tex: "game/mtn_vulbg1.rttex", yFrac: 1.0, scale: 1.0 },
            { tex: "game/mtn_clouds1.rttex", yFrac: 1.0, scale: 1.0, fg: true },
          ],
        },
        isForegroundPass
      );
      return;
    case 40: // FLOATING_ISLANDS
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/float_skybg.rttex",
          skyColor: "#69c7f0",
          sunTex: "game/sun.rttex",
          cloudTex: "game/float_clouds1.rttex",
          layers: [
            { tex: "game/float_land1.rttex", xFrac: 0.5, yFrac: 0.55, scale: 1.0, centered: true, tiled: false },
            { tex: "game/float_clouds12.rttex", yFrac: 1.0, scale: 1.5 },
          ],
        },
        isForegroundPass
      );
      return;
    case 42: // DIGITAL_RAIN
      if (!isForegroundPass) {
        g.fillStyle = "#041608";
        g.fillRect(0, 0, OUT_W, OUT_H);
      }
      return;
    case 43: // MONOCHROME (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyColor: "#bdbdbd",
          layers: [
            { tex: "game/sun_monochrome.rttex", xFrac: 0.7, yFrac: 0.15, scale: 1.0, centered: true, tiled: false },
            { tex: "game/cloud_monochrome.rttex", yFrac: 0.06, scale: 1.0, upper: true },
            { tex: "game/hills3_monochrome.rttex", yFrac: 1.0, yOff: -92, scale: 2.0 },
            { tex: "game/hills2_monochrome.rttex", yFrac: 1.0, yOff: 120, scale: 2.0 },
            { tex: "game/hills1_monochrome.rttex", yFrac: 1.0, scale: 2.0 },
          ],
        },
        isForegroundPass
      );
      return;
    case 44: // FROZEN_CLIFFS (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/mtn_sky.rttex",
          skyColor: "#78a6cc",
          cloudTex: "game/cloud.rttex",
          layers: [
            { tex: "game/mtn_3.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/mtn_2.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/mtn_1.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/haze.rttex", yFrac: 1.0, scale: 1.0, rgba: 0xffffff40 },
          ],
        },
        isForegroundPass
      );
      return;
    case 45: // SURREAL (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/su_skybg.rttex",
          skyColor: "#7c5896",
          cloudTex: "game/cloud.rttex",
          layers: [
            { tex: "game/su_skyline2.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/su_skyline1.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/su_hill3.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/su_hill2.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/su_hill1.rttex", yFrac: 1.0, scale: 1.2 },
          ],
        },
        isForegroundPass
      );
      return;
    case 46: // GHOST_TOWN / BOUNTIFUL (Func 5248)
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyColor: "#60d7f2",
          sunTex: "game/sun.rttex",
          cloudTex: "game/cloud.rttex",
          hills3: "game/b_hills3.rttex",
          hills2: "game/b_hills2.rttex",
          hills1: "game/b_hills1.rttex",
        });
      }
      return;
    case 47: // METEOR_SHOWER (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/night_back.rttex",
          skyColor: "#0c1022",
          stars: true,
          layers: [
            { tex: "game/moon.rttex", xFrac: 0.7, yFrac: 0.15, scale: 0.75, centered: true, tiled: false },
            { tex: "game/hills3.rttex", yFrac: 1.0, yOff: -92, scale: 2.0, rgba: 0x242424ff },
            { tex: "game/hills2.rttex", yFrac: 1.0, yOff: 120, scale: 2.0, rgba: 0x242424ff },
            { tex: "game/hills1.rttex", yFrac: 1.0, scale: 2.0, rgba: 0x242424ff },
          ],
        },
        isForegroundPass
      );
      return;
    case 49: // ASCENDED
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/st_asec_bg.rttex",
          skyColor: "#6899d8",
          layers: makeLayerWeatherLayers("game/st_asec_", [
            ["backsky.rttex"],
            ["back.rttex"],
            ["mid2.rttex"],
            ["mid1.rttex"],
            ["front.rttex", 1.2],
          ]),
        },
        isForegroundPass
      );
      return;
    case 50: // DESTROYED
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/mtn_skybg.rttex",
          skyColor: "#381c1a",
          layers: makeLayerWeatherLayers("game/st_dsec_", [
            ["backsky.rttex"],
            ["back.rttex"],
            ["mid2.rttex"],
            ["mid1.rttex"],
            ["front.rttex", 1.2],
          ]),
        },
        isForegroundPass
      );
      return;
    case 52: // DUNGEON
      if (!isForegroundPass) {
        if (getVfsOrigCanvas(ctx, "game/dun_forst_bg.rttex")) {
          drawWeatherScene(
            ctx,
            g,
            world.name,
            {
              skyTex: "game/dun_forst_bg.rttex",
              layers: [
                { tex: "game/dun_trees_mainbg.rttex", yFrac: 1.0, fitHeight: true },
                { tex: "game/dun_trees_back1.rttex", yFrac: 1.0, fitHeight: true },
                { tex: "game/dun_leaves_ftop.rttex", yFrac: 0.0, upper: true, scale: 1.0 },
                { tex: "game/dun_roots_fbot.rttex", yFrac: 1.0, scale: 1.0 },
              ],
            },
            false
          );
        } else {
          renderDefaultStyleWeather(ctx, g, world.name, {
            skyTex: "game/evil_sky.rttex",
            skyColor: "#141016",
            sunTex: null,
            cloudTex: "game/moody_cloud.rttex",
            hills3: "game/moody_hills3.rttex",
            hills2: "game/moody_hills2.rttex",
            hills1: "game/moody_hills1.rttex",
          });
        }
      }
      return;
    case 53: // LEGENDARY_CITY (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/ld_ctybg.rttex",
          skyColor: "#1a2844",
          layers: [
            { tex: "game/ld_ctyrer.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/ld_ctymid2.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/ld_ctyfro.rttex", yFrac: 1.0, scale: 1.0 },
            { tex: "game/ld_ctymid.rttex", yFrac: 1.0, fitHeight: true },
          ],
        },
        isForegroundPass
      );
      return;
    case 54: // BLOOD_DRAGON
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_bdfc_gradient_sky.rttex",
          skyColor: "#240a34",
          layers: [
            { tex: "game/bg_bdfc_sun.rttex", xFrac: 0.5, yFrac: 0.38, scale: 0.7, centered: true, tiled: false },
            { tex: "game/bg_bdfc_mountain3.rttex", yFrac: 1.0, scale: 1.0 },
            { tex: "game/bg_bdfc_grid.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/bg_bdfc_mountain1.rttex", yFrac: 1.0, scale: 1.0 },
          ],
        },
        isForegroundPass
      );
      return;
    case 55: // POP_CITY
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_pp_sky.rttex",
          skyColor: "#2e2458",
          layers: makeLayerWeatherLayers("game/bg_pp_", [
            ["cloudsmoonstars.rttex"],
            ["mountains2.rttex"],
            ["cityfront1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 58: // RAD_CITY
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_vd_radsky.rttex",
          skyColor: "#1a1f36",
          layers: makeLayerWeatherLayers("game/bg_vd_", [
            ["radrow3.rttex"],
            ["radrow2.rttex"],
            ["radrow1a.rttex"],
            ["radrow1b.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 59: // PLAZA
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_cin_sky.rttex",
          skyColor: "#354a68",
          layers: makeLayerWeatherLayers("game/bg_cin_", [
            ["sunhouses3.rttex"],
            ["houses2.rttex"],
            ["houses1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 60: // NEBULA
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_nb_sky.rttex",
          skyColor: "#0e0c28",
          layers: makeLayerWeatherLayers("game/bg_nb_", [
            ["layer3.rttex"],
            ["layer2.rttex"],
            ["layer1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 61: // PROTOSTAR
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_stp_sky.rttex",
          skyColor: "#1c2e48",
          layers: makeLayerWeatherLayers("game/bg_stp_", [
            ["layer4.rttex"],
            ["layer3.rttex"],
            ["layer2_2.rttex"],
            ["layer2_1.rttex"],
            ["layer1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 62: // DARK_MOUNTAINS
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_dm_sky.rttex",
          skyColor: "#141824",
          layers: makeLayerWeatherLayers("game/bg_dm_", [
            ["layer4.rttex"],
            ["layer3.rttex"],
            ["layer2.rttex"],
            ["layer1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 63: // AC15
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_a1c5_sky.rttex",
          skyColor: "#182842",
          layers: makeLayerWeatherLayers("game/bg_a1c5_", [
            ["layer4.rttex"],
            ["layer3.rttex"],
            ["layer2_1.rttex"],
            ["layer2_2.rttex"],
            ["layer1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 64: // MOUNT_GROWMORE
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_mg_sky.rttex",
          skyColor: "#244860",
          layers: makeLayerWeatherLayers("game/bg_mg_", [
            ["layer3.rttex"],
            ["layer2_2.rttex"],
            ["layer2_1.rttex"],
            ["layer1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 65: // CRACK_IN_REALITY
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyColor: "#1a1026",
          stars: true,
          layers: [
            { tex: "game/crack.rttex", xFrac: 0.5, yFrac: 0.4, scale: 2.0, centered: true, tiled: false },
          ],
        },
        isForegroundPass
      );
      return;
    case 66: // LNY_NIAN
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_lnynn_sky.rttex",
          skyColor: "#501818",
          layers: makeLayerWeatherLayers("game/bg_lnynn_", [
            ["layer3.rttex"],
            ["layer2.rttex"],
            ["layer1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 67: // RAYMAN_LOCK
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_rm_sky.rttex",
          skyColor: "#2d4c7a",
          layers: makeLayerWeatherLayers("game/bg_rm_", [
            ["layer4.rttex"],
            ["layer3.rttex"],
            ["layer2.rttex"],
            ["layer1.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 68: // STEAMPUNK
      renderSteampunkWeather(ctx, g, isForegroundPass);
      return;
    case 69: // REALM_OF_SPIRITS (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_rlm_sky.rttex",
          skyColor: "#142238",
          layers: [
            { tex: "game/bg_rlm_layer8.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/bg_rlm_layer7.rttex", yFrac: 0.0, upper: true, scale: 1.0 },
            { tex: "game/bg_rlm_layer6.rttex", yFrac: 0.0, upper: true, scale: 1.0 },
            { tex: "game/bg_rlm_layer5.rttex", yFrac: 0.0, upper: true, fitHeight: true },
            { tex: "game/bg_rlm_layer3.rttex", xFrac: 0.5, yFrac: 0.0, scale: 1.0, centered: true, tiled: false },
            { tex: "game/bg_rlm_layer2.rttex", xFrac: 0.5, yFrac: 0.5, scale: 1.0, centered: true, tiled: false },
            { tex: "game/bg_rlm_layer1.rttex", yFrac: 1.0, scale: 1.0, fg: true },
          ],
        },
        isForegroundPass
      );
      return;
    case 70: // BLACK_HOLE (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_bh_sky.rttex",
          skyColor: "#060410",
          layers: [
            { tex: "game/bg_bh_sta.rttex", xFrac: 0.5, yFrac: 0.2875, fitHeight: true, centered: true, tiled: false },
            { tex: "game/bg_bh_pivot.rttex", frame: [0, 0, 2, 1], xFrac: 0.5, yFrac: 0.2875, scale: 0.85, centered: true, tiled: false, additive: true, rgba: 0xffffff99 },
            { tex: "game/bg_bh_pivot.rttex", frame: [1, 0, 2, 1], xFrac: 0.5, yFrac: 0.2875, scale: 0.85, centered: true, tiled: false, additive: true },
            { tex: "game/bg_bh_ring1.rttex", xFrac: 0.5, yFrac: 0.2875, scale: 0.75, centered: true, tiled: false },
            { tex: "game/bg_bh_ring2-4.rttex", xFrac: 0.5, yFrac: 0.2875, scale: 0.55, centered: true, tiled: false },
            { tex: "game/bg_bh_ring3.rttex", xFrac: 0.5, yFrac: 0.2875, scale: 0.75, centered: true, tiled: false },
            { tex: "game/bg_bh_hal.rttex", frame: [0, 0, 1, 2], xFrac: 0.5, yFrac: 0.21, scale: 0.65, centered: true, tiled: false, additive: true },
          ],
        },
        isForegroundPass
      );
      return;
    case 71: // GEMS (Func 5248: 0x261415ff -> #151426)
      if (!isForegroundPass) {
        g.fillStyle = "#151426";
        g.fillRect(0, 0, OUT_W, OUT_H);
      }
      return;
    case 72: // HOLIDAY_HAVEN (Func 5248)
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_hhvn_sky.rttex",
          skyColor: "#254b6e",
          layers: makeLayerWeatherLayers("game/bg_hhvn_", [
            ["layer1.rttex"],
            ["layer2.rttex"],
            ["layer3.rttex"],
            ["layer4.rttex"],
          ]),
        },
        isForegroundPass
      );
      return;
    case 73: // FENYX_LOCK
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyTex: "game/bg_im_sky.rttex",
          skyColor: "#2c3d5e",
          layers: [
            { tex: "game/bg_im_fog.rttex", yFrac: 1.0, fitHeight: true },
            { tex: "game/bg_im_cornerleft.rttex", xFrac: 0.0, yFrac: 1.0, fitHeight: true, tiled: false },
            { tex: "game/bg_im_cornerright.rttex", xFrac: 1.0, yFrac: 1.0, fitHeight: true, tiled: false },
          ],
        },
        isForegroundPass
      );
      return;
    case 82: // BLACK_DIGITAL_RAIN
      drawWeatherScene(
        ctx,
        g,
        world.name,
        {
          skyColor: "#0a0a0a",
          layers: [{ tex: "game/bg_black_digital_rain.rttex", yFrac: 1.0, fitHeight: true }],
        },
        isForegroundPass
      );
      return;
    default:
      if (!isForegroundPass) {
        renderDefaultStyleWeather(ctx, g, world.name, {
          skyColor: "#60d7f2",
          sunTex: "game/sun.rttex",
          cloudTex: "game/cloud.rttex",
          hills3: "game/hills3.rttex",
          hills2: "game/hills2.rttex",
          hills1: "game/hills1.rttex",
        });
      }
      return;
  }
}

function renderWeatherBackdrop(ctx: ServerContext, g: SKRSContext2D, world: WorldInstance): void {
  renderWeatherPass(ctx, g, world, false);
}

function renderWeatherForeground(ctx: ServerContext, g: SKRSContext2D, world: WorldInstance): void {
  renderWeatherPass(ctx, g, world, true);
}

// --- Tile & Extra Helpers -------------------------------------------------

function getTileCanvas(
  ctx: ServerContext,
  world: WorldInstance,
  x: number,
  y: number,
  itemId: number,
  tile: WorldTile,
  isBg: boolean,
  darken = false,
  sheetRowOffset = 0
): { canvas: Canvas; flipX: boolean; cellKey: string } | null {
  const meta = ctx.itemIcons.getItemSpriteMeta(itemId);
  if (!meta || meta.name === "Unavailable Item") return null;
  if (meta.actionType === 133) return null; // invisible / Blank action

  let [dx, dy] = computeSpreadOffset(world, x, y, itemId, meta, isBg);
  if (!isBg) {
    if (meta.actionType === 3) {
      // Global /renderworld renders all locks from a neutral non-owner/non-admin
      // perspective (Func 886:2478..2603 -> locked frame dx=2), plus Builder's
      // Lock (4994) build-only brick icon (dy+1 when settings & 0x40 or buildOnly).
      const ex = tile.extra;
      if (itemId === 4994 && ex?.kind === "lock" && (ex.buildOnly || (ex.settings & 0x40) !== 0)) {
        if (getItemCellCanvas(ctx, meta, dx + 2, dy + 1)) dy += 1;
      }
      dx += 2;
    } else if (meta.actionType === 12) {
      // Jammers / Anti-Gravity (Func 886:3389..3452): active bit 0x40 -> dx=1
      if ((tile.flags & TILE_FLAG_OPEN) !== 0) {
        if (getItemCellCanvas(ctx, meta, dx + 1, dy)) dx += 1;
      }
    } else if ([33, 47, 48].includes(meta.actionType)) {
      // Mailbox / Donation / Storage (Func 886:3763..3768): bit 0x40 or non-empty donates -> dx=1
      const hasDonates = tile.extra?.kind === "donation" && tile.extra.donates.length > 0;
      if (((tile.flags & TILE_FLAG_OPEN) !== 0 || hasDonates) && getItemCellCanvas(ctx, meta, dx + 1, dy)) {
        dx += 1;
      }
    } else if (meta.actionType === 62) {
      // Vending Machine (Func 886:5123..5140): negative price (buying) -> dx=1 gold frame
      if (tile.extra?.kind === "vending" && tile.extra.price < 0 && getItemCellCanvas(ctx, meta, dx + 1, dy)) {
        dx += 1;
      }
    } else if (meta.actionType === 49) {
      // Mannequin: pedestal-only dx=1 when dressed/customized so clothing composites cleanly
      if (isMannequinCustomized(tile) && getItemCellCanvas(ctx, meta, 1, 0)) {
        dx = 1;
        dy = 0;
      }
    } else if ((tile.flags & TILE_FLAG_OPEN) !== 0) {
      // Open doors/gates/switches use +1 frame when that item defines a valid open-state sprite.
      if (hasOpenStateSpriteFrame(itemId, meta.actionType)) {
        const openCell = getItemCellCanvas(ctx, meta, dx + 1, dy);
        if (openCell) dx += 1;
      }
    }
  }

  let canvas = getItemCellCanvas(ctx, meta, dx, dy + sheetRowOffset);
  if (sheetRowOffset !== 0) {
    if (!canvas) return null;
  } else {
    if (!canvas && (dx !== 0 || dy !== 0)) {
      canvas = getItemCellCanvas(ctx, meta, 0, 0);
    }
    if (!canvas) canvas = getItemIconCanvas(ctx, itemId);
    if (!canvas) return null;
  }

  let steamTubeFrameKey = "";
  if (!isBg && itemId === 3260 && sheetRowOffset === 0) {
    const [frameDx, frameDy] = computeSteamTubeFrameOffset(world, x, y);
    // The Steam Tubes pipe sprite is at (7,0); its 47-tile copper frame atlas starts at (8,0).
    const frameCellDx = frameDx + 1;
    const frame = getItemCellCanvas(ctx, meta, frameCellDx, frameDy);
    if (frame) {
      const compositeKey = `steam-tubes:${dx},${dy}:${frameCellDx},${frameDy}`;
      let composite = cellCanvasCache.get(compositeKey) ?? null;
      if (!cellCanvasCache.has(compositeKey)) {
        composite = createCanvas(canvas.width, canvas.height);
        const compositeCtx = composite.getContext("2d");
        compositeCtx.drawImage(canvas, 0, 0);
        compositeCtx.drawImage(frame, 0, 0);
        cellCanvasCache.set(compositeKey, composite);
        boundCache(cellCanvasCache, 4096);
      }
      if (composite) {
        canvas = composite;
        steamTubeFrameKey = `:steam-frame=${frameCellDx},${frameDy}`;
      }
    }
  }

  const displayTint =
    !isBg && meta.actionType === 61 && tile.extra?.kind === "display"
      ? getDisplayBlockTintRgb(ctx, tile.extra.itemId)
      : null;
  const paint = paintRgbFromFlags(tile.flags);
  if (displayTint || paint || darken) {
    // Func 886:5495 -> Func 366(baseColor, paintColor, alpha):
    // subtracts (255 - paint) per channel from base (DisplayTint/255, minus 180 on bottom-6 bedrock rows) clamped at 0.
    let tr = displayTint ? displayTint[0] : 255;
    let tg = displayTint ? displayTint[1] : 255;
    let tb = displayTint ? displayTint[2] : 255;
    if (darken) {
      tr = Math.max(0, tr - 180);
      tg = Math.max(0, tg - 180);
      tb = Math.max(0, tb - 180);
    }
    if (paint) {
      tr = Math.max(0, tr - (255 - paint[0]));
      tg = Math.max(0, tg - (255 - paint[1]));
      tb = Math.max(0, tb - (255 - paint[2]));
    }
    canvas = tintCanvas(
      canvas,
      `tile:${itemId}:${dx},${dy + sheetRowOffset}:d=${darken ? 1 : 0}${steamTubeFrameKey}`,
      tr,
      tg,
      tb
    );
  }

  const canFlip =
    (meta.flags & 1) !== 0 ||
    meta.actionType === 145 ||
    itemId === 3586 ||
    itemId === 15616 ||
    itemId === 4700;
  const flipX = canFlip && (tile.flags & TILE_FLAG_FLIPPED) !== 0;

  return { canvas, flipX, cellKey: `${itemId}:${dx},${dy + sheetRowOffset}${steamTubeFrameKey}` };
}

function drawTransformed(
  g: SKRSContext2D,
  canvas: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
  flipX = false
): void {
  if (!flipX) {
    g.drawImage(canvas, x, y, w, h);
    return;
  }
  g.save();
  g.translate(x + w, y);
  g.scale(-1, 1);
  g.drawImage(canvas, 0, 0, w, h);
  g.restore();
}

function getTreeGrowth(tile: WorldTile, meta: RawItemSpriteMeta, nowMs: number): { progress: number; stage: number; ready: boolean } {
  const ready = (tile.flags & TILE_FLAG_SEED) !== 0;
  const extra = tile.extra?.kind === "seed" ? tile.extra : null;
  if (ready) return { progress: 1, stage: 4, ready: true };
  if (!extra) return { progress: 1, stage: 4, ready: true };
  const growMs = Math.max(1000, (meta.growTime || 30) * 1000);
  const progress = Math.max(0, Math.min(1, (nowMs - extra.plantedAtMs) / growMs));
  if (progress >= 1) return { progress: 1, stage: 4, ready: true };
  if (progress >= 0.5) return { progress, stage: 3, ready: false };
  if (progress >= 0.2) return { progress, stage: 2, ready: false };
  return { progress, stage: 1, ready: false };
}

function drawSeedOrTree(
  ctx: ServerContext,
  g: SKRSContext2D,
  tile: WorldTile,
  tx: number,
  ty: number,
  tileSize: number,
  nowMs: number,
  shadowOnly: boolean
): void {
  const meta = ctx.itemIcons.getItemSpriteMeta(tile.fg);
  if (!meta) return;
  const growth = getTreeGrowth(tile, meta, nowMs);
  const isPlanted = (tile.flags & TILE_FLAG_SEED) !== 0 || tile.extra?.kind === "seed";
  const ox = tx * tileSize;
  const oy = ty * tileSize;
  const scaleRatio = tileSize / TILE_PX;

  // Tree (Func 4240:3870..4625 & shadow Func 5029:710..1015)
  const trunkCell = getSheetCellCanvas(ctx, "game/tiles_page1.rttex", meta.treeBase & 31, 19, 32, 32);
  const leafCell = getSheetCellCanvas(ctx, "game/tiles_page1.rttex", meta.treeLeaves & 31, 18, 32, 32);
  const [r1, g1, b1] = unpackArgb(meta.seedColor);
  const [r2, g2, b2] = unpackArgb(meta.seedColor2);

  if (shadowOnly) {
    const shScale = growth.ready ? 1.0 : Math.max(0.3, growth.progress);
    const dw = tileSize * shScale;
    const dh = tileSize * shScale;
    const ax = ox + 12 * scaleRatio;
    const ay = oy + 36 * scaleRatio;
    if (trunkCell) {
      g.drawImage(silhouetteShadow(trunkCell, `trsh:${meta.treeBase}`), ax - dw / 2, ay - dh, dw, dh);
    }
    if (leafCell) {
      g.drawImage(silhouetteShadow(leafCell, `lfsh:${meta.treeLeaves}`), ax - dw / 2, ay - dh, dw, dh);
    }
    return;
  }

  const tScale = isPlanted ? Math.min(1.0, growth.progress) + 0.2 : 1.0;
  const dw = tileSize * tScale;
  const dh = tileSize * tScale;
  const ax = ox + 16 * scaleRatio;
  const ay = oy + 32 * scaleRatio;
  if (trunkCell) {
    const tt = tintCanvas(trunkCell, `trunk:${meta.id}`, r1, g1, b1);
    g.drawImage(tt, ax - dw / 2, ay - dh, dw, dh);
  }
  if (leafCell) {
    const tl = tintCanvas(leafCell, `leaf:${meta.id}`, r2, g2, b2);
    g.drawImage(tl, ax - dw / 2, ay - dh, dw, dh);
  }

  const fruitCount = tile.extra?.kind === "seed" ? Math.max(0, tile.extra.fruitCount) : 0;
  if (growth.ready && fruitCount > 0 && tile.fg > 1) {
    const fruitIcon = getItemIconCanvas(ctx, tile.fg - 1);
    if (fruitIcon) {
      const fSize = tileSize * 0.3;
      for (let i = 0; i < fruitCount; i++) {
        const [fx, fy] = FRUIT_OFFSETS[i % FRUIT_OFFSETS.length];
        g.drawImage(fruitIcon, ox + fx * scaleRatio - fSize / 2, oy + fy * scaleRatio - fSize / 2, fSize, fSize);
      }
    }
  }
}

function drawRtFontSpanAligned(
  g: SKRSContext2D,
  font: DecodedRtFont,
  atlas: Canvas,
  runs: Array<{ text: string; color: string }>,
  anchorX: number,
  topY: number,
  scale: number,
  align: "right" | "center" | "left" = "right",
  shadowOffset = 2,
  shadowAlpha = 0.78
): void {
  const measureWidth = (): number => {
    let w = 0;
    let prev = 0;
    for (const run of runs) {
      for (let i = 0; i < run.text.length; i++) {
        const ch = run.text.charCodeAt(i);
        if (prev > 0) w += font.kerning.get((prev << 16) | (ch & 0xffff)) ?? 0;
        const gl = font.glyphs.get(ch);
        if (!gl) {
          w += font.blankCharWidth || 20;
        } else {
          w += gl.xAdvance > 0 ? gl.xAdvance : gl.w + gl.xOffset;
        }
        prev = ch;
      }
    }
    return w * scale;
  };

  const totalW = measureWidth();
  const startX =
    align === "right" ? anchorX - totalW : align === "center" ? anchorX - totalW / 2 : anchorX;

  const drawPass = (dxOff: number, dyOff: number, overrideColor: string | null, alpha: number): void => {
    let cursorX = startX;
    let prev = 0;
    g.save();
    g.globalAlpha = alpha;
    for (const run of runs) {
      const col = overrideColor ?? run.color;
      const r = parseInt(col.slice(1, 3), 16);
      const gr = parseInt(col.slice(3, 5), 16);
      const b = parseInt(col.slice(5, 7), 16);
      for (let i = 0; i < run.text.length; i++) {
        const ch = run.text.charCodeAt(i);
        if (prev > 0) cursorX += (font.kerning.get((prev << 16) | (ch & 0xffff)) ?? 0) * scale;
        const gl = font.glyphs.get(ch);
        if (!gl) {
          cursorX += (font.blankCharWidth || 20) * scale;
          prev = ch;
          continue;
        }
        if (ch !== 32 && gl.w > 0 && gl.h > 0) {
          const gKey = `rtg:${ch}:${gl.bmpX},${gl.bmpY},${gl.w},${gl.h}`;
          let gCanvas = cellCanvasCache.get(gKey);
          if (!gCanvas) {
            gCanvas = createCanvas(gl.w, gl.h);
            const img = atlas.getContext("2d").getImageData(gl.bmpX, gl.bmpY, gl.w, gl.h);
            gCanvas.getContext("2d").putImageData(img, 0, 0);
            cellCanvasCache.set(gKey, gCanvas);
            boundCache(cellCanvasCache, 4096);
          }
          const tinted = tintCanvas(gCanvas, gKey, r, gr, b);
          g.drawImage(
            tinted,
            cursorX + gl.xOffset * scale + dxOff,
            topY + gl.yOffset * scale + dyOff,
            gl.w * scale,
            gl.h * scale
          );
        }
        cursorX += (gl.xAdvance > 0 ? gl.xAdvance : gl.w + gl.xOffset) * scale;
        prev = ch;
      }
    }
    g.restore();
  };

  if (shadowOffset > 0) drawPass(shadowOffset, shadowOffset, "#000000", shadowAlpha);
  drawPass(0, 0, null, 1);
}

function parseRtColorRuns(
  rawText: string,
  font: DecodedRtFont,
  defaultColor = "#ffffff"
): Array<{ text: string; color: string }> {
  const runs: Array<{ text: string; color: string }> = [];
  let activeColor = defaultColor;
  let buf = "";

  const flush = (): void => {
    if (!buf) return;
    const prev = runs[runs.length - 1];
    if (prev && prev.color === activeColor) {
      prev.text += buf;
    } else {
      runs.push({ text: buf, color: activeColor });
    }
    buf = "";
  };

  for (let i = 0; i < rawText.length; i++) {
    const ch = rawText[i];
    if (ch === "`" && i + 1 < rawText.length) {
      const code = rawText[i + 1];
      i++;
      flush();
      if (code === "`") {
        activeColor = defaultColor;
      } else {
        const mapped = font.colorStates.get(code);
        if (mapped) activeColor = mapped;
      }
      continue;
    }
    buf += ch;
  }
  flush();
  return runs;
}

function getBigRtFont(ctx: ServerContext): { font: DecodedRtFont; atlas: Canvas } | null {
  // font_new_century_gothic_bigx2 matches Century Gothic Bigx2 glyph metrics while
  // including all 28 RTFont colorStates (0..9, !@#$^&wobp + qertasc).
  const font =
    ctx.itemIcons.getRtFont("/interface/font_new_century_gothic_bigx2.rtfont") ??
    ctx.itemIcons.getRtFont("/interface/font_century_gothic_bigx2.rtfont");
  if (!font) return null;
  const atlasKey = "rtfont:ncg_bigx2_atlas";
  let atlas = cellCanvasCache.get(atlasKey);
  if (!atlas) {
    atlas = sheetToCanvas(font.atlas);
    cellCanvasCache.set(atlasKey, atlas);
  }
  return { font, atlas };
}

function getDropCountRtFont(ctx: ServerContext): { font: DecodedRtFont; atlas: Canvas } | null {
  const font = ctx.itemIcons.getRtFont("/interface/font_new_century_gothic_big.rtfont");
  if (!font) return null;
  const atlasKey = "rtfont:ncg_big_atlas";
  let atlas = cellCanvasCache.get(atlasKey);
  if (!atlas) {
    atlas = sheetToCanvas(font.atlas);
    cellCanvasCache.set(atlasKey, atlas);
  }
  return { font, atlas };
}

let watermarkLogoCache: Canvas | null | undefined;

async function getWatermarkLogoCanvas(rootDir: string): Promise<Canvas | null> {
  if (watermarkLogoCache !== undefined) return watermarkLogoCache;
  const candidates = [
    path.join(rootDir, "public/branding/world-render-logo.png"),
    "/home/user/uploads/image-8.png",
  ];
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    try {
      const img = await loadImage(fs.readFileSync(p));
      const sx = img.width === 3648 && img.height === 1782 ? 417 : 0;
      const sy = img.width === 3648 && img.height === 1782 ? 39 : 0;
      const sw = img.width === 3648 && img.height === 1782 ? 2997 : img.width;
      const sh = img.width === 3648 && img.height === 1782 ? 1569 : img.height;
      const targetW = Math.min(sw, 272); // 2x of 136px render width
      const targetH = Math.max(1, Math.round((targetW * sh) / sw));
      const trimmed = createCanvas(targetW, targetH);
      const tg = trimmed.getContext("2d");
      tg.imageSmoothingEnabled = true;
      tg.imageSmoothingQuality = "high";
      tg.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
      watermarkLogoCache = trimmed;
      return trimmed;
    } catch {
      // Try next candidate
    }
  }
  watermarkLogoCache = null;
  return null;
}

function drawDisplayBlockUnderlay(
  ctx: ServerContext,
  g: SKRSContext2D,
  tile: WorldTile,
  ox: number,
  oy: number,
  tileSize: number
): void {
  const ex = tile.extra;
  if (!ex || ex.kind !== "display" || ex.itemId <= 0) return;
  const info = getDropRenderInfo(ctx, ex.itemId);
  if (!info) return;
  const itemMeta = ctx.itemIcons.getItemSpriteMeta(ex.itemId);
  // Func 886:512..658 -> Func 887 at (16,16) with scale=(act===19 ? 1.0 : 2.0) -> 0.5*tileSize seeds, 1.0*tileSize non-seeds, behind Display Block frame
  const sz = tileSize * (itemMeta?.actionType === 19 ? 0.5 : 1.0);
  const tileScale = tileSize / TILE_PX;
  g.save();
  g.beginPath();
  g.rect(ox, oy, tileSize, tileSize);
  g.clip();
  g.drawImage(info.canvas, ox + 16 * tileScale - sz / 2, oy + 16 * tileScale - sz / 2, sz, sz);
  g.restore();
}

function drawTileExtraOverlay(
  ctx: ServerContext,
  g: SKRSContext2D,
  tile: WorldTile,
  ox: number,
  oy: number,
  tileSize: number,
  wasmAvatar: WasmAvatarRenderer
): void {
  const ex = tile.extra;
  if (!ex) return;
  const tileScale = tileSize / TILE_PX;
  const meta = tile.fg ? ctx.itemIcons.getItemSpriteMeta(tile.fg) : null;
  if (ex.kind === "vending") {
    // WASM Func 886:8516..8722 -> center at (14,13) or (16,13) for DigiVend 9268; dx+2 empty /!\, dx+3 WL
    const info = ex.itemId > 0 ? getDropRenderInfo(ctx, ex.itemId) : null;
    if (info) {
      const sz = tileSize * info.scaleMult;
      const cx = ox + (tile.fg === 9268 ? 16 : 14) * tileScale;
      const cy = oy + 13 * tileScale;
      g.drawImage(info.canvas, cx - sz / 2, cy - sz / 2, sz, sz);
    } else if (meta) {
      const emptyBadge = getItemCellCanvas(ctx, meta, 2, 0);
      if (emptyBadge) g.drawImage(emptyBadge, ox, oy, tileSize, tileSize);
    }
    if (ex.wl > 0 && meta) {
      const badge = getItemCellCanvas(ctx, meta, 3, 0);
      if (badge) g.drawImage(badge, ox, oy, tileSize, tileSize);
    }
  } else if (ex.kind === "paintingEasel" && ex.itemId > 0) {
    // WASM Func 886:9088..9415 -> dx+1 (seedColor) & dx+2 (seedColor2) paint layers,
    // then Func 887 shadow at (18,15) alpha floor(64*0.7)/255 and fg at (16,13) alpha floor(255*0.7)/255
    const seedMeta = ctx.itemIcons.getItemSpriteMeta(ex.itemId | 1);
    if (meta && seedMeta?.actionType === 19) {
      const paint1 = getItemCellCanvas(ctx, meta, 1, 0);
      if (paint1) {
        const [r1, g1, b1] = unpackArgb(seedMeta.seedColor);
        g.drawImage(tintCanvas(paint1, `easel1:${seedMeta.id}`, r1, g1, b1), ox, oy, tileSize, tileSize);
      }
      const paint2 = getItemCellCanvas(ctx, meta, 2, 0);
      if (paint2) {
        const [r2, g2, b2] = unpackArgb(seedMeta.seedColor2);
        g.drawImage(tintCanvas(paint2, `easel2:${seedMeta.id}`, r2, g2, b2), ox, oy, tileSize, tileSize);
      }
    }
    const info = getDropRenderInfo(ctx, ex.itemId);
    if (info) {
      const sz = tileSize * info.scaleMult;
      const sh = silhouetteShadow(info.canvas, `easelsh:${ex.itemId}`);
      g.save();
      g.globalAlpha = 44 / 128; // effective 44/255 = floor(64 * 0.7) / 255
      g.drawImage(sh, ox + 18 * tileScale - sz / 2, oy + 15 * tileScale - sz / 2, sz, sz);
      g.globalAlpha = 178 / 255; // floor(255 * 0.7) / 255
      g.drawImage(info.canvas, ox + 16 * tileScale - sz / 2, oy + 13 * tileScale - sz / 2, sz, sz);
      g.restore();
    }
  } else if (ex.kind === "displayShelf") {
    // WASM Func 886:10055..10720 -> at /renderworld zoom<=0.5 uses (5,4),(17,4),(5,19),(17,19) at scale 0.35;
    // Func 630 draws 16x16 seeds centered at +8*scale (half size of 32x32 item icon)
    const slots = [ex.s1, ex.s2, ex.s3, ex.s4];
    const sz = tileSize * 0.35;
    const coords = [
      [5 / 32, 4 / 32],
      [17 / 32, 4 / 32],
      [5 / 32, 19 / 32],
      [17 / 32, 19 / 32],
    ];
    for (let i = 0; i < 4; i++) {
      if (slots[i] > 0) {
        const ic = getDropVisualCanvas(ctx, slots[i]);
        if (!ic) continue;
        const dx = ox + coords[i][0] * tileSize;
        const dy = oy + coords[i][1] * tileSize;
        if (ic.width === 16 && ic.height === 16) {
          g.drawImage(ic, dx + sz * 0.25, dy + sz * 0.25, sz * 0.5, sz * 0.5);
        } else {
          g.drawImage(ic, dx, dy, sz, sz);
        }
      }
    }
  } else if (ex.kind === "sucker") {
    // Magplant (5638) & Gaia/UT (6946/6948) reconciled with Func 4094 & official /renderworld captures
    const suckedMeta = ex.itemId > 0 ? ctx.itemIcons.getItemSpriteMeta(ex.itemId) : null;
    if (ex.itemId > 0 && suckedMeta && suckedMeta.name !== "Unavailable Item") {
      const info = getDropRenderInfo(ctx, ex.itemId);
      if (info) {
        const sz = tileSize * info.scaleMult;
        const cx = ox + 16 * tileScale;
        const cy = oy + (tile.fg === 5638 ? 15 : 16) * tileScale;
        g.drawImage(info.canvas, cx - sz / 2, cy - sz / 2, sz, sz);
      }
    }
    if (meta) {
      if (tile.fg === 5638) {
        const topDx = ex.magnetron ? 2 : 1;
        const topCell = getItemCellCanvas(ctx, meta, topDx, 0);
        if (topCell) g.drawImage(topCell, ox, oy, tileSize, tileSize);
        if (ex.count > 0) {
          const ledCell = getItemCellCanvas(ctx, meta, 6, 0);
          if (ledCell) g.drawImage(ledCell, ox, oy, tileSize, tileSize);
        }
      } else {
        const crystalDx = ex.enabled || ex.magnetron ? 2 : 1;
        const crystalCell = getItemCellCanvas(ctx, meta, crystalDx, 0);
        if (crystalCell) g.drawImage(crystalCell, ox, oy, tileSize, tileSize);
      }
    }
  } else if (ex.kind === "portrait") {
    if (
      ex.skinColor ||
      ex.hair ||
      ex.face ||
      ex.mask ||
      ex.shirt ||
      ex.pants ||
      ex.feet ||
      ex.hand ||
      ex.back ||
      ex.neck ||
      ex.expression
    ) {
      const sprite = wasmAvatar.render(ex, "portrait");
      if (sprite.canvas.width > 1 || sprite.canvas.height > 1) {
        g.save();
        g.beginPath();
        g.rect(ox + tileSize * 0.14, oy + tileSize * 0.14, tileSize * 0.72, tileSize * 0.72);
        g.clip();
        const drawX = ox + tileSize * 0.5 - sprite.anchorX * tileScale;
        const drawY = oy + tileSize * 0.5 - sprite.anchorY * tileScale;
        g.drawImage(
          sprite.canvas,
          drawX,
          drawY,
          sprite.canvas.width * tileScale,
          sprite.canvas.height * tileScale
        );
        g.restore();
      }
    }
  } else if (ex.kind === "mannequin" && isMannequinCustomized(tile)) {
    const sprite = wasmAvatar.render(
      { ...ex, flipX: (tile.flags & TILE_FLAG_FLIPPED) !== 0 },
      "mannequin"
    );
    if (sprite.canvas.width > 1 || sprite.canvas.height > 1) {
      // Stand cleanly on top of the dx=1 pedestal (y=29..32)
      const drawX = ox + tileSize * 0.5 - sprite.anchorX * tileScale;
      const drawY = oy + 29 * tileScale - sprite.anchorY * tileScale;
      g.drawImage(
        sprite.canvas,
        drawX,
        drawY,
        sprite.canvas.width * tileScale,
        sprite.canvas.height * tileScale
      );
    }
  }
}

// --- Lock Area Outlines (Func 5029:4445..4875 & Func 1816) ----------------

const WORLD_WIDE_LOCK_IDS = new Set([
  242, 1796, 2408, 2950, 4428, 4802, 5260, 5814, 5980, 7188, 8470, 9640,
  10410, 11550, 11586, 11902, 12654, 13200, 13636, 14296, 14536, 14538, 16014,
]);

function getTileLockRootIdx(
  ctx: ServerContext,
  world: WorldInstance,
  x: number,
  y: number
): number {
  const w = world.width || 100;
  const h = world.height || 60;
  if (x < 0 || x >= w || y < 0 || y >= h) return -1;
  const idx = y * w + x;
  const t = world.tiles[idx];
  if (!t) return -1;
  if (t.fg) {
    const meta = ctx.itemIcons.getItemSpriteMeta(t.fg);
    if (meta?.actionType === 3) {
      return WORLD_WIDE_LOCK_IDS.has(t.fg) ? -1 : idx;
    }
  }
  if ((t.flags & TILE_FLAG_LOCKED) !== 0 && t.parentIndex >= 0 && t.parentIndex < w * h) {
    const parent = world.tiles[t.parentIndex];
    if (parent && !WORLD_WIDE_LOCK_IDS.has(parent.fg)) {
      const pMeta = parent.fg ? ctx.itemIcons.getItemSpriteMeta(parent.fg) : null;
      if (parent.extra?.kind === "lock" || pMeta?.actionType === 3) {
        return t.parentIndex;
      }
    }
  }
  return -1;
}

function shouldDrawLockEdge(
  ctx: ServerContext,
  world: WorldInstance,
  nx: number,
  ny: number,
  rootIdx: number
): boolean {
  const width = world.width || 100;
  const height = world.height || 60;
  // Func 5029:4575..4586 skips out-of-bounds world border neighbors
  if (nx < 0 || nx >= width || ny < 0 || ny >= height) return false;
  return getTileLockRootIdx(ctx, world, nx, ny) !== rootIdx;
}

function getLockOutlineEdgeCanvas(
  ctx: ServerContext,
  col: number,
  tile: number
): Canvas | null {
  const key = `lockout_edge:${col}:${tile}`;
  if (cellCanvasCache.has(key)) return cellCanvasCache.get(key) || null;
  const src = getSheetCellCanvas(ctx, "game/lock_outline.rttex", col, 0, 32, 32);
  if (!src) {
    cellCanvasCache.set(key, null);
    return null;
  }
  if (tile === 32) {
    cellCanvasCache.set(key, src);
    return src;
  }
  const sz = Math.max(1, Math.round(tile));
  const out = createCanvas(sz, sz);
  const srcImg = src.getContext("2d").getImageData(0, 0, 32, 32).data;
  const dstImg = out.getContext("2d").createImageData(sz, sz);
  const dst = dstImg.data;
  for (let dy = 0; dy < sz; dy++) {
    const sy =
      col === 1 && dy === sz - 1
        ? 31
        : Math.min(31, Math.floor((dy * 32) / sz));
    for (let dx = 0; dx < sz; dx++) {
      const sx =
        col === 0 && dx === sz - 1
          ? 31
          : Math.min(31, Math.floor((dx * 32) / sz));
      const si = (sy * 32 + sx) * 4;
      const di = (dy * sz + dx) * 4;
      dst[di] = srcImg[si];
      dst[di + 1] = srcImg[si + 1];
      dst[di + 2] = srcImg[si + 2];
      dst[di + 3] = srcImg[si + 3];
    }
  }
  out.getContext("2d").putImageData(dstImg, 0, 0);
  cellCanvasCache.set(key, out);
  boundCache(cellCanvasCache, 4096);
  return out;
}

function drawLockOutlines(ctx: ServerContext, g: SKRSContext2D, world: WorldInstance, tile: number): void {
  const width = world.width || 100;
  const height = world.height || 60;
  const viewerId = 0; // Global /renderworld renders from public viewer (red=private, yellow=public, blue=unclaimed)
  const edgeCells = [
    getLockOutlineEdgeCanvas(ctx, 0, tile), // Right
    getLockOutlineEdgeCanvas(ctx, 1, tile), // Bottom
    getLockOutlineEdgeCanvas(ctx, 2, tile), // Left
    getLockOutlineEdgeCanvas(ctx, 3, tile), // Top
  ];
  if (edgeCells.every((c) => !c)) return;

  g.save();
  g.imageSmoothingEnabled = false;
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const rootIdx = getTileLockRootIdx(ctx, world, tx, ty);
      if (rootIdx < 0) continue;

      const lockTile = world.tiles[rootIdx];
      const selfTile = world.tiles[ty * width + tx];
      const ex = lockTile?.extra?.kind === "lock" ? lockTile.extra : null;
      const ownerId = ex?.ownerUserId ?? 0;
      const lockFlags = lockTile?.flags ?? selfTile?.flags ?? 0;
      const isPublic = (lockFlags & TILE_FLAG_PUBLIC) !== 0 || ((ex?.settings ?? 0) & 0x80) !== 0;

      // Exact lock_outline.rttex tint palette from upstream.wasm Func 5029:4523..4555 (0xBBGGRRAA)
      let rgb: [number, number, number];
      let tintTag: string;
      if (ownerId === 0) {
        rgb = [0, 0, 255]; // -16776961 (0xff0000ff) -> blue
        tintTag = "u";
      } else if (isPublic) {
        rgb = [255, 255, 0]; // 16777215 (0x00ffffff) -> yellow
        tintTag = "p";
      } else if (viewerId > 0 && (ownerId === viewerId || (ex?.adminIds?.includes(viewerId) ?? false))) {
        rgb = [0, 255, 0]; // 16711935 (0x00ff00ff) -> green
        tintTag = "g";
      } else {
        rgb = [255, 0, 0]; // 65535 (0x0000ffff) -> red
        tintTag = "r";
      }

      const ox = tx * tile;
      const oy = ty * tile;
      if (edgeCells[0] && shouldDrawLockEdge(ctx, world, tx + 1, ty, rootIdx)) {
        g.drawImage(tintCanvas(edgeCells[0], `lockout:0:${tile}:${tintTag}`, rgb[0], rgb[1], rgb[2]), ox, oy, tile, tile);
      }
      if (edgeCells[1] && shouldDrawLockEdge(ctx, world, tx, ty + 1, rootIdx)) {
        g.drawImage(tintCanvas(edgeCells[1], `lockout:1:${tile}:${tintTag}`, rgb[0], rgb[1], rgb[2]), ox, oy, tile, tile);
      }
      if (edgeCells[2] && shouldDrawLockEdge(ctx, world, tx - 1, ty, rootIdx)) {
        g.drawImage(tintCanvas(edgeCells[2], `lockout:2:${tile}:${tintTag}`, rgb[0], rgb[1], rgb[2]), ox, oy, tile, tile);
      }
      if (edgeCells[3] && shouldDrawLockEdge(ctx, world, tx, ty - 1, rootIdx)) {
        g.drawImage(tintCanvas(edgeCells[3], `lockout:3:${tile}:${tintTag}`, rgb[0], rgb[1], rgb[2]), ox, oy, tile, tile);
      }
    }
  }
  g.restore();
}

// --- World Owner & Admins Bedrock Bar -------------------------------------

function measureRtFontRunsWidth(
  font: DecodedRtFont,
  runs: Array<{ text: string; color: string }>,
  scale: number
): number {
  let w = 0;
  let prev = 0;
  for (const run of runs) {
    for (let i = 0; i < run.text.length; i++) {
      const ch = run.text.charCodeAt(i);
      if (prev > 0) w += font.kerning.get((prev << 16) | (ch & 0xffff)) ?? 0;
      const gl = font.glyphs.get(ch);
      w += !gl ? font.blankCharWidth || 20 : gl.xAdvance > 0 ? gl.xAdvance : gl.w + gl.xOffset;
      prev = ch;
    }
  }
  return w * scale;
}

function drawBedrockOwnerBar(
  ctx: ServerContext,
  g: SKRSContext2D,
  world: WorldInstance,
  tile: number,
  wasmAvatar: WasmAvatarRenderer
): void {
  const mainLock = getWorldLockTile(world);
  if (!mainLock || mainLock.extra?.kind !== "lock") return;
  const ex = mainLock.extra;
  if (!ex.ownerUserId || ex.ownerUserId <= 0) return;

  const people: Array<{ userId: number; isOwner: boolean }> = [{ userId: ex.ownerUserId, isOwner: true }];
  for (const aid of ex.adminIds || []) {
    if (aid > 0 && aid !== ex.ownerUserId) {
      people.push({ userId: aid, isOwner: false });
    }
  }

  const bigRt = getBigRtFont(ctx);
  const height = world.height || 60;
  const bedrockTopY = (height - 6) * tile; // top of 6-row bedrock floor
  // Official 1:1 proportions from Growtopia /renderworld (1200x720 & 2000x1195 -> 1600x960)
  const fontScale = 0.175;
  const flagW = 20;
  const flagH = 14;
  const flagY = bedrockTopY + 7;
  const nameY = bedrockTopY + 7;
  const avatarScale = 1.75;
  const avatarFootY = OUT_H - 6;

  const liveByUserId = new Map<number, PlayerSession>();
  if (ctx.sessions) {
    for (const s of ctx.sessions) {
      if (!liveByUserId.has(s.account.userId) || s.world === world) {
        liveByUserId.set(s.account.userId, s);
      }
    }
  }

  let curX = 20;
  for (const person of people) {
    if (curX > OUT_W - 260) break;
    const liveSession = liveByUserId.get(person.userId);
    const acct = liveSession?.account ?? ctx.findAccountByUserId(person.userId);
    const rawNick = acct?.nickname?.trim();
    const baseName = (acct?.name || `#${person.userId}`).replace(/[^A-Za-z0-9_]/g, "").slice(0, 18);
    let displayCode: string;
    if (rawNick) {
      displayCode = rawNick.replace(/[|\r\n\0]/g, "").slice(0, 24) + "``";
    } else {
      const assigned = assignmentOf(person.userId);
      const rankId = assigned ?? (acct ? rankOf(acct) : "player");
      const def = rankDef(rankId);
      let prefix = def.prefix;
      if (def.level === 0 && def.permissions.length === 0) {
        prefix = person.isOwner ? "`2" : "`^";
      }
      displayCode = `${prefix}${baseName}\`\``;
    }

    const fallbackHex = bigRt
      ? bigRt.font.colorStates.get(person.isOwner ? "2" : "^") ?? (person.isOwner ? "#49fc00" : "#b5ff97")
      : "#49fc00";
    const runs = bigRt ? parseRtColorRuns(displayCode, bigRt.font, fallbackHex) : [];
    const textW = bigRt ? measureRtFontRunsWidth(bigRt.font, runs, fontScale) : baseName.length * 7;
    const headerSpan = flagW + 4 + textW;

    const slots = acct ? getClothingVector(acct, ctx.itemsDb) : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const sprite = wasmAvatar.render(
      {
        skinColor: acct?.skinColor ?? 0x8295c3ff,
        hairColor: acct?.hairColor ?? 0xffffffff,
        slots,
        expression: 0,
        chatExpression: acct?.lastEmoteChatExpr ?? 0,
        pose: acct?.lastEmotePose ?? 0,
        flipX: liveSession ? !!liveSession.facingLeft : !!acct?.lastFacingLeft,
      },
      "player"
    );

    // Draw avatar before flag & name so tall hats sit neatly behind crisp text (matches official Growtopia)
    const avatarCenterX = curX + 43;
    const avX = Math.max(curX - 4, avatarCenterX - sprite.anchorX * avatarScale);
    const avY = avatarFootY - sprite.anchorY * avatarScale;
    g.save();
    g.imageSmoothingEnabled = false;
    g.drawImage(sprite.canvas, avX, avY, sprite.canvas.width * avatarScale, sprite.canvas.height * avatarScale);
    g.restore();

    const flagCode = (acct?.flag || "00").toLowerCase();
    const flagTex =
      getVfsOrigCanvas(ctx, `/interface/flags/${flagCode}.rttex`) ??
      getVfsOrigCanvas(ctx, "/interface/flags/rg.rttex");
    if (flagTex && flagTex.width > 0 && flagTex.height > 0) {
      g.save();
      g.imageSmoothingEnabled = false;
      g.drawImage(flagTex, curX, flagY, flagW, flagH);
      g.restore();
    }

    const nameX = curX + flagW + 4;
    if (bigRt) {
      drawRtFontSpanAligned(g, bigRt.font, bigRt.atlas, runs, nameX, nameY, fontScale, "left", 1, 0.72);
    }

    curX += Math.max(120, Math.ceil(headerSpan + 26));
  }
}

// --- Native RTFont Watermark ----------------------------------------------

function drawRtFontSpan(
  g: SKRSContext2D,
  font: DecodedRtFont,
  atlas: Canvas,
  runs: Array<{ text: string; color: string }>,
  rightEdgeX: number,
  topY: number,
  scale: number
): void {
  drawRtFontSpanAligned(g, font, atlas, runs, rightEdgeX, topY, scale, "right", 1.5, 0.72);
}

function drawNativeWatermark(
  ctx: ServerContext,
  g: SKRSContext2D,
  world: WorldInstance,
  tile: number,
  wmLogo: Canvas | null
): void {
  const height = world.height || 60;
  const bedrockTopY = (height - 6) * tile;
  const rightMarginLogo = 4;
  const rightMarginText = 17;
  const bottomMargin = 4;
  const logoH = 56;

  if (wmLogo) {
    const logoW = Math.max(1, Math.round((logoH * wmLogo.width) / wmLogo.height));
    const logoX = OUT_W - rightMarginLogo - logoW;
    const logoTopY = OUT_H - bottomMargin - logoH;
    g.drawImage(wmLogo, logoX, logoTopY, logoW, logoH);
  }

  const bigRt = getBigRtFont(ctx);
  if (bigRt) {
    const { font, atlas } = bigRt;
    const pink = font.colorStates.get("#") ?? "#ff8ff3";
    const white = font.colorStates.get("w") ?? "#ffffff";
    const fontScale = 0.385;
    const textTopY = bedrockTopY + 2;
    drawRtFontSpan(
      g,
      font,
      atlas,
      [
        { text: "Visit ", color: pink },
        { text: `"${world.name}"`, color: white },
        { text: " in", color: pink },
      ],
      OUT_W - rightMarginText,
      textTopY,
      fontScale
    );
  }
}

// --- World Render Pipeline (Matches Func 5029 Pass Order) -------------------

interface BaseWorldCacheEntry {
  fp: string;
  canvas: Canvas;
}

interface PngSnapshotCacheEntry {
  fullKey: string;
  png: Buffer;
}

const baseLayerCacheByCtx = new WeakMap<ServerContext, Map<string, BaseWorldCacheEntry>>();
const pngSnapshotCacheByCtx = new WeakMap<ServerContext, Map<string, PngSnapshotCacheEntry>>();
const inFlightPngByCtx = new WeakMap<ServerContext, Map<string, Promise<Buffer>>>();

function mixHash(h: number, v: number): number {
  h ^= v | 0;
  return Math.imul(h, 16777619) | 0;
}

function mixStringHash(h: number, s: string | undefined | null): number {
  if (!s) return mixHash(h, 0x9e3779b1);
  h = mixHash(h, s.length);
  for (let i = 0; i < s.length; i++) {
    h = mixHash(h, s.charCodeAt(i));
  }
  return h;
}

function hashTileExtra(h1: number, h2: number, ex: WorldTile["extra"]): [number, number] {
  if (!ex) return [h1, h2];
  h1 = mixStringHash(h1, ex.kind);
  h2 = mixStringHash(h2, ex.kind);
  switch (ex.kind) {
    case "lock":
      h1 = mixHash(h1, ex.ownerUserId);
      h2 = mixHash(h2, ex.settings | (ex.buildOnly ? 0x100 : 0) | (ex.emptyAir ? 0x200 : 0));
      for (const a of ex.adminIds || []) {
        h1 = mixHash(h1, a);
        h2 = mixHash(h2, a ^ 0x55aa);
      }
      break;
    case "display":
    case "paintingEasel":
      h1 = mixHash(h1, ex.itemId);
      h2 = mixStringHash(h2, ex.kind === "paintingEasel" ? ex.label : undefined);
      break;
    case "displayShelf":
      h1 = mixHash(mixHash(h1, ex.s1), ex.s2);
      h2 = mixHash(mixHash(h2, ex.s3), ex.s4);
      break;
    case "vending":
      h1 = mixHash(mixHash(h1, ex.itemId), ex.price);
      h2 = mixHash(mixHash(h2, ex.wl), ex.count);
      break;
    case "sucker":
      h1 = mixHash(mixHash(h1, ex.itemId), ex.count);
      h2 = mixHash(h2, (ex.enabled ? 1 : 0) | (ex.magnetron ? 2 : 0));
      break;
    case "donation":
      h1 = mixHash(h1, ex.donates.length);
      break;
    case "seed":
      h1 = mixHash(h1, ex.fruitCount);
      h2 = mixHash(h2, Math.floor(ex.plantedAtMs / 1000));
      break;
    case "weatherBg":
      h1 = mixHash(mixHash(h1, ex.itemId), ex.r ?? 0);
      h2 = mixHash(mixHash(h2, ex.g ?? 0), ex.b ?? 0);
      break;
    case "weatherStuff":
      h1 = mixHash(mixHash(h1, ex.itemId), ex.gravity ?? 0);
      h2 = mixHash(h2, (ex.spin ? 1 : 0) | (ex.invert ? 2 : 0));
      break;
    case "mannequin":
      h1 = mixHash(mixHash(mixHash(h1, ex.pose ?? 0), ex.expression ?? 0), ex.skinColor ?? 0);
      h2 = mixHash(mixHash(mixHash(h2, ex.hair), ex.shirt), ex.pants);
      h1 = mixHash(mixHash(mixHash(h1, ex.feet), ex.face), ex.hand);
      h2 = mixHash(mixHash(mixHash(h2, ex.back), ex.mask), ex.neck);
      break;
    case "portrait":
      h1 = mixHash(mixHash(mixHash(h1, ex.expression ?? 0), ex.skinColor ?? 0), ex.hairColor ?? 0);
      h2 = mixHash(mixHash(mixHash(h2, ex.hair), ex.shirt), ex.pants);
      h1 = mixHash(mixHash(mixHash(h1, ex.feet), ex.face), ex.hand);
      h2 = mixHash(mixHash(mixHash(h2, ex.back), ex.mask), ex.neck);
      break;
    case "door":
      h1 = mixStringHash(h1, ex.destination);
      h2 = mixStringHash(mixStringHash(h2, ex.label), ex.id || "");
      h1 = mixStringHash(h1, (ex.stories || []).join("\u0001"));
      h2 = mixStringHash(mixStringHash(h2, (ex.buttons || []).join("\u0001")), (ex.buttonDests || []).join("\u0001"));
      break;
    case "sign":
      h1 = mixStringHash(h1, ex.label);
      break;
    default:
      break;
  }
  return [h1, h2];
}

function computeBaseWorldFingerprint(world: WorldInstance, nowMs: number): string {
  const width = world.width || 100;
  const height = world.height || 60;
  let h1 = 0x811c9dc5 | 0;
  let h2 = 0x9e3779b9 | 0;
  h1 = mixStringHash(h1, world.name);
  h2 = mixHash(mixHash(mixHash(h2, width), height), world.weatherId | 0);
  h1 = mixHash(h1, world.ownerUserId | 0);
  let hasUnreadySeed = false;

  const tiles = world.tiles;
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!t) continue;
    if (t.fg === 0 && t.bg === 0 && t.flags === 0 && !t.extra) continue;
    h1 = mixHash(mixHash(mixHash(h1, i), t.fg), t.bg);
    h2 = mixHash(mixHash(mixHash(h2, i), t.flags), t.parentIndex | 0);
    if (t.extra) {
      if (t.extra.kind === "seed" && (t.flags & TILE_FLAG_SEED) === 0) {
        hasUnreadySeed = true;
      }
      [h1, h2] = hashTileExtra(h1, h2, t.extra);
    }
  }

  const objs = world.objects || [];
  h1 = mixHash(h1, objs.length);
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i];
    if (!o || o.itemId <= 0) continue;
    h1 = mixHash(mixHash(mixHash(h1, o.uid), o.itemId), o.count);
    h2 = mixHash(mixHash(mixHash(h2, Math.round(o.x * 10)), Math.round(o.y * 10)), o.flags);
  }

  if (hasUnreadySeed) {
    const bucket = Math.floor(nowMs / 5000);
    h1 = mixHash(h1, bucket);
    h2 = mixHash(h2, bucket ^ 0x1357);
  }

  return `${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`;
}

function computeOwnerBarFingerprint(ctx: ServerContext, world: WorldInstance): string {
  const mainLock = getWorldLockTile(world);
  if (!mainLock || mainLock.extra?.kind !== "lock") return "none";
  const ex = mainLock.extra;
  if (!ex.ownerUserId || ex.ownerUserId <= 0) return "none";

  const people: Array<{ userId: number; isOwner: boolean }> = [{ userId: ex.ownerUserId, isOwner: true }];
  for (const aid of ex.adminIds || []) {
    if (aid > 0 && aid !== ex.ownerUserId) people.push({ userId: aid, isOwner: false });
  }

  const liveByUserId = new Map<number, PlayerSession>();
  if (ctx.sessions) {
    for (const s of ctx.sessions) {
      if (!liveByUserId.has(s.account.userId) || s.world === world) {
        liveByUserId.set(s.account.userId, s);
      }
    }
  }

  const parts: string[] = [];
  for (let i = 0; i < people.length && i < 14; i++) {
    const person = people[i];
    const liveSession = liveByUserId.get(person.userId);
    const acct = liveSession?.account ?? ctx.findAccountByUserId(person.userId);
    const assigned = assignmentOf(person.userId);
    const rankId = assigned ?? (acct ? rankOf(acct) : "player");
    const slots = acct ? getClothingVector(acct, ctx.itemsDb).join(",") : "0";
    const flip = liveSession ? !!liveSession.facingLeft : !!acct?.lastFacingLeft;
    parts.push(
      `${person.userId}:${person.isOwner ? 1 : 0}:${acct?.name || ""}:${acct?.nickname || ""}:${rankId}:${acct?.flag || ""}:${(acct?.skinColor ?? 0) >>> 0}:${(acct?.hairColor ?? 0) >>> 0}:${acct?.lastEmoteChatExpr ?? 0}:${acct?.lastEmotePose ?? 0}:${flip ? 1 : 0}:${slots}`
    );
  }
  return parts.join("|");
}

export function renderWorldBaseLayer(
  ctx: ServerContext,
  world: WorldInstance,
  wasmAvatar: WasmAvatarRenderer,
  nowMs: number
): Canvas {
  const width = world.width || 100;
  const height = world.height || 60;
  const tile = OUT_W / width;
  const tileScale = tile / TILE_PX;

  const canvas = createCanvas(OUT_W, OUT_H);
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";

  // 1. Weather backdrop (sky, sun, clouds, parallax hills / XML layers)
  renderWeatherBackdrop(ctx, g, world);

  // 2. Background tiles (tile.bg; darken bottom 6 bedrock rows natively in tile pass)
  for (let ty = 0; ty < height; ty++) {
    const isBedrockRow = ty >= height - 6;
    for (let tx = 0; tx < width; tx++) {
      const t = world.tiles[ty * width + tx];
      if (!t || !t.bg) continue;
      const res = getTileCanvas(ctx, world, tx, ty, t.bg, t, true, isBedrockRow);
      if (res) {
        drawTransformed(g, res.canvas, tx * tile, ty * tile, tile, tile, res.flipX);
      }
    }
  }

  // 3. Drop shadow pass (Func 5029:440..1066 — FG blocks at +4,+4; trees at +12,+36; drops at +4 Y)
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const t = world.tiles[ty * width + tx];
      if (!t || !t.fg) continue;
      const meta = ctx.itemIcons.getItemSpriteMeta(t.fg);
      if (!meta || meta.actionType === 133 || (meta.flags & 0x40) !== 0) continue;
      if (meta.actionType === 19 || t.extra?.kind === "seed") {
        drawSeedOrTree(ctx, g, t, tx, ty, tile, nowMs, true);
        continue;
      }
      if (hasVisualEffectSublayer(t.fg, meta.visualEffect, t.flags)) {
        const backRes = getTileCanvas(ctx, world, tx, ty, t.fg, t, false, false, 1);
        if (backRes) {
          const backSh = silhouetteShadow(backRes.canvas, `fgsh:${backRes.cellKey}`);
          drawTransformed(
            g,
            backSh,
            tx * tile + 4 * tileScale,
            ty * tile + 4 * tileScale,
            tile,
            tile,
            backRes.flipX
          );
        }
      }
      const res = getTileCanvas(ctx, world, tx, ty, t.fg, t, false);
      if (res) {
        const sh = silhouetteShadow(res.canvas, `fgsh:${res.cellKey}`);
        drawTransformed(
          g,
          sh,
          tx * tile + 4 * tileScale,
          ty * tile + 4 * tileScale,
          tile,
          tile,
          res.flipX
        );
      }
    }
  }

  for (const obj of world.objects || []) {
    if (!obj || obj.itemId <= 0) continue;
    const meta = ctx.itemIcons.getItemSpriteMeta(obj.itemId);
    if (!meta || (meta.flags & 0x40) !== 0) continue;
    const info = getDropRenderInfo(ctx, obj.itemId);
    if (!info) continue;
    const sz = tile * info.scaleMult;
    const sh = silhouetteShadow(info.canvas, `dropsh:${obj.itemId}`);
    g.save();
    g.globalAlpha = 0.7;
    g.drawImage(
      sh,
      (obj.x + 12) * tileScale - sz / 2,
      (obj.y + 12) * tileScale - sz / 2,
      sz,
      sz
    );
    g.restore();
  }

  // 4. Foreground tiles + trees/seeds + extras (defer Property_Foreground 0x2000 like Display Box & Picket Fence until step 5c)
  for (let ty = 0; ty < height; ty++) {
    const isBedrockRow = ty >= height - 6;
    for (let tx = 0; tx < width; tx++) {
      const t = world.tiles[ty * width + tx];
      if (!t) continue;
      const ox = tx * tile;
      const oy = ty * tile;
      if (t.fg) {
        const meta = ctx.itemIcons.getItemSpriteMeta(t.fg);
        if (meta && (meta.actionType === 19 || t.extra?.kind === "seed")) {
          drawSeedOrTree(ctx, g, t, tx, ty, tile, nowMs, false);
        } else if (!meta || (meta.flags & 0x2000) === 0) {
          if (t.extra?.kind === "display") {
            drawDisplayBlockUnderlay(ctx, g, t, ox, oy, tile);
          }
          if (meta && hasVisualEffectSublayer(t.fg, meta.visualEffect, t.flags)) {
            const backRes = getTileCanvas(ctx, world, tx, ty, t.fg, t, false, isBedrockRow, 1);
            if (backRes) {
              drawTransformed(g, backRes.canvas, ox, oy, tile, tile, backRes.flipX);
            }
          }
          const res = getTileCanvas(ctx, world, tx, ty, t.fg, t, false, isBedrockRow);
          if (res) {
            drawTransformed(g, res.canvas, ox, oy, tile, tile, res.flipX);
          }
          drawTileExtraOverlay(ctx, g, t, ox, oy, tile, wasmAvatar);
        }
      } else if (!t.bg && (t.flags & TILE_FLAG_GLUE) !== 0) {
        // Block Glue on empty air tile (particles.rttex frame 5,5, alpha 127/255 per GLUE_FUNC_BODY_HEX)
        const glue = getSheetCellCanvas(ctx, "game/particles.rttex", 5, 5, 32, 32);
        if (glue) {
          g.save();
          g.globalAlpha = 127 / 255;
          g.drawImage(glue, ox, oy, tile, tile);
          g.restore();
        }
      }
    }
  }

  // 5. Water (0x0400) & Fire (0x1000) overlays (Func 5029:10118..10726)
  // Native GL depth test (GL_LESS at z=0.45) lets earlier scan tiles win overlap seams,
  // while Func 2428:852 + Func 2489 draw fire additively (GL_SRC_ALPHA, GL_ONE) at alpha 180/255.
  let fireLayer: Canvas | null = null;
  let fireCtx: SKRSContext2D | null = null;
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const t = world.tiles[ty * width + tx];
      if (!t) continue;
      const ox = tx * tile;
      const oy = ty * tile;
      if ((t.flags & TILE_FLAG_WATER) !== 0) {
        const [wx, wy] = computeOverlayBitmask47(world, tx, ty, TILE_FLAG_WATER, true);
        const wCell = getSheetCellCanvas(ctx, "game/water.rttex", wx, wy, 32, 32);
        if (wCell) {
          g.save();
          g.globalAlpha = 170 / 255;
          g.drawImage(wCell, ox, oy, tile, tile);
          g.restore();
        }
      }
      if ((t.flags & TILE_FLAG_BURNT) !== 0) {
        const [fx, fy] = computeOverlayBitmask47(world, tx, ty, TILE_FLAG_BURNT, false);
        const fCell = getSheetCellCanvas(ctx, "game/fire.rttex", fx, fy, 32, 32);
        if (fCell) {
          if (!fireLayer) {
            fireLayer = createCanvas(OUT_W, OUT_H);
            fireCtx = fireLayer.getContext("2d");
            fireCtx.globalCompositeOperation = "destination-over";
          }
          const fSz = tile * 1.1;
          const off = (tile - fSz) / 2;
          fireCtx!.drawImage(fCell, ox + off, oy + off, fSz, fSz);
        }
      }
    }
  }
  if (fireLayer) {
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 180 / 255;
    g.drawImage(fireLayer, 0, 0);
    g.restore();
  }

  // 5b. Lock Area Outlines (Func 5029:4412..4875 -> drawn crisp over blocks and behind 0x2000 / dropped items)
  drawLockOutlines(ctx, g, world, tile);

  // 5c. Property_Foreground (0x2000) tiles (patchDisplayForegroundPass func 1518 -> Display Box 1422, Picket Fence 264, etc. BEFORE dropped items)
  for (let ty = 0; ty < height; ty++) {
    const isBedrockRow = ty >= height - 6;
    for (let tx = 0; tx < width; tx++) {
      const t = world.tiles[ty * width + tx];
      if (!t || !t.fg) continue;
      const meta = ctx.itemIcons.getItemSpriteMeta(t.fg);
      if (!meta || meta.actionType === 19 || t.extra?.kind === "seed" || (meta.flags & 0x2000) === 0) continue;
      const ox = tx * tile;
      const oy = ty * tile;
      if (t.extra?.kind === "display") {
        drawDisplayBlockUnderlay(ctx, g, t, ox, oy, tile);
      }
      if (hasVisualEffectSublayer(t.fg, meta.visualEffect, t.flags)) {
        const backRes = getTileCanvas(ctx, world, tx, ty, t.fg, t, false, isBedrockRow, 1);
        if (backRes) {
          drawTransformed(g, backRes.canvas, ox, oy, tile, tile, backRes.flipX);
        }
      }
      const res = getTileCanvas(ctx, world, tx, ty, t.fg, t, false, isBedrockRow);
      if (res) {
        drawTransformed(g, res.canvas, ox, oy, tile, tile, res.flipX);
      }
      drawTileExtraOverlay(ctx, g, t, ox, oy, tile, wasmAvatar);
    }
  }

  // 6. Dropped Items (patchDisplayForegroundPass insert5029 -> drawn OVER 0x2000 Display Box, Func 887 icon -> pickup_box -> count)
  const dropRt = getDropCountRtFont(ctx) ?? getBigRtFont(ctx);
  const dropCountScale = dropRt && dropRt.font.lineHeight < 50 ? 0.3 * tileScale : 0.135 * tileScale;
  for (const obj of world.objects || []) {
    if (!obj || obj.itemId <= 0) continue;
    const info = getDropRenderInfo(ctx, obj.itemId);
    if (!info) continue;
    const dx = (obj.x + 8) * tileScale;
    const dy = (obj.y + 8) * tileScale;
    const sz = tile * info.scaleMult;
    g.drawImage(info.canvas, dx - sz / 2, dy - sz / 2, sz, sz);
    const box = getDropPickupBox(ctx, obj.itemId);
    if (box) {
      const bSz = 20 * tileScale;
      g.drawImage(box, dx - bSz / 2, dy - bSz / 2, bSz, bSz);
    }
    const meta = ctx.itemIcons.getItemSpriteMeta(obj.itemId);
    if (
      dropRt &&
      obj.count >= 2 &&
      meta?.actionType !== 4 &&
      obj.itemId !== 2034 &&
      obj.itemId !== 2036
    ) {
      drawRtFontSpanAligned(
        g,
        dropRt.font,
        dropRt.atlas,
        [{ text: String(obj.count), color: "#ffffff" }],
        dx + 7 * tileScale,
        dy,
        dropCountScale,
        "right",
        Math.max(0.7, tileScale * 1.4),
        150 / 255
      );
    }
  }

  // 7. Weather Foreground pass (Func 5029:10859 -> 5419 -> 5355 -> 2836(..., 1))
  renderWeatherForeground(ctx, g, world);
  return canvas;
}

export async function renderWorldPng(ctx: ServerContext, world: WorldInstance): Promise<Buffer> {
  const [wasmAvatar, wmLogo] = await Promise.all([
    getWasmAvatarRenderer(ctx.rootDir, ctx.itemsDb),
    getWatermarkLogoCanvas(ctx.rootDir),
  ]);

  let baseCache = baseLayerCacheByCtx.get(ctx);
  if (!baseCache) {
    baseCache = new Map();
    baseLayerCacheByCtx.set(ctx, baseCache);
  }
  let pngCache = pngSnapshotCacheByCtx.get(ctx);
  if (!pngCache) {
    pngCache = new Map();
    pngSnapshotCacheByCtx.set(ctx, pngCache);
  }
  let inFlight = inFlightPngByCtx.get(ctx);
  if (!inFlight) {
    inFlight = new Map();
    inFlightPngByCtx.set(ctx, inFlight);
  }

  const worldKey = world.name.toUpperCase();
  const width = world.width || 100;
  const tile = OUT_W / width;

  for (let attempt = 0; attempt < 3; attempt++) {
    const nowMs = Date.now();
    const baseFp = computeBaseWorldFingerprint(world, nowMs);
    const ownerFp = computeOwnerBarFingerprint(ctx, world);
    const fullKey = `${baseFp}#${ownerFp}`;

    const snap = pngCache.get(worldKey);
    if (snap && snap.fullKey === fullKey) {
      return snap.png;
    }

    const inflightKey = `${worldKey}:${fullKey}`;
    const existingPromise = inFlight.get(inflightKey);
    if (existingPromise) {
      return existingPromise;
    }

    const renderPromise = (async (): Promise<Buffer> => {
      let baseEntry = baseCache!.get(worldKey);
      if (!baseEntry || baseEntry.fp !== baseFp) {
        const baseCanvas = renderWorldBaseLayer(ctx, world, wasmAvatar, nowMs);
        baseEntry = { fp: baseFp, canvas: baseCanvas };
        baseCache!.set(worldKey, baseEntry);
        boundCache(baseCache!, 6);
      }

      const outCanvas = createCanvas(OUT_W, OUT_H);
      const outG = outCanvas.getContext("2d");
      outG.drawImage(baseEntry.canvas, 0, 0);

      // 8. World Owner & Admins Bedrock Bar + Native Watermark
      drawBedrockOwnerBar(ctx, outG, world, tile, wasmAvatar);
      drawNativeWatermark(ctx, outG, world, tile, wmLogo);

      return outCanvas.encode("png");
    })();

    inFlight.set(inflightKey, renderPromise);
    let png: Buffer;
    try {
      png = await renderPromise;
    } finally {
      if (inFlight.get(inflightKey) === renderPromise) {
        inFlight.delete(inflightKey);
      }
    }

    const latestBaseFp = computeBaseWorldFingerprint(world, Date.now());
    const latestOwnerFp = computeOwnerBarFingerprint(ctx, world);
    const latestFullKey = `${latestBaseFp}#${latestOwnerFp}`;
    pngCache.set(worldKey, { fullKey, png });
    boundCache(pngCache, 16);

    if (latestFullKey === fullKey || attempt === 2) {
      return png;
    }
  }

  throw new Error("Unexpected render loop termination");
}

// --- command flow ---------------------------------------------------------

function isWorldOwner(session: PlayerSession): boolean {
  const world = session.world;
  if (!world) return false;
  const owner = worldOwnerId(world);
  return owner !== 0 && owner === session.account.userId;
}

export function handleRenderWorldCommand(session: PlayerSession): void {
  if (!session.world) {
    OnConsoleMessage(session, "`4You must be in a world to render it.``");
    return;
  }
  if (!isWorldOwner(session)) {
    OnConsoleMessage(session, "`oSorry, only the world owner can render this world.``");
    return;
  }
  if (!discordConfigured()) {
    OnConsoleMessage(session, "`4World render is unavailable right now.``");
    return;
  }
  if (!discordStatus(session.account).linked) {
    openDiscordRequiredDialog(session);
    return;
  }
  openWorldRenderDialog(session);
}

function openDiscordRequiredDialog(session: PlayerSession): void {
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wDiscord Not Linked``", DISCORD_ICON_ITEM_ID)
    .addSpacer("small")
    .addTextbox("World renders are posted to our Discord server, so your Discord account has to be linked first.")
    .addTextbox("Link your Discord now, then run /renderworld again.")
    .endDialog("world_render_not_linked", "Cancel", "Link Discord");
  OnDialogRequest(session, dlg);
}

// Same layout/colors as the native World Render dialog.
function openWorldRenderDialog(session: PlayerSession): void {
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wWorld Render``", WORLD_RENDER_ICON)
    .addSpacer("small")
    .addTextbox(
      "World rendering means we'll make a picture of your `5ENTIRE WORLD``, host it on our server publicly, for anybody to view."
    )
    .addTextbox(" ")
    .addTextbox(
      "`4Warning:`` This picture will also include you and all co-owners on your `5World Lock.``"
    )
    .addTextbox("If you'd like to keep that information private, click Cancel!")
    .endDialog("world_render_dialog", "Cancel", "Render it!");
  OnDialogRequest(session, dlg);
}

/** Native Growtopia "World Render Share" dialog, shown when the picture is done. */
export function openWorldRenderShareDialog(session: PlayerSession, worldName: string): void {
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wWorld Render Share``", WORLD_RENDER_ICON)
    .addTextbox("Your world has been rendered!")
    .addTextbox("Your picture is posted in our Discord server - open the `w#world-render`` channel to view it.")
    .addButton("world_render_back", "`wBack``", "noflags")
    .endDialog("world_render_share", "", "");
  OnDialogRequest(session, dlg);
}

/** Owner rank renders whenever they like; everyone else waits out the rate limit. */
export function renderCooldownLeftMs(session: PlayerSession, now: number = Date.now()): number {
  if (rankOf(session.account) === "owner") return 0;
  return Math.max(0, RENDER_COOLDOWN_MS - (now - (lastRenderMs.get(session) ?? 0)));
}

export function markRenderStarted(session: PlayerSession, now: number = Date.now()): void {
  lastRenderMs.set(session, now);
}

export function renderCooldownMessage(leftMs: number): string {
  return `\`oYou must wait ${Math.ceil(leftMs / 1000)} seconds before you can render this world again.\`\``;
}

// Called when the player presses "Render it!".
export async function startWorldRender(ctx: ServerContext, session: PlayerSession): Promise<void> {
  try {
    const world = session.world;
    if (!world) {
      OnConsoleMessage(session, "`4You must be in a world to render it.``");
      return;
    }
    if (!isWorldOwner(session)) {
      OnConsoleMessage(session, "`oSorry, only the world owner can render this world.``");
      return;
    }
    const status = discordStatus(session.account);
    if (!status.linked) {
      openDiscordRequiredDialog(session);
      return;
    }
    const now = Date.now();
    const left = renderCooldownLeftMs(session, now);
    if (left > 0) {
      OnConsoleMessage(session, renderCooldownMessage(left));
      return;
    }
    markRenderStarted(session, now);

    OnConsoleMessage(session, WORLD_RENDER_MESSAGE);

    let png: Buffer;
    try {
      png = await renderWorldPng(ctx, world);
    } catch (err) {
      console.warn("[WorldRender] render failed", err);
      OnConsoleMessage(session, "`4World render failed.``");
      return;
    }

    if (!ctx.sessions.has(session)) return;
    const content = `**World Render** \`${world.name}\` by ${session.account.name} (Discord @${status.username})`;
    const ok = await sendWorldRenderToDiscord(png, content);
    console.log("[WorldRender] upload", ok ? "ok" : "failed", world.name, png.length, "bytes");
    if (!ctx.sessions.has(session)) return;
    openWorldRenderShareDialog(session, world.name);
  } catch (err) {
    console.warn("[WorldRender] unexpected failure", err);
    OnConsoleMessage(session, "`4World render failed.``");
  }
}
