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
function ownedTitleIds(account) {
  const level = levelOf(account);
  const granted = new Set((account.titles?.owned ?? []).filter(isTitleId));
  const owned = [];
  for (const title of TITLES) {
    if (granted.has(title.id) || title.levelRequired !== void 0 && level >= title.levelRequired) {
      owned.push(title.id);
    }
  }
  return owned;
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
function isTitleActive(account, id) {
  return activeTitleIds(account).includes(id);
}
function writeTitles(account, next) {
  const owned = [...new Set((next.owned ?? []).filter(isTitleId))];
  const active = [...new Set((next.active ?? []).filter(isTitleId))];
  account.titles = { owned, active };
}
function setTitleActive(account, id, active) {
  const current = account.titles ?? {};
  const ownedIds = new Set((current.owned ?? []).filter(isTitleId));
  const activeIds = new Set((current.active ?? []).filter(isTitleId));
  if (active) activeIds.add(id);
  else activeIds.delete(id);
  writeTitles(account, { owned: [...ownedIds], active: [...activeIds] });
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
function displayName(session2) {
  const rawNick = session2.account.nickname?.trim();
  const name = rawNick ? rawNick.replace(/[|\r\n\0`]/g, "").slice(0, 24) : session2.account.name.replace(/[^A-Za-z0-9_]/g, "").slice(0, 18);
  const rank = rankOf(session2.account);
  const def = RANKS[rank];
  let prefix = def.prefix;
  if (def.level === 0 && def.permissions.length === 0 && session2.world) {
    if (session2.world.ownerUserId === session2.account.userId) prefix = "`2";
    else if (session2.world.tiles.some(
      (t) => t.extra?.kind === "lock" && WORLD_LOCK_ITEM_IDS.includes(t.fg) && t.extra.adminIds.includes(session2.account.userId)
    ))
      prefix = "`^";
  }
  const title = titleDecoration(session2.account);
  return `${prefix}${title.colour}${title.prefix}${name}${title.suffix}\`\``;
}

// server/database/peer.ts
var KIT_COOLDOWN_MS = 30 * 60 * 1e3;
var liveSessions = /* @__PURE__ */ new Set();
var INVIS_STATE_BITS = 1 << 2 | 1 << 3 | 1 << 5;

// server/onVariant/OnDialogRequest.ts
var RGBA_RE = /^[0-9]{1,3}(,[0-9]{1,3}){3}$/;
function OnDialogRequest(session2, dialogString, delayMs = 0) {
  const border = session2.account.borderColor;
  const theme = border && border !== "Default" && RGBA_RE.test(border) ? `set_border_color|${border}
set_bg_color|${RGBA_RE.test(session2.account.bgColor || "") ? session2.account.bgColor : border}
` : "";
  session2.peer.sendPacket(0, makeVariantPacket(["OnDialogRequest", theme + dialogString], -1, delayMs), true);
}

// server/onVariant/OnNameChanged.ts
function broadcastNameChanged(sessionOrWorld, maybeSession) {
  const session2 = maybeSession ?? sessionOrWorld;
  const name = displayName(session2);
  const shown = makeVariantPacket(["OnNameChanged", name], session2.netId);
  const blank = makeVariantPacket(["OnNameChanged", ""], session2.netId);
  for (const p of liveSessions) {
    p.peer.sendPacket(0, session2.invis && p !== session2 ? blank : shown, true);
  }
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

// server/onVariant/OnEmoticonDataChanged.ts
var BASE_GROWMOJI_STRING = "(wl)|\u0101|1&(yes)|\u0102|1&(no)|\u0103|1&(love)|\u0104|1&(oops)|\u0105|1&(shy)|\u0106|1&(wink)|\u0107|1&(tongue)|\u0108|1&(agree)|\u0109|1&(sleep)|\u010A|1&(punch)|\u010B|1&(music)|\u010C|1&(build)|\u010D|1&(megaphone)|\u010E|1&(sigh)|\u010F|1&(mad)|\u0110|1&(wow)|\u0111|1&(dance)|\u0112|1&(see-no-evil)|\u0113|1&(bheart)|\u0114|1&(heart)|\u0115|1&(grow)|\u0116|1&(gems)|\u0117|1&(kiss)|\u0118|1&(gtoken)|\u0119|1&(lol)|\u011A|1&(smile)|\u0100|1&(cool)|\u011C|1&(cry)|\u011D|1&(vend)|\u011E|1&(bunny)|\u011B|1&(cactus)|\u011F|1&(pine)|\u0124|1&(peace)|\u0123|1&(terror)|\u0121|1&(troll)|\u0120|1&(evil)|\u0122|1&(fireworks)|\u0126|1&(football)|\u0125|1&(alien)|\u0127|1&(party)|\u0128|1&(pizza)|\u0129|1&(clap)|\u012A|1&(song)|\u012B|1&(ghost)|\u012C|1&(nuke)|\u012D|1&(halo)|\u012E|1&(turkey)|\u012F|1&(gift)|\u0130|1&(cake)|\u0131|1&(heartarrow)|\u0132|1&(lucky)|\u0133|1&(shamrock)|\u0134|1&(grin)|\u0135|1&(ill)|\u0136|1&(eyes)|\u0137|1&(weary)|\u0138|1&(moyai)|\u013C|1&(plead)|\u013D|1&(fire)|\u013E|1&(flirty)|\u013F|1&(lightbulb)|\u0140|1&(moneymouth)|\u0141|1&(nerd)|\u0142|1&(skull)|\u0143|1&(trophy)|\u0144|1&(wilted)|\u0145|1&";
var SPECIAL_GROWMOJI_STRING = "";
var FULL_GROWMOJI_STRING = BASE_GROWMOJI_STRING + SPECIAL_GROWMOJI_STRING;

// server/onVariant/OnCountryState.ts
function broadcastCountryState(session2) {
  const packet = makeVariantPacket(["OnCountryState", countryStateText(session2.account)], session2.netId);
  for (const peer of liveSessions) {
    peer.peer.sendPacket(0, packet, true);
  }
}

// server/action/dialog_return/titles.ts
function openTitleDialog(session2) {
  const owned = new Set(ownedTitleIds(session2.account));
  const active = new Set(activeTitleIds(session2.account));
  const list = TITLES.filter((title) => owned.has(title.id));
  const out = [
    "set_default_color|`o",
    `add_label|big|${list.length ? "Select Title:" : "No Titles Obtained"}|right|`
  ];
  for (const title of list) {
    out.push(`add_checkbox|${title.slot}|'${title.label}'|${active.has(title.id) ? 1 : 0}|`);
  }
  out.push("add_spacer|small|", "add_button|ok|OK|noflags|0|0|", "end_dialog|title_edit|||", "add_quick_exit|");
  OnDialogRequest(session2, out.join("\n"));
}
function handleTitleDialogReturn(ctx2, session2, kv) {
  const owned = new Set(ownedTitleIds(session2.account));
  let changed = false;
  for (const title of TITLES) {
    if (!owned.has(title.id)) continue;
    const raw = kv[String(title.slot)];
    const wanted = (raw ?? "0").trim() === "1";
    if (wanted === isTitleActive(session2.account, title.id)) continue;
    setTitleActive(session2.account, title.id, wanted);
    changed = true;
  }
  if (!changed) return;
  ctx2.dirty = true;
  ctx2.requestPlayersSave();
  broadcastNameChanged(session2);
  broadcastCountryState(session2);
}

// build/title_dialog_test.ts
loadRanks(process.cwd());
var sent = [];
var session = {
  netId: 42,
  invis: false,
  account: { name: "Magnolia2", userId: 1, flag: "id", rank: "player", progression: { level: 130 }, titles: { owned: ["doctor", "legend", "grow4good", "tiktok", "santa"], active: ["doctor"] } },
  peer: { sendPacket: (_c, b) => {
    sent.push(String(b));
  }, userData: null },
  world: null
};
openTitleDialog(session);
console.log("dialog:", String(sent[0]).split("\n").join(" / "));
var ctx = { dirty: false, requestPlayersSave: () => console.log("save requested"), sessions: /* @__PURE__ */ new Set([session]) };
handleTitleDialogReturn(ctx, session, { dialog_name: "title_edit", "1": "0", "6": "1", "9": "1" });
console.log("titles now:", JSON.stringify(session.account.titles));
console.log("packets after submit:", sent.length);
