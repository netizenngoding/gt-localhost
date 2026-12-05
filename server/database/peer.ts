import { GTPS3_PUNCH_EFFECTS } from '../playmods/gtps3-punch.generated';
import { equippedAbilities, hasRaymanFist } from '../playmods/equipment';
import { normalizeMods, activeMods, type TimedMod } from "../playmods/model";
import { isSuperSupporter } from "../progression/service";
import { normalizeProgression, type Progression } from "../progression/model";
import { normaliseTitleState, type TitleState } from "../titles/catalog";
import { staffInteractionReach } from "../ranks/interaction";
import { hasPermission } from "../ranks";
import type { RankId } from "../ranks/definitions";
import type { ENetServerPeer } from "../network/enet";
import {
  CHAR_STATE_DOUBLE_JUMP,
  CHAR_STATE_NOCLIP,
  makeVariantPacket,
  type CharacterStateParams,
  type InventorySlot,
} from "../proton/packet";
import { DEFAULT_SKIN_COLOR } from "../tools/string";
import { packEyeDye } from "../gamePacket/dye-color";
import type { ItemDatabase } from "./items";
import type { WorldInstance } from "./world";

export const STARTER_KIT: Array<[number, number]> = [
  [242, 5],   // World Lock
  [1796, 2],  // Diamond Lock
  [7188, 1],  // Blue Gem Lock
  [48, 1],    // Jeans / Shirt
  [98, 1],    // Pickaxe
  [5480, 1],  // Rayman's Fist
  [2, 200],   // Dirt
  [14, 100],  // Cave Background
  [20, 10],   // Sign
];

export const KIT_COOLDOWN_MS = 30 * 60 * 1000;

export const STORE_IDS: number[] = [
  242, 1796, 7188, 202, 204, 206, 98, 5480, 932, 934, 946, 984,
  68, 48, 50, 86, 138, 146, 312, 334, 678, 758, 1460, 1784, 3106,
  2, 4, 10, 12, 14, 16, 20, 34, 102, 182, 566, 720,
];

export const LOCK_CHAIN: number[] = [202, 204, 206, 242, 1796, 7188];

export interface BillboardState {
  itemId: number;
  show: boolean;
  buying: boolean;
  priceWl: number;
  perItem: boolean;
}

export interface MailMessage {
  id: string;
  sender: string;
  subject: string;
  body: string;
  createdAt: number;
  expiresAt?: number;
  read: boolean;
  claimed: boolean;
  iconItemId?: number;
  iconUrl?: string;
  rewardGems?: number;
  rewardItemId?: number;
  rewardItemCount?: number;
}

