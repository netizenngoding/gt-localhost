/**
 * Legendary Wizard quest engine (reference ReuGT `World.h` `send_QuestView_*`,
 * `DialogHandle::legendary_wizard`). Every chain has 20 steps: item delivery steps
 * consume items, counter steps add to `quest_progress` from gameplay events.
 */
import type { ServerContext } from "../database/context";
import type { PlayerAccount, PlayerSession } from "../database/peer";
import { DialogBuilder } from "../tools/create_dialog";
import { OnConsoleMessage, OnDialogRequest, OnSetBux } from "../onVariant";
import { consumeInventoryTotal, inventoryTotal } from "../gamePacket/item_activate";
import { setTitleActive, setTitleOwned } from "../titles/service";
import { LEGENDARY_QUESTS, type LegendaryQuest, type LegendaryStep } from "./legendary";
import { LEGENDARY_DISCLAIMERS } from "./legendary-disclaimers";

/** Quest the player picked and is looking at the disclaimer for (ReuGT `choosing_quest`, not saved). */
const choosingQuest = new WeakMap<PlayerSession, string>();
/** Set while the give-up confirmation is open (ReuGT `legendary_wizard_give_up`, not saved). */
const givingUp = new WeakMap<PlayerSession, true>();

export interface LegendaryState {
  activeId?: string;
  step?: number;
  progress?: number;
  done?: Record<string, number>;
}

type WithLegendary = PlayerAccount & { legendary?: LegendaryState };

export function legendaryState(account: PlayerAccount): LegendaryState {
  const acct = account as WithLegendary;
  return (acct.legendary ??= {});
}

export function legendaryQuest(id: string): LegendaryQuest | undefined {
  return LEGENDARY_QUESTS.find((q) => q.id === id);
}

export function legendaryStep(quest: LegendaryQuest, step: number): LegendaryStep | undefined {
  return quest.steps.find((s) => s.step === step);
}

/** Which gameplay counter a counter-type step listens to (reference `quest_progress`). */
export type LegendaryMetric =
  | "blocks_broken"
  | "blocks_broken_rarity"
  | "blocks_placed_rarity"
  | "trees_harvested"
  | "fruit_rarity"
  | "xp"
  | "tokens"
  | "surgery"
  | "providers"
  | "geiger"
  | "fish"
  | "gems";

export function legendaryMetric(step: LegendaryStep): LegendaryMetric | null {
  if (step.itemId) return null;
  const t = (step.text || "").toLowerCase();
  if (t.includes("radioactive")) return "geiger";
  if (t.includes("fish")) return "fish";
  if (t.includes("crush") && t.includes("rarity")) return "blocks_broken_rarity";
  if (t.includes("crush")) return "blocks_broken";
  if (t.includes("plant")) return "blocks_placed_rarity";
  if (t.includes("pluck")) return "fruit_rarity";
  if (t.includes("growtoken")) return "tokens";
  if (t.includes(" xp")) return "xp";
  if (t.includes("surgery")) return "surgery";
  if (t.includes("providers")) return "providers";
  if (t.includes("gems")) return "gems";
  return null;
}

/** Gems the wizard asks for in a payment step (ReuGT `cost = 100000`). Null for other steps. */
export function legendaryGemCost(step: LegendaryStep): number | null {
  if (step.itemId || legendaryMetric(step) !== "gems") return null;
  const m = (step.text || "").match(/([\d,]+) Gems/);
  return m ? Number(m[1].replace(/,/g, "")) : null;
}

export function legendaryTarget(quest: LegendaryQuest, step: LegendaryStep): number {
  if (step.itemId) return step.count || 1;
  const gems = legendaryGemCost(step);
  if (gems !== null) return gems;
  return step.target || 1;
}

