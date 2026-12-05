// Exact Growtopia / ReGrowtopia-1.50 Binary Packet Encoders & Decoders
// Verified instruction-by-instruction against ReGrowtopia-1.50.wasm:
//   Func #2766 (ProcessTankUpdatePacket)
//   Func #4565 (Table[1720], NetAvatar::HandleSetCharacterState, type=20)
//   Func #5047 / #5037 (VariantList RPCs & OnSuperMainStartAcceptLogonHrdxs47254722215a)
//   Func #5001 (Table[1824], SetHasGrowID)
//   Func #4101 (World::SerializeFromMem)
//   Func #2458 (Tile::Serialize)
//   Func #4463 (PlayerItems::Serialize)
//   Func #1737 (WorldObjectMap::HandlePacket)

export const NET_MESSAGE_SERVER_HELLO = 1;
export const NET_MESSAGE_GENERIC_TEXT = 2;
export const NET_MESSAGE_GAME_MESSAGE = 3;
export const NET_MESSAGE_GAME_PACKET = 4;

export const PACKET_STATE = 0;
export const PACKET_CALL_FUNCTION = 1;
export const PACKET_UPDATE_STATUS = 2;
export const PACKET_TILE_CHANGE_REQUEST = 3;
export const PACKET_SEND_MAP_DATA = 4;
export const PACKET_SEND_TILE_UPDATE_DATA = 5;
export const PACKET_SEND_TILE_UPDATE_DATA_MULTIPLE = 6;
export const PACKET_TILE_ACTIVATE_REQUEST = 7;
export const PACKET_TILE_APPLY_DAMAGE = 8;
export const PACKET_SEND_INVENTORY_STATE = 9;
export const PACKET_ITEM_ACTIVATE_REQUEST = 10;
export const PACKET_ITEM_ACTIVATE_OBJECT_REQUEST = 11;
export const PACKET_SEND_TILE_TREE_STATE = 12;
export const PACKET_MODIFY_ITEM_INVENTORY = 13;
export const PACKET_ITEM_CHANGE_OBJECT = 14;

/**
 * `objectType` byte on PACKET_ITEM_CHANGE_OBJECT (packet offset 1). The native
 * client stores this at `WorldDrop+0x17`; value 1 marks the drop as a special
 * foreground drop, so it is composited after avatars instead of underneath
 * them. Every ground drop uses this now, which is what makes dropped items
 * cover players instead of being covered by them.
 */
export const DROPPED_ITEM_FOREGROUND_FLAG = 1;
export const PACKET_SEND_LOCK = 15;
export const PACKET_SEND_ITEM_DATABASE_DATA = 16;
export const PACKET_SEND_PARTICLE_EFFECT = 17;
export const PACKET_SET_ICON_STATE = 18;
export const PACKET_ITEM_EFFECT = 19;
export const PACKET_SET_CHARACTER_STATE = 20;
export const PACKET_PING_REPLY = 21;
export const PACKET_PING_REQUEST = 22;
export const PACKET_ITEM_SUCK_EFFECT = 34;

export const TANK_FLAG_EXTENDED = 0x08;
export const TANK_FLAG_FACING_LEFT = 0x10;
export const TANK_FLAG_ON_SOLID = 0x20;

export const TILE_FLAG_HAS_EXTRA = 0x0001;
export const TILE_FLAG_LOCKED = 0x0002;
export const TILE_FLAG_SPLICED = 0x0004;
export const TILE_FLAG_SEED = 0x0010;
export const TILE_FLAG_FLIPPED = 0x0020;
export const TILE_FLAG_OPEN = 0x0040;
export const TILE_FLAG_EXTRA_VISUAL = 0x0040;
export const TILE_FLAG_HAS_WLS = 0x0200;
export const TILE_FLAG_PUBLIC = 0x0080;
// High 16-bit tile flags are sent in the tile header's flags field. These match
// the native client's water/glue/burn/paint bits (GTPS3 flags >> 16).
export const TILE_FLAG_WATER = 0x0400;
export const TILE_FLAG_GLUE = 0x0800;
export const TILE_FLAG_BURNT = 0x1000;
export const TILE_FLAG_PAINT_RED = 0x2000;
export const TILE_FLAG_PAINT_YELLOW = 0x4000;
export const TILE_FLAG_PAINT_BLUE = 0x8000;
export const TILE_FLAG_PAINT_MASK =
  TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE;

// Character State bitmask flags (verified against Func #4565 avatar[156])
export const CHAR_STATE_NOCLIP       = 1 << 0;  // Walk through blocks (Ghost / Ninja / Cheat)
export const CHAR_STATE_DOUBLE_JUMP  = 1 << 1;  // Wings / Jetpack / Double Jump
export const CHAR_STATE_INVISIBLE    = 1 << 2;  // Invisible body
export const CHAR_STATE_NO_HANDS     = 1 << 3;
export const CHAR_STATE_NO_EYES      = 1 << 4;
export const CHAR_STATE_NO_BODY      = 1 << 5;
export const CHAR_STATE_DEVIL_HORNS  = 1 << 6;
export const CHAR_STATE_GOLDEN_HALO  = 1 << 7;
export const CHAR_STATE_FROZEN       = 1 << 11;
export const CHAR_STATE_CURSED       = 1 << 12;
export const CHAR_STATE_DUCT_TAPE    = 1 << 13;
export const CHAR_STATE_CIGAR        = 1 << 14;
export const CHAR_STATE_SHINING      = 1 << 15;
export const CHAR_STATE_ZOMBIE       = 1 << 16;
export const CHAR_STATE_RED_BODY     = 1 << 17;
export const CHAR_STATE_HAUNTED      = 1 << 18;
export const CHAR_STATE_GEIGER       = 1 << 19;
export const CHAR_STATE_SPOTLIGHT    = 1 << 20;
export const CHAR_STATE_SUPPORTER    = 1 << 24;

export type VariantArg =
  | string
  | { type: "f32"; value: number }
  | { type: "vec2"; x: number; y: number }
  | { type: "vec3"; x: number; y: number; z: number }
  | { type: "u32"; value: number }
  | { type: "i32"; value: number };

export interface TankPacketFields {
  type: number;
  objType?: number;
  count1?: number;
  count2?: number;
  netId?: number;
  targetNetId?: number;
  flags?: number;
  floatVar?: number;
  value?: number;
  x?: number;
  y?: number;
  speedX?: number;
  speedY?: number;
  float2?: number;
  punchX?: number;
  punchY?: number;
  extendedData?: Buffer;
}

export type TankPacket = TankPacketFields;

export function makeServerHello(): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(NET_MESSAGE_SERVER_HELLO, 0);
  return b;
}

export function makeTextPacket(msgType: number, text: string): Buffer {
  const strBuf = Buffer.from(text, "utf8");
  const out = Buffer.allocUnsafe(4 + strBuf.length + 1);
  out.writeUInt32LE(msgType, 0);
  strBuf.copy(out, 4);
  out[4 + strBuf.length] = 0;
  return out;
}

