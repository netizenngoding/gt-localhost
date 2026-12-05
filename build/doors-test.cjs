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

// tests/doors.ts
var import_strict = __toESM(require("node:assert/strict"));
var import_node_fs8 = __toESM(require("node:fs"));
var import_node_os = __toESM(require("node:os"));
var import_node_path9 = __toESM(require("node:path"));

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
  const config2 = parsed;
  const rawRanks = config2.ranks;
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
  const rawAssignments = config2.assignments;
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
function rankExists(id) {
  return ranks.has(id);
}
function rankDef(id) {
  const found = id ? ranks.get(id) : void 0;
  return found ?? ranks.get("player");
}
function allRanks() {
  return [...ranks.values()].sort((a, b) => b.level - a.level || a.label.localeCompare(b.label));
}
function assignmentOf(userId) {
  return assignments.get(userId);
}
function setAssignment(userId, rank) {
  if (!ranks.has(rank)) return `Rank '${rank}' does not exist.`;
  if (assignments.size >= MAX_ASSIGNMENTS && !assignments.has(userId)) return "Assignment limit reached.";
  if (rank === "player") assignments.delete(userId);
  else assignments.set(userId, rank);
  saveRanks();
  return void 0;
}

// server/playmods/model.ts
var PERMANENT_MOD_SECONDS = 10 * 365 * 24 * 3600;
var MODS = [
  // GTPS3 ae49cffa World.h info_about_playmods 25/28.
  {
    id: "gtps3-antidote",
    item: 782,
    title: "Antidote!",
    seconds: 3600,
    flags: 0,
    onAdd: "You are now immune to zombie bites! Temporarily...",
    onRemove: "Your immunity is gone.",
    icon: 782,
    sound: "",
    action: "drop",
    effect: 25,
    text: ""
  },
  {
    id: "gtps3-infected",
    item: 764,
    title: "Infected!",
    seconds: 60,
    flags: 1 << 16,
    onAdd: "You've been infected by the g-Virus. Punch others to infect them, too! Braiiiins...",
    onRemove: "You've been cured.",
    icon: 764,
    sound: "",
    action: "drop",
    effect: 0,
    text: ""
  },
  // https://growtopia.fandom.com/wiki/Lucky_Clover and Rabbit's Foot/Songpyeon
  ...[528, 750, 1056].map((item) => ({
    id: `lucky-${item}`,
    item,
    title: "Lucky!",
    seconds: 1800,
    flags: 0,
    onAdd: "You're luckier than before!",
    onRemove: "Your luck has worn off.",
    icon: item,
    sound: "",
    action: "",
    effect: 0,
    text: "",
    group: "luck",
    luckyBreaks: true
  })),
  // https://growtopia.fandom.com/wiki/Gemmin%27_Juice
  {
    id: "gem-bonus",
    item: 4348,
    title: "Gem Bonus",
    seconds: 1800,
    flags: 0,
    onAdd: "Chance of bonus gems from breaking blocks!",
    onRemove: "Just regular old gems.",
    icon: 4348,
    sound: "",
    action: "",
    effect: 0,
    text: "",
    doubleGemsChance: 0.1
  },
  // https://growtopia.fandom.com/wiki/Biotronic_Brain_Enhancer. 50% on
  // average is approximated as a 50% chance of double per action.
  {
    id: "biotronic-xp",
    item: 4324,
    title: "Biotronic Brain Enhancer",
    seconds: 1800,
    flags: 0,
    onAdd: "Your brain has been enhanced!",
    onRemove: "You're getting dumber by the second.",
    icon: 4324,
    sound: "",
    action: "",
    effect: 0,
    text: "",
    xpMultiplierChance: 0.5,
    xpMultiplier: 2
  },
  // https://growtopia.fandom.com/wiki/Apple_Strudel
  {
    id: "food-tree-growth",
    item: 4594,
    title: "Food: Tree Growth",
    seconds: 1800,
    flags: 0,
    onAdd: "Trees you plant grow 5% faster!",
    onRemove: "Your stomach's rumbling.",
    icon: 4594,
    sound: "",
    action: "",
    effect: 0,
    text: ":D`#YUM!``",
    group: "food",
    treeGrowthDiscount: 0.05
  },
  // https://growtopia.fandom.com/wiki/Arroz_Con_Pollo
  {
    id: "food-breaking-gems",
    item: 4604,
    title: "Food: Breaking Gems",
    seconds: 1800,
    flags: 0,
    onAdd: "10% chance of a gem when you break a block.",
    onRemove: "Your stomach's rumbling.",
    icon: 4604,
    sound: "",
    action: "",
    effect: 0,
    text: ":D`#YUM!``",
    group: "food",
    extraBreakGemChance: 0.1
  },
  // https://growtopia.fandom.com/wiki/Eggs_Benedict
  {
    id: "food-xp-eggs",
    item: 1474,
    title: "Food: Extra XP",
    seconds: 1800,
    flags: 0,
    onAdd: "25% chance of double XP for all actions.",
    onRemove: "Your stomach's rumbling.",
    icon: 1474,
    sound: "",
    action: "",
    effect: 0,
    text: ":D`#YUM!``",
    group: "food",
    xpMultiplierChance: 0.25,
    xpMultiplier: 2
  },
  // https://growtopia.fandom.com/wiki/Gingerbread_Cookie
  {
    id: "food-xp-gingerbread",
    item: 5452,
    title: "Food: Extra XP",
    seconds: 1800,
    flags: 0,
    onAdd: "10% chance of triple XP for all actions.",
    onRemove: "Your body craves sugar!",
    icon: 5452,
    sound: "",
    action: "",
    effect: 0,
    text: ":D`#YUM!``",
    group: "food",
    xpMultiplierChance: 0.1,
    xpMultiplier: 3
  },
  // https://growtopia.fandom.com/wiki/Pineapple_Turnover
  {
    id: "food-consumable-xp",
    item: 4768,
    title: "Food: Consumable XP",
    seconds: 1800,
    flags: 0,
    onAdd: "Get triple XP for using consumables.",
    onRemove: "Your stomach's rumbling.",
    icon: 4768,
    sound: "",
    action: "",
    effect: 0,
    text: ":D`#YUM!``",
    group: "food",
    consumableXpMultiplier: 3
  },
  // https://growtopia.fandom.com/wiki/Blood_Truffle_Biscuits_with_Sweet_Radish_Pie
  {
    id: "truffle-punch-damage",
    item: 12156,
    title: "Blood Truffle Biscuits: Punch Damage",
    seconds: 600,
    flags: 0,
    onAdd: "Punch like a mechanic!!",
    onRemove: "Out of energy!",
    icon: 12156,
    sound: "",
    action: "",
    effect: 0,
    text: ":D`#YUM!``",
    punchDamage: true
  },
  {
    "id": "stinky",
    "item": 388,
    "title": "Stinky",
    "seconds": 300,
    "flags": 16384,
    "onAdd": "You really really smell.",
    "onRemove": "The air clears.",
    "icon": 372,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": ""
  },
  // GTPS3 World.h info_about_playmods entry 3: Freeze Wand is a usable
  // actionType 8 item, not a wearable. One use consumes one wand.
  {
    id: "gtps3-3",
    item: 274,
    title: "Frozen",
    seconds: 10,
    flags: 1 << 11,
    onAdd: "Freeze!",
    onRemove: "You've thawed out.",
    icon: 274,
    sound: "freeze.wav",
    action: "",
    effect: 0,
    text: "",
    skin: 4284769380
  },
  {
    "id": "gtps3-2",
    "item": 1368,
    "title": "Frozen",
    "seconds": 2,
    "flags": 2048,
    "onAdd": "Your body has turned to ice. You can't move!",
    "onRemove": "You've thawed out.",
    "icon": 1368,
    "sound": "freeze.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "skin": 4284769380
  },
  {
    "id": "gtps3-4",
    "item": 874,
    "title": "Egged!",
    "seconds": 180,
    "flags": 0,
    "onAdd": "You have egg on your face.",
    "onRemove": "You washed your face!",
    "icon": 874,
    "sound": "",
    "action": "throw",
    "effect": 42,
    "text": "",
    "skin": 16777215
  },
  {
    "id": "envious",
    "item": 540,
    "title": "Envious",
    "seconds": 900,
    "flags": 0,
    "onAdd": "It ain't easy being you.",
    "onRemove": "Healthy color restored.",
    "icon": 540,
    "sound": "eat.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "skin": 1627349247
  },
  {
    "id": "blue",
    "item": 196,
    "title": "Feelin' Blue",
    "seconds": 3600,
    "flags": 0,
    "onAdd": "A `!blueberry`` slides down your throat!",
    "onRemove": "The effects of the `!blueberry`` have worn off.",
    "icon": 196,
    "sound": "spray.wav",
    "action": "drop",
    "effect": 0,
    "text": "",
    "skin": 4278190335
  },
  {
    "id": "floating",
    "item": 338,
    "title": "Floating!",
    "seconds": 3,
    "flags": 0,
    "group": "floating",
    "onAdd": "Whoooooooaaaaaaaa...",
    "onRemove": "Gravity - it's the law.",
    "icon": 338,
    "sound": "balloon.wav",
    "action": "drop",
    "effect": 0,
    "text": "",
    "gravity": -30
  },
  {
    "id": "gtps3-19",
    "item": 962,
    "title": "Saucy!",
    "seconds": 180,
    "flags": 0,
    "onAdd": "You are a saucy person.",
    "onRemove": "You got cleaned up.",
    "icon": 962,
    "sound": "",
    "action": "throw",
    "effect": 45,
    "text": "",
    "skin": 2554747
  },
  {
    "id": "halo",
    "item": 128,
    "title": "Golden Halo!",
    "seconds": 1800,
    "flags": 128,
    "onAdd": "You have been good.",
    "onRemove": "You're falling out of favor.",
    "icon": 128,
    "sound": "",
    "action": "drop",
    "effect": 25,
    "text": "",
    "skin": 2190853119
  },
  {
    "id": "gtps3-38",
    "item": 614,
    "title": "Rotten Egg",
    "seconds": 300,
    "flags": 16384,
    "onAdd": "You really really smell.",
    "onRemove": "The air clears.",
    "icon": 614,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": ""
  },
  {
    "id": "gtps3-42",
    "item": 4766,
    "title": "Blushing Red",
    "seconds": 1800,
    "flags": 0,
    "onAdd": "`4Cherry`` red lips!",
    "onRemove": "The effects of the `!Cherry`` have worn off.",
    "icon": 4766,
    "sound": "spray.wav",
    "action": "drop",
    "effect": 0,
    "text": "",
    "skin": 842203135
  },
  {
    "id": "gtps3-47",
    "item": 1634,
    "title": "Caffeinated",
    "seconds": 5,
    "flags": 16384,
    "onAdd": "You are full of caffeine!",
    "onRemove": "Ugh. Caffeine crash.",
    "icon": 1634,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "speed": 420
  },
  {
    "id": "gtps3-48",
    "item": 4672,
    "title": "Envious",
    "seconds": 900,
    "flags": 0,
    "onAdd": "It ain't easy being you.",
    "onRemove": "Healthy color restored.",
    "icon": 4672,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "skin": 1234743295
  },
  {
    "id": "gtps3-49",
    "item": 6314,
    "title": "Frozen",
    "seconds": 2,
    "flags": 2048,
    "onAdd": "Your body has turned to ice. You can't move!",
    "onRemove": "You've thawed out.",
    "icon": 6314,
    "sound": "freeze.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "skin": 4284769380
  },
  {
    "id": "gtps3-50",
    "item": 3064,
    "title": "",
    "seconds": 0,
    "flags": 0,
    "onAdd": "",
    "onRemove": "",
    "icon": 3064,
    "sound": "",
    "action": "throw",
    "effect": 34,
    "text": ""
  },
  {
    "id": "gtps3-67",
    "item": 126,
    "title": "Devil Horns",
    "seconds": 1800,
    "flags": 64,
    "onAdd": "You little devil...",
    "onRemove": "Off the naughty list!",
    "icon": 126,
    "sound": "spray.wav",
    "action": "drop",
    "effect": 0,
    "text": ""
  },
  {
    "id": "gtps3-68",
    "item": 1964,
    "title": "Devil Horns",
    "seconds": 1800,
    "flags": 64,
    "onAdd": "You little devil...",
    "onRemove": "Off the naughty list!",
    "icon": 1964,
    "sound": "spray.wav",
    "action": "drop",
    "effect": 0,
    "text": ""
  },
  {
    "id": "gtps3-69",
    "item": 960,
    "title": "ON FIRE!!!",
    "seconds": 5,
    "flags": 131072,
    "onAdd": "You are burning up!",
    "onRemove": "The fire's out.",
    "icon": 960,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "skin": 842203135
  },
  {
    "id": "gtps3-70",
    "item": 712,
    "title": "ON FIRE!!!",
    "seconds": 5,
    "flags": 131072,
    "onAdd": "You are burning up!",
    "onRemove": "The fire's out.",
    "icon": 712,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "skin": 842203135
  },
  {
    "id": "gtps3-71",
    "item": 1988,
    "title": "Haunted!",
    "seconds": 1800,
    "flags": 262144,
    "onAdd": "You are haunted!",
    "onRemove": "Not anymore.",
    "icon": 372,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": ""
  },
  {
    "id": "gtps3-72",
    "item": 1772,
    "title": "Floating!",
    "seconds": 3,
    "flags": 0,
    "group": "floating",
    "onAdd": "Whoooooooaaaaaaaa...",
    "onRemove": "Gravity - it's the law.",
    "icon": 1772,
    "sound": "balloon.wav",
    "action": "drop",
    "effect": 0,
    "text": "",
    "gravity": -30
  },
  {
    "id": "gtps3-73",
    "item": 5262,
    "title": "Neon Gum!",
    "seconds": 5,
    "flags": 268435456,
    "onAdd": "Dazzle your friends as super funky neon lines course across your skin.",
    "onRemove": "Party's over.",
    "icon": 5262,
    "sound": "spray.wav",
    "action": "drop",
    "effect": 0,
    "text": ""
  },
  {
    "id": "gtps3-89",
    "item": 4602,
    "title": "Stinky",
    "seconds": 300,
    "flags": 16384,
    "onAdd": "You really really smell.",
    "onRemove": "The air clears.",
    "icon": 4602,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": ""
  },
  {
    "id": "gtps3-99",
    "item": 8384,
    "title": "Gross Bean",
    "seconds": 10,
    "flags": 16384,
    "onAdd": "You really really smell.",
    "onRemove": "The air clears.",
    "icon": 8384,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": ""
  },
  {
    "id": "gtps3-115",
    "item": 1602,
    "title": "Minty",
    "seconds": 900,
    "flags": 0,
    "onAdd": "Ya'll are feelin' minty, sugah.",
    "onRemove": "Healthy color restored.",
    "icon": 1602,
    "sound": "eat.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "skin": 1627349247
  },
  {
    "id": "gtps3-116",
    "item": 12152,
    "title": "Janeway's Coffee: Speedy",
    "seconds": 600,
    "flags": 16384,
    "onAdd": "On my mark... Go Fast!",
    "onRemove": "Speed normalized!",
    "icon": 12152,
    "sound": "spray.wav",
    "action": "",
    "effect": 0,
    "text": "",
    "speed": 420
  },
  // GTPS3 World.h:83 playmod 13 (Megaphone!): broadcast cooldown, 300s in practice.
  {
    id: "gtps3-megaphone",
    item: 2480,
    title: "Megaphone!",
    seconds: 600,
    flags: 0,
    onAdd: "Broadcasting to ALL!",
    onRemove: "You can broadcast once again.",
    icon: 2480,
    sound: "",
    action: "",
    effect: 0,
    text: ""
  },
  // GTPS3 update_clothes / form_state: staff `/ghost` is the "Ghost in the
  // Shell" playmod (state bit 0, icon 290) and forces skin -2450.
  {
    id: "ghost-in-the-shell",
    item: 290,
    title: "Ghost in the Shell",
    seconds: PERMANENT_MOD_SECONDS,
    flags: 1,
    onAdd: "Your atoms are suddenly aware of quantum tunneling.",
    onRemove: "Your body stops shimmering and returns to normal.",
    icon: 290,
    sound: "",
    action: "",
    effect: 0,
    text: "",
    skin: -2450
  },
  // Staff `/invis`: shown as its own active playmod, body and hands stripped
  // from the avatar (GT's eyes-only invisible look).
  {
    id: "invisibility",
    item: 290,
    title: "Invisible",
    seconds: PERMANENT_MOD_SECONDS,
    flags: 0,
    onAdd: "You are now ninja, invisible at all.",
    onRemove: "You are once again visible to mortals.",
    icon: 290,
    sound: "",
    action: "",
    effect: 0,
    text: ""
  }
];
var SIMPLE_FOODS = [
  // Player-consumption behaviour documented by the individual wiki pages.
  ...[406, 3228, 3420, 3474, 4982].map((item) => ({ item, text: ":D`#YUM!``" })),
  {
    "item": 3404,
    "text": ":D`#YUM!``"
  },
  {
    "item": 3406,
    "text": ":D`#YUM!``"
  },
  {
    "item": 4422,
    "text": ":D`#YUM!``"
  },
  {
    "item": 950,
    "text": ":D`#YUM!``"
  },
  {
    "item": 968,
    "text": ":D`#YUM!``"
  },
  {
    "item": 1058,
    "text": ":D`#YUM!``"
  },
  {
    "item": 1096,
    "text": ":D`#YUM!``"
  },
  {
    "item": 868,
    "text": ":D`#YUM!``"
  },
  {
    "item": 4668,
    "text": ":D`#YUM!``"
  },
  {
    "item": 1094,
    "text": ":D`#YUM!``"
  },
  {
    "item": 1098,
    "text": ":D`#YUM!``"
  },
  {
    "item": 4378,
    "text": ":D`#YUM!``"
  },
  {
    "item": 1374,
    "text": ":D`#YUM!``"
  },
  {
    "item": 966,
    "text": ":D`#YUM!``"
  },
  {
    "item": 958,
    "text": ":D`#YUM!``"
  },
  {
    "item": 1580,
    "text": ":D`#YUM!``"
  },
  {
    "item": 7052,
    "text": ":D`#YUM!``"
  },
  {
    "item": 8520,
    "text": ":D`#YUM!``"
  },
  {
    "item": 10628,
    "text": "/dab"
  },
  {
    "item": 3546,
    "text": ":D`#YUM!``"
  },
  {
    "item": 3600,
    "text": ":D`#YUM!``"
  },
  {
    "item": 3836,
    "text": ":D`#YUM!``"
  },
  {
    "item": 4410,
    "text": ":P`#Bleh.``"
  },
  {
    "item": 3622,
    "text": ":D`#YUM!``"
  },
  {
    "item": 10988,
    "text": ":D`#YUM!``"
  },
  {
    "item": 4764,
    "text": ":D`#YUM!``"
  },
  {
    "item": 964,
    "text": ":D`#YUM!``"
  },
  {
    "item": 3428,
    "text": ":D`#YUM!``"
  },
  {
    "item": 3816,
    "text": ":D`#YUM!``"
  },
  {
    "item": 1208,
    "text": ":D`#YUM!``"
  },
  {
    "item": 3536,
    "text": "Mmm, sugar!"
  },
  {
    "item": 4232,
    "text": "`#:D YUM!``"
  },
  {
    "item": 11068,
    "text": "`#:D Ahhh! That is REFRESHING!``"
  },
  {
    "item": 4984,
    "text": "`#:D YUM!``"
  }
];
function normalizeMods(raw, now = Date.now()) {
  if (!Array.isArray(raw)) return [];
  const seen = /* @__PURE__ */ new Set(), seenGroups = /* @__PURE__ */ new Set();
  return raw.filter((m) => {
    if (m?.id === "irradiated") return Number.isSafeInteger(m.expiresAt) && m.expiresAt > now;
    const def = MODS.find((d) => d.id === m?.id);
    if (!def || seen.has(m.id) || !Number.isSafeInteger(m.expiresAt) || m.expiresAt <= now || m.expiresAt > now + def.seconds * 1e3) return false;
    if (def.group && seenGroups.has(def.group)) return false;
    if (def.group) seenGroups.add(def.group);
    seen.add(m.id);
    return true;
  }).map((m) => ({ id: m.id, expiresAt: m.expiresAt }));
}
function activeMods(a, now = Date.now()) {
  return (a.playmods || []).filter((m) => m.expiresAt > now).flatMap((m) => {
    if (m.id === "irradiated") return [{ id: "irradiated", item: 2204, title: "Irradiated", seconds: 1800, flags: 0, onAdd: "You are aglow with radiation!", onRemove: "The radiation has faded.", icon: 2204, sound: "", action: "", effect: 0, text: "" }];
    const d = MODS.find((d2) => d2.id === m.id);
    return d ? [d] : [];
  });
}
function effectiveSkin(a, ignoreSkinOverrides = false) {
  const mods = activeMods(a);
  if (ignoreSkinOverrides) return mods.find((d) => d.id === "ghost-in-the-shell")?.skin ?? a.skinColor;
  return mods.find((d) => d.skin !== void 0)?.skin ?? a.skinColor;
}

// server/playmods/wearable-catalog.ts
var PUNCH_DAMAGE_IDS = /* @__PURE__ */ new Set([
  98,
  // Pickaxe
  734,
  // Cybernetic Arm
  900,
  // Dragon Hand
  930,
  // Death Ray
  1378,
  // Ice Dragon Hand
  1438,
  // Golden Pickaxe
  1484,
  // Atomic Shadow Scythe
  1576,
  // Fiesta Dragon
  1708,
  // Explorer's Shovel
  1748,
  // Flamethrower
  1780,
  // Legendbot-009
  1782,
  // Dragon of Legend
  1836,
  // Diamond Flashaxe
  1874,
  // Ring Of Force
  1956,
  // Chaos Cursed Wand
  1998,
  // Skeletal Dragon Claw
  2212,
  // Black Crystal Dragon
  2218,
  // Mighty Snow Rod
  2386,
  // Heavenly Scythe
  2388,
  // Heartbreaker Hammer
  2450,
  // Diamond Dragon
  2572,
  // Flame Scythe
  2592,
  // Legendary Katana
  2754,
  // Demonic Arm
  2854,
  // Phoenix Pacifier
  2910,
  // Emerald Staff
  3166,
  // Pet Slime
  3168,
  // Strawberry Slime
  3214,
  // Axe Of Winter
  3418,
  // Serpent Staff
  3588,
  // Climbing Picks
  3686,
  // Toy Lock-Bot
  4166,
  // Death's Scythe
  4170,
  // Logarithmic Wheel
  4590,
  // Zraei's Dragoscarf
  4956,
  // Emerald Pickaxe
  4996,
  // Burning Hands
  5424,
  // Winter Frost Bow
  6240,
  // Exquisite Hammer
  6260,
  // Amulet of Force
  6312,
  // Phoenix Sword
  6358,
  // Startopian Empire - Combat Rifle
  6368,
  // Greezak Horde - Shoulder Cannon
  6756,
  // Scepter of the Honor Guard
  6804,
  // Bubble Gun
  6892,
  // Sorcerer's Tunic of Mystery
  6966,
  // Riding Bull
  7044,
  // Jade Crescent Axe
  7098,
  // Apocalypse Scythe
  7216,
  // Mad Hatter
  7392,
  // Mage's Orb
  7396,
  // Snowflake Eyes
  7568,
  // Hovernator Drone - White
  7570,
  // Hovernator Drone - Black
  7572,
  // Hovernator Drone - Red
  7574,
  // Hovernator Drone - Golden
  7586,
  // Sonic Buster Sword
  7650,
  // Mjolnir
  7826,
  // Heartstaff
  7828,
  // Golden Heartstaff
  7830,
  // Heartsword
  7832,
  // Golden Heartsword
  7912,
  // War Hammers of Darkness
  7940,
  // Flaming Boxing Gloves
  7950,
  // Ionic Pulse Cannon Tank
  8366,
  // Extra Undead Arms
  8372,
  // Giant Eye Head
  8432,
  // Galactic Destructor - Green
  8434,
  // Galactic Destructor - Purple
  8436,
  // Galactic Destructor - Red
  8438,
  // Galactic Destructor - Blue
  8492,
  // Wormtouch
  8604,
  // Crab Claw & Shield
  8814,
  // Slithering Serpent Hair
  8816,
  // Astro Shades - Red
  8818,
  // Astro Shades - Orange
  8820,
  // Astro Shades - Purple
  8822,
  // Astro Shades - Green
  8942,
  // Dual Crescent Blade
  8944,
  // Sun Blade
  8946,
  // Storm Breaker
  9006,
  // Spirit of Anubis
  9032,
  // Scythe of the Underworld
  9058,
  // Cursed Katana
  9082,
  // Rocket-Powered Warhammer
  9176,
  // Armored WinterBot - Fists
  9194,
  // Hammer Of Winter
  9254,
  // Euphoric Dragon
  9272,
  // Draconic Claw
  9316,
  // Beefy Biceps
  9326,
  // Golden Heartthrob Helm
  9340,
  // Datemaster's Rose
  9342,
  // Datemaster's Bling
  9376,
  // Mining Mech
  9410,
  // Radiant Doom Staff
  9462,
  // Boastful Brawler Hair
  9464,
  // Powerful Ponytail Hair
  9606,
  // Doomsday Warhammer
  9654,
  // Pineapple Superhero
  9698,
  // Arm Blaster
  9714,
  // My Pet Sputnik
  9716,
  // Crystal Infused Sword
  9734,
  // Starfish Leash
  9738,
  // Staff of the Deep
  9758,
  // Neptune's Trident
  10048,
  // Tactical Stealth Espionage Device
  10050,
  // Really Dangerous Pet Llama
  10064,
  // Capuchin Leash
  10128,
  // Mechanical Butler
  10130,
  // Sun Shooter Bow
  10166,
  // Haunted Jack O' Lantern
  10232,
  // Reanimated Howly Hat
  10278,
  // Torch of Enlightenment
  10330,
  // Shadow Crown
  10388,
  // Swordfish Sword
  10402,
  // Christmas Tree Sword
  10406,
  // Staff of Deepest Winter
  10494,
  // Walktopian
  10506,
  // Spruce Goose
  10578,
  // Mystic Battle Lance
  10618,
  // Perilous Pirate Ship
  10652,
  // Love Charged Hands
  10676,
  // Shamrock Shuriken
  10686,
  // Shady Agent Shades
  10694,
  // Mini Minokawa
  10714,
  // Steampunk Arm
  10722,
  // Bunny Ear Magnifying Glass
  10780,
  // Giving Growaxe
  10802,
  // Sombrero Assault
  10888,
  // Giant Pineapple Pizza Paddle
  10894,
  // Pineapple Shoulder Cannon
  10922,
  // Pegasus Lance
  10994,
  // Unknown Space Pet
  10996,
  // Space Rover
  11006,
  // Soul Scythe
  11046,
  // Hydro Cannon
  11076,
  // Ambu-Lance
  11084,
  // Beowulf's Blade
  11116,
  // Crystal Crown
  11118,
  // Sonic Buster Katana
  11120,
  // Primordial Jade Lance
  11140,
  // Legendary Destroyer
  11244,
  // Crystal of Hoa
  11290,
  // Robot Lord Cape
  11298,
  // Sakura's Revenge
  11306,
  // Clam Cruiser
  11308,
  // Royal Clam Cruiser
  11314,
  // Cauldron Cannon
  11316,
  // Skull of Burning Horrors
  11358,
  // Super Slapshot Stick
  11384,
  // Matrix Visor
  11458,
  // Santa's Super Sack
  11464,
  // Ice Dragon Scythe
  11482,
  // Cloak of S'mores
  11536,
  // Beat Box Mask
  11562,
  // Pet Blood Dragon
  11626,
  // Mythic Tiger Crown
  11630,
  // Monkey Warrior's Staff
  11672,
  // Stained Glass Crown
  11674,
  // Fancy Flute
  11704,
  // Alpha Wolf
  11706,
  // Royal Alpha Wolf
  11716,
  // Mallet of Sucelles
  11764,
  // Edison, The Lightbulb
  11872,
  // Comida Crusher
  11876,
  // Serpent Shoulders
  11994,
  // Pineapple of Locksley
  12016,
  // Gwyn's Heirloom
  12018,
  // Rok's Fists
  12022,
  // Mek'leth
  12052,
  // Drednok's Chestplate
  12102,
  // Zero's Arms
  12176,
  // Poppin' Popsicle Pickaxe
  12230,
  // Ghost Pirate Scimitar
  12232,
  // Neon Manta Ray
  12238,
  // Cruisin' Crab
  12242,
  // bllade's Celestius
  12284,
  // Pet Royal Guard
  12286,
  // Pet Pink Crocodile
  12342,
  // Mageblade
  12356,
  // Garuda Battle Axe
  12368,
  // Strange Eddie Axe
  12374,
  // Mighty Legend Gauntlets
  12420,
  // Skull Surged Veins
  12628,
  // Shattered Spear
  12658,
  // Fist of Vengeance
  12850,
  // Growtronic Food Replicator
  12862,
  // Scepter of Shadows
  12880,
  // Freezing Fists
  12884,
  // Candle Crown
  12886,
  // Icicle Lance
  12958,
  // Infinity Crown
  12990,
  // Disco Fever
  12992,
  // Lightning Guitar
  12994,
  // Rave Cap
  13050,
  // Mythic Vermillion Crown
  13060,
  // Lunar Drum
  13114,
  // Stained Glass Scepter
  13116,
  // Crimson Thief Mask
  13118,
  // Bear That Cares
  13136,
  // Golden Stained Glass Scepter
  13190
  // Dagger of Time
]);
var PUNCH_RANGE_IDS = /* @__PURE__ */ new Set([
  138,
  // Cyclopean Visor
  366,
  // Heartbow
  1464,
  // Golden Heartbow
  1542,
  // Battle Trout
  1676,
  // Squirt Gun
  1780,
  // Legendbot-009
  1782,
  // Dragon of Legend
  2266,
  // Crystal Glaive
  2450,
  // Diamond Dragon
  2476,
  // Burning Eyes
  2592,
  // Legendary Katana
  2720,
  // Electric Bow
  2754,
  // Demonic Arm
  2802,
  // Poseidon's Trident
  2854,
  // Phoenix Pacifier
  2976,
  // Cybernetic Eye
  3066,
  // Fire Hose
  3124,
  // Soul Orb
  3476,
  // Spring Bouquet
  3678,
  // Thinking Cap
  3680,
  // Phlogiston
  4126,
  // Stone Spear
  4136,
  // Heatbow
  4278,
  // Yo-Yo
  4464,
  // AK-8087
  4778,
  // Adventurer's Whip
  5206,
  // Cloak of Falling Waters
  5424,
  // Winter Frost Bow
  5456,
  // Silverstar Bow
  6110,
  // Pineapple Spear
  6754,
  // Squirrel King
  7088,
  // Ezio's Armguards
  7142,
  // Tamed Looming Triffid
  7392,
  // Mage's Orb
  7504,
  // Super Squirt Rifle 500
  7646,
  // Tyr's Spear
  7660,
  // Super Party Launcher
  7736,
  // Dragon Knight's Spear
  8006,
  // Hellfire Horns - Black
  8008,
  // Hellfire Horns - Blue
  8010,
  // Hellfire Horns - Orange
  8012,
  // Hellfire Horns - Ruby
  8306,
  // Legendary Comet Hair
  8432,
  // Galactic Destructor - Green
  8434,
  // Galactic Destructor - Purple
  8436,
  // Galactic Destructor - Red
  8438,
  // Galactic Destructor - Blue
  8464,
  // Clockwork Eyes
  8894,
  // Panda Leash
  8912,
  // Scarecrow Pet
  8950,
  // Sniper Rifle
  8960,
  // Spring-Loaded Fists
  10046,
  // Growboy
  10052,
  // Eldritch Crossbow
  10128,
  // Mechanical Butler
  10130,
  // Sun Shooter Bow
  10250,
  // Ultra Sportsball Bat
  10260,
  // All You Can Eat Bib
  10330,
  // Shadow Crown
  10336,
  // Black Burning Eyes
  10392,
  // Water Gun Hat
  10442,
  // Winter Light Launcher
  10586,
  // Oxen Battle Helm
  10626,
  // Rose Rifle
  10670,
  // Bow of the Rainbow
  10680,
  // Finias' Red Javelin
  10694,
  // Mini Minokawa
  10724,
  // Lil Growpeep's Baaaa Blaster
  10748,
  // One Winged Angel
  10800,
  // Cactus Cannon
  10804,
  // Waay Chivo Mask
  10886,
  // Pineapple Chakram
  10952,
  // Space Badger
  10954,
  // Space Mouse
  10956,
  // Space Dog
  10958,
  // Space Pig
  10960,
  // Space Rabbit
  10998,
  // Suspicious Weather Balloon
  11e3,
  // Channel G News Van
  11020,
  // Dark Assassin's Armguards
  11052,
  // Super Duper Ice Cream Scooper
  11078,
  // Cute Mutant Wonky
  11080,
  // Cute Mutant Plonky
  11082,
  // Cute Mutant Boogle
  11158,
  // Zodiac Ring
  11162,
  // Finger Gun
  11240,
  // Seed Gatling Gun
  11248,
  // Staff of S'mores
  11250,
  // Harvest Jade Hat
  11284,
  // Paper Wasp Pet
  11312,
  // Spider Sniper
  11320,
  // Waay Chivo Skull
  11324,
  // Pharaoh's Pendant
  11326,
  // Ferryman of the Underworld
  11380,
  // Black Bow of the Rainbow
  11384,
  // Matrix Visor
  11438,
  // Digital Bow
  11440,
  // Mystic Bow
  11442,
  // Royal Mystic Bow
  11460,
  // Snow Cone Pet
  11466,
  // Aura Antlers
  11506,
  // Mask of The Dragon
  11508,
  // Royal Mask of The Dragon
  11534,
  // Growby
  11542,
  // Neon Party Yo-Yo
  11546,
  // Mood Mask
  11548,
  // Guardian Armor
  11552,
  // Royal Guardian Armor
  11554,
  // Bodvar
  11556,
  // Val
  11558,
  // Sam Fisher
  11560,
  // Ezio
  11594,
  // Riding Rabbid
  11622,
  // Draconic Soul Cannon
  11672,
  // Stained Glass Crown
  11710,
  // Mr. Grownopoly's Suitcase
  11718,
  // Harp of Aibell
  11720,
  // Eye of Balor
  11762,
  // Growing Guardian Gauntlets
  11768,
  // Fish Tank Head
  11786,
  // Soft-boiled Scepter
  11814,
  // Rabbit Top Hat
  11876,
  // Serpent Shoulders
  11882,
  // Neurovision
  11884,
  // Royal Neurovision
  11990,
  // Baby Guzzler
  11994,
  // Pineapple of Locksley
  12e3,
  // Pineapple Warrior Charm
  12014,
  // Dal's Phasers
  12020,
  // Jankom Pog's Multi-Mitt
  12024,
  // Mine Laser Drill
  12052,
  // Drednok's Chestplate
  12172,
  // Ethereal Chains
  12180,
  // Great Ball of Fire
  12184,
  // Pearl Bracelet
  12188,
  // Neptune's Crown
  12228,
  // Ghost Pirate Head
  12240,
  // Oceanaura
  12246,
  // Staff of Gale
  12248,
  // Royal Staff of Gale
  12288,
  // Pet Punching Ghost
  12296,
  // Braided Golden Hair
  12300,
  // Arm Blades
  12302,
  // Lightning Horns
  12308,
  // Eldritch Eyes
  12382,
  // Toad King Pet
  12384,
  // Mystical Lantern
  12402,
  // Waay Chivo Cannon
  12410,
  // Hands of the Mummy
  12412,
  // Wizard's Wand
  12416,
  // Growmlin
  12434,
  // Royal Master Magic
  12576,
  // Garuda Mask
  12628,
  // Shattered Spear
  12642,
  // Growtronic Halo
  12644,
  // Royal Growtronic Halo
  12646,
  // Altair
  12648,
  // Eivor
  12650,
  // Bayek
  12834,
  // Cape of Dunes
  12836,
  // Royal Cape of Dunes
  12846,
  // Star Spangled Shield
  12860,
  // Black Neon Party Yo-Yo
  12866,
  // Street Dog
  12868,
  // Street Rabbit
  12870,
  // Candy Cane Bow
  12876,
  // Royal Winter Seal Pet
  12886,
  // Icicle Lance
  12992,
  // Lightning Guitar
  13058,
  // Riding Nian
  13060,
  // Lunar Drum
  13118,
  // Bear That Cares
  13190,
  // Dagger of Time
  13196
  // Rabbid Buddy
]);
var BUILD_RANGE_IDS = /* @__PURE__ */ new Set([
  4746,
  // Diamond Horn
  4748,
  // Diamond Horns
  4750,
  // Diamond Devil Horns
  6830,
  // Exquisite Trowel
  7192,
  // Shadow Spirit of the Underworld
  7938,
  // Paintball Power Popper
  9116,
  // Red Laser Scimitar
  9118,
  // Green Laser Scimitar
  9120,
  // Blue Laser Scimitar
  9122,
  // Purple Laser Scimitar
  9378,
  // Lightning Gauntlets
  9758,
  // Neptune's Trident
  10578,
  // Mystic Battle Lance
  10594,
  // Golden Ox Pendant
  10678,
  // Hooves of Cernunnos
  10726,
  // Bloom Aura
  10748,
  // One Winged Angel
  10810,
  // Plasma Heart
  11030,
  // Pegasus Crown
  11232,
  // Ouroboros Charm
  11386,
  // Shadow Cubes Aura
  11624,
  // Tiger Pauldrons
  11750,
  // Crescent Charm
  11752,
  // Royal Crescent Charm
  11760,
  // Growing Guardian Armor
  11788,
  // Easter Creature
  11820,
  // Crown of Spring
  11822,
  // Crown of Summer
  11824,
  // Crown of Autumn
  11826,
  // Crown of Winter
  11878,
  // Artist's Hair
  11882,
  // Neurovision
  11884,
  // Royal Neurovision
  12e3,
  // Pineapple Warrior Charm
  12014,
  // Dal's Phasers
  12016,
  // Gwyn's Heirloom
  12020,
  // Jankom Pog's Multi-Mitt
  12172,
  // Ethereal Chains
  12178,
  // Parrot Dude!
  12182,
  // Pearl Tiki Crown
  12188,
  // Neptune's Crown
  12190,
  // Ultraviolet Charm
  12240,
  // Oceanaura
  12296,
  // Braided Golden Hair
  12302,
  // Lightning Horns
  12304,
  // Owls of Athena
  12386,
  // Mooncake Paper Lanterns
  12656,
  // Pontianak Pet
  12834,
  // Cape of Dunes
  12836,
  // Royal Cape of Dunes
  12858,
  // Black Ultraviolet Charm
  12888,
  // Boots of Deepest Winter
  13076,
  // Wujing's Beads
  13168
  // Pet Chorizo
]);
var DOUBLE_JUMP_IDS = /* @__PURE__ */ new Set([
  156,
  // Fairy Wings
  362,
  // Angel Wings
  678,
  // Crimson Eagle Wings
  736,
  // Play Wings
  818,
  // Ripper Wings
  820,
  // Seil's Magic Orbs
  1166,
  // Vampire Cape
  1206,
  // Devil Wings
  1460,
  // Golden Angel Wings
  1550,
  // Bubble Wings
  1574,
  // Parrot Wings
  1672,
  // Rainbow Wings
  1674,
  // Phoenix Wings
  1738,
  // Crystal Cape
  1780,
  // Legendbot-009
  1784,
  // Legendary Wings
  1824,
  // Autumn Wings
  1934,
  // Orbs Of Elixir
  1936,
  // Blazing Electro Wings
  1938,
  // Diamond Wings
  1958,
  // Genuine Rings
  1970,
  // Nightmare Devil Wings
  2158,
  // Super Cape - Red
  2160,
  // Super Cape - Blue
  2162,
  // Super Cape - Green
  2164,
  // Super Cape - Purple
  2166,
  // Super Cape - Black
  2168,
  // Super Cape - Gold
  2254,
  // Red Crystal Wings
  2256,
  // Blue Crystal Wings
  2258,
  // Green Crystal Wings
  2260,
  // Purple Crystal Wings
  2262,
  // Golden Crystal Wings
  2264,
  // Aqua Crystal Wings
  2390,
  // Teeny Angel Wings
  2392,
  // Teeny Golden Wings
  2438,
  // Super Cape - Emerald
  2538,
  // Super Cape - Pink
  2642,
  // Cape of Shadows
  2722,
  // Golden Aura
  2778,
  // Super Cape - Pineapple
  3104,
  // Flaming Cape
  3112,
  // Inside-Out Vampire Cape
  3114,
  // Black Aura
  3120,
  // Teeny Devil Wings
  3134,
  // Wolf Spirit
  3144,
  // Cosmic Cape
  3442,
  // Riding Bumblebee
  3512,
  // Saturday Wings
  3858,
  // Super Cape - Autumn
  4184,
  // Riding Raven
  4412,
  // Pegasus
  4414,
  // Golden Pegasus
  4534,
  // Golden Razor Wings
  4628,
  // Kudo's Carriage
  4970,
  // Pink Aura
  4972,
  // Blue Aura
  4986,
  // Inside-Out Devil Wings
  5020,
  // Prismatic Aura
  5322,
  // Zephyr Helm
  5738,
  // Rainbow Cape
  5754,
  // Draconic Wings
  6004,
  // Bear Spirit
  6144,
  // Aurora Wings
  6284,
  // Flaming Aura
  6334,
  // Danieldd's Chimera Wings
  6694,
  // Super Utility Wings
  6758,
  // Cloak of Hoveration
  6818,
  // Nightwings
  6842,
  // Raven Wings
  7084,
  // Ezio's Cape
  7104,
  // Dark Aurora Wings
  7150,
  // Stone Gargoyle Wings
  7196,
  // Monarch Butterfly Wings
  7304,
  // Tiger Spirit
  7350,
  // Turkey Wings
  7414,
  // Chipmunk
  7416,
  // Snow Leopard Tail
  7502,
  // OVEROLL's Wings
  7582,
  // Robotic MK.IV Wings
  7648,
  // Huginn and Muninn - Odin's Ravens
  7670,
  // Floating Speakers
  7676,
  // Dragon Warrior's Shield - Crimson
  7678,
  // Dragon Warrior's Shield - Purple
  7680,
  // Dragon Warrior's Shield - Silver
  7682,
  // Dragon Warrior's Shield - Diamond
  7696,
  // Draconic Rocket Parasol
  7734,
  // Legendary Dragon Knight's Wings
  7834,
  // Stained Glass Heartwings
  7910,
  // Eagle Spirit
  7914,
  // Condor Wings
  7916,
  // Airplane Wings
  8024,
  // Purple Aura
  8026,
  // Green Aura
  8194,
  // Glowy Cape
  8286,
  // Da Vinci Wings
  8302,
  // Steampunk Wings
  8308,
  // Reg4shi's Archangel Wings
  8362,
  // The Fly
  8366,
  // Extra Undead Arms
  8552,
  // Angel of Mercy's Wings
  8576,
  // Nightking's Cape - Dark Red
  8578,
  // Nightking's Cape - Dark Purple
  8580,
  // Nightking's Cape - Black
  8582,
  // Nightking's Cape - Midnight Blue
  8586,
  // EzCookOven's Robotic Tentacles
  8588,
  // Phoenix Hair
  8862,
  // Valkyrie's Wings
  8914,
  // Mosquito King's Wings
  9006,
  // Spirit of Anubis
  9008,
  // Cursed Spirit Pendant - Red
  9010,
  // Cursed Spirit Pendant - Green
  9012,
  // Cursed Spirit Pendant - Purple
  9014,
  // Cursed Spirit Pendant - Blue
  9064,
  // Rainbow Crystal Cloak
  9094,
  // Dark Doctor's Cloak
  9114,
  // Nightmare Teeny Devil Wings
  9132,
  // Turkey Hat
  9172,
  // Armored WinterBot - Back
  9182,
  // Frosty Wings
  9184,
  // Riding Eagle Owl
  9190,
  // Cloak of Fire and Ice
  9210,
  // Winter Radiance Aura
  9320,
  // Cloud Nine Cape
  9322,
  // Golden Sunset Cape
  9344,
  // Datemaster's Heart Locket
  9352,
  // Pink Teeny Angel Wings
  9394,
  // Balrog Wings
  9408,
  // Galaxy Aura
  9422,
  // Shamrock Wings
  9428,
  // Money Aura
  9446,
  // Egg Champion Cape
  9610,
  // Mexican Hot Sauce Rocket Pack
  9656,
  // Pineapple Coronet
  9712,
  // Crystal Aura
  9730,
  // Phoenix Scarf
  9732,
  // Greg, The Octopus
  9760,
  // Pegasus Wings
  10054,
  // Zodiac Wings
  10148,
  // Harvest Shawl
  10168,
  // Bling Wings
  10170,
  // Aqua Wings
  10172,
  // Neon Wings
  10178,
  // Growtopia Fried Wings
  10180,
  // Party Plume Wings
  10182,
  // Musical Wings
  10184,
  // Dark Sunset Cape
  10186,
  // Darkest Skull Parasol
  10188,
  // Ghoulish Wings
  10210,
  // Cloak of Equilibrium
  10332,
  // Matrix Aura
  10338,
  // Black Egg Champion Cape
  10424,
  // Rift Cape
  10426,
  // Mystic Snow Fox
  10496,
  // Crown of the Cosmos
  10500,
  // Snow Aura
  10502,
  // Neon Tree Aura
  10534,
  // Confetti Jump Pack
  10576,
  // Draconic Soul Aura
  10632,
  // Silk Scarf
  10634,
  // Golden Silk Scarf
  10644,
  // Golden Heart Aura
  10666,
  // Grow Air Balloon
  10674,
  // Crown of Seasons
  10684,
  // Mothman Wings
  10754,
  // Helping Hand
  10806,
  // Volcanic Cape
  10892,
  // Pineapple Aura
  10952,
  // Space Badger
  10954,
  // Space Mouse
  10956,
  // Space Dog
  10958,
  // Space Pig
  10960,
  // Space Rabbit
  11016,
  // Dark Assassin's Cape
  11048,
  // Summer Glider
  11050,
  // Ultraviolet Aura
  11134,
  // Samille's Soul Abductor
  11142,
  // Legendary Owl
  11238,
  // Fall Wings
  11288,
  // Wyvern Wings
  11292,
  // Lightning Umbrella
  11294,
  // Lucid Wings
  11300,
  // Neon Party Cape
  11302,
  // Sacred Scarf
  11318,
  // Possessing Scarf
  11350,
  // American Eagle Wings
  11352,
  // Star Aura
  11356,
  // Ameri-car
  11378,
  // Black Harvest Shawl
  11462,
  // Wings of Deepest Winter
  11478,
  // Rift Wings
  11480,
  // Northern Lights Aura
  11504,
  // Fairy Light Wings
  11506,
  // Mask of The Dragon
  11508,
  // Royal Mask of The Dragon
  11544,
  // Partydactyl Wings
  11548,
  // Guardian Armor
  11552,
  // Royal Guardian Armor
  11554,
  // Bodvar
  11556,
  // Val
  11558,
  // Sam Fisher
  11560,
  // Ezio
  11588,
  // Wings of Daidalos
  11660,
  // Shattered Wings
  11662,
  // Royal Shattered Wings
  11664,
  // Heartbreak Wings
  11666,
  // Golden Heartbreak Wings
  11714,
  // Shamrock Shields
  11724,
  // Cauldron of the Dagda
  11766,
  // Other Winged Angel
  11790,
  // Mechanical Dove Wings
  11792,
  // Easter Kite Aura
  11818,
  // Equinox Scarf
  11870,
  // Volcanic Wings
  11906,
  // Nocturnal Crown
  11908,
  // Royal Nocturnal Crown
  11988,
  // Pineapple Parasol
  11992,
  // Pineapple Wings
  12174,
  // Pearl Butterfly Wings
  12186,
  // Phoenix Feet
  12224,
  // Fire Chakram
  12234,
  // Atlantean Wings
  12246,
  // Staff of Gale
  12248,
  // Royal Staff of Gale
  12304,
  // Owls of Athena
  12306,
  // DIY Wings
  12350,
  // Personal Storm Cloud
  12354,
  // Garuda Wings
  12376,
  // Harvest Blossom Wings
  12380,
  // Astral Aura - Rabbit
  12388,
  // Astral Aura - Dragon
  12390,
  // Astral Aura - Lion
  12406,
  // Ghastly Wings
  12414,
  // Cursed Heartbreak Wings
  12418,
  // Shawl of Shadows
  12432,
  // Master Magic
  12434,
  // Royal Master Magic
  12630,
  // Kanji Scarf
  12632,
  // Starfire Crown
  12634,
  // EQ Aura
  12638,
  // Lightning Wings
  12640,
  // Minokawa Wings
  12646,
  // Altair
  12648,
  // Eivor
  12650,
  // Bayek
  12842,
  // Sgt. Stuffins' Wings
  12848,
  // Stars and Stripes Cape
  12856,
  // Noir American Eagle Wings
  12864,
  // Matrix Trenchcoat
  12866,
  // Street Dog
  12868,
  // Street Rabbit
  12872,
  // Red Panda Spirit
  12874,
  // Royal Red Panda Spirit
  12892,
  // Snow Monarch's Mantle
  12996,
  // Aluminiwings
  13002,
  // Sprinkle Jetpack
  13022,
  // Scarf of Chains
  13024,
  // Royal Scarf of Chains
  13062,
  // Firework Wings
  13068,
  // Draconic Crown
  13106,
  // Wings of Glory
  13108,
  // Royal Wings of Glory
  13112,
  // Dynamite Sparks
  13140,
  // Cotton Candy Cape
  13162,
  // Slopestyle Bike
  13196,
  // Rabbid Buddy
  13228
  // Archangel Wings
]);
var SPEEDY_IDS = /* @__PURE__ */ new Set([
  496,
  // Air Robinsons
  592,
  // Tiny Horsie
  760,
  // Pleiadian Star Ship
  766,
  // Little Red Corvette
  1012,
  // Stick Horse
  1018,
  // Tiny Appaloosa
  1176,
  // Aimster's Nightmare
  1178,
  // Skeletal Horsie
  1272,
  // Ambulance
  1274,
  // Edison Zoomster
  1320,
  // Riding Raptor
  1496,
  // Rushboard
  1582,
  // Pink Cadillac
  1740,
  // StarBoard
  1758,
  // Growboard
  1780,
  // Legendbot-009
  1822,
  // Golden Air Robinsons
  1940,
  // Diamond Rocket Shoes
  1950,
  // Growley Motorcycle
  1978,
  // Avenie Golden Horse
  2048,
  // Riding Comet
  2064,
  // Riding Meteor
  2214,
  // Ice Horse
  2220,
  // Tiny Tank
  2230,
  // Snowmobile
  2384,
  // Love Bug
  2394,
  // Golden Love Bug
  2402,
  // Irish Sport Horsie
  2574,
  // Ride'O'Gold
  2868,
  // White Fury
  2878,
  // FC Cleats
  2880,
  // Man U Cleats
  2974,
  // Red Bicycle
  2984,
  // Riding War Wolf
  3068,
  // Fire Truck
  3074,
  // Floating Leaf
  3118,
  // Riding Demon Dog
  3230,
  // Toboggan
  3250,
  // Riding Winter Wolf
  3650,
  // Riding Silkworm - Red
  3652,
  // Riding Silkworm - Green
  3654,
  // Riding Silkworm - Blue
  3656,
  // Riding Silkworm - Black
  3658,
  // Riding Silkworm - White
  3660,
  // Riding Silkworm - Grey
  3662,
  // Riding Silkworm - Purple
  3664,
  // Riding Silkworm - Yellow
  3666,
  // Riding Silkworm - Aqua
  3696,
  // Riding Phoenix
  3788,
  // Riding Broomstick
  3894,
  // Harvest Robinsons
  4112,
  // Blue Riding Raptor
  4114,
  // Brown Riding Raptor
  4116,
  // Red Riding Raptor
  4118,
  // Golden Riding Raptor
  4152,
  // Apocalypse Steed
  4168,
  // Demon Chariot
  4262,
  // Toy Train
  4536,
  // Cosmic Sky Horse
  4662,
  // Riding Fiesta Burrito
  4714,
  // Minecart
  4948,
  // Solar Chariot
  4988,
  // Speed Medallion
  4990,
  // Skateboard
  5012,
  // Flaming Horsie
  5018,
  // Riding Chicken
  5210,
  // El Pollo Diablo
  5264,
  // Neon Nerves
  5648,
  // USMom's Talaria
  5650,
  // Golden Talaria
  6112,
  // Pine-ch Buggy
  6196,
  // Guild Night Stallion
  6294,
  // Raptor Legs
  6298,
  // Smoog the Great Dragon
  6376,
  // MagTron LightCycle
  6670,
  // World Cup Cleats
  6780,
  // Dabstep Low Top Sneakers
  6782,
  // Horns of Infinity
  6982,
  // Wheelchair Speedster
  6996,
  // Fishing Dinghy
  7100,
  // Famine's Steed
  7146,
  // Mountain Dire Wolf
  7296,
  // Scavenger Wheels
  7298,
  // Scavenger Lord's Wheels
  7348,
  // Riding Turkey
  7384,
  // Go-Go-Growformer!
  7432,
  // Snow Husky Sledge
  7642,
  // Golden Battle Boar
  7654,
  // Thor's Chariot
  7906,
  // Guild Show Horse
  7908,
  // Guild Noble's Carriage
  7918,
  // Sturdy Crackfire Fighter
  8016,
  // Ultra Spring Flinger Shoes
  8018,
  // S.P.I.D.E.R. Legs
  8288,
  // Genie's Lamp - Green
  8290,
  // Genie's Lamp - Yellow
  8292,
  // Genie's Lamp - Red
  8294,
  // Genie's Lamp - Blue
  8356,
  // Riding Poop
  8368,
  // Riding 'roach
  8488,
  // Chaos Corruption
  8494,
  // Snakewolf
  8512,
  // Slippery Pineapple Squishers
  8812,
  // Riding Firefly
  8830,
  // Black Shoes
  8834,
  // TK69's Mystical Etherboard
  8856,
  // Samurai's Waraji
  8898,
  // Riding World Lock - Green Light
  8900,
  // Riding World Lock - Purple Light
  8902,
  // Riding World Lock - White Light
  8904,
  // Riding World Lock - Yellow Light
  8948,
  // Speeder
  8952,
  // Monster Truck
  8956,
  // Ghost Mobile
  8958,
  // Ghost Rider Bike
  9034,
  // Tarantula Legs
  9036,
  // Horns of Growganoth
  9038,
  // Supernaturally Speedy Black High Heels
  9056,
  // Demon Night Stallion
  9134,
  // Riding Bell
  9136,
  // Dueling Star Fighter - Rebel Raider
  9138,
  // Dueling Star Fighter - Imperial Enforcer
  9174,
  // Armored WinterBot - Feet
  9208,
  // Cute Riding Polar Bear
  9252,
  // Confetti Rocket Shoes
  9344,
  // Datemaster's Heart Locket
  9360,
  // Armored Riding Troll
  9426,
  // Dala Horsie
  9442,
  // Chick Tricycle
  9452,
  // Loafers
  9608,
  // Chip-and-Dip
  9612,
  // Mexican Pointy Boots
  9648,
  // Go Anywhere Surfboard
  10044,
  // Golem's Gift
  10066,
  // Riding Gorilla
  10132,
  // Yin Yang Pendant
  10236,
  // Zombie Horse
  10248,
  // Riding RV
  10438,
  // Snow Leopard Shawl
  10492,
  // Radical Rollers
  10600,
  // 2014 - Zodiac Year of the Horse
  10602,
  // 2015 - Zodiac Year of the Goat
  10604,
  // 2016 - Zodiac Year of the Monkey
  10606,
  // 2017 - Zodiac Year of the Rooster
  10608,
  // 2018 - Zodiac Year of the Dog
  10610,
  // 2019 - Zodiac Year of the Pig
  10612,
  // 2020 - Zodiac Year of the Rat
  10614,
  // 2021 - Zodiac Year of the Ox
  10618,
  // Perilous Pirate Ship
  10678,
  // Hooves of Cernunnos
  10688,
  // Cardboard Nessie
  10720,
  // Easter Jeepney
  10728,
  // Home Made Butter Lamb
  10774,
  // Field Medics Mecha Med Scarf
  10878,
  // Radical Rider
  10890,
  // Rocket Powered Pineapple Vacuum
  10914,
  // Pure Being of Light and Shadow
  10990,
  // Alien Recon Wagon
  11006,
  // Soul Scythe
  11008,
  // Phoenix Armor
  11012,
  // Neptune's Chariot
  11028,
  // Pegasus Shoes
  11090,
  // Mecha Med Shoes
  11132,
  // Noodle Bowl Hat
  11142,
  // Legendary Owl
  11164,
  // Rainbow Shoes
  11168,
  // Riding Cloud
  11242,
  // Harvest Hood-ini
  11310,
  // Trick or Treat Troll
  11354,
  // Turkey Float
  11356,
  // Ameri-car
  11382,
  // Black Radical Rollers
  11456,
  // Diamond Dog Sledge
  11468,
  // Candy Cane Cruiser
  11532,
  // Radical Stage
  11620,
  // 2022 - Zodiac Year of the Tiger
  11628,
  // Fireworks Feet
  11700,
  // Enchanted Broomstick
  11708,
  // Superstar Sneakers
  11722,
  // Rainbow Cloud Rider
  11724,
  // Cauldron of the Dagda
  11784,
  // Hip Hops
  11828,
  // Boots of Spring
  11830,
  // Boots of Summer
  11832,
  // Boots of Autumn
  11834,
  // Boots of Winter
  11904,
  // Golden Radical Rider
  12042,
  // The Runaway
  12050,
  // Class D Loader
  12186,
  // Phoenix Feet
  12236,
  // Robe of Tentacles
  12268,
  // Vacation Van
  12298,
  // Typewriter Hat
  12344,
  // Lightning Boots
  12346,
  // Royal Lightning Boots
  12372,
  // Noodle's Loaf Hat
  12582,
  // Garuda Boots
  12630,
  // Kanji Scarf
  12632,
  // Starfire Crown
  12636,
  // Super Speeder
  12878,
  // Snowboard
  12882,
  // Ursal Hood
  12888,
  // Boots of Deepest Winter
  12890,
  // Riding Gavle Goat
  13058,
  // Riding Nian
  13064,
  // 2023 - Zodiac Year of the Rabbit
  13068,
  // Draconic Crown
  13104,
  // Boosted Boots
  13120,
  // Centaur Legs
  13162,
  // Slopestyle Bike
  13164
  // Iroquois Helmet
]);
var HIGH_JUMP_IDS = /* @__PURE__ */ new Set([
  212,
  // Froghat
  506,
  // Bunny Ears
  1146,
  // Moon Boots
  5988,
  // Totally Legit Bunny Ears
  8014,
  // Spring Flinger Shoes
  8016
  // Ultra Spring Flinger Shoes
]);
var HOVER_IDS = /* @__PURE__ */ new Set([
  5206,
  // Cloak of Falling Waters (slow-fall cloak)
  6758,
  // Cloak of Hoveration
  16216,
  // Cloak of Chaos (Hovering_Cloak tag)
  16218
  // Royal Cloak of Chaos (Hovering_Cloak tag)
]);

// server/playmods/wearable-mod-catalog.ts
var WEARABLE_MODS_BY_ITEM = {
  96: ["Punch Power"],
  98: ["Punch Damage"],
  138: ["Punch Range", "Damage Reduction"],
  156: ["Double Jump"],
  160: ["High Jump"],
  214: ["Light Source"],
  240: ["Miscellaneous"],
  250: ["Fireproof"],
  290: ["Skin Color"],
  362: ["Double Jump"],
  366: ["Punch Range", "Damage Reduction", "Punch Pull"],
  472: ["Zombie Weapon"],
  496: ["Speedy"],
  504: ["Skin Color"],
  590: ["Skin Color", "Damage Reduction", "Low Jump"],
  592: ["Speedy"],
  594: ["Zombie Weapon"],
  662: ["Zombie Weapon"],
  678: ["Double Jump"],
  734: ["Punch Damage"],
  736: ["Double Jump"],
  760: ["Speedy"],
  766: ["Speedy"],
  768: ["Punch Power", "Zombie Weapon"],
  800: ["Skin Color"],
  802: ["Punch Power"],
  804: ["Punch Power"],
  806: ["Punch Power"],
  808: ["Punch Power"],
  810: ["Punch Power"],
  812: ["Punch Power"],
  818: ["Double Jump"],
  820: ["Double Jump"],
  844: ["Speedy in Water"],
  898: ["Tree Harvesting"],
  900: ["Punch Damage", "Punch Power"],
  910: ["Punch Power"],
  930: ["Punch Damage"],
  1012: ["Speedy"],
  1016: ["Zombie Weapon"],
  1018: ["Speedy"],
  1020: ["Slow Fall"],
  1068: ["Miscellaneous"],
  1140: ["High Jump"],
  1166: ["Double Jump"],
  1170: ["Miscellaneous", "Skin Color"],
  1176: ["Speedy"],
  1178: ["Speedy"],
  1206: ["Double Jump"],
  1216: ["Skin Color"],
  1250: ["Punch Power"],
  1272: ["Speedy"],
  1274: ["Speedy"],
  1320: ["Speedy"],
  1330: ["Punch Power"],
  1378: ["Punch Damage", "Punch Power"],
  1438: ["Punch Damage"],
  1444: ["Skin Color"],
  1460: ["Double Jump"],
  1464: ["Punch Range", "Damage Reduction", "Punch Pull"],
  1484: ["Punch Damage"],
  1496: ["Speedy"],
  1542: ["Punch Range", "Damage Reduction"],
  1550: ["Double Jump"],
  1568: ["Miscellaneous"],
  1570: ["Dance"],
  1574: ["Double Jump"],
  1576: ["Punch Damage", "Punch Power"],
  1582: ["Speedy"],
  1666: ["Float on Water"],
  1668: ["Float on Water"],
  1672: ["Double Jump"],
  1674: ["Double Jump"],
  1676: ["Punch Range", "Damage Reduction"],
  1708: ["Punch Damage"],
  1710: ["Musical"],
  1712: ["Musical"],
  1714: ["Musical"],
  1738: ["Double Jump"],
  1740: ["Speedy"],
  1748: ["Punch Damage", "Zombie Weapon"],
  1758: ["Speedy"],
  1762: ["High Jump", "Slow Fall"],
  1764: ["Skin Color"],
  1780: ["Double Jump", "Punch Range", "Punch Damage", "Speedy", "Punch Power"],
  1782: ["Punch Range", "Punch Damage", "Punch Power"],
  1784: ["Double Jump", "Slow Fall"],
  1822: ["Speedy"],
  1824: ["Double Jump"],
  1830: ["Tree Harvesting"],
  1836: ["Punch Damage"],
  1874: ["Punch Damage", "Punch Power"],
  1876: ["Slow Fall"],
  1904: ["Skin Color"],
  1934: ["Double Jump"],
  1936: ["Double Jump"],
  1938: ["Double Jump"],
  1940: ["Speedy"],
  1950: ["Speedy"],
  1956: ["Punch Damage"],
  1958: ["Double Jump"],
  1966: ["Tree Harvesting"],
  1970: ["Double Jump"],
  1978: ["Speedy"],
  1996: ["XP Buff"],
  1998: ["Punch Damage", "Punch Power"],
  2048: ["Speedy"],
  2050: ["High Jump"],
  2064: ["Speedy"],
  2158: ["Double Jump"],
  2160: ["Double Jump"],
  2162: ["Double Jump"],
  2164: ["Double Jump"],
  2166: ["Double Jump"],
  2168: ["Double Jump"],
  2204: ["Miscellaneous"],
  2212: ["Punch Damage", "Punch Power"],
  2214: ["Speedy"],
  2216: ["Fireproof"],
  2218: ["Punch Damage"],
  2220: ["Speedy"],
  2230: ["Speedy"],
  2254: ["Double Jump"],
  2256: ["Double Jump"],
  2258: ["Double Jump"],
  2260: ["Double Jump"],
  2262: ["Double Jump"],
  2264: ["Double Jump"],
  2266: ["Punch Range"],
  2384: ["Speedy"],
  2386: ["Punch Damage", "Punch Power"],
  2388: ["Punch Damage"],
  2390: ["Double Jump"],
  2392: ["Double Jump"],
  2394: ["Speedy"],
  2402: ["Speedy"],
  2438: ["Double Jump"],
  2450: ["Punch Range", "Punch Damage"],
  2476: ["Punch Range"],
  2512: ["Punch Power"],
  2538: ["Double Jump"],
  2558: ["Miscellaneous"],
  2572: ["Punch Damage"],
  2574: ["Speedy"],
  2592: ["Punch Range", "Punch Damage", "Punch Power"],
  2636: ["Zombie Weapon"],
  2642: ["Double Jump"],
  2720: ["Punch Range"],
  2722: ["Double Jump"],
  2752: ["Zombie Weapon"],
  2754: ["Punch Range", "Punch Damage"],
  2778: ["Double Jump"],
  2802: ["Punch Range"],
  2854: ["Punch Range", "Punch Damage"],
  2866: ["Punch Power"],
  2868: ["Speedy"],
  2878: ["Speedy"],
  2880: ["Speedy"],
  2910: ["Punch Damage"],
  2952: ["Miscellaneous", "Damage Reduction"],
  2970: ["Skin Color", "Fireproof", "Speedy in Water"],
  2974: ["Speedy"],
  2976: ["Punch Range", "Damage Reduction"],
  2984: ["Speedy"],
  3042: ["Miscellaneous"],
  3052: ["Fireproof"],
  3066: ["Punch Range", "Punch Power", "Fire Hose"],
  3068: ["Speedy"],
  3074: ["Speedy", "Slow Fall"],
  3104: ["Double Jump"],
  3108: ["Zombie Weapon"],
  3112: ["Double Jump"],
  3114: ["Double Jump"],
  3118: ["Speedy"],
  3120: ["Double Jump"],
  3124: ["Punch Range", "Damage Reduction", "Punch Pull"],
  3132: ["Card Battle Health"],
  3134: ["Double Jump", "Miscellaneous"],
  3140: ["Miscellaneous"],
  3144: ["Double Jump", "Miscellaneous"],
  3160: ["Knock Back Reduction"],
  3162: ["Zombie Weapon"],
  3166: ["Punch Damage"],
  3168: ["Punch Damage"],
  3172: ["Miscellaneous"],
  3206: ["Miscellaneous"],
  3214: ["Punch Damage"],
  3230: ["Speedy"],
  3250: ["Speedy"],
  3300: ["Punch Power"],
  3418: ["Punch Damage"],
  3442: ["Double Jump"],
  3464: ["Miscellaneous", "Speedy in Water"],
  3476: ["Punch Range", "Damage Reduction", "Punch Pull"],
  3512: ["Double Jump"],
  3574: ["Light Source"],
  3576: ["Miscellaneous", "Night Vision"],
  3578: ["Light Source"],
  3588: ["Punch Damage"],
  3590: ["Wall Climbing"],
  3650: ["Speedy"],
  3652: ["Speedy"],
  3654: ["Speedy"],
  3656: ["Speedy"],
  3658: ["Speedy"],
  3660: ["Speedy"],
  3662: ["Speedy"],
  3664: ["Speedy"],
  3666: ["Speedy"],
  3678: ["Punch Range"],
  3680: ["Punch Range"],
  3686: ["Punch Damage"],
  3696: ["Speedy", "Light Source"],
  3718: ["Ghost Immunity"],
  3736: ["Punch Power"],
  3774: ["Miscellaneous"],
  3788: ["Speedy"],
  3792: ["Light Source"],
  3858: ["Double Jump"],
  3894: ["Speedy"],
  3932: ["Damage Reduction", "Punch Pull"],
  3934: ["Damage Reduction", "Punch Pull"],
  4112: ["Speedy"],
  4114: ["Speedy"],
  4116: ["Speedy"],
  4118: ["Speedy"],
  4126: ["Punch Range"],
  4136: ["Punch Range"],
  4152: ["Speedy"],
  4166: ["Punch Damage", "Punch Power"],
  4168: ["Speedy"],
  4170: ["Punch Damage", "Punch Power"],
  4184: ["Double Jump"],
  4262: ["Speedy"],
  4278: ["Punch Range"],
  4288: ["Morph"],
  4332: ["Punch Power"],
  4412: ["Double Jump"],
  4414: ["Double Jump"],
  4464: ["Punch Range"],
  4474: ["Zombie Weapon"],
  4506: ["Zombie Weapon"],
  4534: ["Double Jump"],
  4536: ["Speedy"],
  4590: ["Punch Damage"],
  4622: ["Miscellaneous"],
  4628: ["Double Jump"],
  4644: ["Musical"],
  4646: ["Fireproof"],
  4656: ["Miscellaneous"],
  4660: ["Zombie Weapon"],
  4662: ["Speedy"],
  4714: ["Speedy"],
  4746: ["Build Range"],
  4748: ["Build Range"],
  4750: ["Build Range"],
  4778: ["Punch Range"],
  4812: ["Fireproof"],
  4820: ["Light Source"],
  4822: ["Float on Water"],
  4824: ["Float on Water"],
  4826: ["Float on Water"],
  4828: ["Float on Water"],
  4880: ["High Jump", "Slow Fall"],
  4946: ["High Jump", "Slow Fall"],
  4948: ["Speedy"],
  4956: ["Punch Damage"],
  4960: ["Speedy in Water"],
  4970: ["Double Jump"],
  4972: ["Double Jump"],
  4986: ["Double Jump"],
  4988: ["Speedy"],
  4990: ["Speedy"],
  4996: ["Punch Damage"],
  5012: ["Speedy"],
  5018: ["Speedy"],
  5020: ["Double Jump"],
  5078: ["XP Buff"],
  5080: ["Extra Blocks"],
  5084: ["Extra Gems"],
  5088: ["Skin Color"],
  5126: ["XP Buff"],
  5128: ["XP Buff"],
  5130: ["XP Buff"],
  5132: ["XP Buff"],
  5134: ["XP Buff"],
  5144: ["Extra Blocks"],
  5146: ["Extra Blocks"],
  5148: ["Extra Blocks"],
  5150: ["Extra Blocks"],
  5152: ["Extra Blocks"],
  5180: ["Extra Gems"],
  5182: ["Extra Gems"],
  5184: ["Extra Gems"],
  5186: ["Extra Gems"],
  5188: ["Extra Gems"],
  5200: ["Slow Fall"],
  5206: ["Punch Range", "Slow Fall", "Punch Power", "Fire Hose"],
  5208: ["Speedy in Water"],
  5210: ["Speedy"],
  5234: ["Miscellaneous"],
  5264: ["Speedy"],
  5276: ["Zombie Weapon"],
  5278: ["Slow Fall"],
  5322: ["Double Jump", "Slow Fall"],
  5420: ["Miscellaneous"],
  5424: ["Punch Range", "Punch Damage"],
  5426: ["Fireproof"],
  5440: ["Wall Climbing"],
  5456: ["Punch Range"],
  5480: ["Miscellaneous", "Morph"],
  5482: ["Slow Fall", "Morph"],
  5562: ["Speedy in Water"],
  5576: ["Speedy in Water"],
  5648: ["Speedy"],
  5650: ["Speedy"],
  5712: ["Miscellaneous", "Fireproof", "Speedy in Water", "Wall Climbing"],
  5718: ["Miscellaneous"],
  5738: ["Double Jump"],
  5754: ["Double Jump"],
  6004: ["Double Jump"],
  6026: ["Miscellaneous"],
  6044: ["Dance"],
  6058: ["Zombie Weapon"],
  6092: ["Ghost Immunity"],
  6110: ["Punch Range"],
  6112: ["Speedy"],
  6144: ["Double Jump"],
  6196: ["Speedy"],
  6240: ["Punch Damage"],
  6246: ["Zombie Weapon"],
  6260: ["Punch Damage"],
  6284: ["Double Jump"],
  6294: ["Speedy"],
  6298: ["Speedy"],
  6300: ["Dance"],
  6312: ["Punch Damage"],
  6320: ["Float on Water"],
  6334: ["Double Jump"],
  6338: ["High Jump"],
  6350: ["Punch Power"],
  6358: ["Punch Damage"],
  6368: ["Punch Damage"],
  6372: ["High Jump", "Slow Fall"],
  6374: ["Ghost Immunity"],
  6376: ["Speedy", "Light Source"],
  6382: ["Punch Power"],
  6670: ["Speedy"],
  6694: ["Double Jump"],
  6754: ["Punch Range"],
  6756: ["Punch Damage"],
  6758: ["Double Jump", "Slow Fall"],
  6780: ["Speedy"],
  6782: ["Speedy"],
  6800: ["Low Jump"],
  6804: ["Punch Damage"],
  6818: ["Double Jump"],
  6820: ["Punch Pull"],
  6830: ["Build Range"],
  6840: ["Miscellaneous"],
  6842: ["Double Jump"],
  6844: ["Miscellaneous"],
  6848: ["Miscellaneous"],
  6878: ["Miscellaneous"],
  6892: ["Punch Damage"],
  6942: ["Miscellaneous"],
  6966: ["Punch Damage"],
  6982: ["Speedy"],
  6996: ["Speedy", "Float on Water"],
  7034: ["Slow Fall"],
  7044: ["Punch Damage"],
  7084: ["Double Jump"],
  7088: ["Punch Range"],
  7094: ["Wall Climbing"],
  7098: ["Punch Damage"],
  7100: ["Speedy"],
  7104: ["Double Jump"],
  7106: ["Punch Range"],
  7118: ["Speedy in Water"],
  7138: ["Miscellaneous"],
  7142: ["Punch Range", "Punch Pull"],
  7144: ["Slow Fall"],
  7146: ["Speedy"],
  7150: ["Double Jump"],
  7152: ["High Jump"],
  7166: ["Miscellaneous"],
  7168: ["Miscellaneous"],
  7170: ["Miscellaneous"],
  7172: ["Miscellaneous"],
  7174: ["Miscellaneous"],
  7192: ["Build Range"],
  7196: ["Double Jump"],
  7204: ["Miscellaneous"],
  7206: ["Morph"],
  7214: ["Miscellaneous"],
  7216: ["Punch Damage"],
  7246: ["Musical"],
  7258: ["Skin Color"],
  7296: ["Speedy"],
  7298: ["Speedy"],
  7302: ["Skin Color"],
  7304: ["Double Jump"],
  7348: ["Speedy"],
  7350: ["Double Jump"],
  7384: ["Speedy", "Morph"],
  7392: ["Punch Range", "Punch Damage"],
  7396: ["Punch Damage"],
  7406: ["Punch Power"],
  7408: ["Slippery"],
  7410: ["Slippery"],
  7414: ["Double Jump"],
  7416: ["Double Jump"],
  7432: ["Speedy"],
  7434: ["Miscellaneous", "Damage Reduction"],
  7502: ["Double Jump"],
  7504: ["Punch Range", "Fire Hose"],
  7516: ["Float on Water"],
  7518: ["Float on Water", "Speedy in Water"],
  7530: ["Float on Water", "Speedy in Water"],
  7568: ["Punch Damage"],
  7570: ["Punch Damage"],
  7572: ["Punch Damage"],
  7574: ["Punch Damage"],
  7582: ["Double Jump"],
  7584: ["Double Jump", "High Jump", "Miscellaneous", "Morph", "Low Jump"],
  7586: ["Punch Damage"],
  7642: ["Speedy"],
  7646: ["Punch Range"],
  7648: ["Double Jump"],
  7650: ["Punch Damage"],
  7652: ["Healing"],
  7654: ["Speedy"],
  7660: ["Punch Range"],
  7670: ["Double Jump"],
  7676: ["Double Jump"],
  7678: ["Double Jump"],
  7680: ["Double Jump"],
  7682: ["Double Jump"],
  7696: ["Double Jump", "Slow Fall"],
  7734: ["Double Jump"],
  7736: ["Punch Range"],
  7746: ["XP Buff"],
  7748: ["XP Buff"],
  7750: ["XP Buff"],
  7752: ["XP Buff"],
  7754: ["XP Buff"],
  7756: ["Speedy in Water", "XP Buff"],
  7758: ["XP Buff"],
  7760: ["XP Buff"],
  7762: ["XP Buff"],
  7826: ["Punch Damage"],
  7828: ["Punch Damage"],
  7830: ["Punch Damage"],
  7832: ["Punch Damage"],
  7834: ["Double Jump"],
  7836: ["Slow Fall"],
  7838: ["Slow Fall"],
  7840: ["Slow Fall"],
  7842: ["Slow Fall"],
  7906: ["Speedy"],
  7908: ["Speedy"],
  7910: ["Double Jump"],
  7912: ["Punch Damage"],
  7914: ["Double Jump"],
  7916: ["Double Jump"],
  7918: ["Speedy"],
  7938: ["Build Range", "Miscellaneous"],
  7940: ["Punch Damage"],
  7948: ["Skin Color", "Knock Back Reduction", "Low Jump"],
  7950: ["Punch Damage"],
  7994: ["Speedy in Water"],
  7996: ["Dance"],
  8006: ["Punch Range", "Fireproof"],
  8008: ["Punch Range", "Fireproof"],
  8010: ["Punch Range", "Fireproof"],
  8012: ["Punch Range", "Fireproof"],
  8016: ["Speedy"],
  8018: ["Speedy", "Wall Climbing"],
  8024: ["Double Jump"],
  8026: ["Double Jump"],
  8042: ["Wall Climbing"],
  8046: ["XP Buff"],
  8054: ["High Jump"],
  8192: ["Extra Blocks"],
  8194: ["Double Jump"],
  8286: ["Double Jump", "Slow Fall"],
  8288: ["Speedy", "Skin Color"],
  8290: ["Speedy", "Skin Color"],
  8292: ["Speedy", "Skin Color"],
  8294: ["Speedy", "Skin Color"],
  8302: ["Double Jump"],
  8304: ["Miscellaneous"],
  8306: ["Punch Range", "Slow Fall"],
  8308: ["Double Jump"],
  8356: ["Speedy"],
  8362: ["Double Jump"],
  8366: ["Double Jump", "Punch Damage"],
  8368: ["Speedy"],
  8372: ["Punch Damage"],
  8374: ["Slippery"],
  8432: ["Punch Range", "Punch Damage"],
  8434: ["Punch Range", "Punch Damage"],
  8436: ["Punch Range", "Punch Damage"],
  8438: ["Punch Range", "Punch Damage"],
  8464: ["Punch Range"],
  8486: ["Healing"],
  8488: ["Speedy"],
  8492: ["Punch Damage"],
  8494: ["Speedy"],
  8496: ["Skin Color", "Ghost Immunity"],
  8498: ["Miscellaneous", "Knock Back Reduction"],
  8512: ["Speedy", "Skin Color"],
  8552: ["Double Jump", "Slow Fall"],
  8554: ["Miscellaneous"],
  8576: ["Double Jump"],
  8578: ["Double Jump"],
  8580: ["Double Jump"],
  8582: ["Double Jump"],
  8586: ["Double Jump"],
  8588: ["Double Jump"],
  8604: ["Punch Damage"],
  8620: ["Double Jump"],
  8812: ["Speedy", "Light Source"],
  8814: ["Punch Damage"],
  8816: ["Punch Damage"],
  8818: ["Punch Damage"],
  8820: ["Punch Damage"],
  8822: ["Punch Damage"],
  8830: ["Speedy"],
  8834: ["Speedy"],
  8856: ["Speedy"],
  8862: ["Double Jump"],
  8892: ["High Jump"],
  8894: ["Punch Range"],
  8898: ["Speedy"],
  8900: ["Speedy"],
  8902: ["Speedy"],
  8904: ["Speedy"],
  8910: ["Punch Power"],
  8912: ["Punch Range", "Damage Reduction"],
  8914: ["Double Jump"],
  8924: ["Miscellaneous"],
  8942: ["Punch Damage"],
  8944: ["Punch Damage"],
  8946: ["Punch Damage"],
  8948: ["Speedy"],
  8950: ["Punch Range"],
  8952: ["Speedy"],
  8956: ["Speedy"],
  8958: ["Speedy"],
  8960: ["Punch Range"],
  8962: ["Light Source"],
  9006: ["Double Jump", "Punch Damage"],
  9008: ["Double Jump"],
  9010: ["Double Jump"],
  9012: ["Double Jump"],
  9014: ["Double Jump"],
  9032: ["Punch Damage"],
  9034: ["Speedy", "Wall Climbing"],
  9036: ["Speedy", "XP Buff"],
  9038: ["Speedy"],
  9056: ["Speedy"],
  9058: ["Punch Damage"],
  9064: ["Double Jump"],
  9068: ["Miscellaneous"],
  9070: ["Miscellaneous"],
  9072: ["Miscellaneous"],
  9076: ["Miscellaneous"],
  9078: ["Slippery"],
  9082: ["Punch Damage"],
  9084: ["Miscellaneous"],
  9088: ["Slow Fall"],
  9092: ["Miscellaneous"],
  9094: ["Double Jump", "Miscellaneous"],
  9096: ["Miscellaneous"],
  9098: ["Miscellaneous"],
  9114: ["Double Jump"],
  9116: ["Build Range", "Punch Power"],
  9118: ["Build Range", "Punch Power"],
  9120: ["Build Range", "Punch Power"],
  9122: ["Build Range", "Punch Power"],
  9132: ["Double Jump", "Slow Fall"],
  9134: ["Speedy"],
  9136: ["Speedy", "High Jump", "Morph"],
  9138: ["Speedy", "High Jump", "Morph"],
  9172: ["Double Jump", "Morph"],
  9174: ["Speedy", "Morph"],
  9176: ["Punch Damage", "Morph"],
  9182: ["Double Jump"],
  9184: ["Double Jump"],
  9190: ["Double Jump"],
  9192: ["Punch Power"],
  9194: ["Punch Damage"],
  9208: ["Speedy"],
  9210: ["Double Jump"],
  9212: ["Miscellaneous"],
  9236: ["Punch Power"],
  9252: ["Speedy"],
  9254: ["Punch Damage"],
  9272: ["Punch Damage"],
  9304: ["Punch Power"],
  9316: ["Punch Damage"],
  9320: ["Double Jump"],
  9322: ["Double Jump"],
  9326: ["Punch Damage"],
  9340: ["Punch Damage"],
  9342: ["Punch Damage"],
  9344: ["Double Jump", "Speedy"],
  9348: ["Miscellaneous"],
  9352: ["Double Jump"],
  9356: ["Light Source"],
  9360: ["Speedy"],
  9364: ["Light Source"],
  9366: ["Knock Back Reduction"],
  9376: ["Punch Damage", "Miscellaneous"],
  9378: ["Build Range"],
  9394: ["Double Jump"],
  9396: ["Punch Power"],
  9408: ["Double Jump", "Punch Pull"],
  9410: ["Punch Damage"],
  9420: ["Miscellaneous"],
  9422: ["Double Jump"],
  9424: ["Slow Fall"],
  9426: ["Speedy"],
  9428: ["Double Jump"],
  9442: ["Speedy"],
  9446: ["Double Jump"],
  9450: ["Punch Power"],
  9452: ["Speedy"],
  9462: ["Punch Damage"],
  9464: ["Punch Damage"],
  9606: ["Punch Damage"],
  9608: ["Speedy"],
  9610: ["Double Jump"],
  9612: ["Speedy"],
  9618: ["Dance"],
  9620: ["Dance"],
  9648: ["Speedy", "Float on Water"],
  9650: ["Tree Harvesting"],
  9654: ["Punch Damage"],
  9656: ["Double Jump"],
  9660: ["Dance"],
  9698: ["Punch Damage"],
  9712: ["Double Jump"],
  9714: ["Punch Damage"],
  9716: ["Punch Damage"],
  9730: ["Double Jump"],
  9732: ["Double Jump"],
  9734: ["Punch Damage"],
  9738: ["Punch Damage"],
  9742: ["High Jump"],
  9758: ["Punch Damage", "Build Range"],
  9760: ["Double Jump"],
  10044: ["Speedy", "Punch Power"],
  10046: ["Punch Range"],
  10048: ["Punch Damage"],
  10050: ["Punch Damage"],
  10052: ["Punch Range"],
  10054: ["Double Jump"],
  10064: ["Punch Damage"],
  10066: ["Speedy"],
  10128: ["Punch Range", "Punch Damage"],
  10130: ["Punch Range", "Punch Damage"],
  10132: ["Speedy"],
  10148: ["Double Jump"],
  10158: ["Miscellaneous"],
  10166: ["Punch Damage"],
  10168: ["Double Jump"],
  10170: ["Double Jump"],
  10172: ["Double Jump"],
  10178: ["Double Jump"],
  10180: ["Double Jump"],
  10182: ["Double Jump"],
  10184: ["Double Jump"],
  10186: ["Double Jump", "Slow Fall"],
  10188: ["Double Jump"],
  10206: ["Light Source"],
  10210: ["Double Jump"],
  10216: ["Miscellaneous"],
  10232: ["Punch Damage"],
  10236: ["Speedy"],
  10246: ["Light Source"],
  10248: ["Speedy"],
  10250: ["Punch Range"],
  10252: ["Extra Gems"],
  10260: ["Punch Range"],
  10262: ["Miscellaneous"],
  10278: ["Punch Damage", "Light Source"],
  10288: ["Fire Hose"],
  10330: ["Punch Range", "Punch Damage"],
  10332: ["Double Jump"],
  10334: ["Punch Power"],
  10336: ["Punch Range"],
  10338: ["Double Jump"],
  10388: ["Punch Damage"],
  10390: ["Float on Water", "Speedy in Water"],
  10392: ["Punch Range"],
  10402: ["Punch Damage"],
  10404: ["Slippery"],
  10406: ["Punch Damage"],
  10412: ["Morph"],
  10424: ["Double Jump"],
  10426: ["Double Jump", "Morph"],
  10438: ["Speedy"],
  10442: ["Punch Range"],
  10492: ["Speedy"],
  10494: ["Punch Damage"],
  10496: ["Double Jump"],
  10498: ["Punch Power"],
  10500: ["Double Jump"],
  10502: ["Double Jump"],
  10504: ["Tree Harvesting"],
  10506: ["Punch Damage"],
  10526: ["Musical"],
  10534: ["Double Jump"],
  10576: ["Double Jump"],
  10578: ["Punch Damage", "Build Range"],
  10586: ["Punch Range"],
  10594: ["Build Range"],
  10600: ["Speedy", "Cookie Hunter"],
  10602: ["Speedy", "Cookie Hunter"],
  10604: ["Speedy", "Cookie Hunter"],
  10606: ["Speedy", "Cookie Hunter"],
  10608: ["Speedy", "Cookie Hunter"],
  10610: ["Speedy", "Cookie Hunter"],
  10612: ["Speedy", "Cookie Hunter"],
  10614: ["Speedy", "Cookie Hunter"],
  10618: ["Punch Damage", "Speedy"],
  10626: ["Punch Range"],
  10632: ["Double Jump", "Slow Fall"],
  10634: ["Double Jump", "Slow Fall"],
  10644: ["Double Jump", "Healing"],
  10652: ["Punch Damage"],
  10666: ["Double Jump", "Slow Fall"],
  10670: ["Punch Range"],
  10674: ["Double Jump"],
  10676: ["Punch Damage"],
  10678: ["Speedy", "Build Range"],
  10680: ["Punch Range"],
  10684: ["Double Jump"],
  10686: ["Punch Damage"],
  10688: ["Speedy", "Float on Water"],
  10694: ["Punch Range", "Punch Damage"],
  10714: ["Punch Damage", "Slow Fall"],
  10718: ["High Jump", "Slow Fall"],
  10720: ["Speedy"],
  10722: ["Punch Damage"],
  10724: ["Punch Range"],
  10726: ["Build Range"],
  10728: ["Speedy"],
  10748: ["Punch Range", "Build Range"],
  10754: ["Double Jump", "Slow Fall"],
  10774: ["Speedy", "Healing"],
  10780: ["Punch Damage"],
  10800: ["Punch Range"],
  10802: ["Punch Damage"],
  10804: ["Punch Range"],
  10806: ["Double Jump"],
  10810: ["Build Range", "Light Source"],
  10816: ["Dance"],
  10878: ["Speedy"],
  10886: ["Punch Range"],
  10888: ["Punch Damage"],
  10890: ["Speedy"],
  10892: ["Double Jump"],
  10894: ["Punch Damage"],
  10914: ["Speedy", "Miscellaneous", "Skin Color"],
  10922: ["Punch Damage"],
  10952: ["Double Jump", "Punch Range", "Morph"],
  10954: ["Double Jump", "Punch Range", "Morph"],
  10956: ["Double Jump", "Punch Range", "Morph"],
  10958: ["Double Jump", "Punch Range", "Morph"],
  10960: ["Double Jump", "Punch Range", "Morph"],
  10990: ["Speedy"],
  10994: ["Punch Damage"],
  10996: ["Punch Damage"],
  10998: ["Punch Range"],
  11e3: ["Punch Range"],
  11006: ["Punch Damage", "Speedy"],
  11008: ["Speedy"],
  11012: ["Speedy", "Speedy in Water"],
  11016: ["Double Jump"],
  11020: ["Punch Range"],
  11028: ["Speedy"],
  11030: ["Build Range"],
  11046: ["Punch Damage"],
  11048: ["Double Jump", "Slow Fall"],
  11050: ["Double Jump"],
  11052: ["Punch Range"],
  11076: ["Punch Damage"],
  11078: ["Punch Range"],
  11080: ["Punch Range"],
  11082: ["Punch Range"],
  11084: ["Punch Damage"],
  11090: ["Speedy"],
  11094: ["Punch Range", "Build Range"],
  11116: ["Punch Damage", "Punch Power"],
  11118: ["Punch Damage"],
  11120: ["Punch Damage"],
  11132: ["Speedy"],
  11134: ["Double Jump"],
  11140: ["Punch Damage"],
  11142: ["Double Jump", "Speedy"],
  11158: ["Punch Range"],
  11162: ["Punch Range"],
  11164: ["Speedy"],
  11168: ["Speedy"],
  11232: ["Build Range"],
  11238: ["Double Jump"],
  11240: ["Punch Range"],
  11242: ["Speedy"],
  11244: ["Punch Damage", "Punch Power"],
  11248: ["Punch Range"],
  11250: ["Punch Range"],
  11284: ["Punch Range"],
  11288: ["Double Jump"],
  11290: ["Punch Damage"],
  11292: ["Double Jump", "Slow Fall"],
  11294: ["Double Jump"],
  11298: ["Punch Damage", "Punch Power"],
  11300: ["Double Jump"],
  11302: ["Double Jump"],
  11306: ["Punch Damage"],
  11308: ["Punch Damage"],
  11310: ["Speedy"],
  11312: ["Punch Range"],
  11314: ["Punch Damage"],
  11316: ["Punch Damage"],
  11318: ["Double Jump", "Slow Fall"],
  11320: ["Punch Range"],
  11324: ["Punch Range"],
  11326: ["Punch Range"],
  11350: ["Double Jump"],
  11352: ["Double Jump"],
  11354: ["Speedy"],
  11356: ["Double Jump", "Speedy"],
  11358: ["Punch Damage"],
  11378: ["Double Jump"],
  11380: ["Punch Range"],
  11382: ["Speedy"],
  11384: ["Punch Range", "Punch Damage"],
  11386: ["Build Range"],
  11438: ["Punch Range"],
  11440: ["Punch Range"],
  11442: ["Punch Range"],
  11454: ["Punch Power"],
  11456: ["Speedy"],
  11458: ["Punch Damage"],
  11460: ["Punch Range"],
  11462: ["Double Jump"],
  11464: ["Punch Damage"],
  11466: ["Punch Range"],
  11468: ["Speedy"],
  11478: ["Double Jump"],
  11480: ["Double Jump"],
  11482: ["Punch Damage"],
  11504: ["Double Jump", "Light Source"],
  11506: ["Double Jump", "Punch Range", "Morph"],
  11508: ["Double Jump", "Punch Range", "Morph"],
  11532: ["Speedy"],
  11534: ["Punch Range"],
  11536: ["Punch Damage"],
  11542: ["Punch Range"],
  11544: ["Double Jump"],
  11546: ["Punch Range"],
  11548: ["Double Jump", "Punch Range"],
  11552: ["Double Jump", "Punch Range"],
  11554: ["Double Jump", "Punch Range", "Morph"],
  11556: ["Double Jump", "Punch Range", "Morph"],
  11558: ["Double Jump", "Punch Range", "Morph", "Night Vision"],
  11560: ["Double Jump", "Punch Range", "Morph"],
  11562: ["Punch Damage"],
  11588: ["Double Jump", "Slow Fall"],
  11594: ["Punch Range"],
  11620: ["Speedy", "Cookie Hunter"],
  11622: ["Punch Range"],
  11624: ["Build Range"],
  11626: ["Punch Damage", "Punch Power"],
  11628: ["Speedy"],
  11630: ["Punch Damage", "Punch Power"],
  11660: ["Double Jump"],
  11662: ["Double Jump"],
  11664: ["Double Jump"],
  11666: ["Double Jump"],
  11668: ["High Jump", "Slow Fall"],
  11670: ["Float on Water", "Speedy in Water"],
  11672: ["Punch Range", "Punch Damage"],
  11674: ["Punch Damage"],
  11700: ["Speedy", "High Jump"],
  11704: ["Punch Damage"],
  11706: ["Punch Damage"],
  11708: ["Speedy"],
  11710: ["Punch Range"],
  11714: ["Double Jump"],
  11716: ["Punch Damage"],
  11718: ["Punch Range"],
  11720: ["Punch Range"],
  11722: ["Speedy"],
  11724: ["Double Jump", "Speedy"],
  11750: ["Build Range", "High Jump"],
  11752: ["Build Range", "High Jump"],
  11760: ["Build Range"],
  11762: ["Punch Range"],
  11764: ["Punch Damage"],
  11766: ["Double Jump"],
  11768: ["Punch Range"],
  11770: ["High Jump", "Slow Fall"],
  11784: ["Speedy", "High Jump"],
  11786: ["Punch Range"],
  11788: ["Build Range"],
  11790: ["Double Jump"],
  11792: ["Double Jump"],
  11814: ["Punch Range"],
  11818: ["Double Jump"],
  11820: ["Build Range"],
  11822: ["Build Range"],
  11824: ["Build Range"],
  11826: ["Build Range"],
  11828: ["Speedy"],
  11830: ["Speedy"],
  11832: ["Speedy"],
  11834: ["Speedy"],
  11870: ["Double Jump"],
  11872: ["Punch Damage"],
  11874: ["Light Source"],
  11876: ["Punch Range", "Punch Damage"],
  11878: ["Build Range"],
  11882: ["Punch Range", "Build Range"],
  11884: ["Punch Range", "Build Range"],
  11904: ["Speedy"],
  11906: ["Double Jump", "Light Source"],
  11908: ["Double Jump", "Light Source"],
  11988: ["Double Jump", "Slow Fall"],
  11990: ["Punch Range"],
  11992: ["Double Jump"],
  11994: ["Punch Range", "Punch Damage"],
  12e3: ["Punch Range", "Build Range"],
  12014: ["Punch Range", "Build Range", "Morph"],
  12016: ["Punch Damage", "Build Range", "Morph"],
  12018: ["Punch Damage", "Morph"],
  12020: ["Punch Range", "Build Range", "Morph"],
  12022: ["Punch Damage"],
  12024: ["Punch Range"],
  12042: ["Speedy"],
  12050: ["Speedy"],
  12052: ["Punch Range", "Punch Damage"],
  12102: ["Punch Damage"],
  12172: ["Punch Range", "Build Range"],
  12174: ["Double Jump"],
  12176: ["Punch Damage"],
  12178: ["Build Range"],
  12180: ["Punch Range"],
  12182: ["Build Range"],
  12184: ["Punch Range"],
  12186: ["Double Jump", "Speedy"],
  12188: ["Punch Range", "Build Range"],
  12190: ["Build Range"],
  12224: ["Double Jump"],
  12228: ["Punch Range"],
  12230: ["Punch Damage"],
  12232: ["Punch Damage"],
  12234: ["Double Jump"],
  12236: ["Speedy"],
  12238: ["Punch Damage"],
  12240: ["Punch Range", "Build Range"],
  12242: ["Punch Damage"],
  12246: ["Double Jump", "Punch Range"],
  12248: ["Double Jump", "Punch Range"],
  12268: ["Speedy", "Light Source"],
  12284: ["Punch Damage"],
  12286: ["Punch Damage"],
  12288: ["Punch Range"],
  12292: ["Fireproof"],
  12294: ["Fireproof"],
  12296: ["Punch Range", "Build Range"],
  12298: ["Speedy"],
  12300: ["Punch Range"],
  12302: ["Punch Range", "Build Range"],
  12304: ["Double Jump", "Build Range"],
  12306: ["Double Jump"],
  12308: ["Punch Range"],
  12342: ["Punch Damage"],
  12344: ["Speedy"],
  12346: ["Speedy"],
  12350: ["Double Jump"],
  12354: ["Double Jump"],
  12356: ["Punch Damage"],
  12368: ["Punch Damage"],
  12372: ["Speedy", "Speedy in Water"],
  12374: ["Punch Damage"],
  12376: ["Double Jump"],
  12378: ["High Jump"],
  12380: ["Double Jump"],
  12382: ["Punch Range"],
  12384: ["Punch Range"],
  12386: ["Build Range", "High Jump"],
  12388: ["Double Jump"],
  12390: ["Double Jump"],
  12392: ["Punch Damage", "High Jump"],
  12402: ["Punch Range"],
  12406: ["Double Jump"],
  12410: ["Punch Range"],
  12412: ["Punch Range"],
  12414: ["Double Jump"],
  12416: ["Punch Range"],
  12418: ["Double Jump"],
  12420: ["Punch Damage"],
  12432: ["Double Jump"],
  12434: ["Double Jump", "Punch Range"],
  12564: ["Punch Damage"],
  12576: ["Punch Range"],
  12582: ["Speedy"],
  12628: ["Punch Range", "Punch Damage"],
  12630: ["Double Jump", "Speedy"],
  12632: ["Double Jump", "Speedy"],
  12634: ["Double Jump"],
  12636: ["Speedy", "High Jump"],
  12638: ["Double Jump"],
  12640: ["Double Jump"],
  12642: ["Punch Range"],
  12644: ["Punch Range", "High Jump"],
  12646: ["Double Jump", "Punch Range", "Morph"],
  12648: ["Double Jump", "Punch Range", "Morph"],
  12650: ["Double Jump", "Punch Range", "Morph"],
  12656: ["Build Range"],
  12658: ["Punch Damage"],
  12834: ["Punch Range", "Build Range"],
  12836: ["Punch Range", "Build Range"],
  12842: ["Double Jump"],
  12846: ["Punch Range"],
  12848: ["Double Jump"],
  12850: ["Punch Damage"],
  12856: ["Double Jump"],
  12858: ["Build Range"],
  12860: ["Punch Range"],
  12862: ["Punch Damage"],
  12864: ["Double Jump"],
  12866: ["Double Jump", "Punch Range", "Morph"],
  12868: ["Double Jump", "Punch Range", "Morph"],
  12870: ["Punch Range"],
  12872: ["Double Jump", "Morph"],
  12874: ["Double Jump", "Morph"],
  12876: ["Punch Range"],
  12878: ["Speedy", "Float on Water"],
  12880: ["Punch Damage"],
  12882: ["Speedy"],
  12884: ["Punch Damage", "Punch Power"],
  12886: ["Punch Range", "Punch Damage"],
  12888: ["Speedy", "Build Range", "Float on Water"],
  12890: ["Speedy"],
  12892: ["Double Jump"],
  12958: ["Punch Damage", "Punch Power"],
  12990: ["Punch Damage", "Punch Power"],
  12992: ["Punch Range", "Punch Damage"],
  12994: ["Punch Damage"],
  12996: ["Double Jump"],
  13002: ["Double Jump"],
  13022: ["Double Jump", "Slow Fall"],
  13024: ["Double Jump", "Slow Fall"],
  13050: ["Punch Damage", "Punch Power"],
  13058: ["Punch Range", "Speedy"],
  13060: ["Punch Range", "Punch Damage"],
  13062: ["Double Jump"],
  13064: ["Speedy", "Cookie Hunter"],
  13068: ["Double Jump", "Speedy"],
  13076: ["Build Range"],
  13104: ["Speedy", "High Jump"],
  13106: ["Double Jump"],
  13108: ["Double Jump"],
  13112: ["Double Jump"],
  13114: ["Punch Damage"],
  13116: ["Punch Damage"],
  13118: ["Punch Range", "Punch Damage"],
  13120: ["Speedy"],
  13136: ["Punch Damage"],
  13140: ["Double Jump"],
  13162: ["Double Jump", "Speedy"],
  13164: ["Speedy", "High Jump"],
  13168: ["Build Range"],
  13188: ["Punch Range"],
  13190: ["Punch Range", "Punch Damage"],
  13196: ["Double Jump", "Punch Range", "Morph"],
  13220: ["Light Source", "Morph"],
  13228: ["Double Jump"],
  13258: ["Speedy", "High Jump"],
  13260: ["Speedy", "High Jump"],
  13264: ["Speedy"],
  13266: ["Double Jump"],
  13268: ["Double Jump"],
  13322: ["Punch Range", "Speedy", "Float on Water"],
  13324: ["Speedy"],
  13326: ["Punch Range"],
  13328: ["Double Jump", "Speedy"],
  13330: ["Punch Range"],
  13332: ["Punch Range"],
  13334: ["Speedy"],
  13366: ["Punch Range", "Punch Damage"],
  13370: ["High Jump", "Slow Fall"],
  13372: ["Double Jump"],
  13394: ["Punch Range", "Build Range"],
  13396: ["Double Jump", "Punch Damage"],
  13398: ["Double Jump", "Punch Damage"],
  13402: ["Build Range"],
  13406: ["Speedy"],
  13408: ["Double Jump", "Slow Fall"],
  13410: ["Punch Range", "Punch Damage"],
  13412: ["Double Jump", "High Jump", "Slow Fall"],
  13414: ["Double Jump", "High Jump", "Slow Fall"],
  13418: ["Double Jump"],
  13422: ["Speedy", "Miscellaneous"],
  13424: ["Double Jump", "Punch Range", "Speedy", "Build Range"],
  13426: ["Build Range", "Card Battle Health"],
  13428: ["Punch Damage", "Fireproof"],
  13430: ["Punch Damage", "Fireproof"],
  13432: ["Double Jump"],
  13434: ["Double Jump"],
  13458: ["Double Jump", "Skin Color"],
  13460: ["Double Jump", "Skin Color"],
  13484: ["Punch Damage"],
  13486: ["Punch Range", "Punch Damage"],
  13488: ["Punch Range", "Punch Damage"],
  13490: ["Punch Range", "Punch Damage"],
  13492: ["Punch Range", "Punch Damage"],
  13494: ["Punch Range", "Punch Damage"],
  13496: ["Punch Damage"],
  13498: ["Punch Damage", "Speedy"],
  13500: ["Double Jump"],
  13552: ["Punch Range"],
  13554: ["Punch Range"],
  13564: ["Speedy"],
  13566: ["Punch Damage", "Speedy in Water"],
  13572: ["Punch Range", "Fireproof"],
  13578: ["Punch Range"],
  13580: ["Punch Damage", "Punch Power"],
  13604: ["Speedy", "Float on Water"],
  13606: ["Punch Damage"],
  13608: ["Double Jump"],
  13610: ["Slow Fall"],
  13632: ["Punch Range", "Build Range"],
  13638: ["Punch Range", "Punch Damage"],
  13642: ["Punch Range", "Speedy"],
  13644: ["Speedy"],
  13680: ["Fireproof"],
  13682: ["Fireproof"],
  13684: ["Speedy"],
  13686: ["High Jump", "Fireproof"],
  13688: ["Punch Range", "Punch Damage"],
  13692: ["Double Jump"],
  13694: ["Slow Fall"],
  13710: ["Punch Range", "Punch Damage"],
  13712: ["Punch Range"],
  13714: ["Double Jump", "Speedy", "Light Source"],
  13716: ["Double Jump", "Speedy", "Light Source"],
  13718: ["Double Jump", "Speedy", "Light Source"],
  13824: ["Punch Damage", "Speedy"],
  13826: ["Punch Damage", "Speedy"],
  13828: ["Punch Damage"],
  13834: ["Light Source"],
  13836: ["Double Jump"],
  13838: ["Double Jump"],
  13840: ["Double Jump"],
  13892: ["Double Jump", "Punch Range", "Morph"],
  13894: ["Double Jump", "Punch Range", "Morph"],
  13896: ["Double Jump", "Punch Range", "Morph"],
  13898: ["Double Jump", "Card Battle Health"],
  13900: ["Double Jump", "Card Battle Health"],
  13930: ["Punch Range", "Speedy", "High Jump"],
  13932: ["Punch Damage", "Light Source"],
  13934: ["Punch Range", "Build Range"],
  13936: ["Double Jump", "High Jump", "Slow Fall"],
  13938: ["Double Jump", "Light Source"],
  13940: ["Speedy"],
  13942: ["Speedy", "High Jump"],
  13960: ["Double Jump"],
  13962: ["Punch Range"],
  13964: ["Punch Range", "Speedy"],
  13966: ["Speedy"],
  13968: ["Double Jump", "Fireproof"],
  13970: ["Punch Damage"],
  13998: ["Skin Color"],
  14002: ["Speedy"],
  14004: ["Double Jump", "Light Source"],
  14006: ["Double Jump", "Light Source"],
  14010: ["Punch Range"],
  14018: ["Punch Damage"],
  14022: ["High Jump", "Slow Fall"],
  14024: ["Speedy"],
  14026: ["Punch Damage"],
  14028: ["Double Jump"],
  14046: ["Punch Range", "Punch Damage"],
  14048: ["Speedy", "High Jump"],
  14050: ["Punch Range", "Punch Damage", "Miscellaneous"],
  14052: ["Double Jump", "Speedy"],
  14068: ["Double Jump", "Speedy", "Morph"],
  14070: ["Double Jump", "Speedy", "Morph"],
  14072: ["Punch Range"],
  14076: ["Slippery"],
  14078: ["Light Source", "Fireproof"],
  14082: ["Punch Range"],
  14084: ["Punch Range", "Punch Damage"],
  14086: ["Double Jump", "Punch Damage"],
  14088: ["Punch Range", "Build Range"],
  14090: ["Punch Range", "Punch Damage"],
  14092: ["Punch Range", "Punch Damage"],
  14104: ["Skin Color"],
  14144: ["Light Source"],
  14146: ["Double Jump", "Punch Range"],
  14148: ["Double Jump", "Punch Range"],
  14152: ["Punch Range", "Speedy"],
  14154: ["Punch Range"],
  14156: ["Punch Range", "Build Range"],
  14158: ["Punch Range", "Punch Damage"],
  14160: ["Punch Range"],
  14188: ["Speedy", "Cookie Hunter"],
  14190: ["Speedy", "High Jump"],
  14192: ["Light Source", "Fireproof"],
  14194: ["Punch Damage", "Punch Power"],
  14196: ["Double Jump", "Punch Range"],
  14220: ["Punch Range", "Speedy"],
  14222: ["Punch Range", "Speedy"],
  14232: ["Double Jump"],
  14234: ["Double Jump"],
  14236: ["Punch Range"],
  14238: ["Double Jump", "High Jump", "Slow Fall"],
  14240: ["Punch Range", "Punch Damage", "Miscellaneous"],
  14258: ["Punch Range", "Punch Damage"],
  14260: ["Speedy", "Float on Water"],
  14262: ["Build Range", "Light Source"],
  14264: ["Speedy", "Float on Water"],
  14266: ["Double Jump", "Light Source"],
  14278: ["Punch Range", "Light Source"],
  14288: ["Double Jump", "Light Source"],
  14290: ["Double Jump", "Light Source"],
  14292: ["Punch Range", "Punch Damage"],
  14294: ["Night Vision"],
  14298: ["Punch Damage", "Light Source"],
  14300: ["Float on Water", "Speedy in Water"],
  14302: ["Punch Range", "Punch Damage"],
  14304: ["Speedy", "Light Source"],
  14306: ["Punch Damage"],
  14334: ["Speedy", "High Jump"],
  14336: ["Speedy", "High Jump"],
  14338: ["High Jump", "Slow Fall"],
  14340: ["High Jump"],
  14342: ["Build Range"],
  14344: ["Punch Range", "Speedy"],
  14346: ["Punch Range", "Punch Damage"],
  14380: ["Punch Damage"],
  14390: ["Double Jump"],
  14414: ["Skin Color", "Extra Blocks"],
  14416: ["Extra Blocks", "Extra Gems"],
  14418: ["Punch Range", "Punch Damage"],
  14422: ["High Jump", "Slow Fall"],
  14494: ["Light Source", "Fireproof"],
  14496: ["Light Source", "Fireproof"],
  14506: ["Double Jump"],
  14518: ["Punch Range", "Fire Hose"],
  14522: ["Skin Color"],
  14546: ["Punch Range", "Build Range"],
  14548: ["Punch Range", "Build Range"],
  14550: ["Double Jump"],
  14552: ["Double Jump"],
  14554: ["Punch Range", "Punch Damage"],
  14556: ["Float on Water", "Speedy in Water"],
  14558: ["Punch Range", "Punch Damage"],
  14566: ["Double Jump"],
  14580: ["Speedy", "High Jump"],
  14582: ["Punch Range", "Fireproof"],
  14584: ["Skin Color"],
  14586: ["Build Range", "High Jump"],
  14588: ["Build Range", "High Jump"],
  14596: ["Double Jump"],
  14600: ["Punch Range", "Fireproof"],
  14602: ["Fireproof"],
  14604: ["Double Jump", "Light Source"],
  14608: ["Punch Damage"],
  14612: ["Double Jump"],
  14620: ["Speedy in Water"],
  14622: ["Punch Range", "Punch Damage"],
  14624: ["Punch Range", "Punch Damage"],
  14628: ["Speedy", "Build Range"],
  14630: ["Punch Range", "Punch Damage"],
  14632: ["Double Jump", "Night Vision"],
  14664: ["Build Range", "High Jump"],
  14692: ["Punch Damage"],
  14694: ["Double Jump", "Speedy in Water"],
  14696: ["Punch Range"],
  14698: ["Speedy", "High Jump"],
  14700: ["Speedy"],
  14702: ["Build Range"],
  14706: ["Punch Damage"],
  14708: ["Punch Range", "Punch Damage"],
  14710: ["Punch Damage", "Morph"],
  14720: ["Double Jump", "Speedy", "Float on Water"],
  14722: ["Double Jump", "Speedy"],
  14764: ["Punch Damage"],
  14794: ["High Jump", "Slow Fall"],
  14796: ["Punch Range", "Punch Damage"],
  14798: ["Speedy", "High Jump"],
  14800: ["Double Jump"],
  14818: ["Punch Range", "Punch Damage"],
  14820: ["Punch Range", "Punch Damage"],
  14828: ["Speedy", "Speedy in Water"],
  14830: ["Double Jump", "Build Range"],
  14832: ["Punch Damage", "Build Range"],
  14834: ["Punch Range", "Punch Damage"],
  14836: ["Double Jump", "Speedy"],
  14838: ["Punch Damage", "Build Range"],
  14840: ["Speedy", "High Jump"],
  14860: ["Punch Range", "Slow Fall"],
  14862: ["Light Source", "Fireproof"],
  14864: ["Punch Damage"],
  14866: ["Double Jump"],
  14868: ["Speedy", "High Jump"],
  14886: ["Punch Range"],
  14888: ["Punch Range"],
  14912: ["Build Range", "Light Source"],
  14914: ["Punch Range", "Punch Damage"],
  14916: ["Punch Range", "High Jump"],
  14918: ["Speedy", "Light Source"],
  14960: ["Punch Range", "Punch Damage"],
  14964: ["Punch Range", "Punch Damage"],
  14966: ["Build Range", "Light Source"],
  14982: ["Punch Range", "Punch Damage"],
  14990: ["Double Jump", "Light Source"],
  14992: ["Double Jump", "Light Source"],
  14994: ["Speedy", "Light Source"],
  15018: ["Speedy", "High Jump"],
  15020: ["Double Jump", "Slow Fall"],
  15022: ["Punch Range", "Punch Damage"],
  15078: ["Slow Fall"],
  15080: ["Punch Damage"],
  15082: ["Extra Blocks"],
  15104: ["Double Jump", "Light Source"],
  15106: ["Double Jump", "Light Source"],
  15116: ["Light Source"],
  15118: ["Punch Range", "Punch Damage"],
  15120: ["Speedy", "Light Source"],
  15122: ["Punch Range", "Punch Damage"],
  15124: ["Build Range", "Light Source"],
  15148: ["Speedy", "Cookie Hunter"],
  15152: ["Speedy", "High Jump"],
  15154: ["Punch Damage", "Punch Power"],
  15156: ["Speedy", "Build Range"],
  15178: ["Punch Range"],
  15180: ["Punch Range"],
  15182: ["Punch Damage"],
  15184: ["Punch Range", "Punch Damage"],
  15188: ["Build Range"],
  15190: ["Punch Range", "Punch Damage"],
  15192: ["Punch Range", "Light Source"],
  15194: ["Build Range"],
  15196: ["Double Jump", "Speedy"],
  15198: ["Punch Range", "Punch Damage"],
  15212: ["Speedy", "High Jump", "Float on Water"],
  15214: ["Speedy", "High Jump", "Float on Water"],
  15230: ["Extra Gems"],
  15232: ["Double Jump", "Slow Fall"],
  15234: ["Punch Range", "Punch Damage"],
  15236: ["Double Jump"],
  15238: ["Double Jump", "Slow Fall"],
  15276: ["Punch Damage"],
  15278: ["Light Source"],
  15280: ["Double Jump", "Light Source", "Speedy in Water"],
  15284: ["Double Jump", "Punch Range", "Morph"],
  15286: ["Punch Range", "Speedy", "Morph"],
  15288: ["Double Jump", "Punch Range", "Morph"],
  15290: ["Double Jump", "Punch Range", "Morph"],
  15316: ["Skin Color"],
  15336: ["Double Jump", "Punch Range"],
  15338: ["Double Jump", "Punch Range"],
  15344: ["Punch Range"],
  15372: ["Build Range"],
  15374: ["Punch Range", "Card Battle Health"],
  15378: ["Miscellaneous"],
  15380: ["Double Jump"],
  15392: ["Double Jump"],
  15394: ["Punch Range", "Punch Damage"],
  15396: ["Speedy", "High Jump"],
  15398: ["Speedy"],
  15400: ["Punch Range"],
  15412: ["Punch Range"],
  15414: ["Punch Range"],
  15416: ["Double Jump", "Light Source"],
  15432: ["Punch Range", "Punch Damage"],
  15434: ["Punch Range", "Punch Damage"],
  15456: ["Punch Range", "Speedy"],
  15458: ["Punch Range", "Punch Damage"],
  15460: ["Double Jump"],
  15462: ["Punch Range", "Punch Damage"],
  15464: ["Dance"],
  15466: ["Double Jump"],
  15500: ["Punch Range", "Punch Damage"],
  15502: ["Punch Range", "Build Range"],
  15504: ["Punch Range", "Punch Damage"],
  15506: ["Punch Range", "Punch Damage"],
  15514: ["Punch Range", "Punch Damage"],
  15516: ["Speedy", "Build Range"],
  15518: ["Punch Range", "Light Source"],
  15520: ["Punch Range", "Build Range"],
  15522: ["Double Jump"],
  15524: ["High Jump", "Slow Fall"],
  15536: ["Punch Range", "Build Range"],
  15538: ["Punch Range", "Build Range"],
  15548: ["Double Jump"],
  15550: ["Double Jump"],
  15558: ["Punch Range"],
  15568: ["High Jump"],
  15570: ["Speedy"],
  15574: ["Punch Range", "Punch Damage"],
  15592: ["Punch Range", "Card Battle Health"],
  15594: ["Punch Range", "Punch Damage"],
  15596: ["Double Jump", "Punch Range", "Morph"],
  15606: ["Punch Range", "Slow Fall"],
  15608: ["Speedy", "Build Range"],
  15612: ["Extra Blocks"],
  15614: ["Punch Range", "Punch Damage"],
  15618: ["Punch Range", "High Jump"],
  15620: ["Speedy"],
  15652: ["Speedy", "High Jump"],
  15654: ["Double Jump"],
  15674: ["Speedy", "High Jump"],
  15676: ["Speedy", "High Jump"],
  15690: ["High Jump", "Slow Fall"],
  15692: ["High Jump", "Slow Fall"],
  15694: ["Double Jump", "Speedy", "Morph"],
  15696: ["Double Jump", "Punch Range"],
  15698: ["Punch Range", "High Jump"],
  15700: ["Punch Range", "Punch Damage"],
  15702: ["Double Jump", "Slow Fall"],
  15718: ["Double Jump"],
  15722: ["Speedy", "High Jump"],
  15724: ["Punch Range", "Punch Damage"],
  15726: ["Double Jump", "Slow Fall"],
  15730: ["Skin Color"],
  15766: ["Punch Range", "Punch Damage"],
  15768: ["Punch Range", "Punch Damage"],
  15776: ["Punch Range", "Punch Damage"],
  15778: ["Punch Range", "Punch Damage"],
  15780: ["Double Jump"],
  15782: ["Double Jump", "Speedy"],
  15788: ["Punch Damage"],
  15796: ["Punch Range"],
  15798: ["Double Jump", "Speedy"],
  15800: ["Double Jump", "Light Source"],
  15826: ["Double Jump", "Light Source"],
  15840: ["Double Jump", "Punch Range", "Morph"],
  15842: ["Double Jump", "Punch Range", "Morph"],
  15850: ["Double Jump", "Speedy", "Light Source"],
  15852: ["Double Jump"],
  15854: ["Speedy", "High Jump"],
  15858: ["Punch Damage", "Light Source"],
  15880: ["Punch Range", "Light Source"],
  15882: ["Punch Range", "Light Source"],
  15886: ["Speedy"],
  15888: ["Punch Range", "Punch Damage"],
  15890: ["Double Jump", "Punch Damage"],
  15892: ["Light Source"],
  15894: ["Punch Range"],
  15910: ["Punch Range", "Punch Damage"],
  15912: ["Punch Damage", "Light Source"],
  15914: ["Speedy", "Cookie Hunter"],
  15916: ["Speedy", "Light Source"],
  15934: ["Double Jump", "Speedy"],
  15936: ["Double Jump", "Speedy"],
  15944: ["Double Jump"],
  15946: ["Double Jump"],
  15948: ["Punch Range", "Punch Damage"],
  15966: ["Punch Range", "Punch Damage"],
  15968: ["Miscellaneous"],
  15980: ["Double Jump"],
  15982: ["Double Jump"],
  15984: ["Double Jump"],
  15992: ["Double Jump", "Punch Range", "Morph"],
  15994: ["Speedy", "Build Range"],
  15996: ["Speedy"],
  15998: ["Punch Range"],
  16012: ["Double Jump", "Slow Fall"],
  16016: ["Speedy", "High Jump"],
  16028: ["Punch Range"],
  16038: ["Float on Water", "Speedy in Water"],
  16040: ["Punch Range", "Punch Damage", "Morph"],
  16048: ["Double Jump", "Punch Range", "Morph"],
  16050: ["Punch Range", "Punch Damage"],
  16052: ["Punch Range", "Punch Damage"],
  16060: ["Build Range"],
  16062: ["Build Range"],
  16064: ["Punch Range"],
  16076: ["Light Source"],
  16088: ["Punch Range", "Punch Damage"],
  16090: ["Speedy", "Wall Climbing"],
  16092: ["Speedy", "High Jump"],
  16124: ["Punch Range", "Punch Damage"],
  16126: ["Punch Range", "Punch Damage"],
  16134: ["Double Jump", "Light Source"],
  16136: ["Punch Damage", "Speedy"],
  16138: ["Punch Damage", "Speedy"],
  16148: ["Build Range", "Light Source"],
  16150: ["Punch Range", "Build Range"],
  16152: ["Punch Range", "Build Range"],
  16174: ["High Jump", "Slow Fall"],
  16176: ["Punch Range", "Punch Damage"],
  16178: ["Speedy"],
  16180: ["Double Jump", "Light Source"],
  16210: ["Punch Range"],
  16212: ["Double Jump", "Light Source"],
  16214: ["Punch Range", "Punch Damage"],
  16216: ["Double Jump", "Speedy"],
  16218: ["Double Jump", "Speedy"],
  16228: ["Punch Range", "Punch Damage"],
  16230: ["Double Jump", "Punch Range"],
  16232: ["Punch Range", "Punch Damage"],
  16234: ["Build Range", "Light Source"],
  16236: ["Float on Water", "Speedy in Water"],
  16248: ["Punch Range", "Punch Damage"],
  16258: ["Punch Damage"],
  16262: ["Double Jump"],
  16264: ["Speedy in Water"],
  16268: ["Double Jump", "Slow Fall"],
  16270: ["Double Jump", "Slow Fall"],
  16278: ["Punch Range", "Punch Damage"],
  16280: ["Punch Range", "Build Range"],
  16304: ["Punch Range", "Punch Damage"],
  16306: ["Punch Range", "Punch Damage"],
  16308: ["Punch Range", "Punch Damage"],
  16314: ["Double Jump", "Slow Fall"],
  16316: ["Double Jump", "Speedy", "Light Source"],
  16340: ["Miscellaneous", "Night Vision"],
  16360: ["Punch Range", "Punch Damage"],
  16362: ["Double Jump", "Light Source"],
  16364: ["Double Jump", "Build Range"],
  16366: ["Speedy"],
  16384: ["Punch Range", "Build Range"],
  16386: ["Build Range", "High Jump"],
  16388: ["Build Range", "High Jump"],
  16396: ["Punch Range", "Punch Damage"],
  16398: ["Punch Range", "Punch Damage"],
  16400: ["Punch Range", "Punch Damage"],
  16402: ["Double Jump", "Build Range"],
  16404: ["Double Jump", "Wall Climbing"],
  16408: ["Double Jump", "Build Range"],
  16426: ["Punch Damage"],
  16428: ["Punch Damage"],
  16434: ["Punch Range", "Punch Damage"],
  16436: ["Punch Range", "Punch Damage"],
  16444: ["Double Jump"],
  16574: ["Speedy"],
  16576: ["Double Jump"]
};
var WEARABLE_MOD_MESSAGES = {
  96: ["Float like a butterfly, sting like a punch in the face.", "Boxing time over.", "Fists O' Fury"],
  98: ["You can smash bricks more quickly.", "Smash time is over.", "Enhanced Digging"],
  138: ["Blast blocks from farther away! But weaker than punch.", "Your vision is normal.", "Eye Beam"],
  156: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  160: ["You can fly! Well, you can jump higher than normal.", "Gravity - it's the law.", "High Jump"],
  240: ["You suddenly feel very generous!", "Bah, humbug.", "Cheerful Giver"],
  250: ["Fire walk with me! Fire does 50% damage.", "Your feet are no longer safe.", "Fireproof"],
  290: ["Silent, invisible, deadly.", "You are less sneaky now.", "Ninja Stealth"],
  362: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  366: ["Blast blocks from farther away! Weaker damage than punch though.", "You are disarmed.", "Cupid's Firepower"],
  472: ["You shoot bullets instead of punching!", "You are disarmed", "Armed and Dangerous"],
  496: ["You can move faster!", "You are slow again.", "Speedy"],
  504: ["You are very pale and fuzzy.", "You are human again!", "Bunnyesque"],
  590: ["Ye art accursed by evil magicks.", "Thine curse be lifted!", "Black Magic"],
  592: ["You can move faster!", "You are slow again.", "Speedy"],
  678: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  734: ["You can smash bricks more quickly.", "Smash time is over.", "Enhanced Digging"],
  736: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  760: ["You can move faster!", "You are slow again.", "Speedy"],
  766: ["You can move faster!", "You are slow again.", "Speedy"],
  768: ["Blast those zombies!", "You are disarmed.", "Armed And Dangerous"],
  800: ["You're out of this world!", "You are human again!", "Otherworldly"],
  802: ["Float like a butterfly, sting like a punch in the face.", "Boxing time over.", "Fists O' Fury"],
  804: ["Float like a butterfly, sting like a punch in the face.", "Boxing time over.", "Fists O' Fury"],
  806: ["Float like a butterfly, sting like a punch in the face.", "Boxing time over.", "Fist O' Fury"],
  808: ["Float like a butterfly, sting like a punch in the face.", "Boxing time over.", "Fists O' Fury"],
  810: ["Float like a butterfly, sting like a punch in the face.", "Boxing time over.", "Fist O' Fury"],
  812: ["Float like a butterfly, sting like a punch in the face.", "Boxing time over.", "Fist O' Fury"],
  818: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  820: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  844: ["Swim faster, walk slower!", "You are a land mammal.", "A Little Fishy"],
  898: ["Tractors are not speedy.", "You can walk faster than that thing!", "Putt Putt Putt"],
  900: ["You command a mighty (small) dragon!", "Your dragon has abandoned you.", "Dragonborn"],
  910: ["It's ALLLIVVVEE!!", "It's dead.", "Frankenpunch"],
  930: ["You can vaporize bricks more quickly.", "Smash time is over.", "Death To Blocks!"],
  1012: ["You can move faster!", "You are slow again.", "Speedy"],
  1016: ["You shoot bullets instead of punching!", "You are disarmed.", "Armed and Dangerous"],
  1018: ["You can move fast!", "You are slow again.", "Speedy"],
  1140: ["You can fly!! Well, you can jump higher than normal.", "Gravity - it's the law.", "High Jump"],
  1166: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1170: ["You don't vant to pronounce w's.", "Your teeth has shrunk.", "Transylvanian Accent"],
  1176: ["You can move faster!", "You are slow again.", "Speedy"],
  1178: ["You can move faster!", "You are slow again.", "Speedy"],
  1206: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1216: ["You've got quite a pokerface.", "Your face is back!", "Mark of Growganoth"],
  1250: ["It's ALLLIVVVEE!!", "It's dead.", "Frankenpunch"],
  1272: ["You can move faster!", "You are slow again.", "Speedy"],
  1274: ["You can move faster!", "You are slow again.", "Speedy"],
  1320: ["You can move faster!", "You are slow again.", "Speedy"],
  1330: ["Float like a butterfly, sting like a punch in the face.", "Boxing time over.", "Fist O' Fury"],
  1378: ["You command a mighty (cool) dragon!", "Your dragon has abandoned you.", "Dragonborn"],
  1438: ["You can smash bricks more quickly.", "Smash time is over.", "Enhanced Digging"],
  1444: ["You are cold as ice.", "You're warming up!", "Icy Flesh"],
  1460: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1464: ["Blast blocks from farther away! Weaker damage than punch though.", "You are disarmed.", "Cupid's Firepower"],
  1484: ["You shoot dark lightning!", "You are boring again.", "Black Lightning"],
  1496: ["You can move faster!", "You are slow again.", "Speedy"],
  1542: ["You're holding a dead fish.", "You're making better life choices now.", "Fishy"],
  1550: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Bubble Wings"],
  1574: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1576: ["You command a mighty (happenin') dragon!", "Your dragon has abandoned you.", "Dragonborn"],
  1582: ["You can move faster!", "You are slow again.", "Speedy"],
  1672: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1674: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1676: ["Squirt blocks from farther away! But weaker than punching.", "You're out of water!", "Squirt Gun"],
  1708: ["You can smash bricks more quickly.", "Smash time is over.", "Enhanced Digging"],
  1710: ["You're too busy rocking to punch anybody!", "The music has stopped.", "Keytar"],
  1712: ["You're too busy rocking to punch anybody!", "The music has stopped.", "Bass Guitar"],
  1714: ["You're too busy rocking to punch anybody!", "The music has stopped.", "Tambourine"],
  1738: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1740: ["You can move faster!", "You are slow again.", "Speedy"],
  1748: ["You can torch stuff at the cost of 1 Fuel Pack per shot!", "You're disarmed.", "Flamethrowin"],
  1758: ["You can move faster!", "You are slow again.", "Speedy"],
  1762: ["You can fly!! Well, you can jump higher than normal.", "Gravity - it's the law.", "High Jump"],
  1764: ["You are very pale and fuzzy.", "You are human again!", "Bunnyesque"],
  1780: ["You are piloting a legendary robot suit.", "You feel naked.", "Legendary!"],
  1782: ["You should be very nice to your pet.", "You feel lonely", "Legendary!"],
  1784: ["You can jump in mid-air! It\u2019s like flying, but less", "Gravity - it\u2019s the law.", "Double Jump"],
  1822: ["You can move faster!", "You are slow again.", "Speedy"],
  1824: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1830: ["Tractors are not speedy.", "You can walk faster than that thing!", "Putt Putt Putt"],
  1836: ["You can smash bricks more quickly.", "Smash time is over.", "Enhanced Digging"],
  1874: ["Your punches are imbued with force!", "If you liked this mod, you should've put a ring on it.", "Ring of Force"],
  1904: ["No one will take your precious!", "I guess someone took your precious.", "The One Ring"],
  1934: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1936: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Blazing Electro Wings"],
  1938: ["You can jump in mid-air It's like flying, but less", "Gravity - it's the law", "Double Jump"],
  1940: ["You can move faster!", "You are slow again.", "Speedy"],
  1950: ["You can move faster!", "You are slow again.", "Speedy"],
  1956: ["You can launch deadly chaos!", "Back to punching.", "Chaos"],
  1958: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1966: ["Tractors are not speedy.", "You can walk faster than that thing!", "Putt Putt Putt"],
  1970: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  1978: ["You can move faster!", "You are slow again.", "Speedy"],
  1998: ["You command a mighty (expired) dragon!", "Your dragon has abandoned you.", "Dragondead"],
  2048: ["You can move faster!", "You are slow again.", "Speedy"],
  2050: ["You can fly!! Well, you can jump higher than normal.", "Gravity - it's the law.", "High Jump"],
  2064: ["You can move faster!", "You are slow again.", "Speedy"],
  2158: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2160: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2162: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2164: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2166: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2168: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2204: ["You are detecting radiation...", "Geiger Counter removed.", "Geiger Counting"],
  2212: ["You command a mighty (dark) dragon!", "Your dragon has abandoned you.", "Dragonborn"],
  2214: ["You can move faster!", "You are slow again.", "Speedy"],
  2216: ["Fire walk with me! Fire does 50% damage.", "Your feet are no longer safe.", "Fireproof"],
  2218: ["You can spew icy blasts.", "Your icy power is revoked.", "Mystical Ice"],
  2220: ["You're driving a tank!", "Back on foot", "Tank Driver"],
  2230: ["You can move faster!", "You are slow again.", "Speedy"],
  2254: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  2256: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  2258: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  2260: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  2262: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  2264: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  2266: ["You're in danger of losing a finger.", "You got through with all digits intact!", "Cool"],
  2384: ["You can move faster!", "You are slow again.", "Speedy"],
  2386: ["You wield the fury of the heavens.", "Back to punching.", "Heavenly"],
  2388: ["It's hammer time.", "You can now touch this.", "Hammer Time"],
  2390: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2392: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2394: ["You can move faster!", "You are slow again.", "Speedy"],
  2402: ["You can move faster!", "You are slow again.", "Speedy"],
  2438: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2450: ["You command a mighty (valuable) dragon!", "Your dragon has abandoned you.", "Dragonborn With A Silver Spoon"],
  2476: ["Your eyes are quite warm.", "Everything looks so much cooler!", "Burning Eyes"],
  2512: ["Your pet is highly aggressive!", "Punch for yourself.", "Marshmallow Strike"],
  2538: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2572: ["You shoot burning lightning!", "Cool it, dude.", "Flame Scythe"],
  2574: ["You can move faster!", "You are slow again.", "Speedy"],
  2592: ["None can stand against you!", "Maybe you should sit down.", "Legendary Swordmaster"],
  2636: ["You slice and dice!", "Back to punching.", "Rapier"],
  2642: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2720: ["You have shocking arrows.", "Back to punching.", "Electric Arrows"],
  2722: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  2752: ["You shoot pineapples.", "None.", "Pineapple Power"],
  2754: ["You may be possessed.", "Out, unclean thing!", "Demonic Force"],
  2778: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  2802: ["You have a mythical trident!", "-", "Poseidon's Power"],
  2854: ["You have a pet that spits fire.", "Your pet has left you.", "Fiery Pet"],
  2866: ["You have a staff that simulates legendary power!", "Thats enough of that!", "Wizardly Force"],
  2868: ["You can move faster!", "You are slow again.", "Speedy"],
  2878: ["You have a soccer ball!", "You're taking your ball and going home.", "Speedy"],
  2880: ["You have a soccer ball!", "You're taking your ball and going home.", "Speedy"],
  2910: ["You are armed with deadly flame magic.", "Missing. Add if you have it.", "Flames of Ajanti"],
  2952: ["Dirt, beware!", "-", "Dig, Dug."],
  2970: ["You are keeping your cool!", "It's getting hot in here!", "Slightly Damp"],
  2974: ["You can move faster!", "You are slow again.", "Speedy"],
  2976: ["Blast blocks from farther away! But weaker than punch.", "Your vision is normal.", "Eye Beam"],
  2984: ["You can move faster!", "You are slow again.", "Speedy"],
  3052: ["Fire walk with me! Fire does 50% damage.", "Your feet are no longer safe.", "Fireproof"],
  3066: ["Where does the water come from?", "Guess you finally ran out of water.", "Fire Hose"],
  3068: ["You can move faster!", "You are slow again.", "Speedy"],
  3074: ["You can move faster!", "You are slow again.", "Speedy"],
  3104: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  3108: ["You slice and dice!", "Back to punching.", "Slasher"],
  3112: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  3114: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  3118: ["You can move faster!", "You are slow again.", "Speedy"],
  3120: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  3124: ["Suck the souls of innocent blocks!", "You are disarmed.", "Devouring Souls"],
  3132: ["Super-powered!", "Under-powered!", "Super Logo - Crown"],
  3134: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  3144: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump!"],
  3160: ["You slice and dice!", "Back to punching.", "Slasher"],
  3162: ["You slice and dice!", "Back to punching.", "Slasher"],
  3166: ["Your pet spits corrosive slime!", "You feel empty inside.", "Pet Slime"],
  3168: ["Your pet spits corrosive slime!", "You feel empty inside.", "Pet Slime"],
  3214: ["Brrr!!", "You warmed up.", "Icy Axe"],
  3250: ["You can move faster!", "You are slow again.", "Speedy"],
  3300: ["Party on!", "Party off!", "Party Blaster"],
  3418: ["Hssss!!", "Boo!", "Snake Mastery"],
  3442: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  3464: ["Swim faster, walk slower!", "You are a land mammal.", "A Little Fishy"],
  3476: ["Toss flowers to your friends!", "You are disarmed.", "Sharing Flowers"],
  3512: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  3578: ["I'm attacking the darkness!", "My torch went out.", "Hand Torch"],
  3588: ["You slice and dice! And climb!", "Back to punching.", "Pickin' N' Climbin"],
  3650: ["You can move faster!", "You are slow again.", "Speedy"],
  3652: ["You can move faster!", "You are slow again.", "Speedy"],
  3654: ["You can move faster!", "You are slow again.", "Speedy"],
  3656: ["You can move faster!", "You are slow again.", "Speedy"],
  3658: ["You can move faster!", "You are slow again.", "Speedy"],
  3660: ["You can move faster!", "You are slow again.", "Speedy"],
  3662: ["You can move faster!", "You are slow again.", "Speedy"],
  3664: ["You can move faster!", "You are slow again.", "Speedy"],
  3666: ["You can move faster!", "You are slow again.", "Speedy"],
  3678: ["I'm thinking very hard!", "Duh!?!", "Brainpower"],
  3680: ["You're fired!", "You're cooling off", "Flame On!"],
  3686: ["Clearly you have too many world locks.", "I guess you ran out!", "Too Many Locks!"],
  3696: ["You can move faster!", "You are slow again.", "Speedy"],
  3736: ["Your pet is highly aggressive!", "Punch for yourself.", "Demon Control"],
  3774: ["You've got quite a pokerface.", "Your face is back!", "Mark of Growganoth"],
  3788: ["You can move faster!", "You are slow again.", "Speedy"],
  3858: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  3894: ["You can move faster!", "You are slow again.", "Speedy"],
  3932: ["This tool must be used with care.", "Go nuts!", "Precision Tool"],
  3934: ["This tool must be used with care.", "Go nuts!", "Precision Tool"],
  4112: ["You can move faster!", "You are slow again.", "Speedy"],
  4114: ["You can move faster!", "You are slow again.", "Speedy"],
  4116: ["You can move faster!", "You are slow again.", "Speedy"],
  4118: ["You can move faster!", "You are slow again.", "Speedy"],
  4126: ["You got a spear, so toss it.", "Enough of that", "Throwing Spear"],
  4136: ["You fire flaming arrows!", "You are disarmed.", "Flaming Arrows"],
  4152: ["You can move faster!", "You are slow again.", "Speedy"],
  4166: ["You wield the blade of death.", "Back to punching.", "Deadly"],
  4168: ["You can move faster!", "You are slow again.", "Speedy"],
  4170: ["I guess.. you throw it?", "Enough of that.", "Wheelin' n' Dealin"],
  4184: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  4262: ["You can move faster!", "You are slow again.", "Speedy"],
  4278: ["Yo.", "No.", "Yo!"],
  4332: ["It's ALLLIVVVEE!!", "It's dead.", "Frankenpunch"],
  4412: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  4414: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  4464: ["You shoot bullets instead of punching!", "You are disarmed.", "Pumpkin Smashing"],
  4474: ["You shoot skulls at people!", "That was pretty antisocial.", "Rainin' Skulls"],
  4506: ["Time to toss some blades.", "The world is now a safer place.", "Knife Crazy"],
  4534: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  4536: ["You can move faster!", "You are slow again.", "Speedy"],
  4590: ["This dragon's got your back!", "Your neck feels empty.", "Dragoscarf"],
  4628: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  4644: ["You're too busy rocking to punch anybody!", "The music has stopped.", "Saxamaphone"],
  4646: ["Fire walk with me! Fire does 50% damage.", "Your feet are no longer safe.", "Fireproof"],
  4656: ["You are aglow with radiation!", "You have recovered.", "Irridated"],
  4660: ["You're bringing the party whether they like it or not!", "Party's over.", "Confetti"],
  4662: ["You can move faster!", "You are slow again.", "Speedy"],
  4714: ["You can move faster!", "You are slow again.", "Speedy"],
  4746: ["You shoot lightning from your horn(s)!", "Tired of tooting your own horn?", "Energized Horn"],
  4778: ["Whip it good!", "Cool it with that whip.", "Whipped Up"],
  4812: ["Fire walk with me! Fire does 50% damage.", "Your feet are no longer safe.", "Fireproof"],
  4880: ["You can fly!! Well, you can jump higher than normal.", "Gravity - it's the law.", "High Jump"],
  4946: ["You can fly!! Well, you can jump higher than normal.", "Gravity - it's the law.", "High Jump"],
  4948: ["You can move faster!", "You are slow again.", "Speedy"],
  4956: ["It's all mine!", "I can't dig it anymore.", "Diggin' It"],
  4960: ["Swim faster!", "No shark for you.", "I'm On A Shark!"],
  4970: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  4972: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  4986: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  4988: ["You trail lightning as you run!", "No more static cling.", "Speedy"],
  4990: ["You can move faster!", "You are slow again.", "Speedy"],
  4996: ["Your hands are quite warm.", "Everything feels so much cooler!", "Burning Hands"],
  5012: ["You can move faster!", "You are slow again.", "Speedy"],
  5018: ["You can move faster!", "You are slow again.", "Speedy"],
  5020: ["Shiny rainbow fashion star growtopian!", "Aw, back to your dull self.", "Prismatic Aura"],
  5078: ["Effortless XP...", "Aw, no more bonus XP.", "Extra XP..."],
  5080: ["Effortless Blocks...", "Aw, no more bonus blocks.", "Extra Blocks..."],
  5084: ["Effortless Gems...", "Aw, no more bonus gems.", "Extra Wealth..."],
  5088: ["Whoooaaaa! You're a scary ghooooost! Boo!", "You are back among the living.", "Ghastly Robe"],
  5206: ["Your back is a raging rapid!", "You are a lot more dry, and a lot less cool.", "Cloak of Falling Waters"],
  5208: ["Swim faster!", "No shark for you.", "I'm On A Shark!"],
  5210: ["You can move faster!", "You are slow again.", "Speedy"],
  5264: ["Let the dazzling commence!", "I'm all dazzled out!", "Neon Nerves"],
  5276: ["You're a demon slayer!", "Seriously? Are you joking? You're totally joking!", "Celestial Lance"],
  5322: ["Ha! You have a helm fit for a king!", "You don't like to be the king?", "Zephyr Helm"],
  5424: ["That is one cool looking bow, man!", "You are no longer cool!", "Winter Frost Bow"],
  5426: ["The cold envelopes you! Fire does 50% less damage.", "You're free from the cold.", "Cold Embrace!"],
  5456: ["Getting ready for war!", "You got bored with war!", "Silver Shimmer Bow"],
  5480: ["Who needs arms when you have these?", "Got your arms back.", "Rayman's Fist"],
  5482: ["Fly like a bird!", "The ground is your friend!", "Helicopter Hair"],
  5562: ["Swim faster!", "No shark for you.", "I'm On A Shark"],
  5648: ["Run like the wind!", "Your feet are back on the ground!", "Fleet of Foot"],
  5650: ["Run like the wind!", "Your feet are back on the ground!", "Fleet of Foot"],
  5712: ["Fire, Water and Earth, sorry no Air!", "Back to your boring hair!", "Will of the Wild"],
  5738: ["You're somewhere over the rainbow.", "I guess dreams only come true for others, not you.", "Double Jump - Rainbow Crystal Cloak"],
  5754: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Draconic Wings"],
  6004: ["You are one with your spirit animal!", "Back to the realm of the living!", "Spirit Form"],
  6026: ["The truth is yours!", "What is true?", "Whip of Truth"],
  6058: ["You shoot bullets instead of punching!", "You are disarmed.", "Armed and Dangerous"],
  6110: ["You throw pineapple spears!", "Your hand feels empty like your stomach.", "Super-Duper Pineapple Power!"],
  6112: ["Pine-ch Buggy. Beep Beep!", "Pine-ch Buggy. no returns!", "Pine-ch Buggy"],
  6144: ["These are some fine looking wings!", "Now why would you do that?!", "Aurora!"],
  6196: ["You're a tiny prancer!", "No more prancing for you!", "Saddled Up!"],
  6240: ["Hammer Time!", "Oh\u2026 someone touched this!", "Exquisite Hammer"],
  6246: ["Harvester of souls... zombie souls that is!", "Not today matey!", "Exquisite Scythe"],
  6260: ["The force is strong!", "The Amulet is sad!", "FEEL THE FORCE"],
  6284: ["Aural Flames surround you!", "Flames extinguished!", "Flame On!"],
  6294: ["Run like a dinosaur!", "Millions of years have aged to your legs!", "Raptor Legs"],
  6298: ["Bareback Dragon riding!", "Smoog is tired, night-night, sweet dreams!", "Smoog"],
  6312: ["Flaming blades of fury!", "The flames subside, but it will live again!", "Phoenix Sword"],
  6334: ["You can double jump! It's like flying but not!", "Your feet are back on the ground!", "Chimera Wings!"],
  6338: ["Hear me roar!", "Meee-oww!", "Eye of the Tiger"],
  6350: ['Phaser set to "punch"!', "Battery at 0%", "Phase Blaster"],
  6358: ["Come get sum!", "Game over man, game over!", "Lock 'n' Load"],
  6368: ["Gree-ak-gree-zak!", "kaz-eerg-ka-eerg", "GREEZAK!"],
  6372: ["I'm a rocket man!", "What a rush!", "Thrusters engaged!"],
  6376: ["What pretty lights you have!", "Lights... fading!", "MAGnificent!"],
  6382: ['Shield ready and Phaser set to "punch"!', "Who needs protection!?", "Protected mod"],
  6670: ["You have a soccer ball!", "You're taking your ball and going home.", "Speedy"],
  6694: ["Nooooo, you're back to normal!", "The flying hero or the fly?", "Super Utility Wings!"],
  6754: ["Nuts overload!", "These acorns taste too good to throw away!", "Acorns!"],
  6756: ["Come forth my honor guard!", "I return thee to thy realm!", "For Honor"],
  6758: ["This cloak is amazing!", "Back in the closet you go!", "Hoveration!"],
  6780: ["Dabbing to the beat!", "The dab is over!", "Dabbing"],
  6782: ["The horns turned out to be finite!", "The darkness and the light!", "Infinite"],
  6800: ["Totally heavy, man!", "Lighten up!", "Geology Rocks!"],
  6804: ["Come get sum!", "Game over man, game over!", "Lock 'n' Load"],
  6818: ["Phew, the moonlight is back!", "Where did the moonlight go?", "Night"],
  6820: ["Come to me my precious!", "You're no longer attractive!", "Crystal Magnetism!"],
  6830: ["Exquisite building skills.", "Not so exquisite building skills anymore.", "Exquisite Trowel"],
  6840: ["Bountiful harvest!", "Aw, no more bonus blocks.", "Extra blocks from trees..."],
  6842: ["Protect the crown jewels!", "Where did my wings go?", "Caw Caw!"],
  6844: ["Bontiful harvest!", "Aw, no more bonus fossils.", "Amber Necklace"],
  6848: ["Crystals everywhere.", "Your eyesight returns to normal.", "Crystal Vision"],
  6892: ["Colour changing sorcery!", "Back to a dull boring life!", "Mysterious"],
  6942: ["Ahoy captain.", "We're not reading anything on the scanners.", "Exquisite Scanner"],
  6966: ["Bull smash!", "Bull needs a nap!", "Bull"],
  6982: ["Burn some dust, eat my rubber!", "Time to keep calm!", "Speedster"],
  6996: ["Chillin' in ya boat!", "Man overboard!", "Cruisin'"],
  7034: ["Oooooh I'm slowly falling!", "Aaargh, too fast!", "Umbrella"],
  7044: ["Nothing will stand in my way!", "The axe returns to its velvet case!", "AXE!Punch Damage"],
  7084: ["Have faith!", "Faith no more!", "Assassin's Cape"],
  7088: ["Ezios armguards: Silent Killer!", "Blade concealed!", "Blade!"],
  7098: ["Nothing will stand in my way!", "The scythe returns to its velvet case!", "AXE!"],
  7100: ["Decay follows in your wake!", "Knocked off your high horse!", "Rider of the Apocalypse"],
  7104: ["Those are some evil-lookin' wings!", "Now why would you do that?!", "Dark Aurora!"],
  7106: ["Give people the evil eye.", "Your vision is normal.", "Focused Eyes"],
  7118: ["Swim faster!", "No shark for you.", "I'm On A Shark!"],
  7138: ["No more floating items!", "Okay, I want floating items again!", "Heroic Tights of Prevention"],
  7142: ["Good boy, Triffid!", "Back to your nest!", "Tentacle Attack!"],
  7144: ["A magical carpet ride!", "Carpet rolled up!", "Magic! A magical carpet ride!"],
  7146: ["Feel the rush of the wind!", "Too sleepy to run!", "Dire Wolf"],
  7150: ["Those are some evil-lookin' wings!", "Time has worn your wings to dust!", "Double Jump"],
  7152: ["Mad Science!", "You don't like science?", "Electrifying!"],
  7166: ["Effortless time...", "Aw, no more time reduction.", "Provider Time Reduced..."],
  7192: ["Spirit summoned!", "The spirit is banished!", "Shadow Force"],
  7196: ["How royal!", "Commoner!", "Butterfly"],
  7204: ["Supplying you with extra Role points!", "Argh, no more extra Role points!", "Supplier's Cape"],
  7206: ["No one sees you now...", "You are visible again!", "Master of Disguise"],
  7214: ["Some crafty extra Role points!", "Argh, no more extra Role points!", "Crafter's Cape"],
  7216: ["Mad as a hatter!", "That's odd. You have no hat!", "Madness!"],
  7246: ["You're too busy rocking to punch anybody!", "The music has stopped.", "Lyre"],
  7258: ["Neural cortex connection...is active!", "Back to normal, non-techy skin!", "Model 101"],
  7296: ["Time to scavenger!", "No more scavenger!", "Speedy"],
  7298: ["To The Thunderdome!", "Not so menacing now are you!", "Lord Scavenger"],
  7302: ["You are glittering in gold!", "Back to normal, boring skin!", "Golden Touch"],
  7304: ["Tiger uppercut!", "No more tiger powers!", "Tiger"],
  7348: ["Just as fast as a chicken!", "Back to normal feet!", "Gobble-Gobble"],
  7350: ["Gobble-Gobbble-Gobbble", "No feathers for you!", "Gobble-Gobbble!"],
  7384: ["Let's roll out!", "Energy cube drained!", "Go-Go!"],
  7392: ["One for the mages!", "Stupid puny hands!", "Fire and Wind"],
  7396: ["Frozen eyes!", "Eyes thawed out!", "Snowflakes"],
  7406: ["No yellow snow here!", "Melted!", "Super Snowball"],
  7414: ["What a cheeky chipmunk you have!", "Where did he go?", "Chipmunk"],
  7416: ["I thought I saw a puddy cat!", "Bad cat!", "Snow Leopard"],
  7432: ["Mush Mush!", "Woah, woah!", "Husky Sledge"],
  7502: ['OVEROLL says "rollover!"', "Your wings rolled away!", "Double Jump"],
  7504: ["500 gallons per second!", "Well. that sucks!", "Super Squirt"],
  7518: ["Motorbike of the Sea!", "No more ski.", "Jet Ski"],
  7530: ["Golden motorbike of the Sea!", "No more fancywater riding!", "Golden Jet Ski"],
  7568: ["Weapons free, fire at will.", "Peace initiative in effect.", "Drone"],
  7570: ["Weapons free, fire at will.", "Peace initiative in effect.", "Drone"],
  7572: ["Weapons free, fire at will.", "Peace initiative in effect.", "Drone"],
  7574: ["Weapons free, fire at will.", "Peace initiative in effect.", "Drone"],
  7582: ["Fuelled for lift off!", "Under maintenance!", "Robotic!"],
  7584: ["You've been enchanted!", "The enchantment has worn off!", "Enchantment Mod"],
  7586: ["Weapon unsheathed, ready for battle!", "You're busted!", "Sonic Booom!"],
  7642: ["Golden Boar!", "Roast boar for dinner!", "Sparkling for battle!"],
  7646: ["Swift Justice.", "Go in peace as you put down your spear.", "Tyr's Spear"],
  7648: ["Rise with wings of Thought and Memory!", "You are slowly going insane!", "Odin's Ravens"],
  7650: ["The hammer of kings.", "You are no longer worthy.", "Mjolnir"],
  7652: ["Swift recovery and minty fresh!", "No more medical might!", "Eir's Healing Rune"],
  7654: ["Let's ride!", "BITE BITE BITE", "Thor's Chariot"],
  7660: ["Party on!", "Party... off?!", "Confetti"],
  7670: ["Feel the rhythm, feel the beat!", "Muted!", "Speakers"],
  7676: ["Hot air rises!", "Don't get burninated!", "Shield"],
  7678: ["Hot air rises!", "Don't get burninated!", "Shield"],
  7680: ["Hot air rises!", "Don't get burninated!", "Shield"],
  7682: ["Hot air rises!", "Don't get burninated!", "Shield"],
  7696: ["Rocket propelled parasol!", "Where did it go?", "Rocket"],
  7734: ["Legendary dragon warrior!", "Better not get burninated!", "Legendary Dragon Knight's Wings"],
  7736: ["Dragon Skewer.", "No more toothpicks left.", "Dragon Knight's Spear"],
  7746: ["Aquatic draconian wisdom!", "Your aquatic wisdom is no more.", "Fishing"],
  7748: ["Super draconic wisdom!", "Your super wisdom is no more.", "Crime Fighting"],
  7750: ["Ghastly draconic wisdom", "Your ghastly wisdom is no more.", "Ghost Busting"],
  7752: ["Gourmet draconic wisdom!", "Your gastronomic wisdom is no more.", "Cooking"],
  7754: ["Emergency dragonic wisdom!", "Your medical wisdom is no more.", "Surgery"],
  7756: ["You have the world serpent's wisdom!", "Your wisdom is no more.", "Wolf Worlds"],
  7758: ["Prehistoric draconic wisdom!", "Your ancient wisdom is no more.", "Fossil Processing"],
  7760: ["Star draconic wisdom!", "Your astronomical wisdom is no more.", "Startopia"],
  7762: ["Chaos draconic wisdom!", "Your chaotic wisdom is no more.", "Startopia"],
  7826: ["For love!", "Love lost!", "Heart"],
  7828: ["For true love!", "Lost true love!", "Golden Heart"],
  7830: ["For love!", "Love lost!", "Heart"],
  7832: ["For true love!", "Lost true love!", "Golden Heart"],
  7834: ["Glowing with love!", "Your love has gone!", "Heart"],
  7836: ["Elephants can fly!", "No more ear power!", "Ear Flap"],
  7838: ["Elephants can fly!", "No more ear power!", "Ear Flap"],
  7840: ["Elephants can fly!", "No more ear power!", "Ear Flap"],
  7842: ["Elephants can fly!", "No more ear power!", "Ear Flap"],
  7906: ["Show off!", "Back to the stables!", "Saddled Up!"],
  7908: ["Trot on, trot on!", "Hup, hup, whoa!", "Coachman"],
  7910: ["Let the eagle guide you!", "No more eagle powers!", "Eagle"],
  7912: ["The darkness has arrived!", "Back in the toolshed!", "War Hammers"],
  7914: ["What graceful wings you have!", "Where did my wings go?", "Double Jump"],
  7916: ["Hooah!", "Back in the hangar!", "Aim High"],
  7918: ["Chocks secured!", "Ready for take off!", "Crackfire"],
  7938: ["Time to paint!", "Safety first!", "Paintball"],
  7940: ["Sting like a fireball!", "Time to hang up the gloves.", "Knockout"],
  7948: ["Immunity!", "Back to normal and boring human skin!", "Iron Skinned"],
  7950: ["Target in sight!", "Return to base!", "Tank"],
  7994: ["Your feet smell of kelp!", "Ahh, refreshing!", "Kelpie"],
  8006: ["Raising hell!", "Your fire has been doused!", "Hellfire"],
  8008: ["Raising hell!", "Your fire has been doused!", "Hellfire"],
  8010: ["Raising hell!", "Your fire has been doused!", "Hellfire"],
  8012: ["Raising hell!", "Your fire has been doused!", "Hellfire"],
  8016: ["A spring in your step!", "No more spring!", "Speedy"],
  8018: ["Freed from the wire web!", "Back into storage!", "S.P.I.D.E.R.!"],
  8024: ["Aural energy!", "The aura faded away!", "Magical Energy!"],
  8026: ["Aural energy!", "The aura faded away!", "Magical Energy!"],
  8042: ["Claw your way up!", "Nails... too smooth!", "Barko"],
  8046: ["Bunny-dragon wisdom!", "Your wisdom is no more.", "Providers"],
  8054: ["Hop-hop away!", "Bunny is tired!", "Bunny"],
  8192: ["Buddy's Effortless Blocks...", "Aw, no more bonus blocks from Buddy.", "Buddy's Extra Blocks..."],
  8194: ["Feel the glow!", "Dark, darkest, darker still!", "Double Jump"],
  8286: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Double Jump"],
  8288: ["Wish granted!", "Chillin' in the lamp!", "Genie's Lamp"],
  8290: ["Wish granted!", "Chillin' in the lamp!", "Genie's Lamp"],
  8292: ["Wish granted!", "Chillin' in the lamp!", "Genie's Lamp"],
  8294: ["Wish granted!", "Chillin' in the lamp!", "Genie's Lamp"],
  8302: ["Steam power!", "Run out of steam!", "Steampunked"],
  8306: ["Cosmic energy!", "Your hair, what happened to your hair?", "Comet"],
  8356: ["Oh, this is just disgusting!", "Relieved", "Poopy"],
  8362: ["Buzz, buzzzz, buzz!", "Buzz off!", "Buzzzz!"],
  8366: ["Wham! Bam! Pow! Bonk!", "Ah, stupid two arms!", "Four-Arms Attack"],
  8368: ["Ewwww, a giant 'roach!", "Bugged out!", "'roach"],
  8372: ["Whattcha looking at?", "Back to tiny eyes!", "Giant Eye"],
  8374: ["Slippery Grossness!", "Bob is tired!", "Bob The Gross Blob"],
  8432: ["Galactic Code THX1137... Destruction protocol: initiate!", "Take a break!", "Destructor!"],
  8434: ["Galactic Code THX1137... Destruction protocol: initiate!", "Take a break!", "Destructor!"],
  8436: ["Galactic Code THX1137... Destruction protocol: initiate!", "Take a break!", "Destructor!"],
  8438: ["Galactic Code THX1137... Destruction protocol: initiate!", "Take a break!", "Destructor!"],
  8464: ["Give people the evil eye.", "Your vision is normal.", "Focused Eyes"],
  8486: ["It's the power of love!", "Where is the love!", "Loving Halo!"],
  8488: ["Fueled by dark energy!", "The darkness has left you! ...for now...", "Chaos Corruption!"],
  8492: ["Wormtouched arms! Digging increased!", "Your wormy arms have wiggled away!", "Goin' down to wormtown!"],
  8494: ["You have serpent speed!", "No longer slithering with the pack.", "Snakewolf"],
  8496: ["You WILL suffer me!", "The dead do not suffer the living to pass!", "Ghostking"],
  8498: ["Because I'm fat!", "You are the biggest loser!", "Fattenator"],
  8512: ["Get ya squish on!", "All squished out!", "Pineapple Squish!"],
  8552: ["Mercy from above!", "Merciful no more!", "Angel of Mercy!"],
  8576: ["Some seriously helpful bats!", "Bats are chillin'", "Batastic!"],
  8578: ["Some seriously helpful bats!", "Bats are chillin'", "Batastic!"],
  8580: ["Some seriously helpful bats!", "Bats are chillin'", "Batastic!"],
  8582: ["Some seriously helpful bats!", "Bats are chillin'", "Batastic!"],
  8586: ["The tenacity of tentacle!", "Tentacles powered down!", "Robotic"],
  8588: ["Soar like the Phoenix!", "Blaze extinguished!", "Eternal Flame"],
  8604: ["Prepare to be pinched!", "Aaaah, soothing!", "Dungeonist"],
  8620: ["Go Muninn!", "Wings concealed!", "Unity"],
  8812: ["Look at the Glow... way you go Growtopians!", "Back to Non-glowing human legs", "Firefly"],
  8814: ["Hissy hair, attack!", "There, there, my pretties - calm yourselves...", "SNAKEY SNAP!"],
  8816: ["AAAAARRRGH!", "Astro tech removed.", "Astro Beam"],
  8818: ["AAAAARRRGH!", "Astro tech removed.", "Astro Beam"],
  8820: ["AAAAARRRGH!", "Astro tech removed.", "Astro Beam"],
  8822: ["AAAAARRRGH!", "Astro tech removed.", "Astro Beam"],
  8830: ["Smooth!", "Put on the shoe rack!", "Shoes"],
  8834: ["Growboard? Keep it, I've got an Etherboard now!", "Back to the... shelf!", "Mystical"],
  8856: ["War cry!", "Time for a soothing foot spa?", "Samurai"],
  8862: ["Valhalla awaits!", "Time to feast!", "Valkyrie"],
  8892: ["Sooo sneaky!", "No more sneaking!", "Sneaky"],
  8894: ["Just munchin'", "Panda is sleepy.", "Bamboo-Fu"],
  8898: ["Giddy-up!", "Locked away!", "World Lock"],
  8900: ["Giddy-up!", "Locked away!", "World Lock"],
  8902: ["Giddy-up!", "Locked away!", "World Lock"],
  8904: ["Giddy-up!", "Locked away!", "World Lock"],
  8910: ["It's awfully windy around here!", "Power off!", "Leaf Blower"],
  8912: ["Throw hay from far away!", "Hay, hay, hay!", "The Last Straw"],
  8914: ["Bzzzzzzzzzz!", "Buzz-off!", "Mosquito"],
  8924: ["Blessings of the Harvest.", "Out on your luck.", "Moon Charm"],
  8942: ["Slice is nice!", "Nice slicin' - now take a break!", "Crescent Blade!"],
  8944: ["Unsheathed the sun! My eyes!", "The sun has set!", "Sun Smash!"],
  8946: ["Watch out, storms!", "Storms broken!", "Breaker of Storms"],
  8948: ["Speed is on your side!", "Back to your chores!", "Speeder"],
  8950: ["Scope up: It's time to go long!", "Scope down: Time to get close!", "Snipeshot"],
  8952: ["Let's Roll!", "Puny human! Boo!", "Monster Truck"],
  8956: ["Faster than death!", "Back to life!", "Ghost Mobile"],
  8958: ["Catch up to the wicked!", "Penance stare: Complete!", "Ghost Bike"],
  8960: ["Sprrroing!", "Pah! Pesky regular fists!", "T.K.O. mod"],
  8962: ["Piercing the darkness!", "Dark, darker, darker still! Your eyes fade to black.", "Ring of Night"],
  9006: ["You are one with the spirit of Anubis!", "Return from the afterlife!", "Anubis Form"],
  9008: ["Spirits released!", "Spirits locked away...", "Cursed"],
  9010: ["Spirits released!", "Spirits locked away...", "Cursed"],
  9012: ["Spirits released!", "Spirits locked away...", "Cursed"],
  9014: ["Spirits released!", "Spirits locked away...", "Cursed"],
  9032: ["Consumed by the power of the Underworld!", "The scythe returns to its domain!", "Underworld!"],
  9034: ["Creeping & crawling!", "Back to Non-glowing human legs!", "Tarantula!"],
  9036: ["The speed of darkness!", "Return to the MAW!", "Growganoth"],
  9038: ["Too fast, too much pain!", "Where's the foot spa!", "Speedy"],
  9056: ["You're a tiny demon prancer!", "No more evil prancing for you!", "Speedy"],
  9058: ["For honor... pah, for darkness!", "Cast away, until it calls again...", "Cursed!"],
  9064: ["You're somewhere over the rainbow.", "I guess dreams only come true for others, not you.", "Double Jump - Rainbow Crystal Cloak"],
  9068: ["The Nano Nurse provides everything a surgeon needs.", "Back to your own skills.", "Nano Nurse Bot"],
  9070: ["You've got a trick or two in your boots.", "No more games for you.", "Battle Boots"],
  9072: ["Lead the pack!", "You run alone.", "Alpha's Shawl"],
  9076: ["Tiles look like really big flapjacks.", "The world looks bland.", "Superb Chef's Super Spatula"],
  9078: ["Slipping around.", "Back to the drawing board.", "Slippery Chemical Coat"],
  9082: ["Charged to 11!", "What? Are you crazy?", "Rocket Power"],
  9084: ["The stinkier the better.", "I guess cheddar will have to do.", "Tainted Cheese"],
  9088: ["Chained to the other side.", "Released from your soul bondage.", "Spectral Mantle"],
  9092: ["Captains log: Today our mission begins.", "Stardate... umm... today.", "Captain's Log"],
  9094: ["Hiding your contagions in your cloak.", "You'd better go fill your pockets with posies.", "Dark Doctor Cloak"],
  9096: ["Better chance of loot.", "Back to being clueless.", "Loot Detector"],
  9098: ["Command the spirits.", "Run!!! Don't look back, just run.", "Ghostking's Command"],
  9114: ["Float away!", "Too scary!", "Nightmare"],
  9116: ["Feel the power of the dark side!", "Tucked away for safe keeping!", "Laser Scimitar"],
  9118: ["Feel the power of the dark side!", "Tucked away for safe keeping!", "Laser Scimitar"],
  9120: ["Feel the power of the dark side!", "Tucked away for safe keeping!", "Laser Scimitar"],
  9122: ["Feel the power of the dark side!", "Tucked away for safe keeping!", "Laser Scimitar"],
  9132: ["This silly turkey has found a new home on your head.", "This takes hat hair to another level!", "Turkey Hat"],
  9134: ["Celebrate the coming of the harvest in style.", "Your feet are back on solid ground.", "Riding Bell"],
  9136: ["Gold leader standing by...", "Back to base!", "Rebel"],
  9138: ["I have you in my sights...", "Back to base!", "Imperial"],
  9172: ["Fuelled for lift off!", "Under maintenance!", "WinterBot!"],
  9174: ["Speedy Feet!", "Your walking on thin ice!", "Winterbot Shoes!"],
  9176: ["Freezing fists!", "Your hands slowly thaw!", "Armored WinterBot - Fists"],
  9182: ["Stay frosty!", "Thawed Out!", "Frosty Wings"],
  9184: ["Twit-TWOOO!", "Sleepy time!", "Riding Eagle Owl"],
  9190: ["Feel the heat, feel the chill!", "At the dry cleaners!", "Fire & Ice"],
  9192: ["AAARRRGH!", "Yeti must rest!", "Yeti"],
  9194: ["Frozen Hammer Time!", "Back in the tool shed!", "Hammer"],
  9208: ["A speedy kind of 'glacial' pace.", "Time to slow down!", "Polar Bear"],
  9210: ["Brrr, it's cold!", "Jumping to stay warm!", "Winter Radiance"],
  9236: ["Power of the ancients!", "Returned to the ancients.", "Ancient Smackdown!"],
  9252: ["Confetti rocket powered propulsion!", "Aww, darn it...", "Rocket"],
  9254: ["Firework explosion!", "Feeling underwhelmed...", "Euphoria!"],
  9272: ["Unleash the fire!", "Another village spared!", "Draconic Breath"],
  9304: ["Chi acitivated! Punch power increased!", "All out of Chi", "Brutal Hand Fans"],
  9316: ["Whoa Momma!", "Wimpy arms!", "Beefy Biceps!"],
  9320: ["Rise to Cloud Nine!", "Your feet are back on solid ground!", "Cloudyleap!"],
  9322: ["Rise to the golden sunset!", "Your feet are back on solid ground!", "Double Jump"],
  9326: ["Heartthob Hearts!", "Gone is the manly love!", "Heartthrob Helm!"],
  9340: ["Ready for tonights date!", "Forever alone!", "Roses"],
  9342: ["Bling Time!", "Boring old me!", "Bling"],
  9344: ["Rise on the wings of love!", "Bling!", "Datemaster"],
  9348: ["Medusa's Crown effect: On", "Medusa's Crown effect: Off", "Medusas's Gaze"],
  9352: ["It's like flying, but less.", "Gravity, it's the law.", "Pink Teeny Angel Wings"],
  9356: ["I'm attacking the darkness!", "My magic fades went out.", "Magic Stones"],
  9360: ["Tame the wild.", "Back on your own two feet.", "Armored Riding Troll"],
  9364: ["Let there be light!", "The candle died out.", "Dwarven Mining Helm"],
  9376: ["Heigh-ho, Heigh-ho, it's off to work I go!", "Heigh-ho, Heigh-ho, it's home from I go!", "Mining Mech"],
  9378: ["Like a jedi but cooler.", "Your fingers still tingle.", "Lightning Gauntlets"],
  9394: ["Rise on fire and shadow!", "Return from whence you came!", "Balrog Wings"],
  9396: ["Demonic blade.", "Unarmed.", "Balrog's Tail"],
  9408: ["The weight of the galaxy is on your shoulder!", "A weight is removed!", "Gravity Pull"],
  9410: ["Ultimate POWER!!!", "Noooooooo!", "Purple Lightning"],
  9420: ["I decided to go for a little run.", "I'm pretty tired... I think I'll go home now.", "Slithering Slippers"],
  9422: ["Rocking the Wings!", "I need a wing... man!", "Shamrock Wings"],
  9424: ["Oooooh I'm slowly falling!", "Aaargh, too fast!", "Giant Falling Shamrock"],
  9426: ["Rollin' around at the speed of....", "Whoooa Nelly!", "Dala Horsie"],
  9428: ["I'm in the money!", "I need a loan!", "Money Aura"],
  9442: ["Cheep Cheep!", "Back on your own two feet!", "Chick Tricycle"],
  9446: ["Flutter through the sky with a smile!", "Please don't run away!", "Egg Champion Cape"],
  9450: ["Flaming Buns!", "Melted!", "Super Hot, Hot Cross Buns"],
  9452: ["Bread for speed!", "Hungry again!", "Loafers"],
  9462: ["Hair Wax On!", "Hair Wax Off!", "Hair Punch"],
  9464: ["Come out swinging!", "Bad hair day.", "Hair Punch"],
  9606: ["Warhammer fire up!", "Time to cool down!", "Doomsday Warhammer"],
  9608: ["Quick! Run to the fridge for more dip!", "All outta dip!", "Chip and Dip"],
  9610: ["Fire up the burners!", "Cool the jets, eat some Guac.", "Spice Boost!"],
  9612: ["Hola Pointy Shoes go go go!", "My feet ache!", "Arriba Arriba!"],
  9648: ["Surfs Up, this wave is huge!", "Total Wipeout dude!", "Rip Tide!"],
  9650: ["Tractors are not speedy.", "You can walk faster than that thing!", "Putt Putt Putt"],
  9654: ["Pineapple Power Activate!", "Pineapple Power Deactivate!", "Pineapple Superhero!"],
  9656: ["Arise! You're royally jumping", "Back down to earth", "Pineapple Coronet!"],
  9698: ["This is Mega err Dude", "I Wily better stop now", "Arm Blaster"],
  9712: ["The power of the crystal propels you!", "Taken the shine right off.", "Crystal Power!"],
  9714: ["Signal Lost!", "Sending out a signal, is anyone there!", "My Pet Sputnik!"],
  9716: ["The power of the crystal flows through you!", "The crystal power flows out of you!", "Crystal Infused Sword!"],
  9730: ["Phoenix Descend!", "Rise Oh Phoenix and watch over me!", "Phoenix Scarf!"],
  9732: ["8 Arms up, up and away!", "All suckered out!", "Greg The Octopus!"],
  9734: ["Stars ready shine!!!", "Time to put the stars to bed!", "Starfish Leash"],
  9738: ["Let the fish fly!", "Over fished and outta here!", "Staff of the Deep!"],
  9742: ["Up, up and away", "Heading South for the winter and back to earth!", "Flamingo Wings!"],
  9758: ["Neptune Rising with the waves!", "The storm has passed!", "Neptune's Trident"],
  9760: ["Take flight and hold tight!", "Woah there nelly, back to earth!", "Pegasus Wings!"],
  10044: ["Behold the power of the Golem!", "Golems Gone!", "Golem's Gift!"],
  10046: ["Get your game on!", "Batteries outta juice!", "Growboy"],
  10048: ["Sneak attack active!", "Caaaaaarnivorous reeeeeptileeeee!", "TSED!"],
  10050: ["Armed to the back Llama Teeth!", "No Longer REALLY dangerous!", "Really Dangerous Pet Llama"],
  10052: ["May the flame guide you oh fiery arrow", "That's enough for now", "Eldritch Crossbow"],
  10054: ["Let's jump to the stars!", "All stargazed out!", "Zodiac Wings!"],
  10064: ["Ban'armed to the back teeth!", "Stop monkey'ing around now!", "Capuchin Leash!"],
  10066: ["Go Go Gorilla Go Go!", "Let's chill and grab a banana smoothie!", "Riding Gorilla!"],
  10128: ["Tea for 2 and 2 for tea!", "Down to the tea leaves!", "Punch Damage & Punch Range"],
  10130: ["May the light of the sun empower you", "Burned-out!", "Punch Damage & Punch Range"],
  10132: ["Yin Yang and you don't stop a rockin'", "That's plenty of yin'ing and yang'ing for now", "Speedy"],
  10148: ["Leaf'ing you behind!", "This tree has no leaves!", "Double Jump!"],
  10158: ["Let there be balance.", "I feel dizzy.", "Mooncake Magnificence"],
  10166: ["Pump up the Pumpkin Power!", "Lights out, going mouldy!", "Haunted Jack O' Lantern"],
  10168: ["Rising like the stock market!", "Crashing like the stock market!", "Bling Wings"],
  10170: ["Splashing towards the stars!", "There\u2019s a hole in the tank!", "Aqua Wings!"],
  10172: ["Neon the way to the moon!", "Lights out!", "Neon Wings!"],
  10178: ["A mix of herbs and spices that's out of this world!", "All winged out!", "Fried Wings"],
  10180: ["Get your plume on!", "Plumed out now!", "Party Plume Wings!"],
  10182: ["A symphonic high!", "All the low notes!", "Musical Wings!"],
  10184: ["The sun has well and truly set!", "Dark Sun guide me skyward!", "Dark Sunset Cape"],
  10186: ["Skulls ignite and send me skyward!", "What skullduggery is this!", "Darkest Skull Parasol"],
  10188: ["Sprouts, sprouts and away!", "No more gas!", "Ghoulish Wings!"],
  10206: ["Let there be light!", "The candle died out", "Demogorgon Mask"],
  10210: ["Onwards to the sun and... and moon!", "All outta balance!!", "Cloak of Equilibrium"],
  10216: ["Me going to scare you!", "Back to being less scary!", "Frankenstein's Monster Mask"],
  10232: ["Full Moon Rising!", "Morning is broken!", "Reanimated Howly Hat"],
  10236: ["Hooves of flaming fury!", "Cool down Nelly!", "Zombie Horse"],
  10246: ["The essence of the sun, moon and stars; I command you!", "The new moon has risen!", "Celestial Dragon Charm"],
  10248: ["Going coast to coast!", "Oh no, you've got a flat tire!", "Riding RV"],
  10250: ["Batter up, home run!", "Strike 3, you're out!", "Ultra Sportsball Bat"],
  10252: ["MVP PAYDAY...", "Aw, no more bonus gems.", "Extra Gems..."],
  10260: ["Foooooood Fight!!", "Time to clean up!", "All You Can Eat Bib!"],
  10278: ["For freedom and liberty!", "Until next time...", "Torch of Enlightenment"],
  10288: ["Extinguish those flames!", "Stopped, for now!", "JackBowe's Koala"],
  10330: ["May you have the blackest of Fridays!", "Weekend is over!", "Shadow Crown"],
  10332: ["Oh lots of fancy numbers!", "Too much weird maths!", "Matrix Aura"],
  10334: ["Black Demonic Blade!", "Unarmed!", "Black Balrog's Tail"],
  10336: ["Your eyes are quite warm and really dark!", "Everything looks so much cooler!", "Black Burning Eyes"],
  10338: ["Flutter through the sky with a smile... only darker!", "Please don't run away!", "Black Egg Champion Cape"],
  10388: ["Dangerous Fish Activate!", "As dangerous as a Goldfish!", "Swordfish Sword!"],
  10390: ["Show off mode active!", "Splash Down!", "Jet Ski Chariot!"],
  10392: ["Water Pistols at dawn!", "Out of H2O no!", "Water Gun Hat!"],
  10402: ["Deck the halls!", "Dropped all the needles!", "Christmas Tree Sword!"],
  10404: ["Ready to sled!", "Snow more sledding for you!", "Sledding Penguin!"],
  10406: ["Snow storm!", "Too warm for snow!", "Staff of Deepest Winter"],
  10412: ["Behold the true Diamond form!", "Back to normal...", "Diamond Dust"],
  10424: ["A rift in time, here I come!", "Gravity pulling you down again?", "Rift Cape!"],
  10426: ["Mystic tails propel me!", "A fox no more!", "Mystic Snow Fox!"],
  10438: ["Move with the speed and grace of a Snow Leopard!", "Move as slowly as a lazy Growtopian!", "Snow Leopard Shawl"],
  10442: ["Get ready to get festive!", "The party is over!", "Winter Light Launcher!"],
  10492: ["Rollin' Rollin' Rollin'!", "Back to boring walking!", "Radical Rollers"],
  10494: ["Beats up the max!", "Outta batteries", "Walktopian"],
  10496: ["Cosmos, I command thee!", "Cosmic Crash!", "Crown of the Cosmos"],
  10498: ["Candy Canes for all!", "That's enough candy for now!", "Candy Cane Scythe"],
  10500: ["Snow is falling but you\u2019re jumping!", "It\u2019s snow joke!", "Snow Aura!"],
  10502: ["Light up the night!", "Outta Power!", "Neon Tree Aura!"],
  10504: ["Tractors are not speedy.", "You can walk faster than that thing!", "Putt Putt Putt"],
  10506: ["The Goose is on the loose!", "Honked out now", "Spruce Goose"],
  10526: ["You're too busy rocking to punch anybody!", "The music has stopped.", "Electric Guitar"],
  10534: ["Fire up the retro rockets!", "Back to the present day!", "Confetti Jump Pack"],
  10576: ["The flames and your soul combine!", "Human, all too human!", "Draconic Soul Aura"],
  10578: ["Fire burns within you!", "Extinguished!", "Mystic Battle Lance"],
  10586: ["Power of the Ox!", "Xo no!", "Oxen Battle Helm"],
  10594: ["Be more Ox!", "A little less Ox!", "Golden Ox Pendant"],
  10600: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Horse"],
  10602: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Goat"],
  10604: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Monkey"],
  10606: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Rooster"],
  10608: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Dog"],
  10610: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Pig"],
  10612: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Rat"],
  10614: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Ox"],
  10618: ["Up anchors, set the course for adventure!", "Run aground again!", "Pirate Ship!"],
  10626: ["Scope up: It's time go long!", "Scope down: Time to get close!", "Snipeshot"],
  10632: ["Float through the air with the greatest of ease!", "Back down to earth!", "Silk Scarf"],
  10634: ["Float through the air with the greatest of ease!", "Back down to earth!", "Silk Scarf"],
  10644: ["The power of heart propels you.", "Take the shine right off.", "Golden Heart Aura"],
  10652: ["Powered up with love!", "Just normal love now!", "Love Charged"],
  10666: ["Inflate and I won't be late!", "Going dowwwwwwwn!", "Grow Air Balloon"],
  10670: ["Raining Rainbows", "Somewhere over the...", "Bow of the Rainbow"],
  10674: ["Seasons... I choose you!", "Season finale!", "Crown of Seasons"],
  10676: ["Rock the Shamrocks!", "All rocked out!", "Shamrock Shuriken"],
  10678: ["Rootin' and a tootin!", "Root, I'm outta here!!", "Hooves of Cernunnos!"],
  10680: ["Spear me a pun for once please!", "Jav you had enough?", "Finias' Red Javelin"],
  10684: ["Kinda really want to just buzz around a bulb right now!", "Grounded!", "Mothman Wings"],
  10686: ['Here come the "shady agents" in black!', 'There go the "shady agents" in black!', "Shady Agent Shades!"],
  10688: ["Wait, does cardboard float!", "Eugh, papier mache!", "Cardboard Nessie"],
  10694: ["Finally full... of suns!", "Sun for my tum tum!", "Mini Minokawa"],
  10714: ["Wind back the Clock!", "Keep on ticking!", "Steampunk Arm"],
  10718: ["Commencing countdown, engines on!.", "No longer floating in a most peculiar way!", "Grow X Rocket Wings"],
  10720: ["Beep Beep, I'm in my Jeep...ney", "Off the Buses!", "Easter Jeepney!"],
  10722: ["Curiouser and Curiouser!", "Solved the case!", "Bunny Ear Magnifying Glass!"],
  10724: ["Scope up: Lil Growpeep found their sheep!", "Scope down: Lil Growpeep lost their sheep!", "Snipeshot"],
  10726: ["Spring is in the air and in bloom!", "The season turned, turned, turned!", "Bloom Aura"],
  10728: ["Butter be fast!", "Spread out!", "Home Made Butter Lamb"],
  10748: ["Extend your reach!", "Your wing was clipped!", "One Winged Angel"],
  10754: ["Get a hand up with this helpful little friend!", "Back down to earth", "Helping Hand"],
  10774: ["Heres to a speedy recovery!", "No medical enhancements here!", "Field Medics Mecha Med Scarf!"],
  10780: ["Demonic blade.", "Unarmed.", "Giving Growaxe"],
  10800: ["Get ready to get spiky!", "Much less chance of a splinter now!", "Cactus Cannon"],
  10802: ["3 Hats, free hats, yay... hats!!", "That's enough hats!", "Sombrero Assault"],
  10804: ["Way to goat man!", "De-goated!", "Waay Chivo Mask"],
  10806: ["Ready to erupt!", "Pumice", "Volcanic Cape"],
  10810: ["I'm alive with static!", "Electric shock!", "Light Source + Build Range"],
  10878: ["Ready to glide and be radical!", "Less radical by half!", "Radical Rider"],
  10886: ["You are now a pineapple ninja!", "Back to the shadows of the pineapple!", "Pineapple Chakram"],
  10888: ["Make them know the joys of Pineapple on Pizza!", "This concludes the argument!", "Giant Pineapple Pizza Paddle!"],
  10890: ["Rocket powered cleaning!", "Too mean, too clean!", "Rocket Powered Pineapple Vacuum"],
  10892: ["Majestically floating like a pineapple!", "Outta Juice!", "Pineapple Aura"],
  10894: ["Get Juicy!", "Really not juicy any more!", "Pineapple Shoulder Cannon!"],
  10914: ["Your essence has been purified!", "Fallen from grace!", "Pure Being"],
  10922: ["Pointy flying horse stick activate!", "Nag nag nag!", "Pegasus Lance!"],
  10952: ["Set to stun!", "Set to none!", "Space Badger"],
  10954: ["Set to stun!", "Set to none!", "Space Mouse"],
  10956: ["Set to stun!", "Set to none!", "Space Dog"],
  10958: ["Set to stun!", "Set to none!", "Space Pig"],
  10960: ["Set to stun!", "Set to none!", "Space Rabbit"],
  10990: ["Ready for the mission!", "Mission complete!", "Alien Recon Wagon"],
  10994: ["Scratch! Attack!", "Tired out!", "Unknown Space Pet"],
  10996: ["Space Rover go go go!", "Space Rover no no no!", "Space Rover"],
  10998: ["Nothing to see here!", "Nothing to see there!", "Suspicious Weather Balloon"],
  11e3: ["Reporting Live!", "Ran out of tape!", "Channel G News Van"],
  11006: ["My soul is awakened!", "I need soul food now!", "Soul Scythe"],
  11008: ["Run with the phoenix!", "No more flame in your set!", "Phoenix Armor"],
  11012: ["Command the 7 seas!", "Your feet are back on dry land!", "Neptune's Chariot"],
  11016: ["Have dark dark dark faith!", "Unknown.", "Dark Assassin's Cape"],
  11028: ["With the wind beneath your winged shoes", "Slow down!", "Pegasus Shoes"],
  11030: ["Feather Reach!", "Plucked!", "Pegasus Crown"],
  11046: ["Hydro power!", "Time to dry off!", "Hydro Cannon"],
  11048: ["Glide through the air with the greatest of ease!", "Back down to earth!", "Summer Glider"],
  11050: ["Rising with the light of the aura.", "The light has faded.", "Ultraviolet Aura"],
  11052: ["Ice cream! Ice cream! Come get your ice cream.", "The Ice Cream man is gone.", "Super Duper Ice Cream Scooper"],
  11078: ["Cute Out!!", "Cute In!", "Punch Range"],
  11080: ["Cute Out!!", "Cute In!", "Punch Range"],
  11082: ["Cute Out!!", "Cute In!", "Punch Range"],
  11084: ["Dragon Flame!!", "Drag-gone!", "Beowulf's Blade"],
  11090: ["Emergency! Emergency!", "Med-evac complete!", "Mecha Med Shoes"],
  11094: ["Stretch Growstrong!", "Snapped!", "Extended Punch and Build Range..."],
  11116: ["Spikes and Sparkles!", "No longer shiny!", "Crystal Crown"],
  11118: ["Slashing at the speed of sound!", "I shealth my blade!", "Sonic Buster Katana"],
  11120: ["Ancient and justified!", "Jaded!", "Primordial Jade Lance"],
  11132: ["Noodles! Noodles everywhere!", "Full to bursting!!", "Noodle Bowl Hat!"],
  11134: ["Jump into souls!", "Jump out of souls!", "Samille's Soul Abductor"],
  11140: ["Fists of fury - Activate!!", "No more punchy punchy!", "Legendary Destroyer"],
  11142: ["Dominate the night!", "Your watch is over!", "Legendary Owl"],
  11158: ["The Zodiac flows through you!", "Zodi-nooo!", "Zodiac Ring"],
  11162: ["Pow! Pow! Pow!", "No! No! No!!", "Finger Gun"],
  11164: ["Taste my Rainbows!", "Wait, where's the pot of gold?", "Rainbow Shoes"],
  11168: ["Run with the breeze!", "Cloud Burst!", "Riding Cloud"],
  11232: ["Endless cycle!", "Seemingly not that endless!!", "Ouroboros Charm"],
  11238: ["Rising not falling!", "Falling not rising!", "Fall Wings"],
  11240: ["Powered up with love!", "Just normal love now!", "Seed Gatling Gun"],
  11242: ["Now you see me!", "Now you don't!", "Harvest Hood-ini"],
  11244: ["Blooming Awesome!", "Wilted!", "Crystal of Hoa!"],
  11248: ["Time to get toasty!", "Too yummy, all gone!", "Staff of S'mores"],
  11250: ["Spin Attack Activate!", "Oddjob no more!", "Harvest Jade Hat"],
  11284: ["Folded to a sharp point!", "Unfolded!", "Paper Wasp Pet"],
  11288: ["Wyvern? Why not!", "I miss those wings!", "Wyvern Wings"],
  11290: ["I have the POWER!!", "I had the Power!", "Robot Lord Cape"],
  11292: ["Touch the sky!", "Hit the ground!", "Double Jump + Slowfall"],
  11294: ["Shine on you crazy diamond!", "No more dazzle!", "Lucid Wings!"],
  11298: ["Pink and black never look back!", "No longer a ninja!", "Sakura\u2019s Revenge"],
  11300: ["Party Time!", "Excellent!", "Neon Party Cape"],
  11302: ["The sigils grant you power!", "Sacrilege!", "Sacred Scarf"],
  11306: ["Ahoy! A cruisin' we shall go!", "Land lubbers!", "Clam Cruiser"],
  11308: ["Ahoy! A cruisin' we shall go!", "Land lubbers!", "Royal Clam Cruiser"],
  11310: ["Tame the wild.", "Back on your own two feet.", "Trick or Treat Troll"],
  11312: ["Got you in my sights!", "I'm all tied up!", "Spider Sniper"],
  11314: ["Fire burn and cauldron bubble!", "The charm is firm and good!", "Cauldron Cannon"],
  11316: ["Fatal terror!", "Free to breathe again!", "Skull of Burning Horrors"],
  11318: ["Let your spirits soar!", "You feel like yourself again!", "Possessing Scarf"],
  11320: ["Way to goat man!", "De-goated!", "Waay Chivo Skull"],
  11324: ["Unleash the Pharaoh's might!", "Back to a common Growtopian!", "Pharaoh's Pendant"],
  11326: ["Come sail away to the after party!", "Wet Feet!", "Ferryman of the Underworld"],
  11350: ["Red, white and blue!", "Now I feel blue", "Eagle Wings"],
  11352: ["Feel the force!", "Meh!", "Star Aura"],
  11354: ["On with the parade!", "Clean up time!", "Turkey Float!"],
  11356: ["Cars and stripes!", "Outta gass!!", "Ameri-car"],
  11358: ["Slapshot!", "Back to the bench!", "Super Slapshot Stick"],
  11378: ["Black Leaf'ing you behind!", "This tree has no black leaves!", "Double Jump!"],
  11380: ["Raining Black Rainbows", "Somewhere over the...", "Black Bow of the Rainbow"],
  11382: ["Rollin' Rollin' Rollin'", "Back to boring walking!", "Black Radical Rollers"],
  11384: ["Wow! That's a lot of numbers", "No numbers, no nothing", "Matrix Visor"],
  11386: ["Cubes ahoy!", "Byeeeeee cubes!", "Shadow Cubes Aura"],
  11438: ["Get with the Glitch!", "De-bugged", "Digital Bow"],
  11440: ["The mystic power compels you!", "The mystic power dissipates!", "Mystic Bow"],
  11442: ["The mystic power compels you!", "The mystic power dissipates!", "Mystic Bow"],
  11454: ["Frozen Cheeks!", "Ahh warm again!", "Freezing Skull Mask"],
  11456: ["Running with the dogs today!", "We were the wild ones!", "Diamond Dog Sledge"],
  11458: ["Naughty or Nice?!", "List complete!", "Santa's Super Sack"],
  11460: ["Slushy!", "Hard as Ice!", "Snow Cone Pet"],
  11462: ["What graceful wings you have!", "Where did my wings go?", "Wings of Deepest Winter"],
  11464: ["Nothing will stand in my way!", "The scythe returns to its velvet case.", "Ice Dragon Scythe"],
  11466: ["Antler seen nothing yet!", "De-horned!", "Aura Antlers"],
  11468: ["Sugar crash!", "Sweet speed!", "Candy Cruiser"],
  11478: ["A rift in time, here I come!", "Gravity pulling you down again?", "Rift Wings!"],
  11480: ["A jump to the North!", "Going South?", "Northern Lights Aura"],
  11482: ["Burn my mallow friends!", "No more fire!", "Cloak of S'mores"],
  11504: ["To festivity and beyond!", "Back from beyond!", "Double Jump!"],
  11506: ["Flames rise!", "Flames fall!", "Mask of The Dragon"],
  11508: ["Royal flames rise!", "Royal flames fall!", "Royal Mask of The Dragon"],
  11532: ["Everyone wants a piece of me!", "Social Misfit!", "Radical Stage"],
  11534: ["Annoying annoying annoying!", "Batteries dead!", "Punch Range"],
  11536: ["Grab the mic!", "You dropped the beat!", "Punch Damage"],
  11542: ["Let the games begin!", "Out of ink!", "Punch Range"],
  11544: ["Let's party to the skies!", "6am comes into land.", "Double Jump"],
  11546: ["In the mood for mayham!", "In a mood now!", "Mood Mask"],
  11548: ["Guardians assemble.", "Going it alone.", "Guardian Armor"],
  11552: ["Guardians assemble.", "Going it alone.", "Royal Guardian Armor"],
  11554: ["Hammer time!", "Dropped the hammer!", "Bodvar!"],
  11556: ["Hammer time!", "Dropped the hammer!", "Val!"],
  11558: ["Target Selected!", "Lost Target!", "Sam Fisher!"],
  11560: ["Jump to adventure!", "Laying Low.", "Ezio!"],
  11562: ["Pulsing Power!", "Taking a Break", "Blood Dragon Pet"],
  11588: ["Take to the skies!", "Down to earth!", "Wings of Daidalos"],
  11594: ["Charge!!!", "Flushed Away!", "Riding Rabbid!"],
  11620: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Tiger"],
  11622: ["Flame on!", "Flame off!", "Draconic Soul Cannon"],
  11624: ["Roaring Strength!", "Losing Strength!", "Tiger Pauldrons"],
  11626: ["You've got the power!", "You've lost the power!", "Mythic Tiger Crown"],
  11628: ["Lights Out!", "Brighter than the Moon!", "Fireworks Feet"],
  11630: ["Rising against the elite!", "Falling to the ground!", "Monkey Warrior's Staff"],
  11660: ["Breaking Free!!", "Broke Down!", "Shattered Wings!"],
  11662: ["Breaking Free!!", "Broke Down!", "Royal Shattered Wings!"],
  11664: ["Break some hearts!", "You broke the wings!", "Heartbreak Wings!"],
  11666: ["Break some hearts!", "You broke the wings!", "Golden Heartbreak Wings!"],
  11668: ["Love is in the air!", "Love's not in the air!", "Heart Balloons"],
  11670: ["Through the tunnel of love!", "The swan needs to rest!", "Swan Boat!"],
  11672: ["Let the light shine!", "Sun's down!", "Stained Glass Crown"],
  11674: ["Ya like Jazz?", "I'll take that as a no", "Fancy Flute!"],
  11700: ["Rotten to the core!", "What a world, what a world!", "Speedy + High Jump"],
  11704: ["Roll in like a wrecking ball!", "Wolf needs a break!", "Alpha Wolf"],
  11706: ["Roll in like a wrecking ball!", "Wolf needs a break!", "Royal Alpha Wolf"],
  11708: ["You're a star!!", "Out of the spotlight!", "Superstar Sneakers"],
  11710: ["Uptown top ranking!", "Downtown!", "Mr. Grownopoly's Suitcase"],
  11714: ["May the roads rise with you!", "Shamrock-less", "Shamrock Shields"],
  11716: ["Mallet Time!", "Stop Mallet Time!", "Mallet of Sucelles"],
  11718: ["A merrily played tune!", "Stop harping on!", "Harp of Aibell"],
  11720: ["Eye Eye!", "Eyes down!", "Eye of Balor"],
  11722: ["Ride the rainbow!", "Multicolored fruit-flavored candy!", "Rainbow Cloud Rider"],
  11724: ["Spirits released!", "Spirits locked away!", "Cauldron of the Dagda"],
  11750: ["Shiming, Shimmering, Splendid!", "Sun's up!", "Crescent Charm"],
  11752: ["Shiming, Shimmering, Splendid!", "Sun's up!", "Royal Crescent Charm"],
  11760: ["Let it Grow! Let it Grow! Let it Grow!", "Withered Away!", "Growing Guardian Armor"],
  11762: ["Let it Grow! Let it Grow! Let it Grow!", "Withered Away!", "Growing Guardian Gauntlets"],
  11764: ["Lighting up your world!", "Light's out!", "Edison, The Lightbulb"],
  11766: ["Rise to the top!", "Fell to the ground!", "Other Winged Angel"],
  11768: ["Just keep swimming!", "Fish out of water!", "Fish Tank Head"],
  11770: ["Lending a helping hand!", "You're armless!", "Mechanical Assistance"],
  11784: ["Up, up and away!", "Dow, down and here!", "Hip Hops"],
  11786: ["Egg-cellent!", "Cracked into pieces!", "Soft-boiled Scepter"],
  11788: ["Hatched to perfection!", "Had a big fall!", "Easter Creature"],
  11790: ["Soaring, Flying!", "Diving, Falling!", "Mechanical Dove Wings!"],
  11792: ["Spinning Around", "Stopped Spinning!", "Easter Kite Aura!"],
  11814: ["Pick a card, any card!", "Poof!", "Rabbit Top Hat"],
  11818: ["Season d'etre!", "Enlightened!", "Equinox Scarf!"],
  11820: ["Blooming!", "Whithered!", "Crown of Spring"],
  11822: ["Leaf Majesty!", "Leaft Alone!", "Crown of Summer"],
  11824: ["Harvest Royalty!", "Harvested Royalty!", "Crown of Autumn"],
  11826: ["Tis the season!", "Tis ain't the season!", "Crown of Winter"],
  11828: ["Trippin' Around!", "Skippin' Around!", "Boots of Spring"],
  11830: ["Beat the heat!", "Bare feet!", "Boots of Spring"],
  11832: ["Run over!", "Fell over!", "Boots of Autumn"],
  11834: ["Its freezing shoes!", "You've got cold feet!", "Boots of Winter"],
  11870: ["Flame on!", "Flame off!", "Volcanic Wings"],
  11872: ["It takes two to taco!", "I dont want to taco bout it!", "Comida Crusher"],
  11874: ["Shining bright like a diamond!", "Now a diamond in the rough!", "Pet Alebrije"],
  11876: ["A taste of poison paradise!", "Ssssslipped away!", "Serpent Shoulders"],
  11878: ["Beauty is in the hair of the beholder!", "Withered to pieces!", "Artist's Hair"],
  11882: ["Target Acquired!", "Entourage Offline!", "Neurovision"],
  11884: ["Target Acquired!", "Entourage Offline!", "Royal Neurovision"],
  11904: ["Ready to glide and be radical!", "Less radical by half!", "Golden Radical Rider"],
  11906: ["Striking fear into your enemies!", "Hiding in the shadows!", "Nocturnal Crown"],
  11908: ["Striking fear into your enemies!", "Hiding in the shadows!", "Royal Nocturnal Crown"],
  11988: ["Pop to the top!", "Popped to the floor!", "Pineapple Parasol"],
  11990: ["Punching Partner!", "Now a lone wolf!", "Baby Guzzler"],
  11992: ["Juiced up!", "Out of Juice!", "Pineapple Wings"],
  11994: ["Robbing the full!", "Dropping the bow!", "Pineapple of Locksley"],
  12e3: ["Say hello to my pineapple friend!", "Lost a friend!", "Pineapple Warrior Charm"],
  12014: ["Set phasers to stun!", "Set phasers to none!", "Dal's Phasers"],
  12016: ["Slicing!", "Dicing!", "Gwyn's Heirloom"],
  12018: ["Growing Up!", "Growing Down!", "Rok's Fists"],
  12020: ["Jankom power up!", "Jankom power Down!", "Jankom Pog's Multi-Mitt!"],
  12022: ["Blades of Fury!", "Blunt!", "Mek'leth"],
  12024: ["Mine's a Laser!", "Lazeee!", "Mine Lazer Drill!"],
  12042: ["Run run run!", "Hit the breaks!", "The Runaway"],
  12050: ["Loading...", "Un-Loaded!", "Class D Loader"],
  12052: ["Tentacles of Doom!", "Good once more!", "Drednok's Chestplate"],
  12102: ["In control!", "Outta control!", "Zero's Arms"],
  12172: ["Come here!", "Fatality!", "Ethereal Chains!"],
  12174: ["Fly away!", "Knocked down!", "Pearl Butterfly Wings"],
  12176: ["Sweet Victory!", "Splat!", "Poppin' Popsicle Pickaxe"],
  12178: ["Skating Buddy!", "Crashed!", "Parrot Dude!"],
  12180: ["This ball is on fire!", "Out of fuel!", "Great Ball of Fire!"],
  12182: ["A crowning glory!", "Ex communicated", "Pearl Tiki Crown"],
  12184: ["I've got the pearl power!", "Broken Pearl.", "Pearl Bracelet"],
  12186: ["Feets of flame!", "Slow down!", "Phoenix Feet"],
  12188: ["Ocean Rising!", "Ocean Falling!", "Neptune's Crown"],
  12190: ["Ultraviolet Power!", "Power Down!!", "Ultraviolet Charm"],
  12224: ["Flames of Fury!", "Flame off!", "Fire Chakram"],
  12228: ["A pirate's life for me!", "Shiver me timbers!", "Ghost Pirate Head"],
  12230: ["A pirate's life for me!", "Shiver me timbers!", "Ghost Pirate Scimitar"],
  12232: ["Pew Pew Pew!", "The pet swam away!", "Neon Manta Ray"],
  12234: ["For Atlantis!", "Washed Away!", "Atlantean Wings"],
  12236: ["Speedy Squid!", "Out of Ink!", "Robe of Tentacles"],
  12238: ["Cruisin' for a bruisin'!", "Left in the sand!", "Cruisin' Crab"],
  12240: ["Making waves!", "Washed away!", "Oceanaura"],
  12242: ["Unleash the power!", "Sheathe the power!", "bllade's Celestius!"],
  12246: ["Tornado I command thee!", "Calm again!", "Staff of Gale"],
  12248: ["Tornado I command thee!", "Calm again!", "Royal Staff of Gale"],
  12268: ["To the beach!", "Back home!", "Vacation Van"],
  12284: ["Raise up his sword!", "Put down his sword!", "Pet Royal Guard"],
  12286: ["It's Hammer Time!", "Music hit it too hard!", "Pet Pink Crocodile"],
  12288: ["Spirt Unleashed!", "Spirit Away!", "Pet Punching Ghost"],
  12292: ["Flaming eyes!", "Colder eyes!", "Anubis Pharaoh Mask"],
  12294: ["Flaming eyes!", "Colder eyes!", "Pharaoh Mask"],
  12296: ["Let down thy golden extensions!", "Got a new haircut!", "Braided Golden Hair"],
  12298: ["Fast Typer!", "AFK!", "Typewriter Hat"],
  12300: ["Have a blast!", "Blasting off again!", "Arm Blades"],
  12302: ["Shocking the World!", "Shocked!", "Lightning Horns"],
  12304: ["Power of Wisdom!", "Powered down!", "Owls of Athena"],
  12306: ["DIY at its finest!", "Wings are down!", "DIY Wings"],
  12308: ["I see lit people!", "I see cool people!", "Eldritch Eyes"],
  12342: ["Bringing the thunder!", "Out of charge.", "Mageblade!"],
  12344: ["Got to go fast!", "Back in a flash!", "Lightning Boots!"],
  12346: ["Got to go fast!", "Back in a flash!", "Royal Lightning Boots"],
  12350: ["Weather Wizard!", "Drifted Away!", "Personal Storm Cloud"],
  12354: ["For Glory!", "Forsaken!", "Garuda Wings"],
  12356: ["For Glory!", "Forsaken!", "Garuda Battle Axe!"],
  12368: ["Making metal music!", "I don't like this!", "Strange Eddie Axe!"],
  12372: ["The power of breadcrumbs!", "Crumbled away!", "Noodle's Loaf Hat"],
  12374: ["Spirit Punch!", "Spirit Calm!", "Mighty Legend Gauntlets"],
  12376: ["In full bloom!", "Now you're doomed!", "Harvest Blossom Wings"],
  12378: ["Over the Moon!", "Back to Earth!", "Kimono of Chang'e"],
  12380: ["Double Power!", "Back to One!", "Astral Aura - Rabbit!"],
  12382: ["Your Majesty!", "Peasant Life!", "Toad King Pet"],
  12384: ["Lights on!", "Lights out!", "Mystical Lantern"],
  12386: ["To the skies!", "To the ground!", "Mooncake Paper Lanterns"],
  12388: ["Double Power!", "Back to One!", "Astral Aura - Dragon!"],
  12390: ["Double Power!", "Back to One!", "Astral Aura - Lion!"],
  12392: ["Pouch Power!", "Out of pouch!", "Oldsock's Old Mate Ricky"],
  12402: ["No Waay!", "Went Awaay!", "Waay Chivo Cannon!"],
  12406: ["Raise the dead!", "Put them to sleep!", "Ghastly Wings!"],
  12410: ["Dead on the outside!", "Dead on the inside!", "Hands of the Mummy"],
  12412: ["Abra Kadabra!", "Houdini!", "Wizard's Wand"],
  12414: ["Break some hearts!", "You broke the wings!", "Cursed Heartbreak Wings!"],
  12416: ["Annoying annoying annoying!", "Batteries dead!", "Growmlin"],
  12418: ["Straight from the Shadow Realm!", "Back to the Shadow Realm!", "Shawl of Shadows"],
  12420: ["Powered up with skull!", "Just dead on the inside now!", "Skull Surged Veins"],
  12432: ["Got the magic in me!", "Houdini!", "Master Magic"],
  12434: ["Got the magic in me!", "Houdini!", "Royal Master Magic"],
  12576: ["For Glory!", "Forsaken!", "Garuda Mask!"],
  12582: ["For Glory!", "Forsaken!", "Garuda Boots"],
  12628: ["Charge!", "Recharge!", "Shattered Spear"],
  12630: ["It's Kanji Time!", "It's Not Kanji Time!", "Kanji Scarf"],
  12632: ["This crown is on fire!", "Not lit anymore!", "Starfire Crown"],
  12634: ["Raising the levels!", "Dropped the bass!", "EQ Aura!"],
  12636: ["I am speed!", "I am slow!", "Super Speeder!"],
  12638: ["To electricity and beyond!!", "Out of Charge!", "Lightning Wings!"],
  12640: ["Break Free!!", "Broke Down!", "Minokawa Wings!"],
  12642: ["Game on!", "Switched Off!", "Growtronic Halo!"],
  12644: ["Game on!", "Switched Off!", "Royal Growtronic Halo!"],
  12646: ["Jump to adventure!", "Laying low.", "Altair!"],
  12648: ["Jump to adventure!", "Laying low.", "Eivor!"],
  12650: ["Jump to adventure!", "Laying low.", "Bayek!"],
  12656: ["Thriller Time!", "Resting Time!!", "Pontianak Pet"],
  12658: ["It's morbid time!", "It's resting time!", "Fist of Vengeance"],
  12834: ["Elemental Power!", "Powered Down!", "Cape of Dunes"],
  12836: ["Elemental Power!", "Powered Down!", "Royal Cape of Dunes"],
  12842: ["Fly just like a bird!", "Into thin air!", "Sgt. Stuffins' Wings"],
  12846: ["Shooting Stars!", "It'll be back!", "Star Spangled Shield"],
  12848: ["Rising!", "Falling!", "Stars and Stripes Cape"],
  12850: ["Bon Appetite!", "Bon Voyage!", "Growtronic Food Replicator"],
  12856: ["Back in time!", "Applesauce!", "Noir American Eagle Wings"],
  12858: ["Ultraviolet Power!", "Power Down!!", "Black Ultraviolet Charm"],
  12860: ["Let the games begin!", "Out of Ink!", "Black Neon Party Yo-Yo"],
  12862: ["Out of the Shadows!", "Back in the Shadows!", "Scepter of Shadows"],
  12864: ["Noir Time!", "Applesauce!", "Matrix Trenchcoat"],
  12866: ["Who let the dawgs out!", "Who who who who who?", "Street Dog"],
  12868: ["Hop to the top!", "Toppled down!", "Street Rabbit"],
  12870: ["Wrapped and loaded!", "Wrapped it up!", "Candy Cane Bow"],
  12872: ["Panda Power!", "Nobody likes you!", "Red Panda Spirit"],
  12874: ["Panda Power!", "Nobody likes you!", "Royal Red Panda Spirit"],
  12876: ["Seal of Approval!", "Denied!", "Royal Winter Seal Pet"],
  12878: ["Surf's up dude!", "Cooling down dude!", "Snowboard!"],
  12880: ["Freeze it!", "Cool it!", "Freezing Fists"],
  12882: ["Who lets the bear out?", "Can't bear it!", "Ursal Hood!"],
  12884: ["Shine bright!", "Not Shining!", "Candle Crown"],
  12886: ["Ice ice stabby!", "Back to the cooler!", "Icicle Lance"],
  12888: ["Freeze!", "Melted away!!", "Boots of Deepest Winter"],
  12890: ["Light it up!", "Cooled down!", "Riding Gavle Goat"],
  12958: ["Infinite Power!", "Finite Power!", "Infinity Crown"],
  12990: ["Feel the city breakin' and everybody shakin'!", "No longer a ninja!", "Disco Fever"],
  12992: ["Four speed on the floor!", "Waiting on the door!", "Greased Lightning Guitar"],
  12994: ["Disco Wonderland!", "Disco Horrorland!", "Rave Cap"],
  12996: ["Shine bright like aluminum!", "Shine's out!", "Aluminiwings!"],
  13002: ["Taste the rainbow!", "Mayday mayday!", "Sprinkle Jetpack!"],
  13022: ["Chained to power!", "Broken Chains!", "Scarf of Chains"],
  13024: ["Chained to power!", "Broken Chains!", "Royal Scarf of Chains"],
  13050: ["You've got the power!", "You've lost the power!", "Mythic Vermillion Crown"],
  13058: ["Fight fire with fire!", "Scared away!", "Riding Nian"],
  13060: ["Sound the alarm!", "Put on mute.", "Lunar Drum"],
  13062: ["Sound the alarm!", "Put on mute.", "Firework Wings"],
  13064: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Rabbit"],
  13068: ["Flames of fury!", "Hosed away!", "Draconic Crown"],
  13076: ["Focused Minds!", "Distractions!", "Wujing's Beads"],
  13104: ["Take to the skies!", "Fell to the ground!", "Boosted Boots"],
  13106: ["Changing Shades!", "Well that's shady!", "Wings of Glory!"],
  13108: ["Changing Shades!", "Well that's shady!", "Royal Wings of Glory!"],
  13112: ["Light it up!", "Light it down!", "Dynamite Sparks"],
  13114: ["Let the light shine!", "Sun's down!", "Stained Glass Scepter"],
  13116: ["No power, no love!", "That's the power of love!", "Crimson Thief Mask"],
  13118: ["Free Hugs!", "So lonely!", "Bear That Cares"],
  13120: ["Run like the wind!", "Stop like the sign!", "Centaur Legs"],
  13136: ["Let the light shine!", "Sun's down!", "Golden Stained Glass Scepter"],
  13140: ["To the skies!", "To the ground!", "Cotton Candy Cape"],
  13162: ["I am slow!", "I am speed!", "Slopestyle Bike"],
  13164: ["I am speed!", "I am slow!", "Iroquois Helmet"],
  13168: ["Who's a good boy!", "Who's a bad boy!", "Pet Chorizo"],
  13188: ["LA LA LA LA!", "Don't quit your day job!", "Microphone Madness"],
  13190: ["Time to attack!", "Time to recharge!", "Dagger of Time"],
  13196: ["Charge!!!", "Flushed away!", "Rabbid Buddy"],
  13220: ["Light it up!", "Out of power!", "Aurora and Igniculus"],
  13228: ["Take to the skies!", "Taken to the ground!", "Archangel Wings!"],
  13258: ["They see me rollin'!", "They hatin'!", "Mean Machine!"],
  13260: ["They see me rollin'!", "They hatin'!", "Royal Mean Machine!"],
  13264: ["Running Stampede!", "Stopping Stamp!", "Riding Rhino"],
  13266: ["Chase the Rainbow!", "Out of colour!", "Scarlet Macaw Wings"],
  13268: ["Shocktacular!", "Out of energy!", "Jellyfish Trio"],
  13322: ["Transformation sanctum!", "Are you ready?!", "The Oillipheist"],
  13324: ["Smell like you sound!", "Hungry like the wolf!", "Werewolf Hood of Ossory"],
  13326: ["Sneaky snake!", "Be gone serpent!", "Shamrock Staff!"],
  13328: ["Charmed, I'm sure!", "Not very charming!", "Rainbow Charm"],
  13330: ["I love gold!", "I hate gold!", "Midas Touch"],
  13332: ["Ratatatata!", "Out of ammo!", "Corned Beef Drum Shotgun"],
  13334: ["Bling On!", "Out of money!", "Blingin' Board"],
  13366: ["Superior eyesight!", "I can't see clearly now!", "Carrot Lance"],
  13370: ["Hop to the top!", "Toppled down!", "Big Fluffin' Giga-Ears!"],
  13372: ["Bringing the thunder!!", "Out of charge!!", "Easter Viking Cape!"],
  13394: ["Extend your influence!", "Out of the limelight!", "Showman's Mantle"],
  13396: ["Out of bright!", "Out of sight!", "World Owner Blingin' Chain!"],
  13398: ["Out of bright!", "Out of sight!", "Royal World Owner Blingin' Chain!"],
  13402: ["Reporting for duty, Sir!", "Sit, Stay!", "Sgt. Stubs"],
  13406: ["All aboard! Next stop, HYPE!!!", "Doors closing please stand clear!", "Hype Train"],
  13408: ["Rise to the Sky!", "You've fallen from grace!", "Angelic Aura!"],
  13412: ["Get to the Choppa!", "I'll Be Back!", "Action Hero Helicopter"],
  13414: ["Get to the Choppa!", "I'll Be Back!", "Royal Action Hero Helicopter"],
  13418: ["To festive and beyond!", "Back from beyond!", "Double Jump!"],
  13422: ["To festivity and beyond!", "Back from beyond!", "Chili Con Charme"],
  13424: ["Leaves like the wind!", "Leaves hate the wind!", "Aztec Crown"],
  13426: ["Legally Strong!", "Legally Gone!", "Avocado Advocate"],
  13428: ["It's flaming time!", "Dosed off!", "Fireproof + Punch Damage"],
  13430: ["Ready to erupt!", "Pumice!", "Fireproof + Punch Damage"],
  13432: ["Ready to erupt!", "Pumice!", "Double Jump"],
  13434: ["Flame on!", "Flame off!", "Double Jump"],
  13458: ["Onto the Astral Plane!", "Back down to earth!", "Spirit Wings"],
  13460: ["Onto the Astral Plane!", "Back down to earth!", "Royal Spirit Wings"],
  13484: ["The Power of Money", "Back on the Streets", "Black Tie Baller Cane"],
  13486: ["Juiced up!", "Out of Juice!", "Pineapple Bussin' Sword!"],
  13488: ["Juiced up!", "Out of Juice!", "Kiwi Bussin' Sword!"],
  13490: ["Juiced up!", "Out of Juice!", "Papaya Bussin' Sword!"],
  13492: ["Juiced up!", "Out of Juice!", "Watermelon Bussin' Sword!"],
  13494: ["Juiced up!", "Out of Juice!", "Dragon Fruit Bussin' Sword!"],
  13496: ["I have pineapples!", "I don't have pineapples!", "Porcupineapple Pair"],
  13498: ["Juiced up!", "Out of Juice!", "Fruit Brigade"],
  13500: ["Tropical Duo!", "Tropical Uno!", "Dragon Fruit Dragon"],
  13552: ["Get over here!", "Get over it!", "Mighty Anchor"],
  13554: ["Get over here!", "Get over it!", "Royal Mighty Anchor"],
  13564: ["The Fast and the Fabulous!", "2 Fast, 2 Fabulous!", "Fabulous Ride"],
  13566: ["Waves of Glory!", "Washed Away!", "Neptune's Armor"],
  13572: ["Winged Warrior!", "Weak Warrior!", "Phoenix Sickles"],
  13578: ["Shooting Sparkles!", "It'll be back!", "Pearl Sparkled Shield"],
  13580: ["We're gonna need a bigger boat!", "We're gonna need a bigger shark!", "Pearl Shark Crown"],
  13604: ["Surfs up!", "You're in the doldrums!", "Wind Surfer!"],
  13606: ["You can't handle the power!", "Time to cool down!", "Ultra Violet Sword"],
  13608: ["Flap those leaves!", "Good thing you didn't give up your day job!", "Leaf Wings"],
  13610: ["Have a graceful decent!", "Battered by the wind!", "Leaf Propeller"],
  13632: ["Oh oh oh it's magic!", "Oh oh oh it's tragic!", "Soulbinder"],
  13638: ["Channeling the power of the Lembuswana!", "Connection to the power of Lembuswana has been severed!", "Lembuswana Trident!"],
  13642: ["Charging to battle!", "Slowing down!", "Myhtical Lembuswana"],
  13644: ["Henshin!", "Powered Down!", "Scarlet Rider's Bike"],
  13680: ["Flame on!", "Flame off!", "Eldritch Flame Aura"],
  13682: ["Burn! Buddy! Burn!", "Noir Infenro!", "Fireproof"],
  13684: ["Fast and the flushious!", "You are slow again.", "Riding Toilet"],
  13686: ["This scarf is on fire!", "We didn't start the fire!", "Scarf of Prometheus"],
  13688: ["School's Out!", "Time to study!", "School Bag"],
  13692: ["Face your fears!", "Run away from your fears!", "Wings of Dune"],
  13694: ["It's raining!", "It's ain't pouring!", "Yellow Umbrella"],
  13710: ["Fight fire with fire!", "Out of fuel!", "Dark Magic Katana!"],
  13712: ["You can't stop the seeds!", "You stopped the seeds!", "Dirt Lord's Scepter"],
  13714: ["Reach for the sky!", "Powering down!", "Hyperlight Wings"],
  13716: ["You can't stop the beat!", "You stopped the beat!", "Soundwave Helm"],
  13718: ["You can't stop the beat!", "You stopped the beat!", "Royal Soundwave Helm"],
  13824: ["Roar Roar Roar Roar Roar!", "Ahhhhhhhhh!", "Aurorasaurus Rex"],
  13826: ["Roar Roar Roar Roar Roar!", "Ahhhhhhhhh!", "Royal Aurorasaurus Rex"],
  13828: ["Become the Reaper!", "Mere mortal!", "Soul Harvester's Scythe"],
  13834: ["Light the path to good fortune!", "Stumbling in the darkness!", "Koi Lantern Kite"],
  13836: ["Roar!!!", "Boo!!!", "Lion Dancer Cape - Red!"],
  13838: ["Roar!!!", "Boo!!!", "Lion Dancer Cape - Golden!"],
  13840: ["Roar!!!", "Boo!!!", "Lion Dancer Cape - Green!"],
  13892: ["Jump to adventure!", "Laying low.", "Basim!"],
  13894: ["Jump to adventure!", "Laying low.", "Connor!"],
  13896: ["Jump to adventure!", "Laying low.", "Kassandra!"],
  13898: ["Health rains from above!", "Dive dive dive!", "Petals of Purity"],
  13900: ["Health rains from above!", "Dive dive dive!", "Petals of Purity"],
  13930: ["Higher, further, faster!", "Lower, closer, slower!", "Cosmic Force!"],
  13932: ["Shine bright like a diamond!", "No shine for you!", "Crystal Crown"],
  13934: ["Let it rip!!", "Ripped appard!", "Crack-a-lackin Kraken"],
  13936: ["Take to the skies!", "Dropped to the ground!", "Soaring Beast!"],
  13938: ["Light 'em up!!", "Wings clipped!", "Soulforge Wings"],
  13940: ["Speedy Steps!", "Slowed Down!", "Synthwave Shoes!'"],
  13942: ["Spinning right round!", "Feeling Dizzy!", "Tornado Aura"],
  13960: ["May force be with you!", "Incorrect calculations!", "Soaring Set Squares"],
  13962: ["Taste the rainbow!", "Have a break!", "Creepy Chocolatier's Cane"],
  13964: ["Send shivers down your spine!", "Ghost... busted!", "Dark King's Crown"],
  13966: ["I am speed!", "I am slow!", "Monster Koach"],
  13968: ["Burn Buddy Burn!", "Spooky Inferno!", "Scorched Wings"],
  13970: ["Let the light blind!", "Moon's down!", "Spooky Stained Glass Scepter"],
  13998: ["Just like an onion!", "Peeling back the layers!", "Stinky Orge Ears"],
  14002: ["Don't turn around!", "All clear!", "Cereal Thriller"],
  14004: ["Bleeding edge!", "Lost your edge!", "Bloodmoon Wings"],
  14006: ["Bleeding edge!", "Lost your edge!", "Royal Bloodmoon Wings"],
  14010: ["Hunting Pirates!", "Hunted!", "Greatest Swordsman's Third Blade"],
  14018: ["Hunting Pirates!", "Hunted!", "Greatest Swordsman's Dual Wield"],
  14022: ["Hop to the top!", "Toppled down!", "Black Big Fluffin' Giga-Ears!"],
  14024: ["Bling On!", "Out of money!", "Black Blingin' Board"],
  14026: ["Stabilizing Sword!", "You can't handle the power!", "Ultraviolet Sword"],
  14028: ["Into the shadows!", "Out of the shadows!", "Shadow Soul"],
  14046: ["It's stuffin' time!", "Stuffed to the brim!", "Feathered Polearm"],
  14048: ["O say, can you see!", "By the dawn's early light!", "Floating Throne"],
  14050: ["Go to town riding a pony!", "Stick a feather on your hat and call it macaroni!", "Band Leader's Baton"],
  14052: ["Stuffed to perfection!", "Plucked away!", "Feathered Scarf"],
  14068: ["Welcome to the jungle!", "This aint fun and games!", "Beastformer!"],
  14070: ["Welcome to the jungle!", "This aint fun and games!", "Royal Beastformer!"],
  14072: ["Ice to meet you!", "That's cold dude!", "Axe of Ragnarok"],
  14076: ["Cold as ice!", "Thawed out!", "Chilled Chucks"],
  14078: ["Light this party!", "Not cool man!", "Crown of S'mores"],
  14082: ["Freeze!", "Put your hands up!", "Freeze Ray"],
  14084: ["You won't like me when I'm angry!", "You won't like me when I'm hungry!", "Growch Biceps"],
  14086: ["This isn't even my final form!", "Transformation Sanctum!", "Infinity Aura"],
  14088: ["The cold never bothered me anyway!", "Conceal, don't feel!", "Mantle of Deepest Winter"],
  14090: ["Target Acquired!", "Canopy! Canopy! Canopy!", "Missile Toad Pet!"],
  14092: ["Jingle all the way!", "Jingle bell rock-bottom!", "Snowglobe Staff"],
  14104: ["Stone cold killer look!", "Warmed up!", "Ice King's Crown"],
  14144: ["So light 'em up!", "You're on fire!", "Sparkling Sticks"],
  14146: ["Power of the stars!", "Final Eclipse!", "Astral Crest"],
  14148: ["Power of the stars!", "Final Eclipse!", "Royal Astral Crest"],
  14152: ["They see me rollin'!", "They hatin'!", "Party Wagon"],
  14154: ["It's confetti time!", "Sad times...", "Confetti Popper"],
  14156: ["It's the time to disco!", "You got disco fever!", "Disco Head"],
  14158: ["Dazzle like a diamond in the rough!", "Fish are dumb, dumb, dumb!", "Crabbitz's Golden Crab Claw"],
  14160: ["It's only legendary!", "Let go of all your hopes and dreams!", "erwinher's Saijo O Wazamono!"],
  14188: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Dragon"],
  14190: ["Dragon Spirit Unleashed!", "Back to the Realm of Spirits!", "Draconic Spirit Mount"],
  14192: ["Boom boom boom!", "Boo boo boo!", "Fireworks Mohawk"],
  14194: ["You've got the power!", "You've lost the power!", "Mythic Azure Crown"],
  14196: ["Thunder Thunder Thunder-Attack!", "Out of charge!", "Raijin's Taiko"],
  14220: ["Gotta blast!", "Blasting off again", "Rocket Lance"],
  14222: ["Gotta blast!", "Blasting off again", "Royal Rocket Lance"],
  14232: ["Ignition!", "Mayday!", "Mobile Suit Wings"],
  14234: ["Ignition!", "Mayday!", "Golden Mobile Suit Wings"],
  14236: ["The sound of music!", "The sound of silence!", "Harp of Love"],
  14238: ["What a wonderful feeling!", "I'm sinking in the rain!", "Lace Parasol"],
  14240: ["Take to the skies and increased chance of Golden Heart Crystal!", "Fallen from love!", "Pet Mech Robot"],
  14258: ["Double Power!", "Zero Power!", "Dual Spears of Diarmuid"],
  14260: ["Makin' waves!", "Wiped Out!", "Enbarr, The Flowing Mane"],
  14262: ["So handsome!", "So ugly!", "Hair of Fionn"],
  14264: ["Under the water, Ya we in luck here!", "What are they called again, oh... feet!", "Merrow's Tail"],
  14266: ["Soarin' Flyin'!", "There's not a star!", "The Enfield!"],
  14278: ["Go Ultra!", "Time ran out!", "Student Hero Glove"],
  14288: ["Angel's Light!", "Light's Out!", "Celestial Tendrils"],
  14290: ["Angel's Light!", "Light's Out!", "Royal Celestial Tendrils"],
  14292: ["Serve the light!", "In the dark!", "Bullfrog"],
  14294: ["Target Selected!", "Lost Target!", "Captain Laserhawk's Eye"],
  14298: ["Jambalaya!", "Get the heck outta here!", "Jade's Dai-Jo Staff"],
  14300: ["Atomic Beam!", "Drained!", "Mecha Sharkjira"],
  14302: ["Now an immortal!", "Mortal again!", "Qays & Layla"],
  14304: ["Now an immortal!", "Mortal again!", "Sargon's Bandolier"],
  14306: ["Target Acquired!", "Lost Target!", "Cpatin Laserhawk's Arm!"],
  14334: ["Love is in the air!", "Nobody loves you!", "Growtronic Glider"],
  14336: ["Evil has been legalized!", "You're too late Buddy!", "Royal Growtronic Glider"],
  14338: ["Bob to the top!", "Pop goes the weasel!", "Balloon Backpack!"],
  14340: ["Duck Season!", "Rabbit Season!", "Bunny Mouth"],
  14342: ["Away from the nest!", "Hatched this way!", "Hatched Dancer"],
  14344: ["Egg-cellent!", "Never egg-ain!", "Parade Float"],
  14346: ["Buddy Smash!", "Be gone demon!", "Smashin' Pot"],
  14380: ["Super Hero!", "Powerless!", "Fierce Wingman Blades"],
  14390: ["Super Hero!", "Powerless!", "Fierce Wingman Wings"],
  14414: ["The power of the universe IS in your hands.", "Back to reality!", "Galaxy Skin"],
  14416: ["Blessed!", "Corrupted!", "Angel and Devil"],
  14418: ["Ink Ink Buddy!", "Out Of Ink!", "Buster Brush"],
  14422: ["Fan-tastic!", "Mayday mayday!", "Heli-Cap-tor"],
  14494: ["Flame on!", "Flame off!", "Volcanic Crown"],
  14496: ["Flame on!", "Flame off!", "Aquatic Volcanic Crown"],
  14506: ["Party rockin' in the house tonight!", "Sorry for party rockin'!", "Double Jump"],
  14518: ["Why so serious?", "Crime has no punchline!", "Classy Comic's Acid Flower"],
  14522: ["Why so serious?", "Crime has no punchline!", "Classy Comic's Smile"],
  14546: ["Fueled by hatred!", "Released of your pain!", "Horned Crown"],
  14548: ["Fueled by hatred!", "Released of your pain!", "Royal Horned Crown"],
  14550: ["Juiced Up!", "Out of juice!", "Dragon Fruit Dragon Wings"],
  14552: ["Juiced up!", "Out of juice!", "Kiwi Jetpack!"],
  14554: ["Jack of all fruits!", "Master of none!", "Mixed Fruit Bender"],
  14556: ["Juiced up!", "Out of Juice!", "Papaya Surfboard"],
  14558: ["Watermelon Sugar High!", "Watermelon Sugar Low!", "Watermelon Chunkzooka"],
  14566: ["Your majesty!", "You peasant!", "Majestic Pineapple Cape"],
  14580: ["The power of the pearl in the palm of my feet!", "Need a doctor!", "Pearl Treasured Octopus"],
  14582: ["Flame on!", "Flame off!", "Burning Pearl Spinner"],
  14584: ["Sparkling, shimmering, splendid!", "The curse has been lifted!", "Pearl Skin"],
  14586: ["Long live the King!", "Remember who you are!", "Primal Spirit"],
  14588: ["Long live the King!", "Remember who you are!", "Royal Primal Spirit"],
  14596: ["Eatin' cake by the ocean floor!", "Burning up for you Buddy!", "Beach Aura"],
  14600: ["Rise from the ashes!", "Turned to dust!", "Phoenix Mantle"],
  14602: ["Walking on sunshine!", "I don't feel good!", "Seaside Sun Hat"],
  14604: ["Light it up!", "Lights out!", "Ultraviolet Wings"],
  14608: ["The claws!", "Oh crab!", "Crab Claws"],
  14612: ["Crab-tastic!", "Crab-tastrophe!", "Crab Shell"],
  14620: ["Dive, Dive, Dive!", "Surface Dweller!", "Swimming Goggled"],
  14622: ["Abracadabra!", "Misspelt!", "Arcane Armor"],
  14624: ["Abracadabra!", "Misspelt!", "Royal Arcane Armor"],
  14628: ["Immortal Rising!", "Mortal Falling!", "Celestial Belt!"],
  14630: ["Unlimited power!", "Out of energy!", "Lightning Lord's Trousers"],
  14632: ["I am the night!", "I will have my vengeance!", "Wings of Ahool"],
  14664: ["Inner Peace!", "Frustrated!", "Aura of Zen"],
  14692: ["The virus overtakes you.", "The infection subsides.", "Corrupted Blade"],
  14694: ["Just keep swimming, just keep swimming!", "Just keep drowning, just keep drowning!", "Cloak of the Manta Ray"],
  14696: ["I see doom in your future!", "I was right!", "Crystal Ball"],
  14698: ["This is going to be Axe-citing!", "It was an Axe-cident!", "Riding Axebeak"],
  14700: ["I have underestimated your wrath!", "Do not undermine my wrath!", "FrEAkR's Tormented Grasp"],
  14702: ["Lich life!", "RIP!", "Ooopsi's Ancient Lich"],
  14706: ["Wax On!", "Wax Off!", "ChiggaLam's Hachimaki"],
  14708: ["Paint with all the colours!", "Out of ink!", "sSpark's Paintin' Backpack"],
  14710: ["Bark, bark, bark!", "Sleeping!", "Misthios' Hugo"],
  14720: ["Roll out!", "Rolling in the deep!", "CyberCycle"],
  14722: ["Roll out!", "Rolling in the deep!", "Royal CyberWings"],
  14764: ["Jackpot!", "Never cry!", "Blade of Revolt"],
  14794: ["Let it grow!", "Let it die!", "Axed Tree"],
  14796: ["Get over here!", "Brutality!", "Scarecrow's Chains!"],
  14798: ["To infinity and beyond!", "Mayday! Mayday!", "Soaring Cropduster"],
  14800: ["A new moon!", "It's an eclipse!", "Twilight Aura!"],
  14818: ["Ripped Ratatata!", "Cheat Day!", "Muscle Minigun"],
  14820: ["Ripped Ratatata!", "Cheat Day!", "Royal Muscle Minigun"],
  14828: ["Trainin' to be a snake!", "I have had it with snakes!", "Serpentail"],
  14830: ["From the stone age!", "To the modern age!", "Cursed Stone Chestplate"],
  14832: ["You can't see me!", "Now you see me!", "Incognito Hat"],
  14834: ["Bullseye!", "You have failed this city!", "Primal Bow"],
  14836: ["To infinity and beyond!!", "Disappeared!", "Galaxy Cloak"],
  14838: ["Around the world, around the world!", "Stranded!", "Reality Visor"],
  14840: ["Stick to it, no matter the squalls!", "Chart your own course!", "Solar Surfer"],
  14860: ["Hey now, you're an all star!", "Shape of an L on your forehead!", "Bloated Bullfrog Balloon"],
  14862: ["Burn Buddy Burn!", "Fire's put out!", "Candlewick's Hair"],
  14864: ["Blah! Blah! Blah!!", "Smell of Garlic!", "Count Duckula"],
  14866: ["Ignition!", "Mayday!", "Maniacal Mobile Suit Wings"],
  14868: ["I'm something of royalty myself!", "You know how much I've sacrificed?!", "Pumpkin Carriage"],
  14886: ["Precise DJ!", "How the turntables...", "Musical Maestro"],
  14888: ["Precise DJ!", "How the turntables...", "Royal Musical Maestro"],
  14912: ["Boom, boom, boom!", "Let your colors burst!", "Celebration Charm"],
  14914: ["Mightier than the pen!", "Scared off!", "Mighty Eagle"],
  14916: ["Saving Pvt. Stuffins!", "Losing Pvt. Stuffins!", "Pvt. Stuffins' Pet"],
  14918: ["Roll out!", "Burnout!", "Ridin' Truck"],
  14960: ["Take to the skies!", "Soar out!", "Pet Stealth Mech Robot"],
  14964: ["Double Power!", "Zero Power!", "Dual Obsidian Spears"],
  14966: ["Don't stop me now!", "Not having a good time!", "Neon LED Mask"],
  14982: ["The night is long...", "...but cold and dark", "Moon Greatsword"],
  14990: ["Goodbye, gravity!", "I guess I'll walk then.", "Augmented Wings"],
  14992: ["Goodbye, gravity!", "I guess I'll walk then.", "Royal Augmented Wings"],
  14994: ["Light it up!", "Lights out!", "Diamond Sparkling Sneakers"],
  15018: ["Jolly Holiday!", "Step in Time!", "Carousel Horse"],
  15020: ["It's time!!!!!", "That was Fun!!", "Holiday Lights Scarf"],
  15022: ["Perfectly balanced... as all things should be!", "You could not live with your own failure!", "Fist of Infinity"],
  15078: ["Drifting through the Night Sky!", "Time to leave the stars behind!", "Aurora Robe"],
  15080: ["Let's see how many they can handle!", "There's always more where that came from!", "Icy Daggers of Deepest Winter"],
  15082: ["Today is my lucky day!", "Guess my luck's run out.", "Winter Wishing Star"],
  15104: ["Let there be light!", "Hello darkness, my old friend!", "Wings of Virtue"],
  15106: ["Let there be light!", "Hello darkness, my old friend!", "Royal Wings of Virtue"],
  15116: ["Let's get this party glowing!", "They are out!", "Grow Cake Suit"],
  15118: ["Drum to the beat!", "Just beat it!", "Party Drumsticks"],
  15120: ["Weeeee!", "I fell!", "Self Balancing Scooter"],
  15122: ["Filled with Glorious Purpose!", "For all time. Always.", "Loki's Scepter"],
  15124: ["Brain Blast!", "Gotta Blast!", "OmriTheBest's Brain"],
  15148: ["Zodiac Powers!", "Another Year!", "Zodiac Year of the Snake"],
  15152: ["Wooo!", "That was fun!", "Fireworks Cart"],
  15154: ["You've got the power!", "You've lost the power!", "Mythic Tortoise Charm"],
  15156: ["Music to my ears!", "The sound of silence!", "Pipa Jing's Instrument"],
  15178: ["Let us be glad!", "No one mourns the wicked!", "Bubble Wand"],
  15180: ["Rock the Dragon!", "Hidden Dragon!", "Dragonhunter's Shield"],
  15182: ["Rock the dragon!", "Hidden dragon!", "Dragonhunter's Blade"],
  15184: ["Rock the Dragon!", "Hidden Dragon!", "Dragonhunter's Dual Wield"],
  15188: ["Blessed!", "Cursed!", "Angelic Circlet"],
  15190: ["Shining, Shimmering, Splendid!", "Can't touch this!", "Golden Sparkling Mallet"],
  15192: ["La la, la la!", "Magic Wands, need they have a point?", "Good Witch's Wand"],
  15194: ["Love is in the air!", "Oh, oh, oh, oh!", "Lovey Dovey Mantle"],
  15196: ["Ring-a-ring o' roses!", "We all fall down!", "Rose Cape"],
  15198: ["Shining, Shimmering, Splendid!", "Can't touch this!", "Sparkling Mallet"],
  15212: ["More than meets the eyes!", "In disguise!", "Shiftcruiser"],
  15214: ["More than meets the eyes!", "In disguise!", "Royal Shiftcruiser"],
  15230: ["Phenomenal Cosmic Power!", "Teeny Tiny Living Space!", "Anomaly Aura"],
  15232: ["Rainbows are visions!", "Only an illusion!", "Colorful Silk Scarf"],
  15234: ["Zero to Hero!", "Hero to Zero!", "Cu Chulainn's Mythical Lance"],
  15236: ["Feet off the ground!", "Spinning around!", "Ladybug Shell"],
  15276: ["BUMP!", "KO!", "Ash's Blade"],
  15278: ["Disco Inferno!", "Disco Fever!", "Discoball Companion"],
  15280: ["Mind Dash!", "I have to walk now?", "Francis, The Ray of Light"],
  15284: ["Psychopomping ain't easy!", "Just helping out, really!", "Nix"],
  15286: ["Revel in Destruction!", "Destroyed!", "SWAT Truck"],
  15288: ["Jump to adventure!", "Laying low.", "Edward"],
  15290: ["Jump to adventure!", "Laying low.", "Yasuke"],
  15316: ["Risen from the ashes!", "Gone for now!", "Ash's Bandana and Beak"],
  15336: ["Let's Fly!", "Come back here boy!", "Captain Bark"],
  15338: ["Let's Fly!", "Come back here boy!", "Royal Captain Bark"],
  15344: ["Do do do do do do!", "Nom nom nom nom nom nom!", "Robo Shark!"],
  15372: ["Two, four, six, eight, who do we appreciate!", "Boooo!", "Cheerful Pom-Poms"],
  15374: ["Wake!", "Sleep!", "Healing Antennae"],
  15380: ["Let there be life!", "Still growing!", "Wings of Gaia"],
  15392: ["Being something special!", "Don't belong here!", "Crepe Cape"],
  15394: ["Eggs Away!", "My precious!", "Flying Bell"],
  15396: ["Up, up and away!", "Down, down and near!", "Pogo Stick"],
  15398: ["Hide your flowers!", "It left you!", "Riding Bilby"],
  15400: ["It always comes back!", "It didn't return!", "Carrot Boomerang"],
  15412: ["Grow! Grow! Grow!", "Withered!", "Nature's Wrath"],
  15414: ["Grow! Grow! Grow!", "Withered!", "Royal Nature's Wrath"],
  15416: ["You're an all star!", "Not above the world so high!", "Constellation Wings"],
  15432: ["Flame on!", "Flame off!", "Volcanic Cannon"],
  15434: ["Flame on!", "Flame off!", "Aquatic Volcanic Cannon"],
  15456: ["Shots fired!", "Out of ammo!", "Dragon Fruit Bow Rider"],
  15458: ["Juiced Up!", "Out of Juice!", "Kiwi Khopeshes"],
  15460: ["Juiced Up!", "Out of Juice!", "Mixed Fruit Wings"],
  15462: ["Ratatata!", "Out of ammo!", "Papaya Gatling Gun"],
  15466: ["Juiced Up!", "Out of Juice!", "Watermelon Fidget Spinner Wings"],
  15500: ["Catch thee jaws!", "No time to chomp!", "Great Pink Jawbreakers"],
  15502: ["Ahoy!", "Aargh!", "Ghost Pirate Charm"],
  15504: ["Let's rock this party!", "Party's over!", "Riffstorm"],
  15506: ["Let's rock this party!", "Party's over!", "Royal Riffstorm"],
  15514: ["Say hello to my little friend!", "Say goodbye to my little friend!", "Mechasaurus Rex"],
  15516: ["Long live the king!", "Three's a crowd!", "Bek and Cal"],
  15518: ["Reaping the benefits!", "Out of commission!", "Lantern's ChronoReaper"],
  15520: ["To me, my fishies!", "Fish out of water!", "Neptune's Pendant"],
  15522: ["Servin' Waves!", "Washed away!", "Occean's Eternal Wake"],
  15524: ["Phoenix Rising!", "Phoenix Falling!", "Phoenix Paraglider"],
  15536: ["Abracadabra!", "Houdini!", "Deck of Cards"],
  15538: ["Abracadabra!", "Houdini!", "Royal Deck of Cards"],
  15548: ["Zipping about!!", "Landing!", "Dragonfly Wings"],
  15550: ["Zipping about!!", "Landing!", "Royal Dragonfly Wings"],
  15558: ["Mask off!", "Ouch! A spider just bit you...", "Webbed Warrior Gloves"],
  15568: ["Carried to the skies!", "Brought back down to Earth.", "Garuda Mount"],
  15570: ["Slithering away!", "Back on land...", "Nagini Mount"],
  15574: ["Scythes out!", "Scythes down...", "Scythed Hero Scythes"],
  15592: ["Who's a good boy?", "Bad dog!", "14DEViL's Friendly Doggy Leash"],
  15594: ["Born again!", "Extinct!", "chat's Moeru Blade"],
  15596: ["Locked In!", "Locked Out!", "uzxi's Cultist Locket"],
  15606: ["Everybody wants a cat!", "Meow, meow, meow, meow!", "Growmoji's Little Partner"],
  15608: ["Sweet, sweet victory!", "Taking a rest!", "Links' Mugunghwa"],
  15612: ["Release your inhibitions!", "No one else!", "Kuwii's Tutelar"],
  15614: ["Watch me whip!", "Watch me nae nae!", "NewWool's Whip of Knit"],
  15618: ["Blessed!", "Cursed!", "Guardian Charm"],
  15620: ["Cleaning up!", "All done!", "Riding Soapbar"],
  15652: ["Flying High!", "Grounded!", "Harvest Broomstick"],
  15654: ["You're a sky full of stars!", "That's a blank sky!", "Starry Night Aura!"],
  15674: ["Hunting!", "Hunted!", "Battalion Chestplate"],
  15676: ["Hunting!", "Hunted!", "Royal Battalion Chestplate"],
  15690: ["Blow 'em Away!", "Blown Away!", "Storm Crown"],
  15692: ["Blow 'em Away!", "Blown Away!", "Royal Storm Crown"],
  15694: ["I've got a bone to pick!", "Shivers down your spine!", "Bone Bike"],
  15696: ["Locked on target!", "Mayday!", "Heavy Artillery"],
  15698: ["Great Power!", "No Power!", "Justice Lens"],
  15700: ["Knives out!", "Fit check for my napalm era!", "Pop Idol's Shin-kal"],
  15702: ["Pulling your strings!", "No strings on me!", "Puppet Master"],
  15718: ["Double Power!", "Back to One!", "Astral Aura - Black Cat!"],
  15722: ["Keeping you in check!", "Keeping you obsessed!", "Pop Demon's Riding Tiger"],
  15724: ["Arrived precisely when needed!", "All right, then. Keep your secrets!", "Ring Lord's Mace"],
  15726: ["Deranged!", "De-arranged!", "Unhelpful Hand"],
  15766: ["Bleeding for vengeance", "Just raw knuckles", "Fists of the Undercity"],
  15768: ["Bleeding for vengeance", "Just raw knuckles", "Royal Fists of the Undercity"],
  15776: ["Ready to serve!", "Served up!", "Condiment Blasters"],
  15778: ["Ratatata!", "Out of juice!", "Cornucopia Cannon"],
  15780: ["Boom, boom, boom!", "Doom, doom, doom!", "Firecracker Wings"],
  15782: ["I am speed!", "I am slow!", "Ridin' Sgt. Stuffins'"],
  15788: ["Yummy!", "Too full!", "Giant Turkey Leg"],
  15796: ["I see doom in your future!", "I was right!", "Black Crystal Ball"],
  15798: ["This crown is on fire!", "Not lit anymore!", "Blackfire Crown"],
  15800: ["Light it up!", "Lights out!", "Black Ultraviolet Wings"],
  15826: ["To infinity and beyond!", "To obscurity, so long!", "Wings of Infinity"],
  15840: ["Rise up!", "Failed your mission!", "Maverick Armor"],
  15842: ["Bleeding for vengeance", "Just raw knuckles", "Royal Maverick Armor"],
  15850: ["Reach for the sky!", "Powering down!", "Golden Hyperlight Wings"],
  15852: ["The snow never bothered me anyway!", "I'm melting, I'm melting!", "Me11e's Snowshine"],
  15854: ["Sweet, sweet victory!", "Cup's empty!", "Riding Hot Chocolate"],
  15858: ["Let there be light!", "Who turned off the lights?", "Staff of the North Star"],
  15880: ["This eye is on fire!", "Fire's put out!", "Furious Eye"],
  15882: ["This eye is on fire!", "Fire's put out!", "Royal Furious Eye"],
  15886: ["I am speed!", "I am slow!", "Bumper Car"],
  15888: ["Fight for the user!", "Fight against the user!", "Battlegrid Discs"],
  15890: ["Can't stop the feeling!", "Stopped the feeling!", "Beatmaster Aura"],
  15892: ["But first, let me take a selfie!", "Out of battery!", "Selfie Stick"],
  15894: ["Turn it up!", "Turned down!", "Portable Party"],
  15910: ["Growtopians, I need firepower!", "Dishonor on you! Dishonor on your cow!", "Draconic Guardian"],
  15912: ["Powered up!", "Powered down!", "Fists of Iron"],
  15914: ["Zodiac Powers!", "Another Year!", "Horse Zodiac Medallion - 2026"],
  15916: ["Fired up!", "Lost the fire!", "Nezha's Wheels"],
  15934: ["Come get me!", "Grounded!", "Cumulus Cloud"],
  15936: ["Come get me!", "Grounded!", "Royal Cumulus Cloud"],
  15944: ["Tied the knot!", "Gravity - it's the law.", "Ribbon Wings"],
  15946: ["Tied the knot!", "We all fall down!", "Golden Ribbon Wings"],
  15948: ["I have a dream!", "Dreams crushed!", "Hair Longbow"],
  15966: ["A taste of the terror!", "Time to exit stage left!", "Clown Pirate Knives"],
  15968: ["A taste of the terror!", "Time to exit stage left!", "Clown Pirate Makeup"],
  15980: ["Take to the skies!", "Put in the dark!", "Eclipse Wings"],
  15982: ["Take to the skies!", "Put in the dark!", "Royal Eclipse Wings"],
  15984: ["Take to the skies!", "Put in the dark!", "Total Eclipse Wings"],
  15992: ["Set to stun!", "Set to none!", "Space Cat"],
  15994: ["Feathers, stick together!", "Glue wore off!", "Feathers of Fate"],
  15996: ["License for thrill!", "License revoked!", "Rainbow Ride"],
  15998: ["It's time to address the elephant in the room!", "To be addressed later!", "White Elephant Mount"],
  16012: ["Up, up and away!", "Out of fuel!", "Turbine Wings"],
  16016: ["Rewriting Fate!", "Well, you tried!", "The Prince's Scarf"],
  16028: ["Mistake not my kindness for weakness!", "Better luck next time!", "Priya's Chakram"],
  16038: ["Warp-okalypse!", "Into the abyss!", "Behellmouth"],
  16040: ["Unlimited power!", "No... no.... no!", "Grand Minimus Magic"],
  16048: ["For Asgard!", "To Valhalla!", "Orion"],
  16050: ["Under your wing!", "Disappeared!", "Eldritch Spawn"],
  16052: ["Under your wing!", "Disappeared!", "Royal Eldritch Spawn"],
  16060: ["On cloud nine!", "Clouds zero!", "Easter Clouds"],
  16062: ["Let it flow!", "Will return!", "Hair of Eostre"],
  16064: ["Now you're cooking!", "You're cooked!", "Pancake Flipper"],
  16076: ["Time to dance!", "Time for a break!", "Just Dance Filter"],
  16088: ["Patch 'em up!!", "Wrap it up!", "Bandage Cannon"],
  16090: ["Perfectly balanced, as all things should be!", "Impossible!", "Muni's Caspiro"],
  16092: ["Sprrroing!", "Pah! Pesky regular shoes!", "Spring-loaded Shoes"],
  16124: ["Fusion! Hah!!", "Fusion? Nah!!", "Fusion  Blades"],
  16126: ["Fusion! Hah!!", "Fusion? Nah!!", "Royal Fusion  Blades"],
  16134: ["Seize your moment!", "Remember me!", "Alebrije Wings"],
  16136: ["Finish em'", "Mortality", "Volcanic Gauntlets"],
  16138: ["Finish em'", "Mortality", "Volcanic Gauntlets"],
  16148: ["W Aura!", "Major L!", "Enchanted Forest Aura"],
  16150: ["Open the gates!", "Close the gates!", "Architect's Gate"],
  16152: ["Open the gates!", "Close the gates!", "Royal Architect's Gate"],
  16174: ["Kiwi sugar high!", "Out of juice!", "Kiwi Umbrella"],
  16176: ["Sweet, sweet victory!", "Out of juice!", "Watermelon Axe"],
  16178: ["Now this pod is racing!", "Out of juice!", "Papaya Pod Racer"],
  16180: ["Come get me!", "You got me!", "Dragon Fruit Armor"],
  16210: ["Ooo shiny!", "Pearls clutched!", "Magic Pearls"],
  16212: ["Shining, shimmering, splendid!", "Too shell-fish!", "Mantle of Pearl"],
  16214: ["Pearl wave attack!", "Ridin' solo!", "Riding Pearl Golem"],
  16216: ["Spawned from the dead!", "Back to the Underworld!", "Cloak of Chaos"],
  16218: ["Spawned from the dead!", "Back to the Underworld!", "Royal Cloak of Chaos"],
  16228: ["Rise Atlantis!", "Rolling in the deep!", "Neptune's Gauntlet"],
  16230: ["Risen from the ashes!", "Time for rebirth.", "Noble Phoenix"],
  16232: ["Chompy shark doo-doo, doo-doo, doo-doo!", "We're going to need a bigger boat!", "Sharkzooka"],
  16234: ["Time to spike things up!", "Out of energy!", "Ultraviolet Crown"],
  16236: ["Ocean motion!", "Flushed away!", "Whirlpool"],
  16248: ["Nice!", "They will face my wrath!", "Pop Rebel's Gok-Do"],
  16258: ["Dangerous Fish Activate!", "As dangerous as a Goldfish!", "Immortal Swordfish Sword"],
  16262: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Immortal Da Vinci Wings"],
  16264: ["So shiny!", "Oh, It's just bioluminesent algea!", "Immortal Alaskan King Crab Crown"],
  16268: ["Target Locked!", "All alone!", "Riding Robot"],
  16270: ["Target Locked!", "All alone!", "Royal Riding Robot"],
  16278: ["Divine power!", "Back to normal.", "Divine Astras"],
  16280: ["Let rain reign!", "Come again some other day!", "Naga Raja Mantle"],
  16304: ["Slice and dice!", "Taken down!", "Berserker Claws"],
  16306: ["Slice and dice!", "Taken down!", "Royal Berserker Claws"],
  16308: ["Take a look at me, 'cause I could not care at all!", "Disappointed faces of your peers.", "Parade Leader's Baton"],
  16314: ["Behold!", "Out of space!", "Spiezels' Galactic Scarf"],
  16316: ["W Aura!", "L Aura!", "swiftpie's Aura-Mantle"],
  16340: ["Infinite Power!", "Too much Power!", "Immortal Night Vision Goggles"],
  16360: ["W Aura!", "L Aura!", "Farmer Aura"],
  16362: ["Here's your halo!", "No Halo for you!", "Halo of Autumn Leaves!"],
  16364: ["Sweet Corn!", "Popped Corn!", "Mantle of Corn"],
  16366: ["Baaaaa!", "Booooo!", "Sheep Chariot"],
  16384: ["You've got a friend in me!", "Back to the Shadow Realm!", "Shadow-You"],
  16386: ["Annihilate all", "Resistance is useless!", "Domination Armor"],
  16388: ["Annihilate all", "Resistance is useless!", "Royal Domination Armor"],
  16396: ["Atom smash!", "Out of energy!", "Atom Constructs"],
  16398: ["Cowabunga dude!", "Bummer dude...", "Lightning Nunchucks"],
  16400: ["Transform and roll out!", "Blasting off again!", "Mecha Tank"],
  16402: ["The shadows call!", "Embracing the light!", "Pariah's Shawl"],
  16404: ["With great power, comes great responsibility!", "Missed the part where that's my problem!", "Super Stingers"],
  16408: ["Gettin' winggy with it!", "Getting out of your hair!", "Winged Hair"],
  16426: ["You can smash bricks more quickly.", "Smash time is over.", "Immortal Pickaxe"],
  16428: ["Slashing at the speed of sound!", "I sheath my blade!", "Immortal Sonic Buster Katana"],
  16434: ["Zeus, your son has returned!", "Don't be sorry. Be better!", "Blades of Athena"],
  16444: ["Knot tied!", "That's a wrap!", "Double Jump"],
  16574: ["You can move faster!", "You are slow again.", "Immortal Growboard"],
  16576: ["You can jump in mid-air! It's like flying, but less.", "Gravity - it's the law.", "Immortal Razor Wings"]
};
var WEARABLE_MOD_LABELS_BY_ITEM = {
  96: "Fists O' Fury",
  98: "Enhanced Digging",
  138: "Eye Beam",
  156: "Double Jump",
  160: "High Jump",
  214: "Light Source",
  240: "Cheerful Giver",
  250: "Fireproof",
  290: "Ninja Stealth",
  362: "Double Jump",
  366: "Cupid's Firepower",
  472: "Armed and Dangerous",
  496: "Speedy",
  504: "Bunnyesque",
  590: "Black Magic",
  592: "Speedy",
  594: "-",
  662: "-",
  678: "Double Jump",
  734: "Enhanced Digging",
  736: "Double Jump",
  760: "Speedy",
  766: "Speedy",
  768: "Armed And Dangerous",
  800: "Otherworldly",
  802: "Fists O' Fury",
  804: "Fists O' Fury",
  806: "Fist O' Fury",
  808: "Fists O' Fury",
  810: "Fist O' Fury",
  812: "Fist O' Fury",
  818: "Double Jump!",
  820: "Double Jump",
  844: "A Little Fishy",
  898: "Putt Putt Putt",
  900: "Dragonborn",
  910: "Frankenpunch",
  930: "Death To Blocks!",
  1012: "Speedy",
  1016: "Armed and Dangerous",
  1018: "Speedy",
  1020: "Slow Fall",
  1068: "-",
  1140: "High Jump",
  1166: "Double Jump",
  1170: "Transylvanian Accent",
  1176: "Speedy",
  1178: "Speedy",
  1206: "Double Jump",
  1216: "Mark of Growganoth",
  1250: "Frankenpunch",
  1272: "Speedy",
  1274: "Speedy",
  1320: "Speedy",
  1330: "Fist O' Fury",
  1378: "Dragonborn",
  1438: "Enhanced Digging",
  1444: "Icy Flesh",
  1460: "Double Jump",
  1464: "Cupid's Firepower",
  1484: "Black Lightning",
  1496: "Speedy",
  1542: "Fishy",
  1550: "Double Jump: Bubble Wings",
  1568: "-",
  1574: "Double Jump",
  1576: "Dragonborn",
  1582: "Speedy",
  1666: "-",
  1668: "-",
  1672: "Double Jump",
  1674: "Double Jump",
  1676: "Squirt Gun",
  1708: "Enhanced Digging",
  1738: "Double Jump",
  1740: "Speedy",
  1748: "Flamethrowin",
  1758: "Speedy",
  1762: "High Jump",
  1764: "Bunnyesque",
  1780: "Legendary!",
  1782: "Legendary!",
  1784: "Double Jump",
  1822: "Speedy",
  1824: "Double Jump",
  1830: "Putt Putt Putt",
  1836: "Enhanced Digging",
  1874: "Ring of Force",
  1876: "Slow Fall",
  1904: "The One Ring",
  1934: "Double Jump",
  1936: "Double Jump: Blazing Electro Wings",
  1938: "Double Jump",
  1940: "Speedy",
  1950: "Speedy",
  1956: "Chaos",
  1958: "Double Jump",
  1966: "Putt Putt Putt",
  1970: "Double Jump",
  1978: "Speedy",
  1996: "XP Buff",
  1998: "Dragondead",
  2048: "Speedy",
  2050: "High Jump",
  2064: "Speedy",
  2158: "Double Jump",
  2160: "Double Jump",
  2162: "Double Jump",
  2164: "Double Jump",
  2166: "Double Jump",
  2168: "Double Jump",
  2204: "Geiger Counting",
  2212: "Dragonborn",
  2214: "Speedy",
  2216: "Fireproof",
  2218: "Mystical Ice",
  2220: "Tank Driver",
  2230: "Speedy",
  2254: "Double Jump!",
  2256: "Double Jump!",
  2258: "Double Jump!",
  2260: "Double Jump!",
  2262: "Double Jump!",
  2264: "Double Jump!",
  2266: "Cool",
  2384: "Speedy",
  2386: "Heavenly",
  2388: "Hammer Time",
  2390: "Double Jump",
  2392: "Double Jump",
  2394: "Speedy",
  2402: "Speedy",
  2438: "Double Jump",
  2450: "Dragonborn With A Silver Spoon",
  2476: "Burning Eyes",
  2512: "Marshmallow Strike",
  2538: "Double Jump",
  2558: "-",
  2572: "Flame Scythe",
  2574: "Speedy",
  2592: "Legendary Swordmaster",
  2636: "Rapier",
  2642: "Double Jump",
  2720: "Electric Arrows",
  2722: "Double Jump!",
  2752: "Pineapple Power",
  2754: "Demonic Force",
  2778: "Double Jump",
  2802: "Poseidon's Power",
  2854: "Fiery Pet",
  2866: "Wizardly Force",
  2868: "Speedy",
  2878: "Speedy",
  2880: "Speedy",
  2910: "Flames of Ajanti",
  2952: "Dig, Dug.",
  2970: "Slightly Damp",
  2974: "Speedy",
  2976: "Eye Beam",
  2984: "Speedy",
  3042: "-",
  3052: "Fireproof",
  3066: "Fire Hose",
  3068: "Speedy",
  3074: "Speedy",
  3104: "Double Jump",
  3108: "Slasher",
  3112: "Double Jump",
  3114: "Double Jump!",
  3118: "Speedy",
  3120: "Double Jump",
  3124: "Devouring Souls",
  3132: "Card Battle Health: Super Logo - Crown",
  3134: "Double Jump",
  3140: "-",
  3144: "Double Jump!",
  3160: "Slasher",
  3162: "Slasher",
  3166: "Pet Slime",
  3168: "Pet Slime",
  3172: "-",
  3206: "-",
  3214: "Icy Axe",
  3250: "Speedy",
  3300: "Party Blaster",
  3418: "Snake Mastery",
  3442: "Double Jump",
  3464: "A Little Fishy",
  3476: "Sharing Flowers",
  3512: "Double Jump",
  3574: "Light Source",
  3576: "Night Vision",
  3588: "Pickin' N' Climbin",
  3590: "Wall Climbing",
  3650: "Speedy",
  3652: "Speedy",
  3654: "Speedy",
  3656: "Speedy",
  3658: "Speedy",
  3660: "Speedy",
  3662: "Speedy",
  3664: "Speedy",
  3666: "Speedy",
  3678: "Brainpower",
  3680: "Flame On!",
  3686: "Too Many Locks!",
  3696: "Speedy",
  3718: "Ghost Immunity",
  3736: "Demon Control",
  3774: "Mark of Growganoth",
  3788: "Speedy",
  3792: "Light Source",
  3858: "Double Jump",
  3894: "Speedy",
  3932: "Precision Tool",
  3934: "Precision Tool",
  4112: "Speedy",
  4114: "Speedy",
  4116: "Speedy",
  4118: "Speedy",
  4126: "Throwing Spear",
  4136: "Flaming Arrows",
  4152: "Speedy",
  4166: "Deadly",
  4168: "Speedy",
  4170: "Wheelin' n' Dealin",
  4184: "Double Jump",
  4262: "Speedy",
  4278: "Yo!",
  4288: "Morph",
  4332: "Frankenpunch",
  4412: "Double Jump",
  4414: "Double Jump",
  4464: "Pumpkin Smashing",
  4474: "Rainin' Skulls",
  4506: "Knife Crazy",
  4534: "Double Jump",
  4536: "Speedy",
  4590: "Dragoscarf",
  4622: "-",
  4628: "Double Jump",
  4646: "Fireproof",
  4656: "Irridated",
  4660: "Confetti",
  4662: "Speedy",
  4714: "Speedy",
  4746: "Energized Horn",
  4778: "Whipped Up",
  4812: "Fireproof",
  4820: "Light Source",
  4822: "-",
  4824: "-",
  4826: "-",
  4828: "-",
  4880: "High Jump",
  4946: "High Jump",
  4948: "Speedy",
  4956: "Diggin' It",
  4960: "I'm On A Shark!",
  4970: "Double Jump",
  4972: "Double Jump",
  4986: "Double Jump",
  4988: "Speedy",
  4990: "Speedy",
  4996: "Burning Hands",
  5012: "Speedy",
  5018: "Speedy",
  5020: "Prismatic Aura",
  5078: "Extra XP...",
  5080: "Extra Blocks...",
  5084: "Extra Wealth...",
  5088: "Ghastly Robe",
  5200: "Slow Fall",
  5206: "Cloak of Falling Waters",
  5208: "I'm On A Shark!",
  5210: "Speedy",
  5234: "-",
  5264: "Neon Nerves",
  5276: "Celestial Lance",
  5278: "Slow Fall",
  5322: "Zephyr Helm",
  5420: "-",
  5424: "Winter Frost Bow",
  5426: "Cold Embrace!",
  5440: "Wall Climbing",
  5456: "Silver Shimmer Bow",
  5480: "Rayman's Fist",
  5482: "Helicopter Hair",
  5562: "I'm On A Shark",
  5576: "Speedy in Water",
  5648: "Fleet of Foot",
  5650: "Fleet of Foot",
  5712: "Will of the Wild",
  5718: "-",
  5738: "Double Jump - Rainbow Crystal Cloak",
  5754: "Double Jump: Draconic Wings",
  6004: "Spirit Form",
  6026: "Whip of Truth",
  6058: "Armed and Dangerous",
  6092: "Ghost Immunity",
  6110: "Super-Duper Pineapple Power!",
  6112: "Pine-ch Buggy",
  6144: "Aurora!",
  6196: "Saddled Up!",
  6240: "Punch Damage: Exquisite Hammer",
  6246: "Exquisite Scythe",
  6260: "FEEL THE FORCE",
  6284: "Flame On!",
  6294: "Raptor Legs",
  6298: "Smoog",
  6312: "Phoenix Sword",
  6320: "-",
  6334: "Double Jump: Chimera Wings!",
  6338: "Eye of the Tiger",
  6350: "Phase Blaster",
  6358: "Lock 'n' Load",
  6368: "GREEZAK!",
  6372: "Thrusters engaged!",
  6374: "Ghost Immunity",
  6376: "MAGnificent!",
  6382: "Protected mod",
  6670: "Speedy",
  6694: "Super Utility Wings!",
  6754: "Acorns!",
  6756: "For Honor",
  6758: "Hoveration!",
  6780: "Dabbing",
  6782: "Infinite",
  6800: "Geology Rocks!",
  6804: "Lock 'n' Load",
  6818: "Night",
  6820: "Crystal Magnetism!",
  6840: "Extra blocks from trees...",
  6842: "Caw Caw!",
  6848: "Crystal Vision",
  6892: "Mysterious",
  6942: "Startopia skills: Exquisite Scanner",
  6966: "Punch Damage: Bull",
  6982: "Speedy: Speedster",
  6996: "Speedy: Cruisin'",
  7034: "Slow-Fall: Umbrella",
  7044: "Punch Damage: AXE!Punch Damage",
  7084: "Double Jump: Assassin's Cape",
  7088: "Punch Range: Blade!",
  7094: "Wall Climbing",
  7098: "Punch Damage: AXE!",
  7100: "Speedy: Rider of the Apocalypse",
  7104: "Double-Jump: Dark Aurora!",
  7106: "Punch Range: Focused Eyes",
  7118: "I'm On A Shark!",
  7138: "-",
  7142: "Punch Range: Tentacle Attack!",
  7144: "Slow-Fall: Magic! A magical carpet ride!",
  7146: "Speedy: Dire Wolf",
  7150: "Double Jump",
  7152: "High Jump : Electrifying!",
  7166: "Provider Time Reduced...",
  7192: "Build Range: Shadow Force",
  7196: "Double Jump: Butterfly",
  7204: "Supplier's Cape",
  7206: "Master of Disguise",
  7214: "Crafter's Cape",
  7216: "Punch Damage : Madness!",
  7258: "Model 101",
  7296: "Speedy",
  7298: "Speedy: Lord Scavenger",
  7302: "Golden Touch",
  7304: "Double Jump: Tiger",
  7348: "Speedy: Gobble-Gobble",
  7350: "Double-Jump: Gobble-Gobbble!",
  7384: "Speedy: Go-Go!",
  7392: "Punch Range & Damage: Fire and Wind",
  7396: "Punch Damage: Snowflakes",
  7406: "Punch Power: Super Snowball",
  7408: "Slippery",
  7410: "Slippery",
  7414: "Double Jump: Chipmunk",
  7416: "Double-Jump: Snow Leopard",
  7432: "Speedy: Husky Sledge",
  7434: "-",
  7502: "Double Jump",
  7504: "Punch Range: Super Squirt",
  7516: "-",
  7518: "Speedy in Water: Jet Ski",
  7530: "Speedy in Water: Golden Jet Ski",
  7568: "Drone",
  7570: "Drone",
  7572: "Drone",
  7574: "Drone",
  7582: "Double-Jump: Robotic!",
  7584: "Jump: Enchantment Mod",
  7586: "Punch Damage: Sonic Booom!",
  7642: "Sparkling for battle!",
  7646: "Punch Range: Tyr's Spear",
  7648: "Double Jump: Odin's Ravens",
  7650: "Punch Damage : Mjolnir",
  7652: "Healing: Eir's Healing Rune",
  7654: "Speedy: Thor's Chariot",
  7660: "Punch Range: Confetti",
  7670: "Double-Jump: Speakers",
  7676: "Double Jump: Shield",
  7678: "Double Jump: Shield",
  7680: "Double Jump: Shield",
  7682: "Double Jump: Shield",
  7696: "Double-Jump & Slow-Fall: Rocket",
  7734: "Double Jump: Legendary Dragon Knight's Wings",
  7736: "Punch Range: Dragon Knight's Spear",
  7746: "XP Buff: Fishing",
  7748: "XP Buff: Crime Fighting",
  7750: "XP Buff: Ghost Busting",
  7752: "XP Buff: Cooking",
  7754: "XP Buff: Surgery",
  7756: "XP Buff: Wolf Worlds",
  7758: "XP Buff: Fossil Processing",
  7760: "XP Buff: Startopia",
  7762: "XP Buff: Startopia",
  7826: "Punch Damage: Heart",
  7828: "Punch Damage: Golden Heart",
  7830: "Punch Damage: Heart",
  7832: "Punch Damage: Golden Heart",
  7834: "Double Jump: Heart",
  7836: "Slow-Fall: Ear Flap",
  7838: "Slow-Fall: Ear Flap",
  7840: "Slow-Fall: Ear Flap",
  7842: "Slow-Fall: Ear Flap",
  7906: "Saddled Up!",
  7908: "Speedy: Coachman",
  7910: "Double-Jump: Eagle",
  7912: "Punch Damage: War Hammers",
  7914: "Double Jump",
  7916: "Double-Jump: Aim High",
  7918: "Speedy: Crackfire",
  7938: "Build Range: Paintball",
  7940: "Punch Damage: Knockout",
  7948: "Iron Skinned",
  7950: "Punch Damage: Tank",
  7994: "Speedy in Water: Kelpie",
  8006: "Punch Range & Fireproof: Hellfire",
  8008: "Punch Range & Fireproof: Hellfire",
  8010: "Punch Range & Fireproof: Hellfire",
  8012: "Punch Range & Fireproof: Hellfire",
  8016: "Speedy",
  8018: "Speedy: S.P.I.D.E.R.!",
  8024: "Double-Jump: Magical Energy!",
  8026: "Double-Jump: Magical Energy!",
  8042: "Climbing: Barko",
  8046: "XP Buff: Providers",
  8054: "High Jump: Bunny",
  8192: "Buddy's Extra Blocks...",
  8194: "Double Jump",
  8286: "Double Jump",
  8288: "Speedy: Genie's Lamp",
  8290: "Speedy: Genie's Lamp",
  8292: "Speedy: Genie's Lamp",
  8294: "Speedy: Genie's Lamp",
  8302: "Double-Jump: Steampunked",
  8304: "-",
  8306: "Punch Range + Slow-Fall: Comet",
  8308: "Double Jump",
  8356: "Speedy: Poopy",
  8362: "Double-Jump: Buzzzz!",
  8366: "Double-Jump + Punch Damage: Four-Arms Attack",
  8368: "Speedy: 'roach",
  8372: "Punch Damage: Giant Eye",
  8374: "Bob The Gross Blob",
  8432: "Punch Range + Punch Damage: Destructor!",
  8434: "Punch Range + Punch Damage: Destructor!",
  8436: "Punch Range + Punch Damage: Destructor!",
  8438: "Punch Range + Punch Damage: Destructor!",
  8464: "Punch Range: Focused Eyes",
  8486: "Healing: Loving Halo!",
  8488: "Chaos Corruption!",
  8492: "Goin' down to wormtown!",
  8494: "Speedy: Snakewolf",
  8496: "Ghost Immunity: Ghostking",
  8498: "Knock Back Reduction: Fattenator",
  8512: "Speedy: Pineapple Squish!",
  8552: "Double Jump and Slowfall: Angel of Mercy!",
  8554: "-",
  8576: "Double Jump: Batastic!",
  8578: "Double Jump: Batastic!",
  8580: "Double Jump: Batastic!",
  8582: "Double Jump: Batastic!",
  8586: "Double Jump: Robotic",
  8588: "Double-Jump: Eternal Flame",
  8604: "Punch Damage: Dungeonist",
  8620: "Double-Jump: Unity",
  8812: "Speedy: Firefly",
  8814: "Punch Damage: SNAKEY SNAP!",
  8816: "Punch Damage: Astro Beam",
  8818: "Punch Damage: Astro Beam",
  8820: "Punch Damage: Astro Beam",
  8822: "Punch Damage: Astro Beam",
  8830: "Speedy: Shoes",
  8834: "Speedy: Mystical",
  8856: "Speedy: Samurai",
  8862: "Double-Jump: Valkyrie",
  8892: "High Jump: Sneaky",
  8894: "Punch Range: Bamboo-Fu",
  8898: "Speedy: World Lock",
  8900: "Speedy: World Lock",
  8902: "Speedy: World Lock",
  8904: "Speedy: World Lock",
  8910: "Punch Power: Leaf Blower",
  8912: "Punch Range + Reduced Damage: The Last Straw",
  8914: "Double-Jump: Mosquito",
  8924: "Fortune Favor: Moon Charm",
  8942: "Punch Damage: Crescent Blade!",
  8944: "Punch Damage: Sun Smash!",
  8946: "Punch Damage: Breaker of Storms",
  8948: "Speedy: Speeder",
  8950: "Punch Range: Snipeshot",
  8952: "Speedy: Monster Truck",
  8956: "Speedy: Ghost Mobile",
  8958: "Speedy: Ghost Bike",
  8960: "Punch Range: T.K.O. mod",
  8962: "Night Vision: Ring of Night",
  9006: "Double-Jump + Punch Damage: Anubis Form",
  9008: "Double-Jump: Cursed",
  9010: "Double-Jump: Cursed",
  9012: "Double-Jump: Cursed",
  9014: "Double-Jump: Cursed",
  9032: "Punch Damage: Underworld!",
  9034: "Speedy & Wall Climb: Tarantula!",
  9036: "Speedy & XP Buff: Growganoth",
  9038: "Speedy",
  9056: "Speedy",
  9058: "Punch Damage: Cursed!",
  9064: "Double Jump - Rainbow Crystal Cloak",
  9068: "Rebuild Tools: Nano Nurse Bot",
  9070: "Redraw Cards: Battle Boots",
  9072: "Woof Time: Alpha's Shawl",
  9076: "Flipping: Superb Chef's Super Spatula",
  9078: "Slippery: Slippery Chemical Coat",
  9082: "Punch Damage: Rocket Power",
  9084: "Malady Increase: Tainted Cheese",
  9088: "Slowfall: Spectral Mantle",
  9092: "Efficent Tools: Captain's Log",
  9094: "Vicious Malady Increase + Double Jump: Dark Doctor Cloak",
  9096: "Loot Detector",
  9098: "Explosion Chance Reduction: Ghostking's Command",
  9114: "Double Jump: Nightmare",
  9116: "Punch Power + Build Range: Laser Scimitar",
  9118: "Punch Power + Build Range: Laser Scimitar",
  9120: "Punch Power + Build Range: Laser Scimitar",
  9122: "Punch Power + Build Range: Laser Scimitar",
  9132: "Double Jump + Slow Fall: Turkey Hat",
  9134: "Speedy:Riding Bell",
  9136: "Speedy + High Jump: Rebel",
  9138: "Speedy + High Jump: Imperial",
  9172: "Double-Jump: WinterBot!",
  9174: "Speedy: Winterbot Shoes!",
  9176: "Punch Damage: Armored WinterBot - Fists",
  9182: "Double jump: Frosty Wings",
  9184: "Double Jump: Riding Eagle Owl",
  9190: "Double Jump: Fire & Ice",
  9192: "Punch Power: Yeti",
  9194: "Punch Damage: Hammer",
  9208: "Speedy: Polar Bear",
  9210: "Double-Jump: Winter Radiance",
  9236: "Punch Power: Ancient Smackdown!",
  9252: "Speedy: Rocket",
  9254: "Punch Damage: Euphoria!",
  9272: "Punch Damage: Draconic Breath",
  9304: "Punch Power: Brutal Hand Fans",
  9316: "Punch Damage : Beefy Biceps!",
  9320: "Double Jump: Cloudyleap!",
  9322: "Double Jump",
  9326: "Punch Damage: Heartthrob Helm!",
  9340: "Punch Damage: Roses",
  9342: "Punch Damage: Bling",
  9344: "Speedy + Double Jump: Datemaster",
  9348: "Medusas's Gaze",
  9352: "Double Jump: Pink Teeny Angel Wings",
  9356: "Lightsource: Magic Stones",
  9360: "Speedy: Armored Riding Troll",
  9364: "Lightsource: Dwarven Mining Helm",
  9366: "Knock Back Reduction",
  9376: "Punch Damage: Mining Mech",
  9378: "Build Range: Lightning Gauntlets",
  9394: "Double Jump: Balrog Wings",
  9396: "Punch Power: Balrog's Tail",
  9408: "Double Jump + Punch Pull: Gravity Pull",
  9410: "Punch Damage: Purple Lightning",
  9420: "Run: Slithering Slippers",
  9422: "Double Jump: Shamrock Wings",
  9424: "Slow-Fall: Giant Falling Shamrock",
  9426: "Speedy: Dala Horsie",
  9428: "Double-Jump: Money Aura",
  9442: "Speedy: Chick Tricycle",
  9446: "Double Jump: Egg Champion Cape",
  9450: "Punch Power: Super Hot, Hot Cross Buns",
  9452: "Speedy: Loafers",
  9462: "Punch Damage: Hair Punch",
  9464: "Punch Damage: Hair Punch",
  9606: "Punch Damage: Doomsday Warhammer",
  9608: "Speedy: Chip and Dip",
  9610: "Double Jump: Spice Boost!",
  9612: "Speedy: Arriba Arriba!",
  9648: "Speedy: Rip Tide!",
  9650: "Putt Putt Putt",
  9654: "Punch Damage: Pineapple Superhero!",
  9656: "Double Jump: Pineapple Coronet!",
  9698: "Punch Damage: Arm Blaster",
  9712: "Double Jump: Crystal Power!",
  9714: "Punch Damage: My Pet Sputnik!",
  9716: "Punch Damage: Crystal Infused Sword!",
  9730: "Double-Jump: Phoenix Scarf!",
  9732: "Double Jump: Greg The Octopus!",
  9734: "Punch Damage: Starfish Leash",
  9738: "Punch Damage: Staff of the Deep!",
  9742: "High jump: Flamingo Wings!",
  9758: "Punch Damage + Build Range: Neptune's Trident",
  9760: "Double-Jump: Pegasus Wings!",
  10044: "Speedy & Punch Power: Golem's Gift!",
  10046: "Punch Range: Growboy",
  10048: "Punch Damage: TSED!",
  10050: "Punch Damage : Really Dangerous Pet Llama",
  10052: "Punch Range : Eldritch Crossbow",
  10054: "Double Jump : Zodiac Wings!",
  10064: "Punch Damage : Capuchin Leash!",
  10066: "Speedy: Riding Gorilla!",
  10128: "Mechanical Butler : Punch Damage & Punch Range",
  10130: "Sun Shooter Bow : Punch Damage & Punch Range",
  10132: "Yin Yang Pendant : Speedy",
  10148: "Harvest Shawl : Double Jump!",
  10158: "Magnificent Favor: Mooncake Magnificence",
  10166: "Punch Damage: Haunted Jack O' Lantern",
  10168: "Double Jump: Bling Wings",
  10170: "Double Jump: Aqua Wings!",
  10172: "Double Jump : Neon Wings!",
  10178: "Double Jump: Fried Wings",
  10180: "Double Jump: Party Plume Wings!",
  10182: "Double Jump : Musical Wings!",
  10184: "Double Jump: Dark Sunset Cape",
  10186: "Double Jump & Slowfall : Darkest Skull Parasol",
  10188: "Double Jump: Ghoulish Wings!",
  10206: "Lightsource : Demogorgon Mask",
  10210: "Double Jump: Cloak of Equilibrium",
  10216: "Farming Role Requirement Reduction : Frankenstein's Monster Mask",
  10232: "Punch Damage : Reanimated Howly Hat",
  10236: "Speedy : Zombie Horse",
  10246: "Lightsource: Celestial Dragon Charm",
  10248: "Speedy: Riding RV",
  10250: "Punch Range: Ultra Sportsball Bat",
  10252: "Extra Gems...",
  10260: "Punch Range: All You Can Eat Bib!",
  10262: "-",
  10278: "Punch Damage & Light Source : Torch of Enlightenment",
  10288: "Fire Hose : JackBowe's Koala",
  10330: "Punch Damage & Punch Range: Shadow Crown",
  10332: "Double Jump : Matrix Aura",
  10334: "Punch Power: Black Balrog's Tail",
  10336: "Punch Range : Black Burning Eyes",
  10338: "Double Jump: Black Egg Champion Cape",
  10388: "Punch Damage: Swordfish Sword!",
  10390: "Speedy in Water: Jet Ski Chariot!",
  10392: "Punch Range: Water Gun Hat!",
  10402: "Punch Damage: Christmas Tree Sword!",
  10404: "Speedy: Sledding Penguin!",
  10406: "Punch Damage : Staff of Deepest Winter",
  10412: "Diamond Dust",
  10424: "Double Jump: Rift Cape!",
  10426: "Double-Jump: Mystic Snow Fox!",
  10438: "Speedy: Snow Leopard Shawl",
  10442: "Punch Range : Winter Light Launcher!",
  10492: "Speedy: Radical Rollers",
  10494: "Punch Damage : Walktopian",
  10496: "Double Jump: Crown of the Cosmos",
  10498: "Punch Power: Candy Cane Scythe",
  10500: "Double Jump : Snow Aura!",
  10502: "Double Jump : Neon Tree Aura!",
  10504: "Putt Putt Putt",
  10506: "Punch Damage : Spruce Goose",
  10534: "Double Jump: Confetti Jump Pack",
  10576: "Double Jump: Draconic Soul Aura",
  10578: "Build Range & Punch Damage : Mystic Battle Lance",
  10586: "Punch Range : Oxen Battle Helm",
  10594: "Build Range: Golden Ox Pendant",
  10600: "Speedy & Cookie Hunter : Zodiac Year of the Horse",
  10602: "Speedy & Cookie Hunter : Zodiac Year of the Goat",
  10604: "Speedy & Cookie Hunter : Zodiac Year of the Monkey",
  10606: "Speedy & Cookie Hunter : Zodiac Year of the Rooster",
  10608: "Speedy & Cookie Hunter : Zodiac Year of the Dog",
  10610: "Speedy & Cookie Hunter : Zodiac Year of the Pig",
  10612: "Speedy & Cookie Hunter : Zodiac Year of the Rat",
  10614: "Speedy & Cookie Hunter : Zodiac Year of the Ox",
  10618: "Speedy & Punch Damage: Pirate Ship!",
  10626: "Punch Range: Snipeshot",
  10632: "Double Jump + Slow Fall: Silk Scarf",
  10634: "Double Jump + Slow Fall: Silk Scarf",
  10644: "Double Jump and Healing: Golden Heart Aura",
  10652: "Punch Damage: Love Charged",
  10666: "Double Jump & Slowfall : Grow Air Balloon",
  10670: "Punch Range : Bow of the Rainbow",
  10674: "Double-Jump: Crown of Seasons",
  10676: "Punch Damage : Shamrock Shuriken",
  10678: "Speedy & Build Range: Hooves of Cernunnos!",
  10680: "Punch Range : Finias' Red Javelin",
  10684: "Double Jump : Mothman Wings",
  10686: "Punch Damage: Shady Agent Shades!",
  10688: "Speedy & Surfboard: Cardboard Nessie",
  10694: "Punch Range & Punch Damage : Mini Minokawa",
  10714: "Punch Damage + Slowfall: Steampunk Arm",
  10718: "High Jump & Slow Fall : Grow X Rocket Wings",
  10720: "Speedy: Easter Jeepney!",
  10722: "Punch Damage : Bunny Ear Magnifying Glass!",
  10724: "Punch Range: Snipeshot",
  10726: "Build Range : Bloom Aura",
  10728: "Speedy : Home Made Butter Lamb",
  10748: "Punch Range + Build Range : One Winged Angel",
  10754: "Double Jump + Slow Fall: Helping Hand",
  10774: "Speedy + Quick Recover: Field Medics Mecha Med Scarf!",
  10780: "Punch Damage: Giving Growaxe",
  10800: "Punch Range : Cactus Cannon",
  10802: "Punch Damage: Sombrero Assault",
  10804: "Punch Range: Waay Chivo Mask",
  10806: "Double Jump : Volcanic Cape",
  10810: "Light Source + Build Range",
  10878: "Speedy: Radical Rider",
  10886: "Punch Range: Pineapple Chakram",
  10888: "Punch Damage: Giant Pineapple Pizza Paddle!",
  10890: "Speedy: Rocket Powered Pineapple Vacuum",
  10892: "Double Jump : Pineapple Aura",
  10894: "Punch Damage: Pineapple Shoulder Cannon!",
  10914: "Speedy: Pure Being",
  10922: "Punch Damage: Pegasus Lance!",
  10952: "Double Jump & Punch Range: Space Badger",
  10954: "Double Jump & Punch Range: Space Mouse",
  10956: "Double Jump & Punch Range: Space Dog",
  10958: "Double Jump & Punch Range: Space Pig",
  10960: "Double Jump & Punch Range: Space Rabbit",
  10990: "Speedy: Alien Recon Wagon",
  10994: "Punch Damage: Unknown Space Pet",
  10996: "Punch Damage: Space Rover",
  10998: "Punch Range: Suspicious Weather Balloon",
  11e3: "Punch Range: Channel G News Van",
  11006: "Punch Damage + Speedy: Soul Scythe",
  11008: "Speedy : Phoenix Armor",
  11012: "Speedy & Speedy in Water: Neptune's Chariot",
  11016: "Double Jump: Dark Assassin's Cape",
  11020: "Punch Range: Dark Assassin's Armguards",
  11028: "Speedy: Pegasus Shoes",
  11030: "Build Range : Pegasus Crown",
  11046: "Punch Damage: Hydro Cannon",
  11048: "Double Jump + Slow Fall: Summer Glider",
  11050: "Double Jump: Ultraviolet Aura",
  11052: "Punch Range: Super Duper Ice Cream Scooper",
  11078: "Cute Mutant Wonky : Punch Range",
  11080: "Cute Mutant Plonky : Punch Range",
  11082: "Cute Mutant Boogle : Punch Range",
  11084: "Punch Damage : Beowulf's Blade",
  11090: "Speedy: Mecha Med Shoes",
  11094: "Extended Punch and Build Range...",
  11116: "Punch Damage + Punch Power: Crystal Crown",
  11118: "Punch Damage: Sonic Buster Katana",
  11120: "Punch Damage : Primordial Jade Lance",
  11132: "Speedy : Noodle Bowl Hat!",
  11134: "Double Jump : Samille's Soul Abductor",
  11140: "Punch Damage: Legendary Destroyer",
  11142: "Double Jump + Speedy: Legendary Owl",
  11158: "Punch Range: Zodiac Ring",
  11162: "Punch Range: Finger Gun",
  11164: "Speedy: Rainbow Shoes",
  11168: "Speedy: Riding Cloud",
  11232: "Build Range: Ouroboros Charm",
  11238: "Double Jump : Fall Wings",
  11240: "Punch Range: Seed Gatling Gun",
  11242: "Speedy : Harvest Hood-ini",
  11244: "Punch Damage & Punch Power: Crystal of Hoa!",
  11248: "Punch Range: Staff of S'mores",
  11250: "Punch Range : Harvest Jade Hat",
  11284: "Punch Range : Paper Wasp Pet",
  11288: "Double Jump: Wyvern Wings",
  11290: "Punch Damage: Robot Lord Cape",
  11292: "Double Jump + Slowfall",
  11294: "Double-Jump: Lucid Wings!",
  11298: "Punch Power + Punch Damage: Sakura\u2019s Revenge",
  11300: "Double Jump : Neon Party Cape",
  11302: "Double Jump : Sacred Scarf",
  11306: "Punch Damage: Clam Cruiser",
  11308: "Punch Damage: Royal Clam Cruiser",
  11310: "Speedy: Trick or Treat Troll",
  11312: "Punch Range: Spider Sniper",
  11314: "Punch Damage: Cauldron Cannon",
  11316: "Punch Damage: Skull of Burning Horrors",
  11318: "Double Jump + Slow Fall: Possessing Scarf",
  11320: "Punch Range: Waay Chivo Skull",
  11324: "Punch Range: Pharaoh's Pendant",
  11326: "Punch Range : Ferryman of the Underworld",
  11350: "Double-Jump: Eagle Wings",
  11352: "Double-Jump: Star Aura",
  11354: "Speedy!: Turkey Float!",
  11356: "Speedy & Double Jump: Ameri-car",
  11358: "Punch Damage: Super Slapshot Stick",
  11378: "Black Harvest Shawl : Double Jump!",
  11380: "Punch Range : Black Bow of the Rainbow",
  11382: "Speedy: Black Radical Rollers",
  11384: "Punch Damage & Punch Range : Matrix Visor",
  11386: "Build Range : Shadow Cubes Aura",
  11438: "Punch Range : Digital Bow",
  11440: "Punch Range: Mystic Bow",
  11442: "Punch Range: Mystic Bow",
  11454: "Punch Power: Freezing Skull Mask",
  11456: "Speedy: Diamond Dog Sledge",
  11458: "Punch Damage: Santa's Super Sack",
  11460: "Punch Range: Snow Cone Pet",
  11462: "Double-Jump: Wings of Deepest Winter",
  11464: "Punch Damage: Ice Dragon Scythe",
  11466: "Punch Range: Aura Antlers",
  11468: "Speedy: Candy Cruiser",
  11478: "Double Jump: Rift Wings!",
  11480: "Double Jump: Northern Lights Aura",
  11482: "Punch Damage: Cloak of S'mores",
  11504: "Fairy Light Wings : Double Jump!",
  11506: "Double Jump & Punch Range: Mask of The Dragon",
  11508: "Double Jump & Punch Range : Royal Mask of The Dragon",
  11532: "Speedy: Radical Stage",
  11534: "Growby : Punch Range",
  11536: "Beat Box Mask: Punch Damage",
  11542: "Neon Party Yo-Yo: Punch Range",
  11544: "Partydactyl Wings: Double Jump",
  11546: "Punch Range : Mood Mask",
  11548: "Punch Range + Double Jump: Guardian Armor",
  11552: "Punch Range + Double Jump: Royal Guardian Armor",
  11554: "Double Jump & Punch Range: Bodvar!",
  11556: "Double Jump & Punch Range: Val!",
  11558: "Double Jump & Punch Range: Sam Fisher!",
  11560: "Double Jump & Punch Range: Ezio!",
  11562: "Punch Damage : Blood Dragon Pet",
  11588: "Double-Jump & Slow-Fall: Wings of Daidalos",
  11594: "Punch Range: Riding Rabbid!",
  11620: "Speedy & Cookie Hunter : Zodiac Year of the Tiger",
  11622: "Punch Range: Draconic Soul Cannon",
  11624: "Build Range: Tiger Pauldrons",
  11626: "Punch Damage + Punch Power: Mythic Tiger Crown",
  11628: "Speedy: Fireworks Feet",
  11630: "Punch Damage + Punch Power: Monkey Warrior's Staff",
  11660: "Double Jump : Shattered Wings!",
  11662: "Double Jump : Royal Shattered Wings!",
  11664: "Double Jump : Heartbreak Wings!",
  11666: "Double Jump : Golden Heartbreak Wings!",
  11668: "High Jump + Slow Fall: Heart Balloons",
  11670: "Speedy in Water & Surfboard : Swan Boat!",
  11672: "Punch Damage + Punch Range: Stained Glass Crown",
  11674: "Punch Damage: Fancy Flute!",
  11700: "Enchanted Broomstick: Speedy + High Jump",
  11704: "Punch Damage : Alpha Wolf",
  11706: "Punch Damage : Royal Alpha Wolf",
  11708: "Speedy : Superstar Sneakers",
  11710: "Punch Range : Mr. Grownopoly's Suitcase",
  11714: "Double Jump : Shamrock Shields",
  11716: "Punch Damage: Mallet of Sucelles",
  11718: "Punch Range: Harp of Aibell",
  11720: "Punch Range: Eye of Balor",
  11722: "Speedy: Rainbow Cloud Rider",
  11724: "Double-Jump & Speedy : Cauldron of the Dagda",
  11750: "Build Range + High Jump: Crescent Charm",
  11752: "Build Range + High Jump: Royal Crescent Charm",
  11760: "Build Range : Growing Guardian Armor",
  11762: "Punch Range : Growing Guardian Gauntlets",
  11764: "Punch Damage: Edison, The Lightbulb",
  11766: "Double Jump: Other Winged Angel",
  11768: "Punch Range: Fish Tank Head",
  11770: "High Jump + Slow Fall: Mechanical Assistance",
  11784: "Speedy & High Jump: Hip Hops",
  11786: "Punch Range : Soft-boiled Scepter",
  11788: "Build Range: Easter Creature",
  11790: "Double Jump: Mechanical Dove Wings!",
  11792: "Double Jump: Easter Kite Aura!",
  11814: "Punch Range : Rabbit Top Hat",
  11818: "Double Jump: Equinox Scarf!",
  11820: "Build Range : Crown of Spring",
  11822: "Build Range : Crown of Summer",
  11824: "Build Range : Crown of Autumn",
  11826: "Build Range : Crown of Winter",
  11828: "Speedy: Boots of Spring",
  11830: "Speedy: Boots of Spring",
  11832: "Speedy: Boots of Autumn",
  11834: "Speedy: Boots of Winter",
  11870: "Double Jump: Volcanic Wings",
  11872: "Punch Damage: Comida Crusher",
  11874: "Light Source: Pet Alebrije",
  11876: "Punch Range + Punch Damage: Serpent Shoulders",
  11878: "Build Range : Artist's Hair",
  11882: "Punch Range + Build Range: Neurovision",
  11884: "Punch Range + Build Range: Royal Neurovision",
  11904: "Speedy: Golden Radical Rider",
  11906: "Double Jump and Light Source : Nocturnal Crown",
  11908: "Double Jump and Light Source : Royal Nocturnal Crown",
  11988: "Double Jump & Slowfall : Pineapple Parasol",
  11990: "Punch Range : Baby Guzzler",
  11992: "Double-Jump: Pineapple Wings",
  11994: "Punch Range & Punch Damage : Pineapple of Locksley",
  12e3: "Punch Range & Build Range : Pineapple Warrior Charm",
  12014: "Build Range & Punch Range : Dal's Phasers",
  12016: "Build Range & Punch Damage: Gwyn's Heirloom",
  12018: "Grow Effect & Punch Damage: Rok's Fists",
  12020: "Build Range & Punch Range: Jankom Pog's Multi-Mitt!",
  12022: "Punch Damage: Mek'leth",
  12024: "Punch Range : Mine Lazer Drill!",
  12042: "Speedy: The Runaway",
  12050: "Speedy: Class D Loader",
  12052: "Punch Range + Punch Damage: Drednok's Chestplate",
  12102: "Punch Damage : Zero's Arms",
  12172: "Punch & Build Range : Ethereal Chains!",
  12174: "Double Jump : Pearl Butterfly Wings",
  12176: "Punch Damage: Poppin' Popsicle Pickaxe",
  12178: "Build Range: Parrot Dude!",
  12180: "Punch Range: Great Ball of Fire!",
  12182: "Build Range: Pearl Tiki Crown",
  12184: "Punch Range: Pearl Bracelet",
  12186: "Speedy & Double Jump: Phoenix Feet",
  12188: "Punch Range + Build Range: Neptune's Crown",
  12190: "Build Range: Ultraviolet Charm",
  12224: "Double Jump : Fire Chakram",
  12228: "Punch Range: Ghost Pirate Head",
  12230: "Punch Damage: Ghost Pirate Scimitar",
  12232: "Punch Damage: Neon Manta Ray",
  12234: "Double-Jump: Atlantean Wings",
  12236: "Speedy: Robe of Tentacles",
  12238: "Punch Damage: Cruisin' Crab",
  12240: "Punch Range + Build Range: Oceanaura",
  12242: "Punch Damage : bllade's Celestius!",
  12246: "Punch Range & Double Jump: Staff of Gale",
  12248: "Punch Range & Double Jump : Royal Staff of Gale",
  12268: "Speedy + Light Source: Vacation Van",
  12284: "Punch Damage: Pet Royal Guard",
  12286: "Punch Damage: Pet Pink Crocodile",
  12288: "Punch Range: Pet Punching Ghost",
  12292: "Fireproof: Anubis Pharaoh Mask",
  12294: "Fireproof: Pharaoh Mask",
  12296: "Punch Range + Build Range: Braided Golden Hair",
  12298: "Speedy: Typewriter Hat",
  12300: "Punch Range: Arm Blades",
  12302: "Punch Range + Build Range: Lightning Horns",
  12304: "Double Jump + Build Range: Owls of Athena",
  12306: "Double-Jump : DIY Wings",
  12308: "Punch Range: Eldritch Eyes",
  12342: "Punch Damage: Mageblade!",
  12344: "Speedy: Lightning Boots!",
  12346: "Speedy: Royal Lightning Boots",
  12350: "Double-Jump: Personal Storm Cloud",
  12354: "Double-Jump: Garuda Wings",
  12356: "Punch Damage: Garuda Battle Axe!",
  12368: "Punch Damage : Strange Eddie Axe!",
  12372: "Speedy & Speedy in Water: Noodle's Loaf Hat",
  12374: "Punch Damage: Mighty Legend Gauntlets",
  12376: "Double Jump : Harvest Blossom Wings",
  12378: "High Jump : Kimono of Chang'e",
  12380: "Double Jump: Astral Aura - Rabbit!",
  12382: "Punch Range: Toad King Pet",
  12384: "Punch Range : Mystical Lantern",
  12386: "Build Range + High Jump: Mooncake Paper Lanterns",
  12388: "Double Jump: Astral Aura - Dragon!",
  12390: "Double Jump: Astral Aura - Lion!",
  12392: "High Jump + Punch Damage: Oldsock's Old Mate Ricky",
  12402: "Punch Range: Waay Chivo Cannon!",
  12406: "Double Jump : Ghastly Wings!",
  12410: "Punch Range : Hands of the Mummy",
  12412: "Punch Range : Wizard's Wand",
  12414: "Double Jump: Cursed Heartbreak Wings!",
  12416: "Punch Range: Growmlin",
  12418: "Double Jump : Shawl of Shadows",
  12420: "Punch Damage: Skull Surged Veins",
  12432: "Double Jump: Master Magic",
  12434: "Double Jump & Punch Range: Royal Master Magic",
  12564: "Punch Damage: Gatling Gum!",
  12576: "Punch Range: Garuda Mask!",
  12582: "Speedy: Garuda Boots",
  12628: "Punch Range & Punch Damage: Shattered Spear",
  12630: "Double Jump & Speedy: Kanji Scarf",
  12632: "Double Jump & Speedy: Starfire Crown",
  12634: "Double Jump : EQ Aura!",
  12636: "Speedy & High Jump : Super Speeder!",
  12638: "Double Jump: Lightning Wings!",
  12640: "Double Jump: Minokawa Wings!",
  12642: "Punch Range: Growtronic Halo!",
  12644: "High Jump + Punch Range: Royal Growtronic Halo!",
  12646: "Double Jump & Punch Range : Altair!",
  12648: "Double Jump & Punch Range : Eivor!",
  12650: "Double Jump & Punch Range : Bayek!",
  12656: "Build Range: Pontianak Pet",
  12658: "Punch Damage: Fist of Vengeance",
  12834: "Punch Range + Build Range: Cape of Dunes",
  12836: "Punch Range + Build Range: Royal Cape of Dunes",
  12842: "Double-Jump: Sgt. Stuffins' Wings",
  12846: "Punch Range: Star Spangled Shield",
  12848: "Double Jump: Stars and Stripes Cape",
  12850: "Punch Damage : Growtronic Food Replicator",
  12856: "Double-Jump: Noir American Eagle Wings",
  12858: "Build Range: Black Ultraviolet Charm",
  12860: "Punch Range: Black Neon Party Yo-Yo",
  12862: "Punch Damage: Scepter of Shadows",
  12864: "Double Jump: Matrix Trenchcoat",
  12866: "Double Jump & Punch Range : Street Dog",
  12868: "Double Jump & Punch Range : Street Rabbit",
  12870: "Punch Range: Candy Cane Bow",
  12872: "Double-Jump: Red Panda Spirit",
  12874: "Double-Jump: Royal Red Panda Spirit",
  12876: "Punch Range: Royal Winter Seal Pet",
  12878: "Speedy: Snowboard!",
  12880: "Punch Damage: Freezing Fists",
  12882: "Speedy: Ursal Hood!",
  12884: "Punch Damage + Punch Power: Candle Crown",
  12886: "Punch Range & Punch Damage : Icicle Lance",
  12888: "Speedy & Build Range: Boots of Deepest Winter",
  12890: "Speedy: Riding Gavle Goat",
  12892: "Double Jump: Snow Monarch's Mantle!",
  12958: "Punch Damage + Punch Power: Infinity Crown",
  12990: "Punch Power + Punch Damage: Disco Fever",
  12992: "Punch Damage + Punch Range: Greased Lightning Guitar",
  12994: "Punch Damage : Rave Cap",
  12996: "Double Jump : Aluminiwings!",
  13002: "Double Jump : Sprinkle Jetpack!",
  13022: "Double Jump + Slowfall: Scarf of Chains",
  13024: "Double Jump + Slowfall: Royal Scarf of Chains",
  13050: "Punch Damage + Punch Power: Mythic Vermillion Crown",
  13058: "Speedy + Punch Range: Riding Nian",
  13060: "Punch Range + Punch Damage: Lunar Drum",
  13062: "Double-Jump: Firework Wings",
  13064: "Speedy & Cookie Hunter : Zodiac Year of the Rabbit",
  13068: "Double Jump & Speedy: Draconic Crown",
  13076: "Build Range: Wujing's Beads",
  13104: "Speedy & High Jump: Boosted Boots",
  13106: "Double Jump : Wings of Glory!",
  13108: "Double Jump : Royal Wings of Glory!",
  13112: "Double Jump : Dynamite Sparks",
  13114: "Punch Damage : Stained Glass Scepter",
  13116: "Punch Damage : Crimson Thief Mask",
  13118: "Free Hugs : Bear That Cares",
  13120: "Speedy: Centaur Legs",
  13136: "Punch Damage : Golden Stained Glass Scepter",
  13140: "Double Jump : Cotton Candy Cape",
  13162: "Speedy & Double Jump : Slopestyle Bike",
  13164: "Speedy & High Jump : Iroquois Helmet",
  13168: "Quick Recover & Build Range: Pet Chorizo",
  13188: "Punch Range: Microphone Madness",
  13190: "Punch Range & Punch Damage : Dagger of Time",
  13196: "Double Jump & Punch Range: Rabbid Buddy",
  13220: "Light Source : Aurora and Igniculus",
  13228: "Double Jump : Archangel Wings!",
  13258: "Speedy + High Jump: Mean Machine!",
  13260: "Speedy + High Jump + HIGH ROLLIN': Royal Mean Machine!",
  13264: "Speedy: Riding Rhino",
  13266: "Double-Jump: Scarlet Macaw Wings",
  13268: "Double Jump : Jellyfish Trio",
  13322: "Speedy + Punch Range: The Oillipheist",
  13324: "Speedy : Werewolf Hood of Ossory",
  13326: "Punch Range: Shamrock Staff!",
  13328: "Double-Jump & Speedy: Rainbow Charm",
  13330: "Punch Range: Midas Touch",
  13332: "Punch Range: Corned Beef Drum Shotgun",
  13334: "Speedy: Blingin' Board",
  13366: "Punch Damage + Punch Range: Carrot Lance",
  13370: "High Jump & Slow Fall: Big Fluffin' Giga-Ears!",
  13372: "Double Jump: Easter Viking Cape!",
  13394: "Build Range + Punch Range: Showman's Mantle",
  13396: "Punch Damage + Double Jump: World Owner Blingin' Chain!",
  13398: "Punch Damage + Double Jump + Royal Rainbows: Royal World Owner Blingin' Chain!",
  13402: "Build Range : Sgt. Stubs",
  13406: "Speedy: Hype Train",
  13408: "Double Jump + Slowfall : Angelic Aura!",
  13410: "Punch Range + Punch Damage : Healing Beam!",
  13412: "High Jump + Double Jump + Slowfall: Action Hero Helicopter",
  13414: "High Jump + Double Jump + Slowfall: Royal Action Hero Helicopter",
  13418: "Golden Fairy Light Wings : Double Jump!",
  13422: "Speedy: Chili Con Charme",
  13424: "Punch Range + Build Range: Aztec Crown",
  13426: "Build Range + Card Battle Health: Avocado Advocate",
  13428: "Volcanic Pauldrons: Fireproof + Punch Damage",
  13430: "Aquatic Volcanic Pauldrons: Fireproof + Punch Damage",
  13432: "Aquatic Volcanic Cape: Double Jump",
  13434: "Aquatic Volcanic Wings: Double Jump",
  13458: "Double Jump + Ghastly: Spirit Wings",
  13460: "Double Jump + Ghastly: Royal Spirit Wings",
  13484: "Punch Damage: Black Tie Baller Cane",
  13486: "Punch Damage + Punch Range : Pineapple Bussin' Sword!",
  13488: "Punch Damage + Punch Range : Kiwi Bussin' Sword!",
  13490: "Punch Damage + Punch Range : Papaya Bussin' Sword!",
  13492: "Punch Damage + Punch Range : Watermelon Bussin' Sword!",
  13494: "Punch Damage + Punch Range : Dragon Fruit Bussin' Sword!",
  13496: "Punch Damage : Porcupineapple Pair",
  13498: "Punch Damage + Speedy: Fruit Brigade",
  13500: "Double Jump : Dragon Fruit Dragon",
  13552: "Punch Range: Mighty Anchor",
  13554: "Punch Range: Royal Mighty Anchor",
  13564: "Speedy: Fabulous Ride",
  13566: "Speedy in Water + Punch Damage: Neptune's Armor",
  13572: "Fireproof + Punch Range: Phoenix Sickles",
  13578: "Punch Range : Pearl Sparkled Shield",
  13580: "Punch Damage + Punch Power : Pearl Shark Crown",
  13604: "Speedy & Surfboard : Wind Surfer!",
  13606: "Punch Damage: Ultra Violet Sword",
  13608: "Double Jump: Leaf Wings",
  13610: "Slow Fall: Leaf Propeller",
  13632: "Punch Range + Build Range: Soulbinder",
  13638: "Punch Damage + Punch Range: Lembuswana Trident!",
  13642: "Speedy + Punch Range: Myhtical Lembuswana",
  13644: "Speedy : Scarlet Rider's Bike",
  13680: "Fireproof : Eldritch Flame Aura",
  13682: "Fireproof",
  13684: "Speedy: Riding Toilet",
  13686: "High Jump + Fireproof : Scarf of Prometheus",
  13688: "Punch Damage + Punch Range: School Bag",
  13692: "Double-Jump : Wings of Dune",
  13694: "Slowfall: Yellow Umbrella",
  13710: "Punch Damage + Punch Range: Dark Magic Katana!",
  13712: "Punch Range : Dirt Lord's Scepter",
  13714: "Double Jump & Speedy & Light Source : Hyperlight Wings",
  13716: "Light Source + Double Jump + Speedy: Soundwave Helm",
  13718: "Light Source + Double Jump + Speedy: Royal Soundwave Helm",
  13824: "Speedy + Punch Damage: Aurorasaurus Rex",
  13826: "Speedy + Punch Damage: Royal Aurorasaurus Rex",
  13828: "Punch Damage : Soul Harvester's Scythe",
  13834: "Lightsource: Koi Lantern Kite",
  13836: "Double Jump: Lion Dancer Cape - Red!",
  13838: "Double Jump: Lion Dancer Cape - Golden!",
  13840: "Double Jump: Lion Dancer Cape - Green!",
  13892: "Double Jump & Punch Range : Basim!",
  13894: "Double Jump & Punch Range : Connor!",
  13896: "Double Jump & Punch Range : Kassandra!",
  13898: "Double Jump + Card Battle Health: Petals of Purity",
  13900: "Double Jump + Card Battle Health: Petals of Purity",
  13930: "High Jump + Speedy + Punch Range : Cosmic Force!",
  13932: "Light Source + Punch Damage: Crystal Crown",
  13934: "Punch Range + Build Range : Crack-a-lackin Kraken",
  13936: "High Jump + Double Jump + Slowfall: Soaring Beast!",
  13938: "Lightsource + Double-Jump: Soulforge Wings",
  13940: "Speedy: Synthwave Shoes!'",
  13942: "Speedy + High Jump : Tornado Aura",
  13960: "Double Jump : Soaring Set Squares",
  13962: "Punch Range: Creepy Chocolatier's Cane",
  13964: "Punch Range: Dark King's Crown",
  13966: "Speedy: Monster Koach",
  13968: "Double Jump + Fireproof: Scorched Wings",
  13970: "Punch Damage : Spooky Stained Glass Scepter",
  13998: "Orge skin: Stinky Orge Ears",
  14002: "Speedy : Cereal Thriller",
  14004: "Double Jump + Light Source: Bloodmoon Wings",
  14006: "Double Jump + Light Source: Royal Bloodmoon Wings",
  14010: "Punch Range: Greatest Swordsman's Third Blade",
  14018: "Punch Damage: Greatest Swordsman's Dual Wield",
  14022: "High Jump & Slow Fall: Black Big Fluffin' Giga-Ears!",
  14024: "Speedy: Black Blingin' Board",
  14026: "Punch Damage: Ultraviolet Sword",
  14028: "Double Jump: Shadow Soul",
  14046: "Punch Damage + Punch Range: Feathered Polearm",
  14048: "Speedy + High Jump: Floating Throne",
  14050: "Punch Damage + Punch Range: Band Leader's Baton",
  14052: "Double Jump + Speedy: Feathered Scarf",
  14068: "Speedy + Double Jump: Beastformer!",
  14070: "Speedy + Double Jump: Royal Beastformer!",
  14072: "Punch Range : Axe of Ragnarok",
  14076: "Speedy : Chilled Chucks",
  14078: "Light Source & Fireproof : Crown of S'mores",
  14082: "Punch Range : Freeze Ray",
  14084: "Punch Damage + Punch Range: Growch Biceps",
  14086: "Double Jump + Punch Damage: Infinity Aura",
  14088: "Build Range & Punch Range : Mantle of Deepest Winter",
  14090: "Punch Damage & Punch Range : Missile Toad Pet!",
  14092: "Punch Range + Punch Damage : Snowglobe Staff",
  14104: "Frostbite : Ice King's Crown",
  14144: "Light Source: Sparkling Sticks",
  14146: "Double Jump + Punch Range: Astral Crest",
  14148: "Double Jump + Punch Range: Royal Astral Crest",
  14152: "Speedy & Punch Range: Party Wagon",
  14154: "Punch Range: Confetti Popper",
  14156: "Build Range + Punch Range: Disco Head",
  14158: "Punch Damage + Punch Range : Crabbitz's Golden Crab Claw",
  14160: "Punch Range : erwinher's Saijo O Wazamono!",
  14188: "Speedy & Cookie Hunter : Zodiac Year of the Dragon",
  14190: "Speedy + High Jump: Draconic Spirit Mount",
  14192: "Fireproof + Light Source : Fireworks Mohawk",
  14194: "Punch Damage + Punch Power: Mythic Azure Crown",
  14196: "Double Jump + Punch Range: Raijin's Taiko",
  14220: "Speedy + Punch Range: Rocket Lance",
  14222: "Speedy + Punch Range: Royal Rocket Lance",
  14232: "Double-Jump: Mobile Suit Wings",
  14234: "Double-Jump: Golden Mobile Suit Wings",
  14236: "Punch Range: Harp of Love",
  14238: "Double Jump & Slowfall : Lace Parasol",
  14240: "Lucky in Love & Punch Range & Punch Damage : Pet Mech Robot",
  14258: "Punch Damage + Punch Range: Dual Spears of Diarmuid",
  14260: "Speedy + Surfing: Enbarr, The Flowing Mane",
  14262: "Build Range + Light Source: Hair of Fionn",
  14264: "Speedy + Surfing: Merrow's Tail",
  14266: "Double Jump + Light Source: The Enfield!",
  14278: "Punch Range + Light Source : Student Hero Glove",
  14288: "Double Jump + Light Source: Celestial Tendrils",
  14290: "Double Jump + Light Source: Royal Celestial Tendrils",
  14292: "Punch Damage + Punch Range: Bullfrog",
  14294: "Night Vision: Captain Laserhawk's Eye",
  14298: "Punch Damage + Light Source: Jade's Dai-Jo Staff",
  14300: "Speedy in Water + Surfing: Mecha Sharkjira",
  14302: "Punch Damage + Punch Range: Qays & Layla",
  14304: "Speedy + Light Source : Sargon's Bandolier",
  14306: "Punch Damage : Cpatin Laserhawk's Arm!",
  14334: "Speedy + High Jump: Growtronic Glider",
  14336: "Speedy + High Jump: Royal Growtronic Glider",
  14338: "High Jump + Slow Fall: Balloon Backpack!",
  14340: "High Jump: Bunny Mouth",
  14342: "Build Range: Hatched Dancer",
  14344: "Speedy + Punch Range: Parade Float",
  14346: "Punch Range +  Punch Damage : Smashin' Pot",
  14380: "Punch Damage: Fierce Wingman Blades",
  14390: "Double Jump : Fierce Wingman Wings",
  14414: "Extra Blocks : Galaxy Skin",
  14416: "Extra Gems or Blocks : Angel and Devil",
  14418: "Punch Damage + Punch Range: Buster Brush",
  14422: "High Jump + Slow Fall : Heli-Cap-tor",
  14494: "Light Source and Fireproof: Volcanic Crown",
  14496: "Light Source and Fireproof: Aquatic Volcanic Crown",
  14506: "Fiesta Cape: Double Jump",
  14518: "Fire Hose + Punch Range: Classy Comic's Acid Flower",
  14522: "Comic Makeup: Classy Comic's Smile",
  14546: "Build Range + Punch Range: Horned Crown",
  14548: "Build Range + Punch Range: Royal Horned Crown",
  14550: "Double-Jump : Dragon Fruit Dragon Wings",
  14552: "Double Jump : Kiwi Jetpack!",
  14554: "Punch Range + Punch Damage : Mixed Fruit Bender",
  14556: "Speedy in Water & Surfboard: Papaya Surfboard",
  14558: "Punch Range + Punch Damage : Watermelon Chunkzooka",
  14566: "Double Jump : Majestic Pineapple Cape",
  14580: "Speedy + High Jump: Pearl Treasured Octopus",
  14582: "Fireproof + Punch Range: Burning Pearl Spinner",
  14584: "Curse of the Pink Pearl : Pearl Skin",
  14586: "Build Range + High Jump: Primal Spirit",
  14588: "Build Range + High Jump: Royal Primal Spirit",
  14596: "Double Jump : Beach Aura",
  14600: "Fireproof + Punch Range: Phoenix Mantle",
  14602: "Fireproof : Seaside Sun Hat",
  14604: "Double Jump & Light Source : Ultraviolet Wings",
  14608: "Punch Damage : Crab Claws",
  14612: "Double Jump : Crab Shell",
  14620: "Speedy in Water : Swimming Goggled",
  14622: "Punch Range + Punch Damage: Arcane Armor",
  14624: "Punch Range + Punch Damage: Royal Arcane Armor",
  14628: "Speedy & Build Range: Celestial Belt!",
  14630: "Punch Damage + Punch Range: Lightning Lord's Trousers",
  14632: "Double Jump + Night Vision : Wings of Ahool",
  14664: "Build Range + High Jump: Aura of Zen",
  14692: "Punch Damage: Corrupted Blade",
  14694: "Speedy in Water + Double Jump : Cloak of the Manta Ray",
  14696: "Punch Range : Crystal Ball",
  14698: "Speedy + High Jump: Riding Axebeak",
  14700: "Speedy: FrEAkR's Tormented Grasp",
  14702: "Build Range: Ooopsi's Ancient Lich",
  14706: "Punch Damage : ChiggaLam's Hachimaki",
  14708: "Punch Range + Punch Damage: sSpark's Paintin' Backpack",
  14710: "Punch Damage : Misthios' Hugo",
  14720: "Double Jump + Speedy: CyberCycle",
  14722: "Double Jump + Speedy: Royal CyberWings",
  14764: "Punch Damage : Blade of Revolt",
  14794: "High Jump + Slow Fall : Axed Tree",
  14796: "Punch Range & Punch Damage : Scarecrow's Chains!",
  14798: "Speedy + High Jump : Soaring Cropduster",
  14800: "Double Jump : Twilight Aura!",
  14818: "Punch Damage + Punch Range : Muscle Minigun",
  14820: "Punch Damage + Punch Range : Royal Muscle Minigun",
  14828: "Speedy + Speedy in Water: Serpentail",
  14830: "Double Jump + Build Range: Cursed Stone Chestplate",
  14832: "Build Range + Punch Damage : Incognito Hat",
  14834: "Punch Damage + Punch Range : Primal Bow",
  14836: "Double Jump & Speedy : Galaxy Cloak",
  14838: "Build Range + Punch Damage : Reality Visor",
  14840: "Speedy + High Jump : Solar Surfer",
  14860: "Punch Range + Slow Fall : Bloated Bullfrog Balloon",
  14862: "Light Source + Fireproof: Candlewick's Hair",
  14864: "Punch Damage: Count Duckula",
  14866: "Double-Jump: Maniacal Mobile Suit Wings",
  14868: "High Jump + Speedy: Pumpkin Carriage",
  14886: "Punch Range: Musical Maestro",
  14888: "Punch Range: Royal Musical Maestro",
  14912: "Build Range + Light Source: Celebration Charm",
  14914: "Punch Range + Punch Damage: Mighty Eagle",
  14916: "High Jump + Punch Range: Pvt. Stuffins' Pet",
  14918: "Speedy + Light Source: Ridin' Truck",
  14960: "Punch Damage + Punch Range: Pet Stealth Mech Robot",
  14964: "Punch Damage + Punch Range: Dual Obsidian Spears",
  14966: "Build Range + Light Source: Neon LED Mask",
  14982: "Punch Damage + Punch Range: Moon Greatsword",
  14990: "Double Jump + Light Source : Augmented Wings",
  14992: "Double Jump + Light Source: Royal Augmented Wings",
  14994: "Speedy + Light Source: Diamond Sparkling Sneakers",
  15018: "Speedy + High Jump: Carousel Horse",
  15020: "Double Jump + Slow Fall: Holiday Lights Scarf",
  15022: "Punch Range + Punch Damage: Fist of Infinity",
  15078: "Slowfall: Aurora Robe",
  15080: "Punch Damage: Icy Daggers of Deepest Winter",
  15082: "Extra Blocks: Winter Wishing Star",
  15104: "Double Jump + Light Source : Wings of Virtue",
  15106: "Double Jump + Light Source : Royal Wings of Virtue",
  15116: "Light Source: Grow Cake Suit",
  15118: "Punch Damage + Punch Range: Party Drumsticks",
  15120: "Speedy + Light Source: Self Balancing Scooter",
  15122: "Punch Range + Punch Damage: Loki's Scepter",
  15124: "Build Range + Light Source: OmriTheBest's Brain",
  15148: "Speedy & Cookie Hunter : Zodiac Year of the Snake",
  15152: "Speedy + High Jump : Fireworks Cart",
  15154: "Punch Damage + Punch Power: Mythic Tortoise Charm",
  15156: "Build Range + Speedy: Pipa Jing's Instrument",
  15178: "Punch Range: Bubble Wand",
  15180: "Punch Range : Dragonhunter's Shield",
  15182: "Punch Damage: Dragonhunter's Blade",
  15184: "Punch Range + Punch Damage: Dragonhunter's Dual Wield",
  15188: "Build Range: Angelic Circlet",
  15190: "Punch Damage + Punch Range: Golden Sparkling Mallet",
  15192: "Punch Range + Light Source: Good Witch's Wand",
  15194: "Build Range: Lovey Dovey Mantle",
  15196: "Double Jump + Speedy: Rose Cape",
  15198: "Punch Damage + Punch Range: Sparkling Mallet",
  15212: "High Jump + Surfing + Speedy: Shiftcruiser",
  15214: "High Jump + Surfing + Speedy: Royal Shiftcruiser",
  15230: "Extra Gems: Anomaly Aura",
  15232: "Double Jump + Slow Fall: Colorful Silk Scarf",
  15234: "Punch Range + Punch Damage : Cu Chulainn's Mythical Lance",
  15236: "Double Jump : Ladybug Shell",
  15238: "Double Jump + Slow Fall : Phantom Queen's Girdle",
  15276: "Punch Damage: Ash's Blade",
  15278: "Light Source: Discoball Companion",
  15280: "Double Jump + Speedy in Water + Light Source: Francis, The Ray of Light",
  15284: "Double Jump + Punch Range: Nix",
  15286: "Speedy + Punch Range: SWAT Truck",
  15288: "Double Jump & Punch Range: Edward",
  15290: "Double Jump & Punch Range: Yasuke",
  15316: "Phoenix Skin : Ash's Bandana and Beak",
  15336: "Double Jump + Punch Range : Captain Bark",
  15338: "Double Jump + Punch Range : Royal Captain Bark",
  15344: "Punch Range : Robo Shark!",
  15372: "Build Range: Cheerful Pom-Poms",
  15374: "Card Battle Health + Punch Range: Healing Antennae",
  15378: "Sparkles: Sparkling Dress",
  15380: "Double Jump : Wings of Gaia",
  15392: "Double Jump: Crepe Cape",
  15394: "Punch Damage + Punch Range: Flying Bell",
  15396: "Speedy + High Jump: Pogo Stick",
  15398: "Speedy: Riding Bilby",
  15400: "Punch Range: Carrot Boomerang",
  15412: "Punch Range: Nature's Wrath",
  15414: "Punch Range: Royal Nature's Wrath",
  15416: "Double Jump + Light Source : Constellation Wings",
  15432: "Punch Range + Punch Damage : Volcanic Cannon",
  15434: "Punch Range + Punch Damage : Aquatic Volcanic Cannon",
  15456: "Speedy + Punch Range: Dragon Fruit Bow Rider",
  15458: "Punch Damage + Punch Range: Kiwi Khopeshes",
  15460: "Double Jump : Mixed Fruit Wings",
  15462: "Punch Damage + Punch Range: Papaya Gatling Gun",
  15466: "Double Jump : Watermelon Fidget Spinner Wings",
  15500: "Punch Damage + Punch Range: Great Pink Jawbreakers",
  15502: "Punch Range + Build Range: Ghost Pirate Charm",
  15504: "Punch Damage + Punch Range: Riffstorm",
  15506: "Punch Damage + Punch Range : Royal Riffstorm",
  15514: "Punch Range + Punch Damage : Mechasaurus Rex",
  15516: "Speedy + Build Range: Bek and Cal",
  15518: "Punch Range + Light Source: Lantern's ChronoReaper",
  15520: "Build Range + Punch Range: Neptune's Pendant",
  15522: "Double Jump : Occean's Eternal Wake",
  15524: "High Jump + Slow Fall: Phoenix Paraglider",
  15536: "Punch Range + Build Range: Deck of Cards",
  15538: "Punch Range + Build Range: Royal Deck of Cards",
  15548: "Double Jump : Dragonfly Wings",
  15550: "Double Jump : Royal Dragonfly Wings",
  15558: "Punch Range : Webbed Warrior Gloves",
  15568: "High Jump: Garuda Mount",
  15570: "Speedy: Nagini Mount",
  15574: "Punch Range + Punch Damage: Scythed Hero Scythes",
  15592: "Punch Range + Card Battle Health : 14DEViL's Friendly Doggy Leash",
  15594: "Punch Range + Punch Damage : chat's Moeru Blade",
  15596: "Double Jump + Punch Range : uzxi's Cultist Locket",
  15606: "Punch Range + Slow Fall : Growmoji's Little Partner",
  15608: "Speedy + Build Range : Links' Mugunghwa",
  15612: "Extra Blocks : Kuwii's Tutelar",
  15614: "Punch Range + Punch Damage : NewWool's Whip of Knit",
  15618: "High Jump + Punch Range : Guardian Charm",
  15620: "Speedy : Riding Soapbar",
  15652: "Speedy + High Jump : Harvest Broomstick",
  15654: "Double Jump : Starry Night Aura!",
  15674: "High Jump + Speedy : Battalion Chestplate",
  15676: "High Jump + Speedy : Royal Battalion Chestplate",
  15690: "High Jump + Slow Fall: Storm Crown",
  15692: "High Jump + Slow Fall: Royal Storm Crown",
  15694: "Double Jump + Speedy : Bone Bike",
  15696: "Double Jump + Punch Range : Heavy Artillery",
  15698: "High Jump + Punch Range: Justice Lens",
  15700: "Punch Range + Punch Damage: Pop Idol's Shin-kal",
  15702: "Double Jump + Slow Fall: Puppet Master",
  15718: "Double Jump: Astral Aura - Black Cat!",
  15722: "Speedy + High Jump: Pop Demon's Riding Tiger",
  15724: "Punch Damage + Punch Range: Ring Lord's Mace",
  15726: "Double Jump + Slow Fall: Unhelpful Hand",
  15730: "-",
  15766: "Punch Damage + Punch Range: Fists of the Undercity",
  15768: "Punch Damage + Punch Range: Royal Fists of the Undercity",
  15776: "Punch Damage + Punch Range: Condiment Blasters",
  15778: "Punch Range + Punch Damage : Cornucopia Cannon",
  15780: "Double Jump : Firecracker Wings",
  15782: "Speedy + Double Jump : Ridin' Sgt. Stuffins'",
  15788: "Punch Damage : Giant Turkey Leg",
  15796: "Punch Range : Black Crystal Ball",
  15798: "Double Jump & Speedy: Blackfire Crown",
  15800: "Double Jump & Light Source : Black Ultraviolet Wings",
  15826: "Double Jump + Light Source : Wings of Infinity",
  15840: "Punch Range + Double Jump: Maverick Armor",
  15842: "Punch Range + Double Jump: Royal Maverick Armor",
  15850: "Double Jump & Speedy & Light Source : Golden Hyperlight Wings",
  15852: "Double Jump + Skating : Me11e's Snowshine",
  15854: "Speedy + High Jump : Riding Hot Chocolate",
  15858: "Punch Damage + Light Source: Staff of the North Star",
  15880: "Light Source + Punch Range: Furious Eye",
  15882: "Light Source + Punch Range: Royal Furious Eye",
  15886: "Speedy: Bumper Car",
  15888: "Punch Damage + Punch Range: Battlegrid Discs",
  15890: "Double Jump + Punch Damage: Beatmaster Aura",
  15892: "Light Source: Selfie Stick",
  15894: "Punch Range : Portable Party",
  15910: "Punch Damage + Punch Range: Draconic Guardian",
  15912: "Light Source + Punch Damage: Fists of Iron",
  15914: "Speedy & Cookie Hunter : Horse Zodiac Medallion - 2026",
  15916: "Speedy + Light Source: Nezha's Wheels",
  15934: "Speedy + Double Jump : Cumulus Cloud",
  15936: "Speedy + Double Jump : Royal Cumulus Cloud",
  15944: "Double Jump : Ribbon Wings",
  15946: "Double Jump : Golden Ribbon Wings",
  15948: "Punch Damage + Punch Range: Angelic : Hair Longbow",
  15966: "Punch Range + Punch Damage : Clown Pirate Knives",
  15968: "Permanent Smile : Clown Pirate Makeup",
  15980: "Double Jump : Eclipse Wings",
  15982: "Double Jump : Royal Eclipse Wings",
  15984: "Double Jump : Total Eclipse Wings",
  15992: "Double Jump & Punch Range : Space Cat",
  15994: "Build Range + Speedy : Feathers of Fate",
  15996: "Speedy : Rainbow Ride",
  15998: "Punch Range: White Elephant Mount",
  16012: "Double Jump + Slow Fall : Turbine Wings",
  16016: "Speedy + High Jump: The Prince's Scarf",
  16028: "Punch Range : Priya's Chakram",
  16038: "Speedy in Water + Surfing: Behellmouth",
  16040: "Punch Damage + Punch Range: Grand Minimus Magic",
  16048: "Double Jump + Punch Range: Orion",
  16050: "Punch Damage + Punch Range : Eldritch Spawn",
  16052: "Punch Damage + Punch Range : Royal Eldritch Spawn",
  16060: "Build Range: Easter Clouds",
  16062: "Build Range: Hair of Eostre",
  16064: "Punch Range: Pancake Flipper",
  16076: "Light Source: Just Dance Filter",
  16088: "Punch Range + Punch Damage : Bandage Cannon",
  16090: "Speedy + Climbing : Muni's Caspiro",
  16092: "Speedy + High Jump: Spring-loaded Shoes",
  16124: "Punch Range + Punch Damage: Fusion  Blades",
  16126: "Punch Range + Punch Damage: Royal Fusion  Blades",
  16134: "Double Jump + Light Source : Alebrije Wings",
  16136: "Punch Damage + Speedy: Volcanic Gauntlets",
  16138: "Punch Damage + Speedy: Volcanic Gauntlets",
  16148: "Build Range + Light Source: Enchanted Forest Aura",
  16150: "Punch Range + Build Range: Architect's Gate",
  16152: "Punch Range + Build Range: Royal Architect's Gate",
  16174: "High Jump + Slowfall: Kiwi Umbrella",
  16176: "Punch Range + Punch Damage : Watermelon Axe",
  16178: "Speedy: Papaya Pod Racer",
  16180: "Double Jump + Light Source: Dragon Fruit Armor",
  16210: "Punch Range: Magic Pearls",
  16212: "Double Jump + Light Source: Mantle of Pearl",
  16214: "Punch Range + Punch Damage: Riding Pearl Golem",
  16216: "Double Jump + Speedy : Cloak of Chaos",
  16218: "Double Jump + Speedy : Royal Cloak of Chaos",
  16228: "Punch Range + Punch Damage: Neptune's Gauntlet",
  16230: "Double Jump + Punch Range: Noble Phoenix",
  16232: "Punch Range + Punch Damage: Sharkzooka",
  16234: "Build Range + Light Source: Ultraviolet Crown",
  16236: "Speedy in Water + Surfing: Whirlpool",
  16248: "Punch Range + Punch Damage: Pop Rebel's Gok-Do",
  16258: "Punch Damage : Immortal Swordfish Sword",
  16262: "Double Jump: Immortal Da Vinci Wings",
  16264: "Speedy in Water: Immortal Alaskan King Crab Crown",
  16268: "Double Jump + Slow Fall : Riding Robot",
  16270: "Double Jump + Slow Fall : Royal Riding Robot",
  16278: "Punch Damage + Punch Range: Divine Astras",
  16280: "Punch Range + Build Range: Naga Raja Mantle",
  16304: "Punch Damage + Punch Range: Berserker Claws",
  16306: "Punch Damage + Punch Range: Royal Berserker Claws",
  16308: "Punch Damage + Punch Range: Parade Leader's Baton",
  16314: "Double Jump + Slow Fall: Spiezels' Galactic Scarf",
  16316: "Double Jump + Speedy + Light Source: swiftpie's Aura-Mantle",
  16340: "Night Vision : Immortal Night Vision Goggles",
  16360: "Punch Damage + Punch Range: Farmer Aura",
  16362: "Double Jump + Light Source : Halo of Autumn Leaves!",
  16364: "Double Jump + Build Range: Mantle of Corn",
  16366: "Speedy: Sheep Chariot",
  16384: "Build Range + Punch Range: Shadow-You",
  16386: "Build Range + High Jump: Domination Armor",
  16388: "Build Range + High Jump: Royal Domination Armor",
  16396: "Punch Damage + Punch Range : Atom Constructs",
  16398: "Punch Range + Punch Damage: Lightning Nunchucks",
  16400: "Punch Range + Punch Damage: Mecha Tank",
  16402: "Build Range + Double Jump : Pariah's Shawl",
  16404: "Double Jump + Climbing : Super Stingers",
  16408: "Double Jump + Build Range: Winged Hair",
  16426: "Punch Damage: Immortal Pickaxe",
  16428: "Punch Damage: Immortal Sonic Buster Katana",
  16434: "Punch Damage + Punch Range: Blades of Athena",
  16436: "Punch Damange + Punch Range: Helmet of Horrors",
  16444: "Double Jump",
  16574: "Speedy: Immortal Growboard",
  16576: "Double Jump: Immortal Razor Wings"
};

// server/playmods/equipment.ts
var hasRaymanFist = (a) => a.inventory.some((s) => s.equipped && s.count > 0 && s.itemId === 5480);
var hasEnhancedDigging = (a) => equippedAbilities(a).damage.length > 0 || activeMods(a).some((m) => m.punchDamage);
function equippedAbilities(a) {
  const r = { damage: [], punchRange: [], buildRange: [], doubleJump: [], speedy: [], highJump: [], hover: [] };
  for (const slot of a.inventory) {
    if (!slot.equipped || slot.count <= 0) continue;
    const id = slot.itemId;
    const mods = WEARABLE_MODS_BY_ITEM[id] || [];
    if (PUNCH_DAMAGE_IDS.has(id) || mods.includes("Punch Damage")) r.damage.push(id);
    if (PUNCH_RANGE_IDS.has(id) || mods.includes("Punch Range")) r.punchRange.push(id);
    if (BUILD_RANGE_IDS.has(id) || mods.includes("Build Range")) r.buildRange.push(id);
    if (DOUBLE_JUMP_IDS.has(id) || mods.includes("Double Jump")) r.doubleJump.push(id);
    if (SPEEDY_IDS.has(id) || mods.includes("Speedy")) r.speedy.push(id);
    if (HIGH_JUMP_IDS.has(id) || mods.includes("High Jump")) r.highJump.push(id);
    if (HOVER_IDS.has(id) || mods.includes("Slow Fall")) r.hover.push(id);
  }
  return r;
}

// server/gamePacket/dye-color.ts
var DYE_STEPS = {
  r: [32, -16, -16],
  g: [-16, 32, -16],
  b: [-16, -16, 32],
  k: [-32, -32, -32],
  clean: [32, 32, 32],
  lensClean: [-32, -32, -32]
};
var DYE_SPEC = {
  // Hair Dye (Bathtub 230 / 6158). 3830 = Shampoo.
  3822: ["hair", "r"],
  3824: ["hair", "g"],
  3826: ["hair", "b"],
  3828: ["hair", "k"],
  3830: ["hair", "clean"],
  // Eye Drops (Mirror 5468 / Dragon Mirror 7740). 5466 = Eye Cleaning Solution.
  5458: ["drops", "r"],
  5460: ["drops", "g"],
  5462: ["drops", "b"],
  5464: ["drops", "k"],
  5466: ["drops", "clean"],
  // Contact Lens (same mirrors). 6768 = Lens Cleaning Solution.
  6760: ["lenses", "r"],
  6762: ["lenses", "g"],
  6764: ["lenses", "b"],
  6766: ["lenses", "k"],
  6768: ["lenses", "lensClean"]
};
var DYE_CLEANERS = /* @__PURE__ */ new Set([3830, 5466, 6768]);
var DYE_DEFAULT_COLOR = {
  hair: 4294967295,
  drops: 4294967295,
  lenses: 255
};
function clampChannel(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}
function normalizeDyeColor(kind, raw) {
  if (raw === void 0 || raw === 0 || raw === 4294967295) return DYE_DEFAULT_COLOR[kind];
  return raw >>> 0;
}
function resolveDyeColor(kind, currentColorRaw, step) {
  const currentColor = normalizeDyeColor(kind, currentColorRaw);
  const [dr, dg, db] = DYE_STEPS[step];
  const a = currentColor & 255;
  const r = clampChannel((currentColor >>> 8 & 255) + dr);
  const g = clampChannel((currentColor >>> 16 & 255) + dg);
  const b = clampChannel((currentColor >>> 24 & 255) + db);
  const nextColor = (b << 24 | g << 16 | r << 8 | a) >>> 0;
  return { currentColor, nextColor, alreadyAtTarget: nextColor === currentColor };
}
function packEyeDye(whitesRaw, pupilsRaw) {
  const w = quantizeDyeColor(normalizeDyeColor("drops", whitesRaw));
  const p = quantizeDyeColor(normalizeDyeColor("lenses", pupilsRaw));
  return (w & 1023 | (p & 255) << 11 | (p >>> 8 & 15) << 20 | (w >>> 10 & 3) << 26) >>> 0;
}
function quantizeChannel(v) {
  return 255 - (v & 255) >> 4;
}
function quantizeDyeColor(c) {
  return quantizeChannel(c >>> 8) | quantizeChannel(c >>> 16) << 4 | quantizeChannel(c >>> 24) << 8;
}
function persistDyeColor(kind, nextColor) {
  return kind === "lenses" && nextColor >>> 0 === 4294967295 ? 4278124287 : nextColor >>> 0;
}

// server/proton/packet.ts
var NET_MESSAGE_GAME_MESSAGE = 3;
var NET_MESSAGE_GAME_PACKET = 4;
var PACKET_CALL_FUNCTION = 1;
var PACKET_TILE_CHANGE_REQUEST = 3;
var PACKET_SEND_MAP_DATA = 4;
var PACKET_SEND_TILE_UPDATE_DATA = 5;
var PACKET_TILE_APPLY_DAMAGE = 8;
var PACKET_SEND_INVENTORY_STATE = 9;
var PACKET_SEND_TILE_TREE_STATE = 12;
var PACKET_MODIFY_ITEM_INVENTORY = 13;
var PACKET_ITEM_CHANGE_OBJECT = 14;
var DROPPED_ITEM_FOREGROUND_FLAG = 1;
var PACKET_SEND_LOCK = 15;
var PACKET_SEND_PARTICLE_EFFECT = 17;
var PACKET_ITEM_EFFECT = 19;
var PACKET_SET_CHARACTER_STATE = 20;
var PACKET_ITEM_SUCK_EFFECT = 34;
var TANK_FLAG_EXTENDED = 8;
var TANK_FLAG_FACING_LEFT = 16;
var TILE_FLAG_HAS_EXTRA = 1;
var TILE_FLAG_LOCKED = 2;
var TILE_FLAG_SPLICED = 4;
var TILE_FLAG_SEED = 16;
var TILE_FLAG_FLIPPED = 32;
var TILE_FLAG_OPEN = 64;
var TILE_FLAG_EXTRA_VISUAL = 64;
var TILE_FLAG_HAS_WLS = 512;
var TILE_FLAG_PUBLIC = 128;
var TILE_FLAG_WATER = 1024;
var TILE_FLAG_GLUE = 2048;
var TILE_FLAG_BURNT = 4096;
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
function makeTextPacket(msgType, text) {
  const strBuf = Buffer.from(text, "utf8");
  const out = Buffer.allocUnsafe(4 + strBuf.length + 1);
  out.writeUInt32LE(msgType, 0);
  strBuf.copy(out, 4);
  out[4 + strBuf.length] = 0;
  return out;
}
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
function makeSetCharacterStatePacket(p) {
  const buildByte = Math.max(126, Math.min(250, 126 + (p.buildRangeTiles ?? 2)));
  const punchByte = Math.max(126, Math.min(250, 126 + (p.punchRangeTiles ?? 2)));
  return buildTankPacket({
    type: PACKET_SET_CHARACTER_STATE,
    objType: (p.punchEffect ?? 0) & 255,
    count1: buildByte,
    count2: punchByte,
    netId: p.netId,
    flags: (p.eyeDye ?? 0) >>> 0,
    floatVar: p.waterSpeed ?? 125,
    value: (p.stateFlags ?? 0) >>> 0,
    x: 1200,
    y: 200,
    speedX: p.moveSpeed ?? 250,
    speedY: p.gravity ?? 1e3,
    punchX: p.hairColor ?? 4294967295
  });
}
function makeCharacterStatePingPacket(netId, withPlantingTree = false) {
  const chunks = [];
  const state = Buffer.allocUnsafe(4);
  state.writeUInt32LE(8, 0);
  chunks.push(state);
  if (withPlantingTree) {
    const tree = Buffer.allocUnsafe(4);
    tree.writeInt32LE(-1, 0);
    chunks.push(tree);
  }
  return buildTankPacket({
    type: PACKET_CALL_FUNCTION,
    netId: netId >>> 0,
    flags: TANK_FLAG_EXTENDED,
    extendedData: Buffer.concat(chunks)
  });
}
var NATIVE_EFFECT_LEVEL_UP = 46;
function makeParticleEffectPacket(effectId, x, y, altVar = 0, delayMs = 0) {
  return buildTankPacket({
    type: PACKET_SEND_PARTICLE_EFFECT,
    netId: 0,
    x,
    y,
    speedY: effectId,
    speedX: altVar,
    value: delayMs
  });
}
function makeTileTreeStatePacket(x, y, harvestItemId = 0, targetNetId = -1, netId = -1) {
  return buildTankPacket({
    type: PACKET_SEND_TILE_TREE_STATE,
    netId,
    targetNetId,
    value: harvestItemId,
    punchX: x,
    punchY: y
  });
}
function makeTileChangePacket(netId, x, y, itemId, flags = 0) {
  return buildTankPacket({
    type: PACKET_TILE_CHANGE_REQUEST,
    netId,
    flags,
    value: itemId,
    punchX: x,
    punchY: y
  });
}
function makePlayPositionedPacket(netId, file, delayMs = 0) {
  const cleanFile = file.replace(/^\/+/, "");
  return makeVariantPacket(["OnPlayPositioned", cleanFile], netId, Math.max(0, Math.floor(delayMs)));
}
function makeItemDropPacket(itemId, count, x, y, objFlags = DROPPED_ITEM_FOREGROUND_FLAG, throwerNetId = -1, spawnNet = -1) {
  return buildTankPacket({
    type: PACKET_ITEM_CHANGE_OBJECT,
    // 1:1 with Wish-PS/GTPS3 dropas_(): objType is the raw flags byte it sends (val2 = 0).
    objType: objFlags & 255,
    // netId MUST be -1: any netId >= 0 is a collect for the client (uid = value)
    // and never spawns a visible ground object (matches GTPS3 dropas_ / Func #1737).
    netId: spawnNet,
    targetNetId: throwerNetId,
    floatVar: count,
    value: itemId,
    x,
    y
  });
}
function makeItemModifyObjectPacket(uid, itemId, newCount, x, y, objFlags = DROPPED_ITEM_FOREGROUND_FLAG) {
  return buildTankPacket({
    type: PACKET_ITEM_CHANGE_OBJECT,
    objType: objFlags & 255,
    netId: -3,
    targetNetId: uid,
    floatVar: newCount,
    value: itemId,
    x,
    y
  });
}
function makeItemRemovePacket(uid) {
  return buildTankPacket({
    type: PACKET_ITEM_CHANGE_OBJECT,
    netId: 0,
    targetNetId: 0,
    value: uid
  });
}
function makeItemCollectPacket(collectorNetId, uid) {
  return buildTankPacket({
    type: PACKET_ITEM_CHANGE_OBJECT,
    netId: collectorNetId,
    targetNetId: -1,
    value: uid
  });
}
function makeModifyInventoryPacket(itemId, addedCount = 0, removedCount = 0) {
  return buildTankPacket({
    type: PACKET_MODIFY_ITEM_INVENTORY,
    count1: removedCount & 255,
    count2: addedCount & 255,
    value: itemId
  });
}
var PROVIDER_FALLBACK_IDS = /* @__PURE__ */ new Set([
  866,
  872,
  928,
  1008,
  1044,
  1632,
  2798,
  3044,
  3888,
  4584,
  5116,
  5196,
  6212
]);
var WEATHER_BG_FALLBACK_IDS = /* @__PURE__ */ new Set([3694, 4892, 5e3, 5654, 5716, 6854]);
var WEATHER_STUFF_FALLBACK_IDS = /* @__PURE__ */ new Set([3832, 5958, 6280]);
var LOCK_FALLBACK_IDS = /* @__PURE__ */ new Set([202, 204, 206, 242, 1796, 4994, 5260, 7188, 11550, 12654]);
var DONATION_MAILBOX_IDS = /* @__PURE__ */ new Set([656, 1006, 1452, 10784]);
var BULLETIN_STORAGE_IDS = /* @__PURE__ */ new Set([658, 3524, 4516, 6286, 6288, 6290, 8878]);
var DISPLAY_SHELF_IDS = /* @__PURE__ */ new Set([3794, 10190, 10552]);
var MANNEQUIN_IDS = /* @__PURE__ */ new Set([1420]);
function defaultMannequinExpression(_itemId) {
  return 25;
}
var LEGACY_MANNEQUIN_EXPRESSION = {
  8: 25
};
function resolveMannequinExpression(itemId, stored) {
  const value = stored ?? defaultMannequinExpression(itemId);
  return LEGACY_MANNEQUIN_EXPRESSION[value] ?? value;
}
var MANNEQUIN_DEFAULT_SKIN = 3873892095;
function defaultMannequinSkin(_itemId) {
  return MANNEQUIN_DEFAULT_SKIN;
}
var CRYSTAL_BLOCK_IDS = /* @__PURE__ */ new Set([2242, 2244, 2246, 2248, 2250]);
var PORTRAIT_IDS = /* @__PURE__ */ new Set([3818, 11196, 15950]);
var PAINTING_EASEL_IDS = /* @__PURE__ */ new Set([3528]);
function serializeSingleTile(tile, nowMs) {
  if (tile.verbatim || tile.extra && tile.extra.kind === "raw") {
    const payload = Buffer.from(tile.extra && tile.extra.kind === "raw" ? tile.extra.hex : "", "hex");
    const verbatim = Buffer.allocUnsafe(8 + payload.length);
    verbatim.writeUInt16LE(tile.fg & 65535, 0);
    verbatim.writeUInt16LE(tile.bg & 65535, 2);
    verbatim.writeUInt16LE(tile.parentIndex & 65535, 4);
    verbatim.writeUInt16LE(tile.flags & 65535, 6);
    payload.copy(verbatim, 8);
    return verbatim;
  }
  let flags = tile.flags & ~(TILE_FLAG_HAS_EXTRA | TILE_FLAG_SEED | TILE_FLAG_HAS_WLS);
  if (tile.fg === 3270) flags &= ~TILE_FLAG_OPEN;
  let extraBuf = null;
  let omitExtraFlag = false;
  const badWeatherExtra = tile.extra?.kind === "weatherBg" && tile.fg !== 3694 && tile.fg !== 5e3 || tile.extra?.kind === "weatherStuff" && tile.fg !== 3832;
  if (tile.extra && !badWeatherExtra) {
    if (tile.extra.kind === "door") {
      const destination = String(tile.extra.destination || "").toUpperCase();
      const fallback = destination ? destination.includes(":") ? `${destination.split(":")[0]}...` : destination : "";
      const isOpen = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0;
      const labelText = String(tile.extra.label || fallback);
      const shown = labelText;
      const lb = Buffer.from(shown, "utf8");
      extraBuf = Buffer.allocUnsafe(1 + 2 + lb.length + 1);
      extraBuf[0] = 1;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      extraBuf[3 + lb.length] = isOpen ? 0 : 8;
    } else if (tile.extra.kind === "sign") {
      const lb = Buffer.from(tile.extra.label, "utf8");
      extraBuf = Buffer.alloc(1 + 2 + lb.length + 4);
      extraBuf[0] = 2;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      extraBuf.writeUInt32LE(0, 3 + lb.length);
    } else if (tile.extra.kind === "lock") {
      flags &= ~TILE_FLAG_LOCKED;
      const admins = tile.extra.adminIds;
      extraBuf = Buffer.allocUnsafe(1 + 1 + 4 + 4 + admins.length * 4);
      extraBuf[0] = 3;
      extraBuf[1] = (tile.extra.settings | (tile.extra.buildOnly ? 64 : 0)) & 255;
      extraBuf.writeUInt32LE(tile.extra.ownerUserId >>> 0, 2);
      extraBuf.writeUInt32LE(admins.length, 6);
      for (let i = 0; i < admins.length; i++) {
        extraBuf.writeUInt32LE(admins[i] >>> 0, 10 + i * 4);
      }
    } else if (tile.extra.kind === "seed") {
      flags |= TILE_FLAG_SEED;
      if (tile.extra.spliced) flags |= TILE_FLAG_SPLICED;
      const ageSec = Math.max(0, Math.floor((nowMs - tile.extra.plantedAtMs) / 1e3));
      extraBuf = Buffer.allocUnsafe(6);
      extraBuf[0] = 4;
      extraBuf.writeUInt32LE(ageSec >>> 0, 1);
      extraBuf[5] = tile.extra.fruitCount & 255;
    } else if (tile.extra.kind === "vending") {
      flags &= ~(TILE_FLAG_EXTRA_VISUAL | TILE_FLAG_HAS_WLS);
      extraBuf = Buffer.allocUnsafe(9);
      extraBuf[0] = 24;
      const isNeg = tile.extra.price < 0;
      const vendItem = isNeg && tile.extra.itemId !== 0 && tile.extra.count < Math.abs(tile.extra.price) ? 0 : tile.extra.itemId;
      const vendPrice = isNeg && tile.extra.itemId !== 0 && tile.extra.count < Math.abs(tile.extra.price) ? 0 : tile.extra.price;
      extraBuf.writeUInt32LE(vendItem >>> 0, 1);
      extraBuf.writeInt32LE(vendPrice, 5);
      if (vendItem !== 0) flags |= TILE_FLAG_EXTRA_VISUAL;
      if (tile.extra.wl > 0) flags |= TILE_FLAG_HAS_WLS;
    } else if (tile.extra.kind === "sucker") {
      flags &= ~TILE_FLAG_EXTRA_VISUAL;
      extraBuf = Buffer.alloc(15);
      extraBuf[0] = 62;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
      extraBuf.writeUInt32LE(tile.extra.count >>> 0, 5);
      extraBuf[9] = tile.extra.enabled ? 1 : 0;
      extraBuf[10] = tile.extra.magnetron ? 1 : 0;
      if (tile.fg === 5638) {
        extraBuf.writeUInt16LE(5e3, 12);
      } else {
        extraBuf.writeUInt16LE(1500, 13);
      }
    } else if (tile.extra.kind === "provider") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 9;
      const ageSec = Math.max(0, Math.floor((nowMs - tile.extra.plantedAtMs) / 1e3));
      extraBuf.writeUInt32LE(ageSec >>> 0, 1);
    } else if (tile.extra.kind === "weatherBg") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 40;
      if (tile.fg === 3694 && tile.extra.r !== void 0) {
        const packed = ((tile.extra.b ?? 0) & 255) << 16 | ((tile.extra.g ?? 0) & 255) << 8 | (tile.extra.r ?? 0) & 255;
        extraBuf.writeInt32LE(packed, 1);
      } else {
        extraBuf.writeInt32LE((tile.extra.itemId || 14) | 0, 1);
      }
    } else if (tile.extra.kind === "weatherStuff") {
      extraBuf = Buffer.allocUnsafe(10);
      extraBuf[0] = 49;
      extraBuf.writeUInt32LE((tile.extra.itemId || 2) >>> 0, 1);
      extraBuf.writeInt32LE((tile.extra.gravity ?? 50) | 0, 5);
      extraBuf[9] = (tile.extra.spin ? 1 : 0) | (tile.extra.invert ? 2 : 0);
    } else if (tile.extra.kind === "growscan") {
      extraBuf = Buffer.allocUnsafe(2);
      extraBuf[0] = 66;
      extraBuf[1] = (tile.extra.mode ?? 0) & 255;
    } else if (tile.extra.kind === "weatherInf") {
      const ids = tile.extra.weatherIds || [];
      extraBuf = Buffer.allocUnsafe(9 + ids.length * 4);
      extraBuf[0] = 77;
      extraBuf.writeInt32LE((tile.extra.cycleSec ?? 0) | 0, 1);
      extraBuf.writeUInt32LE(ids.length >>> 0, 5);
      for (let i = 0; i < ids.length; i++) extraBuf.writeUInt32LE(ids[i] >>> 0, 9 + i * 4);
    } else if (tile.extra.kind === "xenonite") {
      omitExtraFlag = true;
      extraBuf = Buffer.from([0]);
    } else if (tile.extra.kind === "display") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 23;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
    } else if (tile.extra.kind === "displayShelf") {
      extraBuf = Buffer.allocUnsafe(17);
      extraBuf[0] = 43;
      extraBuf.writeUInt32LE(tile.extra.s1 >>> 0, 1);
      extraBuf.writeUInt32LE(tile.extra.s2 >>> 0, 5);
      extraBuf.writeUInt32LE(tile.extra.s3 >>> 0, 9);
      extraBuf.writeUInt32LE(tile.extra.s4 >>> 0, 13);
    } else if (tile.extra.kind === "donation" || tile.extra.kind === "mailbox") {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 12;
      if (tile.extra.kind === "donation" && tile.extra.donates.length > 0) {
        flags |= TILE_FLAG_EXTRA_VISUAL;
      }
    } else if (tile.extra.kind === "bulletin" || tile.extra.kind === "storage") {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 6;
    } else if (tile.extra.kind === "crystal") {
      extraBuf = Buffer.from([20, 0, 0]);
    } else if (tile.extra.kind === "mannequin") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.alloc(26 + lb.length);
      extraBuf[0] = 14;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      extraBuf[3 + lb.length] = resolveMannequinExpression(tile.fg, tile.extra.expression) & 255;
      const pose = (tile.extra.pose ?? 0) & 255;
      const skin = (defaultMannequinSkin(tile.fg) & 4294967040 | pose) >>> 0;
      extraBuf.writeUInt32LE(skin, 4 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.hair & 65535, 8 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.shirt & 65535, 10 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.pants & 65535, 12 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.feet & 65535, 14 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.face & 65535, 16 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.hand & 65535, 18 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.back & 65535, 20 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.mask & 65535, 22 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.neck & 65535, 24 + lb.length);
    } else if (tile.extra.kind === "autoAction") {
      extraBuf = Buffer.alloc(13);
      extraBuf[0] = tile.fg === 6950 ? 70 : 69;
      extraBuf.writeUInt32LE(tile.extra.fuel > 0 ? 1 : 0, 1);
      extraBuf.writeUInt32LE(tile.extra.fuel >>> 0, 5);
      extraBuf.writeUInt32LE(tile.extra.targetItemId >>> 0, 9);
      if (tile.extra.enabled) flags |= TILE_FLAG_EXTRA_VISUAL;
    } else if (tile.extra.kind === "camera") {
      extraBuf = null;
    } else if (tile.extra.kind === "paintingEasel") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.allocUnsafe(7 + lb.length);
      extraBuf[0] = 35;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
      extraBuf.writeUInt16LE(lb.length, 5);
      lb.copy(extraBuf, 7);
    } else if (tile.extra.kind === "portrait") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.alloc(25 + lb.length);
      extraBuf[0] = 48;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      const isPainted = (tile.extra.skinColor ?? 0) !== 0 || tile.extra.face !== 0 || tile.extra.hair !== 0 || tile.extra.mask !== 0;
      if (isPainted) {
        extraBuf.writeUInt32LE((tile.extra.expression ?? 1) >>> 0, 3 + lb.length);
        extraBuf.writeUInt32LE((tile.extra.hairColor ?? 0) >>> 0, 11 + lb.length);
        extraBuf.writeUInt32LE((tile.extra.skinColor ?? 0) >>> 0, 15 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.face & 65535, 19 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.mask & 65535, 21 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.hair & 65535, 23 + lb.length);
      }
    }
  }
  if (!extraBuf && tile.fg !== 0) {
    if (tile.fg === 3724) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 41;
    } else if (tile.fg === 2978 || tile.fg === 9268) {
      flags &= ~(TILE_FLAG_EXTRA_VISUAL | TILE_FLAG_HAS_WLS);
      extraBuf = Buffer.alloc(9);
      extraBuf[0] = 24;
    } else if (tile.fg === 5638 || tile.fg === 6948 || tile.fg === 6946) {
      flags &= ~TILE_FLAG_EXTRA_VISUAL;
      extraBuf = Buffer.alloc(15);
      extraBuf[0] = 62;
      const cap = tile.fg === 5638 ? 5e3 : 1500;
      extraBuf.writeUInt32LE(cap, 11);
    } else if (tile.fg === 6950 || tile.fg === 6952) {
      extraBuf = Buffer.alloc(13);
      extraBuf[0] = tile.fg === 6950 ? 70 : 69;
    } else if (tile.fg === 2946) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 23;
    } else if (DISPLAY_SHELF_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(17);
      extraBuf[0] = 43;
    } else if (DONATION_MAILBOX_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 12;
    } else if (BULLETIN_STORAGE_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 6;
    } else if (MANNEQUIN_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(26);
      extraBuf[0] = 14;
      extraBuf[3] = defaultMannequinExpression(tile.fg);
      extraBuf.writeUInt32LE(defaultMannequinSkin(tile.fg), 4);
    } else if (CRYSTAL_BLOCK_IDS.has(tile.fg)) {
      extraBuf = Buffer.from([20, 0, 0]);
    } else if (WEATHER_BG_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 40;
      extraBuf.writeInt32LE(14, 1);
    } else if (WEATHER_STUFF_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(10);
      extraBuf[0] = 49;
      extraBuf.writeUInt32LE(2, 1);
      extraBuf.writeInt32LE(50, 5);
    } else if (tile.fg === 6016) {
      extraBuf = Buffer.from([66, 0]);
    } else if (tile.fg === 10058) {
      extraBuf = Buffer.alloc(9);
      extraBuf[0] = 77;
    } else if (tile.fg === 2072) {
      omitExtraFlag = true;
      extraBuf = Buffer.from([0]);
    } else if (PROVIDER_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 9;
    } else if (LOCK_FALLBACK_IDS.has(tile.fg)) {
      flags &= ~TILE_FLAG_LOCKED;
      extraBuf = Buffer.alloc(10);
      extraBuf[0] = 3;
    } else if (tile.fg === 6 || tile.fg === 12) {
      extraBuf = Buffer.from([1, 0, 0, 0]);
    } else if (tile.fg === 20) {
      extraBuf = Buffer.alloc(7);
      extraBuf[0] = 2;
    } else if (PORTRAIT_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(25);
      extraBuf[0] = 48;
    } else if (PAINTING_EASEL_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(7);
      extraBuf[0] = 35;
    }
  }
  if (extraBuf && !omitExtraFlag) {
    flags |= TILE_FLAG_HAS_EXTRA;
  }
  const isChildLocked = (flags & TILE_FLAG_LOCKED) !== 0;
  const hdrLen = isChildLocked ? 10 : 8;
  const out = Buffer.allocUnsafe(hdrLen + (extraBuf ? extraBuf.length : 0));
  out.writeUInt16LE(tile.fg & 65535, 0);
  out.writeUInt16LE(tile.bg & 65535, 2);
  out.writeUInt16LE(tile.parentIndex & 65535, 4);
  let wireFlags = flags & 65535;
  if (tile.fg === 3286) {
    wireFlags = wireFlags & ~TILE_FLAG_OPEN | ((flags & 4194304) !== 0 ? TILE_FLAG_OPEN : 0);
  }
  out.writeUInt16LE(wireFlags, 6);
  if (isChildLocked) {
    out.writeUInt16LE(tile.parentIndex & 65535, 8);
  }
  if (extraBuf) {
    extraBuf.copy(out, hdrLen);
  }
  return out;
}
function makeTileUpdatePacket(x, y, tile, nowMs) {
  return buildTankPacket({
    type: PACKET_SEND_TILE_UPDATE_DATA,
    punchX: x,
    punchY: y,
    flags: TANK_FLAG_EXTENDED,
    extendedData: serializeSingleTile(tile, nowMs)
  });
}
function makeSendLockPacket(ownerUserId, lockItemId, lx, ly, lockedIndices) {
  if (lockedIndices.length === 0) {
    return buildTankPacket({
      type: PACKET_SEND_LOCK,
      netId: ownerUserId,
      targetNetId: 0,
      value: lockItemId,
      punchX: lx,
      punchY: ly,
      flags: 0
    });
  }
  const ext = Buffer.allocUnsafe(lockedIndices.length * 2);
  for (let i = 0; i < lockedIndices.length; i++) {
    ext.writeUInt16LE(lockedIndices[i] & 65535, i * 2);
  }
  return buildTankPacket({
    type: PACKET_SEND_LOCK,
    netId: ownerUserId,
    targetNetId: lockedIndices.length,
    value: lockItemId,
    punchX: lx,
    punchY: ly,
    flags: TANK_FLAG_EXTENDED,
    extendedData: ext
  });
}
function makeWorldMapPacket(name, width, height, tiles, objects, lastObjectUid, weatherId, nowMs) {
  const nameBuf = Buffer.from(name, "utf8");
  const header = Buffer.alloc(6 + 2 + nameBuf.length + 12);
  header.writeUInt16LE(4, 0);
  header.writeUInt32LE(0, 2);
  header.writeUInt16LE(nameBuf.length, 6);
  nameBuf.copy(header, 8);
  const dimsOff = 8 + nameBuf.length;
  header.writeUInt32LE(width, dimsOff);
  header.writeUInt32LE(height, dimsOff + 4);
  header.writeUInt32LE(tiles.length, dimsOff + 8);
  const tileChunks = [header];
  for (let i = 0; i < tiles.length; i++) {
    tileChunks.push(serializeSingleTile(tiles[i], nowMs));
  }
  const objBuf = Buffer.alloc(8 + objects.length * 16 + 6);
  objBuf.writeUInt32LE(objects.length, 0);
  objBuf.writeUInt32LE(lastObjectUid >>> 0, 4);
  for (let i = 0; i < objects.length; i++) {
    const o = objects[i];
    const base = 8 + i * 16;
    objBuf.writeUInt16LE(o.itemId & 65535, base + 0);
    objBuf.writeFloatLE(o.x, base + 2);
    objBuf.writeFloatLE(o.y, base + 6);
    objBuf.writeUInt16LE(o.count & 65535, base + 10);
    objBuf.writeUInt32LE(o.uid >>> 0, base + 12);
  }
  const wOff = 8 + objects.length * 16;
  objBuf.writeUInt16LE(weatherId & 65535, wOff + 0);
  objBuf.writeUInt16LE(0, wOff + 2);
  objBuf.writeUInt16LE(weatherId & 65535, wOff + 4);
  tileChunks.push(objBuf);
  return buildTankPacket({
    type: PACKET_SEND_MAP_DATA,
    flags: TANK_FLAG_EXTENDED,
    extendedData: Buffer.concat(tileChunks)
  });
}
function makeInventoryPacket(backpackSize, slots) {
  const valid = slots.filter((s) => s.count > 0);
  const ext = Buffer.allocUnsafe(7 + valid.length * 4);
  ext[0] = 1;
  ext.writeUInt32LE(backpackSize, 1);
  ext.writeUInt16LE(valid.length, 5);
  for (let i = 0; i < valid.length; i++) {
    const off = 7 + i * 4;
    ext.writeUInt16LE(valid[i].itemId & 65535, off);
    ext[off + 2] = Math.min(200, valid[i].count) & 255;
    ext[off + 3] = 0;
  }
  return buildTankPacket({
    type: PACKET_SEND_INVENTORY_STATE,
    flags: TANK_FLAG_EXTENDED,
    extendedData: ext
  });
}

// server/gamePacket/anticheat.ts
function wrenchPathBlocked(world, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / steps);
    const y = Math.round(y0 + (y1 - y0) * i / steps);
    if (x === x0 && y === y0 || x === x1 && y === y1) continue;
    if (world.tiles[y * world.width + x]?.fg) return true;
  }
  return false;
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

// server/world/render_events.ts
var renderSubscribers = /* @__PURE__ */ new Set();
var renderWorldSeq = 0;
function notifyRenderWorldDirty(worldName, userId) {
  renderWorldSeq++;
  const normalized = worldName ? worldName.toUpperCase() : null;
  const uid = typeof userId === "number" && Number.isFinite(userId) ? userId : null;
  const seq = renderWorldSeq;
  for (const listener of renderSubscribers) {
    listener(normalized, uid, seq);
  }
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
function normaliseTitleState(raw) {
  if (!raw || typeof raw !== "object") return void 0;
  const src = raw;
  const owned = Array.isArray(src.owned) ? src.owned.filter(isTitleId) : [];
  const active = Array.isArray(src.active) ? src.active.filter(isTitleId) : [];
  if (!owned.length && !active.length) return void 0;
  return { owned: [...new Set(owned)], active: [...new Set(active)] };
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
function rankLevel(account) {
  return RANKS[rankOf(account)].level;
}
function hasPermission(account, permission) {
  return RANKS[rankOf(account)].permissions.includes(permission);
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
function decoratedName(account) {
  const def = RANKS[rankOf(account)];
  const title = titleDecoration(account);
  const prefix = title.colour ? def.prefix.replace(/`./g, "") : def.prefix;
  return `${title.colour}${prefix}${title.prefix}${account.name.replace(/[^A-Za-z0-9_]/g, "").slice(0, 18)}${title.suffix}`;
}
function nameColorOf(account) {
  return RANKS[rankOf(account)].prefix;
}

// server/gamePacket/steam_state.ts
var hotVents = /* @__PURE__ */ new WeakMap();
var engineHeat = /* @__PURE__ */ new WeakMap();
function mapFor(store, world) {
  let map = store.get(world);
  if (!map) {
    map = /* @__PURE__ */ new Map();
    store.set(world, map);
  }
  return map;
}
var STEAM_SPIKES_ID = 3772;
function isSpikeRaised(world, x, y) {
  const tile = world.tiles[y * world.width + x];
  return !!tile && tile.fg === STEAM_SPIKES_ID && (tile.flags & TILE_FLAG_OPEN) !== 0;
}
function setSpikeRaised(world, x, y, raised) {
  const tile = world.tiles[y * world.width + x];
  if (!tile) return false;
  if (raised) tile.flags |= TILE_FLAG_OPEN;
  else tile.flags &= ~TILE_FLAG_OPEN;
  return (tile.flags & TILE_FLAG_OPEN) !== 0;
}
function markVentHot(world, x, y, until) {
  mapFor(hotVents, world).set(y * world.width + x, until);
}
function addEngineHeat(world, x, y, degrees) {
  const map = mapFor(engineHeat, world);
  const index = y * world.width + x;
  const next = (map.get(index) ?? 0) + degrees;
  map.set(index, next);
  return next;
}

// server/action/hazards.ts
var MAX_HAZARD_HP = 100;
var HAZARD_HIT_COOLDOWN_MS = 350;
var HAZARD_REGEN_DELAY_MS = 3e3;
var HAZARD_REGEN_INTERVAL_MS = 800;
var HAZARD_REGEN_STEP = 20;
function isFrozen(s) {
  return activeMods(s.account).some((m) => (m.flags & 1 << 11) !== 0);
}
function overlapsHazard(ctx, s) {
  const w = s.world;
  if (!w) return false;
  const x0 = Math.max(0, Math.floor((s.x + 2) / 32)), x1 = Math.min(w.width - 1, Math.floor((s.x + 18) / 32));
  const y0 = Math.max(0, Math.floor((s.y + 2) / 32)), y1 = Math.min(w.height - 1, Math.floor((s.y + 28) / 32));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (ctx.itemsDb.get(w.tiles[y * w.width + x].fg)?.isHazard) return true;
  return false;
}
function hasLavaResistance(s) {
  const xeno = s.world?.xenonite?.enabled ? s.world.xenonite : void 0;
  if (xeno && xeno.heatResist === 2) return false;
  const inv = s.account?.inventory;
  if (!Array.isArray(inv)) return false;
  return inv.some((slot) => slot && slot.equipped && slot.count > 0 && (slot.itemId === 250 || slot.itemId === 4812));
}
function broadcastSetPearl(s, hp) {
  const clamped = Math.max(0, Math.min(MAX_HAZARD_HP, Math.round(hp)));
  const pkt = makeVariantPacket(["OnSetPearl", { type: "i32", value: clamped }], s.netId);
  const peers = s.world?.peers;
  if (peers && peers.size > 0) {
    for (const p of peers) p.peer.sendPacket(0, pkt, true);
  } else if (s.peer) {
    s.peer.sendPacket(0, pkt, true);
  }
}
function applyHazardHit(ctx, s, kind, now = Date.now()) {
  if (kind === "lava" && s.world?.xenonite?.enabled && s.world.xenonite.heatResist === 1) return false;
  if (kind === "spike") {
    ctx.respawnPlayer(s, true);
    return true;
  }
  if (s.lastHazardHitAt && now - s.lastHazardHitAt < HAZARD_HIT_COOLDOWN_MS) return false;
  const damage = kind === "lava" && hasLavaResistance(s) ? 10 : 20;
  const currentHp = typeof s.hp === "number" ? s.hp : MAX_HAZARD_HP;
  const nextHp = Math.max(0, currentHp - damage);
  s.hp = nextHp;
  s.lastHazardHitAt = now;
  s.lastHazardRegenAt = now;
  broadcastSetPearl(s, nextHp);
  if (nextHp <= 0) {
    ctx.respawnPlayer(s, false);
    return true;
  }
  return false;
}
function tickSessionHazardRegen(s, now = Date.now()) {
  if (!s.world || s.respawnUntil && now < s.respawnUntil) return;
  const hp = typeof s.hp === "number" ? s.hp : MAX_HAZARD_HP;
  if (hp <= 0 || hp >= MAX_HAZARD_HP) return;
  const lastHit = s.lastHazardHitAt || 0;
  if (now - lastHit < HAZARD_REGEN_DELAY_MS) return;
  const lastRegen = s.lastHazardRegenAt || 0;
  if (now - lastRegen < HAZARD_REGEN_INTERVAL_MS) return;
  const nextHp = Math.min(MAX_HAZARD_HP, hp + HAZARD_REGEN_STEP);
  s.hp = nextHp;
  s.lastHazardRegenAt = now;
  broadcastSetPearl(s, nextHp);
}

// server/config/branding.ts
var import_node_fs2 = __toESM(require("node:fs"));
var import_node_url = require("node:url");
var import_node_path2 = __toESM(require("node:path"));
function validateBranding(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid server config");
  const v = raw;
  const input = v.menuButton;
  if (input !== void 0 && (!input || typeof input !== "object" || Array.isArray(input))) throw new Error("menuButton must be an object");
  const b = { text: "@salakpatty", url: "https://www.tiktok.com/@salakpatty", color: "#A5E3FB", textColor: "#FFFFFF", iconPath: "branding/tiktok.svg", iconEnabled: true, ...input || {} };
  if (typeof b.text !== "string" || !b.text.trim() || b.text.length > 24 || /[`|<>\r\n\x00-\x1f]/.test(b.text)) throw new Error("menuButton.text: 1\u201324 plain characters");
  if (typeof b.url !== "string" || !/^https:\/\//.test(b.url)) throw new Error("menuButton.url must use HTTPS");
  try {
    const u = new import_node_url.URL(b.url);
    if (u.username || u.password) throw 0;
  } catch {
    throw new Error("Invalid menuButton.url");
  }
  for (const color of [b.color, b.textColor]) if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Menu colors must use #RRGGBB");
  if (typeof b.iconPath !== "string" || !/^[A-Za-z0-9_/-]+\.(png|svg)$/.test(b.iconPath) || b.iconPath.startsWith("/") || b.iconPath.includes("..")) throw new Error("Invalid local menuButton.iconPath");
  if (typeof b.iconEnabled !== "boolean") throw new Error("menuButton.iconEnabled must be boolean");
  const menuButton = b;
  const name = v.serverName;
  const version = v.version ?? "V1.5";
  if (typeof version !== "string" || !version.trim() || version.length > 32 || /[`|<>\r\n\x00-\x1f]/.test(version)) throw new Error("version: use 1\u201332 plain-text characters");
  if (typeof name !== "string" || !name.trim() || name.length > 40 || !/^[\x20-\x7e]+$/.test(name) || /[`|<>]/.test(name)) throw new Error("serverName: use 1\u201340 ASCII characters, no packet/markup delimiters");
  if (typeof v.logoPath !== "string" || !/^[A-Za-z0-9_/-]+\.png$/.test(v.logoPath) || v.logoPath.startsWith("/") || v.logoPath.includes("..")) throw new Error("logoPath must be a local PNG relative to public/");
  if (typeof v.skipIntro !== "boolean" || typeof v.hideLegacyCustomItemWarning !== "boolean") throw new Error("Client options must be booleans");
  const enableDeveloperMenu = v.enableDeveloperMenu ?? false;
  const minecraftHealthBar = v.minecraftHealthBar ?? true;
  const growtopiaLoadingScreen = v.growtopiaLoadingScreen ?? true;
  const modernSidebarHud = v.modernSidebarHud ?? true;
  const modernSidebarHudScale = v.modernSidebarHudScale ?? 1.25;
  if (typeof enableDeveloperMenu !== "boolean" || typeof minecraftHealthBar !== "boolean" || typeof growtopiaLoadingScreen !== "boolean" || typeof modernSidebarHud !== "boolean") throw new Error("Feature toggle options must be booleans");
  if (typeof modernSidebarHudScale !== "number" || !Number.isFinite(modernSidebarHudScale) || modernSidebarHudScale < 0.75 || modernSidebarHudScale > 2.5) throw new Error("modernSidebarHudScale must be a number between 0.75 and 2.5");
  if (!Array.isArray(v.splashes) || v.splashes.length > 30 || v.splashes.some((x) => typeof x !== "string" || x.length > 140 || /[\r\n|\x00-\x1f]/.test(x))) throw new Error("Invalid splashes");
  const autofillLabel = v.autofillLabel ?? "Autofill";
  if (typeof autofillLabel !== "string" || !/^[\x20-\x7e]{1,70}$/.test(autofillLabel) || /[`|<>]/.test(autofillLabel)) throw new Error("autofillLabel: 1\u201370 plain ASCII characters");
  const autofillAccent = v.autofillAccent ?? "#E3B5FF";
  if (typeof autofillAccent !== "string" || !/^#[0-9a-f]{6}$/i.test(autofillAccent)) throw new Error("autofillAccent must use #RRGGBB");
  const discordUrl = v.discordUrl ?? "https://discord.com/";
  if (typeof discordUrl !== "string" || !/^https:\/\//.test(discordUrl) || /[|\r\n]/.test(discordUrl)) throw new Error("discordUrl must use HTTPS");
  try {
    const u = new import_node_url.URL(discordUrl);
    if (u.username || u.password) throw 0;
  } catch {
    throw new Error("Invalid discordUrl");
  }
  return { discordUrl, menuButton, autofillLabel, autofillAccent, serverName: name.trim(), version: version.trim(), logoPath: v.logoPath, skipIntro: v.skipIntro, enableDeveloperMenu, minecraftHealthBar, growtopiaLoadingScreen, modernSidebarHud, modernSidebarHudScale, hideLegacyCustomItemWarning: v.hideLegacyCustomItemWarning, splashes: v.splashes };
}
function loadBranding(root = process.cwd()) {
  const file = import_node_path2.default.join(root, "config/server.json");
  return validateBranding(import_node_fs2.default.existsSync(file) ? JSON.parse(import_node_fs2.default.readFileSync(file, "utf8")) : { serverName: "Game Server", logoPath: "branding/logo.png", skipIntro: true, hideLegacyCustomItemWarning: true, splashes: ["Welcome to {serverName}!"] });
}
var SERVER_CONFIG = loadBranding();
var SERVER_NAME = SERVER_CONFIG.serverName;

// server/playmods/gtps3-punch.generated.ts
var GTPS3_PUNCH_EFFECTS = {
  138: 1,
  366: 2,
  472: 3,
  594: 4,
  768: 5,
  900: 6,
  910: 7,
  930: 8,
  1010: 8,
  1016: 9,
  1204: 10,
  1378: 11,
  1440: 12,
  1464: 2,
  1484: 13,
  1512: 14,
  1542: 15,
  1570: 18,
  1576: 16,
  1648: 14,
  1676: 17,
  1710: 18,
  1712: 18,
  1714: 18,
  1748: 19,
  1780: 20,
  1782: 21,
  1804: 22,
  1868: 23,
  1874: 24,
  1946: 25,
  1952: 26,
  1956: 27,
  1960: 28,
  1980: 30,
  1998: 23,
  2066: 31,
  2212: 32,
  2218: 33,
  2220: 34,
  2266: 35,
  2386: 36,
  2388: 37,
  2450: 38,
  2476: 39,
  2512: 41,
  2572: 42,
  2592: 43,
  2596: 43,
  2720: 44,
  2752: 45,
  2754: 46,
  2756: 47,
  2800: 25,
  2802: 49,
  2854: 26,
  2866: 50,
  2876: 51,
  2878: 52,
  2880: 52,
  2886: 54,
  2890: 55,
  2906: 53,
  2908: 29,
  2910: 56,
  2952: 29,
  3066: 57,
  3108: 29,
  3124: 58,
  3162: 29,
  3166: 93,
  3168: 59,
  3214: 60,
  3238: 61,
  3274: 62,
  3300: 64,
  3418: 65,
  3466: 29,
  3476: 66,
  3596: 67,
  3680: 77,
  3686: 68,
  3716: 69,
  3932: 29,
  3934: 29,
  4136: 4,
  4150: 31,
  4166: 29,
  4170: 53,
  4208: 39,
  4278: 53,
  4290: 71,
  4294: 40,
  4332: 7,
  4464: 73,
  4474: 72,
  4506: 29,
  4644: 18,
  4746: 75,
  4748: 40,
  4778: 76,
  4840: 78,
  4956: 29,
  4996: 77,
  5002: 6,
  5004: 32,
  5006: 32,
  5008: 32,
  5156: 21,
  5160: 13,
  5174: 32,
  5176: 77,
  5192: 153,
  5194: 22,
  5206: 79,
  5276: 131,
  5424: 4,
  5456: 4,
  5480: 80,
  6026: 76,
  6044: 18,
  6058: 9,
  6110: 81,
  6298: 84,
  6308: 82,
  6310: 83,
  6312: 29,
  6338: 41,
  6358: 106,
  6382: 8,
  6756: 85,
  6804: 106,
  6892: 87,
  6966: 88,
  7044: 86,
  7088: 89,
  7098: 90,
  7136: 92,
  7192: 91,
  7196: 95,
  7216: 94,
  7384: 98,
  7392: 96,
  7402: 100,
  7408: 61,
  7414: 99,
  7424: 101,
  7470: 102,
  7488: 103,
  7504: 17,
  7568: 107,
  7570: 107,
  7572: 107,
  7574: 107,
  7584: 110,
  7586: 104,
  7646: 104,
  7650: 105,
  7660: 109,
  7668: 108,
  7736: 111,
  7758: 6,
  7760: 6,
  7784: 76,
  7826: 111,
  7828: 111,
  7830: 111,
  7832: 111,
  7836: 112,
  7838: 112,
  7840: 112,
  7842: 112,
  7912: 111,
  7950: 113,
  8002: 114,
  8006: 19,
  8008: 19,
  8010: 19,
  8012: 19,
  8022: 116,
  8036: 118,
  8038: 120,
  8372: 119,
  8432: 132,
  8434: 132,
  8436: 132,
  8440: 29,
  8554: 29,
  8732: 29,
  8816: 128,
  8818: 128,
  8820: 128,
  8822: 128,
  8910: 129,
  8942: 130,
  8944: 131,
  8946: 133,
  8950: 132,
  8960: 134,
  9006: 135,
  9032: 90,
  9058: 136,
  9060: 109,
  9066: 138,
  9082: 137,
  9116: 111,
  9118: 111,
  9120: 111,
  9122: 111,
  9136: 139,
  9138: 140,
  9172: 141,
  9194: 60,
  9236: 145,
  9254: 143,
  9256: 144,
  9272: 6,
  9304: 137,
  9340: 95,
  9342: 146,
  9348: 119,
  9376: 149,
  9378: 148,
  9396: 43,
  9410: 150,
  9462: 151,
  9496: 29,
  9500: 73,
  9520: 29,
  9522: 29,
  9524: 180,
  9534: 10,
  9536: 29,
  9542: 147,
  9544: 172,
  9546: 218,
  9548: 43,
  9550: 203,
  9574: 218,
  9576: 133,
  9596: 226,
  9598: 180,
  9604: 96,
  9606: 152,
  9636: 226,
  9716: 153,
  9732: 41,
  9738: 92,
  9766: 29,
  9770: 80,
  9772: 80,
  9774: 213,
  9776: 21,
  9778: 104,
  9782: 21,
  9784: 22,
  9802: 13,
  9804: 39,
  9810: 21,
  9812: 43,
  10046: 169,
  10048: 167,
  10050: 170,
  10052: 4,
  10064: 168,
  10128: 171,
  10130: 4,
  10210: 172,
  10330: 178,
  10334: 111,
  10336: 39,
  10388: 180,
  10398: 179,
  10442: 184,
  10498: 111,
  10506: 185,
  10578: 111,
  10626: 111,
  10652: 188,
  10670: 111,
  10676: 191,
  10680: 111,
  10694: 193,
  10714: 194,
  10722: 196,
  10724: 195,
  10754: 197,
  10800: 198,
  10886: 200,
  10888: 199,
  10890: 202,
  10922: 203,
  10952: 207,
  10954: 215,
  10956: 213,
  10958: 214,
  10960: 212,
  10990: 205,
  10998: 206,
  11e3: 208,
  11006: 209,
  11020: 89,
  11046: 210,
  11052: 211,
  11076: 216,
  11078: 31,
  11080: 31,
  11082: 31,
  11084: 217,
  11116: 220,
  11118: 218,
  11120: 219,
  11140: 225,
  11142: 223,
  11158: 221,
  11162: 222,
  11232: 224,
  11240: 227,
  11248: 226,
  11250: 228,
  11284: 229,
  11292: 231,
  11298: 111,
  11308: 200,
  11312: 111,
  11314: 233,
  11316: 234,
  11324: 235,
  11326: 111,
  11354: 236,
  11380: 111,
  11438: 237,
  11440: 111,
  11442: 111,
  11460: 237,
  11464: 237,
  11506: 245,
  11508: 245,
  11548: 242,
  11552: 242,
  11562: 245,
  11622: 237,
  11630: 237,
  11674: 237,
  11704: 243,
  11706: 243,
  11716: 237,
  11718: 237,
  11720: 245,
  11760: 237,
  11762: 237,
  11768: 245,
  11786: 237,
  11814: 241,
  11818: 248,
  11872: 237,
  11876: 248,
  11882: 245,
  11884: 245,
  11994: 237,
  12e3: 248,
  12014: 237,
  12016: 237,
  12018: 237,
  12020: 237,
  12022: 237,
  12024: 237,
  12172: 237,
  12176: 237,
  12180: 244,
  12184: 237,
  12230: 237,
  12232: 241,
  12240: 248,
  12242: 237,
  12246: 237,
  12248: 237,
  12300: 237,
  12302: 241,
  12308: 39,
  12342: 111,
  12344: 244,
  12346: 244,
  12350: 237,
  12356: 237,
  12368: 29,
  12374: 237,
  12432: 246,
  12434: 246,
  12642: 248,
  12644: 248
};

// server/onVariant/OnConsoleMessage.ts
var nextPortraitId = 0;
function makeConsoleMessagePacket(message, portrait) {
  if (message.includes("`") && !message.endsWith("`o")) message += "`o";
  if (!portrait) return makeVariantPacket(["OnConsoleMessage", message]);
  const id = String(++nextPortraitId % 1e10).padStart(10, "0");
  const marker = "`o`o`o" + [...id].map((d) => "`" + d).join("") + "`o      ";
  const header = /_CT:\[[^\]]+\]_ ?/.exec(message);
  const at = header ? header.index + header[0].length : 0;
  const tagged = message.slice(0, at) + marker + message.slice(at);
  return makeVariantPacket(["OnConsoleMessage", tagged, JSON.stringify({ v: 1, id, clothes: portrait.clothes, skin: portrait.skin, hairColor: portrait.hairColor })]);
}
function OnConsoleMessage(session, message, portrait) {
  session.peer.sendPacket(0, makeConsoleMessagePacket(message, portrait), true);
}
function broadcastConsoleMessage(world, message, portrait) {
  const pkt = makeConsoleMessagePacket(message, portrait);
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
}

// server/onVariant/OnTalkBubble.ts
function OnTalkBubble(session, netId, text, colorFlag = 0, overlay = false) {
  const args = [
    "OnTalkBubble",
    { type: "u32", value: netId >>> 0 },
    text,
    { type: "u32", value: colorFlag >>> 0 }
  ];
  if (overlay) {
    args.push({ type: "u32", value: 1 });
  }
  session.peer.sendPacket(0, makeVariantPacket(args), true);
}
function broadcastTalkBubble(world, netId, text, colorFlag = 0, overlay = false) {
  const args = [
    "OnTalkBubble",
    { type: "u32", value: netId >>> 0 },
    text,
    { type: "u32", value: colorFlag >>> 0 }
  ];
  if (overlay) {
    args.push({ type: "u32", value: 1 });
  }
  const pkt = makeVariantPacket(args);
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
}

// server/onVariant/OnDialogRequest.ts
var RGBA_RE = /^[0-9]{1,3}(,[0-9]{1,3}){3}$/;
function OnDialogRequest(session, dialogString, delayMs = 0) {
  const border = session.account.borderColor;
  const theme = border && border !== "Default" && RGBA_RE.test(border) ? `set_border_color|${border}
set_bg_color|${RGBA_RE.test(session.account.bgColor || "") ? session.account.bgColor : border}
` : "";
  session.peer.sendPacket(0, makeVariantPacket(["OnDialogRequest", theme + dialogString], -1, delayMs), true);
}

// server/tools/modern_dialog.ts
var ModernDialog = class _ModernDialog {
  spec;
  stack;
  constructor(dialogName, opts) {
    const widthMap = { sm: 540, md: 700, lg: 830, xl: 900 };
    const w = typeof opts?.width === "number" ? opts.width : opts?.width ? widthMap[opts.width] || 780 : 780;
    this.spec = {
      version: 1,
      dialogName,
      widthDp: w,
      minHeightDp: opts?.minHeightDp,
      minHeightVh: opts?.minHeightVh,
      embedData: {},
      blocks: []
    };
    this.stack = [this.spec.blocks];
  }
  /** Directly mount an official `/GameData/UI/*.rml` template with native `data-model` bindings. */
  useRmlDocument(rmlPath, models = {}) {
    this.spec.rmlDocument = rmlPath;
    this.spec.rmlModels = models;
    return this;
  }
  target() {
    return this.stack[this.stack.length - 1];
  }
  setDialogName(name) {
    this.spec.dialogName = name;
    return this;
  }
  setWidth(width) {
    const widthMap = { sm: 540, md: 700, lg: 830, xl: 900 };
    this.spec.widthDp = typeof width === "number" ? width : widthMap[width] || 780;
    return this;
  }
  setMinHeightVh(vh) {
    this.spec.minHeightVh = vh;
    return this;
  }
  setTitle(text, opts) {
    this.spec.title = {
      text,
      itemId: opts?.itemId,
      iconUrl: opts?.iconUrl
    };
    return this;
  }
  embedData(key, value) {
    if (!this.spec.embedData) this.spec.embedData = {};
    this.spec.embedData[key] = String(value);
    return this;
  }
  setCloseButtonId(buttonId) {
    this.spec.closeButtonId = buttonId;
    return this;
  }
  hideCloseButton(hide = true) {
    this.spec.hideCloseButton = hide;
    return this;
  }
  addText(text, opts) {
    this.target().push({
      type: "text",
      text,
      size: opts?.size || "md",
      align: opts?.align || "left",
      color: opts?.color
    });
    return this;
  }
  addSmallText(text, align = "left") {
    return this.addText(text, { size: "sm", align });
  }
  addSpacer(size = "sm") {
    this.target().push({ type: "spacer", size });
    return this;
  }
  addDivider() {
    this.target().push({ type: "divider" });
    return this;
  }
  beginSection(opts) {
    const children = [];
    this.target().push({
      type: "section",
      tone: opts?.tone || "teal",
      paddingDp: opts?.paddingDp,
      children
    });
    this.stack.push(children);
    return this;
  }
  endSection() {
    if (this.stack.length > 1) this.stack.pop();
    return this;
  }
  addCallout(text, tone = "warning") {
    this.target().push({ type: "callout", text, tone });
    return this;
  }
  addAccordion(title, content, opts) {
    const sub = new _ModernDialog(this.spec.dialogName);
    if (typeof content === "string") {
      sub.addText(content, { size: "sm" });
    } else {
      content(sub);
    }
    this.target().push({
      type: "accordion",
      title,
      variant: opts?.variant || "teal",
      defaultOpen: !!opts?.defaultOpen,
      bannerUrl: opts?.bannerUrl,
      children: sub.toSpec().blocks
    });
    return this;
  }
  addButton(id, label, opts) {
    this.target().push({
      type: "button",
      button: { id, label, ...opts }
    });
    return this;
  }
  addButtonRow(buttons, opts) {
    this.target().push({
      type: "button_row",
      buttons,
      justify: opts?.justify || "between",
      equalWidth: opts?.equalWidth
    });
    return this;
  }
  addCounterRow(opts) {
    this.target().push({
      type: "counter_row",
      ...opts
    });
    return this;
  }
  addRankBanner(opts) {
    this.target().push({
      type: "rank_banner",
      ...opts
    });
    return this;
  }
  addChallenges(opts) {
    this.target().push({
      type: "challenges",
      ...opts
    });
    return this;
  }
  addLeagueSummary(opts) {
    this.target().push({
      type: "league_summary",
      ...opts
    });
    return this;
  }
  addLeaderboard(opts) {
    this.target().push({
      type: "leaderboard",
      ...opts
    });
    return this;
  }
  addMailHeader(opts) {
    this.target().push({
      type: "mail_header",
      ...opts
    });
    return this;
  }
  addMailList(opts) {
    this.target().push({
      type: "mail_list",
      ...opts
    });
    return this;
  }
  addRewardGrid(rewards, disabled = false) {
    this.target().push({
      type: "reward_grid",
      rewards,
      disabled
    });
    return this;
  }
  addFormTable(rows, labelWidthDp = 200) {
    this.target().push({
      type: "form_table",
      labelWidthDp,
      rows
    });
    return this;
  }
  addFormRow(label, control, labelWidthDp = 200) {
    const arr = this.target();
    const prev = arr[arr.length - 1];
    if (prev && prev.type === "form_table" && prev.labelWidthDp === labelWidthDp) {
      prev.rows.push({ label, control });
    } else {
      arr.push({ type: "form_table", labelWidthDp, rows: [{ label, control }] });
    }
    return this;
  }
  addCountdown(prefix, seconds, expiredText = "Expired") {
    this.target().push({
      type: "countdown",
      prefix,
      seconds,
      expiredText
    });
    return this;
  }
  addIncompleteHint(text, requireFields) {
    this.target().push({
      type: "incomplete_hint",
      text,
      requireFields
    });
    return this;
  }
  toSpec() {
    return this.spec;
  }
  toJson() {
    return JSON.stringify(this.spec);
  }
  /**
   * Converts a Growtopia pipe-delimited dialog string (classic `DialogBuilder`
   * OR extended modern pipe commands) into a `ModernDialogSpec`, so ANY classic
   * dialog can also be displayed with the modern RmlUi theme seamlessly!
   */
  static fromPipeString(dialogStr) {
    const dlg = new _ModernDialog("popup");
    const lines = String(dialogStr || "").split(/\r?\n/);
    const pendingIconButtons = [];
    const flushIconButtons = () => {
      if (pendingIconButtons.length > 0) {
        dlg.addButtonRow(pendingIconButtons.splice(0, pendingIconButtons.length), { justify: "start" });
      }
    };
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const parts = line.split("|");
      const cmd = parts[0];
      if (cmd === "add_label_with_icon") {
        flushIconButtons();
        const size = parts[1];
        const text = parts[2] || "";
        const itemId = parseInt(parts[4] || "0", 10) || 0;
        if (size === "big" && !dlg.spec.title) {
          dlg.setTitle(text, { itemId: itemId || void 0 });
        } else {
          dlg.addCounterRow({ iconItemId: itemId || void 0, text });
        }
      } else if (cmd === "add_label") {
        flushIconButtons();
        const size = parts[1];
        const text = parts[2] || "";
        const align = parts[3] || "left";
        if (size === "big" && !dlg.spec.title) {
          dlg.setTitle(text);
        } else {
          dlg.addText(text, { size: size === "big" ? "lg" : "md", align });
        }
      } else if (cmd === "add_textbox") {
        flushIconButtons();
        dlg.addText(parts[1] || "", {
          size: "md",
          align: parts[2] || "left"
        });
      } else if (cmd === "add_smalltext") {
        flushIconButtons();
        dlg.addSmallText(parts[1] || "", parts[2] || "left");
      } else if (cmd === "add_spacer") {
        flushIconButtons();
        dlg.addSpacer(parts[1] === "big" ? "lg" : "sm");
      } else if (cmd === "add_text_input" || cmd === "add_text_input_password") {
        flushIconButtons();
        dlg.addFormRow(parts[2] || parts[1] || "Input", {
          kind: "input",
          name: parts[1] || "input",
          value: parts[3] || "",
          maxLen: parseInt(parts[4] || "64", 10) || 64,
          password: cmd === "add_text_input_password"
        });
      } else if (cmd === "add_text_box_input") {
        flushIconButtons();
        dlg.addFormRow(parts[2] || parts[1] || "Message", {
          kind: "input",
          name: parts[1] || "input",
          value: parts[3] || "",
          maxLen: parseInt(parts[4] || "240", 10) || 240,
          multiline: true,
          rows: parseInt(parts[5] || "3", 10) || 3
        });
      } else if (cmd === "add_checkbox") {
        flushIconButtons();
        dlg.addFormRow("", {
          kind: "checkbox",
          name: parts[1] || "check",
          label: parts[2] || "",
          checked: parts[3] === "1"
        });
      } else if (cmd === "add_button" || cmd === "add_small_font_button") {
        flushIconButtons();
        const btnId = parts[1] || "btn";
        const btnLabel = parts[2] || btnId;
        const color = /start|purple/i.test(btnId) ? "purple" : /buy|claim|accept|confirm|send|create/i.test(btnId) ? "green" : /delete|remove|cancel|ban|kick/i.test(btnId) ? "red" : "default";
        dlg.addButton(btnId, btnLabel, { color, size: cmd === "add_small_font_button" ? "sm" : "md" });
      } else if (cmd === "add_button_with_icon") {
        if (parts[2] === "END_LIST") {
          flushIconButtons();
        } else {
          pendingIconButtons.push({
            id: parts[1] || "item_btn",
            label: parts[2] || "",
            iconItemId: parseInt(parts[4] || "0", 10) || void 0,
            rightText: parts[5] || void 0,
            color: "default"
          });
        }
      } else if (cmd === "add_accordion") {
        flushIconButtons();
        dlg.addAccordion(parts[1] || "Details", parts[2] || "", {
          variant: parts[3] === "purple" ? "purple" : "teal",
          defaultOpen: parts[4] === "1"
        });
      } else if (cmd === "embed_data") {
        dlg.embedData(parts[1] || "data", parts[2] || "");
      } else if (cmd === "end_dialog") {
        flushIconButtons();
        if (parts[1]) dlg.setDialogName(parts[1]);
        const cancelLabel = parts[2] || "";
        const okLabel = parts[3] || "";
        const footerBtns = [];
        if (cancelLabel) {
          footerBtns.push({ id: "cancel", label: cancelLabel, color: "default", closeOnClick: true });
        }
        if (okLabel) {
          footerBtns.push({ id: "ok", label: okLabel, color: "green" });
        }
        if (footerBtns.length > 0) {
          dlg.addSpacer("sm");
          dlg.addButtonRow(footerBtns, { justify: footerBtns.length === 1 ? "center" : "end" });
        }
      }
    }
    flushIconButtons();
    return dlg.toSpec();
  }
};

// server/onVariant/OnModernDialogRequest.ts
function OnModernDialogRequest(session, dialog, delayMs = 0) {
  if (!session.peer) return;
  let payloadJson;
  if (dialog instanceof ModernDialog) {
    payloadJson = dialog.toJson();
  } else if (typeof dialog === "string") {
    const trimmed = dialog.trim();
    payloadJson = trimmed.startsWith("{") ? trimmed : JSON.stringify(ModernDialog.fromPipeString(dialog));
  } else {
    payloadJson = JSON.stringify(dialog);
  }
  session.peer.sendPacket(
    0,
    makeVariantPacket(["OnModernDialogRequest", payloadJson], -1, delayMs),
    true,
    false
  );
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

// server/onVariant/OnRemove.ts
function broadcastOnRemove(world, leaving) {
  const pkt = makeVariantPacket(["OnRemove", `netID|${leaving.netId}
pId|${leaving.account.userId}
`]);
  for (const p of world.peers) {
    if (p !== leaving) p.peer.sendPacket(0, pkt, true);
  }
}

// server/onVariant/OnSetPos.ts
function broadcastSetPos(world, netId, x, y) {
  const pkt = makeVariantPacket(["OnSetPos", { type: "vec2", x, y }], netId);
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
}

// server/onVariant/OnSetBux.ts
function OnSetBux(session) {
  session.peer.sendPacket(
    0,
    makeVariantPacket([
      "OnSetBux",
      { type: "i32", value: session.account.gems },
      { type: "i32", value: 0 },
      { type: "i32", value: isSuperSupporter(session.account) ? 1 : 0 },
      { type: "vec3", x: isSuperSupporter(session.account) ? 33796 : 0, y: isSuperSupporter(session.account) ? 1 : 0, z: 0 }
    ]),
    true
  );
}

// server/ranks/staff_hidden.ts
var hidden = /* @__PURE__ */ new WeakSet();
function isHiddenStaff(session) {
  return hidden.has(session);
}

// server/ranks/visibility.ts
function canSeePlayer(viewer, target) {
  if (viewer === target) return true;
  if (target.invis) return false;
  if (isHiddenStaff(target) && rankLevel(viewer.account) < rankLevel(target.account)) return false;
  return true;
}

// server/onVariant/OnSetClothing.ts
function buildSetClothingPacket(subject, itemsDb, playSfx = false) {
  const c = getClothingVector(subject.account, itemsDb);
  const skinU32 = effectiveSkin(subject.account, !!subject.invis) >>> 0;
  return makeVariantPacket(
    [
      "OnSetClothing",
      { type: "vec3", x: c[0], y: c[1], z: c[2] },
      { type: "vec3", x: c[3], y: c[4], z: c[5] },
      { type: "vec3", x: c[6], y: c[7], z: c[8] },
      { type: "u32", value: skinU32 },
      { type: "vec3", x: c[9], y: playSfx ? 1 : 0, z: 0 }
    ],
    subject.netId
  );
}
function OnSetClothing(target, subject, itemsDb, playSfx = false) {
  target.peer.sendPacket(0, buildSetClothingPacket(subject, itemsDb, playSfx), true);
}
function broadcastSetClothing(world, subject, itemsDb, playSfx = false) {
  const pkt = buildSetClothingPacket(subject, itemsDb, playSfx);
  for (const p of world.peers) {
    if (!canSeePlayer(p, subject)) continue;
    p.peer.sendPacket(0, pkt, true);
  }
  notifyRenderWorldDirty(world.name, subject.account.userId);
}
function applySkinColorUpdate(subject, worldOrPlaySfx, maybePlaySfx = false) {
  const playSfx = typeof worldOrPlaySfx === "boolean" ? worldOrPlaySfx : maybePlaySfx;
  const skinU32 = effectiveSkin(subject.account, !!subject.invis) >>> 0;
  const skinPkt = makeVariantPacket(["OnChangeSkin", { type: "u32", value: skinU32 }], subject.netId);
  if (subject.world) {
    for (const p of subject.world.peers) p.peer.sendPacket(0, skinPkt, true);
    if (playSfx) {
      const sfxPkt = makeVariantPacket(["OnPlayPositioned", "audio/change_clothes.wav"], subject.netId);
      for (const p of subject.world.peers) p.peer.sendPacket(0, sfxPkt, true);
    }
  } else {
    subject.peer.sendPacket(0, skinPkt, true);
  }
  notifyRenderWorldDirty(subject.world?.name ?? null, subject.account.userId);
}

// server/onVariant/OnSetCurrentWeather.ts
function broadcastCurrentWeather(world) {
  const pkt = makeVariantPacket(["OnSetCurrentWeather", { type: "i32", value: world.weatherId }]);
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
  notifyRenderWorldDirty(world.name);
}
function broadcastSetCurrentWeather(world, weatherId) {
  if (weatherId !== void 0) world.weatherId = weatherId;
  broadcastCurrentWeather(world);
}

// server/onVariant/OnPlayPositioned.ts
function OnPlayPositioned(session, file, delayMs = 0) {
  const netId = session.world ? session.netId : -1;
  session.peer.sendPacket(0, makePlayPositionedPacket(netId, file, delayMs), true);
}
function broadcastPositionedSfx(world, netId, file, delayMs = 0, exclude) {
  if (!world) return;
  const pkt = makePlayPositionedPacket(netId, file, delayMs);
  for (const p of world.peers) if (p !== exclude) p.peer.sendPacket(0, pkt, true);
}

// server/onVariant/OnNameChanged.ts
function broadcastNameChanged(sessionOrWorld, maybeSession) {
  const session = maybeSession ?? sessionOrWorld;
  const name = displayName(session);
  const shown = makeVariantPacket(["OnNameChanged", name], session.netId);
  const blank = makeVariantPacket(["OnNameChanged", ""], session.netId);
  for (const p of liveSessions) {
    p.peer.sendPacket(0, session.invis && p !== session ? blank : shown, true);
  }
}
function refreshWorldNames(world) {
  for (const p of world.peers) broadcastNameChanged(p);
}

// server/database/world-policy.ts
var RESERVED_WORLDS = /* @__PURE__ */ new Set([
  "EXIT",
  "ERROR",
  "ADMIN",
  "MODERATOR",
  "SYSTEM",
  "SETH",
  "HAMUMU",
  "RTSOFT",
  "MIKEHOMMEL"
]);
var CLOSED_EVENT_WORLDS = /* @__PURE__ */ new Set(["GROWGANOTH", "LEGENDARYMOUNTAIN"]);
function worldDestination(raw) {
  const name = String(raw || "").trim().toUpperCase();
  if (!name || name === "EXIT") return { kind: "exit" };
  if (!/^[A-Z0-9]{1,24}$/.test(name)) return { kind: "invalid", reason: "Use 1\u201324 letters or numbers only for a world name." };
  if (RESERVED_WORLDS.has(name)) return { kind: "invalid", reason: "That world name is reserved to prevent confusion." };
  if (CLOSED_EVENT_WORLDS.has(name)) return { kind: "invalid", reason: "This special world is not open on this server." };
  return { kind: "world", name };
}
function isPlayableWorldName(name) {
  return worldDestination(name).kind === "world";
}

// server/onVariant/RequestWorldSelectMenu.ts
var GAZETTE_NEWS = [
  {
    title: `Welcome to ${SERVER_NAME}`,
    body: "Original-reference items, secure GrowID registration, saved outfits and native Shop."
  },
  {
    title: "Useful Commands",
    body: "Use `5/find <name>`` to browse items, `5/rank`` to see your role, `5/mods`` for online staff, and `5/help`` for commands."
  },
  {
    title: "PC Controls & Fullscreen",
    body: "Open `wOptions`` anytime to toggle `wFullscreen`` or customize PC controls in `wEdit Hotkeys``!"
  }
];
var MAIN_WORLD = "START";
var peersOf = (w) => w ? w.peers.size : 0;
function RequestWorldSelectMenu(session, worlds) {
  const lines = [];
  const row = (name, peers) => `add_floater|${name}|${peers > 0 ? peers : ""}|1|${peers > 0 ? 56743 : 3417414143}`;
  lines.push(`default|${MAIN_WORLD}`);
  lines.push("add_filter|");
  lines.push("");
  const shown = /* @__PURE__ */ new Set();
  const occupied = Array.from(worlds.values()).filter((w) => w.peers.size > 0).sort((x, y) => y.peers.size - x.peers.size || x.name.localeCompare(y.name));
  for (const w of occupied) {
    shown.add(w.name);
    lines.push(row(w.name, w.peers.size));
  }
  if (!shown.has(MAIN_WORLD)) lines.push(row(MAIN_WORLD, peersOf(worlds.get(MAIN_WORLD))));
  lines.push("");
  const recent = (session.account.recentWorlds || []).filter((n) => isPlayableWorldName(n)).filter((n) => worlds.has(n) && !shown.has(n)).slice(0, 8);
  for (const name of recent) {
    shown.add(name);
    lines.push(row(name, peersOf(worlds.get(name))));
  }
  if (recent.length > 0) lines.push("");
  session.peer.sendPacket(
    0,
    makeVariantPacket(["OnRequestWorldSelectMenu", lines.join("\n") + "\n"]),
    true
  );
}

// server/onVariant/OnEmoticonDataChanged.ts
var BASE_GROWMOJI_STRING = "(wl)|\u0101|1&(yes)|\u0102|1&(no)|\u0103|1&(love)|\u0104|1&(oops)|\u0105|1&(shy)|\u0106|1&(wink)|\u0107|1&(tongue)|\u0108|1&(agree)|\u0109|1&(sleep)|\u010A|1&(punch)|\u010B|1&(music)|\u010C|1&(build)|\u010D|1&(megaphone)|\u010E|1&(sigh)|\u010F|1&(mad)|\u0110|1&(wow)|\u0111|1&(dance)|\u0112|1&(see-no-evil)|\u0113|1&(bheart)|\u0114|1&(heart)|\u0115|1&(grow)|\u0116|1&(gems)|\u0117|1&(kiss)|\u0118|1&(gtoken)|\u0119|1&(lol)|\u011A|1&(smile)|\u0100|1&(cool)|\u011C|1&(cry)|\u011D|1&(vend)|\u011E|1&(bunny)|\u011B|1&(cactus)|\u011F|1&(pine)|\u0124|1&(peace)|\u0123|1&(terror)|\u0121|1&(troll)|\u0120|1&(evil)|\u0122|1&(fireworks)|\u0126|1&(football)|\u0125|1&(alien)|\u0127|1&(party)|\u0128|1&(pizza)|\u0129|1&(clap)|\u012A|1&(song)|\u012B|1&(ghost)|\u012C|1&(nuke)|\u012D|1&(halo)|\u012E|1&(turkey)|\u012F|1&(gift)|\u0130|1&(cake)|\u0131|1&(heartarrow)|\u0132|1&(lucky)|\u0133|1&(shamrock)|\u0134|1&(grin)|\u0135|1&(ill)|\u0136|1&(eyes)|\u0137|1&(weary)|\u0138|1&(moyai)|\u013C|1&(plead)|\u013D|1&(fire)|\u013E|1&(flirty)|\u013F|1&(lightbulb)|\u0140|1&(moneymouth)|\u0141|1&(nerd)|\u0142|1&(skull)|\u0143|1&(trophy)|\u0144|1&(wilted)|\u0145|1&";
var SPECIAL_GROWMOJI_STRING = "";
var FULL_GROWMOJI_STRING = BASE_GROWMOJI_STRING + SPECIAL_GROWMOJI_STRING;
function OnEmoticonDataChanged(session, notification = false, timeout = 0) {
  if (notification) {
    const notifPkt = makeVariantPacket([
      "OnAddNotification",
      "interface/large/friend_button.rttex",
      "You've unlocked some new `$Growmojis``!",
      "audio/hub_open.wav",
      { type: "i32", value: timeout }
    ]);
    session.peer.sendPacket(0, notifPkt, true);
  }
  const pkt = makeVariantPacket([
    "OnEmoticonDataChanged",
    { type: "i32", value: 201560520 },
    FULL_GROWMOJI_STRING
  ]);
  session.peer.sendPacket(0, pkt, true);
}

// server/onVariant/OnBillboardChange.ts
function OnBillboardChange(target, subject) {
  const b = subject.account.billboard;
  if (!b) return;
  const billFlags = `${b.show ? 1 : 0},${b.buying ? 1 : 0}`;
  target.peer.sendPacket(
    0,
    makeVariantPacket(
      [
        "OnBillboardChange",
        { type: "i32", value: subject.netId },
        { type: "i32", value: b.itemId },
        billFlags,
        { type: "i32", value: b.priceWl },
        { type: "i32", value: b.perItem ? 1 : 0 }
      ],
      subject.netId
    ),
    true
  );
}
function broadcastBillboardChange(world, subject) {
  for (const p of world.peers) {
    if (!canSeePlayer(p, subject)) continue;
    OnBillboardChange(p, subject);
  }
}

// server/progression/catalog.ts
var groups = [
  ["blocks_placed", [100, 1e3, 1e5], ["Builder", "Pro Builder", "Expert Builder"], 0],
  ["trees_harvested", [100, 1e3, 1e5], ["Farmer", "Farmer In The Dell", "Farmasaurus Rex"], 3],
  ["blocks_broken", [100, 1e3, 1e5], ["Demolition", "Wrecking Crew", "Annihilator"], 6],
  ["gems_held", [1e3, 25e3, 5e5], ["Packrat", "Hoarder", "Filthy Rich"], 9],
  ["gems_spent", [1e4, 1e5, 1e6], ["Big Spender", "Ol' Moneybags", "One MEEELlion"], 12],
  ["items_trashed", [5e3, 5e4, 5e5], ["Trashman", "Givin' A Hoot", "OCD"], 15],
  ["consumables_used", [100, 1e3, 25e3], ["Paint The Town Blue", "Splat!", "Mad Vandal"], 18],
  ["backpack", [26, 86, 196], ["Embiggened", "Space Commander", "Master Of Space And Time"], 21],
  ["level", [10, 50, 99], ["Ding!", "Long Time Fan", "Obsessive Growtopian"], 27],
  ["other_players", [20, 50, 70], ["Social Butterfly", "Social Monarch", "Kevin Bacon"], 31]
];
var ACHIEVEMENTS = groups.flatMap(([metric, targets, titles, firstId]) => targets.map((target, i) => ({ id: `${metric}_${i + 1}`, metric, target, title: titles[i], division: ["Bronze", "Silver", "Gold"][i], classicId: firstId + i })));
ACHIEVEMENTS.push(
  { id: "lock_used", title: "Mine, All Mine", metric: "locks_used", target: 1, division: "Bronze", classicId: 24 },
  { id: "world_lock_used", title: "This Land Is My Land", metric: "world_locks_used", target: 1, division: "Gold", classicId: 26 },
  { id: "supporter", title: "Supporter", metric: "supporter", target: 1, division: "Gold", classicId: 30 }
);
var achievementTitle = (a) => `${a.title} (Classic)`;

// server/progression/model.ts
var MAX_LEVEL = 125;
var SUPER_SUPPORTER_LEVEL = 50;
var xpRequired = (level) => 50 * (level * level + 2);
var integer = (n, min, max, fallback = min) => typeof n === "number" && Number.isSafeInteger(n) ? Math.max(min, Math.min(max, n)) : fallback;
function normalizeProgression(raw) {
  const level = integer(raw?.level, 1, MAX_LEVEL);
  const record = (input) => {
    const out = /* @__PURE__ */ Object.create(null);
    if (input && typeof input === "object" && !Array.isArray(input)) {
      for (const [key, value] of Object.entries(input).slice(0, 512)) {
        if (/^[a-z][a-z0-9_]{0,63}$/.test(key) && key !== "constructor" && key !== "prototype") out[key] = integer(value, 0, Number.MAX_SAFE_INTEGER);
      }
    }
    return out;
  };
  return {
    version: 1,
    level,
    xp: level === MAX_LEVEL ? 0 : integer(raw?.xp, 0, xpRequired(level) - 1),
    superSupporter: raw?.superSupporter === true || level >= SUPER_SUPPORTER_LEVEL,
    hideStatus: raw?.hideStatus === true,
    counters: record(raw?.counters),
    earned: record(raw?.earned)
  };
}
function addXp(p, amount) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1e7) return;
  p.xp += amount;
  while (p.level < MAX_LEVEL && p.xp >= xpRequired(p.level)) {
    p.xp -= xpRequired(p.level);
    p.level++;
  }
  if (p.level === MAX_LEVEL) p.xp = 0;
  if (p.level >= SUPER_SUPPORTER_LEVEL) p.superSupporter = true;
}
function farmingXp(rarity) {
  return 1 + Math.floor(Math.max(0, Math.min(200, rarity === 999 ? 0 : rarity)) / 5);
}

// server/progression/pass.ts
var PASS_REWARDS = [
  { key: "claim_p2p_150", points: 150, itemId: 13022, count: 1, page: 1, royal: true },
  { key: "claim_f2p_150", points: 150, itemId: 5706, count: 20, page: 1, royal: false },
  { key: "claim_p2p_300", points: 300, itemId: 13026, count: 1, page: 1, royal: true },
  { key: "claim_f2p_300", points: 300, itemId: 10842, count: 1, page: 1, royal: false },
  { key: "claim_p2p_450", points: 450, itemId: 10858, count: 1, page: 1, royal: true },
  { key: "claim_p2p_600", points: 600, itemId: 1486, count: 2, page: 1, royal: true },
  { key: "claim_f2p_600", points: 600, itemId: 10838, count: 1, page: 1, royal: false },
  { key: "claim_p2p_750", points: 750, itemId: 2480, count: 1, page: 1, royal: true },
  { key: "claim_p2p_900", points: 900, itemId: 15508, count: 1, page: 1, royal: true },
  { key: "claim_f2p_900", points: 900, itemId: 1486, count: 2, page: 1, royal: false },
  { key: "claim_p2p_1100", points: 1100, itemId: 8196, count: 4, page: 2, royal: true },
  { key: "claim_p2p_1300", points: 1300, itemId: 3684, count: 1, page: 2, royal: true },
  { key: "claim_f2p_1300", points: 1300, itemId: 10834, count: 1, page: 2, royal: false },
  { key: "claim_p2p_1500", points: 1500, itemId: 10858, count: 2, page: 2, royal: true },
  { key: "claim_p2p_1700", points: 1700, itemId: 3562, count: 1, page: 2, royal: true },
  { key: "claim_f2p_1700", points: 1700, itemId: 10836, count: 1, page: 2, royal: false },
  { key: "claim_p2p_1900", points: 1900, itemId: 2480, count: 1, page: 2, royal: true },
  { key: "claim_p2p_2100", points: 2100, itemId: 13024, count: 1, page: 2, royal: true },
  { key: "claim_f2p_2100", points: 2100, itemId: 10858, count: 1, page: 2, royal: false },
  { key: "claim_p2p_2350", points: 2350, itemId: 1488, count: 1, page: 3, royal: true },
  { key: "claim_p2p_2600", points: 2600, itemId: 1486, count: 2, page: 3, royal: true },
  { key: "claim_f2p_2600", points: 2600, itemId: 2992, count: 1, page: 3, royal: false },
  { key: "claim_p2p_3100", points: 3100, itemId: 8196, count: 4, page: 3, royal: true },
  { key: "claim_f2p_3100", points: 3100, itemId: 1486, count: 5, page: 3, royal: false },
  { key: "claim_p2p_3350", points: 3350, itemId: 2480, count: 1, page: 3, royal: true },
  { key: "claim_p2p_3600", points: 3600, itemId: 15510, count: 1, page: 3, royal: true },
  { key: "claim_f2p_3600", points: 3600, itemId: 10858, count: 2, page: 3, royal: false },
  { key: "claim_p2p_3900", points: 3900, itemId: 942, count: 1, page: 3, royal: true },
  { key: "claim_p2p_4200", points: 4200, itemId: 1486, count: 5, page: 4, royal: true },
  { key: "claim_f2p_4200", points: 4200, itemId: 2478, count: 5, page: 4, royal: false },
  { key: "claim_p2p_4500", points: 4500, itemId: 10858, count: 2, page: 4, royal: true },
  { key: "claim_p2p_4800", points: 4800, itemId: 2992, count: 1, page: 4, royal: true },
  { key: "claim_f2p_4800", points: 4800, itemId: 10842, count: 1, page: 4, royal: false },
  { key: "claim_p2p_5100", points: 5100, itemId: 2480, count: 1, page: 4, royal: true },
  { key: "claim_p2p_5400", points: 5400, itemId: 13574, count: 1, page: 4, royal: true },
  { key: "claim_f2p_5400", points: 5400, itemId: 13022, count: 1, page: 4, royal: false },
  { key: "claim_p2p_5800", points: 5800, itemId: 10842, count: 1, page: 4, royal: true },
  { key: "claim_p2p_6200", points: 6200, itemId: 10838, count: 1, page: 5, royal: true },
  { key: "claim_f2p_6200", points: 6200, itemId: 5706, count: 50, page: 5, royal: false },
  { key: "claim_p2p_6600", points: 6600, itemId: 10834, count: 1, page: 5, royal: true },
  { key: "claim_p2p_7000", points: 7e3, itemId: 10836, count: 1, page: 5, royal: true },
  { key: "claim_f2p_7000", points: 7e3, itemId: 8196, count: 1, page: 5, royal: false },
  { key: "claim_p2p_7400", points: 7400, itemId: 2480, count: 1, page: 5, royal: true },
  { key: "claim_p2p_7800", points: 7800, itemId: 13574, count: 1, page: 5, royal: true },
  { key: "claim_f2p_7800", points: 7800, itemId: 2992, count: 1, page: 5, royal: false },
  { key: "claim_p2p_8400", points: 8400, itemId: 20694, count: 1, page: 5, royal: true },
  { key: "claim_f2p_8400", points: 8400, itemId: 5202, count: 1, page: 5, royal: false }
];
var PASS_REWARD_BY_KEY = new Map(PASS_REWARDS.map((r) => [r.key, r]));
function passState(acct) {
  if (!acct.growPass || typeof acct.growPass !== "object") acct.growPass = {};
  const st = acct.growPass;
  if (!Array.isArray(st.claimed)) st.claimed = [];
  if (!Array.isArray(st.bonusClaimed)) st.bonusClaimed = [];
  if (!st.goals || typeof st.goals !== "object") st.goals = {};
  return st;
}
function passPoints(acct) {
  const p = passState(acct).points;
  return typeof p === "number" && Number.isFinite(p) ? Math.max(0, Math.floor(p)) : 0;
}
function addPassPoints(acct, amount) {
  const st = passState(acct);
  st.points = passPoints(acct) + Math.max(0, Math.floor(amount));
  return st.points;
}
var LIFE_GOALS = [
  { key: "seed", label: "`8Seed Goal:`` Earn 1,000 XP", icon: 3, requirement: 1e3, points: 20 },
  { key: "gem", label: "`8Gem Goal: ``Smash 1000 rarity of blocks", icon: 112, requirement: 1e3, points: 20 },
  { key: "exp", label: "`8Experience Goal:`` Harvest 800 rarity from trees", icon: 1488, requirement: 800, points: 20 }
];
function lifeGoalState(acct, key) {
  const goals = passState(acct).goals;
  const cur = goals[key];
  if (!cur || typeof cur !== "object") goals[key] = {};
  return goals[key];
}
function addLifeGoalProgress(acct, key, amount) {
  const def = LIFE_GOALS.find((g) => g.key === key);
  if (!def || amount <= 0) return false;
  const st = lifeGoalState(acct, key);
  if (st.givenUp || st.completed) return false;
  st.progress = Math.max(0, (st.progress || 0) + amount);
  if (st.progress >= def.requirement) {
    st.progress = def.requirement;
    st.completed = true;
    addPassPoints(acct, def.points);
    return true;
  }
  return false;
}

// server/tools/create_dialog.ts
var DialogBuilder = class {
  lines = ["set_default_color|`o"];
  setDefaultColor(colorCode) {
    this.lines[0] = `set_default_color|${colorCode}`;
    return this;
  }
  addLabel(size, text, align = "left") {
    this.lines.push(`add_label|${size}|${text}|${align}|`);
    return this;
  }
  addLabelWithIcon(size, text, itemId, align = "left") {
    this.lines.push(`add_label_with_icon|${size}|${text}|${align}|${itemId}|`);
    return this;
  }
  /** Native add_achieve uses game/amorkolg.rttex, not an inventory item. */
  addAchievement(title, status, icon) {
    if (!Number.isInteger(icon) || icon < 0 || icon > 127) throw new RangeError("Invalid achievement atlas index");
    const clean = (value) => value.replace(/[|\r\n\0]/g, " ");
    this.lines.push(`add_achieve|${clean(title)}|${clean(status)}|left|${icon}|`);
    return this;
  }
  addTextbox(text, align = "left") {
    this.lines.push(`add_textbox|${text}|${align}|`);
    return this;
  }
  addSmallText(text, align = "left") {
    this.lines.push(`add_smalltext|${text}|${align}|`);
    return this;
  }
  addSmalltext(text, align = "left") {
    return this.addSmallText(text, align);
  }
  addTextInput(name, label, defaultValue, maxLen) {
    this.lines.push(`add_text_input|${name}|${label}|${defaultValue}|${maxLen}|`);
    return this;
  }
  addTextInputPassword(name, label, defaultValue, maxLen) {
    this.lines.push(`add_text_input_password|${name}|${label}|${defaultValue}|${maxLen}|`);
    return this;
  }
  addTextBoxInput(name, label, defaultValue, maxLen, lines = 3) {
    this.lines.push(`add_text_box_input|${name}|${label}|${defaultValue}|${maxLen}|${lines}|`);
    return this;
  }
  customSpacing(x, y) {
    this.lines.push(`set_custom_spacing|x:${x};y:${y}|`);
    return this;
  }
  customButton(name, image) {
    this.lines.push(`add_custom_button|${name}|image:interface/large/${image}.rttex;image_size:400,260;width:0.19;|`);
    return this;
  }
  customBreak() {
    this.lines.push("add_custom_break|");
    return this;
  }
  addButton(name, label, flags = "noflags") {
    this.lines.push(`add_button|${name}|${label}|${flags}|0|0|`);
    return this;
  }
  addSmallFontButton(name, label, flags = "noflags") {
    this.lines.push(`add_small_font_button|${name}|${label}|${flags}|0|0|`);
    return this;
  }
  addButtonWithIcon(name, label, frameOrItemId, itemIdOrFrame = "staticBlueFrame", countText = "") {
    const frame = typeof frameOrItemId === "number" ? itemIdOrFrame : frameOrItemId;
    const itemId = typeof frameOrItemId === "number" ? frameOrItemId : Number(itemIdOrFrame);
    this.lines.push(`add_button_with_icon|${name}|${label}|${frame}|${itemId}|${countText}|`);
    return this;
  }
  endButtonWithIconList() {
    this.lines.push("add_button_with_icon||END_LIST|noflags|0||");
    return this;
  }
  addImageButton(name, rttexPath, flags = "bannerlayout") {
    this.lines.push(`add_image_button|${name}|${rttexPath}|${flags}|||`);
    return this;
  }
  addUrlButton(name, label, url, tooltip = "Open link?", flags = "noflags") {
    this.lines.push(`add_url_button|${name}|${label}|${flags}|${url}|${tooltip}|0|0|`);
    return this;
  }
  addCheckbox(name, label, checked) {
    this.lines.push(`add_checkbox|${name}|${label}|${checked ? 1 : 0}|`);
    return this;
  }
  /**
   * Native WASM color/transparency slider (`server/client/color-slider-dialog.ts`):
   *   `add_color_slider|<name>|<label>|<mode>|<value>|<max>|`
   */
  addColorSlider(name, label, mode, value, max = mode === "h" ? 360 : mode === "r" || mode === "g" || mode === "b" ? 255 : 100) {
    const cleanName3 = name.replace(/[|\r\n\0]/g, "");
    const cleanLabel = label.replace(/[|\r\n\0]/g, " ");
    const m = Math.max(1, Math.min(9999, Math.round(max)));
    const v = Math.max(0, Math.min(m, Math.round(value)));
    this.lines.push(`add_color_slider|${cleanName3}|${cleanLabel}|${mode}|${v}|${m}|`);
    return this;
  }
  addItemPicker(name, label, promptText = "Choose an item") {
    this.lines.push(`add_item_picker|${name}|${label}|${promptText}|`);
    return this;
  }
  addPlayerPicker(name, label) {
    this.lines.push(`add_player_picker|${name}|${label}|`);
    return this;
  }
  addPlayerInfo(playerName, level, xpCurrent, xpRequired2) {
    this.lines.push(`add_player_info|${playerName}|${level}|${xpCurrent}|${xpRequired2}|`);
    return this;
  }
  addSpacer(size = "small") {
    this.lines.push(`add_spacer|${size}|`);
    return this;
  }
  addQuickExit() {
    this.lines.push("add_quick_exit|");
    return this;
  }
  embedData(key, value) {
    this.lines.push(`embed_data|${key}|${value}`);
    return this;
  }
  raw(line) {
    const cleaned = line.replace(/\n+$/, "");
    if (cleaned) this.lines.push(cleaned);
    return this;
  }
  endDialog(name, cancelBtn = "", acceptBtn = "") {
    this.lines.push(`end_dialog|${name}|${cancelBtn}|${acceptBtn}|`);
    return this.lines.join("\n");
  }
};

// server/playmods/wearable-messages.ts
var WEARABLE_MESSAGES = {
  98: ["Enhanced Digging", "You can smash bricks more quickly.", "Smash time is over."],
  4590: ["Dragoscarf", "This dragon's got your back!", "Your neck feels empty."],
  2976: ["Eye Beam", "Your eyes can reach further.", "Your eyes go back to normal."],
  1542: ["Fishy", "You hold a very dead fish.", "The fish is gone."],
  10780: ["Giving Growaxe", "A dark blade is in your hand.", "Your hand is empty again."],
  818: ["Double Jump", "You can jump once more in mid-air.", "You're back on the ground."],
  3894: ["Speedy", "You move faster.", "You move at normal speed."],
  496: ["Speedy", "You move faster.", "You move at normal speed."],
  10132: ["Speedy Pendant", "You move faster.", "You move at normal speed."],
  1204: ["Focused Eyes", "Give people the evil eye.", "Your vision is normal."],
  2388: ["Hammer Time", "Hammer time!", "Hammer time is over."],
  9058: ["Cursed Blade", "A curse hums in your hand.", "The curse lifts."],
  4748: ["Extra Reach", "You can build a little farther.", "You can't reach as far."]
};

// server/progression/daily_quest.ts
var import_node_fs3 = __toESM(require("node:fs"));
var import_node_path3 = __toESM(require("node:path"));
var POOL_BLOCKS = [
  231,
  487,
  483,
  2019,
  427,
  1757,
  2009,
  281,
  781,
  329,
  459,
  1041,
  421,
  2787,
  2789,
  1043,
  2797,
  181,
  613,
  65,
  4983,
  283,
  553,
  425,
  4635,
  987,
  627,
  2017,
  989,
  61,
  4639,
  973,
  3523,
  331,
  265,
  859,
  433,
  253,
  339,
  1105,
  439,
  4567,
  333,
  677,
  5673,
  1427,
  5603,
  183,
  10533,
  5731,
  7223,
  10833,
  6035,
  6813,
  1113,
  1047,
  653,
  2811,
  4703,
  1429,
  847,
  665,
  485,
  1613,
  833,
  2025,
  1775,
  3931,
  429,
  3831,
  423,
  437,
  1773,
  4767,
  1299,
  361,
  667,
  2815,
  3473,
  301,
  4637,
  5683,
  2709,
  415,
  955,
  461,
  861,
  9389,
  5467,
  2791,
  2815,
  1803,
  419,
  2027,
  685,
  555,
  741,
  10531,
  5729,
  7221,
  10831,
  6033,
  6811,
  621,
  6401,
  1107,
  359,
  3471,
  855,
  309,
  1685,
  1449,
  1309,
  441,
  1111,
  221,
  1431,
  3065,
  9307,
  1257,
  1501,
  1109,
  4641,
  3587,
  1103,
  417,
  743,
  431,
  3823,
  2949,
  1131,
  3825,
  727,
  5379,
  729,
  187,
  787,
  5459,
  4785,
  3261,
  3521,
  2293,
  2309,
  2321,
  2333,
  5461,
  3721,
  327,
  247,
  63,
  3479,
  445,
  4783,
  299,
  863,
  8935,
  1451,
  261,
  1871,
  1499,
  455,
  9391,
  683,
  1159,
  551,
  1745,
  411,
  3005,
  557,
  687,
  4799,
  559,
  4643,
  3899,
  1605,
  9309,
  567,
  565,
  1154,
  3827,
  1327,
  1767,
  993,
  1157,
  563,
  4721,
  115,
  1423,
  10515,
  1329,
  6545,
  287,
  669,
  777,
  5463,
  1655,
  1599,
  561,
  4585,
  3413,
  4745,
  1771,
  2011,
  1161,
  1729,
  3757,
  3753,
  321,
  3265,
  3263,
  623,
  775,
  6397,
  129,
  4667,
  759,
  3767,
  1529,
  6543,
  4707,
  3835,
  1435,
  651,
  8929,
  569,
  527,
  3287,
  1595,
  6063,
  2795,
  1003,
  1731,
  4943,
  4963,
  597,
  4669,
  1531,
  1523,
  625,
  4297,
  599,
  657,
  571,
  873,
  3755,
  2969,
  1725,
  4603,
  1447,
  3267,
  5375,
  1683
];
var POOL_SEEDS = [
  3567,
  13,
  57,
  17,
  381,
  1139,
  21,
  101,
  379,
  117,
  27,
  23,
  581,
  195,
  105,
  191,
  377,
  1307,
  697,
  881,
  167,
  185,
  1323,
  165,
  3783,
  369,
  25,
  171,
  53,
  103,
  179,
  29,
  249,
  177,
  1325,
  337,
  189,
  169,
  55,
  223,
  175,
  885,
  119,
  3573,
  199,
  549,
  681,
  655,
  107,
  163,
  31,
  671,
  889,
  887,
  193,
  127,
  1433,
  173,
  7631,
  413,
  3571,
  3569,
  2809,
  9393,
  225,
  111,
  109,
  201,
  59,
  607,
  285,
  2029,
  2013,
  2015,
  1611,
  995,
  997,
  963,
  1481,
  219,
  197,
  2023,
  2021,
  9331,
  1305,
  823,
  1039,
  231,
  487,
  483,
  2019,
  427,
  1757,
  2009,
  281,
  781,
  329,
  459,
  1041,
  421,
  2787,
  2789,
  1043,
  2797,
  181,
  613,
  65,
  4983,
  283,
  553,
  425,
  4635,
  987,
  627,
  2017,
  989,
  61,
  4639,
  973,
  3523,
  331,
  265,
  859,
  433,
  253,
  339,
  1105,
  439,
  4567,
  333,
  677,
  5673,
  1427,
  5603,
  183,
  10533,
  5731,
  7223,
  10833,
  6035,
  6813,
  1113,
  1047,
  653,
  2811,
  4703,
  1429,
  847,
  665
];
function rollCount(maxExclusive) {
  return Math.floor(Math.random() * maxExclusive) + 1;
}
function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}
function todayDay(date = /* @__PURE__ */ new Date()) {
  return date.getDate();
}
function dateKey(date = /* @__PURE__ */ new Date()) {
  return date.getFullYear() * 1e4 + (date.getMonth() + 1) * 100 + date.getDate();
}
function rollDailyQuest(date = /* @__PURE__ */ new Date()) {
  const jitter = () => Math.random() < 0.5 ? -1 : 0;
  const item1 = pick(POOL_BLOCKS) + jitter();
  const item2 = pick(POOL_SEEDS) + jitter();
  return {
    item1,
    item2,
    item1c: rollCount(200),
    item2c: rollCount(100),
    day: todayDay(date),
    dayKey: dateKey(date)
  };
}
var DailyQuestStore = class {
  file;
  current = null;
  constructor(dataStoreDir) {
    this.file = import_node_path3.default.join(dataStoreDir, "daily_quest.json");
  }
  /** ReuGT `daily_quest()`: load, and roll again when the stored day is not today. */
  get(date = /* @__PURE__ */ new Date()) {
    const key = dateKey(date);
    if (this.current && this.current.dayKey === key) return this.current;
    if (!this.current) this.load();
    if (this.current && this.current.dayKey === key) return this.current;
    this.current = rollDailyQuest(date);
    this.save();
    return this.current;
  }
  /** ReuGT stores the turn-in day as `pInfo(peer)->dd`, compared against `today_day`. */
  isClaimed(turnedInDayKey, date = /* @__PURE__ */ new Date()) {
    return turnedInDayKey === dateKey(date);
  }
  /** True when the player still owes today's delivery. */
  isOpen(turnedInDayKey, date = /* @__PURE__ */ new Date()) {
    return !this.isClaimed(turnedInDayKey, date);
  }
  load() {
    try {
      if (!import_node_fs3.default.existsSync(this.file)) return;
      const raw = JSON.parse(import_node_fs3.default.readFileSync(this.file, "utf8"));
      if (typeof raw.item1 === "number" && typeof raw.item2 === "number" && typeof raw.item1c === "number" && typeof raw.item2c === "number") {
        const day = typeof raw.day === "number" ? raw.day : 0;
        const now = /* @__PURE__ */ new Date();
        const dayKey = typeof raw.dayKey === "number" ? raw.dayKey : day === now.getDate() ? dateKey(now) : 0;
        this.current = { item1: raw.item1, item2: raw.item2, item1c: raw.item1c, item2c: raw.item2c, day, dayKey };
      }
    } catch {
      this.current = null;
    }
  }
  save() {
    try {
      import_node_fs3.default.writeFileSync(this.file, JSON.stringify(this.current) + "\n");
    } catch {
    }
  }
};
var stores = /* @__PURE__ */ new WeakMap();
function dailyQuestFor(ctx, date = /* @__PURE__ */ new Date()) {
  let store = stores.get(ctx);
  if (!store) {
    store = new DailyQuestStore(ctx.dataStoreDir);
    stores.set(ctx, store);
  }
  return store.get(date);
}

// server/database/ancestral-colors.ts
var ANCESTRAL_COLOURS = {
  5078: { seedItemId: 5079, family: "Totem of Wisdom", level: 1, color1: 4287121926, color2: 4294557478, legacySeedColor: 105548031 },
  5080: { seedItemId: 5081, family: "Tesseract of Dimensions", level: 1, color1: 4291138389, color2: 4284995305, legacySeedColor: 1435747839 },
  5082: { seedItemId: 5083, family: "Seed of Life", level: 1, color1: 4278523674, color2: 4285988708, legacySeedColor: 437716479 },
  5084: { seedItemId: 5085, family: "Lens of Riches", level: 1, color1: 4287845936, color2: 4294901760, legacySeedColor: 810980351 },
  5126: { seedItemId: 5127, family: "Totem of Wisdom", level: 2, color1: 4287121926, color2: 4294557478, legacySeedColor: 105548031 },
  5128: { seedItemId: 5129, family: "Totem of Wisdom", level: 3, color1: 4287121926, color2: 4294557478, legacySeedColor: 105548031 },
  5130: { seedItemId: 5131, family: "Totem of Wisdom", level: 4, color1: 4287121926, color2: 4294557478, legacySeedColor: 105548031 },
  5132: { seedItemId: 5133, family: "Totem of Wisdom", level: 5, color1: 4287121926, color2: 4294557478, legacySeedColor: 105548031 },
  5134: { seedItemId: 5135, family: "Totem of Wisdom", level: 6, color1: 4287121926, color2: 4294557478, legacySeedColor: 105548031 },
  5144: { seedItemId: 5145, family: "Tesseract of Dimensions", level: 2, color1: 4291138389, color2: 4284995305, legacySeedColor: 1435747839 },
  5146: { seedItemId: 5147, family: "Tesseract of Dimensions", level: 3, color1: 4291138389, color2: 4284995305, legacySeedColor: 1435747839 },
  5148: { seedItemId: 5149, family: "Tesseract of Dimensions", level: 4, color1: 4291138389, color2: 4284995305, legacySeedColor: 1435747839 },
  5150: { seedItemId: 5151, family: "Tesseract of Dimensions", level: 5, color1: 4291138389, color2: 4284995305, legacySeedColor: 1435747839 },
  5152: { seedItemId: 5153, family: "Tesseract of Dimensions", level: 6, color1: 4291138389, color2: 4284995305, legacySeedColor: 1435747839 },
  5162: { seedItemId: 5163, family: "Seed of Life", level: 2, color1: 4278523674, color2: 4285988708, legacySeedColor: 437716479 },
  5164: { seedItemId: 5165, family: "Seed of Life", level: 3, color1: 4278523674, color2: 4285988708, legacySeedColor: 437716479 },
  5166: { seedItemId: 5167, family: "Seed of Life", level: 4, color1: 4278523674, color2: 4285988708, legacySeedColor: 437716479 },
  5168: { seedItemId: 5169, family: "Seed of Life", level: 5, color1: 4278523674, color2: 4285988708, legacySeedColor: 437716479 },
  5170: { seedItemId: 5171, family: "Seed of Life", level: 6, color1: 4278523674, color2: 4285988708, legacySeedColor: 437716479 },
  5180: { seedItemId: 5181, family: "Lens of Riches", level: 2, color1: 4287845936, color2: 4294901760, legacySeedColor: 810980351 },
  5182: { seedItemId: 5183, family: "Lens of Riches", level: 3, color1: 4287845936, color2: 4294901760, legacySeedColor: 810980351 },
  5184: { seedItemId: 5185, family: "Lens of Riches", level: 4, color1: 4287845936, color2: 4294901760, legacySeedColor: 810980351 },
  5186: { seedItemId: 5187, family: "Lens of Riches", level: 5, color1: 4287845936, color2: 4294901760, legacySeedColor: 810980351 },
  5188: { seedItemId: 5189, family: "Lens of Riches", level: 6, color1: 4287845936, color2: 4294901760, legacySeedColor: 810980351 },
  7166: { seedItemId: 7167, family: "Orb of Time", level: 1, color1: 4290983146, color2: 4291265339, legacySeedColor: 3929326591 },
  7168: { seedItemId: 7169, family: "Orb of Time", level: 2, color1: 4290983146, color2: 4291265339, legacySeedColor: 3929326591 },
  7170: { seedItemId: 7171, family: "Orb of Time", level: 3, color1: 4290983146, color2: 4291265339, legacySeedColor: 3929326591 },
  7172: { seedItemId: 7173, family: "Orb of Time", level: 4, color1: 4290983146, color2: 4291265339, legacySeedColor: 3929326591 },
  7174: { seedItemId: 7175, family: "Orb of Time", level: 5, color1: 4290983146, color2: 4291265339, legacySeedColor: 3929326591 },
  9212: { seedItemId: 9213, family: "Orb of Time", level: 6, color1: 4290983146, color2: 4291265339, legacySeedColor: 3929326591 }
};
function buildIndex() {
  const map = /* @__PURE__ */ new Map();
  for (const key of Object.keys(ANCESTRAL_COLOURS)) {
    const itemId = Number(key);
    map.set(itemId, { itemId, ...ANCESTRAL_COLOURS[itemId] });
  }
  return map;
}
var INDEX = buildIndex();
var ANCESTRAL_ITEM_IDS = [...INDEX.keys()].sort((a, b) => a - b);

// server/database/items.ts
var WEATHER_BY_ITEM_ID = {
  932: 4,
  // Weather Machine - Sunny
  934: 2,
  // Weather Machine - Night
  946: 3,
  // Weather Machine - Arid
  984: 5,
  // Weather Machine - Rainy City
  1210: 8,
  // Weather Machine - Spooky
  1490: 10,
  // Weather Machine - Nothingness
  1364: 11,
  // Weather Machine - Snowy
  1750: 15,
  // Weather Machine - Warp Speed
  2046: 17,
  // Weather Machine - Comet
  2284: 18,
  // Weather Machine - Party
  2744: 19,
  // Weather Machine - Pineapples
  3252: 20,
  // Weather Machine - Snowy Night
  3446: 21,
  // Weather Machine - Spring
  3534: 22,
  // Weather Machine - Howling Sky
  3694: 28,
  // Weather Machine - Heatwave
  3832: 29,
  // Weather Machine - Stuff
  4242: 30,
  // Weather Machine - Pagoda
  4486: 31,
  // Weather Machine - Apocalypse
  4776: 32,
  // Weather Machine - Jungle
  4892: 33,
  // Weather Machine - Balloon Warz
  5e3: 34,
  // Weather Machine - Background
  5112: 35,
  // Weather Machine - Autumn
  5654: 36,
  // Weather Machine - Valentine's
  5716: 37,
  // Weather Machine - St. Paddy's Day
  5958: 38,
  // Epoch Machine
  6854: 42,
  // Weather Machine - Digital Rain
  7644: 44,
  // Weather Machine - Frozen Cliffs
  8896: 47,
  // Weather Machine - Meteor Shower
  8836: 48,
  // Weather Machine - Stargazing
  10058: 41,
  // Infinity Weather Machine
  10286: 51,
  // Weather Machine - Celebrity Hills
  11880: 59,
  // Weather Machine - Plaza
  12054: 60,
  // Weather Machine - Nebula
  12056: 61,
  // Weather Machine - Protostar Landing
  12408: 62,
  // Weather Machine - Dark Mountains
  12844: 64,
  // Weather Machine - Mt. Growmore
  13004: 65,
  // Weather Machine - Crack in Reality
  13070: 66,
  // Weather Machine - Nian's Mountains
  13640: 69,
  // Weather Machine - Realm of Spirits
  13690: 70,
  // Weather Machine - Black Hole
  14032: 71,
  // Weather Machine - Rainin' Gems
  14094: 72,
  // Weather Machine - Holiday Haven
  14598: 76,
  // Neptune's Weather Machine - Atlantis
  14802: 77,
  // Weather Machine - Pinuski's Petal Purrfect Haven
  15150: 79,
  // Draconic Weather Machine - Dragon's Keep
  15240: 80,
  // Weather Machine - Emerald City
  15764: 81,
  // Weather Machine - Ancestral Plane
  15802: 82,
  // Weather Machine - Black Digital Rain
  15860: 83
  // Weather Machine - South Pole WinterFest
};
var ITEM_FLAG_DROPLESS = 8;
var ITEM_FLAG_NO_SEED = 16;
var ITEM_FLAG_AUTO_PICKUP = 512;
var ITEM_FLAG_UNTRADABLE = 32768;
var ILLEGAL_ITEM_IDS = /* @__PURE__ */ new Set([
  6,
  // Main Door
  8,
  // Bedrock
  9570
  // Minecraft Bedrock
]);
function isIllegalItem(def) {
  if (!def) return false;
  return def.isBedrock || ILLEGAL_ITEM_IDS.has(def.id);
}
function isUntradeable(def) {
  if (!def) return false;
  return def.id === 18 || // Fist
  def.id === 32 || // Wrench
  def.id === 1424 || // World Key / Phone Booth
  def.id === 5816 || // Growpass
  def.id === 6336 || def.id === 8430 || def.id === 11550 || // Blood Dragon Lock
  (def.flags & ITEM_FLAG_UNTRADABLE) !== 0;
}

// server/auction/service.ts
var activeAuctions = /* @__PURE__ */ new Map();
var sweepInstalled = false;
function ensureAuctionSweep(ctx) {
  if (sweepInstalled) return;
  sweepInstalled = true;
  const iv = setInterval(() => {
    try {
      settleExpiredAuctions(ctx);
    } catch (_) {
    }
  }, 5e3);
  if (typeof iv.unref === "function") iv.unref();
}
function getActiveTileAuction(worldName, tx, ty) {
  const key = `tile:${worldName.toUpperCase()}:${tx},${ty}`;
  const auc = activeAuctions.get(key);
  if (!auc || auc.settled) return void 0;
  return auc;
}
function settleAuctionNow(ctx, auc) {
  if (auc.settled) return;
  auc.settled = true;
  activeAuctions.delete(auc.key);
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1e3;
  const now = Date.now();
  const sellerAcct = Array.from(ctx.accounts.values()).find((a) => a.userId === auc.sellerUserId);
  if (auc.highBidderUserId > 0) {
    const winnerAcct = Array.from(ctx.accounts.values()).find((a) => a.userId === auc.highBidderUserId);
    if (winnerAcct) {
      deliverMailToAccount(ctx, winnerAcct, {
        sender: "Auction House",
        subject: "Auction Won!",
        body: `\`2${auc.itemName}\`\` bought for \`5${auc.currentBidWl} WL\`\`!`,
        iconUrl: "/branding/modern-ui/auction_sold.png",
        rewardItemId: auc.itemId,
        rewardItemCount: 1,
        expiresAt: now + thirtyDaysMs
      });
    }
    if (sellerAcct) {
      deliverMailToAccount(ctx, sellerAcct, {
        sender: "Auction House",
        subject: "Auction Sold!",
        body: `Your \`2${auc.itemName}\`\` was bought by \`w${auc.highBidderName}\`\` for \`5${auc.currentBidWl} WL\`\`!`,
        iconUrl: "/branding/modern-ui/auction_sold.png",
        rewardItemId: 242,
        rewardItemCount: auc.currentBidWl,
        expiresAt: now + thirtyDaysMs
      });
    }
  } else {
    if (sellerAcct) {
      deliverMailToAccount(ctx, sellerAcct, {
        sender: "Auction House",
        subject: "Auction Failed!",
        body: `There were no bids for your \`2${auc.itemName}\`\` in \`w${auc.worldName || "GROWTOPIA"}\`\`.`,
        iconItemId: 1432,
        // Exclamation Sign (!)
        rewardItemId: auc.itemId,
        rewardItemCount: 1,
        expiresAt: now + thirtyDaysMs
      });
    }
  }
  for (const live of liveSessions) {
    if (live.account.userId === auc.sellerUserId || live.account.userId === auc.highBidderUserId) {
      sendSidebarHudState(ctx, live);
    }
  }
}
function settleExpiredAuctions(ctx, now = Date.now()) {
  for (const auc of Array.from(activeAuctions.values())) {
    if (!auc.settled && now >= auc.endsAt) {
      settleAuctionNow(ctx, auc);
    }
  }
}
function collectAuctionableItems(ctx, session) {
  const list = [];
  for (const slot of session.account.inventory) {
    if (slot.count <= 0) continue;
    if (slot.itemId === 18 || slot.itemId === 32 || slot.itemId === 242) continue;
    const def = ctx.itemsDb.get(slot.itemId);
    if (!def || isIllegalItem(def) || isUntradeable(def)) continue;
    list.push({
      itemId: slot.itemId,
      count: slot.count,
      name: def.name
    });
  }
  return list;
}
function countWorldLocks(account) {
  const slot = account.inventory.find((s) => s.itemId === 242);
  return slot ? slot.count : 0;
}
function openAuctionSetupModal(ctx, session, targetKey, worldName, tx, ty, preselectedItemId = 0, errorMsg = "") {
  ensureAuctionSweep(ctx);
  settleExpiredAuctions(ctx);
  const pickerItems = collectAuctionableItems(ctx, session);
  const selectedDef = preselectedItemId > 0 ? ctx.itemsDb.get(preselectedItemId) : void 0;
  const dlg = new ModernDialog("modern_auction_setup", { width: 700 }).setTitle("Auction Block", { itemId: 15546 }).embedData("auc_key", targetKey).embedData("world_name", worldName).embedData("tx", tx).embedData("ty", ty).addText(
    "Sell your items through auction. Once the auction starts you will not be able to cancel the auction. When the auction ends, whatever the final bid ends up being will be the sale price so choose your starting bid carefully.",
    { size: "sm" }
  ).addFormRow(
    "Set Item",
    {
      kind: "item_slot",
      name: "item_id",
      itemId: selectedDef ? selectedDef.id : 0,
      itemName: selectedDef ? selectedDef.name : "",
      errorText: errorMsg || void 0,
      pickerItems
    },
    220
  ).addFormRow(
    "Set Duration",
    {
      kind: "segmented",
      name: "duration",
      value: "1h",
      options: [
        { value: "1h", label: "1 Hr" },
        { value: "3h", label: "3 Hr" },
        { value: "12h", label: "12 Hr" },
        { value: "2m", label: "2m" }
      ]
    },
    220
  ).addFormRow(
    "Set Start Price (WL)",
    {
      kind: "input",
      name: "start_price",
      value: "",
      maxLen: 7,
      numeric: true,
      widthDp: 220,
      trailingItemId: 242
    },
    220
  ).addIncompleteHint(
    "You need to fill all the above sections before you can begin this auction.",
    ["item_id", "start_price"]
  ).addSpacer("sm").addButtonRow(
    [
      {
        id: "start_auction",
        label: "Start Auction",
        color: "green",
        variant: "flat",
        requireFields: ["item_id", "start_price"]
      }
    ],
    { justify: "center" }
  );
  OnModernDialogRequest(session, dlg);
}
function openAuctionBidModal(ctx, session, auc) {
  ensureAuctionSweep(ctx);
  settleExpiredAuctions(ctx);
  if (auc.settled) {
    OnConsoleMessage(session, "`6[Auction]`` That auction has ended! Check your `wMailbox`` for results.");
    return;
  }
  const isHighest = auc.highBidderUserId === session.account.userId;
  const isOwner = auc.sellerUserId === session.account.userId;
  const availWl = countWorldLocks(session.account);
  const alreadyEscrowed = isHighest ? auc.currentBidWl : 0;
  const basePrice = auc.highBidderUserId > 0 ? auc.currentBidWl : auc.startingPriceWl;
  const remainingSec = Math.max(0, Math.ceil((auc.endsAt - Date.now()) / 1e3));
  const bidIncrements = [1, 5, 10];
  const bidButtons = bidIncrements.map((inc) => {
    const newTotal = auc.highBidderUserId > 0 ? basePrice + inc : Math.max(auc.startingPriceWl, inc === 1 ? auc.startingPriceWl : auc.startingPriceWl + inc);
    const neededFromInv = newTotal - alreadyEscrowed;
    const canAfford = availWl >= neededFromInv;
    return {
      id: `bid_${inc}`,
      label: `+${inc}`,
      color: "green",
      size: "sm",
      disabled: isOwner || !canAfford || remainingSec <= 0
    };
  });
  const currentBidLines = [];
  if (isHighest) {
    currentBidLines.push("`2You are the highest bidder``");
    currentBidLines.push(`\`w${auc.currentBidWl} WL\`\``);
  } else if (auc.highBidderUserId > 0) {
    currentBidLines.push(`\`oHighest Bidder: \`w${auc.highBidderName}\`\``);
    currentBidLines.push(`\`w${auc.currentBidWl} WL\`\``);
  } else {
    if (isOwner) currentBidLines.push("`oNo bids placed yet``");
    currentBidLines.push(`\`w${auc.startingPriceWl} WL\`\``);
  }
  const dlg = new ModernDialog("modern_auction_bid", { width: 700 }).setTitle("Auction Block", { itemId: 15546 }).embedData("auc_key", auc.key).addText(
    "Buy items through this auction block.\n\nPlace your bids but remember, the final bid when the auction ends will be the sale price so choose your bid carefully. Once placed you can't withdraw your bid until the auction ends.",
    { size: "sm" }
  ).addFormRow(
    "Item",
    {
      kind: "item_slot",
      name: "view_item",
      itemId: auc.itemId,
      itemName: auc.itemName
    },
    165
  ).addFormRow(
    "Current Bid",
    {
      kind: "value",
      lines: currentBidLines
    },
    165
  ).addFormRow(
    "Place Bid",
    {
      kind: "bid_group",
      buttons: bidButtons,
      noteText: isOwner ? "You cannot bid on your own auction." : void 0,
      expiresInSec: remainingSec
    },
    165
  );
  if (isOwner || hasPermission(session.account, "debug")) {
    dlg.addSpacer("sm").addButtonRow(
      [
        {
          id: "settle_demo_now",
          label: "Finish Auction Now (Test Mailbox)",
          color: "default",
          size: "sm"
        }
      ],
      { justify: "end" }
    );
  }
  OnModernDialogRequest(session, dlg);
}
function openAuctionBlockDialog(ctx, session, world, tile, tx, ty) {
  ensureAuctionSweep(ctx);
  settleExpiredAuctions(ctx);
  const key = `tile:${world.name.toUpperCase()}:${tx},${ty}`;
  const existing = activeAuctions.get(key);
  if (existing && !existing.settled) {
    openAuctionBidModal(ctx, session, existing);
    return;
  }
  const worldOwnerId = world.ownerUserId || 0;
  if (worldOwnerId > 0 && worldOwnerId !== session.account.userId && !hasPermission(session.account, "moderate")) {
    const dlg = new ModernDialog("modern_auction_readonly", { width: 640 }).setTitle("Auction Block", { itemId: tile.fg || 15546 }).addCallout("There is no active auction on this Auction Block right now.", "info");
    OnModernDialogRequest(session, dlg);
    return;
  }
  openAuctionSetupModal(ctx, session, key, world.name, tx, ty);
}

// server/sidebar/service.ts
var MAX_DUNGEON_SCROLLS = 20;
var SCROLL_REGEN_INTERVAL_MS = 15 * 60 * 1e3;
var THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1e3;
function syncDungeonScrolls(account, now = Date.now()) {
  let cur = typeof account.dungeonScrolls === "number" ? Math.max(0, Math.min(MAX_DUNGEON_SCROLLS, Math.floor(account.dungeonScrolls))) : MAX_DUNGEON_SCROLLS;
  let last = typeof account.dungeonScrollUpdatedAt === "number" ? account.dungeonScrollUpdatedAt : now;
  if (cur >= MAX_DUNGEON_SCROLLS) {
    account.dungeonScrolls = MAX_DUNGEON_SCROLLS;
    account.dungeonScrollUpdatedAt = now;
    return MAX_DUNGEON_SCROLLS;
  }
  const elapsed = Math.max(0, now - last);
  const gained = Math.floor(elapsed / SCROLL_REGEN_INTERVAL_MS);
  if (gained > 0) {
    cur = Math.min(MAX_DUNGEON_SCROLLS, cur + gained);
    last = cur >= MAX_DUNGEON_SCROLLS ? now : last + gained * SCROLL_REGEN_INTERVAL_MS;
    account.dungeonScrolls = cur;
    account.dungeonScrollUpdatedAt = last;
  }
  return cur;
}
function countUnreadMail(account) {
  const box = account.mailbox || [];
  const now = Date.now();
  let unread = 0;
  for (const msg of box) {
    if (msg.expiresAt && msg.expiresAt <= now) continue;
    const hasUnclaimedReward = !msg.claimed && (msg.rewardGems && msg.rewardGems > 0 || msg.rewardItemId && msg.rewardItemCount && msg.rewardItemCount > 0);
    if (!msg.read || hasUnclaimedReward) unread++;
  }
  return unread;
}
function sendSidebarHudState(ctx, session) {
  if (!session.peer || !session.account) return;
  const acct = session.account;
  const now = Date.now();
  const scrolls = syncDungeonScrolls(acct, now);
  const nextScrollSec = scrolls >= MAX_DUNGEON_SCROLLS ? 0 : Math.max(
    1,
    Math.ceil((SCROLL_REGEN_INTERVAL_MS - Math.max(0, now - (acct.dungeonScrollUpdatedAt || now))) / 1e3)
  );
  const quest = dailyQuestFor(ctx, new Date(now));
  const questDone = acct.lastDailyQuestDay === quest.dayKey ? 1 : 0;
  const item1Name = ctx.itemsDb.get(quest.item1)?.name || "Dirt";
  const item2Name = ctx.itemsDb.get(quest.item2)?.name || "Rock";
  const have1 = acct.inventory.find((s) => s.itemId === quest.item1 && s.count > 0)?.count || 0;
  const have2 = acct.inventory.find((s) => s.itemId === quest.item2 && s.count > 0)?.count || 0;
  const questReady = !questDone && have1 >= quest.item1c && have2 >= quest.item2c;
  const prog = progression(acct);
  const earnedCount = ACHIEVEMENTS.filter((a) => !!prog.earned[a.id]).length;
  const totalCount = ACHIEVEMENTS.length;
  const payload = {
    netId: session.netId || 0,
    rawName: acct.name,
    displayName: displayName(session),
    gems: acct.gems || 0,
    inWorld: !!session.world,
    worldName: session.world?.name || "",
    questDone,
    questMax: 1,
    questReady,
    questTitle: questDone ? "Daily Quest Completed!" : "Crazy Jim's Daily Quest",
    questDesc: questDone ? "Come back tomorrow for a fresh Growtoken quest from Crazy Jim!" : `Deliver ${quest.item1c} ${item1Name} (${Math.min(have1, quest.item1c)}/${quest.item1c}) & ${quest.item2c} ${item2Name} (${Math.min(have2, quest.item2c)}/${quest.item2c})`,
    scrolls,
    scrollsMax: MAX_DUNGEON_SCROLLS,
    nextScrollSec,
    unreadMail: countUnreadMail(acct),
    totalMail: (acct.mailbox || []).length,
    achievementsEarned: earnedCount,
    achievementsTotal: totalCount
  };
  session.peer.sendPacket(
    0,
    makeVariantPacket(["OnMagnoliaSidebarHud", JSON.stringify(payload)]),
    true,
    false
  );
}
function deliverMailToAccount(ctx, targetAccount, mail) {
  if (!targetAccount.mailbox) targetAccount.mailbox = [];
  const now = Date.now();
  targetAccount.mailbox.push({
    id: `${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    sender: mail.sender.replace(/[|\r\n\0]/g, " ").slice(0, 32),
    subject: mail.subject.replace(/[|\r\n\0]/g, " ").slice(0, 64),
    body: mail.body.replace(/[|\r\n\0]/g, " ").slice(0, 360),
    createdAt: now,
    expiresAt: mail.expiresAt || now + THIRTY_DAYS_MS,
    read: false,
    claimed: !(mail.rewardGems || mail.rewardItemId),
    iconItemId: mail.iconItemId,
    iconUrl: mail.iconUrl,
    rewardGems: mail.rewardGems && mail.rewardGems > 0 ? Math.floor(mail.rewardGems) : void 0,
    rewardItemId: mail.rewardItemId && mail.rewardItemId > 0 ? Math.floor(mail.rewardItemId) : void 0,
    rewardItemCount: mail.rewardItemCount && mail.rewardItemCount > 0 ? Math.min(200, Math.floor(mail.rewardItemCount)) : void 0
  });
  if (targetAccount.mailbox.length > 40) {
    targetAccount.mailbox = targetAccount.mailbox.slice(-40);
  }
  ctx.dirty = true;
  ctx.savePlayersNow();
  for (const live of ctx.sessions) {
    if (live.account.userId === targetAccount.userId) {
      OnConsoleMessage(
        live,
        `\`2[Mailbox]\`\` You received new mail from \`w${mail.sender}\`\`: \`$${mail.subject}\`\`!`
      );
      OnPlayPositioned(live, "audio/beep.wav", 0);
      sendSidebarHudState(ctx, live);
    }
  }
}

// server/gamePacket/item_activate.ts
function notifyWearableMod(session, itemId, equipped) {
  const known = WEARABLE_MESSAGES[itemId];
  if (known) {
    const text = known[equipped ? 1 : 2];
    if (text) OnConsoleMessage(session, `${text} (\`$${known[0]}\`\` mod ${equipped ? "added" : "removed"})`);
    return;
  }
  const modMessage = WEARABLE_MOD_MESSAGES[itemId];
  if (modMessage) {
    const [added, removed, modName] = modMessage;
    const text = equipped ? added : removed;
    if (text && modName) {
      OnConsoleMessage(session, `${text} (\`$${modName}\`\` mod ${equipped ? "added" : "removed"})`);
    }
    return;
  }
  for (const modName of WEARABLE_MODS_BY_ITEM[itemId] || []) {
    OnConsoleMessage(session, `\`$${modName}\`\` mod ${equipped ? "added" : "removed"}`);
  }
}
function wearableHasPlaymod(itemId) {
  return !!WEARABLE_MOD_LABELS_BY_ITEM[itemId] || !!WEARABLE_MODS_BY_ITEM[itemId]?.length || !!WEARABLE_MESSAGES[itemId];
}
function toggleWearableItem(ctx, session, itemId) {
  const slot = session.account.inventory.find((s) => s.itemId === itemId && s.count > 0);
  const def = ctx.itemsDb.get(itemId);
  if (!slot || !def || !def.isClothing) return;
  const targetSlotIndex = def.actionType === 107 ? 9 : def.clothingType;
  const equipping = !slot.equipped;
  const conflicting = equipping ? session.account.inventory.find((other) => {
    if (other === slot || !other.equipped || other.count <= 0) return false;
    const otherDef = ctx.itemsDb.get(other.itemId);
    return !!otherDef?.isClothing && (otherDef.actionType === 107 ? 9 : otherDef.clothingType) === targetSlotIndex;
  }) : void 0;
  if (equipping) {
    for (const other of session.account.inventory) {
      if (other !== slot && other.equipped) {
        const otherDef = ctx.itemsDb.get(other.itemId);
        if (otherDef && otherDef.isClothing && (otherDef.actionType === 107 ? 9 : otherDef.clothingType) === targetSlotIndex) {
          other.equipped = false;
          notifyWearableMod(session, other.itemId, false);
        }
      }
    }
  }
  slot.equipped = equipping;
  notifyWearableMod(session, itemId, equipping);
  if (wearableHasPlaymod(itemId) || conflicting && wearableHasPlaymod(conflicting.itemId)) {
    OnPlayPositioned(session, "audio/dialog_confirm.wav");
  }
  ctx.savePlayersNow();
  notifyRenderWorldDirty(session.world?.name ?? null, session.account.userId);
  if (session.world) {
    broadcastSetClothing(session.world, session, ctx.itemsDb, true);
  } else {
    OnSetClothing(session, session, ctx.itemsDb, true);
  }
  ctx.sendCharacterState(session);
}
function inventoryTotal(session, itemId) {
  let total = 0;
  for (const slot of session.account.inventory) {
    if (slot.itemId === itemId) total += slot.count;
  }
  return total;
}

// server/quests/legendary.ts
var LEGENDARY_QUESTS = [
  {
    "id": "honor",
    "title": "Quest For Honor",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 2,000 of those Sand thingies!",
        "extra": "",
        "itemId": 442,
        "count": 2e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Sand'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 100 of those Portraits thingies!",
        "extra": "",
        "itemId": 3818,
        "count": 100,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Portrait'
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 600 of those Display Box thingies!",
        "extra": "",
        "itemId": 1422,
        "count": 600,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Display Box'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 3 of those Golden Diaper thingies!",
        "extra": "",
        "itemId": 1462,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Diaper'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 1,000 of those Tombstone thingies!",
        "extra": "",
        "itemId": 784,
        "count": 1e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Tombstone'
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't helped enough!",
        "deliverReady": "Saving lives is what I do"
      },
      {
        "step": 13,
        "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
        "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
        "itemId": null,
        "count": null,
        "target": 1e3,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I'm a cow-puncher!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 3 of those Golden Heart Crystal thingies!",
        "extra": "",
        "itemId": 1458,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Heart Crystal'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 1 of those Growie Award thingies!",
        "extra": "",
        "itemId": 1614,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Growie Award'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 3 of those Super Firework thingies!",
        "extra": "",
        "itemId": 1680,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Super Firework'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me a pairs of Rainbow Wings thingies!",
        "extra": "",
        "itemId": 1672,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Rainbow Wings'
      },
      {
        "step": 19,
        "text": "I challenge you to bring me 3 of those Birth Certificate thingies!",
        "extra": "",
        "itemId": 1280,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Birth Certificate'
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  },
  {
    "id": "fire",
    "title": "Quest For Fire",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 2,000 of those Lava thingies!",
        "extra": "",
        "itemId": 4,
        "count": 2e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Lava'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 10 of those Paintbrushes!",
        "extra": "",
        "itemId": 3494,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Paintbrush'
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 600 of those Dragon Gate thingies!",
        "extra": "",
        "itemId": 598,
        "count": 600,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Dragon Gate'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 10 of those Dragon Hand thingies!",
        "extra": "",
        "itemId": 900,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Dragon Hand'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 1,000 of those Dragon Tail thingies!",
        "extra": "",
        "itemId": 1114,
        "count": 1e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Dragon Tail'
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't helped enough!",
        "deliverReady": "Saving lives is what I do"
      },
      {
        "step": 13,
        "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
        "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
        "itemId": null,
        "count": null,
        "target": 1e3,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I'm a cow-puncher!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 5 of those Ice Dragon Hand thingies!",
        "extra": "",
        "itemId": 1378,
        "count": 5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Ice Dragon Hand'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 1 of those Ultra Trophy 3000 thingies!",
        "extra": "",
        "itemId": 394,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Ultra Trophy 3000'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 5 of those Black Crystal Dragon!",
        "extra": "",
        "itemId": 2212,
        "count": 5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Black Crystal Dragon'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me 2 of those Devil Wings thingies!",
        "extra": "",
        "itemId": 1206,
        "count": 2,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Devil Wings'
      },
      {
        "step": 19,
        "text": "I challenge you to bring me a pairs of Teeny Devil Wings thingies!",
        "extra": "",
        "itemId": 3120,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Teeny Devil Wings'
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  },
  {
    "id": "steel",
    "title": "Quest For Steel",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 2,000 of those Chemical G thingies!",
        "extra": "",
        "itemId": 914,
        "count": 2e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Chemical G'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 3 of those Robotic Lock thingies!",
        "extra": "",
        "itemId": 2950,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Robotic Lock'
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 600 of those Robot Wants Dubstep thingies!",
        "extra": "",
        "itemId": 254,
        "count": 600,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Robot Wants Dubstep'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 10 of those Edison Zoomster thingies!",
        "extra": "",
        "itemId": 1274,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Edison Zoomster'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 1,000 of those High Tech Block thingies!",
        "extra": "",
        "itemId": 324,
        "count": 1e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " High Tech Block'
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't helped enough!",
        "deliverReady": "Saving lives is what I do"
      },
      {
        "step": 13,
        "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
        "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
        "itemId": null,
        "count": null,
        "target": 1e3,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I'm a cow-puncher!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 3 of those Bride Of Reanimator Remote thingies!",
        "extra": "",
        "itemId": 1250,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Bride Of Reanimator Remote'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 1 of those Mint Julep thingies!",
        "extra": "",
        "itemId": 1602,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Mint Julep'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 5 of those Kerjigger Thingies!",
        "extra": "",
        "itemId": 1354,
        "count": 5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Kerjigger'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me 5 of those Doohickey thingies!",
        "extra": "",
        "itemId": 1396,
        "count": 5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Doohickey'
      },
      {
        "step": 19,
        "text": "I challenge you to bring me 5 of those Doodad thingies!",
        "extra": "",
        "itemId": 1492,
        "count": 5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Doodad'
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  },
  {
    "id": "heavens",
    "title": "Quest For Heavens",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 1,000 of those Clouds thingies!",
        "extra": "",
        "itemId": 728,
        "count": 1e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Clouds'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 1 of those Pegasus Wings thingies!",
        "extra": "",
        "itemId": 9760,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Pegasus Wings'
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 600 of those Fairy Wings thingies!",
        "extra": "",
        "itemId": 156,
        "count": 600,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Fairy Wings'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 3 of those Bubble Wings thingies!",
        "extra": "",
        "itemId": 1550,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Bubble Wings'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 800 of those Crimson Eagle Wings thingies!",
        "extra": "",
        "itemId": 678,
        "count": 800,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Crimson Eagle Wings'
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't helped enough!",
        "deliverReady": "Saving lives is what I do"
      },
      {
        "step": 13,
        "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
        "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
        "itemId": null,
        "count": null,
        "target": 1e3,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I'm a cow-puncher!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 1 of those Pearl Butterfly Wings thingies!",
        "extra": "",
        "itemId": 12174,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Pearl Butterfly Wings'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 3 of those Golden Angel Wings thingies!",
        "extra": "",
        "itemId": 1460,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Angel Wings'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 100 of those Ripper Wings Thingies!",
        "extra": "",
        "itemId": 818,
        "count": 100,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Ripper WIngs'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me 1 of those Phoenix Wings thingies!",
        "extra": "",
        "itemId": 1674,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Phoenix Wings'
      },
      {
        "step": 19,
        "text": "I challenge you to bring me 1 of those Draconic Wings thingies!",
        "extra": "",
        "itemId": 5754,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Draconic Wings'
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  },
  {
    "id": "blade",
    "title": "Quest For Blade",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 1,000 of those Iron Bars thingies!",
        "extra": "",
        "itemId": 684,
        "count": 1e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Iron Bars'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 10 of those Geiger Counter thingies!",
        "extra": "",
        "itemId": 2204,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Geiger Counter'
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 600 of those Golden Sword thingies!",
        "extra": "",
        "itemId": 604,
        "count": 600,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Sword'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 3 of those Heavenly Scythe thingies!",
        "extra": "",
        "itemId": 2386,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Heavenly Scythe'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 800 of those Headsman's Axe thingies!",
        "extra": "",
        "itemId": 690,
        "count": 800,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": `Deliver " + to_string(adaBrp) + " Headsman's Axe`
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "I seem to have lost some mystic energy. Could you go find 100 radioactive items with a Geiger Counter? You can keep them, I just want the energy.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't found enough!",
        "deliverReady": "Have some radiation"
      },
      {
        "step": 13,
        "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
        "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
        "itemId": null,
        "count": null,
        "target": 1e3,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I'm a cow-puncher!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 20 of those Flamesaber thingies!",
        "extra": "",
        "itemId": 810,
        "count": 20,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Flamesaber'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 1 of those Golden Apple thingies!",
        "extra": "",
        "itemId": 2002,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Apple'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 25 of those Carrot Sword Thingies!",
        "extra": "",
        "itemId": 2908,
        "count": 25,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Carrot Sword'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me 1 of those Black Balrog's Tail Thingies!",
        "extra": "",
        "itemId": 10334,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": `Deliver " + to_string(adaBrp) + " Black Balrog's Tail`
      },
      {
        "step": 19,
        "text": "I challenge you to bring me 1,000 of those Sword thingies!",
        "extra": "",
        "itemId": 94,
        "count": 1e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Sword'
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  },
  {
    "id": "candour",
    "title": "Quest For Candour",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 2,000 of those Chemical Y thingies!",
        "extra": "",
        "itemId": 924,
        "count": 2e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Chemical Y'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 50 of those Adventurer's Whip thingies!",
        "extra": "",
        "itemId": 4778,
        "count": 50,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": `Deliver " + to_string(adaBrp) + " Adventurer's Whip`
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 1000 of those Golden Block thingies!",
        "extra": "",
        "itemId": 260,
        "count": 1e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Block'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 10 of those Super Squirt Gun Jetpack thingies!",
        "extra": "",
        "itemId": 4880,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Super Squirt Gun Jetpack'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 5 of those Soul Stones thingies!",
        "extra": "",
        "itemId": 5202,
        "count": 5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Soul Stones'
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "I seem to have lost some mystic energy. Could you go find 100 radioactive items with a Geiger Counter? You can keep them, I just want the energy.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't found enough!",
        "deliverReady": "Have some radiation"
      },
      {
        "step": 13,
        "text": "I hate fish. Could you go catch 2,500lbs of fish? You can keep them, I just wanna know they suffered.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 2500,
        "deliverEmpty": "Get them no-good fish!",
        "deliverReady": "I caught em!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 3 of those Celestial Lance thingies!",
        "extra": "",
        "itemId": 5276,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Celestial Lance'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 3 of those Hooves of Cernunnos thingies!",
        "extra": "",
        "itemId": 10678,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Hooves of Cernunnos'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 3 of those Golden Talaria Thingies!",
        "extra": "",
        "itemId": 5650,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Talaria'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me 1 of those Ultra Trophy 3000 thingies!",
        "extra": "",
        "itemId": 394,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Ultra Trophy 3000'
      },
      {
        "step": 19,
        "text": "I challenge you to bring me 3 of those Ancestral Totems of Wisdom thingies!",
        "extra": "",
        "itemId": 5078,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Ancestral Totems of Wisdom'
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  },
  {
    "id": "thesky",
    "title": "Quest For The Sky",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 2,000 of those Obsidian thingies!",
        "extra": "",
        "itemId": 5042,
        "count": 2e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Obsidian'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 100 of those Fossil thingies!",
        "extra": "",
        "itemId": 3936,
        "count": 100,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Fossil'
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 1,000 of those Knight Helmet thingies!",
        "extra": "",
        "itemId": 1736,
        "count": 1e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Knight Helmet'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 10 of those Blanket Cape thingies!",
        "extra": "",
        "itemId": 2982,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Blanket Cape'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 800 of those Blazing Electro Wing thingies!",
        "extra": "",
        "itemId": 1936,
        "count": 800,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Blazing Electro Wing'
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't helped enough!",
        "deliverReady": "Saving lives is what I do"
      },
      {
        "step": 13,
        "text": "I hate fish. Could you go catch 2,500lbs of fish? You can keep them, I just wanna know they suffered.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 2500,
        "deliverEmpty": "Get them no-good fish!",
        "deliverReady": "I caught em!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 10 of those Autumn Wing thingies!",
        "extra": "",
        "itemId": 1824,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Autumn Wing'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 1 of those Golden Dragon Statue thingies!",
        "extra": "",
        "itemId": 4302,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Dragon Statue'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 5 of those Chaos Dragon Thingies!",
        "extra": "",
        "itemId": 7762,
        "count": 5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Chaos Dragon'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me 1 of those Draconic Wing thingies!",
        "extra": "",
        "itemId": 5754,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Draconic Wing'
      },
      {
        "step": 19,
        "text": "I challenge you to bring me 10 of those Dragon Knight's Chestplate thingies!",
        "extra": "",
        "itemId": 7728,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": `Deliver " + to_string(adaBrp) + " Dragon Knight's Chestplate`
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  },
  {
    "id": "theowl",
    "title": "Quest For The Owl",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 2,000 of those Clouds Wallpaper thingies!",
        "extra": "",
        "itemId": 8206,
        "count": 2e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Clouds Wallpaper'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 1,500 of those Fissure thingies!",
        "extra": "",
        "itemId": 5032,
        "count": 1500,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Fissure'
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 50 of those Owl Mask thingies!",
        "extra": "",
        "itemId": 10160,
        "count": 50,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Owl Mask'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 50 of those Alaskan King Crab Crown thingies!",
        "extra": "",
        "itemId": 11152,
        "count": 50,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Alaskan King Crab Crown'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 10 of those Sun Shooter Bow thingies!",
        "extra": "",
        "itemId": 10130,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Sun Shooter Bow'
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "Do some good for the world. Save 100 ailing Growtopians by performing surgery!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't helped enough!",
        "deliverReady": "Saving lives is what I do"
      },
      {
        "step": 13,
        "text": "I hate fish. Could you go catch 2,500lbs of fish? You can keep them, I just wanna know they suffered.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 3e3,
        "deliverEmpty": "Get them no-good fish!",
        "deliverReady": "I caught em!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 1 of those Golden Silk Scarf thingies!",
        "extra": "",
        "itemId": 10634,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Golden Silk Scarf'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 2 of those Snow Leopard Tail thingies!",
        "extra": "",
        "itemId": 7416,
        "count": 2,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Snow Leopard Tail'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 3 of those Ultraviolet Aura Thingies!",
        "extra": "",
        "itemId": 11050,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Ultraviolet Aura'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me 1 of those Lil Growpeep's Baaaa Blaster thingies!",
        "extra": "",
        "itemId": 10724,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": `Deliver " + to_string(adaBrp) + " Lil Growpeep's Baaaa Blaster`
      },
      {
        "step": 19,
        "text": "I challenge you to bring me 1 of those Draconic Soul Aura thingies!",
        "extra": "",
        "itemId": 10576,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Draconic Soul Aura'
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  },
  {
    "id": "mech",
    "title": "Quest For The Mech",
    "icon": 1790,
    "dialog": "legendary_wizard",
    "steps": [
      {
        "step": 1,
        "text": "I challenge you to bring me 2,000 of those Dwarven Background thingies!",
        "extra": "",
        "itemId": 9390,
        "count": 2e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Dwarven Background'
      },
      {
        "step": 2,
        "text": "I challenge you to bring me 2,000 of those Lava Lamp thingies!",
        "extra": "",
        "itemId": 5044,
        "count": 2e3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Lava Lamp'
      },
      {
        "step": 3,
        "text": "You must crush 5,000 blocks! Destroy!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 5e3,
        "deliverEmpty": "You are not yet worthy!",
        "deliverReady": "I have slain them all!"
      },
      {
        "step": 4,
        "text": "I challenge you to bring me 600 of those Floating Hand thingies!",
        "extra": "",
        "itemId": 10786,
        "count": 600,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Floating Hand'
      },
      {
        "step": 5,
        "text": "You must plant 50,000 rarity worth of trees! Bring life to this land!",
        "extra": "\\nadd_label|small|`o(For example, if you plant a tree of rarity 50, you get 50 points. A Dirt Tree is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 5e4,
        "deliverEmpty": "I will go plant more!",
        "deliverReady": "I have planted them all!"
      },
      {
        "step": 6,
        "text": "Prove your skill! Earn 28 Growtokens in whatever way you want!<CR>You can keep the Growtokens, I'm not a greedy wizard.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 28,
        "deliverEmpty": "I will quest onward!",
        "deliverReady": "I am talented!"
      },
      {
        "step": 7,
        "text": "I challenge you to bring me 15 of those Monster Truck thingies!",
        "extra": "",
        "itemId": 8952,
        "count": 15,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Monster Truck'
      },
      {
        "step": 8,
        "text": "Here's a freeform quest for you - I don't care what you do, just earn 10,000 XP doing it!",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 1e4,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I have learned!"
      },
      {
        "step": 9,
        "text": "I challenge you to bring me 10 of those Matrix Aura thingies!",
        "extra": "",
        "itemId": 10332,
        "count": 10,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Matrix Aura'
      },
      {
        "step": 10,
        "text": "Look, it's not cheap being a Legendary Wizard. These aren't just purple robes, they're `9Legendary Purple Robes`o! So if you could just spot me like 100,000 Gems, I swear I'll think about paying you back. I'll think hard. Whaddya say?",
        "extra": "",
        "itemId": null,
        "count": 1e5,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + fixint(adaBrp) + " Gems'
      },
      {
        "step": 11,
        "text": "You must crush 100,000 rarity worth of blocks! Destroy!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a block of rarity 50, you get 50 points. A dirt block is 1 point because it is rarity 1)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go smash more!",
        "deliverReady": "No blocks can beat me!"
      },
      {
        "step": 12,
        "text": "I seem to have lost some mystic energy. Could you go find 100 radioactive items with a Geiger Counter? You can keep them, I just want the energy.",
        "extra": "",
        "itemId": null,
        "count": null,
        "target": 100,
        "deliverEmpty": "You haven't found enough!",
        "deliverReady": "Have some radiation"
      },
      {
        "step": 13,
        "text": "I need you to pick up some groceries for me. Collect 1,000 items from Providers.",
        "extra": "\\nadd_label|small|`o(Providers are items like Science Stations and Cows, that give you an item on a regular basis)|left|",
        "itemId": null,
        "count": null,
        "target": 1e3,
        "deliverEmpty": "I'm on my way!",
        "deliverReady": "I'm a cow-puncher!"
      },
      {
        "step": 14,
        "text": "I challenge you to bring me 3 of those Spike Juice thingies!",
        "extra": "",
        "itemId": 1662,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Spike Juice'
      },
      {
        "step": 15,
        "text": "You must pluck 100,000 rarity worth of delicious fruit from any tree! I don't want the fruit, I'm just mad that it's up there!",
        "extra": "\\nadd_label|small|`o(For example, if you smash a rarity 50 tree and get 3 fruit from it, you will get 150 points)|left|",
        "itemId": null,
        "count": null,
        "target": 1e5,
        "deliverEmpty": "I will go pick fruit!",
        "deliverReady": "The fruit is no more!"
      },
      {
        "step": 16,
        "text": "I challenge you to bring me 3 of those Ambu-Lance thingies!",
        "extra": "",
        "itemId": 11076,
        "count": 3,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Ambu-Lance'
      },
      {
        "step": 17,
        "text": "I challenge you to bring me 1 of those Mining Mech Thingies!",
        "extra": "",
        "itemId": 9376,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Mining Mech'
      },
      {
        "step": 18,
        "text": "I challenge you to bring me 1 of those Phoenix Armor thingies!",
        "extra": "",
        "itemId": 11008,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Phoenix Armor'
      },
      {
        "step": 19,
        "text": "I challenge you to bring me 1 of those Volcanic Cape thingies!",
        "extra": "",
        "itemId": 10806,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Volcanic Cape'
      },
      {
        "step": 20,
        "text": "And finally, i dare you to ascend to the peak of LEGENDARYMOUNTAIN and collect a Legendary Orb. This is the final challenge in any truly legendary quest.",
        "extra": "",
        "itemId": 1794,
        "count": 1,
        "target": null,
        "deliverEmpty": "You have none to deliver!",
        "deliverReady": 'Deliver " + to_string(adaBrp) + " Legendary Orb'
      }
    ]
  }
];

// server/quests/service.ts
function legendaryState(account) {
  const acct = account;
  return acct.legendary ??= {};
}
function legendaryQuest(id) {
  return LEGENDARY_QUESTS.find((q) => q.id === id);
}
function legendaryStep(quest, step) {
  return quest.steps.find((s) => s.step === step);
}
function legendaryMetric(step) {
  if (step.itemId) return null;
  const t = (step.text || "").toLowerCase();
  if (t.includes("crush") && t.includes("rarity")) return "blocks_broken_rarity";
  if (t.includes("crush")) return "blocks_broken";
  if (t.includes("plant")) return "blocks_placed_rarity";
  if (t.includes("pluck")) return "fruit_rarity";
  if (t.includes("growtoken")) return "tokens";
  if (t.includes(" xp")) return "xp";
  if (t.includes("surgery")) return "surgery";
  if (t.includes("providers")) return "providers";
  if (t.includes("gems")) return "gems";
  return null;
}
function legendaryTarget(quest, step) {
  return step.itemId ? step.count || 1 : step.target || 1;
}
function addLegendaryProgress(account, metric, amount) {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const st = legendaryState(account);
  if (!st.activeId) return;
  const quest = legendaryQuest(st.activeId);
  if (!quest) return;
  const data = legendaryStep(quest, st.step || 1);
  if (!data || data.itemId) return;
  if (legendaryMetric(data) !== metric) return;
  st.progress = Math.min(legendaryTarget(quest, data), (st.progress || 0) + Math.floor(amount));
}

// server/progression/service.ts
function progression(account) {
  return account.progression ??= normalizeProgression();
}
function isSuperSupporter(account) {
  return !!account.progression?.superSupporter || (account.progression?.level ?? 1) >= 50;
}
function evaluate(account, otherPlayers = 0) {
  const p = progression(account), c = p.counters;
  if (p.level >= 50) p.superSupporter = true;
  c.level = Math.max(c.level || 0, p.level);
  c.backpack = Math.max(c.backpack || 0, account.backpackSize);
  c.gems_held = Math.max(c.gems_held || 0, account.gems);
  c.other_players = Math.max(c.other_players || 0, otherPlayers);
  c.supporter = p.superSupporter ? 1 : 0;
  const unlocked = [];
  for (const a of ACHIEVEMENTS) {
    if (!p.earned[a.id] && (c[a.metric] || 0) >= a.target) {
      p.earned[a.id] = Date.now();
      unlocked.push(a.id);
    }
  }
  return unlocked;
}
var notificationUntil = /* @__PURE__ */ new WeakMap();
var roleQuestHook;
function recordProgress(ctx, s, metric, amount = 1, xp = 0, rarity = 0) {
  const p = progression(s.account), beforeLevel = p.level, beforeSupporter = p.superSupporter;
  if (metric && Number.isSafeInteger(amount) && amount > 0 && amount <= 1e7) p.counters[metric] = Math.min(Number.MAX_SAFE_INTEGER, (p.counters[metric] || 0) + amount);
  if (metric && Number.isSafeInteger(xp) && xp > 0) {
    for (const mod of activeMods(s.account)) {
      if (metric === "consumables_used" && mod.consumableXpMultiplier) xp *= mod.consumableXpMultiplier;
      if (mod.xpMultiplier && mod.xpMultiplierChance && Math.random() < mod.xpMultiplierChance) xp *= mod.xpMultiplier;
    }
  }
  addXp(p, xp);
  if (metric === "blocks_broken" && xp > 0) addLifeGoalProgress(s.account, "gem", xp);
  if (metric === "trees_harvested" && xp > 0) addLifeGoalProgress(s.account, "exp", xp);
  if (metric === "blocks_broken") {
    addLegendaryProgress(s.account, "blocks_broken", amount);
    if (rarity > 0) addLegendaryProgress(s.account, "blocks_broken_rarity", rarity);
  } else if (metric === "trees_harvested") {
    if (rarity > 0) addLegendaryProgress(s.account, "fruit_rarity", rarity);
  } else if (metric === "blocks_placed") {
    if (rarity > 0) addLegendaryProgress(s.account, "blocks_placed_rarity", rarity);
  }
  if (xp > 0) addLegendaryProgress(s.account, "xp", xp);
  if (metric && roleQuestHook) roleQuestHook(ctx, s);
  const unlocked = evaluate(s.account, Math.max(0, (s.world?.peers.size ?? 1) - 1));
  ctx.dirty = true;
  if (unlocked.length > 0) ctx.savePlayersNow();
  else ctx.requestPlayersSave();
  for (const id of unlocked) {
    const a = ACHIEVEMENTS.find((a2) => a2.id === id);
    const who = displayName(s);
    const text = `\`o\`0${who} \`5earned the achievement "${achievementTitle(a)}"!\`\``;
    const delay = Math.max(0, (notificationUntil.get(s) || 0) - Date.now());
    notificationUntil.set(s, Date.now() + delay + 6e3);
    const bubble2 = makeVariantPacket([
      "OnTalkBubble",
      { type: "i32", value: s.netId },
      text,
      { type: "i32", value: 0 },
      { type: "i32", value: 0 }
    ], -1, delay);
    const state = makeCharacterStatePingPacket(s.netId);
    const sfx = makeVariantPacket(["OnPlayPositioned", "audio/achievement.wav"], -1);
    for (const viewer of s.world?.peers || [s]) {
      viewer.peer.sendPacket(0, bubble2, true);
      viewer.peer.sendPacket(0, state, true);
      viewer.peer.sendPacket(0, sfx, true);
    }
    OnConsoleMessage(s, text);
  }
  if (p.level !== beforeLevel) {
    const bubbleText = `\`0${displayName(s)}\`\` is now level ${p.level}!`;
    const chatText = `\`0${displayName(s)}\`o is now level ${p.level}!`;
    for (const viewer of s.world?.peers || [s]) {
      viewer.peer.sendPacket(
        0,
        makeVariantPacket([
          "OnTalkBubble",
          { type: "i32", value: s.netId },
          bubbleText,
          { type: "i32", value: 0 },
          { type: "i32", value: 0 }
        ], -1),
        true
      );
      viewer.peer.sendPacket(0, makeCharacterStatePingPacket(s.netId), true);
      viewer.peer.sendPacket(0, makeVariantPacket(["OnConsoleMessage", chatText], -1), true);
      viewer.peer.sendPacket(0, makeCharacterStatePingPacket(s.netId, true), true);
      viewer.peer.sendPacket(
        0,
        makeParticleEffectPacket(NATIVE_EFFECT_LEVEL_UP, s.x + 16, s.y + 16, 0),
        true
      );
    }
  }
  if (p.superSupporter !== beforeSupporter) {
    ctx.sendCharacterState(s);
    OnSetBux(s);
    broadcastNameChanged(s);
    OnConsoleMessage(s, "`5Super Supporter unlocked at level 50!`` Extra skin colors and recycling are now available.");
  }
}

// server/ranks/interaction.ts
function staffInteractionReach(account) {
  return hasPermission(account, "moderate") ? 124 : null;
}

// server/tools/string.ts
var DEFAULT_SKIN_COLOR2 = 2190853119;
function cleanName(raw) {
  return String(raw || "").replace(/`.|``/g, "").replace(/\|/g, "");
}
var stripGtColors = cleanName;

// server/database/peer.ts
var KIT_COOLDOWN_MS = 30 * 60 * 1e3;
var liveSessions = /* @__PURE__ */ new Set();
function dropUidForPeer(peer, serverUid) {
  const alias = peer.dropUidAlias?.get(serverUid);
  if (alias !== void 0) return alias;
  const pos = peer.dropMapIndex?.get(serverUid);
  if (pos !== void 0 && peer.dropUidPrefix !== void 0) {
    return (peer.dropUidPrefix << 16 | pos + 1) >>> 0;
  }
  return serverUid;
}
function createStarterInventory() {
  return [
    { itemId: 18, count: 1, equipped: false },
    { itemId: 32, count: 1, equipped: false }
  ];
}
function normalizeAccount(raw) {
  const inv = Array.isArray(raw.inventory) ? raw.inventory.filter((s) => s && typeof s.itemId === "number" && s.count > 0 && s.itemId !== 6).map((s) => ({
    itemId: s.itemId,
    count: Math.min(200, Math.max(1, Math.floor(s.count))),
    equipped: !!s.equipped
  })) : createStarterInventory();
  for (const baseId of [18, 32]) {
    if (!inv.some((s) => s.itemId === baseId)) {
      inv.unshift({ itemId: baseId, count: 1, equipped: false });
    }
  }
  const hasGrowId = typeof raw.growId === "string" && raw.growId.length > 0 ? true : raw.isGuest === false;
  return {
    progression: normalizeProgression(raw.progression),
    playmods: normalizeMods(raw.playmods),
    userId: raw.userId,
    name: raw.name,
    isGuest: !hasGrowId,
    growId: hasGrowId ? raw.growId || raw.name : "",
    passwordHash: typeof raw.passwordHash === "string" ? raw.passwordHash : "",
    deviceKey: typeof raw.deviceKey === "string" ? raw.deviceKey : "",
    gems: typeof raw.gems === "number" ? raw.gems : 0,
    skinColor: typeof raw.skinColor === "number" ? raw.skinColor >>> 0 : DEFAULT_SKIN_COLOR2,
    flag: typeof raw.flag === "string" && raw.flag.length >= 2 ? raw.flag : "id",
    moderator: typeof raw.rank === "string" && raw.rank !== "player",
    rank: typeof raw.rank === "string" && /^[a-z0-9_]{1,24}$/.test(raw.rank) ? raw.rank : "player",
    banned: !!raw.banned,
    ridBanned: !!raw.ridBanned,
    backpackSize: typeof raw.backpackSize === "number" && Number.isSafeInteger(raw.backpackSize) && raw.backpackSize >= 16 ? Math.min(396, raw.backpackSize) : 16,
    inventory: inv,
    // Retain disabled/unknown inventory separately so a save never destroys it.
    unavailableInventory: Array.isArray(raw.unavailableInventory) ? raw.unavailableInventory.filter((s) => s && Number.isSafeInteger(s.itemId) && s.itemId > 0 && Number.isSafeInteger(s.count) && s.count > 0).map((s) => ({ itemId: s.itemId, count: Math.min(200, s.count), equipped: !!s.equipped })) : [],
    recentWorlds: Array.isArray(raw.recentWorlds) ? raw.recentWorlds.slice(0, 8) : ["START"],
    friendIds: Array.isArray(raw.friendIds) ? [...new Set(raw.friendIds.filter((id) => Number.isSafeInteger(id) && id > 0 && id !== raw.userId))].slice(0, 200) : [],
    friendMeta: raw.friendMeta && typeof raw.friendMeta === "object" ? Object.fromEntries(Object.entries(raw.friendMeta).filter(([, v]) => v && typeof v === "object").map(([k, v]) => [String(k), { mute: !!v.mute, blockTrade: !!v.blockTrade, lastSeen: Number(v.lastSeen) || 0 }])) : {},
    pendingFriendIds: Array.isArray(raw.pendingFriendIds) ? [...new Set(raw.pendingFriendIds.filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, 200) : [],
    ignoredIds: Array.isArray(raw.ignoredIds) ? [...new Set(raw.ignoredIds.filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, 200) : [],
    showLocation: raw.showLocation === void 0 ? true : !!raw.showLocation,
    showFriendNotifications: raw.showFriendNotifications === void 0 ? true : !!raw.showFriendNotifications,
    personalNote: typeof raw.personalNote === "string" ? raw.personalNote.replace(/[|\r\n\0]/g, " ").slice(0, 128) : "",
    borderColor: typeof raw.borderColor === "string" && /^[0-9]{1,3}(,[0-9]{1,3}){3}$/.test(raw.borderColor) ? raw.borderColor : raw.borderColor === "Default" ? "Default" : "",
    bgColor: typeof raw.bgColor === "string" && /^[0-9]{1,3}(,[0-9]{1,3}){3}$/.test(raw.bgColor) ? raw.bgColor : "",
    tradeHistory: Array.isArray(raw.tradeHistory) ? raw.tradeHistory.filter((x) => typeof x === "string").slice(-40).map((x) => x.replace(/[|\r\n\0]/g, " ").slice(0, 120)) : [],
    billboard: raw.billboard ?? { itemId: 0, show: false, buying: false, priceWl: 1, perItem: true },
    lastKitClaim: raw.lastKitClaim,
    lastDailyReward: typeof raw.lastDailyReward === "number" ? raw.lastDailyReward : void 0,
    lastDailyQuestDay: typeof raw.lastDailyQuestDay === "number" ? raw.lastDailyQuestDay : void 0,
    dungeonScrolls: typeof raw.dungeonScrolls === "number" && Number.isFinite(raw.dungeonScrolls) ? Math.max(0, Math.min(20, Math.floor(raw.dungeonScrolls))) : 20,
    dungeonScrollUpdatedAt: typeof raw.dungeonScrollUpdatedAt === "number" && Number.isFinite(raw.dungeonScrollUpdatedAt) ? raw.dungeonScrollUpdatedAt : Date.now(),
    dungeonPoints: typeof raw.dungeonPoints === "number" && Number.isFinite(raw.dungeonPoints) ? Math.max(0, Math.floor(raw.dungeonPoints)) : void 0,
    dungeonPassUntil: typeof raw.dungeonPassUntil === "number" && Number.isFinite(raw.dungeonPassUntil) ? raw.dungeonPassUntil : void 0,
    dungeonChallengeDay: typeof raw.dungeonChallengeDay === "number" && Number.isFinite(raw.dungeonChallengeDay) ? raw.dungeonChallengeDay : void 0,
    dungeonChallenges: raw.dungeonChallenges && typeof raw.dungeonChallenges === "object" ? Object.fromEntries(
      Object.entries(raw.dungeonChallenges).filter(([k, v]) => /^[a-z0-9_]{1,40}$/i.test(k) && v && typeof v === "object").map(([k, v]) => {
        const c = v;
        return [k, { progress: Math.max(0, Math.floor(Number(c.progress) || 0)), claimed: !!c.claimed }];
      })
    ) : void 0,
    piggybankGems: typeof raw.piggybankGems === "number" && Number.isFinite(raw.piggybankGems) ? Math.max(0, Math.floor(raw.piggybankGems)) : void 0,
    mailbox: Array.isArray(raw.mailbox) ? raw.mailbox.filter((m) => !!m && typeof m === "object" && typeof m.id === "string" && typeof m.subject === "string").slice(-40).map((m) => ({
      id: String(m.id).slice(0, 36),
      sender: typeof m.sender === "string" ? m.sender.replace(/[|\r\n\0]/g, " ").slice(0, 32) : "Growtopia",
      subject: String(m.subject).replace(/[|\r\n\0]/g, " ").slice(0, 64),
      body: typeof m.body === "string" ? m.body.replace(/[|\r\n\0]/g, " ").slice(0, 360) : "",
      createdAt: typeof m.createdAt === "number" ? m.createdAt : Date.now(),
      expiresAt: typeof m.expiresAt === "number" && Number.isFinite(m.expiresAt) ? m.expiresAt : void 0,
      read: !!m.read,
      claimed: !!m.claimed,
      iconItemId: typeof m.iconItemId === "number" && m.iconItemId > 0 ? Math.floor(m.iconItemId) : void 0,
      iconUrl: typeof m.iconUrl === "string" && /^\/branding\/modern-ui\/[A-Za-z0-9_.-]+\.png$/.test(m.iconUrl) ? m.iconUrl : void 0,
      rewardGems: typeof m.rewardGems === "number" && m.rewardGems > 0 ? Math.floor(m.rewardGems) : void 0,
      rewardItemId: typeof m.rewardItemId === "number" && m.rewardItemId > 0 ? Math.floor(m.rewardItemId) : void 0,
      rewardItemCount: typeof m.rewardItemCount === "number" && m.rewardItemCount > 0 ? Math.min(200, Math.floor(m.rewardItemCount)) : void 0
    })) : [],
    hairColor: typeof raw.hairColor === "number" ? raw.hairColor >>> 0 : void 0,
    eyeColor: typeof raw.eyeColor === "number" ? raw.eyeColor >>> 0 : void 0,
    pupilColor: typeof raw.pupilColor === "number" ? raw.pupilColor >>> 0 : void 0,
    titles: normaliseTitleState(raw.titles),
    lastSeen: typeof raw.lastSeen === "number" && Number.isFinite(raw.lastSeen) ? raw.lastSeen : void 0,
    // Checkpoint respawn is per-world/session only; never restored from disk.
    spawnWorld: void 0,
    spawnX: void 0,
    spawnY: void 0,
    nickname: typeof raw.nickname === "string" ? raw.nickname.replace(/[^A-Za-z0-9 _]/g, "").replace(/\s+/g, " ").trim().slice(0, 24) || void 0 : void 0,
    backpackLevel: typeof raw.backpackLevel === "number" && raw.backpackLevel >= 1 ? Math.min(20, raw.backpackLevel) : 1,
    storedItems: Array.isArray(raw.storedItems) ? raw.storedItems.filter((s) => s && Number.isSafeInteger(s.itemId) && s.itemId > 0 && Number.isSafeInteger(s.count) && s.count > 0) : [],
    discordId: typeof raw.discordId === "string" && /^\d{5,32}$/.test(raw.discordId) ? raw.discordId : void 0,
    discordName: typeof raw.discordName === "string" ? raw.discordName.replace(/[|\r\n\0]/g, " ").slice(0, 40) : void 0,
    discordLinkedAt: typeof raw.discordLinkedAt === "number" && Number.isFinite(raw.discordLinkedAt) ? raw.discordLinkedAt : void 0,
    discordLinkCode: typeof raw.discordLinkCode === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(raw.discordLinkCode) ? raw.discordLinkCode : void 0,
    discordLinkExpires: typeof raw.discordLinkExpires === "number" && Number.isFinite(raw.discordLinkExpires) ? raw.discordLinkExpires : void 0,
    discordKnownDevices: Array.isArray(raw.discordKnownDevices) ? raw.discordKnownDevices.filter((v) => typeof v === "string" && v.length > 0 && v.length <= 160).slice(-20) : [],
    discordLastIp: typeof raw.discordLastIp === "string" ? raw.discordLastIp.slice(0, 80) : void 0,
    discordLastVerifiedAt: typeof raw.discordLastVerifiedAt === "number" && Number.isFinite(raw.discordLastVerifiedAt) ? raw.discordLastVerifiedAt : void 0,
    discordFirstLinkRewarded: raw.discordFirstLinkRewarded === true ? true : void 0,
    lastEmotePose: typeof raw.lastEmotePose === "number" && Number.isInteger(raw.lastEmotePose) && raw.lastEmotePose > 0 && raw.lastEmotePose <= 64 ? raw.lastEmotePose : void 0,
    lastEmoteChatExpr: typeof raw.lastEmoteChatExpr === "number" && Number.isInteger(raw.lastEmoteChatExpr) && raw.lastEmoteChatExpr > 0 && raw.lastEmoteChatExpr <= 255 ? raw.lastEmoteChatExpr : void 0,
    lastFacingLeft: raw.lastFacingLeft === true ? true : void 0,
    magplantLinks: raw.magplantLinks && typeof raw.magplantLinks === "object" ? Object.fromEntries(
      Object.entries(raw.magplantLinks).filter(
        ([k, v]) => typeof k === "string" && k.length > 0 && v && Number.isSafeInteger(v.x) && v.x >= 0 && Number.isSafeInteger(v.y) && v.y >= 0
      )
    ) : void 0
  };
}
function sendPlanterActivated(session, itemId, x, y) {
  session.peer.sendPacket(
    0,
    makeVariantPacket(
      [
        "OnPlanterActivated",
        { type: "i32", value: itemId },
        { type: "i32", value: x },
        { type: "i32", value: y }
      ],
      -1
    ),
    true
  );
}
function setSessionMagplantLink(session, worldName, x, y, itemId) {
  session.magplantRemote = { x, y, itemId };
  if (!session.account.magplantLinks) session.account.magplantLinks = {};
  session.account.magplantLinks[worldName.toUpperCase()] = { x, y };
  sendPlanterActivated(session, itemId, x, y);
}
function clearSessionMagplantLink(session, worldName, persistClear = true) {
  session.magplantRemote = null;
  if (persistClear && worldName && session.account.magplantLinks) {
    delete session.account.magplantLinks[worldName.toUpperCase()];
  }
  sendPlanterActivated(session, 0, 0, 0);
}
function getClothingVector(account, itemsDb) {
  const slots = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const s of account.inventory) {
    if (!s.equipped || s.count <= 0) continue;
    const def = itemsDb.get(s.itemId);
    if (!def || !def.isClothing) continue;
    const cType = def.actionType === 107 ? 9 : def.clothingType;
    if (cType >= 0 && cType <= 9) {
      slots[cType] = s.itemId;
    }
  }
  return slots;
}
var INVIS_STATE_BITS = 1 << 2 | 1 << 3 | 1 << 5;
function buildCharacterStateForSession(session, itemsDb) {
  const c = session.cheats;
  let stateFlags = isSuperSupporter(session.account) && !session.account.progression?.hideStatus ? 1 << 24 : 0;
  let moveSpeed = 250;
  let gravity = 1e3;
  let buildRangeTiles = 2;
  let punchRangeTiles = 2;
  let punchEffect = 0;
  const abilities = equippedAbilities(session.account);
  if (abilities.doubleJump.length) stateFlags |= CHAR_STATE_DOUBLE_JUMP;
  if (session.account.inventory.some((v) => v.itemId === 3774 && v.equipped && v.count > 0)) stateFlags |= 1 << 4;
  if (abilities.speedy.length) moveSpeed = 310;
  if (abilities.highJump.length) gravity = 700;
  if (abilities.hover.length) gravity = Math.min(gravity, 500);
  const ringOfRange = session.account.inventory.some((i) => i.equipped && i.count > 0 && i.itemId === 11094);
  const ringBonus = ringOfRange ? session.world?.ownerUserId === session.account.userId ? 3 : 1 : 0;
  const rangeCap = ringBonus === 3 ? 3 : 2;
  buildRangeTiles += Math.min(rangeCap, abilities.buildRange.length + ringBonus);
  punchRangeTiles += Math.min(rangeCap, abilities.punchRange.length + ringBonus);
  if (hasRaymanFist(session.account)) {
    punchRangeTiles = Math.max(punchRangeTiles, 10);
  }
  for (const clothingType of [5, 8, 6, 4, 7, 0, 3, 1, 2, 9]) {
    const slot = session.account.inventory.find((v) => {
      if (!v.equipped || v.count <= 0) return false;
      const item = itemsDb.get(v.itemId);
      return !!item?.isClothing && (item.actionType === 107 ? 9 : item.clothingType) === clothingType && !!GTPS3_PUNCH_EFFECTS[v.itemId];
    });
    if (slot) {
      punchEffect = GTPS3_PUNCH_EFFECTS[slot.itemId];
      break;
    }
  }
  for (const mod of activeMods(session.account)) {
    stateFlags |= mod.flags;
    if (mod.gravity !== void 0) gravity = mod.gravity;
    if (mod.speed !== void 0) moveSpeed = mod.speed;
  }
  if (activeMods(session.account).some((m) => m.id === "gtps3-infected")) moveSpeed = moveSpeed === 420 || moveSpeed === 310 || moveSpeed === 325 ? 190 : 150;
  const xeno = session.world?.xenonite?.enabled ? session.world.xenonite : void 0;
  if (xeno) {
    if (xeno.doubleJump === 1) stateFlags |= CHAR_STATE_DOUBLE_JUMP;
    else if (xeno.doubleJump === 2) stateFlags &= ~CHAR_STATE_DOUBLE_JUMP;
    if (xeno.highJump === 1) gravity = Math.min(gravity, 700);
    else if (xeno.highJump === 2) gravity = Math.max(gravity, 1e3);
    if (xeno.speedy === 1) moveSpeed = Math.max(moveSpeed, 310);
    else if (xeno.speedy === 2) moveSpeed = 250;
    if (xeno.longBuild === 1) buildRangeTiles = Math.max(buildRangeTiles, 4);
    else if (xeno.longBuild === 2) buildRangeTiles = 2;
    if (xeno.longPunch === 1) punchRangeTiles = Math.max(punchRangeTiles, 4);
    else if (xeno.longPunch === 2) punchRangeTiles = 2;
  }
  if (session.world?.tiles.some((t) => t.fg === 4992 && (t.flags & 64) !== 0)) {
    gravity = Math.min(gravity, 400);
  }
  if (session.invis) stateFlags |= INVIS_STATE_BITS;
  if (c.noclip) stateFlags |= 1 << 0;
  if (c.speed) moveSpeed = 420;
  if (c.fly) {
    stateFlags |= 1 << 1;
    moveSpeed = 350;
    gravity = 600;
  }
  const staffReach = staffInteractionReach(session.account);
  if (staffReach !== null) {
    buildRangeTiles = staffReach;
    punchRangeTiles = staffReach;
  }
  return {
    netId: session.netId,
    punchEffect,
    buildRangeTiles,
    punchRangeTiles,
    stateFlags,
    moveSpeed,
    gravity,
    eyeDye: packEyeDye(session.account.eyeColor, session.account.pupilColor),
    hairColor: session.account.hairColor ?? 4294967295
  };
}

// server/database/world.ts
function generateFreshWorld(name, width = 100, height = 60) {
  const big = width >= 100 && height >= 60;
  const tiles = new Array(width * height);
  const doorX = Math.max(0, Math.min(width - 1, Math.floor(width / 2) - 2));
  const doorY = Math.max(0, Math.min(height - 1, height - 37));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let fg = 0;
      let bg = 0;
      if (y >= height - 6) {
        fg = 8;
        bg = 14;
      } else if (y >= height - 10) {
        fg = Math.random() < 0.2 ? 4 : 2;
        bg = 14;
      } else if (y >= height - 36) {
        fg = Math.random() < 0.06 ? 10 : 2;
        bg = 14;
      }
      tiles[y * width + x] = { fg, bg, parentIndex: 0, flags: 0 };
    }
  }
  tiles[doorY * width + doorX] = {
    fg: 6,
    bg: 0,
    parentIndex: 0,
    flags: 0,
    extra: { kind: "door", label: "EXIT", destination: "EXIT", locked: false }
  };
  if (doorY + 1 < height) {
    tiles[(doorY + 1) * width + doorX] = {
      fg: 8,
      bg: 14,
      parentIndex: 0,
      flags: 0
    };
  }
  if (name === "START" && doorX + 2 < width) {
    tiles[doorY * width + (doorX + 2)] = {
      fg: 20,
      bg: 0,
      parentIndex: 0,
      flags: 0,
      extra: {
        kind: "sign",
        label: `\`wWelcome to \`2${SERVER_NAME}\`\`! Type \`5/find\`\` or \`5/help\`\`!`
      }
    };
  } else if (big && name === "FARM") {
    const now = Date.now();
    for (const rowY of [doorY, doorY - 4, doorY - 8]) {
      for (let x = 15; x < 85; x++) {
        if (rowY < doorY) tiles[(rowY + 1) * width + x].fg = 100;
        if (x !== doorX && x !== doorX + 2 && x % 2 === 0) {
          tiles[rowY * width + x].fg = x % 4 === 0 ? 17 : 101;
          tiles[rowY * width + x].extra = {
            kind: "seed",
            plantedAtMs: now - 36e5,
            fruitCount: 3 + x % 2
          };
        }
      }
    }
  } else if (big && name === "PARKOUR") {
    let px = 44;
    let py = doorY - 2;
    for (let step = 0; step < 22; step++) {
      tiles[py * width + px].fg = 100;
      tiles[py * width + px + 1].fg = 100;
      px = Math.max(8, Math.min(90, px + (step % 2 === 0 ? 4 : -3)));
      py = Math.max(10, py - 1);
    }
  }
  return {
    name,
    width,
    height,
    tiles,
    objects: [],
    lastObjectUid: 0,
    weatherId: 0,
    ownerUserId: 0,
    spawnX: doorX * 32,
    spawnY: doorY * 32,
    peers: /* @__PURE__ */ new Set()
  };
}
function serializeWorldForDisk(w) {
  return {
    name: w.name,
    width: w.width,
    height: w.height,
    tiles: w.tiles.map((t) => ({
      fg: t.fg,
      bg: t.bg,
      parentIndex: t.parentIndex,
      flags: t.flags,
      extra: t.extra
    })),
    objects: w.objects,
    lastObjectUid: w.lastObjectUid,
    weatherId: w.weatherId,
    ownerUserId: w.ownerUserId,
    worldBans: w.worldBans || {},
    xenonite: w.xenonite,
    allowAdminVending: !!w.allowAdminVending,
    disableMusicBlocks: !!w.disableMusicBlocks,
    makeMusicInvisible: !!w.makeMusicInvisible,
    musicBpm: w.musicBpm ?? 100,
    entryLevel: w.entryLevel ?? 1,
    royalSilence: !!w.royalSilence,
    royalRainbows: !!w.royalRainbows,
    bulletin: w.bulletin || [],
    bulletinSettings: w.bulletinSettings || [],
    storageItems: w.storageItems || [],
    cctvSettings: w.cctvSettings || [],
    cctvLogs: w.cctvLogs || [],
    worldTimerEndMs: w.worldTimerEndMs || 0,
    worldCategory: w.worldCategory || "None",
    spawnX: w.spawnX,
    spawnY: w.spawnY
  };
}
function renumberDropUids(world) {
  const kept = [];
  for (const o of Array.isArray(world.objects) ? world.objects : []) {
    if (!o || typeof o !== "object") continue;
    if (typeof o.itemId !== "number" || o.itemId <= 0) continue;
    kept.push(o);
  }
  for (let i = 0; i < kept.length; i++) kept[i].uid = i + 1;
  world.objects = kept;
  world.lastObjectUid = kept.length;
}
function hydrateWorldFromDisk(raw) {
  const world = {
    name: raw.name,
    width: raw.width || 100,
    height: raw.height || 60,
    tiles: Array.isArray(raw.tiles) ? raw.tiles : generateFreshWorld(raw.name).tiles,
    objects: Array.isArray(raw.objects) ? raw.objects : [],
    lastObjectUid: typeof raw.lastObjectUid === "number" ? raw.lastObjectUid : 0,
    weatherId: typeof raw.weatherId === "number" ? raw.weatherId : 0,
    ownerUserId: typeof raw.ownerUserId === "number" ? raw.ownerUserId : 0,
    worldBans: raw.worldBans && typeof raw.worldBans === "object" ? Object.fromEntries(Object.entries(raw.worldBans).filter(([k, v]) => /^[1-9][0-9]*$/.test(k) && Number.isSafeInteger(v) && v > Date.now())) : {},
    xenonite: raw.xenonite,
    allowAdminVending: !!raw.allowAdminVending,
    disableMusicBlocks: !!raw.disableMusicBlocks,
    makeMusicInvisible: !!raw.makeMusicInvisible,
    musicBpm: typeof raw.musicBpm === "number" ? raw.musicBpm : 100,
    entryLevel: typeof raw.entryLevel === "number" ? raw.entryLevel : 1,
    royalSilence: !!raw.royalSilence,
    royalRainbows: !!raw.royalRainbows,
    bulletin: Array.isArray(raw.bulletin) ? raw.bulletin : [],
    bulletinSettings: Array.isArray(raw.bulletinSettings) ? raw.bulletinSettings : [],
    storageItems: Array.isArray(raw.storageItems) ? raw.storageItems : [],
    cctvSettings: Array.isArray(raw.cctvSettings) ? raw.cctvSettings : [],
    cctvLogs: Array.isArray(raw.cctvLogs) ? raw.cctvLogs : [],
    worldTimerEndMs: typeof raw.worldTimerEndMs === "number" ? raw.worldTimerEndMs : 0,
    worldCategory: typeof raw.worldCategory === "string" ? raw.worldCategory : "None",
    spawnX: typeof raw.spawnX === "number" ? raw.spawnX : 48 * 32,
    spawnY: typeof raw.spawnY === "number" ? raw.spawnY : 36 * 32,
    peers: /* @__PURE__ */ new Set()
  };
  renumberDropUids(world);
  return world;
}
function getLockRadiusForId(lockItemId) {
  if (lockItemId === 202) return 3;
  if (lockItemId === 204) return 6;
  if (lockItemId === 206 || lockItemId === 4994) return 10;
  return 0;
}
function getAreaLockMaxTiles(lockItemId) {
  if (lockItemId === 202) return 10;
  if (lockItemId === 204) return 48;
  if (lockItemId === 206 || lockItemId === 4994) return 200;
  return 0;
}
function clearAreaLock(world, lx, ly) {
  const originIdx = ly * world.width + lx;
  const cleared = [];
  for (let i = 0; i < world.tiles.length; i++) {
    if (i === originIdx) continue;
    const t = world.tiles[i];
    if ((t.flags & TILE_FLAG_LOCKED) !== 0 && t.parentIndex === originIdx) {
      t.flags &= ~TILE_FLAG_LOCKED;
      t.parentIndex = 0;
      cleared.push(i);
    }
  }
  return cleared;
}
function applyAreaLock(world, lx, ly) {
  const maxTiles = getAreaLockMaxTiles(world.tiles[ly * world.width + lx]?.fg || 0);
  if (maxTiles <= 0) return [];
  const originIdx = ly * world.width + lx;
  const lockTile = world.tiles[originIdx];
  if (!lockTile || lockTile.extra?.kind !== "lock") return [];
  const ignoreEmptyAir = Boolean(lockTile.extra.emptyAir);
  clearAreaLock(world, lx, ly);
  const visited = /* @__PURE__ */ new Set([originIdx]);
  const queue2 = [originIdx];
  const lockedIndices = [];
  const isLockable = (idx) => {
    const t = world.tiles[idx];
    if (!t) return false;
    if (t.fg === 6 || t.fg === 8) return false;
    if (t.extra?.kind === "lock") return false;
    if ((t.flags & TILE_FLAG_LOCKED) !== 0 && t.parentIndex !== originIdx) return false;
    if (ignoreEmptyAir && t.fg === 0 && t.bg === 0) return false;
    return true;
  };
  for (let qi = 0; qi < queue2.length && lockedIndices.length < maxTiles; qi++) {
    const cur = queue2[qi];
    const cx = cur % world.width;
    const cy = Math.floor(cur / world.width);
    const neighbors = [
      [cx - 1, cy],
      [cx, cy - 1],
      [cx + 1, cy],
      [cx, cy + 1]
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || nx >= world.width || ny < 0 || ny >= world.height) continue;
      const nIdx = ny * world.width + nx;
      if (visited.has(nIdx)) continue;
      visited.add(nIdx);
      const nt = world.tiles[nIdx];
      if (isLockable(nIdx)) {
        nt.flags |= TILE_FLAG_LOCKED;
        if ((lockTile.extra.settings & 128) !== 0 || (lockTile.flags & TILE_FLAG_PUBLIC) !== 0) {
          nt.flags |= TILE_FLAG_PUBLIC;
        } else {
          nt.flags &= ~TILE_FLAG_PUBLIC;
        }
        nt.parentIndex = originIdx;
        lockedIndices.push(nIdx);
        queue2.push(nIdx);
        if (lockedIndices.length >= maxTiles) break;
      } else if (!ignoreEmptyAir && nt && nt.fg === 0 && nt.bg === 0 && (nt.flags & TILE_FLAG_LOCKED) === 0) {
        queue2.push(nIdx);
      }
    }
  }
  return lockedIndices;
}
function getBuildersLockDenial(world, uid, tile, tx, ty, mode = "place") {
  const checkLock = (lt) => {
    if (!lt || lt.extra?.kind !== "lock" || lt.extra.ownerUserId === uid) return null;
    const isAdmin = lt.extra.adminIds.includes(uid);
    const isPublic = (lt.extra.settings & 128) !== 0;
    if (lt.fg === 4994) {
      if (isAdmin) {
        if (lt.extra.limitAdmins && mode === "break") return "You can't break here, the owner has limited admins!";
        return null;
      }
      if (!isPublic) return "";
      if (lt.extra.buildOnly && mode === "break") return "This lock allows building only!";
      return null;
    }
    return isAdmin || isPublic ? null : "";
  };
  if ((tile.flags & TILE_FLAG_LOCKED) !== 0 && tile.parentIndex >= 0 && tile.parentIndex < world.tiles.length) {
    const pt = world.tiles[tile.parentIndex];
    const msg = pt ? checkLock(pt) : null;
    if (msg !== null) return msg;
  }
  return null;
}
function canModifyTile(session, world, tile, tx, ty, mode = "place") {
  const uid = session.account.userId;
  if (hasPermission(session.account, "moderate")) return true;
  if (tile.extra?.kind === "lock") {
    if (mode === "break") return tile.extra.ownerUserId === uid;
    return tile.extra.ownerUserId === uid || tile.extra.adminIds.includes(uid);
  }
  const areaDenial = getBuildersLockDenial(world, uid, tile, tx, ty, mode);
  if (areaDenial !== null) return false;
  const coveredByAreaLock = (tile.flags & TILE_FLAG_LOCKED) !== 0 && tile.parentIndex >= 0 && tile.parentIndex < world.tiles.length && world.tiles[tile.parentIndex]?.extra?.kind === "lock" && !WORLD_LOCK_IDS.has(world.tiles[tile.parentIndex].fg);
  if (coveredByAreaLock) return true;
  if (world.ownerUserId !== 0 && world.ownerUserId !== uid) {
    const wlTile = getWorldLockTile(world);
    if (wlTile && wlTile.extra?.kind === "lock") {
      if (wlTile.extra.adminIds.includes(uid)) return true;
      if ((wlTile.extra.settings & 128) !== 0) return true;
    }
    return false;
  }
  return true;
}
var canModifyWorldTile = canModifyTile;
var WORLD_LOCK_IDS = /* @__PURE__ */ new Set([
  242,
  1796,
  2408,
  2950,
  4428,
  4802,
  5260,
  5814,
  5980,
  7188,
  8470,
  9640,
  10410,
  11550,
  11586,
  11902,
  12654,
  13200,
  13636,
  14296,
  14536,
  14538,
  16014
]);
function getWorldLockTile(world) {
  return world.tiles.find((t) => WORLD_LOCK_IDS.has(t.fg) && t.extra?.kind === "lock");
}
function canManageVending(session, world, tile) {
  const uid = session.account.userId;
  if (world.ownerUserId === uid || hasPermission(session.account, "debug")) return true;
  const isAreaLocked = (tile.flags & TILE_FLAG_LOCKED) !== 0 && tile.parentIndex > 0;
  if (world.allowAdminVending && !isAreaLocked) {
    const wl = getWorldLockTile(world);
    if (wl?.extra?.kind === "lock" && wl.extra.adminIds.includes(uid)) return true;
  }
  if (isAreaLocked) {
    const lockTile = world.tiles[tile.parentIndex];
    return lockTile?.extra?.kind === "lock" && lockTile.extra.ownerUserId === uid;
  }
  return world.ownerUserId === 0;
}
function logCctvEvent(world, session, type, extraText = "") {
  const settingsList = world.cctvSettings;
  if (!settingsList || settingsList.length === 0) return;
  const uid = session.account.userId;
  const wl = getWorldLockTile(world);
  const isOwner = world.ownerUserId === uid;
  const isAdmin = !!wl && wl.extra?.kind === "lock" && wl.extra.adminIds.includes(uid);
  const now = /* @__PURE__ */ new Date();
  const timeStr = `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")} on ${now.getMonth() + 1}/${now.getDate()}`;
  const logs = world.cctvLogs = world.cctvLogs || [];
  for (const s of settingsList) {
    if (s.hideOwner && isOwner) continue;
    if (s.hideAdmins && isAdmin) continue;
    if (s.hideNoAccess && !isOwner && !isAdmin) continue;
    const match = type === "entered" && s.showEnter || type === "left" && s.showExit || type === "took" && s.showTaking || type === "dropped" && s.showDropping || type === "bought" && s.showVend;
    if (!match) continue;
    const mid = extraText ? ` ${extraText} ` : " ";
    const text = `\`w${session.account.name}\`\` ${type}${mid}at ${timeStr}`;
    logs.push({ x: s.x, y: s.y, log: text, icon: type === "took" ? 18 : 1400 });
    while (logs.length > 50) logs.shift();
  }
}
function getDefaultLockWeather(world) {
  const wlTile = world.tiles.find(
    (t) => t.extra?.kind === "lock" && (t.fg === 10410 || t.fg === 11550 || t.fg === 11586 || t.fg === 11902 || t.fg === 12654)
  );
  if (!wlTile) return 0;
  if (wlTile.fg === 10410) return 53;
  if (wlTile.fg === 11550) return 54;
  if (wlTile.fg === 11586) return 55;
  if (wlTile.fg === 11902) return 58;
  if (wlTile.fg === 12654) return 63;
  return 0;
}
function recomputeWorldWeather(world, itemsDb) {
  let nextWeather = getDefaultLockWeather(world);
  for (const t of world.tiles) {
    if (t.fg !== 0 && (t.flags & 64) !== 0) {
      const def = itemsDb.get(t.fg);
      if (def?.isWeather) {
        nextWeather = itemsDb.getWeatherIdForBlock(t.fg);
        break;
      }
    }
  }
  world.weatherId = nextWeather;
  return nextWeather;
}
var nextSuckEffectTag = 0;
function spawnOrMergeWorldDrop(world, itemId, totalCount, x, y, throwerNetId = -1) {
  if (totalCount <= 0 || itemId <= 0) return void 0;
  if (itemId !== 112) {
    for (let ty = 0; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) {
        const t = world.tiles[ty * world.width + tx];
        if (t.extra && t.extra.kind === "sucker" && t.extra.enabled && t.extra.itemId === itemId) {
          const maxCap = t.fg === 5638 ? 5e3 : 1500;
          if (t.extra.count < maxCap) {
            const space = maxCap - t.extra.count;
            const absorbed = Math.min(totalCount, space);
            t.extra.count += absorbed;
            totalCount -= absorbed;
            nextSuckEffectTag = nextSuckEffectTag % 255 + 1;
            const flyPkt = buildTankPacket({
              type: PACKET_ITEM_SUCK_EFFECT,
              objType: 3,
              count1: nextSuckEffectTag,
              count2: 2,
              netId: -1,
              x,
              y,
              speedX: tx * 32 + 16,
              speedY: ty * 32 + 16,
              float2: 300,
              punchX: itemId
            });
            for (const p of world.peers) p.peer.sendPacket(0, flyPkt, true);
            const updPkt = makeTileUpdatePacket(tx, ty, t, Date.now());
            for (const p of world.peers) {
              p.peer.sendPacket(0, updPkt, true);
              if (t.fg === 5638 && p.magplantRemote && p.magplantRemote.x === tx && p.magplantRemote.y === ty && p.magplantRemote.itemId !== t.extra.itemId) {
                p.magplantRemote.itemId = t.extra.itemId;
                p.peer.sendPacket(
                  0,
                  makeVariantPacket(
                    [
                      "OnPlanterActivated",
                      { type: "i32", value: t.extra.itemId },
                      { type: "i32", value: tx },
                      { type: "i32", value: ty }
                    ],
                    -1
                  ),
                  true
                );
              }
            }
            if (totalCount <= 0) {
              notifyRenderWorldDirty(world.name);
              return;
            }
          }
        }
      }
    }
  }
  if (itemId === 112) {
    let rem = Math.min(5e3, Math.floor(totalCount));
    const denoms = [100, 50, 10, 5, 1];
    let spawnedGems = 0;
    for (const d of denoms) {
      while (rem >= d && spawnedGems < 25) {
        rem -= d;
        spawnedGems++;
        const gx = x + (Math.random() * 14 - 7);
        const gy = y + (Math.random() * 6 - 3);
        const uid = ++world.lastObjectUid;
        world.objects.push({ uid, itemId: 112, x: gx, y: gy, count: d, flags: DROPPED_ITEM_FOREGROUND_FLAG });
        const pkt = makeItemDropPacket(112, d, gx, gy, DROPPED_ITEM_FOREGROUND_FLAG, throwerNetId);
        for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
      }
    }
    if (spawnedGems > 0) notifyRenderWorldDirty(world.name);
    return void 0;
  }
  let remaining = Math.floor(totalCount);
  const dropTileX = Math.floor((x + 8) / 32);
  const dropTileY = Math.floor((y + 8) / 32);
  let lastAffected;
  for (const existing of world.objects) {
    if (remaining <= 0) break;
    if (existing.itemId !== itemId || existing.count >= 200) continue;
    const exTileX = Math.floor((existing.x + 8) / 32);
    const exTileY = Math.floor((existing.y + 8) / 32);
    const sameTile = exTileX === dropTileX && exTileY === dropTileY;
    const closePixels = Math.hypot(existing.x - x, existing.y - y) <= 28;
    if (!sameTile && !closePixels) continue;
    const addable = Math.min(remaining, 200 - existing.count);
    existing.count += addable;
    existing.flags = (existing.flags || 0) | DROPPED_ITEM_FOREGROUND_FLAG;
    remaining -= addable;
    lastAffected = existing;
    for (const p of world.peers) {
      const modPkt = makeItemModifyObjectPacket(
        dropUidForPeer(p, existing.uid),
        existing.itemId,
        existing.count,
        existing.x,
        existing.y,
        existing.flags
      );
      p.peer.sendPacket(0, modPkt, true);
    }
  }
  while (remaining > 0) {
    const chunk = Math.min(200, remaining);
    remaining -= chunk;
    let sx = x;
    let sy = y;
    if (world.objects.some((o) => Math.hypot(o.x - sx, o.y - sy) < 4)) {
      sx = x + (Math.random() * 14 - 7);
      sy = y + (Math.random() * 8 - 4);
    }
    const uid = ++world.lastObjectUid;
    const obj = { uid, itemId, x: sx, y: sy, count: chunk, flags: DROPPED_ITEM_FOREGROUND_FLAG };
    world.objects.push(obj);
    lastAffected = obj;
    const dropPkt = makeItemDropPacket(itemId, chunk, sx, sy, DROPPED_ITEM_FOREGROUND_FLAG, throwerNetId);
    for (const p of world.peers) p.peer.sendPacket(0, dropPkt, true);
  }
  if (lastAffected) notifyRenderWorldDirty(world.name);
  return lastAffected;
}

// server/playmods/consume-audio.ts
var GTPS3_SOUNDS = {
  126: "audio/spray.wav",
  196: "audio/spray.wav",
  274: "audio/freeze.wav",
  276: "audio/eat.wav",
  278: "audio/eat.wav",
  338: "audio/balloon.wav",
  368: "audio/eat.wav",
  384: "audio/choir.wav",
  386: "audio/eat.wav",
  388: "audio/spray.wav",
  408: "audio/already_used.wav",
  540: "audio/eat.wav",
  614: "audio/spray.wav",
  616: "audio/eat.wav",
  618: "audio/eat.wav",
  676: "audio/spray.wav",
  712: "audio/spray.wav",
  752: "audio/eat.wav",
  868: "audio/eat.wav",
  950: "audio/eat.wav",
  958: "audio/eat.wav",
  960: "audio/spray.wav",
  964: "audio/eat.wav",
  966: "audio/eat.wav",
  968: "audio/eat.wav",
  1058: "audio/eat.wav",
  1094: "audio/eat.wav",
  1096: "audio/eat.wav",
  1098: "audio/eat.wav",
  1208: "audio/eat.wav",
  1368: "audio/freeze.wav",
  1374: "audio/eat.wav",
  1474: "audio/spray.wav",
  1580: "audio/eat.wav",
  1602: "audio/eat.wav",
  1634: "audio/spray.wav",
  1772: "audio/balloon.wav",
  1964: "audio/spray.wav",
  1988: "audio/spray.wav",
  2002: "audio/spray.wav",
  2734: "audio/eat.wav",
  3240: "audio/eat.wav",
  3404: "audio/eat.wav",
  3406: "audio/eat.wav",
  3428: "audio/eat.wav",
  3536: "audio/eat.wav",
  3546: "audio/eat.wav",
  3600: "audio/eat.wav",
  3622: "audio/eat.wav",
  3728: "audio/spray.wav",
  3816: "audio/eat.wav",
  3836: "audio/eat.wav",
  4232: "audio/eat.wav",
  4256: "audio/eat.wav",
  4324: "audio/spray.wav",
  4378: "audio/eat.wav",
  4410: "audio/eat.wav",
  4422: "audio/eat.wav",
  4594: "audio/spray.wav",
  4596: "audio/spray.wav",
  4602: "audio/spray.wav",
  4604: "audio/spray.wav",
  4668: "audio/eat.wav",
  4672: "audio/spray.wav",
  4752: "audio/eat.wav",
  4764: "audio/eat.wav",
  4766: "audio/spray.wav",
  4982: "audio/eat.wav",
  4984: "audio/eat.wav",
  5114: "audio/spray.wav",
  5262: "audio/spray.wav",
  5406: "audio/spray.wav",
  5408: "audio/spray.wav",
  5410: "audio/spray.wav",
  5412: "audio/spray.wav",
  5452: "audio/spray.wav",
  6046: "audio/spray.wav",
  6048: "audio/spray.wav",
  6050: "audio/spray.wav",
  6314: "audio/freeze.wav",
  6908: "audio/spray.wav",
  6910: "audio/spray.wav",
  6912: "audio/spray.wav",
  7052: "audio/eat.wav",
  8384: "audio/spray.wav",
  8500: "audio/eat.wav",
  8520: "audio/eat.wav",
  8538: "audio/spray.wav",
  8540: "audio/spray.wav",
  8542: "audio/spray.wav",
  8544: "audio/spray.wav",
  8546: "audio/spray.wav",
  8548: "audio/spray.wav",
  10628: "audio/eat.wav",
  10988: "audio/eat.wav",
  11068: "audio/eat.wav",
  12152: "audio/spray.wav"
};
function consumableAudio(itemId) {
  return GTPS3_SOUNDS[itemId];
}

// server/playmods/gtps3-recipes.ts
var GTPS3_CONSUME_RECIPES = {
  2410: [200, 2408],
  4490: [200, 4455],
  2036: [200, 2037],
  1152: [10, 1150],
  1212: [25, 1190],
  2034: [200, 2035],
  1234: [4, 1206],
  3110: [25, 1166],
  5636: [10, 5526],
  6330: [100, 6332],
  8936: [200, 8938],
  3242: [100, 3244],
  3186: [100, 3190],
  5282: [100, 5284],
  4172: [100, 4174],
  4426: [200, 4428],
  2412: [4, 528],
  2e3: [20, 1998],
  7590: [100, 7592],
  11656: [100, 11658],
  2290: [100, 2282],
  3122: [16, 3120],
  3762: [100, 3744],
  8534: [100, 8536],
  5256: [100, 5224]
};

// server/world/avatar_emotes.ts
var LOOPING_POSES = /* @__PURE__ */ new Set([
  8,
  // /dance
  9,
  // /sleep
  12,
  // /cheer
  13,
  // /shower
  22,
  // /furious
  23,
  // /popcorn
  24,
  // /fold
  25,
  // /dab
  26,
  // /bestmates
  28,
  // /dance2 / /floss
  29,
  // /march
  33
  // /creativedance
]);
var NON_LOOPING_POSE_MS = 3e3;
function parseEmoteAction(action) {
  switch (action) {
    case "/wave":
      return { kind: "pose", pose: 7 };
    case "/dance":
      return { kind: "pose", pose: 8 };
    case "/sleep":
      return { kind: "pose", pose: 9 };
    case "/yes":
      return { kind: "pose", pose: 10 };
    case "/no":
      return { kind: "pose", pose: 11 };
    case "/cheer":
      return { kind: "pose", pose: 12 };
    case "/shower":
      return { kind: "pose", pose: 13 };
    case "/fp":
      return { kind: "pose", pose: 15 };
    case "/omg":
      return { kind: "pose", pose: 16 };
    case "/idk":
      return { kind: "pose", pose: 18 };
    case "/rolleyes":
      return { kind: "pose", pose: 21 };
    case "/furious":
      return { kind: "pose", pose: 22 };
    case "/popcorn":
      return { kind: "pose", pose: 23 };
    case "/fold":
    case "/foldarms":
      return { kind: "pose", pose: 24 };
    case "/dab":
      return { kind: "pose", pose: 25 };
    case "/bestmates":
      return { kind: "pose", pose: 26 };
    case "/backflip":
      return { kind: "pose", pose: 27 };
    case "/dance2":
    case "/floss":
      return { kind: "pose", pose: 28 };
    case "/march":
      return { kind: "pose", pose: 29 };
    case "/sassy":
      return { kind: "pose", pose: 30 };
    case "/squish":
      return { kind: "pose", pose: 31 };
    case "/smh":
      return { kind: "pose", pose: 32 };
    case "/creativedance":
      return { kind: "pose", pose: 33 };
    case "/fuckyou":
      return { kind: "pose", pose: 34, expression: 12 };
    case "/confused":
      return { kind: "pose", pose: 35 };
    case "/beg":
      return { kind: "pose", pose: 36 };
    case "/smile":
      return { kind: "expr", chatExpression: 1 };
    case ":P":
      return { kind: "expr", chatExpression: 3 };
    case "/mad":
      return { kind: "expr", chatExpression: 5 };
    case "/laugh":
    case "/lol":
      return { kind: "expr", chatExpression: 8 };
    case "/cry":
      return { kind: "expr", chatExpression: 9 };
    case "/wink":
      return { kind: "expr", chatExpression: 13 };
    case "/love":
      return { kind: "expr", chatExpression: 14 };
    case "/troll":
      return { kind: "expr", chatExpression: 15 };
    case "/shy":
      return { kind: "expr", chatExpression: 27 };
    case "/grumpy":
      return { kind: "expr", chatExpression: 28 };
    default:
      return null;
  }
}
function recordPlayerEmoteAction(ctx, session, action, saveNow = true) {
  const parsed = parseEmoteAction(action);
  if (!parsed) return;
  if (parsed.kind === "pose") {
    session.account.lastEmotePose = parsed.pose;
    session.account.lastEmoteChatExpr = void 0;
    session.activeEmotePoseUntil = LOOPING_POSES.has(parsed.pose) ? Number.POSITIVE_INFINITY : Date.now() + NON_LOOPING_POSE_MS;
  } else {
    session.account.lastEmotePose = void 0;
    session.account.lastEmoteChatExpr = parsed.chatExpression;
    session.activeEmotePoseUntil = 0;
  }
  ctx.dirty = true;
  if (saveNow) ctx.savePlayersNow();
  notifyRenderWorldDirty(session.world?.name ?? null, session.account.userId);
}

// server/playmods/service.ts
function bubble(s, text, viewers = [s]) {
  const packet = makeVariantPacket(["OnTalkBubble", { type: "i32", value: s.netId }, text, { type: "i32", value: 0 }, { type: "i32", value: 0 }]);
  for (const viewer of viewers) viewer.peer.sendPacket(0, packet, true);
}
function consumableTarget(s, tx, ty) {
  return [...s.world?.peers || []].filter(
    (p) => tx * 32 < p.x + 20 && tx * 32 + 32 > p.x && ty * 32 < p.y + 30 && ty * 32 + 32 > p.y
  ).sort((a, b) => Math.hypot(a.x + 10 - tx * 32 - 16, a.y + 15 - ty * 32 - 16) - Math.hypot(b.x + 10 - tx * 32 - 16, b.y + 15 - ty * 32 - 16) || a.netId - b.netId)[0];
}
var POPCORN_PRIZES = [4194, 4206, 4202, 4200, 4220, 4214, 4218, 4216, 4204, 4198];
function gtps3PlaymodTime(seconds) {
  const hour = Math.floor(seconds / 3600), minute = Math.floor(seconds % 3600 / 60), second = seconds % 60;
  if (!hour && !minute && !second) return "Removing now ";
  return (hour > 0 ? `${hour} hours` : "") + (minute > 0 ? `${hour > 0 ? ", " : ""}${minute} mins` : "") + (second > 0 ? `${minute > 0 ? ", " : ""}${second} secs ` : " ");
}
var HAIR_DYE_ITEMS = /* @__PURE__ */ new Set([3822, 3824, 3826, 3828, 3830]);
var EYE_ITEMS = /* @__PURE__ */ new Set([5458, 5460, 5462, 5464, 5466, 6760, 6762, 6764, 6766, 6768]);
function rollPlaymodDrop(ctx, s, itemId, tx, ty) {
  const world = s.world;
  if (!world) return;
  const def = ctx.itemsDb.get(itemId);
  const maxGems = Math.max(1, Math.min(25, Math.ceil((def?.rarity || 0) / 4)));
  if (Math.floor(Math.random() * (maxGems + 1)) === 0) return;
  const cx = tx * 32, cy = ty * 32;
  const tileRarity = ctx.itemsDb.get(world.tiles[ty * world.width + tx]?.fg || 0)?.rarity || 0;
  let noSeed = false, noGems = false, noBlock = false;
  for (const drop of world.objects) {
    if (!drop.itemId) continue;
    if (Math.abs(drop.y - cy) > 16 || Math.abs(drop.x - cx) > 16) continue;
    if (drop.itemId === 112 && tileRarity < 8) noGems = true;
    else noSeed = true, noBlock = true;
  }
  const roll = Math.random() * 100;
  const scatter = () => ({ x: cx + Math.floor(Math.random() * 17), y: cy + Math.floor(Math.random() * 17) });
  if (roll < 5 && !noBlock) {
    const at = scatter();
    spawnOrMergeWorldDrop(world, itemId, 1, at.x, at.y, s.netId);
    ctx.dirty = true;
  } else if (roll < 35 && !noSeed) {
    const at = scatter();
    spawnOrMergeWorldDrop(world, itemId + 1, 1, at.x, at.y, s.netId);
    ctx.dirty = true;
  } else if (!noGems) {
    const gems = Math.floor(Math.random() * (maxGems + 1));
    if (gems > 0) {
      spawnOrMergeWorldDrop(world, 112, gems, cx + 16, cy + 16, s.netId);
      ctx.dirty = true;
    }
  }
}
function useConsumable(ctx, s, id, tx, ty) {
  const def = ctx.itemsDb.get(id);
  if (def?.actionType !== 8) return false;
  if (HAIR_DYE_ITEMS.has(id) || EYE_ITEMS.has(id)) return false;
  const world = s.world;
  if (!world || !Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return true;
  if (world.xenonite?.enabled && world.xenonite.powerups === 1) {
    bubble(s, "`4Powerups are blocked in this world by the Xenonite Crystal!``");
    return true;
  }
  const mod = MODS.find((m) => m.item === id), food = SIMPLE_FOODS.find((m) => m.item === id);
  const spraySeconds = { 228: 3600, 10672: 3600, 1062: 30 * 86400, 1778: 86400, 5764: 259200 };
  if (Object.prototype.hasOwnProperty.call(spraySeconds, id)) {
    const tile = world.tiles[ty * world.width + tx], tree = ctx.itemsDb.get(tile.fg), now2 = Date.now();
    if (!tree?.isSeed || tile.extra?.kind !== "seed") {
      bubble(s, "Use this on a growing tree to speed it's growth.");
      return true;
    }
    if (!canModifyWorldTile(s, world, tile, tx, ty, "place")) return true;
    const growMs = Math.max(1, tree.growTime || 15) * 1e3;
    if (now2 - tile.extra.plantedAtMs >= growMs) {
      bubble(s, "This tree has already bloomed, don't waste your spray on it!");
      return true;
    }
    if (!ctx.consumeInventoryItem(s, id, 1, true, false)) return true;
    const projected = tile.extra.plantedAtMs - spraySeconds[id] * 1e3;
    tile.extra.plantedAtMs = projected;
    ctx.dirty = true;
    const name = ctx.itemsDb.get(tile.fg - 1)?.name || tree.name.replace(/ Seed$/, "");
    const n = spraySeconds[id], unit = n < 86400 ? `${n / 3600}\`\` hours` : `${n / 86400}\`\` days`;
    const label = now2 - projected <= growMs ? `${name} Tree aged \`$${unit}` : `${name} Tree grew to full size!`;
    s.peer.sendPacket(0, makeVariantPacket(["OnTextOverlay", label], -1), true);
    s.peer.sendPacket(0, makeVariantPacket(["OnPlayPositioned", "audio/spray.wav"], s.netId), true);
    const update = makeTileUpdatePacket(tx, ty, tile, now2);
    for (const viewer of world.peers) viewer.peer.sendPacket(0, update, true);
    const remaining = growMs - (now2 - tile.extra.plantedAtMs), expectedStart = tile.extra.plantedAtMs, seedId = tile.fg;
    if (remaining > 0 && remaining <= 3e5) {
      const timer = setTimeout(() => {
        if (tile.fg !== seedId || tile.extra?.kind !== "seed" || tile.extra.plantedAtMs !== expectedStart) return;
        const matured = makeTileUpdatePacket(tx, ty, tile, Date.now());
        for (const viewer of world.peers) viewer.peer.sendPacket(0, matured, true);
      }, remaining + 200);
      timer.unref();
    }
    recordProgress(ctx, s, "consumables_used", 1, 1);
    return true;
  }
  const recipe = GTPS3_CONSUME_RECIPES[id];
  if (recipe) {
    const [need, output] = recipe, slot = s.account.inventory.find((v) => v.itemId === id), dst = s.account.inventory.find((v) => v.itemId === output), prize = ctx.itemsDb.get(output);
    if (!slot || slot.count < need) {
      bubble(s, `\`4You'll need more ${def.name} than that!\`\``);
      return true;
    }
    if (!prize || (dst ? dst.count >= 200 : s.account.inventory.length >= s.account.backpackSize)) {
      bubble(s, "You don't have enough inventory space!");
      return true;
    }
    if (!ctx.consumeInventoryItem(s, id, need, true, false)) return true;
    if (ctx.giveInventoryItem(s, output, 1, true) !== 1) throw new Error("Recipe output invariant failed");
    bubble(s, `\`5${def.name} combine to create a\`\` \`2${prize.name}\`\`\`5!\`\``);
    recordProgress(ctx, s, "consumables_used", 1, 1);
    return true;
  }
  if (id === 1828 || id === 11286 || id === 3870) {
    if (s.account.inventory.some((slot) => slot.itemId === id && slot.count > 0))
      bubble(s, id === 3870 ? "That's like a hundred years old. No." : "Ew, it has raisins! I'm not eating that.");
    return true;
  }
  if (id === 1066 || id === 1826) {
    if (!ctx.consumeInventoryItem(s, id, 1, true, false)) return true;
    const particle = makeVariantPacket(["OnParticleEffect", { type: "i32", value: id === 1066 ? 50 : 92 }, { type: "vec2", x: tx * 32 + 16, y: ty * 32 + 16 }]);
    for (const viewer of world.peers) viewer.peer.sendPacket(0, particle, true);
    recordProgress(ctx, s, "consumables_used", 1, 1);
    return true;
  }
  if (id === 3400) {
    const tile = world.tiles[ty * world.width + tx];
    if (!s.account.inventory.some((slot) => slot.itemId === id && slot.count > 0)) return true;
    if (tile.fg !== 10) {
      bubble(s, "`4This potion is clearly labeled for use only on rocks.``");
      return true;
    }
    if (!canModifyWorldTile(s, world, tile, tx, ty, "place")) return true;
    if (!ctx.consumeInventoryItem(s, id, 1, true, false)) return true;
    tile.fg = 392;
    tile.extra = void 0;
    tile.damage = 0;
    ctx.dirty = true;
    const particle = makeVariantPacket(["OnParticleEffect", { type: "i32", value: 44 }, { type: "vec2", x: tx * 32 + 16, y: ty * 32 + 16 }]);
    const sfx = makeTextPacket(NET_MESSAGE_GAME_MESSAGE, "action|play_sfx\nfile|audio/terraform.wav\ndelayMS|0");
    const update = makeTileUpdatePacket(tx, ty, tile, Date.now());
    for (const viewer of world.peers) {
      viewer.peer.sendPacket(0, particle, true);
      viewer.peer.sendPacket(0, sfx, true);
      viewer.peer.sendPacket(0, update, true);
    }
    recordProgress(ctx, s, "consumables_used", 1, 1);
    return true;
  }
  const popcorn = id === 4256, xpPotion = id === 1488, coin = id === 752;
  if (!mod && !food && !popcorn && !xpPotion && !coin) {
    OnConsoleMessage(s, "This consumable is not implemented yet. Your item was not consumed.");
    return true;
  }
  const target = consumableTarget(s, tx, ty), throwable = mod?.action === "throw";
  if (!target && !throwable) {
    bubble(s, "Must be used on a person.");
    return true;
  }
  if (!ctx.consumeInventoryItem(s, id, 1, true, false)) return true;
  if (mod?.action === "drop" && target && id !== 782) rollPlaymodDrop(ctx, s, id, tx, ty);
  const now = Date.now();
  if (mod && target && mod.seconds > 0) {
    expireSessionMods(ctx, target, now);
    target.account.playmods ??= [];
    if (id === 782) {
      const cured = /* @__PURE__ */ new Set(["gtps3-infected", "gtps3-49", "gtps3-48", "gtps3-71", "gtps3-72", "gtps3-73", "gtps3-4", "envious", "blue", "gtps3-19", "halo", "gtps3-42"]);
      target.account.playmods = target.account.playmods.filter((m) => !cured.has(m.id));
    }
    if (id === 764 && activeMods(target.account).some((m) => m.id === "gtps3-antidote")) {
      ctx.sendCharacterState(target);
      applySkinColorUpdate(target, false);
    } else {
      const wasActive = target.account.playmods.some((m) => m.id === mod.id);
      if (mod.group) {
        const equivalentIds = new Set(MODS.filter((d) => d.group === mod.group).map((d) => d.id));
        target.account.playmods = target.account.playmods.filter((m) => !equivalentIds.has(m.id));
      }
      if (mod.group === "floating" || !target.account.playmods.some((m) => m.id === mod.id)) {
        target.account.playmods.push({ id: mod.id, expiresAt: now + mod.seconds * 1e3 });
        if (!wasActive) {
          OnConsoleMessage(target, `${mod.onAdd} (\`$${mod.title}\`\` mod added, \`$${gtps3PlaymodTime(mod.seconds)}\`\`left)`);
          OnPlayPositioned(target, "audio/dialog_confirm.wav");
        }
        ctx.dirty = true;
        ctx.sendCharacterState(target);
        applySkinColorUpdate(target, false);
      } else if (id === 782) {
        ctx.sendCharacterState(target);
        applySkinColorUpdate(target, false);
      }
    }
  }
  if (id === 782 && target) {
    bubble(s, `\`w[${target.account.name} \`wfeels strangely better!]`, world.peers);
    for (const viewer of world.peers) OnConsoleMessage(viewer, `\`7[\`w${target.account.name} \`ofeels strangely better!\`7]`);
  }
  const personAnimation = popcorn || xpPotion || coin || !!food || !!target && (mod?.action === "" || mod?.action === "drop");
  const itemEffect = buildTankPacket({
    type: 19,
    netId: 0,
    count2: personAnimation ? 5 : 4,
    targetNetId: personAnimation ? target.netId : s.netId,
    punchX: id,
    punchY: s.netId,
    x: personAnimation ? s.x + 10 : tx * 32 + 16,
    y: personAnimation ? s.y + 16 : ty * 32 + 16
  });
  const sound = consumableAudio(id);
  const text = coin ? Math.random() < 0.5 ? "HEADS!" : "TAILS!" : food?.text || mod?.text;
  if (text && target) bubble(target, text, world.peers);
  if (popcorn && target) {
    recordPlayerEmoteAction(ctx, target, "/popcorn", true);
  }
  for (const viewer of world.peers) {
    viewer.peer.sendPacket(0, itemEffect, true);
    if (popcorn && target) viewer.peer.sendPacket(0, makeVariantPacket(["OnAction", "/popcorn"], target.netId), true);
    if (sound && target) viewer.peer.sendPacket(0, makeVariantPacket(["OnPlayPositioned", sound], target.netId), true);
    if (throwable && mod.effect) viewer.peer.sendPacket(0, makeParticleEffectPacket(mod.effect, tx * 32 + 16, ty * 32 + 16), true);
  }
  if (popcorn && target && Math.random() < 0.02) {
    const prize = POPCORN_PRIZES[Math.floor(Math.random() * POPCORN_PRIZES.length)];
    if (ctx.giveInventoryItem(target, prize, 1, true) < 1) {
      spawnOrMergeWorldDrop(world, prize, 1, target.x + 10, target.y + 16, -1);
      ctx.dirty = true;
    }
    OnConsoleMessage(target, `You found ${ctx.itemsDb.get(prize)?.name || "a prize"} in the popcorn!`);
  }
  if (xpPotion && target) {
    recordProgress(ctx, target, void 0, 0, 1e4);
    bubble(target, "`5GULP! You got smarter!``", world.peers);
    if (target !== s) OnConsoleMessage(s, `\`5You fed ${target.account.name} an Experience Potion.\`\``);
  }
  recordProgress(ctx, s, "consumables_used", 1, 1);
  return true;
}
function expireSessionMods(ctx, s, now) {
  const expired = (s.account.playmods || []).filter((m) => m.expiresAt <= now);
  if (!expired.length) return;
  s.account.playmods = s.account.playmods.filter((m) => m.expiresAt > now);
  ctx.dirty = true;
  for (const m of expired) {
    const def = MODS.find((d) => d.id === m.id);
    if (def) {
      s.peer.sendPacket(0, makeTextPacket(NET_MESSAGE_GAME_MESSAGE, "action|play_sfx\nfile|audio/dialog_confirm.wav\ndelayMS|0"), true);
      OnConsoleMessage(s, `${def.onRemove} (\`$${def.title}\`\` mod removed)`);
    }
  }
  ctx.sendCharacterState(s);
  applySkinColorUpdate(s, false);
  if (expired.some((m) => MODS.find((d) => d.id === m.id && (d.flags & 1 << 11) !== 0)) && !isFrozen(s) && (!s.pullImmuneUntil || Date.now() >= s.pullImmuneUntil) && overlapsHazard(ctx, s)) ctx.respawnPlayer(s, false);
}
function expireMods(ctx) {
  const now = Date.now();
  for (const s of ctx.sessions) {
    expireSessionMods(ctx, s, now);
    tickSessionHazardRegen(s, now);
  }
}
function infectByPunch(ctx, attacker, tx, ty) {
  const world = attacker.world, now = Date.now();
  if (!world || !activeMods(attacker.account).some((m) => m.id === "gtps3-infected")) return;
  if (world.tiles.some((t) => (t.fg === 1278 || t.fg === 1276) && (t.flags & 64) !== 0)) return;
  if (attacker.lastInfectPunchAt && now - attacker.lastInfectPunchAt < 1500) return;
  attacker.lastInfectPunchAt = now;
  const target = [...world.peers].filter((p) => p !== attacker && tx * 32 < p.x + 20 && tx * 32 + 32 > p.x && ty * 32 < p.y + 30 && ty * 32 + 32 > p.y).sort((a, b) => a.netId - b.netId)[0];
  if (!target || activeMods(target.account).some((m) => m.id === "gtps3-infected")) return;
  if (activeMods(target.account).some((m) => m.id === "gtps3-antidote")) {
    const packet = buildTankPacket({ type: 19, netId: -1, count2: 5, targetNetId: target.netId, punchX: 782, x: target.x + 10, y: target.y + 16 });
    for (const viewer of world.peers) viewer.peer.sendPacket(0, packet, true);
    return;
  }
  expireSessionMods(ctx, target, now);
  target.account.playmods ??= [];
  target.account.playmods.push({ id: "gtps3-infected", expiresAt: now + 6e4 });
  OnConsoleMessage(target, "You've been infected by the g-Virus. Punch others to infect them, too! Braiiiins... (`$Infected!`` mod added, `$1 mins`` left)");
  target.peer.sendPacket(0, makeVariantPacket(["OnAddNotification", "interface/large/infected.rttex", `\`4You were infected by ${attacker.account.name}!`]), true);
  ctx.dirty = true;
  ctx.savePlayersNow();
  ctx.sendCharacterState(target);
  applySkinColorUpdate(target, false);
}

// server/progression/growmoji-levels.ts
var GROWMOJI_TIERS = [
  { level: 1, emojis: ["sigh", "mad", "smile", "tongue", "wow", "no", "shy", "wink", "music", "lol", "yes", "love", "megaphone", "heart", "cool"] },
  { level: 5, emojis: ["kiss"] },
  { level: 10, emojis: ["agree"] },
  { level: 15, emojis: ["see-no-evil"] },
  { level: 20, emojis: ["dance"] },
  { level: 25, emojis: ["build", "wl"] },
  { level: 30, emojis: ["oops", "sleep", "punch"] },
  { level: 35, emojis: ["bheart", "grow", "gems", "gtoken", "cry", "vend"] },
  { level: 40, emojis: ["bunny", "cactus", "pine", "peace", "terror", "troll"] },
  { level: 45, emojis: ["fireworks", "football", "party", "song", "ghost", "nuke"] },
  { level: 50, emojis: ["halo", "lucky", "weary", "moyai", "plead", "evil", "alien"] },
  { level: 60, emojis: ["pizza", "clap", "turkey", "gift", "cake", "heartarrow"] },
  { level: 70, emojis: ["shamrock", "grin", "ill", "eyes", "fire", "flirty", "lightbulb", "moneymouth", "nerd", "skull", "trophy", "wilted"] }
];
var LEVEL_BY_EMOJI = /* @__PURE__ */ new Map();
for (const tier of GROWMOJI_TIERS) {
  for (const em of tier.emojis) if (!LEVEL_BY_EMOJI.has(em)) LEVEL_BY_EMOJI.set(em, tier.level);
}
var GROWMOJI_ITEM_NAMES = {
  10114: "wl",
  8028: "grow",
  7698: "gems",
  10116: "gtoken",
  12544: "moyai",
  12542: "plead"
};
function growmojiLevel(name) {
  return LEVEL_BY_EMOJI.get(name.trim().toLowerCase()) ?? 1;
}
function growmojiItemLevel(itemId) {
  const name = GROWMOJI_ITEM_NAMES[itemId];
  return name ? growmojiLevel(name) : 1;
}

// server/action/dialog_return/tile_edit.ts
var ADVENTURE_GATEWAY_ID = 1682;
var ADVENTURE_ITEM_IDS = {
  I: 1698,
  R: 1694,
  T: 1702,
  B: 1700,
  K: 1696,
  G: 4738,
  P: 4716
};
function hasAdventureItem(session, itemId) {
  const inventory = session.account.inventory;
  if (!Array.isArray(inventory)) return false;
  return inventory.some((slot) => slot && slot.itemId === itemId && slot.count > 0);
}
function adventureGatewayLine(session, raw) {
  const text = String(raw || "");
  if (!text) return null;
  const letter = text[1];
  const itemId = ADVENTURE_ITEM_IDS[letter];
  if (itemId && (text[0] === "+" || text[0] === "#" || text[0] === "-")) {
    const has = hasAdventureItem(session, itemId);
    if (text[0] === "-") return has ? null : text.slice(2);
    return has ? text.slice(2) : null;
  }
  return text;
}
function openAdventureGatewayEditDialog(session, tx, ty) {
  if (!session.world) return;
  const tile = session.world.tiles[ty * session.world.width + tx];
  const door = tile?.extra?.kind === "door" ? tile.extra : void 0;
  const clean = (value, max) => String(value || "").replace(/\|/g, "").slice(0, max);
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`wGateway To Adventure``", ADVENTURE_GATEWAY_ID).embedData("tilex", tx).embedData("tiley", ty).addSmallText("Enter up to 5 lines of story text for players to read.", "left");
  for (let i = 0; i < 5; i++) dlg.addTextInput("story" + i, "", clean(door?.stories?.[i], 128), 128);
  dlg.addSmallText("Add up to 5 buttons the player can push, and what Door ID they lead to.", "left");
  for (let i = 0; i < 5; i++) {
    dlg.addTextInput("button" + i, "Button " + (i + 1) + ":", clean(door?.buttons?.[i], 128), 128);
    dlg.addTextInput("doorid" + i, "- Target:", clean(door?.buttonDests?.[i], 64), 64);
  }
  dlg.addSpacer("small").addButton("clear", "`4Clear All Text``", "noflags").addSpacer("small").addButton("advdocs", "How To Use Adventure Items", "noflags");
  OnDialogRequest(session, dlg.endDialog("adventure_edit", "Cancel", "OK"));
}
function openAdventureGatewayDialog(session, tx, ty) {
  if (!session.world) return;
  const tile = session.world.tiles[ty * session.world.width + tx];
  const door = tile?.extra?.kind === "door" ? tile.extra : void 0;
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`wGateway to Adventure``", ADVENTURE_GATEWAY_ID).embedData("tilex", tx).embedData("tiley", ty).addSpacer("small");
  for (let i = 0; i < 5; i++) {
    const line = adventureGatewayLine(session, door?.stories?.[i] ?? "");
    if (line) dlg.addTextbox(line, "left");
  }
  for (let i = 0; i < 5; i++) {
    const label = adventureGatewayLine(session, door?.buttons?.[i] ?? "");
    if (label) dlg.addButton("button" + i, label);
  }
  OnDialogRequest(session, dlg.endDialog("adventure_join", "Cancel", ""));
}
function handleAdventureGatewayReturn(ctx, session, kv) {
  if (!session.world) return false;
  const button = String(kv.buttonClicked || "");
  if (!button.startsWith("button")) return false;
  const index = parseInt(button.slice(6), 10);
  if (!Number.isFinite(index) || index < 0 || index > 4) return false;
  const tx = parseInt(String(kv.tilex ?? ""), 10);
  const ty = parseInt(String(kv.tiley ?? ""), 10);
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return false;
  const world = session.world;
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) return false;
  const tile = world.tiles[ty * world.width + tx];
  if (!tile || tile.fg !== ADVENTURE_GATEWAY_ID || tile.extra?.kind !== "door") return false;
  const target = String(tile.extra.buttonDests?.[index] ?? "").trim();
  console.log(`[door] gateway button ${session.account.name} @${world.name} btn${index} target="${target}"`);
  ctx.travelThroughDoor(session, target);
  return true;
}
function openDoorSettingsDialog(ctx, session, tx, ty) {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const world = session.world;
  const tile = world.tiles[ty * world.width + tx];
  if (tile.fg === 6) {
    session.pendingEditTile = null;
    OnConsoleMessage(session, "The Main Door always exits the world.");
    return;
  }
  if (tile.fg === ADVENTURE_GATEWAY_ID) {
    openAdventureGatewayEditDialog(session, tx, ty);
    return;
  }
  const door = tile.extra?.kind === "door" ? tile.extra : void 0;
  const clean = (value, max) => String(value || "").replace(/\|/g, "").slice(0, max);
  const isPassword = tile.fg === 762;
  const isEntryBooth = tile.fg === 10358;
  const itemName = ctx.itemsDb.get(tile.fg)?.name || "Door";
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`wEdit ${itemName}\`\``, tile.fg);
  if (isEntryBooth) {
    dlg.addTextInput("door_name", "Price", String(door?.price ?? 0), 5);
    dlg.addSmallText(
      "Set a entry `2PRICE`` and the player must pay one time per entry! If you set `50`` it will be FREE. Maximum price is `2200`` World Locks!"
    );
  } else {
    dlg.addTextInput("door_name", "Label", clean(door?.label ?? "", 100), 100);
  }
  dlg.addTextInput("door_target", "Destination", clean(door?.destination ?? "", 24), 24);
  dlg.addSmallText("Enter a Destination in this format: `2WORLDNAME:ID``");
  dlg.addSmallText("Leave `2WORLDNAME`` blank (:ID) to go to the door with `2ID`` in the `2Current World``.");
  dlg.addTextInput("door_id", isPassword ? "Password" : "ID", clean(door?.id ?? "", 11), 11);
  if (!isPassword) {
    dlg.addSmallText("Set a unique `2ID`` to target this door as a Destination from another!");
  }
  if (world.ownerUserId) {
    dlg.addCheckbox("checkbox_locked", "Is open to public", (tile.flags & TILE_FLAG_PUBLIC) !== 0);
  }
  dlg.embedData("tilex", tx).embedData("tiley", ty);
  OnDialogRequest(session, dlg.endDialog("door_edit", "Cancel", "OK"));
}
function handlePasswordDoorReturn(ctx, session, kv) {
  const pending = session.pendingDoorTile;
  session.pendingDoorTile = null;
  if (!pending || !session.world) return;
  if (kv.buttonClicked === "Cancel") return;
  const world = session.world;
  const { x, y } = pending;
  if (x < 0 || x >= world.width || y < 0 || y >= world.height) return;
  const tile = world.tiles[y * world.width + x];
  if (!tile || tile.fg !== 762 || tile.extra?.kind !== "door") return;
  const stored = String(tile.extra.id || "").trim().toUpperCase();
  const entered = String(kv.password || "").trim().toUpperCase();
  if (!stored) {
    OnTalkBubble(session, session.netId, "No password has been set yet!", 0, true);
    return;
  }
  if (!entered || entered !== stored) {
    console.log(`[door] password wrong ${session.account.name} @${world.name} ${x},${y}`);
    OnTalkBubble(session, session.netId, "`4Wrong password!``", 0, true);
    return;
  }
  console.log(`[door] password ok ${session.account.name} @${world.name} ${x},${y}`);
  const destination = String(tile.extra.destination || "").trim();
  OnTalkBubble(
    session,
    session.netId,
    "`2The door opens!``" + (destination ? "" : " But nothing is behind it."),
    0,
    true
  );
  OnPlayPositioned(session, "audio/door_open.wav");
  if (destination) ctx.travelThroughDoor(session, destination);
}
function openSignEditDialog(session, tx, ty) {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const tile = session.world.tiles[ty * session.world.width + tx];
  const label = tile.extra?.kind === "sign" ? tile.extra.label : "";
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`wEdit Sign``", tile.fg || 20).addTextInput("tile_label", "Sign Text:", label.replace(/\|/g, ""), 100).endDialog("save_tile_label", "Cancel", "Apply");
  OnDialogRequest(session, dlg);
}
function openPathMarkerDialog(ctx, session, tx, ty) {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const tile = session.world.tiles[ty * session.world.width + tx];
  const def = ctx.itemsDb.get(tile.fg);
  const current = tile.extra?.kind === "sign" ? String(tile.extra.id || "") : "";
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`w" + stripGtColors(def?.name || "Marker") + "``", tile.fg || 1684).addTextbox("Doors can lead here with `wWORLD:" + (current || "ID") + "``.").addTextInput("marker_id", "Door ID:", current.replace(/\|/g, ""), 64).endDialog("save_marker_id", "Cancel", "Apply");
  OnDialogRequest(session, dlg);
}
function openWeatherPickerDialog(session, tx, ty, ctx) {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const tile = session.world.tiles[ty * session.world.width + tx];
  const fg = tile?.fg || 0;
  if (fg === 3694) {
    const cur = tile.extra?.kind === "weatherBg" ? tile.extra : { r: 255, g: 120, b: 40 };
    const dlg2 = [
      "set_default_color|`o",
      `add_label_with_icon|big|\`wWeather Machine - Heatwave\`\`|left|3694|`,
      "add_spacer|small|",
      `embed_data|tilex|${tx}`,
      `embed_data|tiley|${ty}`,
      "add_textbox|Adjust the color of your heat wave here, by including 0-255 of Red, Green, and Blue.|left|",
      `add_text_input|red|Red|${cur.r ?? 255}|3|`,
      `add_text_input|green|Green|${cur.g ?? 120}|3|`,
      `add_text_input|blue|Blue|${cur.b ?? 40}|3|`,
      "end_dialog|weatherspcl|Cancel|Okay|"
    ].join("\n");
    OnDialogRequest(session, dlg2);
    return;
  }
  if (fg === 5e3 || fg === 3832) {
    const itemId = fg === 5e3 ? tile.extra?.kind === "weatherBg" && tile.extra.itemId ? tile.extra.itemId : 14 : tile.extra?.kind === "weatherStuff" && tile.extra.itemId ? tile.extra.itemId : 2;
    const itemName = stripGtColors(ctx?.itemsDb.get(itemId)?.name || (fg === 5e3 ? "Cave Background" : "Dirt"));
    const lines = [
      "set_default_color|`o",
      `add_label_with_icon|big|\`w${fg === 5e3 ? "Weather Machine - Background" : "Weather Machine - Stuff"}\`\`|left|${fg}|`,
      "add_spacer|small|",
      `embed_data|tilex|${tx}`,
      `embed_data|tiley|${ty}`
    ];
    if (fg === 5e3) {
      lines.push("add_textbox|You can scan any Background Block to set it up in your weather machine.|left|");
      lines.push(`add_item_picker|choose|Item: \`2${itemName}\`\`|Select any Background Block|`);
    } else {
      const ws = tile.extra?.kind === "weatherStuff" ? tile.extra : { gravity: 50, spin: false, invert: false };
      lines.push(`add_item_picker|choose|Item: \`2${itemName}\`\`|Select any item to rain down|`);
      lines.push(`add_text_input|gravity|Gravity:|${ws.gravity ?? 50}|5|`);
      lines.push(`add_checkbox|spin|Spin Items|${ws.spin ? "1" : "0"}`);
      lines.push(`add_checkbox|invert|Invert Sky Colors|${ws.invert ? "1" : "0"}`);
    }
    lines.push("end_dialog|weatherspcl|Cancel|Okay|");
    OnDialogRequest(session, lines.join("\n"));
    return;
  }
  const wId = session.world.weatherId;
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`wWeather Machine``", fg || 932).addTextbox(`\`9Current World Weather ID: \`2#${wId}\`\``).addTextInput("weather_id", "Weather ID (0-85):", String(wId), 4).endDialog("weather_picker", "Cancel", "Apply");
  OnDialogRequest(session, dlg);
}
function openXenoniteDialog(ctx, session, tx, ty) {
  const world = session.world;
  if (!world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const x = world.xenonite || {
    enabled: true,
    doubleJump: 0,
    highJump: 0,
    heatResist: 0,
    strongPunch: 0,
    longPunch: 0,
    longBuild: 0,
    speedy: 0,
    powerups: 0
  };
  const dlg = [
    "set_default_color|`o",
    "add_label_with_icon|big|`wXenonite Crystal``|left|2072|",
    "add_textbox|This crystal can either grant or block super powers for all players in your world! Any power that's unchecked will work as normal - people will have the power if they equip an item with it.|left|",
    "add_spacer|small|",
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`,
    `add_checkbox|checkbox_force_dbl|Force Double Jump|${x.doubleJump === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_dbl|Block Double Jump|${x.doubleJump === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_hig|Force High Jump|${x.highJump === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_hig|Block High Jump|${x.highJump === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_asb|Force Heat Resist|${x.heatResist === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_asb|Block Heat Resist|${x.heatResist === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_pun|Force Strong Punch|${x.strongPunch === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_pun|Block Strong Punch|${x.strongPunch === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_lng|Force Long Punch|${x.longPunch === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_lng|Block Long Punch|${x.longPunch === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_spd|Force Speedy|${x.speedy === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_spd|Block Speedy|${x.speedy === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_lngb|Force Long Build|${x.longBuild === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_lngb|Block Long Build|${x.longBuild === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_block_pwr|Block Use of Powerups|${x.powerups === 1 ? 1 : 0}`,
    "end_dialog|xenonite_edit|Cancel|Update|"
  ].join("\n");
  OnDialogRequest(session, dlg);
}
function openLockSettingsDialog(ctx, session, tx, ty) {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const tile = session.world.tiles[ty * session.world.width + tx];
  if (tile.extra?.kind !== "lock") return;
  const lock = tile.extra;
  const name = stripGtColors(ctx.itemsDb.get(tile.fg)?.name || "Lock");
  const isOwnerOrDev = lock.ownerUserId === session.account.userId || hasPermission(session.account, "debug");
  const isAdmin = lock.adminIds.includes(session.account.userId);
  if (!isOwnerOrDev && !isAdmin) {
    session.pendingEditTile = null;
    return;
  }
  if (!isOwnerOrDev && isAdmin) {
    const dlg2 = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`w" + name + "``", tile.fg || 242).raw(`embed_data|tilex|${tx}
embed_data|tiley|${ty}
add_spacer|small|
`).addTextbox("You currently have access to this lock.").raw("add_button|removeaccess|`wRemove My Access``|noflags|0|0|\n").endDialog("lock_edit", "Cancel", "");
    OnDialogRequest(session, dlg2);
    return;
  }
  const isAreaLock = tile.fg === 202 || tile.fg === 204 || tile.fg === 206 || tile.fg === 4994;
  const dlgBuilder = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`wEdit " + name + "``", tile.fg || 242).raw("add_popup_name|LockEdit|\nadd_label|small|`wAccess list:``|left\n").raw(`embed_data|tilex|${tx}
embed_data|tiley|${ty}
add_spacer|small|
`);
  if (!lock.adminIds.length) {
    dlgBuilder.raw("add_label|small|Currently, you're the only one with access.``|left\n");
  }
  for (const id of lock.adminIds) {
    const account = ctx.findAccountByUserId(id);
    dlgBuilder.raw(`add_checkbox|acc_${id}|${(account?.name || String(id)).replace(/[|\r\n]/g, " ")}|1|
`);
  }
  dlgBuilder.raw("add_spacer|small|\nadd_player_picker|playerNetID|`wAdd``|\n");
  const pubLabel = tile.fg === 4994 ? "Allow anyone to Build or Break" : "Allow anyone to Build and Break";
  dlgBuilder.raw(`add_checkbox|checkbox_public|${pubLabel}|${lock.settings & 128 ? 1 : 0}|
`);
  if (isAreaLock) {
    dlgBuilder.raw(`add_checkbox|checkbox_ignore|Ignore empty air|${lock.emptyAir ? 1 : 0}|
`).raw("add_button|recalcLock|`wRe-apply lock``|noflags|0|0|\n");
    if (tile.fg === 4994) {
      dlgBuilder.raw("add_spacer|small|\nadd_smalltext|This lock allows Building or Breaking.|left|\nadd_smalltext|(ONLY if 'Allow anyone to Build or Break' is checked above)!|left|\nadd_spacer|small|\nadd_smalltext|Leaving this box unchecked only allows Breaking.|left|\n").raw(`add_checkbox|checkbox_buildonly|Only Allow Building!|${lock.buildOnly ? 1 : 0}|
`).raw("add_smalltext|People with lock access can both build and break unless you check below. The lock owner can always build and break.|left|\n").raw(`add_checkbox|checkbox_admins|Admins Are Limited|${lock.limitAdmins ? 1 : 0}|
`);
    }
  } else {
    const world = session.world;
    dlgBuilder.raw(`add_checkbox|checkbox_vending|Allow admins to edit vending|${world.allowAdminVending ? 1 : 0}|
`).raw(`add_checkbox|checkbox_disable_music|Disable Custom Music Blocks|${world.disableMusicBlocks ? 1 : 0}|
`).raw(`add_text_input|tempo|Music BPM|${world.musicBpm ?? 100}|3|
`).raw(`add_checkbox|checkbox_disable_music_render|Make Custom Music Blocks invisible|${world.makeMusicInvisible ? 1 : 0}|
`);
    if (session.account.homeWorld) {
      dlgBuilder.raw(`add_smalltext|Your current home world is: ${session.account.homeWorld}|left|
`);
    }
    dlgBuilder.raw(`add_checkbox|checkbox_set_as_home_world|Set as Home World|${session.account.homeWorld === world.name ? 1 : 0}|
`);
    if (tile.fg === 4802) {
      dlgBuilder.raw("add_label|small|Ye Royal Options|left\n").raw(`add_checkbox|checkbox_silence|Silence, Peasants!|${world.royalSilence ? 1 : 0}|
`).raw(`add_checkbox|checkbox_rainbows|Royal Rainbows!|${world.royalRainbows ? 1 : 0}|
`);
    }
    dlgBuilder.raw(`add_text_input|minimum_entry_level|World Level: |${world.entryLevel ?? 1}|3|
`).raw("add_smalltext|Set minimum world entry level.|\n").raw("add_button|sessionlength_dialog|`wSet World Timer``|noflags|0|0|\n").raw(`add_button|changecat|\`wCategory: ${world.worldCategory || "None"}\`\`|noflags|0|0|
`);
  }
  const dlg = dlgBuilder.endDialog("lock_edit", "Cancel", "OK");
  OnDialogRequest(session, dlg);
}
function offerLockAccess(ctx, giver, target, tile, lock, x, y) {
  const lockName = stripGtColors(ctx.itemsDb.get(tile.fg)?.name || "Lock");
  if (target === giver) {
    OnTalkBubble(giver, giver.netId, "I already have access!", 0, true);
    return;
  }
  if (lock.adminIds.length >= 26) {
    OnTalkBubble(giver, giver.netId, "Lock has reached access limit!", 0, true);
    return;
  }
  if (lock.adminIds.includes(target.account.userId) || lock.ownerUserId === target.account.userId) {
    OnTalkBubble(giver, giver.netId, `${target.account.name} already has access to the lock.`, 0, true);
    return;
  }
  target.accessOffers ??= [];
  if (target.accessOffers.some((o) => o.giverNetId === giver.netId && o.x === x && o.y === y)) return;
  target.accessOffers.push({ giverNetId: giver.netId, x, y });
  console.log(`[access] offer ${giver.account.name}->${target.account.name} lock=${tile.fg}@${x},${y} admins=${lock.adminIds.length}`);
  OnTalkBubble(giver, giver.netId, `Offered ${target.account.name} access to lock.`, 0, true);
  OnPlayPositioned(target, "audio/secret.wav");
  OnConsoleMessage(
    target,
    `${giver.account.name} wants to add you to a ${lockName}. Wrench yourself to accept.`
  );
}
function handleTileEditDialogReturn(ctx, session, dlgName, kv) {
  if (!session.pendingEditTile || !session.world) return false;
  if (dlgName !== "save_tile_label" && dlgName !== "save_marker_id" && dlgName !== "door_edit" && dlgName !== "adventure_edit" && dlgName !== "password_reply" && dlgName !== "weather_picker" && dlgName !== "weatherspcl" && dlgName !== "xenonite_edit" && dlgName !== "lock_settings" && dlgName !== "lock_edit" && dlgName !== "sessionlength_dialog" && dlgName !== "changecat") {
    return false;
  }
  const fallback = session.pendingEditTile;
  const x = kv.tilex !== void 0 ? parseInt(kv.tilex, 10) : fallback.x;
  const y = kv.tiley !== void 0 ? parseInt(kv.tiley, 10) : fallback.y;
  session.pendingEditTile = null;
  if (kv.buttonClicked === "Cancel") return true;
  const world = session.world;
  if (x < 0 || x >= world.width || y < 0 || y >= world.height) return true;
  const tile = world.tiles[y * world.width + x];
  if (!tile) return true;
  if (dlgName === "save_tile_label") {
    if (tile.extra?.kind === "sign" && canModifyWorldTile(session, world, tile, x, y, "wrench")) {
      tile.extra.label = (kv.tile_label || "").replace(/\|/g, "").slice(0, 120);
      ctx.dirty = true;
      const upd = makeTileUpdatePacket(x, y, tile, Date.now());
      for (const p of world.peers) p.peer.sendPacket(0, upd, true);
    }
    return true;
  }
  if (dlgName === "save_marker_id") {
    if (tile.extra?.kind === "sign" && ctx.itemsDb.get(tile.fg)?.isPathMarker && canModifyWorldTile(session, world, tile, x, y, "wrench")) {
      const next = (kv.marker_id || "").replace(/\|/g, "").trim().toUpperCase().slice(0, 64);
      tile.extra.id = next;
      ctx.dirty = true;
      OnTalkBubble(session, session.netId, next ? `Marker ID set to ${next}.` : "Marker ID cleared.", 0, true);
    }
    return true;
  }
  if (dlgName === "door_edit" || dlgName === "adventure_edit") {
    if (tile.extra?.kind !== "door" || !canModifyWorldTile(session, world, tile, x, y, "wrench")) return true;
    if (tile.fg === 6) {
      OnConsoleMessage(session, "The Main Door always exits the world.");
      return true;
    }
    if (tile.fg === ADVENTURE_GATEWAY_ID) {
      const clean2 = (value, max) => String(value || "").replace(/\|/g, "").trim().slice(0, max);
      if (kv.buttonClicked === "clear") {
        tile.extra.stories = ["", "", "", "", ""];
        tile.extra.buttons = ["", "", "", "", ""];
        tile.extra.buttonDests = ["", "", "", "", ""];
      } else if (kv.buttonClicked === "advdocs") {
        return true;
      } else {
        tile.extra.stories = [0, 1, 2, 3, 4].map((i) => clean2(kv["story" + i], 128));
        tile.extra.buttons = [0, 1, 2, 3, 4].map((i) => clean2(kv["button" + i], 128));
        tile.extra.buttonDests = [0, 1, 2, 3, 4].map((i) => clean2(kv["doorid" + i], 64).toUpperCase());
      }
      ctx.dirty = true;
      const upd2 = makeTileUpdatePacket(x, y, tile, Date.now());
      for (const p of world.peers) p.peer.sendPacket(0, upd2, true);
      notifyRenderWorldDirty(world.name);
      OnTalkBubble(session, session.netId, "`2Adventure Update!", 0, true);
      return true;
    }
    const clean = (value, max) => String(value || "").replace(/\|/g, "").trim().slice(0, max);
    if (kv.door_name !== void 0 && tile.fg !== 10358) {
      tile.extra.label = String(kv.door_name || "").replace(/\|/g, "").slice(0, 100);
    }
    if (kv.door_target !== void 0) {
      tile.extra.destination = clean(kv.door_target, 24).toUpperCase();
    }
    if (kv.door_id !== void 0) {
      tile.extra.id = clean(kv.door_id, 11).toUpperCase();
    }
    if (kv.checkbox_locked !== void 0) {
      if (kv.checkbox_locked === "1") tile.flags |= TILE_FLAG_PUBLIC;
      else tile.flags &= ~TILE_FLAG_PUBLIC;
    }
    ctx.dirty = true;
    const upd = makeTileUpdatePacket(x, y, tile, Date.now());
    for (const p of world.peers) p.peer.sendPacket(0, upd, true);
    notifyRenderWorldDirty(world.name);
    return true;
  }
  if (dlgName === "weatherspcl") {
    if (!canModifyWorldTile(session, world, tile, x, y, "wrench")) return true;
    if (tile.fg === 3694) {
      const r = Math.max(0, Math.min(255, parseInt((kv.red || "0").trim(), 10) || 0));
      const g = Math.max(0, Math.min(255, parseInt((kv.green || "0").trim(), 10) || 0));
      const b = Math.max(0, Math.min(255, parseInt((kv.blue || "0").trim(), 10) || 0));
      if (r < 40 && g < 40 && b < 40) {
        OnTalkBubble(session, session.netId, "You can't make a heatwave that dark (one of the colors must be 40+)!", 0, true);
        return true;
      }
      tile.extra = { kind: "weatherBg", itemId: 14, r, g, b };
    } else if (tile.fg === 5e3) {
      const picked = parseInt((kv.choose || "14").trim(), 10);
      if (Number.isFinite(picked) && ctx.itemsDb.get(picked)) {
        tile.extra = { kind: "weatherBg", itemId: picked };
      }
    } else if (tile.fg === 3832) {
      const prev = tile.extra?.kind === "weatherStuff" ? tile.extra : { itemId: 2, gravity: 50, spin: false, invert: false };
      const picked = kv.choose !== void 0 ? parseInt(kv.choose.trim(), 10) : prev.itemId;
      const nextItem = Number.isFinite(picked) && ctx.itemsDb.get(picked) ? picked : prev.itemId || 2;
      const rawGrav = kv.gravity !== void 0 ? parseInt(kv.gravity.trim(), 10) : prev.gravity ?? 50;
      const gravity = Number.isFinite(rawGrav) ? Math.max(-500, Math.min(500, rawGrav)) : prev.gravity ?? 50;
      const spin = kv.spin !== void 0 ? kv.spin === "1" : Boolean(prev.spin);
      const invert = kv.invert !== void 0 ? kv.invert === "1" : Boolean(prev.invert);
      tile.extra = { kind: "weatherStuff", itemId: nextItem, gravity, spin, invert };
    } else {
      return true;
    }
    ctx.dirty = true;
    const upd = makeTileUpdatePacket(x, y, tile, Date.now());
    for (const p of world.peers) p.peer.sendPacket(0, upd, true);
    notifyRenderWorldDirty(world.name);
    broadcastPositionedSfx(world, session.netId, "audio/switch.wav");
    return true;
  }
  if (dlgName === "weather_picker") {
    if (canModifyWorldTile(session, world, tile, x, y, "wrench")) {
      const wId = Math.max(0, Math.min(85, parseInt((kv.weather_id || "0").trim(), 10) || 0));
      world.weatherId = wId;
      ctx.dirty = true;
      broadcastSetCurrentWeather(world, wId);
      broadcastPositionedSfx(world, session.netId, "audio/switch.wav");
      OnConsoleMessage(session, `\`2Weather set to #${wId}!\`\``);
    }
    return true;
  }
  if (dlgName === "xenonite_edit") {
    if (tile.fg !== 2072 || !canModifyWorldTile(session, world, tile, x, y, "wrench")) return true;
    const readPower = (forceKey, blockKey) => {
      const f = kv[forceKey] === "1";
      const b = kv[blockKey] === "1";
      if (f && b) return null;
      return f ? 1 : b ? 2 : 0;
    };
    const doubleJump = readPower("checkbox_force_dbl", "checkbox_block_dbl");
    const highJump = readPower("checkbox_force_hig", "checkbox_block_hig");
    const heatResist = readPower("checkbox_force_asb", "checkbox_block_asb");
    const strongPunch = readPower("checkbox_force_pun", "checkbox_block_pun");
    const longPunch = readPower("checkbox_force_lng", "checkbox_block_lng");
    const speedy = readPower("checkbox_force_spd", "checkbox_block_spd");
    const longBuild = readPower("checkbox_force_lngb", "checkbox_block_lngb");
    const powerups = kv.checkbox_block_pwr === "1" ? 1 : 0;
    if (doubleJump === null || highJump === null || heatResist === null || strongPunch === null || longPunch === null || speedy === null || longBuild === null) {
      OnTalkBubble(session, session.netId, "You can't force and block the same power!", 0, true);
      return true;
    }
    const nextXeno = {
      enabled: true,
      doubleJump,
      highJump,
      heatResist,
      strongPunch,
      longPunch,
      longBuild,
      speedy,
      powerups
    };
    world.xenonite = nextXeno;
    ctx.dirty = true;
    for (const p of world.peers) {
      ctx.sendCharacterState(p);
      OnTalkBubble(p, p.netId, "Xenonite has changed everyone's powers!", 0, true);
      OnConsoleMessage(p, "`5Xenonite has changed everyone's powers!``");
    }
    broadcastPositionedSfx(world, session.netId, "audio/use_lock.wav");
    return true;
  }
  if (dlgName === "lock_settings" || dlgName === "lock_edit" || dlgName === "sessionlength_dialog" || dlgName === "changecat") {
    if (tile.extra?.kind !== "lock") return true;
    const lock = tile.extra;
    const btn = kv.buttonClicked || "";
    const isOwnerOrDev = lock.ownerUserId === session.account.userId || hasPermission(session.account, "debug");
    if (btn === "removeaccess") {
      if (lock.adminIds.includes(session.account.userId)) {
        lock.adminIds = lock.adminIds.filter((id) => id !== session.account.userId);
        ctx.dirty = true;
        ctx.savePersistentState();
        OnPlayPositioned(session, "audio/dialog_cancel.wav");
        OnTalkBubble(session, session.netId, "I've removed my access!", 0, true);
        const lockName = stripGtColors(ctx.itemsDb.get(tile.fg)?.name || "Lock");
        broadcastConsoleMessage(world, `${session.account.name} removed their access from a ${lockName}`);
        broadcastNameChanged(session);
        const upd2 = makeTileUpdatePacket(x, y, tile, Date.now());
        for (const p of world.peers) p.peer.sendPacket(0, upd2, true);
        notifyRenderWorldDirty(world.name);
      }
      return true;
    }
    if (!isOwnerOrDev) return true;
    if (dlgName === "sessionlength_dialog") {
      if (tile.extra?.kind !== "lock" || tile.extra.ownerUserId !== session.account.userId && !hasPermission(session.account, "debug")) return true;
      const mins = Math.max(0, Math.min(180, Number.parseInt(kv.session_minutes || "0", 10) || 0));
      world.worldTimerEndMs = mins > 0 ? Date.now() + mins * 6e4 : 0;
      ctx.dirty = true;
      broadcastConsoleMessage(world, mins > 0 ? `\`2World Timer set to \`w${mins}\`\` minutes!\`\`` : "`2World Timer cleared.``");
      return true;
    }
    if (dlgName === "changecat") {
      if (tile.extra?.kind !== "lock" || tile.extra.ownerUserId !== session.account.userId && !hasPermission(session.account, "debug")) return true;
      const cats = ["None", "Trade", "Social", "Parkour", "Farm", "Shop", "Game", "Art", "Story", "Music", "Storage"];
      const picked = cats.find((c) => btn === `cat_${c}` || kv.category === c);
      if (picked) {
        world.worldCategory = picked;
        ctx.dirty = true;
        OnTalkBubble(session, session.netId, `World category set to \`2${picked}\`\`!`, 0, true);
      }
      return true;
    }
    if (dlgName === "lock_edit") {
      lock.adminIds = lock.adminIds.filter((id) => kv[`acc_${id}`] !== "0");
      if (kv.checkbox_public !== void 0) {
        const isPub = kv.checkbox_public === "1";
        lock.settings = isPub ? lock.settings | 128 : lock.settings & ~128;
        if (isPub) tile.flags |= TILE_FLAG_PUBLIC;
        else tile.flags &= ~TILE_FLAG_PUBLIC;
        if (tile.fg === 202 || tile.fg === 204 || tile.fg === 206 || tile.fg === 4994) {
          const originIdx = y * world.width + x;
          const pubNow = Date.now();
          for (let idx = 0; idx < world.tiles.length; idx++) {
            const ct = world.tiles[idx];
            if (ct.parentIndex === originIdx) {
              if (isPub) ct.flags |= TILE_FLAG_PUBLIC;
              else ct.flags &= ~TILE_FLAG_PUBLIC;
              const cx = idx % world.width;
              const cy = Math.floor(idx / world.width);
              const cPkt = makeTileUpdatePacket(cx, cy, ct, pubNow);
              for (const p of world.peers) p.peer.sendPacket(0, cPkt, true);
            }
          }
        }
      }
      if (kv.checkbox_ignore !== void 0) {
        lock.emptyAir = kv.checkbox_ignore === "1";
      }
      if (tile.fg === 4994) {
        if (kv.checkbox_buildonly !== void 0) {
          lock.buildOnly = kv.checkbox_buildonly === "1";
          lock.settings = lock.buildOnly ? lock.settings | 64 : lock.settings & ~64;
        }
        if (kv.checkbox_admins !== void 0) lock.limitAdmins = kv.checkbox_admins === "1";
      } else if (tile.fg !== 202 && tile.fg !== 204 && tile.fg !== 206) {
        if (kv.checkbox_vending !== void 0) {
          const nextVp = kv.checkbox_vending === "1";
          if (!!world.allowAdminVending !== nextVp) {
            world.allowAdminVending = nextVp;
            broadcastConsoleMessage(world, `${session.account.name} has set the \`$Vending\`\` to ${nextVp ? "`$PUBLIC" : "`4PRIVATE``"}`);
          }
        }
        if (kv.checkbox_disable_music !== void 0) world.disableMusicBlocks = kv.checkbox_disable_music === "1";
        if (kv.checkbox_disable_music_render !== void 0) world.makeMusicInvisible = kv.checkbox_disable_music_render === "1";
        if (kv.tempo !== void 0) {
          const bpm = Number.parseInt(kv.tempo, 10);
          if (Number.isFinite(bpm) && bpm !== (world.musicBpm ?? 100)) {
            if (bpm < 20 || bpm > 200) {
              OnTalkBubble(session, session.netId, "Tempo must be from 20-200 BPM.", 0, false);
            } else {
              world.musicBpm = bpm;
            }
          }
        }
        if (kv.checkbox_set_as_home_world !== void 0) {
          const wantHome = kv.checkbox_set_as_home_world === "1";
          if (wantHome && session.account.homeWorld !== world.name) {
            session.account.homeWorld = world.name;
            OnTalkBubble(session, session.netId, `${world.name} has been set as your home world!`, 0, false);
          } else if (!wantHome && session.account.homeWorld === world.name) {
            session.account.homeWorld = "";
            OnTalkBubble(session, session.netId, `${world.name} has been removed as your home world!`, 0, false);
          }
        }
        if (kv.minimum_entry_level !== void 0) {
          const lvl = Number.parseInt(kv.minimum_entry_level, 10);
          if (Number.isFinite(lvl) && lvl !== (world.entryLevel ?? 1)) {
            if (lvl < 1) OnTalkBubble(session, session.netId, "Minimum entry level can't be lower than 1.", 0, false);
            else if (lvl > 124) OnTalkBubble(session, session.netId, "Minimum entry level can't be higher than 124.", 0, false);
            else {
              world.entryLevel = lvl;
              OnTalkBubble(session, session.netId, `Minimum entry level for this world is set to \`2Level ${lvl}\`\`.`, 0, false);
            }
          }
        }
        if (tile.fg === 4802) {
          if (kv.checkbox_silence !== void 0) world.royalSilence = kv.checkbox_silence === "1";
          if (kv.checkbox_rainbows !== void 0) world.royalRainbows = kv.checkbox_rainbows === "1";
        }
        if (btn === "sessionlength_dialog") {
          session.pendingEditTile = { x, y };
          const curLeft = world.worldTimerEndMs && world.worldTimerEndMs > Date.now() ? Math.ceil((world.worldTimerEndMs - Date.now()) / 6e4) : 0;
          OnDialogRequest(
            session,
            `set_default_color|\`o
add_label_with_icon|big|\`wSet World Timer\`\`|left|${tile.fg}|
embed_data|tilex|${x}
embed_data|tiley|${y}
add_textbox|Set world timer in minutes (0 to disable, max 180).|left|
add_text_input|session_minutes|Minutes:|${curLeft}|3|
end_dialog|sessionlength_dialog|Cancel|OK|`
          );
          return true;
        }
        if (btn === "changecat") {
          session.pendingEditTile = { x, y };
          const cats = ["None", "Trade", "Social", "Parkour", "Farm", "Shop", "Game", "Art", "Story", "Music", "Storage"];
          const buttons = cats.map((c) => `add_button|cat_${c}|${c === (world.worldCategory || "None") ? "`2" + c + "``" : c}|noflags|0|0|`).join("\n");
          OnDialogRequest(
            session,
            `set_default_color|\`o
add_label_with_icon|big|\`wWorld Category\`\`|left|${tile.fg}|
embed_data|tilex|${x}
embed_data|tiley|${y}
${buttons}
end_dialog|changecat|Cancel||`
          );
          return true;
        }
      }
      const netId = Number(kv.playerNetID);
      const target = [...world.peers].find((p) => p.netId === netId);
      if (target) offerLockAccess(ctx, session, target, tile, lock, x, y);
      if (btn === "recalcLock" && (tile.fg === 202 || tile.fg === 204 || tile.fg === 206 || tile.fg === 4994)) {
        const lockedIndices = applyAreaLock(world, x, y);
        const lockPkt = makeSendLockPacket(lock.ownerUserId, tile.fg, x, y, lockedIndices);
        for (const p of world.peers) p.peer.sendPacket(0, lockPkt, true);
        const updNow = Date.now();
        for (const idx of lockedIndices) {
          const lx = idx % world.width;
          const ly = Math.floor(idx / world.width);
          const lPkt = makeTileUpdatePacket(lx, ly, world.tiles[idx], updNow);
          for (const p of world.peers) p.peer.sendPacket(0, lPkt, true);
        }
        broadcastPositionedSfx(world, session.netId, "audio/use_lock.wav");
      }
      ctx.dirty = true;
      ctx.savePersistentState();
      refreshWorldNames(world);
      const upd2 = makeTileUpdatePacket(x, y, tile, Date.now());
      for (const p of world.peers) p.peer.sendPacket(0, upd2, true);
      notifyRenderWorldDirty(world.name);
      return true;
    }
    const adminName = (kv.lock_admin || "").trim();
    if (adminName) {
      const target = ctx.accounts.get(adminName.toLowerCase());
      if (target) {
        if (!tile.extra.adminIds.includes(target.userId)) {
          tile.extra.adminIds.push(target.userId);
        }
        ctx.dirty = true;
        OnConsoleMessage(session, `\`2Added \`w${target.name}\`2 to lock access!\`\``);
        refreshWorldNames(world);
      } else {
        OnConsoleMessage(session, "`4Account not found!``");
      }
    }
    const upd = makeTileUpdatePacket(x, y, tile, Date.now());
    for (const p of world.peers) p.peer.sendPacket(0, upd, true);
    notifyRenderWorldDirty(world.name);
    return true;
  }
  return false;
}

// server/action/dialog_return/vending.ts
function getPlayerWls(session) {
  let total = 0;
  for (const s of session.account.inventory) {
    if (s.itemId === 242) total += s.count;
    if (s.itemId === 1796) total += s.count * 100;
    if (s.itemId === 7188) total += s.count * 1e4;
  }
  return total;
}
function openVendingOwnerDialog(ctx, session, world, tile, tx, ty) {
  session.pendingEditTile = { x: tx, y: ty };
  const extra = tile.extra?.kind === "vending" ? tile.extra : { itemId: 0, price: 0, count: 0, wl: 0 };
  const machineDef = ctx.itemsDb.get(tile.fg) || { name: "Vending Machine" };
  const maxCapacity = tile.fg === 2978 ? 5199 : 9999;
  const itemDef = extra.itemId ? ctx.itemsDb.get(extra.itemId) : null;
  const itemName = itemDef ? stripGtColors(itemDef.name) : "";
  let backpackCount = 0;
  if (extra.itemId) {
    backpackCount = session.account.inventory.find((s) => s.itemId === extra.itemId)?.count || 0;
  }
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`w${stripGtColors(machineDef.name)}\`\``, tile.fg).addSpacer("small").embedData("tilex", tx).embedData("tiley", ty);
  if (extra.itemId === 0) {
    dlg.addTextbox("This machine is empty.");
    dlg.addItemPicker("stockitem", "`wPut an item in``", "Choose an item to put in the machine!");
  } else {
    dlg.addLabelWithIcon("small", `The machine contains a total of ${extra.count} \`2${itemName}\`\`.`, extra.itemId);
    if (extra.price === 0) {
      dlg.addSpacer("small");
      dlg.addTextbox("Not currently for sale!");
      if (backpackCount > 0 && extra.count < maxCapacity) {
        dlg.addSmalltext(`You have ${backpackCount} ${itemName} in your backpack.`);
        dlg.addButton("addstocks", "Add them to the machine");
      }
      dlg.addButton("pullstocks", "Empty the machine");
    } else {
      dlg.addSpacer("small");
      dlg.addTextbox("For a cost of:");
      dlg.addLabelWithIcon("small", `${extra.price < 0 ? 1 : extra.price} x \`8World Lock\`\``, 242);
      dlg.addSpacer("small");
      dlg.addTextbox("You will get:");
      dlg.addLabelWithIcon("small", `${extra.price < 0 ? Math.abs(extra.price) : 1} x \`2${itemName}\`\``, extra.itemId);
      dlg.addSpacer("small");
      if (backpackCount > 0 && extra.count < maxCapacity) {
        dlg.addSmalltext(`You have ${backpackCount} ${itemName} in your backpack.`);
        dlg.addButton("addstocks", "Add them to the machine");
      }
      dlg.addButton("pullstocks", "Empty the machine");
    }
    if (extra.price < 0 && Math.abs(extra.price) > extra.count) {
      dlg.addSmalltext("`4(You need to add more items or people can't purchase at this price!)``");
    }
    dlg.addSmalltext(`\`5(${stripGtColors(machineDef.name)} will not function when price is set to 0)\`\``);
    dlg.addTextInput("setprice", "Price", String(Math.abs(extra.price)), 5);
    dlg.addCheckbox("chk_peritem", "World Locks per Item", extra.price >= 0);
    dlg.addCheckbox("chk_perlock", "Items per World Lock", extra.price < 0);
  }
  if (extra.wl > 0) {
    dlg.addSmalltext(`You have earned ${extra.wl} World Locks.`);
    dlg.addButton("withdraw", "Withdraw World Locks");
  }
  if (tile.fg === 2978) {
    dlg.addSmalltext("Upgrade to a DigiVend Machine for `44,000 Gems``.");
    dlg.addButton("upgradedigital", "Upgrade to DigiVend");
  }
  dlg.addSpacer("small");
  const dlgStr = dlg.endDialog("vending", "Close", extra.itemId !== 0 ? "Update" : "");
  OnDialogRequest(session, dlgStr);
}
function openVendingBuyerDialog(ctx, session, world, tile, tx, ty) {
  session.pendingEditTile = { x: tx, y: ty };
  const extra = tile.extra?.kind === "vending" ? tile.extra : { itemId: 0, price: 0, count: 0, wl: 0 };
  const machineDef = ctx.itemsDb.get(tile.fg) || { name: "Vending Machine" };
  const itemDef = extra.itemId ? ctx.itemsDb.get(extra.itemId) : null;
  const itemName = itemDef ? stripGtColors(itemDef.name) : "";
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`w${stripGtColors(machineDef.name)}\`\``, tile.fg).addSpacer("small").embedData("tilex", tx).embedData("tiley", ty);
  if (extra.itemId === 0 || extra.price === 0) {
    dlg.addTextbox("This machine is out of order.");
    const dlgStr = dlg.endDialog("vending", "Close", "");
    OnDialogRequest(session, dlgStr);
    return;
  }
  dlg.addLabelWithIcon("small", `The machine contains a total of ${extra.count} \`2${itemName}\`\`.`, extra.itemId);
  dlg.addSpacer("small");
  dlg.addTextbox("For a cost of:");
  dlg.addLabelWithIcon("small", `${extra.price < 0 ? 1 : extra.price} x \`8World Lock\`\``, 242);
  dlg.addSpacer("small");
  dlg.addTextbox("You will get:");
  dlg.addLabelWithIcon("small", `${extra.price < 0 ? Math.abs(extra.price) : 1} x \`2${itemName}\`\``, extra.itemId);
  dlg.addSpacer("small");
  if (extra.price < 0 && Math.abs(extra.price) > extra.count) {
    dlg.addTextbox("You'll need to wait for the owner to stock up to at least 1 World Lock's worth before you can buy.");
    const dlgStr = dlg.endDialog("vending", "Close", "");
    OnDialogRequest(session, dlgStr);
    return;
  }
  const myWls = getPlayerWls(session);
  dlg.addTextbox(`You have ${myWls} World Locks.`);
  dlg.addTextInput("buycount", "How many would you like to buy?", "0", 3);
  dlg.embedData("expectprice", extra.price);
  dlg.embedData("expectitem", extra.itemId);
  const buyerDlgStr = dlg.endDialog("vending", "Close", "Buy");
  OnDialogRequest(session, buyerDlgStr);
}

// server/action/dialog_return/growscan.ts
var GROWSCAN_ITEM_ID = 6016;
function openGrowScanDialog(ctx, session, world) {
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`wWorld Stats``", GROWSCAN_ITEM_ID).addSpacer("small").addTextbox("`wThis amazing block can show the stats for the whole world!|left").addSpacer("small").addTextbox("`wWhich stats would you like to view?|left").addButton("worldBlocks", "World Blocks").addButton("floatingItems", "Floating Items").addSpacer("small").addQuickExit().endDialog("statsblock", "Cancel", "Apply");
  OnDialogRequest(session, dlg);
}

// server/action/dialog_return/sucker.ts
function openSuckerDialog(ctx, session, world, tile, tx, ty) {
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
    OnPlayPositioned(session, "audio/punch_locked.wav");
    return;
  }
  session.pendingEditTile = { x: tx, y: ty };
  if (!tile.extra || tile.extra.kind !== "sucker") {
    tile.extra = { kind: "sucker", itemId: 0, count: 0, enabled: true };
  }
  const extra = tile.extra;
  const def = ctx.itemsDb.get(tile.fg) || { name: "Item Sucker" };
  const machineName = stripGtColors(def.name);
  const maxCap = tile.fg === 5638 ? 5e3 : 1500;
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`w${machineName}\`\``, tile.fg).addSpacer("small").embedData("tilex", tx).embedData("tiley", ty);
  if (extra.itemId === 0) {
    dlg.addTextbox("`6The machine is empty.``");
    dlg.addItemPicker("selectitem", "`wChoose Item``", `Choose an item to put in the ${machineName}!`);
    const dlgStr2 = dlg.endDialog("itemsucker_block", "Close", "");
    OnDialogRequest(session, dlgStr2);
    return;
  }
  const itemDef = ctx.itemsDb.get(extra.itemId);
  const itemName = itemDef ? stripGtColors(itemDef.name) : "Item";
  const backpackCount = session.account.inventory.find((s) => s.itemId === extra.itemId)?.count || 0;
  dlg.addLabelWithIcon("small", `\`2${itemName}\`\``, extra.itemId);
  if (extra.count === 0) {
    dlg.addTextbox("`6The machine is currently empty!``");
  } else {
    dlg.addTextbox(`The machine contains ${extra.count} \`2${itemName}\`\``);
  }
  if (backpackCount > 0) {
    if (extra.count >= maxCap) {
      dlg.addSmalltext("`4The machine is at maximum capacity!``");
    } else {
      dlg.addButton("additem", "Add Items to the machine");
    }
  }
  if (extra.count > 0) {
    dlg.addButton("retrieveitem", "Retrieve Item");
  } else {
    dlg.addButton("clearitem", "Change Item");
  }
  if (tile.fg === 5638) {
    const modeStr = extra.magnetron ? "`5ACTIVE" : "`6DISABLED";
    dlg.addTextbox(`Building mode: ${modeStr}\`\``);
    dlg.addTextbox(`Use the Magplant Remote to build \`2${itemName}\`\` directly from the ${machineName}'s storage.`);
    dlg.addButton("getplantationdevice", "Get Remote");
  }
  dlg.addCheckbox("chk_enablesucking", "Enable Collection.", Boolean(extra.enabled));
  const dlgStr = dlg.endDialog("itemsucker_block", "Close", "Update");
  OnDialogRequest(session, dlgStr);
}

// server/action/dialog_return/telephone_locke.ts
function priceLabel(priceWl) {
  return priceWl > 200 ? `${Math.floor(priceWl / 100)} Diamond Lock` : `${priceWl} World Locks`;
}
var GTPS3_LOCKE_ITEMS = [
  { itemId: 8202, priceWl: 1 },
  { itemId: 2478, priceWl: 1 },
  { itemId: 2724, priceWl: 1 },
  { itemId: 10394, priceWl: 3 },
  { itemId: 4722, priceWl: 3 },
  { itemId: 3738, priceWl: 5 },
  { itemId: 1210, priceWl: 10 },
  { itemId: 2978, priceWl: 10 },
  { itemId: 2572, priceWl: 10 },
  { itemId: 8878, priceWl: 10 },
  { itemId: 10836, priceWl: 10 },
  { itemId: 10838, priceWl: 10 },
  { itemId: 12480, priceWl: 10 },
  { itemId: 12482, priceWl: 10 },
  { itemId: 12484, priceWl: 10 },
  { itemId: 3818, priceWl: 15 },
  { itemId: 1978, priceWl: 15 },
  { itemId: 6286, priceWl: 15 },
  { itemId: 6140, priceWl: 15 },
  { itemId: 3560, priceWl: 20 },
  { itemId: 3798, priceWl: 25 },
  { itemId: 6288, priceWl: 25 },
  { itemId: 5138, priceWl: 25 },
  { itemId: 4322, priceWl: 25 },
  { itemId: 3172, priceWl: 25 },
  { itemId: 2480, priceWl: 30 },
  { itemId: 2476, priceWl: 50 },
  { itemId: 3104, priceWl: 50 },
  { itemId: 6290, priceWl: 50 },
  { itemId: 12044, priceWl: 50 },
  { itemId: 2754, priceWl: 70 },
  { itemId: 3894, priceWl: 75 },
  { itemId: 8892, priceWl: 80 },
  { itemId: 8194, priceWl: 80 },
  { itemId: 3616, priceWl: 100 },
  { itemId: 4516, priceWl: 100 },
  { itemId: 1830, priceWl: 100 },
  { itemId: 2720, priceWl: 100 },
  { itemId: 2452, priceWl: 100 },
  { itemId: 1486, priceWl: 100 },
  { itemId: 12046, priceWl: 100 },
  { itemId: 5140, priceWl: 150 },
  { itemId: 11156, priceWl: 150 },
  { itemId: 8818, priceWl: 200 },
  { itemId: 4986, priceWl: 200 },
  { itemId: 8820, priceWl: 300 },
  { itemId: 5022, priceWl: 300 },
  { itemId: 5142, priceWl: 300 },
  { itemId: 5738, priceWl: 300 },
  { itemId: 2702, priceWl: 300 },
  { itemId: 8822, priceWl: 335 },
  { itemId: 9408, priceWl: 350 },
  { itemId: 5206, priceWl: 400 },
  { itemId: 3300, priceWl: 400 },
  { itemId: 5322, priceWl: 400 },
  { itemId: 10396, priceWl: 400 },
  { itemId: 9818, priceWl: 450 },
  { itemId: 9820, priceWl: 450 },
  { itemId: 9822, priceWl: 450 },
  { itemId: 9824, priceWl: 450 },
  { itemId: 3114, priceWl: 500 },
  { itemId: 8024, priceWl: 500 },
  { itemId: 8026, priceWl: 500 },
  { itemId: 7166, priceWl: 500 },
  { itemId: 6144, priceWl: 500 },
  { itemId: 5078, priceWl: 500 },
  { itemId: 5084, priceWl: 500 },
  { itemId: 5080, priceWl: 500 },
  { itemId: 5082, priceWl: 500 },
  { itemId: 4972, priceWl: 500 },
  { itemId: 4970, priceWl: 500 },
  { itemId: 5264, priceWl: 500 },
  { itemId: 2284, priceWl: 600 },
  { itemId: 11050, priceWl: 800 },
  { itemId: 11664, priceWl: 1e3 },
  { itemId: 8834, priceWl: 1e3 },
  { itemId: 3042, priceWl: 1e3 },
  { itemId: 4948, priceWl: 1e3 },
  { itemId: 5260, priceWl: 1e3 },
  { itemId: 11134, priceWl: 1e3 },
  { itemId: 5174, priceWl: 1100 },
  { itemId: 5160, priceWl: 1500 },
  { itemId: 1804, priceWl: 1500 },
  { itemId: 5194, priceWl: 1900 },
  { itemId: 8816, priceWl: 3e3 },
  { itemId: 4956, priceWl: 5e3 },
  { itemId: 5156, priceWl: 6400 },
  { itemId: 5154, priceWl: 6500 },
  { itemId: 2450, priceWl: 1e4 },
  { itemId: 5176, priceWl: 10300 },
  { itemId: 7782, priceWl: 13e3 }
];
var GTPS3_UNTRADEABLE_ITEMS = [
  { itemId: 6866, priceWl: 600 },
  { itemId: 6896, priceWl: 600 },
  { itemId: 6898, priceWl: 600 },
  { itemId: 6900, priceWl: 600 },
  { itemId: 6902, priceWl: 600 },
  { itemId: 6904, priceWl: 600 },
  { itemId: 7020, priceWl: 600 },
  { itemId: 1932, priceWl: 1200 },
  { itemId: 3174, priceWl: 1200 },
  { itemId: 6868, priceWl: 1200 },
  { itemId: 10500, priceWl: 1200 },
  { itemId: 10720, priceWl: 1200 },
  { itemId: 11240, priceWl: 1200 },
  { itemId: 1996, priceWl: 1800 },
  { itemId: 6028, priceWl: 1800 },
  { itemId: 6846, priceWl: 1800 },
  { itemId: 6870, priceWl: 1800 },
  { itemId: 8962, priceWl: 1800 },
  { itemId: 11094, priceWl: 1800 },
  { itemId: 10684, priceWl: 2400 },
  { itemId: 6872, priceWl: 3e3 },
  { itemId: 8620, priceWl: 3e3 },
  { itemId: 10694, priceWl: 3e3 },
  { itemId: 10714, priceWl: 3e3 },
  { itemId: 10890, priceWl: 3e3 },
  { itemId: 11536, priceWl: 3e3 },
  { itemId: 1874, priceWl: 3600 },
  { itemId: 1876, priceWl: 3600 },
  { itemId: 1986, priceWl: 3600 },
  { itemId: 7976, priceWl: 3600 },
  { itemId: 8030, priceWl: 3600 },
  { itemId: 9470, priceWl: 3600 },
  { itemId: 11120, priceWl: 3600 },
  { itemId: 1904, priceWl: 4800 },
  { itemId: 8308, priceWl: 4800 },
  { itemId: 7670, priceWl: 5400 },
  { itemId: 6874, priceWl: 6e3 },
  { itemId: 8032, priceWl: 6e3 },
  { itemId: 6876, priceWl: 9e3 },
  { itemId: 6878, priceWl: 12e3 },
  { itemId: 8306, priceWl: 12e3 },
  { itemId: 9410, priceWl: 12e3 },
  { itemId: 9006, priceWl: 15e3 },
  { itemId: 7586, priceWl: 18e3 },
  { itemId: 6026, priceWl: 36e3 },
  { itemId: 11140, priceWl: 36e3 },
  { itemId: 11142, priceWl: 36e3 }
];
function openLockeDialog(ctx, session) {
  const day = (/* @__PURE__ */ new Date()).getDay();
  if (day !== 0 && day !== 1 && day !== 5 && day !== 6) {
    OnTalkBubble(session, session.netId, "`9Locke is on a break! Check later..``", 0, true);
    return;
  }
  const wl = inventoryTotal(session, 242);
  const dl = inventoryTotal(session, 1796);
  const dlg = new DialogBuilder().setDefaultColor("`o").addSpacer("small").addLabelWithIcon("big", "`9GTPS Salesman``", 9828).addSpacer("small").addSmalltext(
    "Ho there, friend! Locke's my name, and locks are my game. I Love 'em all, Diamond, Huge.. even Small! If you can part with some locks, I'll give you something special in return. Whaddya say?"
  ).addSpacer("small").addSmalltext(
    wl + dl !== 0 ? "`9(Hmm, smells like you care carrying " + (wl !== 0 ? `${wl} World Locks` : "") + (dl !== 0 ? `, and and ${dl} Diamond Lock` : "") + ")``" : "`9(Hmm, smells like you don't care any world locks)``"
  ).addSpacer("small");
  for (const item of [...GTPS3_LOCKE_ITEMS].sort((a, b) => a.priceWl - b.priceWl || a.itemId - b.itemId)) {
    const name = ctx.itemsDb.get(item.itemId)?.name || `Item ${item.itemId}`;
    dlg.raw(`add_button|lock_price_${item.itemId}|Buy ${name} for ${priceLabel(item.priceWl)}|noflags|0|0|`);
  }
  OnDialogRequest(session, dlg.addButton("chc0", "Close").endDialog("gazette", "", "OK"));
}
function openSalesManUntradeableDialog(ctx, session) {
  const wl = inventoryTotal(session, 242);
  const dl = inventoryTotal(session, 1796);
  const bgl = inventoryTotal(session, 7188);
  const dlg = new DialogBuilder().setDefaultColor("`o").addSpacer("small").addLabelWithIcon("big", "`9Sales-Man Untradeable``", 9528).addSpacer("small").addSmalltext("Damn.. I hate LOCKE!! This guy takes all my diamond locks, i'm hungry so feed me more. The Untradeable Sales-Man").addSpacer("small").addSmalltext(
    wl + dl !== 0 ? "`9(Hmm, smells like you care carrying " + (wl !== 0 ? `${wl} World Locks` : "") + (dl !== 0 ? `, and and ${dl} Diamond Lock` : "") + ")``" : "`9(Hmm, smells like you don't care any world locks)``"
  );
  if (bgl !== 0) dlg.addSmalltext(`\`9(You are also holding additional ${bgl} Blue Gem Locks)\`\``);
  dlg.addSpacer("small");
  for (const item of [...GTPS3_UNTRADEABLE_ITEMS].sort((a, b) => a.priceWl - b.priceWl || a.itemId - b.itemId)) {
    const name = ctx.itemsDb.get(item.itemId)?.name || `Item ${item.itemId}`;
    dlg.raw(`add_button|locm_price_${item.itemId}|Buy ${name} for ${priceLabel(item.priceWl)}|noflags|0|0|`);
  }
  OnDialogRequest(session, dlg.addButton("chc0", "Close").endDialog("gazette", "", "OK"));
}

// server/gamePacket/item_activate_object.ts
var GEM_ITEM_ID = 112;
function collectGemDrop(ctx, session, world, uid) {
  const idx = world.objects.findIndex((o) => o.uid === uid);
  if (idx === -1) {
    console.log(`[take] MISS uid=${uid} world=${world.name} objs=${world.objects.length} uids=${world.objects.slice(0, 12).map((o) => o.uid).join(",")}`);
    return false;
  }
  const obj = world.objects[idx];
  if (obj.itemId !== GEM_ITEM_ID) return false;
  world.objects.splice(idx, 1);
  session.account.gems += obj.count;
  ctx.dirty = true;
  for (const p of world.peers) {
    const clientUid = uidForPeer(p, obj.uid);
    p.peer.sendPacket(0, makeItemCollectPacket(session.netId, clientUid), true);
    markTaken(p, clientUid);
  }
  notifyRenderWorldDirty(world.name);
  ctx.requestWorldSave();
  recordProgress(ctx, session, void 0, 0);
  return true;
}
function findDropNearPlayer(world, session) {
  const px = Math.floor((session.x + 10) / 32);
  const py = Math.floor((session.y + 15) / 32);
  let bestTile = -1;
  let bestTileScore = Infinity;
  let bestAny = -1;
  let bestAnyDist = Infinity;
  for (let i = 0; i < world.objects.length; i++) {
    const o = world.objects[i];
    const pixels = Math.hypot(o.x + 8 - session.x, o.y + 8 - session.y);
    if (pixels < bestAnyDist) {
      bestAnyDist = pixels;
      bestAny = i;
    }
    const dx = Math.abs(Math.floor((o.x + 8) / 32) - px);
    const dy = Math.abs(Math.floor((o.y + 8) / 32) - py);
    if (dx > 1 || dy > 1 || pixels > 120) continue;
    const score = (dx + dy) * 1e3 + pixels;
    if (score < bestTileScore) {
      bestTileScore = score;
      bestTile = i;
    }
  }
  if (bestTile !== -1) return bestTile;
  return bestAnyDist <= 120 ? bestAny : -1;
}
function uidForPeer(peer, serverUid) {
  return dropUidForPeer(peer, serverUid);
}
function markTaken(peer, clientUid) {
  if (!peer.takenDropUids) peer.takenDropUids = /* @__PURE__ */ new Set();
  if (peer.takenDropUids.size > 512) peer.takenDropUids.clear();
  peer.takenDropUids.add(clientUid);
}
function handleItemActivateObject(ctx, session, uid, forceDistance = false) {
  const world = session.world;
  if (!world) return;
  if (uid > 0 && session.takenDropUids?.has(uid)) return;
  let idx = world.objects.findIndex((o) => o.uid === uid);
  if (idx === -1 && uid > 65535) {
    const pos = (uid & 65535) - 1;
    const cand = pos >= 0 && pos < world.objects.length ? world.objects[pos] : void 0;
    if (cand && Math.hypot(cand.x - session.x, cand.y - session.y) <= 160) {
      idx = pos;
      session.dropUidPrefix = uid >>> 16;
      if (!session.dropUidAlias) session.dropUidAlias = /* @__PURE__ */ new Map();
      session.dropUidAlias.set(cand.uid, uid);
      console.log(`[take] map-uid ${uid} -> ${cand.uid} prefix=${session.dropUidPrefix}`);
    }
  }
  if (idx === -1) {
    idx = findDropNearPlayer(world, session);
    if (idx === -1) {
      console.log(`[take] MISS(no-obj) uid=${uid} world=${world.name} objs=${world.objects.length} pos=${Math.round(session.x)},${Math.round(session.y)}`);
      return;
    }
    const near = world.objects[idx];
    if (uid > 0 && uid !== near.uid) {
      if (!session.dropUidAlias) session.dropUidAlias = /* @__PURE__ */ new Map();
      session.dropUidAlias.set(near.uid, uid);
      console.log(`[take] alias ${near.uid} -> ${uid} item=${near.itemId} n=${near.count}`);
    }
  }
  const obj = world.objects[idx];
  const dist = Math.hypot(session.x - obj.x, session.y - obj.y);
  console.log(`[take] req uid=${uid} item=${obj.itemId} n=${obj.count} d=${Math.round(dist)} pos=${Math.round(session.x)},${Math.round(session.y)} obj=${Math.round(obj.x)},${Math.round(obj.y)}`);
  if (!forceDistance && dist > 160) {
    console.log(`[take] FAR uid=${uid} d=${Math.round(dist)}`);
    return;
  }
  if (isIllegalItem(ctx.itemsDb.get(obj.itemId)) && !hasPermission(session.account, "debug")) return;
  if (obj.itemId === GEM_ITEM_ID) {
    if (!collectGemDrop(ctx, session, world, obj.uid)) return;
    OnSetBux(session);
    ctx.requestPlayersSave();
    return;
  }
  takeGroundItem(ctx, session, world, obj);
}
function takeGroundItem(ctx, session, world, obj) {
  const idx = world.objects.findIndex((o) => o.uid === obj.uid);
  if (idx === -1) return false;
  if (obj.itemId === GEM_ITEM_ID) return false;
  const existingSlot = session.account.inventory.find((s) => s.itemId === obj.itemId);
  let canTake = 0;
  if (existingSlot) {
    canTake = Math.max(0, 200 - existingSlot.count);
  } else if (session.account.inventory.length < session.account.backpackSize) {
    canTake = Math.min(200, obj.count);
  }
  if (canTake <= 0) return false;
  const def = ctx.itemsDb.get(obj.itemId);
  const itemName = def ? stripGtColors(def.name) : `Item #${obj.itemId}`;
  if (canTake < obj.count) {
    obj.count -= canTake;
    ctx.giveInventoryItem(session, obj.itemId, canTake, true, false);
    ctx.dirty = true;
    for (const p of world.peers) {
      const shrinkPkt = makeItemModifyObjectPacket(
        uidForPeer(p, obj.uid),
        obj.itemId,
        obj.count,
        obj.x,
        obj.y,
        obj.flags
      );
      p.peer.sendPacket(0, shrinkPkt, true);
    }
    notifyRenderWorldDirty(world.name);
    OnPlayPositioned(session, "audio/object_collect.wav");
    OnConsoleMessage(session, `Collected \`w${canTake} ${itemName}\`\`.`);
    ctx.requestPlayersSave();
    return true;
  }
  const taken = obj.count;
  world.objects.splice(idx, 1);
  if (existingSlot) {
    existingSlot.count = Math.min(200, existingSlot.count + taken);
  } else {
    session.account.inventory.push({
      itemId: obj.itemId,
      count: Math.min(200, taken),
      equipped: false
    });
  }
  ctx.dirty = true;
  for (const p of world.peers) {
    const clientUid = uidForPeer(p, obj.uid);
    p.peer.sendPacket(0, makeItemCollectPacket(session.netId, clientUid), true);
    markTaken(p, clientUid);
  }
  notifyRenderWorldDirty(world.name);
  logCctvEvent(world, session, "took", `${taken} ${itemName}`);
  OnConsoleMessage(session, `Collected \`w${taken} ${itemName}\`\`.`);
  ctx.requestPlayersSave();
  return true;
}

// server/gamePacket/steam.ts
var import_node_fs4 = __toESM(require("node:fs"));
var import_node_path4 = __toESM(require("node:path"));
var STEAM_GEAR = 3258;
var STEAM_TUBES = 3260;
var STEAM_PISTON = 3262;
var STEAM_LIFTER_PISTON = 3264;
var STEAM_BELLOWS = 3266;
var STEAM_RISER_BELLOWS = 3268;
var STEAM_STOMPER = 3270;
var STEAM_VALVE = 3280;
var STEAM_ORGAN = 3282;
var STEAM_VENT = 3284;
var STEAM_DOOR = 3286;
var STEAM_COLLECTOR = 3412;
var STEAM_SCRAMBLER = 3414;
var STEAM_REVOLVER = 3496;
var STEAM_LAUNCHER = 3498;
var STEAM_ENGINE = 3558;
var STEAM_PIPE = 3592;
var STEAM_FUNNEL_A = 3752;
var STEAM_FUNNEL_B = 3754;
var STEAM_FUNNEL_C = 3756;
var STEAM_CROSSOVER = 3766;
var STEAM_CRANK = 3768;
var STEAM_LAMP = 3770;
var STEAM_SPIKES = 3772;
var SPIRIT_STORAGE_UNIT = 3724;
var DESTROYED_SPIRIT_UNIT = 3726;
var GHOST_IN_A_JAR = 3722;
var NUCLEAR_FUEL = 3196;
var CONDUCTOR_IDS = /* @__PURE__ */ new Set([
  STEAM_GEAR,
  STEAM_TUBES,
  STEAM_PISTON,
  STEAM_LIFTER_PISTON,
  STEAM_BELLOWS,
  STEAM_RISER_BELLOWS,
  STEAM_VALVE,
  STEAM_ORGAN,
  STEAM_COLLECTOR,
  STEAM_SCRAMBLER,
  STEAM_PIPE,
  STEAM_FUNNEL_A,
  STEAM_FUNNEL_B,
  STEAM_FUNNEL_C,
  STEAM_CROSSOVER,
  STEAM_CRANK
]);
var CONDUCTOR_ACTION = 69;
var SINK_IDS = /* @__PURE__ */ new Set([STEAM_DOOR, SPIRIT_STORAGE_UNIT, STEAM_SPIKES, STEAM_VENT, STEAM_LAMP, STEAM_LAUNCHER]);
var BELOW_POWERED = /* @__PURE__ */ new Set([STEAM_SPIKES, STEAM_LAMP]);
var PACKET_STEAM_PUNCH = 32;
var DEFAULT_TILE_TRAVEL_MS = 70;
var tileTravelMs = DEFAULT_TILE_TRAVEL_MS;
var MAX_STEAM_STEPS = 256;
var MAX_BURSTS_PER_WAVE = 48;
var TRIGGER_COOLDOWN_MS = 900;
var DOOR_COOLDOWN_MS = 500;
var VENT_COOLDOWN_MS = 1e3;
var UNIT_COOLDOWN_MS = 800;
var BURST_TILE_COOLDOWN_MS = 120;
var LAMP_BURN_MS = 1e4;
var LAUNCHER_CHARGE_MS = 1e4;
var SPIRIT_EXPLOSION_TABLE = [
  13020,
  12464,
  3734,
  3732,
  3748,
  3712,
  3706,
  3708,
  3718,
  11136,
  3728,
  10056,
  3730,
  3788,
  3750,
  3738,
  6060,
  3738,
  6840,
  3736,
  7784,
  9596,
  9598,
  12288
];
var spiritCharge = /* @__PURE__ */ new WeakMap();
var triggerCooldown = /* @__PURE__ */ new WeakMap();
var doorCooldown = /* @__PURE__ */ new WeakMap();
var ventCooldown = /* @__PURE__ */ new WeakMap();
var unitCooldown = /* @__PURE__ */ new WeakMap();
var burstCooldown = /* @__PURE__ */ new WeakMap();
var launcherCharge = /* @__PURE__ */ new WeakMap();
var lampTimers = /* @__PURE__ */ new WeakMap();
var waveGeneration = /* @__PURE__ */ new WeakMap();
var waveBusyUntil = /* @__PURE__ */ new WeakMap();
function chargeOf(world, index) {
  return spiritCharge.get(world)?.get(index) ?? 0;
}
function setCharge(world, index, value) {
  let map = spiritCharge.get(world);
  if (!map) {
    map = /* @__PURE__ */ new Map();
    spiritCharge.set(world, map);
  }
  map.set(index, value);
}
function rateOk(store, world, index, ms, now) {
  let map = store.get(world);
  if (!map) {
    map = /* @__PURE__ */ new Map();
    store.set(world, map);
  }
  const last = map.get(index) ?? 0;
  if (now - last < ms) return false;
  map.set(index, now);
  return true;
}
function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return void 0;
  return world.tiles[y * world.width + x];
}
function isSteamConductor(tile, db) {
  if (!tile || !tile.fg) return false;
  if (CONDUCTOR_IDS.has(tile.fg)) return true;
  return db?.get(tile.fg)?.actionType === CONDUCTOR_ACTION;
}
function isSteamSink(tile) {
  return !!tile && SINK_IDS.has(tile.fg);
}
function isBelowPowered(tile) {
  return !!tile && BELOW_POWERED.has(tile.fg);
}
function sendToWorld(world, packet) {
  for (const p of world.peers) p.peer.sendPacket(0, packet, true);
}
function sendTile(world, x, y) {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  sendToWorld(world, makeTileUpdatePacket(x, y, tile, Date.now()));
}
var NEIGHBOURS = [[0, 1], [1, 0], [-1, 0], [0, -1]];
function traceSteam(world, startX, startY, db) {
  const steps = [];
  const sinks = [];
  const start = tileAt(world, startX, startY);
  if (!start) return { steps, sink: null, sinks };
  const scanned = /* @__PURE__ */ new Set([startY * world.width + startX]);
  const queue2 = [{ x: startX, y: startY, tile: start, dist: 0, dirX: 0, dirY: 0 }];
  for (let head = 0; head < queue2.length && steps.length < MAX_STEAM_STEPS; head++) {
    const from = queue2[head];
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = from.x + dx;
      const ny = from.y + dy;
      if (nx < 0 || ny < 0 || nx >= world.width || ny >= world.height) continue;
      const index = ny * world.width + nx;
      if (scanned.has(index)) continue;
      const tile = tileAt(world, nx, ny);
      if (!tile || !tile.fg) continue;
      const sink = isSteamSink(tile);
      if (sink && isBelowPowered(tile) && dy !== -1) continue;
      if (!sink && !isSteamConductor(tile, db)) continue;
      scanned.add(index);
      const step = { x: nx, y: ny, tile, dist: from.dist + 1, dirX: dx, dirY: dy };
      steps.push(step);
      if (sink) {
        sinks.push(step);
        continue;
      }
      queue2.push(step);
    }
  }
  sinks.sort((a, b) => a.dist - b.dist);
  return { steps, sink: sinks[0] ?? null, sinks };
}
function steamBurst(world, x, y, scenario = 0, force = false) {
  const index = y * world.width + x;
  if (!force && !rateOk(burstCooldown, world, index, BURST_TILE_COOLDOWN_MS, Date.now())) return;
  sendToWorld(world, buildTankPacket({ type: PACKET_STEAM_PUNCH, netId: 0, count2: scenario, punchX: x, punchY: y }));
}
var TILE_FLAG_STEAM_OPEN = 4194304;
function applyDoorToggle(ctx, session, world, target, x, y) {
  if ((target.flags & TILE_FLAG_STEAM_OPEN) !== 0) target.flags &= ~TILE_FLAG_STEAM_OPEN;
  else target.flags |= TILE_FLAG_STEAM_OPEN;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, x, y);
  broadcastPositionedSfx(world, session.netId, "audio/hiss3.wav", 100);
  steamBurst(world, x, y, 0);
  const resend = () => {
    const live = tileAt(world, x, y);
    if (!live || live.fg !== STEAM_DOOR) return;
    sendTile(world, x, y);
  };
  for (const delay of [250, 800]) {
    const timer = setTimeout(resend, delay);
    if (typeof timer.unref === "function") timer.unref();
  }
}
function toggleSteamDoor(ctx, session, world, target, x, y) {
  const index = y * world.width + x;
  const now = Date.now();
  if (!rateOk(doorCooldown, world, index, DOOR_COOLDOWN_MS, now)) return;
  applyDoorToggle(ctx, session, world, target, x, y);
  console.log(`[steam] door ${world.name} ${x},${y} ${(target.flags & TILE_FLAG_STEAM_OPEN) !== 0 ? "open" : "closed"}`);
}
function pickSpiritPrize(charge, exploChance) {
  const value = charge * 5;
  if (value <= 115) return 3734;
  if (value <= 130) return 3732;
  if (value <= 140) return 3748;
  if (value <= 150) return 12464;
  if (value <= 170) return [3712, 3706, 3708, 3718, 11136][Math.floor(Math.random() * 5)];
  if (value <= 190) return 3728;
  if (value <= 205) return 10056;
  if (value <= 220) return 3730;
  if (value === 225) return 3788;
  if (value <= 240) return 3750;
  if (value === 245) return 3738;
  if (value <= 255) return 6060;
  if (value <= 265 || exploChance * 5 >= 265) {
    if (exploChance * 5 >= 265) return SPIRIT_EXPLOSION_TABLE[Math.floor(Math.random() * SPIRIT_EXPLOSION_TABLE.length)];
    return 3738;
  }
  const drops = [6840];
  if (value >= 270) drops.push(3736);
  if (value >= 295) drops.push(7784);
  if (value >= 369) drops.push(9598);
  if (value >= 500) drops.push(9596);
  if (value >= 850) drops.push(12288);
  return drops[Math.floor(Math.random() * drops.length)];
}
function feedSpiritUnit(ctx, session, world, target, x, y) {
  const index = y * world.width + x;
  if (!rateOk(unitCooldown, world, index, UNIT_COOLDOWN_MS, Date.now())) return;
  let scenario = 20;
  const drop = world.objects.find(
    (obj) => obj.itemId === GHOST_IN_A_JAR && Math.floor(obj.x / 32) === x && Math.floor(obj.y / 32) === y
  );
  if (drop) {
    const exploChance = drop.count;
    world.objects = world.objects.filter((obj) => obj.uid !== drop.uid);
    sendToWorld(world, buildTankPacket({
      type: PACKET_ITEM_CHANGE_OBJECT,
      netId: -2,
      targetNetId: -1,
      value: drop.uid
    }));
    ctx.dirty = true;
    const charge = chargeOf(world, index) + exploChance;
    setCharge(world, index, charge);
    if (charge * 5 >= 105) {
      const explosionChance = (charge * 5 - 100) * 0.5;
      if (explosionChance > Math.random() * 100) {
        target.fg = DESTROYED_SPIRIT_UNIT;
        const prize = pickSpiritPrize(charge, exploChance);
        const prizeName = stripGtColors(ctx.itemsDb.get(prize)?.name || "prize");
        spawnOrMergeWorldDrop(world, prize, 1, x * 32 + Math.floor(Math.random() * 17), y * 32 + Math.floor(Math.random() * 17));
        const line = "`#[A `9Spirit Storage Unit`` exploded, bringing forth an `9" + prizeName + "`` from The Other Side!]``";
        OnConsoleMessage(session, line);
        for (const p of world.peers) {
          if (p === session) continue;
          OnConsoleMessage(p, line);
        }
        broadcastPositionedSfx(world, -1, "audio/bigboom.wav", 0);
        sendToWorld(world, makeParticleEffectPacket(97, x * 32 + 16, y * 32 + 16, SPIRIT_STORAGE_UNIT, 0));
        sendToWorld(world, makeParticleEffectPacket(108, x * 32 + 16, y * 32 + 16, 0, 0));
        scenario = 22;
      }
      setCharge(world, index, 0);
      notifyRenderWorldDirty(world.name);
      sendTile(world, x, y);
    }
  }
  steamBurst(world, x, y, scenario, scenario !== 0);
}
function toggleSpikes(ctx, world, x, y, trace) {
  const cells = spikeCellsForWave(world, x, y, trace);
  const raised = !cells.every(([cx, cy]) => isSpikeRaised(world, cx, cy));
  for (const [cx, cy] of cells) {
    const live = tileAt(world, cx, cy);
    if (!live || live.fg !== STEAM_SPIKES) continue;
    setSpikeRaised(world, cx, cy, raised);
    ctx.dirty = true;
    notifyRenderWorldDirty(world.name);
    sendTile(world, cx, cy);
    steamBurst(world, cx, cy, 0);
    if (!raised) continue;
    for (const p of world.peers) {
      const px = Math.floor((p.x + 10) / 32);
      const rows = [Math.floor((p.y + 15) / 32), Math.floor((p.y + 33) / 32)];
      if (px === cx && rows.includes(cy)) applyHazardHit(ctx, p, "spike");
    }
  }
  broadcastPositionedSfx(world, -1, raised ? "audio/hiss3.wav" : "audio/hiss4.wav", 0);
}
function spikeCellsForWave(world, x, y, trace) {
  const cells = [];
  const seen = /* @__PURE__ */ new Set();
  const add = (cx, cy) => {
    const key = cy * world.width + cx;
    if (seen.has(key)) return;
    seen.add(key);
    cells.push([cx, cy]);
  };
  add(x, y);
  for (const step of trace.sinks) {
    if (step.tile.fg === STEAM_SPIKES) add(step.x, step.y);
  }
  const frontier = new Set(trace.steps.map((step) => step.y * world.width + step.x));
  frontier.add(y * world.width + x);
  for (let grew = true; grew; ) {
    grew = false;
    for (const key of Array.from(frontier)) {
      const cx = key % world.width;
      const cy = Math.floor(key / world.width);
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= world.width || ny >= world.height) continue;
        const neighbour = tileAt(world, nx, ny);
        if (!neighbour || neighbour.fg !== STEAM_SPIKES) continue;
        const neighbourKey = ny * world.width + nx;
        if (frontier.has(neighbourKey)) continue;
        frontier.add(neighbourKey);
        add(nx, ny);
        grew = true;
      }
    }
  }
  return cells;
}
function ventSteam(world, x, y) {
  const index = y * world.width + x;
  if (!rateOk(ventCooldown, world, index, VENT_COOLDOWN_MS, Date.now())) return;
  const until = Date.now() + 3e3;
  for (const [nx, ny] of [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
    if (!tileAt(world, nx, ny)) continue;
    markVentHot(world, nx, ny, until);
  }
  sendTile(world, x, y);
  broadcastPositionedSfx(world, -1, "audio/hiss3.wav", 0);
  steamBurst(world, x, y, 0);
}
function chargeLamp(ctx, world, x, y) {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  tile.flags |= TILE_FLAG_OPEN;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, x, y);
  broadcastPositionedSfx(world, -1, "audio/switch.wav", 0);
  steamBurst(world, x, y, 0);
  let timers = lampTimers.get(world);
  if (!timers) {
    timers = /* @__PURE__ */ new Map();
    lampTimers.set(world, timers);
  }
  const index = y * world.width + x;
  const previous = timers.get(index);
  if (previous) clearTimeout(previous);
  const timer = setTimeout(() => {
    const live = tileAt(world, x, y);
    timers?.delete(index);
    if (!live || live.fg !== STEAM_LAMP) return;
    live.flags &= ~TILE_FLAG_OPEN;
    ctx.dirty = true;
    notifyRenderWorldDirty(world.name);
    sendTile(world, x, y);
  }, LAMP_BURN_MS);
  if (typeof timer.unref === "function") timer.unref();
  timers.set(index, timer);
}
function chargeLauncher(ctx, world, x, y) {
  const tile = tileAt(world, x, y);
  if (!tile) return;
  let map = launcherCharge.get(world);
  if (!map) {
    map = /* @__PURE__ */ new Map();
    launcherCharge.set(world, map);
  }
  map.set(y * world.width + x, Date.now() + LAUNCHER_CHARGE_MS);
  tile.flags |= TILE_FLAG_OPEN;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, x, y);
  broadcastPositionedSfx(world, -1, "audio/hiss3.wav", 0);
  steamBurst(world, x, y, 0);
}
function launcherIsCharged(world, x, y, now = Date.now()) {
  const until = launcherCharge.get(world)?.get(y * world.width + x) ?? 0;
  return until > now;
}
function bounceFromLauncher(world, session, x, y) {
  session.y = Math.max(0, y * 32 - 3 * 32);
  session.x = x * 32;
  broadcastSetPos(world, session.netId, session.x, session.y);
  broadcastPositionedSfx(world, session.netId, "audio/jump.wav", 0);
  steamBurst(world, x, y, 0);
}
var STEAM_ORGAN_INSTRUMENTS = [
  { id: "silent", label: "Silent", maxNote: 0 },
  { id: "piano", label: "Piano", maxNote: 25 },
  { id: "bass", label: "Bass", maxNote: 25 },
  { id: "drum", label: "Drum", maxNote: 6 },
  { id: "sax", label: "Sax", maxNote: 25 },
  { id: "flute", label: "Flute", maxNote: 25 },
  { id: "lyre", label: "Lyre", maxNote: 25 },
  { id: "violin", label: "Violin", maxNote: 25 },
  { id: "electric_guitar", label: "Electric Guitar", maxNote: 25 },
  { id: "spanish_guitar", label: "Spanish Guitar", maxNote: 25 },
  { id: "mexican_trumpet", label: "Mexican Trumpet", maxNote: 25 }
];
var STEAM_ORGAN_NOTE_LABELS = [
  "Low Cb",
  "Low C",
  "Low C# / Db",
  "Low D",
  "Low D# / Eb",
  "Low E",
  "Low F",
  "Low F# / Gb",
  "Low G",
  "Low G# / Ab",
  "Low A",
  "Low A# / Bb",
  "Low B",
  "Mid C",
  "Mid C# / Db",
  "Mid D",
  "Mid D# / Eb",
  "Mid E",
  "Mid F",
  "Mid F# / Gb",
  "Mid G",
  "Mid G# / Ab",
  "Mid A",
  "Mid A# / Bb",
  "Hi C",
  "Hi C# / Db"
];
var DEFAULT_ORGAN_SETTING = { instrument: "piano", note: 13 };
function organSettingOf(tile) {
  const extra = tile.extra;
  if (!extra || extra.kind !== "steamOrgan") return { ...DEFAULT_ORGAN_SETTING };
  const instrument = STEAM_ORGAN_INSTRUMENTS.some((i) => i.id === extra.instrument) ? String(extra.instrument) : DEFAULT_ORGAN_SETTING.instrument;
  const maxNote = STEAM_ORGAN_INSTRUMENTS.find((i) => i.id === instrument)?.maxNote ?? 25;
  const note = Number.isFinite(extra.note) ? Math.max(0, Math.min(maxNote, Math.floor(Number(extra.note)))) : 0;
  return { instrument, note };
}
var noteFileCache = /* @__PURE__ */ new Map();
function assetExists(rootDir, rel) {
  const cached = noteFileCache.get(rel);
  if (cached !== void 0) return cached;
  let exists = false;
  try {
    exists = import_node_fs4.default.existsSync(import_node_path4.default.join(rootDir, "data", "cache", rel));
  } catch {
    exists = false;
  }
  noteFileCache.set(rel, exists);
  return exists;
}
function organSoundFile(ctx, setting) {
  if (setting.instrument === "silent") return null;
  const maxNote = STEAM_ORGAN_INSTRUMENTS.find((i) => i.id === setting.instrument)?.maxNote ?? 25;
  const note = Math.max(0, Math.min(maxNote, Math.floor(setting.note)));
  const direct = `audio/notes/${setting.instrument}_${note}.wav`;
  if (assetExists(ctx.rootDir, direct)) return direct;
  const piano = `audio/notes/piano_${Math.min(25, note)}.wav`;
  if (assetExists(ctx.rootDir, piano)) return piano;
  return "audio/piano_nice.wav";
}
function playOrganNote(ctx, world, tile, x, y) {
  const file = organSoundFile(ctx, organSettingOf(tile));
  if (file) broadcastPositionedSfx(world, -1, file, 0);
  steamBurst(world, x, y, 0);
}
function openSteamOrganDialog(ctx, session, world, tile, tx, ty) {
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
    OnTalkBubble(session, session.netId, "You must be in a world you have access to!", 0, true);
    return;
  }
  const setting = organSettingOf(tile);
  const inst = STEAM_ORGAN_INSTRUMENTS.find((i) => i.id === setting.instrument) ?? STEAM_ORGAN_INSTRUMENTS[1];
  const noteLabel = STEAM_ORGAN_NOTE_LABELS[setting.note] ?? String(setting.note);
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`wSteam Organ\`\`|left|${STEAM_ORGAN}|`,
    "add_textbox|When steam passes through this block it plays a note. Use your wrench to pick the instrument and the note.|left|",
    `add_textbox|Instrument: \`2${inst.label}\`\`    Note: \`2${noteLabel}\`\`|left|`,
    "add_spacer|small|",
    "add_button|organ_instrument|Change instrument|",
    "add_button|organ_note|Change note|",
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`,
    "end_dialog|steam_organ|Cancel|OK|"
  ];
  OnDialogRequest(session, lines.join("\n"));
}
function runSteamWave(ctx, session, world, trace, fireSink) {
  const generation = (waveGeneration.get(world) ?? 0) + 1;
  waveGeneration.set(world, generation);
  const furthest = trace.steps.reduce((max, step) => Math.max(max, step.dist), 0);
  waveBusyUntil.set(world, Date.now() + (furthest + 1) * tileTravelMs + 40);
  const alive = () => (waveGeneration.get(world) ?? 0) === generation;
  const runAt = (delayMs, fn) => {
    if (delayMs <= 0) {
      fn();
      return;
    }
    const timer = setTimeout(fn, delayMs);
    if (typeof timer.unref === "function") timer.unref();
  };
  let bursts = 0;
  for (const step of trace.steps) {
    runAt(step.dist * tileTravelMs, () => {
      if (!alive()) return;
      const live = tileAt(world, step.x, step.y);
      if (!live || live.fg !== step.tile.fg) return;
      if (live.fg === STEAM_ORGAN) playOrganNote(ctx, world, live, step.x, step.y);
      if (bursts >= MAX_BURSTS_PER_WAVE) return;
      bursts++;
      steamBurst(world, step.x, step.y, 0);
    });
  }
  if (!trace.sink) return;
  const sink = trace.sink;
  runAt(sink.dist * tileTravelMs, () => {
    if (!alive()) return;
    const live = tileAt(world, sink.x, sink.y);
    if (!live || live.fg !== sink.tile.fg) return;
    fireSink(live, sink.x, sink.y);
  });
}
function propagateSteam(ctx, session, world, x, y) {
  const trace = traceSteam(world, x, y, ctx.itemsDb);
  broadcastPositionedSfx(world, -1, "audio/lil_hiss.wav", 0);
  steamBurst(world, x, y, 0);
  runSteamWave(ctx, session, world, trace, (tile, sx, sy) => {
    if (tile.fg === STEAM_DOOR) toggleSteamDoor(ctx, session, world, tile, sx, sy);
    else if (tile.fg === SPIRIT_STORAGE_UNIT) feedSpiritUnit(ctx, session, world, tile, sx, sy);
    else if (tile.fg === STEAM_SPIKES) toggleSpikes(ctx, world, sx, sy, trace);
    else if (tile.fg === STEAM_VENT) ventSteam(world, sx, sy);
    else if (tile.fg === STEAM_LAMP) chargeLamp(ctx, world, sx, sy);
    else if (tile.fg === STEAM_LAUNCHER) chargeLauncher(ctx, world, sx, sy);
  });
  return trace;
}
function handleSteamActivate(ctx, session, world, tile, tx, ty) {
  if (tile.fg === STEAM_LAUNCHER) {
    if (!launcherIsCharged(world, tx, ty)) return true;
    bounceFromLauncher(world, session, tx, ty);
    return true;
  }
  if (tile.fg !== STEAM_STOMPER && tile.fg !== STEAM_REVOLVER && tile.fg !== STEAM_PIPE) return false;
  fireSteamTrigger(ctx, session, world, tx, ty);
  return true;
}
function fireSteamTrigger(ctx, session, world, x, y) {
  const now = Date.now();
  if (now - (triggerCooldown.get(session) ?? 0) < TRIGGER_COOLDOWN_MS) return false;
  triggerCooldown.set(session, now);
  console.log(`[steam] trigger ${world.name} ${x},${y} fg=${tileAt(world, x, y)?.fg ?? 0}`);
  propagateSteam(ctx, session, world, x, y);
  return true;
}
function handleSteamEngine(ctx, session, world, tile, tx, ty, usedItemId) {
  if (tile.fg !== STEAM_ENGINE) return false;
  const carryingFuel = usedItemId === NUCLEAR_FUEL || session.account.inventory.some((slot) => slot.itemId === NUCLEAR_FUEL && slot.count > 0);
  if (!carryingFuel) return false;
  if (!ctx.consumeInventoryItem(session, NUCLEAR_FUEL, 1)) return false;
  const heat = addEngineHeat(world, tx, ty, 500);
  if (heat < 500) {
    OnConsoleMessage(session, "`oThe Steam Engine is at " + heat + " degrees.``");
    return true;
  }
  OnConsoleMessage(session, "`2The Steam Engine roars and pumps steam!``");
  broadcastPositionedSfx(world, session.netId, "audio/hiss3.wav", 100);
  propagateSteam(ctx, session, world, tx, ty);
  return true;
}
function handleSteamPunch(ctx, session, world, tile, tx, ty) {
  if (tile.fg !== STEAM_CRANK) return false;
  tile.flags ^= TILE_FLAG_FLIPPED;
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
  sendTile(world, tx, ty);
  broadcastPositionedSfx(world, session.netId, "audio/switch.wav", 0);
  return true;
}

// server/database/recipes.ts
var GTPS3_COMBINER_RECIPES = [
  { ingredients: [[914, 5], [924, 4], [920, 2]], result: [926, 5] },
  { ingredients: [[914, 6], [924, 3], [918, 4]], result: [1114, 1] },
  { ingredients: [[914, 15], [920, 4], [918, 2]], result: [978, 4] },
  { ingredients: [[917, 10], [924, 3], [918, 3]], result: [772, 1] },
  { ingredients: [[917, 2], [920, 4], [918, 3]], result: [904, 1] },
  { ingredients: [[924, 20], [920, 4], [918, 5]], result: [922, 1] },
  { ingredients: [[914, 20], [916, 10], [922, 1]], result: [1162, 1] },
  { ingredients: [[914, 10], [920, 2], [922, 1]], result: [1746, 5] },
  { ingredients: [[914, 20], [918, 15], [922, 10]], result: [1542, 1] },
  { ingredients: [[916, 8], [924, 4], [922, 1]], result: [2588, 1] },
  { ingredients: [[916, 1], [918, 1], [922, 1]], result: [1866, 10] },
  { ingredients: [[924, 3], [920, 3], [922, 3]], result: [908, 1] },
  { ingredients: [[924, 4], [918, 3], [922, 1]], result: [1310, 1] },
  { ingredients: [[920, 200], [918, 200], [922, 200]], result: [910, 1] },
  { ingredients: [[914, 10], [922, 10], [1962, 10]], result: [4582, 1] },
  { ingredients: [[916, 9], [924, 5], [1962, 1]], result: [4552, 1] },
  { ingredients: [[6970, 50], [7006, 50], [6986, 50]], result: [6948, 1] },
  // Heart of Gaia
  { ingredients: [[7156, 20], [6986, 5], [7154, 5]], result: [7150, 1] },
  { ingredients: [[7006, 10], [6970, 5], [6988, 5]], result: [7008, 1] },
  { ingredients: [[6828, 2], [186, 100], [6972, 20]], result: [6934, 1] },
  { ingredients: [[6834, 2], [186, 100], [6960, 2]], result: [6936, 1] },
  { ingredients: [[6250, 2], [186, 100], [6978, 20]], result: [6930, 1] },
  { ingredients: [[6940, 2], [186, 100], [6976, 2]], result: [6944, 1] },
  { ingredients: [[6236, 1], [6962, 1], [6992, 5]], result: [6918, 1] },
  { ingredients: [[6238, 1], [6960, 5], [7012, 1]], result: [6920, 1] },
  { ingredients: [[6988, 100], [7010, 15], [6976, 50]], result: [6946, 1] },
  // Unstable Tesseract
  { ingredients: [[6244, 1], [260, 100], [6962, 2]], result: [6928, 1] },
  { ingredients: [[6256, 1], [260, 100], [6994, 10]], result: [6932, 1] },
  { ingredients: [[6238, 1], [260, 100], [6960, 2]], result: [6926, 1] },
  { ingredients: [[7308, 1], [260, 100], [7012, 10]], result: [7306, 1] },
  { ingredients: [[6926, 1], [6972, 1], [7010, 1]], result: [6922, 1] },
  { ingredients: [[6240, 1], [6972, 1], [6992, 10]], result: [6924, 1] },
  { ingredients: [[7158, 20], [7160, 3], [6978, 3]], result: [7152, 1] },
  { ingredients: [[6994, 100], [6978, 100], [6964, 100]], result: [6950, 1] },
  { ingredients: [[6980, 100], [6998, 100], [7016, 100]], result: [6952, 1] },
  { ingredients: [[6984, 75], [7018, 75], [6968, 75]], result: [6954, 1] }
];
var GTPS3_FISHING_LOOT = {
  2914: [846, 344, 8964, 3e3, 3e3, 3034, 3034, 3038, 3038, 3028, 3012],
  3012: [3e3, 3e3, 3030, 3030, 3038, 3038, 3036, 3036, 846, 444, 8966, 344, 3028, 3022, 3014, 3e3, 3e3],
  3014: [3030, 3030, 3026, 3026, 3038, 3038, 3e3, 3e3, 3032, 3032, 344, 444, 846, 8966, 8964, 3016],
  3016: [846, 3026, 3026, 3038, 3038, 3032, 3032, 3036, 3036, 444, 1522, 8256, 8964, 3184, 1542, 3018],
  3018: [5636, 846, 3036, 3036, 3034, 3034, 3032, 3032, 3024, 846, 3036, 3036, 3034, 3034, 3032, 3032, 3024, 3020],
  3020: [5636, 1542, 3022, 1520, 1522, 3028, 3038, 3038, 3026, 3026, 3030, 3036, 3036, 3030, 7744, 3034],
  5526: [3584, 8254, 5542, 5538, 5620, 5622, 5612, 5526, 5580, 3020, 11734],
  5528: [5636, 3584, 5574, 8968, 5552, 5548, 5618, 5624, 5602, 5528, 5614, 8252, 11052, 5616, 3020]
};
function findCombinerRecipe(drops) {
  if (drops.length !== 3) return null;
  const dropMap = /* @__PURE__ */ new Map();
  for (const d of drops) {
    dropMap.set(d.itemId, (dropMap.get(d.itemId) || 0) + d.count);
  }
  for (const recipe of GTPS3_COMBINER_RECIPES) {
    let matches = true;
    for (const [ingId, reqCount] of recipe.ingredients) {
      const avail = dropMap.get(ingId) || 0;
      if (avail < reqCount) {
        matches = false;
        break;
      }
    }
    if (matches && recipe.ingredients.length === drops.length) {
      return recipe;
    }
  }
  return null;
}
var CRYSTAL_RAW = [
  [2, 0, 0, 3, 0, 2254, 1],
  [1, 1, 0, 3, 0, 2262, 1],
  [2, 3, 0, 0, 0, 2942, 1],
  [0, 0, 2, 3, 0, 2258, 1],
  [0, 1, 1, 3, 0, 2264, 1],
  [0, 3, 2, 0, 0, 2944, 1],
  [0, 2, 0, 3, 0, 2256, 1],
  [1, 0, 1, 3, 0, 2260, 1],
  [3, 0, 2, 0, 0, 2940, 1],
  [0, 0, 0, 0, 5, 2212, 1],
  [2, 0, 2, 1, 0, 2972, 1],
  [2, 1, 2, 0, 0, 2268, 1],
  [0, 2, 0, 1, 2, 2266, 1],
  [2, 0, 0, 0, 3, 2754, 1],
  [1, 0, 0, 3, 1, 2756, 1],
  [0, 3, 0, 2, 0, 2706, 1],
  [1, 1, 1, 0, 2, 3180, 1],
  [0, 0, 0, 2, 3, 4124, 1],
  [3, 0, 0, 2, 0, 5268, 1],
  [3, 1, 0, 1, 0, 5266, 1],
  [0, 0, 0, 1, 4, 6848, 1],
  [0, 0, 3, 2, 0, 6820, 1],
  [0, 2, 3, 0, 0, 2272, 3],
  [2, 0, 3, 0, 0, 2276, 5],
  [0, 2, 1, 2, 0, 2252, 1],
  [3, 0, 1, 1, 0, 2274, 1],
  [1, 2, 2, 0, 0, 2270, 10],
  [2, 1, 1, 1, 0, 2590, 5],
  [2, 1, 1, 1, 0, 2812, 1],
  [2, 2, 0, 1, 0, 3424, 1],
  [2, 2, 1, 0, 0, 3770, 3],
  [3, 2, 0, 0, 0, 3526, 20],
  [2, 2, 0, 0, 1, 3582, 1],
  [2, 0, 2, 0, 1, 4762, 1],
  [2, 1, 0, 2, 0, 5204, 1],
  [1, 0, 2, 2, 0, 5106, 1],
  [1, 1, 1, 2, 0, 5104, 1],
  [1, 2, 1, 1, 0, 5272, 10],
  [1, 3, 1, 0, 1, 5274, 1],
  [1, 1, 1, 3, 0, 5270, 1],
  [1, 3, 1, 0, 0, 5280, 10],
  [3, 0, 0, 1, 1, 392, 1],
  [4, 0, 4, 5, 5, 12304, 1]
];
var GTPS3_CRYSTAL_RECIPES = CRYSTAL_RAW.map(([r, g, b, w, bk, resId, resCnt]) => ({
  requirements: { 2242: r, 2244: g, 2246: b, 2248: w, 2250: bk },
  result: [resId, resCnt]
}));
var GTPS3_GRINDER_RECIPES = {
  326: { count: 30, prize: 4586 },
  4422: { count: 20, prize: 4610 },
  2564: { count: 20, prize: 4610 },
  2566: { count: 20, prize: 4610 },
  5372: { count: 20, prize: 4610 },
  6956: { count: 1, prize: 6958 },
  6972: { count: 5, prize: 6974 },
  7002: { count: 12, prize: 7004 },
  7050: { count: 20, prize: 7054 },
  4668: { count: 50, prize: 4670 },
  7012: { count: 1, prize: 7014 },
  440: { count: 100, prize: 6314 },
  880: { count: 50, prize: 4562 },
  5348: { count: 100, prize: 5416 },
  5350: { count: 100, prize: 5416 },
  5352: { count: 100, prize: 5416 },
  5354: { count: 100, prize: 5416 },
  4578: { count: 1, prize: 4580 },
  7460: { count: 25, prize: 7462 },
  192: { count: 50, prize: 4564 },
  1004: { count: 50, prize: 4564 },
  4982: { count: 100, prize: 4984 },
  4584: { count: 100, prize: 4570 },
  712: { count: 1, prize: 4570 },
  960: { count: 1, prize: 4570 },
  2734: { count: 50, prize: 4764 },
  6988: { count: 10, prize: 6990 },
  4566: { count: 100, prize: 4568 },
  6998: { count: 2, prize: 7e3 },
  3404: { count: 20, prize: 4572 },
  3836: { count: 20, prize: 4572 },
  3406: { count: 10, prize: 4572 },
  954: { count: 100, prize: 4572 },
  10268: { count: 3, prize: 10272 }
};

// server/database/portrait.ts
var PORTRAIT_IDS2 = /* @__PURE__ */ new Set([3818, 11196, 15950]);
var CLOTHING_SLOT_HAIR = 7;
function clothingSlotOf(itemsDb, itemId) {
  if (!itemId) return -1;
  const def = itemsDb.get(itemId);
  if (!def || !def.isClothing) return -1;
  return def.actionType === 107 ? 9 : def.clothingType;
}
function isHairSlotItem(itemsDb, itemId) {
  return clothingSlotOf(itemsDb, itemId) === CLOTHING_SLOT_HAIR;
}
function normalizePortraitSlots(itemsDb, extra) {
  const headIsHair = isHairSlotItem(itemsDb, extra.mask);
  const hairIsHair = isHairSlotItem(itemsDb, extra.hair);
  if (headIsHair && !hairIsHair) {
    const hat = extra.hair;
    extra.hair = extra.mask;
    extra.mask = hat;
    return true;
  }
  if (!hairIsHair && extra.hair !== 0 && extra.mask === 0) {
    extra.mask = extra.hair;
    extra.hair = 0;
    return true;
  }
  return false;
}

// server/action/dialog_return/world_blocks.ts
var DISPLAY_SHELF_IDS2 = /* @__PURE__ */ new Set([3794, 10190, 10552]);
var DONATION_BOX_IDS = /* @__PURE__ */ new Set([1390, 1452, 10784]);
var MAILBOX_IDS = /* @__PURE__ */ new Set([656, 1006]);
var BULLETIN_BOARD_IDS = /* @__PURE__ */ new Set([658, 3524]);
var STORAGE_BOX_IDS = /* @__PURE__ */ new Set([4516, 6286, 6288, 6290, 8878]);
var CAMERA_IDS = /* @__PURE__ */ new Set([1436, 8246, 10258]);
var BOOMBOX_IDS = /* @__PURE__ */ new Set([62, 2282]);
var MANNEQUIN_IDS2 = /* @__PURE__ */ new Set([1420]);
var AUTO_ACTION_IDS = /* @__PURE__ */ new Set([6950, 6952]);
var GRINDER_IDS = /* @__PURE__ */ new Set([4582, 12196]);
var CRYSTAL_IDS = /* @__PURE__ */ new Set([2242, 2244, 2246, 2248, 2250]);
var PAINTING_EASEL_IDS2 = /* @__PURE__ */ new Set([3528]);
function getStorageBoxCapacity(itemId) {
  if (itemId === 6288) return 40;
  if (itemId === 6290) return 90;
  return 20;
}
function broadcastTileUpdate(world, tx, ty, tile) {
  const pkt = makeTileUpdatePacket(tx, ty, tile, Date.now());
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
  notifyRenderWorldDirty(world.name);
}
function sendFlyEffect(target, world, tx, ty, itemId, broadcast = false) {
  const pkt = buildTankPacket({
    type: PACKET_ITEM_EFFECT,
    netId: target.netId,
    x: tx * 32 + 16,
    y: ty * 32 + 16,
    punchX: itemId,
    punchY: target.netId,
    value: 500
  });
  if (broadcast) {
    for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
  } else {
    target.peer.sendPacket(0, pkt, true);
  }
}
function broadcastTileUseEffect(world, session, tx, ty, itemId) {
  const pkt = buildTankPacket({
    type: PACKET_ITEM_EFFECT,
    count2: 4,
    netId: 0,
    targetNetId: session.netId,
    value: 0,
    punchX: itemId,
    punchY: 1,
    x: tx * 32 + 16,
    y: ty * 32 + 16
  });
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
}
function hasOwnerAccess(session, world, tile) {
  const uid = session.account.userId;
  if (hasPermission(session.account, "debug") || world.ownerUserId === uid) return true;
  if ((tile.flags & TILE_FLAG_LOCKED) !== 0 && tile.parentIndex > 0) {
    const lt = world.tiles[tile.parentIndex];
    return lt?.extra?.kind === "lock" && lt.extra.ownerUserId === uid;
  }
  return world.ownerUserId === 0;
}
function canAdminAccess(session, world, tile) {
  const uid = session.account.userId;
  if (hasOwnerAccess(session, world, tile)) return true;
  const wl = getWorldLockTile(world);
  if (wl?.extra?.kind === "lock" && wl.extra.adminIds.includes(uid)) return true;
  if ((tile.flags & TILE_FLAG_LOCKED) !== 0 && tile.parentIndex > 0) {
    const lt = world.tiles[tile.parentIndex];
    if (lt?.extra?.kind === "lock" && lt.extra.adminIds.includes(uid)) return true;
  }
  return false;
}
function cleanName2(def) {
  return def ? stripGtColors(def.name) : "Item";
}
function useItemOnDisplayBlock(ctx, session, world, tile, tx, ty, itemId) {
  if (tile.fg !== 2946) return false;
  if (world.ownerUserId === 0 && (tile.flags & TILE_FLAG_LOCKED) === 0) {
    OnTalkBubble(session, session.netId, "This area must be locked to put your item on display!", 0, true);
    return true;
  }
  if (!hasOwnerAccess(session, world, tile)) {
    OnTalkBubble(session, session.netId, "Only the block's owner can place items in it.", 0, true);
    return true;
  }
  if (tile.extra?.kind !== "display") tile.extra = { kind: "display", itemId: 0 };
  if (tile.extra.itemId !== 0) {
    OnTalkBubble(session, session.netId, "Remove what's in there first!", 0, true);
    return true;
  }
  const def = ctx.itemsDb.get(itemId);
  if (!ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
  tile.extra = { kind: "display", itemId };
  ctx.dirty = true;
  broadcastPositionedSfx(world, session.netId, "audio/blorb.wav");
  sendFlyEffect(session, world, tx, ty, itemId, true);
  broadcastTileUseEffect(world, session, tx, ty, itemId);
  broadcastTileUpdate(world, tx, ty, tile);
  return true;
}
function openPaintingEaselDialog(ctx, session, world, tile, tx, ty) {
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
    OnPlayPositioned(session, "audio/punch_locked.wav");
    return;
  }
  const ex = tile.extra?.kind === "paintingEasel" ? tile.extra : { kind: "paintingEasel", itemId: 0, label: "" };
  session.lastWrenchX = tx;
  session.lastWrenchY = ty;
  const itemName = cleanName2(ctx.itemsDb.get(tile.fg));
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`w${itemName}\`\`|left|${tile.fg}|`,
    "add_spacer|small|",
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`
  ];
  if (ex.itemId !== 0) {
    const paintedName = cleanName2(ctx.itemsDb.get(ex.itemId));
    lines.push(`add_textbox|This is a lovely still-life of ${paintedName}.|left|`);
    lines.push("add_button|erase|Erase Painting|noflags|0|0|");
  } else {
    lines.push("add_textbox|The canvas is blank.|left|");
    lines.push("add_item_picker|paint|`wPaint Something``|Select an item to paint|");
  }
  lines.push(`add_text_input|artname|Signed:|${ex.label || ""}|60|`);
  lines.push("end_dialog|artcanvas|Cancel|Update|");
  OnDialogRequest(session, lines.join("\n"));
}
var PORTRAIT_EXPRESSIONS = [
  ["chk1", "Unconcerned", 1],
  ["chk2", "Happy", 2],
  ["chk3", "Sad", 3],
  ["chk4", "Tongue Out", 4],
  ["chk5", "Surprised", 5],
  ["chk6", "Angry", 6],
  ["chk7", "Talking", 7],
  ["chk9", "Ecstatic", 9],
  ["chk11", "Wry", 11],
  ["chk12", "Sleeping", 12],
  ["chk14", "Winking", 14],
  ["chk16", "Trolling", 16],
  ["chk18", "Vampire", 18],
  ["chk22", "Underwater", 22],
  ["chk27", "What", 27],
  ["chk28", "Blushed", 28]
];
function isPortraitBlank(ex) {
  return (ex.skinColor ?? 0) === 0 && ex.face === 0 && ex.hair === 0 && ex.mask === 0;
}
function openPortraitDialog(ctx, session, world, tile, tx, ty) {
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
    OnPlayPositioned(session, "audio/punch_locked.wav");
    return;
  }
  const ex = tile.extra?.kind === "portrait" ? tile.extra : { kind: "portrait", label: "", expression: 1, skinColor: 0, hairColor: 0, hair: 0, shirt: 0, pants: 0, feet: 0, face: 0, hand: 0, back: 0, mask: 0, neck: 0 };
  session.lastWrenchX = tx;
  session.lastWrenchY = ty;
  const itemName = cleanName2(ctx.itemsDb.get(tile.fg));
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`wEdit ${itemName}\`\`|left|${tile.fg}|`,
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`
  ];
  if (isPortraitBlank(ex)) {
    lines.push("add_textbox|The canvas is blank.|left|");
    lines.push("add_player_picker|playerNetID|`wPaint Someone``|");
  } else {
    lines.push("add_textbox|This is a lovely portrait of a Growtopian.|left|");
    lines.push("add_button|erase|Erase Painting|noflags|0|0|");
    lines.push(`add_text_input|artname|Title:|${ex.label || ""}|60|`);
    lines.push("add_smalltext|If you'd like to touch up the painting slightly, you could change the expression:|left|");
    const expr = ex.expression ?? 1;
    for (const [key, label, val] of PORTRAIT_EXPRESSIONS) {
      lines.push(`add_checkbox|${key}|${label}|${expr === val ? 1 : 0}|`);
    }
  }
  lines.push("end_dialog|portrait|Cancel|Update|");
  OnDialogRequest(session, lines.join("\n"));
}
function openDisplayBlockDialog(ctx, session, world, tile, tx, ty) {
  if (tile.extra?.kind !== "display") tile.extra = { kind: "display", itemId: 0 };
  const displayedId = tile.extra.itemId;
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`w${fgName}\`\``, tile.fg).addSpacer("small").embedData("tilex", tx).embedData("tiley", ty).addTextbox(
    displayedId ? `A ${cleanName2(ctx.itemsDb.get(displayedId))} is on display here.` : "The Display Block is empty. Use an item on it to display the item!"
  );
  const canTake = displayedId !== 0 && hasOwnerAccess(session, world, tile);
  OnDialogRequest(
    session,
    dlg.endDialog("displayblock", canTake ? "Leave it" : "Okay", canTake ? "Pick it up" : "")
  );
}
function openDisplayShelfDialog(ctx, session, world, tile, tx, ty) {
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
    OnTalkBubble(session, session.netId, "`4Only builders with access can manage this Display Shelf.``", 0, true);
    return;
  }
  if (tile.extra?.kind !== "displayShelf") {
    tile.extra = { kind: "displayShelf", s1: 0, s2: 0, s3: 0, s4: 0 };
  }
  const ex = tile.extra;
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const slotLine = (pickerKey, label, itemId) => itemId ? `add_item_picker|${pickerKey}|${label}: \`2${cleanName2(ctx.itemsDb.get(itemId))}\`\`|Select any item to display|` : `add_item_picker|${pickerKey}|\`4Display an item\`\`|Select any item to display|`;
  const canTake = ex.s1 !== 0 || ex.s2 !== 0 || ex.s3 !== 0 || ex.s4 !== 0;
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`w${fgName}\`\`|left|${tile.fg}|`,
    "add_spacer|small|",
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`,
    slotLine("replace2", "Item 1", ex.s2),
    slotLine("replace1", "Item 2", ex.s1),
    slotLine("replace3", "Item 3", ex.s3),
    slotLine("replace4", "Item 4", ex.s4)
  ];
  if (canTake) lines.push("add_button|remove|Take All Items|noflags|0|0|");
  lines.push("end_dialog|dispshelf|Okay||");
  OnDialogRequest(session, lines.join("\n"));
}
function useItemOnDonationBox(ctx, session, tile, tx, ty, itemId) {
  if (!DONATION_BOX_IDS.has(tile.fg)) return false;
  if (tile.extra?.kind !== "donation") tile.extra = { kind: "donation", donates: [] };
  const invSlot = session.account.inventory.find((s) => s.itemId === itemId && s.count > 0);
  if (!invSlot) return true;
  const def = ctx.itemsDb.get(itemId);
  if (isUntradeable(def)) {
    OnTalkBubble(session, session.netId, "`7[```4You can't place that in the box, you need it!`7]``", 0, false);
    return true;
  }
  if ((def?.rarity ?? 0) <= 1) {
    OnTalkBubble(session, session.netId, "`7[```4This box only accepts items rarity 2+ or greater`7]``", 0, false);
    return true;
  }
  if (tile.extra.donates.length >= 20) {
    OnTalkBubble(session, session.netId, "You aren't able to fit another gift inside, it's jammed full.", 0, false);
    return true;
  }
  session.lastWrenchX = tx;
  session.lastWrenchY = ty;
  session.lastWrenchB = tile.fg;
  session.lastChoosenItem = itemId;
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `${cleanName2(def)}\`\``, itemId).addTextbox("How many to put in the box as a gift? (Note: You will `4LOSE`` the items you give!)").addTextInput("count", "Count:", String(invSlot.count), 5).addTextInput("sign_text", "Optional Note:", "", 128).addSpacer("small").addButton("give", "`4Give the item(s)``").addSpacer("small").addButton("cancel", "`wCancel``").endDialog("give_item", "", "");
  OnDialogRequest(session, dlg);
  return true;
}
function openDonationBoxDialog(ctx, session, world, tile, tx, ty) {
  if (tile.extra?.kind !== "donation") tile.extra = { kind: "donation", donates: [] };
  session.lastWrenchX = tx;
  session.lastWrenchY = ty;
  session.lastWrenchB = tile.fg;
  const donates = tile.extra.donates;
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const isOwner = canModifyWorldTile(session, world, tile, tx, ty, "wrench");
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`w${fgName}\`\`|left|${tile.fg}|`,
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`
  ];
  if (isOwner) {
    if (donates.length === 0) {
      lines.push("add_textbox|The box is currently empty.|left|");
    } else {
      lines.push(`add_textbox|You have \`w${donates.length}\`\` gift waiting:|left|`);
      donates.forEach((d, idx) => {
        const dName = cleanName2(ctx.itemsDb.get(d.itemId));
        const note = d.text ? `\`#- "${d.text}"\`\`` : "";
        lines.push(`add_checkbox|gift_${idx}|${dName} (\`w${d.count}\`\`) from \`w${d.name}\`\`${note}|0`);
      });
      lines.push("add_spacer|small|");
      lines.push("add_button|clear_selected|`4Retrieve Selected Gifts``|noflags|0|0|");
      lines.push("add_button|takeall|`4Retrieve All Gifts``|noflags|0|0|");
    }
  } else {
    lines.push(
      donates.length > 0 ? `add_textbox|You see \`w${donates.length}\`\` gift in the box!|left|` : "add_textbox|The box is currently empty.|left|"
    );
    lines.push("add_textbox|Want to leave a gift for the owner?|left|");
  }
  if (donates.length >= 20) {
    lines.push("add_textbox|This box already has `w20`` gifts in it, can't add more until you clear them.|left|");
  } else {
    lines.push("add_spacer|small|");
    lines.push("add_item_picker|itemid|`wGive Gift`` (Min rarity: `52``)|Choose an item to give|");
  }
  lines.push("end_dialog|donation_box_edit|Cancel||");
  OnDialogRequest(session, lines.join("\n"));
}
function openBulletinOrMailboxDialog(ctx, session, world, tile, tx, ty) {
  session.lastWrenchX = tx;
  session.lastWrenchY = ty;
  session.lastWrenchB = tile.fg;
  const isMailbox = MAILBOX_IDS.has(tile.fg);
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const isOwner = canModifyWorldTile(session, world, tile, tx, ty, "wrench");
  const settings = (world.bulletinSettings || []).find((s) => s.x === tx && s.y === ty);
  const publicCanAdd = settings ? settings.publicCanAdd : true;
  const hideNames = settings ? settings.hideNames : false;
  const entries = (world.bulletin || []).filter((b) => b.x === tx && b.y === ty);
  const ownCount = entries.filter((e) => e.name === session.account.name).length;
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`w${fgName}\`\`|left|${tile.fg}|`,
    "add_spacer|small|",
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`
  ];
  const entryLines = [];
  entries.forEach((e, idx) => {
    if (!isMailbox) {
      if (hideNames) {
        entryLines.push(`add_label|small|\`2${e.text}\`\`|left|`);
      } else if (isOwner) {
        entryLines.push(`add_label_with_icon_button|small|${e.name}: \`2${e.text}\`\`|left|660|edit${idx + 1}|`);
      } else {
        entryLines.push(`add_label_with_icon|small|${e.name}: \`2${e.text}\`\`|left|660|`);
      }
    } else {
      entryLines.push(`add_label_with_icon|small|\`#"${e.text}" - \`w${e.name}\`\`|left|660|`);
      entryLines.push("add_spacer|small|");
    }
  });
  if (!isMailbox) {
    lines.push(entries.length === 0 ? `add_textbox|The ${fgName} is empty.|left|` : entryLines.join("\n"));
    if (isOwner) {
      lines.push("add_textbox|Add to conversation?|left|");
      lines.push("add_text_input|sign_text|||128|");
      lines.push("add_spacer|small|");
      lines.push("add_button|send|`2Add``|noflags|0|0|");
      lines.push("add_spacer|small|");
      lines.push("add_label_with_icon|big|`wOwner Options|left|242|");
      lines.push("add_spacer|small|");
      lines.push("add_textbox|To remove an individual comment, press the icon to the left of it.|left|");
      lines.push("add_spacer|small|");
      if (entries.length > 0) lines.push("add_button|clear|`4Clear Board``|noflags|0|0|");
      lines.push(`add_checkbox|checkbox_locked|Public can add|${publicCanAdd ? 1 : 0}`);
      lines.push(`add_checkbox|checkbox_hide|Hide names|${hideNames ? 1 : 0}`);
      lines.push("end_dialog|bulletin_edit|Cancel|OK|");
    } else {
      if (publicCanAdd) {
        if (ownCount >= 3) {
          lines.push("add_textbox|You already have `03`` posts up, take a break!|left|");
        } else {
          lines.push("add_textbox|Add to conversation?|left|");
          lines.push("add_text_input|sign_text|||128|");
          lines.push("add_spacer|small|");
          lines.push("add_button|send|`2Add``|noflags|0|0|");
        }
      }
      lines.push("end_dialog|bulletin_edit|Cancel||");
    }
  } else {
    if (isOwner) {
      if (entries.length === 0) {
        lines.push("add_textbox|Your mailbox is currently empty.|left|");
      } else {
        lines.push(`add_textbox|You have \`w${entries.length}\`\` letters:|left|`);
        lines.push("add_spacer|small|");
        lines.push(entryLines.join("\n"));
        lines.push("add_spacer|small|");
        lines.push("add_button|clear|`4Empty Mailbox``|noflags|0|0|");
      }
      if (entries.length >= 20) {
        lines.push("add_textbox|This mailbox already has `w20`` letters in it.  Try again later.|left|");
      } else {
        lines.push("add_textbox|Write a letter to yourself?|left|");
        lines.push("add_text_input|sign_text|||128|");
        lines.push("add_spacer|small|");
        lines.push("add_button|send|`2Send Letter``|noflags|0|0|");
      }
    } else {
      if (entries.length >= 20) {
        lines.push("add_textbox|This mailbox already has `w20`` letters in it.  Try again later.|left|");
      } else if (ownCount >= 3) {
        lines.push("add_textbox|You've already crammed `w3 ``of your letters into the mailbox, better wait.|left|");
      } else {
        lines.push("add_textbox|Want to leave a message for the owner?|left|");
        lines.push("add_text_input|sign_text|||128|");
        lines.push("add_spacer|small|");
        lines.push("add_button|send|`2Send Letter``|noflags|0|0|");
      }
    }
    lines.push("end_dialog|bulletin_edit|Cancel||");
  }
  lines.push("add_quick_exit|");
  OnDialogRequest(session, lines.join("\n"));
}
function renderStorageBoxDialog(ctx, session, world, tile, tx, ty) {
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const boxCap = getStorageBoxCapacity(tile.fg);
  const stored = (world.storageItems || []).filter((s) => s.x === tx && s.y === ty);
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`w${fgName}\`\`|left|${tile.fg}|`,
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`
  ];
  if (stored.length > 0) {
    lines.push("add_spacer|small|");
    lines.push("text_scaling_string|aaaaaaaaaaaaaaa|");
    stored.forEach((entry, idx) => {
      const iName = cleanName2(ctx.itemsDb.get(entry.itemId));
      lines.push(`add_button_with_icon|itm${idx + 1}|${iName}|frame|${entry.itemId}|${entry.count}|`);
    });
    lines.push("add_button_with_icon||END_LIST|noflags|0||");
  }
  lines.push(`add_textbox|\`w${stored.length}/${boxCap}\`\` items stored.|left|`);
  if (stored.length < boxCap) {
    lines.push("add_spacer|small|");
    lines.push("add_item_picker|itemid|`wDeposit Item``|Choose an item to store|");
  }
  if (tile.fg === 8878) {
    const pw = tile.extra?.kind === "storage" ? tile.extra.password || "" : "";
    lines.push(`add_textbox|This Safe Vault is ${pw ? "`2" : "not `4"}password protected\`\`!|left|`);
    lines.push("add_spacer|small|");
    lines.push("add_textbox|Change your password.|left|");
    lines.push("add_button|change_password|`wUpdate Password``|noflags|0|0|");
  }
  lines.push("end_dialog|storageboxxtreme|Exit||");
  lines.push("add_quick_exit|");
  OnDialogRequest(session, lines.join("\n"));
}
function openStorageBoxDialog(ctx, session, world, tile, tx, ty) {
  if (!canAdminAccess(session, world, tile)) {
    OnTalkBubble(session, session.netId, "`4Only world owner or admins can access this storage!``", 0, true);
    return;
  }
  session.lastWrenchX = tx;
  session.lastWrenchY = ty;
  session.lastWrenchB = tile.fg;
  if (tile.extra?.kind !== "storage") tile.extra = { kind: "storage" };
  if (tile.fg === 8878 && tile.extra.password) {
    const lines = [
      "set_default_color|`o",
      "add_label_with_icon|big|`wSafe Vault``|left|8878|",
      `embed_data|tilex|${tx}`,
      `embed_data|tiley|${ty}`,
      "add_textbox|Please enter your password to access the Safe Vault.|left|",
      `add_text_input_password|storage_password||${hasPermission(session.account, "debug") ? tile.extra.password : ""}|12|`,
      "add_button|check_password|`wEnter Password``|noflags|0|0|",
      "add_button|show_recoveryanswer|`wRecover Password``|noflags|0|0|",
      "end_dialog|storageboxpassword|Exit||",
      "add_quick_exit|"
    ];
    OnDialogRequest(session, lines.join("\n"));
    return;
  }
  renderStorageBoxDialog(ctx, session, world, tile, tx, ty);
}
function openCameraDialog(ctx, session, world, tile, tx, ty) {
  if (!canAdminAccess(session, world, tile)) return;
  session.lastWrenchX = tx;
  session.lastWrenchY = ty;
  session.lastWrenchB = tile.fg;
  world.cctvSettings = world.cctvSettings || [];
  let s = world.cctvSettings.find((c) => c.x === tx && c.y === ty);
  if (!s) {
    s = {
      x: tx,
      y: ty,
      showTaking: false,
      showDropping: false,
      showEnter: true,
      showExit: false,
      hideOwner: false,
      hideAdmins: false,
      hideNoAccess: false,
      showVend: false
    };
    world.cctvSettings.push(s);
    ctx.dirty = true;
  }
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const logs = (world.cctvLogs || []).filter((l) => l.x === tx && l.y === ty);
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`w${fgName}\`\`|left|${tile.fg}|`,
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`,
    "add_spacer|small|"
  ];
  if (logs.length === 0) {
    lines.push("add_textbox|The camera log is empty.|left|");
  } else {
    for (const entry of logs) {
      lines.push(`add_label_with_icon|small|${entry.log}\`\`|left|${entry.icon}|`);
    }
    lines.push("add_spacer|small|");
  }
  lines.push(
    `add_checkbox|checkbox_showpick|Show Item Taking|${s.showTaking ? 1 : 0}`,
    `add_checkbox|checkbox_itemdrop|Show Item Dropping|${s.showDropping ? 1 : 0}`,
    `add_checkbox|checkbox_showenter|Show People Entering|${s.showEnter ? 1 : 0}`,
    `add_checkbox|checkbox_showexit|Show People Exiting|${s.showExit ? 1 : 0}`,
    `add_checkbox|checkbox_noshowowner|Don't Show Owner|${s.hideOwner ? 1 : 0}`,
    `add_checkbox|checkbox_noshowadmin|Don't Show Admins|${s.hideAdmins ? 1 : 0}`,
    `add_checkbox|checkbox_noshowother|Don't Show People Without Access|${s.hideNoAccess ? 1 : 0}`,
    `add_checkbox|checkbox_vendlogs|Show Vending Machine Logs|${s.showVend ? 1 : 0}`
  );
  if (logs.length > 0) lines.push("add_button|clear|`4Clear Log``|noflags|0|0|");
  lines.push("end_dialog|camera_edit||OK|");
  lines.push("add_quick_exit|");
  OnDialogRequest(session, lines.join("\n"));
}
function openToggleableDialog(ctx, session, world, tile, tx, ty) {
  const id = tile.fg || tile.bg;
  const def = ctx.itemsDb.get(id);
  if (!def) return;
  const fgName = cleanName2(def);
  const canEdit = canModifyWorldTile(session, world, tile, tx, ty, "wrench");
  const isBoombox = BOOMBOX_IDS.has(id);
  const dlgName = isBoombox ? "boombox_edit" : "switcheroo_edit";
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`wEdit ${fgName}\`\`|left|${id}|`
  ];
  if (!canEdit) {
    lines.push("add_textbox|This object has additional properties to edit if in a locked area.|left|");
  } else {
    const publicLabel = def.actionType === 9 ? "Is open to public" : "Usable by public";
    lines.push(`add_checkbox|checkbox_public|${publicLabel}|${(tile.flags & TILE_FLAG_PUBLIC) !== 0 ? 1 : 0}`);
    if (isBoombox) {
      lines.push(`add_checkbox|checkbox_silence|Silenced|${(tile.flags & TILE_FLAG_HAS_WLS) !== 0 ? 1 : 0}`);
    }
  }
  lines.push(`embed_data|tilex|${tx}`, `embed_data|tiley|${ty}`, `end_dialog|${dlgName}|Cancel|OK|`);
  OnDialogRequest(session, lines.join("\n"));
}
function mannequinSlotField(clothingType) {
  switch (clothingType) {
    case 0:
      return "hair";
    case 1:
      return "shirt";
    case 2:
      return "pants";
    case 3:
      return "feet";
    case 4:
      return "face";
    case 5:
      return "hand";
    case 6:
      return "back";
    case 7:
      return "mask";
    case 8:
      return "neck";
    default:
      return null;
  }
}
function useClothingOnMannequin(ctx, session, world, tile, tx, ty, itemId) {
  if (!MANNEQUIN_IDS2.has(tile.fg)) return false;
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  if (world.ownerUserId === 0 && (tile.flags & TILE_FLAG_LOCKED) === 0) {
    OnTalkBubble(session, session.netId, `\`5[\`2It's not safe to use an unlocked ${fgName}!\`\`]\`\``, 0, false);
    return true;
  }
  if (!canModifyWorldTile(session, world, tile, tx, ty, "place")) {
    return true;
  }
  const def = ctx.itemsDb.get(itemId);
  if (!def || !def.isClothing) {
    OnTalkBubble(session, session.netId, `\`5[\`2That would just be weird.  Try putting clothes on your ${fgName} instead!\`\`]\`\``, 0, false);
    return true;
  }
  const field = mannequinSlotField(def.actionType === 107 ? 9 : def.clothingType);
  if (!field) {
    OnTalkBubble(session, session.netId, `\`5[\`2It's not safe to place ${cleanName2(def)} on ${fgName}!\`\`]\`\``, 0, false);
    return true;
  }
  if (tile.extra?.kind !== "mannequin") {
    tile.extra = { kind: "mannequin", label: "", expression: defaultMannequinExpression(tile.fg), skinColor: defaultMannequinSkin(tile.fg), hair: 0, shirt: 0, pants: 0, feet: 0, face: 0, hand: 0, back: 0, mask: 0, neck: 0 };
  }
  if (tile.extra[field] === itemId) {
    OnTalkBubble(session, session.netId, "`5[`2You giggle as you swap two identical items``]``", 0, false);
    return true;
  }
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`w${cleanName2(def)}\`\``, itemId).addTextbox(`Do you really want to put your ${cleanName2(def)} on the ${fgName}?`).embedData("tilex", tx).embedData("tiley", ty).embedData("put", itemId).endDialog("mannequin_edit", "No", "Yes");
  OnDialogRequest(session, dlg);
  return true;
}
function openMannequinDialog(ctx, session, world, tile, tx, ty) {
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
    OnTalkBubble(session, session.netId, "`4Only builders with access can edit this Mannequin.``", 0, true);
    return;
  }
  if (tile.extra?.kind !== "mannequin") {
    tile.extra = { kind: "mannequin", label: "", expression: defaultMannequinExpression(tile.fg), pose: 0, skinColor: defaultMannequinSkin(tile.fg), hair: 0, shirt: 0, pants: 0, feet: 0, face: 0, hand: 0, back: 0, mask: 0, neck: 0 };
  }
  const mq = tile.extra;
  if (mq.expression === void 0) mq.expression = defaultMannequinExpression(tile.fg);
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const worn = [mq.face, mq.shirt, mq.pants, mq.feet, mq.mask, mq.hand, mq.back, mq.hair, mq.neck].filter((id) => id > 0);
  const lines = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`wEdit ${fgName}\`\`|left|${tile.fg}|`,
    "add_textbox|To dress, select a clothing item then use on the mannequin. To remove clothes, punch it or select which item to remove.<CR><CR>It will go into your backpack if you have room.|"
  ];
  for (const wid of worn) {
    lines.push(`add_checkbox|checkbox_${wid}|${cleanName2(ctx.itemsDb.get(wid))}|0|`);
  }
  if (worn.length > 0) {
    lines.push("add_spacer|small|");
    lines.push("add_button|clear_selected|`4Remove Selected Items``|noflags|0|0|");
    lines.push("add_button|clear|`4Remove All Items``|noflags|0|0|");
  }
  lines.push(
    "add_spacer|small|",
    "add_button|open_action|`wSet Custom Action``|noflags|0|0|",
    "add_textbox|<CR><CR>What would you like to write on its sign?``|left|",
    `add_text_input|sign_text||${mq.label || ""}|128|`,
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`,
    "end_dialog|mannequin_edit|Cancel|OK|"
  );
  OnDialogRequest(session, lines.join("\n"));
}
function openAutoActionBlockDialog(ctx, session, world, tile, tx, ty) {
  if (tile.extra?.kind !== "autoAction") tile.extra = { kind: "autoAction", fuel: 0, targetItemId: 0, enabled: false };
  const ex = tile.extra;
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const isOwner = hasOwnerAccess(session, world, tile);
  const lines = [
    `add_label_with_icon|big|\`w${fgName}\`\`|left|${tile.fg}|`,
    "add_spacer|small|",
    "add_smalltext|The device will consume 2300 Gems/hr while active!|left|",
    `add_smalltext|Current Fuel = \`w${ex.fuel}/8,000\`\`|left|`
  ];
  if (!isOwner) {
    lines.push("end_dialog|autoactionblock|Close||", "add_quick_exit|");
    OnDialogRequest(session, lines.join("\n"));
    return;
  }
  if (ex.fuel < 8e3) {
    lines.push("add_smalltext|Refuel this with gems!|left|");
    lines.push("add_text_input|refillfuel|Add Gems:|0|5|");
    lines.push("add_button|addfuel|`wAdd Gems``|noflags|0|0|");
  }
  lines.push("add_spacer|small|");
  lines.push(
    `add_smalltext|${ex.targetItemId === 0 ? "No block type selected!" : `Target block is: \`2${cleanName2(ctx.itemsDb.get(ex.targetItemId))}\`\``}|left|`
  );
  lines.push("add_item_picker|selecttarget|`wChoose Target Item``|Choose the target item!|");
  lines.push("add_spacer|small|", `embed_data|tilex|${tx}`, `embed_data|tiley|${ty}`, "end_dialog|autoactionblock|Close|OK|", "add_quick_exit|");
  OnDialogRequest(session, lines.join("\n"));
}
function useItemOnGrinder(ctx, session, tile, tx, ty, itemId) {
  if (!GRINDER_IDS.has(tile.fg)) return false;
  const slot = session.account.inventory.find((s) => s.itemId === itemId && s.count > 0);
  if (!slot) return true;
  const recipe = GTPS3_GRINDER_RECIPES[itemId];
  if (!recipe) {
    OnTalkBubble(session, session.netId, "`5[`2That's not grindable``]``", 0, false);
    return true;
  }
  if (slot.count < recipe.count) {
    OnTalkBubble(session, session.netId, `\`5[\`2I need ${recipe.count} of those to grind them!\`\`]\`\``, 0, false);
    return true;
  }
  session.lastWrenchX = tx;
  session.lastWrenchY = ty;
  session.lastWrenchB = tile.fg;
  session.lastChoosenItem = itemId;
  const def = ctx.itemsDb.get(itemId);
  const maxTimes = Math.floor(slot.count / recipe.count);
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`wGrind ${cleanName2(def)}\`\``, itemId).addTextbox(
    `You have ${slot.count} ${cleanName2(def)}. It takes ${recipe.count} per grind. How many times will you grind (max ${maxTimes})?`
  ).addTextbox("`4Beware:`` If you don't have room in your inventory for the resulting items, they will drop on the floor.").addTextInput("count", "", String(maxTimes), 5).endDialog("grinder", "Cancel", "OK");
  OnDialogRequest(session, dlg);
  return true;
}
function openGrinderDialog(ctx, session, tile) {
  const fgName = cleanName2(ctx.itemsDb.get(tile.fg));
  const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`w${fgName}\`\``, tile.fg).addTextbox("Use items on here to try to grind them up into tasty food. Only certain things can be ground up.").addTextbox("You might be surprised what you can grind!").endDialog("grinder", "Thanks for the info!", "");
  OnDialogRequest(session, dlg);
}
function useCrystalOnCrystal(ctx, session, world, tile, tx, ty, itemId) {
  if (!CRYSTAL_IDS.has(tile.fg) || !CRYSTAL_IDS.has(itemId)) return false;
  if (!canModifyWorldTile(session, world, tile, tx, ty, "place")) return true;
  if (!ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
  if (tile.extra?.kind !== "crystal") {
    tile.extra = { kind: "crystal", crystals: { [tile.fg]: 1 } };
  }
  tile.extra.crystals[itemId] = (tile.extra.crystals[itemId] || 0) + 1;
  ctx.dirty = true;
  const summary = [2242, 2244, 2246, 2248, 2250].map((cid, idx) => `${tile.fg === cid ? tile.extra.crystals[cid] || 1 : tile.extra.crystals[cid] || 0}x \`$${["R", "G", "B", "W", "Bk"][idx]}\`\``).join(", ");
  OnTalkBubble(session, session.netId, `Mixed! (${summary})`, 0, true);
  broadcastPositionedSfx(world, session.netId, "audio/crystal.wav");
  return true;
}
function openCrystalExchangeDialog(ctx, session, world, tile, tx, ty) {
  if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) return;
  if (tile.extra?.kind !== "crystal") tile.extra = { kind: "crystal", crystals: { [tile.fg]: 1 } };
  const counts = { 2242: 0, 2244: 0, 2246: 0, 2248: 0, 2250: 0, ...tile.extra.crystals };
  if (!counts[tile.fg]) counts[tile.fg] = 1;
  const summary = [2242, 2244, 2246, 2248, 2250].map((cid, idx) => `${counts[cid]}x \`$${["R", "G", "B", "W", "B"][idx]}\`\``).join(", ");
  const available = GTPS3_CRYSTAL_RECIPES.filter(
    (r) => Object.entries(r.requirements).every(([cid, need]) => (counts[Number(cid)] || 0) >= need)
  );
  const lines = [
    "set_default_color|`o",
    "add_label_with_icon|big|`wCrystal Shattering``|left|5104|",
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`,
    `add_label_with_icon|small|This crystal is currently mixed with ${summary}.|left|5274|`
  ];
  if (available.length === 0) {
    lines.push("add_textbox|No recipes are available. Mix more various crystals to see available recipes.|left|");
  } else {
    lines.push("add_spacer|small|");
    for (const r of available) {
      lines.push(`add_button|${r.result[0]}|\`$Craft ${cleanName2(ctx.itemsDb.get(r.result[0]))}\`\`|noflags|0|0|`);
    }
  }
  lines.push("end_dialog|crystal_exchange|Cancel||");
  OnDialogRequest(session, lines.join("\n"));
}

// server/gamePacket/tile_change_req.ts
var GEM_ITEM_ID2 = 112;
function rollGemDrop(rarity) {
  if (Math.random() < 0.03) return 100;
  const maxGems = Math.max(1, Math.min(250, Math.round((rarity || 1) * 2)));
  return 1 + Math.floor(Math.random() * maxGems);
}
var AREA_LOCK_IDS = /* @__PURE__ */ new Set([202, 204, 206, 4994]);
var PUNCH_GATE_IDS = /* @__PURE__ */ new Set([598, 4352, 4710, 4744, 6104, 10060]);
var WORLD_SAVE_TIMERS = /* @__PURE__ */ new Map();
function scheduleWorldSave(ctx, worldName) {
  if (WORLD_SAVE_TIMERS.has(worldName)) return;
  const timer = setTimeout(() => {
    WORLD_SAVE_TIMERS.delete(worldName);
    try {
      ctx.savePersistentState();
    } catch {
      ctx.dirty = true;
    }
  }, 2e3);
  if (timer.unref) timer.unref();
  WORLD_SAVE_TIMERS.set(worldName, timer);
}
var WORLD_LOCK_TIER_IDS = /* @__PURE__ */ new Set([
  242,
  1796,
  2408,
  2950,
  4428,
  4802,
  5260,
  5814,
  5980,
  7188,
  8470,
  9640,
  10410,
  11550,
  11586,
  11902,
  12654,
  13200,
  13636,
  14296,
  14536,
  14538,
  16014
]);
var WEATHER_BG_SPECIAL_IDS = /* @__PURE__ */ new Set([3694, 5e3]);
var WEATHER_STUFF_SPECIAL_IDS = /* @__PURE__ */ new Set([3832]);
var GROWMOJI_ITEMS = /* @__PURE__ */ new Set([10114, 8028, 7698, 10116, 12544, 12542]);
var HAIR_DYE_ITEMS2 = /* @__PURE__ */ new Set([3822, 3824, 3826, 3828, 3830]);
var EYE_ITEMS2 = /* @__PURE__ */ new Set([5458, 5460, 5462, 5464, 5466, 6760, 6762, 6764, 6766, 6768]);
var PAINT_PARTICLE_COLOR = {
  3478: 65280,
  3480: 16776960,
  3482: 16711680,
  3484: 4294901760,
  3486: 4278190080,
  3488: 4278255360,
  3490: 1010580480,
  3492: 3875520768
};
var PAINTBRUSH_IDS = /* @__PURE__ */ new Set([3494, 7938]);
var PAINT_BUCKET_BITS = {
  3478: TILE_FLAG_PAINT_RED,
  3480: TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_YELLOW,
  3482: TILE_FLAG_PAINT_YELLOW,
  3484: TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE,
  3486: TILE_FLAG_PAINT_BLUE,
  3488: TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_BLUE,
  3490: TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE,
  3492: 0
};
var FISHING_RODS = /* @__PURE__ */ new Set([3040, 3010, 2912, 3008, 3100, 5740, 6254, 6256, 6932, 10262, 6258]);
var BAIT_ITEMS = /* @__PURE__ */ new Set([2914, 3012, 3014, 3016, 3018, 3020, 5526, 5528]);
var PROVIDER_DEFINITIONS = {
  1008: { name: "ATM Machine", dropId: 112, dropCount: 50, sfx: "audio/coin.wav", isGems: true },
  5196: { name: "ATM 3000", dropId: 112, dropCount: 100, sfx: "audio/coin.wav", isGems: true },
  866: { name: "Cow", dropId: 868, dropCount: 1, sfx: "audio/moo.wav" },
  872: { name: "Chicken", dropId: 874, dropCount: 1, sfx: "audio/cluck.wav" },
  1044: { name: "Buffalo", dropId: 868, dropCount: 1, sfx: "audio/moo.wav" },
  3888: { name: "Sheep", dropId: 3890, dropCount: 1, sfx: "audio/bubble.wav" },
  1632: { name: "Coffee Maker", dropId: 1634, dropCount: 1, sfx: "audio/bubble.wav" },
  5116: { name: "Tea Set", dropId: 5114, dropCount: 1, sfx: "audio/bubble.wav" },
  2798: { name: "Well", dropId: 822, dropCount: 1, sfx: "audio/splash.wav" },
  3044: { name: "Tackle Box", dropId: 2914, dropCount: 1, sfx: "audio/bubble.wav" },
  928: { name: "Science Station", dropId: 914, dropCount: 1, sfx: "audio/bubble.wav" },
  4584: { name: "Science Station", dropId: 914, dropCount: 1, sfx: "audio/bubble.wav" },
  6212: { name: "Surgical Tool Bag", dropId: 1258, dropCount: 1, sfx: "audio/bubble.wav" }
};
function finishFishing(ctx, session, world) {
  if (!session.fishing) return;
  const f = session.fishing;
  session.fishing = null;
  const lootTable = GTPS3_FISHING_LOOT[f.baitId] || [846, 344, 3e3];
  const caughtId = lootTable[Math.floor(Math.random() * lootTable.length)];
  const caughtDef = ctx.itemsDb.get(caughtId);
  const caughtName = caughtDef ? stripGtColors(caughtDef.name) : "Fish";
  const weight = Math.floor(Math.random() * 20) + 1;
  ctx.giveInventoryItem(session, caughtId, 1, true);
  broadcastPositionedSfx(world, session.netId, "audio/splash.wav");
  const msg = `You caught a \`2${weight} lb. ${caughtName}!\`\``;
  OnTalkBubble(session, session.netId, msg, 0, true);
  OnConsoleMessage(session, msg);
}
function lockedMessage(ctx, world, tile, tx, ty, mode = "place", uid = 0) {
  const customDenial = getBuildersLockDenial(world, uid, tile, tx, ty, mode);
  if (customDenial) return customDenial;
  let id = tile.extra?.kind === "lock" ? tile.extra.ownerUserId : 0;
  if (!id && world.ownerUserId) id = world.ownerUserId;
  if (!id && (tile.flags & TILE_FLAG_LOCKED) !== 0 && tile.parentIndex > 0 && tile.parentIndex < world.tiles.length) {
    const pt = world.tiles[tile.parentIndex];
    if (pt?.extra?.kind === "lock") id = pt.extra.ownerUserId;
  }
  if (!id) {
    for (let y = Math.max(0, ty - 10); y <= Math.min(world.height - 1, ty + 10) && !id; y++) {
      for (let x = Math.max(0, tx - 10); x <= Math.min(world.width - 1, tx + 10); x++) {
        const lock = world.tiles[y * world.width + x], r = getLockRadiusForId(lock.fg);
        if (r > 0 && lock.extra?.kind === "lock" && Math.abs(x - tx) <= r && Math.abs(y - ty) <= r) {
          id = lock.extra.ownerUserId;
          break;
        }
      }
    }
  }
  const owner = ctx.findAccountByUserId(id);
  const name = owner ? decoratedName(owner) : "`wsomeone";
  return "That area is owned by " + name + "``";
}
var WRENCH_MAX_TILES = 3;
function relativeDayText(ts) {
  if (!ts || ts <= 0) return null;
  const days = Math.floor((Date.now() - ts) / 864e5);
  if (days <= 0) return "today";
  return days === 1 ? "1 day ago" : `${days} days ago`;
}
function lockPunchMessage(ctx, tile, itemId) {
  const extra = tile.extra?.kind === "lock" ? tile.extra : void 0;
  const owner = extra ? ctx.findAccountByUserId(extra.ownerUserId) : void 0;
  const lockName = stripGtColors(ctx.itemsDb.get(itemId)?.name || "Lock");
  const ownerName = owner ? decoratedName(owner) : "someone";
  let msg = ownerName + "'s `$" + lockName + "`w. (`4No access`w)";
  const played = relativeDayText(owner?.lastSeen);
  if (played) msg += ` (Last played ${played})`;
  let latest = 0;
  for (const id of extra?.adminIds ?? []) {
    const admin = ctx.findAccountByUserId(id);
    if (admin?.lastSeen && admin.lastSeen > latest) latest = admin.lastSeen;
  }
  const adminPlayed = relativeDayText(latest);
  if (adminPlayed) msg += ` (Someone with access to the lock played ${adminPlayed})`;
  return msg;
}
var LOCK_DECAY_DAYS = 180;
function lockDecayDays(ctx, tile) {
  if (tile.extra?.kind !== "lock") return null;
  let newest = 0;
  for (const id of [tile.extra.ownerUserId, ...tile.extra.adminIds]) {
    const seen = ctx.findAccountByUserId(id)?.lastSeen ?? 0;
    if (seen > newest) newest = seen;
  }
  if (!newest) return null;
  const days = Math.floor((Date.now() - newest) / 864e5);
  return days >= LOCK_DECAY_DAYS ? days : null;
}
function useDyeItem(ctx, session, world, itemId, tx, ty, playerTileX, playerTileY) {
  const isHair = HAIR_DYE_ITEMS2.has(itemId);
  const kind = isHair ? "hair" : itemId >= 6760 ? "lenses" : "drops";
  const spec = DYE_SPEC[itemId];
  if (!spec) return false;
  const pTileX = Math.floor(playerTileX);
  const pTileY = Math.floor(playerTileY);
  if (Math.abs(tx - pTileX) > 1 || Math.abs(ty - pTileY) > 1) {
    OnTalkBubble(session, session.netId, "(Must be used on yourself)", 0, true);
    return true;
  }
  const pTile = world.tiles[pTileY * world.width + pTileX];
  const cTile = world.tiles[ty * world.width + tx];
  const hasFixture = isHair ? pTile?.fg === 230 || pTile?.fg === 6158 || cTile?.fg === 230 || cTile?.fg === 6158 : pTile?.fg === 5468 || pTile?.fg === 7740 || cTile?.fg === 5468 || cTile?.fg === 7740;
  if (!hasFixture) {
    OnTalkBubble(
      session,
      session.netId,
      isHair ? "You'll make a huge mess if you do that outside the Bathtub!" : "You'd better do that in front of a bathroom mirror or you'll poke your eye out!",
      0,
      true
    );
    return true;
  }
  const isCleaner = DYE_CLEANERS.has(itemId);
  const curRaw = kind === "hair" ? session.account.hairColor : kind === "drops" ? session.account.eyeColor : session.account.pupilColor;
  const { currentColor, nextColor, alreadyAtTarget } = resolveDyeColor(kind, curRaw, DYE_SPEC[itemId][1]);
  if (alreadyAtTarget) {
    const alreadyMsg = kind === "hair" ? isCleaner ? "Your hair is already clean!" : "Your hair is already that color!" : kind === "drops" ? isCleaner ? "Your eyes are already clean!" : "Your eyes are already that color!" : isCleaner ? "Your lenses are already clean!" : "Your pupils are already that color!";
    OnTalkBubble(session, session.netId, alreadyMsg, 0, true);
    return true;
  }
  if (!ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
  if (kind === "hair") {
    session.account.hairColor = nextColor;
    recordPlayerEmoteAction(ctx, session, "/shower", false);
    broadcastPositionedSfx(world, session.netId, "audio/splash.wav");
    const actPkt = makeVariantPacket(["OnAction", "/shower"], session.netId);
    for (const p of world.peers) p.peer.sendPacket(0, actPkt, true);
    OnTalkBubble(session, session.netId, isCleaner ? "Your hair got cleaner!" : "You dyed your hair!", 0, true);
  } else if (kind === "drops") {
    session.account.eyeColor = nextColor;
    OnTalkBubble(session, session.netId, isCleaner ? "Your eyes got cleaner!" : "You used eye drops!", 0, true);
  } else {
    session.account.pupilColor = persistDyeColor("lenses", nextColor);
    OnTalkBubble(
      session,
      session.netId,
      isCleaner ? "Your lenses got cleaner!" : "You put in some contact lenses!",
      0,
      true
    );
  }
  ctx.dirty = true;
  ctx.savePlayersNow();
  ctx.sendCharacterState(session);
  return true;
}
function isProtectedPaintTile(ctx, tile) {
  const fg = tile.fg ? ctx.itemsDb.get(tile.fg) : void 0;
  return !!(tile.fg === 9570 || tile.fg === 6 || tile.fg === 8 || fg?.isLock || fg?.isDoor || fg?.isBedrock);
}
function broadcastTileUpdate2(ctx, world, tx, ty, tile) {
  const pkt = makeTileUpdatePacket(tx, ty, tile, Date.now());
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
  ctx.dirty = true;
  notifyRenderWorldDirty(world.name);
}
function broadcastTileUseEffect2(world, session, tx, ty, itemId) {
  const pkt = buildTankPacket({
    type: PACKET_ITEM_EFFECT,
    count2: 4,
    netId: 0,
    targetNetId: session.netId,
    value: 0,
    punchX: itemId,
    punchY: 1,
    x: tx * 32 + 16,
    y: ty * 32 + 16
  });
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
}
function broadcastPaintParticle(world, tx, ty, color) {
  const pkt = buildTankPacket({
    type: PACKET_SEND_PARTICLE_EFFECT,
    netId: 168,
    x: tx * 32 + 16,
    y: ty * 32 + 16,
    speedX: color,
    speedY: 168
  });
  for (const p of world.peers) p.peer.sendPacket(0, pkt, true);
}
function denyTileUse(ctx, session, world, tile, tx, ty) {
  if (canModifyWorldTile(session, world, tile, tx, ty, "place")) return false;
  OnPlayPositioned(session, "audio/punch_locked.wav");
  OnTalkBubble(session, session.netId, lockedMessage(ctx, world, tile, tx, ty, "place", session.account.userId), 0, true);
  return true;
}
function useUtilityTileItem(ctx, session, world, tile, tx, ty, itemId) {
  if (itemId !== 822 && itemId !== 1866 && itemId !== 3062) return false;
  if (denyTileUse(ctx, session, world, tile, tx, ty)) return true;
  if (itemId === 3062) {
    if (isProtectedPaintTile(ctx, tile)) {
      OnTalkBubble(session, session.netId, "That won't burn!", 0, true);
      return true;
    }
    if (tile.fg === 0) {
      OnTalkBubble(session, session.netId, "There's nothing to burn!", 0, true);
      return true;
    }
    if ((tile.flags & TILE_FLAG_BURNT) !== 0) {
      OnTalkBubble(session, session.netId, "That's already burning!", 0, true);
      return true;
    }
    if (!ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
    tile.flags &= ~TILE_FLAG_WATER;
    tile.flags |= TILE_FLAG_BURNT;
    OnTalkBubble(session, session.netId, "`4Fire! Fire!``", 0, true);
    broadcastPositionedSfx(world, session.netId, "audio/burn.wav");
    recordProgress(ctx, session, void 0, 1, 1);
  } else if (itemId === 1866) {
    if ((tile.flags & TILE_FLAG_GLUE) === 0 && !ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
    tile.flags ^= TILE_FLAG_GLUE;
  } else {
    const wasBurning = (tile.flags & TILE_FLAG_BURNT) !== 0;
    const hasWater = (tile.flags & TILE_FLAG_WATER) !== 0;
    if (wasBurning) {
      if (!ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
      tile.flags &= ~TILE_FLAG_BURNT;
      OnTalkBubble(session, session.netId, "The fire's out.", 0, true);
    } else if (hasWater) {
      tile.flags &= ~TILE_FLAG_WATER;
    } else {
      if (!ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
      tile.flags |= TILE_FLAG_WATER;
    }
    broadcastPositionedSfx(world, session.netId, "audio/splash.wav");
  }
  broadcastTileUpdate2(ctx, world, tx, ty, tile);
  if (itemId !== 3062) broadcastTileUseEffect2(world, session, tx, ty, itemId);
  return true;
}
function usePaintBucket(ctx, session, world, tile, tx, ty, itemId) {
  const bits = PAINT_BUCKET_BITS[itemId];
  if (bits === void 0) return false;
  if (denyTileUse(ctx, session, world, tile, tx, ty)) return true;
  const hasBrush = session.account.inventory.some(
    (s) => s.equipped && s.count > 0 && PAINTBRUSH_IDS.has(s.itemId)
  );
  if (!hasBrush) {
    OnTalkBubble(session, session.netId, "You need a Paintbrush to apply paint!", 0, true);
    return true;
  }
  if (tile.fg === 0 && tile.bg === 0) {
    OnTalkBubble(session, session.netId, "There's nothing to paint!", 0, true);
    return true;
  }
  if (isProtectedPaintTile(ctx, tile)) {
    OnTalkBubble(session, session.netId, "That's too special to paint.", 0, true);
    return true;
  }
  const current = tile.flags & TILE_FLAG_PAINT_MASK;
  if (itemId === 3492) {
    if (current === 0) {
      OnTalkBubble(session, session.netId, "Don't waste your varnish on an unpainted block!", 0, true);
      return true;
    }
    if (!ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
    tile.flags &= ~TILE_FLAG_PAINT_MASK;
  } else {
    if (current === bits) {
      OnTalkBubble(session, session.netId, "That block is already painted that color!", 0, true);
      return true;
    }
    if (!ctx.consumeInventoryItem(session, itemId, 1, true)) return true;
    tile.flags = tile.flags & ~TILE_FLAG_PAINT_MASK | bits;
  }
  broadcastTileUpdate2(ctx, world, tx, ty, tile);
  broadcastPaintParticle(world, tx, ty, PAINT_PARTICLE_COLOR[itemId] ?? 0);
  return true;
}
var lastDoorUseAt = /* @__PURE__ */ new WeakMap();
var DOOR_USE_COOLDOWN_MS = 700;
function doorDialogZoom(session) {
  const netId = session.netId;
  session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, 250), true);
  session.peer.sendPacket(0, makeVariantPacket(["OnZoomCamera", { type: "f32", value: 1e4 }, { type: "i32", value: 1e3 }], -1, 250), true);
  session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], netId, 250), true);
}
function answerDoorDenied(session, bubble2) {
  if (bubble2) OnTalkBubble(session, session.netId, bubble2, 0, true);
  const netId = session.netId;
  session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, 250), true);
  session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], netId, 250), true);
  session.peer.sendPacket(0, makeVariantPacket(["OnZoomCamera", { type: "f32", value: 1e4 }, { type: "i32", value: 1e3 }], -1, 250), true);
  session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], netId, 250), true);
}
function useDoorTile(ctx, session, world, tile, tx, ty) {
  const now = Date.now();
  if (tile.fg === 6 && session.doorGraceUntil && now < session.doorGraceUntil) {
    answerDoorDenied(session);
    return true;
  }
  if (now - (lastDoorUseAt.get(session) ?? 0) < DOOR_USE_COOLDOWN_MS) {
    answerDoorDenied(session);
    return true;
  }
  lastDoorUseAt.set(session, now);
  if (tile.fg === 6) {
    OnPlayPositioned(session, "audio/door_open.wav");
    ctx.exitToWorldSelect(session);
    return true;
  }
  const door = tile.extra?.kind === "door" ? tile.extra : void 0;
  const isPublic = (tile.flags & TILE_FLAG_PUBLIC) !== 0;
  const hasAccess = canModifyWorldTile(session, world, tile, tx, ty, "wrench");
  if (!isPublic && !hasAccess) {
    console.log(`[door] denied ${session.account.name} @${world.name} ${tx},${ty} fg=${tile.fg}`);
    OnPlayPositioned(session, "audio/punch_locked.wav");
    answerDoorDenied(session, "The door is locked.");
    return true;
  }
  if (tile.fg === 1682) {
    openAdventureGatewayDialog(session, tx, ty);
    doorDialogZoom(session);
    return true;
  }
  if (tile.fg === 762) {
    if (!String(door?.id || "").trim()) {
      OnTalkBubble(session, session.netId, "No password has been set yet!", 0, true);
      return true;
    }
    session.pendingDoorTile = { x: tx, y: ty };
    const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`wPassword Door``", 762).addTextbox("The door requires a password.").addTextInput("password", "Password", "", 24).endDialog("password_reply", "Cancel", "OK");
    OnDialogRequest(session, dlg);
    doorDialogZoom(session);
    return true;
  }
  OnPlayPositioned(session, "audio/door_open.wav");
  ctx.travelThroughDoor(session, String(door?.destination || ""));
  return true;
}
function handleTileActivateRequest(ctx, session, tank) {
  const world = session.world;
  if (!world) return;
  const tx = tank.punchX ?? -1;
  const ty = tank.punchY ?? -1;
  if (session.respawnUntil && Date.now() < session.respawnUntil) {
    const delay = session.respawnUntil - Date.now() + 60;
    const queuedWorld = world;
    setTimeout(() => {
      if (session.world !== queuedWorld) return;
      handleTileActivateRequest(ctx, session, tank);
    }, delay).unref?.();
    return;
  }
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) return;
  const tile = world.tiles[ty * world.width + tx];
  const def = tile.fg ? ctx.itemsDb.get(tile.fg) : ctx.itemsDb.get(tile.bg);
  if (tile.fg === STEAM_DOOR) return;
  if (tile.fg === 6 || def?.isDoor) {
    if (tile.fg === 6) {
      if (Math.floor((session.x + 10) / 32) !== tx || Math.floor((session.y + 15) / 32) !== ty) {
        answerDoorDenied(session);
        return;
      }
    } else if (Math.abs(session.x + 10 - (tx * 32 + 16)) > 48 || Math.abs(session.y + 15 - (ty * 32 + 16)) > 64) {
      answerDoorDenied(session);
      return;
    }
    useDoorTile(ctx, session, world, tile, tx, ty);
    return;
  }
  if (Math.abs(session.x + 10 - (tx * 32 + 16)) > 48 || Math.abs(session.y + 15 - (ty * 32 + 16)) > 64) return;
  if (def?.isCheckpoint) {
    if (session.invis) return;
    session.account.spawnWorld = world.name;
    session.account.spawnX = tx * 32;
    session.account.spawnY = ty * 32;
    session.checkpointWorld = world.name;
    session.peer.sendPacket(
      0,
      makeVariantPacket(["SetRespawnPos", { type: "i32", value: tx + ty * world.width }], session.netId),
      true
    );
    return;
  }
  if (handleSteamActivate(ctx, session, world, tile, tx, ty)) return;
  if (def?.isWeather && canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
    OnPlayPositioned(session, "audio/switch.wav");
    openWeatherPickerDialog(session, tx, ty, ctx);
    return;
  }
  if (tile.extra?.kind === "sign" && tile.extra.label) {
    OnConsoleMessage(session, `\`9Sign: \`w${tile.extra.label}\`\``);
  }
}
var CASINO_ROULETTE_ID = 758;
var CASINO_SLOT_ID = 756;
var CASINO_SPIN_COOLDOWN_MS = 1e3;
var CASINO_RESULT_DELAY_MS = 1500;
var ROULETTE_RED = /* @__PURE__ */ new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
var lastRouletteSpinMs = /* @__PURE__ */ new WeakMap();
var lastSlotSpinMs = /* @__PURE__ */ new WeakMap();
function spinCasinoTile(world, session, tx, ty, tile, itemId) {
  const fg = tile.fg;
  const cooldowns = fg === CASINO_ROULETTE_ID ? lastRouletteSpinMs : lastSlotSpinMs;
  const now = Date.now();
  session.peer.sendPacket(0, makeTileUpdatePacket(tx, ty, tile, now), true);
  if (now - (cooldowns.get(session) ?? 0) < CASINO_SPIN_COOLDOWN_MS) return;
  cooldowns.set(session, now);
  const punch = buildTankPacket({
    type: PACKET_TILE_APPLY_DAMAGE,
    netId: session.netId,
    targetNetId: itemId,
    value: 0,
    punchX: tx,
    punchY: ty
  });
  for (const p of world.peers) p.peer.sendPacket(0, punch, true);
  const who = nameColorOf(session.account) + session.account.name;
  setTimeout(() => {
    if (session.world !== world) return;
    if (fg === CASINO_ROULETTE_ID) {
      const n = Math.floor(Math.random() * 37);
      const color = n === 0 ? "`2" : ROULETTE_RED.has(n) ? "`4" : "`b";
      const text2 = `\`7[\`\`${who}\`\` spun the wheel and got ${color}${n}\`\`!\`7]\`\``;
      broadcastTalkBubble(world, session.netId, text2, 0, false);
      broadcastConsoleMessage(world, text2);
      return;
    }
    const won = Math.floor(Math.random() * 10) === 1;
    const result = won ? "`2wins at slots!`" : "`4loses at slots.`";
    const text = `\`7[\`\`${who}\`\` ${result}\`\`7]\`\``;
    broadcastTalkBubble(world, session.netId, text, 0, false);
    broadcastConsoleMessage(world, text);
    const sfxPkt = makeVariantPacket(["OnPlayPositioned", won ? "audio/slot_win.wav" : "audio/slot_lose.wav"]);
    for (const p of world.peers) p.peer.sendPacket(0, sfxPkt, true);
    if (won) {
      const fx = buildTankPacket({
        type: PACKET_SEND_PARTICLE_EFFECT,
        netId: 29,
        x: tx * 32 + 16,
        y: ty * 32 + 16,
        speedX: 0,
        speedY: 29
      });
      for (const p of world.peers) p.peer.sendPacket(0, fx, true);
    }
  }, CASINO_RESULT_DELAY_MS);
}
function handleTileChangeRequest(ctx, session, tank) {
  const world = session.world;
  if (!world) return;
  const tx = tank.punchX ?? -1;
  const ty = tank.punchY ?? -1;
  const itemId = tank.value ?? 18;
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) return;
  const playerTileX = (session.x + 10) / 32;
  const playerTileY = (session.y + 15) / 32;
  const def = ctx.itemsDb.get(itemId);
  let reach = 6.5;
  let punchLine = 0;
  if (hasRaymanFist(session.account)) {
    reach = 12;
    punchLine = 3;
  }
  reach = staffInteractionReach(session.account) ?? reach;
  if (Math.abs(tx - playerTileX) > reach || Math.abs(ty - playerTileY) > reach) return;
  const tile = world.tiles[ty * world.width + tx];
  const now = Date.now();
  if (itemId === 32) {
    const px = Math.floor(playerTileX);
    const py = Math.floor(playerTileY);
    const tileGap = Math.max(Math.abs(tx - px), Math.abs(ty - py));
    if (!hasPermission(session.account, "debug") && (tileGap > WRENCH_MAX_TILES || tileGap > 1 && wrenchPathBlocked(world, px, py, tx, ty))) {
      OnPlayPositioned(session, "audio/punch_locked.wav");
      OnTalkBubble(session, session.netId, "Something is blocking the way, get closer.", 0, true);
      return;
    }
    if (tile.extra?.kind === "lock" && !hasPermission(session.account, "moderate")) {
      const uid = session.account.userId;
      if (tile.extra.ownerUserId !== uid && !tile.extra.adminIds.includes(uid)) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, "I'm `4unable `wto pick the lock.", 0, true);
        return;
      }
    }
    if (!tile.fg && !tile.bg) return;
    const standingHere = Math.floor(playerTileX) === tx && Math.floor(playerTileY) === ty;
    const publicWrench = tile.fg === 2978 || tile.fg === 9268 || tile.fg === 2946 || DONATION_BOX_IDS.has(tile.fg) || MAILBOX_IDS.has(tile.fg) || BULLETIN_BOARD_IDS.has(tile.fg) || DISPLAY_SHELF_IDS2.has(tile.fg) || MANNEQUIN_IDS2.has(tile.fg) || PORTRAIT_IDS2.has(tile.fg);
    if (!publicWrench && !canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
      if (standingHere) return;
      OnPlayPositioned(session, "audio/punch_locked.wav");
      OnTalkBubble(session, session.netId, lockedMessage(ctx, world, tile, tx, ty, "wrench", session.account.userId), 0, true);
      return;
    }
    if (tile.extra?.kind === "door") {
      if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
        OnTalkBubble(session, session.netId, lockedMessage(ctx, world, tile, tx, ty, "wrench", session.account.userId), 0, true);
        return;
      }
      openDoorSettingsDialog(ctx, session, tx, ty);
      return;
    }
    if (tile.extra?.kind === "sign") {
      if (!canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
        OnTalkBubble(session, session.netId, lockedMessage(ctx, world, tile, tx, ty, "wrench", session.account.userId), 0, true);
        return;
      }
      if (ctx.itemsDb.get(tile.fg)?.isPathMarker) openPathMarkerDialog(ctx, session, tx, ty);
      else openSignEditDialog(session, tx, ty);
      return;
    }
    if (tile.fg && tile.extra?.kind === "lock") {
      const uid = session.account.userId;
      if (tile.extra.ownerUserId === uid || tile.extra.adminIds.includes(uid) || hasPermission(session.account, "debug")) {
        openLockSettingsDialog(ctx, session, tx, ty);
        return;
      }
    }
    if (tile.fg === 2072 && canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
      openXenoniteDialog(ctx, session, tx, ty);
      return;
    }
    if (tile.fg && ctx.itemsDb.get(tile.fg)?.isWeather && canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
      openWeatherPickerDialog(session, tx, ty, ctx);
      return;
    }
    if (tile.fg && tile.extra?.kind === "seed") {
      const treeDef = ctx.itemsDb.get(tile.fg);
      if (treeDef) {
        const ageSec = Math.max(0, Math.floor((now - tile.extra.plantedAtMs) / 1e3));
        const growSec = Math.max(1, treeDef.growTime || 15);
        const ready = ageSec >= growSec;
        const remSec = Math.max(0, growSec - ageSec);
        const mins = Math.floor(remSec / 60);
        const secs = remSec % 60;
        const status = ready ? "`2Ready to harvest!``" : mins > 0 ? `\`w${mins}m ${secs}s\`\` left` : `\`w${secs}s\`\` left`;
        const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`w${stripGtColors(treeDef.name)}\`\``, tile.fg).addTextbox(`Status: ${status}`).addTextbox(
          `Fruits on tree: \`w${tile.extra.fruitCount}\`\`${tile.extra.spliced ? " `5(Spliced)``" : ""}`
        ).addQuickExit().endDialog("tree_info", "Close", "");
        OnDialogRequest(session, dlg);
      }
    }
    if (tile.fg === 2978 || tile.fg === 9268) {
      if (Math.abs(tx * 32 - session.x) > 24 || Math.abs(ty * 32 - session.y) > 24) {
        OnTalkBubble(session, session.netId, "Get closer!", 0, true);
        return;
      }
      if (canManageVending(session, world, tile)) {
        openVendingOwnerDialog(ctx, session, world, tile, tx, ty);
      } else {
        openVendingBuyerDialog(ctx, session, world, tile, tx, ty);
      }
      return;
    }
    if (tile.fg === 15546 || tile.fg === 15610) {
      openAuctionBlockDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (tile.fg === 2946) {
      openDisplayBlockDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (PAINTING_EASEL_IDS2.has(tile.fg)) {
      openPaintingEaselDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (PORTRAIT_IDS2.has(tile.fg)) {
      openPortraitDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (DISPLAY_SHELF_IDS2.has(tile.fg)) {
      openDisplayShelfDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (DONATION_BOX_IDS.has(tile.fg)) {
      openDonationBoxDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (MAILBOX_IDS.has(tile.fg) || BULLETIN_BOARD_IDS.has(tile.fg)) {
      openBulletinOrMailboxDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (STORAGE_BOX_IDS.has(tile.fg)) {
      openStorageBoxDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (CAMERA_IDS.has(tile.fg)) {
      openCameraDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (MANNEQUIN_IDS2.has(tile.fg)) {
      openMannequinDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (AUTO_ACTION_IDS.has(tile.fg)) {
      openAutoActionBlockDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (GRINDER_IDS.has(tile.fg)) {
      openGrinderDialog(ctx, session, tile);
      return;
    }
    if (CRYSTAL_IDS.has(tile.fg)) {
      openCrystalExchangeDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (tile.fg === STEAM_ORGAN) {
      openSteamOrganDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    const wrenchTargetDef = tile.fg ? ctx.itemsDb.get(tile.fg) : void 0;
    if (BOOMBOX_IDS.has(tile.fg) || wrenchTargetDef?.actionType === 9 || wrenchTargetDef?.actionType === 12 || wrenchTargetDef?.actionType === 31 || wrenchTargetDef?.actionType === 36) {
      openToggleableDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (tile.fg === 6016) {
      openGrowScanDialog(ctx, session, world);
      return;
    }
    if (tile.fg === 5638 || tile.fg === 6948 || tile.fg === 6946) {
      openSuckerDialog(ctx, session, world, tile, tx, ty);
      return;
    }
    if (tile.fg === 3898 || tile.bg === 3898) {
      session.lastWrenchX = tx;
      session.lastWrenchY = ty;
      const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", "`wTelephone``", 3898).addTextbox("Dial a number to call somebody in Growtopia. Phone numbers have 5 digits, like 12345 (try it - you'd be crazy not to!). Most numbers are not in service!").addTextInput("buttonClicked", "Phone #", "", 5).addQuickExit().endDialog("3898", "Hang Up", "Dial");
      OnDialogRequest(session, dlg);
      return;
    }
    if (tile.fg === 9828 || tile.bg === 9828) {
      session.lastWrenchX = tx;
      session.lastWrenchY = ty;
      openLockeDialog(ctx, session);
      return;
    }
    if (tile.fg === 9528 || tile.bg === 9528) {
      session.lastWrenchX = tx;
      session.lastWrenchY = ty;
      openSalesManUntradeableDialog(ctx, session);
      return;
    }
    if (tile.fg && PROVIDER_DEFINITIONS[tile.fg]) {
      const prov = PROVIDER_DEFINITIONS[tile.fg];
      const lastHarvest = tile.extra?.lastProviderClaim || 0;
      const cooldownMs = 6e4;
      const ready = now - lastHarvest >= cooldownMs;
      const remSec = Math.max(0, Math.ceil((cooldownMs - (now - lastHarvest)) / 1e3));
      const dlg = new DialogBuilder().setDefaultColor("`o").addLabelWithIcon("big", `\`w${prov.name}\`\``, tile.fg).addTextbox(ready ? "`2Ready to harvest! Punch to collect.``" : `Status: Recharging (\`2${remSec}s\`\` left)`).addQuickExit().endDialog("provider_info", "Close", "");
      OnDialogRequest(session, dlg);
      return;
    }
    return;
  }
  if (handleSteamPunch(ctx, session, world, tile, tx, ty)) return;
  if (handleSteamEngine(ctx, session, world, tile, tx, ty, itemId)) return;
  if (itemId === 18) {
    if ((tile.fg === 15546 || tile.fg === 15610) && getActiveTileAuction(world.name, tx, ty)) {
      OnTalkBubble(session, session.netId, "Can't break an Auction Block while an auction is active!", 0, true);
      return;
    }
    if (session.fishing) {
      finishFishing(ctx, session, world);
      return;
    }
    if (tile.fg === 926 || tile.fg && ctx.itemsDb.get(tile.fg)?.name.includes("Combiner") || tile.fg && ctx.itemsDb.get(tile.fg)?.name.includes("Laboratory")) {
      const dropsOnTile = world.objects.filter((obj) => Math.floor(obj.x / 32) === tx && Math.floor(obj.y / 32) === ty && obj.count > 0);
      if (dropsOnTile.length < 3) {
        OnTalkBubble(session, session.netId, "I need 3 ingredients!", 0, true);
        return;
      }
      if (dropsOnTile.length > 3) {
        OnTalkBubble(session, session.netId, "It won't mix more than 3 items at once!", 0, true);
        return;
      }
      const recipe = findCombinerRecipe(dropsOnTile);
      if (recipe) {
        for (const [ingId, reqCount] of recipe.ingredients) {
          const drop = dropsOnTile.find((d) => d.itemId === ingId);
          drop.count -= reqCount;
          if (drop.count <= 0) {
            world.objects = world.objects.filter((o) => o.uid !== drop.uid);
            for (const p of world.peers) {
              p.peer.sendPacket(0, makeItemRemovePacket(dropUidForPeer(p, drop.uid)), true);
            }
          } else {
            for (const p of world.peers) {
              p.peer.sendPacket(
                0,
                makeItemModifyObjectPacket(dropUidForPeer(p, drop.uid), drop.itemId, drop.count, drop.x, drop.y, drop.flags),
                true
              );
            }
          }
        }
        spawnOrMergeWorldDrop(world, recipe.result[0], recipe.result[1], tx * 32 + 16, ty * 32 + 16, session.netId);
        broadcastPositionedSfx(world, session.netId, "audio/success.wav");
        const outDef = ctx.itemsDb.get(recipe.result[0]);
        const outName = outDef ? stripGtColors(outDef.name) : "item";
        OnTalkBubble(session, session.netId, `\`2Combined to create ${outName}!\`\``, 0, true);
        return;
      } else {
        OnTalkBubble(session, session.netId, "These items won't combine into anything.", 0, true);
        return;
      }
    }
    if (tile.fg && ctx.itemsDb.get(tile.fg)?.isWeather && canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
      if (!tile.lastPunchWeatherMs || now - tile.lastPunchWeatherMs >= 1500) {
        tile.lastPunchWeatherMs = now;
        const targetWeather = ctx.itemsDb.getWeatherIdForBlock(tile.fg);
        const wasActive = (tile.flags & TILE_FLAG_OPEN) !== 0 || world.weatherId === targetWeather;
        if (wasActive) {
          tile.flags &= ~TILE_FLAG_OPEN;
          recomputeWorldWeather(world, ctx.itemsDb);
        } else {
          for (let i = 0; i < world.tiles.length; i++) {
            const ot = world.tiles[i];
            if (ot !== tile && ot.fg !== 0 && (ot.flags & TILE_FLAG_OPEN) !== 0 && ctx.itemsDb.get(ot.fg)?.isWeather) {
              ot.flags &= ~TILE_FLAG_OPEN;
              const ox = i % world.width;
              const oy = Math.floor(i / world.width);
              const clearedUpd = makeTileUpdatePacket(ox, oy, ot, now);
              for (const p of world.peers) p.peer.sendPacket(0, clearedUpd, true);
            }
          }
          tile.flags |= TILE_FLAG_OPEN;
          world.weatherId = targetWeather;
        }
        ctx.dirty = true;
        const upd = makeTileUpdatePacket(tx, ty, tile, now);
        for (const p of world.peers) p.peer.sendPacket(0, upd, true);
        broadcastSetCurrentWeather(world, world.weatherId);
        broadcastPositionedSfx(world, session.netId, "audio/switch.wav");
      }
    }
    if ((tile.fg === 226 || tile.fg === 1276 || tile.fg === 1278 || tile.fg === 4884 || tile.fg === 4992) && canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
      if (!tile.lastPunchWeatherMs || now - tile.lastPunchWeatherMs >= 1500) {
        tile.lastPunchWeatherMs = now;
        if ((tile.flags & TILE_FLAG_OPEN) !== 0) tile.flags &= ~TILE_FLAG_OPEN;
        else tile.flags |= TILE_FLAG_OPEN;
        ctx.dirty = true;
        const upd = makeTileUpdatePacket(tx, ty, tile, now);
        for (const p of world.peers) p.peer.sendPacket(0, upd, true);
        notifyRenderWorldDirty(world.name);
        broadcastPositionedSfx(world, session.netId, "audio/switch.wav");
        if (tile.fg === 4992) {
          for (const p of world.peers) ctx.sendCharacterState(p);
        }
      }
    }
    const toggleDef = tile.fg ? ctx.itemsDb.get(tile.fg) : void 0;
    if (toggleDef && (toggleDef.actionType === 9 || PUNCH_GATE_IDS.has(tile.fg))) {
      const isPublic = (tile.flags & TILE_FLAG_PUBLIC) !== 0;
      if (isPublic || canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
        const opening = (tile.flags & TILE_FLAG_OPEN) === 0;
        if (opening) tile.flags |= TILE_FLAG_OPEN;
        else tile.flags &= ~TILE_FLAG_OPEN;
        ctx.dirty = true;
        scheduleWorldSave(ctx, world.name);
        broadcastTileUpdate2(ctx, world, tx, ty, tile);
        notifyRenderWorldDirty(world.name);
        const resendIdx = ty * world.width + tx;
        for (const delayMs of [250, 800]) {
          const timer = setTimeout(() => {
            if (session.world !== world) return;
            const live = world.tiles[resendIdx];
            if (!live || live.fg !== tile.fg) return;
            for (const p of world.peers) {
              p.peer.sendPacket(0, makeTileUpdatePacket(tx, ty, live, Date.now()), true);
            }
          }, delayMs);
          if (timer.unref) timer.unref();
        }
      } else {
        session.peer.sendPacket(0, makeTileUpdatePacket(tx, ty, tile, now), true);
      }
    }
    if (tile.fg === 5638 && tile.extra?.kind === "sucker" && tile.extra.itemId > 0 && canModifyWorldTile(session, world, tile, tx, ty, "wrench")) {
      const mDef = ctx.itemsDb.get(tile.extra.itemId);
      if (!mDef || mDef.isSeed || mDef.isLock || mDef.isBackground) {
        OnTalkBubble(session, session.netId, "Cannot activate the MAGPLANT 5000, the current item cannot be placed.", 0, true);
        OnConsoleMessage(session, "Cannot activate the MAGPLANT 5000, the current item cannot be placed.");
        return;
      }
      if (!tile.extra.magnetron) {
        tile.extra.magnetron = true;
        const hasRemote = session.account.inventory.some((s) => s.itemId === 5640 && s.count > 0);
        if (!hasRemote) {
          if (ctx.giveInventoryItem(session, 5640, 1, true) > 0) {
            OnTalkBubble(session, session.netId, "You received a MAGPLANT 5000 Remote.", 0, true);
            OnConsoleMessage(session, "You received a MAGPLANT 5000 Remote.");
          }
        }
        setSessionMagplantLink(session, world.name, tx, ty, tile.extra.itemId);
      } else {
        tile.extra.magnetron = false;
        for (const p of world.peers) {
          if (p.magplantRemote && p.magplantRemote.x === tx && p.magplantRemote.y === ty) {
            clearSessionMagplantLink(p, world.name, true);
          }
        }
      }
      ctx.dirty = true;
      const upd = makeTileUpdatePacket(tx, ty, tile, now);
      for (const p of world.peers) p.peer.sendPacket(0, upd, true);
      notifyRenderWorldDirty(world.name);
      broadcastPositionedSfx(world, session.netId, "audio/switch.wav");
      return;
    }
    if (tile.fg && PROVIDER_DEFINITIONS[tile.fg] && canModifyWorldTile(session, world, tile, tx, ty)) {
      const prov = PROVIDER_DEFINITIONS[tile.fg];
      const lastHarvest = tile.extra?.lastProviderClaim || 0;
      const cooldownMs = 6e4;
      if (now - lastHarvest >= cooldownMs) {
        tile.extra = { ...tile.extra || {}, kind: "provider", lastProviderClaim: now };
        ctx.dirty = true;
        if (prov.isGems) {
          session.account.gems = (session.account.gems || 0) + prov.dropCount;
          ctx.savePlayersNow();
          OnSetBux(session);
          broadcastPositionedSfx(world, session.netId, prov.sfx);
          OnTalkBubble(session, session.netId, `\`2+${prov.dropCount} Gems collected from ${prov.name}!\`\``, 0, true);
        } else {
          spawnOrMergeWorldDrop(world, prov.dropId, prov.dropCount, tx * 32 + 16, ty * 32 + 16, session.netId);
          broadcastPositionedSfx(world, session.netId, prov.sfx);
          OnTalkBubble(session, session.netId, `\`2Harvested from ${prov.name}!\`\``, 0, true);
        }
        return;
      }
    }
    if (tile.fg === CASINO_ROULETTE_ID || tile.fg === CASINO_SLOT_ID) {
      spinCasinoTile(world, session, tx, ty, tile, itemId);
      return;
    }
    infectByPunch(ctx, session, tx, ty);
    const doBreak = (bx, by) => {
      if (bx < 0 || bx >= world.width || by < 0 || by >= world.height) return false;
      const bt = world.tiles[by * world.width + bx];
      const bId = bt.fg !== 0 ? bt.fg : bt.bg;
      if (bId === 0) {
        broadcastPositionedSfx(world, session.netId, "audio/punch_miss.wav");
        return false;
      }
      const bDef = ctx.itemsDb.get(bId);
      if (!bDef || (bDef.isBedrock || bId === 6 || bId === 8) && !hasPermission(session.account, "debug")) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, "It's too strong to break.", 0, true);
        return false;
      }
      if (!hasPermission(session.account, "debug") && !canModifyWorldTile(session, world, bt, bx, by, "break")) {
        const allowBuildLockPunch = canModifyWorldTile(session, world, bt, bx, by, "place") || bt.fg === 4994 && bt.extra?.kind === "lock" && ((bt.extra.settings & 128) !== 0 || bt.extra.adminIds.includes(session.account.userId));
        const decayDays = AREA_LOCK_IDS.has(bId) ? lockDecayDays(ctx, bt) : null;
        if (decayDays !== null) {
          const decayedOwner = bt.extra?.kind === "lock" ? ctx.findAccountByUserId(bt.extra.ownerUserId) : void 0;
          finalizeTileBreak(ctx, session, world, bx, by, bt, bDef, bId, true, true);
          const who = decayedOwner ? decoratedName(decayedOwner) : "someone";
          broadcastTalkBubble(
            world,
            session.netId,
            "`5INACTIVELOCK: `w" + who + "'s `wlock `4disintegrates `wdue to last playing `5" + decayDays + "`w days ago",
            0,
            true
          );
          broadcastConsoleMessage(
            world,
            "`5INACTIVELOCK: `o" + who + "'s `olock `4disintegrates `odue to last playing `5" + decayDays + "`o days ago"
          );
          return false;
        }
        OnPlayPositioned(session, "audio/punch_locked.wav");
        if (bt.extra?.kind === "lock" || bDef.isLock) {
          OnTalkBubble(session, session.netId, lockPunchMessage(ctx, bt, bId), 0, true);
        }
        if (allowBuildLockPunch) {
          const dmgPkt2 = buildTankPacket({
            type: PACKET_TILE_APPLY_DAMAGE,
            netId: session.netId,
            value: 0,
            punchX: bx,
            punchY: by
          });
          for (const p of world.peers) p.peer.sendPacket(0, dmgPkt2, true);
        } else {
          session.peer.sendPacket(0, makeTileUpdatePacket(bx, by, bt, now), true);
        }
        return false;
      }
      if (bDef.isLock || AREA_LOCK_IDS.has(bId) || WORLD_LOCK_TIER_IDS.has(bId)) {
        const hasExistingStack = session.account.inventory.some((s) => s.itemId === bId && s.count > 0 && s.count < 200);
        const usedSlots = session.account.inventory.filter((s) => s.count > 0).length;
        if (!hasExistingStack && usedSlots >= session.account.backpackSize) {
          OnPlayPositioned(session, "audio/punch_locked.wav");
          OnTalkBubble(session, session.netId, "`4You don't have enough room in your backpack!``", 0, true);
          OnConsoleMessage(session, "`4You don't have enough room in your backpack!``");
          return false;
        }
      }
      if (WORLD_LOCK_TIER_IDS.has(bId)) {
        let hasMagplant = false;
        let hasActiveStorage = false;
        for (const t of world.tiles) {
          if (t.fg === 5638) {
            hasMagplant = true;
            break;
          }
          if (t.extra) {
            if (t.extra.kind === "sucker" && t.extra.count > 0) {
              hasActiveStorage = true;
              break;
            }
            if (t.extra.kind === "vending" && (t.extra.count > 0 || t.extra.wl > 0)) {
              hasActiveStorage = true;
              break;
            }
          }
        }
        if (hasMagplant || hasActiveStorage) {
          const msg = hasMagplant ? "`4Remove the MAGPLANT 5000 before breaking this lock!``" : "`4You can't break this lock while there are active storage machines in the world!``";
          OnPlayPositioned(session, "audio/punch_locked.wav");
          OnTalkBubble(session, session.netId, msg, 0, true);
          OnConsoleMessage(session, msg);
          return false;
        }
      }
      if ((bId === 2978 || bId === 9268) && bt.extra?.kind === "vending" && (bt.extra.count > 0 || bt.extra.wl > 0)) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, "Empty the machine before smashing!", 0, true);
        return false;
      }
      if ((bId === 5638 || bId === 6946 || bId === 6948) && bt.extra?.kind === "sucker" && bt.extra.count > 0) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, `Empty this ${stripGtColors(bDef.name)} before breaking!`, 0, true);
        return false;
      }
      if (bId === 2946 && bt.extra?.kind === "display" && bt.extra.itemId > 0) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, "Remove what's in there first!", 0, true);
        return false;
      }
      if (DISPLAY_SHELF_IDS2.has(bId) && bt.extra?.kind === "displayShelf" && (bt.extra.s1 || bt.extra.s2 || bt.extra.s3 || bt.extra.s4)) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, "Remove all items from the Display Shelf before breaking!", 0, true);
        return false;
      }
      if (DONATION_BOX_IDS.has(bId) && bt.extra?.kind === "donation" && bt.extra.donates.length > 0) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, "Empty the Donation Box before breaking!", 0, true);
        return false;
      }
      if (STORAGE_BOX_IDS.has(bId) && (world.storageItems || []).some((s) => s.x === bx && s.y === by)) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, `Empty this ${stripGtColors(bDef.name)} before breaking!`, 0, true);
        return false;
      }
      if (MANNEQUIN_IDS2.has(bId) && bt.extra?.kind === "mannequin" && (bt.extra.hair || bt.extra.shirt || bt.extra.pants || bt.extra.feet || bt.extra.face || bt.extra.hand || bt.extra.back || bt.extra.mask || bt.extra.neck)) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, "Remove clothes from the Mannequin before breaking!", 0, true);
        return false;
      }
      if (bt.fg !== 0 && bt.extra?.kind === "seed") {
        const growSec = Math.max(1, bDef.growTime || 15);
        const ageSec = (now - bt.extra.plantedAtMs) / 1e3;
        if (ageSec >= growSec) {
          harvestWorldTree(ctx, session, world, bx, by, bt, bDef);
          return true;
        }
        if (now - (bt.lastHitMs ?? 0) > 6e3) bt.damage = 0;
        bt.lastHitMs = now;
        bt.damage = (bt.damage ?? 0) + 1;
        const shakePkt = makeTileTreeStatePacket(bx, by, 0, 1, session.netId);
        for (const p of world.peers) p.peer.sendPacket(0, shakePkt, true);
        if ((bt.damage ?? 0) >= 5) {
          finalizeTileBreak(ctx, session, world, bx, by, bt, bDef, bId);
          return true;
        }
        const leftSec = Math.max(1, Math.ceil(growSec - ageSec));
        OnTalkBubble(
          session,
          session.netId,
          `Not ready to harvest yet! (\`w${leftSec}s\`\` left)`,
          0,
          true
        );
        return false;
      }
      if (now - (bt.lastHitMs ?? 0) > 6e3) bt.damage = 0;
      bt.lastHitMs = now;
      bt.damage = (bt.damage ?? 0) + 1;
      const dmgPkt = buildTankPacket({
        type: PACKET_TILE_APPLY_DAMAGE,
        netId: session.netId,
        value: 6,
        punchX: bx,
        punchY: by
      });
      for (const p of world.peers) p.peer.sendPacket(0, dmgPkt, true);
      const protectedTile = bDef.isBedrock || bId === 6 || bId === 8;
      const baseHits = protectedTile ? bDef.breakHits > 1 ? Math.max(3, bDef.breakHits) : 42 : Math.max(1, bDef.breakHits - (hasEnhancedDigging(session.account) ? 1 : 0));
      const xenoStrong = world.xenonite?.enabled ? world.xenonite.strongPunch : 0;
      const hits = xenoStrong === 1 ? Math.max(1, baseHits - Math.floor(baseHits / 4)) : baseHits;
      if ((bt.damage ?? 0) >= hits) {
        finalizeTileBreak(ctx, session, world, bx, by, bt, bDef, bId, protectedTile);
      }
      return true;
    };
    if (punchLine > 0) {
      const dir = session.facingLeft ? -1 : 1;
      doBreak(tx, ty);
      for (let i = 1; i < punchLine; i++) doBreak(tx + dir * i, ty);
    } else {
      doBreak(tx, ty);
    }
    return;
  }
  if (itemId === 5640) {
    if (!session.magplantRemote) {
      OnTalkBubble(session, session.netId, "Link a MAGPLANT 5000 first!", 0, true);
      return;
    }
    const { x: mx, y: my, itemId: rItemId } = session.magplantRemote;
    const magTile = world.tiles[my * world.width + mx];
    if (!magTile || magTile.fg !== 5638 || magTile.extra?.kind !== "sucker" || magTile.extra.itemId !== rItemId) {
      OnTalkBubble(session, session.netId, "Your MAGPLANT 5000 link is no longer valid.", 0, true);
      return;
    }
    if (magTile.extra.count <= 0) {
      OnTalkBubble(session, session.netId, "The MAGPLANT 5000 is empty!", 0, true);
      return;
    }
    const remoteDef = ctx.itemsDb.get(rItemId);
    const canPlaceFg = !remoteDef?.isBackground && !tile.fg;
    const canPlaceBg = !!remoteDef?.isBackground && !tile.bg;
    if (remoteDef && !remoteDef.isSeed && !remoteDef.isLock && (canPlaceFg || canPlaceBg) && canModifyWorldTile(session, world, tile, tx, ty, "place")) {
      if (!remoteDef.isBackground && remoteDef.collisionType === 1 && Math.abs(session.x - tx * 32) < 18 && Math.abs(session.y - ty * 32) < 24) return;
      if (remoteDef.isBackground) {
        tile.bg = rItemId;
      } else {
        tile.fg = rItemId;
        tile.flags = tile.flags & (TILE_FLAG_LOCKED | TILE_FLAG_PUBLIC | TILE_FLAG_GLUE) | (session.facingLeft ? TILE_FLAG_FLIPPED : 0);
        tile.damage = 0;
      }
      magTile.extra.count -= 1;
      ctx.dirty = true;
      const placePkt2 = makeTileChangePacket(
        session.netId,
        tx,
        ty,
        rItemId,
        session.facingLeft ? TANK_FLAG_FACING_LEFT : 0
      );
      for (const p of world.peers) p.peer.sendPacket(0, placePkt2, true);
      if ((tile.flags & TILE_FLAG_GLUE) !== 0) {
        const updTile = makeTileUpdatePacket(tx, ty, tile, now);
        for (const p of world.peers) p.peer.sendPacket(0, updTile, true);
      }
      const updMag = makeTileUpdatePacket(mx, my, magTile, now);
      for (const p of world.peers) {
        p.peer.sendPacket(0, updMag, true);
      }
      notifyRenderWorldDirty(world.name);
    }
    return;
  }
  if (BAIT_ITEMS.has(itemId)) {
    const isWater = tile.fg === 822 || def && def.name.toLowerCase().includes("water");
    if (isWater) {
      const hasRod = session.account.inventory.some((s) => s.equipped && FISHING_RODS.has(s.itemId));
      if (!hasRod) {
        OnTalkBubble(session, session.netId, "You'll need a fishing rod to fish!", 0, true);
        OnConsoleMessage(session, "You'll need a fishing rod to fish!");
        return;
      }
      ctx.consumeInventoryItem(session, itemId, 1, true);
      session.fishing = {
        baitId: itemId,
        tx,
        ty,
        startedAt: now,
        biteAt: now + 2e3 + Math.random() * 3e3
      };
      broadcastPositionedSfx(world, session.netId, "audio/splash.wav");
      OnTalkBubble(session, session.netId, "You cast your line!", 0, true);
      return;
    }
  }
  const invSlot = session.account.inventory.find((s) => s.itemId === itemId && s.count > 0);
  if (!invSlot || !def) return;
  if (tile.fg === 2946) {
    const painting = PAINT_BUCKET_BITS[itemId] !== void 0 && session.account.inventory.some((s) => s.equipped && s.count > 0 && PAINTBRUSH_IDS.has(s.itemId));
    if (!painting && useItemOnDisplayBlock(ctx, session, world, tile, tx, ty, itemId)) return;
  }
  if (useUtilityTileItem(ctx, session, world, tile, tx, ty, itemId)) return;
  if (usePaintBucket(ctx, session, world, tile, tx, ty, itemId)) return;
  if (tile.fg === 2946 && useItemOnDisplayBlock(ctx, session, world, tile, tx, ty, itemId)) return;
  if (useConsumable(ctx, session, itemId, tx, ty)) return;
  if (HAIR_DYE_ITEMS2.has(itemId) || EYE_ITEMS2.has(itemId)) {
    useDyeItem(ctx, session, world, itemId, tx, ty, playerTileX, playerTileY);
    return;
  }
  if (def.actionType === 8) {
    OnConsoleMessage(session, "This consumable is not implemented yet. Your item was not consumed.");
    return;
  }
  if (def.isClothing) {
    if (tile.fg && useClothingOnMannequin(ctx, session, world, tile, tx, ty, itemId)) return;
    toggleWearableItem(ctx, session, itemId);
    return;
  }
  if (tile.fg && useItemOnDonationBox(ctx, session, tile, tx, ty, itemId)) return;
  if (tile.fg && useItemOnGrinder(ctx, session, tile, tx, ty, itemId)) return;
  if (tile.fg && useCrystalOnCrystal(ctx, session, world, tile, tx, ty, itemId)) return;
  if (isIllegalItem(def) && !hasPermission(session.account, "debug")) {
    OnPlayPositioned(session, "audio/cant_place_tile.wav");
    return;
  }
  if (!canModifyWorldTile(session, world, tile, tx, ty, "place")) {
    OnPlayPositioned(session, "audio/punch_locked.wav");
    OnTalkBubble(session, session.netId, lockedMessage(ctx, world, tile, tx, ty, "place", session.account.userId), 0, true);
    return;
  }
  let needsFullTileUpdate = false;
  let lockedIndices = [];
  if (def.isBackground) {
    if (tile.bg !== 0) return;
    tile.bg = itemId;
    tile.damage = 0;
  } else if (def.isSeed) {
    const rollFruitCount = () => {
      const r = Math.random();
      if (r < 0.2) return 1;
      if (r < 0.55) return 2;
      if (r < 0.85) return 3;
      return 4;
    };
    const scheduleMaturitySync = (seedId, growTimeSec) => {
      const growMs = Math.max(1e3, (growTimeSec || 15) * 1e3);
      if (growMs > 3e5) return;
      setTimeout(() => {
        if (tile.fg === seedId && tile.extra?.kind === "seed" && world.peers.size > 0) {
          const grownPkt = makeTileUpdatePacket(tx, ty, tile, Date.now());
          for (const p of world.peers) p.peer.sendPacket(0, grownPkt, true);
        }
      }, growMs + 200);
    };
    if (tile.fg !== 0) {
      const cur = ctx.itemsDb.get(tile.fg);
      if (cur && cur.isSeed && tile.extra?.kind === "seed") {
        const growSec = Math.max(1, cur.growTime || 15);
        const ageSec = (now - tile.extra.plantedAtMs) / 1e3;
        if (ageSec >= growSec) {
          OnTalkBubble(session, session.netId, "`wIt's too big to splice now!``", 0, true);
          return;
        }
        if (tile.extra.spliced) {
          OnTalkBubble(
            session,
            session.netId,
            "`wIt would be too dangerous to try to mix three seeds.``",
            0,
            true
          );
          return;
        }
        const splice = ctx.itemsDb.findSpliceSeed(tile.fg, itemId);
        if (!splice) {
          OnTalkBubble(
            session,
            session.netId,
            `\`wHmm, it looks like \`$${stripGtColors(cur.name)}\`w and \`$${stripGtColors(def.name)}\`w can't be spliced.\`\``,
            0,
            true
          );
          return;
        }
        const outSeedDef = ctx.itemsDb.get(splice);
        const outBlockDef = ctx.itemsDb.get(splice - 1);
        const treeTitle = outBlockDef ? `${stripGtColors(outBlockDef.name)} Tree` : stripGtColors(outSeedDef.name);
        tile.fg = splice;
        tile.damage = 0;
        tile.extra = {
          kind: "seed",
          plantedAtMs: now,
          fruitCount: rollFruitCount(),
          spliced: true
        };
        ctx.consumeInventoryItem(session, itemId, 1, true);
        ctx.dirty = true;
        const upd = makeTileUpdatePacket(tx, ty, tile, now);
        for (const p of world.peers) p.peer.sendPacket(0, upd, true);
        notifyRenderWorldDirty(world.name);
        OnTalkBubble(
          session,
          session.netId,
          `\`w${stripGtColors(cur.name)}\`\` and \`w${stripGtColors(def.name)}\`\` have been spliced to make a \`2${treeTitle}\`\`!`,
          0,
          true
        );
        OnPlayPositioned(session, "audio/success.wav");
        scheduleMaturitySync(splice, outSeedDef.growTime);
        return;
      }
      OnTalkBubble(session, session.netId, "Plant seeds on empty space above a block!", 0, true);
      return;
    }
    const below = ty + 1 < world.height ? world.tiles[(ty + 1) * world.width + tx] : null;
    const belowDef = below && below.fg !== 0 ? ctx.itemsDb.get(below.fg) : null;
    if (!below || !belowDef || belowDef.isSeed || belowDef.isBackground || belowDef.collisionType === 0) {
      OnTalkBubble(session, session.netId, "Seeds must be planted above a solid block!", 0, true);
      return;
    }
    tile.fg = itemId;
    tile.damage = 0;
    tile.flags = tile.flags & (TILE_FLAG_LOCKED | TILE_FLAG_PUBLIC | TILE_FLAG_GLUE) | (session.facingLeft ? TILE_FLAG_FLIPPED : 0);
    const discount = activeMods(session.account).reduce((n, m) => Math.max(n, m.treeGrowthDiscount || 0), 0);
    const originalGrowSec = Math.max(1, def.growTime || 15);
    const bonusMs = Math.floor(originalGrowSec * 1e3 * discount);
    tile.extra = { kind: "seed", plantedAtMs: now - bonusMs, fruitCount: rollFruitCount(), spliced: false };
    scheduleMaturitySync(itemId, originalGrowSec * (1 - discount));
  } else {
    if (GROWMOJI_ITEMS.has(itemId)) {
      const needLevel = growmojiItemLevel(itemId);
      const playerLevel = progression(session.account).level;
      if (playerLevel < needLevel) {
        OnConsoleMessage(session, `\`4You need to be level ${needLevel} to use this Growmoji.\`\``);
        return;
      }
      ctx.consumeInventoryItem(session, itemId, 1, true);
      OnEmoticonDataChanged(session, true);
      return;
    }
    if (tile.fg !== 0) return;
    if (def.collisionType === 1) {
      const px = tx * 32;
      const py = ty * 32;
      if (Math.abs(session.x - px) < 18 && Math.abs(session.y - py) < 24) return;
    }
    const prevFlags = tile.flags;
    const isLockItem = def.isLock || AREA_LOCK_IDS.has(itemId) || WORLD_LOCK_TIER_IDS.has(itemId);
    if (itemId === 2072 && (world.xenonite || world.tiles.some((t) => t.fg === 2072))) {
      OnPlayPositioned(session, "audio/punch_locked.wav");
      OnTalkBubble(session, session.netId, "`4Only one Xenonite Crystal per world!``", 0, true);
      return;
    }
    if (isLockItem) {
      if (WORLD_LOCK_TIER_IDS.has(itemId)) {
        if (world.ownerUserId !== 0) {
          OnPlayPositioned(session, "audio/punch_locked.wav");
          OnTalkBubble(session, session.netId, "`4Only one World Lock per world!``", 0, true);
          return;
        }
        const hasOtherOwnerAreaLock = world.tiles.some(
          (t) => AREA_LOCK_IDS.has(t.fg) && t.extra?.kind === "lock" && t.extra.ownerUserId !== 0 && t.extra.ownerUserId !== session.account.userId
        );
        if (hasOtherOwnerAreaLock) {
          OnPlayPositioned(session, "audio/punch_locked.wav");
          OnTalkBubble(
            session,
            session.netId,
            "Your World Lock can't be placed in this world unless everyone else's locks are removed.",
            0,
            true
          );
          return;
        }
      } else if (AREA_LOCK_IDS.has(itemId) && (prevFlags & TILE_FLAG_LOCKED) !== 0) {
        OnPlayPositioned(session, "audio/punch_locked.wav");
        OnTalkBubble(session, session.netId, "You can't place a lock over an area that's already locked!", 0, true);
        return;
      }
    }
    if (world.ownerUserId === 0 && !hasPermission(session.account, "debug") && (itemId === 2978 || itemId === 9268 || itemId === 5638 || itemId === 6946 || itemId === 6948 || itemId === 6950 || itemId === 6952)) {
      OnTalkBubble(session, session.netId, "This item can only be used in World-Locked worlds!", 0, true);
      return;
    }
    if (CAMERA_IDS.has(itemId)) {
      const camCount = world.tiles.filter((t) => CAMERA_IDS.has(t.fg)).length;
      if (camCount >= 8) {
        OnTalkBubble(session, session.netId, `You can only have 8 ${stripGtColors(def.name)} in a world.`, 0, true);
        return;
      }
    }
    tile.fg = itemId;
    tile.flags = prevFlags & (TILE_FLAG_LOCKED | TILE_FLAG_PUBLIC | TILE_FLAG_GLUE) | (session.facingLeft ? TILE_FLAG_FLIPPED : 0);
    tile.damage = 0;
    let extra;
    if (isLockItem) {
      const isWorldLockTier = WORLD_LOCK_TIER_IDS.has(itemId);
      extra = { kind: "lock", settings: 0, ownerUserId: session.account.userId, adminIds: [] };
      tile.extra = extra;
      needsFullTileUpdate = true;
      if (isWorldLockTier) {
        world.ownerUserId = session.account.userId;
        const placedMessage = `\`5[\`\`\`w${world.name}\`\` has been \`$World Locked\`\` by ${session.account.name}\`5]\`\``;
        broadcastConsoleMessage(world, placedMessage);
        broadcastTalkBubble(world, session.netId, placedMessage);
        for (const player of world.peers) broadcastNameChanged(player);
        const defaultWeather = getDefaultLockWeather(world);
        if (defaultWeather !== 0) {
          const nextWeather = recomputeWorldWeather(world, ctx.itemsDb);
          broadcastSetCurrentWeather(world, nextWeather);
        }
      } else if (AREA_LOCK_IDS.has(itemId)) {
        lockedIndices = applyAreaLock(world, tx, ty);
      }
      broadcastPositionedSfx(world, session.netId, "audio/use_lock.wav");
    } else if (def.isDoor) {
      extra = { kind: "door", label: "", destination: "" };
      tile.flags |= TILE_FLAG_PUBLIC;
      needsFullTileUpdate = true;
    } else if (def.isPathMarker) {
      extra = { kind: "sign", label: "", id: "" };
      needsFullTileUpdate = true;
    } else if (def.isSign) {
      extra = { kind: "sign", label: "Edit me with Wrench!" };
      needsFullTileUpdate = true;
    } else if (itemId === 2978 || itemId === 9268) {
      extra = { kind: "vending", itemId: 0, price: 0, count: 0, wl: 0 };
      needsFullTileUpdate = true;
    } else if (itemId === 5638 || itemId === 6948 || itemId === 6946) {
      extra = { kind: "sucker", itemId: 0, count: 0, enabled: true, magnetron: false };
      needsFullTileUpdate = true;
    } else if (PROVIDER_DEFINITIONS[itemId]) {
      extra = { kind: "provider", plantedAtMs: now };
      needsFullTileUpdate = true;
    } else if (itemId === 2072) {
      world.xenonite = {
        enabled: true,
        doubleJump: 0,
        highJump: 0,
        heatResist: 0,
        strongPunch: 0,
        longPunch: 0,
        longBuild: 0,
        speedy: 0,
        powerups: 0
      };
      extra = void 0;
      needsFullTileUpdate = true;
      for (const p of world.peers) ctx.sendCharacterState(p);
    } else if (itemId === 6016) {
      extra = { kind: "growscan", mode: 0, startedAtMs: now };
      needsFullTileUpdate = true;
    } else if (itemId === 10058) {
      extra = { kind: "weatherInf", cycleSec: 0, weatherIds: [] };
      needsFullTileUpdate = true;
    } else if (WEATHER_BG_SPECIAL_IDS.has(itemId)) {
      extra = itemId === 3694 ? { kind: "weatherBg", itemId: 0, r: 0, g: 0, b: 0 } : { kind: "weatherBg", itemId: 14 };
      needsFullTileUpdate = true;
    } else if (WEATHER_STUFF_SPECIAL_IDS.has(itemId)) {
      extra = { kind: "weatherStuff", itemId: itemId === 5958 ? 2 : 0, gravity: 50, spin: false, invert: false };
      needsFullTileUpdate = true;
    } else if (itemId === 2946) {
      extra = { kind: "display", itemId: 0 };
      needsFullTileUpdate = true;
    } else if (PAINTING_EASEL_IDS2.has(itemId)) {
      extra = { kind: "paintingEasel", itemId: 0, label: "" };
      needsFullTileUpdate = true;
    } else if (PORTRAIT_IDS2.has(itemId)) {
      extra = { kind: "portrait", label: "", expression: 1, skinColor: 0, hairColor: 0, hair: 0, shirt: 0, pants: 0, feet: 0, face: 0, hand: 0, back: 0, mask: 0, neck: 0 };
      needsFullTileUpdate = true;
    } else if (DISPLAY_SHELF_IDS2.has(itemId)) {
      extra = { kind: "displayShelf", s1: 0, s2: 0, s3: 0, s4: 0 };
      needsFullTileUpdate = true;
    } else if (DONATION_BOX_IDS.has(itemId)) {
      extra = { kind: "donation", donates: [] };
      needsFullTileUpdate = true;
    } else if (MAILBOX_IDS.has(itemId)) {
      extra = { kind: "mailbox" };
      needsFullTileUpdate = true;
    } else if (BULLETIN_BOARD_IDS.has(itemId)) {
      extra = { kind: "bulletin" };
      needsFullTileUpdate = true;
    } else if (STORAGE_BOX_IDS.has(itemId)) {
      extra = { kind: "storage" };
      needsFullTileUpdate = true;
    } else if (MANNEQUIN_IDS2.has(itemId)) {
      extra = { kind: "mannequin", label: "", expression: defaultMannequinExpression(itemId), skinColor: defaultMannequinSkin(itemId), hair: 0, shirt: 0, pants: 0, feet: 0, face: 0, hand: 0, back: 0, mask: 0, neck: 0 };
      needsFullTileUpdate = true;
    } else if (CRYSTAL_IDS.has(itemId)) {
      extra = { kind: "crystal", crystals: { [itemId]: 1 } };
      needsFullTileUpdate = true;
    } else if (AUTO_ACTION_IDS.has(itemId)) {
      extra = { kind: "autoAction", fuel: 0, targetItemId: 0, enabled: false };
      needsFullTileUpdate = true;
    } else if (CAMERA_IDS.has(itemId)) {
      extra = { kind: "camera" };
      world.cctvSettings = world.cctvSettings || [];
      if (!world.cctvSettings.some((c) => c.x === tx && c.y === ty)) {
        world.cctvSettings.push({
          x: tx,
          y: ty,
          showTaking: false,
          showDropping: false,
          showEnter: true,
          showExit: false,
          hideOwner: false,
          hideAdmins: false,
          hideNoAccess: false,
          showVend: false
        });
      }
      needsFullTileUpdate = true;
    }
    tile.extra = extra;
  }
  ctx.dirty = true;
  ctx.consumeInventoryItem(session, itemId, 1, false);
  if (!def.isSeed) recordProgress(ctx, session, "blocks_placed");
  if (def.isLock || AREA_LOCK_IDS.has(itemId) || WORLD_LOCK_TIER_IDS.has(itemId)) {
    recordProgress(ctx, session, "locks_used");
  }
  if (itemId === 226 || WORLD_LOCK_TIER_IDS.has(itemId)) recordProgress(ctx, session, "world_locks_used");
  const placePkt = makeTileChangePacket(
    session.netId,
    tx,
    ty,
    itemId,
    session.facingLeft ? TANK_FLAG_FACING_LEFT : 0
  );
  for (const p of world.peers) p.peer.sendPacket(0, placePkt, true);
  if (needsFullTileUpdate || def.isSeed || (tile.flags & TILE_FLAG_GLUE) !== 0) {
    const upd = makeTileUpdatePacket(tx, ty, tile, now);
    for (const p of world.peers) p.peer.sendPacket(0, upd, true);
  }
  if (AREA_LOCK_IDS.has(itemId) && tile.extra?.kind === "lock") {
    const lockPkt = makeSendLockPacket(session.account.userId, itemId, tx, ty, lockedIndices);
    for (const p of world.peers) p.peer.sendPacket(0, lockPkt, true);
    for (const idx of lockedIndices) {
      const lx = idx % world.width;
      const ly = Math.floor(idx / world.width);
      const lPkt = makeTileUpdatePacket(lx, ly, world.tiles[idx], now);
      for (const p of world.peers) p.peer.sendPacket(0, lPkt, true);
    }
  }
  notifyRenderWorldDirty(world.name);
}
function harvestWorldTree(ctx, session, world, tx, ty, tile, def) {
  const te = tile.extra;
  let fruitCnt = Math.max(1, Math.min(4, te?.fruitCount ?? 1));
  const seedItemId = tile.fg;
  const blockId = seedItemId > 0 ? seedItemId - 1 : 0;
  const blockDef = blockId > 0 ? ctx.itemsDb.get(blockId) : void 0;
  const rarity = Math.max(1, blockDef?.rarity ?? def.rarity ?? 1);
  const feetSlot = session.account.inventory.find((s) => s.equipped && (s.itemId === 1830 || s.itemId === 1966));
  const backSlot = session.account.inventory.find((s) => s.equipped && s.itemId === 1746);
  const fuelSlot = session.account.inventory.find((s) => s.itemId === 1746 && s.count > 0);
  if (feetSlot && backSlot && fuelSlot && rarity < 100) {
    if (Math.random() < 0.1) {
      ctx.consumeInventoryItem(session, 1746, 1, true);
      fruitCnt *= 2;
      broadcastPositionedSfx(world, session.netId, "audio/success.wav");
    }
  }
  tile.fg = 0;
  tile.extra = void 0;
  tile.flags &= TILE_FLAG_LOCKED | TILE_FLAG_PUBLIC | TILE_FLAG_GLUE;
  tile.damage = 0;
  ctx.dirty = true;
  recordProgress(ctx, session, "trees_harvested", 1, farmingXp(rarity));
  const harvestPkt = makeTileTreeStatePacket(tx, ty, blockId, -1, session.netId);
  for (const p of world.peers) p.peer.sendPacket(0, harvestPkt, true);
  const clearedTile = makeTileUpdatePacket(tx, ty, tile, Date.now());
  for (const p of world.peers) p.peer.sendPacket(0, clearedTile, true);
  notifyRenderWorldDirty(world.name);
  if (blockDef && !blockDef.name.startsWith("null_")) {
    spawnOrMergeWorldDrop(world, blockId, fruitCnt, tx * 32 + 6, ty * 32 + 6, -1);
  }
  const probableSeed = seedItemId || blockId + 1;
  if (ctx.itemsDb.get(probableSeed)?.isSeed) {
    const perFruitSeedChance = Math.max(0.05, Math.min(0.28, 4 / (rarity + 12)));
    for (let i = 0; i < fruitCnt; i++) {
      if (Math.random() < perFruitSeedChance) {
        spawnOrMergeWorldDrop(world, probableSeed, 1, tx * 32 + 14, ty * 32 + 6, -1);
        break;
      }
    }
  }
  const gemChance = rarity <= 1 ? 0.35 : Math.min(0.95, 0.45 + rarity * 0.02);
  if (Math.random() < gemChance) {
    spawnOrMergeWorldDrop(world, GEM_ITEM_ID2, rollGemDrop(rarity), tx * 32 + 10, ty * 32 + 8, -1);
  }
}
function isAutoPickupBlock(targetId, def) {
  if (!def || targetId <= 0) return false;
  return (def.flags & ITEM_FLAG_AUTO_PICKUP) !== 0;
}
function finalizeTileBreak(ctx, session, world, tx, ty, tile, def, targetId, suppressDrops = false, instantVanish = false) {
  const brokenWasWorldLock = tile.extra?.kind === "lock" && WORLD_LOCK_TIER_IDS.has(targetId);
  let unlockedIndices = [];
  if (AREA_LOCK_IDS.has(targetId)) {
    unlockedIndices = clearAreaLock(world, tx, ty);
  }
  if (targetId === 5638) {
    for (const p of world.peers) {
      if (p.magplantRemote && p.magplantRemote.x === tx && p.magplantRemote.y === ty) {
        clearSessionMagplantLink(p, world.name, true);
      }
    }
  }
  if (targetId === 2072) {
    world.xenonite = void 0;
    for (const p of world.peers) ctx.sendCharacterState(p);
  }
  if (CAMERA_IDS.has(targetId) && world.cctvSettings) {
    world.cctvSettings = world.cctvSettings.filter((c) => !(c.x === tx && c.y === ty));
    if (world.cctvLogs) world.cctvLogs = world.cctvLogs.filter((l) => !(l.x === tx && l.y === ty));
  }
  if ((MAILBOX_IDS.has(targetId) || BULLETIN_BOARD_IDS.has(targetId)) && world.bulletin) {
    world.bulletin = world.bulletin.filter((b) => !(b.x === tx && b.y === ty));
    if (world.bulletinSettings) world.bulletinSettings = world.bulletinSettings.filter((s) => !(s.x === tx && s.y === ty));
  }
  if (tile.fg !== 0) {
    tile.fg = 0;
    tile.extra = void 0;
    tile.flags = AREA_LOCK_IDS.has(targetId) ? tile.flags & TILE_FLAG_GLUE : tile.flags & (TILE_FLAG_LOCKED | TILE_FLAG_PUBLIC | TILE_FLAG_GLUE);
  } else {
    tile.bg = 0;
  }
  tile.damage = 0;
  if (brokenWasWorldLock) {
    world.ownerUserId = 0;
    for (const player of world.peers) broadcastNameChanged(player);
    broadcastConsoleMessage(world, `\`5[\`\`\`w${world.name}\`\` has had its \`$World Lock\`\` removed!\`5]\`\``);
  }
  if (def.isWeather || WEATHER_BY_ITEM_ID[targetId] !== void 0 || brokenWasWorldLock) {
    const nextWeather = recomputeWorldWeather(world, ctx.itemsDb);
    broadcastSetCurrentWeather(world, nextWeather);
  }
  ctx.dirty = true;
  if (unlockedIndices.length > 0) {
    const nowBreak = Date.now();
    for (const idx of unlockedIndices) {
      const ux = idx % world.width;
      const uy = Math.floor(idx / world.width);
      const uPkt = makeTileUpdatePacket(ux, uy, world.tiles[idx], nowBreak);
      for (const p of world.peers) p.peer.sendPacket(0, uPkt, true);
    }
  }
  if (suppressDrops) {
    const update = makeTileUpdatePacket(tx, ty, tile, Date.now());
    if (instantVanish) {
      for (const p of world.peers) p.peer.sendPacket(0, update, true);
    } else {
      const broken = makeTileChangePacket(session.netId, tx, ty, 18);
      for (const p of world.peers) {
        p.peer.sendPacket(0, broken, true);
        p.peer.sendPacket(0, update, true);
      }
    }
    notifyRenderWorldDirty(world.name);
    return;
  }
  const breakPkt = makeTileChangePacket(session.netId, tx, ty, 18);
  for (const p of world.peers) p.peer.sendPacket(0, breakPkt, true);
  if (def.isDoor || tile.extra?.kind === "door" || PUNCH_GATE_IDS.has(targetId) || def.actionType === 9) {
    const vanish = makeTileUpdatePacket(tx, ty, tile, Date.now());
    for (const p of world.peers) p.peer.sendPacket(0, vanish, true);
  }
  if ((tile.flags & TILE_FLAG_GLUE) !== 0) {
    const gluedUpdate = makeTileUpdatePacket(tx, ty, tile, Date.now());
    for (const p of world.peers) p.peer.sendPacket(0, gluedUpdate, true);
  }
  notifyRenderWorldDirty(world.name);
  if (isAutoPickupBlock(targetId, def)) {
    const dropX = tx * 32 + 8;
    const dropY = ty * 32 + 8;
    const dropObj = {
      uid: ++world.lastObjectUid,
      itemId: targetId,
      count: 1,
      x: dropX,
      y: dropY,
      flags: DROPPED_ITEM_FOREGROUND_FLAG
    };
    world.objects.push(dropObj);
    const dropPkt = makeItemDropPacket(dropObj.itemId, dropObj.count, dropObj.x, dropObj.y, dropObj.flags, -1);
    for (const p of world.peers) p.peer.sendPacket(0, dropPkt, true);
    handleItemActivateObject(ctx, session, dropObj.uid, true);
    return;
  }
  if (((def.flags & ITEM_FLAG_DROPLESS) !== 0 || def.rarity === 999) && (def.ing1 === 0 || def.ing2 === 0)) {
    return;
  }
  if (!def.isSeed) recordProgress(ctx, session, "blocks_broken", 1, farmingXp(def.rarity));
  if (!def.isSeed && activeMods(session.account).some((m) => m.extraBreakGemChance && Math.random() < m.extraBreakGemChance)) {
    spawnOrMergeWorldDrop(world, GEM_ITEM_ID2, 1, tx * 32 + 12, ty * 32 + 10, -1);
  }
  if (def.isSeed) {
    if (Math.random() < 0.25) {
      spawnOrMergeWorldDrop(world, targetId, 1, tx * 32 + 8, ty * 32 + 8, -1);
    }
  } else {
    const roll = Math.random();
    if (roll < 0.28) {
      spawnOrMergeWorldDrop(world, targetId, 1, tx * 32 + 6, ty * 32 + 8, -1);
    } else if (roll < 0.48 && (def.flags & ITEM_FLAG_NO_SEED) === 0 && ctx.itemsDb.get(targetId + 1)?.isSeed) {
      spawnOrMergeWorldDrop(world, targetId + 1, 1, tx * 32 + 10, ty * 32 + 8, -1);
    }
    const mods = activeMods(session.account);
    if (mods.some((m) => m.luckyBreaks) && Math.random() < 0.1) {
      spawnOrMergeWorldDrop(world, targetId, 1, tx * 32 + 6, ty * 32 + 8, -1);
    }
    if (Math.random() < 0.45 && def.rarity > 0) {
      let gemAmt = rollGemDrop(def.rarity);
      const lucky = mods.some((m) => m.luckyBreaks) && Math.random() < 0.1;
      const doubled = mods.some((m) => m.doubleGemsChance && Math.random() < m.doubleGemsChance);
      gemAmt = Math.min(500, gemAmt * (lucky ? 5 : doubled ? 2 : 1));
      spawnOrMergeWorldDrop(world, GEM_ITEM_ID2, gemAmt, tx * 32 + 12, ty * 32 + 10, -1);
    }
  }
}

// server/items/iconRenderer.ts
var import_node_fs5 = __toESM(require("node:fs"));
var import_node_path5 = __toESM(require("node:path"));
var import_node_zlib = __toESM(require("node:zlib"));

// server/client/data-package.ts
var PART_SIZE = 20 * 1024 * 1024;

// server/items/iconRenderer.ts
var SECRET_KEY = "PBG892FXX982ABC*";
var CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();
function crc32(buf) {
  let c = 4294967295;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 255] ^ c >>> 8;
  }
  return (c ^ 4294967295) >>> 0;
}
function makePngChunk(type, data) {
  const out = Buffer.allocUnsafe(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  if (data.length > 0) data.copy(out, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}
function encodeRgbaPng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const stride = width * 4;
  const rawScanlines = Buffer.allocUnsafe((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const dstOff = y * (stride + 1);
    rawScanlines[dstOff] = 0;
    rgba.copy(rawScanlines, dstOff + 1, y * stride, (y + 1) * stride);
  }
  const compressed = import_node_zlib.default.deflateSync(rawScanlines, { level: 6 });
  return Buffer.concat([
    sig,
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", compressed),
    makePngChunk("IEND", Buffer.alloc(0))
  ]);
}
var TRANSPARENT_1X1_PNG = encodeRgbaPng(1, 1, Buffer.from([0, 0, 0, 0]));
var ItemIconRenderer = class {
  rootDir;
  itemsDb;
  initialized = false;
  itemMeta = /* @__PURE__ */ new Map();
  vfsIndex = /* @__PURE__ */ new Map();
  sheetCache = /* @__PURE__ */ new Map();
  pngCache = /* @__PURE__ */ new Map();
  rtfontCache = /* @__PURE__ */ new Map();
  constructor(itemsDb, rootDir) {
    this.itemsDb = itemsDb;
    this.rootDir = rootDir;
  }
  ensureInitialized() {
    if (this.initialized) return;
    this.initialized = true;
    try {
      this.parseItemsDat(this.itemsDb.rawItemsDat);
    } catch (err) {
      console.warn("[ItemIconRenderer] Failed to parse rawItemsDat:", err);
    }
    try {
      const loaderFile = import_node_path5.default.join(this.rootDir, "public", "MagnoliaClient-1.50.js");
      if (import_node_fs5.default.existsSync(loaderFile)) {
        const text = import_node_fs5.default.readFileSync(loaderFile, "utf8");
        const re = /\{filename:"([^"]+)",start:(\d+),end:(\d+)\}/g;
        let m;
        while ((m = re.exec(text)) !== null) {
          this.vfsIndex.set(m[1], {
            start: Number(m[2]),
            end: Number(m[3])
          });
        }
      }
    } catch (err) {
      console.warn("[ItemIconRenderer] Failed to index VFS offsets:", err);
    }
  }
  parseItemsDat(buf) {
    const version = buf.readUInt16LE(0);
    const count = buf.readUInt32LE(2);
    let pos = 6;
    const readStr = () => {
      const len = buf.readUInt16LE(pos);
      pos += 2;
      const s = buf.toString("latin1", pos, pos + len);
      pos += len;
      return s;
    };
    for (let idx = 0; idx < count && pos < buf.length; idx++) {
      const id = buf.readUInt32LE(pos);
      const flags = buf.readUInt16LE(pos + 4);
      const actionType = buf[pos + 6];
      pos += 8;
      const nameLen = buf.readUInt16LE(pos);
      pos += 2;
      const nameChars = Buffer.allocUnsafe(nameLen);
      for (let i = 0; i < nameLen; i++) {
        nameChars[i] = buf[pos + i] ^ SECRET_KEY.charCodeAt((i + id) % 16);
      }
      pos += nameLen;
      const name = nameChars.toString("utf8");
      const texture = readStr();
      const visualEffect = buf[pos + 4];
      const tx = buf[pos + 9];
      const ty = buf[pos + 10];
      const spreadType = buf[pos + 11];
      const collisionType = buf[pos + 13];
      const clothingType = buf[pos + 19];
      pos += 23;
      readStr();
      pos += 8;
      readStr();
      readStr();
      readStr();
      readStr();
      const seedBase = buf[pos];
      const seedOverlay = buf[pos + 1];
      const treeBase = buf[pos + 2];
      const treeLeaves = buf[pos + 3];
      const seedColor = (4278190080 | buf.readUInt32BE(pos + 4) & 16777215) >>> 0;
      const seedColor2 = (4278190080 | buf.readUInt32BE(pos + 8) & 16777215) >>> 0;
      const growTime = buf.readUInt32LE(pos + 16);
      pos += 24;
      readStr();
      const texture2 = readStr();
      readStr();
      pos += 80;
      if (version >= 11) readStr();
      if (version >= 12) pos += 13;
      if (version >= 13) pos += 4;
      if (version >= 14) pos += 4;
      if (version >= 15) {
        pos += 25;
        readStr();
      }
      if (version >= 16) readStr();
      if (version >= 17) pos += 4;
      if (version >= 18) pos += 4;
      const isSeed = id % 2 === 1 && actionType === 19 || name.endsWith(" Seed");
      this.itemMeta.set(id, {
        id,
        name,
        flags,
        texture,
        tx,
        ty,
        spreadType,
        actionType,
        visualEffect,
        collisionType,
        clothingType,
        isSeed,
        seedBase,
        seedOverlay,
        treeBase,
        treeLeaves,
        seedColor,
        seedColor2,
        growTime,
        texture2
      });
    }
  }
  readVfsFile(vfsPath) {
    this.ensureInitialized();
    const norm = vfsPath.replace(/\\/g, "/");
    const rel = norm.replace(/^\/+/, "");
    const diskCandidates = [
      import_node_path5.default.join(this.rootDir, "public", "cache", rel),
      import_node_path5.default.join(this.rootDir, "public", rel),
      import_node_path5.default.join(this.rootDir, "data", "cache", rel),
      import_node_path5.default.join(this.rootDir, "tools", "gt", "Growtopia", rel)
    ];
    for (const full of diskCandidates) {
      if (import_node_fs5.default.existsSync(full)) {
        try {
          return import_node_fs5.default.readFileSync(full);
        } catch {
        }
      }
    }
    const candidates = [
      "/" + rel,
      rel.startsWith("game/") || rel.startsWith("interface/") || rel.startsWith("GameData/") ? "/" + rel : "/game/" + rel
    ];
    let slice;
    for (const k of candidates) {
      slice = this.vfsIndex.get(k);
      if (slice && slice.end > slice.start) break;
    }
    if (!slice || slice.end <= slice.start) return null;
    const partsDir = import_node_path5.default.join(this.rootDir, "data", "client", "parts");
    const singleData = import_node_path5.default.join(this.rootDir, "data", "client", "client.data");
    const totalLen = slice.end - slice.start;
    const out = Buffer.allocUnsafe(totalLen);
    try {
      if (import_node_fs5.default.existsSync(partsDir)) {
        let cur = slice.start;
        let written = 0;
        while (cur < slice.end) {
          const partIdx = Math.floor(cur / PART_SIZE);
          const partOff = cur % PART_SIZE;
          const take = Math.min(slice.end - cur, PART_SIZE - partOff);
          const partFile = import_node_path5.default.join(partsDir, `part-${String(partIdx).padStart(3, "0")}.bin`);
          const fd = import_node_fs5.default.openSync(partFile, "r");
          try {
            import_node_fs5.default.readSync(fd, out, written, take, partOff);
          } finally {
            import_node_fs5.default.closeSync(fd);
          }
          cur += take;
          written += take;
        }
        return out;
      }
      if (import_node_fs5.default.existsSync(singleData)) {
        const fd = import_node_fs5.default.openSync(singleData, "r");
        try {
          import_node_fs5.default.readSync(fd, out, 0, totalLen, slice.start);
        } finally {
          import_node_fs5.default.closeSync(fd);
        }
        return out;
      }
    } catch {
      return null;
    }
    return null;
  }
  readRawRttex(relGamePath) {
    const cleanRel = relGamePath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (cleanRel.startsWith("interface/") || cleanRel.startsWith("game/") || cleanRel.startsWith("GameData/")) {
      const direct = this.readVfsFile("/" + cleanRel);
      if (direct) return direct;
    }
    const stripped = cleanRel.replace(/^game\//i, "");
    const diskCandidates = [
      import_node_path5.default.join(this.rootDir, "public", "cache", "game", stripped),
      import_node_path5.default.join(this.rootDir, "public", "GameData", stripped),
      import_node_path5.default.join(this.rootDir, "data", "cache", "game", stripped),
      import_node_path5.default.join(this.rootDir, "tools", "gt", "Growtopia", "game", stripped)
    ];
    for (const full of diskCandidates) {
      if (import_node_fs5.default.existsSync(full)) {
        try {
          return import_node_fs5.default.readFileSync(full);
        } catch {
        }
      }
    }
    const vfsKey = stripped.startsWith("interface/") ? "/" + stripped : "/game/" + stripped;
    return this.readVfsFile(vfsKey);
  }
  decodeRttexBuffer(raw) {
    if (!raw || raw.length < 6) return null;
    let rttxtr = raw;
    try {
      if (raw.subarray(0, 6).toString("ascii") === "RTPACK") {
        if (raw.length < 32) return null;
        rttxtr = import_node_zlib.default.inflateSync(raw.subarray(32));
      }
    } catch {
      return null;
    }
    if (rttxtr.length < 124 || rttxtr.subarray(0, 6).toString("ascii") !== "RTTXTR") {
      return null;
    }
    const height = rttxtr.readInt32LE(8);
    const width = rttxtr.readInt32LE(12);
    const format = rttxtr.readInt32LE(16);
    const rawOrigHeight = rttxtr.readInt32LE(20);
    const rawOrigWidth = rttxtr.readInt32LE(24);
    const usesAlpha = rttxtr[28] !== 0;
    const bpp = format === 5121 ? usesAlpha ? 4 : 3 : 4;
    const pixelOffset = 124;
    if (width <= 0 || height <= 0 || width > 4096 || height > 4096 || pixelOffset + width * height * bpp > rttxtr.length) {
      return null;
    }
    const rgba = Buffer.allocUnsafe(width * height * 4);
    for (let y = 0; y < height; y++) {
      const srcRow = height - 1 - y;
      const srcBase = pixelOffset + srcRow * width * bpp;
      const dstBase = y * width * 4;
      if (bpp === 4) {
        rttxtr.copy(rgba, dstBase, srcBase, srcBase + width * 4);
      } else {
        for (let x = 0; x < width; x++) {
          const s = srcBase + x * 3;
          const d = dstBase + x * 4;
          rgba[d] = rttxtr[s];
          rgba[d + 1] = rttxtr[s + 1];
          rgba[d + 2] = rttxtr[s + 2];
          rgba[d + 3] = 255;
        }
      }
    }
    const origWidth = rawOrigWidth > 0 && rawOrigWidth <= width ? rawOrigWidth : width;
    const origHeight = rawOrigHeight > 0 && rawOrigHeight <= height ? rawOrigHeight : height;
    return { width, height, origWidth, origHeight, rgba };
  }
  getDecodedSheet(relGamePath) {
    const key = relGamePath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (this.sheetCache.has(key)) {
      return this.sheetCache.get(key) || null;
    }
    const raw = this.readRawRttex(key);
    const decoded = raw ? this.decodeRttexBuffer(raw) : null;
    if (!decoded) {
      this.sheetCache.set(key, null);
      return null;
    }
    if (decoded.width * decoded.height > 1024 * 1024) {
      return decoded;
    }
    if (this.sheetCache.size >= 24) {
      const oldest = this.sheetCache.keys().next().value;
      if (oldest !== void 0) this.sheetCache.delete(oldest);
    }
    this.sheetCache.set(key, decoded);
    return decoded;
  }
  getItemSpriteMeta(itemId) {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id < 0) return null;
    this.ensureInitialized();
    return this.itemMeta.get(id) || null;
  }
  getRtFont(vfsPath) {
    this.ensureInitialized();
    if (this.rtfontCache.has(vfsPath)) return this.rtfontCache.get(vfsPath) || null;
    const rawCompressed = this.readVfsFile(vfsPath);
    if (!rawCompressed || rawCompressed.length < 152) {
      this.rtfontCache.set(vfsPath, null);
      return null;
    }
    let raw = rawCompressed;
    try {
      if (raw.subarray(0, 6).toString("ascii") === "RTPACK") {
        raw = import_node_zlib.default.inflateSync(raw.subarray(32));
      }
    } catch {
      this.rtfontCache.set(vfsPath, null);
      return null;
    }
    if (raw.length < 152 || raw.subarray(0, 6).toString("ascii") !== "RTFONT") {
      this.rtfontCache.set(vfsPath, null);
      return null;
    }
    const lineHeight = raw.readUInt16LE(10);
    const lineSpacing = raw.readUInt16LE(12);
    const firstChar = raw.readInt16LE(18);
    const lastChar = raw.readInt16LE(20);
    const blankCharWidth = raw.readUInt16LE(22);
    const numStates = raw.readUInt16LE(24);
    const numKerning = raw.readUInt16LE(26);
    const charCount = Math.max(0, lastChar - firstChar);
    const glyphs = /* @__PURE__ */ new Map();
    let off = 152;
    for (let i = 0; i < charCount && off + 32 <= raw.length; i++, off += 32) {
      const charCode = firstChar + i;
      glyphs.set(charCode, {
        bmpX: raw.readInt16LE(off + 0),
        bmpY: raw.readInt16LE(off + 2),
        w: raw.readInt16LE(off + 4),
        h: raw.readInt16LE(off + 6),
        xOffset: raw.readInt16LE(off + 8),
        yOffset: raw.readInt16LE(off + 10),
        xAdvance: raw.readInt16LE(off + 28)
      });
    }
    const colorStates = /* @__PURE__ */ new Map();
    for (let i = 0; i < numStates && off + 8 <= raw.length; i++, off += 8) {
      const r = raw[off + 1];
      const g = raw[off + 2];
      const b = raw[off + 3];
      const ch = String.fromCharCode(raw[off + 4]);
      colorStates.set(
        ch,
        `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`
      );
    }
    const kerning = /* @__PURE__ */ new Map();
    for (let i = 0; i < numKerning && off + 6 <= raw.length; i++, off += 6) {
      const first = raw.readInt16LE(off);
      const second = raw.readInt16LE(off + 2);
      const amount = raw.readInt16LE(off + 4);
      kerning.set(first << 16 | second & 65535, amount);
    }
    const rttexIdx = raw.indexOf(Buffer.from("RTTXTR"), off);
    const atlas = rttexIdx !== -1 ? this.decodeRttexBuffer(raw.subarray(rttexIdx)) : null;
    if (!atlas) {
      this.rtfontCache.set(vfsPath, null);
      return null;
    }
    const parsed = {
      lineHeight,
      lineSpacing,
      blankCharWidth,
      firstChar,
      lastChar,
      glyphs,
      kerning,
      colorStates,
      atlas
    };
    this.rtfontCache.set(vfsPath, parsed);
    return parsed;
  }
  cropTile32(sheet, tileX, tileY) {
    const pxX = tileX * 32;
    const pxY = tileY * 32;
    if (pxX < 0 || pxY < 0 || pxX + 32 > sheet.width || pxY + 32 > sheet.height) return null;
    const tile = Buffer.allocUnsafe(32 * 32 * 4);
    let nonEmpty = false;
    for (let row = 0; row < 32; row++) {
      const srcStart = ((pxY + row) * sheet.width + pxX) * 4;
      const dstStart = row * 32 * 4;
      sheet.rgba.copy(tile, dstStart, srcStart, srcStart + 32 * 4);
      if (!nonEmpty) {
        for (let a = dstStart + 3; a < dstStart + 128; a += 4) {
          if (tile[a] > 0) {
            nonEmpty = true;
            break;
          }
        }
      }
    }
    return nonEmpty ? tile : null;
  }
  /** Decodes any packed /game/*.rttex texture (avatar parts, skies, clouds...). */
  getPackedTexture(relGamePath) {
    this.ensureInitialized();
    return this.getDecodedSheet(relGamePath);
  }
  getIconPng(itemId) {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id <= 0) return TRANSPARENT_1X1_PNG;
    const cached = this.pngCache.get(id);
    if (cached) return cached;
    const tile = this.getIconRgba(id);
    if (!tile) return TRANSPARENT_1X1_PNG;
    const png = encodeRgbaPng(32, 32, tile);
    if (this.pngCache.size >= 2048) {
      const oldest = this.pngCache.keys().next().value;
      if (oldest !== void 0) this.pngCache.delete(oldest);
    }
    this.pngCache.set(id, png);
    return png;
  }
  // Raw cell from the item's primary texture sheet (used by world rendering for
  // spread_type variants). Offsets are relative to items.dat texture_x/texture_y.
  getSpriteCell(itemId, cellX, cellY) {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id <= 0) return null;
    this.ensureInitialized();
    const meta = this.itemMeta.get(id);
    if (!meta || meta.name === "Unavailable Item") return null;
    const cleanTex = meta.texture.replace(/\\/g, "/").replace(/^\/+/, "").replace(/^game\//i, "");
    const sheet = this.getDecodedSheet(cleanTex);
    if (!sheet) return null;
    return this.cropTile32(sheet, meta.tx + cellX, meta.ty + cellY);
  }
  getSpreadType(itemId) {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id <= 0) return 0;
    this.ensureInitialized();
    return this.itemMeta.get(id)?.spreadType ?? 0;
  }
  // Raw 32x32 RGBA sprite of an item, or null when it has no sprite.
  getIconRgba(itemId) {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id <= 0) return null;
    this.ensureInitialized();
    let meta = this.itemMeta.get(id);
    if (!meta || meta.name === "Unavailable Item") {
      return null;
    }
    if (meta.isSeed && id > 0 && this.itemMeta.has(id - 1)) {
      const parentMeta = this.itemMeta.get(id - 1);
      if (parentMeta && parentMeta.name !== "Unavailable Item") {
        meta = parentMeta;
      }
    }
    const cleanTex = meta.texture.replace(/\\/g, "/").replace(/^\/+/, "").replace(/^game\//i, "");
    const candidates = [];
    if ((meta.actionType === 20 || meta.actionType === 107) && cleanTex.endsWith(".rttex") && !cleanTex.endsWith("_icon.rttex")) {
      candidates.push(cleanTex.slice(0, -6) + "_icon.rttex");
    }
    candidates.push(cleanTex);
    for (const cand of candidates) {
      const sheet = this.getDecodedSheet(cand);
      if (!sheet) continue;
      const isIconSheet = cand.endsWith("_icon.rttex");
      const isShoesIcon = isIconSheet && meta.actionType === 20 && meta.clothingType === 3;
      let ix = meta.tx;
      let iy = isShoesIcon ? meta.ty * 2 : meta.ty;
      if (!isIconSheet) {
        if (meta.spreadType === 2 || meta.spreadType === 5) {
          ix += 4;
          iy += 1;
        } else if (meta.spreadType === 3 || meta.spreadType === 9) {
          ix += 3;
        } else if (meta.spreadType === 4) {
          ix += 4;
        }
      }
      let tile = this.cropTile32(sheet, ix, iy);
      if (!tile && (ix !== meta.tx || iy !== meta.ty)) {
        tile = this.cropTile32(sheet, meta.tx, meta.ty);
      }
      if (tile) return tile;
    }
    return null;
  }
};

// server/debug/packet_trace.ts
var import_fs = __toESM(require("fs"));
var ENABLED = process.env.GT_PACKET_TRACE === "1";
var MAX_BYTES = 12 * 1024 * 1024;
var FILE = "logs/packet_trace.log";
var queue = [];
var started = false;
function ensureFile() {
  if (started) return;
  started = true;
  try {
    if (import_fs.default.statSync(FILE).size > MAX_BYTES) import_fs.default.writeFileSync(FILE, "");
  } catch {
    try {
      import_fs.default.writeFileSync(FILE, "");
    } catch {
    }
  }
}
function stamp() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(11, 23);
}
function traceMark(text) {
  if (!ENABLED) return;
  ensureFile();
  queue.push(stamp() + " # " + text);
}

// server/action/trade.ts
var trades = /* @__PURE__ */ new WeakMap();
var variant = (s, v) => s.peer.sendPacket(0, makeVariantPacket(v), true);
function cancelTrade(s, reason = "Trade cancelled.") {
  const t = trades.get(s);
  if (!t) return;
  for (const x of [t.a, t.b]) {
    trades.delete(x.session);
    if (x.open) variant(x.session, ["OnForceTradeEnd"]);
    if (reason) OnConsoleMessage(x.session, reason);
    if (reason !== "Trade complete.") OnPlayPositioned(x.session, "audio/dialog_cancel.wav");
  }
}

// server/ranks/service.ts
var import_node_path6 = __toESM(require("node:path"));
var RankService = class {
  rootDir;
  constructor(root) {
    this.rootDir = root;
    loadRanks(root);
    for (const [variable, rank] of [
      ["MODERATOR_USER_IDS", "moderator"],
      ["ADMIN_USER_IDS", "administrator"],
      ["DEVELOPER_USER_IDS", "administrator"],
      ["OWNER_USER_IDS", "owner"]
    ]) {
      for (const key of (process.env[variable] || "").split(",").map((s) => s.trim()).filter(Boolean)) {
        if (!/^[1-9][0-9]*$/.test(key) || !Number.isSafeInteger(Number(key))) throw new Error(`Invalid ${variable}`);
        if (!rankExists(rank)) continue;
        setAssignment(Number(key), rank);
      }
    }
    saveRanks();
  }
  /** Applies the stored rank of an account (assignment first, then players.json). */
  apply(account) {
    const assigned = assignmentOf(account.userId);
    const stored = isRank(account.rank) ? account.rank : void 0;
    const chosen = assigned ?? stored ?? "player";
    account.rank = chosen;
    account.moderator = chosen !== "player";
  }
  get dataFile() {
    return import_node_path6.default.join(this.rootDir, "data_store", "ranks.json");
  }
  save() {
    saveRanks();
  }
};

// server/discord/rpc.ts
var import_node_crypto2 = __toESM(require("node:crypto"));

// server/discord/service.ts
var import_node_fs6 = __toESM(require("node:fs"));
var import_node_path7 = __toESM(require("node:path"));

// server/discord/llm.ts
var DEFAULT_MODELS = {
  gemini: "gemini-3.1-flash-lite",
  groq: "llama-3.3-70b-versatile",
  cerebras: "qwen-3-32b",
  mistral: "mistral-small-latest",
  openrouter: "meta-llama/llama-3.3-70b-instruct:free",
  pollinations: "openai-fast",
  openai: "gpt-4o-mini"
};
var BASE_URLS = {
  groq: "https://api.groq.com/openai/v1",
  cerebras: "https://api.cerebras.ai/v1",
  mistral: "https://api.mistral.ai/v1",
  openrouter: "https://openrouter.ai/api/v1",
  openai: "https://api.openai.com/v1"
};
function normalizeProfile(config2, keyHint = "") {
  if (!config2) return null;
  let provider = String(config2.provider || "").trim().toLowerCase();
  const key = String(config2.key || keyHint || "").trim();
  if (!provider && key) {
    if (key.startsWith("gsk_")) provider = "groq";
    else if (key.startsWith("csk-")) provider = "cerebras";
    else if (key.startsWith("sk-or-")) provider = "openrouter";
    else if (key.startsWith("AIza") || key.startsWith("AQ.")) provider = "gemini";
    else provider = "openai";
  }
  if (!provider) return null;
  if (provider !== "pollinations" && !key) return null;
  return {
    provider,
    key,
    model: String(config2.model || "").trim() || DEFAULT_MODELS[provider] || "",
    baseUrl: String(config2.baseUrl || "").trim() || BASE_URLS[provider] || ""
  };
}
var profiles = [];
function configureLlm(config2) {
  const chain = [];
  const primary = normalizeProfile(config2);
  if (primary) chain.push(primary);
  for (const fallback of config2.fallbacks || []) {
    const profile = normalizeProfile(fallback);
    if (profile) chain.push(profile);
  }
  profiles = chain;
}
var SLANG_HINTS = [
  "hoki=lucky",
  "apes=unlucky",
  "gabisa=cannot",
  "gak/ga/nggak=tidak",
  "lu/lo=you",
  "gw/gue=I",
  "gmn=how",
  "knp=why",
  "mulu=always",
  "bgt=banget=very",
  "matiin=turn off",
  "jir/anjir=exclamation (drop it)",
  "wkwk=lol (drop it)",
  "drop=item drop",
  "world=Growtopia world",
  "pet=pet",
  "bux=currency"
].join(" ");

// server/discord/translate.ts
var deeplKey = "";
var deeplHost = "api-free.deepl.com";
function configureDeepL(key) {
  deeplKey = String(key || "").trim();
  deeplHost = deeplKey.endsWith(":fx") ? "api-free.deepl.com" : "api.deepl.com";
}

// server/discord/service.ts
var DEFAULT_CHANNEL_ID = "1575034325945024593";
var LINK_CODE_TTL_MS = 15 * 60 * 1e3;
function readConfig() {
  let raw = {};
  try {
    const file = import_node_path7.default.join(process.cwd(), "config", "discord.json");
    if (import_node_fs6.default.existsSync(file)) raw = JSON.parse(import_node_fs6.default.readFileSync(file, "utf8"));
  } catch (err) {
    console.warn("[Discord] config/discord.json tidak valid:", err instanceof Error ? err.message : String(err));
  }
  const str = (key, fallback = "") => {
    const env = process.env[key.toUpperCase()];
    if (typeof env === "string" && env.trim()) return env.trim();
    const value = raw[key];
    return typeof value === "string" && value.trim() ? value.trim() : fallback;
  };
  const publicBaseUrl = str("publicBaseUrl", "http://127.0.0.1:3000").replace(/\/+$/, "");
  const translateRaw = raw.translate && typeof raw.translate === "object" ? raw.translate : {};
  const configValue = (key) => {
    if (translateRaw[key] !== void 0) return translateRaw[key];
    const short = key.replace(/^translate/, "").replace(/^[A-Z]/, (c) => c.toLowerCase());
    return translateRaw[short];
  };
  const bool = (key, fallback) => {
    const env = process.env[key.toUpperCase()];
    const source = typeof env === "string" && env.trim() ? env.trim() : configValue(key);
    if (typeof source === "boolean") return source;
    if (typeof source === "string") return !/^(0|false|no|off)$/i.test(source.trim());
    return fallback;
  };
  const list = (key) => {
    const env = process.env[key.toUpperCase()];
    const source = typeof env === "string" && env.trim() ? env.trim() : configValue(key);
    if (Array.isArray(source)) return source.map((v) => String(v).trim()).filter(Boolean);
    if (typeof source === "string") return source.split(/[,\s]+/).map((v) => v.trim()).filter(Boolean);
    return [];
  };
  return {
    botToken: str("botToken"),
    clientId: str("clientId"),
    publicBaseUrl,
    redirectUri: str("redirectUri", `${publicBaseUrl}/discord/callback`),
    channelId: str("channelId", DEFAULT_CHANNEL_ID),
    rpcHeadChannelId: str("rpcHeadChannelId", ""),
    guildInvite: str("guildInvite", "https://discord.gg/magnolia"),
    translate: {
      enabled: bool("translateEnabled", true),
      target: str("translateTarget", "en").toLowerCase(),
      secondary: str("translateSecondary", "id").toLowerCase(),
      deeplKey: (str("deeplKey") || String(process.env.DEEPL_API_KEY || "")).trim(),
      debug: bool("translateDebug", false) || String(process.env.TRANSLATE_DEBUG || "") === "1",
      llm: readLlm(translateRaw),
      channels: list("translateChannels"),
      categories: list("translateCategories"),
      skipBots: !bool("translateBotMessages", false)
    }
  };
}
function readLlm(translateRaw) {
  const raw = translateRaw.llm && typeof translateRaw.llm === "object" ? translateRaw.llm : {};
  const pick2 = (key2, fallback = "") => {
    const value = raw[key2];
    return typeof value === "string" && value.trim() ? value.trim() : fallback;
  };
  const key = String(process.env.LLM_API_KEY || "").trim() || String(process.env.GEMINI_API_KEY || "").trim() || String(process.env.GROQ_API_KEY || "").trim() || pick2("key");
  let provider = (String(process.env.LLM_PROVIDER || "").trim() || pick2("provider")).toLowerCase();
  if (!provider && key) {
    if (key.startsWith("gsk_")) provider = "groq";
    else if (key.startsWith("AIza")) provider = "gemini";
    else provider = "openai";
  }
  const fallbacks = Array.isArray(raw.fallbacks) ? raw.fallbacks.filter((item) => item && typeof item === "object").map((item) => ({
    provider: String(item.provider || "").trim(),
    key: String(item.key || "").trim(),
    model: String(item.model || "").trim(),
    baseUrl: String(item.baseUrl || "").trim()
  })) : [];
  return {
    provider,
    key,
    model: String(process.env.LLM_MODEL || "").trim() || pick2("model"),
    baseUrl: String(process.env.LLM_BASE_URL || "").trim() || pick2("baseUrl"),
    fallbacks
  };
}
var config = readConfig();
configureDeepL(config.translate.deeplKey);
configureLlm(config.translate.llm);
var playerHeads = /* @__PURE__ */ new Map();
var playerHeadCanonical = /* @__PURE__ */ new Map();
var HEAD_CACHE_FILE = import_node_path7.default.join(process.cwd(), "data", "cache", "player-heads.json");
function loadStoredHeads() {
  try {
    if (!import_node_fs6.default.existsSync(HEAD_CACHE_FILE)) return;
    const raw = JSON.parse(import_node_fs6.default.readFileSync(HEAD_CACHE_FILE, "utf8"));
    for (const [key, b64] of Object.entries(raw || {})) {
      if (typeof b64 !== "string" || b64.length < 64) continue;
      const png = Buffer.from(b64, "base64");
      if (png.length < 64 || png.length > 512 * 1024) continue;
      playerHeadCanonical.set(key, png);
      for (const k of headKeys(key)) playerHeads.set(k, png);
    }
  } catch (err) {
    console.warn("[Discord] gagal memuat cache head:", err instanceof Error ? err.message : String(err));
  }
}
loadStoredHeads();
function headKeys(deviceKey) {
  const raw = deviceKey.replace(/^cid:/, "");
  return [.../* @__PURE__ */ new Set([deviceKey, raw, `cid:${raw}`])].filter(Boolean);
}
function getPlayerHead(deviceKey) {
  if (!deviceKey) return void 0;
  const raw = deviceKey.replace(/^cid:/, "");
  return playerHeads.get(deviceKey) || playerHeads.get(`cid:${raw}`) || playerHeads.get(raw);
}
var cachedApplicationId = config.clientId || null;
function discordConfig() {
  return config;
}
var GATEWAY_INTENTS = 1 | 512 | 32768;
var CHANNEL_PARENT_TTL_MS = 10 * 60 * 1e3;

// server/discord/rpc-assets.ts
var import_node_crypto = __toESM(require("node:crypto"));
var DISCORD_API = "https://discord.com/api/v10";
var MAX_ASSETS = 120;
var assetKeyByHash = /* @__PURE__ */ new Map();
var pendingByHash = /* @__PURE__ */ new Map();
var knownKeys = null;
var assetLimitReached = false;
function headHash(png) {
  return import_node_crypto.default.createHash("sha256").update(png).digest("hex");
}
function assetKeyForHash(hash) {
  return `magnolia_head_${hash.slice(0, 16)}`;
}
function rpcHeadAssetsExhausted() {
  return assetLimitReached;
}
function getCachedRpcHeadAsset(png) {
  if (!png) return null;
  return assetKeyByHash.get(headHash(png)) || null;
}
async function listAssetKeys() {
  if (knownKeys) return knownKeys;
  const cfg = discordConfig();
  knownKeys = /* @__PURE__ */ new Set();
  if (!cfg.botToken || !cfg.clientId) return knownKeys;
  try {
    const res = await fetch(`${DISCORD_API}/applications/${cfg.clientId}/assets`, {
      headers: { Authorization: `Bot ${cfg.botToken}` }
    });
    if (res.ok) {
      const list = await res.json();
      for (const asset of list) {
        if (asset?.key) knownKeys.add(asset.key);
      }
    }
  } catch {
  }
  return knownKeys;
}
async function uploadHeadAsset(png, hash, key) {
  const cfg = discordConfig();
  if (!cfg.botToken || !cfg.clientId) return null;
  if (assetLimitReached) return null;
  const keys = await listAssetKeys();
  if (keys.has(key)) {
    assetKeyByHash.set(hash, key);
    return key;
  }
  if (keys.size >= MAX_ASSETS) {
    assetLimitReached = true;
    console.warn(`[Discord RPC] asset limit reached (${keys.size}); using app logo from now on`);
    return null;
  }
  try {
    const presign = await fetch(`${DISCORD_API}/applications/${cfg.clientId}/assets/upload`, {
      method: "POST",
      headers: { Authorization: `Bot ${cfg.botToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ filename: `head-${hash.slice(0, 12)}.png`, file_size: png.length })
    });
    if (!presign.ok) {
      console.warn(`[Discord RPC] asset presign HTTP ${presign.status}`);
      return null;
    }
    const upload = await presign.json();
    if (!upload.upload_url || !upload.upload_filename) return null;
    const put = await fetch(upload.upload_url, {
      method: "PUT",
      headers: { "Content-Type": "image/png" },
      body: new Blob([png], { type: "image/png" })
    });
    if (!put.ok) {
      console.warn(`[Discord RPC] asset upload HTTP ${put.status}`);
      return null;
    }
    const created = await fetch(`${DISCORD_API}/applications/${cfg.clientId}/assets`, {
      method: "POST",
      headers: { Authorization: `Bot ${cfg.botToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ key, upload_filename: upload.upload_filename })
    });
    if (created.ok || created.status === 400) {
      keys.add(key);
      assetKeyByHash.set(hash, key);
      return key;
    }
    console.warn(`[Discord RPC] asset create HTTP ${created.status}`);
  } catch (err) {
    console.warn("[Discord RPC] head asset upload failed:", err instanceof Error ? err.message : String(err));
  }
  return null;
}
async function ensureRpcHeadAsset(png) {
  if (!png) return null;
  const hash = headHash(png);
  const cached = assetKeyByHash.get(hash);
  if (cached) return cached;
  const pending = pendingByHash.get(hash);
  if (pending) return pending;
  const key = assetKeyForHash(hash);
  const job = uploadHeadAsset(png, hash, key).finally(() => pendingByHash.delete(hash));
  pendingByHash.set(hash, job);
  return job;
}

// server/discord/rpc.ts
var OP_FRAME = 1;
var RPC_LARGE_IMAGE = "magnolia_logo";
var RPC_BUTTON_URL = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
var RPC_DISCORD_URL = "https://discord.gg/rSyHNwqEE";
var activityStartedAt = /* @__PURE__ */ new Map();
var context = null;
var socket = null;
var readBuffer = Buffer.alloc(0);
var handshakeDone = false;
var lastActivityJson = "";
var rpcHeadUploadTried = /* @__PURE__ */ new Set();
var activitySending = false;
function writeFrame(op, payload) {
  if (!socket || socket.destroyed || !socket.writable) return;
  const json = Buffer.from(JSON.stringify(payload));
  const header = Buffer.alloc(8);
  header.writeUInt32LE(op, 0);
  header.writeUInt32LE(json.length, 4);
  try {
    socket.write(Buffer.concat([header, json]));
  } catch {
  }
}
function sessionIsLocal(session) {
  try {
    const socket2 = session.peer?.ws?._socket;
    const ip = String(socket2?.remoteAddress || "");
    return ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
  } catch {
    return false;
  }
}
function latestSession() {
  if (!context) return null;
  const preferred = String(process.env.DISCORD_RPC_PLAYER || "").trim().toLowerCase();
  let first = null;
  let localLatest = null;
  for (const session of context.sessions) {
    if (!session?.account) continue;
    if (!session.account.discordId) continue;
    if (!first) first = session;
    const name = String(session.account.name || "").toLowerCase();
    const growId = String(session.account.growId || "").toLowerCase();
    if (preferred && (name === preferred || growId === preferred)) return session;
    if (sessionIsLocal(session)) localLatest = session;
  }
  return localLatest || first;
}
function presenceActivity() {
  const session = latestSession();
  if (!session) return null;
  const world = session.world?.name || "World Select";
  const name = session.account.name || "Growtopian";
  const level = Number(session.account.progression?.level) || 1;
  const players = context?.sessions.size || 1;
  const head = getPlayerHead(session.account.deviceKey) || getPlayerHead(session.peer.clientDeviceId || "");
  const headAsset = getCachedRpcHeadAsset(head);
  if (head && !headAsset && !rpcHeadAssetsExhausted()) {
    const headKey = headHash(head);
    if (!rpcHeadUploadTried.has(headKey)) {
      if (rpcHeadUploadTried.size > 500) rpcHeadUploadTried.clear();
      rpcHeadUploadTried.add(headKey);
      void ensureRpcHeadAsset(head).then((attempted) => {
        if (!attempted) return;
        lastActivityJson = "";
        sendActivity();
      });
    }
  }
  let startedAt = activityStartedAt.get(session.account.userId);
  if (!startedAt) {
    startedAt = Date.now();
    activityStartedAt.set(session.account.userId, startedAt);
  }
  return {
    name: "Magnolia Growtopia",
    type: 0,
    details: `World: ${world}`.slice(0, 128),
    state: `Playing as ${name} \u2022 Level ${level} \u2022 ${players} online`.slice(0, 128),
    assets: { large_image: headAsset || RPC_LARGE_IMAGE, large_text: name, large_url: RPC_BUTTON_URL },
    details_url: RPC_BUTTON_URL,
    state_url: RPC_BUTTON_URL,
    timestamps: { start: startedAt },
    party: { id: "magnolia-server", size: [players, Math.max(players, 100)] },
    buttons: [{ label: "Join Server", url: RPC_BUTTON_URL }, { label: "Discord", url: RPC_DISCORD_URL }],
    instance: false
  };
}
function sendActivity() {
  if (!handshakeDone) return;
  if (activitySending) return;
  activitySending = true;
  try {
    writeActivityFrame();
  } finally {
    activitySending = false;
  }
}
function writeActivityFrame() {
  const activity = presenceActivity();
  const key = JSON.stringify(activity);
  if (key === lastActivityJson) return;
  lastActivityJson = key;
  writeFrame(OP_FRAME, {
    cmd: "SET_ACTIVITY",
    args: { pid: process.pid, activity },
    nonce: import_node_crypto2.default.randomUUID()
  });
}
function refreshLocalDiscordRpc(ctx) {
  if (ctx) context = ctx;
  sendActivity();
}

// server/database/context.ts
var import_node_fs7 = __toESM(require("node:fs"));
var import_node_path8 = __toESM(require("node:path"));
function replayOpenTileStates(session, world, nowMs, radiusTiles = 0) {
  let sent = 0;
  const centerX = Math.floor((session.x + 10) / 32);
  const centerY = Math.floor((session.y + 15) / 32);
  for (let i = 0; i < world.tiles.length; i++) {
    const tile = world.tiles[i];
    if ((tile.flags & TILE_FLAG_OPEN) === 0) continue;
    if (radiusTiles > 0) {
      const tx = i % world.width;
      const ty = Math.floor(i / world.width);
      if (Math.abs(tx - centerX) > radiusTiles || Math.abs(ty - centerY) > radiusTiles) continue;
    }
    session.peer.sendPacket(
      0,
      makeTileUpdatePacket(i % world.width, Math.floor(i / world.width), tile, nowMs),
      true
    );
    sent++;
  }
  return sent;
}
var ServerContext = class {
  itemsDb;
  rootDir;
  itemIcons;
  dataStoreDir;
  playersFile;
  worldsFile;
  accounts = /* @__PURE__ */ new Map();
  accountsByDevice = /* @__PURE__ */ new Map();
  worlds = /* @__PURE__ */ new Map();
  sessions = /* @__PURE__ */ new Set();
  nextUserId = 1001;
  nextNetId = 1;
  dirty = false;
  ranks;
  saveTimer = null;
  worldSaveTimer = null;
  playersSaveTimer = null;
  constructor(itemsDb, rootDir) {
    this.itemIcons = new ItemIconRenderer(itemsDb, rootDir);
    this.ranks = new RankService(rootDir);
    this.itemsDb = itemsDb;
    this.rootDir = rootDir;
    this.dataStoreDir = process.env.DATA_STORE_DIR ? import_node_path8.default.resolve(process.env.DATA_STORE_DIR) : import_node_path8.default.join(rootDir, "data_store");
    this.playersFile = import_node_path8.default.join(this.dataStoreDir, "players.json");
    this.worldsFile = import_node_path8.default.join(this.dataStoreDir, "worlds.json");
    import_node_fs7.default.mkdirSync(this.dataStoreDir, { recursive: true });
    if (import_node_fs7.default.existsSync(this.worldsFile) && !import_node_fs7.default.existsSync(this.worldsFile + ".pre-world-policy.bak"))
      import_node_fs7.default.copyFileSync(this.worldsFile, this.worldsFile + ".pre-world-policy.bak");
    for (const file of [this.playersFile, this.worldsFile]) {
      if (import_node_fs7.default.existsSync(file) && !import_node_fs7.default.existsSync(file + ".pre-original-items.bak"))
        import_node_fs7.default.copyFileSync(file, file + ".pre-original-items.bak");
    }
    this.loadPersistentState();
    const modTimer = setInterval(() => expireMods(this), 250);
    modTimer.unref();
    this.saveTimer = setInterval(() => {
      if (this.dirty) {
        this.savePersistentState();
      }
    }, 15e3);
    if (this.saveTimer.unref) this.saveTimer.unref();
  }
  loadPersistentState() {
    try {
      if (import_node_fs7.default.existsSync(this.playersFile)) {
        const rawPlayers = JSON.parse(import_node_fs7.default.readFileSync(this.playersFile, "utf8"));
        if (!Array.isArray(rawPlayers)) throw new Error("players.json must be an array");
        if (Array.isArray(rawPlayers)) {
          for (const raw of rawPlayers) {
            if (!raw || typeof raw.name !== "string" || !raw.name || !Number.isSafeInteger(raw.userId) || raw.userId <= 0) throw new Error("Invalid player record");
            if (this.accounts.has(raw.name.toLowerCase()) || this.findAccountByUserId(raw.userId)) throw new Error("Duplicate player identity");
            const acct = normalizeAccount(raw);
            const unavailable = acct.inventory.filter((slot) => !this.itemsDb.get(slot.itemId));
            acct.inventory = acct.inventory.filter((slot) => !!this.itemsDb.get(slot.itemId));
            acct.unavailableInventory = [...acct.unavailableInventory || [], ...unavailable];
            this.ranks.apply(acct);
            this.accounts.set(acct.name.toLowerCase(), acct);
            if (acct.isGuest && acct.deviceKey) {
              this.accountsByDevice.set(acct.deviceKey, acct);
            }
            if (acct.userId >= this.nextUserId) {
              this.nextUserId = acct.userId + 1;
            }
          }
        }
      }
    } catch (err) {
      throw new Error("Refusing startup: players.json cannot be loaded", { cause: err });
    }
    try {
      if (import_node_fs7.default.existsSync(this.worldsFile)) {
        const rawWorlds = JSON.parse(import_node_fs7.default.readFileSync(this.worldsFile, "utf8"));
        if (!Array.isArray(rawWorlds)) throw new Error("worlds.json must be an array");
        if (Array.isArray(rawWorlds)) {
          for (const rw of rawWorlds) {
            if (!rw || typeof rw.name !== "string" || !rw.name) throw new Error("Invalid world record");
            if (!isPlayableWorldName(rw.name)) continue;
            const world = hydrateWorldFromDisk(rw);
            for (const tile of world.tiles) {
              if (tile.fg && !this.itemsDb.get(tile.fg)) {
                tile.fg = 0;
                tile.extra = void 0;
                tile.damage = 0;
                tile.flags = 0;
              }
              if (tile.bg && !this.itemsDb.get(tile.bg)) tile.bg = 0;
              if (tile.fg === 3270 && (tile.flags & 64) !== 0) {
                tile.flags &= ~64;
                this.dirty = true;
              }
              if (tile.fg && PORTRAIT_IDS2.has(tile.fg) && tile.extra?.kind === "portrait") {
                if (normalizePortraitSlots(this.itemsDb, tile.extra)) this.dirty = true;
              }
            }
            world.objects = world.objects.filter((obj) => !!this.itemsDb.get(obj.itemId));
            renumberDropUids(world);
            this.worlds.set(world.name.toUpperCase(), world);
          }
        }
      }
    } catch (err) {
      throw new Error("Refusing startup: worlds.json cannot be loaded", { cause: err });
    }
    if (!this.worlds.has("START")) {
      this.worlds.set("START", generateFreshWorld("START"));
    }
  }
  atomicWriteJson(targetFile, payload) {
    const tmp = `${targetFile}.tmp-${process.pid}`;
    const json = JSON.stringify(payload);
    const fd = import_node_fs7.default.openSync(tmp, "w", 384);
    try {
      import_node_fs7.default.writeFileSync(fd, json);
      import_node_fs7.default.fsyncSync(fd);
    } finally {
      import_node_fs7.default.closeSync(fd);
    }
    try {
      if (import_node_fs7.default.existsSync(targetFile)) import_node_fs7.default.copyFileSync(targetFile, targetFile + ".bak");
    } catch {
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        import_node_fs7.default.renameSync(tmp, targetFile);
        return;
      } catch (err) {
        const code = err?.code;
        if (code !== "EPERM" && code !== "EACCES" && code !== "EBUSY") throw err;
        if (attempt === 4) {
          import_node_fs7.default.writeFileSync(targetFile, json);
          try {
            import_node_fs7.default.unlinkSync(tmp);
          } catch {
          }
          return;
        }
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * (attempt + 1));
      }
    }
  }
  savePlayersNow() {
    try {
      const sanitized = Array.from(this.accounts.values()).map((acc) => ({
        ...acc,
        inventory: acc.inventory.filter((s) => s.itemId !== 5640)
      }));
      this.atomicWriteJson(this.playersFile, sanitized);
    } catch (err) {
      this.dirty = true;
      throw new Error("Player save failed; mutation was not acknowledged", { cause: err });
    }
  }
  /**
   * Persist worlds.json shortly after a change players expect to survive a relog
   * (gate open/shut, door state, ...). The 15s autosave is too slow when somebody
   * opens a gate and immediately rejoins the world.
   */
  requestWorldSave(delayMs = 600) {
    this.dirty = true;
    if (this.worldSaveTimer) return;
    this.worldSaveTimer = setTimeout(() => {
      this.worldSaveTimer = null;
      if (this.dirty) this.savePersistentState();
    }, Math.max(0, delayMs));
    if (this.worldSaveTimer.unref) this.worldSaveTimer.unref();
  }
  /**
   * Coalesce frequent small player mutations (gem pickups) into one disk write.
   * Writing players.json synchronously on every gem made walking over a pile
   * stutter; the 15s autosave alone is too slow if the server exits right after.
   */
  requestPlayersSave(delayMs = 1500) {
    this.dirty = true;
    if (this.playersSaveTimer) return;
    this.playersSaveTimer = setTimeout(() => {
      this.playersSaveTimer = null;
      if (this.dirty) this.savePlayersNow();
    }, Math.max(0, delayMs));
    if (this.playersSaveTimer.unref) this.playersSaveTimer.unref();
  }
  savePersistentState() {
    this.savePlayersNow();
    try {
      this.atomicWriteJson(
        this.worldsFile,
        Array.from(this.worlds.values()).map((w) => serializeWorldForDisk(w))
      );
      this.dirty = false;
    } catch (err) {
      console.warn("[ServerContext] Failed saving worlds.json:", err);
    }
  }
  getStats() {
    return {
      onlinePlayers: this.sessions.size,
      registeredAccounts: this.accounts.size,
      loadedWorlds: this.worlds.size,
      itemsCount: this.itemsDb.items.size
    };
  }
  findAccountByUserId(userId) {
    for (const a of this.accounts.values()) {
      if (a.userId === userId) return a;
    }
    return void 0;
  }
  findSessionByNameGlobal(name) {
    const q = name.trim().toLowerCase();
    if (!q) return void 0;
    const sessions = [...this.sessions];
    const exact = sessions.find((s) => s.account.name.toLowerCase() === q);
    if (exact) return exact;
    const matches = sessions.filter((s) => s.account.name.toLowerCase().startsWith(q));
    return matches.length === 1 ? matches[0] : void 0;
  }
  findOnlineSessionByName(name) {
    return this.findSessionByNameGlobal(name);
  }
  getOrCreateWorld(rawName) {
    const destination = worldDestination(rawName);
    if (destination.kind !== "world") throw new Error("Invalid world creation request");
    const clean = destination.name;
    let w = this.worlds.get(clean);
    if (!w) {
      w = generateFreshWorld(clean);
      this.worlds.set(clean, w);
      this.dirty = true;
    }
    return w;
  }
  findMainDoorPixel(world) {
    for (let i = 0; i < world.tiles.length; i++) {
      if (world.tiles[i].fg === 6) {
        const tx = i % world.width;
        const ty = Math.floor(i / world.width);
        return { x: tx * 32, y: ty * 32 };
      }
    }
    return { x: 48 * 32, y: 36 * 32 };
  }
  sendInventory(session, syncLocalClothes = true) {
    if (!session.world) {
      session.account.inventory = session.account.inventory.filter((s) => s.itemId !== 5640);
    }
    session.peer.sendPacket(
      0,
      makeInventoryPacket(session.account.backpackSize, session.account.inventory),
      true
    );
    if (syncLocalClothes && session.world && session.netId > 0) {
      session.peer.sendPacket(0, buildSetClothingPacket(session, this.itemsDb, false), true);
    }
  }
  giveInventoryItem(session, itemId, qty, syncClient = true, persistNow = true) {
    if (!Number.isSafeInteger(qty) || qty <= 0 || itemId <= 0 || itemId === 6 || !this.itemsDb.get(itemId)) return 0;
    const inv = session.account.inventory;
    let slot = inv.find((s) => s.itemId === itemId);
    let added = 0;
    if (slot) {
      const room = Math.max(0, 200 - slot.count);
      added = Math.min(qty, room);
      slot.count += added;
    } else if (inv.length < session.account.backpackSize) {
      added = Math.min(200, qty);
      slot = { itemId, count: added, equipped: false };
      inv.push(slot);
    }
    if (added > 0) {
      this.dirty = true;
      if (persistNow) this.savePlayersNow();
      if (syncClient) {
        if (session.world) {
          session.peer.sendPacket(0, makeModifyInventoryPacket(itemId, added, 0), true);
          sendSidebarHudState(this, session);
        } else {
          this.sendInventory(session, false);
        }
      }
    }
    return added;
  }
  consumeInventoryItem(session, itemId, qty, sendModifyPacket = true, persistNow = true) {
    const idx = session.account.inventory.findIndex((s) => s.itemId === itemId && s.count >= qty);
    if (idx === -1) return false;
    const slot = session.account.inventory[idx];
    const wasEquipped = !!slot.equipped;
    slot.count -= qty;
    if (slot.count <= 0 && itemId !== 18 && itemId !== 32) {
      session.account.inventory.splice(idx, 1);
    } else if (slot.count <= 0) {
      slot.count = 1;
    }
    this.dirty = true;
    if (persistNow) this.savePlayersNow();
    if (sendModifyPacket) {
      if (session.world) {
        session.peer.sendPacket(0, makeModifyInventoryPacket(itemId, 0, qty), true);
      } else {
        this.sendInventory(session, false);
      }
    }
    if (wasEquipped && slot.count <= 0) {
      if (session.world) {
        broadcastSetClothing(session.world, session, this.itemsDb, false);
        this.sendCharacterState(session);
      } else {
        notifyRenderWorldDirty(null, session.account.userId);
      }
    }
    return true;
  }
  buildRiftPackets(session) {
    const equipped = new Set(
      session.account.inventory.filter((i) => i.equipped && i.count > 0).map((i) => i.itemId)
    );
    const packets = [];
    if (equipped.has(10424)) {
      packets.push(
        makeVariantPacket(
          [
            "OnRiftCape",
            { type: "u32", value: 51 },
            { type: "u32", value: 3797478143 },
            { type: "u32", value: 3797478143 },
            { type: "u32", value: 2117174015 },
            { type: "u32", value: 2117174015 },
            { type: "i32", value: 10 }
          ],
          session.netId
        )
      );
    }
    if (equipped.has(11478)) {
      packets.push(
        makeVariantPacket(
          [
            "OnRiftWings",
            { type: "u32", value: 22e3 },
            { type: "u32", value: 3356909055 },
            { type: "u32", value: 723421695 },
            { type: "u32", value: 4282965247 },
            { type: "u32", value: 1059267327 },
            { type: "u32", value: 15 }
          ],
          session.netId
        )
      );
    }
    if (equipped.has(14086)) {
      packets.push(makeVariantPacket(["OnInfinityAura", { type: "i32", value: 1 }], session.netId));
    }
    return packets;
  }
  sendCharacterState(session) {
    const state = buildCharacterStateForSession(session, this.itemsDb);
    const pkt = makeSetCharacterStatePacket(state);
    const riftPkts = this.buildRiftPackets(session);
    session.peer.sendPacket(0, pkt, true);
    for (const rp of riftPkts) session.peer.sendPacket(0, rp, true);
    if (session.world) {
      for (const other of session.world.peers) {
        if (other !== session && canSeePlayer(other, session)) {
          other.peer.sendPacket(0, pkt, true);
          for (const rp of riftPkts) other.peer.sendPacket(0, rp, true);
        }
      }
    }
  }
  syncWorldPeersForJoiner(session) {
    const world = session.world;
    if (!world) return;
    for (const other of world.peers) {
      if (other === session) continue;
      if (!canSeePlayer(session, other)) continue;
      OnSpawn(session, other, false);
      session.peer.sendPacket(0, makeSetCharacterStatePacket(buildCharacterStateForSession(other, this.itemsDb)), true);
      session.peer.sendPacket(0, buildSetClothingPacket(other, this.itemsDb, false), true);
      session.peer.sendPacket(
        0,
        makeVariantPacket(["OnChangeSkin", { type: "u32", value: effectiveSkin(other.account, !!other.invis) >>> 0 }], other.netId),
        true
      );
      for (const rp of this.buildRiftPackets(other)) {
        session.peer.sendPacket(0, rp, true);
      }
      if (other.lastIconStatePacket) {
        session.peer.sendPacket(0, other.lastIconStatePacket, true);
      }
    }
    for (const other of world.peers) {
      if (other === session) continue;
      if (!canSeePlayer(other, session)) continue;
      OnSpawn(other, session, false);
      other.peer.sendPacket(0, makeSetCharacterStatePacket(buildCharacterStateForSession(session, this.itemsDb)), true);
    }
    for (const other of world.peers) {
      if (other === session) continue;
      if (!canSeePlayer(session, other)) continue;
      OnTalkBubble(session, other.netId, displayName(other), 1);
    }
  }
  schedulePostSpawnSkinSync(session, expectedWorld, expectedNetId) {
    const stillJoined = () => session.world === expectedWorld && session.netId === expectedNetId && this.sessions.has(session);
    const synchronizeRemoteOutfits = () => {
      if (!stillJoined()) return;
      const joinerRifts = this.buildRiftPackets(session);
      for (const p of expectedWorld.peers) {
        if (p === session || p.world !== expectedWorld || !this.sessions.has(p)) continue;
        p.peer.sendPacket(0, buildSetClothingPacket(session, this.itemsDb, false), true);
        for (const rp of joinerRifts) p.peer.sendPacket(0, rp, true);
        session.peer.sendPacket(0, buildSetClothingPacket(p, this.itemsDb, false), true);
        session.peer.sendPacket(0, makeVariantPacket(["OnChangeSkin", { type: "u32", value: effectiveSkin(p.account, !!p.invis) >>> 0 }], p.netId), true);
        for (const rp of this.buildRiftPackets(p)) session.peer.sendPacket(0, rp, true);
      }
    };
    const first = setTimeout(() => {
      if (!stillJoined()) return;
      this.sendCharacterState(session);
      synchronizeRemoteOutfits();
    }, 180);
    first.unref();
    for (const delay of [1e3, 3e3]) {
      const timer = setTimeout(synchronizeRemoteOutfits, delay);
      timer.unref();
    }
  }
  exitToWorldSelect(session) {
    this.leaveCurrentWorld(session);
    RequestWorldSelectMenu(session, this.worlds);
  }
  /**
   * AstroVerse cant_enter() (WorldInfo.h:15887): a failed WORLD SELECT join answers
   * OnFailedToEnterWorld so the client can drop back to the menu, while a failed DOOR
   * jump answers the door freeze/zoom dance plus a console line. Sending
   * OnFailedToEnterWorld on a door leaves the client's "Entering world" box up forever.
   */
  cantEnter(session, message, fromDoor) {
    console.log(`[door] cant_enter ${session.account.name} door=${fromDoor} "${message}"`);
    const netId = session.netId;
    if (fromDoor) {
      session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, 250), true);
      session.peer.sendPacket(0, makeVariantPacket(["OnZoomCamera", { type: "f32", value: 1e4 }, { type: "i32", value: 1e3 }], -1, 250), true);
      session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], netId, 250), true);
    } else {
      session.peer.sendPacket(0, makeVariantPacket(["OnFailedToEnterWorld"]), true);
    }
    OnConsoleMessage(session, message);
  }
  joinWorld(session, rawWorldName, opts) {
    const fromDoor = opts?.fromDoor === true;
    session.account.lastSeen = Date.now();
    const destination = worldDestination(rawWorldName);
    if (destination.kind === "exit") {
      this.exitToWorldSelect(session);
      return;
    }
    if (destination.kind === "invalid") {
      this.cantEnter(session, destination.reason, fromDoor);
      return;
    }
    const world = this.getOrCreateWorld(destination.name);
    if (!hasPermission(session.account, "moderate") && (world.worldBans?.[String(session.account.userId)] || 0) > Date.now()) {
      this.cantEnter(session, `You are temporarily banned from ${world.name}.`, fromDoor);
      return;
    }
    const minLevel = world.entryLevel ?? 1;
    if (minLevel > 1 && world.ownerUserId !== session.account.userId && !hasPermission(session.account, "moderate") && progression(session.account).level < minLevel) {
      this.cantEnter(session, `\`4You need to be at least Level ${minLevel} to enter ${world.name}!\`\``, fromDoor);
      return;
    }
    const doorId = String(opts?.doorId || "").trim().toUpperCase();
    const spawn = (doorId ? this.findDoorPixelById(world, doorId) : null) ?? this.findMainDoorPixel(world);
    if (world === session.world) {
      this.warpWithinWorld(session, spawn.x, spawn.y);
      return;
    }
    this.leaveCurrentWorld(session);
    this.enterWorldAtPixel(session, world, spawn.x, spawn.y, opts?.entrySfx || "audio/door_open.wav", true);
  }
  /**
   * AstroVerse door use (Server/server_pool.h:991-1210): "WORLD" enters that world at its
   * white door, "WORLD:ID" enters at the door carrying that ID, ":ID" targets the current
   * world and an empty destination re-enters this world at the white door.
   */
  travelThroughDoor(session, rawDestination) {
    const destination = String(rawDestination || "").trim().toUpperCase();
    console.log(`[door] travel ${session.account.name} dest="${destination}" from @${session.world?.name ?? "-"}`);
    if (!destination) {
      const here = session.world;
      if (!here) return;
      const spawn = this.findMainDoorPixel(here);
      this.warpWithinWorld(session, spawn.x, spawn.y);
      return;
    }
    if (destination === "EXIT") {
      this.exitToWorldSelect(session);
      return;
    }
    const colon = destination.indexOf(":");
    const worldName = colon >= 0 ? destination.slice(0, colon) : destination;
    const doorId = colon >= 0 ? destination.slice(colon + 1) : "";
    if (!worldName) {
      const world = session.world;
      if (!world) return;
      const spawn = this.findDoorPixelById(world, doorId) ?? this.findMainDoorPixel(world);
      this.warpWithinWorld(session, spawn.x, spawn.y);
      return;
    }
    this.joinWorld(session, worldName, { doorId, entrySfx: "audio/door_open.wav", fromDoor: true });
  }
  /** First door (or portal) in `world` whose saved Door ID matches, in pixels. */
  findDoorPixelById(world, doorId) {
    const id = String(doorId || "").trim().toUpperCase();
    if (!id) return null;
    for (let i = 0; i < world.tiles.length; i++) {
      const tile = world.tiles[i];
      if (!tile || !tile.fg) continue;
      const def = this.itemsDb.get(tile.fg);
      const isMarker = def?.isPathMarker === true;
      if (tile.fg !== 6 && !isMarker && !def?.isDoor) continue;
      const extra = tile.extra;
      if (!extra) continue;
      const savedId = extra.kind === "door" ? String(extra.id || "") : extra.kind === "sign" && isMarker ? String(extra.id || "") : "";
      if (savedId.trim().toUpperCase() === id) {
        return { x: i % world.width * 32, y: Math.floor(i / world.width) * 32 };
      }
    }
    return null;
  }
  /**
   * Teleport inside the current world without reloading it: AstroVerse WorldInfo.h:17151-17175
   * (door already in this world) with the 250 ms door delay used by server_pool.h:1209.
   *   OnSetFreezeState(netID, 250, 1) -> OnSetPos(250) -> Positioned(door_open.wav, 250)
   *   -> OnZoomCamera(250) -> OnSetFreezeState(netID, 250, 0)
   * Freeze state 1 is the plain "frozen" value; state 2 is the world-loading freeze and
   * leaves the client's "Entering world" box on screen, so it must never be used here.
   */
  warpWithinWorld(session, x, y) {
    const world = session.world;
    if (!world) return;
    console.log(`[door] warp ${session.account.name} @${world.name} -> ${Math.floor(x / 32)},${Math.floor(y / 32)}`);
    session.x = x;
    session.y = y;
    session.lastSafeX = x;
    session.lastSafeY = y;
    session.warpUntil = Date.now() + 1500;
    session.doorGraceUntil = Date.now() + 1200;
    const netId = session.netId;
    const doorDelay = 250;
    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, doorDelay), true);
    session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x, y }], netId, doorDelay), true);
    session.peer.sendPacket(0, makeVariantPacket(["OnZoomCamera", { type: "f32", value: 1e4 }, { type: "i32", value: 1e3 }], -1, doorDelay), true);
    for (const p of world.peers) {
      if (p === session) continue;
      p.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x, y }], netId), true);
    }
    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], netId, doorDelay), true);
  }
  moveToWorld(session, world, x, y) {
    if (!isPlayableWorldName(world.name)) return;
    this.leaveCurrentWorld(session);
    this.enterWorldAtPixel(session, world, x, y, "audio/teleport.wav", false);
  }
  enterWorldAtPixel(session, world, x, y, entrySfx, announceEntry) {
    for (const other of Array.from(this.sessions)) {
      if (other === session || other.account.userId !== session.account.userId) continue;
      const otherWorld = other.world;
      if (otherWorld) {
        otherWorld.peers.delete(other);
        other.world = null;
        broadcastOnRemove(otherWorld, other);
        notifyRenderWorldDirty(otherWorld.name, other.account.userId);
      }
      this.sessions.delete(other);
    }
    session.world = world;
    session.hp = 100;
    session.lastHazardHitAt = 0;
    session.lastHazardRegenAt = 0;
    session.respawnUntil = 0;
    session.respawnGeneration = (session.respawnGeneration || 0) + 1;
    session.x = x;
    session.y = y;
    session.netId = this.nextNetId++;
    world.peers.add(session);
    console.log(`[door] enter ${session.account.name} @${world.name} netId=${session.netId} px=${x},${y} sfx=${entrySfx}`);
    traceMark(`ENTER ${session.account.name} @${world.name} netId=${session.netId} px=${x},${y}`);
    refreshLocalDiscordRpc(this);
    session.account.recentWorlds = [
      world.name,
      ...(session.account.recentWorlds || []).filter((n) => n !== world.name)
    ].slice(0, 8);
    session.dropMapIndex = new Map(world.objects.map((o, i) => [o.uid, i]));
    session.dropUidAlias = void 0;
    session.dropUidPrefix = void 0;
    session.takenDropUids = void 0;
    session.peer.sendPacket(
      0,
      makeWorldMapPacket(
        world.name,
        world.width,
        world.height,
        world.tiles,
        // Saved drops travel inside the map itself: the client creates them with the world and
        // they are painted by the drop pass with a zero timer, i.e. already lying on the floor
        // (no spawn packet, no object_spawn2.wav, no pop-in).
        world.objects,
        world.lastObjectUid,
        world.weatherId,
        Date.now()
      ),
      true
    );
    console.log(`[enter] map sent @${world.name} ${world.width}x${world.height} tiles=${world.tiles.length} objects=${world.objects.length}`);
    console.log(`[diag] enter ${session.account.name} world=${world.name} netId=${session.netId} pos=${Math.floor(session.x)},${Math.floor(session.y)}`);
    const spawnAfterMap = setTimeout(() => {
      if (session.world !== world) return;
      console.log(`[enter] spawn tick @${world.name}`);
      OnSpawn(session, session, true);
      session.peer.sendPacket(
        0,
        makeVariantPacket(
          ["SetRespawnPos", { type: "i32", value: respawnTileIndex(world, session.x, session.y) }],
          session.netId
        ),
        true
      );
      console.log(`[door] spawn sent ${session.account.name} @${world.name}`);
      this.sendInventory(session, false);
      this.syncWorldPeersForJoiner(session);
      const stateAfterSpawn = setTimeout(() => {
        if (session.world !== world) return;
        broadcastSetClothing(world, session, this.itemsDb, false);
        this.schedulePostSpawnSkinSync(session, world, session.netId);
        OnSetBux(session);
        this.sendCharacterState(session);
        if (!session.invis) broadcastPositionedSfx(world, session.netId, entrySfx, 250, session);
        const lateClothingSync = setTimeout(() => {
          if (session.world !== world) return;
          session.peer.sendPacket(0, buildSetClothingPacket(session, this.itemsDb, false), true);
        }, 260);
        if (lateClothingSync.unref) lateClothingSync.unref();
      }, 80);
      if (stateAfterSpawn.unref) stateAfterSpawn.unref();
    }, 80);
    if (spawnAfterMap.unref) spawnAfterMap.unref();
    session.pendingOpenTileReplay = true;
    setTimeout(() => {
      if (session.world !== world || !session.pendingOpenTileReplay) return;
      session.pendingOpenTileReplay = false;
      try {
        replayOpenTileStates(session, world, Date.now());
      } catch {
      }
    }, 1500);
    let ticks = 0;
    const syncTimer = setInterval(() => {
      ticks++;
      if (session.world !== world || ticks > 12) {
        clearInterval(syncTimer);
        return;
      }
      try {
        replayOpenTileStates(session, world, Date.now(), 18);
      } catch {
        clearInterval(syncTimer);
      }
    }, 700);
    if (syncTimer.unref) syncTimer.unref();
    const hudAfterState = setTimeout(() => {
      if (session.world !== world) return;
      sendSidebarHudState(this, session);
    }, 500);
    if (hudAfterState.unref) hudAfterState.unref();
    if (session.account.billboard?.show && session.account.billboard.itemId) {
      broadcastBillboardChange(world, session);
    }
    for (const p of world.peers) {
      if (p !== session && p.account.billboard?.show && p.account.billboard.itemId) {
        OnBillboardChange(session, p);
      }
    }
    logCctvEvent(world, session, "entered");
    for (const peer of world.peers) recordProgress(this, peer, void 0, 0);
    if (announceEntry && !isHiddenStaff(session) && !session.invis) {
      const owner = world.ownerUserId ? this.findAccountByUserId(world.ownerUserId) : void 0;
      const worldMods = [];
      let hasJam226 = false;
      let hasJam1276 = false;
      let hasJam1278 = false;
      let hasJam4884 = false;
      let hasJam4992 = false;
      for (const t of world.tiles) {
        if ((t.flags & TILE_FLAG_OPEN) === 0) continue;
        if (t.fg === 226) hasJam226 = true;
        else if (t.fg === 1276) hasJam1276 = true;
        else if (t.fg === 1278) hasJam1278 = true;
        else if (t.fg === 4884) hasJam4884 = true;
        else if (t.fg === 4992) hasJam4992 = true;
      }
      if (hasJam226) worldMods.push("`4JAMMED``");
      if (hasJam1276) worldMods.push("`2NOPUNCH``");
      if (hasJam1278) worldMods.push("`2IMMUNE``");
      if (hasJam4884) worldMods.push("`2NOWAR``");
      if (hasJam4992) worldMods.push("`2ANTIGRAVITY``");
      if (world.disableMusicBlocks) worldMods.push("`6NOMUSIC``");
      if (world.royalSilence) worldMods.push("`6SILENCED``");
      if (world.royalRainbows) worldMods.push("`6RAINBOWS``");
      if (world.entryLevel && world.entryLevel > 0) worldMods.push(`\`2LVL ${world.entryLevel}\`\``);
      if (world.worldCategory) worldMods.push(`\`6${world.worldCategory}\`\``);
      const modsText = worldMods.length > 0 ? `\`0[\`\`${worldMods.join(", ")}\`0]\`\` ` : "";
      const otherCount = world.peers.size - 1;
      OnConsoleMessage(
        session,
        `World \`w${world.name}\`\` ${modsText}entered.  There are \`w${otherCount}\`\` other people here, \`w${this.sessions.size}\`\` online.`
      );
      if (world.xenonite?.enabled) {
        const x2 = world.xenonite;
        const xText = "Xenonite has changed everyone's powers!" + (x2.doubleJump === 1 ? " `2Double Jump granted!``" : x2.doubleJump === 2 ? " `6Double Jump blocked!``" : "") + (x2.highJump === 1 ? " `2High Jump granted!``" : x2.highJump === 2 ? " `6High Jump blocked!``" : "") + (x2.heatResist === 1 ? " `2Heat Resist granted!``" : "") + (x2.strongPunch === 1 ? " `2Strong Punch granted!``" : x2.strongPunch === 2 ? " `6Strong Punch blocked!``" : "") + (x2.speedy === 1 ? " `2Super Speed granted!``" : x2.speedy === 2 ? " `6Super Speed blocked!``" : "") + (x2.longPunch === 1 ? " `2Long Punch granted!``" : x2.longPunch === 2 ? " `6Long Punch blocked!``" : "") + (x2.longBuild === 1 ? " `2Long Build granted!``" : x2.longBuild === 2 ? " `6Long Build blocked!``" : "");
        OnConsoleMessage(session, xText);
        OnTalkBubble(session, session.netId, xText, 0, true);
      }
      if (owner) {
        const ownerSession = [...this.sessions].find((p) => p.account.userId === owner.userId);
        const ownerLabel = ownerSession ? displayName(ownerSession) : `\`2${owner.name}\`\``;
        OnConsoleMessage(session, `[\`w${world.name}\`\` World Locked by ${ownerLabel}]`);
      }
      const enterMsg = `\`5<\`w${session.account.name}\`\` entered, \`w${otherCount}\`\` others here>\`\``;
      for (const peer of world.peers) {
        if (peer !== session) {
          if (otherCount >= 1 && otherCount <= 14) {
            OnTalkBubble(peer, session.netId, enterMsg, 1, false);
          }
          OnConsoleMessage(peer, enterMsg);
        }
      }
      if (session.account.inventory.some((s) => s.itemId === 5640 && s.count > 0)) {
        const worldKey = world.name.toUpperCase();
        const saved = session.account.magplantLinks?.[worldKey];
        let targetRemote = null;
        if (saved && saved.x >= 0 && saved.x < world.width && saved.y >= 0 && saved.y < world.height) {
          const st = world.tiles[saved.y * world.width + saved.x];
          if (st?.fg === 5638 && st.extra?.kind === "sucker" && st.extra.itemId > 0) {
            targetRemote = { x: saved.x, y: saved.y, itemId: st.extra.itemId };
          }
        }
        if (!targetRemote) {
          let fallbackActive = null;
          for (let ty = 0; ty < world.height; ty++) {
            for (let tx = 0; tx < world.width; tx++) {
              const mt = world.tiles[ty * world.width + tx];
              if (mt.fg === 5638 && mt.extra?.kind === "sucker" && mt.extra.itemId > 0 && mt.extra.magnetron) {
                const candidate = { x: tx, y: ty, itemId: mt.extra.itemId };
                if (mt.extra.count > 0) {
                  targetRemote = candidate;
                  break;
                }
                if (!fallbackActive) fallbackActive = candidate;
              }
            }
            if (targetRemote) break;
          }
          if (!targetRemote) targetRemote = fallbackActive;
        }
        if (targetRemote) {
          session.magplantRemote = targetRemote;
          const expectedNetId = session.netId;
          const sendPlanterSync = () => {
            if (session.world !== world || session.netId !== expectedNetId || !this.sessions.has(session) || !session.magplantRemote) {
              return;
            }
            const { x: rx, y: ry, itemId: rItem } = session.magplantRemote;
            sendPlanterActivated(session, rItem, rx, ry);
          };
          sendPlanterSync();
          for (const delay of [200, 800]) {
            const timer = setTimeout(sendPlanterSync, delay);
            if (timer.unref) timer.unref();
          }
        }
      }
    }
  }
  leaveCurrentWorld(session) {
    cancelTrade(session, "Trade cancelled: player left the world.");
    const world = session.world;
    if (!world) return;
    logCctvEvent(world, session, "left");
    broadcastPositionedSfx(world, session.netId, "audio/door_shut.wav");
    session.pullGeneration = (session.pullGeneration || 0) + 1;
    session.pullUntil = 0;
    session.pullImmuneUntil = 0;
    if (session.account.spawnWorld === world.name) {
      session.account.spawnWorld = void 0;
      session.account.spawnX = void 0;
      session.account.spawnY = void 0;
    }
    session.checkpointWorld = void 0;
    session.checkpointX = void 0;
    session.checkpointY = void 0;
    session.brb = false;
    session.iconState = 0;
    session.lastIconStatePacket = void 0;
    if (session.magplantRemote) {
      clearSessionMagplantLink(session, void 0, false);
    }
    let removedRemote = 0;
    for (let i = session.account.inventory.length - 1; i >= 0; i--) {
      if (session.account.inventory[i].itemId === 5640) {
        removedRemote += session.account.inventory[i].count;
        session.account.inventory.splice(i, 1);
      }
    }
    if (removedRemote > 0) {
      this.dirty = true;
      session.peer.sendPacket(0, makeModifyInventoryPacket(5640, 0, removedRemote), true);
    }
    world.peers.delete(session);
    session.world = null;
    refreshLocalDiscordRpc(this);
    broadcastOnRemove(world, session);
    notifyRenderWorldDirty(world.name, session.account.userId);
    for (const other of world.peers) {
      if (!canSeePlayer(other, session)) continue;
      OnConsoleMessage(
        other,
        `\`5< \`w${session.account.name}\`5 left, \`w${world.peers.size}\`5 others here >\`\``
      );
    }
  }
  respawnPlayer(session, isSpike = false) {
    cancelTrade(session);
    const world = session.world;
    if (!world) return;
    const now = Date.now();
    if (session.respawnUntil && now < session.respawnUntil) return;
    const died = !isSpike;
    console.log(`[respawn] ${session.account.name} @${world.name} px=${Math.floor(session.x)},${Math.floor(session.y)} spike=${isSpike} died=${died}`);
    let spawn = this.findMainDoorPixel(world);
    const { spawnWorld, spawnX, spawnY } = session.account;
    if (spawnWorld === world.name && Number.isFinite(spawnX) && Number.isFinite(spawnY)) {
      const tx = Math.floor(spawnX / 32), ty = Math.floor(spawnY / 32);
      const savedTile = tx >= 0 && tx < world.width && ty >= 0 && ty < world.height ? world.tiles[ty * world.width + tx] : void 0;
      if (savedTile && this.itemsDb.get(savedTile.fg)?.isCheckpoint) {
        spawn = {
          x: Math.min(world.width * 32 - 1, Math.max(0, spawnX)),
          y: Math.min(world.height * 32 - 1, Math.max(0, spawnY))
        };
      }
    }
    const netId = session.netId;
    session.x = spawn.x;
    session.y = spawn.y;
    session.lastSafeX = spawn.x;
    session.lastSafeY = spawn.y;
    session.warpUntil = now + 1500;
    session.hp = 100;
    session.lastHazardHitAt = 0;
    session.lastHazardRegenAt = 0;
    session.respawnUntil = now + 1200;
    session.doorGraceUntil = now + 1500;
    const generation = session.respawnGeneration = (session.respawnGeneration || 0) + 1;
    const valid = () => session.world === world && session.netId === netId && session.respawnGeneration === generation && this.sessions.has(session);
    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 2 }], netId), true);
    const respawnPos = makeVariantPacket(["SetRespawnPos", { type: "i32", value: respawnTileIndex(world, spawn.x, spawn.y) }], netId);
    session.peer.sendPacket(0, respawnPos, true);
    if (died) session.peer.sendPacket(0, makeVariantPacket(["OnKilled"], netId), true);
    session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: spawn.x, y: spawn.y }], netId, 2e3), true);
    for (const p of world.peers) p.peer.sendPacket(0, makeVariantPacket(["OnPlayPositioned", "audio/teleport.wav"], netId, 2020), true);
    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], netId, 2e3), true);
    setTimeout(() => {
      if (valid() && session.respawnUntil) session.respawnUntil = 0;
    }, 1200).unref();
  }
  /**
    * Re-sends this player's current world map without making them leave it (same netId).
    * A door that refuses entry leaves the client stuck on its "Entering world..." overlay;
    * only a completed world load takes that overlay away, so replay the map in place.
    */
  resyncWorldToPlayer(session) {
    const world = session.world;
    if (!world) return;
    const netId = session.netId;
    session.peer.sendPacket(
      0,
      makeWorldMapPacket(world.name, world.width, world.height, world.tiles, world.objects, world.lastObjectUid, world.weatherId, Date.now()),
      true
    );
    setTimeout(() => {
      if (session.world !== world || session.netId !== netId) return;
      OnSpawn(session, session, true);
      this.sendInventory(session, false);
      this.syncWorldPeersForJoiner(session);
      broadcastSetClothing(world, session, this.itemsDb, false);
      this.schedulePostSpawnSkinSync(session, world, session.netId);
      OnSetBux(session);
      this.sendCharacterState(session);
      session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], netId), true);
      session.doorGraceUntil = Date.now() + 1200;
    }, 260).unref?.();
  }
  sendCustomVariant(session, fnName, ...args) {
    session.peer.sendPacket(
      0,
      makeVariantPacket([fnName, ...args], session.netId),
      true,
      false
    );
  }
};
function respawnTileIndex(world, x, y) {
  const px = Number.isFinite(x) ? x : 0;
  const py = Number.isFinite(y) ? y : 0;
  const tx = Math.min(world.width - 1, Math.max(0, Math.floor(px / 32)));
  const ty = Math.min(world.height - 1, Math.max(0, Math.floor(py / 32)));
  return tx + ty * world.width;
}

// tests/doors.ts
loadRanks(import_node_fs8.default.mkdtempSync(import_node_path9.default.join(import_node_os.default.tmpdir(), "doors-ranks-")));
var DOOR = 2;
var PASSWORD_DOOR = 762;
var MAIN_DOOR = 6;
async function main() {
  const world = generateFreshWorld("DOORTEST");
  const x = 50;
  const y = 20;
  const index = y * world.width + x;
  const tile = world.tiles[index];
  const doorIndex = 21 * world.width + 52;
  const doorTile = world.tiles[doorIndex];
  doorTile.fg = DOOR;
  doorTile.flags = 0;
  doorTile.extra = { kind: "door", label: "", destination: "", id: "DOORID" };
  const sent = [];
  function makeSession(userId) {
    return {
      x: x * 32,
      y: y * 32,
      netId: userId,
      facingLeft: false,
      world,
      account: { userId, name: "Tester" + userId, rank: "player", backpackSize: 20, gems: 0, inventory: [] },
      peer: { sendPacket(_c, b) {
        sent.push(b);
      } }
    };
  }
  const owner = makeSession(1);
  const stranger = makeSession(2);
  const visitor = makeSession(3);
  const passwordUser = makeSession(4);
  const unsetUser = makeSession(5);
  for (const p of [owner, stranger, visitor, passwordUser, unsetUser]) world.peers.add(p);
  const defs = {
    18: { name: "Fist", actionType: 0, isDoor: false, flags: 0, collisionType: 0, breakHits: 1, rarity: 1 },
    [DOOR]: { name: "Door", actionType: 2, isDoor: true, flags: 0, collisionType: 0, breakHits: 0, rarity: 10 },
    [PASSWORD_DOOR]: { name: "Password Door", actionType: 2, isDoor: true, flags: 0, collisionType: 0, breakHits: 0, rarity: 10 },
    [MAIN_DOOR]: { name: "White Door", actionType: 13, isDoor: true, flags: 0, collisionType: 0, breakHits: 0, rarity: 1 },
    1682: { name: "Gateway To Adventure", actionType: 2, isDoor: true, flags: 0, collisionType: 0, breakHits: 0, rarity: 10 }
  };
  const travelled = [];
  const ctx = {
    dirty: false,
    itemsDb: { get: (id) => defs[id] },
    savePlayersNow() {
    },
    requestPlayersSave() {
    },
    findAccountByUserId() {
      return null;
    },
    savePersistentState() {
    },
    exitToWorldSelect() {
      travelled.push("EXIT");
    },
    travelThroughDoor(_session, destination) {
      travelled.push(String(destination).toUpperCase());
    },
    findMainDoorPixel() {
      return { x: 48 * 32, y: 36 * 32 };
    },
    sendInventory() {
    },
    syncWorldPeersForJoiner() {
    },
    schedulePostSpawnSkinSync() {
    },
    sendCharacterState() {
    }
  };
  function punch(session) {
    handleTileChangeRequest(ctx, session, { value: 18, punchX: x, punchY: y });
  }
  function activate(session) {
    handleTileActivateRequest(ctx, session, { value: 18, punchX: x, punchY: y });
  }
  function packedText(needle) {
    return sent.some((p) => p.includes(Buffer.from(needle, "utf8")));
  }
  world.ownerUserId = 1;
  tile.fg = DOOR;
  tile.flags = 0;
  tile.extra = { kind: "door", label: "", destination: "BLUE:7", id: "A" };
  punch(stranger);
  import_strict.default.deepEqual(travelled, [], "a punch never teleports through a door");
  activate(stranger);
  import_strict.default.deepEqual(travelled, [], "locked door does not teleport");
  import_strict.default.ok(packedText("The door is locked."), "locked door bubble");
  activate(owner);
  import_strict.default.deepEqual(travelled, ["BLUE:7"], "owner walks through the door destination");
  tile.flags |= TILE_FLAG_PUBLIC;
  activate(visitor);
  import_strict.default.deepEqual(travelled, ["BLUE:7", "BLUE:7"], "public door is usable by anyone");
  travelled.length = 0;
  tile.fg = PASSWORD_DOOR;
  tile.flags = TILE_FLAG_PUBLIC;
  tile.extra = { kind: "door", label: "", destination: "BLUE:7", id: "SECRET" };
  activate(passwordUser);
  import_strict.default.deepEqual(travelled, [], "password door does not teleport on activate");
  import_strict.default.ok(packedText("Password Door"), "password dialog request");
  import_strict.default.ok(packedText("The door requires a password."), "password dialog body");
  handlePasswordDoorReturn(ctx, passwordUser, { dialog_name: "password_reply", buttonClicked: "OK", password: "nope" });
  import_strict.default.deepEqual(travelled, [], "wrong password is rejected");
  import_strict.default.ok(packedText("Wrong password!"), "wrong password bubble");
  passwordUser.pendingDoorTile = { x, y };
  handlePasswordDoorReturn(ctx, passwordUser, { dialog_name: "password_reply", buttonClicked: "OK", password: "secret" });
  import_strict.default.deepEqual(travelled, ["BLUE:7"], "password is case insensitive and opens the door");
  import_strict.default.ok(packedText("The door opens!"), "door opens bubble");
  tile.extra = { kind: "door", label: "", destination: "", id: "" };
  activate(unsetUser);
  import_strict.default.ok(packedText("No password has been set yet!"), "unset password bubble");
  tile.fg = DOOR;
  tile.flags = 0;
  tile.extra = { kind: "door", label: "", destination: "", id: "" };
  owner.pendingEditTile = { x, y };
  const handled = handleTileEditDialogReturn(ctx, owner, "door_edit", {
    dialog_name: "door_edit",
    buttonClicked: "OK",
    tilex: String(x),
    tiley: String(y),
    door_name: "My Door",
    door_target: "blue:7",
    door_id: "abc",
    checkbox_locked: "1"
  });
  import_strict.default.equal(handled, true);
  import_strict.default.equal(tile.extra?.kind, "door");
  import_strict.default.equal(tile.extra.label, "My Door");
  import_strict.default.equal(tile.extra.destination, "BLUE:7", "destination is uppercased");
  import_strict.default.equal(tile.extra.id, "ABC", "door ID is uppercased");
  import_strict.default.ok(tile.flags & TILE_FLAG_PUBLIC, "checkbox sets the public flag");
  const reopened = hydrateWorldFromDisk(JSON.parse(JSON.stringify(serializeWorldForDisk(world))));
  import_strict.default.equal(reopened.tiles[index].extra.id, "ABC", "door ID survives a world reload");
  const closed = serializeSingleTile({ fg: DOOR, bg: 0, parentIndex: 0, flags: 0, extra: { kind: "door", label: "", destination: "BLUE:7", id: "A" } }, Date.now());
  import_strict.default.ok(closed.includes(Buffer.from("BLUE...", "utf8")), "empty label falls back to the destination world");
  import_strict.default.equal(closed[closed.indexOf(Buffer.from("BLUE...")) + 7], 8, "private door is serialized locked");
  const open = serializeSingleTile({ fg: DOOR, bg: 0, parentIndex: 0, flags: TILE_FLAG_PUBLIC, extra: { kind: "door", label: "Home", destination: "BLUE:7", id: "A" } }, Date.now());
  import_strict.default.equal(open[open.indexOf(Buffer.from("Home")) + 4], 0, "public door is serialized open");
  const target = generateFreshWorld("GREEN");
  const targetDoor = target.tiles[10 * target.width + 30];
  targetDoor.fg = DOOR;
  targetDoor.extra = { kind: "door", label: "", destination: "", id: "5" };
  const enters = [];
  const router = Object.create(ServerContext.prototype);
  router.itemsDb = ctx.itemsDb;
  router.sessions = /* @__PURE__ */ new Set();
  router.getOrCreateWorld = (name) => {
    if (name === "GREEN") return target;
    if (name === "DOORTEST") return world;
    throw new Error("unexpected world " + name);
  };
  router.leaveCurrentWorld = () => enters.push("leave");
  router.enterWorldAtPixel = (_s, w, px, py, sfx) => enters.push(w.name + ":" + px + "," + py + ":" + sfx);
  router.joinWorld = ServerContext.prototype.joinWorld;
  router.findDoorPixelById = ServerContext.prototype.findDoorPixelById;
  router.warpWithinWorld = ServerContext.prototype.warpWithinWorld;
  router.travelThroughDoor(owner, "GREEN:5");
  import_strict.default.deepEqual(enters, ["leave", "GREEN:" + 30 * 32 + "," + 10 * 32 + ":audio/door_open.wav"], "door ID routes the spawn");
  enters.length = 0;
  const sameWorldDoor = world.tiles[12 * world.width + 40];
  sameWorldDoor.fg = DOOR;
  sameWorldDoor.extra = { kind: "door", label: "", destination: "", id: "9" };
  router.travelThroughDoor(owner, ":9");
  import_strict.default.deepEqual(enters, [], "same-world door never leaves the world");
  import_strict.default.equal(owner.x, 40 * 32);
  import_strict.default.equal(owner.y, 12 * 32, "same-world door moves the player onto the target door");
  const gwX = 44;
  const gwY = 30;
  const gwTile = world.tiles[gwY * world.width + gwX];
  gwTile.fg = 1682;
  gwTile.flags = TILE_FLAG_PUBLIC;
  gwTile.extra = {
    kind: "door",
    label: "",
    destination: "",
    id: "",
    stories: ["Line one", "+R NeedRope", "-R NoRope"],
    buttons: ["Enter"],
    buttonDests: ["GREEN:2"]
  };
  const gwUser = makeSession(1);
  world.peers.add(gwUser);
  gwUser.x = gwX * 32;
  gwUser.y = gwY * 32;
  travelled.length = 0;
  handleTileActivateRequest(ctx, gwUser, { value: 18, punchX: gwX, punchY: gwY });
  import_strict.default.deepEqual(travelled, [], "gateway never teleports on activate");
  import_strict.default.ok(packedText("Gateway to Adventure"), "gateway dialog opens");
  import_strict.default.ok(packedText("Line one"), "plain story line is shown");
  import_strict.default.ok(!packedText("NeedRope"), "adventure item gate hides the +R line");
  import_strict.default.ok(packedText("NoRope"), "adventure item gate shows the -R line");
  gwUser.account.inventory.push({ itemId: 1694, count: 1 });
  sent.length = 0;
  openAdventureGatewayDialog(gwUser, gwX, gwY);
  import_strict.default.ok(packedText("NeedRope"), "+R line needs the Rope in the backpack");
  import_strict.default.ok(!packedText("NoRope"), "-R line hides once the Rope is carried");
  handleAdventureGatewayReturn(ctx, gwUser, { tilex: String(gwX), tiley: String(gwY), buttonClicked: "button0" });
  import_strict.default.deepEqual(travelled, ["GREEN:2"], "adventure button follows its door target");
  gwUser.pendingEditTile = { x: gwX, y: gwY };
  handleTileEditDialogReturn(ctx, gwUser, "adventure_edit", {
    dialog_name: "adventure_edit",
    buttonClicked: "OK",
    tilex: String(gwX),
    tiley: String(gwY),
    story0: "New story",
    button0: "Go",
    doorid0: "green:3"
  });
  import_strict.default.equal(gwTile.extra.stories[0], "New story");
  import_strict.default.equal(gwTile.extra.buttonDests[0], "GREEN:3", "gateway target is uppercased");
  gwUser.pendingEditTile = { x: gwX, y: gwY };
  handleTileEditDialogReturn(ctx, gwUser, "adventure_edit", {
    dialog_name: "adventure_edit",
    buttonClicked: "clear",
    tilex: String(gwX),
    tiley: String(gwY)
  });
  import_strict.default.deepEqual(gwTile.extra.stories, ["", "", "", "", ""], "clear wipes the gateway text");
  import_strict.default.deepEqual(gwTile.extra.buttons, ["", "", "", "", ""]);
  console.log("doors: PASS");
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
