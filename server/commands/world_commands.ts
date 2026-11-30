import { chatPortrait } from "../onVariant/OnConsoleMessage";
import { displayName, hasPermission } from "../ranks";
import { canSeePlayer } from "../ranks/visibility";
import { isHiddenStaff } from "../ranks/staff_hidden";
import { worldDestination } from "../database/world-policy";
import { makeVariantPacket } from "../proton/packet";
import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import { canModifyWorldTile } from "../database/world";
import {
  broadcastConsoleMessage,
  broadcastSetCurrentWeather,
  broadcastTalkBubble,
  OnConsoleMessage,
  OnDialogRequest,
  OnTalkBubble,
  OnPlayPositioned,
  RequestGazette,
} from "../onVariant";
import { openBillboardDialog } from "../action/dialog_return/player_dialogs";
import { sanitizeChatText } from "../tools/string";
import { convertPlacedLock, openDoorSettingsDialog } from "../action/dialog_return/tile_edit";
import { recordPlayerChatSmiley, recordPlayerEmoteAction } from "../world/avatar_emotes";

export function handleWorldCommand(
  ctx: ServerContext,
  session: PlayerSession,
  cmd: string,
  argStr: string
): boolean {
  const world = session.world;

  if (cmd === "warp" || cmd === "world") {
    if (!argStr) {
      OnConsoleMessage(session, "`4Usage: /warp <world_name>``");
      return true;
    }
    const destination = worldDestination(argStr);
    if (destination.kind === "world") OnConsoleMessage(session, `Magically warping to world \`5${destination.name}\`\`...`);
    OnPlayPositioned(session, "audio/door_open.wav");
    ctx.joinWorld(session, argStr);
    return true;
  }

  if (cmd === "worlds") {
    const list = Array.from(ctx.worlds.values())
      .map((w) => `\`w${w.name}\`\` (${w.peers.size})`)
      .join(", ");
    OnConsoleMessage(session, `\`2Loaded Worlds:\`\` ${list}`);
    return true;
  }

  if (cmd === "who") {
    if (!world) return true;
    const seen = Array.from(world.peers).filter((p) => canSeePlayer(session, p) && !isHiddenStaff(p));
    const names = seen.map(displayName);
    const summary = `>> Who's online in \`$${world.name}\`\`: ${names.join(", ")}`;
    for (const other of seen) {
      if (other !== session) OnTalkBubble(session, other.netId, displayName(other), 1);
    }
    OnConsoleMessage(session, summary);
    return true;
  }

  if (cmd === "me") {
    if (!world) return true;
    if (!argStr) { OnConsoleMessage(session, "Usage: /me <action>"); return true; }
    const msg = sanitizeChatText(argStr, 100);
    recordPlayerChatSmiley(ctx, session, msg, true);
    const action = `\`6<${displayName(session)} \`#${msg}\`\`\`6>\`\``;
    // C++ variants include player_chat=, but this client displays it literally.
    broadcastTalkBubble(world, session.netId, action, 0);
    broadcastConsoleMessage(world, `CP:0_PL:0_OID:_CT:[W]_ ${action}`, chatPortrait(session, ctx.itemsDb));
    return true;
  }

  const emotes: Record<string, string> = {
    middle:"fuckyou", wave:"wave", dance:"dance", love:"love", sleep:"sleep", facepalm:"fp", fp:"fp",
    smh:"smh", yes:"yes", no:"no", omg:"omg", idk:"idk", shrug:"idk",
    furious:"furious", rolleyes:"rolleyes", foldarms:"fold", fa:"fold", stubborn:"fold",
    fold:"fold", dab:"dab", sassy:"sassy", dance2:"dance2", floss:"floss", march:"march",
    grumpy:"grumpy", shy:"shy", troll:"troll", cheer:"cheer", wink:"wink", shower:"shower",
    mad:"mad", lol:"lol", laugh:"laugh", smile:"smile", backflip:"backflip",
    bestmates:"bestmates", squish:"squish", creativedance:"creativedance",
    confused:"confused", beg:"beg", favrm:"favrm"
  };
  if (cmd === "cry" || cmd === "sad") {
    if (world) {
      recordPlayerEmoteAction(ctx, session, "/cry", true);
      broadcastTalkBubble(world, session.netId, ":'(", 0);
    }
    return true;
  }
  if (Object.hasOwn(emotes, cmd)) {
    if (world) {
      const action = "/" + emotes[cmd];
      recordPlayerEmoteAction(ctx, session, action, true);
      const packet = makeVariantPacket(["OnAction", action], session.netId);
      for (const p of world.peers) {
        if (!p.account.ignoredIds?.includes(session.account.userId)) p.peer.sendPacket(0, packet, true);
      }
    }
    return true;
  }

  if (cmd === "time") {
    const formatted = new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York", month:"long", day:"numeric", hour:"2-digit", minute:"2-digit", hour12:false, timeZoneName:"short"}).format(new Date());
    OnConsoleMessage(session, `\`2Growtopia Time: ${formatted}.\`\``);
    return true;
  }

  if (cmd === "news" || cmd === "gazette") {
    RequestGazette(session);
    return true;
  }

  if (cmd === "door") {
    if (!world) return true;
    const tx = Math.floor((session.x + 10) / 32);
    const ty = Math.floor((session.y + 15) / 32);
    const tile = world.tiles[ty * world.width + tx];
    if (tile && tile.extra?.kind === "door" && canModifyWorldTile(session, world, tile)) {
      openDoorSettingsDialog(ctx, session, tx, ty);
    } else {
      OnConsoleMessage(session, "Stand on a door you own to edit its destination.");
    }
    return true;
  }

  if (cmd === "weather") {
    if (!world) return true;
    if (world.ownerUserId !== 0 && world.ownerUserId !== session.account.userId && !hasPermission(session.account, "debug")) {
      OnConsoleMessage(session, "Only the World Lock owner can change the weather.");
      return true;
    }
    const rawWeather = argStr.trim();
    if (!rawWeather) {
      OnConsoleMessage(session, "Usage: /weather `$<0-85>`o - Changes the weather in this world.");
      return true;
    }
    const wId = Math.max(0, Math.min(85, parseInt(rawWeather, 10) || 0));
    world.weatherId = wId;
    ctx.dirty = true;
    broadcastSetCurrentWeather(world, wId);
    OnConsoleMessage(session, `>> Weather changed to #${wId}.`);
    return true;
  }

  if (cmd === "convert") {
    if (!world) return true;
    const tx = Math.floor((session.x + 10) / 32);
    const ty = Math.floor((session.y + 15) / 32);
    const tile = world.tiles[ty * world.width + tx];
    if (!tile || tile.extra?.kind !== "lock" || tile.extra.ownerUserId !== session.account.userId) {
      OnConsoleMessage(session, "Stand on a placed lock you own to cycle its tier.");
      return true;
    }
    convertPlacedLock(ctx, session, world, tx, ty);
    return true;
  }

  if (cmd === "unaccess") {
    if (!world) return true;
    const dlg = [
      "set_default_color|`o",
      "add_label_with_icon|small|Remove Your Access From World|left|242|",
      "add_textbox|Are you sure you want to remove yourself from all locks in this world?|left|",
      "add_textbox|Any locks you placed will still be owned by you, but you will be removed from any other locks that you have access on.|left|",
      "add_spacer|small|",
      "end_dialog|unaccess|No|Yes|",
    ].join("\n");
    OnDialogRequest(session, dlg);
    return true;
  }

  if (cmd === "top") {
    const list = [...ctx.worlds.values()].sort((a, b) => b.peers.size - a.peers.size).slice(0, 15);
    const lines = [
      "set_default_color|`o",
      "add_label_with_icon|big|`oWorld Rankings``|left|394|",
      "add_spacer|small|",
      "add_textbox|World Rankings are based on active players online.|",
    ];
    list.forEach((w, idx) => {
      lines.push(`add_button|warp_to_${w.name}|#${idx + 1}: \`8${w.name}\`\` (${w.peers.size} online)|noflags|0|0|`);
    });
    lines.push("end_dialog|top|Close||");
    OnDialogRequest(session, lines.join("\n"));
    return true;
  }

  if (cmd === "billboard") {
    openBillboardDialog(ctx, session);
    return true;
  }

  return false;
}