export function parseKvText(text: string): Record<string, string> {
  const map: Record<string, string> = {};
  const cleaned = text.replace(/\0+$/g, "");
  for (const rawLine of cleaned.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const line = trimmed.startsWith("|") ? trimmed.slice(1) : trimmed;
    const idx = line.indexOf("|");
    if (idx !== -1) {
      map[line.slice(0, idx)] = line.slice(idx + 1).replace(/\0+$/g, "");
    }
  }
  return map;
}

// Growtopia MAKE_RGBA(r, g, b, a) = (b << 24) | (g << 16) | (r << 8) | a  (0xBBGGRRAA)
// Verified against ReGrowtopia-1.50.wasm Func #2569 @ 9508..9828 & Func #1513.
export const DEFAULT_SKIN_COLOR = 0x8295c3ff >>> 0; // 2190853119 (#c39582, natural growtopian tone = palette swatch 4)

// Exact Options "skin color" palette shipped by the patched client (func 2569 swatch chain:
// 8 growtopian tones + 6 supporter tones + the 4 Super Supporter tones the patch appends,
// drawn as the native 7/7/4 grid). The hexes are the live palette of setplannergt.com
// (Skin #1..#18), so dialog, planner and server agree bit for bit. Keep this list in sync
// with the palette patch in server/client/patch-client.ts or taps get rejected.
export const ALLOWLISTED_SKIN_COLORS: readonly number[] = [
  0x505c78ff >>> 0, // #785c50  Skin #1
  0x647296ff >>> 0, // #967264  Skin #2
  0x788ab4ff >>> 0, // #b48a78  Skin #3
  0x8295c3ff >>> 0, // #c39582  Skin #4
  0x96ace1ff >>> 0, // #e1ac96  Skin #5
  0xaac3ffff >>> 0, // #ffc3aa  Skin #6
  0xb4ceffff >>> 0, // #ffceb4  Skin #7
  0xc8e5ffff >>> 0, // #ffe5c8  Skin #8
  0xa3ddb1ff >>> 0, // #b1dda3  Unlockable #9
  0xc5c241ff >>> 0, // #41c2c5  Unlockable #10
  0x2b4bd7ff >>> 0, // #d74b2b  Unlockable #11
  0x2a8a41ff >>> 0, // #418a2a  Unlockable #12
  0xd551a9ff >>> 0, // #a951d5  Unlockable #13
  0xf0f0f0ff >>> 0, // #f0f0f0  Unlockable #14
  0xd27a3cff >>> 0, // #3c7ad2  Unlockable #15
  0xefcbb1ff >>> 0, // #b1cbef  Unlockable #16
  0x0b94ffff >>> 0, // #ff940b  Unlockable #17
  0x5032ffa0 >>> 0, // #ff3250 @ 63% alpha  Unlockable #18 (translucent, like the planner)
  // Legacy palette values still saved on older accounts; accepted so re-picking keeps working.
  0x515c78ff >>> 0,
  0x637297ff >>> 0,
  0x798ab5ff >>> 0,
  0x8295c4ff >>> 0,
  0x97abe1ff >>> 0,
  0xaac4ffff >>> 0,
  0xb3cefeff >>> 0,
  0xc8e6ffff >>> 0,
  0xa3ddb2ff >>> 0,
  0xc6c241ff >>> 0,
  0x2a4bd7ff >>> 0,
  0x2a8941ff >>> 0,
  0xd37a3dff >>> 0,
  0x412ba3ff >>> 0,
  0x5032ffff >>> 0, // #ff3250 opaque (pre-translucency pick)
  0x32ca57ff >>> 0, // #57ca32 stock supporter green
  0x505c74ff >>> 0,
  0x647292ff >>> 0,
  0x788aa8ff >>> 0,
  0x8295c3ff >>> 0,
  0x96abbfff >>> 0,
  0xaac1dbff >>> 0,
  0xb4cceaff >>> 0,
  0xc8e1ffff >>> 0,
  0x2a8a45ff >>> 0,
  0x32ca5fff >>> 0,
  0xa3dcf9ff >>> 0,
  0x2b4bdfff >>> 0,
  0x50330fff >>> 0,
  0xc5c2ffff >>> 0,
  0xd46c38ff >>> 0,
  0xeec8b2ff >>> 0,
  0x0088ffff >>> 0,
  0x3714be90 >>> 0,
];

