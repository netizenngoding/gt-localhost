import { ItemIconRenderer } from "../items/iconRenderer";
import { traceMark } from "../debug/packet_trace";
import { OnPlayPositioned } from "../onVariant/OnPlayPositioned";
import { sendSidebarHudState } from "../sidebar/service";
import { cancelTrade } from '../action/trade';
import { effectiveSkin } from "../playmods/model";
import { expireMods } from "../playmods/service";
import { progression, recordProgress } from "../progression/service";
import {
  buildCharacterStateForSession,
  clearSessionMagplantLink,
  sendPlanterActivated,
} from "./peer";
import { staffInteractionReach } from "../ranks/interaction";
import { displayName, hasPermission } from "../ranks";
import { RankService } from "../ranks/service";
import { canSeePlayer } from "../ranks/visibility";
import { isHiddenStaff } from "../ranks/staff_hidden";
import { worldDestination, isPlayableWorldName } from "./world-policy";
import { PORTRAIT_IDS, normalizePortraitSlots } from "./portrait";
import { RequestWorldSelectMenu } from "../onVariant/RequestWorldSelectMenu";
import { refreshLocalDiscordRpc } from "../discord/rpc";
import { notifyRenderWorldDirty } from "../world/render_events";
import fs from "node:fs";
import path from "node:path";
import {
  makeInventoryPacket,
  makeItemDropPacket,
  makeModifyInventoryPacket,
  makeParticleEffectPacket,
  makeSetCharacterStatePacket,
  makeTileUpdatePacket,
  makeVariantPacket,
  makeWorldMapPacket,
  TILE_FLAG_OPEN,
} from "../proton/packet";
import {
  broadcastConsoleMessage,
  broadcastOnRemove,
  broadcastPositionedSfx,
  broadcastSetClothing,
  broadcastSetPos,
  buildSetClothingPacket,
  OnBillboardChange,
  broadcastBillboardChange,
  OnConsoleMessage,
  OnTalkBubble,
  OnSetBux,
  OnSpawn,
} from "../onVariant";
import type { ItemDatabase } from "./items";
import {
  normalizeAccount,
  type PlayerAccount,
  type PlayerSession,
} from "./peer";
import {
  generateFreshWorld,
  hydrateWorldFromDisk,
  logCctvEvent,
  renumberDropUids,
  serializeWorldForDisk,
  type PersistedWorld,
  type WorldInstance,
} from "./world";

/**
 * Send a tile update for every tile whose open/active bit (0x40) is set. Gates, doors,
 * jammers and weather machines all keep their state in that bit, and the client only
 * repaints those tiles from a tile update, so this runs right after a player spawns.
 */
export function replayOpenTileStates(
  session: PlayerSession,
  world: WorldInstance,
  nowMs: number,
  radiusTiles = 0
): number {
  let sent = 0;
  const centerX = Math.floor((session.x + 10) / 32);
  const centerY = Math.floor((session.y + 15) / 32);
  for (let i = 0; i < world.tiles.length; i++) {
    const tile = world.tiles[i];
    if ((tile.flags & TILE_FLAG_OPEN) === 0) continue;
    if (radiusTiles > 0) {
      const tx = i % world.width;
      const ty = Math.floor(i / world.width);
      if (Math.abs(tx - centerX) > radiusTiles || Math.abs(ty - centerY) > radiusTiles) continue;
    }
    session.peer.sendPacket(
      0,
      makeTileUpdatePacket(i % world.width, Math.floor(i / world.width), tile, nowMs),
      true
    );
    sent++;
  }
  return sent;
}

export class ServerContext {
  public readonly itemsDb: ItemDatabase;
  public readonly rootDir: string;
  public readonly itemIcons: ItemIconRenderer;
  public readonly dataStoreDir: string;
  public readonly playersFile: string;
  public readonly worldsFile: string;

  public readonly accounts = new Map<string, PlayerAccount>();
  public readonly accountsByDevice = new Map<string, PlayerAccount>();
  public readonly worlds = new Map<string, WorldInstance>();
  public readonly sessions = new Set<PlayerSession>();

  public nextUserId = 1001;
  public nextNetId = 1;
  public dirty = false;

  public readonly ranks: RankService;
  private saveTimer: NodeJS.Timeout | null = null;
  private worldSaveTimer: NodeJS.Timeout | null = null;
  private playersSaveTimer: NodeJS.Timeout | null = null;

  constructor(itemsDb: ItemDatabase, rootDir: string) {
    this.itemIcons = new ItemIconRenderer(itemsDb, rootDir);
    this.ranks = new RankService(rootDir);
    this.itemsDb = itemsDb;
    this.rootDir = rootDir;
    this.dataStoreDir = process.env.DATA_STORE_DIR
      ? path.resolve(process.env.DATA_STORE_DIR)
      : path.join(rootDir, "data_store");
    this.playersFile = path.join(this.dataStoreDir, "players.json");
    this.worldsFile = path.join(this.dataStoreDir, "worlds.json");

    fs.mkdirSync(this.dataStoreDir, { recursive: true });
    // Preserve pre-migration data once; never erase the only copy of disabled custom items.
    if (fs.existsSync(this.worldsFile) && !fs.existsSync(this.worldsFile + ".pre-world-policy.bak"))
      fs.copyFileSync(this.worldsFile, this.worldsFile + ".pre-world-policy.bak");
    for (const file of [this.playersFile, this.worldsFile]) {
      if (fs.existsSync(file) && !fs.existsSync(file + ".pre-original-items.bak"))
        fs.copyFileSync(file, file + ".pre-original-items.bak");
    }
    this.loadPersistentState();

    const modTimer = setInterval(() => expireMods(this), 250);
    modTimer.unref();
    this.saveTimer = setInterval(() => {
      if (this.dirty) {
        this.savePersistentState();
      }
    }, 15_000);
    if (this.saveTimer.unref) this.saveTimer.unref();
  }

