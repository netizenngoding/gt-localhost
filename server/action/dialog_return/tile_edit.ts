import { hasPermission } from "../../ranks";
import { makeSendLockPacket, makeTileUpdatePacket, TILE_FLAG_PUBLIC } from "../../proton/packet";
import type { ServerContext } from "../../database/context";
import type { PlayerSession } from "../../database/peer";
import {
  applyAreaLock,
  canModifyWorldTile,
  type WorldInstance,
  type XenoniteState,
} from "../../database/world";
import {
  broadcastConsoleMessage,
  broadcastNameChanged,
  refreshWorldNames,
  broadcastPositionedSfx,
  broadcastSetCurrentWeather,
  OnConsoleMessage,
  OnDialogRequest,
  OnPlayPositioned,
  OnTalkBubble,
} from "../../onVariant";
import { DialogBuilder } from "../../tools/create_dialog";
import { stripGtColors } from "../../tools/string";
import type { ItemDatabase } from "../../database/items";
import { notifyRenderWorldDirty } from "../../world/render_events";

export const LOCK_CONVERT_CHAIN: number[] = [242, 1796, 7188, 11550];

export function convertPlacedLock(
  ctx: ServerContext,
  session: PlayerSession,
  world: WorldInstance,
  tx: number,
  ty: number
): void {
  const tile = world.tiles[ty * world.width + tx];
  const curId = tile.fg;
  const idx = LOCK_CONVERT_CHAIN.indexOf(curId);
  if (idx === -1) return;
  const existingStack = session.account.inventory.some(
    (s) => s.itemId === curId && s.count > 0 && s.count < 200
  );
  const usedSlots = session.account.inventory.filter((s) => s.count > 0).length;
  if (!existingStack && usedSlots >= session.account.backpackSize) {
    OnConsoleMessage(session, "`4You don't have enough room in your backpack!``");
    return;
  }
  const nextId = LOCK_CONVERT_CHAIN[(idx + 1) % LOCK_CONVERT_CHAIN.length];
  ctx.giveInventoryItem(session, curId, 1, true);
  tile.fg = nextId;
  tile.extra = {
    kind: "lock",
    settings: tile.extra?.kind === "lock" ? tile.extra.settings : 0,
    ownerUserId: session.account.userId,
    adminIds: tile.extra?.kind === "lock" ? tile.extra.adminIds : [],
  };
  if (nextId === 242 || nextId === 1796 || nextId === 7188 || nextId === 11550) {
    world.ownerUserId = session.account.userId;
  }
  ctx.dirty = true;
  const upd = makeTileUpdatePacket(tx, ty, tile, Date.now());
  for (const p of world.peers) p.peer.sendPacket(0, upd, true);
  notifyRenderWorldDirty(world.name);
  broadcastPositionedSfx(world, session.netId, "audio/use_lock.wav");
  OnConsoleMessage(
    session,
    `\`2Lock converted to \`w${ctx.itemsDb.get(nextId)?.name || "Lock"}\`\`!`
  );
}

/** Gateway To Adventure (1682) is a door block, but it opens a story dialog instead. */
const ADVENTURE_GATEWAY_ID = 1682;
/** Adventure Item letters used by the story/button prefixes (server_pool.h:1044). */
const ADVENTURE_ITEM_IDS: Record<string, number> = {
  I: 1698,
  R: 1694,
  T: 1702,
  B: 1700,
  K: 1696,
  G: 4738,
  P: 4716,
};

function hasAdventureItem(session: PlayerSession, itemId: number): boolean {
  const inventory = session.account.inventory;
  if (!Array.isArray(inventory)) return false;
  return inventory.some((slot) => slot && slot.itemId === itemId && slot.count > 0);
}

/**
 * AstroVerse server_pool.h:1053: "+X" / "#X" show a line only while the player carries
 * Adventure Item X, "-X" shows it only while they do not, plain text always shows.
 */
export function adventureGatewayLine(session: PlayerSession, raw: string): string | null {
  const text = String(raw || "");
  if (!text) return null;
  const letter = text[1];
  const itemId = ADVENTURE_ITEM_IDS[letter];
  if (itemId && (text[0] === "+" || text[0] === "#" || text[0] === "-")) {
    const has = hasAdventureItem(session, itemId);
    if (text[0] === "-") return has ? null : text.slice(2);
    return has ? text.slice(2) : null;
  }
  return text;
}

/** AstroVerse WorldInfo.h:26501: the 5 story lines / 5 buttons / 5 door targets editor. */
function openAdventureGatewayEditDialog(session: PlayerSession, tx: number, ty: number): void {
  if (!session.world) return;
  const tile = session.world.tiles[ty * session.world.width + tx];
  const door = tile?.extra?.kind === "door" ? tile.extra : undefined;
  const clean = (value: string | undefined, max: number) => String(value || "").replace(/\|/g, "").slice(0, max);
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wGateway To Adventure``", ADVENTURE_GATEWAY_ID)
    .embedData("tilex", tx)
    .embedData("tiley", ty)
    .addSmallText("Enter up to 5 lines of story text for players to read.", "left");
  for (let i = 0; i < 5; i++) dlg.addTextInput("story" + i, "", clean(door?.stories?.[i], 128), 128);
  dlg.addSmallText("Add up to 5 buttons the player can push, and what Door ID they lead to.", "left");
  for (let i = 0; i < 5; i++) {
    dlg.addTextInput("button" + i, "Button " + (i + 1) + ":", clean(door?.buttons?.[i], 128), 128);
    dlg.addTextInput("doorid" + i, "- Target:", clean(door?.buttonDests?.[i], 64), 64);
  }
  dlg.addSpacer("small")
    .addButton("clear", "`4Clear All Text``", "noflags")
    .addSpacer("small")
    .addButton("advdocs", "How To Use Adventure Items", "noflags");
  OnDialogRequest(session, dlg.endDialog("adventure_edit", "Cancel", "OK"));
}

/** AstroVerse server_pool.h:1041: the Gateway To Adventure punch dialog. */
export function openAdventureGatewayDialog(session: PlayerSession, tx: number, ty: number): void {
  if (!session.world) return;
  const tile = session.world.tiles[ty * session.world.width + tx];
  const door = tile?.extra?.kind === "door" ? tile.extra : undefined;
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wGateway to Adventure``", ADVENTURE_GATEWAY_ID)
    .embedData("tilex", tx)
    .embedData("tiley", ty)
    .addSpacer("small");
  for (let i = 0; i < 5; i++) {
    const line = adventureGatewayLine(session, door?.stories?.[i] ?? "");
    if (line) dlg.addTextbox(line, "left");
  }
  for (let i = 0; i < 5; i++) {
    const label = adventureGatewayLine(session, door?.buttons?.[i] ?? "");
    if (label) dlg.addButton("button" + i, label);
  }
  OnDialogRequest(session, dlg.endDialog("adventure_join", "Cancel", ""));
}

