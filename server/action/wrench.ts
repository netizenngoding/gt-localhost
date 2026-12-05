import { canWorldAct } from './world-moderation';
import { activeMods } from '../playmods/model';
import { WEARABLE_MOD_LABELS_BY_ITEM, WEARABLE_MODS_BY_ITEM } from '../playmods/wearable-mod-catalog';
import { WEARABLE_MESSAGES } from '../playmods/wearable-messages';
import { progression } from "../progression/service";
import { ACHIEVEMENTS } from "../progression/catalog";
import { hasRaymanFist } from "../playmods/equipment";
import { xpRequired } from "../progression/model";
import { hasPermission, canModerate, displayName, rankOf, RANKS } from "../ranks";
import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import { OnConsoleMessage, OnDialogRequest } from "../onVariant";
import { isFrozen } from "./hazards";
import { getClothingVector } from "../database/peer";
import { DialogBuilder } from "../tools/create_dialog";
import { passPoints } from "../progression/pass";
import { pendingAccessOffer } from "./dialog_return/tile_edit";
import { discordStatus } from "../discord/service";
import { surgeryWrenchLines } from "../surgery/service";

/** Embedded netID is not always echoed back to dialog returns, so remember the last target. */
const lastWrenchTarget = new WeakMap<PlayerSession, number>();

