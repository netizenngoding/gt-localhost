import assert from "node:assert/strict";
import fs from "node:fs";
import { patchSteamStomperNativePress } from "../server/client/patch-client";

const upstream = fs.readFileSync("data/client/upstream.wasm");
const patched = patchSteamStomperNativePress(upstream);
const oldGate = Buffer.from("20052a02b401430000c8425e450d00", "hex");
const newGate = Buffer.from("20052a02b40143000000005e450d00", "hex");

assert.equal(upstream.length, patched.length, "same-size native gate edit preserves WASM layout");
assert.equal(upstream.indexOf(oldGate), upstream.lastIndexOf(oldGate), "pinned func 5010 gate is unique");
assert.equal(patched.indexOf(oldGate), -1, "original >100 px/s gate is removed");
assert.equal(patched.indexOf(newGate), patched.lastIndexOf(newGate), "new downward-only gate is unique");
assert.equal(WebAssembly.validate(new Uint8Array(patched)), true, "patched client remains valid WASM");
let changedBytes = 0;
for (let i = 0; i < upstream.length; i++) if (upstream[i] !== patched[i]) changedBytes++;
assert.equal(changedBytes, 2, "only the two nonzero f32 threshold bytes change");

console.log("steam-stomper native client patch: PASS");
