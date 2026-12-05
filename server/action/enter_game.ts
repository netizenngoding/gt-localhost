import { SERVER_NAME } from "../config/branding";
import { isPlayableWorldName } from "../database/world-policy";
import { currentDailyEvent } from "../events/daily_event";
import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import {
  OnConsoleMessage,
  OnPlayPositioned,
  OnSetBux,
  OnEmoticonDataChanged,
  RequestGazette,
  SetHasGrowID,
} from "../onVariant";

export function sendLoginEventMessages(session: PlayerSession): void {
  OnConsoleMessage(session, "`2Goals event``: Start working on your goals, you can be farmer, geiger hunter, take providers to receive prizes for leveling up. You will be able to claim your rewards at the end of the week!");
  OnConsoleMessage(session, "`3Limited time event``: 3x Gems from breaking blocks, Trees time reduced by 50%, Providers time reduced by 50%!");

  OnConsoleMessage(session, currentDailyEvent().consoleMessage);
}

export function handleEnterGame(ctx: ServerContext, session: PlayerSession): void {
  if (session.enteredGame) return;
  session.enteredGame = true;
  const acct = session.account;
  ctx.sendInventory(session, false);
  OnSetBux(session);
  OnEmoticonDataChanged(session);
  if (acct.isGuest) {
    SetHasGrowID(session, false, "", "");
  }
  // Door sound is sent by enterWorldAtPixel after OnSpawn so the local
  // NetAvatar exists and the client can resolve the 3D position.

  // Exact GTPS3 Source.cpp:4202-4217 welcome console messages
  const friendsCount = (acct.friendIds || []).length;
  const friendsOnline = (acct.friendIds || []).filter(id => [...ctx.sessions].some(s => s.account.userId === id)).length;
  const friendMsg = friendsCount === 0 ? "" : (friendsOnline > 0 ? ` \`w${friendsOnline}\`\` friend is online.` : " No friends are online.");

  OnConsoleMessage(session, `Welcome back, \`w${acct.name}\`\`\`\`.${friendMsg}`);
  sendLoginEventMessages(session);
  // Growtopia native flow: automatically rejoin the most recent world if one exists, otherwise START
  const recent = (acct.recentWorlds || []).filter((w) => isPlayableWorldName(w));
  // Only rejoin a world that still exists. getOrCreateWorld() would happily build a brand new
  // empty world for a deleted name, which is how deleted test worlds kept reappearing on login.
  const autoWorld = recent.find((w) => ctx.worlds.has(w)) ?? "START";
  ctx.joinWorld(session, autoWorld);
  // Do not hand the client a dialog and a positioned sound in the same frame as
  // the (large) world-map packet: a slow machine spends that frame parsing the
  // map and can drop or mis-handle the follow-up UI, which looks like an instant
  // disconnect. Give the world time to finish loading first.
  const enteredWorld = session.world;
  const afterWorldLoad = setTimeout(() => {
    if (!session.enteredGame || !session.world || session.world !== enteredWorld) return;
    RequestGazette(session);
    // Play the login choir once on entering the game, not on every Gazette open.
    OnPlayPositioned(session, "audio/choir.wav", 400);
  }, 400);
  afterWorldLoad.unref?.();
}
