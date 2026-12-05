/**
 * Grow Pass + Role Quests dialogs.
 *
 * Grow Pass: byte for byte from the Growtopia packet the owner captured
 * (5 pages, 8400 points, claim_p2p_* / claim_f2p_* tiers).
 * Role Quests: `roleQuests` packet sequence from the same capture.
 */
import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import { DialogBuilder } from "../tools/create_dialog";
import { OnConsoleMessage, OnDialogRequest } from "../onVariant";
import { consumeInventoryTotal, giveInventoryTotal, inventoryTotal } from "../gamePacket/item_activate";
import {
  BONUS_LABELS,
  BONUS_ORDER,
  BONUS_POINTS,
  LIFE_GOALS,
  MEGA_REQUIREMENTS,
  PASS_PAGE_MAX,
  pageForPoints,
  pageSpan,
  PASS_REWARDS,
  PASS_REWARD_BY_KEY,
  bonusClaimedToday,
  addPassPoints,
  claimBonus,
  giveUpLifeGoal,
  hasClaimed,
  isRoyal,
  lifeGoalState,
  markClaimed,
  passPoints,
  setRoyal,
} from "../progression/pass";
import { dailyQuestFor } from "../progression/daily_quest";
import { registerRoleQuestHook } from "../progression/service";

const GT = "`";
const WORLD_LOCK_ID = 1796;
const GROW_PASS_PRICE_WL = 1500;

const lastPage = new WeakMap<PlayerSession, number>();

const TAB_ART = "interface/large/btn_passtabs.rttex";
const TAB_IDS = ["rewards", "tasks", "perks"] as const;
type TabId = (typeof TAB_IDS)[number];

/** Growtopia season points; a page bar spans up to that page last point. */
const PASS_PAGES = PASS_PAGE_MAX.length;
const PAGE_LEFTS = ["0.166667", "0.333333", "0.5", "0.666667", "0.833333", "1"];

/** Royal perks list, straight from the Growtopia Royal Grow Pass dialog. */
const ROYAL_PERKS: readonly string[] = [
  "Double Grow Pass Points for all Grow Pass Activities",
  "Unlock all daily bonuses",
  "Claim 5,500 gems every day",
  "A Growth Time reduction on all seeds planted",
  "A Chance for Bonus XP",
  "Exclusive skin colours",
  "Go in the draw to pick the \"sub item\" for next month's Royal Grow Pass.",
];

function tabFrame(selected: TabId, tab: TabId): string {
  if (selected === "rewards") return tab === "rewards" ? "1,0" : tab === "tasks" ? "0,1" : "0,2";
  if (selected === "tasks") return tab === "rewards" ? "0,0" : tab === "tasks" ? "1,1" : "0,2";
  return tab === "rewards" ? "0,0" : tab === "tasks" ? "0,1" : "1,2";
}

/** start_custom_tabs block with the selected tab on its highlighted frame. */
function tabs(selected: TabId): string {
  const lines = ["start_custom_tabs|"];
  for (const tab of TAB_IDS) {
    lines.push("add_custom_button|tab_" + tab + "|image:" + TAB_ART + ";image_size:228,92;frame:" + tabFrame(selected, tab) + ";width:0.15;min_width:60;|");
  }
  lines.push("end_custom_tabs|");
  return lines.join("\n");
}

/** "All daily activities will reset in 7 hours 14 mins 4 secs" - Growtopia wording. */
function resetText(): string {
  const now = new Date();
  const next = new Date(now.getTime());
  next.setHours(24, 0, 0, 0);
  const total = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  const parts: string[] = [];
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours) parts.push(hours + " hours");
  if (mins) parts.push(mins + " mins");
  parts.push(secs + " secs");
  return parts.join(" ");
}

function pageFor(points: number): number {
  return pageForPoints(points);
}

type PassRewardRow = (typeof PASS_REWARDS)[number];

function rewardOpen(points: number, royal: boolean, r: PassRewardRow): boolean {
  return points >= r.points && (!r.royal || royal);
}

/** battlepass_rewards page, byte for byte the Growtopia layout. */
function rewardsTab(session: PlayerSession, page: number): string {
  const acct = session.account;
  const points = passPoints(acct);
  const royal = isRoyal(acct);
  const span = pageSpan(page);
  const shown = Math.max(0, Math.min(points, span));
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  dlg.raw(tabs("rewards"));
  dlg.embedData("page", page - 1);
  dlg.raw("add_label_with_icon|big|Grow Pass|left|9222|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_custom_textbox|" + GT + "oGrow Pass Points: " + points + "/8400" + GT + GT + "|size:medium|");
  dlg.raw("add_custom_margin|x:0;y:150|");
  dlg.raw("add_textured_progress_bar|interface/large/gui_event_bar.rttex|0|6||" + shown + "|" + span + "|pre_icon|6|0.05|0|1000|64|0.005|barBG_0|");
  dlg.raw("add_custom_margin|x:0;y:150|");
  // Royal tiers sit above the bar (top:-1.0) and free tiers below it (top:1.0);
  // one slot per point threshold, six slots per page, as Growtopia lays it out.
  const tiers = PASS_REWARDS.filter((r) => r.page === page)
    .slice()
    .sort((a, b) => a.points - b.points || (a.royal === b.royal ? 0 : a.royal ? -1 : 1));
  const thresholds: number[] = [];
  for (const r of tiers) if (!thresholds.includes(r.points)) thresholds.push(r.points);
  for (const r of tiers) {
    const claimed = hasClaimed(acct, r.key);
    const open = !claimed && rewardOpen(points, royal, r);
    const colour = open ? "color:255,255,255,255;border:blue;" : "color:128,128,128,180;border:grey;";
    const icon = claimed ? 6292 : r.itemId;
    const left = PAGE_LEFTS[Math.min(PAGE_LEFTS.length - 1, thresholds.indexOf(r.points))];
    dlg.raw("add_custom_button|" + r.key + "|icon:" + icon + ";state:enabled;" + colour + "preset:listitem;margin_rself:0,"
      + (r.royal ? "-0.5" : "0.25") + ";anchor:barBG_0;top:" + (r.royal ? "-1.0" : "1.0") + ";left:" + left + ";display:inline_free;|");
    dlg.raw("add_custom_label|" + r.count + "|target:" + r.key + ";top:0.25;left:0.25;size:small|");
    dlg.raw("add_custom_label|" + GT + "5" + r.points + "|target:" + r.key + ";top:0.62;|");
  }
  dlg.raw("reset_placement_x|");
  if (page > 1) dlg.raw("add_custom_button|previous|image:interface/large/gui_left_arrow_btn.rttex;image_size:64,64;frame:0,0;anchor:barBG_0;top:3;left:0;|");
  dlg.raw("add_custom_label|" + page + "/" + PASS_PAGES + "|target:barBG_0;top:3.5;left:0.5;size:medium|");
  dlg.raw("reset_placement_x|");
  dlg.raw("add_spacer|big|");
  if (page < PASS_PAGES) dlg.raw("add_custom_button|next|image:interface/large/gui_right_arrow_btn.rttex;image_size:64,64;frame:0,0;anchor:barBG_0;top:3;left:0.915;|");
  dlg.raw("reset_placement_x|");
  dlg.raw("add_label_with_icon|big|Royal Grow Pass Perks|left|9222|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_custom_textbox|" + GT + "wExclusive buffs that are available for the entire month for all Royal Grow Pass members." + GT + GT + "|size:medium|");
  dlg.raw("add_spacer|small|");
  dlg.raw(royal
    ? "add_button|purchasePass|" + GT + "2You are a Royal Grow Pass member!" + GT + GT + "|noflags|0|0|"
    : "add_button|purchasePass|Purchase " + GT + "5Royal Grow Pass" + GT + GT + " (" + GROW_PASS_PRICE_WL + " World Locks)|noflags|0|0|");
  dlg.raw("add_spacer|small|");
  for (const perk of ROYAL_PERKS) dlg.raw("add_custom_textbox|" + GT + "s - " + perk + GT + GT + "|size:medium|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_quick_exit|");
  return dlg.endDialog("battlepass_rewards", "", "Close");
}