// The self-wrench "popup" dialog: player card plus the row of custom banner
// buttons. Shared so other dialogs (Role Quests "Return") can reopen it.
export function openSelfWrench(ctx: ServerContext, session: PlayerSession): void {
  const world = session.world;
  if (!world) return;
  const acct=session.account,p=progression(acct);
  const dlg=new DialogBuilder().setDefaultColor("`o")
    .addPlayerInfo(displayName(session),p.level,p.xp,xpRequired(p.level))
    .addSpacer('small');
  // Pending lock access offer, rendered exactly like AstroVerse:
  // add_button|acceptlock|`2Accept Access on <item>``|noflags|0|0|
  const accessOffer = pendingAccessOffer(ctx, session);
  if (accessOffer) {
    const offeredTile = world.tiles[accessOffer.y * world.width + accessOffer.x];
    const offeredName = offeredTile ? (ctx.itemsDb.get(offeredTile.fg)?.name || 'Lock').replace(/`./g, '') : 'Lock';
    dlg.raw('add_button|acceptlock|`2Accept Access on ' + offeredName + '``|noflags|0|0|');
    dlg.addSpacer('small');
  }
  dlg.addSpacer('small')
    .customSpacing(5,10)
    .customButton('notebook_edit','gui_wrench_notebook')
    .customButton('billboard_edit','gui_wrench_edit_billboard')
    .customButton('my_worlds','gui_wrench_my_worlds')
    .customButton('alist','gui_wrench_achievements')
    .customButton('emojis','gui_wrench_growmojis')
    .customButton('discord_link','gui_wrench_auction')
    .raw(`add_custom_label|${discordStatus(acct).linked ? `\`w@${discordStatus(acct).username}\`\`` : '`wNot Linked``'}|target:discord_link;top:0.80;left:0.5;size:${discordStatus(acct).username.length > 12 ? 'tiny' : 'small'}|`)
    // Title banner sits in the same custom-button row as the others
    // (no customBreak/spacing, so it aligns with the grid instead of
    // floating alone on its own row).
    .customButton('title_edit','gui_wrench_title')
        // Growtopia's self-wrench Daily Bonus banner (active season art) - the one
// entry point for Grow Pass.  No second Grow Pass icon button.
.customButton('goals_quests','gui_wrench_goals_quests')
 .customButton('daily_bonus','gui_wrench_daily_bonus_active')
 // Built-in screen recorder (server/record/service.ts).
 .customButton('record_menu','gui_wrench_record')
;
const effects = getActiveEffectEntries(acct);
if (effects.length) dlg.addTextbox("`wActive effects:``");
for (const effect of effects) {
  // Growtopia: add_label_with_icon|small|`wLucky!`` (7 hours 55 mins 40 secs left)|left|528|
  const left = effect.expiresAt ? " (" + formatEffectDuration(effect.expiresAt - Date.now()) + " left)" : "";
  dlg.addLabelWithIcon("small", "`w" + effect.title + "``" + left, effect.icon);
}
  dlg.addSpacer('small')
    .addTextbox(`Current world: \`w${world.name}\`\` (${Math.floor(session.x/32)}, ${Math.floor(session.y/32)}) (${world.peers.size} person)`)
    .addTextbox(p.superSupporter?'You are a `5Super Supporter`` and have the `wRecycler`` and `w/warp``.':'You are not yet a `2Supporter`` or `5Super Supporter``.');
  OnDialogRequest(session,dlg.addQuickExit().endDialog('popup','','Continue'));
}

export function handleWrenchPlayer(
  ctx: ServerContext,
  session: PlayerSession,
  kv: Record<string, string>
): void {
  const world = session.world;
  if (!world) return;
  let targetNetId = parseInt((kv.netid || kv.netId || "0").trim(), 10);
  if (!targetNetId) targetNetId = lastWrenchTarget.get(session) || 0;
  if (!targetNetId) return;

  const target = Array.from(world.peers).find((p) => p.netId === targetNetId);
  if (!target) {
    OnConsoleMessage(session, "`4Player not found!``");
    return;
  }

  // Native GTPS3 command structure. Only functioning destinations are exposed;
  // missing quests/title/profile systems must not become fake buttons.
  if (target === session) {
    openSelfWrench(ctx, session);
    return;
  }

  // Player popup: border/bg colours, name banner, Role, Trade, the Battle Leash
  // line and the friend/clothes buttons. Gender, playtime and the guild block are
  // gone (requested layout).
  const level = progression(target.account).level;
  const rankLabel = hasPermission(target.account, "debug") ? "Developer"
    : hasPermission(target.account, "moderate") ? "Moderator" : "Player";
  const dlg = new DialogBuilder().embedData("netID", target.netId)
    .setDefaultColor("`o")
    .addLabelWithIcon("big", `\`b${displayName(target)}\`\`\`\`\`\` \`0(\`\`\`2${level}\`\`\`0)\`\``, 18)
    .addSpacer("small").addButton("trade", "`wTrade``")
    .addTextbox("(No Battle Leash equipped)");
  if(canWorldAct(session,target,world)) { dlg.addButton("kick","`4Kick``").addButton("pull","`5Pull``"); if(!hasPermission(target.account,"moderate"))dlg.addButton("worldban","`4World Ban``"); }
  if (hasPermission(session.account,"moderate") && target!==session && canModerate(session.account,target.account)) {
    if (!target.account.ridBanned) {
      dlg.addButton("ban_rid_public","`4Public Ban RID``");
      dlg.addButton("ban_rid_private","`4Private Ban RID``");
    }
    if (isFrozen(target)) dlg.addButton("freeze_cancel","`oUnfreeze``");
    else dlg.addButton("freeze_start","`2Freeze``");
    dlg.addButton("punish_view","`5Punish/View``");
  }
  lastWrenchTarget.set(session, target.netId);
  const alreadyFriend = (session.account.friendIds||[]).includes(target.account.userId);
  if(!alreadyFriend) dlg.addButton("friend_add","`wAdd as friend``");
  if(alreadyFriend) {
    const fm = session.account.friendMeta?.[String(target.account.userId)];
    dlg.addButton("mute_player", fm?.mute ? "Unmute Player" : "Mute Player");
    dlg.addButton("trade_block_player", fm?.blockTrade ? "Enable Trade" : "Disable Trade");
  } else {
    dlg.addButton("ignore_player", "Ignore Player");
  }
  // Hospital Bed patients: Perform Surgery (ReuGT `surgery` string in the wrench popup).
  for (const line of surgeryWrenchLines(ctx, session, target)) dlg.raw(line);
  dlg.addButton("view_worn_clothes", "`wView worn clothes``");
  dlg.addQuickExit();OnDialogRequest(session,dlg.endDialog("popup","","Continue"));
}

/** The player a wrench popup was opened for (netID is not always echoed back). */
export function wrenchTargetOf(session: PlayerSession, kv: Record<string, string>): PlayerSession | undefined {
  const world = session.world;
  if (!world) return undefined;
  let netId = parseInt((kv.netid || kv.netId || "0").trim(), 10);
  if (!netId) netId = lastWrenchTarget.get(session) || 0;
  return Array.from(world.peers).find((p) => p.netId === netId);
}

export interface ActiveEffectEntry { title: string; icon: number; expiresAt?: number }

// Active effect line shape, taken from Growtopia:
// add_label_with_icon|small|`wLucky!`` (7 hours 55 mins 40 secs left)|left|528|
// Timed effects carry the remaining time, permanent ones only the name.
export function formatEffectDuration(msLeft: number): string {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  // Growtopia unit names, space separated, zero units dropped; a fully expired
  // effect still prints 0 secs instead of an empty bracket.
  const parts: string[] = [];
  if (days) parts.push(`${days} days`);
  if (hours) parts.push(`${hours} hours`);
  if (minutes) parts.push(`${minutes} mins`);
  if (seconds || parts.length === 0) parts.push(`${seconds} secs`);
  return parts.join(" ");
}

export function getActiveEffectEntries(account: PlayerSession["account"]): ActiveEffectEntry[] {
  const entries: ActiveEffectEntry[] = [];
  const seenTitles = new Set<string>();
  const addEffect = (title: string, icon: number, expiresAt?: number): void => {
    const key = title.trim().toLocaleLowerCase();
    if (!key || seenTitles.has(key)) return;
    seenTitles.add(key);
    entries.push({ title, icon, expiresAt });
  };

  for (const mod of activeMods(account)) {
    const expiresAt = account.playmods?.find(active => active.id === mod.id)?.expiresAt;
    const permanent = mod.id === "ghost-in-the-shell" || mod.id === "invisibility";
    addEffect(mod.title, mod.icon, permanent ? undefined : expiresAt);
  }

  for (const slot of account.inventory) {
    if (!slot.equipped || slot.count <= 0) continue;
    const wikiLabel = WEARABLE_MOD_LABELS_BY_ITEM[slot.itemId];
    const explicitMessage = WEARABLE_MESSAGES[slot.itemId];
    // Use the item's exact {{Item/Mod}} display label. A dash means the wiki
    // intentionally has no named mod; explicit item-message entries cover
    // named exceptions such as Focused Eyes.
    const titles = wikiLabel && wikiLabel !== "-"
      ? [wikiLabel]
      : explicitMessage
        ? [explicitMessage[0]]
        : WEARABLE_MODS_BY_ITEM[slot.itemId] || [];
    for (const title of titles) addEffect(title, slot.itemId);
  }

  if (hasRaymanFist(account)) addEffect("Rayman's Fist", 5480);
  return entries;
}

export { requestTrade as handleTradeStart } from "./trade";


/** "View worn clothes": the target's equipped items with their real icons. */
export function openWornClothes(ctx: ServerContext, session: PlayerSession, kv: Record<string, string>): boolean {
  const world = session.world;
  if (!world) return false;
  let netId = parseInt((kv.netid || kv.netId || "0").trim(), 10);
  if (!netId) netId = lastWrenchTarget.get(session) || 0;
  const target = Array.from(world.peers).find((p) => p.netId === netId);
  if (!target) { OnConsoleMessage(session, "`4Player not found!``"); return false; }
  const worn = getClothingVector(target.account, ctx.itemsDb);
  const seen = new Set<number>();
  const dlg = new DialogBuilder().setDefaultColor("`o")
    .addLabelWithIcon("big", `\`w\`2${displayName(target)}\`o's Clothes List\`\``, 1420)
    .addSpacer("small");
  let shown = 0;
  for (const id of worn) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const def = ctx.itemsDb.get(id);
    if (!def) continue;
    dlg.addLabelWithIcon("small", `\`o${def.name}\`\``, id);
    shown++;
  }
  if (shown === 0) dlg.addTextbox("`oNothing equipped.``");
  dlg.embedData("netID", netId).addSpacer("small");
  OnDialogRequest(session, dlg.endDialog("wrench_clothes", "Back", ""));
  return true;
}