export function openLegendaryWizard(ctx: ServerContext, session: PlayerSession): void {
  const st = legendaryState(session.account);
  const done = st.done || {};
  if (st.activeId) {
    const quest = legendaryQuest(st.activeId);
    if (quest) {
      OnDialogRequest(session, legendaryDialog(session, quest, st.step || 1, st.progress || 0));
      return;
    }
  }
  // ReuGT World.h (t_ == 1790): plain add_button entries, button id = quest id.
  OnDialogRequest(
    session,
    "set_default_color|`o\nadd_label_with_icon|big|`9The Legendary Wizard``|left|1790|\nadd_textbox|`oGreetings, traveler! I am the Legendary Wizard. Should you wich to embark on a Legendary Quest, simply choose one below.|\nadd_spacer|small|\nadd_button|honor|`9Quest For Honor|noflags|0|0|\nadd_button|fire|`9Quest For Fire|noflags|0|0|\nadd_button|steel|`9Quest Of Steel|noflags|0|0|\nadd_button|heavens|`9Quest Of The Heavens|noflags|0|0|\nadd_button|blade|`9Quest For The Blade|noflags|0|0|\nadd_button|candour|`9Quest For Candour|noflags|0|0|\nadd_button|thesky|`9Quest For The Sky|noflags|0|0|\nadd_button|theowl|`9Quest Of The Owl|noflags|0|0|\nadd_button|mech|`9Quest Of The Mech|noflags|0|0|\nend_dialog|legendary_wizard|No Thanks||\n"
  );
}

export function legendaryDialog(session: PlayerSession, quest: LegendaryQuest, step: number, progress: number): string {
  const data = legendaryStep(quest, step)!;
  const target = legendaryTarget(quest, data);
  const gemCost = legendaryGemCost(data);
  const gemsHeld = session.account.gems || 0;
  let deliver: string;
  if (data.itemId) {
    const have = Math.min(inventoryTotal(session, data.itemId), Math.max(0, target - progress));
    const name = LEGENDARY_ITEM_NAMES[data.itemId] || "item";
    deliver = have > 0 ? `Deliver ${have} ${name}` : (data.deliverEmpty || "You have none to deliver!");
  } else if (gemCost !== null) {
    deliver = gemsHeld >= gemCost ? `Deliver ${gemCost.toLocaleString("en-US")} Gems` : (data.deliverEmpty || "You have none to deliver!");
  } else if (progress >= target) {
    deliver = data.deliverReady || "I have done it!";
  } else {
    deliver = data.deliverEmpty || "I am not yet worthy!";
  }
  const showProgress = data.itemId ? Math.min(progress, target) : gemCost !== null ? Math.min(gemsHeld, target) : progress;
  const dlg = new DialogBuilder();
  dlg.setDefaultColor("`o");
  dlg.raw(`add_label_with_icon|big|\`9${quest.title}\`\`|left|${quest.icon}|`);
  dlg.raw(`add_textbox|\`o(Step ${step}/20)\`\`||left|`.replace("||left|", "|left|"));
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_textbox|\`o${data.text}\`\`|left|`);
  if (data.extra) dlg.raw(data.extra);
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_textbox|\`o(Current progress ${showProgress.toLocaleString("en-US")}/${target.toLocaleString("en-US")})\`\`|left|`);
  dlg.raw(`add_button|deliver|\`o${deliver}|noflags|0|0|`);
  dlg.raw("add_button|give_up|`oGive up this quest|noflags|0|0|");
  return dlg.endDialog("legendary_wizard", "Goodbye", "");
}

