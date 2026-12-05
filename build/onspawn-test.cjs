"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// tests/onspawn-ghost.ts
var import_strict = __toESM(require("node:assert/strict"));
var import_node_fs2 = __toESM(require("node:fs"));
var import_node_os = __toESM(require("node:os"));
var import_node_path2 = __toESM(require("node:path"));

// server/ranks/registry.ts
var import_node_fs = __toESM(require("node:fs"));
var import_node_path = __toESM(require("node:path"));
var ALL_PERMISSIONS = ["moderate", "grantItems", "debug", "setRanks"];
var DEFAULT_RANKS = [
  { id: "player", label: "Player", level: 0, prefix: "`w", chatColor: "`$", permissions: [] },
  { id: "vip", label: "VIP", level: 1, prefix: "`1", chatColor: "`1", permissions: [] },
  { id: "moderator", label: "Moderator", level: 3, prefix: "`#@", chatColor: "`^", permissions: ["moderate"] },
  { id: "administrator", label: "Administrator", level: 4, prefix: "`8@", chatColor: "`^", permissions: ["moderate", "grantItems", "debug", "setRanks"] },
  { id: "owner", label: "Owner", level: 8, prefix: "`6@", chatColor: "`5", permissions: ["moderate", "grantItems", "debug", "setRanks"] }
];
var RANK_ID_PATTERN = /^[a-z0-9_]{1,24}$/;
var MAX_RANKS = 200;
var MAX_ASSIGNMENTS = 5e3;
var ranks = /* @__PURE__ */ new Map();
var assignments = /* @__PURE__ */ new Map();
var storeFile = "";
function sanitizeText(value, max, fallback) {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[|\r\n\0]/g, "").trim();
  return cleaned ? cleaned.slice(0, max) : fallback;
}
function normalizeRank(raw, id) {
  if (!raw || typeof raw !== "object") return void 0;
  const value = raw;
  if (!RANK_ID_PATTERN.test(id)) return void 0;
  const base = DEFAULT_RANKS.find((r) => r.id === id);
  const level = Number(value.level);
  const perms = Array.isArray(value.permissions) ? value.permissions.filter((p) => ALL_PERMISSIONS.includes(p)) : base?.permissions ?? [];
  return {
    id,
    label: sanitizeText(value.label, 32, base?.label ?? id),
    level: Number.isFinite(level) ? Math.max(0, Math.min(1e3, Math.trunc(level))) : base?.level ?? 0,
    prefix: sanitizeText(value.prefix, 8, base?.prefix ?? "`w"),
    chatColor: sanitizeText(value.chatColor, 8, base?.chatColor ?? "`w"),
    permissions: [...new Set(perms)]
  };
}
function seedDefaults() {
  ranks = new Map(DEFAULT_RANKS.map((r) => [r.id, { ...r, permissions: [...r.permissions] }]));
  assignments = /* @__PURE__ */ new Map();
}
function loadRanks(rootDir) {
  storeFile = import_node_path.default.join(rootDir, "data_store", "ranks.json");
  seedDefaults();
  if (!import_node_fs.default.existsSync(storeFile)) {
    saveRanks();
    return;
  }
  let parsed;
  try {
    parsed = JSON.parse(import_node_fs.default.readFileSync(storeFile, "utf8"));
  } catch {
    console.warn("[ranks] ranks.json is not valid JSON; keeping defaults");
    return;
  }
  if (!parsed || typeof parsed !== "object") return;
  const config = parsed;
  const rawRanks = config.ranks;
  if (rawRanks && typeof rawRanks === "object" && !Array.isArray(rawRanks)) {
    const next = /* @__PURE__ */ new Map();
    for (const [id, value] of Object.entries(rawRanks)) {
      const def = normalizeRank(value, id);
      if (def && next.size < MAX_RANKS) next.set(id, def);
    }
    if (next.size) ranks = next;
  }
  if (!ranks.has("player")) {
    const fallback = DEFAULT_RANKS.find((r) => r.id === "player");
    ranks.set("player", { ...fallback, permissions: [...fallback.permissions] });
  }
  const rawAssignments = config.assignments;
  if (rawAssignments && typeof rawAssignments === "object" && !Array.isArray(rawAssignments)) {
    let count = 0;
    for (const [key, value] of Object.entries(rawAssignments)) {
      if (count++ >= MAX_ASSIGNMENTS) break;
      const userId = Number(key);
      if (!/^[1-9][0-9]*$/.test(key) || !Number.isSafeInteger(userId)) continue;
      if (typeof value !== "string" || !ranks.has(value)) continue;
      assignments.set(userId, value);
    }
  }
}
function saveRanks() {
  if (!storeFile) return;
  const payload = {
    schemaVersion: 2,
    ranks: Object.fromEntries([...ranks.values()].map((r) => [r.id, { ...r }])),
    assignments: Object.fromEntries([...assignments.entries()].map(([id, rank]) => [String(id), rank]))
  };
  import_node_fs.default.mkdirSync(import_node_path.default.dirname(storeFile), { recursive: true });
  const tmp = `${storeFile}.tmp`;
  import_node_fs.default.writeFileSync(tmp, JSON.stringify(payload, null, 2));
  import_node_fs.default.renameSync(tmp, storeFile);
}
function rankDef(id) {
  const found = id ? ranks.get(id) : void 0;
  return found ?? ranks.get("player");
}
function allRanks() {
  return [...ranks.values()].sort((a, b) => b.level - a.level || a.label.localeCompare(b.label));
}

