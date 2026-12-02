import type { ENetServerPeer } from "../network/enet";
import type { ServerContext } from "../database/context";
import { liveSessions, type PlayerSession } from "../database/peer";

export function onPeerDisconnect(ctx: ServerContext, peer: ENetServerPeer): void {
  const session = peer.userData as PlayerSession | null;
  if (!session) return;

  peer.userData = null;
  console.log(`[diag] disconnect ${session.account.name} netId=${session.netId} world=${session.world?.name ?? "-"}`);
  ctx.leaveCurrentWorld(session);
  ctx.sessions.delete(session);
  liveSessions.delete(session);
  // Immediately persist player & world state on disconnect so reconnects NEVER lose equipped items or drops!
  ctx.savePersistentState();
}