export interface PlayerAccount {
  progression?: Progression;
  playmods?: TimedMod[];
  userId: number;
  name: string;
  isGuest: boolean;
  growId: string;
  passwordHash: string;
  deviceKey: string;
  gems: number;
  skinColor: number;
  flag: string;
  moderator: boolean;
  rank?: RankId;
  banned: boolean;
  /** Device (RID) ban: every login from this account's deviceKey is refused. */
  ridBanned?: boolean;
  backpackSize: number;
  inventory: InventorySlot[];
  unavailableInventory?: InventorySlot[];
  recentWorlds: string[];
  billboard: BillboardState;
  friendIds?: number[];
  /** Per-friend flags, keyed by userId: AstroVerse keeps mute / trade-block / last seen. */
  friendMeta?: Record<string, { mute?: boolean; blockTrade?: boolean; lastSeen?: number }>;
  /** Incoming friend requests (userId) waiting for this account to accept. */
  pendingFriendIds?: number[];
  /** Ignore list (userId). */
  ignoredIds?: number[];
  /** Friend Options: share your current world with friends. */
  showLocation?: boolean;
  /** Friend Options: show friend online/offline notifications. */
  showFriendNotifications?: boolean;
  lastDailyReward?: number;
  /** Epoch ms of the last world entry; shown in lock punch info. */
  lastSeen?: number;
  personalNote?: string;
  borderColor?: string;
  bgColor?: string;
  tradeHistory?: string[];
  homeWorld?: string;
  lastKitClaim?: number;
  spawnWorld?: string;
  spawnX?: number;
  spawnY?: number;
  hairColor?: number;
  eyeColor?: number;
  pupilColor?: number;
  /** AstroVerse titles: staff-granted ids plus the equipped ids. */
  titles?: TitleState;
  lastDailyQuestDay?: number;
  dungeonScrolls?: number;
  dungeonScrollUpdatedAt?: number;
  dungeonPoints?: number;
  dungeonPassUntil?: number;
  dungeonChallengeDay?: number;
  dungeonChallenges?: Record<string, { progress: number; claimed: boolean }>;
  piggybankGems?: number;
  mailbox?: MailMessage[];
  nickname?: string;
  backpackLevel?: number;
  storedItems?: Array<{ itemId: number; count: number }>;
  magplantLinks?: Record<string, { x: number; y: number }>;
  discordId?: string;
  discordName?: string;
  discordLinkedAt?: number;
  discordLinkCode?: string;
  discordLinkExpires?: number;
  discordKnownDevices?: string[];
  discordLastIp?: string;
  discordLastVerifiedAt?: number;
  /** Announcement message posted when the account was first linked. */
  discordLinkMessageId?: string;
  /** One-time Discord first-link reward already granted. */
  discordFirstLinkRewarded?: boolean;
  /** Last active pose / chat-expression / facing direction for /renderworld owner bar. */
  lastEmotePose?: number;
  lastEmoteChatExpr?: number;
  lastFacingLeft?: boolean;
}

/** Every live session on the server; names are broadcast through this so a
 *  name change reaches every viewer in every world instantly (no relog). */
export const liveSessions = new Set<PlayerSession>();

export interface PendingTradeOffer {
  role: "offering" | "awaiting";
  fromNetId: number;
  toNetId: number;
  itemId?: number;
}

export interface PlayerSession {
  peer: ENetServerPeer;
  enteredGame?: boolean;
  chatTimestamps?: number[];
  lastInfectPunchAt?: number;
  hp?: number;
  lastHazardHitAt?: number;
  lastHazardRegenAt?: number;
  respawnUntil?: number;
  respawnGeneration?: number;
  pullGeneration?: number;
  pullUntil?: number;
  pullImmuneUntil?: number;
  /** Access offers waiting for THIS player to accept: giver netId + lock tile. */
  accessOffers?: Array<{ giverNetId: number; x: number; y: number }>;
  /** Friend ids selected in the Edit Friends dialog. */
  pendingFriendSelection?: number[];
  /** Last friend opened in the friend info dialog. */
  lastFriendEdit?: number;
  lastFindItemIds?: number[];
  findSelectedItemIds?: number[];
  activeEmotePoseUntil?: number;
  account: PlayerAccount;
  netId: number;
  world: WorldInstance | null;
  x: number;
  y: number;
  facingLeft: boolean;
  mstate: number;
  smstate: number;
  iconState?: number;
  brb?: boolean;
  radio?: boolean;
  lastMsg?: string;
  lastMsgWorld?: string;
  lastIconStatePacket?: Buffer;
  cheats: {
    noclip: boolean;
    speed: boolean;
    fly: boolean;
  };
  pendingEditTile: { x: number; y: number } | null;
  /** Tile of the open Password Door (762) password dialog. */
  pendingDoorTile?: { x: number; y: number } | null;
  /** Target of an open /grole dialog. */
  pendingRoleTarget?: number;
  pendingTradeOffer: PendingTradeOffer | null;
  lastItemSearchQuery: string;
  fishing?: { baitId: number; tx: number; ty: number; startedAt: number; biteAt: number } | null;
  lastGeigerPingAt?: number;
  /** Set on world join; the first movement packet replays every open tile (gates, doors, jammers). */
  pendingOpenTileReplay?: boolean;
  magplantRemote?: { x: number; y: number; itemId: number } | null;
  lastLockeItem?: number;
  /** Last movement packet position whose tile was not solid (anticheat rewind target). */
  lastSafeX?: number;
  lastSafeY?: number;
 /** Door warp grace: movement checks pause while the client settles after OnSetPos. */
 warpUntil?: number;
 /** Doors stay inert right after entering/warping/respawning so the client does not re-enter the world under itself. */
 doorGraceUntil?: number;
  /** Checkpoint respawn point for THIS world only; cleared when the player leaves it. */
  checkpointWorld?: string;
  checkpointX?: number;
  checkpointY?: number;
  lastWrenchX?: number;
  lastWrenchY?: number;
  lastWrenchB?: number;
  lastChoosenItem?: number;
  lastChoosenNr?: number;
  /**
   * Ground piles the client numbers itself: server drop uid -> the uid this client
   * actually uses for that pile (Growtopia numbers piles spawned after a join as
   * (map object count << 16) | sequence). Collect/remove packets must speak the
   * client's uid, so every outgoing pile packet is translated through this map.
   */
  dropUidAlias?: Map<number, number>;
  /**
   * Server drop uid -> position in the world map table this client received. The client
   * numbers map-created piles as `(prefix << 16) | (index + 1)`; the position is frozen at
   * map-send time, so removals keep resolving even after the server array shifts.
   */
  dropMapIndex?: Map<number, number>;
  /** High 16 bits this client uses for map-created piles (learned from a take request). */
  dropUidPrefix?: number;
  /** Client pile uids this peer already received a collect for (stale take repeats). */
  takenDropUids?: Set<number>;
  invis?: boolean;
  /** Guards queued /invis timelines against world/relogin races. */
  invisEpoch?: number;
}

