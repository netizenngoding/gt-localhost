"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod2, isNodeMode, target) => (target = mod2 != null ? __create(__getProtoOf(mod2)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod2 || !mod2.__esModule ? __defProp(target, "default", { value: mod2, enumerable: true }) : target,
  mod2
));

// tests/dye-appearance-wasm.ts
var import_strict = __toESM(require("node:assert/strict"));
var import_node_fs = __toESM(require("node:fs"));

// server/client/dye-appearance.ts
var OP_IF = 4;
var OP_ELSE = 5;
var OP_END = 11;
var OP_CALL = 16;
var OP_SELECT = 27;
var OP_LOCAL_GET = 32;
var OP_LOCAL_SET = 33;
var OP_LOCAL_TEE = 34;
var OP_I32_LOAD = 40;
var OP_I32_STORE = 54;
var OP_I32_CONST = 65;
var OP_I32_EQZ = 69;
var OP_I32_EQ = 70;
var OP_I32_NE = 71;
var OP_I32_SUB = 107;
var OP_I32_ADD = 106;
var OP_I32_AND = 113;
var OP_I32_XOR = 115;
var OP_I64_CONST = 66;
var OP_I64_LOAD = 41;
var OP_I64_STORE = 55;
var OP_I32_STORE8 = 58;
var OP_I32_OR = 114;
var OP_I32_SHL = 116;
var OP_I32_SHR_U = 118;
var OP_I32_LT_U = 73;
var OP_I32_LOAD8_U = 45;
var OP_F32_CONST = 67;
var OP_F32_LOAD = 42;
var OP_F32_STORE = 56;
var BLOCK_VOID = 64;
var BLOCK_I32 = 127;
var I32 = 127;
var FUNC_322 = 322;
var FUNC_315 = 315;
var FUNC_921 = 921;
var FUNC_922 = 922;
var FUNC_4565 = 4565;
var A_RENDER_DATA = 516;
var D_HAIR_DYE = 48;
var A_HAIR_DYE = A_RENDER_DATA + D_HAIR_DYE;
var D_HAIR_COLOR = 44;
var D_TO_AVATAR = 860;
var A_EYE_DYE = 1692;
var R_MIRROR = 193;
var G_FACE_RENDER_MODE = 393900;
var R_FACE = 76;
var R_EYES_BETA = 168;
var R_EYES2 = 208;
var EYES2_GLOBAL_FALLBACK = 12;
var OP_GLOBAL_GET = 35;
var OP_GLOBAL_SET = 36;
var FUNC_5466 = 5466;
var FUNC_358 = 358;
var FUNC_393 = 393;
var POOL_POINTERUP_RTEX = 9480;
var STRING_HEADER_POINTERUP = 0x800000200000001fn;
var STRING_HEADER_EYES2 = 0x8000002000000017n;
var STRING_HEADER_EYES_BETA = 0x800000200000001bn;
var STRING_HEADER_EYES = 0x8000002000000016n;
var POOL_EYES_BETA_RTEX = 12268;
var L_PACKED = 20;
var L_WHITES = 21;
var L_PUPILS = 22;
var L_EYES3 = 23;
var L_TMP = 24;
var F32_ONE = [OP_F32_CONST, 0, 0, 128, 63];
var F32_ZERO = [OP_F32_CONST, 0, 0, 0, 0];
var CALL_366 = [OP_CALL, 238, 2];
function readVarUint(buf, pos) {
  let value = 0;
  let shift = 0;
  while (true) {
    const byte = buf[pos++];
    value |= (byte & 127) << shift;
    if ((byte & 128) === 0) return [value >>> 0, pos];
    shift += 7;
  }
}
function encodeVarUint(value) {
  const out = [];
  let v = value >>> 0;
  while (true) {
    const byte = v & 127;
    v >>>= 7;
    out.push(v !== 0 ? byte | 128 : byte);
    if (v === 0) return out;
  }
}
function i32const(v) {
  const out = [];
  let more = true;
  while (more) {
    let byte = v & 127;
    v >>= 7;
    if (v === 0 && (byte & 64) === 0 || v === -1 && (byte & 64) !== 0) more = false;
    else byte |= 128;
    out.push(byte);
  }
  return [OP_I32_CONST, ...out];
}
function callFunc(f) {
  return [OP_CALL, ...encodeVarUint(f)];
}
function sleb64(value) {
  const out = [];
  let more = true;
  while (more) {
    let byte = Number(value & 0x7fn);
    value >>= 7n;
    if (value === 0n && (byte & 64) === 0 || value === -1n && (byte & 64) !== 0) more = false;
    else byte |= 128;
    out.push(byte);
  }
  return out;
}
function str64(text) {
  let v = 0n;
  for (let i = 7; i >= 0; i--) v = v << 8n | BigInt(text.charCodeAt(i) & 255);
  return sleb64(BigInt.asIntN(64, v));
}
function i64Store(offset) {
  return [OP_I64_STORE, 0, ...encodeVarUint(offset)];
}
function i32Load(offset) {
  return [OP_I32_LOAD, 2, ...encodeVarUint(offset)];
}
function i32Load8U(offset) {
  return [OP_I32_LOAD8_U, 0, ...encodeVarUint(offset)];
}
function i32Store(offset) {
  return [OP_I32_STORE, 2, ...encodeVarUint(offset)];
}
function localGet(i) {
  return [OP_LOCAL_GET, ...encodeVarUint(i)];
}
function findSequence(buf, needle, from = 0) {
  outer: for (let i = from; i <= buf.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (buf[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}
function rfindSequence(buf, needle, from) {
  for (let i = Math.min(from, buf.length - needle.length); i >= 0; i--) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) if (buf[i + j] !== needle[j]) {
      ok = false;
      break;
    }
    if (ok) return i;
  }
  return -1;
}
function findUnique(buf, needle, what) {
  const at = findSequence(buf, needle);
  if (at < 0 || findSequence(buf, needle, at + 1) >= 0) {
    throw new Error(`[dye-appearance] ${what} pattern not unique`);
  }
  return at;
}
function applyEdits(body, edits) {
  const sorted = [...edits].sort((a, b) => a.at - b.at);
  const out = [];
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
function withExtraI32Locals(body, count, expectedLocals) {
  if (body[0] !== expectedLocals.length / 2) throw new Error("[dye-appearance] unexpected locals group count");
  for (let i = 0; i < expectedLocals.length; i++) if (body[1 + i] !== expectedLocals[i]) {
    throw new Error("[dye-appearance] unexpected locals layout");
  }
  const header = expectedLocals.length / 2 + 1;
  return new Uint8Array([header, ...expectedLocals, count, I32, ...body.subarray(1 + expectedLocals.length)]);
}
function patchFunc4565(body) {
  if (body[0] !== 2 || body[1] !== 2 || body[2] !== 127 || body[3] !== 4 || body[4] !== 125) {
    throw new Error("[dye-appearance] Unexpected Func #4565 locals signature");
  }
  const hairColour = [...localGet(1), ...i32Load(44)];
  const prelude = [
    ...localGet(0),
    ...hairColour,
    ...i32const(-1),
    OP_I32_EQ,
    OP_IF,
    BLOCK_I32,
    ...i32const(0),
    OP_ELSE,
    ...hairColour,
    OP_END,
    ...i32Store(A_HAIR_DYE)
  ];
  return applyEdits(body, [{ at: 5, remove: 0, insert: prelude }]);
}
function patchFunc922(body) {
  const storeSig = [...localGet(0), ...localGet(2), ...i32Load(D_HAIR_COLOR), ...i32Store(D_HAIR_DYE)];
  const at = findUnique(body, storeSig, "Func #922 hair store");
  const d = [...localGet(0), OP_I32_LOAD, 2, 0];
  const avatar = [...localGet(3), ...i32Load(D_TO_AVATAR)];
  const insert = [
    // A = [D+860]; if (A) [D+48] = [A+564]
    ...d,
    OP_LOCAL_SET,
    3,
    ...avatar,
    OP_IF,
    BLOCK_VOID,
    ...localGet(3),
    ...avatar,
    ...i32Load(A_HAIR_DYE),
    ...i32Store(D_HAIR_DYE),
    OP_END,
    // R+48 = D+48 ? 366(D+44 || white, D+48, 1.0) : D+44
    ...localGet(0),
    ...localGet(0),
    OP_I32_LOAD,
    2,
    0,
    ...i32Load(D_HAIR_DYE),
    OP_LOCAL_TEE,
    3,
    OP_IF,
    BLOCK_I32,
    ...localGet(0),
    OP_I32_LOAD,
    2,
    0,
    ...i32Load(D_HAIR_COLOR),
    OP_LOCAL_TEE,
    3,
    OP_I32_EQZ,
    OP_IF,
    BLOCK_I32,
    ...i32const(-1),
    OP_ELSE,
    ...localGet(3),
    OP_END,
    ...localGet(0),
    OP_I32_LOAD,
    2,
    0,
    ...i32Load(D_HAIR_DYE),
    ...F32_ONE,
    ...CALL_366,
    OP_ELSE,
    ...localGet(0),
    OP_I32_LOAD,
    2,
    0,
    ...i32Load(D_HAIR_COLOR),
    OP_END,
    ...i32Store(D_HAIR_DYE)
  ];
  return applyEdits(body, [{ at: at + storeSig.length, remove: 0, insert }]);
}
function decode3FunctionBody() {
  const channel = (shift) => [
    ...localGet(0),
    ...shift ? [OP_I32_CONST, shift, OP_I32_SHR_U] : [],
    OP_I32_CONST,
    15,
    OP_I32_AND,
    OP_LOCAL_SET,
    1,
    OP_I32_CONST,
    0,
    // value when k == 15
    ...i32const(255),
    ...localGet(1),
    OP_I32_CONST,
    4,
    OP_I32_SHL,
    OP_I32_SUB,
    // 255 - (k << 4)
    ...localGet(1),
    OP_I32_CONST,
    15,
    OP_I32_EQ,
    OP_SELECT
  ];
  return new Uint8Array([
    1,
    1,
    I32,
    // locals: 1 x i32
    ...channel(0),
    OP_I32_CONST,
    8,
    OP_I32_SHL,
    // R
    ...channel(4),
    OP_I32_CONST,
    16,
    OP_I32_SHL,
    OP_I32_OR,
    // G
    ...channel(8),
    OP_I32_CONST,
    24,
    OP_I32_SHL,
    OP_I32_OR,
    // B
    ...i32const(255),
    OP_I32_OR,
    // A (byte 0)
    OP_END
  ]);
}
function patchLoader(body, tolerant, eyes2Global) {
  const edits = [];
  const copyStart = findSequence(body, [...localGet(1), ...i32const(POOL_POINTERUP_RTEX + 23), OP_I64_LOAD]);
  const copyEnd = copyStart < 0 ? -1 : findSequence(body, [OP_I32_STORE8, 0, 31], copyStart);
  if (copyStart < 0 || copyEnd < 0) {
    if (tolerant) return body;
    throw new Error("[dye-appearance] loader: pointerup file name copy not found");
  }
  edits.push({
    at: copyStart,
    remove: copyEnd + 3 - copyStart,
    insert: [
      ...localGet(1),
      ...[OP_I64_CONST, ...str64("game/pla")],
      ...i64Store(0),
      ...localGet(1),
      ...[OP_I64_CONST, ...str64("yer_eyes")],
      ...i64Store(8),
      ...localGet(1),
      ...[OP_I64_CONST, ...str64("2.rttex\0")],
      ...i64Store(16),
      ...localGet(1),
      ...i32const(0),
      OP_I32_STORE8,
      0,
      23
    ]
  });
  const oldHeader = [OP_I64_CONST, ...sleb64(BigInt.asIntN(64, STRING_HEADER_POINTERUP))];
  const headerAt = rfindSequence(body, oldHeader, copyStart);
  if (headerAt < 0) {
    if (tolerant) return body;
    throw new Error("[dye-appearance] loader: pointerup string header not found");
  }
  edits.push({ at: headerAt, remove: oldHeader.length, insert: [OP_I64_CONST, ...sleb64(BigInt.asIntN(64, STRING_HEADER_EYES2))] });
  const betaChunk = [...localGet(1), ...i32const(POOL_EYES_BETA_RTEX + 23), OP_I32_LOAD];
  const betaCopy = [];
  for (let at = findSequence(body, betaChunk); at >= 0; at = findSequence(body, betaChunk, at + 1)) {
    const end = findSequence(body, [OP_I32_STORE8, 0, 27], at);
    if (end < 0) continue;
    const hdr = rfindSequence(body, [OP_I64_CONST, ...sleb64(BigInt.asIntN(64, STRING_HEADER_EYES_BETA))], at);
    if (hdr < 0 || at - hdr > 80) throw new Error("[dye-appearance] loader: eyes_beta string header not found");
    betaCopy.push({
      at: hdr,
      remove: 1 + sleb64(BigInt.asIntN(64, STRING_HEADER_EYES_BETA)).length,
      insert: [OP_I64_CONST, ...sleb64(BigInt.asIntN(64, STRING_HEADER_EYES))]
    });
    betaCopy.push({
      at,
      remove: end + 3 - at,
      insert: [
        ...localGet(1),
        ...[OP_I64_CONST, ...str64("game/pla")],
        ...i64Store(0),
        ...localGet(1),
        ...[OP_I64_CONST, ...str64("yer_face")],
        ...i64Store(8),
        ...localGet(1),
        ...[OP_I64_CONST, ...str64(".rttex\0\0")],
        ...i64Store(16),
        ...localGet(1),
        ...i32const(0),
        OP_I32_STORE8,
        0,
        22
      ]
    });
  }
  if (betaCopy.length !== 4) {
    if (tolerant) return body;
    throw new Error(`[dye-appearance] loader: expected 2 eyes_beta request blocks, found ${betaCopy.length / 2}`);
  }
  edits.push(...betaCopy);
  const storeSig = [...localGet(0), ...localGet(4), OP_I32_STORE, 2, ...encodeVarUint(R_EYES2)];
  const storeAt = findUnique(body, storeSig, "loader: pointerup sheet store");
  edits.push({ at: storeAt, remove: storeSig.length, insert: [...localGet(4), OP_GLOBAL_SET, ...encodeVarUint(eyes2Global)] });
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
  const faceCellSig = [...localGet(0), ...i32Load(R_FACE), ...i32const(8), ...i32const(8), ...callFunc(FUNC_393)];
  const faceCellAt = findUnique(body, faceCellSig, "loader: eyes cell size");
  edits.push({
    at: faceCellAt + faceCellSig.length,
    remove: 0,
    insert: [
      ...localGet(0),
      ...i32Load(R_EYES_BETA),
      OP_LOCAL_TEE,
      1,
      OP_IF,
      BLOCK_VOID,
      ...localGet(1),
      ...i32const(8),
      ...i32const(8),
      ...callFunc(FUNC_393),
      OP_END
    ]
  });
  return applyEdits(body, edits);
}
function patchFunc921(body, decode3, eyes2Global) {
  const expectedLocals = [8, 127, 5, 125];
  body = withExtraI32Locals(body, 5, expectedLocals);
  const load = (local, offset) => [...localGet(local), ...i32Load(offset)];
  const prelude = [
    ...load(0, 0),
    OP_LOCAL_SET,
    L_PACKED,
    // D
    ...localGet(L_PACKED),
    OP_I32_EQZ,
    OP_IF,
    BLOCK_I32,
    OP_I32_CONST,
    0,
    OP_ELSE,
    ...localGet(L_PACKED),
    ...i32Load(D_TO_AVATAR),
    OP_LOCAL_TEE,
    L_PACKED,
    OP_IF,
    BLOCK_I32,
    ...localGet(L_PACKED),
    ...i32Load(A_EYE_DYE),
    OP_ELSE,
    OP_I32_CONST,
    0,
    OP_END,
    OP_END,
    OP_LOCAL_SET,
    L_PACKED,
    // whites field: (w & 0x3FF) | (((w >>> 26) & 3) << 10)
    ...localGet(L_PACKED),
    ...i32const(1023),
    OP_I32_AND,
    ...localGet(L_PACKED),
    ...i32const(26),
    OP_I32_SHR_U,
    ...i32const(3),
    OP_I32_AND,
    ...i32const(10),
    OP_I32_SHL,
    OP_I32_OR,
    ...callFunc(decode3),
    OP_LOCAL_SET,
    L_WHITES,
    // pupils field: ((w >>> 11) & 0xFF) | (((w >>> 20) & 0xF) << 8)
    ...localGet(L_PACKED),
    ...i32const(11),
    OP_I32_SHR_U,
    ...i32const(255),
    OP_I32_AND,
    ...localGet(L_PACKED),
    ...i32const(20),
    OP_I32_SHR_U,
    ...i32const(15),
    OP_I32_AND,
    ...i32const(8),
    OP_I32_SHL,
    OP_I32_OR,
    ...callFunc(decode3),
    OP_LOCAL_SET,
    L_PUPILS,
    // no STATE word yet (packed == 0): treat as undyed -> pupils black (decode3(0) would be white)
    ...localGet(L_PACKED),
    OP_I32_EQZ,
    OP_IF,
    BLOCK_VOID,
    ...i32const(255),
    OP_LOCAL_SET,
    L_PUPILS,
    OP_END
  ];
  const edits = [{ at: 1 + expectedLocals.length + 2, remove: 0, insert: prelude }];
  const e3flagAt = findUnique(body, [OP_I32_NE, OP_LOCAL_SET, 11], "Func #921 local11 set");
  edits.push({ at: e3flagAt + 1, remove: 2, insert: [OP_LOCAL_TEE, 11, OP_LOCAL_SET, L_EYES3] });
  const selA = [...localGet(0), ...i32const(R_FACE), ...i32const(R_EYES_BETA), ...localGet(0)];
  const aAt = findUnique(body, selA, "Func #921 sheet select (mirror)");
  edits.push({ at: aAt + localGet(0).length + i32const(R_FACE).length, remove: i32const(R_EYES_BETA).length, insert: i32const(R_FACE) });
  const whitesTail = [...localGet(L_WHITES), ...F32_ONE, ...CALL_366];
  const drawSig = (sizeOff) => [
    ...i32const(2),
    ...localGet(4),
    ...F32_ZERO,
    ...localGet(7),
    ...i32const(sizeOff),
    OP_I32_ADD,
    ...localGet(5),
    ...i32const(0),
    ...callFunc(FUNC_322)
  ];
  const e1Sig = drawSig(120);
  const e3Sig = drawSig(48);
  const e1At = findUnique(body, e1Sig, "Func #921 E1 whites");
  edits.push({ at: e1At + 2 + 2, remove: 0, insert: whitesTail });
  const e3At = findUnique(body, e3Sig, "Func #921 E3 special whites");
  edits.push({ at: e3At + 2 + 2, remove: 0, insert: whitesTail });
  const f32Load = (offset) => [OP_F32_LOAD, 2, ...encodeVarUint(offset)];
  const f32Store = (offset) => [OP_F32_STORE, 2, ...encodeVarUint(offset)];
  const refillFrame = (yOff, sOff) => [
    ...localGet(7),
    ...localGet(0),
    ...f32Load(60),
    ...f32Store(yOff + 4),
    ...localGet(7),
    ...localGet(0),
    ...f32Load(56),
    ...f32Store(yOff),
    ...localGet(7),
    OP_I64_CONST,
    0,
    OP_I64_STORE,
    3,
    ...encodeVarUint(sOff)
  ];
  const drawTail = (sheet, cx, cy, colour, xOff, yOff, sOff) => [
    ...refillFrame(yOff, sOff),
    ...callFunc(FUNC_315),
    ...sheet,
    ...cx,
    ...cy,
    ...localGet(7),
    ...i32const(xOff),
    OP_I32_ADD,
    ...localGet(7),
    ...i32const(yOff),
    OP_I32_ADD,
    ...i32const(2),
    ...colour,
    ...F32_ZERO,
    ...localGet(7),
    ...i32const(sOff),
    OP_I32_ADD,
    ...localGet(5),
    ...i32const(0),
    ...callFunc(FUNC_322)
  ];
  const skinLayerColour = [
    ...i32const(G_FACE_RENDER_MODE),
    ...i32Load8U(0),
    ...localGet(0),
    ...i32Load8U(R_MIRROR),
    ...i32const(-1),
    OP_I32_XOR,
    OP_I32_AND,
    ...i32const(1),
    OP_I32_AND,
    OP_IF,
    BLOCK_I32,
    ...i32const(-1),
    OP_ELSE,
    ...localGet(3),
    OP_END
  ];
  const overlayGuard = [
    ...localGet(L_WHITES),
    ...i32const(4294967295),
    OP_I32_NE,
    ...localGet(L_EYES3),
    OP_I32_EQZ,
    OP_I32_AND,
    ...localGet(6),
    ...i32const(63),
    OP_I32_NE,
    OP_I32_AND,
    ...localGet(8),
    ...i32const(4),
    OP_I32_LT_U,
    OP_I32_AND
  ];
  const overlays = (cx, xOff, yOff, sOff) => [
    ...overlayGuard,
    OP_IF,
    BLOCK_VOID,
    ...load(0, R_EYES_BETA),
    OP_LOCAL_SET,
    L_TMP,
    ...localGet(L_TMP),
    OP_IF,
    BLOCK_VOID,
    ...drawTail(localGet(L_TMP), cx, localGet(8), i32const(-1), xOff, yOff, sOff),
    OP_END,
    ...drawTail(localGet(10), cx, [...localGet(8), ...i32const(4), OP_I32_ADD], skinLayerColour, xOff, yOff, sOff),
    OP_END
  ];
  const e7 = (cx, xOff, yOff, sOff) => [
    ...[OP_GLOBAL_GET, ...encodeVarUint(eyes2Global)],
    OP_LOCAL_SET,
    L_TMP,
    ...localGet(L_TMP),
    OP_IF,
    BLOCK_VOID,
    ...localGet(L_PUPILS),
    ...i32const(255),
    OP_I32_NE,
    ...localGet(L_EYES3),
    OP_I32_EQZ,
    OP_I32_AND,
    ...localGet(6),
    ...i32const(63),
    OP_I32_NE,
    OP_I32_AND,
    OP_IF,
    BLOCK_VOID,
    ...drawTail(localGet(L_TMP), cx, localGet(8), localGet(L_PUPILS), xOff, yOff, sOff),
    OP_END,
    OP_END
  ];
  edits.push({ at: e1At + e1Sig.length, remove: 0, insert: [...overlays(localGet(12), 136, 128, 120), ...e7(localGet(12), 136, 128, 120)] });
  edits.push({ at: e3At + e3Sig.length, remove: 0, insert: [...overlays(i32const(7), 64, 56, 48), ...e7(i32const(7), 64, 56, 48)] });
  const e5 = [...i32const(255), ...localGet(4), ...F32_ONE, ...CALL_366, OP_LOCAL_SET, 14];
  const e5At = findUnique(body, e5, "Func #921 E5 pupil");
  edits.push({
    at: e5At + e5.length,
    remove: 0,
    insert: [
      ...localGet(L_PUPILS),
      ...i32const(255),
      OP_I32_NE,
      OP_IF,
      BLOCK_VOID,
      ...localGet(L_PUPILS),
      OP_LOCAL_SET,
      14,
      OP_END
    ]
  });
  return applyEdits(body, edits);
}
function i32ToI32TypeIndex(typePayload) {
  let pos = 0;
  const [count, next] = readVarUint(typePayload, pos);
  pos = next;
  let index = -1;
  for (let i = 0; i < count && index < 0; i++) {
    if (typePayload[pos] !== 96) throw new Error("[dye-appearance] unexpected type form in type section");
    pos++;
    const [pCount, p1] = readVarUint(typePayload, pos);
    pos = p1;
    const params = [];
    for (let k = 0; k < pCount; k++) params.push(typePayload[pos++]);
    const [rCount, r2] = readVarUint(typePayload, pos);
    pos = r2;
    const results = [];
    for (let k = 0; k < rCount; k++) results.push(typePayload[pos++]);
    if (params.length === 1 && params[0] === I32 && results.length === 1 && results[0] === I32) index = i;
  }
  if (index >= 0) return { index, payload: typePayload };
  return { index: count, payload: new Uint8Array([...encodeVarUint(count + 1), ...typePayload.subarray(1), 96, 1, I32, 1, I32]) };
}
function countImportedFuncs(importPayload) {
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
function patchDyeAppearance(input, only, tolerant = false) {
  let pos = 8;
  let importedFuncs = 308;
  let decode3Type = -1;
  let definedFuncs = 0;
  let eyes2Global = -1;
  const sections = [];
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
  const decode3 = importedFuncs + definedFuncs;
  const out = [];
  for (const sec of sections) {
    if (sec.id === 1) {
      const t = i32ToI32TypeIndex(sec.payload);
      decode3Type = t.index;
      out.push({ id: sec.id, payload: t.payload });
    } else if (sec.id === 6) {
      out.push({ id: sec.id, payload: new Uint8Array([...encodeVarUint(eyes2Global + 1), ...sec.payload.subarray(readVarUint(sec.payload, 0)[1]), 127, 1, 65, 0, 11]) });
    } else if (sec.id === 3) {
      const [count, next] = readVarUint(sec.payload, 0);
      out.push({ id: sec.id, payload: new Uint8Array([...encodeVarUint(count + 1), ...sec.payload.subarray(next), ...encodeVarUint(decode3Type)]) });
    } else if (sec.id === 10) {
      const [fnCount, bodyStart] = readVarUint(sec.payload, 0);
      let cur = bodyStart;
      const bodies = [];
      const touched = /* @__PURE__ */ new Set();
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
          const patched2 = patchLoader(body, tolerant, eyes2Global);
          if (patched2 === body) continue;
          body = patched2;
        } else {
          bodies.push(body);
          cur = bStart + bodyLen;
          continue;
        }
        touched.add(fid);
        bodies.push(body);
        cur = bStart + bodyLen;
      }
      for (const f of only ? [...only] : [FUNC_4565, FUNC_922, FUNC_921, ...tolerant ? [] : [FUNC_5466]]) {
        if (!touched.has(f)) throw new Error(`[dye-appearance] Func #${f} missing from the code section`);
      }
      bodies.push(decode3FunctionBody());
      const chunks = [...encodeVarUint(fnCount + 1)];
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
  const totalBody = [0, 97, 115, 109, 1, 0, 0, 0];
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

// tests/dye-appearance-wasm.ts
function codeFunctionCount(wasm) {
  let at = 8;
  const uleb = (p) => {
    let v = 0, shift = 0, b = 0;
    do {
      b = wasm[p++];
      v |= (b & 127) << shift;
      shift += 7;
    } while (b & 128);
    return { v, p };
  };
  while (at < wasm.length) {
    const id = wasm[at++];
    const size = uleb(at);
    if (id === 10) return uleb(size.p).v;
    at = size.p + size.v;
  }
  throw new Error("code section not found");
}
var base = new Uint8Array(import_node_fs.default.readFileSync("data/client/upstream.wasm"));
var patched = patchDyeAppearance(base);
(0, import_strict.default)(WebAssembly.validate(patched), "patched WASM must validate");
import_strict.default.equal(codeFunctionCount(patched), codeFunctionCount(base) + 1, "exactly one renderer is appended");
var diff = 0;
for (let i = 0; i < base.length; i++) if (base[i] !== patched[i]) diff++;
(0, import_strict.default)(diff > 100, "the eye renderer must be rewritten, not just appended");
var mod = new WebAssembly.Module(patched);
(0, import_strict.default)(WebAssembly.Module.imports(mod).length >= 0, "module parses");
console.log("dye appearance wasm patch OK (" + diff + " bytes changed)");
