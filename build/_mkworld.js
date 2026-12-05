const fs = require("node:fs");
const path = "data_store/worlds.json";
const arr = JSON.parse(fs.readFileSync(path, "utf8"));
const W = 100, H = 60;
const tiles = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tiles.push({ fg: y >= 30 ? 2 : 0, bg: 14, parentIndex: 0, flags: 0 });
const set = (x, y, fg, extra) => { const t = tiles[y * W + x]; t.fg = fg; if (extra) t.extra = extra; };
set(2, 30, 6, { kind: "door", label: "EXIT", destination: "EXIT", locked: false });
// network A: long tube run to a steam door
set(6, 30, 3270);
for (let x = 7; x <= 26; x++) set(x, 30, 3260);
set(27, 30, 3286);
// network B: tubes to a steam organ
set(31, 30, 3270);
for (let x = 32; x <= 40; x++) set(x, 30, 3260);
set(41, 30, 3282);
// network C: vent
set(45, 30, 3270);
for (let x = 46; x <= 48; x++) set(x, 30, 3260);
set(49, 30, 3284);
// network D: spikes powered from below
set(53, 30, 3270);
set(54, 30, 3260);
set(55, 30, 3772);
set(55, 31, 3260);
// network E: lamp powered from below
set(59, 30, 3270);
set(60, 30, 3260);
set(61, 30, 3770);
set(61, 31, 3260);
const world = { name: "STEAMLAB", width: W, height: H, tiles, objects: [], lastObjectUid: 0, weatherId: 0, ownerUserId: 1094, worldBans: {}, allowAdminVending: false, disableMusicBlocks: false, makeMusicInvisible: false, musicBpm: 100, entryLevel: 1, royalSilence: false, royalRainbows: false, bulletin: [], bulletinSettings: [], storageItems: [], cctvSettings: [], cctvLogs: [], worldTimerEndMs: 0, worldCategory: "None", spawnX: 3 * 32, spawnY: 29 * 32 };
const idx = arr.findIndex(w => w.name === "STEAMLAB");
if (idx >= 0) arr[idx] = world; else arr.push(world);
fs.writeFileSync(path, JSON.stringify(arr));
console.log("STEAMLAB written, worlds:", arr.length);