/**
 * Outgoing pile packets must carry the uid the receiving client knows for that pile.
 * Piles the client numbered itself are translated through dropUidAlias; piles that
 * arrived with the world map are addressed as (prefix << 16) | (mapIndex + 1) once that
 * client's prefix is known. Falls back to the canonical server uid.
 */
export function dropUidForPeer(peer: PlayerSession, serverUid: number): number {
  const alias = peer.dropUidAlias?.get(serverUid);
  if (alias !== undefined) return alias;
  const pos = peer.dropMapIndex?.get(serverUid);
  if (pos !== undefined && peer.dropUidPrefix !== undefined) {
    return ((peer.dropUidPrefix << 16) | (pos + 1)) >>> 0;
  }
  return serverUid;
}

export type TenClothingSlots = [
  number, number, number, number, number,
  number, number, number, number, number
];

export function createStarterInventory(): InventorySlot[] {
  return [
    { itemId: 18, count: 1, equipped: false },
    { itemId: 32, count: 1, equipped: false },
  ];
}

export function normalizeAccount(raw: Partial<PlayerAccount> & { userId: number; name: string }): PlayerAccount {
  const inv: InventorySlot[] = Array.isArray(raw.inventory)
    ? raw.inventory
        .filter((s) => s && typeof s.itemId === "number" && s.count > 0 && s.itemId !== 6)
        .map((s) => ({
          itemId: s.itemId,
          count: Math.min(200, Math.max(1, Math.floor(s.count))),
          equipped: !!s.equipped,
        }))
    : createStarterInventory();

  for (const baseId of [18, 32]) {
    if (!inv.some((s) => s.itemId === baseId)) {
      inv.unshift({ itemId: baseId, count: 1, equipped: false });
    }
  }

  const hasGrowId = typeof raw.growId === "string" && raw.growId.length > 0
    ? true
    : raw.isGuest === false;

  return {
    progression: normalizeProgression(raw.progression),
    playmods: normalizeMods(raw.playmods),
    userId: raw.userId,
    name: raw.name,
    isGuest: !hasGrowId,
    growId: hasGrowId ? (raw.growId || raw.name) : "",
    passwordHash: typeof raw.passwordHash === "string" ? raw.passwordHash : "",
    deviceKey: typeof raw.deviceKey === "string" ? raw.deviceKey : "",
    gems: typeof raw.gems === "number" ? raw.gems : 0,
    skinColor: typeof raw.skinColor === "number" ? raw.skinColor >>> 0 : DEFAULT_SKIN_COLOR,
    flag: typeof raw.flag === "string" && raw.flag.length >= 2 ? raw.flag : "id",
    moderator: typeof raw.rank === "string" && raw.rank !== "player",
    rank: typeof raw.rank === "string" && /^[a-z0-9_]{1,24}$/.test(raw.rank) ? raw.rank : "player",
    banned: !!raw.banned,
    ridBanned: !!raw.ridBanned,
    backpackSize: typeof raw.backpackSize === "number" && Number.isSafeInteger(raw.backpackSize) && raw.backpackSize >= 16 ? Math.min(396, raw.backpackSize) : 16,
    inventory: inv,
    // Retain disabled/unknown inventory separately so a save never destroys it.
    unavailableInventory: Array.isArray(raw.unavailableInventory)
      ? raw.unavailableInventory.filter(s => s && Number.isSafeInteger(s.itemId) && s.itemId > 0 && Number.isSafeInteger(s.count) && s.count > 0)
          .map(s => ({ itemId: s.itemId, count: Math.min(200, s.count), equipped: !!s.equipped }))
      : [],
    recentWorlds: Array.isArray(raw.recentWorlds) ? raw.recentWorlds.slice(0, 8) : ["START"],
    friendIds: Array.isArray(raw.friendIds) ? [...new Set(raw.friendIds.filter(id => Number.isSafeInteger(id) && id > 0 && id !== raw.userId))].slice(0,200) : [],
    friendMeta: raw.friendMeta && typeof raw.friendMeta === 'object' ? Object.fromEntries(Object.entries(raw.friendMeta as Record<string, unknown>).filter(([,v]) => v && typeof v === 'object').map(([k,v]) => [String(k), { mute: !!(v as Record<string, unknown>).mute, blockTrade: !!(v as Record<string, unknown>).blockTrade, lastSeen: Number((v as Record<string, unknown>).lastSeen) || 0 }])) : {},
    pendingFriendIds: Array.isArray(raw.pendingFriendIds) ? [...new Set(raw.pendingFriendIds.filter(id => Number.isSafeInteger(id) && id > 0))].slice(0,200) : [],
    ignoredIds: Array.isArray(raw.ignoredIds) ? [...new Set(raw.ignoredIds.filter(id => Number.isSafeInteger(id) && id > 0))].slice(0,200) : [],
    showLocation: raw.showLocation === undefined ? true : !!raw.showLocation,
    showFriendNotifications: raw.showFriendNotifications === undefined ? true : !!raw.showFriendNotifications,
    personalNote: typeof raw.personalNote==='string' ? raw.personalNote.replace(/[|\r\n\0]/g,' ').slice(0,128) : '',
    borderColor: typeof raw.borderColor==='string' && /^[0-9]{1,3}(,[0-9]{1,3}){3}$/.test(raw.borderColor) ? raw.borderColor : (raw.borderColor === 'Default' ? 'Default' : ''),
    bgColor: typeof raw.bgColor==='string' && /^[0-9]{1,3}(,[0-9]{1,3}){3}$/.test(raw.bgColor) ? raw.bgColor : '',
    tradeHistory: Array.isArray(raw.tradeHistory) ? raw.tradeHistory.filter((x: unknown) => typeof x === 'string').slice(-40).map((x: string) => x.replace(/[|\r\n\0]/g,' ').slice(0,120)) : [],
    billboard: raw.billboard ?? { itemId: 0, show: false, buying: false, priceWl: 1, perItem: true },
    lastKitClaim: raw.lastKitClaim,
    lastDailyReward: typeof raw.lastDailyReward === "number" ? raw.lastDailyReward : undefined,
    lastDailyQuestDay: typeof raw.lastDailyQuestDay === "number" ? raw.lastDailyQuestDay : undefined,
    dungeonScrolls:
      typeof raw.dungeonScrolls === "number" && Number.isFinite(raw.dungeonScrolls)
        ? Math.max(0, Math.min(20, Math.floor(raw.dungeonScrolls)))
        : 20,
    dungeonScrollUpdatedAt:
      typeof raw.dungeonScrollUpdatedAt === "number" && Number.isFinite(raw.dungeonScrollUpdatedAt)
        ? raw.dungeonScrollUpdatedAt
        : Date.now(),
    dungeonPoints:
      typeof raw.dungeonPoints === "number" && Number.isFinite(raw.dungeonPoints)
        ? Math.max(0, Math.floor(raw.dungeonPoints))
        : undefined,
    dungeonPassUntil:
      typeof raw.dungeonPassUntil === "number" && Number.isFinite(raw.dungeonPassUntil)
        ? raw.dungeonPassUntil
        : undefined,
    dungeonChallengeDay:
      typeof raw.dungeonChallengeDay === "number" && Number.isFinite(raw.dungeonChallengeDay)
        ? raw.dungeonChallengeDay
        : undefined,
    dungeonChallenges:
      raw.dungeonChallenges && typeof raw.dungeonChallenges === "object"
        ? Object.fromEntries(
            Object.entries(raw.dungeonChallenges as Record<string, unknown>)
              .filter(([k, v]) => /^[a-z0-9_]{1,40}$/i.test(k) && v && typeof v === "object")
              .map(([k, v]) => {
                const c = v as Record<string, unknown>;
                return [k, { progress: Math.max(0, Math.floor(Number(c.progress) || 0)), claimed: !!c.claimed }];
              })
          )
        : undefined,
    piggybankGems:
      typeof raw.piggybankGems === "number" && Number.isFinite(raw.piggybankGems)
        ? Math.max(0, Math.floor(raw.piggybankGems))
        : undefined,
    mailbox: Array.isArray(raw.mailbox)
      ? raw.mailbox
          .filter((m): m is MailMessage => !!m && typeof m === "object" && typeof m.id === "string" && typeof m.subject === "string")
          .slice(-40)
          .map((m) => ({
            id: String(m.id).slice(0, 36),
            sender: typeof m.sender === "string" ? m.sender.replace(/[|\r\n\0]/g, " ").slice(0, 32) : "Growtopia",
            subject: String(m.subject).replace(/[|\r\n\0]/g, " ").slice(0, 64),
            body: typeof m.body === "string" ? m.body.replace(/[|\r\n\0]/g, " ").slice(0, 360) : "",
            createdAt: typeof m.createdAt === "number" ? m.createdAt : Date.now(),
            expiresAt: typeof m.expiresAt === "number" && Number.isFinite(m.expiresAt) ? m.expiresAt : undefined,
            read: !!m.read,
            claimed: !!m.claimed,
            iconItemId: typeof m.iconItemId === "number" && m.iconItemId > 0 ? Math.floor(m.iconItemId) : undefined,
            iconUrl: typeof m.iconUrl === "string" && /^\/branding\/modern-ui\/[A-Za-z0-9_.-]+\.png$/.test(m.iconUrl) ? m.iconUrl : undefined,
            rewardGems: typeof m.rewardGems === "number" && m.rewardGems > 0 ? Math.floor(m.rewardGems) : undefined,
            rewardItemId: typeof m.rewardItemId === "number" && m.rewardItemId > 0 ? Math.floor(m.rewardItemId) : undefined,
            rewardItemCount: typeof m.rewardItemCount === "number" && m.rewardItemCount > 0 ? Math.min(200, Math.floor(m.rewardItemCount)) : undefined,
          }))
      : [],
    hairColor: typeof raw.hairColor === "number" ? raw.hairColor >>> 0 : undefined,
    eyeColor: typeof raw.eyeColor === "number" ? raw.eyeColor >>> 0 : undefined,
    pupilColor: typeof raw.pupilColor === "number" ? raw.pupilColor >>> 0 : undefined,
    titles: normaliseTitleState(raw.titles),
    lastSeen: typeof raw.lastSeen === "number" && Number.isFinite(raw.lastSeen) ? raw.lastSeen : undefined,
    // Checkpoint respawn is per-world/session only; never restored from disk.
 spawnWorld: undefined,
    spawnX: undefined,
    spawnY: undefined,
    nickname:
    typeof raw.nickname === "string"
      ? raw.nickname.replace(/[^A-Za-z0-9 _]/g, "").replace(/\s+/g, " ").trim().slice(0, 24) || undefined
      : undefined,
    backpackLevel: typeof raw.backpackLevel === "number" && raw.backpackLevel >= 1 ? Math.min(20, raw.backpackLevel) : 1,
    storedItems: Array.isArray(raw.storedItems)
      ? raw.storedItems.filter((s) => s && Number.isSafeInteger(s.itemId) && s.itemId > 0 && Number.isSafeInteger(s.count) && s.count > 0)
      : [],
    discordId: typeof raw.discordId === "string" && /^\d{5,32}$/.test(raw.discordId) ? raw.discordId : undefined,
    discordName: typeof raw.discordName === "string" ? raw.discordName.replace(/[|\r\n\0]/g, " ").slice(0, 40) : undefined,
    discordLinkedAt: typeof raw.discordLinkedAt === "number" && Number.isFinite(raw.discordLinkedAt) ? raw.discordLinkedAt : undefined,
    discordLinkCode: typeof raw.discordLinkCode === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(raw.discordLinkCode) ? raw.discordLinkCode : undefined,
    discordLinkExpires: typeof raw.discordLinkExpires === "number" && Number.isFinite(raw.discordLinkExpires) ? raw.discordLinkExpires : undefined,
    discordKnownDevices: Array.isArray(raw.discordKnownDevices)
      ? raw.discordKnownDevices.filter((v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 160).slice(-20)
      : [],
    discordLastIp: typeof raw.discordLastIp === "string" ? raw.discordLastIp.slice(0, 80) : undefined,
    discordLastVerifiedAt: typeof raw.discordLastVerifiedAt === "number" && Number.isFinite(raw.discordLastVerifiedAt) ? raw.discordLastVerifiedAt : undefined,
    discordFirstLinkRewarded: raw.discordFirstLinkRewarded === true ? true : undefined,
    lastEmotePose:
      typeof raw.lastEmotePose === "number" && Number.isInteger(raw.lastEmotePose) && raw.lastEmotePose > 0 && raw.lastEmotePose <= 64
        ? raw.lastEmotePose
        : undefined,
    lastEmoteChatExpr:
      typeof raw.lastEmoteChatExpr === "number" && Number.isInteger(raw.lastEmoteChatExpr) && raw.lastEmoteChatExpr > 0 && raw.lastEmoteChatExpr <= 255
        ? raw.lastEmoteChatExpr
        : undefined,
    lastFacingLeft: raw.lastFacingLeft === true ? true : undefined,
    magplantLinks:
      raw.magplantLinks && typeof raw.magplantLinks === "object"
        ? Object.fromEntries(
            Object.entries(raw.magplantLinks).filter(
              ([k, v]) =>
                typeof k === "string" &&
                k.length > 0 &&
                v &&
                Number.isSafeInteger(v.x) &&
                v.x >= 0 &&
                Number.isSafeInteger(v.y) &&
                v.y >= 0
            )
          )
        : undefined,
    // Quest / surgery state lives in extra fields (see quests/service.ts and
    // surgery/service.ts); without this pass-through a restart wipes them.
    ...(((raw as any).legendary && typeof (raw as any).legendary === "object") ? { legendary: (raw as any).legendary } : {}),
    ...(((raw as any).surgery && typeof (raw as any).surgery === "object") ? { surgery: (raw as any).surgery } : {}),
  };
}

export function sendPlanterActivated(session: PlayerSession, itemId: number, x: number, y: number): void {
  session.peer.sendPacket(
    0,
    makeVariantPacket(
      [
        "OnPlanterActivated",
        { type: "i32", value: itemId },
        { type: "i32", value: x },
        { type: "i32", value: y },
      ],
      -1
    ),
    true
  );
}

export function setSessionMagplantLink(
  session: PlayerSession,
  worldName: string,
  x: number,
  y: number,
  itemId: number
): void {
  session.magplantRemote = { x, y, itemId };
  if (!session.account.magplantLinks) session.account.magplantLinks = {};
  session.account.magplantLinks[worldName.toUpperCase()] = { x, y };
  sendPlanterActivated(session, itemId, x, y);
}

export function clearSessionMagplantLink(
  session: PlayerSession,
  worldName?: string,
  persistClear = true
): void {
  session.magplantRemote = null;
  if (persistClear && worldName && session.account.magplantLinks) {
    delete session.account.magplantLinks[worldName.toUpperCase()];
  }
  sendPlanterActivated(session, 0, 0, 0);
}

/**
 * Verified against ReGrowtopia-1.50.wasm Func #4579 @ 2068..2110 & Gurotopia SetClothing.cpp:
 * All 10 clothing slots (0=Hat, 1=Shirt, 2=Pants, 3=Feet, 4=Face, 5=Hand, 6=Back, 7=Hair, 8=Necklace, 9=Ances).
 * items.dat clothingType lines up 1:1 with these indices (e.g. 66 Top Hat = 0,
 * 6008 Intergalactic Warrior Hair = 7), so slot 0 is headwear and slot 7 is the
 * only slot Hair Dye may tint.
 */
export function getClothingVector(account: PlayerAccount, itemsDb: ItemDatabase): TenClothingSlots {
  const slots: TenClothingSlots = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const s of account.inventory) {
    if (!s.equipped || s.count <= 0) continue;
    const def = itemsDb.get(s.itemId);
    if (!def || !def.isClothing) continue;
    const cType = def.actionType === 107 ? 9 : def.clothingType;
    if (cType >= 0 && cType <= 9) {
      slots[cType] = s.itemId;
    }
  }
  return slots;
}

