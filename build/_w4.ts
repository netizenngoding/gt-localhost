import fs from "node:fs";
const KEY = "PBG892FXX982ABC*";
type Item = { id: number; at: number; cat: number; name: string };
function loadItems(file: string) {
  const b = fs.readFileSync(file);
  const version = b.readUInt16LE(0);
  const count = b.readUInt32LE(2);
  let pos = 6;
  const map = new Map<number, Item>();
  const readStr = () => { const len = b.readUInt16LE(pos); pos += 2; const str = b.toString("latin1", pos, pos + len); pos += len; return str; };
  for (let idx = 0; idx < count; idx++) {
    const id = b.readUInt32LE(pos);
    const flags = b.readUInt16LE(pos + 4);
    let at = b[pos + 6]; if (at > 127) at -= 256;
    const cat = flags & 0xff;
    pos += 8;
    const nameLen = b.readUInt16LE(pos); pos += 2;
    let name = "";
    for (let j = 0; j < nameLen; j++) name += String.fromCharCode(b[pos + j] ^ KEY.charCodeAt((j + id) % KEY.length));
    pos += nameLen;
    readStr(); pos += 23;
    readStr(); pos += 8;
    readStr(); readStr(); readStr(); readStr();
    pos += 24;
    readStr(); readStr(); readStr(); pos += 80;
    if (version >= 11) readStr();
    if (version >= 12) pos += 13;
    if (version >= 13) pos += 4;
    if (version >= 14) pos += 4;
    if (version >= 15) { pos += 25; readStr(); }
    if (version >= 16) readStr();
    if (version >= 17) pos += 4;
    if (version >= 18) pos += 4;
    map.set(id, { id, at, cat, name });
  }
  console.log("items loaded", map.size, "version", version, "bytes used", pos, "of", b.length);
  return map;
}
export const CATS: Record<number, string> = {
  0:"Fist", 1:"Wrench", 2:"Door", 3:"Lock",
  4:"Gems", 5:"Treasure", 6:"Deadly_Block", 7:"Trampoline_Block",
  8:"Consummable", 9:"Gateway", 10:"Sign", 11:"SFX_Foreground",
  12:"Toggleable_Foreground", 13:"Main_Door", 14:"Platform", 15:"Bedrock",
  16:"Pain_Block", 17:"Foreground_Block", 18:"Background_Block", 19:"Seed",
  20:"Clothing", 21:"Animated_Foreground_Block", 22:"SFX_Background", 23:"Toggleable_Background",
  24:"Bouncy", 25:"Spike", 26:"Portal", 27:"Checkpoint",
  28:"Sheet_Music", 29:"Slippery_Block", 31:"Switch_Block", 32:"Chest",
  33:"Mailbox", 34:"Bulletin_Board", 35:"Event_Mystery_Block", 36:"Random_Block",
  37:"Component", 38:"Provider", 39:"Chemical_Combiner", 40:"Achievement_Block",
  41:"Weather_Machine", 42:"Scoreboard", 43:"Sungate", 44:"Profile",
  45:"Toggleable_Deadly_Block", 46:"Heart_Monitor", 47:"Donation_Box", 48:"unknown",
  49:"Mannequin", 50:"Security_Camera", 51:"Magic_Egg", 52:"Game_Block",
  53:"Game_Generator", 54:"Xenonite", 55:"Phone_Booth", 56:"Crystal",
  57:"Crime_Villain", 58:"Clothing_Compactor", 59:"Spotlight", 60:"Pushing_Block",
  61:"Display", 62:"Vending", 63:"Fish", 64:"Fish_Tank_Port",
  65:"Solar_Collector", 66:"Forge", 67:"Giving_Tree", 68:"Giving_Tree_Stump",
  69:"Steam_Block", 70:"Steam_Pain_Block", 71:"Steam_Music_Block", 72:"Silkworm",
  73:"Sewing_Machine", 74:"Country_Flag", 75:"Lobster_Trap", 76:"Painting_Easel",
  77:"Battle_Pet_Cage", 78:"Pet_Trainer", 79:"Steam_Engine", 80:"Lock_Bot",
  81:"Weather_Machine_S1", 82:"Spirit_Storage", 83:"Display_Shelf", 84:"VIP",
  85:"Chal_Timer", 86:"Chal_Flag", 87:"Fish_Mount", 88:"Portrait",
  89:"Weather_Machine_S2", 90:"Fossil", 91:"Fossil_Prep_Station", 92:"DNA_Processor",
  93:"Blaster", 94:"Valhowla_Treasure", 95:"Chemsynth", 96:"Chemsynth_Tank",
  97:"Untrade_A_Box", 98:"Oven", 99:"Audio", 100:"Geiger_Charger",
  101:"Adventure_Reset", 102:"Tomb_Robber", 103:"Faction", 104:"Red_Faction",
  105:"Green_Faction", 106:"Blue_Faction", 107:"Artifact", 108:"LemonJelly",
  109:"FishTrainingTank", 110:"FishingBlock", 111:"ItemSucker", 112:"Planter",
  113:"Robot", 114:"Command", 115:"Ticket", 116:"Stats_Block",
  117:"Field_Node", 118:"Ouija_Board", 119:"Architect_Machine", 120:"Starship",
  121:"Spike", 122:"Gravity_Well", 123:"Autobreak_Blocks", 124:"Autobreak_Trees",
  125:"Autobreak", 126:"TimedBlock", 127:"TimedPlatform", 128:"Mud_Puddle",
  129:"Root_Cutting", 130:"Safe_Vault",
};
export function catFor(at: number) { return CATS[at] ?? ""; }
const BT: Record<string, string> = {
  "Foreground_Block":"FOREGROUND", "Background_Block":"BACKGROUND", "Seed":"SEED", "Consummable":"CONSUMABLE",
  "Pain_Block":"PAIN_BLOCK", "Main_Door":"MAIN_DOOR", "Bedrock":"BEDROCK", "Door":"DOOR",
  "Fist":"FIST", "Sign":"SIGN", "Back":"BACKGROUND", "Sheet_Music":"BACKGROUND",
  "Wrench":"WRENCH", "Checkpoint":"CHECKPOINT", "Lock":"LOCK", "Gateway":"GATEWAY",
  "Clothing":"CLOTHING", "Platform":"PLATFORM", "SFX_Foreground":"SFX_FOREGROUND", "Gems":"GEMS",
  "Toggleable_Foreground":"TOGGLE_FOREGROUND", "Chemical_Combiner":"CHEMICAL_COMBINER", "Treasure":"TREASURE", "Deadly_Block":"DEADLY",
  "Trampoline_Block":"TRAMPOLINE", "Animated_Foreground_Block":"ANIM_FOREGROUND", "Portal":"PORTAL", "Random_Block":"RANDOM_BLOCK",
  "Bouncy":"BOUNCY", "Chest":"CHEST", "Switch_Block":"SWITCH_BLOCK", "Magic_Egg":"MAGIC_EGG",
  "Crystal":"CRYSTAL", "Mailbox":"MAILBOX", "Bulletin_Board":"BULLETIN_BOARD", "Faction":"FACTION",
  "Component":"COMPONENT", "Weather_Machine":"WEATHER", "ItemSucker":"SUCKER", "Fish_Tank_Port":"FISH",
  "Steam_Block":"STEAM", "ground_Block":"GROUND_BLOCK", "Display":"DISPLAY", "Untrade_A_Box":"STORAGE",
  "Safe_Vault":"STORAGE", "Vending":"VENDING", "Donation_Box":"DONATION", "Phone_Booth":"PHONE",
  "Sewing_Machine":"SEWINGMACHINE", "Crime_Villain":"CRIME_VILLAIN", "Provider":"PROVIDER", "Adventure_Reset":"ADVENTURE",
};
function blockTypeOf(it: Item | undefined): string { if (!it) return "UNKNOWN"; let c = catFor(it.at); if (it.id % 2 === 1) c = "Seed"; let bt = BT[c] ?? "UNKNOWN"; if (it.at === 81) bt = "WEATHER"; return bt; }
const b = fs.readFileSync(process.argv[2]);
const items = loadItems(process.argv[3]);
const u16 = (o: number) => b.readUInt16LE(o);
const u32 = (o: number) => b.readUInt32LE(o);
const SPECIAL = new Set([5638, 6948, 6946]);
const CAMERA = new Set([10258, 1436, 8246]);
type Kind = { t: number; base: number; opt?: boolean };
function extraKind(fg: number): Kind | null {
  const it = items.get(fg);
  const at = it ? it.at : 0;
  if (SPECIAL.has(fg)) return { t: 62, base: 15 };
  if (at === -115 || [3760, 6950, 6952, 6954].includes(fg)) return { t: 6, base: 8 };
  if (at === 76) return { t: 35, base: 7 };
  if (at === 51) return { t: 15, base: 5 };
  if (at === 83) return { t: 43, base: 17 };
  if (at === 63) return { t: 63, base: 13 };
  if (at === 85) return { t: 45, base: 1 };
  if (at === 46) return { t: 11, base: 7 };
  if (at === 54) return { t: 53, base: 9 };
  if (at === 93) return { t: 52, base: 1 };
  if (at === 100) return { t: 57, base: 5 };
  if (at === 82) return { t: 41, base: 5 };
  if (at === 55) return { t: 19, base: 19 };
  if (at === 49) return { t: 14, base: 26 };
  if (at === 84) return { t: 44, base: 10 };
  if (at === -122) return { t: 19, base: 19 };
  if (at === 88) return { t: 48, base: 25 };
  if (at === 87) return { t: 47, base: 8 };
  if (at === 34 || at === 97 || at === -126 || fg === 6016 || CAMERA.has(fg) || at === 59 || fg === 4722) return { t: 6, base: 8 };
  if (at === 90) return { t: 12, base: 12 };
  const bt = blockTypeOf(it);
  if (bt === "WEATHER") { if (fg === 3694 || fg === 5000) return { t: 40, base: 5 }; if (fg === 3832) return { t: 49, base: 10 }; return { t: 5, base: 1, opt: true }; }
  if (bt === "CRYSTAL") return { t: 6, base: 8 };
  if (bt === "VENDING") return { t: 24, base: 9 };
  if (bt === "DISPLAY") return { t: 23, base: 5 };
  if (bt === "PROVIDER") return { t: 9, base: 5 };
  if (bt === "RANDOM_BLOCK") return { t: 8, base: 2 };
  if (bt === "LOCK") return fg === 5814 ? { t: 6, base: 8 } : { t: 3, base: 10 };
  if (bt === "MAIN_DOOR") return { t: 1, base: 8 };
  if (bt === "SEED") return { t: 4, base: 6 };
  if (bt === "DONATION" || bt === "MAILBOX") return { t: 12, base: 8 };
  if (bt === "DOOR" || bt === "PORTAL") return { t: 1, base: 4 };
  if (bt === "SIGN") return { t: 2, base: 7 };
  return null;
}
function extraLen(fg: number, p: number): number {
  const k = extraKind(fg);
  if (!k) return 0;
  switch (k.t) {
    case 35: return k.base + u16(p + 5);
    case 11: return k.base + u16(p + 5);
    case 14: return k.base + u16(p + 1);
    case 48: return k.base + u16(p + 1);
    case 44: return k.base + u16(p + 6) * 4;
    case 3: return k.base + b[p + 6] * 4;
    case 1: return k.base + u16(p + 1);
    case 2: return k.base + u32(p + 1);
    default: return k.base;
  }
}
let p = 85; const N = 6000;
const flagHist = new Map<number, number>();
const withExtraFlag = new Map<number, number>();
const ruleExtra = new Map<number, number>();
const samples: string[] = [];
for (let i = 0; i < N; i++) {
  if (p + 8 > b.length) break;
  const fg = u16(p), bg = u16(p + 2), fl = u32(p + 4);
  const k = extraKind(fg);
  const len = extraLen(fg, p + 8);
  flagHist.set(fl, (flagHist.get(fl) || 0) + 1);
  if (k) { ruleExtra.set(k.t, (ruleExtra.get(k.t) || 0) + 1); const key = (fl & 1) ? 1 : 0; withExtraFlag.set(key, (withExtraFlag.get(key) || 0) + 1); }
  if (i < 25) samples.push(`t${i}@${p} fg=${fg}(${items.get(fg)?.name ?? "?"}) bg=${bg}(${items.get(bg)?.name ?? "?"}) fl=0x${fl.toString(16)} extra=${k ? k.t : "-"}`);
  p += 8 + len;
}
console.log(samples.join("\n"));
console.log("flagHist", [...flagHist.entries()].sort((a, c) => c[1] - a[1]).slice(0, 20).map(([k, v]) => `0x${k.toString(16)}:${v}`).join(" "));
console.log("rule extras bit0 set?", [...withExtraFlag.entries()]);
console.log("rule extra types", [...ruleExtra.entries()].map(([k,v])=>`${k}:${v}`).join(" "));
console.log("end", p);