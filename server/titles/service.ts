import type { PlayerAccount } from "../database/peer";
import {
  TITLES,
  TITLE_BY_ID,
  isTitleId,
  type TitleId,
  type TitleState,
} from "./catalog";

/** AstroVerse reads `pInfo->level`; our copy lives in account.progression. */
export function levelOf(account: PlayerAccount): number {
  const level = Math.floor(Number(account.progression?.level ?? 1));
  return Number.isFinite(level) && level > 0 ? level : 1;
}

/** Every title the account may equip: level titles plus staff grants. */
export function ownedTitleIds(account: PlayerAccount): TitleId[] {
  const level = levelOf(account);
  const granted = new Set((account.titles?.owned ?? []).filter(isTitleId));
  const owned: TitleId[] = [];
  for (const title of TITLES) {
    if (granted.has(title.id) || (title.levelRequired !== undefined && level >= title.levelRequired)) {
      owned.push(title.id);
    }
  }
  return owned;
}

export function ownsTitle(account: PlayerAccount, id: TitleId): boolean {
  const def = TITLE_BY_ID.get(id);
  if (!def) return false;
  if (def.levelRequired !== undefined && levelOf(account) >= def.levelRequired) return true;
  return (account.titles?.owned ?? []).includes(id);
}

/** Equipped titles, filtered to the ones still owned (level titles expire). */
export function activeTitleIds(account: PlayerAccount): TitleId[] {
  const active = (account.titles?.active ?? []).filter(isTitleId);
  return active.filter((id) => ownsTitle(account, id));
}

export function isTitleActive(account: PlayerAccount, id: TitleId): boolean {
  return activeTitleIds(account).includes(id);
}

function writeTitles(account: PlayerAccount, next: TitleState): void {
  const owned = [...new Set((next.owned ?? []).filter(isTitleId))];
  const active = [...new Set((next.active ?? []).filter(isTitleId))];
  account.titles = { owned, active };
}

/** Staff grant/revoke (Astro `Title.X = true/false`). */
export function setTitleOwned(account: PlayerAccount, id: TitleId, owned: boolean): void {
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

/** Equip/unequip (Astro checkbox submit handler). */
export function setTitleActive(account: PlayerAccount, id: TitleId, active: boolean): void {
  const current = account.titles ?? {};
  const ownedIds = new Set((current.owned ?? []).filter(isTitleId));
  const activeIds = new Set((current.active ?? []).filter(isTitleId));
  if (active) activeIds.add(id);
  else activeIds.delete(id);
  writeTitles(account, { owned: [...ownedIds], active: [...activeIds] });
}

export interface TitleDecoration {
  /** Colour code placed before the rank prefix. */
  colour: string;
  /** Text in front of the name. */
  prefix: string;
  /** Text after the name. */
  suffix: string;
}

/** Name decoration: colour + prefix + suffix shared by the name and the /nick alias. */
export function titleDecoration(account: PlayerAccount): TitleDecoration {
  const active = new Set(activeTitleIds(account));
  // Dr. wins over of Legend for the base colour (single colour per name).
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

/** Astro `OnCountryState` modifiers while titles are equipped. */
export function titleCountryFlags(account: PlayerAccount): string[] {
  const active = new Set(activeTitleIds(account));
  const flags: string[] = [];
  for (const title of TITLES) {
    if (title.countryFlag && active.has(title.id)) flags.push(title.countryFlag);
  }
  return flags;
}

/** Astro builds the string as `<country>|showGuild[|modifier...]` (WorldInfo.h:3514). */
export function countryStateText(account: PlayerAccount): string {
  const country = (account.flag || "id").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "id";
  const flags = titleCountryFlags(account);
  return `${country}|showGuild${flags.map((f) => `|${f}`).join("")}`;
}

/** Profile badge (Astro TitleTexture/TitleCoordinate). Last equipped badge wins. */
export function titleBadge(account: PlayerAccount): { texture: string; coordinate: string } | undefined {
  const active = new Set(activeTitleIds(account));
  let badge: { texture: string; coordinate: string } | undefined;
  for (const title of TITLES) {
    if (title.badge && active.has(title.id)) badge = title.badge;
  }
  return badge;
}
