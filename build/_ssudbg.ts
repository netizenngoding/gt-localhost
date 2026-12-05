import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "ssu-ranks-")));
import { handleTileActivateRequest } from "../server/gamePacket/tile_change_req";
import { generateFreshWorld } from "../server/database/world";
import { configureSteamTiming, traceSteam } from "../server/gamePacket/steam";
import { parseTankPacket } from "../server/proton/packet";

function defh(name: string, actionType: number): any { return { name, actionType, isDoor: false, isSign: false, isPathMarker: false, isCheckpoint: false, flags: 0, collisionType: 0, breakHits: 3, rarity: 1, isHazard: false }; }
const defs: Record<number, any> = { 18: defh("Fist", 0), 32: defh("Wrench", 0), 3260: defh("Steam Tubes", 69), 3270: defh("Steam Stomper", 17), 3724: defh("Spirit Storage Unit", 82), 3722: defh("Ghost-In-A-Jar", 8) };

async function main(): Promise<void> {
  configureSteamTiming({ tileTravelMs: 0 });
  const world = generateFreshWorld("SSUTEST");
  const sent: Buffer[] = [];
  const me: any = { x: 35*32, y: 23*32, netId: 1, facingLeft: false, invis: false, world, account: { userId: 1, name: "T1", rank: "player", backpackSize: 20, gems: 0, inventory: [], level: 20 }, peer: { sendPacket(_c: number, b: Buffer) { sent.push(Buffer.from(b)); } } };
  world.peers.add(me); world.ownerUserId = 1;
  const ctx: any = { dirty: false, rootDir: process.cwd(), itemsDb: { get: (id: number) => defs[id] }, savePlayersNow(){}, findAccountByUserId(){return null;}, savePersistentState(){}, sendInventory(){}, sendCharacterState(){}, exitToWorldSelect(){}, travelThroughDoor(){}, findMainDoorPixel(){return {x:0,y:0};}, respawnPlayer(){}, consumeInventoryItem(){return true;} };
  world.tiles[23*world.width+35].fg = 3270;
  world.tiles[23*world.width+34].fg = 3724;
  console.log("trace from stomper:", JSON.stringify(traceSteam(world, 35, 23, ctx.itemsDb)));
  world.objects.push({ uid: 777, itemId: 3722, count: 40, x: 34*32+5, y: 23*32+5 } as any);
  const dump = (tag: string) => {
    const out: string[] = [];
    for (const b of sent) {
      const t = parseTankPacket(b);
      if (!t) continue;
      if (t.type === 14) out.push(`t14 netId=${t.netId} target=${t.targetNetId} value=${t.value}`);
      else if (t.type === 17) out.push(`t17 effect=${t.speedY} alt=${t.speedX} x=${t.x} y=${t.y}`);
      else if (t.type === 32) out.push(`t32 x=${t.punchX} y=${t.punchY} scenario=${t.count2}`);
      else if (t.type === 5) { const e = b.subarray(b.length-8); out.push(`t5 fg=${e.readUInt16LE(0)} flags16=0x${e.readUInt16LE(6).toString(16)}`); }
    }
    console.log(tag, out.length ? out.join(" | ") : "(none)");
    sent.length = 0;
  };
  handleTileActivateRequest(ctx, me, { punchX: 35, punchY: 23 } as any);
  dump("stomp#1");
  await new Promise(r => setTimeout(r, 60));
  handleTileActivateRequest(ctx, me, { punchX: 35, punchY: 23 } as any);
  dump("stomp#2");
  console.log("ssu fg now:", world.tiles[23*world.width+34].fg, "objects:", world.objects.length);
}
void main();