  private loadPersistentState(): void {
    try {
      if (fs.existsSync(this.playersFile)) {
        const rawPlayers = JSON.parse(fs.readFileSync(this.playersFile, "utf8")) as Array<
          Partial<PlayerAccount> & { userId: number; name: string }
        >;
        if (!Array.isArray(rawPlayers)) throw new Error("players.json must be an array");
        if (Array.isArray(rawPlayers)) {
          for (const raw of rawPlayers) {
            if (!raw || typeof raw.name !== "string" || !raw.name || !Number.isSafeInteger(raw.userId) || raw.userId <= 0) throw new Error("Invalid player record");
            if (this.accounts.has(raw.name.toLowerCase()) || this.findAccountByUserId(raw.userId)) throw new Error("Duplicate player identity");
            const acct = normalizeAccount(raw);
            // Do not silently delete disabled legacy/custom items on the next save.
            // Quarantine them instead of sending unknown IDs to this client.
            const unavailable = acct.inventory.filter(slot => !this.itemsDb.get(slot.itemId));
            acct.inventory = acct.inventory.filter(slot => !!this.itemsDb.get(slot.itemId));
            acct.unavailableInventory = [...(acct.unavailableInventory || []), ...unavailable];
            // Old builds made every new account a moderator. Require explicit operator IDs.
            this.ranks.apply(acct);
            this.accounts.set(acct.name.toLowerCase(), acct);
            if (acct.isGuest && acct.deviceKey) {
              this.accountsByDevice.set(acct.deviceKey, acct);
            }
            if (acct.userId >= this.nextUserId) {
              this.nextUserId = acct.userId + 1;
            }
          }
        }
      }
    } catch (err) {
      throw new Error("Refusing startup: players.json cannot be loaded", { cause: err });
    }

    try {
      if (fs.existsSync(this.worldsFile)) {
        const rawWorlds = JSON.parse(fs.readFileSync(this.worldsFile, "utf8")) as PersistedWorld[];
        if (!Array.isArray(rawWorlds)) throw new Error("worlds.json must be an array");
        if (Array.isArray(rawWorlds)) {
          for (const rw of rawWorlds) {
            if (!rw || typeof rw.name !== "string" || !rw.name) throw new Error("Invalid world record");
            if (!isPlayableWorldName(rw.name)) continue;
            const world = hydrateWorldFromDisk(rw);
            for (const tile of world.tiles) {
              if (tile.fg && !this.itemsDb.get(tile.fg)) { tile.fg = 0; tile.extra = undefined; tile.damage = 0; tile.flags = 0; }
              if (tile.bg && !this.itemsDb.get(tile.bg)) tile.bg = 0;
              // Older server builds used 0x40 as a Stomper press pulse. The native client's
              // 500 ms frame is local to its collision handler; strip that legacy pulse so a
              // save or crash cannot load the Stomper in the stale flattened frame.
              if (tile.fg === 3270 && (tile.flags & 0x40) !== 0) { tile.flags &= ~0x40; this.dirty = true; }
              // Migrate paintings saved before the portrait hat/hair slots were split:
              // headwear used to sit in the tinted c_hair field and inherited Hair Dye.
              if (tile.fg && PORTRAIT_IDS.has(tile.fg) && tile.extra?.kind === "portrait") {
                if (normalizePortraitSlots(this.itemsDb, tile.extra)) this.dirty = true;
              }
            }
            world.objects = world.objects.filter(obj => !!this.itemsDb.get(obj.itemId));
            // Keep pile uids dense after the item-id filter so the world map's drop
            // counter always equals the visible pile count (see renumberDropUids).
            renumberDropUids(world);
            this.worlds.set(world.name.toUpperCase(), world);
          }
        }
      }
    } catch (err) {
      throw new Error("Refusing startup: worlds.json cannot be loaded", { cause: err });
    }

    if (!this.worlds.has("START")) {
      this.worlds.set("START", generateFreshWorld("START"));
    }
  }

