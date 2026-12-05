"use strict";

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
function writeTitles(account, next) {
  const owned = [...new Set((next.owned ?? []).filter(isTitleId))];
  const active = [...new Set((next.active ?? []).filter(isTitleId))];
  account.titles = { owned, active };
}
function setTitleOwned(account, id, owned) {
  const current = account.titles ?? {};
  const ownedIds = new Set((current.owned ?? []).filter(isTitleId));
  const activeIds = new Set((current.active ?? []).filter(isTitleId));
  if (owned) ownedIds.add(id);
  else {
    ownedIds.delete(id);
    activeIds.delete(id);
  }
  writeTitles(account, { owned: [...ownedIds], active: [...activeIds] });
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

// build/title_test.ts
var acct = { name: "Test", progression: { level: 126 } };
console.log("owned@126:", ownedTitleIds(acct).join(","));
acct.titles = { owned: ["doctor", "legend", "grow4good", "tiktok"], active: ["doctor", "legend", "grow4good", "tiktok"] };
console.log("decoration:", JSON.stringify(titleDecoration(acct)));
console.log("country:", countryStateText(acct));
acct.progression = { level: 251 };
acct.titles = { owned: [], active: [] };
setTitleActive(acct, "black", true);
console.log("black name deco:", JSON.stringify(titleDecoration(acct)));
setTitleOwned(acct, "santa", true);
console.log("after grant santa:", JSON.stringify(acct.titles));
console.log("titles count:", TITLES.length);
