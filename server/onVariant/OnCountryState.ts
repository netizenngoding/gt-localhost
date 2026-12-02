import { makeVariantPacket } from "../proton/packet";
import { liveSessions, type PlayerSession } from "../database/peer";
import { countryStateText } from "../titles/service";

/**
 * AstroVerse sends `OnCountryState` every time a peer's visual state is pushed:
 *   p2c.Insert("OnCountryState"),
 *   p2c.Insert(country + "|showGuild" + (lvl125 ? "|maxLevel" : "") + ...);
 * (WorldInfo.h:3514). The client draws the level/donor/mentor/badge icons next to
 * the name from those modifiers, so titles are only visible in game through this
 * packet and through get_player_nick's name decorations.
 */
export function broadcastCountryState(session: PlayerSession): void {
  const packet = makeVariantPacket(["OnCountryState", countryStateText(session.account)], session.netId);
  for (const peer of liveSessions) {
    peer.peer.sendPacket(0, packet, true);
  }
}
