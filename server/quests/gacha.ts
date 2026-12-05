/**
 * Wish Event gacha, ported from AstroVerse:
 *   `WorldInfo.h:1840 class Gacha`      rates, pools and the 90 wish pity
 *   `dialog_return.h:9820 gacha_system` wish buttons, fates and the shop
 *   `Action.h opengachasystem`          entry point
 *
 * Currency chain matches the reference:
 *   50 World Locks -> 1 Masterless Starglitter -> 60 Starglitter -> 1 Fate -> 1 wish.
 */
import type { ServerContext } from "../database/context";
import type { PlayerAccount, PlayerSession } from "../database/peer";
import { DialogBuilder } from "../tools/create_dialog";
import { OnConsoleMessage, OnDialogRequest } from "../onVariant";
import { consumeInventoryTotal, giveInventoryTotal, inventoryTotal } from "../gamePacket/item_activate";

const WORLD_LOCK_ID = 1796;
export const STARGLITTER_ID = 14552;
export const INTERTWINED_ID = 9986;
export const ACQUAINT_ID = 10382;
export const STARGLITTER_PRICE_WL = 50;
export const FATE_PRICE_STARGLITTER = 60;

export const GACHA_COMMON = [
  4676, 4678, 4680, 4682, 5902, 5652, 4534, 40, 78, 538, 1116, 8830, 7356, 2642, 2158, 2160, 2162,
  2164, 2166, 4506, 12132, 12562, 13482, 3966, 3998, 4030, 156, 678, 1574, 1672, 362, 1936, 818,
];

export const GACHA_RARE = [14564, 14570, 14568, 14576, 13710, 10936, 5924, 14566, 14572];
export const GACHA_LEGENDARY = [14574];
export const GACHA_PITY_CAP = 90;

export interface GachaState {
  pity?: number;
  pityOn?: boolean;
  history?: string[];
  banner?: "Event" | "Standar";
}

type WithGacha = PlayerAccount & { gacha?: GachaState };

export function gachaState(account: PlayerAccount): GachaState {
  const st = ((account as WithGacha).gacha ??= {});
  st.banner ??= "Event";
  return st;
}

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** AstroVerse `Gacha::Event::Single`. */
export function gachaSingle(account: PlayerAccount, multi = false): number {
  const st = gachaState(account);
  const draw = Math.floor(Math.random() * 100) + 1;
  const kind = draw <= 75 ? "common" : draw <= 95 ? "rare" : "legendary";
  const pool = kind === "common" ? [...GACHA_COMMON] : kind === "rare" ? [...GACHA_RARE] : [...GACHA_LEGENDARY];
  if (multi) pool.push(pick(GACHA_RARE));
  if ((st.pity || 0) === GACHA_PITY_CAP) {
    if (kind === "common" && !st.pityOn) pool.push(pick(GACHA_LEGENDARY));
    else if (kind === "legendary") pool.push(GACHA_LEGENDARY[0]);
  }
  const result = pick(pool);
  if (GACHA_LEGENDARY.includes(result)) {
    st.pity = 0;
    st.pityOn = !st.pityOn;
  } else {
    st.pity = (st.pity || 0) + (multi ? 10 : 1);
    st.pityOn = false;
  }
  return result;
}

export function gachaMulti(account: PlayerAccount): number[] {
  const out: number[] = [];
  for (let i = 0; i < 10; i++) out.push(gachaSingle(account, true));
  return out;
}

export function openGacha(ctx: ServerContext, session: PlayerSession): void {
  const st = gachaState(session.account);
  const fates = inventoryTotal(session, INTERTWINED_ID);
  const starglitter = inventoryTotal(session, STARGLITTER_ID);
  const dlg = new DialogBuilder();
  dlg.setDefaultColor("`o");
  dlg.raw("add_label_with_icon|big|`9Wish Event``|left|14574|");
  dlg.raw("add_textbox|`5Make a wish and see what the stars bring you.``|left|");
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_smalltext|- Common: \`975%\`\`   Rare: \`920%\`\`   Legendary: \`95%\`\``);
  dlg.raw(`add_smalltext|- Pity: \`9${st.pity || 0}/${GACHA_PITY_CAP}\`\`${(st.pity || 0) >= GACHA_PITY_CAP ? "  (guaranteed Legendary!)" : ""}`);
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_smalltext|- Intertwined Fate: \`9${fates}\`\`   Masterless Starglitter: \`9${starglitter}\`\``);
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|gacha_1x|`oMake a Wish (1x)|noflags|0|0|");
  dlg.raw("add_button|gacha_10x|`oMake a Wish (10x)|noflags|0|0|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|Gacha_Shop|`oGacha Shop|noflags|0|0|");
  dlg.raw("add_button|Gacha_History|`oHistory|noflags|0|0|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_quick_exit|");
  OnDialogRequest(session, dlg.endDialog("gacha_system", "", "Close"));
}

