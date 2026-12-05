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

// tests/steam-stomper-native-animation.ts
var import_strict = __toESM(require("node:assert/strict"));
var import_node_fs = __toESM(require("node:fs"));

// server/client/dye-appearance.ts
var A_RENDER_DATA = 516;
var D_HAIR_DYE = 48;
var A_HAIR_DYE = A_RENDER_DATA + D_HAIR_DYE;

// server/client/color-slider-dialog.ts
var NUM_GRADIENT_STRIPS = 72;
var MAX_GRADIENT_STRIP_IDX = NUM_GRADIENT_STRIPS - 1;

// server/client/patch-client.ts
function readUleb(buf, offset) {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (true) {
    const b = buf[pos++];
    result |= (b & 127) << shift;
    if ((b & 128) === 0) return [result, pos];
    shift += 7;
  }
}
function writeUleb(n) {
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
    const [secLen, bodyStart2] = readUleb(wasm, pos);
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
  const functionImports = countFuncImports(wasm, importBody);
  const targetFunc = 5010;
  const targetBody = targetFunc - functionImports;
  const [functionCount, bodyStart] = readUleb(wasm, codeSecBodyStart);
  if (targetBody < 0 || targetBody >= functionCount) {
    throw new Error(`Steam Stomper patch: func ${targetFunc} missing`);
  }
  const oldGate2 = Buffer.from("20052a02b401430000c8425e450d00", "hex");
  const newGate2 = Buffer.from("20052a02b40143000000005e450d00", "hex");
  const bodies = [writeUleb(functionCount)];
  let cp = bodyStart;
  let patched2 = false;
  for (let i = 0; i < functionCount; i++) {
    const [size, start] = readUleb(wasm, cp);
    const end = start + size;
    let body = wasm.subarray(start, end);
    cp = end;
    if (i === targetBody) {
      const at = body.indexOf(oldGate2);
      if (at < 0 || body.indexOf(oldGate2, at + 1) !== -1) {
        throw new Error("Steam Stomper patch: func 5010 collision-gate signature mismatch");
      }
      body = Buffer.from(body);
      newGate2.copy(body, at);
      patched2 = true;
    }
    bodies.push(writeUleb(body.length), body);
  }
  if (!patched2) throw new Error("Steam Stomper patch: func 5010 was not patched");
  const codeBody = Buffer.concat(bodies);
  return Buffer.concat([
    wasm.subarray(0, codeSecLenStart),
    writeUleb(codeBody.length),
    codeBody,
    wasm.subarray(codeSecEnd)
  ]);
}
function countFuncImports(wasm, body) {
  if (body < 0) return 0;
  const [importCount] = readUleb(wasm, body);
  let p = readUleb(wasm, body)[1];
  let funcs = 0;
  for (let i = 0; i < importCount; i++) {
    const [ml, p1] = readUleb(wasm, p);
    p = p1 + ml;
    const [nl, p2] = readUleb(wasm, p);
    p = p2 + nl;
    const kind = wasm[p++];
    if (kind === 0) {
      funcs++;
      [, p] = readUleb(wasm, p);
    } else if (kind === 1) {
      p++;
      const [fl, p3] = readUleb(wasm, p);
      [, p] = readUleb(wasm, p3);
      if (fl & 1) [, p] = readUleb(wasm, p);
    } else if (kind === 2) {
      const [fl, p3] = readUleb(wasm, p);
      [, p] = readUleb(wasm, p3);
      if (fl & 1) [, p] = readUleb(wasm, p);
    } else if (kind === 3) {
      p += 2;
    }
  }
  return funcs;
}

// tests/steam-stomper-native-animation.ts
var upstream = import_node_fs.default.readFileSync("data/client/upstream.wasm");
var patched = patchSteamStomperNativePress(upstream);
var oldGate = Buffer.from("20052a02b401430000c8425e450d00", "hex");
var newGate = Buffer.from("20052a02b40143000000005e450d00", "hex");
import_strict.default.equal(upstream.length, patched.length, "same-size native gate edit preserves WASM layout");
import_strict.default.equal(upstream.indexOf(oldGate), upstream.lastIndexOf(oldGate), "pinned func 5010 gate is unique");
import_strict.default.equal(patched.indexOf(oldGate), -1, "original >100 px/s gate is removed");
import_strict.default.equal(patched.indexOf(newGate), patched.lastIndexOf(newGate), "new downward-only gate is unique");
import_strict.default.equal(WebAssembly.validate(new Uint8Array(patched)), true, "patched client remains valid WASM");
var changedBytes = 0;
for (let i = 0; i < upstream.length; i++) if (upstream[i] !== patched[i]) changedBytes++;
import_strict.default.equal(changedBytes, 2, "only the two nonzero f32 threshold bytes change");
console.log("steam-stomper native client patch: PASS");
