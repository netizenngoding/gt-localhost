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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// tests/item-fx.ts
var import_strict = __toESM(require("node:assert/strict"));
var import_node_fs2 = __toESM(require("node:fs"));

// server/client/hide-ticker-setting.ts
function read(b, p) {
  let n = 0, s = 0;
  while (p < b.length && s < 35) {
    const x = b[p++];
    n |= (x & 127) << s;
    if (!(x & 128)) return [n >>> 0, p];
    s += 7;
  }
  throw Error("Invalid WASM length");
}
function leb(n) {
  const out = [];
  do {
    const x = n & 127;
    n >>>= 7;
    out.push(x | (n ? 128 : 0));
  } while (n);
  return Buffer.from(out);
}
function hideTickerSetting(input2) {
  const parts = [input2.subarray(0, 8)];
  let p = 8, found = 0;
  const signature = Buffer.from("4190052005200041c8096a200041bc096a200b200c41b085181a410120002802d40f20002a02d80f410010302102", "hex");
  while (p < input2.length) {
    const id = input2[p++], [size, start] = read(input2, p);
    p = start + size;
    if (p > input2.length) throw Error("Truncated WASM");
    let data = input2.subarray(start, p);
    if (id === 10) {
      const [n, end] = read(data, 0);
      const bodies = [data.subarray(0, end)];
      let q = end;
      for (let i = 0; i < n; i++) {
        const [length, bodyStart] = read(data, q);
        q = bodyStart + length;
        let body = data.subarray(bodyStart, q);
        const at = body.indexOf(signature);
        if (at >= 0) {
          if (body.indexOf(signature, at + 1) >= 0) throw Error("Duplicate ticker widget");
          found++;
          const cleanupStart = body.indexOf(Buffer.from("20002c00c7094100480440", "hex"), at);
          const cleanupEnd = body.indexOf(Buffer.from("411810b602", "hex"), cleanupStart);
          const finish = body.indexOf(Buffer.from("200041306a20024100410110b704", "hex"), cleanupEnd);
          if (cleanupStart < 0 || cleanupEnd < 0 || finish < 0 || finish - at > 900) throw Error("Ticker construction tail changed");
          body = Buffer.concat([body.subarray(0, at), body.subarray(cleanupStart, cleanupEnd), body.subarray(finish + 14)]);
          const advance = Buffer.from("2000200c200d20002a023c9220002a02349392220c3802dc0f", "hex");
          const y = body.indexOf(advance, at);
          if (y < 0 || y - at > 150) throw Error("Ticker row advancement changed");
          body = Buffer.concat([body.subarray(0, y), Buffer.from("2000200c3802dc0f", "hex"), body.subarray(y + advance.length)]);
        }
        bodies.push(leb(body.length), body);
      }
      if (q !== data.length) throw Error("Unexpected WASM code data");
      data = Buffer.concat(bodies);
    }
    parts.push(Buffer.from([id]), leb(data.length), data);
  }
  if (found !== 1) throw Error("Ticker setting not found");
  const output = Buffer.concat(parts);
  if (!WebAssembly.validate(output)) throw Error("Ticker setting patch invalid");
  return output;
}