const ROLES = ["Farmer", "Builder", "Fishing", "Chef", "Surgeon", "Star Captain"] as const;
export type RoleName = (typeof ROLES)[number];

const ROLE_ICON: Record<RoleName, number> = { Farmer: 1300, Builder: 1500, Fishing: 1300, Chef: 1500, Surgeon: 1300, "Star Captain": 1300 };
const ROLE_POINTS: Record<RoleName, number> = { Farmer: 270, Builder: 230, Fishing: 337, Chef: 230, Surgeon: 270, "Star Captain": 270 };
const ROLE_UNIT: Record<RoleName, string> = { Farmer: "Farming", Builder: "Building", Fishing: "Fishing", Chef: "Cooking", Surgeon: "Surgery", "Star Captain": "Startopia" };
const ROLE_SPECIALTY_ICON: Record<RoleName, number> = { Farmer: 7064, Builder: 7070, Fishing: 7072, Chef: 7076, Surgeon: 7068, "Star Captain": 7074 };

/** Quest wording + target per role, Growtopia style (see the `roleQuests` packet). */
const ROLE_QUEST_DEF: Record<RoleName, { text: string; noun: string; metric: "blocks_placed" | "blocks_broken" | "trees_harvested" | "consumables_used"; target: number }> = {
  Farmer: { text: "Splice " + GT + "9200 trees with a rarity above 20" + GT + GT, noun: "Trees", metric: "trees_harvested", target: 200 },
  Builder: { text: "Place " + GT + "9200 blocks" + GT + GT, noun: "Blocks", metric: "blocks_placed", target: 200 },
  Fishing: { text: "Catch " + GT + "220 fish" + GT + GT, noun: "Fish", metric: "blocks_broken", target: 20 },
  Chef: { text: "Cook " + GT + "25 dishes" + GT + GT, noun: "Dishes", metric: "consumables_used", target: 5 },
  Surgeon: { text: "Perform " + GT + "25 surgeries" + GT + GT, noun: "Surgeries", metric: "blocks_broken", target: 5 },
  "Star Captain": { text: "Complete " + GT + "25 Startopia missions" + GT + GT, noun: "Missions", metric: "consumables_used", target: 5 },
};

/** A start request opens the confirmation first; this remembers it for the next click. */
const pendingConfirm = new WeakMap<PlayerSession, { role: RoleName; at: number }>();

/** Where `Return` goes: the page the player came from, never a surprise. */
const backStack = new WeakMap<PlayerSession, string[]>();

function pushBack(session: PlayerSession, page: string): void {
  const stack = backStack.get(session) ?? [];
  stack.push(page);
  backStack.set(session, stack);
}

function popBack(session: PlayerSession): string | undefined {
  return backStack.get(session)?.pop();
}

const ROLE_COUNTER: Record<RoleName, { metric: "blocks_placed" | "blocks_broken" | "trees_harvested" | "consumables_used"; target: number }> = {
  Farmer: { metric: "trees_harvested", target: 200 },
  Builder: { metric: "blocks_placed", target: 200 },
  Fishing: { metric: "blocks_broken", target: 20 },
  Chef: { metric: "consumables_used", target: 5 },
  Surgeon: { metric: "blocks_broken", target: 5 },
  "Star Captain": { metric: "consumables_used", target: 5 },
};

