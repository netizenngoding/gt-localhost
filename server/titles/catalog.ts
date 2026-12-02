/**
 * Magnolia title catalogue (trimmed from AstroVerse by the owner's request).
 *
 * Kept: Dr., Level 124, Grow4Good, Mentor, of Legend, TikTok Creator,
 * Verified (Content Creator badge) and Party Animal.
 * Dropped: Black Name, Thanksgiving, Old Timer, Winter Santa Claus,
 * Gold/Silver/Bronze Grow Royal and Award Winning.
 *
 * Titles are independent checkboxes: several may be equipped at once and each
 * contributes its own effect (name colour/prefix/suffix and/or country badge).
 */

export type TitleId =
  | "doctor"
  | "level125"
  | "grow4good"
  | "mentor"
  | "legend"
  | "tiktok"
  | "content"
  | "partyanimal";

export interface TitleState {
  /** Staff-granted titles. Level titles never live here. */
  owned?: string[];
  /** Equipped titles (subset of owned). */
  active?: string[];
}

export interface TitleDef {
  id: TitleId;
  /** Checkbox id inside the `title_edit` dialog. */
  slot: number;
  /** Label shown in the dialog. */
  label: string;
  /** Owned automatically from this level (level titles). */
  levelRequired?: number;
  /** Name colour code that overrides the rank colour while equipped. */
  nameColour?: string;
  /** Text placed in front of the name. */
  namePrefix?: string;
  /** Text appended after the name. */
  nameSuffix?: string;
  /** Extra OnCountryState modifier sent while the title is on. */
  countryFlag?: string;
  /** Profile badge (texture + tile coordinate). */
  badge?: { texture: string; coordinate: string };
}

export const TITLES: readonly TitleDef[] = [
  { id: "doctor", slot: 1, label: "Dr.", nameColour: "`4", namePrefix: "Dr. " },
  { id: "level125", slot: 2, label: "Level 124", levelRequired: 124, countryFlag: "maxLevel" },
  { id: "grow4good", slot: 3, label: "Grow4Good", countryFlag: "donor" },
  { id: "mentor", slot: 4, label: "Mentor", countryFlag: "master" },
  { id: "legend", slot: 5, label: "of Legend", nameColour: "`9", nameSuffix: " of Legend" },
  { id: "tiktok", slot: 6, label: "TikTok Creator", countryFlag: "ttBadge" },
  { id: "content", slot: 7, label: "Verified", countryFlag: "ccBadge" },
  { id: "partyanimal", slot: 8, label: "Party Animal", countryFlag: "euphoriaTitle" },
];

export const TITLE_BY_ID: ReadonlyMap<string, TitleDef> = new Map(TITLES.map((t) => [t.id, t]));
export const TITLE_BY_SLOT: ReadonlyMap<number, TitleDef> = new Map(TITLES.map((t) => [t.slot, t]));

export function isTitleId(value: unknown): value is TitleId {
  return typeof value === "string" && TITLE_BY_ID.has(value);
}

/** Sanitises the persisted `titles` blob (players.json). */
export function normaliseTitleState(raw: unknown): TitleState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const src = raw as { owned?: unknown; active?: unknown };
  const owned = Array.isArray(src.owned) ? src.owned.filter(isTitleId) : [];
  const active = Array.isArray(src.active) ? src.active.filter(isTitleId) : [];
  if (!owned.length && !active.length) return undefined;
  return { owned: [...new Set(owned)], active: [...new Set(active)] };
}