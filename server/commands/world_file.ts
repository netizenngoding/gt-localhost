/**
 * World file exchange: /exportworld and /importworld + the watched import folder.
 *
 * A world file is the same JSON shape MagnoliaProxy writes (an array with one
 * world object) so a proxy export can be dropped straight into
 * `data_store/imports/` and picked up without editing worlds.json by hand.
 *
 * Tiles carry `extraHex`: the exact bytes serializeSingleTile would emit after
 * the 8-byte tile header. The importer re-attaches them as {kind:"raw"} tiles,
 * which the map serializer writes back byte-for-byte, so an exported world can
 * be re-imported without any lossy re-interpretation of the extra data.
 */

import * as fs from "fs";
import * as path from "path";
import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import { hydrateWorldFromDisk, type PersistedWorld, type WorldInstance } from "../database/world";
import { OnConsoleMessage, OnTextOverlay } from "../onVariant";
import { makeWorldMapPacket, serializeSingleTile, type DroppedObject, type WorldTile } from "../proton/packet";

/** Highest item id the 1.50 web client can resolve. Anything above it traps the wasm renderer. */
export const CLIENT_MAX_ID = 17720;

/** Extra types this client build never implements: the tile cannot be sent at all. */
const UNSUPPORTED_EXTRA_TYPES = new Set([11, 47, 128]);

export interface WorldFileTile {
  fg: number;
  bg: number;
  parentIndex: number;
  flags: number;
  extra?: Record<string, unknown>;
  extraHex?: string;
}

export interface WorldFile {
  name: string;
  width: number;
  height: number;
  tiles: WorldFileTile[];
  objects: DroppedObject[];
  lastObjectUid: number;
  weatherId: number;
}

export function importsDir(ctx: ServerContext): string {
  return path.join(ctx.rootDir, "data_store", "imports");
}

export function exportedDir(ctx: ServerContext): string {
  return path.join(ctx.rootDir, "data_store", "exports");
}

export interface ImportReport {
  tiles: number;
  nonBlank: number;
  extrasKept: number;
  extrasDropped: number;
  idsBlanked: number;
  paintClamped: number;
  badParents: number;
  objects: number;
  objectsDropped: number;
}

