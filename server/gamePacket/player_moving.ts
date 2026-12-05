import {processMovementHazard,tickSessionHazardRegen} from "../action/hazards";
import { replayOpenTileStates } from "../database/context";
import { INVIS_STATE_BITS } from "../database/peer";
import type {ServerContext} from "../database/context";
import { TANK_FLAG_FACING_LEFT, type TankPacket } from "../proton/packet";
import type { PlayerSession } from "../database/peer";
import { netStats } from "../network/enet";
import { broadcastIconState, broadcastSetPos, OnConsoleMessage, OnPlayPositioned, OnSetPos, OnTalkBubble } from "../onVariant";
import { GTPS3_GEIGER_REWARDS } from "../database/recipes";
import { addLegendaryProgress } from "../quests/service";
import { notifyRenderWorldDirty } from "../world/render_events";
import { maybeSteamStep } from "./steam";
import { hasPermission } from "../ranks";
import { pathHitsSolid, solidAtPoint } from "./anticheat";

// Movement interest radius in pixels; 45 tiles leaves a margin beyond the visible
// viewport so avatars are already correct before they scroll on screen.
const viewLimitPx = process.env.GT_VIEW_TILES === "0" ? 0 : 45 * 32;

const MOVE_LOG_AT = new Map<number, number>();
const MOVE_VIOLATIONS = new Map<number, { count: number; first: number }>();

