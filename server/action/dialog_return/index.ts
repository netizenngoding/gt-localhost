import { handleWrenchPlayer, openSelfWrench, openWornClothes, wrenchTargetOf } from "../wrench";
import { handleSurgeryDialogReturn, startPlayerSurgery } from "../../surgery/service";
import { handleRecordDialogReturn, isRecordButton, openRecordDialog } from "../../record/service";
import type { ServerContext } from "../../database/context";
import type { PlayerSession } from "../../database/peer";
import { hasPermission } from "../../ranks";
import { handleSdbDialogReturn } from "../../commands/broadcast";
import { handleSocialPortalReturn } from "../social_portal";
import { handleDropItemReturn } from "./drop_item";
import { handleFindItemDialogReturn } from "./find_item";
import { handleGrowIdApplyReturn } from "./growid_apply";
import { handleGrowScanDialogReturn } from "./growscan";
import { handlePlayerDialogsReturn } from "./player_dialogs";
import { handleSuckerDialogReturn } from "./sucker";
import {
  handleAdventureGatewayReturn,
  handlePasswordDoorReturn,
  handleTileEditDialogReturn,
} from "./tile_edit";
import { handleAcceptAccessDialog } from "./tile_edit";
import { handleTrashItemReturn } from "./trash_item";
import { handleVendingDialogReturn } from "./vending";
import { handleTelephoneLockeDialogReturn } from "./telephone_locke";
import { handleWorldBlockDialogReturn } from "./world_blocks";
import { handleSteamOrganDialogReturn } from "../../gamePacket/steam";
import { handleSidebarDialogReturn } from "../../sidebar/service";
import { handleAuctionDialogReturn } from "../../auction/service";
import { handleTitleDialogReturn } from "./titles";
import { handleGrowPassReturn } from "../grow_pass";
import { handleLegendaryDialogReturn, handleLegendaryGiveUpReturn } from "../../quests/service";
import { handleGachaDialogReturn } from "../../quests/gacha";

import {
  handlePlayerRoleDialog,
  handlePlayersTab,
  handleRankEditorDialog,
  handleRanksTab,
  handleRoleManageDialog,
  handleRolesDialog,
} from "../../commands/ranks_cmd";

