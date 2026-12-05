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

// netIds this peer currently has spawned, per avatar (userId). Reconnect / relog / world
// hop gives the player a fresh netId and the old avatar only disappears through OnRemove.
// If that packet was lost the ghost stayed on screen, so the next spawn used to re-send
// OnSpawn for the retired netId - which made the web client build a second avatar for the
// same userID and then try to remove the duplicate in one frame: the fatal
// "Unable to find entity to remove" abort that freezes the page. Removing the ghost is
// the only correct cleanup, and it must stay scoped to this one avatar.
const spawnedNetIds = new WeakMap<PlayerSession, Map<number, number[]>>();

export function OnSpawn(target: PlayerSession, subject: PlayerSession, isLocal: boolean): void {
 let byUser = spawnedNetIds.get(target);
 if (!byUser) {
 byUser = new Map();
 spawnedNetIds.set(target, byUser);
 }
 const seen = byUser.get(subject.account.userId) ?? [];
 for (const oldNetId of seen) {
 if (oldNetId === subject.netId) continue;
 target.peer.sendPacket(
 0,
 makeVariantPacket(["OnRemove", `netID|${oldNetId}\npId|${subject.account.userId}\n`]),
 true
 );
 }
 byUser.set(subject.account.userId, [subject.netId]);
 target.peer.sendPacket(0, makeVariantPacket(["OnSpawn", buildSpawnText(subject, isLocal)]), true);
 // Titles ride on OnCountryState (level 125, donor, mentor, badges), exactly as
  // AstroVerse pushes it together with the spawn/clothing update.
  target.peer.sendPacket(
    0,
    makeVariantPacket(["OnCountryState", countryStateText(subject.account)], subject.netId),
    true
  );
}