function toInt(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

/** Exact extra bytes of a live tile, or undefined when the tile has none. */
function tileExtraHex(tile: WorldTile, nowMs: number): string | undefined {
  if (!tile.extra) return undefined;
  try {
    const wire = serializeSingleTile(tile, nowMs);
    return wire.length > 8 ? wire.subarray(8).toString("hex") : undefined;
  } catch {
    return undefined;
  }
}

export function worldToFile(world: WorldInstance, nowMs = Date.now()): WorldFile {
  const tiles: WorldFileTile[] = world.tiles.map((tile) => ({
    fg: tile.fg,
    bg: tile.bg,
    parentIndex: tile.parentIndex || 0,
    flags: tile.flags || 0,
    ...(tile.extra ? { extra: tile.extra as unknown as Record<string, unknown> } : {}),
    ...(tileExtraHex(tile, nowMs) ? { extraHex: tileExtraHex(tile, nowMs) } : {}),
  }));
  return {
    name: world.name,
    width: world.width,
    height: world.height,
    tiles,
    objects: world.objects.map((o) => ({ uid: o.uid, itemId: o.itemId, x: o.x, y: o.y, count: o.count, flags: o.flags })),
    lastObjectUid: world.lastObjectUid || 1,
    weatherId: world.weatherId || 0,
  };
}

/**
 * Validate and normalise a world file into a PersistedWorld this client can render.
 * Everything the 1.50 client cannot resolve is neutralised here instead of being
 * sent to the wasm renderer (that is what "memory access out of bounds" meant).
 */
export function fileToPersisted(
  ctx: ServerContext,
  file: WorldFile,
): { persisted: PersistedWorld; report: ImportReport } {
  const name = String(file.name || "").toUpperCase();
  if (!/^[A-Z0-9]{1,23}$/.test(name)) throw new Error(`invalid world name "${file.name}"`);
  const width = toInt(file.width);
  const height = toInt(file.height);
  if (width < 1 || height < 1 || width > 1000 || height > 1000) throw new Error(`invalid size ${file.width}x${file.height}`);
  const total = width * height;
  if (!Array.isArray(file.tiles) || file.tiles.length !== total) {
    throw new Error(`expected ${total} tiles, file has ${Array.isArray(file.tiles) ? file.tiles.length : 0}`);
  }

  const report: ImportReport = {
    tiles: total, nonBlank: 0, extrasKept: 0, extrasDropped: 0,
    idsBlanked: 0, paintClamped: 0, badParents: 0, objects: 0, objectsDropped: 0,
  };

  const tiles: WorldTile[] = new Array(total);
  for (let i = 0; i < total; i++) {
    const src = file.tiles[i] as WorldFileTile;
    let fg = toInt(src.fg);
    let bg = toInt(src.bg);
    let flags = toInt(src.flags) & 0xffff;
    let parentIndex = toInt(src.parentIndex);
    if (fg < 0 || fg > 0xffff || (fg > 0 && !ctx.itemsDb.get(fg)) || fg >= CLIENT_MAX_ID) { if (fg !== 0) report.idsBlanked++; fg = 0; flags = 0; }
    if (bg < 0 || bg > 0xffff || (bg > 0 && !ctx.itemsDb.get(bg)) || bg >= CLIENT_MAX_ID) { if (bg !== 0) report.idsBlanked++; bg = 0; }
    if (parentIndex < 0 || parentIndex >= total) { if (parentIndex !== 0) report.badParents++; parentIndex = 0; }

    let extra: WorldTile["extra"];
    if (fg > 0 && typeof src.extraHex === "string" && /^[0-9a-fA-F]+$/.test(src.extraHex) && src.extraHex.length % 2 === 0) {
      const bytes = Buffer.from(src.extraHex, "hex");
      const type = bytes.length > 0 ? bytes[0] : 0;
      if (UNSUPPORTED_EXTRA_TYPES.has(type)) {
        // Leaving the extra out while the item still demands one desyncs the tile stream,
        // so the whole tile goes (proven with the TRADE capture).
        fg = 0; bg = 0; flags = 0; report.extrasDropped++;
      } else {
        if (bytes.length >= 5 && (type === 35 || type === 62)) {
          const id = bytes.readUInt32LE(1);
          if (id >= CLIENT_MAX_ID) { bytes.writeUInt32LE(0, 1); report.paintClamped++; }
        }
        extra = { kind: "raw", hex: bytes.toString("hex") } as WorldTile["extra"];
        report.extrasKept++;
      }
    } else if (fg > 0 && src.extra) {
      // A semantic extra from another server: we cannot prove it serialises to the same
      // bytes, so it is dropped rather than risking a desynced tile stream.
      report.extrasDropped++;
    }

    tiles[i] = { fg, bg, parentIndex, flags, ...(extra ? { extra } : {}), ...(extra ? { verbatim: true } : {}) };
    if (fg || bg) report.nonBlank++;
  }

  const objects: DroppedObject[] = [];
  const rawObjects = Array.isArray(file.objects) ? file.objects : [];
  for (const o of rawObjects) {
    const itemId = toInt((o as DroppedObject).itemId);
    const count = toInt((o as DroppedObject).count, 1);
    const x = Number((o as DroppedObject).x);
    const y = Number((o as DroppedObject).y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || itemId <= 0 || itemId >= CLIENT_MAX_ID || count <= 0 || !ctx.itemsDb.get(itemId)) {
      report.objectsDropped++;
      continue;
    }
    objects.push({ uid: toInt((o as DroppedObject).uid, objects.length + 1), itemId, x, y, count: Math.min(count, 0xffff), flags: 1 });
  }
  report.objects = objects.length;

  const lastObjectUid = Math.max(1, toInt(file.lastObjectUid, 1), ...objects.map((o) => o.uid));
  const weatherId = Math.max(0, Math.min(85, toInt(file.weatherId)));

  const persisted: PersistedWorld = {
    name, width, height, tiles, objects, lastObjectUid, weatherId,
    ownerUserId: 0,
    spawnX: Math.floor((width * 32) / 2),
    spawnY: Math.floor((height * 32) / 2),
  };
  return { persisted, report };
}

export interface ExportResult { path: string; bytes: number; file: WorldFile }

export function exportWorldData(ctx: ServerContext, world: WorldInstance): ExportResult {
  const dir = exportedDir(ctx);
  fs.mkdirSync(dir, { recursive: true });
  const file = worldToFile(world);
  const json = JSON.stringify([file]);
  const target = path.join(dir, `${world.name.toUpperCase()}.json`);
  fs.writeFileSync(target, json);
  return { path: target, bytes: json.length, file };
}

export function importWorldData(
  ctx: ServerContext,
  file: WorldFile,
): { name: string; report: ImportReport; reconnected: number } {
  const { persisted, report } = fileToPersisted(ctx, file);
  const existing = ctx.worlds.get(persisted.name);
  if (existing && existing.peers.size > 0) {
    throw new Error(`players are inside ${persisted.name}; leave the world before importing it`);
  }
  const world = hydrateWorldFromDisk(persisted);
  ctx.worlds.set(persisted.name, world);
  ctx.dirty = true;
  ctx.savePersistentState();
  return { name: persisted.name, report, reconnected: 0 };
}

/** Reads one file that contains either a single world object or an array of them. */
export function readWorldFile(filePath: string): WorldFile[] {
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as WorldFile | WorldFile[];
  const list = Array.isArray(raw) ? raw : [raw];
  return list.filter((w) => w && typeof w === "object" && Array.isArray((w as WorldFile).tiles));
}

/* ------------------------------ chat report ------------------------------ */

interface ItemCount { id: number; count: number; name: string }

/** Per-item block census: exactly what a GrowScan world-blocks readout is for. */
function blockCensus(ctx: ServerContext, world: WorldInstance): ItemCount[] {
  const counts = new Map<number, number>();
  for (const t of world.tiles) {
    if (t.fg > 0) counts.set(t.fg, (counts.get(t.fg) || 0) + 1);
  }
  const out: ItemCount[] = [];
  for (const [id, count] of counts) {
    out.push({ id, count, name: ctx.itemsDb.get(id)?.name || "Unknown Block" });
  }
  out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return out;
}

function blockCounts(world: WorldInstance) {
  let blocks = 0, backgrounds = 0, seeds = 0, locks = 0, vending = 0, displays = 0, doors = 0, signs = 0;
  for (const t of world.tiles) {
    if (t.fg > 0) blocks++;
    if (t.bg > 0) backgrounds++;
    const kind = t.extra && (t.extra as { kind?: string }).kind;
    if (kind === "seed") seeds++;
    else if (kind === "lock") locks++;
    else if (kind === "vending") vending++;
    else if (kind === "display" || kind === "displayShelf") displays++;
    else if (kind === "door") doors++;
    else if (kind === "sign") signs++;
  }
  let stacks = 0, items = 0;
  for (const o of world.objects) { if (o.itemId > 0 && o.count > 0) { stacks++; items += o.count; } }
  return { blocks, backgrounds, seeds, locks, vending, displays, doors, signs, stacks, items };
}

/** `/exportworld` writes the file and answers in chat, the same way /edit does. No dialog. */
export function exportWorldToChat(ctx: ServerContext, session: PlayerSession, world: WorldInstance): void {
  let result: ExportResult;
  try {
    result = exportWorldData(ctx, world);
  } catch (err) {
    OnConsoleMessage(session, `>> Export failed: ${(err as Error).message}`);
    return;
  }
  const c = blockCounts(world);
  const kb = (result.bytes / 1024).toFixed(1);
  OnConsoleMessage(session, `>> Exported \`$${world.name}\`o to data_store/exports/${path.basename(result.path)} (${kb} KB).`);
  OnConsoleMessage(session, `>> Size: \`$${world.width}x${world.height}\`o - Blocks: \`2${c.blocks}\`o, Backgrounds: \`2${c.backgrounds}\`o.`);
  OnConsoleMessage(session, `>> Seeds: \`2${c.seeds}\`o, Locks: \`2${c.locks}\`o, Vending: \`2${c.vending}\`o, Displays: \`2${c.displays}\`o, Doors: \`2${c.doors}\`o, Signs: \`2${c.signs}\`o.`);
  OnConsoleMessage(session, `>> Dropped items: \`2${c.stacks}\`o stacks (\`2${c.items}\`o items) - Weather: \`2${world.weatherId}\`o.`);
  const census = blockCensus(ctx, world).slice(0, 5);
  if (census.length) {
    OnConsoleMessage(session, ">> Top blocks: " + census.map((item) => `${item.name} \`2x${item.count}\`o`).join(", ") + ".");
  }
}

/* --------------------------- import watcher --------------------------- */

/** Folder MagnoliaProxy writes `<WORLD>.json` / `_all_worlds.json` into. */
function proxyWorldsDir(): string | undefined {
  // Opt-in only: the proxy folder is scanned when GT_PROXY_WORLDS_DIR is set, or when a
  // MagnoliaProxy checkout sits next to this repo. Never a hardcoded absolute path, so a
  // half-parsed proxy export can never silently overwrite a working world.
  const candidates = [
    process.env.GT_PROXY_WORLDS_DIR,
    path.resolve(process.cwd(), "..", "MagnoliaProxy", "MagnoliaProxy", "x64", "Release", "worlds"),
  ].filter((p): p is string => !!p);
  for (const dir of candidates) {
    try { if (fs.statSync(dir).isDirectory()) return dir; } catch { /* keep looking */ }
  }
  return undefined;
}

function importJsonFile(ctx: ServerContext, filePath: string): string[] {
  const out: string[] = [];
  for (const file of readWorldFile(filePath)) {
    try {
      const r = importWorldData(ctx, file);
      const msg = `[import] ${path.basename(filePath)} -> ${r.name} tiles=${r.report.tiles} blocks=${r.report.nonBlank} extras=${r.report.extrasKept}/${r.report.extrasDropped} paint=${r.report.paintClamped} drops=${r.report.objects}`;
      console.log(msg);
      out.push(msg);
    } catch (err) {
      const msg = `[import] ${path.basename(filePath)} -> ${(file as WorldFile).name || "?"} FAILED: ${(err as Error).message}`;
      console.log(msg);
      out.push(msg);
    }
  }
  return out;
}

export function importPendingWorlds(ctx: ServerContext): string[] {
  const dir = importsDir(ctx);
  fs.mkdirSync(dir, { recursive: true });
  const done = path.join(dir, "done");
  const logs: string[] = [];
  let names: string[] = [];
  try { names = fs.readdirSync(dir).filter((n) => n.toLowerCase().endsWith(".json")); } catch { return logs; }
  for (const name of names) {
    const full = path.join(dir, name);
    try {
      logs.push(...importJsonFile(ctx, full));
      fs.mkdirSync(done, { recursive: true });
      fs.renameSync(full, path.join(done, `${Date.now()}-${name}`));
    } catch (err) {
      logs.push(`[import] ${name} unreadable: ${(err as Error).message}`);
    }
  }
  return logs;
}

/** Imports worlds from the proxy export folder whenever its aggregate file changes. */
export function importProxyWorldsIfChanged(ctx: ServerContext, state: { mtimeMs: number }): string[] {
  const dir = proxyWorldsDir();
  if (!dir) return [];
  const aggregate = path.join(dir, "_all_worlds.json");
  let stat: fs.Stats;
  try { stat = fs.statSync(aggregate); } catch { return []; }
  if (stat.mtimeMs <= state.mtimeMs) return [];
  state.mtimeMs = stat.mtimeMs;
  return importJsonFile(ctx, aggregate);
}

export function startWorldImportWatcher(ctx: ServerContext): void {
  const state = { mtimeMs: 0 };
  const tick = () => {
    try { importProxyWorldsIfChanged(ctx, state); } catch (err) { console.log(`[import] proxy scan failed: ${(err as Error).message}`); }
    try { importPendingWorlds(ctx); } catch (err) { console.log(`[import] folder scan failed: ${(err as Error).message}`); }
  };
  tick();
  const timer = setInterval(tick, 3000);
  timer.unref();
}
