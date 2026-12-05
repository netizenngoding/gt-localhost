/**
 * Native Hair Dye / Eye Drops / Contact Lens rendering for the WASM client (Growtopia 1.50).
 *
 * Everything below was read instruction-by-instruction from the client binary and verified
 * in a headless harness that runs the real render functions; the colour model (per-use RGB
 * steps, hair/whites start white, pupils start black) comes from the avatar renderer used by
 * setplannergt.com, which re-implements the native one.
 *
 * Object layout (all verified):
 *   NetAvatar A  - the per-player network object. Its AvatarRenderData D is EMBEDDED at
 *                  A + 516 (SetClothing #1513 is called as `1513(A + 516, A)`, the local
 *                  renderer passes `A + 516`, ...). D + 860 holds the back-pointer to A.
 *   Renderer R   - per-frame render state; #5457/#5460 set `R + 0 = D` every frame.
 *
 * Colour blend, Func #366(a, b, t): per channel max(a + b - 255, 0) (b = -1 is the
 * identity, so white keeps a colour unchanged, black yields black). Colours are the wire
 * layout [A, R, G, B] little endian, alpha in byte 0.
 *
 * Hair (both local and remote):
 *   The hair item renderer #1263 (and the hat renderer #1262) read D + 48 every frame:
 *   `if ((colour & 255) >= 225 && D + 48 != 0) colour = 366(colour, D + 48)` with colour =
 * R + 36 (white unless paintballed), i.e. the hair texture is multiplied by D + 48. D + 48 is
 * never written natively (calloc -> 0 = "no dye"), so STATE body +44 (punchX, ignored by the
 *   native #4565) carries the hair colour and the #4565 prelude stores it at A + 516 + 48 =
 *   A + 564. White (clean hair) is stored as 0 so the native no-dye path is used.
 *   #922 additionally mirrors A + 564 into D + 48 (covers render-data copies that carry the
 *   D + 860 back-pointer) and tints R + 48 (base hair cell of the head sheet) with it.
 *
 * Eyes, Func #921 (R, x, y, p3 = skin, p4 = R + 36, p5, p6). The classic face is composed natively
 *   from two sheets of the same 8x8 cell grid (32x32 cells): the eyes cell (cx, cy) of
 *   player_eyes(_beta) drawn with colour p4 (= white, multiply), plus a "skin layer" repaint of
 *   cell (cx, cy+4) with p3 that carries the brows and the mouth line in skin shade. The eyes
 *   cell bakes sclera + pupils + outline + teeth + lips + brows/mouth in one sprite, so a plain
 *   colour multiply dyes all of them. The sheets the game ships for this are exactly what the
 *   SetPlanner renderer composes (eyes + "layer2" + face line-art), so the dye uses them:
 *     player_face.rttex  = player_eyes with the sclera and the skin-shade pixels removed
 *                          (keeps pupils, eye outline, teeth, lips)  -> everything but the sclera
 *     player_eyes2.rttex = per-cell pupil masks (2x2 per eye)           -> the pupils only
 *   The client never loads player_face as its own texture (it is only a fallback for a missing
 *   player_eyes) and never references player_eyes2 at all, so the two renderer sheet slots are
   repurposed in the renderer sheet loader (#5466):
 *     L1  R+76  (player_eyes)      -> loads "game/player_face.rttex"   (eyes_beta is identical
 *                                     to eyes, and the main draw now uses R+168, see E0)
 *     L2  R+208 (player_arm_pointerup, the "point up" gesture arm) -> loads "game/player_eyes2.rttex"
 *                                     and its cell size is set to 32x32 (native: 8x16)
 *   E0  main eye draw sheet: [R+168] (player_eyes_beta) always. Natively it is [R+76] when
 *       mirrored / [393900] == 0 and [R+168] otherwise; both sheets have identical pixels, so the
 *       mirrored case is unchanged and R+76 is free for player_face.
 *   E1  main eye draw colour p4: p4 -> 366(p4, whites, 1.0)          (whole cell tinted)
 *   E3  special (7, cy) eye draw colour p4: p4 -> 366(p4, whites, 1.0)
 *   E6  after each tinted eye draw (legacy path, whites dyed, cell != 63, row < 4):
 *         if [R+76] != 0:  draw [R+76] (cx, cy) x white      -> pupils / outline / teeth / lips
 *                                                           restored, sclera stays tinted
 *         draw sheet (cx, cy+4) x skinLayerColour           -> brows / mouth restored
 *       skinLayerColour = p3 when the native skin-layer block runs ([393900] mirror rule),
 *       white otherwise -> identical to the untinted face pixel for pixel.
 *   E7  after E6 (legacy path, pupils dyed, cell != 63 / 31, eyes2 global != 0):
 *         draw [R+208] (cx, cy) x pupils                     -> pupils only (per-cell mask)
 *   E5  (native eyes3 pipeline, face types 27/28): after `pupil = 366(255, p4)`: if
 *       (pupils != black) pupil = pupils
 *   Nothing touches the cell selection (local6/8/11/12): expression stays 100% native, every
 *   expression keeps its tinted sclera and white teeth, exactly like SetPlanner's compose.
 *
 * Transport:
 *   - STATE body +44 -> A + 564 (hair, see above).
 *   - STATE body +12 (flags) is stored verbatim at A + 1692 by #4565. Bits 10, 19 and 25
 *     are read natively (riding flags), so the server packs both eye colours around them
 *     (packEyeDye in gamePacket/dye-color.ts): two 12-bit fields (4 bits per channel on the
 *     native 16-step grid), w[0..9] -> bits 0..9, p[0..7] -> bits 11..18, p[8..11] -> bits
 *     20..23, w[10..11] -> bits 26..27. #921 decodes the word once per call into L_WHITES /
 *     L_PUPILS colours (k == 15 renders 0, i.e. black).
 */

