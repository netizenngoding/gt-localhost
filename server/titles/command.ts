import type { ServerContext } from "../database/context";
import type { PlayerAccount, PlayerSession } from "../database/peer";
import { hasPermission } from "../ranks";
import { OnConsoleMessage, broadcastNameChanged } from "../onVariant";
import { broadcastCountryState } from "../onVariant/OnCountryState";
import { openTitleDialog } from "../action/dialog_return/titles";
import { TITLES, TITLE_BY_ID, isTitleId, type TitleId } from "./catalog";
import { ownedTitleIds, setTitleActive, setTitleOwned } from "./service";

function findAccount(ctx: ServerContext, query: string): PlayerAccount | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  const exact = ctx.accounts.get(q);
  if (exact) return exact;
  const matches = [...ctx.accounts.values()].filter((a) => a.name.toLowerCase().startsWith(q));
  return matches.length === 1 ? matches[0] : undefined;
}

function refresh(ctx: ServerContext, account: PlayerAccount): void {
  ctx.dirty = true;
  ctx.requestPlayersSave();
  const online = [...ctx.sessions].find((s) => s.account.userId === account.userId);
  if (!online) return;
  broadcastNameChanged(online);
  broadcastCountryState(online);
}

/**
 * /title                 - open the AstroVerse title dialog
 * /title list            - every title id this account may equip
 * /title <id>            - equip/unequip one owned title
 * /title give <player> <id|all>   - staff grant (Astro /gassets)
 * /title take <player> <id|all>   - staff revoke
 */
export function handleTitleCommand(
  ctx: ServerContext,
  session: PlayerSession,
  cmd: string,
  parts: string[],
  _argStr: string
): boolean {
  if (cmd !== "title") return false;
  const sub = (parts[1] || "").toLowerCase().trim();
  if (!sub) {
    openTitleDialog(session);
    return true;
  }
  if (sub === "list") {
    const owned = new Set(ownedTitleIds(session.account));
    const rows = TITLES.map((t) => `\`${owned.has(t.id) ? "2" : "4"}${t.id}\`\` (${t.slot}) ${t.label}`);
    OnConsoleMessage(session, `Titles: ${rows.join(", ")}`);
    return true;
  }
  if (sub === "give" || sub === "grant" || sub === "take" || sub === "remove") {
    if (!hasPermission(session.account, "grantItems")) {
      OnConsoleMessage(session, "You need the grant items permission to hand out titles.");
      return true;
    }
    const target = findAccount(ctx, parts[2] || "");
    const arg = (parts[3] || "").toLowerCase().trim();
    if (!target || !arg) {
      OnConsoleMessage(session, `Usage: /${sub === "give" || sub === "grant" ? "title give" : "title take"} \`$<player> <title id|all>\`o - /title list shows every id.`);
      return true;
    }
    const grant = sub === "give" || sub === "grant";
    const ids: TitleId[] = arg === "all" ? TITLES.map((t) => t.id) : isTitleId(arg) ? [arg] : [];
    if (!ids.length) {
      OnConsoleMessage(session, `Unknown title \`$${arg}\`o - /title list shows every id.`);
      return true;
    }
    for (const id of ids) setTitleOwned(target, id, grant);
    refresh(ctx, target);
    OnConsoleMessage(
      session,
      grant
        ? `>> Gave ${ids.length === 1 ? TITLE_BY_ID.get(ids[0])?.label : "all titles"} to ${target.name}.`
        : `>> Removed ${ids.length === 1 ? TITLE_BY_ID.get(ids[0])?.label : "all titles"} from ${target.name}.`
    );
    return true;
  }
  if (isTitleId(sub)) {
    const owned = ownedTitleIds(session.account);
    if (!owned.includes(sub)) {
      OnConsoleMessage(session, `You do not own the \`$${TITLE_BY_ID.get(sub)?.label}\`o title.`);
      return true;
    }
    const on = !(session.account.titles?.active ?? []).includes(sub);
    setTitleActive(session.account, sub, on);
    refresh(ctx, session.account);
    return true;
  }
  OnConsoleMessage(session, "Usage: /title [list|<id>|give <player> <id|all>|take <player> <id|all>]");
  return true;
}
