import type { ServerContext } from "../../database/context";
import type { PlayerSession } from "../../database/peer";
import { OnDialogRequest, broadcastNameChanged } from "../../onVariant";
import { broadcastCountryState } from "../../onVariant/OnCountryState";
import { TITLES } from "../../titles/catalog";
import { activeTitleIds, isTitleActive, ownedTitleIds, setTitleActive } from "../../titles/service";

/**
 * AstroVerse `title_edit` dialog (dialog_return.h:16771):
 *
 *   add_label|big|Select Title:|right|
 *   add_checkbox|1|Mr.|0|      one checkbox per OWNED title
 *   end_dialog|title_edit||OK|
 *
 * The checkbox id is the Astro slot number, the label is Astro exact text and the
 * checked state is the account equipped list.
 */
export function openTitleDialog(session: PlayerSession): void {
  const owned = new Set(ownedTitleIds(session.account));
  const active = new Set(activeTitleIds(session.account));
  const list = TITLES.filter((title) => owned.has(title.id));
  const out = [
    "set_default_color|`o",
    `add_label|big|${list.length ? "Select Title:" : "No Titles Obtained"}|right|`,
  ];
  for (const title of list) {
    out.push(`add_checkbox|${title.slot}|'${title.label}'|${active.has(title.id) ? 1 : 0}|`);
  }
  // Same shape as the working Friend Options dialog: a NAMED add_button plus
  // end_dialog|<name>||| + add_quick_exit. An unnamed add_button||OK|... is inert
  // in the 1.50 client, which is why the old OK could not be pressed.
  out.push("add_spacer|small|", "add_button|ok|OK|noflags|0|0|", "end_dialog|title_edit|||", "add_quick_exit|");
  OnDialogRequest(session, out.join("\n"));
}

/** Submit handler (dialog_return.h:16963): every owned checkbox sets its toggle. */
export function handleTitleDialogReturn(ctx: ServerContext, session: PlayerSession, kv: Record<string, string>): void {
  const owned = new Set(ownedTitleIds(session.account));
  let changed = false;
  for (const title of TITLES) {
    if (!owned.has(title.id)) continue;
    const raw = kv[String(title.slot)];
    const wanted = (raw ?? "0").trim() === "1";
    if (wanted === isTitleActive(session.account, title.id)) continue;
    setTitleActive(session.account, title.id, wanted);
    changed = true;
  }
  if (!changed) return;
  ctx.dirty = true;
  ctx.requestPlayersSave();
  broadcastNameChanged(session);
  broadcastCountryState(session);
}