const OP_IF = 0x04;
const OP_ELSE = 0x05;
const OP_END = 0x0b;
const OP_CALL = 0x10;
const OP_SELECT = 0x1b;
const OP_LOCAL_GET = 0x20;
const OP_LOCAL_SET = 0x21;
const OP_LOCAL_TEE = 0x22;
const OP_I32_LOAD = 0x28;
const OP_I32_STORE = 0x36;
const OP_I32_CONST = 0x41;
const OP_I32_EQZ = 0x45;
const OP_I32_EQ = 0x46;
const OP_I32_NE = 0x47;
const OP_I32_SUB = 0x6b;
const OP_I32_ADD = 0x6a;
const OP_I32_AND = 0x71;
const OP_I32_XOR = 0x73;
const OP_I64_CONST = 0x42;
const OP_I64_LOAD = 0x29;
const OP_I64_STORE = 0x37;
const OP_I32_STORE8 = 0x3a;
const OP_I32_OR = 0x72;
const OP_I32_SHL = 0x74;
const OP_I32_SHR_U = 0x76;
const OP_I32_GT_U = 0x4b;
const OP_I32_LT_U = 0x49;
const OP_BR_IF = 0x0d;
const OP_I32_LOAD8_U = 0x2d;
const OP_F32_CONST = 0x43;
const OP_F32_LOAD = 0x2a;
const OP_F32_STORE = 0x38;

const BLOCK_VOID = 0x40;
const BLOCK_I32 = 0x7f;

const I32 = 0x7f;

/** Client colour blend Func #366(a, b, t). */
const FUNC_366 = 366;
/** Sprite draw: 322(ctx, sheet, cx, cy, &pos, &size, mode, colour, f32, &tint, p5, p6); ctx = call 315. */
const FUNC_322 = 322;
const FUNC_315 = 315;
/** Func #921 = RenderEyes. */
const FUNC_921 = 921;
/** Func #922 = builds the per-frame render tints (R) from the avatar state (D). */
const FUNC_922 = 922;
/** Func #4565 = type-20 "set character state" packet handler (avatar, packet). */
const FUNC_4565 = 4565;

/** AvatarRenderData is embedded in NetAvatar at +516. */
const A_RENDER_DATA = 516;
/** AvatarRenderData+48: hair dye multiplier read by the hair/hat item renderers. */
const D_HAIR_DYE = 48;
/** NetAvatar + 516 + 48: where the #4565 prelude stores the hair colour. */
const A_HAIR_DYE = A_RENDER_DATA + D_HAIR_DYE;
/** AvatarRenderData+44: hair item base colour (itemdef+68), copied into R+48 by #922. */
const D_HAIR_COLOR = 44;
/** AvatarRenderData+860 -> NetAvatar. */
const D_TO_AVATAR = 860;
/** NetAvatar+1692: STATE flags word, holds the packed eye dye word. */
const A_EYE_DYE = 1692;
/** Renderer+193 bit 0: mirrored (facing left). */
const R_MIRROR = 193;
/** Global byte: when 1 and not mirrored the native skin-layer repaint is skipped. */
const G_FACE_RENDER_MODE = 393900;
/** Renderer+76: natively player_eyes (fallback player_face); repurposed to the player_face line-art sheet. */
const R_FACE = 76;
/** Renderer+168: player_eyes_beta sheet (identical pixels to player_eyes), main eye draw sheet. */
const R_EYES_BETA = 168;
/** Renderer+208: natively the "point up" gesture arm; repurposed to the player_eyes2 pupil masks. */
const R_EYES2 = 208; // native arm_pointerup slot; the eyes2 sheet pointer lives in wasm global `eyes2Global` instead (R+208 stays 0 so RenderArm keeps its fallback)
const EYES2_GLOBAL_FALLBACK = 12;
const OP_GLOBAL_GET = 0x23;
const OP_GLOBAL_SET = 0x24;
/** Func #5466: the renderer sheet loader (Asyncify coroutine), shared by every renderer object
 * (world avatars and the face-render singleton). */
const FUNC_5466 = 5466;
/** Func #358: setTextureCellSize(texture, w, h). */
const FUNC_358 = 358;
const FUNC_393 = 393; // setCellSizeByCount(cols, rows): [88]=cols [92]=rows [96]=texW/cols [100]=texH/rows
/**
 * String pool (passive segment, copied to linear memory at 1025) entries of the sheet file names
 * the loaders copy into their request strings; absolute = pool offset + 1025.
 */
const POOL_FACE_RTEX = 11788; // "game/player_face.rttex"
const POOL_EYES_RTEX = 9107; // "game/player_eyes.rttex"
const POOL_POINTERUP_RTEX = 9480; // "game/player_arm_pointerup.rttex"
/** std::string header stored with the request: {size, capacity | 0x80000000_00}. */
const STRING_HEADER_POINTERUP = 0x800000200000001fn; // size 31, cap 32
const STRING_HEADER_EYES2 = 0x8000002000000017n; // size 23, cap 32
const STRING_HEADER_EYES_BETA = 0x800000200000001bn; // size 27, cap 32 (native eyes_beta request)
const STRING_HEADER_EYES = 0x8000002000000016n; // size 22, cap 32
const POOL_EYES_BETA_RTEX = 12268; // "game/player_eyes_beta.rttex"

/** Scratch locals appended to Func #921 (existing: 8 x i32, 5 x f32). */
const L_PACKED = 20;
const L_WHITES = 21;
const L_PUPILS = 22;
const L_EYES3 = 23; // copy of native local 11 ([R+204] iris1 != 0)
const L_TMP = 24;
/** iris1 sheet pointer borrowed from the face-render singleton (0 = unavailable). */

const F32_ONE = [OP_F32_CONST, 0x00, 0x00, 0x80, 0x3f];
const F32_ZERO = [OP_F32_CONST, 0x00, 0x00, 0x00, 0x00];
const CALL_366 = [OP_CALL, 0xee, 0x02];

function readVarUint(buf: Uint8Array, pos: number): [number, number] {
  let value = 0;
  let shift = 0;
  while (true) {
    const byte = buf[pos++];
    value |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return [value >>> 0, pos];
    shift += 7;
  }
}

function encodeVarUint(value: number): number[] {
  const out: number[] = [];
  let v = value >>> 0;
  while (true) {
    const byte = v & 0x7f;
    v >>>= 7;
    out.push(v !== 0 ? byte | 0x80 : byte);
    if (v === 0) return out;
  }
}

