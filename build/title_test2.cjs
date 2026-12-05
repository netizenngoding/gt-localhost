"use strict";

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

// build/title_test2.ts
var acct = { name: "magnolia2", progression: { level: 130 }, titles: { owned: [], active: [] } };
console.log("titles:", TITLES.map((t) => t.slot + ":" + t.label).join(" | "));
console.log("owned@130:", ownedTitleIds(acct).join(","));
acct.titles = { owned: ["doctor", "legend", "mentor"], active: ["doctor", "legend", "mentor"] };
console.log("deco doctor+legend:", JSON.stringify(titleDecoration(acct)));
console.log("country:", countryStateText(acct));
console.log("owned list order:", TITLES.map((t) => t.id).join(","));