// server/ranks/definitions.ts
var RANKS = new Proxy({}, {
  get(_target, prop) {
    if (typeof prop !== "string") return void 0;
    return rankDef(prop);
  },
  has(_target, prop) {
    return typeof prop === "string" && allRanks().some((r) => r.id === prop);
  },
  ownKeys() {
    return allRanks().map((r) => r.id);
  },
  getOwnPropertyDescriptor(_target, prop) {
    if (typeof prop !== "string") return void 0;
    return { enumerable: true, configurable: true, value: rankDef(prop) };
  }
});
function isRank(value) {
  return typeof value === "string" && allRanks().some((r) => r.id === value);
}

// server/titles/catalog.ts
var TITLES = [
  { id: "doctor", slot: 1, label: "Dr.", nameColour: "`4", namePrefix: "Dr. " },
  { id: "level125", slot: 2, label: "Level 124", levelRequired: 124, countryFlag: "maxLevel" },
  { id: "grow4good", slot: 3, label: "Grow4Good", countryFlag: "donor" },
  { id: "mentor", slot: 4, label: "Mentor", countryFlag: "master" },
  { id: "legend", slot: 5, label: "of Legend", nameColour: "`9", nameSuffix: " of Legend" },
  { id: "tiktok", slot: 6, label: "TikTok Creator", countryFlag: "ttBadge" },
  { id: "content", slot: 7, label: "Verified", countryFlag: "ccBadge" },
  { id: "partyanimal", slot: 8, label: "Party Animal", countryFlag: "euphoriaTitle" }
];
var TITLE_BY_ID = new Map(TITLES.map((t) => [t.id, t]));
var TITLE_BY_SLOT = new Map(TITLES.map((t) => [t.slot, t]));
function isTitleId(value) {
  return typeof value === "string" && TITLE_BY_ID.has(value);
}

// server/titles/service.ts
function levelOf(account) {
  const level = Math.floor(Number(account.progression?.level ?? 1));
  return Number.isFinite(level) && level > 0 ? level : 1;
}
function ownsTitle(account, id) {
  const def = TITLE_BY_ID.get(id);
  if (!def) return false;
  if (def.levelRequired !== void 0 && levelOf(account) >= def.levelRequired) return true;
  return (account.titles?.owned ?? []).includes(id);
}
function activeTitleIds(account) {
  const active = (account.titles?.active ?? []).filter(isTitleId);
  return active.filter((id) => ownsTitle(account, id));
}
function titleDecoration(account) {
  const active = new Set(activeTitleIds(account));
  let colour = "";
  if (active.has("doctor")) colour = TITLE_BY_ID.get("doctor")?.nameColour ?? "";
  else if (active.has("legend")) colour = TITLE_BY_ID.get("legend")?.nameColour ?? "";
  let prefix = "";
  let suffix = "";
  for (const title of TITLES) {
    if (!active.has(title.id)) continue;
    if (title.namePrefix && !prefix) prefix = title.namePrefix;
    if (title.nameSuffix) suffix += title.nameSuffix;
  }
  return { colour, prefix, suffix };
}
function titleCountryFlags(account) {
  const active = new Set(activeTitleIds(account));
  const flags = [];
  for (const title of TITLES) {
    if (title.countryFlag && active.has(title.id)) flags.push(title.countryFlag);
  }
  return flags;
}
function countryStateText(account) {
  const country = (account.flag || "id").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "id";
  const flags = titleCountryFlags(account);
  return `${country}|showGuild${flags.map((f) => `|${f}`).join("")}`;
}

