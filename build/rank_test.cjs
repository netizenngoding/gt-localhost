"use strict";

// server/ranks/registry.ts
var ranks = /* @__PURE__ */ new Map();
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
  { id: "doctor", slot: 1, label: "Mr.", nameColour: "`6", namePrefix: "`6Mr. " },
  { id: "level125", slot: 2, label: "Level 125", levelRequired: 125, countryFlag: "maxLevel" },
  { id: "black", slot: 3, label: "Black Name", levelRequired: 250, nameColour: "`b" },
  { id: "grow4good", slot: 4, label: "Grow4Good Title", countryFlag: "donor" },
  { id: "mentor", slot: 5, label: "Mentor Title", countryFlag: "master" },
  { id: "legend", slot: 6, label: "of Legend", nameColour: "`9", nameSuffix: " of Legend" },
  { id: "tiktok", slot: 7, label: "TikTok Creator Badge", countryFlag: "ttBadge" },
  { id: "content", slot: 8, label: "Content Creator Badge", countryFlag: "ccBadge" },
  {
    id: "thanksgiving",
    slot: 9,
    label: "Thanksgiving",
    badge: { texture: "game/tiles_page15.rttex", coordinate: "12,1" }
  },
  {
    id: "oldtimer",
    slot: 10,
    label: "Old Timer",
    badge: { texture: "game/tiles_page7.rttex", coordinate: "8,6" }
  },
  {
    id: "santa",
    slot: 11,
    label: "Winter Santa Claus",
    badge: { texture: "game/tiles_page2.rttex", coordinate: "28,8" }
  },
  { id: "partyanimal", slot: 12, label: "Party Animal", countryFlag: "euphoriaTitle" },
  {
    id: "gpgold",
    slot: 13,
    label: "Gold Grow Royal",
    badge: { texture: "game/tiles_page16.rttex", coordinate: "0,25" }
  },
  {
    id: "gpsilver",
    slot: 14,
    label: "Silver Grow Royal",
    badge: { texture: "game/tiles_page16.rttex", coordinate: "1,25" }
  },
  {
    id: "gpbronze",
    slot: 15,
    label: "Bronze Grow Royal",
    badge: { texture: "game/tiles_page16.rttex", coordinate: "2,25" }
  },
  {
    id: "award",
    slot: 16,
    label: "Award Winning",
    badge: { texture: "game/tiles_page16.rttex", coordinate: "27,11" }
  }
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
  if (active.has("black")) colour = TITLE_BY_ID.get("black")?.nameColour ?? "";
  else if (active.has("doctor")) colour = TITLE_BY_ID.get("doctor")?.nameColour ?? "";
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
function displayName(session2) {
  const rawNick = session2.account.nickname?.trim();
  if (rawNick) {
    return rawNick.replace(/[|\r\n\0]/g, "").slice(0, 24) + "``";
  }
  const name = session2.account.name.replace(/[^A-Za-z0-9_]/g, "").slice(0, 18);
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
  return `${title.colour}${prefix}${title.prefix}${name}${title.suffix}\`\``;
}

// build/rank_test.ts
console.log("RANKS keys:", Object.keys(RANKS).join(","));
var session = { netId: 42, invis: false, account: { name: "Magnolia2", userId: 1, flag: "id", rank: "player", progression: { level: 130 }, titles: { owned: ["doctor"], active: ["doctor"] } }, world: null, peer: { sendPacket: () => {
} } };
console.log("rankOf:", rankOf(session.account));
console.log("name:", displayName(session));