export function rgbHexToGtSkinColor(hex6: string): number {
  const clean = hex6.replace(/^#/, "");
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return DEFAULT_SKIN_COLOR;
  const r = parseInt(clean.slice(0, 2), 16) & 0xff;
  const g = parseInt(clean.slice(2, 4), 16) & 0xff;
  const b = parseInt(clean.slice(4, 6), 16) & 0xff;
  return (((b << 24) | (g << 16) | (r << 8) | 0xff) >>> 0);
}

export function normalizeGtSkinColor(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_SKIN_COLOR;
  const u = num >>> 0;
  // Legacy broken default (0xFF8295C3 signed -8219197), or zero
  if (u === 0 || u === 0xff8295c3) {
    return DEFAULT_SKIN_COLOR;
  }
  if ((u & 0xff) === 0xff) {
    return u;
  }
  // Convert legacy 0xFFRRGGBB or 0x00RRGGBB -> 0xBBGGRRFF
  const hi = (u >>> 24) & 0xff;
  if (hi === 0xff || hi === 0x00) {
    const r = (u >>> 16) & 0xff;
    const g = (u >>> 8) & 0xff;
    const b = u & 0xff;
    return (((b << 24) | (g << 16) | (r << 8) | 0xff) >>> 0);
  }
  return ((u | 0xff) >>> 0);
}

export function buildTankPacket(f: TankPacketFields): Buffer {
  const ext = f.extendedData;
  const total = 4 + 56 + (ext ? ext.length : 0);
  const b = Buffer.alloc(total);
  b.writeUInt32LE(NET_MESSAGE_GAME_PACKET, 0);
  const t = 4;
  b[t + 0] = f.type & 0xff;
  b[t + 1] = (f.objType ?? 0) & 0xff;
  b[t + 2] = (f.count1 ?? 0) & 0xff;
  b[t + 3] = (f.count2 ?? 0) & 0xff;
  b.writeInt32LE((f.netId ?? -1) | 0, t + 4);
  b.writeInt32LE((f.targetNetId ?? 0) | 0, t + 8);
  let flags = f.flags ?? 0;
  if (ext) flags |= TANK_FLAG_EXTENDED;
  b.writeUInt32LE(flags >>> 0, t + 12);
  b.writeFloatLE(f.floatVar ?? 0, t + 16);
  b.writeUInt32LE((f.value ?? 0) >>> 0, t + 20);
  b.writeFloatLE(f.x ?? 0, t + 24);
  b.writeFloatLE(f.y ?? 0, t + 28);
  b.writeFloatLE(f.speedX ?? 0, t + 32);
  b.writeFloatLE(f.speedY ?? 0, t + 36);
  b.writeFloatLE(f.float2 ?? 0, t + 40);
  b.writeInt32LE((f.punchX ?? 0) | 0, t + 44);
  b.writeInt32LE((f.punchY ?? 0) | 0, t + 48);
  b.writeUInt32LE(ext ? ext.length : 0, t + 52);
  if (ext) {
    ext.copy(b, 60);
  }
  return b;
}

export function parseTankPacket(payload: Buffer): TankPacketFields | null {
  if (payload.length < 60) return null;
  const t = 4;
  const extLen = payload.readUInt32LE(t + 52);
  const flags = payload.readUInt32LE(t + 12);
  let extendedData: Buffer | undefined;
  if ((flags & TANK_FLAG_EXTENDED) !== 0 && extLen > 0 && payload.length >= 60 + extLen) {
    extendedData = payload.subarray(60, 60 + extLen);
  }
  return {
    type: payload[t + 0],
    objType: payload[t + 1],
    count1: payload[t + 2],
    count2: payload[t + 3],
    netId: payload.readInt32LE(t + 4),
    targetNetId: payload.readInt32LE(t + 8),
    flags,
    floatVar: payload.readFloatLE(t + 16),
    value: payload.readUInt32LE(t + 20),
    x: payload.readFloatLE(t + 24),
    y: payload.readFloatLE(t + 28),
    speedX: payload.readFloatLE(t + 32),
    speedY: payload.readFloatLE(t + 36),
    punchX: payload.readInt32LE(t + 44),
    punchY: payload.readInt32LE(t + 48),
    extendedData,
  };
}

export function makeVariantPacket(args: VariantArg[], netId = -1, delayMs = 0): Buffer {
  const chunks: Buffer[] = [Buffer.from([args.length & 0xff])];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (typeof a === "string") {
      const sb = Buffer.from(a, "utf8");
      const h = Buffer.allocUnsafe(6);
      h[0] = i;
      h[1] = 2; // TYPE_STRING
      h.writeUInt32LE(sb.length, 2);
      chunks.push(h, sb);
    } else if (a.type === "f32") {
      const h = Buffer.allocUnsafe(6);
      h[0] = i;
      h[1] = 1; // TYPE_FLOAT
      h.writeFloatLE(a.value, 2);
      chunks.push(h);
    } else if (a.type === "vec2") {
      const h = Buffer.allocUnsafe(10);
      h[0] = i;
      h[1] = 3; // TYPE_VECTOR2
      h.writeFloatLE(a.x, 2);
      h.writeFloatLE(a.y, 6);
      chunks.push(h);
    } else if (a.type === "vec3") {
      const h = Buffer.allocUnsafe(14);
      h[0] = i;
      h[1] = 4; // TYPE_VECTOR3
      h.writeFloatLE(a.x, 2);
      h.writeFloatLE(a.y, 6);
      h.writeFloatLE(a.z, 10);
      chunks.push(h);
    } else if (a.type === "u32") {
      const h = Buffer.allocUnsafe(6);
      h[0] = i;
      h[1] = 5; // TYPE_UINT32
      h.writeUInt32LE(a.value >>> 0, 2);
      chunks.push(h);
    } else if (a.type === "i32") {
      const h = Buffer.allocUnsafe(6);
      h[0] = i;
      h[1] = 9; // TYPE_INT32
      h.writeInt32LE(a.value | 0, 2);
      chunks.push(h);
    }
  }

  return buildTankPacket({
    type: PACKET_CALL_FUNCTION,
    netId,
    // Variant RPC delay is read from +20 (value), NOT +8 (secondnetId):
    //   - AstroVerse gamepacket_t: memcpy(packet_data + 24, &delay, 4) = body+20
    //   - Func #5004 docs above: "delay at +20" for the particle packet
    //   - PACKET_ITEM_EFFECT (trade.ts): targetNetId holds a real netId,
    //     value holds the staggered delay
    // Writing the delay into targetNetId silently zeroes every RPC delay
    // (respawn freeze/teleport/sfx all applied instantly).
    value: delayMs,
    flags: TANK_FLAG_EXTENDED,
    extendedData: Buffer.concat(chunks),
  });
}

// Verified instruction-by-instruction against Func #4565 (Table[1720])
export interface CharacterStateParams {
  netId: number;
  punchEffect?: number;    // avatar[352]; byte ID from the selected server-side punch mapping
  buildRangeTiles?: number; // 2 = normal (byte 128), 10 = far build (byte 136)
  punchRangeTiles?: number; // 2 = normal (byte 128), 10 = far punch (byte 136); encoding does not imply item effects
  /**
   * Packed eye dye word (packEyeDye): eye whites + pupils, 4 bits per channel. Stored
   * verbatim at avatar[1692]; the patched eye renderer decodes it. 0 = native white/black.
   */
  eyeDye?: number;
  waterSpeed?: number;     // avatar[312], default 125.0
  stateFlags?: number;     // avatar[156], CHAR_STATE_* bitmask
  moveSpeed?: number;      // avatar[292], default 250.0 (speedy = 325.0, super = 420.0)
  gravity?: number;        // avatar[284], default 1000.0 (parasol/slowfall = 250.0, lowgrav = 550.0)
  hairColor?: number;      // body +44 -> patched #4565 stores it in AvatarRenderData+48 (native hair dye slot)
}

export function makeSetCharacterStatePacket(p: CharacterStateParams): Buffer {
  const buildByte = Math.max(126, Math.min(250, 126 + (p.buildRangeTiles ?? 2)));
  const punchByte = Math.max(126, Math.min(250, 126 + (p.punchRangeTiles ?? 2)));
  return buildTankPacket({
    type: PACKET_SET_CHARACTER_STATE,
    objType: (p.punchEffect ?? 0) & 0xff,
    count1: buildByte,
    count2: punchByte,
    netId: p.netId,
    flags: (p.eyeDye ?? 0) >>> 0,
    floatVar: p.waterSpeed ?? 125.0,
    value: (p.stateFlags ?? 0) >>> 0,
    x: 1200.0,
    y: 200.0,
    speedX: p.moveSpeed ?? 250.0,
    speedY: p.gravity ?? 1000.0,
    punchX: p.hairColor ?? 0xFFFFFFFF,
  });
}

// PACKET_CALL_FUNCTION CharacterState ping, the one the reference server emits around
// level-ups and achievement announcements:
//   NetID:-1|CharacterState:8            <- OnTalkBubble / achievement
//   NetID:-1|CharacterState:8|PlantingTree:-1  <- level up
// The character state is the extended-data payload (u32 8), plus -1 for the planting
// tree field when the capture carries it. The client uses it to flash the avatar.
export function makeCharacterStatePingPacket(netId: number, withPlantingTree = false): Buffer {
  const chunks: Buffer[] = [];
  const state = Buffer.allocUnsafe(4);
  state.writeUInt32LE(8, 0);
  chunks.push(state);
  if (withPlantingTree) {
    const tree = Buffer.allocUnsafe(4);
    tree.writeInt32LE(-1, 0);
    chunks.push(tree);
  }
  return buildTankPacket({
    type: PACKET_CALL_FUNCTION,
    netId: netId >>> 0,
    flags: TANK_FLAG_EXTENDED,
    extendedData: Buffer.concat(chunks),
  });
}

// ReGrowtopia-1.50 WASM Func #320: distinct native audio + visual effects.
export const NATIVE_EFFECT_LEVEL_UP = 46;
export const NATIVE_EFFECT_ACHIEVEMENT = 48;