/** AstroVerse dialog_return.h:15797: an adventure button teleports to its door target. */
export function handleAdventureGatewayReturn(
  ctx: ServerContext,
  session: PlayerSession,
  kv: Record<string, string>
): boolean {
  if (!session.world) return false;
  const button = String(kv.buttonClicked || "");
  if (!button.startsWith("button")) return false;
  const index = parseInt(button.slice(6), 10);
  if (!Number.isFinite(index) || index < 0 || index > 4) return false;
  const tx = parseInt(String(kv.tilex ?? ""), 10);
  const ty = parseInt(String(kv.tiley ?? ""), 10);
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return false;
  const world = session.world;
  if (tx < 0 || tx >= world.width || ty < 0 || ty >= world.height) return false;
  const tile = world.tiles[ty * world.width + tx];
  if (!tile || tile.fg !== ADVENTURE_GATEWAY_ID || tile.extra?.kind !== "door") return false;
  const target = String(tile.extra.buttonDests?.[index] ?? "").trim();
  console.log(`[door] gateway button ${session.account.name} @${world.name} btn${index} target="${target}"`);
  ctx.travelThroughDoor(session, target);
  return true;
}
/**
 * AstroVerse door wrench dialog (WorldInfo.h:26504). `door_name` is the label,
 * `door_target` the "WORLDNAME:ID" destination, `door_id` the door ID (the password on
 * item 762) and `checkbox_locked` the "Is open to public" flag of owned worlds.
 */
export function openDoorSettingsDialog(
  ctx: ServerContext,
  session: PlayerSession,
  tx: number,
  ty: number
): void {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const world = session.world;
  const tile = world.tiles[ty * world.width + tx];
  if (tile.fg === 6) {
    session.pendingEditTile = null;
    OnConsoleMessage(session, "The Main Door always exits the world.");
    return;
  }
  if (tile.fg === ADVENTURE_GATEWAY_ID) {
    openAdventureGatewayEditDialog(session, tx, ty);
    return;
  }
  const door = tile.extra?.kind === "door" ? tile.extra : undefined;
  const clean = (value: string, max: number) => String(value || "").replace(/\|/g, "").slice(0, max);
  const isPassword = tile.fg === 762;
  const isEntryBooth = tile.fg === 10358;
  const itemName = ctx.itemsDb.get(tile.fg)?.name || "Door";

  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", `\`wEdit ${itemName}\`\``, tile.fg);
  if (isEntryBooth) {
    dlg.addTextInput("door_name", "Price", String((door as { price?: number } | undefined)?.price ?? 0), 5);
    dlg.addSmallText(
      "Set a entry `2PRICE`` and the player must pay one time per entry! If you set `50`` it will be FREE. Maximum price is `2200`` World Locks!"
    );
  } else {
    dlg.addTextInput("door_name", "Label", clean(door?.label ?? "", 100), 100);
  }
  dlg.addTextInput("door_target", "Destination", clean(door?.destination ?? "", 24), 24);
  dlg.addSmallText("Enter a Destination in this format: `2WORLDNAME:ID``");
  dlg.addSmallText("Leave `2WORLDNAME`` blank (:ID) to go to the door with `2ID`` in the `2Current World``.");
  dlg.addTextInput("door_id", isPassword ? "Password" : "ID", clean(door?.id ?? "", 11), 11);
  if (!isPassword) {
    dlg.addSmallText("Set a unique `2ID`` to target this door as a Destination from another!");
  }
  // AstroVerse only shows the checkbox for owned (lock-protected) worlds.
  if (world.ownerUserId) {
    dlg.addCheckbox("checkbox_locked", "Is open to public", (tile.flags & TILE_FLAG_PUBLIC) !== 0);
  }
  dlg.embedData("tilex", tx).embedData("tiley", ty);
  OnDialogRequest(session, dlg.endDialog("door_edit", "Cancel", "OK"));
}

/** AstroVerse password_reply (Dialog\dialog_return.h:19688) for the Password Door (762). */
export function handlePasswordDoorReturn(
  ctx: ServerContext,
  session: PlayerSession,
  kv: Record<string, string>
): void {
  const pending = session.pendingDoorTile;
  session.pendingDoorTile = null;
  if (!pending || !session.world) return;
  if (kv.buttonClicked === "Cancel") return;
  const world = session.world;
  const { x, y } = pending;
  if (x < 0 || x >= world.width || y < 0 || y >= world.height) return;
  const tile = world.tiles[y * world.width + x];
  if (!tile || tile.fg !== 762 || tile.extra?.kind !== "door") return;
  const stored = String(tile.extra.id || "").trim().toUpperCase();
  const entered = String(kv.password || "").trim().toUpperCase();
  if (!stored) {
    OnTalkBubble(session, session.netId, "No password has been set yet!", 0, true);
    return;
  }
  if (!entered || entered !== stored) {
    console.log(`[door] password wrong ${session.account.name} @${world.name} ${x},${y}`);
    OnTalkBubble(session, session.netId, "`4Wrong password!``", 0, true);
    return;
  }
  console.log(`[door] password ok ${session.account.name} @${world.name} ${x},${y}`);
  const destination = String(tile.extra.destination || "").trim();
  OnTalkBubble(
    session,
    session.netId,
    "`2The door opens!``" + (destination ? "" : " But nothing is behind it."),
    0,
    true
  );
  OnPlayPositioned(session, "audio/door_open.wav");
  if (destination) ctx.travelThroughDoor(session, destination);
}

export function openSignEditDialog(session: PlayerSession, tx: number, ty: number): void {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const tile = session.world.tiles[ty * session.world.width + tx];
  const label = tile.extra?.kind === "sign" ? tile.extra.label : "";

  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wEdit Sign``", tile.fg || 20)
    .addTextInput("tile_label", "Sign Text:", label.replace(/\|/g, ""), 100)
    .endDialog("save_tile_label", "Cancel", "Apply");

  OnDialogRequest(session, dlg);
}

/**
 * Path Marker / Objective Marker / Gruesome Marker / Carnival Landing (AstroVerse
 * BaseServer.h:3868 path_marker items). Their wrench text is a Door ID: the dialog
 * saves it uppercased and the tile keeps showing no readable sign text, so doors can
 * lead to it with WORLD:ID while punching the marker does nothing.
 */
