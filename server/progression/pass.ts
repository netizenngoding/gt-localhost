/**
 * Grow Pass, Life Goals and Daily Bonus state.
 *
 * ReuGT (`WorldInfo.h:11628 DialogHandle::GrowPass`, `BaseServer.h:368 Gp_Prize`,
 * `Source.cpp:3155 claim_reward`) and AstroVerse (`WorldInfo.h:11628`, `BaseServer.h:368`)
 * ship the same system, so the tables below are copied from the reference prize map
 * in reference order.
 */
import type { PlayerAccount } from "../database/peer";

export interface PassReward {
  key: string;
  points: number;
  itemId: number;
  count: number;
  page: number;
  royal: boolean;
}

/** Growtopia season points, one bar span per reward page (packet 1..5). */
export const PASS_PAGE_MAX: readonly number[] = [900, 2100, 3900, 5800, 8400];

/** Reward pages exactly as Growtopia sends them (5 pages, 900..8400 points). */
export const PASS_REWARDS: readonly PassReward[] = [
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
  { key: "claim_p2p_7000", points: 7000, itemId: 10836, count: 1, page: 5, royal: true },
  { key: "claim_f2p_7000", points: 7000, itemId: 8196, count: 1, page: 5, royal: false },
  { key: "claim_p2p_7400", points: 7400, itemId: 2480, count: 1, page: 5, royal: true },
  { key: "claim_p2p_7800", points: 7800, itemId: 13574, count: 1, page: 5, royal: true },
  { key: "claim_f2p_7800", points: 7800, itemId: 2992, count: 1, page: 5, royal: false },
  { key: "claim_p2p_8400", points: 8400, itemId: 20694, count: 1, page: 5, royal: true },
  { key: "claim_f2p_8400", points: 8400, itemId: 5202, count: 1, page: 5, royal: false },
];
export const PASS_REWARD_BY_KEY = new Map(PASS_REWARDS.map((r) => [r.key, r]));
export function pageForPoints(points: number): number {
  const p = Math.max(0, Math.floor(points));
  for (let i = 0; i < PASS_PAGE_MAX.length; i++) if (p <= PASS_PAGE_MAX[i]) return i + 1;
  return PASS_PAGE_MAX.length;
}

export function pageSpan(page: number): number {
  return PASS_PAGE_MAX[Math.max(0, Math.min(PASS_PAGE_MAX.length - 1, page - 1))];
}
export type BonusKey = "gems" | "fish" | "surgery" | "geiger" | "token" | "wolf" | "mega";

export const BONUS_POINTS: Record<BonusKey, number> = {
  gems: 10,
  fish: 10,
  surgery: 10,
  geiger: 10,
  token: 10,
  wolf: 10,
  mega: 40,
};

export const BONUS_LABELS: Record<BonusKey, string> = {
  gems: "`8Gem Bonus``: Earn 30 Gems, for 3 bonus Gems",
  fish: "`8Fish Bonus``: Double fish for your first catch when Fishing.",
  surgery: "`8Surgery Bonus``: Double prize for your first Surgery.",
  geiger: "`8Geiger Bonus``: Double items with your first Geiger Counter use.",
  token: "`8Token Bonus``: Get 1,000xp with your first Growtoken.",
  wolf: "`8Wolf Bonus``: Double prize for your first Wolfworld.",
  mega: "`8Mega Bonus``: Get 2 Growtokens for earning all other Daily Bonuses!",
};

export const BONUS_ORDER: readonly BonusKey[] = ["gems", "fish", "surgery", "geiger", "token", "wolf", "mega"];

export const MEGA_REQUIREMENTS: readonly BonusKey[] = ["gems", "fish", "surgery", "geiger", "token", "wolf"];

export interface LifeGoalState {
  givenUp?: boolean;
  progress?: number;
  completed?: boolean;
}

export interface PassState {
  points?: number;
  royal?: boolean;
  claimed?: string[];
  bonusDay?: number;
  bonusClaimed?: string[];
  goals?: { seed?: LifeGoalState; gem?: LifeGoalState; exp?: LifeGoalState };
}

type PassAccount = PlayerAccount & { growPass?: PassState };

export function passState(acct: PassAccount): PassState {
  if (!acct.growPass || typeof acct.growPass !== "object") acct.growPass = {};
  const st = acct.growPass;
  if (!Array.isArray(st.claimed)) st.claimed = [];
  if (!Array.isArray(st.bonusClaimed)) st.bonusClaimed = [];
  if (!st.goals || typeof st.goals !== "object") st.goals = {};
  return st;
}

export function passPoints(acct: PassAccount): number {
  const p = passState(acct).points;
  return typeof p === "number" && Number.isFinite(p) ? Math.max(0, Math.floor(p)) : 0;
}

export function addPassPoints(acct: PassAccount, amount: number): number {
  const st = passState(acct);
  st.points = passPoints(acct) + Math.max(0, Math.floor(amount));
  return st.points;
}

export function isRoyal(acct: PassAccount): boolean {
  return passState(acct).royal === true;
}

export function setRoyal(acct: PassAccount, royal: boolean): void {
  passState(acct).royal = royal;
}

export function hasClaimed(acct: PassAccount, key: string): boolean {
  return passState(acct).claimed!.includes(key);
}

export function markClaimed(acct: PassAccount, key: string): void {
  const st = passState(acct);
  if (!st.claimed!.includes(key)) st.claimed!.push(key);
}

export function bonusDay(date = new Date()): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

export function bonusClaimedToday(acct: PassAccount, date = new Date()): string[] {
  const st = passState(acct);
  const today = bonusDay(date);
  if (st.bonusDay !== today) {
    st.bonusDay = today;
    st.bonusClaimed = [];
  }
  return st.bonusClaimed!;
}

export function canClaimBonus(acct: PassAccount, key: BonusKey, date = new Date()): boolean {
  return !bonusClaimedToday(acct, date).includes(key);
}

export function claimBonus(acct: PassAccount, key: BonusKey, date = new Date()): boolean {
  const list = bonusClaimedToday(acct, date);
  if (list.includes(key)) return false;
  if (key === "mega") {
    const allOthers = MEGA_REQUIREMENTS.every((k) => list.includes(k));
    if (!allOthers) return false;
  }
  list.push(key);
  addPassPoints(acct, BONUS_POINTS[key]);
  return true;
}

export interface LifeGoalDef {
  key: "seed" | "gem" | "exp";
  label: string;
  icon: number;
  requirement: number;
  points: number;
}

export const LIFE_GOALS: readonly LifeGoalDef[] = [
  { key: "seed", label: "`8Seed Goal:`` Earn 1,000 XP", icon: 3, requirement: 1000, points: 20 },
  { key: "gem", label: "`8Gem Goal: ``Smash 1000 rarity of blocks", icon: 112, requirement: 1000, points: 20 },
  { key: "exp", label: "`8Experience Goal:`` Harvest 800 rarity from trees", icon: 1488, requirement: 800, points: 20 },
];

export function lifeGoalState(acct: PassAccount, key: LifeGoalDef["key"]): LifeGoalState {
  const goals = passState(acct).goals!;
  const cur = goals[key];
  if (!cur || typeof cur !== "object") goals[key] = {};
  return goals[key] as LifeGoalState;
}

export function addLifeGoalProgress(acct: PassAccount, key: LifeGoalDef["key"], amount: number): boolean {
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

export function giveUpLifeGoal(acct: PassAccount, key: LifeGoalDef["key"]): boolean {
  const st = lifeGoalState(acct, key);
  if (st.completed || st.givenUp) return false;
  st.givenUp = true;
  return true;
}