/** What the active quest asks for, Growtopia wording. */
const ROLE_QUEST_TEXT: Record<RoleName, string> = {
  Farmer: "Plant " + GT + "9100 of Brown Block Seed" + GT + GT,
  Builder: "Place " + GT + "9100 blocks" + GT + GT,
  Fishing: "Catch " + GT + "95 fish" + GT + GT,
  Chef: "Cook " + GT + "95 dishes" + GT + GT,
  Surgeon: "Successfully perform " + GT + "95 surgeries" + GT + GT,
  "Star Captain": "Complete " + GT + "95 Startopia missions" + GT + GT,
};
const ROLE_LEVELS: Record<RoleName, string[][]> = {
  "Farmer": [
    ["`a(Locked) Munchin' Straw``"],
    ["`a(Locked) Green Thumb: 0.5% chances of receiving bonus Gems when harvesting trees``"],
    ["`a(Locked) Adds a chance to get Beat-root Block as a bonus drop from harvesting trees``"],
    ["`a(Locked) Adds a chance to get Fallen Pillar as a bonus drop from harvesting trees``", "`a(Locked) Green Thumb (level 2) - Chance increase to 1%``"],
    ["`a(Locked) Adds a chance to get Carrot Block as a bonus drop from harvesting trees``"],
    ["`a(Locked) Green Thumb (level 3) - Chance increase to 1.5%``"],
    ["`a(Locked) Adds a chance to get Bloccoli Mini-Tree as a bonus drop from harvesting trees``"],
    ["`a(Locked) Adds a chance to get Strawberry Block as a bonus drop from harvesting trees``", "`a(Locked) Green Thumb (level 4) - Chance increase to 2%``"],
    ["`a(Locked) Riding Bull``"],
    ["`a(Locked) Adds a chance to get Saffron Crocus Flower as a bonus drop from harvesting trees``", "`a(Locked) Green Thumb (level 5) - Chance increase to 3%``", "`a(Locked) Unique Farmer's Flag and skin! - Show off your mastery with a flag beside your name``"],
  ],
  "Builder": [
    ["`a(Locked) Yellow Hardhat``"],
    ["`a(Locked) Frugal Framework: 0.5% chance of dropping double blocks when breaking blocks``"],
    ["`a(Locked) Craft Unstable Tesseract``"],
    ["`a(Locked) Craft Stone Gargoyle Wings``", "`a(Locked) Frugal Framework (level 2) - Chance increase to 1%``"],
    ["`a(Locked) Craft Anomalizing Elegant Trowel``", "`a(Locked) Craft Anomalizing Elegant Cultivator``", "`a(Locked) Craft Anomalizing Elegant Bone Saw``", "`a(Locked) Craft Anomalizing Elegant Scanner``"],
    ["`a(Locked) Craft Gaia's Beacon``", "`a(Locked) Frugal Framework (level 3) - Chance increase to 1.5%``"],
    ["`a(Locked) Craft Anomalizing Elegant Scythe``", "`a(Locked) Craft Anomalizing Anomarod``", "`a(Locked) Craft Anomalizing Elegant Hammer``", "`a(Locked) Craft Anomalizing Elegant Rolling Pin``"],
    ["`a(Locked) Craft Heart of Gaia``", "`a(Locked) Frugal Framework (level 4) - Chance increase to 2%``"],
    ["`a(Locked) Craft Tesseract Manipulator``"],
    ["`a(Locked) Craft Techno-Organic Engine``", "`a(Locked) Frugal Framework (level 5) - Chance increase to 3%``", "`a(Locked) Unique Builder's Flag and skin! - Show off your mastery with a flag beside your name``"],
  ],
  "Fishing": [
    ["`a(Locked) Fishing Wader Boots``"],
    ["`a(Locked) Angler's Almanac: 0.5% increase increase in size of catch when fishing and fish growth when training``"],
    ["`a(Locked) Adds a chance to get Aquamarine Stone as a bonus drop from fishing``"],
    ["`a(Locked) Adds a chance to get Primordial Ooze as a bonus drop from fishing``", "`a(Locked) Angler's Almanac (level 2): Chance increase to 1%``"],
    ["`a(Locked) Adds a chance to get Sea Sponge as a bonus drop from fishing``"],
    ["`a(Locked) Adds a chance to get Oil Slick as a bonus drop from fishing``", "`a(Locked) Angler's Almanac (level 3): Chance increase to 1.5%``"],
    ["`a(Locked) Adds a chance to get Naval Mine as a bonus drop from fishing``"],
    ["`a(Locked) Fishing Dinghy``", "`a(Locked) Angler's Almanac (level 4): Chance increase to 2%``"],
    ["`a(Locked) Adds a chance to get Mint as a bonus drop from fishing``"],
    ["`a(Locked) Adds a chance to get Quantum Starfish as a bonus drop from fishing``", "`a(Locked) Angler's Almanac (level 5): Chance increase to 3%``", "`a(Locked) Unique Fishers Flag and skin! - Show off your mastery with a flag beside your name``"],
  ],
  "Chef": [
    ["`a(Locked) Cupcake Apron``"],
    ["`a(Locked) Tuned Taste: 0.5% chance of receiving double Mac n' Cheese Stars from cooking``"],
    ["`a(Locked) Cook Composer's Cookie``"],
    ["`a(Locked) Cook Glutton's Gazpacho``", "`a(Locked) Tuned Taste (level 2): Chance increase to 1%``"],
    ["`a(Locked) Craft Delicate Potion``", "`a(Locked) Craft Pristine Potion``"],
    ["`a(Locked) Cook Growlectables``", "`a(Locked) Tuned Taste (level 3): Chance increase to 1.5%``"],
    ["`a(Locked) Craft Elegant Potion``", "`a(Locked) Craft Exquisite Potion``", "`a(Locked) Craft Plasma Hair``"],
    ["`a(Locked) Cook Skill Spice``", "`a(Locked) Tuned Taste (level 4): Chance increase to 2%``"],
    ["`a(Locked) Exchange 1x Marshmallow for 45x World Lock (Chef Exchange)``", "`a(Locked) Cook Gemonade``"],
    ["`a(Locked) Cook Flashback Flan``", "`a(Locked) Tuned Taste (level 5): Chance increase to 3%``", "`a(Locked) Unique Chefs Flag and skin! - Show off your mastery with a flag beside your name``"],
  ],
  "Surgeon": [
    ["`a(Locked) EMT Jumpsuit``"],
    ["`a(Locked) Steady Hands: 0.5% increase to success chance when using surgery tools``"],
    ["`a(Locked) Adds a chance to get Bio-Waste as a bonus drop from successful surgeries``"],
    ["`a(Locked) Adds a chance to get Tiled Hospital Wall as a bonus drop from successful surgeries``", "`a(Locked) Steady Hands (level 2): Chance increase to 1%``"],
    ["`a(Locked) Adds a chance to get Toffee Block as a bonus drop from successful surgeries``"],
    ["`a(Locked) Adds a chance to get Electrical Power Cube as a bonus drop from successful surgeries``", "`a(Locked) Steady Hands (level 3): Chance increase to 1.5%``"],
    ["`a(Locked) Adds a chance to get Operating Theater Lamp as a bonus drop from successful surgeries``"],
    ["`a(Locked) Steady Hands (level 4): Chance increase to 2%``"],
    ["`a(Locked) Adds a chance to get Tiled Staircase as a bonus drop from successful surgeries``"],
    ["`a(Locked) Adds a chance to get Slip 'n' Slide Slime Floor as a bonus drop from successful surgeries``", "`a(Locked) Wheelchair Speedster``", "`a(Locked) Steady Hands (level 5): Chance increase to 3%``", "`a(Locked) Unique Surgeons Flag and skin! - Show off your mastery with a flag beside your name``"],
  ],
  "Star Captain": [
    ["`a(Locked) Star Captain's Hat``"],
    ["`a(Locked) Aye Aye Captain: 0.5% chance of receiving double Buckazoid and starmiles from Startopia missions``"],
    ["`a(Locked) Adds a chance to get Space Rock as a bonus drop from successful Startopia missions``"],
    ["`a(Locked) Craft Star Tool Nanoforge``", "`a(Locked) Aye Aye Captain (level 2): Chance increase to 1%``"],
    ["`a(Locked) Exchange 1x Encapsulated Galaxy for 25x Buckazoid (Startopia Exchange)``", "`a(Locked) Adds a chance to get Starship Packing Crate as a bonus drop from successful Startopia missions``"],
    ["`a(Locked) Adds a chance to get HyperTech Multi-Jet Energy Pulser as a bonus drop from successful Startopia missions``", "`a(Locked) Aye Aye Captain (level 3): Chance increase to 1.5%``"],
    ["`a(Locked) Adds a chance to get Encapsulated Galaxy as a bonus drop from successful Startopia missions``"],
    ["`a(Locked) Aye Aye Captain (level 4): Chance increase to 2%``"],
    ["`a(Locked) Adds a chance to get Energy Capsule as a bonus drop from successful Startopia missions``"],
    ["`a(Locked) Adds a chance to get Starship Turbo Fan as a bonus drop from successful Startopia missions``", "`a(Locked) Aye Aye Captain (level 5): Chance increase to 3%``", "`a(Locked) Unique Star Captain Flag and skin! - Show off your mastery with a flag beside your name``"],
  ],
};

const ROLE_REWARD_ICONS: Record<RoleName, number[]> = {
  "Farmer": [6898, 7064, 6956, 7156, 7064, 6960, 7064, 6962, 6964, 7064, 6966, 6968, 7064, 7064],
  "Builder": [6896, 7070, 6948, 7150, 7070, 6934, 6936, 6930, 6944, 6946, 7070, 6928, 6932, 6926, 7312, 6950, 7070, 6952, 6954, 7070, 7070],
  "Fishing": [6902, 7072, 6986, 6988, 7072, 6992, 7158, 7072, 6994, 6996, 7072, 6998, 7002, 7072, 7072],
  "Chef": [7020, 7076, 6906, 6908, 7076, 6918, 6920, 6910, 7076, 6922, 6924, 7152, 6912, 7076, 4624, 6914, 6916, 7076, 7076],
  "Surgeon": [6900, 7068, 6970, 7154, 7068, 6972, 6976, 7068, 6978, 7068, 6980, 6984, 6982, 7068, 7068],
  "Star Captain": [6904, 7074, 7006, 7008, 7074, 7012, 7010, 7160, 7074, 7012, 7074, 7016, 7018, 7074, 7074],
};

