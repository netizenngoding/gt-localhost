const fs=require('fs');
const p='server/database/context.ts';
let s=fs.readFileSync(p,'utf8');
const anchor='  public sendCustomVariant(session: PlayerSession, fnName: string, ...args: string[]): void {';
if(!s.includes(anchor)) throw new Error('anchor missing');
const block=[
  '  /**',
  "   * Re-sends this player's current world map without making them leave it (same netId).",
  '   * A door that refuses entry leaves the client stuck on its "Entering world..." overlay;',
  '   * only a completed world load takes that overlay away, so replay the map in place.',
  '   */',
  '  public resyncWorldToPlayer(session: PlayerSession): void {',
  '    const world = session.world;',
  '    if (!world) return;',
  '    const netId = session.netId;',
  '    session.peer.sendPacket(',
  '      0,',
  '      makeWorldMapPacket(world.name, world.width, world.height, world.tiles, world.objects, world.lastObjectUid, world.weatherId, Date.now()),',
  '      true',
  '    );',
  '    setTimeout(() => {',
  '      if (session.world !== world || session.netId !== netId) return;',
  '      OnSpawn(session, session, true);',
  '      this.sendInventory(session, false);',
  '      this.syncWorldPeersForJoiner(session);',
  '      broadcastSetClothing(world, session, this.itemsDb, false);',
  '      this.schedulePostSpawnSkinSync(session, world, session.netId);',
  '      OnSetBux(session);',
  '      this.sendCharacterState(session);',
  '      session.peer.sendPacket(0, makeVariantPacket(["OnSetPos", { type: "vec2", x: session.x, y: session.y }], netId), true);',
  '      session.doorGraceUntil = Date.now() + 1200;',
  '    }, 260).unref?.();',
  '  }',
  '',
].join('\r\n');
s=s.replace(anchor, block + anchor);
fs.writeFileSync(p,s);
console.log('inserted resyncWorldToPlayer');
