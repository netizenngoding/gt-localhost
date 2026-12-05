/**
 * Crazy Jim's Daily Quest store, ported 1:1 from ReuGT (`World.h` -> `daily_quest()`,
 * `Source.cpp` -> `btn == "12345"` / `"chc1_1"` / `"turnin"`).
 *
 * ReuGT behaviour kept exactly:
 *   - the quest is rolled ONCE per day and persisted to `daily_quest.json`;
 *   - every player on the server sees the same two items and counts;
 *   - items are drawn from the same two pools plus a `-1 / 0` id jitter;
 *   - amounts are `rand() % 200 + 1` and `rand() % 100 + 1`;
 *   - completion is stored per player as the day it was turned in;
 *   - turning it in gives exactly one Growtoken (item 1486).
 */
import fs from "node:fs";
import path from "node:path";

export interface DailyQuest {
  item1: number;
  item2: number;
  item1c: number;
  item2c: number;
  /** Day of month the quest belongs to (ReuGT `day_`). */
  day: number;
  /** Full date key `YYYYMMDD`, so month changes cannot hand out a stale quest. */
  dayKey: number;
}

// ReuGT `World.h:9434` - blocks pool.
const POOL_BLOCKS = [
  231, 487, 483, 2019, 427, 1757, 2009, 281, 781, 329, 459, 1041, 421, 2787, 2789, 1043, 2797, 181, 613, 65,
  4983, 283, 553, 425, 4635, 987, 627, 2017, 989, 61, 4639, 973, 3523, 331, 265, 859, 433, 253, 339, 1105, 439,
  4567, 333, 677, 5673, 1427, 5603, 183, 10533, 5731, 7223, 10833, 6035, 6813, 1113, 1047, 653, 2811, 4703, 1429,
  847, 665, 485, 1613, 833, 2025, 1775, 3931, 429, 3831, 423, 437, 1773, 4767, 1299, 361, 667, 2815, 3473, 301,
  4637, 5683, 2709, 415, 955, 461, 861, 9389, 5467, 2791, 2815, 1803, 419, 2027, 685, 555, 741, 10531, 5729, 7221,
  10831, 6033, 6811, 621, 6401, 1107, 359, 3471, 855, 309, 1685, 1449, 1309, 441, 1111, 221, 1431, 3065, 9307, 1257,
  1501, 1109, 4641, 3587, 1103, 417, 743, 431, 3823, 2949, 1131, 3825, 727, 5379, 729, 187, 787, 5459, 4785, 3261,
  3521, 2293, 2309, 2321, 2333, 5461, 3721, 327, 247, 63, 3479, 445, 4783, 299, 863, 8935, 1451, 261, 1871, 1499,
  455, 9391, 683, 1159, 551, 1745, 411, 3005, 557, 687, 4799, 559, 4643, 3899, 1605, 9309, 567, 565, 1154, 3827,
  1327, 1767, 993, 1157, 563, 4721, 115, 1423, 10515, 1329, 6545, 287, 669, 777, 5463, 1655, 1599, 561, 4585, 3413,
  4745, 1771, 2011, 1161, 1729, 3757, 3753, 321, 3265, 3263, 623, 775, 6397, 129, 4667, 759, 3767, 1529, 6543, 4707,
  3835, 1435, 651, 8929, 569, 527, 3287, 1595, 6063, 2795, 1003, 1731, 4943, 4963, 597, 4669, 1531, 1523, 625, 4297,
  599, 657, 571, 873, 3755, 2969, 1725, 4603, 1447, 3267, 5375, 1683,
];

