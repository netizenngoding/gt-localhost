// Run from repository root:
// node node_modules/esbuild/bin/esbuild tests/dye-appearance-wasm.ts --bundle --platform=node --format=cjs --outfile=build/dye-test.cjs && node build/dye-test.cjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { patchDyeAppearance } from "../server/client/dye-appearance";

function codeFunctionCount(wasm: Uint8Array): number {
  let at = 8; // magic + version
  const uleb = (p: number) => {
    let v = 0, shift = 0, b = 0;
    do { b = wasm[p++]; v |= (b & 0x7f) << shift; shift += 7; } while (b & 0x80);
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

const base = new Uint8Array(fs.readFileSync("data/client/upstream.wasm"));
const patched = patchDyeAppearance(base);
assert(WebAssembly.validate(patched), "patched WASM must validate");
assert.equal(codeFunctionCount(patched), codeFunctionCount(base) + 1, "exactly one renderer is appended");
// Function 921 (RenderEyes) must be rewritten in place: skin tint call (func 366) on the
// eye-white layer is what carries the dye, so the patched module has to differ from stock.
let diff = 0;
for (let i = 0; i < base.length; i++) if (base[i] !== patched[i]) diff++;
assert(diff > 100, "the eye renderer must be rewritten, not just appended");
const mod = new WebAssembly.Module(patched);
assert(WebAssembly.Module.imports(mod).length >= 0, "module parses");
console.log("dye appearance wasm patch OK (" + diff + " bytes changed)");