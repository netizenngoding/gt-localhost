import { buildTankPacket, makeTileUpdatePacket } from "../server/proton/packet";
const hex = (b: Buffer) => Array.from(b).map((v) => v.toString(16).padStart(2, "0")).join(" ");
const burst = buildTankPacket({ type: 32, netId: 0, count2: 0, punchX: 70, punchY: 56 });
console.log("steam punch len", burst.length, "|", hex(burst));
const door = makeTileUpdatePacket(70, 58, { fg: 3286, bg: 0, flags: 0x00400000, parentIndex: 0 }, Date.now());
console.log("door pkt len", door.length, "|", hex(door));