export function handleDialogReturn(
  ctx: ServerContext,
  session: PlayerSession,
  kv: Record<string, string>
): void {
  const dlg = (kv.dialog_name || "").trim();
  if (!dlg) return;

  // Roles panel and its sub-dialogs. A modified client can name any dialog, so
  // the whole family is gated here before a handler ever runs.
  const dlgLower = dlg.toLowerCase();
  // Wrench popup buttons are handled before every other router so a sidebar/auction
  // handler cannot swallow them.
  if ((kv.buttonClicked || "") === "view_worn_clothes") {
    openWornClothes(ctx, session, kv);
    return;
  }
  // Built-in recorder: self-wrench "Record" banner and its dialog.
  if (isRecordButton((kv.buttonClicked || "").trim())) {
    openRecordDialog(ctx, session);
    return;
  }
  if (handleRecordDialogReturn(ctx, session, dlg, kv)) return;
  // Surgery: Perform Surgery on the wrench popup, tool buttons, robot confirm, rewards.
  if ((kv.buttonClicked || "") === "start_surg") {
    startPlayerSurgery(ctx, session, wrenchTargetOf(session, kv));
    return;
  }
  if (handleSurgeryDialogReturn(ctx, session, dlg, kv)) return;
  if (dlgLower === "wrench_clothes") {
    // "Back" on the clothes list returns to the player wrench popup.
    handleWrenchPlayer(ctx, session, kv);
    return;
  }
  if (dlgLower === "roles" || dlgLower === "role_ranks" || dlgLower === "role_players" || dlgLower === "role_rank" || dlgLower === "role_player" || dlgLower === "role_create") {
    if (!hasPermission(session.account, "setRanks")) return;
  }
  if (dlgLower === "roles") {
    handleRolesDialog(ctx, session, kv);
    return;
  }
  if (dlgLower === "role_ranks") {
    handleRanksTab(ctx, session, kv);
    return;
  }
  if (dlgLower === "role_players") {
    handlePlayersTab(ctx, session, kv);
    return;
  }
  if (dlgLower === "role_rank") {
    handleRankEditorDialog(ctx, session, kv);
    return;
  }
  if (dlgLower === "role_player") {
    handlePlayerRoleDialog(ctx, session, kv);
    return;
  }
  if (dlgLower === "role_create" || dlgLower === "role_edit" || dlgLower === "role_delete") {
    handleRoleManageDialog(ctx, session, dlgLower, kv);
    return;
  }

  // AstroVerse dialogMap["title_edit"] (dialog_return.h:148).
  if (dlgLower === "title_edit") {
    handleTitleDialogReturn(ctx, session, kv);
    return;
  }

  // Social Portal (AstroVerse dialogMap["SocialPortal"]).
  if (dlg.toLowerCase() === "acceptaccess") {
    handleAcceptAccessDialog(ctx, session, kv);
    return;
  }

  // Grow Pass panel. Growtopia names the dialogs battlepass_rewards /
  // battlepass_tasks / battlepass_leaderboard / battlepass_itemPeek; the old
  // "growpass" name is kept for in-flight dialogs from an older build.
  // `Return` on any Grow Pass / Role Quests page goes back to the self-wrench
  // profile. Routed here so grow_pass never imports the wrench module (cycle).
  // Compared case-insensitively: the label is client-supplied and echoed verbatim.
  if ((dlgLower === "rolequests" || dlgLower === "goals_quests" || dlgLower === "growpass")
    && (kv.buttonClicked || "").trim().toLowerCase() === "return") {
    openSelfWrench(ctx, session);
    return;
  }
  if (dlgLower === "growpass" || dlgLower === "goals_quests" || dlgLower === "rolequests"
    || dlgLower === "battlepass_rewards" || dlgLower === "battlepass_tasks"
    || dlgLower === "battlepass_leaderboard" || dlgLower === "battlepass_itempeek") {
    handleGrowPassReturn(ctx, session, kv);
    return;
  }

  // Legendary Wizard quest chains (reference `send_QuestView_*`).
  if (dlgLower === "legendary_wizard") {
    handleLegendaryDialogReturn(ctx, session, kv);
    return;
  }
  if (dlgLower === "legendary_wizard_give_up") {
    handleLegendaryGiveUpReturn(ctx, session, kv);
    return;
  }

  // Wish Event gacha (reference `gacha_system`).
  if (dlgLower === "gacha_system") {
    handleGachaDialogReturn(ctx, session, kv);
    return;
  }

  if (handleSidebarDialogReturn(ctx, session, dlg, kv)) return;
  if (handleAuctionDialogReturn(ctx, session, kv)) return;

  if (dlg.toLowerCase() === "socialportal") {
    handleSocialPortalReturn(ctx, session, kv);
    return;
  }

  if (handleSdbDialogReturn(ctx, session, dlg, kv)) {
    return;
  }

  if (handleTelephoneLockeDialogReturn(ctx, session, dlg, kv)) {
    return;
  }

  if (dlg === "vending") {
    handleVendingDialogReturn(ctx, session, kv);
    return;
  }

  if (dlg === "statsblock") {
    handleGrowScanDialogReturn(ctx, session, kv);
    return;
  }

  if (dlg === "itemsucker_block") {
    handleSuckerDialogReturn(ctx, session, kv);
    return;
  }

  if (dlg === "growid_apply") {
    handleGrowIdApplyReturn(ctx, session, kv);
    return;
  }

  if (dlg === "drop_item") {
    handleDropItemReturn(ctx, session, kv);
    return;
  }

  if (dlg === "trash_item") {
    handleTrashItemReturn(ctx, session, kv);
    return;
  }

  if (dlg === "item_finder") {
    handleFindItemDialogReturn(ctx, session, kv);
    return;
  }

  // Steam Organ (3282) instrument / note picker.
  if (handleSteamOrganDialogReturn(ctx, session, dlg, kv)) {
    return;
  }

  if (handleWorldBlockDialogReturn(ctx, session, dlg, kv)) {
    return;
  }

  if (dlg.toLowerCase() === "password_reply") {
    handlePasswordDoorReturn(ctx, session, kv);
    return;
  }

  if (dlg.toLowerCase() === "adventure_join") {
    if (handleAdventureGatewayReturn(ctx, session, kv)) return;
  }

  if (handleTileEditDialogReturn(ctx, session, dlg, kv)) {
    return;
  }

  handlePlayerDialogsReturn(ctx, session, dlg, kv);
}