  private atomicWriteJson(targetFile: string, payload: unknown): void {
    const tmp = `${targetFile}.tmp-${process.pid}`;
    const json = JSON.stringify(payload);
    const fd = fs.openSync(tmp, "w", 0o600);
    try { fs.writeFileSync(fd, json); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    try {
      if (fs.existsSync(targetFile)) fs.copyFileSync(targetFile, targetFile + ".bak");
    } catch {
      // Transient .bak file lock on Windows must not abort primary state persistence.
    }
    // Windows antivirus/indexers lock the target for a few ms right after a write, which makes
    // rename fail with EPERM/EACCES/EBUSY. Retry, then fall back to writing in place so a gate
    // a player just opened is never silently lost.
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        fs.renameSync(tmp, targetFile);
        return;
      } catch (err: any) {
        const code = err?.code;
        if (code !== "EPERM" && code !== "EACCES" && code !== "EBUSY") throw err;
        if (attempt === 4) {
          fs.writeFileSync(targetFile, json);
          try { fs.unlinkSync(tmp); } catch {}
          return;
        }
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * (attempt + 1));
      }
    }
  }

  public savePlayersNow(): void {
    try {
      const sanitized = Array.from(this.accounts.values()).map((acc) => ({
        ...acc,
        inventory: acc.inventory.filter((s) => s.itemId !== 5640),
      }));
      this.atomicWriteJson(this.playersFile, sanitized);
    } catch (err) {
      this.dirty = true;
      throw new Error("Player save failed; mutation was not acknowledged", { cause: err });
    }
  }

  /**
   * Persist worlds.json shortly after a change players expect to survive a relog
   * (gate open/shut, door state, ...). The 15s autosave is too slow when somebody
   * opens a gate and immediately rejoins the world.
   */
  public requestWorldSave(delayMs = 600): void {
    this.dirty = true;
    if (this.worldSaveTimer) return;
    this.worldSaveTimer = setTimeout(() => {
      this.worldSaveTimer = null;
      if (this.dirty) this.savePersistentState();
    }, Math.max(0, delayMs));
    if (this.worldSaveTimer.unref) this.worldSaveTimer.unref();
  }

  /**
   * Coalesce frequent small player mutations (gem pickups) into one disk write.
   * Writing players.json synchronously on every gem made walking over a pile
   * stutter; the 15s autosave alone is too slow if the server exits right after.
   */
  public requestPlayersSave(delayMs = 1500): void {
    this.dirty = true;
    if (this.playersSaveTimer) return;
    this.playersSaveTimer = setTimeout(() => {
      this.playersSaveTimer = null;
      if (this.dirty) this.savePlayersNow();
    }, Math.max(0, delayMs));
    if (this.playersSaveTimer.unref) this.playersSaveTimer.unref();
  }

  public savePersistentState(): void {
    this.savePlayersNow();
    try {
      this.atomicWriteJson(
        this.worldsFile,
        Array.from(this.worlds.values()).map((w) => serializeWorldForDisk(w))
      );
      this.dirty = false;
    } catch (err) {
      console.warn("[ServerContext] Failed saving worlds.json:", err);
    }
  }

  public getStats(): Record<string, unknown> {
    return {
      onlinePlayers: this.sessions.size,
      registeredAccounts: this.accounts.size,
      loadedWorlds: this.worlds.size,
      itemsCount: this.itemsDb.items.size,
    };
  }

  public findAccountByUserId(userId: number): PlayerAccount | undefined {
    for (const a of this.accounts.values()) {
      if (a.userId === userId) return a;
    }
    return undefined;
  }

  public findSessionByNameGlobal(name: string): PlayerSession | undefined {
    const q = name.trim().toLowerCase();
    if (!q) return undefined;
    const sessions = [...this.sessions];
    const exact = sessions.find(s => s.account.name.toLowerCase() === q);
    if (exact) return exact;
    // Only a unique prefix may resolve: never guess between similarly named players.
    const matches = sessions.filter(s => s.account.name.toLowerCase().startsWith(q));
    return matches.length === 1 ? matches[0] : undefined;
  }

  public findOnlineSessionByName(name: string): PlayerSession | undefined {
    return this.findSessionByNameGlobal(name);
  }

  public getOrCreateWorld(rawName: string): WorldInstance {
    const destination = worldDestination(rawName);
    if (destination.kind !== "world") throw new Error("Invalid world creation request");
    const clean = destination.name;
    let w = this.worlds.get(clean);
    if (!w) {
      w = generateFreshWorld(clean);
      this.worlds.set(clean, w);
      this.dirty = true;
    }
    return w;
  }

  public findMainDoorPixel(world: WorldInstance): { x: number; y: number } {
    for (let i = 0; i < world.tiles.length; i++) {
      if (world.tiles[i].fg === 6) {
        const tx = i % world.width;
        const ty = Math.floor(i / world.width);
        return { x: tx * 32, y: ty * 32 };
      }
    }
    return { x: 48 * 32, y: 36 * 32 };
  }

  public sendInventory(session: PlayerSession, syncLocalClothes = true): void {
    if (!session.world) {
      session.account.inventory = session.account.inventory.filter((s) => s.itemId !== 5640);
    }
    session.peer.sendPacket(
      0,
      makeInventoryPacket(session.account.backpackSize, session.account.inventory),
      true
    );
    if (syncLocalClothes && session.world && session.netId > 0) {
      // makeInventoryPacket sends flags=0; follow immediately with OnSetClothing (all 10 slots 0..9!)
      // so client invSlot->flags (0 ^ 1 = 1) and m_clothes[0..9] stay 100% synced!
      session.peer.sendPacket(0, buildSetClothingPacket(session, this.itemsDb, false), true);
    }
  }

  public giveInventoryItem(
    session: PlayerSession,
    itemId: number,
    qty: number,
    syncClient = true,
    persistNow = true
  ): number {
    if (!Number.isSafeInteger(qty) || qty <= 0 || itemId <= 0 || itemId === 6 || !this.itemsDb.get(itemId)) return 0;
    const inv = session.account.inventory;
    let slot = inv.find((s) => s.itemId === itemId);
    let added = 0;
    if (slot) {
      const room = Math.max(0, 200 - slot.count);
      added = Math.min(qty, room);
      slot.count += added;
    } else if (inv.length < session.account.backpackSize) {
      added = Math.min(200, qty);
      slot = { itemId, count: added, equipped: false };
      inv.push(slot);
    }
    if (added > 0) {
      this.dirty = true;
      if (persistNow) this.savePlayersNow();
      if (syncClient) {
        if (session.world) {
          session.peer.sendPacket(0, makeModifyInventoryPacket(itemId, added, 0), true);
          sendSidebarHudState(this, session);
        } else {
          this.sendInventory(session, false);
        }
      }
    }
    return added;
  }

  public consumeInventoryItem(
    session: PlayerSession,
    itemId: number,
    qty: number,
    sendModifyPacket = true,
    persistNow = true
  ): boolean {
    const idx = session.account.inventory.findIndex((s) => s.itemId === itemId && s.count >= qty);
    if (idx === -1) return false;
    const slot = session.account.inventory[idx];
    const wasEquipped = !!slot.equipped;
    slot.count -= qty;
    if (slot.count <= 0 && itemId !== 18 && itemId !== 32) {
      session.account.inventory.splice(idx, 1);
    } else if (slot.count <= 0) {
      slot.count = 1;
    }
    this.dirty = true;
    if(persistNow)this.savePlayersNow();
    if (sendModifyPacket) {
      if (session.world) {
        session.peer.sendPacket(0, makeModifyInventoryPacket(itemId, 0, qty), true);
      } else {
        this.sendInventory(session, false);
      }
    }
    if (wasEquipped && slot.count <= 0) {
      if (session.world) {
        broadcastSetClothing(session.world, session, this.itemsDb, false);
        this.sendCharacterState(session);
      } else {
        notifyRenderWorldDirty(null, session.account.userId);
      }
    }
    return true;
  }

  private buildRiftPackets(session: PlayerSession): Buffer[] {
    const equipped = new Set(
      session.account.inventory.filter((i) => i.equipped && i.count > 0).map((i) => i.itemId)
    );
    const packets: Buffer[] = [];
    if (equipped.has(10424)) {
      // Upstream fid 4581 / fid 4389 / fid 4390: 6-arg OnRiftCape
      // 0x0033 = drawCollar (bits 0,1) + capeMovement (bits 4,5); closedCape=0 (no torso overlap), aura=0 (no giant orb), cycle=0
      packets.push(
        makeVariantPacket(
          [
            "OnRiftCape",
            { type: "u32", value: 0x0033 },
            { type: "u32", value: 0xe258eaff },
            { type: "u32", value: 0xe258eaff },
            { type: "u32", value: 0x7e3182ff },
            { type: "u32", value: 0x7e3182ff },
            { type: "i32", value: 10 },
          ],
          session.netId
        )
      );
    }
    if (equipped.has(11478)) {
      // Upstream fid 4580 / fid 2534 / fid 4388: 6-arg OnRiftWings
      // 0x55f0 = style 0 (Angel/Rift Feathers) on BOTH state0 (bit12) & state1 (bit14), trail 0 on BOTH (bits 8,10),
      // aura+trail enabled (bits 4..7), cycleTime=0 (bit16=0 so wings never switch to unconfigured/invisible state1)
      packets.push(
        makeVariantPacket(
          [
            "OnRiftWings",
            { type: "u32", value: 0x55f0 },
            { type: "u32", value: 0xc8165dff },
            { type: "u32", value: 0x2b1e89ff },
            { type: "u32", value: 0xff48dcff },
            { type: "u32", value: 0x3f2322ff },
            { type: "u32", value: 15 },
          ],
          session.netId
        )
      );
    }
    if (equipped.has(14086)) {
      packets.push(makeVariantPacket(["OnInfinityAura", { type: "i32", value: 1 }], session.netId));
    }
    return packets;
  }

  public sendCharacterState(session: PlayerSession): void {
    const state = buildCharacterStateForSession(session, this.itemsDb);
    const pkt = makeSetCharacterStatePacket(state);
    const riftPkts = this.buildRiftPackets(session);
    session.peer.sendPacket(0, pkt, true);
    for (const rp of riftPkts) session.peer.sendPacket(0, rp, true);
    if (session.world) {
      for (const other of session.world.peers) {
        if (other !== session && canSeePlayer(other, session)) {
          other.peer.sendPacket(0, pkt, true);
          for (const rp of riftPkts) other.peer.sendPacket(0, rp, true);
        }
      }
    }
  }

  public syncWorldPeersForJoiner(session: PlayerSession): void {
    const world = session.world;
    if (!world) return;
    for (const other of world.peers) {
      if (other === session) continue;
      if (!canSeePlayer(session, other)) continue;
      OnSpawn(session, other, false);
      session.peer.sendPacket(0, makeSetCharacterStatePacket(buildCharacterStateForSession(other, this.itemsDb)), true);
      session.peer.sendPacket(0, buildSetClothingPacket(other, this.itemsDb, false), true);
      session.peer.sendPacket(
        0,
        makeVariantPacket(["OnChangeSkin", { type: "u32", value: effectiveSkin(other.account, !!other.invis) >>> 0 }], other.netId),
        true
      );
      for (const rp of this.buildRiftPackets(other)) {
        session.peer.sendPacket(0, rp, true);
      }
      if (other.lastIconStatePacket) {
        session.peer.sendPacket(0, other.lastIconStatePacket, true);
      }
      // The caller broadcasts the joiner's outfit once after all spawns are sent.
    }
    for (const other of world.peers) {
      if (other === session) continue;
      if (!canSeePlayer(other, session)) continue;
      OnSpawn(other, session, false);
      other.peer.sendPacket(0, makeSetCharacterStatePacket(buildCharacterStateForSession(session, this.itemsDb)), true);
    }
    // The joiner's own "entered" broadcast is sent once by enterWorldAtPixel
    // (it also respects announceEntry). Only show the other players here.
    for (const other of world.peers) {
      if (other === session) continue;
      if (!canSeePlayer(session, other)) continue;
      OnTalkBubble(session, other.netId, displayName(other), 1);
    }
  }

  private schedulePostSpawnSkinSync(session: PlayerSession, expectedWorld: WorldInstance, expectedNetId: number): void {
    // The local avatar must NOT receive OnChangeSkin right after OnSpawn/OnSetClothing.
    // OnSetClothing already carries the skin colour (v[4] u32), and the native
    // OnChangeSkin handler (Func #4597) re-creates the avatar's skin layer; when the
    // outfit rebuild from the clothing packet is still pending, that removal fires on an
    // entity that is already gone -> "Unable to find entity to remove" -> fatal C++
    // exception / disconnect. The skin colour is still refreshed on real skin changes.
    const stillJoined = () => session.world === expectedWorld && session.netId === expectedNetId && this.sessions.has(session);
    const synchronizeRemoteOutfits = () => {
      if (!stillJoined()) return;
      const joinerRifts = this.buildRiftPackets(session);
      for (const p of expectedWorld.peers) {
        if (p === session || p.world !== expectedWorld || !this.sessions.has(p)) continue;
        // Each send uses current equipment. Never reset anyone else's inventory.
        p.peer.sendPacket(0, buildSetClothingPacket(session, this.itemsDb, false), true);
        for (const rp of joinerRifts) p.peer.sendPacket(0, rp, true);
        session.peer.sendPacket(0, buildSetClothingPacket(p, this.itemsDb, false), true);
        session.peer.sendPacket(0, makeVariantPacket(["OnChangeSkin", { type: "u32", value: effectiveSkin(p.account, !!p.invis) >>> 0 }], p.netId), true);
        for (const rp of this.buildRiftPackets(p)) session.peer.sendPacket(0, rp, true);
      }
    };
    const first = setTimeout(() => {
      if (!stillJoined()) return;
      // Do NOT rebuild the local outfit here. Sending the inventory packet again
      // makes the native client tear the avatar outfit down a second time 180ms
      // after spawn; its delayed entity removal then fires on an entity that is
      // already gone, which the engine reports as "Unable to find entity to
      // remove" and turns into a fatal C++ exception (the render list is left
      // pointing at freed memory, so the next frames trap out of bounds).
      // Only non-entity state is refreshed after spawn.
      this.sendCharacterState(session);
      synchronizeRemoteOutfits();
    }, 180);
    first.unref();
    // Remote avatars may be created later than 180ms on slow browsers. Retry
    // only remote outfit packets; re-read equipment and guard world/netId.
    for (const delay of [1000, 3000]) {
      const timer = setTimeout(synchronizeRemoteOutfits, delay);
      timer.unref();
    }
  }

  public exitToWorldSelect(session: PlayerSession): void {
    this.leaveCurrentWorld(session);
    RequestWorldSelectMenu(session, this.worlds);
  }

  /**
   * AstroVerse cant_enter() (WorldInfo.h:15887): a failed WORLD SELECT join answers
   * OnFailedToEnterWorld so the client can drop back to the menu, while a failed DOOR
   * jump answers the door freeze/zoom dance plus a console line. Sending
   * OnFailedToEnterWorld on a door leaves the client's "Entering world" box up forever.
   */
  private cantEnter(session: PlayerSession, message: string, fromDoor: boolean): void {
    console.log(`[door] cant_enter ${session.account.name} door=${fromDoor} "${message}"`);
    const netId = session.netId;
    if (fromDoor) {
      session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, 250), true);
      session.peer.sendPacket(0, makeVariantPacket(["OnZoomCamera", { type: "f32", value: 10000 }, { type: "i32", value: 1000 }], -1, 250), true);
      session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], netId, 250), true);
    } else {
      session.peer.sendPacket(0, makeVariantPacket(["OnFailedToEnterWorld"]), true);
    }
    OnConsoleMessage(session, message);
  }

  public joinWorld(
    session: PlayerSession,
    rawWorldName: string,
    opts?: { doorId?: string; entrySfx?: string; fromDoor?: boolean }
  ): void {
    const fromDoor = opts?.fromDoor === true;
    // Lock punch info shows the owner's last play date.
    session.account.lastSeen = Date.now();
    const destination = worldDestination(rawWorldName);
    if (destination.kind === "exit") { this.exitToWorldSelect(session); return; }
    if (destination.kind === "invalid") {
      this.cantEnter(session, destination.reason, fromDoor); return;
    }
    const world = this.getOrCreateWorld(destination.name);
    if (!hasPermission(session.account,"moderate") && (world.worldBans?.[String(session.account.userId)] || 0) > Date.now()) {
      this.cantEnter(session, `You are temporarily banned from ${world.name}.`, fromDoor); return;
    }
    const minLevel = world.entryLevel ?? 1;
    if (
      minLevel > 1 &&
      world.ownerUserId !== session.account.userId &&
      !hasPermission(session.account, "moderate") &&
      progression(session.account).level < minLevel
    ) {
      this.cantEnter(session, `\`4You need to be at least Level ${minLevel} to enter ${world.name}!\`\``, fromDoor); return;
    }
    const doorId = String(opts?.doorId || "").trim().toUpperCase();
    const spawn = (doorId ? this.findDoorPixelById(world, doorId) : null) ?? this.findMainDoorPixel(world);
    // AstroVerse Enter_World() with the target world already loaded only sends OnSetPos
    // (WorldInfo.h:17153-17181): a door that targets its own world never reloads the map.
    if (world === session.world) {
      this.warpWithinWorld(session, spawn.x, spawn.y);
      return;
    }
    this.leaveCurrentWorld(session);
    this.enterWorldAtPixel(session, world, spawn.x, spawn.y, opts?.entrySfx || "audio/door_open.wav", true);
  }

  /**
   * AstroVerse door use (Server/server_pool.h:991-1210): "WORLD" enters that world at its
   * white door, "WORLD:ID" enters at the door carrying that ID, ":ID" targets the current
   * world and an empty destination re-enters this world at the white door.
   */
  public travelThroughDoor(session: PlayerSession, rawDestination: string): void {
    const destination = String(rawDestination || "").trim().toUpperCase();
    console.log(`[door] travel ${session.account.name} dest="${destination}" from @${session.world?.name ?? "-"}`);
    if (!destination) {
      const here = session.world;
      if (!here) return;
      const spawn = this.findMainDoorPixel(here);
      this.warpWithinWorld(session, spawn.x, spawn.y);
      return;
    }
    if (destination === "EXIT") {
      this.exitToWorldSelect(session);
      return;
    }
    const colon = destination.indexOf(":");
    const worldName = colon >= 0 ? destination.slice(0, colon) : destination;
    const doorId = colon >= 0 ? destination.slice(colon + 1) : "";
    if (!worldName) {
      const world = session.world;
      if (!world) return;
      const spawn = this.findDoorPixelById(world, doorId) ?? this.findMainDoorPixel(world);
      this.warpWithinWorld(session, spawn.x, spawn.y);
      return;
    }
    this.joinWorld(session, worldName, { doorId, entrySfx: "audio/door_open.wav", fromDoor: true });
  }

  /** First door (or portal) in `world` whose saved Door ID matches, in pixels. */
  public findDoorPixelById(world: WorldInstance, doorId: string): { x: number; y: number } | null {
    const id = String(doorId || "").trim().toUpperCase();
    if (!id) return null;
    for (let i = 0; i < world.tiles.length; i++) {
      const tile = world.tiles[i];
      if (!tile || !tile.fg) continue;
      // AstroVerse server_pool.h:1031/15898 accepts the white door, every DOOR/PORTAL and
      // the path_marker sign items (Path Marker, Carnival Landing, Objective Marker,
      // Gruesome Marker). Marker IDs live in the sign extra (BaseServer.h:3868 + DialogReturn
      // sign_text), so both tile extras are checked here.
      const def = this.itemsDb.get(tile.fg);
      const isMarker = def?.isPathMarker === true;
      if (tile.fg !== 6 && !isMarker && !def?.isDoor) continue;
      const extra = tile.extra;
      if (!extra) continue;
      const savedId =
        extra.kind === "door" ? String(extra.id || "")
        : extra.kind === "sign" && isMarker ? String(extra.id || "")
        : "";
      if (savedId.trim().toUpperCase() === id) {
        return { x: (i % world.width) * 32, y: Math.floor(i / world.width) * 32 };
      }
    }
    return null;
  }

  /**
   * Teleport inside the current world without reloading it: AstroVerse WorldInfo.h:17151-17175
   * (door already in this world) with the 250 ms door delay used by server_pool.h:1209.
   *   OnSetFreezeState(netID, 250, 1) -> OnSetPos(250) -> Positioned(door_open.wav, 250)
   *   -> OnZoomCamera(250) -> OnSetFreezeState(netID, 250, 0)
   * Freeze state 1 is the plain "frozen" value; state 2 is the world-loading freeze and
   * leaves the client's "Entering world" box on screen, so it must never be used here.
   */
  public warpWithinWorld(session: PlayerSession, x: number, y: number): void {
    const world = session.world;
    if (!world) return;
    console.log(`[door] warp ${session.account.name} @${world.name} -> ${Math.floor(x / 32)},${Math.floor(y / 32)}`);
    session.x = x;
    session.y = y;
 // A door warp is a legitimate teleport: move the anticheat baseline with it and
 // leave movement unchecked for a moment, otherwise the first packet after the
 // OnSetPos gets rewound as a noclip teleport.
 session.lastSafeX = x;
 session.lastSafeY = y;
 session.warpUntil = Date.now() + 1500;
 session.doorGraceUntil = Date.now() + 1200;
    const netId = session.netId;
    const doorDelay = 250;
    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 1 }], netId, doorDelay), true);
    session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x, y }], netId, doorDelay), true);
     // Sound already played by useDoorTile; a second packet doubled it.
    session.peer.sendPacket(0, makeVariantPacket(["OnZoomCamera", { type: "f32", value: 10000 }, { type: "i32", value: 1000 }], -1, doorDelay), true);
    for (const p of world.peers) {
      if (p === session) continue;
      p.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x, y }], netId), true);
    }
    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", { type: "i32", value: 0 }], netId, doorDelay), true);
  }

  public moveToWorld(session: PlayerSession, world: WorldInstance, x: number, y: number): void {
    if (!isPlayableWorldName(world.name)) return;
    this.leaveCurrentWorld(session);
    this.enterWorldAtPixel(session, world, x, y, "audio/teleport.wav", false);
  }

  private enterWorldAtPixel(
    session: PlayerSession,
    world: WorldInstance,
    x: number,
    y: number,
    entrySfx: string,
    announceEntry: boolean
  ): void {
    // Relog / reconnect that raced the disconnect broadcast can leave an older session
    // of the same account standing in a world. That duplicate is what players saw as a
    // second avatar of themselves; evict it (and tell the world it left) before joining.
    for (const other of Array.from(this.sessions)) {
      if (other === session || other.account.userId !== session.account.userId) continue;
      const otherWorld = other.world;
      if (otherWorld) {
        otherWorld.peers.delete(other);
        other.world = null;
        broadcastOnRemove(otherWorld, other);
        notifyRenderWorldDirty(otherWorld.name, other.account.userId);
      }
      this.sessions.delete(other);
    }
    session.world = world;
    session.hp = 100;
    session.lastHazardHitAt = 0;
    session.lastHazardRegenAt = 0;
    session.respawnUntil = 0;
    session.respawnGeneration = (session.respawnGeneration || 0) + 1;
    session.x = x;
    session.y = y;
    session.netId = this.nextNetId++;
    world.peers.add(session);
    console.log(`[door] enter ${session.account.name} @${world.name} netId=${session.netId} px=${x},${y} sfx=${entrySfx}`);
  traceMark(`ENTER ${session.account.name} @${world.name} netId=${session.netId} px=${x},${y}`);
    refreshLocalDiscordRpc(this);

    // Record in recentWorlds
    session.account.recentWorlds = [
      world.name,
      ...(session.account.recentWorlds || []).filter((n) => n !== world.name),
    ].slice(0, 8);

    // Saved drops ride INSIDE the map packet (dense uid = index + 1, lastObjectUid = drop count),
    // exactly like the reference snapshot builds it. No spawn packet is replayed afterwards, so
    // the piles exist the moment the world finishes loading and the native "just dropped"
    // animation / object_spawn2.wav never plays on join.
    // Freeze each pile's position in the map table this client is about to parse: the client
    // numbers map-created piles as (prefix << 16) | (position + 1), and every later collect /
    // modify / remove packet has to speak that same number (see dropUidForPeer).
    session.dropMapIndex = new Map(world.objects.map((o, i) => [o.uid, i]));
    session.dropUidAlias = undefined;
    session.dropUidPrefix = undefined;
    session.takenDropUids = undefined;
    session.peer.sendPacket(
      0,
      makeWorldMapPacket(
        world.name,
        world.width,
        world.height,
        world.tiles,
        // Saved drops travel inside the map itself: the client creates them with the world and
        // they are painted by the drop pass with a zero timer, i.e. already lying on the floor
        // (no spawn packet, no object_spawn2.wav, no pop-in).
        world.objects,
        world.lastObjectUid,
        world.weatherId,
        Date.now()
      ),
      true
    );
    console.log(`[enter] map sent @${world.name} ${world.width}x${world.height} tiles=${world.tiles.length} objects=${world.objects.length}`);
    // No drop packets on join: the map table above carries them, so nothing is re-spawned and
    // the native drop animation / object_spawn2.wav never fires when a world loads.
    // The emscripten client applies OnSetClothing by toggling the inventory slot's equip
    // bit that the inventory packet just wrote. In the same tick the inventory is still
    // unparsed, so every slot is dropped and the avatar renders naked (bald + white skin)
    // even though the account owns the clothes. Stage the state burst one frame later.
    // The client parses the map packet asynchronously. Spawning the avatar in the
    // same frame makes its de-dupe path call Remove() on an entity that does not
    // exist yet ("Unable to find entity to remove"), which on slower machines
    // escalates to a fatal C++ exception and drops the player out of the world.
    // Let the world finish loading, then spawn and only afterwards sync state.
    console.log(`[diag] enter ${session.account.name} world=${world.name} netId=${session.netId} pos=${Math.floor(session.x)},${Math.floor(session.y)}`);
 const spawnAfterMap = setTimeout(() => {
      if (session.world !== world) return;
      console.log(`[enter] spawn tick @${world.name}`);
      OnSpawn(session, session, true);
      console.log(`[door] spawn sent ${session.account.name} @${world.name}`);
      this.sendInventory(session, false);
      this.syncWorldPeersForJoiner(session);
      const stateAfterSpawn = setTimeout(() => {
        if (session.world !== world) return;
        // Broadcast all 10 clothing slots (0..9) + skinColor so invSlot->flags (0^1=1) and m_clothes[0..9] equip cleanly!
        broadcastSetClothing(world, session, this.itemsDb, false);
        this.schedulePostSpawnSkinSync(session, world, session.netId);
        OnSetBux(session);
        this.sendCharacterState(session);
        // Play the entry door sound at the joiner's avatar for everyone (incl.
        // self); the avatar exists by now so the netId resolves.
        if (!session.invis) broadcastPositionedSfx(world, session.netId, entrySfx, 250, session);
        // The web client resolves clothing icons from the inventory packet, which it
        // parses lazily. On slow machines the first OnSetClothing lands before the
        // slots exist, so the avatar stays white/bald until something forces a redraw.
        // Re-send inventory + clothing once more after the client settles: the same
        // packets are idempotent, they only re-equip what the account already owns.
        const lateClothingSync = setTimeout(() => {
          if (session.world !== world) return;
          // Clothing only: re-sending the whole inventory here meant the client
          // parsed the item list a second time mid-stand, which froze the frame.
          session.peer.sendPacket(0, buildSetClothingPacket(session, this.itemsDb, false), true);
        }, 260);
        if (lateClothingSync.unref) lateClothingSync.unref();
      }, 80);
      if (stateAfterSpawn.unref) stateAfterSpawn.unref();
    }, 80);
    if (spawnAfterMap.unref) spawnAfterMap.unref();
    // Gates, doors, jammers and weather machines keep their open bit on the tile, but the
    // client only re-reads that bit from a tile update, so replay every open tile right
    // after spawn (otherwise a gate looks shut again after relog even though world data has it open).
    session.pendingOpenTileReplay = true;
    setTimeout(() => {
      if (session.world !== world || !session.pendingOpenTileReplay) return;
      session.pendingOpenTileReplay = false;
      try {
        replayOpenTileStates(session, world, Date.now());
      } catch {
        // Peer already gone; the next map load carries the same tile flags anyway.
      }
    }, 1500);
    // The client can finish loading the world map after the first replay, and it drops tile
    // updates for tiles far away. Keep re-sending the open tiles around the player for a few
    // seconds so a gate the player walks up to is always rendered in its saved state.
    let ticks = 0;
    const syncTimer = setInterval(() => {
      ticks++;
      if (session.world !== world || ticks > 12) {
        clearInterval(syncTimer);
        return;
      }
      try {
        replayOpenTileStates(session, world, Date.now(), 18);
      } catch {
        clearInterval(syncTimer);
      }
    }, 700);
    if (syncTimer.unref) syncTimer.unref();
    const hudAfterState = setTimeout(() => {
      if (session.world !== world) return;
      sendSidebarHudState(this, session);
    }, 500);
    if (hudAfterState.unref) hudAfterState.unref();
    if (session.account.billboard?.show && session.account.billboard.itemId) {
      broadcastBillboardChange(world, session);
    }
    for (const p of world.peers) {
      if (p !== session && p.account.billboard?.show && p.account.billboard.itemId) {
        OnBillboardChange(session, p);
      }
    }
    logCctvEvent(world, session, "entered");
    // The entry door sound is queued from inside the staged spawn callback so its
    // netId always resolves against a spawned avatar.
    for (const peer of world.peers) recordProgress(this, peer, undefined, 0);

    if (announceEntry && !isHiddenStaff(session) && !session.invis) {
      const owner = world.ownerUserId ? this.findAccountByUserId(world.ownerUserId) : undefined;
      const worldMods: string[] = [];
      let hasJam226 = false;
      let hasJam1276 = false;
      let hasJam1278 = false;
      let hasJam4884 = false;
      let hasJam4992 = false;
      for (const t of world.tiles) {
        if ((t.flags & TILE_FLAG_OPEN) === 0) continue;
        if (t.fg === 226) hasJam226 = true;
        else if (t.fg === 1276) hasJam1276 = true;
        else if (t.fg === 1278) hasJam1278 = true;
        else if (t.fg === 4884) hasJam4884 = true;
        else if (t.fg === 4992) hasJam4992 = true;
      }
      if (hasJam226) worldMods.push("`4JAMMED``");
      if (hasJam1276) worldMods.push("`2NOPUNCH``");
      if (hasJam1278) worldMods.push("`2IMMUNE``");
      if (hasJam4884) worldMods.push("`2NOWAR``");
      if (hasJam4992) worldMods.push("`2ANTIGRAVITY``");
      if (world.disableMusicBlocks) worldMods.push("`6NOMUSIC``");
      if (world.royalSilence) worldMods.push("`6SILENCED``");
      if (world.royalRainbows) worldMods.push("`6RAINBOWS``");
      if (world.entryLevel && world.entryLevel > 0) worldMods.push(`\`2LVL ${world.entryLevel}\`\``);
      if (world.worldCategory) worldMods.push(`\`6${world.worldCategory}\`\``);

      const modsText = worldMods.length > 0 ? `\`0[\`\`${worldMods.join(", ")}\`0]\`\` ` : "";
      const otherCount = world.peers.size - 1;
      OnConsoleMessage(
        session,
        `World \`w${world.name}\`\` ${modsText}entered.  There are \`w${otherCount}\`\` other people here, \`w${this.sessions.size}\`\` online.`
      );

      if (world.xenonite?.enabled) {
        const x = world.xenonite;
        const xText =
          "Xenonite has changed everyone's powers!" +
          (x.doubleJump === 1 ? " `2Double Jump granted!``" : x.doubleJump === 2 ? " `6Double Jump blocked!``" : "") +
          (x.highJump === 1 ? " `2High Jump granted!``" : x.highJump === 2 ? " `6High Jump blocked!``" : "") +
          (x.heatResist === 1 ? " `2Heat Resist granted!``" : "") +
          (x.strongPunch === 1 ? " `2Strong Punch granted!``" : x.strongPunch === 2 ? " `6Strong Punch blocked!``" : "") +
          (x.speedy === 1 ? " `2Super Speed granted!``" : x.speedy === 2 ? " `6Super Speed blocked!``" : "") +
          (x.longPunch === 1 ? " `2Long Punch granted!``" : x.longPunch === 2 ? " `6Long Punch blocked!``" : "") +
          (x.longBuild === 1 ? " `2Long Build granted!``" : x.longBuild === 2 ? " `6Long Build blocked!``" : "");
        OnConsoleMessage(session, xText);
        OnTalkBubble(session, session.netId, xText, 0, true);
      }

      if (owner) {
        OnConsoleMessage(session, `[\`w${world.name}\`\` World Locked by \`2${owner.name}\`\`]`);
      }

      const enterMsg = `\`5<\`w${session.account.name}\`\` entered, \`w${otherCount}\`\` others here>\`\``;
      for (const peer of world.peers) {
        if (peer !== session) {
          if (otherCount >= 1 && otherCount <= 14) {
            OnTalkBubble(peer, session.netId, enterMsg, 1, false);
          }
          OnConsoleMessage(peer, enterMsg);
        }
      }

      if (session.account.inventory.some((s) => s.itemId === 5640 && s.count > 0)) {
        const worldKey = world.name.toUpperCase();
        const saved = session.account.magplantLinks?.[worldKey];
        let targetRemote: { x: number; y: number; itemId: number } | null = null;
        if (saved && saved.x >= 0 && saved.x < world.width && saved.y >= 0 && saved.y < world.height) {
          const st = world.tiles[saved.y * world.width + saved.x];
          if (st?.fg === 5638 && st.extra?.kind === "sucker" && st.extra.itemId > 0) {
            targetRemote = { x: saved.x, y: saved.y, itemId: st.extra.itemId };
          }
        }
        if (!targetRemote) {
          let fallbackActive: { x: number; y: number; itemId: number } | null = null;
          for (let ty = 0; ty < world.height; ty++) {
            for (let tx = 0; tx < world.width; tx++) {
              const mt = world.tiles[ty * world.width + tx];
              if (mt.fg === 5638 && mt.extra?.kind === "sucker" && mt.extra.itemId > 0 && mt.extra.magnetron) {
                const candidate = { x: tx, y: ty, itemId: mt.extra.itemId };
                if (mt.extra.count > 0) {
                  targetRemote = candidate;
                  break;
                }
                if (!fallbackActive) fallbackActive = candidate;
              }
            }
            if (targetRemote) break;
          }
          if (!targetRemote) targetRemote = fallbackActive;
        }
        if (targetRemote) {
          session.magplantRemote = targetRemote;
          const expectedNetId = session.netId;
          const sendPlanterSync = () => {
            if (
              session.world !== world ||
              session.netId !== expectedNetId ||
              !this.sessions.has(session) ||
              !session.magplantRemote
            ) {
              return;
            }
            const { x: rx, y: ry, itemId: rItem } = session.magplantRemote;
            sendPlanterActivated(session, rItem, rx, ry);
          };
          sendPlanterSync();
          // Re-send after OnSpawn finishes creating the local NetAvatar in client memory.
          for (const delay of [200, 800]) {
            const timer = setTimeout(sendPlanterSync, delay);
            if (timer.unref) timer.unref();
          }
        }
      }
    }
  }

  public leaveCurrentWorld(session: PlayerSession): void {
    cancelTrade(session, "Trade cancelled: player left the world.");
    const world = session.world;
    if (!world) return;
    logCctvEvent(world, session, "left");
    // Door shut plays at the leaver's avatar for everyone still in the world.
    broadcastPositionedSfx(world, session.netId, "audio/door_shut.wav");
    session.pullGeneration=(session.pullGeneration||0)+1; session.pullUntil=0; session.pullImmuneUntil=0;
    // Checkpoint respawn only exists while the player stays in the world that set it.
    if (session.account.spawnWorld === world.name) {
      session.account.spawnWorld = undefined;
      session.account.spawnX = undefined;
      session.account.spawnY = undefined;
    }
    session.checkpointWorld = undefined;
    session.checkpointX = undefined;
    session.checkpointY = undefined;
    session.brb = false;
    session.iconState = 0;
    session.lastIconStatePacket = undefined;
    if (session.magplantRemote) {
      clearSessionMagplantLink(session, undefined, false);
    }
    // Magplant 5000 Remote (5640) is a temporary per-world item: remove it whenever leaving a world.
    let removedRemote = 0;
    for (let i = session.account.inventory.length - 1; i >= 0; i--) {
      if (session.account.inventory[i].itemId === 5640) {
        removedRemote += session.account.inventory[i].count;
        session.account.inventory.splice(i, 1);
      }
    }
    if (removedRemote > 0) {
      this.dirty = true;
      session.peer.sendPacket(0, makeModifyInventoryPacket(5640, 0, removedRemote), true);
    }
    world.peers.delete(session);
    session.world = null;
    refreshLocalDiscordRpc(this);
    broadcastOnRemove(world, session);
    notifyRenderWorldDirty(world.name, session.account.userId);
    for (const other of world.peers) {
      if (!canSeePlayer(other, session)) continue;
      OnConsoleMessage(
        other,
        `\`5< \`w${session.account.name}\`5 left, \`w${world.peers.size}\`5 others here >\`\``
      );
    }
  }

  public respawnPlayer(session: PlayerSession, isSpike = false): void {
    cancelTrade(session);
    const world = session.world;
    if (!world || (session.respawnUntil && Date.now() < session.respawnUntil)) return;
    console.log(`[respawn] ${session.account.name} @${world.name} px=${Math.floor(session.x)},${Math.floor(session.y)} spike=${isSpike}`);
    let spawn = this.findMainDoorPixel(world);
    const {spawnWorld, spawnX, spawnY} = session.account;
    if (spawnWorld === world.name && Number.isFinite(spawnX) && Number.isFinite(spawnY)) {
      const tx = Math.floor(spawnX! / 32), ty = Math.floor(spawnY! / 32);
      const savedTile = tx >= 0 && tx < world.width && ty >= 0 && ty < world.height ? world.tiles[ty * world.width + tx] : undefined;
      // Any actionType 27 checkpoint block keeps the player's saved respawn (AstroVerse
      // server_pool.h:927-946 sets it from BlockTypes::CHECKPOINT), not just one item id.
      if (savedTile && this.itemsDb.get(savedTile.fg)?.isCheckpoint) spawn = {x: spawnX!, y: spawnY!};
    }
    const netId = session.netId;
    session.x = spawn.x; session.y = spawn.y;
    session.hp = 100;
    session.lastHazardHitAt = 0;
    session.lastHazardRegenAt = 0;
    session.respawnUntil = Date.now() + 1000;
    session.doorGraceUntil = Date.now() + 1500;
    const generation = session.respawnGeneration = (session.respawnGeneration || 0) + 1;
    const valid = () => session.world === world && session.netId === netId && session.respawnGeneration === generation && this.sessions.has(session);
    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", {type:"i32",value:2}], netId), true);
    const respawnPos = makeVariantPacket(["SetRespawnPos", {type:"i32",value:Math.floor(spawn.y / 32) * world.width + Math.floor(spawn.x / 32)}], netId);
    session.peer.sendPacket(0, respawnPos, true);
    // AstroVerse does not print a spike message and only sends OnKilled for a
    // regular death (respawn_spike passes kill=false). The position goes to the
    // dying peer; the teleport sound is broadcast to everyone in the world.
    if (!isSpike) session.peer.sendPacket(0, makeVariantPacket(["OnKilled"], netId), true);
    session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", {type:"vec2", x:spawn.x, y:spawn.y}], netId, 2000), true);
    for (const p of world.peers) p.peer.sendPacket(0, makeVariantPacket(["OnPlayPositioned", "audio/teleport.wav"], netId, 2020), true);
    session.peer.sendPacket(0, makeVariantPacket(["OnSetFreezeState", {type:"i32",value:0}], netId, 2000), true);
    setTimeout(() => {
      if (valid() && session.respawnUntil) session.respawnUntil = 0;
    }, 1000).unref();
  }

  /**
   * Re-sends this player's current world map without making them leave it (same netId).
   * A door that refuses entry leaves the client stuck on its "Entering world..." overlay;
   * only a completed world load takes that overlay away, so replay the map in place.
   */
  public resyncWorldToPlayer(session: PlayerSession): void {
    const world = session.world;
    if (!world) return;
    const netId = session.netId;
    session.peer.sendPacket(
      0,
      makeWorldMapPacket(world.name, world.width, world.height, world.tiles, world.objects, world.lastObjectUid, world.weatherId, Date.now()),
      true
    );
    setTimeout(() => {
      if (session.world !== world || session.netId !== netId) return;
      OnSpawn(session, session, true);
      this.sendInventory(session, false);
      this.syncWorldPeersForJoiner(session);
      broadcastSetClothing(world, session, this.itemsDb, false);
      this.schedulePostSpawnSkinSync(session, world, session.netId);
      OnSetBux(session);
      this.sendCharacterState(session);
      session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], netId), true);
      session.doorGraceUntil = Date.now() + 1200;
    }, 260).unref?.();
  }
  public sendCustomVariant(session: PlayerSession, fnName: string, ...args: string[]): void {
    session.peer.sendPacket(
      0,
      makeVariantPacket([fnName, ...args], session.netId),
      true,
      false
    );
  }
}
