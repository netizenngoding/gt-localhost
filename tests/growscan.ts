import assert from "node:assert/strict";
import { generateFreshWorld } from "../server/database/world";
import {
  GROWSCAN_ITEM_ID,
  findGrowScanMachine,
  findScanningGrowScan,
  growScanDurationMs,
  growScanProgress,
  openGrowScanDialog,
  handleGrowScanDialogReturn,
} from "../server/action/dialog_return/growscan";

const world = generateFreshWorld("SCANWORLD");
const MX = 20;
const MY = 40;
const MACHINE_INDEX = MY * world.width + MX;
function setScanStart(startedAtMs: number | undefined): void {
  world.tiles[MACHINE_INDEX] = {
    fg: GROWSCAN_ITEM_ID,
    bg: 0,
    parentIndex: 0,
    flags: 0,
    extra: { kind: "growscan", mode: 0, startedAtMs },
  };
}

// Fast scan: 100x60 world at 2 ms per tile => 12 s.
assert.equal(growScanDurationMs(world), 12_000, "scan must be fast");

setScanStart(Date.now());
const machine = findGrowScanMachine(world);
assert.ok(machine, "the placed machine must be found");
assert.equal(machine!.x, MX);
assert.equal(machine!.y, MY);
const now = Date.now();
assert.equal(growScanProgress(world, { ...machine!, startedAtMs: now }, now), 0, "scan starts at 0%");
assert.equal(growScanProgress(world, { ...machine!, startedAtMs: now - 6_000 }, now), 50, "half the time is half the world");
assert.equal(growScanProgress(world, { ...machine!, startedAtMs: now - 60_000 }, now), 100, "progress saturates at 100%");
assert.equal(growScanProgress(world, { ...machine!, startedAtMs: undefined }, now), 100, "legacy machines are already scanned");

function capture() {
  const sent: string[] = [];
  const session = {
    world,
    account: { borderColor: "Default" },
    peer: { sendPacket: (_t: number, pkt: Buffer) => sent.push(pkt.toString("utf8")) },
  } as any;
  return { session, sent };
}
const ctx = { itemsDb: { get: () => undefined } } as any;

// Wrenching during a scan still opens the plain stats menu.
setScanStart(Date.now() - 3_000);
let { session, sent } = capture();
openGrowScanDialog(ctx, session, world);
assert.match(sent[0], /Which stats would you like to view/, "wrench opens the stats menu even while scanning");
assert.doesNotMatch(sent[0], /scanning all the tiles/, "wrenching must not show the scan text");
assert.match(sent[0], /add_button\|worldBlocks\|World Blocks/, "stats menu lists World Blocks");
assert.match(sent[0], /add_button\|floatingItems\|Floating Items/, "stats menu lists Floating Items");
assert.match(sent[0], /set_default_color\|`o/, "menu keeps the normal dialog colours");
assert.match(sent[0], /\`wWhich stats would you like to view\?/, "menu text keeps its white colour");

// Only the stats buttons hit the scan screen.
assert.ok(findScanningGrowScan(world), "the machine is still scanning");
({ session, sent } = capture());
handleGrowScanDialogReturn(ctx, session, { buttonClicked: "worldBlocks" });
assert.match(sent[0], /This machine is scanning all the tiles in the world/, "World Blocks must report the scan");
assert.match(sent[0], /\`wCurrent progress is approximately \d+%/, "percentage is plain white, no colour code before the number");
assert.match(sent[0], /Please do not modify the tiles right now/, "scan dialog must warn about edits");
assert.match(sent[0], /add_button\|statsblock_scan_back\|Back/, "scan dialog must offer a Back button");
assert.doesNotMatch(sent[0], /Total Foreground Blocks/, "stats must stay locked until the scan finishes");
assert.doesNotMatch(sent[0], /approximately `[0-9a-zA-Z#]/, "the percentage must not be coloured green");

({ session, sent } = capture());
handleGrowScanDialogReturn(ctx, session, { buttonClicked: "floatingItems" });
assert.match(sent[0], /This machine is scanning all the tiles/, "Floating Items must report the scan too");

// After the scan window the same buttons answer with the stats.
setScanStart(Date.now() - 60_000);
assert.equal(findScanningGrowScan(world), undefined, "the scan is over");
({ session, sent } = capture());
handleGrowScanDialogReturn(ctx, session, { buttonClicked: "worldBlocks" });
assert.match(sent[0], /Total Foreground Blocks/, "world blocks stats are computed");
assert.match(sent[0], /Total Backgrounds/, "background stats are computed");

({ session, sent } = capture());
handleGrowScanDialogReturn(ctx, session, { buttonClicked: "floatingItems" });
assert.match(sent[0], /Total Floating Item Stacks/, "floating item stats are computed");

console.log("PASS: GrowScan 9000 scans fast, blocks only the stats buttons, and leaves the percentage uncoloured");