export function openPathMarkerDialog(ctx: ServerContext, session: PlayerSession, tx: number, ty: number): void {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const tile = session.world.tiles[ty * session.world.width + tx];
  const def = ctx.itemsDb.get(tile.fg);
  const current = tile.extra?.kind === "sign" ? String(tile.extra.id || "") : "";

  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`w" + stripGtColors(def?.name || "Marker") + "``", tile.fg || 1684)
    .addTextbox("Doors can lead here with `wWORLD:" + (current || "ID") + "``.")
    .addTextInput("marker_id", "Door ID:", current.replace(/\|/g, ""), 64)
    .endDialog("save_marker_id", "Cancel", "Apply");

  OnDialogRequest(session, dlg);
}

export function openWeatherPickerDialog(
  session: PlayerSession,
  tx: number,
  ty: number,
  ctx?: ServerContext
): void {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const tile = session.world.tiles[ty * session.world.width + tx];
  const fg = tile?.fg || 0;

  if (fg === 3694) {
    const cur = tile.extra?.kind === "weatherBg" ? tile.extra : { r: 255, g: 120, b: 40 };
    const dlg = [
      "set_default_color|`o",
      `add_label_with_icon|big|\`wWeather Machine - Heatwave\`\`|left|3694|`,
      "add_spacer|small|",
      `embed_data|tilex|${tx}`,
      `embed_data|tiley|${ty}`,
      "add_textbox|Adjust the color of your heat wave here, by including 0-255 of Red, Green, and Blue.|left|",
      `add_text_input|red|Red|${cur.r ?? 255}|3|`,
      `add_text_input|green|Green|${cur.g ?? 120}|3|`,
      `add_text_input|blue|Blue|${cur.b ?? 40}|3|`,
      "end_dialog|weatherspcl|Cancel|Okay|",
    ].join("\n");
    OnDialogRequest(session, dlg);
    return;
  }

  if (fg === 5000 || fg === 3832) {
    const itemId =
      fg === 5000
        ? tile.extra?.kind === "weatherBg" && tile.extra.itemId
          ? tile.extra.itemId
          : 14
        : tile.extra?.kind === "weatherStuff" && tile.extra.itemId
        ? tile.extra.itemId
        : 2;
    const itemName = stripGtColors(ctx?.itemsDb.get(itemId)?.name || (fg === 5000 ? "Cave Background" : "Dirt"));
    const lines = [
      "set_default_color|`o",
      `add_label_with_icon|big|\`w${fg === 5000 ? "Weather Machine - Background" : "Weather Machine - Stuff"}\`\`|left|${fg}|`,
      "add_spacer|small|",
      `embed_data|tilex|${tx}`,
      `embed_data|tiley|${ty}`,
    ];
    if (fg === 5000) {
      lines.push("add_textbox|You can scan any Background Block to set it up in your weather machine.|left|");
      lines.push(`add_item_picker|choose|Item: \`2${itemName}\`\`|Select any Background Block|`);
    } else {
      const ws = tile.extra?.kind === "weatherStuff" ? tile.extra : { gravity: 50, spin: false, invert: false };
      lines.push(`add_item_picker|choose|Item: \`2${itemName}\`\`|Select any item to rain down|`);
      lines.push(`add_text_input|gravity|Gravity:|${ws.gravity ?? 50}|5|`);
      lines.push(`add_checkbox|spin|Spin Items|${ws.spin ? "1" : "0"}`);
      lines.push(`add_checkbox|invert|Invert Sky Colors|${ws.invert ? "1" : "0"}`);
    }
    lines.push("end_dialog|weatherspcl|Cancel|Okay|");
    OnDialogRequest(session, lines.join("\n"));
    return;
  }

  const wId = session.world.weatherId;
  const dlg = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wWeather Machine``", fg || 932)
    .addTextbox(`\`9Current World Weather ID: \`2#${wId}\`\``)
    .addTextInput("weather_id", "Weather ID (0-85):", String(wId), 4)
    .endDialog("weather_picker", "Cancel", "Apply");

  OnDialogRequest(session, dlg);
}