export function handlePlayerMoving(
  session: PlayerSession,
  rawData: Buffer,
  tank: TankPacket,
  ctx?: ServerContext
): void {
  const world = session.world;
  if (!world || (session.respawnUntil && Date.now() < session.respawnUntil) || (session.pullUntil && Date.now() < session.pullUntil)) {
    netStats.movesRejected++;
    return;
  }

  netStats.movesAccepted++;

  // First state packet means the client finished loading the world map, so now the open
  // bit of gates/doors/jammers can be replayed on top of it (the map load itself shows
  // them shut on this client). Send it twice: right away and after the avatar settles.
  if (session.pendingOpenTileReplay) {
    session.pendingOpenTileReplay = false;
    try {
      replayOpenTileStates(session, world, Date.now());
      setTimeout(() => {
        if (session.world === world) {
          try {
            replayOpenTileStates(session, world, Date.now());
          } catch {
            // peer gone
          }
        }
      }, 1200);
    } catch {
      // peer gone
    }
  }

  const nx = tank.x ?? session.x;
  const ny = tank.y ?? session.y;
  if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
  if (nx < -32 || nx > world.width * 32 + 32 || ny < -32 || ny > world.height * 32 + 32) {
    OnSetPos(session, session.x, session.y);
    return;
  }

  // A door warp moved the player on purpose: take the new position, keep the
 // anticheat baseline in sync and skip the rewind for a moment.
 if (ctx && session.warpUntil && Date.now() < session.warpUntil) {
 session.lastSafeX = nx;
 session.lastSafeY = ny;
 session.x = nx;
 session.y = ny;
 return;
 }
 // The native Frozen state bit suppresses player input. Do not pin or rewind
  // position here: the client continues to integrate momentum and gravity,
  // especially when frozen in mid-air. Repeated OnSetPos fights that physics
  // and causes visible jitter/desynchronisation. As with ordinary movement,
  // this server accepts client physics; the state bit is not anti-cheat.
  const oldX=session.x, oldY=session.y;
  // Anticheat: no clipping through blocks. If the packet lands inside a solid tile (or
  // tunnels through one horizontally) the client is rewound to its previous position.
  // Players already stuck inside a block may move freely so they can escape.
  // Per-move logging ran for every player every 400ms and made the server do
  // thousands of synchronous log writes per second while someone walked. It is
  // now opt-in: set GT_MOVE_LOG=1 only when diagnosing noclip.
  if (ctx && process.env.GT_MOVE_LOG === "1") {
    const lastLog = MOVE_LOG_AT.get(session.netId) ?? 0;
    if (Date.now() - lastLog > 400) {
      MOVE_LOG_AT.set(session.netId, Date.now());
      const dt = Math.floor((nx + 10) / 32);
      const dty = Math.floor((ny + 15) / 32);
      const dTile = world.tiles[dty * world.width + dt];
      const dDef = dTile?.fg ? ctx.itemsDb.get(dTile.fg) : undefined;
      console.log(
        `[move] ${session.account.name} pos=${nx.toFixed(0)},${ny.toFixed(0)} tile=${dt},${dty} fg=${dTile?.fg ?? 0} ` +
          `col=${dDef?.collisionType ?? "-"} door=${!!dDef?.isDoor} block=${solidAtPoint(ctx, world, nx, ny)}`
      );
    }
  }
  if (ctx && !hasPermission(session.account, "moderate")) {
    const uid = session.account.userId;
    const dist = Math.hypot(nx - oldX, ny - oldY);
    const insideSolid = solidAtPoint(ctx, world, nx, ny, uid);
    const oldSolid = solidAtPoint(ctx, world, oldX, oldY, uid);
    // Swept path in every direction (up/down included): noclip through floors and
    // ceilings is refused just like walking through a wall.
    const tunnelled = pathHitsSolid(ctx, world, oldX, oldY, nx, ny, uid);
    // Players stuck inside a block may take one short step out, never a long dash.
    const escapeTooFar = oldSolid && dist > 64;
    // 7 tiles in a single packet is a teleport, not physics.
    const teleport = dist > 224;
    if (insideSolid || tunnelled || escapeTooFar || teleport) {
      const now = Date.now();
      const rec = MOVE_VIOLATIONS.get(session.netId) ?? { count: 0, first: now };
      if (now - rec.first > 3000) {
        rec.count = 0;
        rec.first = now;
      }
      rec.count++;
      MOVE_VIOLATIONS.set(session.netId, rec);
      const reason = insideSolid ? "inside-solid" : tunnelled ? "tunnel" : escapeTooFar ? "escape" : "teleport";
      const backX = oldSolid ? session.lastSafeX ?? oldX : oldX;
      const backY = oldSolid ? session.lastSafeY ?? oldY : oldY;
      // Spam/bruteforce defence: swallow movement packets for a moment so the client
      // cannot out-race the correction, and repeat the correction to everybody.
      session.pullUntil = Math.max(session.pullUntil ?? 0, now + (rec.count >= 8 ? 600 : 150));
      session.x = backX;
      session.y = backY;
      if (process.env.GT_AC_LOG === "1") console.log(`[anticheat] rewind ${session.account.name} ${reason} ${nx.toFixed(0)},${ny.toFixed(0)} -> ${backX.toFixed(0)},${backY.toFixed(0)} #${rec.count}`
      );
      broadcastSetPos(world, session.netId, backX, backY);
      return;
    }
    if (!insideSolid) {
      session.lastSafeX = nx;
      session.lastSafeY = ny;
    }
  }
  session.x = nx;
  session.y = ny;
  if (nx !== oldX || ny !== oldY) {
    session.activeEmotePoseUntil = 0;
  }
  if (session.brb && (nx !== oldX || ny !== oldY)) {
    session.brb = false;
    broadcastIconState(world, session, 0, true);
  }
  const flags = tank.flags ?? 0;
  const nextFacingLeft = (flags & TANK_FLAG_FACING_LEFT) !== 0;
  if (session.facingLeft !== nextFacingLeft) {
    session.facingLeft = nextFacingLeft;
    session.account.lastFacingLeft = nextFacingLeft ? true : undefined;
    if (ctx) ctx.dirty = true;
    notifyRenderWorldDirty(world.name, session.account.userId);
  }
  const now = Date.now();
  const diedToHazard = ctx ? processMovementHazard(ctx, session, flags, oldX, oldY, now) : false;
  if (!diedToHazard) {
    tickSessionHazardRegen(session, now);
    // Movement fallback is for Revolvers only. Native Stomper collision runs its local
    // press/bounce timer and sends a tile-activate packet; don't fake it from position alone.
    if (ctx) maybeSteamStep(ctx, session, tank.speedY ?? 0);
  }

  // Geiger Counter tracking (LyNnz01 GTPS3 Source.cpp:215-295)
  if (ctx && session.account.inventory.some((s) => s.itemId === 2204 && s.equipped)) {
    const hasIrradiated = (session.account.playmods || []).some((m) => m.id === "irradiated" && m.expiresAt > now);
    if (!hasIrradiated) {
      if (!world.geigerTarget) {
        world.geigerTarget = {
          x: Math.floor(Math.random() * (world.width - 4) + 2) * 32,
          y: Math.floor(Math.random() * (world.height - 10) + 2) * 32,
        };
      }
      if (now - (session.lastGeigerPingAt || 0) > 1500) {
        session.lastGeigerPingAt = now;
        const diff = Math.hypot(session.x - world.geigerTarget.x, session.y - world.geigerTarget.y) / 32;
        if (diff <= 1) {
          ctx.consumeInventoryItem(session, 2204, 1, true);
          ctx.giveInventoryItem(session, 2286, 1, true);
          const prizeId = GTPS3_GEIGER_REWARDS[Math.floor(Math.random() * GTPS3_GEIGER_REWARDS.length)];
          ctx.giveInventoryItem(session, prizeId, 1, true);
          addLegendaryProgress(session.account, "geiger", 1);
          if (!session.account.playmods) session.account.playmods = [];
          session.account.playmods.push({ id: "irradiated", expiresAt: now + 30 * 60 * 1000 });
          ctx.savePlayersNow();
          world.geigerTarget = {
            x: Math.floor(Math.random() * (world.width - 4) + 2) * 32,
            y: Math.floor(Math.random() * (world.height - 10) + 2) * 32,
          };
          OnPlayPositioned(session, "audio/dialog_confirm.wav");
          const prizeDef = ctx.itemsDb.get(prizeId);
          const prizeName = prizeDef ? prizeDef.name : "Prize";
          OnTalkBubble(session, session.netId, `\`2Found radiation! You got \`$${prizeName}\`\`!`, 0, true);
          OnConsoleMessage(session, "You are aglow with radiation! (`$Irradiated`` mod added, `$30 mins`` left)");
        } else {
          OnPlayPositioned(session, "audio/geiger_click.wav");
        }
      }
    }
  }

  // Relay movement packet to all other players in the same world with netId stamped.
  // An invisible player still needs this: their avatar stays registered on the
  // client (spawned with invis|1) so OnTalkBubble keeps tracking them, and the
  // avatar itself never renders. Clothes/state/billboards stay filtered.
  if (world.peers.size > 1) {
    const relay = Buffer.from(rawData);
    relay.writeInt32LE(session.netId, 4 + 4);
    // The client reads the avatar state mask from this packet, so an invisible
    // player's own movement must keep the invis bits or the body pops back.
    if (session.invis) {
      const stateOff = 4 + 12;
      const bits = relay.readUInt32LE(stateOff) | INVIS_STATE_BITS;
      relay.writeUInt32LE(bits >>> 0, stateOff);
    }
    for (const other of world.peers) {
      if (other !== session) {
        // Official Growtopia only streams avatars inside the client viewport, so a
        // 100-wide world does not cost every player every other player's movement.
        // GT_VIEW_TILES=0 restores the old world-wide blast for A/B tests.
        if (viewLimitPx > 0 && (Math.abs(other.x - session.x) > viewLimitPx || Math.abs(other.y - session.y) > viewLimitPx)) continue;
        netStats.relayStates++;
        other.peer.sendUnreliableBatched(0, relay);
      }
    }
  }
}
