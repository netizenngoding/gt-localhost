import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import type { ItemDef } from "../database/items";
import {
  ITEM_FLAG_AUTO_PICKUP,
  ITEM_FLAG_DROPLESS,
  ITEM_FLAG_MULTI_FACING,
  ITEM_FLAG_NO_SELF,
  ITEM_FLAG_UNTRADABLE,
  ITEM_FLAG_WRENCHABLE,
} from "../database/items";
import { ITEM_ABOUT } from "../database/item-about";
import { OnDialogRequest } from "../onVariant";
import { stripGtColors } from "../tools/string";

/** Client element ids: 0 Earth, 1 Fire, 2 Wind, 3 Water, 4 = no chi icon. */
const CHI_NONE = 4;

/** Dialog lines are pipe separated, so user text can never carry a pipe. */
function safe(text: string): string {
  return text.split("|").join("/").split("\n").join(" ").split("\r").join(" ").trim();
}

function nameOf(ctx: ServerContext, id: number): string {
  const def = ctx.itemsDb.get(id);
  return def ? safe(stripGtColors(def.name)) : "";
}

/** AstroVerse `extra_`: rarity, splice recipe and the property lines. */
function propertyText(ctx: ServerContext, def: ItemDef): string {
  const parts: string[] = [];
  const untradable = (def.flags & ITEM_FLAG_UNTRADABLE) !== 0;
  const splice = ITEM_ABOUT[def.id]?.splice;

  if (def.isLock) parts.push("A lock makes it so only you (and designated friends) can edit an area.");

  if (!splice) {
    if (!untradable) parts.push("This item can't be spliced.");
  } else {
    const seed = ctx.itemsDb.get(def.id + 1);
    const seedName = seed && seed.isSeed ? safe(stripGtColors(seed.name)) : safe(stripGtColors(def.name)) + " Seed";
    parts.push(
      "Rarity: `w" + def.rarity + "``<CR><CR>To grow, plant a `w" + seedName + "``.   (Or splice a `w" +
      nameOf(ctx, splice[0]) + "`` with a `w" + nameOf(ctx, splice[1]) + "``)"
    );
  }

  const dropless = (def.flags & ITEM_FLAG_DROPLESS) !== 0 || def.rarity === 999;
  if (dropless && !untradable && !splice) parts.push("`1This item never drops any seeds.``");
  if (untradable) parts.push("`1This item cannot be dropped or traded.``");
  if ((def.flags & ITEM_FLAG_AUTO_PICKUP) !== 0) {
    parts.push("`1This item can't be destroyed - smashing it will return it to your backpack if you have room!``");
  }
  const multifacing = (def.flags & ITEM_FLAG_MULTI_FACING) !== 0;
  const wrenchable = (def.flags & ITEM_FLAG_WRENCHABLE) !== 0;
  if (multifacing && wrenchable) {
    parts.push("`1This item can be placed in two directions, depending on the direction you're facing.``");
  } else {
    if (wrenchable) parts.push("`1This item has special properties you can adjust with the Wrench.``");
    if (multifacing) parts.push("`1This item can be placed in two directions, depending on the direction you're facing.``");
  }
  if ((def.flags & ITEM_FLAG_NO_SELF) !== 0) parts.push("`1This item has no use... by itself.``");
  return parts.join("<CR>");
}

/** "About <item>", laid out exactly like AstroVerse CAction::info(). */
export function handleInfo(
  ctx: ServerContext,
  session: PlayerSession,
  kv: Record<string, string>
): void {
  const itemId = parseInt((kv.itemID || "0").trim(), 10);
  const def = ctx.itemsDb.get(itemId);
  if (!def || def.name.startsWith("null_")) return;

  const name = safe(stripGtColors(def.name));
  const lines: string[] = ["set_default_color|`o"];

  if (def.isSeed) {
    // AstroVerse seeds: no item id in the title, chi comes from the block.
    const block = ctx.itemsDb.get(def.id - 1) ?? def;
    const chi = ITEM_ABOUT[block.id]?.chi ?? CHI_NONE;
    lines.push("add_label_with_ele_icon|big|`wAbout " + name + "``|left|" + def.id + "|" + chi + "|");
    lines.push("add_spacer|small|");
    lines.push("add_textbox|Plant this seed to grow a `0" + safe(stripGtColors(block.name)) + " Tree.``|left|");
    lines.push("add_spacer|small|");
    lines.push("add_textbox|Rarity: `0" + def.rarity + "``|left|");
    lines.push("add_spacer|small|");
  } else {
    const data = ITEM_ABOUT[def.id];
    const chi = data?.chi ?? CHI_NONE;
    const about = safe(data?.about || "This item has no description.");
    const extra = propertyText(ctx, def);
    lines.push("add_label_with_ele_icon|big|`wAbout " + name + "`` (" + def.id + ")|left|" + def.id + "|" + chi + "|");
    lines.push("add_spacer|small|");
    lines.push("add_textbox|" + about + "|left|");
    lines.push("add_spacer|small|");
    if (extra) {
      lines.push("add_textbox|" + extra + "|left|");
      lines.push("add_spacer|small|");
    }
  }

  lines.push("end_dialog|||OK|");
  OnDialogRequest(session, lines.join("\n"));
}
