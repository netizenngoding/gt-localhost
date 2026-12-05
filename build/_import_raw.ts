import * as fs from "fs";
import { serializeSingleTile } from "../server/proton/packet";
const MAXID = 17720;
const BIN = "C:/Users/User/Downloads/MagnoliaProxy/MagnoliaProxy/x64/Release/dump/world_TRADE.bin";
const apply = process.argv.includes("--apply");
const bin = fs.readFileSync(BIN);
const src = JSON.parse(fs.readFileSync("build/world_TRADE_tiles.json", "utf8"));
const now = Date.now();
const mk = (t: any, blank: boolean) => {
  let fg = t.fg, bg = t.bg;
  const fl = t.flags >>> 0;
  let extra = t.extra;
  if (blank) {
    if (fg >= MAXID) { fg = 0; extra = null; }
    if (bg >= MAXID) bg = 0;
  }
  return { fg, bg, parentIndex: fl & 0xffff, flags: (fl >>> 16) & 0xffff, verbatim: true as const, extra: extra ? { kind: "raw" as const, hex: extra.hex } : undefined };
};
const raw = src.tiles.map((t: any) => mk(t, false));
const wire = Buffer.concat(raw.map((t: any) => serializeSingleTile(t as any, now)));
const want = bin.subarray(90, 56866);
let diff = -1;
for (let i = 0; i < Math.min(wire.length, want.length); i++) if (wire[i] !== want[i]) { diff = i; break; }
console.log("verbatim parity: wire", wire.length, "want", want.length, "firstDiff", diff, "extras", raw.filter((t: any) => t.extra).length);
if (diff !== -1) { console.log("ABORT"); process.exit(1); }
const tiles = src.tiles.map((t: any) => mk(t, true));
const blanked = tiles.filter((t: any, i: number) => t.fg !== src.tiles[i].fg || t.bg !== src.tiles[i].bg).length;
console.log("blanked", blanked, "extras kept", tiles.filter((t: any) => t.extra).length);
// The 1.50 client resolves item ids *inside* extras as well: a painting easel stores the
// painted item id, and an id the local items.dat does not have traps the wasm renderer
// ("memory access out of bounds" -> the client dies right after the map loads). Clamp it.
// Extra types this client build never implements are dropped with the tile instead, because
// leaving the extra out while the item still demands one desyncs the whole tile stream.
const CLIENT_MAX_ID = 17720;
const UNSUPPORTED_EXTRA = new Set([11, 47, 128]);
let paintClamped = 0, unsupportedDropped = 0;
for (const t of tiles) {
  if (!t.extra || t.extra.kind !== "raw") continue;
  const b = Buffer.from(t.extra.hex, "hex");
  if (b.length >= 5 && b[0] === 35) {
    if (b.readUInt32LE(1) >= CLIENT_MAX_ID) {
      b.writeUInt32LE(0, 1);
      t.extra = { kind: "raw", hex: b.toString("hex") };
      paintClamped++;
    }
  } else if (UNSUPPORTED_EXTRA.has(b[0])) {
    t.fg = 0; t.bg = 0; t.flags = 0; t.parentIndex = 0; t.extra = undefined;
    unsupportedDropped++;
  }
}
console.log("paint ids clamped", paintClamped, "unsupported-extra tiles dropped", unsupportedDropped);
if (!apply) { console.log("dry run"); process.exit(0); }
const worlds = JSON.parse(fs.readFileSync("data_store/worlds.json", "utf8"));
const idx = worlds.findIndex((w: any) => w.name === "TRADE");
const w = worlds[idx];
w.tiles = tiles.map((t: any) => ({ ...t, damage: 0 }));
w.width = 100; w.height = 60; w.tileCount = 6000;
w.spawnX = 1600; w.spawnY = 960;
w.objects = []; w.lastObjectUid = 1; w.ownerUserId = 1004;
const json = JSON.stringify(worlds);
JSON.parse(json);
fs.writeFileSync("data_store/worlds.json", json);
console.log("applied world", idx, "bytes", json.length);