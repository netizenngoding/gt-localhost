// Run from repository root:
//   npx esbuild tests/item-fx.ts --bundle --platform=node --format=cjs --outfile=build/item-fx-test.cjs && node build/item-fx-test.cjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { patchClient } from "../server/client/patch-client";
import { patchItemFx, ItemFxProfile, Asm } from "../server/client/item-fx";
import { ITEM_FX_PROFILES } from "../server/client/item-fx-registry";
import { warriorHair } from "../server/client/item-fx-profiles/warrior-hair";

const count = (hay: Buffer, needle: Buffer) => {
  let n = 0;
  for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + 1)) n++;
  return n;
};
const f32 = (v: number) => { const b = Buffer.alloc(4); b.writeFloatLE(v, 0); return [...b]; };

const input = fs.readFileSync("data/client/upstream.wasm");
const result = patchClient(input, false);
assert(WebAssembly.validate(new Uint8Array(result)), "patched WASM must validate");

// The unpatched client never references item 6008 as an i32 constant.
assert(input.indexOf(Buffer.from("41f82e", "hex")) < 0, "upstream must not already reference 6008");
// Spawn dispatch for 6008: local.get 0; i32.load16_u offset=14; i32.const 6008; i32.eq
assert(result.indexOf(Buffer.from("20002f010e41f82e46", "hex")) >= 0, "6008 dispatch must be present");

// Warrior hair constants: lifetime 0.75, accel bias 37.5, velocity -50 / -10, sprite cell (13,2),
// rotation rand(-75,-35), front offset rand(-90,30).
for (const [name, bytes] of [
  ["lifetime 0.75", [0x43, ...f32(0.75)]],
  ["accel bias 37.5", [0x43, ...f32(37.5)]],
  ["velocity y -50", [0x43, ...f32(-50)]],
  ["accel y -10", [0x43, ...f32(-10)]],
  ["cell x 13", [0x41, 13]],
  ["cell y 2", [0x41, 2]],
  ["rotation rand(-75,-35)", [0x43, ...f32(-75), 0x43, ...f32(-35)]],
  ["front offset rand(-90,30)", [0x43, ...f32(-90), 0x43, ...f32(30)]],
] as [string, number[]][]) {
  assert(result.indexOf(Buffer.from(bytes)) >= 0, `missing ${name}`);
}
// Blend mode written to texture+48 (i32.store offset=48), and restored to 2.
assert(count(result, Buffer.from([0x41, 0x02, 0x36, 0x02, 0x30])) >= 1, "blend restore missing");
// 1-in-3 particle keeps native additive blend 1 (i32.const 1; i32.store offset=40).
assert(result.indexOf(Buffer.from([0x41, 0x01, 0x36, 0x02, 0x28])) >= 0, "additive blend 1 particle missing");

// The registry lists warrior hair and item ids are unique.
assert(ITEM_FX_PROFILES.some((p) => p.itemId === 6008), "registry must include warrior hair");

// Generic path: a second profile with a different item id patches in and still validates.
const decoy: ItemFxProfile = {
  name: "test decoy",
  itemId: 1234,
  cell: [1, 1],
  lifetime: 0.5,
  perSpawn: 1,
  init(a: Asm, l) {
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
  },
};
const withDecoy = patchItemFx(input, [warriorHair, decoy]);
assert(WebAssembly.validate(new Uint8Array(withDecoy)), "two-profile patch must validate");
assert(withDecoy.length > patchItemFx(input, [warriorHair]).length, "second profile must add code");
assert(withDecoy.indexOf(Buffer.from([0x41, ...[0xd2, 0x09]])) >= 0, "decoy item id 1234 must be dispatched");

// Duplicate item ids are refused.
assert.throws(() => patchItemFx(input, [warriorHair, { ...decoy, itemId: 6008 }]), /duplicate item id/);

// The patch alone must validate on the raw client, and run deterministically.
const standalone = patchItemFx(input, ITEM_FX_PROFILES);
assert(WebAssembly.validate(new Uint8Array(standalone)), "standalone patch must validate");
assert(patchItemFx(input, ITEM_FX_PROFILES).equals(standalone), "patch must be deterministic");
console.log("item-fx: ok", { inputBytes: input.length, patchedBytes: result.length });