/** GT client invisibility mask: no hands (3) + no body (5) + extra hide (2). */
export const INVIS_STATE_BITS = (1 << 2) | (1 << 3) | (1 << 5);

export function buildCharacterStateForSession(
  session: PlayerSession,
  itemsDb: ItemDatabase
): CharacterStateParams {
    const c = session.cheats;
    let stateFlags = isSuperSupporter(session.account) && !session.account.progression?.hideStatus ? 1 << 24 : 0;
    let moveSpeed = 250.0;
    let gravity = 1000.0;
    let buildRangeTiles = 2;
    let punchRangeTiles = 2;
    let punchEffect = 0;

    const abilities = equippedAbilities(session.account);
    if (abilities.doubleJump.length) stateFlags |= CHAR_STATE_DOUBLE_JUMP;
    // GTPS3 World.h form_state(): Mark of Growganoth uses state bit 4.
    // No-Face is the face-slot item that hides eyes/mouth; verify client visual.
    if (session.account.inventory.some(v=>v.itemId===3774 && v.equipped && v.count>0)) stateFlags |= 1<<4;
    if (abilities.speedy.length) moveSpeed = 310.0;
    if (abilities.highJump.length) gravity = 700.0;
    // Hovering_Cloak items: the official client applies a hold-jump hover
    // modifier. The local server cannot see the held key, so it lowers gravity
    // while the cloak is equipped to reproduce the float.
    if (abilities.hover.length) gravity = Math.min(gravity, 500.0);
    // Ordinary punch range stacks up to two extra tiles. Ring of Range has
    // a separate owner-world rule and is deliberately absent from the table.
    const ringOfRange = session.account.inventory.some(i=>i.equipped && i.count>0 && i.itemId===11094);
    const ringBonus = ringOfRange ? (session.world?.ownerUserId === session.account.userId ? 3 : 1) : 0;
    const rangeCap = ringBonus === 3 ? 3 : 2;
    buildRangeTiles += Math.min(rangeCap, abilities.buildRange.length + ringBonus);
    punchRangeTiles += Math.min(rangeCap, abilities.punchRange.length + ringBonus);
    if (hasRaymanFist(session.account)) {
      punchRangeTiles = Math.max(punchRangeTiles, 10);
      // Punch animation is selected separately by the GTPS3 slot priority below.
    }
    // GTPS3 World.h update_clothes slot precedence: hand, neck, back, face,
    // hair, hat, feet, shirt, pants, ances. Numeric type values are items.dat.
    for (const clothingType of [5, 8, 6, 4, 7, 0, 3, 1, 2, 9]) {
      const slot = session.account.inventory.find(v => {
        if (!v.equipped || v.count <= 0) return false;
        const item = itemsDb.get(v.itemId);
        return !!item?.isClothing && (item.actionType === 107 ? 9 : item.clothingType) === clothingType && !!GTPS3_PUNCH_EFFECTS[v.itemId];
      });
      if (slot) { punchEffect = GTPS3_PUNCH_EFFECTS[slot.itemId]; break; }
    }

    for (const mod of activeMods(session.account)) {
      stateFlags |= mod.flags;
      if (mod.gravity!==undefined) gravity = mod.gravity;
      if (mod.speed!==undefined) moveSpeed = mod.speed;
    }
    // GTPS3 World.h update_clothes: infected movement speed.
    if (activeMods(session.account).some(m=>m.id==='gtps3-infected')) moveSpeed=(moveSpeed===420||moveSpeed===310||moveSpeed===325)?190:150;

    const xeno = session.world?.xenonite?.enabled ? session.world.xenonite : undefined;
    if (xeno) {
      if (xeno.doubleJump === 1) stateFlags |= CHAR_STATE_DOUBLE_JUMP;
      else if (xeno.doubleJump === 2) stateFlags &= ~CHAR_STATE_DOUBLE_JUMP;
      if (xeno.highJump === 1) gravity = Math.min(gravity, 700.0);
      else if (xeno.highJump === 2) gravity = Math.max(gravity, 1000.0);
      if (xeno.speedy === 1) moveSpeed = Math.max(moveSpeed, 310.0);
      else if (xeno.speedy === 2) moveSpeed = 250.0;
      if (xeno.longBuild === 1) buildRangeTiles = Math.max(buildRangeTiles, 4);
      else if (xeno.longBuild === 2) buildRangeTiles = 2;
      if (xeno.longPunch === 1) punchRangeTiles = Math.max(punchRangeTiles, 4);
      else if (xeno.longPunch === 2) punchRangeTiles = 2;
    }
    if (session.world?.tiles.some((t) => t.fg === 4992 && (t.flags & 0x0040) !== 0)) {
      gravity = Math.min(gravity, 400.0);
    }
    // GTPS3/GT client invisibility: no hands (bit 3) and no body (bit 5), so
    // the avatar renders as a pair of floating eyes exactly like GT.
    if (session.invis) stateFlags |= INVIS_STATE_BITS;
    if (c.noclip) stateFlags |= 1 << 0;
    if (c.speed) moveSpeed = 420.0;
    if (c.fly) {
      stateFlags |= 1 << 1;
      moveSpeed = 350.0;
      gravity = 600.0;
    }

    const staffReach = staffInteractionReach(session.account);
    if (staffReach !== null) {
      buildRangeTiles = staffReach;
      punchRangeTiles = staffReach;
    }


  // Native Func #4565 stores tank body +12 into NetAvatar+1692 and ignores body +44. The
  // patched client (client/dye-appearance.ts) reads +44 as the hair dye (AvatarRenderData+48,
  // the native hair tint slot the hair renderers already consume) and decodes +12 as the
  // packed eye dye word (eye whites + pupils). Colours ramp one native step per use, see
  // gamePacket/dye-color.ts.
  return {
    netId: session.netId,
    punchEffect,
    buildRangeTiles,
    punchRangeTiles,
    stateFlags,
    moveSpeed,
    gravity,
    eyeDye: packEyeDye(session.account.eyeColor, session.account.pupilColor),
    hairColor: session.account.hairColor ?? 0xFFFFFFFF,
  };
}