// ReuGT `World.h:9435` - seeds + low rarity pool (it re-lists the blocks pool tail).
const POOL_SEEDS = [
  3567, 13, 57, 17, 381, 1139, 21, 101, 379, 117, 27, 23, 581, 195, 105, 191, 377, 1307, 697, 881, 167, 185, 1323,
  165, 3783, 369, 25, 171, 53, 103, 179, 29, 249, 177, 1325, 337, 189, 169, 55, 223, 175, 885, 119, 3573, 199, 549,
  681, 655, 107, 163, 31, 671, 889, 887, 193, 127, 1433, 173, 7631, 413, 3571, 3569, 2809, 9393, 225, 111, 109, 201,
  59, 607, 285, 2029, 2013, 2015, 1611, 995, 997, 963, 1481, 219, 197, 2023, 2021, 9331, 1305, 823, 1039, 231, 487,
  483, 2019, 427, 1757, 2009, 281, 781, 329, 459, 1041, 421, 2787, 2789, 1043, 2797, 181, 613, 65, 4983, 283, 553,
  425, 4635, 987, 627, 2017, 989, 61, 4639, 973, 3523, 331, 265, 859, 433, 253, 339, 1105, 439, 4567, 333, 677, 5673,
  1427, 5603, 183, 10533, 5731, 7223, 10833, 6035, 6813, 1113, 1047, 653, 2811, 4703, 1429, 847, 665,
];

const GROWTOKEN_ID = 1486;

function rollCount(maxExclusive: number): number {
  // ReuGT uses `rand() % n + 1`.
  return Math.floor(Math.random() * maxExclusive) + 1;
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** ReuGT `today_day` - the day of month the quest is keyed on. */
export function todayDay(date = new Date()): number {
  return date.getDate();
}

export function dateKey(date = new Date()): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

function rollDailyQuest(date = new Date()): DailyQuest {
  const jitter = () => (Math.random() < 0.5 ? -1 : 0);
  const item1 = pick(POOL_BLOCKS) + jitter();
  const item2 = pick(POOL_SEEDS) + jitter();
  return {
    item1,
    item2,
    item1c: rollCount(200),
    item2c: rollCount(100),
    day: todayDay(date),
    dayKey: dateKey(date),
  };
}

export class DailyQuestStore {
  private readonly file: string;
  private current: DailyQuest | null = null;

  constructor(dataStoreDir: string) {
    this.file = path.join(dataStoreDir, "daily_quest.json");
  }

  /** ReuGT `daily_quest()`: load, and roll again when the stored day is not today. */
  get(date = new Date()): DailyQuest {
    const key = dateKey(date);
    if (this.current && this.current.dayKey === key) return this.current;
    if (!this.current) this.load();
    if (this.current && this.current.dayKey === key) return this.current;
    this.current = rollDailyQuest(date);
    this.save();
    return this.current;
  }

  /** ReuGT stores the turn-in day as `pInfo(peer)->dd`, compared against `today_day`. */
  isClaimed(turnedInDayKey: number | undefined, date = new Date()): boolean {
    return turnedInDayKey === dateKey(date);
  }

  /** True when the player still owes today's delivery. */
  isOpen(turnedInDayKey: number | undefined, date = new Date()): boolean {
    return !this.isClaimed(turnedInDayKey, date);
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.file)) return;
      const raw = JSON.parse(fs.readFileSync(this.file, "utf8")) as Partial<DailyQuest> & { day?: number };
      if (
        typeof raw.item1 === "number" &&
        typeof raw.item2 === "number" &&
        typeof raw.item1c === "number" &&
        typeof raw.item2c === "number"
      ) {
        const day = typeof raw.day === "number" ? raw.day : 0;
        // Older files only carried the day of month; reconstruct the full key from today.
        const now = new Date();
        const dayKey =
          typeof raw.dayKey === "number"
            ? raw.dayKey
            : day === now.getDate()
              ? dateKey(now)
              : 0;
        this.current = { item1: raw.item1, item2: raw.item2, item1c: raw.item1c, item2c: raw.item2c, day, dayKey };
      }
    } catch {
      this.current = null;
    }
  }

  private save(): void {
    try {
      fs.writeFileSync(this.file, JSON.stringify(this.current) + "\n");
    } catch {
      /* the quest still works for the rest of the session */
    }
  }
}

const stores = new WeakMap<object, DailyQuestStore>();

/** One store per server context, so every player sees the same roll for the day. */
export function dailyQuestFor(ctx: { dataStoreDir: string }, date = new Date()): DailyQuest {
  let store = stores.get(ctx);
  if (!store) {
    store = new DailyQuestStore(ctx.dataStoreDir);
    stores.set(ctx, store);
  }
  return store.get(date);
}

export { GROWTOKEN_ID };