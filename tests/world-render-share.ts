import assert from "node:assert/strict";
import { reloadRanks } from "../server/ranks";
import {
  WORLD_RENDER_MESSAGE,
  markRenderStarted,
  openWorldRenderShareDialog,
  renderCooldownLeftMs,
  renderCooldownMessage,
} from "../server/world/render_world";

// Ranks live in data_store/ranks.json; the server loads them at boot.
reloadRanks(process.cwd());

const sent: string[] = [];
const session = { account: {}, peer: { sendPacket: (_t: number, pkt: Buffer) => sent.push(pkt.toString("utf8")) } } as any;

// 1. Render progress is a console message, exactly like Growtopia.
assert.equal(
  WORLD_RENDER_MESSAGE,
  "`oRendering world into a picture. It might take a few minutes, keep playing and we'll let you know when it's ready.``"
);

// 2. "World Render Share" only tells the player the picture is on Discord.
openWorldRenderShareDialog(session, "APIPI");
assert.equal(sent.length, 1, "share dialog must be sent");
const dlg = sent[0];
assert.ok(dlg.includes("add_label_with_icon|big|`wWorld Render Share``|left|656|"), "title + icon");
assert.ok(dlg.includes("add_textbox|Your world has been rendered!|left|"), "rendered text");
assert.ok(dlg.includes("#world-render"), "textbox points at the Discord channel");
assert.ok(!dlg.includes("add_url_button"), "no url buttons any more");
assert.equal(dlg.includes("render_view") || dlg.includes("render_tweet") || dlg.includes("render_facebook"), false, "no View/Tweet/Facebook buttons");
assert.ok(dlg.includes("add_button|world_render_back|`wBack``|noflags|0|0|"), "Back button");
assert.ok(dlg.includes("end_dialog|world_render_share|||"), "end dialog");

// 3. Owner rank skips the render cooldown, players keep it.
const player = { account: { rank: "player" }, peer: { sendPacket: () => {} } } as any;
const owner = { account: { rank: "owner" }, peer: { sendPacket: () => {} } } as any;
markRenderStarted(player, 1_000);
assert.equal(renderCooldownLeftMs(player, 6_000), 55_000, "player waits the full minute");
markRenderStarted(owner, 1_000);
assert.equal(renderCooldownLeftMs(owner, 1_100), 0, "owner rank has no cooldown");
assert.equal(renderCooldownMessage(55_000), "`oYou must wait 55 seconds before you can render this world again.``", "Growtopia style cooldown text");

console.log("PASS: console render message + Discord-only World Render Share dialog + owner cooldown bypass");
console.log(dlg.split("|").join("| ").split("\n").map((l) => "  " + l).join("\n"));