interface RoleQuestState {
  role: RoleName;
  startedAt: number;
  base: number;
  target: number;
  done: boolean;
}

interface RoleQuestStore {
  day?: string;
  done: number;
  quest?: RoleQuestState;
}

function roleQuestStore(account: PlayerSession["account"]): RoleQuestStore {
  const acct = account as unknown as { roleQuest?: RoleQuestStore };
  return (acct.roleQuest ??= { done: 0 });
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatSpan(total: number): string {
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const parts: string[] = [];
  if (days) parts.push(days + (days === 1 ? " day" : " days"));
  if (hours) parts.push(hours + (hours === 1 ? " hour" : " hours"));
  if (mins) parts.push(mins + (mins === 1 ? " min" : " mins"));
  parts.push(secs + (secs === 1 ? " sec" : " secs"));
  return parts.join(" ");
}

/** "Your quests will reset in: 23 mins 6 secs!" */
function shortSpan(ms: number): string {
  return formatSpan(Math.max(0, Math.floor(ms / 1000)));
}

function msUntilMidnight(): number {
  const now = new Date();
  const next = new Date(now.getTime());
  next.setHours(24, 0, 0, 0);
  return next.getTime() - now.getTime();
}

/** Roll the day's role-quest bookkeeping over once the clock passes midnight. */
function syncRoleQuestDay(account: PlayerSession["account"]): void {
  const st = roleQuestStore(account);
  const day = todayKey();
  if (st.day !== day) {
    st.day = day;
    st.done = 0;
    st.quest = undefined;
  }
}

/** Grow Pass points a single Role Quest hands out, as Growtopia states. */
export const ROLE_QUEST_POINTS = 20;

function roleQuestProgress(session: PlayerSession, base: number, target: number, metric: string): number {
  const counters = ((session.account.progression as { counters?: Record<string, number> } | undefined)?.counters) ?? {};
  const now = Number(counters[metric] || 0);
  return Math.max(0, Math.min(target, now - base));
}

/** Counts the progress made since the quest started and pays out once it is met. */
export function checkRoleQuest(ctx: ServerContext, session: PlayerSession): void {
  const acct = session.account;
  syncRoleQuestDay(acct);
  const st = roleQuestStore(acct);
  const quest = st.quest;
  if (!quest || quest.done) return;
  const def = ROLE_COUNTER[quest.role];
  if (roleQuestProgress(session, quest.base, quest.target, def.metric) < quest.target) return;
  quest.done = true;
  st.done += 1;
  st.quest = undefined;
  addPassPoints(acct, ROLE_QUEST_POINTS);
  ctx.dirty = true;
  // Fishing Day: the featured role pays 25% more points, as Growtopia advertises.
  const payout = quest.role === "Fishing" ? Math.round(ROLE_POINTS.Fishing) : ROLE_POINTS[quest.role];
  OnConsoleMessage(session, ">> Role Quest complete! You earned " + GT + "2" + payout + GT + GT + " " + GT + "9" + ROLE_UNIT[quest.role] + " Points!" + GT + GT);
  OnConsoleMessage(session, ">> You earned " + GT + "2" + ROLE_QUEST_POINTS + GT + GT + " Grow Pass Points.");
}

export function startRoleQuest(ctx: ServerContext, session: PlayerSession, role: RoleName): void {
  const acct = session.account;
  syncRoleQuestDay(acct);
  const st = roleQuestStore(acct);
  if (st.quest) {
    OnConsoleMessage(session, "You already have an active Role Quest.");
    openRoleQuests(ctx, session);
    return;
  }
  const def = ROLE_COUNTER[role];
  const counters = ((acct.progression as { counters?: Record<string, number> } | undefined)?.counters) ?? {};
  st.quest = { role, startedAt: Date.now(), base: Number(counters[def.metric] || 0), target: def.target, done: false };
  ctx.dirty = true;
  OnConsoleMessage(session, ">> You started a " + role + " Quest.");
  openRoleQuests(ctx, session);
}

export function cancelRoleQuest(ctx: ServerContext, session: PlayerSession): void {
  const st = roleQuestStore(session.account);
  if (!st.quest) return;
  st.quest = undefined;
  ctx.dirty = true;
  OnConsoleMessage(session, ">> You cancelled your Role Quest.");
  openRoleQuests(ctx, session);
}

function bonusRow(session: PlayerSession, key: keyof typeof BONUS_LABELS): string {
  const acct = session.account;
  const claimed = bonusClaimedToday(acct).includes(key);
  const lines = ["add_label_with_icon|small|" + BONUS_LABELS[key] + "|left|2946|"];
  lines.push("add_custom_textbox|" + GT + "5 " + BONUS_POINTS[key] + " Grow Pass Points" + GT + GT + "|size:small;|");
  if (isRoyal(acct) && !claimed) {
    lines.push("add_button|claim_bonus_" + key + "|" + GT + "2Claim " + BONUS_POINTS[key] + " Grow Pass Points" + GT + GT + "|noflags|0|0|");
  }
  return lines.join("\n");
}

function lifeGoalLine(session: PlayerSession, key: "seed" | "gem" | "exp"): string {
  const def = LIFE_GOALS.find((g) => g.key === key)!;
  const st = lifeGoalState(session.account, key);
  let text: string;
  if (st.givenUp) text = def.label.split(":")[0] + ": " + GT + "4GIVEN UP!";
  else if (st.completed) text = def.label.split(":")[0] + ": " + GT + "2COMPLETED!";
  else {
    const have = Math.min(def.requirement, st.progress || 0);
    const suffix = have >= def.requirement ? GT + "2(OK)" + GT + GT : "(" + have + "/" + def.requirement + ")";
    text = def.label + " " + suffix;
  }
  return "add_label_with_icon|small|" + text + "|left|" + def.icon + "|";
}

function tasksTab(ctx: ServerContext, session: PlayerSession): string {
  const acct = session.account;
  const royal = isRoyal(acct);
  const goalsDone = (["seed", "gem", "exp"] as const).filter((k) => lifeGoalState(acct, k).completed).length;
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  dlg.raw(tabs("tasks"));
  dlg.raw("add_label_with_icon|big|Grow Pass Tasks|left|9222|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_smalltext|All daily activities will reset in " + resetText() + "|left|");
  dlg.raw("add_label_with_icon|small|" + GT + "wDaily Bonuses" + GT + GT + "|left|14402|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_custom_textbox|" + (royal
    ? GT + "2Royal Grow Pass is active! All daily bonuses are doubled." + GT + GT
    : "Purchase a Royal Grow Pass to unlock double Grow pass points.") + "|size:medium|");
  dlg.raw("add_spacer|small|");
  for (const key of BONUS_ORDER) dlg.raw(bonusRow(session, key));
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|small|" + GT + "8Daily Quest" + GT + GT + ": Complete Crazy Jim Daily Quest|left|3902|");
  dlg.raw("add_custom_textbox|" + GT + "5 Get " + "120" + " Grow Pass Points" + GT + GT + "|size:small;|");
  dlg.raw("add_label_with_icon|small|" + GT + "8Life Goals" + GT + GT + ": Complete Life Goals|left|982|");
  dlg.raw("add_custom_textbox|" + GT + "5 Get 20 Grow Pass Points each progress: " + GT + "#" + goalsDone + " / 3" + GT + GT + "|size:small;|");
  dlg.raw("add_label_with_icon|small|" + GT + "8Biweekly Quests" + GT + GT + ": Complete Biweekly Quests|left|5202|");
  dlg.raw("add_custom_textbox|" + GT + "5 Get 300 Grow Pass Points" + GT + GT + "|size:small;|");
  dlg.raw("add_label_with_icon|small|" + GT + "8Role Quests" + GT + GT + ": Complete Role Quests|left|6128|");
  dlg.raw("add_custom_textbox|" + GT + "5 Get 20 Grow Pass Points for each Quest" + GT + GT + "|size:small;|");
  dlg.raw("add_button|roleQuests|" + GT + "oView Role Quests" + GT + GT + "|no_flags|0|0|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_quick_exit|");
  return dlg.endDialog("battlepass_tasks", "", "Close");
}

function questDoneFlag(acct: PlayerSession["account"], dayKey: string): boolean {
  return (acct as { lastDailyQuestDay?: string }).lastDailyQuestDay === dayKey;
}

function scoreText(session: PlayerSession): string {
  return "add_custom_textbox|" + GT + "oGrow Pass Points: " + passPoints(session.account) + "/8400" + GT + GT + "|size:medium|";
}

export function openLifeGoals(ctx: ServerContext, session: PlayerSession, from = "goals"): void {
  pushBack(session, from);
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  dlg.raw("add_label_with_icon|big|Life Goals|left|982|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|small|" + GT + "sCompleted Life Goals will reset in " + resetText() + GT + GT + "|left|3804|");
  dlg.raw("add_label_with_icon|small|" + GT + "9Awesomeness " + Math.min(100, passPoints(session.account) % 100) + "%" + GT + GT + "|left|9474|");
  for (const key of ["seed", "gem", "exp"] as const) dlg.raw(lifeGoalLine(session, key));
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|roleQuests|" + GT + "oView Role Quests" + GT + GT + "|no_flags|0|0|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_quick_exit|");
  // Growtopia opens this from the same `roleQuests` dialog family.
  OnDialogRequest(session, roleQuestsFooter(dlg, "roleQuests"));
}
interface BiweeklyStore {
  period?: number;
  base?: Record<string, number>;
}

/** Biweekly Quest targets, Growtopia wording with the counters the server tracks. */
const BIWEEKLY: readonly { label: string; metric: string; target: number }[] = [
  { label: "Place", metric: "blocks_placed", target: 1000 },
  { label: "Harvest", metric: "trees_harvested", target: 500 },
  { label: "Use", metric: "consumables_used", target: 100 },
];

function biweeklyStore(account: PlayerSession["account"]): BiweeklyStore {
  const acct = account as unknown as { biweekly?: BiweeklyStore };
  return (acct.biweekly ??= {});
}

/** Two-week window keyed off the Unix epoch, like Growtopia biweekly quests. */
function biweeklyPeriod(): number {
  return Math.floor(Date.now() / (14 * 86400000));
}

function countersOf(account: PlayerSession["account"]): Record<string, number> {
  return ((account.progression as { counters?: Record<string, number> } | undefined)?.counters) ?? {};
}

function biweeklyProgress(session: PlayerSession, metric: string, target: number): number {
  const st = biweeklyStore(session.account);
  const period = biweeklyPeriod();
  const counters = countersOf(session.account);
  if (st.period !== period || !st.base) {
    st.period = period;
    st.base = { ...counters };
    return 0;
  }
  const base = Number(st.base[metric] || 0);
  return Math.max(0, Math.min(target, Number(counters[metric] || 0) - base));
}

function biweeklyEndText(): string {
  const period = biweeklyPeriod();
  const end = (period + 1) * 14 * 86400000;
  return formatSpan(Math.max(0, Math.floor((end - Date.now()) / 1000)));
}


/** Awards the Biweekly Quest Grow Pass points once every target is met. */
function syncBiweekly(ctx: ServerContext, session: PlayerSession): void {
  const st = biweeklyStore(session.account) as BiweeklyStore & { paid?: number };
  const period = biweeklyPeriod();
  if (st.paid === period) return;
  const all = BIWEEKLY.every((q) => biweeklyProgress(session, q.metric, q.target) >= q.target);
  if (!all) return;
  st.paid = period;
  addPassPoints(session.account, 300);
  ctx.dirty = true;
  OnConsoleMessage(session, ">> Biweekly Quest complete! You earned " + GT + "2300" + GT + GT + " Grow Pass Points.");
}

/**
 * The self-wrench "Goals & Quests" block, byte for byte the Growtopia packet: Role
 * Quests, Life Goals, Biweekly Quest, Crazy Jim Daily Quest and Grow Pass Tasks.
 */
export function openGoalsQuests(ctx: ServerContext, session: PlayerSession): void {
  backStack.set(session, ["wrench"]);
  const acct = session.account;
  syncBiweekly(ctx, session);
  syncRoleQuestDay(acct);
  const st = roleQuestStore(acct);
  const points = passPoints(acct);
  const goalsDone = (["seed", "gem", "exp"] as const).filter((k) => lifeGoalState(acct, k).completed).length;
  const quest = dailyQuestFor(ctx);
  const item1 = ctx.itemsDb.get(quest.item1)?.name || "Dirt";
  const item2 = ctx.itemsDb.get(quest.item2)?.name || "Rock";
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  dlg.raw("add_quick_exit|");
  dlg.raw("add_label_with_icon|big|Role Quests|left|6128|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|small|" + GT + "sRole Quests will reset in " + shortSpan(msUntilMidnight()) + GT + GT + "|left|3804|");
  dlg.raw("add_label_with_icon|small|" + GT + "oComplete Role Quests to unlock new exclusive features to your selected speciality!" + GT + GT + "|left|6292|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|roleQuests|" + GT + "oView Role Quests" + GT + GT + "|no_flags|0|0|");
  // An active quest is shown right here too, not only inside the role list.
  if (st.quest) {
    const have = roleQuestProgress(session, st.quest.base, st.quest.target, ROLE_COUNTER[st.quest.role].metric);
    const left = Math.max(0, st.quest.target - have);
    const def = ROLE_QUEST_DEF[st.quest.role];
    dlg.raw("add_label_with_icon|small|" + GT + "2Current Quest: " + st.quest.role + GT + GT + "|left|" + ROLE_SPECIALTY_ICON[st.quest.role] + "|");
    dlg.raw("add_smalltext|- " + def.text + " (" + GT + "6" + left + GT + GT + " " + def.noun + " remaining)|left|");
  }
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|big|Life Goals|left|982|");
  dlg.raw("add_label_with_icon|small|" + GT + "sLife Goals will reset in " + shortSpan(msUntilMidnight()) + GT + GT + "|left|3804|");
  dlg.raw("add_label_with_icon|small|" + GT + "9Awesomeness " + Math.min(100, goalsDone * 33 + (goalsDone === 3 ? 1 : 0)) + "%" + GT + GT + "|left|9474|");
  for (const key of ["seed", "gem", "exp"] as const) dlg.raw(lifeGoalLine(session, key));
  // Biweekly: Growtopia starts the three quests together with a running counter.
  if (biweeklyStore(acct).period !== biweeklyPeriod()) biweeklyProgress(session, BIWEEKLY[0].metric, 0);
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|life_goals|" + GT + "oView Life Goals" + GT + GT + "|no_flags|0|0|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|big|Biweekly Quest|left|5202|");
  dlg.raw("add_label_with_icon|small|Time remaining: " + biweeklyEndText() + "|left|3804|");
  for (const q of BIWEEKLY) {
    const have = biweeklyProgress(session, q.metric, q.target);
    const marker = have >= q.target ? GT + "2(OK)" + GT + GT : "";
    dlg.raw("add_textbox|- " + q.label + " " + q.target + " blocks (" + have + "/" + q.target + ") " + marker + "|left|");
  }
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|big|Crazy Jim Daily Quest|left|3902|");
  dlg.raw("add_label_with_icon|small|" + GT + "sDaily Quest will reset in " + shortSpan(msUntilMidnight()) + GT + GT + "|left|3804|");
  dlg.raw("add_label_with_icon|small|" + GT + "oDeliver " + GT + "2" + quest.item1c + " " + item1 + GT + GT + " and " + GT + "2" + quest.item2c + " " + item2 + GT + GT + " to Crazy Jim" + GT + GT + "|left|1486|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|big|Grow Pass Tasks|left|9222|");
  dlg.raw("add_label_with_icon|small|Time remaining: " + resetText() + "|left|3804|");
  dlg.raw("add_label_with_icon|small|" + GT + "#You have " + points + " Points" + GT + GT + "|left|11304|");
  dlg.raw("add_custom_textbox|" + GT + "oPurchase a " + GT + "$Royal Grow Pass" + GT + GT + " from the Store to get double Growpass points." + GT + GT + "|size:small|");
  const gemProgress = Math.min(300, Number(countersOf(acct)["gems_spent"] || 0));
  const bonuses: [string, number, string][] = [
    ["Gem Bonus", 9438, GT + "5 Get 60 Grow Pass Points progress: " + GT + "#" + gemProgress + " / 300" + GT + GT],
    ["Daily Quest", 3902, GT + "5 Get 120 Grow Pass Points"],
    ["Life Goals", 982, GT + "5 Get 20 Grow Pass Points each progress: " + GT + "#" + goalsDone + " / 3" + GT + GT],
    ["Biweekly Quests", 5202, GT + "5 Get 300 Grow Pass Points"],
    ["Role Quests", 6128, GT + "5 Get 20 Grow Pass Points for each Quest"],
  ];
  for (const [name, icon, text] of bonuses) {
    dlg.raw("add_label_with_icon|small|" + name + "|left|" + icon + "|");
    dlg.raw("add_custom_textbox|" + text + GT + GT + "|size:small;state:enabled|");
  }
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|roleQuests|" + GT + "oView Role Quests" + GT + GT + "|no_flags|0|0|");
  dlg.raw("add_quick_exit|");
  OnDialogRequest(session, roleQuestsFooter(dlg, "goals_quests"));
}
export function openRoleQuests(ctx: ServerContext, session: PlayerSession, from?: string): void {
  if (from) pushBack(session, from);
  const acct = session.account;
  checkRoleQuest(ctx, session);
  syncRoleQuestDay(acct);
  const st = roleQuestStore(acct);
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  dlg.raw("disable_resize|");
  dlg.raw("add_quick_exit|");
  dlg.raw("add_label_with_icon|big|" + GT + "wMy Role Quests" + GT + GT + "|left|982|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_textbox|" + GT + "9Select a Role Quest to advance your speciality!" + GT + GT + "|left|");
  dlg.raw("add_spacer|small|");
  const embarked = st.done + (st.quest ? 1 : 0);
  dlg.raw("add_smalltext|- You have embarked on " + embarked + " Role Quests today!|left|");
  dlg.raw("add_smalltext|- Your quests will reset in: " + shortSpan(msUntilMidnight()) + "!|left|");
  if (!st.quest) {
    dlg.raw("add_smalltext|- You haven't started any Role Quests today!|left|");
    if (st.done === 0) dlg.raw("add_smalltext|- Your first quest for the day is " + GT + "2FREE" + GT + GT + " to start!|left|");
  }
  dlg.raw("add_spacer|small|");
  // Growtopia only lists the quest you actually started; the rest appear once
  // that one is done.
  const listed: readonly RoleName[] = st.quest ? [st.quest.role] : ROLES;
  for (const role of listed) {
    const key = role.replace(/ /g, "");
    dlg.raw("add_player_info|" + role + "|0|0|" + ROLE_ICON[role] + "|");
    dlg.raw("add_spacer|small|");
    const current = st.quest && st.quest.role === role ? st.quest : undefined;
    dlg.raw("add_button|" + (current ? "cancel" : "start") + key + "quest|" + (current ? "Cancel " : "Start ") + role + " Quest|noflags|0|0|");
    dlg.raw("add_button|view" + key + "quest|View " + role + " Rewards|noflags|0|0|");
    if (current) {
      const have = roleQuestProgress(session, current.base, current.target, ROLE_COUNTER[role].metric);
      const left = Math.max(0, current.target - have);
      const def = ROLE_QUEST_DEF[role];
      dlg.raw("add_smalltext|" + GT + "2Current Quest:" + GT + GT + "|left|");
      dlg.raw("add_smalltext|- " + def.text + " (" + GT + "6" + left + GT + GT + " " + def.noun + " remaining)|left|");
    } else if (role === "Fishing") {
      dlg.raw("add_label_with_icon|sml|Today is " + GT + "2Fishing Day" + GT + GT + "!|left|1486|");
      dlg.raw("add_smalltext|- Your first Fishing quest will earn " + GT + "21 Growtoken" + GT + GT + ". Every Fishing quest will also earn 25% extra points.|left|");
    }
    dlg.raw("add_smalltext|- Completing this Quest will earn you: " + GT + "2" + ROLE_POINTS[role] + GT + GT + " " + GT + "9" + ROLE_UNIT[role] + " Points!" + GT + GT + "|left|");
    dlg.raw("add_smalltext|- Gives " + ROLE_QUEST_POINTS + " Grow Pass Points.|left|");
    dlg.raw("add_spacer|small|");
  }
  OnDialogRequest(session, roleQuestsFooter(dlg, "roleQuests"));
}

/**
 * Footer shared by the Role Quests windows.
 *
 * `Return` is a plain button, not an `end_dialog` label, so the client reports
 * that exact id through `buttonClicked` and `dialog_return/index.ts` can send the
 * player back to the self-wrench profile they opened the panel from. `Close`
 * (the end_dialog cancel button) and the quick exit still dismiss the window.
 */
function roleQuestsFooter(dlg: DialogBuilder, dialogName: "roleQuests" | "goals_quests"): string {
  dlg.raw("add_button|Return|Return|noflags|0|0|");
  return dlg.endDialog(dialogName, "Close", "");
}

/**
 * "Start <Role> Quest?" confirmation, byte for byte the Growtopia packet: it asks
 * first and only starts when the same button comes back with `verify|1`.
 */
export function openRoleQuestConfirm(ctx: ServerContext, session: PlayerSession, role: RoleName): void {
  pushBack(session, "roles");
  const key = role.replace(/ /g, "");
  const st = roleQuestStore(session.account);
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  dlg.raw("add_label_with_icon|big|" + GT + "wStart " + role + " Quest?" + GT + GT + "|left|" + ROLE_SPECIALTY_ICON[role] + "|");
  dlg.embedData("verify", 1);
  dlg.raw("add_spacer|small|");
  dlg.raw("add_smalltext|Are you sure you want to begin this " + GT + "9" + role + " Quest" + GT + GT + "?|left|");
  if (!st.quest) {
    dlg.raw("add_smalltext|- You haven't started any Role Quests today!|left|");
    if (st.done === 0) dlg.raw("add_smalltext|- Your first quest for the day is " + GT + "2FREE" + GT + GT + " to start!|left|");
  }
  dlg.raw("add_smalltext|- You have: " + GT + "9" + shortSpan(msUntilMidnight()) + GT + GT + " to complete this quest before it resets!|left|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|start" + key + "quest|Start " + role + " Quest|noflags|0|0|");
  dlg.raw("add_button|backtoselect|Back|no_flags|0|0|");
  OnDialogRequest(session, dlg.endDialog("roleQuests"));
}

/** `View <Role> Rewards` page: every level 1-10 rewardof that speciality. */
export function openRoleRewards(session: PlayerSession, role: RoleName): void {
  pushBack(session, "roles");
  const levels = ROLE_LEVELS[role];
  const icons = ROLE_REWARD_ICONS[role];
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  dlg.raw("add_label_with_icon|big|" + GT + "w" + role + " Rewards" + GT + GT + "|left|" + ROLE_REWARD_ICONS[role][0] + "|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_textbox|" + GT + "9Here are all the " + role + " rewards that you have earned so far!" + GT + GT + "|left|");
  dlg.raw("add_spacer|small|");
  let level = 1;
  let iconIndex = 0;
  for (const block of ROLE_LEVELS[role]) {
    dlg.raw("add_smalltext|Level " + level + " rewards:|left|");
    for (const line of block) {
      dlg.raw("add_label_with_icon|sml|" + line + "|left|" + icons[iconIndex++] + "|");
    }
    dlg.raw("add_spacer|small|");
    level += 1;
  }
  dlg.raw("add_button|backtoselect|Back|noflags|0|0|");
  dlg.raw("add_quick_exit|");
  OnDialogRequest(session, dlg.endDialog("roleQuests"));
}

export function handleGrowPassReturn(ctx: ServerContext, session: PlayerSession, kv: Record<string, string>): boolean {
  const btn = (kv.buttonClicked || "").trim();
  // Daily-bonus checkboxes: the client posts `bonus_<key>|1` when one is ticked.
  for (const key of BONUS_ORDER) {
    if (kv["bonus_" + key] !== "1") continue;
    if (!isRoyal(session.account)) {
      OnConsoleMessage(session, GT + "4Daily Bonuses are part of the Royal Grow Pass." + GT + GT);
      return true;
    }
    if (!claimBonus(session.account, key)) {
      OnConsoleMessage(session, GT + "4You cannot claim that bonus yet." + GT + GT);
      return true;
    }
    ctx.dirty = true;
    addPassPoints(session.account, BONUS_POINTS[key]);
    OnConsoleMessage(session, ">> Bonus claimed! +" + BONUS_POINTS[key] + " Grow Pass Points.");
    openGrowPass(ctx, session, "tasks");
    return true;
  }
  const points = passPoints(session.account);
  if (btn === "tab_rewards") { openGrowPass(ctx, session, "rewards"); return true; }
  if (btn === "tab_tasks") { openGrowPass(ctx, session, "tasks"); return true; }
  if (btn === "tab_perks") { openGrowPass(ctx, session, "leaderboard"); return true; }
  if (btn === "next" || btn === "previous" || btn === "prev") {
    const cur = lastPage.get(session) ?? pageFor(points);
    const page = btn === "next" ? Math.min(PASS_PAGES, cur + 1) : Math.max(1, cur - 1);
    openGrowPass(ctx, session, "rewards", page);
    return true;
  }
  if (btn.startsWith("claim_p2p_") || btn.startsWith("claim_f2p_")) {
    const reward = PASS_REWARD_BY_KEY.get(btn);
    if (reward && !hasClaimed(session.account, btn) && rewardOpen(points, isRoyal(session.account), reward)) {
      claimReward(ctx, session, btn);
      openGrowPass(ctx, session, "rewards", lastPage.get(session) ?? pageFor(points));
    } else {
      // Growtopia opens the reward details dialog for anything you cannot claim yet.
      OnDialogRequest(session, itemPeekDialog(ctx, session, btn));
    }
    return true;
  }
  if (btn === "back") {
    openGrowPass(ctx, session, "rewards", lastPage.get(session) ?? pageFor(points));
    return true;
  }
  if (btn === "growpass_buy" || btn === "purchasePass" || btn === "buy_growpass") {
    buyGrowPass(ctx, session);
    return true;
  }
  if (btn.startsWith("claim_bonus_")) {
    const key = btn.slice("claim_bonus_".length) as keyof typeof BONUS_POINTS;
    if (!isRoyal(session.account)) {
      OnConsoleMessage(session, GT + "4Daily Bonuses are part of the Royal Grow Pass." + GT + GT);
      return true;
    }
    if (!claimBonus(session.account, key)) {
      OnConsoleMessage(session, GT + "4You cannot claim that bonus yet." + GT + GT);
      return true;
    }
    ctx.dirty = true;
    addPassPoints(session.account, BONUS_POINTS[key]);
    OnConsoleMessage(session, ">> Bonus claimed!  +" + BONUS_POINTS[key] + " Grow Pass Points.");
    openGrowPass(ctx, session, "tasks");
    return true;
  }
  if (btn === "life_goals") {
    openLifeGoals(ctx, session, "goals");
    return true;
  }
  // Role Quests: start / cancel / view rewards, the Growtopia button names.
  if (btn.endsWith("quest") && (btn.startsWith("start") || btn.startsWith("cancel") || btn.startsWith("view"))) {
    const role = ROLES.find((r) => btn === "start" + r.replace(/ /g, "") + "quest" || btn === "cancel" + r.replace(/ /g, "") + "quest" || btn === "view" + r.replace(/ /g, "") + "quest");
    if (role) {
      if (btn.startsWith("start")) {
        // Growtopia asks first: Start -> "Start <Role> Quest?" -> Start again with verify|1.
        const pending = pendingConfirm.get(session);
        // The client may or may not echo embed_data; either signal counts as the
        // second (confirming) click on the same role.
        const recent = !!pending && pending.role === role && Date.now() - pending.at < 5 * 60 * 1000;
        const verified = recent && (String(kv.verify || "") === "1" || !!pending);
        if (!verified) {
          pendingConfirm.set(session, { role, at: Date.now() });
          openRoleQuestConfirm(ctx, session, role);
        } else {
          pendingConfirm.delete(session);
          startRoleQuest(ctx, session, role);
        }
      } else if (btn.startsWith("cancel")) cancelRoleQuest(ctx, session);
      else openRoleRewards(session, role);
      return true;
    }
  }
  if (btn === "backtoselect") { openRoleQuests(ctx, session); return true; }
  if (btn === "backtogoals") { openGoalsQuests(ctx, session); return true; }

  if (btn === "giveup_seed" || btn === "giveup_gem" || btn === "giveup_exp") {
    const key = btn.slice("giveup_".length) as "seed" | "gem" | "exp";
    if (giveUpLifeGoal(session.account, key)) {
      ctx.dirty = true;
      OnConsoleMessage(session, "You gave up that Life Goal.");
    }
    openLifeGoals(ctx, session);
    return true;
  }
  if (btn === "daily_quests") {
    OnConsoleMessage(session, "Dial " + GT + "212345" + GT + GT + " on your phone to speak with Crazy Jim.");
    openGrowPass(ctx, session, "tasks");
    return true;
  }
  if (btn === "role_quests" || btn === "grow_pass") {
    if (btn === "grow_pass") openGrowPass(ctx, session, "tasks");
    else openRoleQuests(ctx, session);
    return true;
  }
  // `roleQuests` is the Growtopia button name used by the self-wrench Goals block.
  if (btn === "roleQuests" || btn === "role_quests") { openRoleQuests(ctx, session, "goals"); return true; }
  return false;
}
// ---------------------------------------------------------------- life goals

/** Opens the Grow Pass window on the requested tab. */
export function openGrowPass(ctx: ServerContext, session: PlayerSession, tab: "rewards" | "tasks" | "leaderboard", page?: number): void {
  if (tab === "rewards") {
    const p = page ?? lastPage.get(session) ?? pageFor(passPoints(session.account));
    lastPage.set(session, p);
    OnDialogRequest(session, rewardsTab(session, p));
    return;
  }
  if (tab === "tasks") {
    OnDialogRequest(session, tasksTab(ctx, session));
    return;
  }
  OnDialogRequest(session, leaderboardTab(ctx, session));
}

/** battlepass_leaderboard: the top Grow Pass players on this server. */
function leaderboardTab(ctx: ServerContext, session: PlayerSession): string {
  const rows = Array.from(ctx.accounts.values())
    .map((a) => ({ name: (a as { name?: string }).name || "Player", points: passPoints(a), royal: isRoyal(a) }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 20);
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  dlg.raw(tabs("perks"));
  dlg.raw("add_label_with_icon|big|Grow Pass Leaderboard|left|9222|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_custom_textbox|" + GT + "5(Score updates every 20 seconds)" + GT + GT + "|size:small|");
  dlg.raw("add_spacer|small|");
  rows.forEach((row, i) => {
    const tag = i === 0 ? GT + "3" : i === 1 ? GT + "9" : i === 2 ? GT + "6" : GT + "0";
    dlg.raw("add_label_with_icon|small|" + tag + (i + 1) + ". " + row.name + GT + GT + " - " + GT + "5" + row.points + " points" + GT + GT + (row.royal ? " " + GT + "2(Royal)" + GT + GT : "") + "|left|9222|");
  });
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|big|Royal Grow Pass Perks|left|9222|");
  dlg.raw("add_spacer|small|");
  for (const perk of ROYAL_PERKS) dlg.raw("add_custom_textbox|" + GT + "s - " + perk + GT + GT + "|size:medium|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_quick_exit|");
  return dlg.endDialog("battlepass_leaderboard", "", "Close");
}

/** Reward details dialog Growtopia opens when a tier cannot be claimed yet. */
function itemPeekDialog(ctx: ServerContext, session: PlayerSession, key: string): string {
  const reward = PASS_REWARD_BY_KEY.get(key);
  const dlg = new DialogBuilder();
  dlg.setDefaultColor(GT + "o");
  if (!reward) {
    dlg.raw("add_label_with_icon|big|Grow Pass Reward|left|9222|");
    dlg.raw("add_spacer|small|");
    dlg.raw("add_button|back|" + GT + "wBack" + GT + GT + "|noflags|0|0|");
    return dlg.endDialog("battlepass_itempeek", "", "Close");
  }
  const name = ctx.itemsDb.get(reward.itemId)?.name || "Reward";
  const points = passPoints(session.account);
  dlg.raw("add_label_with_icon|big|Grow Pass Reward|left|9222|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label_with_icon|big|" + GT + "w" + reward.count + "x " + name + GT + GT + "|left|" + reward.itemId + "|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_custom_textbox|" + (reward.royal ? "Royal" : "Free") + " reward at " + reward.points + " Grow Pass Points|size:medium|");
  if (points < reward.points) dlg.raw("add_custom_textbox|" + GT + "4You need " + (reward.points - points) + " more Grow Pass Points." + GT + GT + "|size:small|");
  else if (reward.royal && !isRoyal(session.account)) dlg.raw("add_custom_textbox|" + GT + "4This reward is for Royal Grow Pass members." + GT + GT + "|size:small|");
  else if (hasClaimed(session.account, key)) dlg.raw("add_custom_textbox|" + GT + "2You already claimed this reward." + GT + GT + "|size:small|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|back|" + GT + "wBack" + GT + GT + "|noflags|0|0|");
  return dlg.endDialog("battlepass_itempeek", "", "Close");
}

/** Hands a tier over and marks it claimed. */
function claimReward(ctx: ServerContext, session: PlayerSession, key: string): boolean {
  const reward = PASS_REWARD_BY_KEY.get(key);
  if (!reward) return false;
  const acct = session.account;
  if (hasClaimed(acct, key)) {
    OnConsoleMessage(session, "You already claimed that reward.");
    return false;
  }
  if (reward.royal && !isRoyal(acct)) {
    OnConsoleMessage(session, GT + "4You must purchase the Grow Pass to claim this reward!" + GT + GT);
    return false;
  }
  if (passPoints(acct) < reward.points) {
    OnConsoleMessage(session, "You need " + reward.points + " Grow Pass Points to claim that reward.");
    return false;
  }
  const given = giveInventoryTotal(ctx, session, reward.itemId, reward.count);
  if (given <= 0) {
    OnConsoleMessage(session, "Your inventory is full! Make room and try again.");
    return false;
  }
  markClaimed(acct, key);
  ctx.dirty = true;
  const name = ctx.itemsDb.get(reward.itemId)?.name || "item";
  OnConsoleMessage(session, ">> You claimed your Grow Pass reward: " + GT + "0" + given + " " + name + GT + GT);
  return true;
}

/** Royal Grow Pass purchase, 1500 World Locks. */
function buyGrowPass(ctx: ServerContext, session: PlayerSession): void {
  if (isRoyal(session.account)) {
    OnConsoleMessage(session, GT + "4You already own the Grow Pass." + GT + GT);
    return;
  }
  const have = inventoryTotal(session, WORLD_LOCK_ID);
  if (have < GROW_PASS_PRICE_WL) {
    OnConsoleMessage(session, "You need " + GROW_PASS_PRICE_WL + " World Locks to buy the Grow Pass.");
    return;
  }
  consumeInventoryTotal(ctx, session, WORLD_LOCK_ID, GROW_PASS_PRICE_WL);
  setRoyal(session.account, true);
  ctx.dirty = true;
  OnConsoleMessage(session, GT + "o>> You purchased Grow Pass! Wrench yourself to check the prizes" + GT + GT);
  openGrowPass(ctx, session, "rewards");
}

// Role Quests step on the same gameplay counters the progression service records.
registerRoleQuestHook((ctx, session) => checkRoleQuest(ctx, session));
