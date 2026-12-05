// Run: npx esbuild tests/onspawn-ghost.ts --bundle --platform=node --format=cjs --external:@napi-rs/canvas --outfile=build/onspawn-test.cjs && node build/onspawn-test.cjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "onspawn-ranks-")));
import { OnSpawn } from "../server/onVariant/OnSpawn";

const sent: string[] = [];
const viewer: any = {
  peer: { sendPacket(_c: number, b: Buffer) { sent.push(b.toString("latin1")); } },
  netId: 7, account: { userId: 1, name: "Viewer" },
};
const me: any = { netId: 5, x: 100, y: 100, mstate: 1, smstate: 1, invis: false, account: { userId: 1019, name: "magnolia2", flag: "mt" } };
const other: any = { netId: 9, x: 200, y: 200, mstate: 1, smstate: 1, invis: false, account: { userId: 55, name: "Other", flag: "id" } };

OnSpawn(viewer, other, false);
OnSpawn(viewer, me, true);
sent.length = 0;
// Relog: same account, new netId.
me.netId = 6;
OnSpawn(viewer, me, true);
const joined = sent.join("\n");
assert.ok(joined.includes("netID|5"), "the retired netId is removed");
assert.equal(joined.split("OnSpawn").length - 1, 1, "exactly one spawn for the avatar");
assert.ok(!joined.includes("netID|9"), "another avatar is never touched");

sent.length = 0;
me.netId = 8;
OnSpawn(viewer, me, true);
assert.equal(sent.join("\n").split("OnSpawn").length - 1, 1, "one spawn per relog");
assert.ok(sent.join("\n").includes("netID|6"), "the previous life is removed");
assert.ok(!sent.join("\n").includes("netID|9"), "other avatars still untouched");

console.log("onspawn ghost cleanup OK");