export function makeParticleEffectPacket(
  effectId: number, x: number, y: number, altVar = 0, delayMs = 0
): Buffer {
  // Func #2766 -> table[1761] / Func #5004 reads effect at +36,
  // position at +24/+28, effect parameter at +32 and delay at +20.
  // +16 is not read by this dispatch path. Do not put effectId in the delay.
  return buildTankPacket({
    type: PACKET_SEND_PARTICLE_EFFECT,
    netId: 0,
    x,
    y,
    speedY: effectId,
    speedX: altVar,
    value: delayMs,
  });
}

// Call only when server-side progression actually grants the corresponding event.
// These effects already play audio in the client; do not add OnPlayPositioned too.
export function makeAchievementEffectPacket(x: number, y: number): Buffer {
  return makeParticleEffectPacket(NATIVE_EFFECT_ACHIEVEMENT, x, y);
}

export function makeLevelUpEffectPacket(x: number, y: number): Buffer {
  return makeParticleEffectPacket(NATIVE_EFFECT_LEVEL_UP, x, y);
}

export function makeTileTreeStatePacket(
  x: number,
  y: number,
  harvestItemId = 0,
  targetNetId = -1,
  netId = -1
): Buffer {
  // Verified against ReGrowtopia-1.50.wasm Func #2766 @ 21631..21905 -> Func #4591:
  //   - targetNetId == -1 looks up NetAvatar by pkt->netId (MUST be session.netId >= 0!),
  //     plays audio/tree_harvest.wav at the harvester's position, spawns leaf particles,
  //     and calls Func #2877 for hit effects. Send a tile update separately to clear it.
  //   - targetNetId == 1 plays audio/wood_damage.wav; 0 falls through without this effect.
  return buildTankPacket({
    type: PACKET_SEND_TILE_TREE_STATE,
    netId,
    targetNetId,
    value: harvestItemId,
    punchX: x,
    punchY: y,
  });
}

export function makeTileChangePacket(netId: number, x: number, y: number, itemId: number, flags = 0): Buffer {
  return buildTankPacket({
    type: PACKET_TILE_CHANGE_REQUEST,
    netId,
    flags,
    value: itemId,
    punchX: x,
    punchY: y,
  });
}

// ReGrowtopia-1.50.wasm has NO "action|play_sfx" text handler; all server-triggered audio
// plays natively through OnPlayPositioned (Func #4582 -> AudioManager::Play tbl[1704]).
export function makePlaySfxPacket(file: string, delayMs = 0, netId = -1): Buffer {
  const cleanFile = file.replace(/^\/+/, "");
  return makeVariantPacket(["OnPlayPositioned", cleanFile], netId, Math.max(0, Math.floor(delayMs)));
}

// Verified against Func #4582: OnPlayPositioned plays 3D spatialized world SFX at avatar netId.
export function makePlayPositionedPacket(netId: number, file: string, delayMs = 0): Buffer {
  const cleanFile = file.replace(/^\/+/, "");
  return makeVariantPacket(["OnPlayPositioned", cleanFile], netId, Math.max(0, Math.floor(delayMs)));
}

// Verified against ReGrowtopia-1.50.wasm Func #1737 (World::HandleObjectChangePacket) + Func #2766 @ 22261..23565:
//   - netId == -1: spawns new WorldObject (++lastUid), plays audio/object_spawn2.wav natively,
//     and if throwerNetId >= 0, animates throw arc from thrower avatar via Func #1893 (tbl[1759])!
export function makeItemDropPacket(
  itemId: number,
  count: number,
  x: number,
  y: number,
  objFlags = DROPPED_ITEM_FOREGROUND_FLAG,
  throwerNetId = -1,
  spawnNet = -1
): Buffer {
  return buildTankPacket({
    type: PACKET_ITEM_CHANGE_OBJECT,
    // 1:1 with Wish-PS/GTPS3 dropas_(): objType is the raw flags byte it sends (val2 = 0).
    objType: objFlags & 0xff,
    // netId MUST be -1: any netId >= 0 is a collect for the client (uid = value)
    // and never spawns a visible ground object (matches GTPS3 dropas_ / Func #1737).
    netId: spawnNet,
    targetNetId: throwerNetId,
    floatVar: count,
    value: itemId,
    x,
    y,
  });
}

//   - netId == -3: modifies existing dropped WorldObject (uid = targetNetId) IN-PLACE without
//     incrementing lastUid, updating count = floatVar and playing audio/object_spawn2.wav natively!
export function makeItemModifyObjectPacket(
  uid: number,
  itemId: number,
  newCount: number,
  x: number,
  y: number,
  objFlags = DROPPED_ITEM_FOREGROUND_FLAG
): Buffer {
  return buildTankPacket({
    type: PACKET_ITEM_CHANGE_OBJECT,
    objType: objFlags & 0xff,
    netId: -3,
    targetNetId: uid,
    floatVar: newCount,
    value: itemId,
    x,
    y,
  });
}

//   - netId == 0 with plantingTree = uid: removes a dropped WorldObject in
//     realtime. This is the removal packet used by the reference server for
//     grinder/object cleanup; do not use a -3 modify with item id 0, which
//     leaves an empty dropped object on the client.
export function makeItemRemovePacket(uid: number): Buffer {
  return buildTankPacket({
    type: PACKET_ITEM_CHANGE_OBJECT,
    netId: 0,
    targetNetId: 0,
    value: uid,
  });
}

//   - netId >= 0: collects dropped WorldObject (uid = value), removes from world, adds to local
//     player's inventory (or gems if itemId == 112) when netId == localAvatar->netId, and plays
//     audio/object_collect.wav natively!
export function makeItemCollectPacket(collectorNetId: number, uid: number): Buffer {
  return buildTankPacket({
    type: PACKET_ITEM_CHANGE_OBJECT,
    netId: collectorNetId,
    targetNetId: -1,
    value: uid,
  });
}

export function makeModifyInventoryPacket(itemId: number, addedCount = 0, removedCount = 0): Buffer {
  return buildTankPacket({
    type: PACKET_MODIFY_ITEM_INVENTORY,
    count1: removedCount & 0xff,
    count2: addedCount & 0xff,
    value: itemId,
  });
}

// ============================================================================
// World Map & Tile Serialization (Verified against Func #4101 & Func #2458)
// ============================================================================

export interface DonationEntry {
  itemId: number;
  count: number;
  name: string;
  text: string;
}