export function openXenoniteDialog(
  ctx: ServerContext,
  session: PlayerSession,
  tx: number,
  ty: number
): void {
  const world = session.world;
  if (!world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const x = world.xenonite || {
    enabled: true,
    doubleJump: 0,
    highJump: 0,
    heatResist: 0,
    strongPunch: 0,
    longPunch: 0,
    longBuild: 0,
    speedy: 0,
    powerups: 0,
  };
  const dlg = [
    "set_default_color|`o",
    "add_label_with_icon|big|`wXenonite Crystal``|left|2072|",
    "add_textbox|This crystal can either grant or block super powers for all players in your world! Any power that's unchecked will work as normal - people will have the power if they equip an item with it.|left|",
    "add_spacer|small|",
    `embed_data|tilex|${tx}`,
    `embed_data|tiley|${ty}`,
    `add_checkbox|checkbox_force_dbl|Force Double Jump|${x.doubleJump === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_dbl|Block Double Jump|${x.doubleJump === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_hig|Force High Jump|${x.highJump === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_hig|Block High Jump|${x.highJump === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_asb|Force Heat Resist|${x.heatResist === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_asb|Block Heat Resist|${x.heatResist === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_pun|Force Strong Punch|${x.strongPunch === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_pun|Block Strong Punch|${x.strongPunch === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_lng|Force Long Punch|${x.longPunch === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_lng|Block Long Punch|${x.longPunch === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_spd|Force Speedy|${x.speedy === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_spd|Block Speedy|${x.speedy === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_force_lngb|Force Long Build|${x.longBuild === 1 ? 1 : 0}`,
    `add_checkbox|checkbox_block_lngb|Block Long Build|${x.longBuild === 2 ? 1 : 0}`,
    "add_spacer|small|",
    `add_checkbox|checkbox_block_pwr|Block Use of Powerups|${x.powerups === 1 ? 1 : 0}`,
    "end_dialog|xenonite_edit|Cancel|Update|",
  ].join("\n");
  void ctx;
  OnDialogRequest(session, dlg);
}

export function openLockSettingsDialog(
  ctx: ServerContext,
  session: PlayerSession,
  tx: number,
  ty: number
): void {
  if (!session.world) return;
  session.pendingEditTile = { x: tx, y: ty };
  const tile = session.world.tiles[ty * session.world.width + tx];
  if (tile.extra?.kind !== "lock") return;

  const lock = tile.extra;
  const name = stripGtColors(ctx.itemsDb.get(tile.fg)?.name || "Lock");
  const isOwnerOrDev = lock.ownerUserId === session.account.userId || hasPermission(session.account, "debug");
  const isAdmin = lock.adminIds.includes(session.account.userId);
  if (!isOwnerOrDev && !isAdmin) {
    session.pendingEditTile = null;
    return;
  }

  // Non-owner admin gets "Remove My Access" only (GTPS3 World.h:15957)
  if (!isOwnerOrDev && isAdmin) {
    const dlg = new DialogBuilder()
      .setDefaultColor("`o")
      .addLabelWithIcon("big", "`w" + name + "``", tile.fg || 242)
      .raw(`embed_data|tilex|${tx}\nembed_data|tiley|${ty}\nadd_spacer|small|\n`)
      .addTextbox("You currently have access to this lock.")
      .raw("add_button|removeaccess|`wRemove My Access``|noflags|0|0|\n")
      .endDialog("lock_edit", "Cancel", "");
    OnDialogRequest(session, dlg);
    return;
  }

  const isAreaLock = tile.fg === 202 || tile.fg === 204 || tile.fg === 206 || tile.fg === 4994;
  const dlgBuilder = new DialogBuilder()
    .setDefaultColor("`o")
    .addLabelWithIcon("big", "`wEdit " + name + "``", tile.fg || 242)
    .raw("add_popup_name|LockEdit|\nadd_label|small|`wAccess list:``|left\n")
    .raw(`embed_data|tilex|${tx}\nembed_data|tiley|${ty}\nadd_spacer|small|\n`);
  if (!lock.adminIds.length) {
    dlgBuilder.raw("add_label|small|Currently, you're the only one with access.``|left\n");
  }
  for (const id of lock.adminIds) {
    const account = ctx.findAccountByUserId(id);
    dlgBuilder.raw(`add_checkbox|acc_${id}|${(account?.name || String(id)).replace(/[|\r\n]/g, " ")}|1|\n`);
  }
  dlgBuilder.raw("add_spacer|small|\nadd_player_picker|playerNetID|`wAdd``|\n");
  const pubLabel = tile.fg === 4994 ? "Allow anyone to Build or Break" : "Allow anyone to Build and Break";
  dlgBuilder.raw(`add_checkbox|checkbox_public|${pubLabel}|${(lock.settings & 128) ? 1 : 0}|\n`);

  if (isAreaLock) {
    dlgBuilder
      .raw(`add_checkbox|checkbox_ignore|Ignore empty air|${lock.emptyAir ? 1 : 0}|\n`)
      .raw("add_button|recalcLock|`wRe-apply lock``|noflags|0|0|\n");
    if (tile.fg === 4994) {
      dlgBuilder
        .raw("add_spacer|small|\nadd_smalltext|This lock allows Building or Breaking.|left|\nadd_smalltext|(ONLY if 'Allow anyone to Build or Break' is checked above)!|left|\nadd_spacer|small|\nadd_smalltext|Leaving this box unchecked only allows Breaking.|left|\n")
        .raw(`add_checkbox|checkbox_buildonly|Only Allow Building!|${lock.buildOnly ? 1 : 0}|\n`)
        .raw("add_smalltext|People with lock access can both build and break unless you check below. The lock owner can always build and break.|left|\n")
        .raw(`add_checkbox|checkbox_admins|Admins Are Limited|${lock.limitAdmins ? 1 : 0}|\n`);
    }
  } else {
    const world = session.world;
    dlgBuilder
      .raw(`add_checkbox|checkbox_vending|Allow admins to edit vending|${world.allowAdminVending ? 1 : 0}|\n`)
      .raw(`add_checkbox|checkbox_disable_music|Disable Custom Music Blocks|${world.disableMusicBlocks ? 1 : 0}|\n`)
      .raw(`add_text_input|tempo|Music BPM|${world.musicBpm ?? 100}|3|\n`)
      .raw(`add_checkbox|checkbox_disable_music_render|Make Custom Music Blocks invisible|${world.makeMusicInvisible ? 1 : 0}|\n`);
    if (session.account.homeWorld) {
      dlgBuilder.raw(`add_smalltext|Your current home world is: ${session.account.homeWorld}|left|\n`);
    }
    dlgBuilder.raw(`add_checkbox|checkbox_set_as_home_world|Set as Home World|${session.account.homeWorld === world.name ? 1 : 0}|\n`);
    if (tile.fg === 4802) {
      dlgBuilder
        .raw("add_label|small|Ye Royal Options|left\n")
        .raw(`add_checkbox|checkbox_silence|Silence, Peasants!|${world.royalSilence ? 1 : 0}|\n`)
        .raw(`add_checkbox|checkbox_rainbows|Royal Rainbows!|${world.royalRainbows ? 1 : 0}|\n`);
    }
    dlgBuilder
      .raw(`add_text_input|minimum_entry_level|World Level: |${world.entryLevel ?? 1}|3|\n`)
      .raw("add_smalltext|Set minimum world entry level.|\n")
      .raw("add_button|sessionlength_dialog|`wSet World Timer``|noflags|0|0|\n")
      .raw(`add_button|changecat|\`wCategory: ${world.worldCategory || "None"}\`\`|noflags|0|0|\n`);
  }
  // Shatter & Lock Upgrade UI intentionally omitted per design.
  const dlg = dlgBuilder.endDialog("lock_edit", "Cancel", "OK");
  OnDialogRequest(session, dlg);
}

export function offerLockAccess(
  ctx: ServerContext,
  giver: PlayerSession,
  target: PlayerSession,
  tile: WorldInstance["tiles"][number],
  lock: { ownerUserId: number; adminIds: number[] },
  x: number,
  y: number
): void {
  // AstroVerse WorldInfo.h lock `playerNetID` handling: never grant straight away.
  const lockName = stripGtColors(ctx.itemsDb.get(tile.fg)?.name || "Lock");
  if (target === giver) {
    OnTalkBubble(giver, giver.netId, "I already have access!", 0, true);
    return;
  }
  if (lock.adminIds.length >= 26) {
    OnTalkBubble(giver, giver.netId, "Lock has reached access limit!", 0, true);
    return;
  }
  if (lock.adminIds.includes(target.account.userId) || lock.ownerUserId === target.account.userId) {
    OnTalkBubble(giver, giver.netId, `${target.account.name} already has access to the lock.`, 0, true);
    return;
  }
  target.accessOffers ??= [];
  if (target.accessOffers.some((o) => o.giverNetId === giver.netId && o.x === x && o.y === y)) return;
  target.accessOffers.push({ giverNetId: giver.netId, x, y });
  console.log(`[access] offer ${giver.account.name}->${target.account.name} lock=${tile.fg}@${x},${y} admins=${lock.adminIds.length}`);
  OnTalkBubble(giver, giver.netId, `Offered ${target.account.name} access to lock.`, 0, true);
  OnPlayPositioned(target, "audio/secret.wav");
  OnConsoleMessage(
    target,
    `${giver.account.name} wants to add you to a ${lockName}. Wrench yourself to accept.`
  );
}

export function openAcceptAccessDialog(
  ctx: ServerContext,
  session: PlayerSession,
  offer: { giverNetId: number; x: number; y: number }
): boolean {
  const world = session.world;
  if (!world) return true;
  const tile = world.tiles[offer.y * world.width + offer.x];
  if (!tile || tile.extra?.kind !== "lock") return true;
  const lockName = stripGtColors(ctx.itemsDb.get(tile.fg)?.name || "Lock");
  OnDialogRequest(
    session,
    [
      "set_default_color|`o",
      "add_label_with_icon|small|Accept Access To World|left|242|",
      "add_smalltext|When you have access to a world, you are responsible for anything the world's owners or other admins do.|left|",
      "add_smalltext|Don't accept access to a world unless it is from people you trust.|left|",
      "add_smalltext|You can remove your access later by either wrenching the lock, or typing `2/unaccess`` to remove yourself from all locks in the world.|left|",
      "add_spacer|small|",
      `add_textbox|Are you sure you want to be added to this ${lockName}?|left|`,
      "end_dialog|acceptaccess|No|Yes|",
    ].join("\n")
  );
  return true;
}

/** True when this session has a pending access offer it can accept right now. */
export function pendingAccessOffer(
  ctx: ServerContext,
  session: PlayerSession
): { giverNetId: number; x: number; y: number } | undefined {
  const world = session.world;
  if (!world || !session.accessOffers?.length) return undefined;
  // Keep offers until they are accepted: only drop ones whose lock vanished.
  session.accessOffers = session.accessOffers.filter((offer) => {
    const tile = world.tiles[offer.y * world.width + offer.x];
    return !!tile && tile.extra?.kind === "lock";
  });
  return session.accessOffers[0];
}

export function showAcceptAccessDialog(ctx: ServerContext, session: PlayerSession): boolean {
  const offer = pendingAccessOffer(ctx, session);
  console.log(`[access] acceptclick ${session.account.name} offers=${JSON.stringify(session.accessOffers)} picked=${JSON.stringify(offer)}`);
  if (!offer) { OnTalkBubble(session, session.netId, "The lock owner has left!", 0, true); return true; }
  return openAcceptAccessDialog(ctx, session, offer);
}

/** Grants the newest pending lock-access offer. Returns false when it cannot. */
export function grantPendingAccess(ctx: ServerContext, session: PlayerSession): boolean {
  const world = session.world;
  if (!world) return false;
  const offers = session.accessOffers || [];
  if (!offers.length) {
    OnTalkBubble(session, session.netId, "The lock owner has left!", 0, true);
    return false;
  }
  const offer = offers[offers.length - 1];
  session.accessOffers = offers.filter((o) => o !== offer);
  const tile = world.tiles[offer.y * world.width + offer.x];
  if (!tile || tile.extra?.kind !== "lock") return false;
  const lock = tile.extra;
  const giver = [...world.peers].find((p) => p.netId === offer.giverNetId);
  const giverStillControls =
    !!giver && (lock.ownerUserId === giver.account.userId || lock.adminIds.includes(giver.account.userId));
  if (!giver || !giverStillControls) {
    OnTalkBubble(session, session.netId, "The lock owner has left!", 0, true);
    return false;
  }
  if (lock.adminIds.length >= 26) {
    OnTalkBubble(session, session.netId, "Lock has reached access limit!", 0, true);
    return false;
  }
  if (lock.adminIds.includes(session.account.userId)) {
    OnTalkBubble(session, session.netId, "I already have access!", 0, true);
    return false;
  }
  lock.adminIds.push(session.account.userId);
  console.log(
    `[access] granted ${session.account.name} uid=${session.account.userId} tile=${tile.fg}@${offer.x},${offer.y} admins=${JSON.stringify(lock.adminIds)}`
  );
  const lockName = stripGtColors(ctx.itemsDb.get(tile.fg)?.name || "Lock");
  for (const p of world.peers) {
    OnConsoleMessage(p, `${session.account.name} was given access to a ${lockName}.`);
  }
  OnPlayPositioned(session, "audio/secret.wav");
  ctx.dirty = true;
  ctx.savePersistentState();
  refreshWorldNames(world);
  const upd = makeTileUpdatePacket(offer.x, offer.y, tile, Date.now());
  for (const p of world.peers) p.peer.sendPacket(0, upd, true);
  notifyRenderWorldDirty(world.name);
  return true;
}

/** AstroVerse acceptaccess dialog: Yes grants, anything else cancels. */
export function handleAcceptAccessDialog(
  ctx: ServerContext,
  session: PlayerSession,
  kv: Record<string, string>
): boolean {
  const btn = (kv.buttonClicked || "").trim();
  console.log(`[access] acceptanswer ${session.account.name} btn=${btn} offers=${(session.accessOffers || []).length}`);
  if (btn === "accept_yes" || btn === "Yes") {
    grantPendingAccess(ctx, session);
    return true;
  }
  if (btn === "accept_no" || btn === "No" || btn === "Cancel") {
    session.accessOffers = [];
    return true;
  }
  // Anything else (closing with the X) keeps the offer so it can be accepted later.
  return true;
}

export function handleTileEditDialogReturn(
  ctx: ServerContext,
  session: PlayerSession,
  dlgName: string,
  kv: Record<string, string>
): boolean {
  if (!session.pendingEditTile || !session.world) return false;

  if (
    dlgName !== "save_tile_label" &&
    dlgName !== "save_marker_id" &&
    dlgName !== "door_edit" &&
    dlgName !== "adventure_edit" &&
    dlgName !== "password_reply" &&
    dlgName !== "weather_picker" &&
    dlgName !== "weatherspcl" &&
    dlgName !== "xenonite_edit" &&
    dlgName !== "lock_settings" &&
    dlgName !== "lock_edit" &&
    dlgName !== "sessionlength_dialog" &&
    dlgName !== "changecat"
  ) {
    return false;
  }

  const fallback = session.pendingEditTile;
  const x = kv.tilex !== undefined ? parseInt(kv.tilex, 10) : fallback.x;
  const y = kv.tiley !== undefined ? parseInt(kv.tiley, 10) : fallback.y;
  session.pendingEditTile = null;
  if (kv.buttonClicked === "Cancel") return true;

  const world = session.world;
  if (x < 0 || x >= world.width || y < 0 || y >= world.height) return true;
  const tile = world.tiles[y * world.width + x];
  if (!tile) return true;

  if (dlgName === "save_tile_label") {
    if (tile.extra?.kind === "sign" && canModifyWorldTile(session, world, tile, x, y, "wrench")) {
      tile.extra.label = (kv.tile_label || "").replace(/\|/g, "").slice(0, 120);
      ctx.dirty = true;
      const upd = makeTileUpdatePacket(x, y, tile, Date.now());
      for (const p of world.peers) p.peer.sendPacket(0, upd, true);
    }
    return true;
  }

  if (dlgName === "save_marker_id") {
    if (tile.extra?.kind === "sign" && ctx.itemsDb.get(tile.fg)?.isPathMarker && canModifyWorldTile(session, world, tile, x, y, "wrench")) {
      const next = (kv.marker_id || "").replace(/\|/g, "").trim().toUpperCase().slice(0, 64);
      tile.extra.id = next;
      ctx.dirty = true;
      OnTalkBubble(session, session.netId, next ? `Marker ID set to ${next}.` : "Marker ID cleared.", 0, true);
    }
    return true;
  }

  if (dlgName === "door_edit" || dlgName === "adventure_edit") {
    if (tile.extra?.kind !== "door" || !canModifyWorldTile(session, world, tile, x, y, "wrench")) return true;
    if (tile.fg === 6) {
      OnConsoleMessage(session, "The Main Door always exits the world.");
      return true;
    }
    if (tile.fg === ADVENTURE_GATEWAY_ID) {
      // AstroVerse dialog_return.h:15913: clear wipes every story/button/target.
      const clean = (value: string | undefined, max: number) =>
        String(value || "").replace(/\|/g, "").trim().slice(0, max);
      if (kv.buttonClicked === "clear") {
        tile.extra.stories = ["", "", "", "", ""];
        tile.extra.buttons = ["", "", "", "", ""];
        tile.extra.buttonDests = ["", "", "", "", ""];
      } else if (kv.buttonClicked === "advdocs") {
        // AstroVerse shows the button but ships no handler for it.
        return true;
      } else {
        tile.extra.stories = [0, 1, 2, 3, 4].map((i) => clean(kv["story" + i], 128));
        tile.extra.buttons = [0, 1, 2, 3, 4].map((i) => clean(kv["button" + i], 128));
        tile.extra.buttonDests = [0, 1, 2, 3, 4].map((i) => clean(kv["doorid" + i], 64).toUpperCase());
      }
      ctx.dirty = true;
      const upd = makeTileUpdatePacket(x, y, tile, Date.now());
      for (const p of world.peers) p.peer.sendPacket(0, upd, true);
      notifyRenderWorldDirty(world.name);
      OnTalkBubble(session, session.netId, "`2Adventure Update!", 0, true);
      return true;
    }
    const clean = (value: string, max: number) =>
      String(value || "").replace(/\|/g, "").trim().slice(0, max);
    // AstroVerse Handle/DialogReturn.h:1311-1323: label <= 100, destination/id <= 24/11,
    // destination and ID are stored uppercased, and only owners get the public checkbox.
    if (kv.door_name !== undefined && tile.fg !== 10358) {
      tile.extra.label = String(kv.door_name || "").replace(/\|/g, "").slice(0, 100);
    }
    if (kv.door_target !== undefined) {
      tile.extra.destination = clean(kv.door_target, 24).toUpperCase();
    }
    if (kv.door_id !== undefined) {
      tile.extra.id = clean(kv.door_id, 11).toUpperCase();
    }
    // The dialog only offers the checkbox in owned worlds; without an answer a new door
    // keeps the private (locked) default instead of leaking its destination to visitors.
    if (kv.checkbox_locked !== undefined) {
      if (kv.checkbox_locked === "1") tile.flags |= TILE_FLAG_PUBLIC;
      else tile.flags &= ~TILE_FLAG_PUBLIC;
    }
    ctx.dirty = true;
    const upd = makeTileUpdatePacket(x, y, tile, Date.now());
    for (const p of world.peers) p.peer.sendPacket(0, upd, true);
    notifyRenderWorldDirty(world.name);
    return true;
  }

  if (dlgName === "weatherspcl") {
    if (!canModifyWorldTile(session, world, tile, x, y, "wrench")) return true;
    if (tile.fg === 3694) {
      const r = Math.max(0, Math.min(255, parseInt((kv.red || "0").trim(), 10) || 0));
      const g = Math.max(0, Math.min(255, parseInt((kv.green || "0").trim(), 10) || 0));
      const b = Math.max(0, Math.min(255, parseInt((kv.blue || "0").trim(), 10) || 0));
      if (r < 40 && g < 40 && b < 40) {
        OnTalkBubble(session, session.netId, "You can't make a heatwave that dark (one of the colors must be 40+)!", 0, true);
        return true;
      }
      tile.extra = { kind: "weatherBg", itemId: 14, r, g, b };
    } else if (tile.fg === 5000) {
      const picked = parseInt((kv.choose || "14").trim(), 10);
      if (Number.isFinite(picked) && ctx.itemsDb.get(picked)) {
        tile.extra = { kind: "weatherBg", itemId: picked };
      }
    } else if (tile.fg === 3832) {
      const prev = tile.extra?.kind === "weatherStuff" ? tile.extra : { itemId: 2, gravity: 50, spin: false, invert: false };
      const picked = kv.choose !== undefined ? parseInt(kv.choose.trim(), 10) : prev.itemId;
      const nextItem = Number.isFinite(picked) && ctx.itemsDb.get(picked) ? picked : prev.itemId || 2;
      const rawGrav = kv.gravity !== undefined ? parseInt(kv.gravity.trim(), 10) : (prev.gravity ?? 50);
      const gravity = Number.isFinite(rawGrav) ? Math.max(-500, Math.min(500, rawGrav)) : (prev.gravity ?? 50);
      const spin = kv.spin !== undefined ? kv.spin === "1" : Boolean(prev.spin);
      const invert = kv.invert !== undefined ? kv.invert === "1" : Boolean(prev.invert);
      tile.extra = { kind: "weatherStuff", itemId: nextItem, gravity, spin, invert };
    } else {
      return true;
    }
    ctx.dirty = true;
    const upd = makeTileUpdatePacket(x, y, tile, Date.now());
    for (const p of world.peers) p.peer.sendPacket(0, upd, true);
    notifyRenderWorldDirty(world.name);
    broadcastPositionedSfx(world, session.netId, "audio/switch.wav");
    return true;
  }

  if (dlgName === "weather_picker") {
    if (canModifyWorldTile(session, world, tile, x, y, "wrench")) {
      const wId = Math.max(0, Math.min(85, parseInt((kv.weather_id || "0").trim(), 10) || 0));
      world.weatherId = wId;
      ctx.dirty = true;
      broadcastSetCurrentWeather(world, wId);
      broadcastPositionedSfx(world, session.netId, "audio/switch.wav");
      OnConsoleMessage(session, `\`2Weather set to #${wId}!\`\``);
    }
    return true;
  }

  if (dlgName === "xenonite_edit") {
    if (tile.fg !== 2072 || !canModifyWorldTile(session, world, tile, x, y, "wrench")) return true;
    const readPower = (forceKey: string, blockKey: string): number | null => {
      const f = kv[forceKey] === "1";
      const b = kv[blockKey] === "1";
      if (f && b) return null;
      return f ? 1 : b ? 2 : 0;
    };
    const doubleJump = readPower("checkbox_force_dbl", "checkbox_block_dbl");
    const highJump = readPower("checkbox_force_hig", "checkbox_block_hig");
    const heatResist = readPower("checkbox_force_asb", "checkbox_block_asb");
    const strongPunch = readPower("checkbox_force_pun", "checkbox_block_pun");
    const longPunch = readPower("checkbox_force_lng", "checkbox_block_lng");
    const speedy = readPower("checkbox_force_spd", "checkbox_block_spd");
    const longBuild = readPower("checkbox_force_lngb", "checkbox_block_lngb");
    const powerups = kv.checkbox_block_pwr === "1" ? 1 : 0;
    if (
      doubleJump === null ||
      highJump === null ||
      heatResist === null ||
      strongPunch === null ||
      longPunch === null ||
      speedy === null ||
      longBuild === null
    ) {
      OnTalkBubble(session, session.netId, "You can't force and block the same power!", 0, true);
      return true;
    }
    const nextXeno: XenoniteState = {
      enabled: true,
      doubleJump,
      highJump,
      heatResist,
      strongPunch,
      longPunch,
      longBuild,
      speedy,
      powerups,
    };
    world.xenonite = nextXeno;
    ctx.dirty = true;
    for (const p of world.peers) {
      ctx.sendCharacterState(p);
      OnTalkBubble(p, p.netId, "Xenonite has changed everyone's powers!", 0, true);
      OnConsoleMessage(p, "`5Xenonite has changed everyone's powers!``");
    }
    broadcastPositionedSfx(world, session.netId, "audio/use_lock.wav");
    return true;
  }

  if (dlgName === "lock_settings" || dlgName === "lock_edit" || dlgName === "sessionlength_dialog" || dlgName === "changecat") {
    if (tile.extra?.kind !== "lock") return true;
    const lock = tile.extra;
    const btn = kv.buttonClicked || "";
    const isOwnerOrDev = lock.ownerUserId === session.account.userId || hasPermission(session.account, "debug");

    // Self-removal from admin list ("Remove My Access")
    if (btn === "removeaccess") {
      if (lock.adminIds.includes(session.account.userId)) {
        lock.adminIds = lock.adminIds.filter((id) => id !== session.account.userId);
        ctx.dirty = true;
        ctx.savePersistentState();
        OnPlayPositioned(session, "audio/dialog_cancel.wav");
        OnTalkBubble(session, session.netId, "I've removed my access!", 0, true);
        const lockName = stripGtColors(ctx.itemsDb.get(tile.fg)?.name || "Lock");
        broadcastConsoleMessage(world, `${session.account.name} removed their access from a ${lockName}`);
        broadcastNameChanged(session);
        const upd = makeTileUpdatePacket(x, y, tile, Date.now());
        for (const p of world.peers) p.peer.sendPacket(0, upd, true);
        notifyRenderWorldDirty(world.name);
      }
      return true;
    }

    if (!isOwnerOrDev) return true;

    if (dlgName === "sessionlength_dialog") {
      if (tile.extra?.kind !== "lock" || (tile.extra.ownerUserId !== session.account.userId && !hasPermission(session.account, "debug"))) return true;
      const mins = Math.max(0, Math.min(180, Number.parseInt(kv.session_minutes || "0", 10) || 0));
      world.worldTimerEndMs = mins > 0 ? Date.now() + mins * 60_000 : 0;
      ctx.dirty = true;
      broadcastConsoleMessage(world, mins > 0 ? `\`2World Timer set to \`w${mins}\`\` minutes!\`\`` : "`2World Timer cleared.``");
      return true;
    }

    if (dlgName === "changecat") {
      if (tile.extra?.kind !== "lock" || (tile.extra.ownerUserId !== session.account.userId && !hasPermission(session.account, "debug"))) return true;
      const cats = ["None", "Trade", "Social", "Parkour", "Farm", "Shop", "Game", "Art", "Story", "Music", "Storage"];
      const picked = cats.find((c) => btn === `cat_${c}` || kv.category === c);
      if (picked) {
        world.worldCategory = picked;
        ctx.dirty = true;
        OnTalkBubble(session, session.netId, `World category set to \`2${picked}\`\`!`, 0, true);
      }
      return true;
    }

    if (dlgName === "lock_edit") {
      lock.adminIds = lock.adminIds.filter((id) => kv[`acc_${id}`] !== "0");
      if (kv.checkbox_public !== undefined) {
        const isPub = kv.checkbox_public === "1";
        lock.settings = isPub ? lock.settings | 128 : lock.settings & ~128;
        if (isPub) tile.flags |= TILE_FLAG_PUBLIC;
        else tile.flags &= ~TILE_FLAG_PUBLIC;
        if (tile.fg === 202 || tile.fg === 204 || tile.fg === 206 || tile.fg === 4994) {
          const originIdx = y * world.width + x;
          const pubNow = Date.now();
          for (let idx = 0; idx < world.tiles.length; idx++) {
            const ct = world.tiles[idx];
            if (ct.parentIndex === originIdx) {
              if (isPub) ct.flags |= TILE_FLAG_PUBLIC;
              else ct.flags &= ~TILE_FLAG_PUBLIC;
              const cx = idx % world.width;
              const cy = Math.floor(idx / world.width);
              const cPkt = makeTileUpdatePacket(cx, cy, ct, pubNow);
              for (const p of world.peers) p.peer.sendPacket(0, cPkt, true);
            }
          }
        }
      }
      if (kv.checkbox_ignore !== undefined) {
        lock.emptyAir = kv.checkbox_ignore === "1";
      }
      if (tile.fg === 4994) {
        if (kv.checkbox_buildonly !== undefined) {
          lock.buildOnly = kv.checkbox_buildonly === "1";
          lock.settings = lock.buildOnly ? lock.settings | 0x40 : lock.settings & ~0x40;
        }
        if (kv.checkbox_admins !== undefined) lock.limitAdmins = kv.checkbox_admins === "1";
      } else if (tile.fg !== 202 && tile.fg !== 204 && tile.fg !== 206) {
        if (kv.checkbox_vending !== undefined) {
          const nextVp = kv.checkbox_vending === "1";
          if (!!world.allowAdminVending !== nextVp) {
            world.allowAdminVending = nextVp;
            broadcastConsoleMessage(world, `${session.account.name} has set the \`$Vending\`\` to ${nextVp ? "`$PUBLIC" : "`4PRIVATE``"}`);
          }
        }
        if (kv.checkbox_disable_music !== undefined) world.disableMusicBlocks = kv.checkbox_disable_music === "1";
        if (kv.checkbox_disable_music_render !== undefined) world.makeMusicInvisible = kv.checkbox_disable_music_render === "1";
        if (kv.tempo !== undefined) {
          const bpm = Number.parseInt(kv.tempo, 10);
          if (Number.isFinite(bpm) && bpm !== (world.musicBpm ?? 100)) {
            if (bpm < 20 || bpm > 200) {
              OnTalkBubble(session, session.netId, "Tempo must be from 20-200 BPM.", 0, false);
            } else {
              world.musicBpm = bpm;
            }
          }
        }
        if (kv.checkbox_set_as_home_world !== undefined) {
          const wantHome = kv.checkbox_set_as_home_world === "1";
          if (wantHome && session.account.homeWorld !== world.name) {
            session.account.homeWorld = world.name;
            OnTalkBubble(session, session.netId, `${world.name} has been set as your home world!`, 0, false);
          } else if (!wantHome && session.account.homeWorld === world.name) {
            session.account.homeWorld = "";
            OnTalkBubble(session, session.netId, `${world.name} has been removed as your home world!`, 0, false);
          }
        }
        if (kv.minimum_entry_level !== undefined) {
          const lvl = Number.parseInt(kv.minimum_entry_level, 10);
          if (Number.isFinite(lvl) && lvl !== (world.entryLevel ?? 1)) {
            if (lvl < 1) OnTalkBubble(session, session.netId, "Minimum entry level can't be lower than 1.", 0, false);
            else if (lvl > 124) OnTalkBubble(session, session.netId, "Minimum entry level can't be higher than 124.", 0, false);
            else {
              world.entryLevel = lvl;
              OnTalkBubble(session, session.netId, `Minimum entry level for this world is set to \`2Level ${lvl}\`\`.`, 0, false);
            }
          }
        }
        if (tile.fg === 4802) {
          if (kv.checkbox_silence !== undefined) world.royalSilence = kv.checkbox_silence === "1";
          if (kv.checkbox_rainbows !== undefined) world.royalRainbows = kv.checkbox_rainbows === "1";
        }
        if (btn === "sessionlength_dialog") {
          session.pendingEditTile = { x, y };
          const curLeft = world.worldTimerEndMs && world.worldTimerEndMs > Date.now() ? Math.ceil((world.worldTimerEndMs - Date.now()) / 60_000) : 0;
          OnDialogRequest(
            session,
            `set_default_color|\`o\nadd_label_with_icon|big|\`wSet World Timer\`\`|left|${tile.fg}|\nembed_data|tilex|${x}\nembed_data|tiley|${y}\nadd_textbox|Set world timer in minutes (0 to disable, max 180).|left|\nadd_text_input|session_minutes|Minutes:|${curLeft}|3|\nend_dialog|sessionlength_dialog|Cancel|OK|`
          );
          return true;
        }
        if (btn === "changecat") {
          session.pendingEditTile = { x, y };
          const cats = ["None", "Trade", "Social", "Parkour", "Farm", "Shop", "Game", "Art", "Story", "Music", "Storage"];
          const buttons = cats.map((c) => `add_button|cat_${c}|${c === (world.worldCategory || "None") ? "`2" + c + "``" : c}|noflags|0|0|`).join("\n");
          OnDialogRequest(
            session,
            `set_default_color|\`o\nadd_label_with_icon|big|\`wWorld Category\`\`|left|${tile.fg}|\nembed_data|tilex|${x}\nembed_data|tiley|${y}\n${buttons}\nend_dialog|changecat|Cancel||`
          );
          return true;
        }
      }
      const netId = Number(kv.playerNetID);
      const target = [...world.peers].find((p) => p.netId === netId);
      if (target) offerLockAccess(ctx, session, target, tile, lock, x, y);
      if (btn === "recalcLock" && (tile.fg === 202 || tile.fg === 204 || tile.fg === 206 || tile.fg === 4994)) {
        const lockedIndices = applyAreaLock(world, x, y);
        const lockPkt = makeSendLockPacket(lock.ownerUserId, tile.fg, x, y, lockedIndices);
        for (const p of world.peers) p.peer.sendPacket(0, lockPkt, true);
        const updNow = Date.now();
        for (const idx of lockedIndices) {
          const lx = idx % world.width;
          const ly = Math.floor(idx / world.width);
          const lPkt = makeTileUpdatePacket(lx, ly, world.tiles[idx], updNow);
          for (const p of world.peers) p.peer.sendPacket(0, lPkt, true);
        }
        broadcastPositionedSfx(world, session.netId, "audio/use_lock.wav");
      }
      ctx.dirty = true;
      ctx.savePersistentState();
      // Access list changed: refresh every name in the world instantly (globally).
      refreshWorldNames(world);
      const upd = makeTileUpdatePacket(x, y, tile, Date.now());
      for (const p of world.peers) p.peer.sendPacket(0, upd, true);
      notifyRenderWorldDirty(world.name);
      return true;
    }

    const adminName = (kv.lock_admin || "").trim();
    if (adminName) {
      const target = ctx.accounts.get(adminName.toLowerCase());
      if (target) {
        if (!tile.extra.adminIds.includes(target.userId)) {
          tile.extra.adminIds.push(target.userId);
        }
        ctx.dirty = true;
        OnConsoleMessage(session, `\`2Added \`w${target.name}\`2 to lock access!\`\``);
        refreshWorldNames(world);
      } else {
        OnConsoleMessage(session, "`4Account not found!``");
      }
    }
    const upd = makeTileUpdatePacket(x, y, tile, Date.now());
    for (const p of world.peers) p.peer.sendPacket(0, upd, true);
    notifyRenderWorldDirty(world.name);
    return true;
  }

  return false;
}
