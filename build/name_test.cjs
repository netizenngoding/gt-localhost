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

// build/name_test.ts
loadRanks(process.cwd());
function mk(over) {
  return {
    netId: 1,
    invis: false,
    world: null,
    peer: { sendPacket: () => {
    } },
    account: Object.assign({ name: "Destructo", userId: 1019, rank: "player", flag: "id", progression: { level: 130 }, titles: { owned: [], active: [] } }, over)
  };
}
var dr = { owned: ["doctor", "legend"], active: ["doctor", "legend"] };
console.log("owner+dr+legend     :", displayName(mk({ rank: "owner", titles: dr })));
console.log("owner+dr+nick       :", displayName(mk({ rank: "owner", nickname: "Bob Smith", titles: dr })));
console.log("player+legend only  :", displayName(mk({ titles: { owned: ["legend"], active: ["legend"] } })));
console.log("player+no title     :", displayName(mk({})));
console.log("player+nick+dr      :", displayName(mk({ nickname: "Bob", titles: dr })));