export const LEGENDARY_ITEM_NAMES: Record<number, string> = {
  442: "Sand",
  3818: "Portrait",
  1422: "Display Box",
  1462: "Golden Diaper",
  784: "Tombstone",
  1458: "Golden Heart Crystal",
  1614: "Growie Award",
  1680: "Super Firework",
  1672: "Rainbow Wings",
  1280: "Birth Certificate",
  1794: "Legendary Orb",
};
/** Disclaimer shown before a quest starts (reference ReuGT `send_disclaimer` branch: No! / Yes!). */
export function showLegendaryDisclaimer(session: PlayerSession, id: string): void {
  const d = LEGENDARY_DISCLAIMERS[id];
  if (!d) return;
  choosingQuest.set(session, id);
  const dlg = new DialogBuilder();
  dlg.setDefaultColor("`o");
  dlg.raw(`add_label_with_icon|big|\`9${d.title}\`\`|left|1790|`);
  dlg.raw(`add_textbox|\`o${d.body}|`);
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_label|big|\`o${d.question}\`\``);
  OnDialogRequest(session, dlg.endDialog("legendary_wizard", "No!", "Yes!"));
}

export function startLegendaryQuest(ctx: ServerContext, session: PlayerSession, id: string): void {
  const quest = legendaryQuest(id);
  if (!quest) return;
  choosingQuest.delete(session);
  const st = legendaryState(session.account);
  st.activeId = id;
  st.step = 1;
  st.progress = 0;
  ctx.dirty = true;
  OnDialogRequest(session, legendaryDialog(session, quest, 1, 0));
}

/** Give-up confirmation (ReuGT `legendary_wizard_give_up`). Only the explicit button confirms. */
export function showGiveUpConfirm(session: PlayerSession, quest: LegendaryQuest, step: number): void {
  givingUp.set(session, true);
  const dlg = new DialogBuilder();
  dlg.raw(`add_label_with_icon|big|\`9Give UP On Quest|left|1790|`);
  dlg.raw("add_spacer|small|");
  dlg.raw("add_textbox|`4Warning:`oGiving UP on this quest will delete your quest progress! Keep in mind!|");
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_smalltext|\`6(Your current quest is: ${quest.title})|`);
  dlg.raw(`add_smalltext|\`6(Your current step is: ${step}/20)|`);
  dlg.raw("add_spacer|small|");
  dlg.raw("add_label|big|`oNow, When you read all this, Are you ABSOLUTELY sure you want to give up?|");
  OnDialogRequest(session, dlg.endDialog("legendary_wizard_give_up", "`wNO!", "`wYes, I am Sure!"));
}

export function giveUpLegendaryQuest(ctx: ServerContext, session: PlayerSession): void {
  givingUp.delete(session);
  const st = legendaryState(session.account);
  st.activeId = undefined;
  st.step = undefined;
  st.progress = undefined;
  ctx.dirty = true;
  OnConsoleMessage(session, "You gave up on your Legendary Quest.");
  openLegendaryWizard(ctx, session);
}

function advance(ctx: ServerContext, session: PlayerSession, quest: LegendaryQuest): void {
  const st = legendaryState(session.account);
  const next = (st.step || 1) + 1;
  st.progress = 0;
  if (next > 20) {
    st.done = st.done || {};
    st.done[quest.id] = Date.now();
    // ReuGT sets is_legend on completion: the "of Legend" title is granted and equipped.
    setTitleOwned(session.account, "legend", true);
    setTitleActive(session.account, "legend", true);
    st.activeId = undefined;
    st.step = undefined;
    ctx.dirty = true;
    ctx.savePlayersNow();
    OnConsoleMessage(session, `>> You completed ${quest.title}!`);
    openLegendaryWizard(ctx, session);
    return;
  }
  st.step = next;
  ctx.dirty = true;
  ctx.savePlayersNow();
  OnDialogRequest(session, legendaryDialog(session, quest, next, 0));
}