// server/client/item-appearance.ts
var import_node_crypto = __toESM(require("node:crypto"));
function read2(b, p) {
  let n = 0, s = 0;
  while (p < b.length && s < 35) {
    const v = b[p++];
    n |= (v & 127) << s;
    if (v < 128) return [n >>> 0, p];
    s += 7;
  }
  throw Error("Invalid WASM length");
}
function leb2(n) {
  const a = [];
  do {
    const v = n & 127;
    n >>>= 7;
    a.push(v | (n ? 128 : 0));
  } while (n);
  return Buffer.from(a);
}
function patchItemAppearance(input2) {
  const parts = [input2.subarray(0, 8)];
  let p = 8, patched = false, neckPatched = false, ghostInvisHeadPatched = false;
  while (p < input2.length) {
    const id = input2[p++], [len, start] = read2(input2, p);
    p = start + len;
    let section = input2.subarray(start, p);
    if (id === 6) {
      const [count2, end] = read2(section, 0);
      if (count2 !== 12) throw Error("Unexpected client globals");
      section = Buffer.concat([leb2(count2 + 1), section.subarray(end), Buffer.from("7f0141000b", "hex")]);
    }
    if (id === 10) {
      const [count2, header] = read2(section, 0), bodies = [section.subarray(0, header)];
      let q = header;
      for (let i = 0; i < count2; i++) {
        const [size, a] = read2(section, q);
        q = a + size;
        let body = section.subarray(a, q);
        if (i + 308 === 781) {
          if (import_node_crypto.default.createHash("sha256").update(body).digest("hex") !== "1375c6252da382d3b485c4f47c7e1a6aadadb9a6f936fb932c85993b0f1b03c1") throw Error("Face renderer signature changed");
          const anchor = Buffer.from("200b2d0024220641176b", "hex");
          const op = body.indexOf(anchor);
          if (op < 0 || body.indexOf(anchor, op + 1) >= 0) throw Error("Item kind lookup signature changed");
          const tint = Buffer.from("200b2d0024410e460440200028022021040b", "hex");
          body = Buffer.concat([body.subarray(0, op), tint, body.subarray(op)]);
          const guard = Buffer.from("200b2d002441146b220841134b0d0041012008744185813071450d00", "hex");
          const guardAt = body.indexOf(guard);
          if (guardAt < 0 || body.indexOf(guard, guardAt + 1) >= 0) throw Error("Face overlay signature changed");
          const overlayGuard = Buffer.from("200341f8ce0046210a200b2d002441146b220841134b200a45710d004101200874418581307145200a45710d00", "hex");
          body = Buffer.concat([body.subarray(0, guardAt), overlayGuard, body.subarray(guardAt + guard.length)]);
          const color = Buffer.from("2006430000803f10ee022104", "hex");
          const colorAt = body.indexOf(color, guardAt);
          if (colorAt < 0 || body.indexOf(color, colorAt + 1) >= 0) throw Error("Face overlay color signature changed");
          const overlayColor = Buffer.from("200641ff017141807e722006200a1b430000803f10ee022104", "hex");
          body = Buffer.concat([body.subarray(0, colorAt), overlayColor, body.subarray(colorAt + color.length)]);
          const catAnchor = Buffer.from("200220082a029801922102", "hex");
          const catAt = body.indexOf(catAnchor);
          if (catAt < 0 || body.indexOf(catAnchor, catAt + 1) >= 0) throw Error("Cat Eyes frame signature changed");
          const cat = Buffer.from("200341c237460440230a2206410036020041d804100a2006280200200641003602004101460d02230a220641003602002d00e403410173210e2006280200200641003602004101460d02230a2206410036020041ca0c200e10032006280200200641003602004101460d0241ac026e210e230c4504404180c00010a903240c230c0440230c41004180c000fc0b000b0b230c0440200841037641ff0771210a4100210602400340230c200a4103746a220d280200450440200d20083602000c020b200d2802002008460d01200a41016a41ff0771210a200641016a2206418008490d00200d2008360200200d41003602040b0b200e200d28020441036a7021092009450440200d410310d40241016a3602040b200941034f0440410021090b0b20082d007c4109460440410221090b0b", "hex");
          body = Buffer.concat([body.subarray(0, catAt), cat, body.subarray(catAt)]);
          const magenta = Buffer.from("41ff81fc072008200841ff017141ff01461b2008200a41014a1b", "hex");
          const magentaAt = body.indexOf(magenta);
          if (magentaAt < 0 || body.indexOf(magenta, magentaAt + 1) >= 0) throw Error("Face magenta fallback signature changed");
          body = Buffer.concat([body.subarray(0, magentaAt), Buffer.from("4180808000", "hex"), body.subarray(magentaAt + 5)]);
          patched = true;
        }
        if (i + 308 === 1940) {
          if (import_node_crypto.default.createHash("sha256").update(body).digest("hex") !== "fd614dcda2e71282a2dce521abb59d94ebc4bf44f5945eb97754d69e2afc8bd6") throw Error("Neck renderer signature changed");
          const table = Buffer.from("220641046b0e040001010001", "hex");
          const tableAt = body.indexOf(table);
          if (tableAt < 0 || body.indexOf(table, tableAt + 1) >= 0) throw Error("Neck animation dispatch signature changed");
          const dispatch = Buffer.from("2206410446200641074672200641184672450d01", "hex");
          body = Buffer.concat([body.subarray(0, tableAt), dispatch, body.subarray(tableAt + table.length)]);
          const positionAnchor = Buffer.from("200641ff017141c801460440", "hex");
          const at = body.indexOf(positionAnchor, tableAt);
          if (at < 0 || body.indexOf(positionAnchor, at + 1) >= 0) throw Error("Neck position signature changed");
          const offset = Buffer.from("200a2d0024411746200a2d0024411846720440200220002a023c4300008041949321020b", "hex");
          body = Buffer.concat([body.subarray(0, at), offset, body.subarray(at)]);
          neckPatched = true;
        }
        if (i + 308 === 5463) {
          if (import_node_crypto.default.createHash("sha256").update(body).digest("hex") !== "9236f92f63695cf522fb4e33072ab8857253efe235d9b1572f3fe55ff3b8a1c6") throw Error("Avatar body renderer signature changed");
          const ghostInvisHeadBlock = Buffer.from(
            "0240200028022c0d0020062d0034410471450d00419481182802002802880e2802b8012207450d0020072d008d0245044020072d008e024101470d010b20072d009c01410171450d0010bb02200520013802482005200243000080c19238024c200520002a023838024020002a023c21102005420037023820052010380244200e41004100200541c8006a200541406b410241ffe587784300000000200541386a2004410010c2020b",
            "hex"
          );
          const blockAt = body.indexOf(ghostInvisHeadBlock);
          if (blockAt < 0 || body.indexOf(ghostInvisHeadBlock, blockAt + 1) >= 0) throw Error("Ghost+invis magenta head block signature changed");
          body = Buffer.concat([body.subarray(0, blockAt), body.subarray(blockAt + ghostInvisHeadBlock.length)]);
          ghostInvisHeadPatched = true;
        }
        bodies.push(leb2(body.length), body);
      }
      section = Buffer.concat(bodies);
    }
    parts.push(Buffer.from([id]), leb2(section.length), section);
  }
  if (!patched || !neckPatched || !ghostInvisHeadPatched) throw Error("Appearance renderer not found");
  const result2 = Buffer.concat(parts);
  if (!WebAssembly.validate(result2)) throw Error("Invalid appearance patch");
  return result2;
}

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
function withExtraI32Locals(body, count2, expectedLocals) {
  if (body[0] !== expectedLocals.length / 2) throw new Error("[dye-appearance] unexpected locals group count");
  for (let i = 0; i < expectedLocals.length; i++) if (body[1 + i] !== expectedLocals[i]) {
    throw new Error("[dye-appearance] unexpected locals layout");
  }
  const header = expectedLocals.length / 2 + 1;
  return new Uint8Array([header, ...expectedLocals, count2, I32, ...body.subarray(1 + expectedLocals.length)]);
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
  const [count2, next] = readVarUint(typePayload, pos);
  pos = next;
  let index = -1;
  for (let i = 0; i < count2 && index < 0; i++) {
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
  return { index: count2, payload: new Uint8Array([...encodeVarUint(count2 + 1), ...typePayload.subarray(1), 96, 1, I32, 1, I32]) };
}
function countImportedFuncs(importPayload) {
  let pos = 0;
  const [count2, next] = readVarUint(importPayload, pos);
  pos = next;
  let funcs = 0;
  for (let i = 0; i < count2; i++) {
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
function patchDyeAppearance(input2, only, tolerant = false) {
  let pos = 8;
  let importedFuncs = 308;
  let decode3Type = -1;
  let definedFuncs = 0;
  let eyes2Global = -1;
  const sections = [];
  while (pos < input2.length) {
    const id = input2[pos++];
    const [size, start] = readVarUint(input2, pos);
    const end = start + size;
    const payload = input2.subarray(start, end);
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
      const [count2, next] = readVarUint(sec.payload, 0);
      out.push({ id: sec.id, payload: new Uint8Array([...encodeVarUint(count2 + 1), ...sec.payload.subarray(next), ...encodeVarUint(decode3Type)]) });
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

// server/client/portrait-exports.ts
var PORTRAIT_EXPORTS = { portraitDraw: 588, portraitResources: 835, portraitApply: 1514, portraitDestroy: 549 };
function leb3(n) {
  const out = [];
  do {
    const b = n & 127;
    n >>>= 7;
    out.push(b | (n ? 128 : 0));
  } while (n);
  return Buffer.from(out);
}
function read3(b, p) {
  let n = 0, s = 0;
  while (p < b.length && s < 35) {
    const x = b[p++];
    n |= (x & 127) << s;
    if (!(x & 128)) return [n >>> 0, p];
    s += 7;
  }
  throw new Error("Invalid WASM section");
}
function extendChatPortraitExports(input2) {
  const parts = [input2.subarray(0, 8)];
  let p = 8, found = false;
  while (p < input2.length) {
    const id = input2[p++], [size, start] = read3(input2, p);
    p = start + size;
    if (p > input2.length) throw new Error("Truncated WASM section");
    let body = input2.subarray(start, p);
    if (id === 7) {
      found = true;
      const [count2, end] = read3(body, 0);
      const extra = Object.entries(PORTRAIT_EXPORTS).map(([name, index]) => Buffer.concat([leb3(Buffer.byteLength(name)), Buffer.from(name), Buffer.from([0]), leb3(index)]));
      body = Buffer.concat([leb3(count2 + extra.length), body.subarray(end), ...extra]);
    }
    parts.push(Buffer.from([id]), leb3(body.length), body);
  }
  if (!found) throw new Error("Missing WASM exports");
  const result2 = Buffer.concat(parts);
  if (!WebAssembly.validate(result2)) throw new Error("Invalid portrait bridge");
  return result2;
}

// server/client/clothing-animation.ts
function readUleb(buf, pos) {
  let val = 0;
  let shift = 0;
  while (true) {
    const b = buf[pos++];
    val |= (b & 127) << shift;
    if ((b & 128) === 0) return [val >>> 0, pos];
    shift += 7;
  }
}
function writeUleb(val) {
  const out = [];
  let v = val >>> 0;
  do {
    let b = v & 127;
    v >>>= 7;
    if (v !== 0) b |= 128;
    out.push(b);
  } while (v !== 0);
  return out;
}
function writeSleb(val) {
  const out = [];
  let v = val | 0;
  while (true) {
    const b = v & 127;
    v >>= 7;
    const done = v === 0 && (b & 64) === 0 || v === -1 && (b & 64) !== 0;
    out.push(done ? b : b | 128);
    if (done) break;
  }
  return out;
}
function countFuncImports(sec2) {
  let p = 0;
  const [count2, p1] = readUleb(sec2, p);
  p = p1;
  let funcImports = 0;
  for (let i = 0; i < count2; i++) {
    const [ml, p2] = readUleb(sec2, p);
    p = p2 + ml;
    const [nl, p3] = readUleb(sec2, p);
    p = p3 + nl;
    const kind = sec2[p++];
    if (kind === 0) {
      [, p] = readUleb(sec2, p);
      funcImports++;
    } else if (kind === 1) {
      p++;
      const [flags, p4] = readUleb(sec2, p);
      [, p] = readUleb(sec2, p4);
      if (flags & 1) [, p] = readUleb(sec2, p);
    } else if (kind === 2) {
      const [flags, p4] = readUleb(sec2, p);
      [, p] = readUleb(sec2, p4);
      if (flags & 1) [, p] = readUleb(sec2, p);
    } else if (kind === 3) {
      p += 2;
    }
  }
  return funcImports;
}
function ensureFuncType(sec1, wantParams, wantRets) {
  let p = 0;
  const [count2, p1] = readUleb(sec1, p);
  p = p1;
  for (let i = 0; i < count2; i++) {
    if (sec1[p++] !== 96) throw new Error("Invalid WASM type entry");
    const [np, p2] = readUleb(sec1, p);
    p = p2;
    const params = sec1.subarray(p, p + np);
    p += np;
    const [nr, p3] = readUleb(sec1, p);
    p = p3;
    const rets = sec1.subarray(p, p + nr);
    p += nr;
    if (np === wantParams.length && nr === wantRets.length && wantParams.every((v, k) => params[k] === v) && wantRets.every((v, k) => rets[k] === v)) {
      return { data: sec1, typeIdx: i };
    }
  }
  const rest = sec1.subarray(p1);
  const out = Buffer.concat([
    Buffer.from(writeUleb(count2 + 1)),
    Buffer.from(rest),
    Buffer.from([96, wantParams.length, ...wantParams, wantRets.length, ...wantRets])
  ]);
  return { data: out, typeIdx: count2 };
}
function buildResolveExtraAnimBody() {
  const b = [];
  const emit = (...bytes) => b.push(...bytes);
  emit(1, 10, 127);
  emit(32, 0, 69, 4, 64, 32, 1, 15, 11);
  emit(32, 0, 45, 0, ...writeUleb(164), 65, 1, 113, 69, 4, 64, 32, 1, 15, 11);
  emit(32, 0, 44, 0, ...writeUleb(183));
  emit(65, 0, 78);
  emit(4, 64);
  emit(32, 0, 44, 0, ...writeUleb(183), 33, 2);
  emit(32, 0, 65, ...writeSleb(172), 106, 33, 3);
  emit(5);
  emit(32, 0, 40, 2, ...writeUleb(176), 33, 2);
  emit(32, 0, 40, 2, ...writeUleb(172), 33, 3);
  emit(11);
  emit(
    32,
    2,
    65,
    4,
    73,
    32,
    2,
    65,
    ...writeSleb(4096),
    75,
    114,
    32,
    3,
    65,
    ...writeSleb(1024),
    73,
    114,
    4,
    64,
    32,
    1,
    15,
    11
  );
  emit(65, 0, 33, 4, 65, 0, 33, 5, 65, 0, 33, 11);
  emit(2, 64);
  emit(3, 64);
  emit(32, 4, 32, 2, 78, 13, 1);
  emit(65, 0, 33, 10, 65, 0, 33, 7);
  emit(2, 64, 3, 64);
  emit(32, 4, 32, 2, 78, 13, 1);
  emit(32, 3, 32, 4, 106, 45, 0, 0, 34, 9);
  emit(65, 48, 107, 65, 10, 79);
  emit(13, 1);
  emit(32, 7, 65, 10, 108, 32, 9, 65, 48, 107, 106, 33, 7);
  emit(65, 1, 33, 10);
  emit(32, 4, 65, 1, 106, 33, 4);
  emit(12, 0, 11, 11);
  emit(32, 10, 69, 32, 4, 32, 2, 78, 114, 4, 64, 32, 1, 15, 11);
  emit(32, 3, 32, 4, 106, 45, 0, 0, 65, 44, 71);
  emit(4, 64, 32, 1, 15, 11);
  emit(32, 4, 65, 1, 106, 33, 4);
  emit(65, 0, 33, 10, 65, 0, 33, 6);
  emit(2, 64, 3, 64);
  emit(32, 4, 32, 2, 78, 13, 1);
  emit(32, 3, 32, 4, 106, 45, 0, 0, 34, 9);
  emit(65, 48, 107, 65, 10, 79);
  emit(13, 1);
  emit(32, 6, 65, 10, 108, 32, 9, 65, 48, 107, 106, 33, 6);
  emit(65, 1, 33, 10);
  emit(32, 4, 65, 1, 106, 33, 4);
  emit(12, 0, 11, 11);
  emit(32, 10, 69, 4, 64, 32, 1, 15, 11);
  emit(32, 4, 32, 2, 73, 4, 64);
  emit(32, 3, 32, 4, 106, 45, 0, 0, 65, ...writeSleb(124), 71);
  emit(4, 64, 32, 1, 15, 11);
  emit(32, 4, 65, 1, 106, 33, 4);
  emit(11);
  emit(
    32,
    7,
    32,
    1,
    65,
    ...writeSleb(255),
    113,
    70,
    32,
    6,
    32,
    1,
    65,
    8,
    118,
    65,
    ...writeSleb(255),
    113,
    70,
    113,
    4,
    64,
    65,
    1,
    33,
    11,
    11
  );
  emit(32, 5, 65, 1, 106, 33, 5);
  emit(12, 0, 11, 11);
  emit(32, 5, 65, 2, 73, 32, 11, 69, 114, 4, 64, 32, 1, 15, 11);
  emit(65, ...writeSleb(393364), 40, 2, 0, 34, 6, 69, 4, 64, 32, 1, 15, 11);
  emit(32, 6, 40, 2, ...writeUleb(468), 65, ...writeSleb(200), 110, 33, 8);
  emit(32, 0, 45, 0, ...writeUleb(164), 65, 2, 113, 4, 64);
  emit(32, 5, 65, 1, 116, 65, 2, 107, 33, 6);
  emit(32, 8, 32, 6, 112, 34, 8);
  emit(32, 5, 79);
  emit(4, 64, 32, 6, 32, 8, 107, 33, 8, 11);
  emit(5);
  emit(32, 8, 32, 5, 112, 33, 8);
  emit(11);
  emit(65, 0, 33, 4, 65, 0, 33, 5);
  emit(2, 64, 3, 64);
  emit(32, 4, 32, 2, 78, 13, 1);
  emit(65, 0, 33, 7);
  emit(2, 64, 3, 64);
  emit(32, 3, 32, 4, 106, 45, 0, 0, 34, 9);
  emit(65, 44, 70, 13, 1);
  emit(32, 7, 65, 10, 108, 32, 9, 65, 48, 107, 106, 33, 7);
  emit(32, 4, 65, 1, 106, 33, 4, 12, 0, 11, 11);
  emit(32, 4, 65, 1, 106, 33, 4);
  emit(65, 0, 33, 6);
  emit(2, 64, 3, 64);
  emit(32, 4, 32, 2, 78, 13, 1);
  emit(32, 3, 32, 4, 106, 45, 0, 0, 34, 9);
  emit(65, ...writeSleb(124), 70, 13, 1);
  emit(32, 6, 65, 10, 108, 32, 9, 65, 48, 107, 106, 33, 6);
  emit(32, 4, 65, 1, 106, 33, 4, 12, 0, 11, 11);
  emit(32, 5, 32, 8, 70, 4, 64);
  emit(32, 7, 65, ...writeSleb(255), 113);
  emit(32, 6, 65, ...writeSleb(255), 113, 65, 8, 116, 114, 15, 11);
  emit(32, 4, 32, 2, 73, 4, 64, 32, 4, 65, 1, 106, 33, 4, 11);
  emit(32, 5, 65, 1, 106, 33, 5);
  emit(12, 0, 11, 11);
  emit(32, 1, 11);
  return Buffer.from(b);
}
function patchFid614LegacyXmlFallbacks(body, legacyXmlIds) {
  if (!legacyXmlIds.length) return body;
  const beforeSig = "20022d006b2103200228026421050b";
  const afterSig = "0240200520032003c0410048";
  const fullSig = Buffer.from(beforeSig + afterSig, "hex");
  const idx = body.indexOf(fullSig);
  if (idx < 0 || body.indexOf(fullSig, idx + 1) !== -1) {
    throw new Error("fid 614 xmlFile SSO reload signature mismatch");
  }
  const splitAt = idx + beforeSig.length / 2;
  const ins = [];
  const emit = (...bytes) => ins.push(...bytes);
  emit(32, 3, 69, 4, 64);
  for (const id of legacyXmlIds) {
    const fname = `r${id}.xml`;
    if (fname.length > 10) {
      throw new Error(`Legacy XML filename exceeds 10-byte libc++ SSO limit: ${fname}`);
    }
    emit(32, 1, 65, ...writeSleb(id), 70, 4, 64);
    for (let k = 0; k < fname.length; k++) {
      emit(32, 2, 65, ...writeSleb(fname.charCodeAt(k)), 58, 0, ...writeUleb(96 + k));
    }
    emit(32, 2, 65, 0, 58, 0, ...writeUleb(96 + fname.length));
    emit(32, 2, 65, ...writeSleb(fname.length), 58, 0, ...writeUleb(107));
    emit(65, ...writeSleb(fname.length), 33, 3);
    emit(11);
  }
  emit(11);
  return Buffer.concat([body.subarray(0, splitAt), Buffer.from(ins), body.subarray(splitAt)]);
}
function hookTexLoadsInBody(body, itemVar, sites, helperFid) {
  let out = body;
  const fidUleb = writeUleb(helperFid);
  for (const [tyVar, txVar, fromOffset = 0] of sites) {
    const pattern = Buffer.from([
      32,
      itemVar,
      45,
      0,
      45,
      33,
      tyVar,
      32,
      itemVar,
      45,
      0,
      44,
      33,
      txVar
    ]);
    const replacement = Buffer.from([
      32,
      itemVar,
      32,
      itemVar,
      45,
      0,
      44,
      32,
      itemVar,
      45,
      0,
      45,
      65,
      8,
      116,
      114,
      16,
      ...fidUleb,
      34,
      txVar,
      65,
      8,
      118,
      33,
      tyVar,
      32,
      txVar,
      65,
      ...writeSleb(255),
      113,
      33,
      txVar
    ]);
    const idx = out.indexOf(pattern, fromOffset);
    if (idx < 0) {
      throw new Error(`hookTexLoadsInBody: pattern not found for item=${itemVar} ty=${tyVar} tx=${txVar}`);
    }
    out = Buffer.concat([out.subarray(0, idx), replacement, out.subarray(idx + pattern.length)]);
  }
  return out;
}
function replaceExactHex(body, hexSig, replacement, label) {
  const sig = Buffer.from(hexSig, "hex");
  const idx = body.indexOf(sig);
  if (idx < 0) throw new Error(`${label} signature not found`);
  return Buffer.concat([body.subarray(0, idx), replacement, body.subarray(idx + sig.length)]);
}
function patchClothingAnimations(wasmBytes, legacyXmlIds = []) {
  const buf = Buffer.from(wasmBytes);
  const sections = [];
  let pos = 8;
  while (pos < buf.length) {
    const id = buf[pos++];
    const [len, p1] = readUleb(buf, pos);
    sections.push({ id, data: buf.subarray(p1, p1 + len) });
    pos = p1 + len;
  }
  const sec1 = sections.find((s) => s.id === 1);
  const sec2 = sections.find((s) => s.id === 2);
  const sec3 = sections.find((s) => s.id === 3);
  const sec10 = sections.find((s) => s.id === 10);
  if (!sec1 || !sec2 || !sec3 || !sec10) throw new Error("Missing required WASM sections");
  const numImports = countFuncImports(sec2.data);
  const r0 = ensureFuncType(sec1.data, [127, 127], [127]);
  sec1.data = r0.data;
  const typeIdx = r0.typeIdx;
  let fp = 0;
  const [funcCount, fp1] = readUleb(sec3.data, fp);
  const newFuncIndex = numImports + funcCount;
  sec3.data = Buffer.concat([
    Buffer.from(writeUleb(funcCount + 1)),
    Buffer.from(sec3.data.subarray(fp1)),
    Buffer.from(writeUleb(typeIdx))
  ]);
  let cp = 0;
  const [codeCount, cp1] = readUleb(sec10.data, cp);
  cp = cp1;
  if (codeCount !== funcCount) throw new Error("WASM function/code count mismatch");
  const bodies = [];
  for (let i = 0; i < codeCount; i++) {
    const [sz, cp2] = readUleb(sec10.data, cp);
    bodies.push(Buffer.from(sec10.data.subarray(cp2, cp2 + sz)));
    cp = cp2 + sz;
  }
  const patchBody = (fid, fn) => {
    const idx = fid - numImports;
    bodies[idx] = fn(bodies[idx]);
  };
  patchBody(781, (b) => hookTexLoadsInBody(b, 11, [[6, 14], [3, 11]], newFuncIndex));
  patchBody(1262, (b) => hookTexLoadsInBody(b, 9, [[8, 13], [12, 9]], newFuncIndex));
  patchBody(1263, (b) => hookTexLoadsInBody(b, 10, [[9, 18], [7, 15], [3, 9], [3, 10]], newFuncIndex));
  patchBody(1937, (b) => hookTexLoadsInBody(b, 10, [[8, 14], [5, 10], [4, 10]], newFuncIndex));
  patchBody(1938, (b) => {
    let out = hookTexLoadsInBody(b, 8, [[9, 11], [3, 8], [3, 8]], newFuncIndex);
    const backFrontSig = "20082d0037412071450d00024020082d00244119470d00";
    out = replaceExactHex(
      out,
      backFrontSig,
      Buffer.from([
        32,
        8,
        45,
        0,
        55,
        65,
        32,
        113,
        69,
        13,
        0,
        // if (item[36] == 4 && extraOptions2.empty()) br 0;
        32,
        8,
        45,
        0,
        36,
        65,
        4,
        70,
        32,
        8,
        44,
        0,
        ...writeUleb(207),
        69,
        32,
        8,
        44,
        0,
        ...writeUleb(207),
        65,
        0,
        72,
        32,
        8,
        40,
        2,
        ...writeUleb(200),
        69,
        113,
        114,
        113,
        13,
        0,
        2,
        64,
        32,
        8,
        45,
        0,
        36,
        65,
        25,
        71,
        13,
        0
      ]),
      "fid 1938 skip kind==4 empty extraOptions2 front-pass"
    );
    return out;
  });
  patchBody(1940, (b) => hookTexLoadsInBody(b, 10, [[3, 10], [8, 12], [3, 10]], newFuncIndex));
  patchBody(5459, (b) => hookTexLoadsInBody(b, 10, [[5, 13], [3, 7]], newFuncIndex));
  patchBody(1510, (b) => {
    let out = replaceExactHex(
      b,
      "200d2d0024411e460440",
      Buffer.from([
        32,
        13,
        45,
        0,
        36,
        65,
        30,
        70,
        // kind == 30
        32,
        11,
        65,
        5,
        71,
        113,
        // & state != 5
        32,
        11,
        65,
        4,
        71,
        // state != 4
        32,
        10,
        40,
        2,
        112,
        65,
        0,
        71,
        // | punchTimer != 0
        114,
        113,
        4,
        64
      ]),
      "fid 1510 gate kind==30 hide only when state==5 or state==4&&punchTimer==0"
    );
    out = replaceExactHex(
      out,
      "2005200c41016a200e",
      Buffer.from([
        32,
        5,
        32,
        12,
        65,
        2,
        65,
        1,
        32,
        13,
        45,
        0,
        ...writeUleb(164),
        65,
        1,
        113,
        27,
        106,
        32,
        14
      ]),
      "fid 1510 kind==30 off-hand"
    );
    out = hookTexLoadsInBody(out, 13, [[14, 12, 1e3], [5, 7], [5, 7], [5, 7]], newFuncIndex);
    return out;
  });
  const collidingBackBlinkIds = [
    6144,
    7104,
    7196,
    7582,
    7734,
    7834,
    8586,
    9408,
    9760,
    10182,
    11238,
    11288,
    11294,
    11350,
    11352,
    11462,
    11544,
    11588,
    11594,
    11766,
    11790,
    11992,
    12234,
    12306,
    12354,
    12842,
    12856,
    13002,
    13062,
    13418,
    13692,
    13968
  ];
  const collidingCheckBytes = [];
  for (let i = 0; i < collidingBackBlinkIds.length; i++) {
    collidingCheckBytes.push(32, 3, 65, ...writeSleb(collidingBackBlinkIds[i]), 70);
    if (i > 0) collidingCheckBytes.push(114);
  }
  patchBody(1941, (b) => {
    let out = hookTexLoadsInBody(b, 9, [[3, 11], [3, 9], [3, 10], [3, 9]], newFuncIndex);
    out = replaceExactHex(
      out,
      "0b22073602b4010b2000280200",
      Buffer.from([
        11,
        33,
        7,
        32,
        9,
        45,
        0,
        36,
        65,
        4,
        70,
        32,
        9,
        47,
        1,
        54,
        65,
        ...writeSleb(8192),
        113,
        32,
        9,
        45,
        0,
        ...writeUleb(164),
        65,
        1,
        113,
        114,
        69,
        69,
        113,
        ...collidingCheckBytes,
        114,
        4,
        64,
        65,
        0,
        33,
        7,
        11,
        32,
        7,
        34,
        7,
        54,
        2,
        180,
        1,
        11,
        32,
        0,
        40,
        2,
        0
      ]),
      "fid 1941 cape blink toggle"
    );
    return out;
  });
  patchBody(1939, (b) => {
    const fidUleb = writeUleb(newFuncIndex);
    let out = hookTexLoadsInBody(b, 10, [[15, 10]], newFuncIndex);
    out = hookTexLoadsInBody(out, 13, [[14, 15], [4, 5], [4, 8]], newFuncIndex);
    const loadSig = Buffer.from("2005200d2d002c6a210e200d2d002d2111", "hex");
    const lIdx = out.indexOf(loadSig);
    if (lIdx < 0) throw new Error("fid 1939 load signature not found");
    const loadRep = Buffer.from([
      32,
      13,
      32,
      5,
      32,
      13,
      45,
      0,
      44,
      106,
      65,
      ...writeSleb(255),
      113,
      32,
      13,
      45,
      0,
      45,
      65,
      8,
      116,
      114,
      16,
      ...fidUleb,
      34,
      14,
      65,
      8,
      118,
      33,
      17,
      32,
      14,
      65,
      ...writeSleb(255),
      113,
      33,
      14
    ]);
    out = Buffer.concat([out.subarray(0, lIdx), loadRep, out.subarray(lIdx + loadSig.length)]);
    const dupSig = Buffer.from("02400240200641ff017141ff01460440", "hex");
    const dIdx = out.indexOf(dupSig);
    if (dIdx < 0) throw new Error("fid 1939 duplicate-hand signature not found");
    const skipInsert = Buffer.from([
      32,
      13,
      65,
      127,
      // -1
      16,
      ...fidUleb,
      65,
      127,
      // -1
      71,
      // i32.ne
      13,
      0
      // br_if 0 (exits outer block 02 40)
    ]);
    out = Buffer.concat([out.subarray(0, dIdx + 2), skipInsert, out.subarray(dIdx + 2)]);
    const handDrawSig = "20002a0238211a20002a023c211c";
    const cosUleb = writeUleb(333);
    const sinUleb = writeUleb(327);
    out = replaceExactHex(
      out,
      handDrawSig,
      Buffer.from([
        32,
        0,
        42,
        2,
        56,
        33,
        26,
        32,
        0,
        42,
        2,
        60,
        33,
        28,
        32,
        13,
        45,
        0,
        36,
        65,
        30,
        70,
        4,
        64,
        32,
        13,
        45,
        0,
        55,
        65,
        ...writeSleb(128),
        113,
        4,
        64,
        67,
        0,
        0,
        128,
        191,
        // -1.0f (facingLeft != 0)
        67,
        0,
        0,
        128,
        63,
        // +1.0f (facingLeft == 0)
        32,
        7,
        27,
        // select
        32,
        11,
        42,
        2,
        176,
        1,
        148,
        // * f32[local 11 + 176] (armAngle)
        34,
        25,
        // local.tee 25 (angle)
        67,
        0,
        0,
        180,
        66,
        146,
        // + 90.0f
        67,
        53,
        250,
        142,
        60,
        148,
        // * (PI / 180.0f)
        33,
        27,
        // local.set 27 (temp rad)
        32,
        1,
        32,
        26,
        67,
        0,
        0,
        64,
        193,
        148,
        // scaleX * -12.0f
        32,
        27,
        16,
        ...cosUleb,
        148,
        // * cos(rad)
        146,
        33,
        1,
        32,
        2,
        32,
        28,
        67,
        0,
        0,
        64,
        193,
        148,
        // scaleY * -12.0f
        32,
        27,
        16,
        ...sinUleb,
        148,
        // * sin(rad)
        146,
        33,
        2,
        5,
        67,
        0,
        0,
        0,
        0,
        33,
        25,
        // local 25 = 0.0f
        11,
        32,
        26,
        33,
        27,
        // local 27 = local 26
        32,
        28,
        33,
        29,
        // local 29 = local 28
        11
      ]),
      "fid 1939 kind==30 flags&0x8000 transform"
    );
    return out;
  });
  patchBody(5455, (b) => {
    const fidUleb = writeUleb(newFuncIndex);
    let out = b;
    for (const hexSig of ["2010200d2d002c6a2108", "2010200d2d002c6a2108"]) {
      out = replaceExactHex(
        out,
        hexSig,
        Buffer.from([
          32,
          16,
          32,
          13,
          32,
          13,
          45,
          0,
          44,
          32,
          13,
          45,
          0,
          45,
          65,
          8,
          116,
          114,
          16,
          ...fidUleb,
          65,
          ...writeSleb(255),
          113,
          106,
          33,
          8
        ]),
        "fid 5455 tx"
      );
    }
    for (const [hexSig, tyVar] of [
      ["200d2d002d210f20002802002a029c01", 15],
      ["200d2d002d210920002802002a029c01", 9],
      ["200d2d002d210320002802002a02a401", 3],
      ["200d2d002d210320002802002a02a401", 3]
    ]) {
      const sig = Buffer.from(hexSig, "hex");
      const idx = out.indexOf(sig);
      if (idx < 0) throw new Error(`fid 5455 ty=${tyVar} signature not found`);
      const rep = Buffer.from([
        32,
        13,
        32,
        13,
        45,
        0,
        44,
        32,
        13,
        45,
        0,
        45,
        65,
        8,
        116,
        114,
        16,
        ...fidUleb,
        65,
        8,
        118,
        33,
        tyVar
      ]);
      out = Buffer.concat([out.subarray(0, idx), rep, out.subarray(idx + 7)]);
    }
    return out;
  });
  patchBody(1262, (b) => replaceExactHex(
    b,
    "200441ff017141ff01470d00",
    Buffer.from([32, 4, 65, 255, 1, 113, 26, 65, 1, 1, 13, 0]),
    "fid 1262 no hair dye on hats"
  ));
  patchBody(614, (b) => patchFid614LegacyXmlFallbacks(b, legacyXmlIds));
  bodies.push(buildResolveExtraAnimBody());
  const sec10Chunks = [Buffer.from(writeUleb(bodies.length))];
  for (const body of bodies) {
    sec10Chunks.push(Buffer.from(writeUleb(body.length)), body);
  }
  sec10.data = Buffer.concat(sec10Chunks);
  const sec11 = sections.find((s) => s.id === 11);
  if (sec11) {
    const packPairs = (pairs) => {
      const b = Buffer.alloc(pairs.length * 8);
      for (let i = 0; i < pairs.length; i++) {
        b.writeInt32LE(pairs[i][0], i * 8);
        b.writeInt32LE(pairs[i][1], i * 8 + 4);
      }
      return b;
    };
    const oldRiftTbl = packPairs([
      [0, 9],
      [1, 9],
      [2, 9],
      [3, 9],
      [4, 9],
      [5, 9],
      [6, 9],
      [7, 9],
      [8, 9],
      [9, 9],
      [10, 9],
      [11, 9],
      [12, 9],
      [13, 9],
      [14, 9],
      [15, 9]
    ]);
    const newRiftTbl = packPairs([
      [0, 9],
      [1, 9],
      [2, 9],
      [3, 9],
      [7, 9],
      [6, 9],
      [5, 9],
      [4, 9],
      [11, 9],
      [10, 9],
      [9, 9],
      [8, 9],
      [15, 9],
      [14, 9],
      [13, 9],
      [12, 9]
    ]);
    const sec11Buf = Buffer.from(sec11.data.buffer, sec11.data.byteOffset, sec11.data.byteLength);
    const rIdx = sec11Buf.indexOf(oldRiftTbl);
    if (rIdx < 0 || sec11Buf.indexOf(oldRiftTbl, rIdx + 1) >= 0) {
      throw new Error("RiftWings flap table signature mismatch in WASM data section");
    }
    sec11.data = Buffer.concat([
      sec11Buf.subarray(0, rIdx),
      newRiftTbl,
      sec11Buf.subarray(rIdx + oldRiftTbl.length)
    ]);
  }
  const outChunks = [buf.subarray(0, 8)];
  for (const sec of sections) {
    outChunks.push(Buffer.from([sec.id]), Buffer.from(writeUleb(sec.data.length)), Buffer.from(sec.data));
  }
  return Buffer.concat(outChunks);
}

// server/client/color-slider-dialog.ts
var VAL_I32 = 127;
var VAL_F32 = 125;
var VOID_BLOCK = 64;
var NUM_GRADIENT_STRIPS = 72;
var MAX_GRADIENT_STRIP_IDX = NUM_GRADIENT_STRIPS - 1;
var VA_SLIDER_BTN_RTTEX = 9825;
var VA_IGNORE_OUTSIDE_RECT = 25117;
var VA_BORDER_COLOR = 32170;
var VA_TOUCH_PADDING = 45617;
var FN_OPERATOR_DELETE = 308;
var FN_GET_BASE_APP = 312;
var FN_SIGNAL_FIRE = 318;
var FN_GET_ENTITY_BY_NAME = 319;
var FN_STD_STRING_FROM_CSTR = 330;
var FN_SETUP_TEXT_ENTITY = 380;
var FN_SET_ALIGNMENT_ENTITY = 415;
var FN_GET_FONT_AND_SCALE = 427;
var FN_CREATE_OVERLAY_RECT = 462;
var FN_PARSE_INT_DEFAULT = 639;
var FN_VARIANTDB_GET_VAR = 889;
var FN_GET_COMPONENT_BY_NAME = 995;
var FN_GET_SCROLL_CHILD = 1097;
var FN_STD_STRING_APPEND = 1559;
var FN_DIALOG_BUTTON_CLICKED = 1770;
var FN_SLIDER_UPDATE_THUMB = 2512;
var FN_VARIANT_SET_STR = 4132;
var FN_SLIDER_TOUCH_START = 4331;
var FN_SLIDER_TOUCH_END = 4332;
var FN_SLIDER_ON_PROGRESS = 4334;
var FN_SLIDER_ON_INPUT = 4335;
var FN_SCROLL_TOUCH_MOVE = 4374;
var FN_SET_NAME = 5090;
var FN_WATERMARK_RENDER = 5173;
var FN_CREATE_TEXT_LABEL = 5192;
var FN_CREATE_SLIDER = 5196;
var FN_CUSTOM_DIALOG_CMD = 5624;
var TBL_SLOT_CUSTOM_DIALOG_CMD = 2310;
var TBL_SLOT_SCROLL_TOUCH_MOVE = 3771;
var TBL_SLOT_SLIDER_ON_INPUT = 3853;
var TBL_SLOT_SLIDER_TOUCH_END = 3855;
var TBL_SLOT_SLIDER_TOUCH_START = 3856;
function readUleb2(buf, pos) {
  let res = 0;
  let shift = 0;
  while (true) {
    const b = buf[pos++];
    res |= (b & 127) << shift;
    if ((b & 128) === 0) return [res >>> 0, pos];
    shift += 7;
  }
}
function writeUleb2(val) {
  const out = [];
  let v = val >>> 0;
  do {
    let b = v & 127;
    v >>>= 7;
    if (v !== 0) b |= 128;
    out.push(b);
  } while (v !== 0);
  return out;
}
function writeSleb32(val) {
  const out = [];
  let v = val | 0;
  while (true) {
    const b = v & 127;
    v >>= 7;
    if (v === 0 && (b & 64) === 0 || v === -1 && (b & 64) !== 0) {
      out.push(b);
      return out;
    }
    out.push(b | 128);
  }
}
function writeSleb64(val) {
  const out = [];
  let v = BigInt.asIntN(64, val);
  while (true) {
    const b = Number(v & 0x7fn);
    v >>= 7n;
    if (v === 0n && (b & 64) === 0 || v === -1n && (b & 64) !== 0) {
      out.push(b);
      return out;
    }
    out.push(b | 128);
  }
}
function writeF32(val) {
  const b = Buffer.alloc(4);
  b.writeFloatLE(val, 0);
  return [b[0], b[1], b[2], b[3]];
}
function asciiI64LE(str8) {
  if (str8.length !== 8) throw new Error(`Expected 8 ASCII bytes, got ${str8.length}`);
  let v = 0n;
  for (let i = 0; i < 8; i++) {
    v |= BigInt(str8.charCodeAt(i) & 255) << BigInt(i * 8);
  }
  return BigInt.asIntN(64, v);
}
var Emitter = class {
  bytes = [];
  raw(...b) {
    this.bytes.push(...b);
    return this;
  }
  i32Const(v) {
    return this.raw(65, ...writeSleb32(v));
  }
  i64Const(v) {
    return this.raw(66, ...writeSleb64(v));
  }
  f32Const(v) {
    return this.raw(67, ...writeF32(v));
  }
  localGet(idx) {
    return this.raw(32, ...writeUleb2(idx));
  }
  localSet(idx) {
    return this.raw(33, ...writeUleb2(idx));
  }
  localTee(idx) {
    return this.raw(34, ...writeUleb2(idx));
  }
  globalGet(idx) {
    return this.raw(35, ...writeUleb2(idx));
  }
  globalSet(idx) {
    return this.raw(36, ...writeUleb2(idx));
  }
  call(fnIdx) {
    return this.raw(16, ...writeUleb2(fnIdx));
  }
  callIndirect(typeIdx, tableIdx = 0) {
    return this.raw(17, ...writeUleb2(typeIdx), ...writeUleb2(tableIdx));
  }
  block(bt = VOID_BLOCK) {
    return this.raw(2, bt);
  }
  loop(bt = VOID_BLOCK) {
    return this.raw(3, bt);
  }
  if_(bt = VOID_BLOCK) {
    return this.raw(4, bt);
  }
  else_() {
    return this.raw(5);
  }
  end() {
    return this.raw(11);
  }
  br(depth) {
    return this.raw(12, ...writeUleb2(depth));
  }
  brIf(depth) {
    return this.raw(13, ...writeUleb2(depth));
  }
  return_() {
    return this.raw(15);
  }
  drop() {
    return this.raw(26);
  }
  select() {
    return this.raw(27);
  }
  // Memory ops
  i32Load(offset = 0, align = 2) {
    return this.raw(40, ...writeUleb2(align), ...writeUleb2(offset));
  }
  i64Load(offset = 0, align = 0) {
    return this.raw(41, ...writeUleb2(align), ...writeUleb2(offset));
  }
  f32Load(offset = 0, align = 2) {
    return this.raw(42, ...writeUleb2(align), ...writeUleb2(offset));
  }
  i32Load8S(offset = 0) {
    return this.raw(44, 0, ...writeUleb2(offset));
  }
  i32Load8U(offset = 0) {
    return this.raw(45, 0, ...writeUleb2(offset));
  }
  i32Load16S(offset = 0, align = 1) {
    return this.raw(46, ...writeUleb2(align), ...writeUleb2(offset));
  }
  i32Store(offset = 0, align = 2) {
    return this.raw(54, ...writeUleb2(align), ...writeUleb2(offset));
  }
  i64Store(offset = 0, align = 2) {
    return this.raw(55, ...writeUleb2(align), ...writeUleb2(offset));
  }
  f32Store(offset = 0, align = 2) {
    return this.raw(56, ...writeUleb2(align), ...writeUleb2(offset));
  }
  i32Store8(offset = 0) {
    return this.raw(58, 0, ...writeUleb2(offset));
  }
  // Comparisons & arithmetic
  i32Eqz() {
    return this.raw(69);
  }
  i32Eq() {
    return this.raw(70);
  }
  i32Ne() {
    return this.raw(71);
  }
  i32LtS() {
    return this.raw(72);
  }
  i32GtS() {
    return this.raw(74);
  }
  i32LeS() {
    return this.raw(76);
  }
  i32GeS() {
    return this.raw(78);
  }
  i64Eqz() {
    return this.raw(80);
  }
  f32Eq() {
    return this.raw(91);
  }
  f32Gt() {
    return this.raw(94);
  }
  f32Le() {
    return this.raw(95);
  }
  f32Ge() {
    return this.raw(96);
  }
  i32Add() {
    return this.raw(106);
  }
  i32Sub() {
    return this.raw(107);
  }
  i32Mul() {
    return this.raw(108);
  }
  i32DivS() {
    return this.raw(109);
  }
  i32RemS() {
    return this.raw(111);
  }
  i32And() {
    return this.raw(113);
  }
  i32Or() {
    return this.raw(114);
  }
  i32Shl() {
    return this.raw(116);
  }
  i32ShrU() {
    return this.raw(118);
  }
  i64Or() {
    return this.raw(132);
  }
  i64Xor() {
    return this.raw(133);
  }
  f32Add() {
    return this.raw(146);
  }
  f32Sub() {
    return this.raw(147);
  }
  f32Mul() {
    return this.raw(148);
  }
  f32Div() {
    return this.raw(149);
  }
  f32Min() {
    return this.raw(150);
  }
  f32Max() {
    return this.raw(151);
  }
  i32TruncF32S() {
    return this.raw(168);
  }
  f32ConvertI32S() {
    return this.raw(178);
  }
  /**
   * Writes a 12-byte libc++ short-mode `std::string` (`len <= 10`) at `spLocal + offset`
   * with zero heap allocations.
   */
  writeInlineSso(spLocal, offset, str) {
    if (str.length > 10) throw new Error(`SSO overflow for "${str}"`);
    const buf = Buffer.alloc(12, 0);
    buf.write(str, 0, "ascii");
    buf[11] = str.length;
    const lo = buf.readBigInt64LE(0);
    const hi = buf.readInt32LE(8);
    this.localGet(spLocal).i64Const(lo).i64Store(offset, 2);
    this.localGet(spLocal).i32Const(hi).i32Store(offset + 8, 2);
    return this;
  }
  /**
   * Frees a 12-byte libc++ `std::string` at `spLocal + offset` if heap-allocated (`byte[11] < 0`).
   */
  freeStdString(spLocal, offset) {
    this.localGet(spLocal).i32Load8S(offset + 11).i32Const(0).i32LtS().if_();
    this.localGet(spLocal).i32Load(offset, 2).call(FN_OPERATOR_DELETE);
    this.end();
    return this;
  }
  /**
   * Clamps top-of-stack `i32` (using `tmpLocal`) into `[minVal, maxVal]` and leaves it on stack.
   * WASM `select` pops `[trueVal, falseVal, cond]` -> `cond ? trueVal : falseVal`.
   */
  clampI32(tmpLocal, minVal, maxVal) {
    this.localSet(tmpLocal);
    this.i32Const(minVal).localGet(tmpLocal).localGet(tmpLocal).i32Const(minVal).i32LtS().select();
    this.localSet(tmpLocal);
    this.i32Const(maxVal).localGet(tmpLocal).localGet(tmpLocal).i32Const(maxVal).i32GtS().select();
    return this;
  }
  /**
   * Clamps top-of-stack `i32` (using `tmpLocal`) into `[minVal, local(maxLocal)]` and leaves it on stack.
   */
  clampI32Local(tmpLocal, minVal, maxLocal) {
    this.localSet(tmpLocal);
    this.i32Const(minVal).localGet(tmpLocal).localGet(tmpLocal).i32Const(minVal).i32LtS().select();
    this.localSet(tmpLocal);
    this.localGet(maxLocal).localGet(tmpLocal).localGet(tmpLocal).localGet(maxLocal).i32GtS().select();
    return this;
  }
  buildFunctionBody(localGroups) {
    this.end();
    const header = [...writeUleb2(localGroups.length)];
    for (const [cnt, t] of localGroups) {
      header.push(...writeUleb2(cnt), t);
    }
    return Buffer.from([...header, ...this.bytes]);
  }
};
function countImports(sec2) {
  let p = 0;
  const [count2, p1] = readUleb2(sec2, p);
  p = p1;
  let funcImports = 0;
  let globalImports = 0;
  for (let i = 0; i < count2; i++) {
    const [modLen, m1] = readUleb2(sec2, p);
    p = m1 + modLen;
    const [nameLen, n1] = readUleb2(sec2, p);
    p = n1 + nameLen;
    const kind = sec2[p++];
    if (kind === 0) {
      const [, next] = readUleb2(sec2, p);
      p = next;
      funcImports++;
    } else if (kind === 1) {
      p++;
      const flags = sec2[p++];
      const [, t1] = readUleb2(sec2, p);
      p = t1;
      if (flags & 1) {
        const [, t2] = readUleb2(sec2, p);
        p = t2;
      }
    } else if (kind === 2) {
      const flags = sec2[p++];
      const [, m2] = readUleb2(sec2, p);
      p = m2;
      if (flags & 1) {
        const [, m3] = readUleb2(sec2, p);
        p = m3;
      }
    } else if (kind === 3) {
      p += 2;
      globalImports++;
    }
  }
  return { funcImports, globalImports };
}
function appendMutableI32Global(sec6, globalImports) {
  const [gCount, p1] = readUleb2(sec6, 0);
  const globalIdx = globalImports + gCount;
  const entry = Buffer.from([VAL_I32, 1, 65, 0, 11]);
  const data = Buffer.concat([
    Buffer.from(writeUleb2(gCount + 1)),
    Buffer.from(sec6.subarray(p1)),
    entry
  ]);
  return { data, globalIdx };
}
function ensureFuncType2(sec1, params, results) {
  let p = 0;
  const [count2, p1] = readUleb2(sec1, p);
  p = p1;
  for (let i = 0; i < count2; i++) {
    if (sec1[p++] !== 96) throw new Error("Unexpected non-func type in WASM type section");
    const [np, q1] = readUleb2(sec1, p);
    p = q1;
    const ps = sec1.subarray(p, p + np);
    p += np;
    const [nr, q2] = readUleb2(sec1, p);
    p = q2;
    const rs = sec1.subarray(p, p + nr);
    p += nr;
    if (np === params.length && nr === results.length && params.every((v, k) => ps[k] === v) && results.every((v, k) => rs[k] === v)) {
      return { data: Buffer.from(sec1), typeIdx: i };
    }
  }
  const entry = Buffer.from([
    96,
    ...writeUleb2(params.length),
    ...params,
    ...writeUleb2(results.length),
    ...results
  ]);
  const out = Buffer.concat([
    Buffer.from(writeUleb2(count2 + 1)),
    Buffer.from(sec1.subarray(p1)),
    entry
  ]);
  return { data: out, typeIdx: count2 };
}
function buildFnHsvToRgba() {
  const e = new Emitter();
  e.localGet(0).i32Const(360).i32RemS().i32Const(360).i32Add().i32Const(360).i32RemS().localSet(0);
  e.localGet(1).clampI32(8, 0, 100).localSet(1);
  e.localGet(2).clampI32(8, 0, 100).localSet(2);
  e.localGet(3).clampI32(8, 0, 255).localSet(3);
  e.localGet(1).f32ConvertI32S().f32Const(0.01).f32Mul().localSet(9);
  e.localGet(2).f32ConvertI32S().f32Const(0.01).f32Mul().localSet(10);
  e.localGet(0).i32Const(60).i32DivS().localSet(4);
  e.localGet(0).i32Const(60).i32RemS().f32ConvertI32S().f32Const(60).f32Div().localSet(11);
  e.localGet(10).f32Const(1).localGet(9).f32Sub().f32Mul().localSet(12);
  e.localGet(10).f32Const(1).localGet(9).localGet(11).f32Mul().f32Sub().f32Mul().localSet(13);
  e.localGet(10).f32Const(1).localGet(9).f32Const(1).localGet(11).f32Sub().f32Mul().f32Sub().f32Mul().localSet(14);
  e.localGet(4).i32Eqz().if_();
  e.localGet(10).localSet(15).localGet(14).localSet(16).localGet(12).localSet(17);
  e.else_().localGet(4).i32Const(1).i32Eq().if_();
  e.localGet(13).localSet(15).localGet(10).localSet(16).localGet(12).localSet(17);
  e.else_().localGet(4).i32Const(2).i32Eq().if_();
  e.localGet(12).localSet(15).localGet(10).localSet(16).localGet(14).localSet(17);
  e.else_().localGet(4).i32Const(3).i32Eq().if_();
  e.localGet(12).localSet(15).localGet(13).localSet(16).localGet(10).localSet(17);
  e.else_().localGet(4).i32Const(4).i32Eq().if_();
  e.localGet(14).localSet(15).localGet(12).localSet(16).localGet(10).localSet(17);
  e.else_();
  e.localGet(10).localSet(15).localGet(12).localSet(16).localGet(13).localSet(17);
  e.end().end().end().end().end();
  e.localGet(15).f32Const(255).f32Mul().f32Const(0.5).f32Add().i32TruncF32S().clampI32(8, 0, 255).localSet(5);
  e.localGet(16).f32Const(255).f32Mul().f32Const(0.5).f32Add().i32TruncF32S().clampI32(8, 0, 255).localSet(6);
  e.localGet(17).f32Const(255).f32Mul().f32Const(0.5).f32Add().i32TruncF32S().clampI32(8, 0, 255).localSet(7);
  e.localGet(7).i32Const(24).i32Shl();
  e.localGet(6).i32Const(16).i32Shl().i32Or();
  e.localGet(5).i32Const(8).i32Shl().i32Or();
  e.localGet(3).i32Or();
  return e.buildFunctionBody([
    [5, VAL_I32],
    [9, VAL_F32]
  ]);
}
function buildFnFormatSliderValue() {
  const e = new Emitter();
  e.localGet(0).i64Const(0n).i64Store(0, 0);
  e.localGet(0).i32Const(0).i32Store(8, 0);
  e.localGet(1).clampI32(9, 0, 9999).localSet(1);
  e.i32Const(0).localSet(4);
  e.localGet(3).if_();
  e.localGet(0).i32Const(96).i32Store8(0);
  e.localGet(0).i32Const(119).i32Store8(1);
  e.i32Const(2).localSet(4);
  e.end();
  e.localGet(1).i32Const(1e3).i32GeS().if_();
  e.localGet(0).localGet(4).i32Add().localGet(1).i32Const(1e3).i32DivS().i32Const(48).i32Add().i32Store8(0);
  e.localGet(4).i32Const(1).i32Add().localSet(4);
  e.end();
  e.localGet(1).i32Const(100).i32GeS().if_();
  e.localGet(0).localGet(4).i32Add().localGet(1).i32Const(100).i32DivS().i32Const(10).i32RemS().i32Const(48).i32Add().i32Store8(0);
  e.localGet(4).i32Const(1).i32Add().localSet(4);
  e.end();
  e.localGet(1).i32Const(10).i32GeS().if_();
  e.localGet(0).localGet(4).i32Add().localGet(1).i32Const(10).i32DivS().i32Const(10).i32RemS().i32Const(48).i32Add().i32Store8(0);
  e.localGet(4).i32Const(1).i32Add().localSet(4);
  e.end();
  e.localGet(0).localGet(4).i32Add().localGet(1).i32Const(10).i32RemS().i32Const(48).i32Add().i32Store8(0);
  e.localGet(4).i32Const(1).i32Add().localSet(4);
  e.localGet(3).if_();
  e.localGet(2).i32Const(115).i32Eq();
  e.localGet(2).i32Const(118).i32Eq().i32Or();
  e.localGet(2).i32Const(97).i32Eq().i32Or();
  e.if_();
  e.localGet(0).localGet(4).i32Add().i32Const(37).i32Store8(0);
  e.localGet(4).i32Const(1).i32Add().localSet(4);
  e.end();
  e.end();
  e.localGet(0).localGet(4).i32Add().i32Const(0).i32Store8(0);
  e.localGet(0).localGet(4).i32Store8(11);
  return e.buildFunctionBody([[6, VAL_I32]]);
}
function buildFnOnSliderProgressChanged(fnHsvToRgba, fnFormatSliderValue) {
  const FRAME = 96;
  const e = new Emitter();
  e.globalGet(0).i32Const(FRAME).i32Sub().localTee(1).globalSet(0);
  e.block();
  {
    e.localGet(0).i32Eqz().brIf(0);
    e.localGet(0).i32Load(32, 2).localTee(2).i32Eqz().brIf(0);
    e.localGet(2).i32Load(124, 2).localTee(3).i32Eqz().brIf(0);
    e.localGet(2).i32Load(40, 2).localGet(2).i32Const(40).i32Add();
    e.localGet(2).i32Load8S(51).localTee(32).i32Const(0).i32LtS().select().localSet(4);
    e.localGet(2).i32Load(44, 2).localGet(32).localGet(32).i32Const(0).i32LtS().select().localSet(5);
    e.localGet(5).i32Const(13).i32LtS().brIf(0);
    e.localGet(4).i64Load(0, 0).i64Const(asciiI64LE("cslider|")).i64Xor().i64Eqz().i32Eqz().brIf(0);
    e.localGet(4).i32Load8U(9).i32Const(124).i32Ne().brIf(0);
    e.localGet(4).i32Load8U(8).localSet(6);
    e.i32Const(0).localSet(7);
    e.i32Const(10).localSet(8);
    e.block().loop();
    {
      e.localGet(8).localGet(5).i32GeS().brIf(1);
      e.localGet(4).localGet(8).i32Add().i32Load8U(0).localTee(32);
      e.i32Const(124).i32Eq().if_();
      e.localGet(8).i32Const(1).i32Add().localSet(8);
      e.br(2);
      e.end();
      e.localGet(7).i32Const(10).i32Mul().localGet(32).i32Const(48).i32Sub().i32Add().localSet(7);
      e.localGet(8).i32Const(1).i32Add().localSet(8);
      e.br(0);
    }
    e.end().end();
    e.localGet(7).i32Const(0).i32LeS().if_().i32Const(100).localSet(7).end();
    e.localGet(4).localGet(8).i32Add().localSet(9);
    e.localGet(5).localGet(8).i32Sub().localTee(10).i32Const(0).i32LeS().brIf(0);
    e.writeInlineSso(1, 12, "progress");
    e.writeInlineSso(1, 24, "Slider");
    e.writeInlineSso(1, 36, "TextRender");
    e.writeInlineSso(1, 48, "text");
    e.writeInlineSso(1, 72, "color");
    e.writeInlineSso(1, 84, "RectRender");
    e.localGet(0).i32Const(36).i32Add().localGet(1).i32Const(12).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(11);
    e.i32Eqz().brIf(0);
    e.localGet(11).f32Load(8, 2).localSet(33);
    e.localGet(33).localGet(33).f32Eq().i32Eqz().if_().f32Const(0).localSet(33).end();
    e.localGet(33).f32Const(0).f32Max().f32Const(1).f32Min().localSet(33);
    e.localGet(33).localGet(7).f32ConvertI32S().f32Mul().f32Const(0.5).f32Add().i32TruncF32S();
    e.clampI32Local(32, 0, 7).localSet(12);
    e.localGet(0).i32Load(112, 2).localTee(13).if_();
    {
      e.localGet(0).i32Load(88, 2).localTee(32).if_();
      {
        e.localGet(32).f32Load(0, 2).localSet(34);
        e.localGet(33).localGet(34).f32Mul().localSet(35);
        e.localGet(1).i32Const(VA_TOUCH_PADDING).call(FN_STD_STRING_FROM_CSTR).drop();
        e.localGet(13).i32Const(76).i32Add().localGet(1).call(FN_VARIANTDB_GET_VAR).localSet(11);
        e.freeStdString(1, 0);
        e.localGet(11).if_();
        {
          e.localGet(11).localGet(35).f32Const(8).f32Add().f32Store(8, 2);
          e.localGet(11).f32Const(4).f32Store(12, 2);
          e.localGet(11).localGet(34).localGet(35).f32Sub().f32Const(8).f32Add().f32Store(16, 2);
          e.localGet(11).f32Const(4).f32Store(20, 2);
          e.localGet(11).i32Const(8).i32Store(0, 2);
          e.localGet(11).i32Load(36, 2).localTee(32).if_();
          e.localGet(32).localGet(11).call(FN_SIGNAL_FIRE);
          e.end();
        }
        e.end();
      }
      e.end();
    }
    e.end();
    e.writeInlineSso(1, 0, "cval|");
    e.localGet(1).localGet(9).localGet(10).call(FN_STD_STRING_APPEND).drop();
    e.localGet(3).localGet(1).call(FN_GET_ENTITY_BY_NAME).localSet(13);
    e.freeStdString(1, 0);
    e.localGet(13).if_();
    {
      e.localGet(13).localGet(1).i32Const(36).i32Add().i32Const(0).call(FN_GET_COMPONENT_BY_NAME).localTee(14);
      e.if_();
      {
        e.localGet(14).i32Const(36).i32Add().localGet(1).i32Const(48).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(11);
        e.if_();
        {
          e.localGet(1).i32Const(60).i32Add().localGet(12).localGet(6).i32Const(1).call(fnFormatSliderValue);
          e.localGet(11).localGet(1).i32Const(60).i32Add().call(FN_VARIANT_SET_STR);
          e.localGet(13).i32Const(3).call(FN_SET_ALIGNMENT_ENTITY);
        }
        e.end();
      }
      e.end();
    }
    e.end();
    e.localGet(6).i32Const(120).i32Eq().brIf(0);
    e.localGet(2).call(FN_GET_SCROLL_CHILD).localTee(28).i32Eqz().brIf(0);
    e.localGet(28).i32Load(124, 2).localTee(28).i32Eqz().brIf(0);
    e.localGet(28).i32Load(124, 2).localTee(28).i32Eqz().brIf(0);
    e.localGet(28).i32Const(76).i32Add().localGet(1).i32Const(72).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(11);
    e.i32Eqz().brIf(0);
    e.localGet(11).i32Load(8, 2).localSet(32);
    e.localGet(32).i32Const(8).i32ShrU().i32Const(255).i32And().localSet(21);
    e.localGet(32).i32Const(16).i32ShrU().i32Const(255).i32And().localSet(22);
    e.localGet(32).i32Const(24).i32ShrU().i32Const(255).i32And().localSet(23);
    e.localGet(32).i32Const(255).i32And().localSet(20);
    e.i32Const(202).localSet(17);
    e.i32Const(71).localSet(18);
    e.i32Const(28).localSet(19);
    e.i32Const(0).localSet(24);
    e.i32Const(0).localSet(25);
    e.localGet(3).i32Const(52).i32Add().localSet(16);
    e.localGet(3).i32Load(56, 2).localSet(15);
    e.block().loop();
    {
      e.localGet(15).localGet(16).i32Eq().brIf(1);
      e.localGet(15).i32Load(8, 2).localTee(13).if_();
      {
        e.localGet(13).i32Load(40, 2).localGet(13).i32Const(40).i32Add();
        e.localGet(13).i32Load8S(51).localTee(32).i32Const(0).i32LtS().select().localSet(4);
        e.localGet(13).i32Load(44, 2).localGet(32).localGet(32).i32Const(0).i32LtS().select().localSet(5);
        e.block();
        {
          e.localGet(5).i32Const(13).i32LtS().brIf(0);
          e.localGet(4).i64Load(0, 0).i64Const(asciiI64LE("cslider|")).i64Xor().i64Eqz().i32Eqz().brIf(0);
          e.localGet(4).i32Load8U(9).i32Const(124).i32Ne().brIf(0);
          e.localGet(4).i32Load8U(8).localSet(26);
          e.i32Const(0).localSet(27);
          e.i32Const(10).localSet(8);
          e.block().loop();
          {
            e.localGet(8).localGet(5).i32GeS().brIf(1);
            e.localGet(4).localGet(8).i32Add().i32Load8U(0).localTee(32);
            e.i32Const(124).i32Eq().brIf(1);
            e.localGet(27).i32Const(10).i32Mul().localGet(32).i32Const(48).i32Sub().i32Add().localSet(27);
            e.localGet(8).i32Const(1).i32Add().localSet(8);
            e.br(0);
          }
          e.end().end();
          e.localGet(27).i32Const(0).i32LeS().if_().i32Const(100).localSet(27).end();
          e.localGet(13).localGet(1).i32Const(24).i32Add().i32Const(0).call(FN_GET_COMPONENT_BY_NAME).localTee(14);
          e.i32Eqz().brIf(0);
          e.localGet(14).i32Const(36).i32Add().localGet(1).i32Const(12).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(11);
          e.i32Eqz().brIf(0);
          e.localGet(11).f32Load(8, 2).f32Const(0).f32Max().f32Const(1).f32Min();
          e.localGet(27).f32ConvertI32S().f32Mul().f32Const(0.5).f32Add().i32TruncF32S();
          e.clampI32Local(32, 0, 27).localSet(12);
          e.localGet(26).i32Const(104).i32Eq().if_();
          e.localGet(12).localSet(17).i32Const(1).localSet(24);
          e.else_().localGet(26).i32Const(115).i32Eq().if_();
          e.localGet(12).localSet(18).i32Const(1).localSet(24);
          e.else_().localGet(26).i32Const(118).i32Eq().if_();
          e.localGet(12).localSet(19).i32Const(1).localSet(24);
          e.else_().localGet(26).i32Const(97).i32Eq().if_();
          e.localGet(27).i32Const(100).i32Eq().if_();
          e.localGet(12).f32ConvertI32S().f32Const(2.55).f32Mul().f32Const(0.5).f32Add().i32TruncF32S().clampI32(32, 0, 255).localSet(20);
          e.else_();
          e.localGet(12).clampI32(32, 0, 255).localSet(20);
          e.end();
          e.else_().localGet(26).i32Const(114).i32Eq().if_();
          e.localGet(12).clampI32(32, 0, 255).localSet(21).i32Const(1).localSet(25);
          e.else_().localGet(26).i32Const(103).i32Eq().if_();
          e.localGet(12).clampI32(32, 0, 255).localSet(22).i32Const(1).localSet(25);
          e.else_().localGet(26).i32Const(98).i32Eq().if_();
          e.localGet(12).clampI32(32, 0, 255).localSet(23).i32Const(1).localSet(25);
          e.end().end().end().end().end().end().end();
        }
        e.end();
      }
      e.end();
      e.localGet(15).i32Load(4, 2).localSet(15);
      e.br(0);
    }
    e.end().end();
    e.localGet(24).if_();
    {
      e.localGet(3).i32Load(56, 2).localSet(15);
      e.block().loop();
      {
        e.localGet(15).localGet(16).i32Eq().brIf(1);
        e.localGet(15).i32Load(8, 2).localTee(13).if_();
        {
          e.localGet(13).i32Load8S(51).i32Const(6).i32Eq().if_();
          {
            e.localGet(13).i32Load(40, 2).i32Const(1918984803).i32Eq();
            e.localGet(13).i32Load8U(44).i32Const(124).i32Eq().i32And();
            e.if_();
            {
              e.localGet(13).i32Load8U(45).localSet(26);
              e.localGet(26).i32Const(115).i32Eq();
              e.localGet(26).i32Const(118).i32Eq().i32Or();
              e.localGet(26).i32Const(97).i32Eq().i32Or();
              e.if_();
              {
                e.i32Const(0).localSet(29);
                e.localGet(13).i32Const(52).i32Add().localSet(31);
                e.localGet(13).i32Load(56, 2).localSet(30);
                e.block().loop();
                {
                  e.localGet(30).localGet(31).i32Eq().brIf(1);
                  e.localGet(29).i32Const(NUM_GRADIENT_STRIPS).i32GeS().brIf(1);
                  e.localGet(30).i32Load(8, 2).localTee(14).if_();
                  {
                    e.localGet(14).i32Const(76).i32Add().localGet(1).i32Const(72).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(11);
                    e.if_();
                    {
                      e.localGet(26).i32Const(115).i32Eq().if_();
                      e.localGet(17);
                      e.localGet(29).i32Const(100).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS();
                      e.localGet(19).i32Const(45).localGet(19).i32Const(45).i32GtS().select();
                      e.i32Const(255).call(fnHsvToRgba).localSet(32);
                      e.else_().localGet(26).i32Const(118).i32Eq().if_();
                      e.localGet(17).localGet(18);
                      e.localGet(29).i32Const(100).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS();
                      e.i32Const(255).call(fnHsvToRgba).localSet(32);
                      e.else_();
                      e.localGet(17).localGet(18);
                      e.localGet(19).i32Const(35).localGet(19).i32Const(35).i32GtS().select();
                      e.i32Const(35).localGet(29).i32Const(220).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS().i32Add();
                      e.call(fnHsvToRgba).localSet(32);
                      e.end().end();
                      e.localGet(11).localGet(32).i32Store(8, 2);
                      e.localGet(11).i32Const(5).i32Store(0, 2);
                      e.localGet(11).i32Load(36, 2).localTee(32).if_();
                      e.localGet(32).localGet(11).call(FN_SIGNAL_FIRE);
                      e.end();
                    }
                    e.end();
                  }
                  e.end();
                  e.localGet(29).i32Const(1).i32Add().localSet(29);
                  e.localGet(30).i32Load(4, 2).localSet(30);
                  e.br(0);
                }
                e.end().end();
              }
              e.end();
            }
            e.end();
          }
          e.end();
        }
        e.end();
        e.localGet(15).i32Load(4, 2).localSet(15);
        e.br(0);
      }
      e.end().end();
    }
    e.end();
    e.localGet(24).if_();
    {
      e.localGet(17).localGet(18).localGet(19).localGet(20).call(fnHsvToRgba).localSet(29);
      e.localGet(17).localGet(18).localGet(19).i32Const(22).i32Add().clampI32(32, 0, 100).i32Const(255).call(fnHsvToRgba).localSet(30);
    }
    e.else_();
    {
      e.localGet(23).i32Const(24).i32Shl();
      e.localGet(22).i32Const(16).i32Shl().i32Or();
      e.localGet(21).i32Const(8).i32Shl().i32Or();
      e.localGet(20).i32Or().localSet(29);
      e.localGet(23).i32Const(35).i32Add().clampI32(32, 0, 255).i32Const(24).i32Shl();
      e.localGet(22).i32Const(35).i32Add().clampI32(32, 0, 255).i32Const(16).i32Shl().i32Or();
      e.localGet(21).i32Const(35).i32Add().clampI32(32, 0, 255).i32Const(8).i32Shl().i32Or();
      e.i32Const(255).i32Or().localSet(30);
    }
    e.end();
    e.localGet(28).i32Const(76).i32Add().localGet(1).i32Const(72).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(11);
    e.if_();
    {
      e.localGet(11).localGet(29).i32Store(8, 2);
      e.localGet(11).i32Const(5).i32Store(0, 2);
      e.localGet(11).i32Load(36, 2).localTee(32).if_();
      e.localGet(32).localGet(11).call(FN_SIGNAL_FIRE);
      e.end();
    }
    e.end();
    e.localGet(28).localGet(1).i32Const(84).i32Add().i32Const(0).call(FN_GET_COMPONENT_BY_NAME).localTee(14);
    e.if_();
    {
      e.localGet(1).i32Const(VA_BORDER_COLOR).call(FN_STD_STRING_FROM_CSTR).drop();
      e.localGet(14).i32Const(36).i32Add().localGet(1).call(FN_VARIANTDB_GET_VAR).localSet(11);
      e.freeStdString(1, 0);
      e.localGet(11).if_();
      {
        e.localGet(11).localGet(30).i32Store(8, 2);
        e.localGet(11).i32Const(5).i32Store(0, 2);
        e.localGet(11).i32Load(36, 2).localTee(32).if_();
        e.localGet(32).localGet(11).call(FN_SIGNAL_FIRE);
        e.end();
      }
      e.end();
    }
    e.end();
  }
  e.end();
  e.localGet(1).i32Const(FRAME).i32Add().globalSet(0);
  return e.buildFunctionBody([
    [32, VAL_I32],
    [3, VAL_F32]
  ]);
}
function buildFnHandleColorSliderDialog(fnHsvToRgba, fnFormatSliderValue, gActiveSliderComp) {
  const FRAME = 128;
  const e = new Emitter();
  e.block();
  {
    e.localGet(3).i32Load(0, 2).localSet(7);
    e.localGet(3).i32Load(4, 2).localGet(7).i32Sub().i32Const(12).i32DivS().localTee(8);
    e.i32Const(5).i32LtS().brIf(0);
    e.localGet(7).i32Load8S(11).i32Const(0).i32GeS().brIf(0);
    e.localGet(7).i32Load(4, 2).i32Const(16).i32Ne().brIf(0);
    e.localGet(7).i32Load(0, 2).localSet(23);
    e.localGet(23).i64Load(0, 0).i64Const(asciiI64LE("add_colo")).i64Xor();
    e.localGet(23).i64Load(8, 0).i64Const(asciiI64LE("r_slider")).i64Xor().i64Or();
    e.i64Eqz().i32Eqz().brIf(0);
    e.i32Const(0).globalSet(gActiveSliderComp);
    e.globalGet(0).i32Const(FRAME).i32Sub().localTee(6).globalSet(0);
    e.localGet(7).i32Load(12, 2).localGet(7).i32Const(12).i32Add();
    e.localGet(7).i32Load8S(23).localTee(23).i32Const(0).i32LtS().select().localSet(20);
    e.localGet(7).i32Load(16, 2).localGet(23).localGet(23).i32Const(0).i32LtS().select().localSet(21);
    e.localGet(7).i32Load(36, 2).localGet(7).i32Const(36).i32Add();
    e.localGet(7).i32Load8S(47).localTee(23).i32Const(0).i32LtS().select().localSet(14);
    e.localGet(7).i32Load(40, 2).localGet(23).localGet(23).i32Const(0).i32LtS().select();
    e.i32Const(0).i32GtS().if_();
    e.localGet(14).i32Load8U(0).i32Const(32).i32Or().localSet(9);
    e.else_();
    e.i32Const(104).localSet(9);
    e.end();
    e.localGet(9).i32Const(104).i32Eq().if_();
    e.i32Const(360).localSet(12);
    e.else_();
    e.localGet(9).i32Const(114).i32Eq();
    e.localGet(9).i32Const(103).i32Eq().i32Or();
    e.localGet(9).i32Const(98).i32Eq().i32Or().if_();
    e.i32Const(255).localSet(12);
    e.else_();
    e.i32Const(100).localSet(12);
    e.end().end();
    e.localGet(7).i32Const(48).i32Add().i32Const(0).call(FN_PARSE_INT_DEFAULT).localSet(10);
    e.localGet(8).i32Const(6).i32GeS().if_();
    e.localGet(7).i32Const(60).i32Add().localGet(12).call(FN_PARSE_INT_DEFAULT).localSet(11);
    e.else_();
    e.localGet(12).localSet(11);
    e.end();
    e.localGet(11).i32Const(0).i32LeS().if_().localGet(12).localSet(11).end();
    e.localGet(11).i32Const(9999).i32GtS().if_().i32Const(9999).localSet(11).end();
    e.localGet(10).clampI32Local(23, 0, 11).localSet(10);
    e.localGet(6).localGet(6).i32Const(4).i32Add().f32Const(32).call(FN_GET_FONT_AND_SCALE);
    e.localGet(6).i32Load(0, 2).localSet(13);
    e.localGet(6).f32Load(4, 2).localSet(24);
    e.call(FN_GET_BASE_APP).localTee(23);
    e.localGet(13);
    e.localGet(23).i32Load(0, 2).i32Load(48, 2).callIndirect(3, 0);
    e.i32Load16S(14, 1).f32ConvertI32S().localGet(24).f32Mul().localSet(25);
    e.localGet(1).f32Load(0, 2).localSet(26);
    e.localGet(1).f32Load(4, 2).localSet(27);
    e.localGet(26).f32Const(14).f32Add().localSet(28);
    e.localGet(2).f32Load(0, 2).f32Const(36).f32Sub().f32Const(180).f32Max().localSet(29);
    e.localGet(25).f32Const(0.68).f32Mul().f32Const(14).f32Max().localSet(30);
    e.localGet(27).localGet(25).f32Add().localGet(30).f32Const(0.65).f32Mul().f32Add().f32Const(5).f32Add().localSet(31);
    e.writeInlineSso(6, 24, "");
    e.writeInlineSso(6, 72, "color");
    e.writeInlineSso(6, 84, "progress");
    e.localGet(0).localGet(6).i32Const(24).i32Add().localGet(26).localGet(27).localGet(7).i32Const(24).i32Add();
    e.call(FN_CREATE_TEXT_LABEL).localTee(14);
    e.localGet(13).localGet(24).call(FN_SETUP_TEXT_ENTITY);
    e.writeInlineSso(6, 36, "cval|");
    e.localGet(6).i32Const(36).i32Add().localGet(20).localGet(21).call(FN_STD_STRING_APPEND).drop();
    e.localGet(6).i32Const(48).i32Add().localGet(10).localGet(9).i32Const(1).call(fnFormatSliderValue);
    e.localGet(0).localGet(6).i32Const(36).i32Add();
    e.localGet(28).localGet(29).f32Add().localGet(27);
    e.localGet(6).i32Const(48).i32Add().call(FN_CREATE_TEXT_LABEL).localSet(14);
    e.freeStdString(6, 36);
    e.localGet(14).localGet(13).localGet(24).call(FN_SETUP_TEXT_ENTITY);
    e.localGet(14).i32Const(3).call(FN_SET_ALIGNMENT_ENTITY);
    e.localGet(6).localGet(28).f32Const(2).f32Sub().f32Store(8, 2);
    e.localGet(6).localGet(31).f32Const(1.5).f32Add().localGet(30).f32Const(0.5).f32Mul().f32Sub().f32Const(2).f32Sub().f32Store(12, 2);
    e.localGet(6).localGet(29).f32Const(4).f32Add().f32Store(16, 2);
    e.localGet(6).localGet(30).f32Const(4).f32Add().f32Store(20, 2);
    e.localGet(0).localGet(6).i32Const(8).i32Add().localGet(6).i32Const(16).i32Add().i32Const(471076587).i32Const(0);
    e.call(FN_CREATE_OVERLAY_RECT).drop();
    e.localGet(6).localGet(28).f32Store(8, 2);
    e.localGet(6).localGet(31).f32Const(1.5).f32Add().localGet(30).f32Const(0.5).f32Mul().f32Sub().f32Store(12, 2);
    e.localGet(6).localGet(29).f32Store(16, 2);
    e.localGet(6).localGet(30).f32Store(20, 2);
    e.localGet(0).localGet(6).i32Const(8).i32Add().localGet(6).i32Const(16).i32Add().i32Const(0).i32Const(0);
    e.call(FN_CREATE_OVERLAY_RECT).localSet(15);
    e.writeInlineSso(6, 60, "cbar|x");
    e.localGet(6).localGet(9).i32Store8(65);
    e.localGet(15).i32Const(20).i32Add().localGet(6).i32Const(60).i32Add().call(FN_SET_NAME);
    e.localGet(29).f32Const(NUM_GRADIENT_STRIPS).f32Div().localSet(32);
    e.i32Const(0).localSet(16);
    e.block().loop();
    {
      e.localGet(16).i32Const(NUM_GRADIENT_STRIPS).i32GeS().brIf(1);
      e.localGet(16).f32ConvertI32S().localGet(32).f32Mul().localTee(33);
      e.localGet(6).localGet(33).f32Store(8, 2);
      e.drop();
      e.localGet(6).f32Const(0).f32Store(12, 2);
      e.localGet(6);
      e.localGet(32).f32Const(1).f32Add();
      e.localGet(29).localGet(33).f32Sub();
      e.localGet(16).i32Const(MAX_GRADIENT_STRIP_IDX).i32LtS().select();
      e.f32Store(16, 2);
      e.localGet(6).localGet(30).f32Store(20, 2);
      e.localGet(9).i32Const(104).i32Eq().if_();
      e.localGet(16).i32Const(360).i32Mul().i32Const(NUM_GRADIENT_STRIPS).i32DivS();
      e.i32Const(95).i32Const(95).i32Const(255).call(fnHsvToRgba).localSet(17);
      e.else_().localGet(9).i32Const(115).i32Eq().if_();
      e.i32Const(202).localGet(16).i32Const(100).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS().i32Const(85).i32Const(255).call(fnHsvToRgba).localSet(17);
      e.else_().localGet(9).i32Const(118).i32Eq().if_();
      e.i32Const(202).i32Const(75).localGet(16).i32Const(100).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS().i32Const(255).call(fnHsvToRgba).localSet(17);
      e.else_().localGet(9).i32Const(97).i32Eq().if_();
      e.i32Const(202).i32Const(75).i32Const(65);
      e.i32Const(35).localGet(16).i32Const(220).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS().i32Add();
      e.call(fnHsvToRgba).localSet(17);
      e.else_().localGet(9).i32Const(114).i32Eq().if_();
      e.i32Const(24).i32Const(24).i32Shl().i32Const(24).i32Const(16).i32Shl().i32Or();
      e.localGet(16).i32Const(255).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS().i32Const(8).i32Shl().i32Or().i32Const(255).i32Or().localSet(17);
      e.else_().localGet(9).i32Const(103).i32Eq().if_();
      e.i32Const(24).i32Const(24).i32Shl();
      e.localGet(16).i32Const(255).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS().i32Const(16).i32Shl().i32Or();
      e.i32Const(24).i32Const(8).i32Shl().i32Or().i32Const(255).i32Or().localSet(17);
      e.else_().localGet(9).i32Const(98).i32Eq().if_();
      e.localGet(16).i32Const(255).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS().i32Const(24).i32Shl();
      e.i32Const(24).i32Const(16).i32Shl().i32Or().i32Const(24).i32Const(8).i32Shl().i32Or().i32Const(255).i32Or().localSet(17);
      e.else_();
      e.i32Const(205).localGet(16).i32Const(90).i32Mul().i32Const(MAX_GRADIENT_STRIP_IDX).i32DivS().i32Const(75).i32Const(255).call(fnHsvToRgba).localSet(17);
      e.end().end().end().end().end().end().end();
      e.localGet(15).localGet(6).i32Const(8).i32Add().localGet(6).i32Const(16).i32Add().localGet(17).i32Const(0);
      e.call(FN_CREATE_OVERLAY_RECT).drop();
      e.localGet(16).i32Const(1).i32Add().localSet(16);
      e.br(0);
    }
    e.end().end();
    e.localGet(0).i32Load(52, 2).localSet(22);
    e.localGet(6).i32Const(36).i32Add().i32Const(VA_SLIDER_BTN_RTTEX).call(FN_STD_STRING_FROM_CSTR).drop();
    e.localGet(0);
    e.localGet(28);
    e.localGet(31);
    e.localGet(29);
    e.localGet(6).i32Const(36).i32Add();
    e.localGet(6).i32Const(24).i32Add();
    e.localGet(6).i32Const(24).i32Add();
    e.localGet(6).i32Const(24).i32Add();
    e.localGet(13);
    e.localGet(24);
    e.f32Const(1);
    e.localGet(6).i32Const(24).i32Add();
    e.call(FN_CREATE_SLIDER).localSet(18);
    e.freeStdString(6, 36);
    e.localGet(22).if_();
    {
      e.localGet(22).i32Load(4, 2).localSet(23);
      e.localGet(23).i32Const(0).i32Ne();
      e.localGet(23).localGet(0).i32Const(52).i32Add().i32Ne().i32And();
      e.if_();
      {
        e.localGet(23).i32Load(8, 2).localTee(14).if_();
        {
          e.writeInlineSso(6, 60, "alpha");
          e.localGet(14).i32Const(76).i32Add().localGet(6).i32Const(60).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(19);
          e.if_();
          e.localGet(19).f32Const(0).f32Store(8, 2);
          e.localGet(19).i32Const(1).i32Store(0, 2);
          e.localGet(19).i32Load(36, 2).localTee(23).if_().localGet(23).localGet(19).call(FN_SIGNAL_FIRE).end();
          e.end();
          e.writeInlineSso(6, 60, "size2d");
          e.localGet(14).i32Const(76).i32Add().localGet(6).i32Const(60).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(19);
          e.if_();
          e.localGet(19).i64Const(0n).i64Store(8, 2);
          e.localGet(19).i32Const(3).i32Store(0, 2);
          e.localGet(19).i32Load(36, 2).localTee(23).if_().localGet(23).localGet(19).call(FN_SIGNAL_FIRE).end();
          e.end();
          e.localGet(14).i32Const(76).i32Add().localGet(6).i32Const(72).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(19);
          e.if_();
          e.localGet(19).i32Const(0).i32Store(8, 2);
          e.localGet(19).i32Const(5).i32Store(0, 2);
          e.localGet(19).i32Load(36, 2).localTee(23).if_().localGet(23).localGet(19).call(FN_SIGNAL_FIRE).end();
          e.end();
        }
        e.end();
      }
      e.end();
    }
    e.end();
    e.localGet(18).if_();
    {
      e.localGet(18).i32Load(112, 2).localTee(14).if_();
      {
        e.writeInlineSso(6, 60, "scale2d");
        e.localGet(14).i32Const(76).i32Add().localGet(6).i32Const(60).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(19);
        e.if_();
        e.localGet(19).f32Const(1).f32Store(8, 2);
        e.localGet(19).f32Const(1).f32Store(12, 2);
        e.localGet(19).i32Const(3).i32Store(0, 2);
        e.localGet(19).i32Load(36, 2).localTee(23).if_().localGet(23).localGet(19).call(FN_SIGNAL_FIRE).end();
        e.end();
        e.localGet(6).i32Const(36).i32Add().i32Const(VA_IGNORE_OUTSIDE_RECT).call(FN_STD_STRING_FROM_CSTR).drop();
        e.localGet(14).i32Const(76).i32Add().localGet(6).i32Const(36).i32Add().call(FN_VARIANTDB_GET_VAR).localSet(19);
        e.freeStdString(6, 36);
        e.localGet(19).if_();
        e.localGet(19).i32Const(1).i32Store(8, 2);
        e.localGet(19).i32Const(5).i32Store(0, 2);
        e.localGet(19).i32Load(36, 2).localTee(23).if_().localGet(23).localGet(19).call(FN_SIGNAL_FIRE).end();
        e.end();
      }
      e.end();
      e.localGet(18).i32Load(32, 2).localTee(14).if_();
      {
        e.localGet(6).localGet(9).i32Store8(96);
        e.localGet(6).i32Const(124).i32Store8(97);
        e.i32Const(2).localSet(22);
        e.localGet(11).i32Const(1e3).i32GeS().if_();
        e.localGet(6).localGet(22).i32Add().localGet(11).i32Const(1e3).i32DivS().i32Const(48).i32Add().i32Store8(96);
        e.localGet(22).i32Const(1).i32Add().localSet(22);
        e.end();
        e.localGet(11).i32Const(100).i32GeS().if_();
        e.localGet(6).localGet(22).i32Add().localGet(11).i32Const(100).i32DivS().i32Const(10).i32RemS().i32Const(48).i32Add().i32Store8(96);
        e.localGet(22).i32Const(1).i32Add().localSet(22);
        e.end();
        e.localGet(11).i32Const(10).i32GeS().if_();
        e.localGet(6).localGet(22).i32Add().localGet(11).i32Const(10).i32DivS().i32Const(10).i32RemS().i32Const(48).i32Add().i32Store8(96);
        e.localGet(22).i32Const(1).i32Add().localSet(22);
        e.end();
        e.localGet(6).localGet(22).i32Add().localGet(11).i32Const(10).i32RemS().i32Const(48).i32Add().i32Store8(96);
        e.localGet(22).i32Const(1).i32Add().localSet(22);
        e.localGet(6).localGet(22).i32Add().i32Const(124).i32Store8(96);
        e.localGet(22).i32Const(1).i32Add().localSet(22);
        e.writeInlineSso(6, 36, "cslider|");
        e.localGet(6).i32Const(36).i32Add().localGet(6).i32Const(96).i32Add().localGet(22).call(FN_STD_STRING_APPEND).drop();
        e.localGet(6).i32Const(36).i32Add().localGet(20).localGet(21).call(FN_STD_STRING_APPEND).drop();
        e.localGet(14).i32Const(20).i32Add().localGet(6).i32Const(36).i32Add().call(FN_SET_NAME);
        e.freeStdString(6, 36);
        e.localGet(18).i32Const(36).i32Add().localGet(6).i32Const(84).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(19);
        e.if_();
        {
          e.localGet(19).localGet(10).f32ConvertI32S().localGet(11).f32ConvertI32S().f32Div().f32Store(8, 2);
          e.localGet(19).i32Const(1).i32Store(0, 2);
          e.localGet(19).i32Load(36, 2).localTee(23).if_();
          e.localGet(23).localGet(19).call(FN_SIGNAL_FIRE);
          e.end();
        }
        e.end();
      }
      e.end();
    }
    e.end();
    e.localGet(1).localGet(31).localGet(30).f32Const(0.65).f32Mul().f32Add().f32Const(14).f32Add().f32Store(4, 2);
    e.localGet(6).i32Const(FRAME).i32Add().globalSet(0);
    e.i32Const(1).return_();
  }
  e.end();
  e.localGet(0).localGet(1).localGet(2).localGet(3).localGet(4).localGet(5).call(FN_CUSTOM_DIALOG_CMD);
  return e.buildFunctionBody([
    [18, VAL_I32],
    [10, VAL_F32]
  ]);
}
function buildFnOnScrollTouchMove(gActiveSliderComp) {
  const e = new Emitter();
  e.block();
  {
    e.globalGet(gActiveSliderComp).i32Const(0).i32Ne().brIf(0);
    e.i32Const(0).localSet(2);
    e.localGet(1).if_();
    {
      e.localGet(1).i32Load(80, 2).i32Const(5).i32Eq().if_();
      e.localGet(1).i32Load(88, 2).localSet(2);
      e.end();
    }
    e.end();
    e.localGet(2).i32Const(0).i32LtS().localGet(2).i32Const(11).i32GtS().i32Or().if_();
    e.i32Const(0).localSet(2);
    e.end();
    e.call(FN_GET_BASE_APP).i32Load(1772, 2).localTee(3).if_();
    {
      e.localGet(3).localGet(2).i32Const(28).i32Mul().i32Add().localTee(3);
      e.i32Load(20, 2).localTee(4).if_();
      {
        e.localGet(4).i32Load8S(51).i32Const(0).i32LtS().if_();
        {
          e.localGet(4).i32Load(44, 2).i32Const(12).i32Eq().if_();
          {
            e.localGet(4).i32Load(40, 2).i64Load(0, 0).i64Const(asciiI64LE("sliderBu")).i64Xor().i64Eqz().brIf(4);
          }
          e.end();
        }
        e.end();
      }
      e.end();
    }
    e.end();
    e.localGet(0).localGet(1).call(FN_SCROLL_TOUCH_MOVE);
    e.return_();
  }
  e.end();
  e.localGet(0).if_();
  e.localGet(0).i32Const(-1).i32Store(160, 2);
  e.localGet(0).i32Const(0).i32Store8(168);
  e.localGet(0).i64Const(0n).i64Store(172, 2);
  e.end();
  return e.buildFunctionBody([[3, VAL_I32]]);
}
function buildFnOnSliderTouchStart(gActiveSliderComp) {
  const FRAME = 48;
  const e = new Emitter();
  e.localGet(0).localGet(1).call(FN_SLIDER_TOUCH_START);
  e.globalGet(0).i32Const(FRAME).i32Sub().localTee(2).globalSet(0);
  e.block();
  {
    e.localGet(0).i32Eqz().brIf(0);
    e.localGet(0).i32Load8U(124).i32Const(1).i32Ne().brIf(0);
    e.localGet(0).i32Load(112, 2).localTee(3).i32Eqz().brIf(0);
    e.localGet(0).globalSet(gActiveSliderComp);
    e.i32Const(0).localSet(7);
    e.localGet(1).if_();
    {
      e.localGet(1).i32Load(80, 2).i32Const(5).i32Eq().if_();
      e.localGet(1).i32Load(88, 2).localSet(7);
      e.end();
    }
    e.end();
    e.localGet(7).i32Const(0).i32LtS().localGet(7).i32Const(11).i32GtS().i32Or().if_();
    e.i32Const(0).localSet(7);
    e.end();
    e.call(FN_GET_BASE_APP).i32Load(1772, 2).localTee(8).if_();
    {
      e.localGet(8).localGet(7).i32Const(28).i32Mul().i32Add().localTee(8);
      e.i32Const(1).i32Store8(0);
      e.localGet(8).localGet(3).i32Store(20, 2);
    }
    e.end();
    e.localGet(1).i32Eqz().brIf(0);
    e.localGet(1).i32Load(0, 2).i32Const(3).i32Ne().brIf(0);
    e.localGet(0).i32Load(32, 2).localTee(4).i32Eqz().brIf(0);
    e.localGet(4).i32Load(40, 2).localGet(4).i32Const(40).i32Add();
    e.localGet(4).i32Load8S(51).localTee(10).i32Const(0).i32LtS().select().localSet(5);
    e.localGet(4).i32Load(44, 2).localGet(10).localGet(10).i32Const(0).i32LtS().select().localSet(6);
    e.localGet(6).i32Const(13).i32LtS().brIf(0);
    e.localGet(5).i64Load(0, 0).i64Const(asciiI64LE("cslider|")).i64Xor().i64Eqz().i32Eqz().brIf(0);
    e.localGet(0).i32Load(88, 2).localTee(10).i32Eqz().brIf(0);
    e.localGet(10).f32Load(0, 2).localTee(11).f32Const(1).f32Le().brIf(0);
    e.writeInlineSso(2, 0, "pos2d");
    e.writeInlineSso(2, 12, "size2d");
    e.writeInlineSso(2, 24, "progress");
    e.f32Const(16).localSet(12);
    e.localGet(3).i32Const(76).i32Add().localGet(2).i32Const(12).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(9);
    e.if_();
    {
      e.localGet(9).f32Load(8, 2).localSet(13);
      e.localGet(13).f32Const(0).f32Gt().if_();
      e.localGet(13).f32Const(0.5).f32Mul().localSet(12);
      e.end();
    }
    e.end();
    e.localGet(1).f32Load(8, 2).localSet(13);
    e.localGet(13).localGet(13).f32Eq().i32Eqz().brIf(0);
    e.localGet(13).localGet(12).f32Sub().f32Const(0).f32Max().localGet(11).f32Min().localSet(13);
    e.localGet(3).i32Const(76).i32Add().localGet(2).call(FN_VARIANTDB_GET_VAR).localTee(9).if_();
    {
      e.localGet(9).localGet(13).f32Store(8, 2);
      e.localGet(9).i32Const(3).i32Store(0, 2);
      e.localGet(9).i32Load(36, 2).localTee(10).if_().localGet(10).localGet(9).call(FN_SIGNAL_FIRE).end();
    }
    e.end();
    e.localGet(0).i32Const(36).i32Add().localGet(2).i32Const(24).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(9).if_();
    {
      e.localGet(9).localGet(13).localGet(11).f32Div().f32Store(8, 2);
      e.localGet(9).i32Const(1).i32Store(0, 2);
      e.localGet(9).i32Load(36, 2).localTee(10).if_().localGet(10).localGet(9).call(FN_SIGNAL_FIRE).end();
    }
    e.end();
  }
  e.end();
  e.localGet(2).i32Const(FRAME).i32Add().globalSet(0);
  return e.buildFunctionBody([
    [9, VAL_I32],
    [3, VAL_F32]
  ]);
}
function buildFnOnSliderTouchEnd(gActiveSliderComp) {
  const e = new Emitter();
  e.globalGet(gActiveSliderComp).localGet(0).i32Eq().if_();
  e.i32Const(0).globalSet(gActiveSliderComp);
  e.end();
  e.localGet(0).localGet(1).call(FN_SLIDER_TOUCH_END);
  return e.buildFunctionBody([]);
}
function buildFnOnSliderInput(gActiveSliderComp) {
  const FRAME = 16;
  const e = new Emitter();
  e.globalGet(0).i32Const(FRAME).i32Sub().localTee(2).globalSet(0);
  e.block();
  {
    e.localGet(0).i32Eqz().brIf(0);
    e.localGet(1).i32Eqz().brIf(0);
    e.localGet(0).i32Load(32, 2).localTee(5).i32Eqz().brIf(0);
    e.localGet(5).i32Load(40, 2).localGet(5).i32Const(40).i32Add();
    e.localGet(5).i32Load8S(51).localTee(10).i32Const(0).i32LtS().select().localSet(6);
    e.localGet(5).i32Load(44, 2).localGet(10).localGet(10).i32Const(0).i32LtS().select().localSet(7);
    e.localGet(7).i32Const(13).i32LtS().brIf(0);
    e.localGet(6).i64Load(0, 0).i64Const(asciiI64LE("cslider|")).i64Xor().i64Eqz().i32Eqz().brIf(0);
    e.localGet(0).i32Load8U(124).i32Const(1).i32Ne().brIf(0);
    e.localGet(0).i32Load(112, 2).localTee(4).i32Eqz().brIf(0);
    e.i32Const(-1).localSet(3);
    e.localGet(1).i32Load(0, 2).i32Const(1).i32Eq().if_();
    {
      e.localGet(1).f32Load(8, 2).localTee(14);
      e.f32Const(0).f32Ge();
      e.localGet(14).f32Const(10).f32Le().i32And();
      e.if_();
      e.localGet(14).i32TruncF32S().localSet(3);
      e.end();
    }
    e.end();
    e.i32Const(0).localSet(8);
    e.i32Const(0).localSet(10);
    e.localGet(1).i32Load(80, 2).i32Const(5).i32Eq().if_();
    e.localGet(1).i32Load(88, 2).localSet(10);
    e.end();
    e.localGet(10).i32Const(0).i32LtS().localGet(10).i32Const(11).i32GtS().i32Or().if_();
    e.i32Const(0).localSet(10);
    e.end();
    e.call(FN_GET_BASE_APP).i32Load(1772, 2).localTee(8).if_();
    {
      e.localGet(8).localGet(10).i32Const(28).i32Mul().i32Add().localTee(8);
      e.i32Const(1).i32Store8(0);
      e.localGet(8).localGet(4).i32Store(20, 2);
    }
    e.end();
    e.writeInlineSso(2, 0, "pos2d");
    e.localGet(4).i32Const(76).i32Add().localGet(2).call(FN_VARIANTDB_GET_VAR).localTee(9).i32Eqz().brIf(0);
    e.localGet(9).f32Load(8, 2).localSet(11);
    e.localGet(0).f32Load(116, 2).localSet(12);
    e.localGet(0).localGet(1).call(FN_SLIDER_ON_INPUT);
    e.localGet(3).i32Const(2).i32Eq().if_();
    {
      e.localGet(9).f32Load(8, 2).localSet(13);
      e.localGet(0).localGet(12).localGet(13).localGet(11).f32Sub().f32Add().f32Store(116, 2);
    }
    e.end();
    e.localGet(3).i32Const(1).i32Eq().if_();
    {
      e.localGet(0).i32Const(0).i32Store8(124);
      e.globalGet(gActiveSliderComp).localGet(0).i32Eq().if_();
      e.i32Const(0).globalSet(gActiveSliderComp);
      e.end();
      e.localGet(8).if_();
      {
        e.localGet(8).i32Load(20, 2).localGet(4).i32Eq().if_();
        e.localGet(8).i32Const(0).i32Store8(0);
        e.localGet(8).i32Const(0).i32Store(20, 2);
        e.end();
      }
      e.end();
    }
    e.end();
    e.localGet(2).i32Const(FRAME).i32Add().globalSet(0);
    e.return_();
  }
  e.end();
  e.localGet(0).localGet(1).call(FN_SLIDER_ON_INPUT);
  e.localGet(2).i32Const(FRAME).i32Add().globalSet(0);
  return e.buildFunctionBody([
    [9, VAL_I32],
    [4, VAL_F32]
  ]);
}
function buildFnAppendColorSlidersToPacket(fnFormatSliderValue) {
  const FRAME = 64;
  const e = new Emitter();
  e.globalGet(0).i32Const(FRAME).i32Sub().localTee(3).globalSet(0);
  e.writeInlineSso(3, 0, "Slider");
  e.writeInlineSso(3, 12, "progress");
  e.block().loop();
  {
    e.localGet(1).localGet(2).i32Eq().brIf(1);
    e.localGet(1).i32Load(0, 2).localTee(4).if_();
    {
      e.localGet(4).i32Load(40, 2).localGet(4).i32Const(40).i32Add();
      e.localGet(4).i32Load8S(51).localTee(15).i32Const(0).i32LtS().select().localSet(5);
      e.localGet(4).i32Load(44, 2).localGet(15).localGet(15).i32Const(0).i32LtS().select().localSet(6);
      e.block();
      {
        e.localGet(6).i32Const(13).i32LtS().brIf(0);
        e.localGet(5).i64Load(0, 0).i64Const(asciiI64LE("cslider|")).i64Xor().i64Eqz().i32Eqz().brIf(0);
        e.localGet(5).i32Load8U(9).i32Const(124).i32Ne().brIf(0);
        e.localGet(5).i32Load8U(8).localSet(7);
        e.i32Const(0).localSet(8);
        e.i32Const(10).localSet(9);
        e.block().loop();
        {
          e.localGet(9).localGet(6).i32GeS().brIf(1);
          e.localGet(5).localGet(9).i32Add().i32Load8U(0).localTee(15);
          e.i32Const(124).i32Eq().if_();
          e.localGet(9).i32Const(1).i32Add().localSet(9);
          e.br(2);
          e.end();
          e.localGet(8).i32Const(10).i32Mul().localGet(15).i32Const(48).i32Sub().i32Add().localSet(8);
          e.localGet(9).i32Const(1).i32Add().localSet(9);
          e.br(0);
        }
        e.end().end();
        e.localGet(8).i32Const(0).i32LeS().if_().i32Const(100).localSet(8).end();
        e.localGet(6).localGet(9).i32Sub().i32Const(0).i32LeS().brIf(0);
        e.localGet(4).localGet(3).i32Const(0).call(FN_GET_COMPONENT_BY_NAME).localTee(10).i32Eqz().brIf(0);
        e.localGet(10).i32Const(36).i32Add().localGet(3).i32Const(12).i32Add().call(FN_VARIANTDB_GET_VAR).localTee(11).i32Eqz().brIf(0);
        e.localGet(11).f32Load(8, 2).f32Const(0).f32Max().f32Const(1).f32Min();
        e.localGet(8).f32ConvertI32S().f32Mul().f32Const(0.5).f32Add().i32TruncF32S();
        e.clampI32Local(15, 0, 8).localSet(12);
        e.localGet(3).i32Const(24).i32Add().localGet(12).localGet(7).i32Const(0).call(fnFormatSliderValue);
        e.localGet(3).i32Load8U(35).localSet(13);
        e.localGet(0).localGet(5).localGet(9).i32Add().localGet(6).localGet(9).i32Sub().call(FN_STD_STRING_APPEND).drop();
        e.localGet(3).i32Const(124).i32Store8(36);
        e.i32Const(0).localSet(14);
        e.block().loop();
        {
          e.localGet(14).localGet(13).i32GeS().brIf(1);
          e.localGet(3).localGet(14).i32Add().localGet(3).localGet(14).i32Add().i32Load8U(24).i32Store8(37);
          e.localGet(14).i32Const(1).i32Add().localSet(14);
          e.br(0);
        }
        e.end().end();
        e.localGet(3).localGet(13).i32Add().i32Const(10).i32Store8(37);
        e.localGet(0).localGet(3).i32Const(36).i32Add().localGet(13).i32Const(2).i32Add().call(FN_STD_STRING_APPEND).drop();
      }
      e.end();
    }
    e.end();
    e.localGet(1).i32Const(4).i32Add().localSet(1);
    e.br(0);
  }
  e.end().end();
  e.localGet(3).i32Const(FRAME).i32Add().globalSet(0);
  return e.buildFunctionBody([[13, VAL_I32]]);
}
function patchElementTableSlots(sec9, replacements) {
  let p = 0;
  const [segCount, p1] = readUleb2(sec9, p);
  p = p1;
  if (segCount !== 1) throw new Error(`Unexpected WASM element segment count: ${segCount}`);
  const [flags, p2] = readUleb2(sec9, p);
  p = p2;
  if (flags !== 0 || sec9[p++] !== 65) throw new Error("Unexpected WASM element segment header");
  const [offset, p3] = readUleb2(sec9, p);
  p = p3;
  if (sec9[p++] !== 11) throw new Error("Missing end opcode in WASM element offset expr");
  const headerEnd = p;
  const [elemCount, p4] = readUleb2(sec9, p);
  p = p4;
  const entries = [];
  for (let i = 0; i < elemCount; i++) {
    const [fnIdx, next] = readUleb2(sec9, p);
    p = next;
    entries.push(fnIdx);
  }
  for (const { slot, expectedFn, replacementFn } of replacements) {
    const idx = slot - offset;
    if (idx < 0 || idx >= entries.length || entries[idx] !== expectedFn) {
      throw new Error(
        `Element table slot ${slot} mismatch: expected func_${expectedFn}, got func_${entries[idx]}`
      );
    }
    entries[idx] = replacementFn;
  }
  const encodedEntries = entries.flatMap((fn) => writeUleb2(fn));
  return Buffer.concat([
    Buffer.from(sec9.subarray(0, headerEnd)),
    Buffer.from(writeUleb2(entries.length)),
    Buffer.from(encodedEntries)
  ]);
}
function isSlotAlreadyPatched(sec9, slot, unpatchedFn) {
  let p = 0;
  const [segCount, p1] = readUleb2(sec9, p);
  p = p1;
  if (segCount !== 1) return false;
  const [flags, p2] = readUleb2(sec9, p);
  p = p2;
  if (flags !== 0 || sec9[p++] !== 65) return false;
  const [offset, p3] = readUleb2(sec9, p);
  p = p3;
  if (sec9[p++] !== 11) return false;
  const [elemCount, p4] = readUleb2(sec9, p);
  p = p4;
  const idx = slot - offset;
  if (idx < 0 || idx >= elemCount) return false;
  for (let i = 0; i <= idx; i++) {
    const [fnIdx, next] = readUleb2(sec9, p);
    p = next;
    if (i === idx) return fnIdx !== unpatchedFn;
  }
  return false;
}
function patchColorSliderDialog(wasmBytes) {
  const buf = Buffer.from(wasmBytes);
  const sections = [];
  let pos = 8;
  while (pos < buf.length) {
    const id = buf[pos++];
    const [len, p1] = readUleb2(buf, pos);
    sections.push({ id, data: buf.subarray(p1, p1 + len) });
    pos = p1 + len;
  }
  const sec1 = sections.find((s) => s.id === 1);
  const sec2 = sections.find((s) => s.id === 2);
  const sec3 = sections.find((s) => s.id === 3);
  const sec6 = sections.find((s) => s.id === 6);
  const sec9 = sections.find((s) => s.id === 9);
  const sec10 = sections.find((s) => s.id === 10);
  if (!sec1 || !sec2 || !sec3 || !sec6 || !sec9 || !sec10) {
    throw new Error("Missing required WASM sections for color slider patch");
  }
  if (isSlotAlreadyPatched(sec9.data, TBL_SLOT_CUSTOM_DIALOG_CMD, FN_CUSTOM_DIALOG_CMD)) {
    return buf;
  }
  const { funcImports: numImports, globalImports } = countImports(sec2.data);
  const [funcCount, fp1] = readUleb2(sec3.data, 0);
  const addedGlobal = appendMutableI32Global(sec6.data, globalImports);
  sec6.data = addedGlobal.data;
  const gActiveSliderComp = addedGlobal.globalIdx;
  let tSec = sec1.data;
  const tHsv = ensureFuncType2(tSec, [VAL_I32, VAL_I32, VAL_I32, VAL_I32], [VAL_I32]);
  tSec = tHsv.data;
  const tFmt = ensureFuncType2(tSec, [VAL_I32, VAL_I32, VAL_I32, VAL_I32], []);
  tSec = tFmt.data;
  const tOnProg = ensureFuncType2(tSec, [VAL_I32], []);
  tSec = tOnProg.data;
  const tHandleCmd = ensureFuncType2(
    tSec,
    [VAL_I32, VAL_I32, VAL_I32, VAL_I32, VAL_I32, VAL_I32],
    [VAL_I32]
  );
  tSec = tHandleCmd.data;
  const tAppend = ensureFuncType2(tSec, [VAL_I32, VAL_I32, VAL_I32], []);
  tSec = tAppend.data;
  const tTwoI32Void = ensureFuncType2(tSec, [VAL_I32, VAL_I32], []);
  sec1.data = tTwoI32Void.data;
  const fnHsvToRgba = numImports + funcCount;
  const fnFormatSliderValue = fnHsvToRgba + 1;
  const fnOnSliderProgressChanged = fnHsvToRgba + 2;
  const fnHandleColorSliderDialog = fnHsvToRgba + 3;
  const fnAppendColorSlidersToPacket = fnHsvToRgba + 4;
  const fnOnScrollTouchMove = fnHsvToRgba + 5;
  const fnOnSliderTouchStart = fnHsvToRgba + 6;
  const fnOnSliderTouchEnd = fnHsvToRgba + 7;
  const fnOnSliderInput = fnHsvToRgba + 8;
  sec3.data = Buffer.concat([
    Buffer.from(writeUleb2(funcCount + 9)),
    Buffer.from(sec3.data.subarray(fp1)),
    Buffer.from([
      ...writeUleb2(tHsv.typeIdx),
      ...writeUleb2(tFmt.typeIdx),
      ...writeUleb2(tOnProg.typeIdx),
      ...writeUleb2(tHandleCmd.typeIdx),
      ...writeUleb2(tAppend.typeIdx),
      ...writeUleb2(tTwoI32Void.typeIdx),
      ...writeUleb2(tTwoI32Void.typeIdx),
      ...writeUleb2(tTwoI32Void.typeIdx),
      ...writeUleb2(tTwoI32Void.typeIdx)
    ])
  ]);
  sec9.data = patchElementTableSlots(sec9.data, [
    {
      slot: TBL_SLOT_CUSTOM_DIALOG_CMD,
      expectedFn: FN_CUSTOM_DIALOG_CMD,
      replacementFn: fnHandleColorSliderDialog
    },
    {
      slot: TBL_SLOT_SCROLL_TOUCH_MOVE,
      expectedFn: FN_SCROLL_TOUCH_MOVE,
      replacementFn: fnOnScrollTouchMove
    },
    {
      slot: TBL_SLOT_SLIDER_TOUCH_START,
      expectedFn: FN_SLIDER_TOUCH_START,
      replacementFn: fnOnSliderTouchStart
    },
    {
      slot: TBL_SLOT_SLIDER_TOUCH_END,
      expectedFn: FN_SLIDER_TOUCH_END,
      replacementFn: fnOnSliderTouchEnd
    },
    {
      slot: TBL_SLOT_SLIDER_ON_INPUT,
      expectedFn: FN_SLIDER_ON_INPUT,
      replacementFn: fnOnSliderInput
    }
  ]);
  let cp = 0;
  const [codeCount, cp1] = readUleb2(sec10.data, cp);
  cp = cp1;
  if (codeCount !== funcCount) throw new Error("WASM function/code count mismatch");
  const bodies = [];
  for (let i = 0; i < codeCount; i++) {
    const [sz, cp2] = readUleb2(sec10.data, cp);
    bodies.push(Buffer.from(sec10.data.subarray(cp2, cp2 + sz)));
    cp = cp2 + sz;
  }
  bodies[FN_WATERMARK_RENDER - numImports] = Buffer.from([0, 11]);
  const expected4334 = Buffer.from([0, 32, 0, 16, ...writeUleb2(FN_SLIDER_UPDATE_THUMB), 11]);
  const cur4334 = bodies[FN_SLIDER_ON_PROGRESS - numImports];
  if (!cur4334.equals(expected4334)) {
    throw new Error(`Unexpected func_4334 body: ${cur4334.toString("hex")}`);
  }
  bodies[FN_SLIDER_ON_PROGRESS - numImports] = Buffer.from([
    0,
    32,
    0,
    16,
    ...writeUleb2(FN_SLIDER_UPDATE_THUMB),
    32,
    0,
    16,
    ...writeUleb2(fnOnSliderProgressChanged),
    11
  ]);
  const body1770 = bodies[FN_DIALOG_BUTTON_CLICKED - numImports];
  const needle1770 = Buffer.from("044020012802900510b4020b41002104024002400240", "hex");
  const hit1770 = body1770.indexOf(needle1770);
  if (hit1770 === -1 || body1770.indexOf(needle1770, hit1770 + 1) !== -1) {
    throw new Error("Unique injection site in func_1770 (DialogButtonClicked) not found");
  }
  const injectCall = Buffer.from([
    32,
    1,
    65,
    ...writeSleb32(680),
    106,
    // local.get 1 + 680 (&packetStr)
    32,
    1,
    40,
    2,
    ...writeUleb2(692),
    // *(local.get 1 + 692) (entsBegin)
    32,
    1,
    40,
    2,
    ...writeUleb2(696),
    // *(local.get 1 + 696) (entsEnd)
    16,
    ...writeUleb2(fnAppendColorSlidersToPacket)
    // call fnAppendColorSlidersToPacket
  ]);
  const splitAt = hit1770 + 12;
  bodies[FN_DIALOG_BUTTON_CLICKED - numImports] = Buffer.concat([
    body1770.subarray(0, splitAt),
    injectCall,
    body1770.subarray(splitAt)
  ]);
  bodies.push(
    buildFnHsvToRgba(),
    buildFnFormatSliderValue(),
    buildFnOnSliderProgressChanged(fnHsvToRgba, fnFormatSliderValue),
    buildFnHandleColorSliderDialog(fnHsvToRgba, fnFormatSliderValue, gActiveSliderComp),
    buildFnAppendColorSlidersToPacket(fnFormatSliderValue),
    buildFnOnScrollTouchMove(gActiveSliderComp),
    buildFnOnSliderTouchStart(gActiveSliderComp),
    buildFnOnSliderTouchEnd(gActiveSliderComp),
    buildFnOnSliderInput(gActiveSliderComp)
  );
  const codeChunks = [Buffer.from(writeUleb2(bodies.length))];
  for (const b of bodies) {
    codeChunks.push(Buffer.from(writeUleb2(b.length)), b);
  }
  sec10.data = Buffer.concat(codeChunks);
  const outChunks = [Buffer.from(buf.subarray(0, 8))];
  for (const s of sections) {
    outChunks.push(Buffer.from([s.id, ...writeUleb2(s.data.length)]), Buffer.from(s.data));
  }
  return Buffer.concat(outChunks);
}

// server/client/rmlui-native-patch.ts
var WASM_MAGIC = 1836278016;
var WASM_VERSION = 1;
var VAL_I322 = 127;
var VAL_F322 = 125;
var VA_SCREEN_SIZE_Y = 392496;
var VA_SCREEN_SIZE_X = 392500;
var VA_G_AUDIO_MANAGER = 393272;
var VA_G_APP_PTR = 393364;
var VA_STR_AUDIO_CLICK_WAV = 18182;
var VA_STR_CONSOLE_LOG_PARENT = 22362;
var VA_STR_POS2D = 60949;
var FN_SDL_POLL_EVENT = 174;
var FN_IS_TEXT_FOCUSED = 181;
var FN_OPERATOR_DELETE2 = 308;
var FN_GET_BASE_APP2 = 312;
var FN_SIGNAL_FIRE2 = 318;
var FN_GET_ENTITY_BY_NAME2 = 319;
var FN_STD_STRING_FROM_CSTR2 = 330;
var FN_VARIANT_DB_GET_VAR = 889;
var FN_GET_RENDER_BUX = 1246;
var FN_CREATE_CONSOLE_LOG = 1820;
var FN_SEND_PACKET = 4362;
var FN_RENDER_BUX_ON_RENDER = 4411;
var FN_BUX_OPEN_STORE = 4520;
var FN_AUDIO_MANAGER_NEW_PLAY = 5543;
var CALLERS_CREATE_CONSOLE_LOG = [1077, 1441, 4494];
var CALLERS_SDL_POLL_EVENT = [4385];
var CALLERS_IS_TEXT_FOCUSED = [3020, 4801];
var TBL_SLOT_RENDER_BUX = 1642;
var TBL_SLOT_BUX_TOUCH = 2074;
function readUleb3(buf, pos) {
  let res = 0;
  let shift = 0;
  while (true) {
    const b = buf[pos++];
    res |= (b & 127) << shift;
    if ((b & 128) === 0) return [res >>> 0, pos];
    shift += 7;
  }
}
function readSleb(buf, pos) {
  let res = 0;
  let shift = 0;
  let b = 0;
  do {
    b = buf[pos++];
    res |= (b & 127) << shift;
    shift += 7;
  } while ((b & 128) !== 0);
  if (shift < 32 && (b & 64) !== 0) res |= -(1 << shift);
  return [res, pos];
}
function writeUleb3(val) {
  const out = [];
  let v = val >>> 0;
  do {
    let b = v & 127;
    v >>>= 7;
    if (v !== 0) b |= 128;
    out.push(b);
  } while (v !== 0);
  return out;
}
function writeSleb322(val) {
  const out = [];
  let v = val | 0;
  while (true) {
    const b = v & 127;
    v >>= 7;
    if (v === 0 && (b & 64) === 0 || v === -1 && (b & 64) !== 0) {
      out.push(b);
      return out;
    }
    out.push(b | 128);
  }
}
function writeF322(val) {
  const b = Buffer.alloc(4);
  b.writeFloatLE(val, 0);
  return [b[0], b[1], b[2], b[3]];
}
function writeF64(val) {
  const b = Buffer.alloc(8);
  b.writeDoubleLE(val, 0);
  return Array.from(b);
}
var WasmEmitter = class {
  bytes = [];
  raw(...b) {
    this.bytes.push(...b);
    return this;
  }
  block(bt = 64) {
    return this.raw(2, bt);
  }
  loop(bt = 64) {
    return this.raw(3, bt);
  }
  if_(bt = 64) {
    return this.raw(4, bt);
  }
  else_() {
    return this.raw(5);
  }
  end() {
    return this.raw(11);
  }
  br(depth) {
    return this.raw(12, ...writeUleb3(depth));
  }
  brIf(depth) {
    return this.raw(13, ...writeUleb3(depth));
  }
  ret() {
    return this.raw(15);
  }
  call(fnIdx) {
    return this.raw(16, ...writeUleb3(fnIdx));
  }
  drop() {
    return this.raw(26);
  }
  select() {
    return this.raw(27);
  }
  localGet(idx) {
    return this.raw(32, ...writeUleb3(idx));
  }
  localSet(idx) {
    return this.raw(33, ...writeUleb3(idx));
  }
  localTee(idx) {
    return this.raw(34, ...writeUleb3(idx));
  }
  globalGet(idx) {
    return this.raw(35, ...writeUleb3(idx));
  }
  globalSet(idx) {
    return this.raw(36, ...writeUleb3(idx));
  }
  i32Load(offset = 0, align = 2) {
    return this.raw(40, ...writeUleb3(align), ...writeUleb3(offset));
  }
  f32Load(offset = 0, align = 2) {
    return this.raw(42, ...writeUleb3(align), ...writeUleb3(offset));
  }
  f64Load(offset = 0, align = 3) {
    return this.raw(43, ...writeUleb3(align), ...writeUleb3(offset));
  }
  i32Load8U(offset = 0) {
    return this.raw(45, 0, ...writeUleb3(offset));
  }
  freeStdString(ptrLocal) {
    return this.localGet(ptrLocal).i32Load8U(11).i32Const(128).i32And().if_().localGet(ptrLocal).i32Load(0).call(FN_OPERATOR_DELETE2).end();
  }
  i32Store(offset = 0, align = 2) {
    return this.raw(54, ...writeUleb3(align), ...writeUleb3(offset));
  }
  f32Store(offset = 0, align = 2) {
    return this.raw(56, ...writeUleb3(align), ...writeUleb3(offset));
  }
  i32Const(val) {
    return this.raw(65, ...writeSleb322(val));
  }
  f32Const(val) {
    return this.raw(67, ...writeF322(val));
  }
  f64Const(val) {
    return this.raw(68, ...writeF64(val));
  }
  i32Eqz() {
    return this.raw(69);
  }
  i32Eq() {
    return this.raw(70);
  }
  i32Ne() {
    return this.raw(71);
  }
  i32GeS() {
    return this.raw(78);
  }
  i32LeS() {
    return this.raw(76);
  }
  f32Ne() {
    return this.raw(92);
  }
  i32Add() {
    return this.raw(106);
  }
  i32Sub() {
    return this.raw(107);
  }
  i32And() {
    return this.raw(113);
  }
  i32Or() {
    return this.raw(114);
  }
  f32Mul() {
    return this.raw(148);
  }
  f32Div() {
    return this.raw(149);
  }
  f32Min() {
    return this.raw(150);
  }
  f64Add() {
    return this.raw(160);
  }
  f32ConvertI32S() {
    return this.raw(178);
  }
  i32TruncSatF64S() {
    return this.raw(252, 2);
  }
  buildBody(locals = []) {
    this.end();
    const hdr = [...writeUleb3(locals.length)];
    for (const [cnt, t] of locals) {
      hdr.push(...writeUleb3(cnt), t);
    }
    return Buffer.from([...hdr, ...this.bytes]);
  }
};
function parseSections(wasm) {
  const dv = new DataView(wasm.buffer, wasm.byteOffset, wasm.byteLength);
  if (dv.getUint32(0, true) !== WASM_MAGIC || dv.getUint32(4, true) !== WASM_VERSION) {
    throw new Error("Invalid WASM header");
  }
  const sections = [];
  let pos = 8;
  while (pos < wasm.length) {
    const id = wasm[pos++];
    const [len, bodyStart] = readUleb3(wasm, pos);
    sections.push({ id, data: wasm.subarray(bodyStart, bodyStart + len) });
    pos = bodyStart + len;
  }
  return sections;
}
function encodeModule(sections) {
  const chunks = [Buffer.from([0, 97, 115, 109, 1, 0, 0, 0])];
  for (const s of sections) {
    chunks.push(Buffer.from([s.id, ...writeUleb3(s.data.length)]), Buffer.from(s.data));
  }
  return Buffer.concat(chunks);
}
function countImports2(sec2) {
  let p = 0;
  const [count2, p1] = readUleb3(sec2, p);
  p = p1;
  let funcImports = 0;
  let globalImports = 0;
  for (let i = 0; i < count2; i++) {
    const [ml, m1] = readUleb3(sec2, p);
    p = m1 + ml;
    const [nl, n1] = readUleb3(sec2, p);
    p = n1 + nl;
    const kind = sec2[p++];
    if (kind === 0) {
      [, p] = readUleb3(sec2, p);
      funcImports++;
    } else if (kind === 1) {
      p++;
      const [fl, p2] = readUleb3(sec2, p);
      [, p] = readUleb3(sec2, p2);
      if (fl & 1) [, p] = readUleb3(sec2, p);
    } else if (kind === 2) {
      const [fl, p2] = readUleb3(sec2, p);
      [, p] = readUleb3(sec2, p2);
      if (fl & 1) [, p] = readUleb3(sec2, p);
    } else if (kind === 3) {
      p += 2;
      globalImports++;
    }
  }
  return { funcImports, globalImports };
}
function ensureFuncType3(sec1, params, results) {
  let p = 0;
  const [count2, p1] = readUleb3(sec1, p);
  p = p1;
  for (let i = 0; i < count2; i++) {
    if (sec1[p++] !== 96) throw new Error("Expected functype 0x60");
    const [pc, p2] = readUleb3(sec1, p);
    const pSlice = sec1.subarray(p2, p2 + pc);
    p = p2 + pc;
    const [rc, p3] = readUleb3(sec1, p);
    const rSlice = sec1.subarray(p3, p3 + rc);
    p = p3 + rc;
    if (pc === params.length && rc === results.length && params.every((v, idx) => pSlice[idx] === v) && results.every((v, idx) => rSlice[idx] === v)) {
      return { data: sec1, typeIdx: i };
    }
  }
  const entry = Buffer.from([
    96,
    ...writeUleb3(params.length),
    ...params,
    ...writeUleb3(results.length),
    ...results
  ]);
  return {
    data: Buffer.concat([Buffer.from(writeUleb3(count2 + 1)), Buffer.from(sec1.subarray(p1)), entry]),
    typeIdx: count2
  };
}
function appendMutableI32Global2(sec6, globalImports, initVal) {
  const [count2, p1] = readUleb3(sec6, 0);
  const entry = Buffer.from([VAL_I322, 1, 65, ...writeSleb322(initVal), 11]);
  return {
    data: Buffer.concat([Buffer.from(writeUleb3(count2 + 1)), Buffer.from(sec6.subarray(p1)), entry]),
    globalIdx: globalImports + count2
  };
}
function patchElementSlots(sec9, replacements) {
  let p = 0;
  const [segCount, p1] = readUleb3(sec9, p);
  p = p1;
  const out = [Buffer.from(writeUleb3(segCount))];
  const patched = /* @__PURE__ */ new Set();
  for (let s = 0; s < segCount; s++) {
    const segStart = p;
    const [flags, p2] = readUleb3(sec9, p);
    p = p2;
    if (flags !== 0 || sec9[p] !== 65) throw new Error(`Unsupported elem segment flags=${flags}`);
    const [baseSlot, p3] = readSleb(sec9, p + 1);
    if (sec9[p3] !== 11) throw new Error("Expected end in elem offset expr");
    p = p3 + 1;
    const [elemCount, p4] = readUleb3(sec9, p);
    const headerSlice = sec9.subarray(segStart, p4);
    p = p4;
    const fnIndices = [];
    for (let j = 0; j < elemCount; j++) {
      const [fnIdx, pn] = readUleb3(sec9, p);
      p = pn;
      const absSlot = baseSlot + j;
      const rep = replacements.find((r) => r.slot === absSlot);
      if (rep) {
        if (fnIdx !== rep.expectedFn) {
          throw new Error(`Unexpected elem slot ${absSlot}: got ${fnIdx}, expected ${rep.expectedFn}`);
        }
        fnIndices.push(rep.replacementFn);
        patched.add(absSlot);
      } else {
        fnIndices.push(fnIdx);
      }
    }
    const encoded = fnIndices.flatMap((idx) => writeUleb3(idx));
    out.push(Buffer.from(headerSlice), Buffer.from(encoded));
  }
  if (patched.size !== replacements.length) {
    throw new Error(`Patched ${patched.size}/${replacements.length} indirect table slots`);
  }
  return Buffer.concat(out);
}
function appendExports(sec7, additions) {
  let p = 0;
  const [count2, p1] = readUleb3(sec7, p);
  p = p1;
  const existing = /* @__PURE__ */ new Set();
  for (let i = 0; i < count2; i++) {
    const [nl, p2] = readUleb3(sec7, p);
    existing.add(Buffer.from(sec7.subarray(p2, p2 + nl)).toString("utf8"));
    p = p2 + nl;
    p++;
    [, p] = readUleb3(sec7, p);
  }
  const extra = [];
  let added = 0;
  for (const item of additions) {
    if (existing.has(item.name)) continue;
    const nb = Buffer.from(item.name, "utf8");
    extra.push(Buffer.from([...writeUleb3(nb.length), ...nb, 0, ...writeUleb3(item.funcIdx)]));
    added++;
  }
  return Buffer.concat([
    Buffer.from(writeUleb3(count2 + added)),
    Buffer.from(sec7.subarray(p1)),
    ...extra
  ]);
}
function replaceDirectCallsInBody(body, oldTargetFn, newTargetFn, expectedCount, callerFid) {
  let p = 0;
  const [localGroupCount, p1] = readUleb3(body, p);
  p = p1;
  for (let i = 0; i < localGroupCount; i++) {
    [, p] = readUleb3(body, p);
    p++;
  }
  const out = Array.from(body.subarray(0, p));
  let replaced = 0;
  while (p < body.length) {
    const opStart = p;
    const op = body[p++];
    if (op === 16) {
      const [fnIdx, pn] = readUleb3(body, p);
      p = pn;
      if (fnIdx === oldTargetFn) {
        out.push(16, ...writeUleb3(newTargetFn));
        replaced++;
        continue;
      }
      out.push(...body.subarray(opStart, p));
      continue;
    }
    if (op === 2 || op === 3 || op === 4) {
      p++;
    } else if (op === 12 || op === 13 || op === 32 || op === 33 || op === 34 || op === 35 || op === 36 || op === 37 || op === 38) {
      [, p] = readUleb3(body, p);
    } else if (op === 17) {
      [, p] = readUleb3(body, p);
      [, p] = readUleb3(body, p);
    } else if (op >= 40 && op <= 62) {
      [, p] = readUleb3(body, p);
      [, p] = readUleb3(body, p);
    } else if (op === 63 || op === 64) {
      p++;
    } else if (op === 65 || op === 66) {
      [, p] = readSleb(body, p);
    } else if (op === 67) {
      p += 4;
    } else if (op === 68) {
      p += 8;
    } else if (op === 14) {
      const [cnt, p2] = readUleb3(body, p);
      p = p2;
      for (let k = 0; k <= cnt; k++) [, p] = readUleb3(body, p);
    } else if (op === 252 || op === 253 || op === 254) {
      const [sub, p2] = readUleb3(body, p);
      p = p2;
      if (op === 254 && sub >= 16) {
        [, p] = readUleb3(body, p);
        [, p] = readUleb3(body, p);
      } else if (op === 252 && (sub === 8 || sub === 10)) {
        [, p] = readUleb3(body, p);
        p++;
      } else if (op === 252 && (sub === 9 || sub === 11)) {
        [, p] = readUleb3(body, p);
      }
    }
    out.push(...body.subarray(opStart, p));
  }
  if (replaced !== expectedCount) {
    throw new Error(
      `Expected ${expectedCount} call(s) to func ${oldTargetFn} in func ${callerFid}, found ${replaced}`
    );
  }
  return Buffer.from(out);
}
function buildFnSyncConsoleLayout(gRmlHudEnabled) {
  const e = new WasmEmitter();
  e.block();
  e.i32Const(VA_G_APP_PTR).i32Load(0).localTee(1).i32Eqz().brIf(0);
  e.localGet(1).i32Load(1800).i32Eqz().brIf(0);
  e.globalGet(0).i32Const(16).i32Sub().localTee(0).globalSet(0);
  e.localGet(0).i32Const(VA_STR_CONSOLE_LOG_PARENT).call(FN_STD_STRING_FROM_CSTR2).drop();
  e.call(FN_GET_BASE_APP2).i32Const(1620).i32Add().localGet(0).call(FN_GET_ENTITY_BY_NAME2).localSet(2);
  e.freeStdString(0);
  e.localGet(2).if_();
  e.localGet(0).i32Const(VA_STR_POS2D).call(FN_STD_STRING_FROM_CSTR2).drop();
  e.localGet(2).i32Const(76).i32Add().localGet(0).call(FN_VARIANT_DB_GET_VAR).localSet(3);
  e.freeStdString(0);
  e.localGet(3).if_();
  e.globalGet(gRmlHudEnabled).if_();
  e.i32Const(VA_SCREEN_SIZE_X).i32Load(0).f32ConvertI32S().f32Const(1180).f32Div();
  e.i32Const(VA_SCREEN_SIZE_Y).i32Load(0).f32ConvertI32S().f32Const(680).f32Div();
  e.f32Min().f32Const(266).f32Mul().localSet(5);
  e.else_();
  e.f32Const(0).localSet(5);
  e.end();
  e.localGet(3).f32Load(8).localGet(5).f32Ne().if_();
  e.localGet(3).i32Const(3).i32Store(0);
  e.localGet(3).localGet(5).f32Store(8);
  e.localGet(3).i32Load(36).localTee(4).if_();
  e.localGet(4).localGet(3).call(FN_SIGNAL_FIRE2);
  e.end();
  e.end();
  e.end();
  e.end();
  e.localGet(0).i32Const(16).i32Add().globalSet(0);
  e.end();
  return e.buildBody([
    [5, VAL_I322],
    [1, VAL_F322]
  ]);
}
function buildFnWrapCreateConsoleLog(fnSyncConsoleLayout) {
  const e = new WasmEmitter();
  e.call(FN_CREATE_CONSOLE_LOG);
  e.call(fnSyncConsoleLayout);
  return e.buildBody();
}
function buildFnWrapRenderBux(gRmlHudEnabled) {
  const e = new WasmEmitter();
  e.globalGet(gRmlHudEnabled).if_();
  e.ret();
  e.end();
  e.localGet(0).localGet(1).call(FN_RENDER_BUX_ON_RENDER);
  return e.buildBody();
}
function buildFnWrapBuxTouch(gRmlHudEnabled) {
  const e = new WasmEmitter();
  e.globalGet(gRmlHudEnabled).if_();
  e.ret();
  e.end();
  e.localGet(0).call(FN_BUX_OPEN_STORE);
  return e.buildBody();
}
function buildFnWrapPollEvent(gRmlModalOpen) {
  const e = new WasmEmitter();
  e.loop();
  e.localGet(0).call(FN_SDL_POLL_EVENT).i32Eqz().if_();
  e.i32Const(0).ret();
  e.end();
  e.globalGet(gRmlModalOpen).i32Eqz().if_();
  e.i32Const(1).ret();
  e.end();
  e.localGet(0).i32Load(0).localSet(1);
  e.localGet(1).i32Const(768).i32Eq();
  e.localGet(1).i32Const(769).i32Eq().i32Or();
  e.localGet(1).i32Const(1024).i32GeS().localGet(1).i32Const(1027).i32LeS().i32And().i32Or();
  e.localGet(1).i32Const(1792).i32GeS().localGet(1).i32Const(1794).i32LeS().i32And().i32Or();
  e.brIf(0);
  e.i32Const(1).ret();
  e.end();
  e.i32Const(0);
  return e.buildBody([[1, VAL_I322]]);
}
function buildFnWrapIsTextFocused(gRmlModalOpen) {
  const e = new WasmEmitter();
  e.globalGet(gRmlModalOpen).if_();
  e.i32Const(1).ret();
  e.end();
  e.call(FN_IS_TEXT_FOCUSED);
  return e.buildBody();
}
function buildFnRmlSetHudEnabled(gRmlHudEnabled, fnSyncConsoleLayout) {
  const e = new WasmEmitter();
  e.localGet(0).i32Const(0).i32Ne().globalSet(gRmlHudEnabled);
  e.call(fnSyncConsoleLayout);
  return e.buildBody();
}
function buildFnRmlSetModalOpen(gRmlModalOpen) {
  const e = new WasmEmitter();
  e.localGet(0).i32Const(0).i32Ne().globalSet(gRmlModalOpen);
  return e.buildBody();
}
function buildFnRmlIsInWorld() {
  const e = new WasmEmitter();
  e.i32Const(VA_G_APP_PTR).i32Load(0).localTee(0).i32Eqz().if_();
  e.i32Const(0).ret();
  e.end();
  e.localGet(0).i32Load(1800).i32Eqz().if_();
  e.i32Const(0).ret();
  e.end();
  e.call(FN_GET_RENDER_BUX).i32Const(0).i32Ne();
  return e.buildBody([[1, VAL_I322]]);
}
function buildFnRmlGetPlayerGems() {
  const e = new WasmEmitter();
  e.i32Const(VA_G_APP_PTR).i32Load(0).localTee(0).i32Eqz().if_();
  e.i32Const(-1).ret();
  e.end();
  e.localGet(0).i32Load(1800).localTee(0).i32Eqz().if_();
  e.i32Const(-1).ret();
  e.end();
  e.localGet(0).i32Load(296);
  return e.buildBody([[1, VAL_I322]]);
}
function buildFnRmlGetDisplayedGems(fnGetPlayerGems) {
  const e = new WasmEmitter();
  e.call(FN_GET_RENDER_BUX).localTee(0).if_();
  e.localGet(0).i32Load8U(100).i32Eqz().if_();
  e.localGet(0).f64Load(120).f64Const(0.5).f64Add().i32TruncSatF64S().ret();
  e.end();
  e.end();
  e.call(fnGetPlayerGems);
  return e.buildBody([[1, VAL_I322]]);
}
function buildFnRmlOpenStore() {
  const e = new WasmEmitter();
  e.i32Const(0).call(FN_BUX_OPEN_STORE);
  return e.buildBody();
}
function buildFnRmlSendPacket() {
  const e = new WasmEmitter();
  e.localGet(1).i32Eqz().if_();
  e.i32Const(0).ret();
  e.end();
  e.i32Const(VA_G_APP_PTR).i32Load(0).localTee(2).i32Eqz().if_();
  e.i32Const(0).ret();
  e.end();
  e.localGet(2).i32Load(1904).localTee(2).i32Eqz().if_();
  e.i32Const(0).ret();
  e.end();
  e.localGet(2).i32Load(12).localTee(2).i32Eqz().if_();
  e.i32Const(0).ret();
  e.end();
  e.globalGet(0).i32Const(16).i32Sub().localTee(3).globalSet(0);
  e.localGet(3).localGet(1).call(FN_STD_STRING_FROM_CSTR2).drop();
  e.localGet(0).localGet(3).localGet(2).call(FN_SEND_PACKET);
  e.freeStdString(3);
  e.localGet(3).i32Const(16).i32Add().globalSet(0);
  e.i32Const(1);
  return e.buildBody([[2, VAL_I322]]);
}
function buildFnRmlPlayClickSound() {
  const e = new WasmEmitter();
  e.i32Const(VA_G_AUDIO_MANAGER).i32Load(84).if_();
  e.globalGet(0).i32Const(16).i32Sub().localTee(0).globalSet(0);
  e.localGet(0).i32Const(VA_STR_AUDIO_CLICK_WAV).call(FN_STD_STRING_FROM_CSTR2).drop();
  e.i32Const(VA_G_AUDIO_MANAGER).localGet(0).i32Const(0).i32Const(0).i32Const(1).i32Const(0).call(FN_AUDIO_MANAGER_NEW_PLAY).drop();
  e.freeStdString(0);
  e.localGet(0).i32Const(16).i32Add().globalSet(0);
  e.end();
  return e.buildBody([[1, VAL_I322]]);
}
function buildFnRmlIsAudioEnabled() {
  const e = new WasmEmitter();
  e.i32Const(VA_G_AUDIO_MANAGER).i32Load(84).localTee(0).if_(VAL_I322);
  e.localGet(0).i32Load8U(48).i32Const(1).i32And();
  e.else_();
  e.i32Const(0);
  e.end();
  return e.buildBody([[1, VAL_I322]]);
}
function patchRmlUiNativeBridge(buf) {
  const sections = parseSections(buf);
  const sec1 = sections.find((s) => s.id === 1);
  const sec2 = sections.find((s) => s.id === 2);
  const sec3 = sections.find((s) => s.id === 3);
  const sec6 = sections.find((s) => s.id === 6);
  const sec7 = sections.find((s) => s.id === 7);
  const sec9 = sections.find((s) => s.id === 9);
  const sec10 = sections.find((s) => s.id === 10);
  if (!sec1 || !sec2 || !sec3 || !sec6 || !sec7 || !sec9 || !sec10) {
    throw new Error("Missing required WASM sections for RmlUi native patch");
  }
  const { funcImports, globalImports } = countImports2(sec2.data);
  const [funcCount, fp1] = readUleb3(sec3.data, 0);
  const g1 = appendMutableI32Global2(sec6.data, globalImports, 1);
  const g2 = appendMutableI32Global2(g1.data, globalImports, 0);
  sec6.data = g2.data;
  const gRmlHudEnabled = g1.globalIdx;
  const gRmlModalOpen = g2.globalIdx;
  let tData = sec1.data;
  const tVoidVoid = ensureFuncType3(tData, [], []);
  tData = tVoidVoid.data;
  const tVoidI32 = ensureFuncType3(tData, [], [VAL_I322]);
  tData = tVoidI32.data;
  const tI32Void = ensureFuncType3(tData, [VAL_I322], []);
  tData = tI32Void.data;
  const tI32I32 = ensureFuncType3(tData, [VAL_I322], [VAL_I322]);
  tData = tI32I32.data;
  const tTwoI32Void = ensureFuncType3(tData, [VAL_I322, VAL_I322], []);
  tData = tTwoI32Void.data;
  const tTwoI32RetI32 = ensureFuncType3(tData, [VAL_I322, VAL_I322], [VAL_I322]);
  sec1.data = tTwoI32RetI32.data;
  const baseFn = funcImports + funcCount;
  const fnSyncConsoleLayout = baseFn + 0;
  const fnWrapCreateConsoleLog = baseFn + 1;
  const fnWrapRenderBux = baseFn + 2;
  const fnWrapBuxTouch = baseFn + 3;
  const fnWrapPollEvent = baseFn + 4;
  const fnWrapIsTextFocused = baseFn + 5;
  const fnRmlSetHudEnabled = baseFn + 6;
  const fnRmlSetModalOpen = baseFn + 7;
  const fnRmlIsInWorld = baseFn + 8;
  const fnRmlGetPlayerGems = baseFn + 9;
  const fnRmlGetDisplayedGems = baseFn + 10;
  const fnRmlOpenStore = baseFn + 11;
  const fnRmlSendPacket = baseFn + 12;
  const fnRmlPlayClickSound = baseFn + 13;
  const fnRmlIsAudioEnabled = baseFn + 14;
  const newTypeIndices = [
    tVoidVoid.typeIdx,
    tVoidVoid.typeIdx,
    tTwoI32Void.typeIdx,
    tI32Void.typeIdx,
    tI32I32.typeIdx,
    tVoidI32.typeIdx,
    tI32Void.typeIdx,
    tI32Void.typeIdx,
    tVoidI32.typeIdx,
    tVoidI32.typeIdx,
    tVoidI32.typeIdx,
    tVoidVoid.typeIdx,
    tTwoI32RetI32.typeIdx,
    tVoidVoid.typeIdx,
    tVoidI32.typeIdx
  ];
  sec3.data = Buffer.concat([
    Buffer.from(writeUleb3(funcCount + newTypeIndices.length)),
    Buffer.from(sec3.data.subarray(fp1)),
    Buffer.from(newTypeIndices.flatMap((idx) => writeUleb3(idx)))
  ]);
  sec9.data = patchElementSlots(sec9.data, [
    {
      slot: TBL_SLOT_RENDER_BUX,
      expectedFn: FN_RENDER_BUX_ON_RENDER,
      replacementFn: fnWrapRenderBux
    },
    {
      slot: TBL_SLOT_BUX_TOUCH,
      expectedFn: FN_BUX_OPEN_STORE,
      replacementFn: fnWrapBuxTouch
    }
  ]);
  let cp = 0;
  const [codeCount, cp1] = readUleb3(sec10.data, cp);
  cp = cp1;
  if (codeCount !== funcCount) throw new Error("WASM function/code count mismatch in RmlUi patch");
  const bodies = [];
  for (let i = 0; i < codeCount; i++) {
    const [sz, cp2] = readUleb3(sec10.data, cp);
    bodies.push(Buffer.from(sec10.data.subarray(cp2, cp2 + sz)));
    cp = cp2 + sz;
  }
  for (const callerFid of CALLERS_CREATE_CONSOLE_LOG) {
    const idx = callerFid - funcImports;
    bodies[idx] = replaceDirectCallsInBody(
      bodies[idx],
      FN_CREATE_CONSOLE_LOG,
      fnWrapCreateConsoleLog,
      1,
      callerFid
    );
  }
  for (const callerFid of CALLERS_SDL_POLL_EVENT) {
    const idx = callerFid - funcImports;
    bodies[idx] = replaceDirectCallsInBody(
      bodies[idx],
      FN_SDL_POLL_EVENT,
      fnWrapPollEvent,
      2,
      callerFid
    );
  }
  for (const callerFid of CALLERS_IS_TEXT_FOCUSED) {
    const idx = callerFid - funcImports;
    bodies[idx] = replaceDirectCallsInBody(
      bodies[idx],
      FN_IS_TEXT_FOCUSED,
      fnWrapIsTextFocused,
      1,
      callerFid
    );
  }
  bodies.push(
    buildFnSyncConsoleLayout(gRmlHudEnabled),
    buildFnWrapCreateConsoleLog(fnSyncConsoleLayout),
    buildFnWrapRenderBux(gRmlHudEnabled),
    buildFnWrapBuxTouch(gRmlHudEnabled),
    buildFnWrapPollEvent(gRmlModalOpen),
    buildFnWrapIsTextFocused(gRmlModalOpen),
    buildFnRmlSetHudEnabled(gRmlHudEnabled, fnSyncConsoleLayout),
    buildFnRmlSetModalOpen(gRmlModalOpen),
    buildFnRmlIsInWorld(),
    buildFnRmlGetPlayerGems(),
    buildFnRmlGetDisplayedGems(fnRmlGetPlayerGems),
    buildFnRmlOpenStore(),
    buildFnRmlSendPacket(),
    buildFnRmlPlayClickSound(),
    buildFnRmlIsAudioEnabled()
  );
  const codeChunks = [Buffer.from(writeUleb3(bodies.length))];
  for (const b of bodies) {
    codeChunks.push(Buffer.from(writeUleb3(b.length)), b);
  }
  sec10.data = Buffer.concat(codeChunks);
  sec7.data = appendExports(sec7.data, [
    { name: "rmlSyncConsoleLayout", funcIdx: fnSyncConsoleLayout },
    { name: "rmlSetHudEnabled", funcIdx: fnRmlSetHudEnabled },
    { name: "rmlSetModalOpen", funcIdx: fnRmlSetModalOpen },
    { name: "rmlIsInWorld", funcIdx: fnRmlIsInWorld },
    { name: "rmlGetPlayerGems", funcIdx: fnRmlGetPlayerGems },
    { name: "rmlGetDisplayedGems", funcIdx: fnRmlGetDisplayedGems },
    { name: "rmlOpenStore", funcIdx: fnRmlOpenStore },
    { name: "rmlSendPacket", funcIdx: fnRmlSendPacket },
    { name: "rmlPlayClickSound", funcIdx: fnRmlPlayClickSound },
    { name: "rmlIsAudioEnabled", funcIdx: fnRmlIsAudioEnabled }
  ]);
  const out = encodeModule(sections);
  if (!WebAssembly.validate(new Uint8Array(out))) {
    throw new Error("patchRmlUiNativeBridge produced invalid WebAssembly");
  }
  return out;
}

// server/client/item-fx.ts
var POOL_SIZE = 1024;
var STRIDE = 68;
var F_DRAW_SPRITE = 14;
var F_RAND = 3;
var F_APP = 4;
var F_CAMERA = 7;
var F_SINF = 19;
var F_COSF = 25;
var F_MALLOC = 117;
var F_OLD_PARTICLE_DRAW = 1115;
var F_AVATAR_UPDATE = 1637;
var F_WORLD_RENDER = 4721;
var P_ACTIVE = 0;
var P_AGE = 4;
var P_X = 8;
var P_Y = 12;
var P_VX = 16;
var P_AX = 20;
var P_ROT = 24;
var P_SX = 28;
var P_SY = 32;
var P_ALPHA = 36;
var P_BLEND = 40;
var P_BACK = 44;
var P_VY = 48;
var P_AY = 52;
var P_LIFE = 56;
var P_CX = 60;
var P_CY = 64;
function readUleb4(buf, pos) {
  let val = 0;
  let shift = 0;
  while (true) {
    const b = buf[pos++];
    val |= (b & 127) << shift;
    if ((b & 128) === 0) return [val >>> 0, pos];
    shift += 7;
  }
}
function uleb(val) {
  const out = [];
  let v = val >>> 0;
  do {
    let b = v & 127;
    v >>>= 7;
    if (v !== 0) b |= 128;
    out.push(b);
  } while (v !== 0);
  return out;
}
function sleb(val) {
  const out = [];
  let v = val | 0;
  while (true) {
    const b = v & 127;
    v >>= 7;
    const done = v === 0 && (b & 64) === 0 || v === -1 && (b & 64) !== 0;
    out.push(done ? b : b | 128);
    if (done) return out;
  }
}
function f32(v) {
  const b = Buffer.alloc(4);
  b.writeFloatLE(v, 0);
  return [...b];
}
function splitSections(wasm) {
  const sections = [];
  let pos = 8;
  while (pos < wasm.length) {
    const id = wasm[pos++];
    const [len, body] = readUleb4(wasm, pos);
    sections.push({ id, payload: wasm.subarray(body, body + len) });
    pos = body + len;
  }
  return sections;
}
function joinSections(header, sections) {
  const parts = [header];
  for (const s of sections) parts.push(Buffer.from([s.id, ...uleb(s.payload.length)]), s.payload);
  return Buffer.concat(parts);
}
function countImports3(sec) {
  let [count2, p] = readUleb4(sec, 0);
  let funcs = 0, globals = 0;
  for (let i = 0; i < count2; i++) {
    let n;
    [n, p] = readUleb4(sec, p);
    p += n;
    [n, p] = readUleb4(sec, p);
    p += n;
    const kind = sec[p++];
    if (kind === 0) {
      [, p] = readUleb4(sec, p);
      funcs++;
    } else if (kind === 1) {
      p++;
      const [flags, q] = readUleb4(sec, p);
      [, p] = readUleb4(sec, q);
      if (flags & 1) [, p] = readUleb4(sec, p);
    } else if (kind === 2) {
      const [flags, q] = readUleb4(sec, p);
      [, p] = readUleb4(sec, q);
      if (flags & 1) [, p] = readUleb4(sec, p);
    } else if (kind === 3) {
      p += 2;
      globals++;
    } else throw new Error("Item FX: unknown import kind");
  }
  return { funcs, globals };
}
function readTypes(sec) {
  let [count2, p] = readUleb4(sec, 0);
  const types = [];
  for (let i = 0; i < count2; i++) {
    if (sec[p++] !== 96) throw new Error("Item FX: unexpected type form");
    let n;
    [n, p] = readUleb4(sec, p);
    const params = [...sec.subarray(p, p + n)];
    p += n;
    [n, p] = readUleb4(sec, p);
    const results = [...sec.subarray(p, p + n)];
    p += n;
    types.push({ params, results });
  }
  return types;
}
function readFuncTypeIndices(sec) {
  let [count2, p] = readUleb4(sec, 0);
  const out = [];
  for (let i = 0; i < count2; i++) {
    let t;
    [t, p] = readUleb4(sec, p);
    out.push(t);
  }
  return out;
}
function readBodies(sec) {
  let [count2, p] = readUleb4(sec, 0);
  const bodies = [];
  for (let i = 0; i < count2; i++) {
    const [len, q] = readUleb4(sec, p);
    bodies.push(sec.subarray(q, q + len));
    p = q + len;
  }
  return bodies;
}
function bodyCodeStart(body) {
  let [groups, p] = readUleb4(body, 0);
  for (let i = 0; i < groups; i++) {
    [, p] = readUleb4(body, p);
    p++;
  }
  return p;
}
function sameSig(t, params, results) {
  return t.params.length === params.length && t.results.length === results.length && t.params.every((v, i) => v === params[i]) && t.results.every((v, i) => v === results[i]);
}
var I322 = 127;
var F32 = 125;
var Asm = class {
  constructor(abs) {
    this.abs = abs;
  }
  b = [];
  op(...x) {
    this.b.push(...x);
    return this;
  }
  get(l) {
    return this.op(32, ...uleb(l));
  }
  set(l) {
    return this.op(33, ...uleb(l));
  }
  tee(l) {
    return this.op(34, ...uleb(l));
  }
  gget(g) {
    return this.op(35, ...uleb(g));
  }
  gset(g) {
    return this.op(36, ...uleb(g));
  }
  i32(v) {
    return this.op(65, ...sleb(v));
  }
  f32(v) {
    return this.op(67, ...f32(v));
  }
  /** Loads i32 from the address on the stack. */
  ldi(off) {
    return this.op(40, 2, ...uleb(off));
  }
  /** Loads f32 from the address on the stack. */
  ldf(off) {
    return this.op(42, 2, ...uleb(off));
  }
  sti(off) {
    return this.op(54, 2, ...uleb(off));
  }
  stf(off) {
    return this.op(56, 2, ...uleb(off));
  }
  call(defined) {
    return this.op(16, ...uleb(this.abs(defined)));
  }
  callAbs(abs) {
    return this.op(16, ...uleb(abs));
  }
  /** `local.get p; <value>; f32.store off` */
  putf(p, off, value) {
    this.get(p);
    value(this);
    return this.stf(off);
  }
  puti(p, off, value) {
    this.get(p);
    value(this);
    return this.sti(off);
  }
  rand(lo, hi) {
    return this.f32(lo).f32(hi).call(F_RAND);
  }
  ifThen(body) {
    this.op(4, 64);
    body(this);
    return this.op(11);
  }
  ifElse(then, els) {
    this.op(4, 64);
    then(this);
    this.op(5);
    els(this);
    return this.op(11);
  }
  bytes() {
    return Buffer.from(this.b);
  }
};
function emitMgrLookup(a, mgr) {
  a.op(2, 64);
  a.gget(1).ldi(48).tee(mgr);
  a.ifThen((x) => x.get(mgr).ldi(0).tee(mgr).op(13, 1));
  a.i32(393364).ldi(0).ldi(1800).ldi(144).set(mgr);
  a.op(11);
}
function buildSpawnBody(abs, pool, profiles) {
  const [AV, BASE, P, END, K, LEFT, EX, EY, R, TH, M] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const a = new Asm(abs);
  a.op(2, ...uleb(5), I322, ...uleb(5), F32);
  const locals = { p: P, k: K, left: LEFT, ex: EX, ey: EY, r: R, th: TH, m: M };
  for (const profile of profiles) {
    a.get(AV).op(47, 1, ...uleb(14)).i32(profile.itemId).op(70).ifThen((x) => {
      x.gget(pool).tee(BASE).op(69).ifThen((y) => {
        y.i32(POOL_SIZE * STRIDE).call(F_MALLOC).tee(BASE).op(69).ifThen((z) => z.op(15));
        y.get(BASE).set(P).get(BASE).i32(POOL_SIZE * STRIDE).op(106).set(END);
        y.op(3, 64);
        y.get(P).i32(0).sti(0).get(P).i32(4).op(106).tee(P).get(END).op(73).op(13, 0);
        y.op(11);
        y.get(BASE).gset(pool);
      });
      x.get(AV).op(45, 0, ...uleb(108)).i32(1).op(113).set(LEFT);
      x.get(AV).ldf(56).get(AV).ldf(292).i32(1).get(LEFT).i32(1).op(116).op(107).op(178).op(148).op(146).set(EX);
      x.get(AV).ldf(60).get(AV).ldf(296).op(146).set(EY);
      x.get(BASE).i32(POOL_SIZE * STRIDE).op(106).set(END);
      x.i32(0).set(K);
      x.op(2, 64);
      x.op(3, 64);
      x.get(BASE).set(P);
      x.op(2, 64).op(3, 64);
      x.get(P).ldi(P_ACTIVE).op(69).op(13, 1);
      x.get(P).i32(STRIDE).op(106).tee(P).get(END).op(73).op(13, 0);
      x.op(12, 3);
      x.op(11).op(11);
      x.puti(P, P_ACTIVE, (y) => y.i32(1));
      x.putf(P, P_AGE, (y) => y.f32(0));
      x.putf(P, P_SX, (y) => y.rand(0.45, 0.55));
      x.putf(P, P_SY, (y) => y.rand(0.45, 0.55));
      x.putf(P, P_LIFE, (y) => y.f32(profile.lifetime));
      x.puti(P, P_CX, (y) => y.i32(profile.cell[0]));
      x.puti(P, P_CY, (y) => y.i32(profile.cell[1]));
      profile.init(x, locals);
      x.get(K).i32(1).op(106).tee(K).i32(profile.perSpawn).op(72).op(13, 0);
      x.op(11).op(11);
    });
  }
  a.op(11);
  return a.bytes();
}
function buildFrameBody(abs, pool) {
  const [PASS, P, END, MGR, TEX, SP, DT, AGE, T] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const a = new Asm(abs);
  a.op(2, ...uleb(5), I322, ...uleb(3), F32);
  a.gget(pool).tee(P).op(69).ifThen((x) => x.op(15));
  a.get(P).i32(POOL_SIZE * STRIDE).op(106).set(END);
  a.get(PASS).ifThen((u) => {
    u.call(F_APP).ldi(488).op(178).f32(1e3).op(149).set(DT);
    u.op(3, 64);
    u.get(P).ldi(P_ACTIVE).ifThen((x) => {
      x.get(P).ldf(P_AGE).get(DT).op(146).tee(AGE).get(P).ldf(P_LIFE).op(96).ifElse(
        (y) => y.puti(P, P_ACTIVE, (z) => z.i32(0)),
        (y) => {
          y.putf(P, P_AGE, (z) => z.get(AGE));
          y.putf(P, P_X, (z) => z.get(P).ldf(P_X).get(P).ldf(P_VX).get(P).ldf(P_AX).get(AGE).op(148).op(146).get(DT).op(148).op(146));
          y.putf(P, P_Y, (z) => z.get(P).ldf(P_Y).get(P).ldf(P_VY).get(P).ldf(P_AY).get(AGE).op(148).op(146).get(DT).op(148).op(146));
        }
      );
    });
    u.get(P).i32(STRIDE).op(106).tee(P).get(END).op(73).op(13, 0);
    u.op(11);
  });
  emitMgrLookup(a, MGR);
  a.get(MGR).op(69).ifThen((x) => x.op(15));
  a.get(MGR).ldi(324).tee(TEX).op(69).ifThen((x) => x.op(15));
  a.gget(0).i32(32).op(107).tee(SP).gset(0);
  a.gget(pool).set(P);
  a.op(3, 64);
  a.get(P).ldi(P_ACTIVE).ifThen((x) => {
    x.get(P).ldi(P_BACK).get(PASS).op(70).ifThen((y) => {
      y.get(P).ldf(P_AGE).get(P).ldf(P_LIFE).op(149).set(T);
      y.putf(SP, 0, (z) => z.get(P).ldf(P_X));
      y.putf(SP, 4, (z) => z.get(P).ldf(P_Y));
      y.putf(SP, 8, (z) => z.get(P).ldf(P_SX).f32(1).get(T).op(147).op(148));
      y.putf(SP, 12, (z) => z.get(P).ldf(P_SY).f32(1).get(P).ldf(P_SY).op(147).get(T).op(148).op(146));
      y.putf(SP, 16, (z) => z.f32(0));
      y.putf(SP, 20, (z) => z.f32(0));
      y.puti(TEX, 48, (z) => z.get(P).ldi(P_BLEND));
      y.call(F_CAMERA).get(TEX).get(P).ldi(P_CX).get(P).ldi(P_CY).get(SP).get(SP).i32(8).op(106).i32(1);
      y.get(P).ldf(P_ALPHA).f32(1).get(T).op(147).op(148).f32(255).op(148).op(168).i32(-256).op(114);
      y.get(P).ldf(P_ROT).get(SP).i32(16).op(106).i32(0).i32(0).call(F_DRAW_SPRITE);
      y.puti(TEX, 48, (z) => z.i32(2));
    });
  });
  a.get(P).i32(STRIDE).op(106).tee(P).get(END).op(73).op(13, 0);
  a.op(11);
  a.get(SP).i32(32).op(106).gset(0);
  a.op(11);
  return a.bytes();
}
function patchItemFx(input2, profiles) {
  if (profiles.length === 0) throw new Error("Item FX: no profiles");
  if (new Set(profiles.map((p) => p.itemId)).size !== profiles.length) throw new Error("Item FX: duplicate item id");
  for (const p of profiles) {
    if (p.perSpawn < 1 || p.lifetime <= 0) throw new Error(`Item FX: ${p.name} has invalid timing`);
  }
  const header = input2.subarray(0, 8);
  const sections = splitSections(input2);
  const get = (id) => {
    const s = sections.find((x) => x.id === id);
    if (!s) throw new Error(`Item FX: section ${id} missing`);
    return s;
  };
  const typeSec = get(1), importSec = get(2), funcSec = get(3), globalSec = get(6), codeSec = get(10);
  const imports = countImports3(importSec.payload);
  const types = readTypes(typeSec.payload);
  const funcTypes = readFuncTypeIndices(funcSec.payload);
  const bodies = readBodies(codeSec.payload);
  if (funcTypes.length !== bodies.length) throw new Error("Item FX: function/code count mismatch");
  const abs = (defined) => imports.funcs + defined;
  const sigOf = (defined) => types[funcTypes[defined]];
  const expect = [
    [F_DRAW_SPRITE, [I322, I322, I322, I322, I322, I322, I322, I322, F32, I322, I322, I322], [], "sprite draw"],
    [F_RAND, [F32, F32], [F32], "random"],
    [F_APP, [], [I322], "app"],
    [F_CAMERA, [], [I322], "camera"],
    [F_SINF, [F32], [F32], "sinf"],
    [F_COSF, [F32], [F32], "cosf"],
    [F_MALLOC, [I322], [I322], "malloc"],
    [F_OLD_PARTICLE_DRAW, [I322, I322, I322], [], "particle draw"],
    [F_AVATAR_UPDATE, [I322], [], "avatar update"],
    [F_WORLD_RENDER, [I322, I322], [], "world render"]
  ];
  for (const [fn, params, results, name] of expect) {
    if (!sameSig(sigOf(fn), params, results)) throw new Error(`Item FX: ${name} signature changed`);
  }
  const update = bodies[F_AVATAR_UPDATE];
  if (update.indexOf(Buffer.from([65, ...sleb(1518)])) < 0 || update.indexOf(Buffer.from([65, ...sleb(1780)])) < 0) {
    throw new Error("Item FX: avatar update body changed");
  }
  const render = bodies[F_WORLD_RENDER];
  const callOld = Buffer.from([16, ...uleb(abs(F_OLD_PARTICLE_DRAW))]);
  const callAt = render.indexOf(callOld);
  if (callAt < 0 || render.indexOf(callOld, callAt + 1) >= 0) throw new Error("Item FX: particle draw call not unique");
  const loopStart = render.subarray(Math.max(0, callAt - 96), callAt).lastIndexOf(Buffer.from([65, 0, 33, 1, 3, 64]));
  if (loopStart < 0) throw new Error("Item FX: particle draw loop not found");
  const renderHookAt = Math.max(0, callAt - 96) + loopStart;
  const avatarLoop = Buffer.from([
    65,
    ...sleb(393364),
    40,
    2,
    0,
    40,
    2,
    ...uleb(1800),
    34,
    1,
    40,
    2,
    ...uleb(168),
    34,
    2,
    32,
    1,
    40,
    2,
    ...uleb(172),
    34,
    15,
    71,
    4,
    64
  ]);
  const backHookAt = render.indexOf(avatarLoop);
  if (backHookAt < 0 || render.indexOf(avatarLoop, backHookAt + 1) >= 0 || backHookAt > renderHookAt) {
    throw new Error("Item FX: avatar draw loop not found");
  }
  const voidI32Type = types.findIndex((t) => sameSig(t, [I322], []));
  if (voidI32Type < 0) throw new Error("Item FX: helper types missing");
  let [globalCount, gp] = readUleb4(globalSec.payload, 0);
  const poolGlobal = imports.globals + globalCount;
  globalSec.payload = Buffer.concat([
    Buffer.from(uleb(globalCount + 1)),
    globalSec.payload.subarray(gp),
    Buffer.from([I322, 1, 65, 0, 11])
  ]);
  const spawnDefined = bodies.length;
  const frameDefined = bodies.length + 1;
  const cs = bodyCodeStart(update);
  const newUpdate = Buffer.concat([update.subarray(0, cs), Buffer.from([32, 0, 16, ...uleb(abs(spawnDefined))]), update.subarray(cs)]);
  const callFrame = (pass) => Buffer.from([65, pass, 16, ...uleb(abs(frameDefined))]);
  const newRender = Buffer.concat([
    render.subarray(0, backHookAt),
    callFrame(1),
    render.subarray(backHookAt, renderHookAt),
    callFrame(0),
    render.subarray(renderHookAt)
  ]);
  const newBodies = bodies.map((b, i) => i === F_AVATAR_UPDATE ? newUpdate : i === F_WORLD_RENDER ? newRender : b);
  newBodies.push(buildSpawnBody(abs, poolGlobal, profiles), buildFrameBody(abs, poolGlobal));
  codeSec.payload = Buffer.concat([
    Buffer.from(uleb(newBodies.length)),
    ...newBodies.flatMap((b) => [Buffer.from(uleb(b.length)), b])
  ]);
  funcSec.payload = Buffer.from([
    ...uleb(funcTypes.length + 2),
    ...funcTypes.flatMap((t) => uleb(t)),
    ...uleb(voidI32Type),
    ...uleb(voidI32Type)
  ]);
  return joinSections(header, sections);
}

// server/client/item-fx-profiles/warrior-hair.ts
var warriorHair = {
  name: "Intergalactic Warrior Hair",
  itemId: 6008,
  cell: [13, 2],
  lifetime: 0.75,
  perSpawn: 2,
  init(a, l) {
    const { p: P, k: K, left: LEFT, ex: EX, ey: EY, r: R, th: TH, m: M } = l;
    a.rand(0, 3).f32(1).op(93).ifElse(
      (x) => {
        x.puti(P, P_BLEND, (y) => y.i32(1));
        x.putf(P, P_ALPHA, (y) => y.f32(0.5));
      },
      (x) => {
        x.puti(P, P_BLEND, (y) => y.i32(2));
        x.putf(P, P_ALPHA, (y) => y.f32(0.25));
      }
    );
    a.putf(P, P_ROT, (x) => x.rand(-75, -35));
    a.rand(-50, -25).set(R);
    a.get(LEFT).ifElse(
      (x) => {
        x.putf(P, P_ROT, (y) => y.get(P).ldf(P_ROT).op(140));
        x.putf(P, P_VX, (y) => y.get(R).op(140));
        x.putf(P, P_AX, (y) => y.get(R).f32(37.5).op(146));
      },
      (x) => {
        x.putf(P, P_VX, (y) => y.get(R));
        x.putf(P, P_AX, (y) => y.get(R).f32(37.5).op(146).op(140));
      }
    );
    a.putf(P, P_VY, (x) => x.f32(-50));
    a.putf(P, P_AY, (x) => x.f32(-10));
    a.get(K).ifElse(
      (x) => {
        x.rand(-90, 30).set(TH);
        x.get(LEFT).ifThen((y) => y.get(TH).op(140).set(TH));
        x.get(TH).f32(Math.PI / 180).op(148).set(TH);
        x.rand(10, 14).set(M);
        x.putf(P, P_X, (y) => y.get(EX).get(TH).call(F_SINF).get(M).op(148).op(146));
        x.putf(P, P_Y, (y) => y.get(EY).get(TH).call(F_COSF).get(M).op(148).op(147).f32(-24).op(146));
        x.puti(P, P_BACK, (y) => y.i32(0));
      },
      (x) => {
        x.putf(P, P_X, (y) => y.get(EX).rand(-12, 12).op(146));
        x.putf(P, P_Y, (y) => y.get(EY).rand(-36, -28).op(146));
        x.puti(P, P_BACK, (y) => y.i32(1));
      }
    );
  }
};

// server/client/item-fx-registry.ts
var ITEM_FX_PROFILES = [warriorHair];

// server/client/patch-client.ts
var import_node_crypto2 = __toESM(require("node:crypto"));
var import_node_fs = __toESM(require("node:fs"));
var import_node_path = __toESM(require("node:path"));
var CLIENT_SHA256 = "9e5a82fa90926a8f33f651c672d7eed276538db51b083bfad034d1e7a2cf556d";
function collectLegacyXmlRendererIds(publicCacheDir) {
  const xmlDir = import_node_path.default.join(publicCacheDir, "GameData", "ItemRenderers");
  if (!import_node_fs.default.existsSync(xmlDir)) return [];
  const ids = [];
  for (const name of import_node_fs.default.readdirSync(xmlDir)) {
    const m = /^r(\d+)\.xml$/.exec(name);
    if (!m) continue;
    if (name.length > 10) continue;
    ids.push(Number(m[1]));
  }
  ids.sort((a, b) => a - b);
  return ids;
}
function patchClient(input2, hideWarning, autofillLabel = "Autofill", serverName = "MagnoliaPS", publicCacheDir = import_node_path.default.resolve(process.cwd(), "public", "cache")) {
  if (import_node_crypto2.default.createHash("sha256").update(input2).digest("hex") !== CLIENT_SHA256) throw new Error("Unsupported upstream client revision; native patches require a new audit");
  const output = Buffer.from(input2);
  if (hideWarning) {
    const signature = Buffer.from("418e9202410010950e", "hex"), at2 = output.indexOf(signature);
    if (at2 < 0 || output.indexOf(signature, at2 + 1) !== -1) throw new Error("Native diagnostic signature changed");
    output.set([26, 26, 1], at2 + 6);
  }
  const weather = Buffer.from("412010d402220141054a", "hex"), w = output.indexOf(weather);
  if (w < 0 || output.indexOf(weather, w + 1) !== -1) throw new Error("Native menu weather signature changed");
  output[w + 1] = 0;
  const original = Buffer.from("Enable `5AutoFill`` (automatically completes commands) (`2Experimental``)", "ascii");
  const at = output.indexOf(original);
  const label = Buffer.from(autofillLabel, "ascii");
  if (at < 0 || output.indexOf(original, at + 1) !== -1 || label.length > original.length || !/^[\x20-\x7e]+$/.test(autofillLabel)) throw new Error("Unsupported Autofill label or client signature");
  output.fill(32, at, at + original.length);
  label.copy(output, at);
  const tickerRead = Buffer.from("41b085182d0000", "hex");
  let tickerOffset = 0, tickerCount = 0;
  while ((tickerOffset = output.indexOf(tickerRead, tickerOffset)) !== -1) {
    output.set([26, 65, 1], tickerOffset + 4);
    tickerOffset += tickerRead.length;
    tickerCount++;
  }
  if (tickerCount !== 3) throw new Error("Native ticker signature changed");
  const identity = [
    ["creativeps.eu", "magnolia.test"],
    ["Creative Growtopia", serverName.slice(0, 18).padEnd(18, " ")],
    ["CreativePS", "MagnoliaPS"],
    ["ReGrowtopia", "MagnoliaApp"],
    ["regrowtopia", "magnoliaapp"],
    ["CREATIVE", "MAGNOLIA"],
    ["/creativedance", "/disabledemote"],
    ["Creative", "Magnolia"]
  ];
  for (const [from, to] of identity) {
    const old = Buffer.from(from, "ascii"), replacement = Buffer.from(to, "ascii");
    if (old.length !== replacement.length || !/^[\x20-\x7e]+$/.test(to)) throw new Error("Native branding requires ASCII and fixed-width replacement");
    let offset = 0, count2 = 0;
    while ((offset = output.indexOf(old, offset)) !== -1) {
      replacement.copy(output, offset);
      offset += old.length;
      count2++;
    }
    if (!count2) throw new Error(`Native branding signature not found: ${from}`);
  }
  const punchAutoAimPatches = [
    [
      "200220252023430000003f9443000000429222248c202420031b92380200",
      "200220252023430000003f9492430000004222248c202420031b92380200"
    ],
    [
      "200220252023430000003f9443000080429222248c202420031b92380200",
      "200220252023430000003f9492430000804222248c202420031b92380200"
    ],
    [
      "41d78b084100109b05",
      "010101010101010101"
    ]
  ];
  for (const [fromHex, toHex] of punchAutoAimPatches) {
    const oldBytes = Buffer.from(fromHex, "hex");
    const newBytes = Buffer.from(toHex, "hex");
    const offset = output.indexOf(oldBytes);
    if (offset === -1) throw new Error(`Punch auto-aim signature not found: ${fromHex}`);
    if (output.indexOf(oldBytes, offset + oldBytes.length) !== -1) {
      throw new Error(`Multiple matches for punch auto-aim signature: ${fromHex}`);
    }
    newBytes.copy(output, offset);
  }
  const stomperPatched = patchSteamStomperNativePress(output);
  const glued = installBlockGluePass(stomperPatched);
  const prePatched = Buffer.from(
    patchDyeAppearance(patchItemAppearance(hideTickerSetting(patchDisplayForegroundPass(glued))))
  );
  const legacyXmlIds = collectLegacyXmlRendererIds(publicCacheDir);
  const afterTextPatches = Buffer.from(
    patchRmlUiNativeBridge(
      patchColorSliderDialog(patchClothingAnimations(patchMannequinExpression(prePatched), legacyXmlIds))
    )
  );
  const patched = patchItemFx(afterTextPatches, ITEM_FX_PROFILES);
  if (!WebAssembly.validate(new Uint8Array(patched))) throw new Error("Patched client failed WebAssembly validation");
  return extendChatPortraitExports(patched);
}
function readUleb5(buf, offset) {
  let result2 = 0;
  let shift = 0;
  let pos = offset;
  while (true) {
    const b = buf[pos++];
    result2 |= (b & 127) << shift;
    if ((b & 128) === 0) return [result2, pos];
    shift += 7;
  }
}
function writeUleb4(n) {
  const out = [];
  let v = n >>> 0;
  do {
    let b = v & 127;
    v >>>= 7;
    if (v !== 0) b |= 128;
    out.push(b);
  } while (v !== 0);
  return Buffer.from(out);
}
function patchSteamStomperNativePress(wasm) {
  let pos = 8;
  let importBody = -1;
  let codeSecLenStart = -1;
  let codeSecBodyStart = -1;
  let codeSecEnd = -1;
  while (pos < wasm.length) {
    const sid = wasm[pos++];
    const lenStart = pos;
    const [secLen, bodyStart2] = readUleb5(wasm, pos);
    const secEnd = bodyStart2 + secLen;
    if (sid === 2) importBody = bodyStart2;
    else if (sid === 10) {
      codeSecLenStart = lenStart;
      codeSecBodyStart = bodyStart2;
      codeSecEnd = secEnd;
      break;
    }
    pos = secEnd;
  }
  if (codeSecLenStart < 0 || codeSecBodyStart < 0 || importBody < 0) {
    throw new Error("Steam Stomper patch: WASM import/code section missing");
  }
  const functionImports = countFuncImports2(wasm, importBody);
  const targetFunc = 5010;
  const targetBody = targetFunc - functionImports;
  const [functionCount, bodyStart] = readUleb5(wasm, codeSecBodyStart);
  if (targetBody < 0 || targetBody >= functionCount) {
    throw new Error(`Steam Stomper patch: func ${targetFunc} missing`);
  }
  const oldGate = Buffer.from("20052a02b401430000c8425e450d00", "hex");
  const newGate = Buffer.from("20052a02b40143000000005e450d00", "hex");
  const bodies = [writeUleb4(functionCount)];
  let cp = bodyStart;
  let patched = false;
  for (let i = 0; i < functionCount; i++) {
    const [size, start] = readUleb5(wasm, cp);
    const end = start + size;
    let body = wasm.subarray(start, end);
    cp = end;
    if (i === targetBody) {
      const at = body.indexOf(oldGate);
      if (at < 0 || body.indexOf(oldGate, at + 1) !== -1) {
        throw new Error("Steam Stomper patch: func 5010 collision-gate signature mismatch");
      }
      body = Buffer.from(body);
      newGate.copy(body, at);
      patched = true;
    }
    bodies.push(writeUleb4(body.length), body);
  }
  if (!patched) throw new Error("Steam Stomper patch: func 5010 was not patched");
  const codeBody = Buffer.concat(bodies);
  return Buffer.concat([
    wasm.subarray(0, codeSecLenStart),
    writeUleb4(codeBody.length),
    codeBody,
    wasm.subarray(codeSecEnd)
  ]);
}
function patchDisplayForegroundPass(wasm) {
  let pos = 8;
  let funcImports = 0;
  let codeSecStart = -1;
  let codeSecLenStart = -1;
  let codeSecBodyStart = -1;
  let codeSecEnd = -1;
  while (pos < wasm.length) {
    const sid = wasm[pos++];
    const lenStart = pos;
    const [secLen, bodyStart] = readUleb5(wasm, pos);
    const secEnd = bodyStart + secLen;
    if (sid === 2) {
      let ip = bodyStart;
      const [impCount, p2] = readUleb5(wasm, ip);
      ip = p2;
      for (let i = 0; i < impCount; i++) {
        const [ml, p3] = readUleb5(wasm, ip);
        ip = p3 + ml;
        const [nl, p4] = readUleb5(wasm, ip);
        ip = p4 + nl;
        const kind = wasm[ip++];
        if (kind === 0) {
          [, ip] = readUleb5(wasm, ip);
          funcImports++;
        } else if (kind === 1) {
          ip++;
          const [fl, p5] = readUleb5(wasm, ip);
          [, ip] = readUleb5(wasm, p5);
          if (fl & 1) [, ip] = readUleb5(wasm, ip);
        } else if (kind === 2) {
          const [fl, p5] = readUleb5(wasm, ip);
          [, ip] = readUleb5(wasm, p5);
          if (fl & 1) [, ip] = readUleb5(wasm, ip);
        } else if (kind === 3) {
          ip += 2;
        }
      }
    } else if (sid === 10) {
      codeSecStart = lenStart - 1;
      codeSecLenStart = lenStart;
      codeSecBodyStart = bodyStart;
      codeSecEnd = secEnd;
      break;
    }
    pos = secEnd;
  }
  if (codeSecStart < 0) throw new Error("WASM Code section not found");
  const needle4240 = Buffer.from(
    "20092009290238370214200120032005200941146a4100200020022d000822004100200d20001b10f606",
    "hex"
  );
  const replacement4240 = Buffer.from(
    "20092009290238370214024020022d00084504402003419481182802002802940e490440419481182802002802900e200341b4026c6a2f01364180c000710d020b0b200120032005200941146a4100200020022d000822004100200d20001b10f6060b",
    "hex"
  );
  const body1518 = Buffer.from(
    "01087f230041206b2203240041f48019280200220441f8801928020022054704400340200428020022062f0100220704402007419481182802002802940e490440419481182802002802900e200741b4026c6a2f01364180c0007104400240230128023022080440200828020022080d010b419481182802002802880e2802900121080b10bb022109200320062d0007b3430000004294380204200320062d0006b3430000004294380200200341086a220a2009200310e8022008200720062f010a200a410020064100410010f6060b0b0b200441046a22042005470d000b0b200341206a24000b",
    "hex"
  );
  const needle5029 = Buffer.from("200128020028020c110e00200d28029c034100109a03", "hex");
  const insert5029 = Buffer.from(
    "41808119280200220c418481192802002204470440230041c0006b2206240041940a109903430000803f92430000003f94430000404094430000004192211c20064180808088043602242006201c38022803400240200c280200210b200b10f806221b43000000005b047d430000803f05201b0b211b419481182802002203418c0e6a2202280204200b2f010c220141b4026c6a410020012002280208481b2202450d002301280230221245044020032802880e28029001410c6a21120b2006200b2a02043802142006201c200b2a020892380218200641306a2012200641146a10e8022006200629033037030c200b41046a21032006201b20122a0218943802082006201b20122a021494380204200d200b2f010c2003200641246a2201201b20064100200b4101410010f706200d200b2f010c20032001201b10c20d200b2d000e4102490d0020022d00044104460d00200d200b2f010c20032001200b41001080130b200c41046a220c2004470d000b200d28029c0341ecf9172a020041f0f9172a02004300000000410010e509200d28029c034100109a03200641c0006a24000b",
    "hex"
  );
  let cp = codeSecBodyStart;
  const [funcCount, afterCount] = readUleb5(wasm, cp);
  cp = afterCount;
  const chunks = [writeUleb4(funcCount)];
  let patched4240 = false;
  let patched1518 = false;
  let patched5029 = false;
  for (let i = 0; i < funcCount; i++) {
    const fid = funcImports + i;
    const [sz, fStart] = readUleb5(wasm, cp);
    const fEnd = fStart + sz;
    let body = wasm.subarray(fStart, fEnd);
    cp = fEnd;
    if (fid === 1518) {
      body = body1518;
      patched1518 = true;
    } else if (fid === 4240) {
      const idx = body.indexOf(needle4240);
      if (idx === -1 || body.indexOf(needle4240, idx + 1) !== -1) {
        throw new Error("func 4240 call 886 signature mismatch");
      }
      body = Buffer.concat([body.subarray(0, idx), replacement4240, body.subarray(idx + needle4240.length)]);
      patched4240 = true;
    } else if (fid === 5029) {
      const idx = body.indexOf(needle5029);
      if (idx === -1 || body.indexOf(needle5029, idx + 1) !== -1) {
        throw new Error("func 5029 needle5029 signature mismatch");
      }
      body = Buffer.concat([
        body.subarray(0, idx + needle5029.length),
        insert5029,
        body.subarray(idx + needle5029.length)
      ]);
      patched5029 = true;
    }
    chunks.push(writeUleb4(body.length), body);
  }
  if (!patched4240 || !patched1518 || !patched5029) {
    throw new Error(`Failed to patch Display foreground pass (4240=${patched4240}, 1518=${patched1518}, 5029=${patched5029})`);
  }
  const newCodeBody = Buffer.concat(chunks);
  const rebuilt = Buffer.concat([
    wasm.subarray(0, codeSecLenStart),
    writeUleb4(newCodeBody.length),
    newCodeBody,
    wasm.subarray(codeSecEnd)
  ]);
  return rebuilt;
}
function patchMannequinExpression(wasm) {
  const patches = [
    // Per-tone shading table in func 1513; it keys on the exact palette colors, so it must
    // follow the 7/7 swatch palette patched below or every tone falls back to the default branch.
    {
      fid: 1513,
      old: Buffer.from("200241ff83a9d402460d", "hex"),
      replacement: Buffer.from("200241ffe3f69e7a460d", "hex")
    },
    {
      fid: 1513,
      old: Buffer.from("200241ffafa99603470d", "hex"),
      replacement: Buffer.from("200241ff8389ae7c470d", "hex")
    },
    {
      fid: 1513,
      old: Buffer.from("200241ffe3f69e7a470d", "hex"),
      replacement: Buffer.from("200241ffafafda02470d", "hex")
    },
    {
      fid: 1513,
      old: Buffer.from("200241ffafafda02460d", "hex"),
      replacement: Buffer.from("200241ff83a9d402460d", "hex")
    },
    {
      fid: 1513,
      old: Buffer.from("200241ffffcb8105460d", "hex"),
      replacement: Buffer.from("200241ffd3c6aa7d460d", "hex")
    },
    {
      fid: 1513,
      old: Buffer.from("200241ff8389ae7c460d", "hex"),
      replacement: Buffer.from("200241ffe1c3877f460d", "hex")
    },
    {
      fid: 2458,
      old: Buffer.from(
        "2001200841056a200741012002200310cb022001200841086a200741042002200310cb02200828025441ffe9d2a57b360200",
        "hex"
      ),
      replacement: Buffer.from(
        // Keep original f331 reads/cursor advance, then copy skin/expression into mannequin struct.
        "2001200841056a200741012002200310cb022001200841086a200741042002200310cb02200828025422052008280208360200200520082d00053a0016",
        "hex"
      )
    },
    {
      fid: 339,
      old: Buffer.from("21022000419ab3e6f40336022020002002380214", "hex"),
      replacement: Buffer.from(
        // Initialize both scale/alpha (this+28 = 1.0f) and lifetime (this+32 = 0.3f) for particleType 60 starburst sparkles.
        "2102200042808080fc93b3e6f43e37021c20002002380214",
        "hex"
      )
    },
    {
      fid: 1948,
      old: Buffer.from(
        "20002f0104220241016a220341b4026c6a410020032001280208481b2201450d002002450d00200141c4006a0c010b200041286a0b2802002101200041193a00b8012000200136022c",
        "hex"
      ),
      replacement: Buffer.from(
        // Read hair item from statePtr+0, preserve expression byte, and force both statePtr+44 and statePtr+48 (hairColor) to -1 (0xFFFFFFFF) so HairRenderer (func 1262) never hits the green 0x00FF00FF alpha-mismatch fallback.
        "20002f0100220241016a220341b4026c6a410020032001280208481b2201450d002002450d00200141c4006a0c010b200041286a0b2802002101200020002d00123a00b8012000417f36022c2000417f360230",
        "hex"
      )
    },
    {
      fid: 886,
      old: Buffer.from(
        "200041003a008106200041193a0084052000410036028004200041ffcd9bb77e3602f403230a220f410036020041e415100a200f280200200f41003602004101460d09200c42808080fc838080c03f370290032009430000000043000000004100200c4190036a10cc04",
        "hex"
      ),
      replacement: Buffer.from(
        // Persistent 64-slot per-mannequin AvatarRenderData pool (poolGlobalIdx, lazily allocated via memory.grow(1)) keyed by tileExtra ptr + pose + clothesHash (XOR of tileExtra+4..20), rate-limited to >= 3ms so multi-pass renders deduplicate without slowing high-Hz monitors, copying only +124..439 (316 bytes) so clothing updates immediately while emoting; if func 1945 clears pose back to 0 (one-shot emote finished, e.g. /popcorn), invalidate slot[0] = 0 so it loops continuously.
        "200041003a00810620004100360280042000201228020041ff01723602f403201228020041ff01710440230c45044041014000411074240c0b230041c0026b240023002009417c6a41bc02fc0a0000230c2012410476413f714109746a210f200f280200201246200f280204201228020041ff01714671200f28020c2012280204201228020873201228020c73201228021073201228021473467104402009417c6a200f41106a41bc02fc0a00001050b0a7200f2802086b41034f0440200f1050b0a73602082000201228020041ff01713a00c804200910990f200f41106a2009417c6a41bc02fc0a000020002d00c804450440200f41003602000b0b05200f2012360200200f201228020041ff0171360204200f1050b0a7360208200f2012280204201228020873201228020c7320122802107320122802147336020c2000430000803f3802ec042000430000803f3802f4042000201228020041ff01713a00c804200910990f200f41106a2009417c6a41bc02fc0a00000b0b200020122d00163a008405230a220f410036020041e415100a200f280200200f41003602004101460d09200c42808080fc838080c03f370290032009430000000043000000004100200c4190036a10cc04201228020041ff017104402009417c6a230041bc02fc0a0000230041c0026a24000b",
        "hex"
      )
    },
    {
      fid: 2569,
      // Native Options "Tap to set skin color:" palette. The stock client builds 14 swatches;
      // this span retunes slots 9..14 and expands the final swatch into five so the dialog
      // shows the 7/7/4 grid with the exact setplannergt.com hexes:
      // #785c50 #967264 #b48a78 #c39582 #e1ac96 #ffc3aa #ffceb4 #ffe5c8
      // #b1dda3 #41c2c5 #d74b2b #418a2a #a951d5 #f0f0f0 #3c7ad2 #b1cbef #ff940b #ff3250
      old: Buffer.from("41ff83a9d4022001200220032004200b10352007280200210820074100360200024020084101460d00230a2207410036020041b411200541ffafa996032001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ffe3f69e7a2001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ffafafda022001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ffffcb81052001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ff8389ae7c2001200220032004200b10352007280200200741003602004101470d180b", "hex"),
      replacement: Buffer.from(
        "41ffe3f69e7a2001200220032004200b10352007280200210820074100360200024020084101460d00230a2207410036020041b411200541ff8389ae7c2001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ffafafda022001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ff83a9d4022001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ffd3c6aa7d2001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ffe1c3877f2001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541fff9e8937d2001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ffe3aefe7e2001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541ffffd3dc002001200220032004200b10352007280200200741003602004101460d00230a2207410036020041b411200541a0ffcb81052001200220032004200b10352007280200200741003602004101470d180b",
        "hex"
      )
    },
    {
      fid: 2620,
      old: Buffer.from("047f20032d00044104460541000b", "hex"),
      replacement: Buffer.from(
        // Show floating Sign/Title bubble for both Sign (extraType 4) and Portrait (extraType 48).
        "047f20032d000441044620032d0004413046720541000b",
        "hex"
      )
    },
    {
      fid: 2869,
      old: Buffer.from("20052802642205450d022005280204450d02", "hex"),
      replacement: Buffer.from(
        // Allow Magplant 5000 Remote (actionType 112) when client suckerData+4 is unset, while preserving UPSTREAM's seed-only flying animation gate (actionType 19) so non-seed blocks place normally.
        "01",
        "hex"
      )
    },
    {
      fid: 5010,
      old: Buffer.from("047f20002d0004410e460541000b", "hex"),
      replacement: Buffer.from(
        // Render green/dark Sign/Title floating bubble for Portrait (extraType 48) alongside Sign (2) and Mannequin (14).
        "047f20002d0004410e4620002d0004413046720541000b",
        "hex"
      )
    },
    {
      fid: 5010,
      old: Buffer.from("200a2802242201220028022020002c0027", "hex"),
      replacement: Buffer.from(
        // Portrait (extraType 48) stores its label std::string at extra+16 instead of extra+28 (Sign/Mannequin).
        "200a280224220020004110411c20002d00044130461b6a2201220028020420002c000b",
        "hex"
      )
    },
    {
      fid: 5010,
      old: Buffer.from("200a2001411c6a41014100410110a213", "hex"),
      replacement: Buffer.from(
        // Pass resolved label std::string pointer (local 1) directly to bubble creator (func 2466).
        "200a200141014100410110a213",
        "hex"
      )
    },
    {
      fid: 5010,
      old: Buffer.from("2223380224202343cdcc4c3e5e0440", "hex"),
      replacement: Buffer.from(
        // Spawn suck trail particle 197 every 0.07s instead of 0.2s so the suck path is visibly animated.
        "2223380224202343295c8f3d5e0440",
        "hex"
      )
    },
    {
      fid: 5010,
      old: Buffer.from("200420042a022443cdcc4cbe922223380224202343cdcc4c3e5e0d000b", "hex"),
      replacement: Buffer.from(
        // Match 0.07s trail interval inside the particle 197 loop.
        "200420042a022443295c8fbd922223380224202343295c8f3d5e0d000b",
        "hex"
      )
    },
    {
      fid: 5010,
      old: Buffer.from("20042a0210222320042a020822255b20042a020c222620042a021422275b710d06", "hex"),
      replacement: Buffer.from(
        // Clear objType 3 sucker flying effect (entry[4] = 0) once within 1px of target (speedX, speedY), avoiding float32 1-ULP stall.
        "20042a0210222320042a02082225938b430000803f5d20042a020c222620042a02142227938b430000803f5d710440200441003602040c070b",
        "hex"
      )
    },
    {
      fid: 5029,
      old: Buffer.from("2001280204220441026b0e0d0006060106060602000306060406", "hex"),
      replacement: Buffer.from(
        // Route objType 3 (sucker effect, index 1 = objType - 2) alongside objType 5 into case 1 while branching on objType inside case 1.
        "2001280204220441026b0e0d0001060106060602000306060406",
        "hex"
      )
    },
    {
      fid: 5055,
      old: Buffer.from("200841036b0e0d0102020202000202020202020002", "hex"),
      replacement: Buffer.from(
        // Skip spawning the initial 6 bee swarm particles (197) when creating objType 3 (Magplant/item sucker flying drop).
        "200841036b0e0d0202020202000202020202020002",
        "hex"
      )
    },
    {
      fid: 5010,
      old: Buffer.from("380224202343295c8f3d5e04400340", "hex"),
      replacement: Buffer.from(
        // Skip spawning bee swarm particle 197 for objType 3 (Magplant/item sucker flying drop).
        "3802242004280204410347202343295c8f3d5e7104400340",
        "hex"
      )
    },
    {
      fid: 5029,
      old: Buffer.from(
        "10bb020240230128023022020440200228020022020d010b419481182802002802880e2802900121020b20022802c40210b8022d00e40341017310d1022102200620012a020838027820012a020c211a200642808080fc838080c03f3702702006201a38027c20064200370268410e410d200241c8017041e4004b1b410a200641f8006a200641f0006a4101417f4300000000200641e8006a4100410010c2020c03",
        "hex"
      ),
      replacement: Buffer.from(
        // For objType 3 sucker effects: seeds (actionType 19) draw via WorldToScreen (360) + RenderItemIcon (630) so Gaia's Beacon shows an actual seed; tiles/items draw via world+1872 (322) with spreadType frame offset at 0.5x scale. Leaves objType 5 snowball untouched.
        "20044103460440200128021841004a044041948118280200418c0e6a2001280218109c0b2202044020022d0004411346044010bb0222030440200620012a0208380250200620012a020c380254200641d8006a2003200641d0006a10e8022002200641d8006a20032a0214436666263f94417f417f41004100410110f6040b054194811828020041c80e6a20012802184101108603220b044010bb02200620012a0208380278200620012a020c38027c200642808080f8838080803f37027020064200370268200b20022d002c41034104410020022d002e41024620022d002e4104467220022d002e410546721b20022d002e4103461b6a20022d002d4101410020022d002e41024620022d002e410546721b6a200641f8006a200641f0006a4101417f4300000000200641e8006a4100410010c2020b0b0b0b0c040b10bb020240230128023022020440200228020022020d010b419481182802002802880e2802900121020b20022802c40210b8022d00e40341017310d1022102200620012a020838027820012a020c211a200642808080fc838080c03f3702702006201a38027c20064200370268410e410d200241c8017041e4004b1b410a200641f8006a200641f0006a4101417f4300000000200641e8006a4100410010c2020c03",
        "hex"
      )
    },
    {
      fid: 2835,
      old: Buffer.from("02402008450d0020042d00240d004117", "hex"),
      replacement: Buffer.from(
        // Route Magplant 5000 Remote (itemId 5640) past fast-path BlitAnim (call 545) into RenderItemIcon (call 630) so it draws its configured item mini-preview.
        "02402008450d0020042f010041882c460d0020042d00240d004117",
        "hex"
      )
    },
    {
      fid: 630,
      old: Buffer.from("230041d0016b22082400", "hex"),
      replacement: Buffer.from(
        // Extend fid 630 stack frame (208 -> 224) and save LocalPlayer+396 configured itemInfo*, original scale, and align for post-draw overlay on 5640 Remote.
        "230041e0016b22082400200841003602d001200028020041882c4604400240419481182802002209450d0020092802880e2209450d00200928028c03220941004c0d00200941882c460d0041948118280200418c0e6a2009109c0b220d450d002008200d3602d001200820023802d401200820073602d8010b0b",
        "hex"
      )
    },
    {
      fid: 630,
      old: Buffer.from("200841d0016a24000f", "hex"),
      replacement: Buffer.from(
        // Draw 5640 Remote configured item mini-icon via RenderItemIcon (call 630) IN FRONT of the remote (after base/shadow/overlay finish) at full -1 brightness.
        "20082802d001220d044020082a02d401210e20082802d8012107200820012a0200200e430000b041949220012a0200200e430000d04094922007451b3802d001200820012a0204200e4300002041949220012a0204200e430000d0c094922007451b3802d401200d200841d0016a200e43cdcc0c3f94417f417f41004100410110f6040b200841e0016a24000f",
        "hex"
      )
    }
  ];
  let pos = 8;
  let funcImports = 0;
  let poolGlobalIdx = -1;
  let codeSecLenStart = -1;
  let codeSecBodyStart = -1;
  let codeSecEnd = -1;
  while (pos < wasm.length) {
    const sid = wasm[pos++];
    const lenStart = pos;
    const [secLen, bodyStart] = readUleb5(wasm, pos);
    const secEnd = bodyStart + secLen;
    if (sid === 2) {
      let ip = bodyStart;
      const [impCount, p2] = readUleb5(wasm, ip);
      ip = p2;
      for (let i = 0; i < impCount; i++) {
        const [ml, p3] = readUleb5(wasm, ip);
        ip = p3 + ml;
        const [nl, p4] = readUleb5(wasm, ip);
        ip = p4 + nl;
        const kind = wasm[ip++];
        if (kind === 0) {
          [, ip] = readUleb5(wasm, ip);
          funcImports++;
        } else if (kind === 1) {
          ip++;
          const [fl, p5] = readUleb5(wasm, ip);
          [, ip] = readUleb5(wasm, p5);
          if (fl & 1) [, ip] = readUleb5(wasm, ip);
        } else if (kind === 2) {
          const [fl, p5] = readUleb5(wasm, ip);
          [, ip] = readUleb5(wasm, p5);
          if (fl & 1) [, ip] = readUleb5(wasm, ip);
        } else if (kind === 3) {
          ip += 2;
        }
      }
    } else if (sid === 6) {
      const [gCount, gEntriesStart] = readUleb5(wasm, bodyStart);
      poolGlobalIdx = gCount;
      const newGlobalBody = Buffer.concat([
        writeUleb4(gCount + 1),
        wasm.subarray(gEntriesStart, secEnd),
        Buffer.from("7f0141000b", "hex")
      ]);
      const newSec = Buffer.concat([writeUleb4(newGlobalBody.length), newGlobalBody]);
      wasm = Buffer.concat([wasm.subarray(0, lenStart), newSec, wasm.subarray(secEnd)]);
      pos = lenStart + newSec.length;
      continue;
    } else if (sid === 10) {
      codeSecLenStart = lenStart;
      codeSecBodyStart = bodyStart;
      codeSecEnd = secEnd;
      break;
    }
    pos = secEnd;
  }
  if (codeSecLenStart < 0 || poolGlobalIdx < 0) throw new Error("WASM Code/Global section not found for mannequin patch");
  const gIdxHex = writeUleb4(poolGlobalIdx).toString("hex");
  const fid886Patch = patches.find((p) => p.fid === 886);
  fid886Patch.replacement = Buffer.from(
    fid886Patch.replacement.toString("hex").replace(/230c/g, "23" + gIdxHex).replace(/240c/g, "24" + gIdxHex),
    "hex"
  );
  let cp = codeSecBodyStart;
  const [funcCount, afterCount] = readUleb5(wasm, cp);
  cp = afterCount;
  const chunks = [writeUleb4(funcCount)];
  let appliedCount = 0;
  for (let i = 0; i < funcCount; i++) {
    const fid = funcImports + i;
    const [sz, fStart] = readUleb5(wasm, cp);
    const fEnd = fStart + sz;
    let body = wasm.subarray(fStart, fEnd);
    cp = fEnd;
    for (const patch of patches.filter((p) => p.fid === fid)) {
      const idx = body.indexOf(patch.old);
      if (idx === -1 || body.indexOf(patch.old, idx + 1) !== -1) {
        throw new Error(`Mannequin patch signature mismatch in func ${fid}`);
      }
      body = Buffer.concat([
        body.subarray(0, idx),
        patch.replacement,
        body.subarray(idx + patch.old.length)
      ]);
      appliedCount++;
    }
    chunks.push(writeUleb4(body.length), body);
  }
  if (appliedCount !== patches.length) {
    throw new Error(`Mannequin patch count mismatch: applied ${appliedCount} of ${patches.length}`);
  }
  const newCodeBody = Buffer.concat(chunks);
  const rebuilt = Buffer.concat([
    wasm.subarray(0, codeSecLenStart),
    writeUleb4(newCodeBody.length),
    newCodeBody,
    wasm.subarray(codeSecEnd)
  ]);
  return rebuilt;
}
var GLUE_LOCALS_SIG = "04187f0d7d067e047c";
var GLUE_ANCHOR_HEX = "200d28029c034100109a0341f8801941f480192802003602004184811941808119280200360200";
var GLUE_FUNC_BODY_HEX = "01067f41d9c7004120412010960e210320034504400f0b23012802302204450440419481182802002802880e28029001410c6a21040b41f48019280200210041f8801928020021010240034020002001460d012000280200210220022f010441801071044020022f010045044020022f0102450440230041306b210520052400200520022d0006b3430000004294380200200520022d0007b3430000004294380204200541086a2004200510e802200520042a0214380210200520042a02183802142005420037021841a20f200320052a020820052a020c41054105200541106a4100417f4300000000200541186a41004100410041001029200541306a24000b0b0b200041046a21000c000b0b0b";
function countFuncImports2(wasm, body) {
  if (body < 0) return 0;
  const [importCount] = readUleb5(wasm, body);
  let p = readUleb5(wasm, body)[1];
  let funcs = 0;
  for (let i = 0; i < importCount; i++) {
    const [ml, p1] = readUleb5(wasm, p);
    p = p1 + ml;
    const [nl, p2] = readUleb5(wasm, p);
    p = p2 + nl;
    const kind = wasm[p++];
    if (kind === 0) {
      funcs++;
      [, p] = readUleb5(wasm, p);
    } else if (kind === 1) {
      p++;
      const [fl, p3] = readUleb5(wasm, p);
      [, p] = readUleb5(wasm, p3);
      if (fl & 1) [, p] = readUleb5(wasm, p);
    } else if (kind === 2) {
      const [fl, p3] = readUleb5(wasm, p);
      [, p] = readUleb5(wasm, p3);
      if (fl & 1) [, p] = readUleb5(wasm, p);
    } else if (kind === 3) {
      p += 2;
    }
  }
  return funcs;
}
function installBlockGluePass(wasm) {
  const sections = [];
  let pos = 8;
  while (pos < wasm.length) {
    const start = pos;
    const id = wasm[pos++];
    const [size, body] = readUleb5(wasm, pos);
    const end = body + size;
    sections.push({ id, start, end, body });
    pos = end;
  }
  const codeSec = sections.find((s) => s.id === 10);
  const importSec = sections.find((s) => s.id === 2);
  const funcSec = sections.find((s) => s.id === 3);
  if (!codeSec || !funcSec) throw new Error("WASM code/function section missing");
  const funcImports = countFuncImports2(wasm, importSec ? importSec.body : -1);
  const [codeCount, codeStart] = readUleb5(wasm, codeSec.body);
  const bodies = [];
  let cp = codeStart;
  for (let i = 0; i < codeCount; i++) {
    const [size, begin] = readUleb5(wasm, cp);
    bodies.push(wasm.subarray(begin, begin + size));
    cp = begin + size;
  }
  const terrainIndex = 4240 - funcImports;
  const terrain = bodies[terrainIndex];
  const overlay = bodies[5029 - funcImports];
  if (!overlay || !overlay.subarray(0, GLUE_LOCALS_SIG.length / 2).equals(Buffer.from(GLUE_LOCALS_SIG, "hex"))) {
    throw new Error("Block glue pass: func 5029 signature mismatch");
  }
  const anchor = Buffer.from(GLUE_ANCHOR_HEX, "hex");
  if (overlay.indexOf(anchor) < 0 || overlay.indexOf(anchor) !== overlay.lastIndexOf(anchor)) {
    throw new Error("Block glue pass: overlay list reset mismatch");
  }
  const terrainReturn = Buffer.from("200941406b24000f", "hex");
  const insertAt = terrain?.indexOf(terrainReturn) ?? -1;
  if (insertAt < 0 || terrain.indexOf(terrainReturn, insertAt + 1) !== -1) {
    throw new Error("Block glue pass: terrain renderer return mismatch");
  }
  const GLUE_TYPE_INDEX = 8;
  const [declaredFuncs, funcSecTypesAt] = readUleb5(wasm, funcSec.body);
  if (funcImports !== 308) {
    throw new Error(`Block glue pass: unexpected import count ${funcImports} (need 308)`);
  }
  const glueFuncIndex = funcImports + bodies.length;
  bodies.push(Buffer.from(GLUE_FUNC_BODY_HEX, "hex"));
  const callOp = Buffer.concat([Buffer.from([16]), writeUleb4(glueFuncIndex)]);
  bodies[terrainIndex] = Buffer.concat([
    terrain.subarray(0, insertAt),
    callOp,
    terrain.subarray(insertAt)
  ]);
  const codeBody = Buffer.concat([
    writeUleb4(bodies.length),
    ...bodies.map((b) => Buffer.concat([writeUleb4(b.length), b]))
  ]);
  const newFuncSecBody = Buffer.concat([
    writeUleb4(declaredFuncs + 1),
    wasm.subarray(funcSecTypesAt, funcSec.end),
    writeUleb4(GLUE_TYPE_INDEX)
  ]);
  const out = [wasm.subarray(0, 8)];
  for (const sec of sections) {
    if (sec.id === 10) out.push(Buffer.from([10]), writeUleb4(codeBody.length), codeBody);
    else if (sec.id === 3) out.push(Buffer.from([3]), writeUleb4(newFuncSecBody.length), newFuncSecBody);
    else out.push(wasm.subarray(sec.start, sec.end));
  }
  return Buffer.concat(out);
}

// tests/item-fx.ts
var count = (hay, needle) => {
  let n = 0;
  for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + 1)) n++;
  return n;
};
var f322 = (v) => {
  const b = Buffer.alloc(4);
  b.writeFloatLE(v, 0);
  return [...b];
};
var input = import_node_fs2.default.readFileSync("data/client/upstream.wasm");
var result = patchClient(input, false);
(0, import_strict.default)(WebAssembly.validate(new Uint8Array(result)), "patched WASM must validate");
(0, import_strict.default)(input.indexOf(Buffer.from("41f82e", "hex")) < 0, "upstream must not already reference 6008");
(0, import_strict.default)(result.indexOf(Buffer.from("20002f010e41f82e46", "hex")) >= 0, "6008 dispatch must be present");
for (const [name, bytes] of [
  ["lifetime 0.75", [67, ...f322(0.75)]],
  ["accel bias 37.5", [67, ...f322(37.5)]],
  ["velocity y -50", [67, ...f322(-50)]],
  ["accel y -10", [67, ...f322(-10)]],
  ["cell x 13", [65, 13]],
  ["cell y 2", [65, 2]],
  ["rotation rand(-75,-35)", [67, ...f322(-75), 67, ...f322(-35)]],
  ["front offset rand(-90,30)", [67, ...f322(-90), 67, ...f322(30)]]
]) {
  (0, import_strict.default)(result.indexOf(Buffer.from(bytes)) >= 0, `missing ${name}`);
}
(0, import_strict.default)(count(result, Buffer.from([65, 2, 54, 2, 48])) >= 1, "blend restore missing");
(0, import_strict.default)(result.indexOf(Buffer.from([65, 1, 54, 2, 40])) >= 0, "additive blend 1 particle missing");
(0, import_strict.default)(ITEM_FX_PROFILES.some((p) => p.itemId === 6008), "registry must include warrior hair");
var decoy = {
  name: "test decoy",
  itemId: 1234,
  cell: [1, 1],
  lifetime: 0.5,
  perSpawn: 1,
  init(a, l) {
    a.putf(l.p, 16, (x) => x.f32(0));
    a.putf(l.p, 20, (x) => x.f32(0));
    a.puti(l.p, 40, (x) => x.i32(2));
    a.putf(l.p, 36, (x) => x.f32(0.25));
    a.putf(l.p, 24, (x) => x.f32(0));
    a.putf(l.p, 8, (x) => x.f32(0));
    a.putf(l.p, 12, (x) => x.f32(0));
    a.puti(l.p, 44, (x) => x.i32(1));
    a.putf(l.p, 48, (x) => x.f32(0));
    a.putf(l.p, 52, (x) => x.f32(0));
  }
};
var withDecoy = patchItemFx(input, [warriorHair, decoy]);
(0, import_strict.default)(WebAssembly.validate(new Uint8Array(withDecoy)), "two-profile patch must validate");
(0, import_strict.default)(withDecoy.length > patchItemFx(input, [warriorHair]).length, "second profile must add code");
(0, import_strict.default)(withDecoy.indexOf(Buffer.from([65, ...[210, 9]])) >= 0, "decoy item id 1234 must be dispatched");
import_strict.default.throws(() => patchItemFx(input, [warriorHair, { ...decoy, itemId: 6008 }]), /duplicate item id/);
var standalone = patchItemFx(input, ITEM_FX_PROFILES);
(0, import_strict.default)(WebAssembly.validate(new Uint8Array(standalone)), "standalone patch must validate");
(0, import_strict.default)(patchItemFx(input, ITEM_FX_PROFILES).equals(standalone), "patch must be deterministic");
console.log("item-fx: ok", { inputBytes: input.length, patchedBytes: result.length });
