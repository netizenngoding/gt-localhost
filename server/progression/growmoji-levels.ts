/** Growmoji unlock tiers. Every requirement is a LEVEL requirement: no friend
 *  counts, no event-only emotes. Keep this as the single source of truth for both
 *  the Growmojis dialog and the consumable that unlocks one. */
export interface GrowmojiTier {
  level: number;
  emojis: string[];
}

export const GROWMOJI_TIERS: GrowmojiTier[] = [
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
  { level: 70, emojis: ["shamrock", "grin", "ill", "eyes", "fire", "flirty", "lightbulb", "moneymouth", "nerd", "skull", "trophy", "wilted"] },
];

const LEVEL_BY_EMOJI = new Map<string, number>();
for (const tier of GROWMOJI_TIERS) {
  for (const em of tier.emojis) if (!LEVEL_BY_EMOJI.has(em)) LEVEL_BY_EMOJI.set(em, tier.level);
}

/** Item id -> growmoji name, for the consumables that unlock one. */
export const GROWMOJI_ITEM_NAMES: Record<number, string> = {
  10114: "wl",
  8028: "grow",
  7698: "gems",
  10116: "gtoken",
  12544: "moyai",
  12542: "plead",
};

/** Growmojis the player may actually use at this level (chat typing and items). */
const unlockedCache = new Map<string, Set<string>>();
export function unlockedGrowmojis(level: number): Set<string> {
  let set = unlockedCache.get(`l${level}`);
  if (set) return set;
  set = new Set<string>();
  for (const tier of GROWMOJI_TIERS) {
    if (level >= tier.level) for (const em of tier.emojis) set.add(em);
  }
  unlockedCache.set(`l${level}`, set);
  return set;
}

/** Every growmoji name the server knows about. */
export function isKnownGrowmoji(name: string): boolean {
  return LEVEL_BY_EMOJI.has(name.trim().toLowerCase());
}

/** Required level for a growmoji name; 1 when the name is unknown. */
export function growmojiLevel(name: string): number {
  return LEVEL_BY_EMOJI.get(name.trim().toLowerCase()) ?? 1;
}

/** Required level for the growmoji item that is being consumed. */
export function growmojiItemLevel(itemId: number): number {
  const name = GROWMOJI_ITEM_NAMES[itemId];
  return name ? growmojiLevel(name) : 1;
}
/**
 * Removes growmoji tokens the player has not unlocked yet. The client renders any
 * `(name)` it receives, so the gate has to happen on the text before it is sent.
 * Unknown names are left untouched.
 */
export function stripLockedGrowmojis(text: string, level: number): { text: string; blocked: string[] } {
  const allowed = unlockedGrowmojis(level);
  const blocked: string[] = [];
  const out = text.replace(/\(([a-z0-9-]+)\)/gi, (whole, name: string) => {
    const key = name.toLowerCase();
    if (!isKnownGrowmoji(key) || allowed.has(key)) return whole;
    blocked.push(key);
    return "";
  });
  return { text: blocked.length ? out.replace(/\s{2,}/g, " ").trim() : text, blocked };
}