export type TileExtra =
  /** Verbatim extra bytes copied from a real world dump (type byte included). */
  | { kind: "raw"; hex: string }
  | {
      kind: "door";
      label: string;
      destination: string;
      id?: string;
      locked?: boolean;
      /** Entry Booth (10358) entry price in World Locks. */
      price?: number;
      /** Gateway To Adventure (1682): 5 story lines, 5 buttons and their door targets. */
      stories?: string[];
      buttons?: string[];
      buttonDests?: string[];
    }
  | { kind: "sign"; label: string; /** Path/Objective marker Door ID (uppercased, invisible). */ id?: string }
  | { kind: "lock"; ownerUserId: number; ownerName?: string; adminIds: number[]; settings: number; emptyAir?: boolean; buildOnly?: boolean; limitAdmins?: boolean }
  | { kind: "vending"; itemId: number; price: number; count: number; wl: number }
  | { kind: "sucker"; itemId: number; count: number; enabled: boolean; magnetron?: boolean }
  | { kind: "provider"; plantedAtMs: number; lastProviderClaim?: number }
  | { kind: "weatherBg"; itemId: number; r?: number; g?: number; b?: number }
  | { kind: "weatherStuff"; itemId: number; gravity?: number; spin?: boolean; invert?: boolean }
  | { kind: "weatherInf"; cycleSec?: number; weatherIds?: number[] }
  | { kind: "growscan"; mode?: number; startedAtMs?: number }
  | { kind: "xenonite"; powers?: [number, number, number, number] }
  | { kind: "display"; itemId: number }
  | { kind: "displayShelf"; s1: number; s2: number; s3: number; s4: number }
  | { kind: "donation"; donates: DonationEntry[] }
  | { kind: "mailbox" }
  | { kind: "bulletin" }
  | { kind: "storage"; password?: string; recoveryAnswer?: string }
  | { kind: "mannequin"; label?: string; expression?: number; pose?: number; skinColor?: number; hair: number; shirt: number; pants: number; feet: number; face: number; hand: number; back: number; mask: number; neck: number }
  | { kind: "crystal"; crystals: Record<number, number> }
  | { kind: "autoAction"; fuel: number; targetItemId: number; enabled: boolean }
  | { kind: "camera" }
  | { kind: "paintingEasel"; itemId: number; label: string }
  // Steam Organ (3282): the wrench stores the instrument and the note on the tile so it
  // survives a restart. Nothing reaches the wire - the web client has no organ extra.
  | { kind: "steamOrgan"; instrument: string; note: number }
  | { kind: "portrait"; label: string; expression?: number; skinColor?: number; hairColor?: number; hair: number; shirt: number; pants: number; feet: number; face: number; hand: number; back: number; mask: number; neck: number };

export interface SeedExtra {
  kind: "seed";
  plantedAtMs: number;
  fruitCount: number;
  spliced?: boolean;
}

export interface WorldTile {
  fg: number;
  bg: number;
  parentIndex: number;
  flags: number;
  extra?: TileExtra | SeedExtra;
  /** Tile imported byte-for-byte from a captured world dump: serialize the geometry verbatim. */
  verbatim?: boolean;
  damage?: number;
  lastHitMs?: number;
  lastPunchWeatherMs?: number;
}

export interface DroppedObject {
  uid: number;
  itemId: number;
  x: number;
  y: number;
  count: number;
  flags: number;
}

const PROVIDER_FALLBACK_IDS = new Set([
  866, 872, 928, 1008, 1044, 1632, 2798, 3044, 3888, 4584, 5116, 5196, 6212,
]);
const WEATHER_BG_FALLBACK_IDS = new Set([3694, 4892, 5000, 5654, 5716, 6854]);
const WEATHER_STUFF_FALLBACK_IDS = new Set([3832, 5958, 6280]);
const LOCK_FALLBACK_IDS = new Set([202, 204, 206, 242, 1796, 4994, 5260, 7188, 11550, 12654]);
const DONATION_MAILBOX_IDS = new Set([656, 1006, 1452, 10784]);
const BULLETIN_STORAGE_IDS = new Set([658, 3524, 4516, 6286, 6288, 6290, 8878]);
const DISPLAY_SHELF_IDS = new Set([3794, 10190, 10552]);
const MANNEQUIN_IDS = new Set([1420]);
// Web-client expression atlas indices (player_face/player_eyes): 25=smile, 0=smirk, 9=sad, 11=omg, 15=lol, 22=troll.
export function defaultMannequinExpression(_itemId: number): number {
  return 25;
}
const LEGACY_MANNEQUIN_EXPRESSION: Record<number, number> = {
  8: 25,
};
export function resolveMannequinExpression(itemId: number, stored?: number): number {
  const value = stored ?? defaultMannequinExpression(itemId);
  return LEGACY_MANNEQUIN_EXPRESSION[value] ?? value;
}
const MANNEQUIN_DEFAULT_SKIN = 0xe6e6e6ff;
export function defaultMannequinSkin(_itemId: number): number {
  return MANNEQUIN_DEFAULT_SKIN;
}
const CRYSTAL_BLOCK_IDS = new Set([2242, 2244, 2246, 2248, 2250]);
const PORTRAIT_IDS = new Set([3818, 11196, 15950]); // actionType=88
const PAINTING_EASEL_IDS = new Set([3528]); // actionType=76

