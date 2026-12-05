import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadRanks } from "../server/ranks/registry";
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), "sp-ranks-")));
import { handleTileActivateRequest } from "../server/gamePacket/tile_change_req";
import { generateFreshWorld } from "../server/database/world";
import { configureSteamTiming } from "../server/gamePacket/steam";
import { parseTankPacket } from "../server/proton/packet";

function defh(name: string, actionType: number): any { return { name, actionType, isDoor: false, isSign: false, isPathMarker: false, isCheckpoint: false, flags: 0, collisionType: 0, breakHits: 3, rarity: 1, isHazard: false }; }
const defs: Record<number, any> = { 18: defh("Fist", 0), 32: defh("Wrench", 0), 3260: defh("Steam Tubes", 69), 3270: defh("Steam Stomper", 17), 3496: defh("Steam Revolver", 17) };

async function main(): Promise<void> {
  configureSteamTiming({ tileTravelMs: 0 });
  const world = generateFreshWorld("PKTTEST");
  const sent: Buffer[] = [];
  const s: any = { x: 5*32, y: 20*32, netId: 1, facingLeft: false, invis: false, world, account: { userId: 1, name: "T1", rank: "player", backpackSize: 20, gems: 0, inventory: [] }, peer: { sendPacket(_c: number, b: Buffer) { sent.push(Buffer.from(b)); } } };
  world.peers.add(s);
  world.ownerUserId = 1;
  const ctx: any = { dirty: false, rootDir: process.cwd(), itemsDb: { get: (id: number) => defs[id] }, savePlayersNow(){}, findAccountByUserId(){return null;}, savePersistentState(){}, sendInventory(){}, sendCharacterState(){}, exitToWorldSelect(){}, travelThroughDoor(){}, findMainDoorPixel(){return {x:0,y:0};}, respawnPlayer(){}, consumeInventoryItem(){return true;} };
  world.tiles[20*world.width+5].fg = 3270;
  world.tiles[21*world.width+5].fg = 3260;
  world.tiles[22*world.width+5].fg = 3496;
  handleTileActivateRequest(ctx, s, { punchX: 5, punchY: 20 } as any);
  const dump = (tag: string) => {
    const lines: string[] = [];
    for (const b of sent) {
      const t = parseTankPacket(b);
      if (!t || t.type !== 5) continue;
      const p = b.subarray(b.length - 8);
      lines.push(`fg=${p.readUInt16LE(0)} bg=${p.readUInt16LE(2)} pidx=${p.readUInt16LE(4)} flags16=0x${p.readUInt16LE(6).toString(16)} u32@4=0x${p.readUInt32LE(4).toString(16)}`);
    }
    console.log(tag, lines.length ? lines.join(" | ") : "(no tile packets)");
    sent.length = 0;
  };
  dump("press");
  await new Promise(r => setTimeout(r, 260));
  dump("release-1");
  await new Promise(r => setTimeout(r, 300));
  dump("release-2");
}
void main();