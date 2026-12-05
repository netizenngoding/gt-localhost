import { broadcastIconState, OnSetPos } from "./onVariant";
import type { PlayerSession } from "./database/peer";
import { SERVER_NAME } from "./config/branding";
import http from "node:http";
import { WebSocketServer } from "ws";
import { ServerContext } from "./database/context";
import { startWorldImportWatcher } from "./commands/world_file";
import { ItemDatabase } from "./database/items";
import { onPeerConnect, onPeerDisconnect, onPeerReceive } from "./eventType";
import { createHttpApp } from "./https/routes";
import { ENetServerPeer } from "./network/enet";
import { discordConfig, startDiscordPresence } from "./discord/service";
import { startLocalDiscordRpc } from "./discord/rpc";
import { packetTraceEnabled, tracePacket } from "./debug/packet_trace";
import { netStats } from "./network/enet";
import { performance as perfHooks, monitorEventLoopDelay } from "node:perf_hooks";

const eld = monitorEventLoopDelay({ resolution: 20 });
eld.enable();

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT_DIR = process.cwd();

async function main(): Promise<void> {
  console.log(`[${SERVER_NAME}] Loading original-reference item catalog (custom definitions disabled)...`);
  const itemsDb = await ItemDatabase.loadFromUpstreamOrCache(ROOT_DIR);
  console.log(
    `[${SERVER_NAME}] Loaded ${itemsDb.items.size} items (v${itemsDb.version}, itemsHash=${itemsDb.itemsDatHash}, tributeHash=${itemsDb.playerTributeHash})`
  );

  const ctx = new ServerContext(itemsDb, ROOT_DIR);
  const app = createHttpApp(ctx, ROOT_DIR, PORT);
  const httpServer = http.createServer(app);
// A join storm can hit accept() faster than the event loop retires it; the default
// backlog overflows and the kernel answers ECONNREFUSED. Raise both ceilings.
httpServer.maxConnections = 20000;

  let nextPeerSlot = 1;
  const wss = new WebSocketServer({
    server: httpServer,
    path: "/enet",
    maxPayload: 262144,
    handleProtocols: (protocols) => {
      if (protocols.has("binary")) return "binary";
      const first = protocols.values().next();
      return first.done ? false : first.value;
    },
  });

  wss.on("connection", (ws, req) => {
    let clientDeviceId = "";
    try {
      const parsedUrl = new URL(req.url || "/enet", "http://localhost");
      const rawCid = (parsedUrl.searchParams.get("cid") || "").trim();
      if (/^[A-Za-z0-9_-]{8,64}$/.test(rawCid)) {
        clientDeviceId = rawCid;
      }
    } catch {
      // ignore malformed URL
    }

    const slot = nextPeerSlot++ & 0x7ff;
    const peer = new ENetServerPeer(
      ws,
      slot,
      {
        onConnect: (p) => onPeerConnect(p),
        onReceive: (p, ch, payload) => {
          tracePacket("C", p.remotePeerId, payload);
          onPeerReceive(ctx, p, ch, payload);
        },
        onDisconnect: (p) => onPeerDisconnect(ctx, p),
      },
      clientDeviceId
    );

    ws.on("message", (data, isBinary) => {
      const buf = Buffer.isBuffer(data)
        ? data
        : Array.isArray(data)
        ? Buffer.concat(data)
        : Buffer.from(data as ArrayBuffer);
      if (!isBinary) {
        const wasBackground=peer.activity.background;
        if(peer.activity.presence(buf)){
          const session=peer.userData as PlayerSession|null;
          if(session?.world){
            if(!wasBackground&&peer.activity.background){
              session.brb=true;
              broadcastIconState(session.world,session,2,true);
            }else if(wasBackground&&!peer.activity.background){
              if(session.brb){session.brb=false;broadcastIconState(session.world,session,0,true);}
              // Movement broadcasts were dropped while hidden. Send a fresh
              // position snapshot instead of replaying the stale backlog.
              const world=session.world;
              if(world){
                OnSetPos(session,session.netId,session.x,session.y);
                for(const p of world.peers){
                  if(p===session) continue;
                  OnSetPos(session,p.netId,p.x,p.y);
                  OnSetPos(p,session.netId,session.x,session.y);
                }
              }
            }
          }
        }
        return;
      }
      if(ws.bufferedAmount>4*1024*1024){ws.close(1013,"Slow connection");return;}
      peer.handleRawFrame(buf);
    });

    ws.on("close", () => peer.destroy());
    ws.on("error", () => peer.destroy());
  });

  const shutdown = (): void => {
    void (async () => {
      try { await ctx.flushPersistentState(); } catch (err) { console.error("[shutdown] flush failed:", err); }
      process.exit(0);
    })();
  };
  // A single malformed client packet must never take the whole server down: an uncaught
// throw in a packet handler used to exit the process, which every player sees as the
// world freezing and then disconnecting. Log it and keep serving.
process.on("uncaughtException", (err) => {
  console.error("[uncaught] packet handler threw:", err);
});
process.on("unhandledRejection", (err) => {
  console.error("[unhandledRejection]", err);
});

process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  if (process.env.GT_PERF === "1") {
    let last = { at: Date.now(), out: 0, bytes: 0, cmds: 0, in: 0 };
    setInterval(() => {
      const now = Date.now();
      const secs = Math.max(0.001, (now - last.at) / 1000);
      const outD = netStats.datagramsOut - last.out;
      const bytesD = netStats.bytesOut - last.bytes;
      const cmdsD = netStats.commandsOut - last.cmds;
      const inD = netStats.datagramsIn - last.in;
      const rss = Math.round(process.memoryUsage().rss / 1048576);
      console.log(`[perf] mvA=${netStats.movesAccepted} mvR=${netStats.movesRejected} rs=${netStats.relayStates} flushes=${netStats.batchFlushes} acks=${netStats.acksOut} rel=${netStats.reliableOut} peers=${ctx.sessions.size} tickMs=${netStats.flushTicks ? (netStats.flushTickMs / netStats.flushTicks).toFixed(1) : 0} tickPeers=${netStats.flushTicks ? Math.round(netStats.flushPeers / netStats.flushTicks) : 0} out/s=${Math.round(outD / secs)} cmds/s=${Math.round(cmdsD / secs)} in/s=${Math.round(inD / secs)} mbps=${((bytesD * 8) / secs / 1e6).toFixed(1)} rssMB=${rss} lag=${Math.round(perfHooks.eventLoopUtilization().utilization * 100)}% eldP99=${(eld.percentile(99) / 1e6).toFixed(1)}ms eldMax=${(eld.max / 1e6).toFixed(1)}ms eldP99=${(eld.percentile(99) / 1e6).toFixed(1)}ms eldMax=${(eld.max / 1e6).toFixed(1)}ms`);
      last = { at: now, out: netStats.datagramsOut, bytes: netStats.bytesOut, cmds: netStats.commandsOut, in: netStats.datagramsIn };
    }, Number(process.env.GT_PERF_MS || 10000)).unref();
  }

  httpServer.listen({ port: PORT, host: HOST, backlog: 2048 }, () => {
    console.log(`[${SERVER_NAME}] Modular Server listening on http://${HOST}:${PORT}`);
    console.log(`[trace] packet trace ${packetTraceEnabled() ? "ENABLED" : "disabled"} cwd=${process.cwd()} GT_PACKET_TRACE=${JSON.stringify(process.env.GT_PACKET_TRACE ?? null)}`);
    startWorldImportWatcher(ctx);
    startDiscordPresence(() => ctx.sessions.size, ctx);
    startLocalDiscordRpc(ctx, discordConfig().clientId, discordConfig().publicBaseUrl);
  });
}

main().catch((err) => {
  console.error(`[${SERVER_NAME}] Fatal startup error:`, err);
  process.exit(1);
});