export function serializeSingleTile(tile: WorldTile, nowMs: number): Buffer {
  // Note: do NOT strip TILE_FLAG_EXTRA_VISUAL (0x0040) unconditionally because 0x0040 is also
  // TILE_FLAG_OPEN (doors, checkpoints, active weather machines). Strip only for vending/sucker below.
  if (tile.verbatim || (tile.extra && tile.extra.kind === "raw")) {
    // Byte-exact replay of a captured world dump: fg u16, bg u16, parent u16, flags u16, then the
    // extra payload exactly as the source server sent it. The 1.50 client picks an extra's layout
    // from the foreground item, so any byte we add or drop here desyncs every following tile.
    const payload = Buffer.from(tile.extra && tile.extra.kind === "raw" ? tile.extra.hex : "", "hex");
    const verbatim = Buffer.allocUnsafe(8 + payload.length);
    verbatim.writeUInt16LE(tile.fg & 0xffff, 0);
    verbatim.writeUInt16LE(tile.bg & 0xffff, 2);
    verbatim.writeUInt16LE(tile.parentIndex & 0xffff, 4);
    verbatim.writeUInt16LE(tile.flags & 0xffff, 6);
    payload.copy(verbatim, 8);
    return verbatim;
  }
  let flags = tile.flags & ~(TILE_FLAG_HAS_EXTRA | TILE_FLAG_SEED | TILE_FLAG_HAS_WLS);
  // Stomper animation is a client-local 500 ms collision timer, not the OPEN flag. Mask the
  // legacy server pulse here too, so stale/in-memory state can never force the static pressed frame.
  if (tile.fg === 3270) flags &= ~TILE_FLAG_OPEN;
  let extraBuf: Buffer | null = null;
  let omitExtraFlag = false;

  // GTPS3 World.h only serializes weather extras for 3694/5000 (type 40) and 3832 (type 49).
  // Any other foreground with these extras (e.g. 5958 Epoch Machine) crashes the client on world load.
  const badWeatherExtra =
    (tile.extra?.kind === "weatherBg" && tile.fg !== 3694 && tile.fg !== 5000) ||
    (tile.extra?.kind === "weatherStuff" && tile.fg !== 3832);
  if (tile.extra && !badWeatherExtra) {
    if (tile.extra.kind === "door") {
      // AstroVerse WorldInfo.h:14020: the client shows the label text on the door, falling
      // back to the destination world ("WORLD..." when the destination carries an ID).
      const destination = String(tile.extra.destination || "").toUpperCase();
      const fallback = destination
        ? destination.includes(":")
          ? `${destination.split(":")[0]}...`
          : destination
        : "";
      // White doors and doors ticked "Is open to public" are open. Every other door is
      // locked to visitors, so its label is drawn in red (the client colours the label text
      // from the leading colour code) and its extra carries the 0x08 locked bit.
      const isOpen = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0;
      const labelText = String(tile.extra.label || fallback);
      const shown = labelText;
      const lb = Buffer.from(shown, "utf8");
      extraBuf = Buffer.allocUnsafe(1 + 2 + lb.length + 1);
      extraBuf[0] = 1;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      extraBuf[3 + lb.length] = isOpen ? 0x00 : 0x08;
    } else if (tile.extra.kind === "sign") {
      // AstroVerse WorldInfo.h:14032-14040 writes type 2 + u16 length + text + a zeroed 4-byte
      // trailer (it advances 7 + len and stores int16 0 at the end). The trailer is the client's
      // sign id; -1 made the 1.50 client trap "memory access out of bounds" every frame while it
      // drew the sign label, which froze the whole world.
      const lb = Buffer.from(tile.extra.label, "utf8");
      extraBuf = Buffer.alloc(1 + 2 + lb.length + 4);
      extraBuf[0] = 2;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      extraBuf.writeUInt32LE(0, 3 + lb.length);
    } else if (tile.extra.kind === "lock") {
      flags &= ~TILE_FLAG_LOCKED;
      const admins = tile.extra.adminIds;
      extraBuf = Buffer.allocUnsafe(1 + 1 + 4 + 4 + admins.length * 4);
      extraBuf[0] = 3;
      extraBuf[1] = (tile.extra.settings | (tile.extra.buildOnly ? 0x40 : 0)) & 0xff;
      extraBuf.writeUInt32LE(tile.extra.ownerUserId >>> 0, 2);
      extraBuf.writeUInt32LE(admins.length, 6);
      for (let i = 0; i < admins.length; i++) {
        extraBuf.writeUInt32LE(admins[i] >>> 0, 10 + i * 4);
      }
    } else if (tile.extra.kind === "seed") {
      flags |= TILE_FLAG_SEED;
      if (tile.extra.spliced) flags |= TILE_FLAG_SPLICED;
      const ageSec = Math.max(0, Math.floor((nowMs - tile.extra.plantedAtMs) / 1000));
      extraBuf = Buffer.allocUnsafe(6);
      extraBuf[0] = 4;
      extraBuf.writeUInt32LE(ageSec >>> 0, 1);
      extraBuf[5] = tile.extra.fruitCount & 0xff;
    } else if (tile.extra.kind === "vending") {
      flags &= ~(TILE_FLAG_EXTRA_VISUAL | TILE_FLAG_HAS_WLS);
      extraBuf = Buffer.allocUnsafe(9);
      extraBuf[0] = 24;
      const isNeg = tile.extra.price < 0;
      const vendItem = (isNeg && tile.extra.itemId !== 0 && tile.extra.count < Math.abs(tile.extra.price)) ? 0 : tile.extra.itemId;
      const vendPrice = (isNeg && tile.extra.itemId !== 0 && tile.extra.count < Math.abs(tile.extra.price)) ? 0 : tile.extra.price;
      extraBuf.writeUInt32LE(vendItem >>> 0, 1);
      extraBuf.writeInt32LE(vendPrice, 5);
      if (vendItem !== 0) flags |= TILE_FLAG_EXTRA_VISUAL;
      if (tile.extra.wl > 0) flags |= TILE_FLAG_HAS_WLS;
    } else if (tile.extra.kind === "sucker") {
      flags &= ~TILE_FLAG_EXTRA_VISUAL;
      extraBuf = Buffer.alloc(15);
      extraBuf[0] = 62;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
      extraBuf.writeUInt32LE(tile.extra.count >>> 0, 5);
      extraBuf[9] = tile.extra.enabled ? 1 : 0;
      extraBuf[10] = tile.extra.magnetron ? 1 : 0;
      if (tile.fg === 5638) {
        extraBuf.writeUInt16LE(5000, 12);
      } else {
        extraBuf.writeUInt16LE(1500, 13);
      }
    } else if (tile.extra.kind === "provider") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 9;
      const ageSec = Math.max(0, Math.floor((nowMs - tile.extra.plantedAtMs) / 1000));
      extraBuf.writeUInt32LE(ageSec >>> 0, 1);
    } else if (tile.extra.kind === "weatherBg") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 40;
      if (tile.fg === 3694 && tile.extra.r !== undefined) {
        const packed = ((tile.extra.b ?? 0) & 0xff) << 16 | ((tile.extra.g ?? 0) & 0xff) << 8 | ((tile.extra.r ?? 0) & 0xff);
        extraBuf.writeInt32LE(packed, 1);
      } else {
        extraBuf.writeInt32LE((tile.extra.itemId || 14) | 0, 1);
      }
    } else if (tile.extra.kind === "weatherStuff") {
      extraBuf = Buffer.allocUnsafe(10);
      extraBuf[0] = 49;
      extraBuf.writeUInt32LE((tile.extra.itemId || 2) >>> 0, 1);
      extraBuf.writeInt32LE((tile.extra.gravity ?? 50) | 0, 5);
      extraBuf[9] = (tile.extra.spin ? 1 : 0) | (tile.extra.invert ? 2 : 0);
    } else if (tile.extra.kind === "growscan") {
      extraBuf = Buffer.allocUnsafe(2);
      extraBuf[0] = 66;
      extraBuf[1] = (tile.extra.mode ?? 0) & 0xff;
    } else if (tile.extra.kind === "weatherInf") {
      const ids = tile.extra.weatherIds || [];
      extraBuf = Buffer.allocUnsafe(9 + ids.length * 4);
      extraBuf[0] = 77;
      extraBuf.writeInt32LE((tile.extra.cycleSec ?? 0) | 0, 1);
      extraBuf.writeUInt32LE(ids.length >>> 0, 5);
      for (let i = 0; i < ids.length; i++) extraBuf.writeUInt32LE(ids[i] >>> 0, 9 + i * 4);
    } else if (tile.extra.kind === "xenonite") {
      // upstream.wasm (#2458) reads 1 byte for Xenonite (fg 2072) even when TILE_FLAG_HAS_EXTRA is clear.
      omitExtraFlag = true;
      extraBuf = Buffer.from([0]);
    } else if (tile.extra.kind === "display") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 23;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
    } else if (tile.extra.kind === "displayShelf") {
      extraBuf = Buffer.allocUnsafe(17);
      extraBuf[0] = 43;
      extraBuf.writeUInt32LE(tile.extra.s1 >>> 0, 1);
      extraBuf.writeUInt32LE(tile.extra.s2 >>> 0, 5);
      extraBuf.writeUInt32LE(tile.extra.s3 >>> 0, 9);
      extraBuf.writeUInt32LE(tile.extra.s4 >>> 0, 13);
    } else if (tile.extra.kind === "donation" || tile.extra.kind === "mailbox") {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 12;
      if (tile.extra.kind === "donation" && tile.extra.donates.length > 0) {
        flags |= TILE_FLAG_EXTRA_VISUAL;
      }
    } else if (tile.extra.kind === "bulletin" || tile.extra.kind === "storage") {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 6;
    } else if (tile.extra.kind === "crystal") {
      extraBuf = Buffer.from([20, 0, 0]);
    } else if (tile.extra.kind === "mannequin") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.alloc(26 + lb.length);
      extraBuf[0] = 14;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      // Native expression byte; encode pose/emote ID in skinColor low byte (restored to 0xff in client).
      extraBuf[3 + lb.length] = resolveMannequinExpression(tile.fg, tile.extra.expression) & 0xff;
      const pose = (tile.extra.pose ?? 0) & 0xff;
      const skin = ((defaultMannequinSkin(tile.fg) & 0xffffff00) | pose) >>> 0;
      extraBuf.writeUInt32LE(skin, 4 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.hair & 0xffff, 8 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.shirt & 0xffff, 10 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.pants & 0xffff, 12 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.feet & 0xffff, 14 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.face & 0xffff, 16 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.hand & 0xffff, 18 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.back & 0xffff, 20 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.mask & 0xffff, 22 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.neck & 0xffff, 24 + lb.length);
    } else if (tile.extra.kind === "autoAction") {
      extraBuf = Buffer.alloc(13);
      extraBuf[0] = tile.fg === 6950 ? 70 : 69;
      extraBuf.writeUInt32LE(tile.extra.fuel > 0 ? 1 : 0, 1);
      extraBuf.writeUInt32LE(tile.extra.fuel >>> 0, 5);
      extraBuf.writeUInt32LE(tile.extra.targetItemId >>> 0, 9);
      if (tile.extra.enabled) flags |= TILE_FLAG_EXTRA_VISUAL;
    } else if (tile.extra.kind === "camera") {
      extraBuf = null;
    } else if (tile.extra.kind === "paintingEasel") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.allocUnsafe(7 + lb.length);
      extraBuf[0] = 35;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
      extraBuf.writeUInt16LE(lb.length, 5);
      lb.copy(extraBuf, 7);
    } else if (tile.extra.kind === "portrait") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.alloc(25 + lb.length);
      extraBuf[0] = 48;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      const isPainted =
        (tile.extra.skinColor ?? 0) !== 0 ||
        tile.extra.face !== 0 ||
        tile.extra.hair !== 0 ||
        tile.extra.mask !== 0;
      if (isPainted) {
        extraBuf.writeUInt32LE((tile.extra.expression ?? 1) >>> 0, 3 + lb.length);
        extraBuf.writeUInt32LE((tile.extra.hairColor ?? 0) >>> 0, 11 + lb.length);
        extraBuf.writeUInt32LE((tile.extra.skinColor ?? 0) >>> 0, 15 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.face & 0xffff, 19 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.mask & 0xffff, 21 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.hair & 0xffff, 23 + lb.length);
      }
    }
  }

  // Fallbacks for tiles that require extra data in upstream.wasm (#689 / VA 317184 / #2458) even if extra was uninitialized
  if (!extraBuf && tile.fg !== 0) {
    if (tile.fg === 3724) {
      // 3724 Spirit Storage Unit has actionType 82 -> the 1.50 client parses it as
      // BlockTypes::Spirit_Storage and ALWAYS reads a 5 byte extra: type 41 + u16 charge +
      // 2 pad bytes (AstroVerse WorldInfo.h:16407-16412). Sending no extra shifted every
      // following tile by 5 bytes, so the whole map decoded as garbage and the client
      // eventually trapped "memory access out of bounds" (place SSU -> leave -> re-enter).
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 41;
    } else if (tile.fg === 2978 || tile.fg === 9268) {
      flags &= ~(TILE_FLAG_EXTRA_VISUAL | TILE_FLAG_HAS_WLS);
      extraBuf = Buffer.alloc(9);
      extraBuf[0] = 24;
    } else if (tile.fg === 5638 || tile.fg === 6948 || tile.fg === 6946) {
      flags &= ~TILE_FLAG_EXTRA_VISUAL;
      extraBuf = Buffer.alloc(15);
      extraBuf[0] = 62;
      const cap = tile.fg === 5638 ? 5000 : 1500;
      extraBuf.writeUInt32LE(cap, 11);
    } else if (tile.fg === 6950 || tile.fg === 6952) {
      extraBuf = Buffer.alloc(13);
      extraBuf[0] = tile.fg === 6950 ? 70 : 69;
    } else if (tile.fg === 2946) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 23;
    } else if (DISPLAY_SHELF_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(17);
      extraBuf[0] = 43;
    } else if (DONATION_MAILBOX_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 12;
    } else if (BULLETIN_STORAGE_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 6;
    } else if (MANNEQUIN_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(26);
      extraBuf[0] = 14;
      extraBuf[3] = defaultMannequinExpression(tile.fg);
      extraBuf.writeUInt32LE(defaultMannequinSkin(tile.fg), 4);
    } else if (CRYSTAL_BLOCK_IDS.has(tile.fg)) {
      extraBuf = Buffer.from([20, 0, 0]);
    } else if (WEATHER_BG_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 40;
      extraBuf.writeInt32LE(14, 1);
    } else if (WEATHER_STUFF_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(10);
      extraBuf[0] = 49;
      extraBuf.writeUInt32LE(2, 1);
      extraBuf.writeInt32LE(50, 5);
    } else if (tile.fg === 6016) {
      extraBuf = Buffer.from([66, 0]);
    } else if (tile.fg === 10058) {
      extraBuf = Buffer.alloc(9);
      extraBuf[0] = 77;
    } else if (tile.fg === 2072) {
      // upstream.wasm (#2458) reads 1 byte for Xenonite (fg 2072) even when TILE_FLAG_HAS_EXTRA is clear.
      omitExtraFlag = true;
      extraBuf = Buffer.from([0]);
    } else if (PROVIDER_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 9;
    } else if (LOCK_FALLBACK_IDS.has(tile.fg)) {
      flags &= ~TILE_FLAG_LOCKED;
      extraBuf = Buffer.alloc(10);
      extraBuf[0] = 3;
    } else if (tile.fg === 6 || tile.fg === 12) {
      extraBuf = Buffer.from([1, 0, 0, 0]);
    } else if (tile.fg === 20) {
      // Same layout as a labelled sign (AstroVerse WorldInfo.h:14032): the trailer is the client's
      // sign id and must be 0, never -1, or the client traps while drawing the empty label.
      extraBuf = Buffer.alloc(7);
      extraBuf[0] = 2;
    } else if (PORTRAIT_IDS.has(tile.fg)) {
      // Portrait (actionType=88): extraType=48, 25 bytes total
      extraBuf = Buffer.alloc(25);
      extraBuf[0] = 48;
    } else if (PAINTING_EASEL_IDS.has(tile.fg)) {
      // Painting Easel (actionType=76): extraType=35, 7 bytes total
      extraBuf = Buffer.alloc(7);
      extraBuf[0] = 35;
    }
  }

  // Only set TILE_FLAG_HAS_EXTRA if extraBuf is actually present!
  if (extraBuf && !omitExtraFlag) {
    flags |= TILE_FLAG_HAS_EXTRA;
  }

  const isChildLocked = (flags & TILE_FLAG_LOCKED) !== 0;
  const hdrLen = isChildLocked ? 10 : 8;
  const out = Buffer.allocUnsafe(hdrLen + (extraBuf ? extraBuf.length : 0));
  out.writeUInt16LE(tile.fg & 0xffff, 0);
  out.writeUInt16LE(tile.bg & 0xffff, 2);
  out.writeUInt16LE(tile.parentIndex & 0xffff, 4);
  // Steam Door (3286): AstroVerse keeps its open state on 0x00400000 (server_pool.h:1220), a
  // bit that cannot survive the u16 write below. The client reads this u16 as the HIGH half of
  // its 32-bit tile flags (form_visual writes fg u16, bg u16 then flags u32 at offset 4), so
  // bit 6 of what we send is the client's 0x00400000. Map the stored bit down, otherwise the
  // door is always delivered closed: solid, and the client respawns anyone inside it.
  let wireFlags = flags & 0xffff;
  if (tile.fg === 3286) {
    wireFlags = (wireFlags & ~TILE_FLAG_OPEN) |
      ((flags & 0x00400000) !== 0 ? TILE_FLAG_OPEN : 0);
  }
  out.writeUInt16LE(wireFlags, 6);
  if (isChildLocked) {
    out.writeUInt16LE(tile.parentIndex & 0xffff, 8);
  }
  if (extraBuf) {
    extraBuf.copy(out, hdrLen);
  }
  return out;
}

