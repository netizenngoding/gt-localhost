import { displayName } from "../ranks";
import { makeVariantPacket } from "../proton/packet";
import type { PlayerSession } from "../database/peer";
import { countryStateText } from "../titles/service";

export function buildSpawnText(s: PlayerSession, isLocal: boolean): string {
  // An invisible staff member keeps the netId (so chat bubbles still attach)
  // but must not show a name plate to anybody else.
  const spawnName = s.invis && !isLocal ? "" : displayName(s);
  const lines = [
    "spawn|avatar",
    `netID|${s.netId}`,
    `userID|${s.account.userId}`,
    "colrect|0|0|20|30",
    `posXY|${Math.round(s.x)}|${Math.round(s.y)}`,
    `name|${spawnName}`,
    `country|${s.account.flag || "id"}`,
    `invis|${s.invis ? 1 : 0}`,
    `mstate|${s.mstate}`,
    `smstate|${s.smstate}`,
    "onlineID|",
  ];
  if (s.account.flag) lines.push(`flag|${s.account.flag}`);
  if (isLocal) lines.push("type|local");
  return lines.join("\n") + "\n";
}

// Every netId this peer has been spawned with. Reconnect / relog / world hop gives the
// player a fresh netId, and the old avatar is only dropped by OnRemove; if that packet
// never reached the client (disconnect raced the broadcast), the ghost stayed on screen
// and every new life stacked another name plate on top of it. Re-sending OnSpawn for an
// earlier netId makes the client replace that avatar instead of adding a second one.
const spawnedNetIds = new WeakMap<PlayerSession, number[]>();

export function OnSpawn(target: PlayerSession, subject: PlayerSession, isLocal: boolean): void {
  const seen = spawnedNetIds.get(target);
  if (seen) {
    for (const oldNetId of seen) {
      if (oldNetId === subject.netId) continue;
      target.peer.sendPacket(0, makeVariantPacket(["OnSpawn", buildSpawnText(subject, isLocal)], oldNetId), true);
    }
  } else {
    spawnedNetIds.set(target, []);
  }
  const list = spawnedNetIds.get(target)!;
  if (!list.includes(subject.netId)) {
    list.push(subject.netId);
    if (list.length > 24) list.shift();
  }
  target.peer.sendPacket(0, makeVariantPacket(["OnSpawn", buildSpawnText(subject, isLocal)]), true);
  // Titles ride on OnCountryState (level 125, donor, mentor, badges), exactly as
  // AstroVerse pushes it together with the spawn/clothing update.
  target.peer.sendPacket(
    0,
    makeVariantPacket(["OnCountryState", countryStateText(subject.account)], subject.netId),
    true
  );
}