export function deliverLegendaryQuest(ctx: ServerContext, session: PlayerSession): void {
  const st = legendaryState(session.account);
  const quest = st.activeId ? legendaryQuest(st.activeId) : undefined;
  if (!quest) { openLegendaryWizard(ctx, session); return; }
  const step = st.step || 1;
  const data = legendaryStep(quest, step);
  if (!data) { openLegendaryWizard(ctx, session); return; }
  const target = legendaryTarget(quest, data);
  const gemCost = legendaryGemCost(data);
  if (gemCost !== null) {
    // Payment step (ReuGT step 10): takes exactly the gem cost, then advances.
    if ((session.account.gems || 0) < gemCost) {
      OnConsoleMessage(session, data.deliverEmpty || "You have none to deliver!");
      OnDialogRequest(session, legendaryDialog(session, quest, step, st.progress || 0));
      return;
    }
    session.account.gems -= gemCost;
    OnSetBux(session);
    advance(ctx, session, quest);
    return;
  }
  if (data.itemId) {
    const remaining = Math.max(0, target - (st.progress || 0));
    const have = Math.min(inventoryTotal(session, data.itemId), remaining);
    if (have <= 0) {
      OnConsoleMessage(session, data.deliverEmpty || "You have none to deliver!");
      OnDialogRequest(session, legendaryDialog(session, quest, step, st.progress || 0));
      return;
    }
    if (!consumeInventoryTotal(ctx, session, data.itemId, have)) return;
    st.progress = (st.progress || 0) + have;
  }
  if ((st.progress || 0) < target) {
    OnConsoleMessage(session, `You still need ${(target - (st.progress || 0)).toLocaleString("en-US")} more.`);
    OnDialogRequest(session, legendaryDialog(session, quest, step, st.progress || 0));
    return;
  }
  advance(ctx, session, quest);
}

/** Called from gameplay events; only counts while a matching step is active. */
export function addLegendaryProgress(account: PlayerAccount, metric: LegendaryMetric, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const st = legendaryState(account);
  if (!st.activeId) return;
  const quest = legendaryQuest(st.activeId);
  if (!quest) return;
  const data = legendaryStep(quest, st.step || 1);
  if (!data || data.itemId) return;
  if (legendaryMetric(data) !== metric) return;
  st.progress = Math.min(legendaryTarget(quest, data), (st.progress || 0) + Math.floor(amount));
}

export function handleLegendaryDialogReturn(ctx: ServerContext, session: PlayerSession, kv: Record<string, string>): void {
  const btn = (kv.buttonClicked || "").trim();
  if (btn.startsWith("start_")) { showLegendaryDisclaimer(session, btn.slice("start_".length)); return; }
  if (LEGENDARY_QUESTS.some((q) => q.id === btn)) { showLegendaryDisclaimer(session, btn); return; }
  // Disclaimer: end_dialog sends its button label, so "Yes!" accepts and "No!" closes.
  const picked = choosingQuest.get(session);
  if (picked) {
    choosingQuest.delete(session);
    // The client only echoes the cancel label; the accept button sends nothing, so anything but "No!" accepts.
    if (btn !== "No!") { startLegendaryQuest(ctx, session, picked); return; }
    openLegendaryWizard(ctx, session);
    return;
  }
  if (btn === "deliver") { deliverLegendaryQuest(ctx, session); return; }
  if (btn === "give_up") {
    const st = legendaryState(session.account);
    const quest = st.activeId ? legendaryQuest(st.activeId) : undefined;
    if (quest) { showGiveUpConfirm(session, quest, st.step || 1); return; }
  }
  openLegendaryWizard(ctx, session);
}

/** Handles the give-up confirmation dialog (`legendary_wizard_give_up`). */
export function handleLegendaryGiveUpReturn(ctx: ServerContext, session: PlayerSession, kv: Record<string, string>): void {
  givingUp.delete(session);
  // Labels carry colour codes (`w), so compare the plain text.
  const btn = (kv.buttonClicked || "").replace(/`./g, "").trim();
  // Cancel is "NO!"; the accept button sends no label.
  if (btn !== "NO!") { giveUpLegendaryQuest(ctx, session); return; }
  const st = legendaryState(session.account);
  const quest = st.activeId ? legendaryQuest(st.activeId) : undefined;
  if (quest) { OnDialogRequest(session, legendaryDialog(session, quest, st.step || 1, st.progress || 0)); return; }
  openLegendaryWizard(ctx, session);
}