/** `i32.const` with a signed LEB128 immediate (every constant in the snippets below). */
function i32const(v: number): number[] {
  const out: number[] = [];
  let more = true;
  while (more) {
    let byte = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (byte & 0x40) === 0) || (v === -1 && (byte & 0x40) !== 0)) more = false;
    else byte |= 0x80;
    out.push(byte);
  }
  return [OP_I32_CONST, ...out];
}

function callFunc(f: number): number[] {
  return [OP_CALL, ...encodeVarUint(f)];
}

function sleb64(value: bigint): number[] {
  const out: number[] = [];
  let more = true;
  while (more) {
    let byte = Number(value & 0x7fn);
    value >>= 7n;
    if ((value === 0n && (byte & 0x40) === 0) || (value === -1n && (byte & 0x40) !== 0)) more = false;
    else byte |= 0x80;
    out.push(byte);
  }
  return out;
}
/** Little-endian bytes of an 8-character string as an i64 immediate. */
function str64(text: string): number[] {
  let v = 0n;
  for (let i = 7; i >= 0; i--) v = (v << 8n) | BigInt(text.charCodeAt(i) & 0xff);
  return sleb64(BigInt.asIntN(64, v));
}
function i64Store(offset: number): number[] {
  return [OP_I64_STORE, 0x00, ...encodeVarUint(offset)];
}
function i32Load(offset: number): number[] {
  return [OP_I32_LOAD, 0x02, ...encodeVarUint(offset)];
}

function i32Load8U(offset: number): number[] {
  return [OP_I32_LOAD8_U, 0x00, ...encodeVarUint(offset)];
}

function i32Store(offset: number): number[] {
  return [OP_I32_STORE, 0x02, ...encodeVarUint(offset)];
}

function localGet(i: number): number[] {
  return [OP_LOCAL_GET, ...encodeVarUint(i)];
}