export function makeTileUpdatePacket(x: number, y: number, tile: WorldTile, nowMs: number): Buffer {
  return buildTankPacket({
    type: PACKET_SEND_TILE_UPDATE_DATA,
    punchX: x,
    punchY: y,
    flags: TANK_FLAG_EXTENDED,
    extendedData: serializeSingleTile(tile, nowMs),
  });
}

export function makeSendLockPacket(
  ownerUserId: number,
  lockItemId: number,
  lx: number,
  ly: number,
  lockedIndices: number[]
): Buffer {
  if (lockedIndices.length === 0) {
    return buildTankPacket({
      type: PACKET_SEND_LOCK,
      netId: ownerUserId,
      targetNetId: 0,
      value: lockItemId,
      punchX: lx,
      punchY: ly,
      flags: 0,
    });
  }
  const ext = Buffer.allocUnsafe(lockedIndices.length * 2);
  for (let i = 0; i < lockedIndices.length; i++) {
    ext.writeUInt16LE(lockedIndices[i] & 0xffff, i * 2);
  }
  return buildTankPacket({
    type: PACKET_SEND_LOCK,
    netId: ownerUserId,
    targetNetId: lockedIndices.length,
    value: lockItemId,
    punchX: lx,
    punchY: ly,
    flags: TANK_FLAG_EXTENDED,
    extendedData: ext,
  });
}