export function openGachaShop(session: PlayerSession): void {
  const starglitter = inventoryTotal(session, STARGLITTER_ID);
  const dlg = new DialogBuilder();
  dlg.setDefaultColor("`o");
  dlg.raw("add_label|big|`wGacha Shop|left|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_smalltext|`9Welcome to Gacha Shop, here you can exchange your Masterless Starglitter for Intertwined Fate and your World Locks for Masterless Starglitter.``|left|");
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_smalltext|Intertwined Fate: \`9${inventoryTotal(session, INTERTWINED_ID)}\`\`|left|`);
  dlg.raw(`add_smalltext|Masterless Starglitter: \`9${starglitter}\`\`|left|`);
  dlg.raw(`add_smalltext|World Locks: \`9${inventoryTotal(session, WORLD_LOCK_ID)}\`\`|left|`);
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_textbox|\`oAdd \`91 \`\`Intertwined Fate for ${FATE_PRICE_STARGLITTER} Masterless Starglitter?|left|`);
  dlg.raw("add_button|Buy_Intertwined|`oBuy 1 Intertwined Fate|noflags|0|0|");
  dlg.raw("add_spacer|small|");
  dlg.raw(`add_textbox|\`oAdd \`91 \`\`Masterless Starglitter for ${STARGLITTER_PRICE_WL} World Locks?|left|`);
  dlg.raw("add_button|Buy_Starglitter|`oBuy 1 Masterless Starglitter|noflags|0|0|");
  dlg.raw("add_spacer|small|");
  dlg.raw("add_button|BackToDialog|`oBack|noflags|0|0|");
  OnDialogRequest(session, dlg.endDialog("gacha_system", "", "Close"));
}

function recordHistory(account: PlayerAccount, ctx: ServerContext, itemId: number): void {
  const st = gachaState(account);
  st.history ??= [];
  const now = new Date();
  const name = ctx.itemsDb.get(itemId)?.name || "item";
  st.history.push(`${name} \`wat ${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")} on ${now.getMonth() + 1}/${now.getDate()}`);
  if (st.history.length > 50) st.history.shift();
}

export function rollGacha(ctx: ServerContext, session: PlayerSession, count: number): void {
  const have = inventoryTotal(session, INTERTWINED_ID);
  if (have < count) {
    OnConsoleMessage(session, `You need ${count} Intertwined Fate to make that wish.`);
    openGacha(ctx, session);
    return;
  }
  consumeInventoryTotal(ctx, session, INTERTWINED_ID, count);
  const rolls = count === 10 ? gachaMulti(session.account) : [gachaSingle(session.account)];
  const names: string[] = [];
  for (const itemId of rolls) {
    giveInventoryTotal(ctx, session, itemId, 1);
    recordHistory(session.account, ctx, itemId);
    names.push(ctx.itemsDb.get(itemId)?.name || `item ${itemId}`);
  }
  ctx.dirty = true;
  ctx.savePlayersNow();
  const label = names.map((n, i) => `\`9${i + 1}. \`\`${n}`).join("  ");
  OnConsoleMessage(session, `>> You wished and received:  ${label}.`);
  openGacha(ctx, session);
}

export function handleGachaDialogReturn(ctx: ServerContext, session: PlayerSession, kv: Record<string, string>): void {
  const btn = (kv.buttonClicked || "").trim();
  if (btn === "gacha_1x") { rollGacha(ctx, session, 1); return; }
  if (btn === "gacha_10x") { rollGacha(ctx, session, 10); return; }
  if (btn === "Gacha_Shop") { openGachaShop(session); return; }
  if (btn === "Buy_Intertwined") {
    if (inventoryTotal(session, STARGLITTER_ID) < FATE_PRICE_STARGLITTER) {
      OnConsoleMessage(session, "You don't have enough Masterless Starglitter!");
      openGachaShop(session);
      return;
    }
    consumeInventoryTotal(ctx, session, STARGLITTER_ID, FATE_PRICE_STARGLITTER);
    giveInventoryTotal(ctx, session, INTERTWINED_ID, 1);
    ctx.dirty = true;
    OnConsoleMessage(session, "Successfully bought 1 Intertwined Fate.");
    openGachaShop(session);
    return;
  }
  if (btn === "Buy_Starglitter") {
    if (inventoryTotal(session, WORLD_LOCK_ID) < STARGLITTER_PRICE_WL) {
      OnConsoleMessage(session, "You don't have enough World Locks!");
      openGachaShop(session);
      return;
    }
    consumeInventoryTotal(ctx, session, WORLD_LOCK_ID, STARGLITTER_PRICE_WL);
    giveInventoryTotal(ctx, session, STARGLITTER_ID, 1);
    ctx.dirty = true;
    OnConsoleMessage(session, `Successfully bought 1 Masterless Starglitter for ${STARGLITTER_PRICE_WL} World Locks.`);
    openGachaShop(session);
    return;
  }
  if (btn === "Gacha_History") {
    const history = gachaState(session.account).history || [];
    const dlg = new DialogBuilder();
    dlg.setDefaultColor("`o");
    dlg.raw("add_label|big|Gacha History|left|");
    dlg.raw("add_smalltext|`oThe wishes you made, newest last.``|left|");
    dlg.raw("add_spacer|small|");
    if (history.length === 0) dlg.raw("add_textbox|`oThe Gacha History is empty.|left|");
    history.forEach((line, i) => dlg.raw(`add_smalltext|\`o${i + 1}. ${line}|left|`));
    dlg.raw("add_spacer|small|");
    dlg.raw("add_button|BackToDialog|`oBack|noflags|0|0|");
    OnDialogRequest(session, dlg.endDialog("gacha_system", "", "Close"));
    return;
  }
  openGacha(ctx, session);
}