function findSequence(buf: Uint8Array, needle: number[], from = 0): number {
  outer: for (let i = from; i <= buf.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (buf[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

/** Returns the single match position, throwing when the pattern is missing or ambiguous. */
/** Last occurrence of `needle` at or before `from` (-1 if none). */
function rfindSequence(buf: Uint8Array, needle: number[], from: number): number {
  for (let i = Math.min(from, buf.length - needle.length); i >= 0; i--) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) if (buf[i + j] !== needle[j]) { ok = false; break; }
    if (ok) return i;
  }
  return -1;
}
function findUnique(buf: Uint8Array, needle: number[], what: string): number {
  const at = findSequence(buf, needle);
  if (at < 0 || findSequence(buf, needle, at + 1) >= 0) {
    throw new Error(`[dye-appearance] ${what} pattern not unique`);
  }
  return at;
}

interface Edit {
  at: number;
  remove: number;
  insert: number[];
}

function applyEdits(body: Uint8Array, edits: Edit[]): Uint8Array {
  const sorted = [...edits].sort((a, b) => a.at - b.at);
  const out: number[] = [];
  let cur = 0;
  for (const e of sorted) {
    if (e.at < cur) throw new Error("[dye-appearance] overlapping edits");
    for (let i = cur; i < e.at; i++) out.push(body[i]);
    out.push(...e.insert);
    cur = e.at + e.remove;
  }
  for (let i = cur; i < body.length; i++) out.push(body[i]);
  return new Uint8Array(out);
}

/** Appends `count` extra i32 locals as a new locals group so existing indices never shift. */
function withExtraI32Locals(body: Uint8Array, count: number, expectedLocals: number[]): Uint8Array {
  if (body[0] !== expectedLocals.length / 2) throw new Error("[dye-appearance] unexpected locals group count");
  for (let i = 0; i < expectedLocals.length; i++) if (body[1 + i] !== expectedLocals[i]) {
    throw new Error("[dye-appearance] unexpected locals layout");
  }
  const header = expectedLocals.length / 2 + 1;
  return new Uint8Array([header, ...expectedLocals, count, I32, ...body.subarray(1 + expectedLocals.length)]);
}

/**
 * Func #4565 (avatar, packet): locals (2 x i32, 4 x f32). packet = STATE body (t = buf + 4).
 * Inserts, right after the locals header (no locals touched):
 *   *(avatar + 516 + 48) = packet[44] == 0xFFFFFFFF ? 0 : packet[44];   // hair colour, 0 = none
 */
function patchFunc4565(body: Uint8Array): Uint8Array {
  if (body[0] !== 0x02 || body[1] !== 0x02 || body[2] !== 0x7f || body[3] !== 0x04 || body[4] !== 0x7d) {
    throw new Error("[dye-appearance] Unexpected Func #4565 locals signature");
  }
  const hairColour = [...localGet(1), ...i32Load(44)];
  const prelude = [
    ...localGet(0),
    ...hairColour,
    ...i32const(-1),
    OP_I32_EQ,
    OP_IF, BLOCK_I32,
      ...i32const(0),
    OP_ELSE,
      ...hairColour,
    OP_END,
    ...i32Store(A_HAIR_DYE),
  ];
  return applyEdits(body, [{ at: 5, remove: 0, insert: prelude }]);
}

/**
 * Func #922 (R, paintball): right after the native `R+48 = D+44` store (local 3, the skin
 * scratch, is dead from here on):
 *   A = D+860; if (A) D+48 = A+564            // render-data copies pick the dye up too
 *   R+48 = D+48 ? 366(D+44 || white, D+48, 1.0) : D+44
 * so the base hair layer picks the dye up exactly like the hair item renderers do.
 */
function patchFunc922(body: Uint8Array): Uint8Array {
  const storeSig = [...localGet(0), ...localGet(2), ...i32Load(D_HAIR_COLOR), ...i32Store(D_HAIR_DYE)];
  const at = findUnique(body, storeSig, "Func #922 hair store");
  const d = [...localGet(0), OP_I32_LOAD, 0x02, 0x00]; // D = R+0
  const avatar = [...localGet(3), ...i32Load(D_TO_AVATAR)];
  const insert = [
    // A = [D+860]; if (A) [D+48] = [A+564]
    ...d, OP_LOCAL_SET, 3,
    ...avatar,
    OP_IF, BLOCK_VOID,
      ...localGet(3), ...avatar, ...i32Load(A_HAIR_DYE), ...i32Store(D_HAIR_DYE),
    OP_END,
    // R+48 = D+48 ? 366(D+44 || white, D+48, 1.0) : D+44
    ...localGet(0),
    ...localGet(0), OP_I32_LOAD, 0x02, 0x00, ...i32Load(D_HAIR_DYE), OP_LOCAL_TEE, 3,
    OP_IF, BLOCK_I32,
      ...localGet(0), OP_I32_LOAD, 0x02, 0x00, ...i32Load(D_HAIR_COLOR), OP_LOCAL_TEE, 3,
      OP_I32_EQZ,
      OP_IF, BLOCK_I32, ...i32const(-1), OP_ELSE, ...localGet(3), OP_END,
      ...localGet(0), OP_I32_LOAD, 0x02, 0x00, ...i32Load(D_HAIR_DYE),
      ...F32_ONE, ...CALL_366,
    OP_ELSE,
      ...localGet(0), OP_I32_LOAD, 0x02, 0x00, ...i32Load(D_HAIR_COLOR),
    OP_END,
    ...i32Store(D_HAIR_DYE),
  ];
  return applyEdits(body, [{ at: at + storeSig.length, remove: 0, insert }]);
}

/**
 * `decode3(w12) -> 0xFF | R << 8 | G << 16 | B << 24` with `channel(k) = k == 15 ? 0 : 255 - 16k`.
 * Appended to the module as a new function; body bytes are returned without the size prefix.
 */
function decode3FunctionBody(): Uint8Array {
  const channel = (shift: number): number[] => [
    ...localGet(0), ...(shift ? [OP_I32_CONST, shift, OP_I32_SHR_U] : []), OP_I32_CONST, 0x0f, OP_I32_AND, OP_LOCAL_SET, 1,
    OP_I32_CONST, 0, // value when k == 15
    ...i32const(255), ...localGet(1), OP_I32_CONST, 4, OP_I32_SHL, OP_I32_SUB, // 255 - (k << 4)
    ...localGet(1), OP_I32_CONST, 0x0f, OP_I32_EQ,
    OP_SELECT,
  ];
  return new Uint8Array([
    0x01, 0x01, I32, // locals: 1 x i32
    ...channel(0), OP_I32_CONST, 8, OP_I32_SHL, // R
    ...channel(4), OP_I32_CONST, 16, OP_I32_SHL, OP_I32_OR, // G
    ...channel(8), OP_I32_CONST, 24, OP_I32_SHL, OP_I32_OR, // B
    ...i32const(0xff), OP_I32_OR, // A (byte 0)
    OP_END,
  ]);
}

/**
 * Func #5466 (renderer sheet loader, an Asyncify coroutine): every sheet is requested by copying its
 * file name from the string pool into a std::string and awaiting the texture, then the texture
 * gets its cell size set through Func #358.
 *   L1  R+76 keeps its native sheet (player_eyes) - it is the main eye draw
 *   L2  the player_arm_pointerup request becomes "game/player_eyes2.rttex" (R+208 = pupil masks)
 *       with the eyes sheet cell layout (8x8 cells of 32 px)
 *   L3  the two player_eyes_beta requests become "game/player_face.rttex" (R+168 = line-art sheet;
 *       the client ships no eyes_beta, so natively R+168 just falls back to R+76)
 */
function patchLoader(body: Uint8Array, tolerant: boolean, eyes2Global: number): Uint8Array {
  const edits: Edit[] = [];
  // (R+76 keeps loading its native sheet, player_eyes: it is the main eye draw, exactly as in the game)
  // pointerup file name copy: `local.get 1; i32.const <chunk>; i64.load; i64.store off` x4, `store8 31`
  const copyStart = findSequence(body, [...localGet(1), ...i32const(POOL_POINTERUP_RTEX + 23), OP_I64_LOAD]);
  const copyEnd = copyStart < 0 ? -1 : findSequence(body, [OP_I32_STORE8, 0x00, 31], copyStart);
  if (copyStart < 0 || copyEnd < 0) {
    if (tolerant) return body;
    throw new Error("[dye-appearance] loader: pointerup file name copy not found");
  }
  edits.push({
    at: copyStart,
    remove: copyEnd + 3 - copyStart,
    insert: [
      ...localGet(1), ...[OP_I64_CONST, ...str64("game/pla")], ...i64Store(0),
      ...localGet(1), ...[OP_I64_CONST, ...str64("yer_eyes")], ...i64Store(8),
      ...localGet(1), ...[OP_I64_CONST, ...str64("2.rttex\0")], ...i64Store(16),
      ...localGet(1), ...i32const(0), OP_I32_STORE8, 0x00, 23,
    ],
  });
  const oldHeader = [OP_I64_CONST, ...sleb64(BigInt.asIntN(64, STRING_HEADER_POINTERUP))];
  // the std::string header of this request sits right before the file name copy (other requests
  // share the same 31-byte header), so search backwards from the copy
  const headerAt = rfindSequence(body, oldHeader, copyStart);
  if (headerAt < 0) {
    if (tolerant) return body;
    throw new Error("[dye-appearance] loader: pointerup string header not found");
  }
  edits.push({ at: headerAt, remove: oldHeader.length, insert: [OP_I64_CONST, ...sleb64(BigInt.asIntN(64, STRING_HEADER_EYES2))] });
  // L3: eyes_beta file name copy (two identical blocks): pool chunks -> inline "game/player_face.rttex\0"
  // (copy order is `i32.load +23`, then i64 chunks +16, +8, +0 — start at the first one)
  const betaChunk = [...localGet(1), ...i32const(POOL_EYES_BETA_RTEX + 23), OP_I32_LOAD];
  const betaCopy: Edit[] = [];
  for (let at = findSequence(body, betaChunk); at >= 0; at = findSequence(body, betaChunk, at + 1)) {
    const end = findSequence(body, [OP_I32_STORE8, 0x00, 27], at);
    if (end < 0) continue;
    // layout: `local.get 2; i64.const <header>; i64.store 28; local.get 2; local.get 1; i32.store 24;`
    // then `local.get 1; i32.const 12291; i32.load; i32.store 23` and the three i64 chunks -> the header is
    // the closest one before the copy (other 27-byte requests exist, so do not match globally)
    const hdr = rfindSequence(body, [OP_I64_CONST, ...sleb64(BigInt.asIntN(64, STRING_HEADER_EYES_BETA))], at);
    if (hdr < 0 || at - hdr > 80) throw new Error("[dye-appearance] loader: eyes_beta string header not found");
    betaCopy.push({
      at: hdr,
      remove: 1 + sleb64(BigInt.asIntN(64, STRING_HEADER_EYES_BETA)).length,
      insert: [OP_I64_CONST, ...sleb64(BigInt.asIntN(64, STRING_HEADER_EYES))],
    });
    betaCopy.push({
      at,
      remove: end + 3 - at,
      insert: [
        ...localGet(1), ...[OP_I64_CONST, ...str64("game/pla")], ...i64Store(0),
        ...localGet(1), ...[OP_I64_CONST, ...str64("yer_face")], ...i64Store(8),
        ...localGet(1), ...[OP_I64_CONST, ...str64(".rttex\0\0")], ...i64Store(16),
        ...localGet(1), ...i32const(0), OP_I32_STORE8, 0x00, 22,
      ],
    });
  }
  if (betaCopy.length !== 4) {
    if (tolerant) return body;
    throw new Error(`[dye-appearance] loader: expected 2 eyes_beta request blocks, found ${betaCopy.length / 2}`);
  }
  edits.push(...betaCopy);
  // cell size: `local.get 0; i32.load offset=208; i32.const 8; i32.const 16; call 358` -> the eyes
  // sheet layout (8x8 cells of 32x32 px), i.e. exactly what the native loader does for R+76:
  // `i32.const 8; i32.const 8; call 393`.
  // the eyes2 sheet must NOT land in R+208: #1510 RenderArm reads [R+208] every frame and, when it is
  // non-zero, draws it as the "pointer up" arm (two solid squares above the head) -> keep the pointer in
  // a dedicated wasm global instead (R+208 stays 0, RenderArm keeps its native fallback)
  const storeSig = [...localGet(0), ...localGet(4), OP_I32_STORE, 0x02, ...encodeVarUint(R_EYES2)];
  const storeAt = findUnique(body, storeSig, "loader: pointerup sheet store");
  edits.push({ at: storeAt, remove: storeSig.length, insert: [...localGet(4), OP_GLOBAL_SET, ...encodeVarUint(eyes2Global)] });
  // the guarded cell-size block itself is entered on `[R+208] != 0` -> read the global there too
  const guardSig = [...localGet(0), ...i32Load(R_EYES2), OP_LOCAL_TEE, 1, OP_IF, BLOCK_VOID];
  const guardAt = findUnique(body, guardSig, "loader: pointerup cell guard");
  edits.push({ at: guardAt, remove: guardSig.length, insert: [...[OP_GLOBAL_GET, ...encodeVarUint(eyes2Global)], OP_LOCAL_TEE, 1, OP_IF, BLOCK_VOID] });
  const cellSig = [...localGet(0), ...i32Load(R_EYES2), ...i32const(8), ...i32const(16), ...callFunc(FUNC_358)];
  const cellAt = findSequence(body, cellSig);
  if (cellAt < 0) {
    if (tolerant) return body;
    throw new Error("[dye-appearance] loader: pointerup cell size not found");
  }
  edits.push({ at: cellAt, remove: cellSig.length, insert: [...[OP_GLOBAL_GET, ...encodeVarUint(eyes2Global)], ...i32const(8), ...i32const(8), ...callFunc(FUNC_393)] });
  // L4: the eyes_beta slot now holds its own sheet object (player_face), which never receives the
  // cell size the native loader only sets for R+76 -> give R+168 the same 8x8 cell layout
  // (guarded: the sheet may be absent): right after `local.get 0; i32.load offset=76; 8; 8; call 393`
  const faceCellSig = [...localGet(0), ...i32Load(R_FACE), ...i32const(8), ...i32const(8), ...callFunc(FUNC_393)];
  const faceCellAt = findUnique(body, faceCellSig, "loader: eyes cell size");
  edits.push({
    at: faceCellAt + faceCellSig.length,
    remove: 0,
    insert: [
      ...localGet(0), ...i32Load(R_EYES_BETA), OP_LOCAL_TEE, 1,
      OP_IF, BLOCK_VOID,
        ...localGet(1), ...i32const(8), ...i32const(8), ...callFunc(FUNC_393),
      OP_END,
    ],
  });
  return applyEdits(body, edits);
}

/**
 * Func #921 (RenderEyes): locals (8 x i32, 5 x f32), params (R, x, y, p3 skin, p4, p5, p6).
 *   prelude: packed = [[R+0]+860]+1692 (guarded),
 *            whites = decode3((packed & 0x3FF) | ((packed >>> 26 & 3) << 10)),
 *            pupils = decode3(((packed >>> 11) & 0xFF) | ((packed >>> 20 & 0xF) << 8))
 *   E0  main eye draw sheet: [R+76] -> [R+168] in both selects
 *   E1  main draw colour p4:            p4 -> 366(p4, whites, 1.0)
 *   E6  after main draw (whites dyed):  [R+76] (cx, cy) x white, then sheet (cx, cy+4) x skinLayerColour
 *   (every overlay draw first restores the frame's raw/size slots, because #322 scales them in place)
 *   E3  special (7, cy) draw colour p4: p4 -> 366(p4, whites, 1.0), then the same two overlays
 *   E7  after E6 (pupils dyed):         global<eyes2> (cx, cy) x pupils
 *   E5  eyes3 iris1 draw: after `pupil = 366(255, p4)`: if (pupils != black) pupil = pupils
 */
function patchFunc921(body: Uint8Array, decode3: number, eyes2Global: number): Uint8Array {
  const expectedLocals = [0x08, 0x7f, 0x05, 0x7d];
  body = withExtraI32Locals(body, 5, expectedLocals);
  const load = (local: number, offset: number): number[] => [...localGet(local), ...i32Load(offset)];
  const prelude = [
    ...load(0, 0), OP_LOCAL_SET, L_PACKED, // D
    ...localGet(L_PACKED), OP_I32_EQZ,
    OP_IF, BLOCK_I32,
      OP_I32_CONST, 0,
    OP_ELSE,
      ...localGet(L_PACKED), ...i32Load(D_TO_AVATAR), OP_LOCAL_TEE, L_PACKED,
      OP_IF, BLOCK_I32, ...localGet(L_PACKED), ...i32Load(A_EYE_DYE), OP_ELSE, OP_I32_CONST, 0, OP_END,
    OP_END,
    OP_LOCAL_SET, L_PACKED,
    // whites field: (w & 0x3FF) | (((w >>> 26) & 3) << 10)
    ...localGet(L_PACKED), ...i32const(0x3ff), OP_I32_AND,
    ...localGet(L_PACKED), ...i32const(26), OP_I32_SHR_U, ...i32const(3), OP_I32_AND, ...i32const(10), OP_I32_SHL,
    OP_I32_OR, ...callFunc(decode3), OP_LOCAL_SET, L_WHITES,
    // pupils field: ((w >>> 11) & 0xFF) | (((w >>> 20) & 0xF) << 8)
    ...localGet(L_PACKED), ...i32const(11), OP_I32_SHR_U, ...i32const(0xff), OP_I32_AND,
    ...localGet(L_PACKED), ...i32const(20), OP_I32_SHR_U, ...i32const(0xf), OP_I32_AND, ...i32const(8), OP_I32_SHL,
    OP_I32_OR, ...callFunc(decode3), OP_LOCAL_SET, L_PUPILS,
    // no STATE word yet (packed == 0): treat as undyed -> pupils black (decode3(0) would be white)
    ...localGet(L_PACKED), OP_I32_EQZ,
    OP_IF, BLOCK_VOID, ...i32const(0xff), OP_LOCAL_SET, L_PUPILS, OP_END,
  ];

  const edits: Edit[] = [{ at: 1 + expectedLocals.length + 2, remove: 0, insert: prelude }]; // after the extended locals header

  // native reuses local 11 as a pointer inside the `cell == 30` block, so keep our own copy of the
  // eyes3 flag: `i32.ne; local.set 11` -> `...; local.tee 11; local.set L_EYES3`
  const e3flagAt = findUnique(body, [OP_I32_NE, OP_LOCAL_SET, 11], "Func #921 local11 set");
  edits.push({ at: e3flagAt + 1, remove: 2, insert: [OP_LOCAL_TEE, 11, OP_LOCAL_SET, L_EYES3] });

  // E0: `local.get 0; i32.const 76; i32.const 168; local.get 0; load16 193; 1; and; select;
  //      i32.const 76; i32.const 393900; load16; select; i32.add; i32.load; local.tee 10`
  //      -> sheet = ([393900] ? (mirror ? [R+76] : [R+168]) : [R+76]) becomes [R+168] always.
  // E0: `local.get 0; i32.const 76; i32.const 168; local.get 0; load16 193; 1; and; select;
  //      i32.const 76; i32.const 393900; load16; select; i32.add; i32.load; local.tee 10`
  //      native: sheet = ([393900] ? (mirror ? [R+76] : [R+168]) : [R+76]).  R+168 now holds the
  //      line-art sheet, so the main eye draw must always be the eyes sheet: 168 -> 76.
  const selA = [...localGet(0), ...i32const(R_FACE), ...i32const(R_EYES_BETA), ...localGet(0)];
  const aAt = findUnique(body, selA, "Func #921 sheet select (mirror)");
  edits.push({ at: aAt + localGet(0).length + i32const(R_FACE).length, remove: i32const(R_EYES_BETA).length, insert: i32const(R_FACE) });

  const whitesTail = [...localGet(L_WHITES), ...F32_ONE, ...CALL_366]; // `local.get 4` + this = 366(p4, whites, 1.0)

  // Eye draw tail: `..., 2, local.get 4, 0.0, local.get 7, <sizeOff>, i32.add, local.get 5, 0, call 322`
  const drawSig = (sizeOff: number): number[] => [
    ...i32const(2), ...localGet(4), ...F32_ZERO, ...localGet(7), ...i32const(sizeOff), OP_I32_ADD, ...localGet(5), ...i32const(0), ...callFunc(FUNC_322),
  ];
  const e1Sig = drawSig(120); // main eye draw (x @+136, y @+128, size @+120)
  const e3Sig = drawSig(48);  // special (7, cy) draw (x @-64, y @+56, size @+48)
  const e1At = findUnique(body, e1Sig, "Func #921 E1 whites");
  edits.push({ at: e1At + 2 + 2, remove: 0, insert: whitesTail });
  const e3At = findUnique(body, e3Sig, "Func #921 E3 special whites");
  edits.push({ at: e3At + 2 + 2, remove: 0, insert: whitesTail });

  // #322 mutates the frame in place: `[raw] *= ctx` (slots yOff, yOff+4) and `[size] *= ctx` (sOff, sOff+4).
  // A second draw through the same frame would therefore see the raw offset scaled twice (ctx^2),
  // a third one ctx^3, ... which is exactly the "each layer floats higher than the previous one" bug.
  // Native code never reuses a frame, so before every overlay draw we restore the slots to the
  // state the native fill left them in: [yOff+4] = [R+60], [yOff] = [R+56], [sOff..sOff+8] = 0.
  const f32Load = (offset: number): number[] => [OP_F32_LOAD, 0x02, ...encodeVarUint(offset)];
  const f32Store = (offset: number): number[] => [OP_F32_STORE, 0x02, ...encodeVarUint(offset)];
  const refillFrame = (yOff: number, sOff: number): number[] => [
    ...localGet(7), ...localGet(0), ...f32Load(60), ...f32Store(yOff + 4),
    ...localGet(7), ...localGet(0), ...f32Load(56), ...f32Store(yOff),
    ...localGet(7), OP_I64_CONST, 0x00, OP_I64_STORE, 0x03, ...encodeVarUint(sOff),
  ];
  // One overlay sprite draw: call 322(ctx, sheet, cx, cy, &x, &y, 2, colour, 0.0, &size, p5, 0)
  // through the frame slots the preceding native eye draw filled (restored first, see refillFrame).
  const drawTail = (sheet: number[], cx: number[], cy: number[], colour: number[], xOff: number, yOff: number, sOff: number): number[] => [
    ...refillFrame(yOff, sOff),
    ...callFunc(FUNC_315), ...sheet, ...cx, ...cy,
    ...localGet(7), ...i32const(xOff), OP_I32_ADD,
    ...localGet(7), ...i32const(yOff), OP_I32_ADD,
    ...i32const(2), ...colour, ...F32_ZERO,
    ...localGet(7), ...i32const(sOff), OP_I32_ADD,
    ...localGet(5), ...i32const(0), ...callFunc(FUNC_322),
  ];
  // Native skin-layer colour: the native block draws (cx, cy+4) x p3 unless
  // ([393900] & ~mirror & 1), in which case the baked sprite colours are what the player sees.
  const skinLayerColour = [
    ...i32const(G_FACE_RENDER_MODE), ...i32Load8U(0),
    ...localGet(0), ...i32Load8U(R_MIRROR), ...i32const(-1), OP_I32_XOR, OP_I32_AND, ...i32const(1), OP_I32_AND,
    OP_IF, BLOCK_I32, ...i32const(-1), OP_ELSE, ...localGet(3), OP_END,
  ];
  // whites dyed && legacy path (local11 == 0) && cell != 63 && row < 4
  const overlayGuard = [
    ...localGet(L_WHITES), ...i32const(0xffffffff), OP_I32_NE,
    ...localGet(L_EYES3), OP_I32_EQZ, OP_I32_AND,
    ...localGet(6), ...i32const(63), OP_I32_NE, OP_I32_AND,
    ...localGet(8), ...i32const(4), OP_I32_LT_U, OP_I32_AND,
  ];
  // E6: [R+76] (cx, cy) x white (if loaded), then (cx, cy+4) x skin-layer colour
  const overlays = (cx: number[], xOff: number, yOff: number, sOff: number): number[] => [
    ...overlayGuard,
    OP_IF, BLOCK_VOID,
      ...load(0, R_EYES_BETA), OP_LOCAL_SET, L_TMP,
      ...localGet(L_TMP),
      OP_IF, BLOCK_VOID, ...drawTail(localGet(L_TMP), cx, localGet(8), i32const(-1), xOff, yOff, sOff), OP_END,
      ...drawTail(localGet(10), cx, [...localGet(8), ...i32const(4), OP_I32_ADD], skinLayerColour, xOff, yOff, sOff),
    OP_END,
  ];
  // E7: [R+208] (cx, cy) x pupils (cell 31 = (7,3) has a mask but no pupils in the eyes sheet)
  // E7: [R+208] (cx, cy) x pupils (the sheet holds per-cell pupil masks; an empty cell is a no-op)
  const e7 = (cx: number[], xOff: number, yOff: number, sOff: number): number[] => [
    ...[OP_GLOBAL_GET, ...encodeVarUint(eyes2Global)], OP_LOCAL_SET, L_TMP,
    ...localGet(L_TMP),
    OP_IF, BLOCK_VOID,
      ...localGet(L_PUPILS), ...i32const(0xff), OP_I32_NE,
      ...localGet(L_EYES3), OP_I32_EQZ, OP_I32_AND,
      ...localGet(6), ...i32const(63), OP_I32_NE, OP_I32_AND,
      OP_IF, BLOCK_VOID, ...drawTail(localGet(L_TMP), cx, localGet(8), localGet(L_PUPILS), xOff, yOff, sOff), OP_END,
    OP_END,
  ];
  edits.push({ at: e1At + e1Sig.length, remove: 0, insert: [...overlays(localGet(12), 136, 128, 120), ...e7(localGet(12), 136, 128, 120)] }); // after the main `call 322`
  // special draw stores x at `local7 - (-64)` = local7 + 64 (native emits `i32.const -64; i32.sub`), y at +56, size at +48
  edits.push({ at: e3At + e3Sig.length, remove: 0, insert: [...overlays(i32const(7), 64, 56, 48), ...e7(i32const(7), 64, 56, 48)] }); // after the special `call 322`

  // E5: `i32.const 255, local.get 4, 1.0, call 366, local.set 14` -> pupil override.
  const e5 = [...i32const(255), ...localGet(4), ...F32_ONE, ...CALL_366, OP_LOCAL_SET, 14];
  const e5At = findUnique(body, e5, "Func #921 E5 pupil");
  edits.push({
    at: e5At + e5.length,
    remove: 0,
    insert: [
      ...localGet(L_PUPILS), ...i32const(0xff), OP_I32_NE,
      OP_IF, BLOCK_VOID, ...localGet(L_PUPILS), OP_LOCAL_SET, 14, OP_END,
    ],
  });

  return applyEdits(body, edits);
}

/** Finds (or appends) the type index of `(func (param i32) (result i32))`. */
function i32ToI32TypeIndex(typePayload: Uint8Array): { index: number; payload: Uint8Array } {
  let pos = 0;
  const [count, next] = readVarUint(typePayload, pos);
  pos = next;
  let index = -1;
  for (let i = 0; i < count && index < 0; i++) {
    if (typePayload[pos] !== 0x60) throw new Error("[dye-appearance] unexpected type form in type section");
    pos++;
    const [pCount, p1] = readVarUint(typePayload, pos);
    pos = p1;
    const params: number[] = [];
    for (let k = 0; k < pCount; k++) params.push(typePayload[pos++]);
    const [rCount, r2] = readVarUint(typePayload, pos);
    pos = r2;
    const results: number[] = [];
    for (let k = 0; k < rCount; k++) results.push(typePayload[pos++]);
    if (params.length === 1 && params[0] === I32 && results.length === 1 && results[0] === I32) index = i;
  }
  if (index >= 0) return { index, payload: typePayload };
  return { index: count, payload: new Uint8Array([...encodeVarUint(count + 1), ...typePayload.subarray(1), 0x60, 0x01, I32, 0x01, I32]) };
}

function countImportedFuncs(importPayload: Uint8Array): number {
  let pos = 0;
  const [count, next] = readVarUint(importPayload, pos);
  pos = next;
  let funcs = 0;
  for (let i = 0; i < count; i++) {
    const [mLen, p1] = readVarUint(importPayload, pos);
    pos = p1 + mLen;
    const [nLen, p2] = readVarUint(importPayload, pos);
    pos = p2 + nLen;
    const kind = importPayload[pos++];
    if (kind === 0) {
      funcs++;
      const [, p3] = readVarUint(importPayload, pos);
      pos = p3;
    } else if (kind === 1) {
      pos++;
      const flags = importPayload[pos++];
      if (flags & 1) {
        const [, p4] = readVarUint(importPayload, pos);
        pos = p4;
      }
    } else if (kind === 2) {
      const flags = importPayload[pos++];
      const [, p3] = readVarUint(importPayload, pos);
      pos = p3;
      if (flags & 1) {
        const [, p4] = readVarUint(importPayload, pos);
        pos = p4;
      }
    } else if (kind === 3) {
      pos += 2;
    }
  }
  return funcs;
}

/** Patches Hair Dye, Eye Drops, and Contact Lens rendering into the WASM client module. */
export function patchDyeAppearance(input: Uint8Array, only?: Set<number>, tolerant = false): Uint8Array {
  let pos = 8;
  let importedFuncs = 308;
  let decode3Type = -1;
  let definedFuncs = 0;
  let eyes2Global = -1;
  const sections: Array<{ id: number; payload: Uint8Array }> = [];

  while (pos < input.length) {
    const id = input[pos++];
    const [size, start] = readVarUint(input, pos);
    const end = start + size;
    const payload = input.subarray(start, end);
    pos = end;
    sections.push({ id, payload });
    if (id === 2) importedFuncs = countImportedFuncs(payload);
    if (id === 3) [definedFuncs] = readVarUint(payload, 0);
    if (id === 6) [eyes2Global] = readVarUint(payload, 0);
  }
  if (eyes2Global < 0) eyes2Global = EYES2_GLOBAL_FALLBACK;

  const decode3 = importedFuncs + definedFuncs; // index of the function we append
  const out: Array<{ id: number; payload: Uint8Array }> = [];

  for (const sec of sections) {
    if (sec.id === 1) {
      const t = i32ToI32TypeIndex(sec.payload);
      decode3Type = t.index;
      out.push({ id: sec.id, payload: t.payload });
    } else if (sec.id === 6) {
      // append one mutable i32 global (init 0): the eyes2 sheet pointer shared by #5466 and #921
      out.push({ id: sec.id, payload: new Uint8Array([...encodeVarUint(eyes2Global + 1), ...sec.payload.subarray(readVarUint(sec.payload, 0)[1]), 0x7f, 0x01, 0x41, 0x00, 0x0b]) });
    } else if (sec.id === 3) {
      const [count, next] = readVarUint(sec.payload, 0);
      out.push({ id: sec.id, payload: new Uint8Array([...encodeVarUint(count + 1), ...sec.payload.subarray(next), ...encodeVarUint(decode3Type)]) });
    } else if (sec.id === 10) {
      const [fnCount, bodyStart] = readVarUint(sec.payload, 0);
      let cur = bodyStart;
      const bodies: Uint8Array[] = [];
      const touched = new Set<number>();
      for (let i = 0; i < fnCount; i++) {
        const [bodyLen, bStart] = readVarUint(sec.payload, cur);
        let body = sec.payload.subarray(bStart, bStart + bodyLen);
        const fid = importedFuncs + i;
        if (only && !only.has(fid)) {
          bodies.push(body);
          cur = bStart + bodyLen;
          continue;
        }
        if (fid === FUNC_4565) body = patchFunc4565(body);
        else if (fid === FUNC_922) body = patchFunc922(body);
        else if (fid === FUNC_921) body = patchFunc921(body, decode3, eyes2Global);
        else if (fid === FUNC_5466) {
          const patched = patchLoader(body, tolerant, eyes2Global);
          if (patched === body) continue;
          body = patched;
        } else {
          bodies.push(body);
          cur = bStart + bodyLen;
          continue;
        }
        touched.add(fid);
        bodies.push(body);
        cur = bStart + bodyLen;
      }
      for (const f of only ? [...only] : [FUNC_4565, FUNC_922, FUNC_921, ...(tolerant ? [] : [FUNC_5466])]) {
        if (!touched.has(f)) throw new Error(`[dye-appearance] Func #${f} missing from the code section`);
      }
      bodies.push(decode3FunctionBody());
      const chunks: number[] = [...encodeVarUint(fnCount + 1)];
      for (const body of bodies) {
        chunks.push(...encodeVarUint(body.length));
        for (let j = 0; j < body.length; j++) chunks.push(body[j]);
      }
      out.push({ id: sec.id, payload: new Uint8Array(chunks) });
    } else {
      out.push(sec);
    }
  }
  if (decode3Type < 0) throw new Error("[dye-appearance] type section not found");

  const totalBody: number[] = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
  for (const sec of out) {
    totalBody.push(sec.id, ...encodeVarUint(sec.payload.length));
    for (let j = 0; j < sec.payload.length; j++) totalBody.push(sec.payload[j]);
  }
  const output = new Uint8Array(totalBody);
  if (!WebAssembly.validate(output)) {
    throw new Error("[dye-appearance] Patched WASM failed WebAssembly.validate()");
  }
  return output;
}

/** Exposed for tests: the decode3 body, so it can be unit-tested in isolation. */
export function decode3FunctionBodyForTest(): Uint8Array {
  return decode3FunctionBody();
}
