import * as fs from "fs";
const TILE = 100 * 60;
const now = Date.now();
const OWNER_UID = 1004;
const w = JSON.parse(fs.readFileSync("build/world_TRADE_tiles.json", "utf8"));
if (w.tiles.length !== TILE) throw new Error("tile count " + w.tiles.length);
const BULLETIN = new Set([658, 3524, 4516, 6286, 6288, 6290, 8878]);
function mapExtra(fg: number, e: any) {
  if (!e) return undefined;
  const buf = Buffer.from(e.hex, "hex");
  try {
    if (e.type === 35) { const L = buf.readUInt16LE(5); return { kind: "paintingEasel", itemId: buf.readUInt32LE(1), label: buf.subarray(7, 7 + L).toString("utf8") }; }
    if (e.type === 3) return { kind: "lock", ownerUserId: OWNER_UID, ownerName: "magnolia", adminIds: [] as number[], settings: buf[1] };
    if (e.type === 24) return { kind: "vending", itemId: buf.readUInt32LE(1), price: buf.readInt32LE(5), count: 1, wl: 0 };
    if (e.type === 2) { const L = buf.readUInt16LE(1); return { kind: "sign", label: buf.subarray(3, 3 + L).toString("utf8") }; }
    if (e.type === 4) return { kind: "seed", plantedAtMs: now - buf.readUInt32LE(1) * 1000, fruitCount: buf[5] };
  } catch { return undefined; }
  return undefined;
}
const tiles = w.tiles.map((t: any) => {
  const out: any = { fg: t.fg, bg: t.bg, parentIndex: 0, flags: t.flags & ~0x0002 };
  const ex = mapExtra(t.fg, t.extra);
  if (ex) out.extra = ex;
  return out;
});
const worlds = JSON.parse(fs.readFileSync("data_store/worlds.json", "utf8"));
const idx = worlds.findIndex((x: any) => x.name === "TRADE");
const prev = idx >= 0 ? worlds[idx] : null;
const world = {
  name: "TRADE", width: 100, height: 60, tiles, objects: [], lastObjectUid: 1,
  weatherId: prev?.weatherId ?? 0, ownerUserId: OWNER_UID,
  spawnX: 1600, spawnY: 960, peers: undefined as any,
};
const kinds: Record<string, number> = {}; for (const t of tiles) if (t.extra) kinds[t.extra.kind] = (kinds[t.extra.kind] || 0) + 1;
console.log("idx", idx, "prevOwner", prev?.ownerUserId, "prevTiles", prev?.tiles?.length, "prevObjs", prev?.objects?.length);
console.log("nonblank", tiles.filter((t: any) => t.fg || t.bg).length, "extras", JSON.stringify(kinds));
console.log("lockTile", JSON.stringify(tiles.map((t: any, i: number) => [i, t.fg]).filter(([i, fg]: any) => fg === 242)));
if (!process.argv.includes("--apply")) { console.log("DRY RUN"); process.exit(0); }
if (idx >= 0) worlds[idx] = world; else worlds.push(world);
const json = JSON.stringify(worlds);
JSON.parse(json);
fs.writeFileSync("data_store/worlds.json", json);
console.log("written bytes", json.length);