import type { PlayerAccount, PlayerSession } from '../database/peer';
import { activeMods } from '../playmods/model';
import type { ServerContext } from '../database/context';
import { OnConsoleMessage, OnSetBux, broadcastNameChanged } from '../onVariant';
import { makeVariantPacket, makeParticleEffectPacket, makeCharacterStatePingPacket, NATIVE_EFFECT_ACHIEVEMENT, NATIVE_EFFECT_LEVEL_UP } from '../proton/packet';
import { ACHIEVEMENTS, achievementTitle } from './catalog';
import { displayName } from '../ranks';
import { addXp, normalizeProgression, type Progression } from './model';
import { addLifeGoalProgress } from './pass';
import { addLegendaryProgress } from '../quests/service';
export function progression(account: PlayerAccount): Progression {
  return account.progression ??= normalizeProgression();
}
export function isSuperSupporter(account: PlayerAccount): boolean {
  return !!account.progression?.superSupporter || (account.progression?.level ?? 1) >= 50;
}
export type MetricEvent = 'consumables_used'|'blocks_placed'|'trees_harvested'|'blocks_broken'|'gems_spent'|'items_trashed'|'locks_used'|'world_locks_used';
export function evaluate(account: PlayerAccount, otherPlayers = 0): string[] {
  const p = progression(account), c = p.counters;
  if (p.level >= 50) p.superSupporter = true;
  c.level = Math.max(c.level || 0, p.level);
  c.backpack = Math.max(c.backpack || 0, account.backpackSize);
  c.gems_held = Math.max(c.gems_held || 0, account.gems);
  c.other_players = Math.max(c.other_players || 0, otherPlayers);
  c.supporter = p.superSupporter ? 1 : 0;
  const unlocked: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (!p.earned[a.id] && (c[a.metric] || 0) >= a.target) { p.earned[a.id] = Date.now(); unlocked.push(a.id); }
  }
  return unlocked;
}
const notificationUntil = new WeakMap<PlayerSession, number>();
let roleQuestHook: ((ctx: ServerContext, s: PlayerSession) => void) | undefined;
/** Grow Pass module registers its Role Quest checker here. */
export function registerRoleQuestHook(fn: (ctx: ServerContext, s: PlayerSession) => void): void {
  roleQuestHook = fn;
}
export function recordProgress(ctx: ServerContext, s: PlayerSession, metric?: MetricEvent, amount = 1, xp = 0, rarity = 0): void {
  const p = progression(s.account), beforeLevel = p.level, beforeSupporter = p.superSupporter;
  if (metric && Number.isSafeInteger(amount) && amount > 0 && amount <= 10000000) p.counters[metric] = Math.min(Number.MAX_SAFE_INTEGER, (p.counters[metric] || 0) + amount);
  // Only gameplay events receive food XP bonuses, never /givexp or level commands.
  // Probabilities apply once per action, not once per awarded XP point.
  if (metric && Number.isSafeInteger(xp) && xp>0) {
    for (const mod of activeMods(s.account)) {
      if (metric==='consumables_used' && mod.consumableXpMultiplier) xp *= mod.consumableXpMultiplier;
      if (mod.xpMultiplier && mod.xpMultiplierChance && Math.random()<mod.xpMultiplierChance) xp *= mod.xpMultiplier;
    }
  }
  addXp(p, xp);
  // Life Goals (reference `DialogHandle::GrowPass` seed/gem/exp goals) track the same
  // events: XP earned, block rarity smashed, tree rarity harvested.
  if (metric === "blocks_broken" && xp > 0) addLifeGoalProgress(s.account, "gem", xp);
  if (metric === "trees_harvested" && xp > 0) addLifeGoalProgress(s.account, "exp", xp);
  // Legendary Wizard counter steps (reference `quest_progress`).
  if (metric === "blocks_broken") {
    addLegendaryProgress(s.account, "blocks_broken", amount);
    if (rarity > 0) addLegendaryProgress(s.account, "blocks_broken_rarity", rarity);
  } else if (metric === "trees_harvested") {
    if (rarity > 0) addLegendaryProgress(s.account, "fruit_rarity", rarity);
  } else if (metric === "blocks_placed") {
    if (rarity > 0) addLegendaryProgress(s.account, "blocks_placed_rarity", rarity);
  }
  if (xp > 0) addLegendaryProgress(s.account, "xp", xp);
  // Role Quests count the same gameplay events (Growtopia role quests); the
 // pass module registers its checker at load time so there is no import cycle.
 if (metric && roleQuestHook) roleQuestHook(ctx, s);
 const unlocked = evaluate(s.account, Math.max(0, (s.world?.peers.size ?? 1) - 1));
  ctx.dirty = true;
  // Save before announcing an unlock; no duplicate reward/announcement after reconnect.
  // Otherwise coalesce: writing players.json synchronously on every block break/gem
  // pickup blocks the event loop and shows up in-game as pickup lag.
  if (unlocked.length > 0) ctx.savePlayersNow();
  else ctx.requestPlayersSave();
  // Announce packets mirror the reference capture byte for byte:
  //   OnTalkBubble(netId, text, 0, 0)  -> `0<name>`` earned the achievement ".."!
  //   PACKET_CALL_FUNCTION  NetID:-1|CharacterState:8|PlantingTree:-1  (the wave)
  //   OnPlayPositioned audio/achievement.wav
  //   OnConsoleMessage with the same text
  for (const id of unlocked) {
    const a = ACHIEVEMENTS.find(a => a.id === id)!;
    const who = displayName(s);
    const text = `\`o\`0${who} \`5earned the achievement "${achievementTitle(a)}"!\`\``;
    const delay = Math.max(0, (notificationUntil.get(s) || 0) - Date.now());
    notificationUntil.set(s, Date.now() + delay + 6000);
    const bubble = makeVariantPacket(['OnTalkBubble', {type:'i32',value:s.netId}, text,
      {type:'i32',value:0}, {type:'i32',value:0}], -1, delay);
    const state = makeCharacterStatePingPacket(s.netId);
    const sfx = makeVariantPacket(['OnPlayPositioned', "audio/achievement.wav"], -1);
    for (const viewer of s.world?.peers || [s]) {
      viewer.peer.sendPacket(0, bubble, true);
      viewer.peer.sendPacket(0, state, true);
      viewer.peer.sendPacket(0, sfx, true);
    }
    OnConsoleMessage(s, text);
  }
  // Level up, exactly the reference capture:
  //   OnTalkBubble(netId, `0<name>`` is now level N!, 0, 0)
  //   PACKET_CALL_FUNCTION CharacterState:8
  //   OnConsoleMessage(`0<name>`o is now level N!)
  //   PACKET_CALL_FUNCTION CharacterState:8|PlantingTree:-1
  //   OnParticleEffect(46, x, y, 0)
  if (p.level !== beforeLevel) {
    const bubbleText = `\`0${displayName(s)}\`\` is now level ${p.level}!`;
    const chatText = `\`0${displayName(s)}\`o is now level ${p.level}!`;
    for (const viewer of s.world?.peers || [s]) {
      viewer.peer.sendPacket(0,
        makeVariantPacket(['OnTalkBubble', {type:'i32',value:s.netId}, bubbleText,
          {type:'i32',value:0}, {type:'i32',value:0}], -1), true);
      viewer.peer.sendPacket(0, makeCharacterStatePingPacket(s.netId), true);
      viewer.peer.sendPacket(0, makeVariantPacket(['OnConsoleMessage', chatText], -1), true);
      viewer.peer.sendPacket(0, makeCharacterStatePingPacket(s.netId, true), true);
      viewer.peer.sendPacket(0,
        makeParticleEffectPacket(NATIVE_EFFECT_LEVEL_UP, s.x + 16, s.y + 16, 0), true);
    }
  }
  if (p.superSupporter !== beforeSupporter) {
    ctx.sendCharacterState(s); OnSetBux(s); broadcastNameChanged(s);
    OnConsoleMessage(s, '`5Super Supporter unlocked at level 50!`` Extra skin colors and recycling are now available.');
  }
}