export function makeWorldMapPacket(
  name: string,
  width: number,
  height: number,
  tiles: WorldTile[],
  objects: DroppedObject[],
  lastObjectUid: number,
  weatherId: number,
  nowMs: number
): Buffer {
  const nameBuf = Buffer.from(name, "utf8");
  const header = Buffer.alloc(6 + 2 + nameBuf.length + 12);
  header.writeUInt16LE(4, 0);
  header.writeUInt32LE(0, 2);
  header.writeUInt16LE(nameBuf.length, 6);
  nameBuf.copy(header, 8);
  const dimsOff = 8 + nameBuf.length;
  header.writeUInt32LE(width, dimsOff);
  header.writeUInt32LE(height, dimsOff + 4);
  header.writeUInt32LE(tiles.length, dimsOff + 8);

  const tileChunks: Buffer[] = [header];
  for (let i = 0; i < tiles.length; i++) {
    tileChunks.push(serializeSingleTile(tiles[i], nowMs));
  }

  // Dropped-object table follows the reference snapshot byte for byte: no padding at all between
  // the last tile and the table, then u32 count, u32 lastUid, 16-byte records (u16 item, f32 x,
  // f32 y, u16 count, u32 uid) and the 6-byte weather tail. Any pad inserted here shifts the table
  // and the client rebuilds garbage objects (invisible piles) instead of the saved ones.
  const objBuf = Buffer.alloc(8 + objects.length * 16 + 6);
  objBuf.writeUInt32LE(objects.length, 0);
  objBuf.writeUInt32LE(lastObjectUid >>> 0, 4);
  for (let i = 0; i < objects.length; i++) {
    const o = objects[i];
    const base = 8 + i * 16;
    objBuf.writeUInt16LE(o.itemId & 0xffff, base + 0);
    objBuf.writeFloatLE(o.x, base + 2);
    objBuf.writeFloatLE(o.y, base + 6);
    objBuf.writeUInt16LE(o.count & 0xffff, base + 10);
    objBuf.writeUInt32LE(o.uid >>> 0, base + 12);
  }
  // Weather tail, same six bytes the working snapshot sends: u16 weather, u16 0, u16 weather.
  const wOff = 8 + objects.length * 16;
  objBuf.writeUInt16LE(weatherId & 0xffff, wOff + 0);
  objBuf.writeUInt16LE(0, wOff + 2);
  objBuf.writeUInt16LE(weatherId & 0xffff, wOff + 4);

  tileChunks.push(objBuf);

  return buildTankPacket({
    type: PACKET_SEND_MAP_DATA,
    flags: TANK_FLAG_EXTENDED,
    extendedData: Buffer.concat(tileChunks),
  });
}

export interface InventorySlot {
  itemId: number;
  count: number;
  equipped?: boolean;
}

export function makeInventoryPacket(backpackSize: number, slots: InventorySlot[]): Buffer {
  const valid = slots.filter((s) => s.count > 0);
  const ext = Buffer.allocUnsafe(7 + valid.length * 4);
  ext[0] = 1;
  ext.writeUInt32LE(backpackSize, 1);
  ext.writeUInt16LE(valid.length, 5);
  for (let i = 0; i < valid.length; i++) {
    const off = 7 + i * 4;
    ext.writeUInt16LE(valid[i].itemId & 0xffff, off);
    ext[off + 2] = Math.min(200, valid[i].count) & 0xff;
    // CRITICAL (Verified against ReGrowtopia-1.50.wasm Func #4579 @ 2068..2110):
    // PlayerItems::Serialize writes invSlot->flags directly WITHOUT populating m_clothes[0..9],
    // and OnSetClothing XOR-toggles invSlot->flags ^= 1 (`1 ^ 1 = 0`) and clears m_clothes[slot]
    // if flags already had bit 0 set! Always send 0 here so the immediately-following
    // OnSetClothing packet cleanly equips every worn item (`0 ^ 1 = 1`) on join & rejoin!
    ext[off + 3] = 0;
  }
  return buildTankPacket({
    type: PACKET_SEND_INVENTORY_STATE,
    flags: TANK_FLAG_EXTENDED,
    extendedData: ext,
  });
}