// server/ranks/index.ts
function rankOf(account) {
  return isRank(account.rank) ? account.rank : "player";
}
var WORLD_LOCK_ITEM_IDS = [242, 1796, 7188, 11550];
function displayName(session) {
  const rawNick = session.account.nickname?.trim();
  const name = rawNick ? rawNick.replace(/[|\r\n\0`]/g, "").slice(0, 24) : session.account.name.replace(/[^A-Za-z0-9_]/g, "").slice(0, 18);
  const rank = rankOf(session.account);
  const def = RANKS[rank];
  let prefix = def.prefix;
  if (def.level === 0 && def.permissions.length === 0 && session.world) {
    if (session.world.ownerUserId === session.account.userId) prefix = "`2";
    else if (session.world.tiles.some(
      (t) => t.extra?.kind === "lock" && WORLD_LOCK_ITEM_IDS.includes(t.fg) && t.extra.adminIds.includes(session.account.userId)
    ))
      prefix = "`^";
  }
  const shownPrefix = rawNick ? "" : prefix;
  const title = titleDecoration(session.account);
  const paintedPrefix = title.colour ? shownPrefix.replace(/`./g, "") : shownPrefix;
  return `${title.colour}${paintedPrefix}${title.prefix}${name}${title.suffix}\`\``;
}

// server/proton/packet.ts
var NET_MESSAGE_GAME_PACKET = 4;
var PACKET_CALL_FUNCTION = 1;
var TANK_FLAG_EXTENDED = 8;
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
function buildTankPacket(f) {
  const ext = f.extendedData;
  const total = 4 + 56 + (ext ? ext.length : 0);
  const b = Buffer.alloc(total);
  b.writeUInt32LE(NET_MESSAGE_GAME_PACKET, 0);
  const t = 4;
  b[t + 0] = f.type & 255;
  b[t + 1] = (f.objType ?? 0) & 255;
  b[t + 2] = (f.count1 ?? 0) & 255;
  b[t + 3] = (f.count2 ?? 0) & 255;
  b.writeInt32LE((f.netId ?? -1) | 0, t + 4);
  b.writeInt32LE((f.targetNetId ?? 0) | 0, t + 8);
  let flags = f.flags ?? 0;
  if (ext) flags |= TANK_FLAG_EXTENDED;
  b.writeUInt32LE(flags >>> 0, t + 12);
  b.writeFloatLE(f.floatVar ?? 0, t + 16);
  b.writeUInt32LE((f.value ?? 0) >>> 0, t + 20);
  b.writeFloatLE(f.x ?? 0, t + 24);
  b.writeFloatLE(f.y ?? 0, t + 28);
  b.writeFloatLE(f.speedX ?? 0, t + 32);
  b.writeFloatLE(f.speedY ?? 0, t + 36);
  b.writeFloatLE(f.float2 ?? 0, t + 40);
  b.writeInt32LE((f.punchX ?? 0) | 0, t + 44);
  b.writeInt32LE((f.punchY ?? 0) | 0, t + 48);
  b.writeUInt32LE(ext ? ext.length : 0, t + 52);
  if (ext) {
    ext.copy(b, 60);
  }
  return b;
}
function makeVariantPacket(args, netId = -1, delayMs = 0) {
  const chunks = [Buffer.from([args.length & 255])];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (typeof a === "string") {
      const sb = Buffer.from(a, "utf8");
      const h = Buffer.allocUnsafe(6);
      h[0] = i;
      h[1] = 2;
      h.writeUInt32LE(sb.length, 2);
      chunks.push(h, sb);
    } else if (a.type === "f32") {
      const h = Buffer.allocUnsafe(6);
      h[0] = i;
      h[1] = 1;
      h.writeFloatLE(a.value, 2);
      chunks.push(h);
    } else if (a.type === "vec2") {
      const h = Buffer.allocUnsafe(10);
      h[0] = i;
      h[1] = 3;
      h.writeFloatLE(a.x, 2);
      h.writeFloatLE(a.y, 6);
      chunks.push(h);
    } else if (a.type === "vec3") {
      const h = Buffer.allocUnsafe(14);
      h[0] = i;
      h[1] = 4;
      h.writeFloatLE(a.x, 2);
      h.writeFloatLE(a.y, 6);
      h.writeFloatLE(a.z, 10);
      chunks.push(h);
    } else if (a.type === "u32") {
      const h = Buffer.allocUnsafe(6);
      h[0] = i;
      h[1] = 5;
      h.writeUInt32LE(a.value >>> 0, 2);
      chunks.push(h);
    } else if (a.type === "i32") {
      const h = Buffer.allocUnsafe(6);
      h[0] = i;
      h[1] = 9;
      h.writeInt32LE(a.value | 0, 2);
      chunks.push(h);
    }
  }
  return buildTankPacket({
    type: PACKET_CALL_FUNCTION,
    netId,
    // Variant RPC delay is read from +20 (value), NOT +8 (secondnetId):
    //   - AstroVerse gamepacket_t: memcpy(packet_data + 24, &delay, 4) = body+20
    //   - Func #5004 docs above: "delay at +20" for the particle packet
    //   - PACKET_ITEM_EFFECT (trade.ts): targetNetId holds a real netId,
    //     value holds the staggered delay
    // Writing the delay into targetNetId silently zeroes every RPC delay
    // (respawn freeze/teleport/sfx all applied instantly).
    value: delayMs,
    flags: TANK_FLAG_EXTENDED,
    extendedData: Buffer.concat(chunks)
  });
}

// server/onVariant/OnSpawn.ts
function buildSpawnText(s, isLocal) {
  const spawnName = s.invis && !isLocal ? "" : displayName(s);
  const lines = [
    "spawn|avatar",
    `netID|${s.netId}`,
    `userID|${s.account.userId}`,
    "colrect|0|0|20|30",
    `posXY|${Math.round(s.x)}|${Math.round(s.y)}`,
    `name|${spawnName}`,
    `country|${s.account.flag || "id"}`,
    `invis|${s.invis ? 1 : 0}`,
    `mstate|${s.mstate}`,
    `smstate|${s.smstate}`,
    "onlineID|"
  ];
  if (s.account.flag) lines.push(`flag|${s.account.flag}`);
  if (isLocal) lines.push("type|local");
  return lines.join("\n") + "\n";
}
var spawnedNetIds = /* @__PURE__ */ new WeakMap();
function OnSpawn(target, subject, isLocal) {
  let byUser = spawnedNetIds.get(target);
  if (!byUser) {
    byUser = /* @__PURE__ */ new Map();
    spawnedNetIds.set(target, byUser);
  }
  const seen = byUser.get(subject.account.userId) ?? [];
  for (const oldNetId of seen) {
    if (oldNetId === subject.netId) continue;
    target.peer.sendPacket(
      0,
      makeVariantPacket(["OnRemove", `netID|${oldNetId}
pId|${subject.account.userId}
`]),
      true
    );
  }
  byUser.set(subject.account.userId, [subject.netId]);
  target.peer.sendPacket(0, makeVariantPacket(["OnSpawn", buildSpawnText(subject, isLocal)]), true);
  target.peer.sendPacket(
    0,
    makeVariantPacket(["OnCountryState", countryStateText(subject.account)], subject.netId),
    true
  );
}

// tests/onspawn-ghost.ts
loadRanks(import_node_fs2.default.mkdtempSync(import_node_path2.default.join(import_node_os.default.tmpdir(), "onspawn-ranks-")));
var sent = [];
var viewer = {
  peer: { sendPacket(_c, b) {
    sent.push(b.toString("latin1"));
  } },
  netId: 7,
  account: { userId: 1, name: "Viewer" }
};
var me = { netId: 5, x: 100, y: 100, mstate: 1, smstate: 1, invis: false, account: { userId: 1019, name: "magnolia2", flag: "mt" } };
var other = { netId: 9, x: 200, y: 200, mstate: 1, smstate: 1, invis: false, account: { userId: 55, name: "Other", flag: "id" } };
OnSpawn(viewer, other, false);
OnSpawn(viewer, me, true);
sent.length = 0;
me.netId = 6;
OnSpawn(viewer, me, true);
var joined = sent.join("\n");
import_strict.default.ok(joined.includes("netID|5"), "the retired netId is removed");
import_strict.default.equal(joined.split("OnSpawn").length - 1, 1, "exactly one spawn for the avatar");
import_strict.default.ok(!joined.includes("netID|9"), "another avatar is never touched");
sent.length = 0;
me.netId = 8;
OnSpawn(viewer, me, true);
import_strict.default.equal(sent.join("\n").split("OnSpawn").length - 1, 1, "one spawn per relog");
import_strict.default.ok(sent.join("\n").includes("netID|6"), "the previous life is removed");
import_strict.default.ok(!sent.join("\n").includes("netID|9"), "other avatars still untouched");
console.log("onspawn ghost cleanup OK");
