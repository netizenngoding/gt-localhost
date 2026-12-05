/**
 * Surgery (Growtopia General Hospital), ported 1:1 from ReuGT World.h:
 * setstats / load_surgery / end_surgery / add_surgery_xp / surgery_reward_show,
 * with the Growtopia Wiki (Guide:Surgery) as the secondary reference.
 */
import type { ServerContext } from "../database/context";
import type { PlayerAccount, PlayerSession } from "../database/peer";
import { spawnOrMergeWorldDrop } from "../database/world";
import {
  OnConsoleMessage,
  OnDialogRequest,
  OnPlayPositioned,
  OnSetBux,
  OnTalkBubble,
  broadcastConsoleMessage,
  broadcastTalkBubble,
} from "../onVariant";
import { makeTileUpdatePacket, makeVariantPacket } from "../proton/packet";
import { activeMods } from "../playmods/model";
import { currentDailyEvent } from "../events/daily_event";
import { addLegendaryProgress } from "../quests/service";
import { displayName } from "../ranks";
import { SURGERY_CASES } from "./data";

// ---------------------------------------------------------------- persistence

export interface SurgeonAccount {
  skill: number;
  done: number;
  lvl: number;
  xp: number;
  claimed: number[];
  mercy: boolean;
  drtitle: boolean;
  su1: number;
  su2: number;
}

type WithSurgeon = PlayerAccount & { surgery?: SurgeonAccount };

export function surgeon(account: PlayerAccount): SurgeonAccount {
  const acct = account as WithSurgeon;
  const s = (acct.surgery ??= { skill: 0, done: 0, lvl: 1, xp: 0, claimed: [], mercy: false, drtitle: false, su1: 0, su2: 0 });
  if (!Array.isArray(s.claimed)) s.claimed = [];
  for (const k of ["skill", "done", "xp", "su1", "su2"] as const) if (!Number.isFinite(s[k])) s[k] = 0;
  if (!Number.isFinite(s.lvl) || s.lvl < 1) s.lvl = 1;
  return s;
}

// ------------------------------------------------------------------ run state

interface SurgeryRun {
  started: boolean;
  type: number;
  person: string;
  display: string;
  world: string;
  name: string;
  pulse: number;
  site: number;
  sleep: number;
  dirt: number;
  broken: number;
  shattered: number;
  incisions: number;
  bleeding: number;
  incneeded: number;
  heart: number;
  temp: number;
  fever: number;
  pretext: string;
  fixtext: string;
  postext: string;
  scantext: string;
  tooltext: string;
  endtext: string;
  sounded: boolean;
  labworked: boolean;
  fixed: boolean;
  fixable: boolean;
  flu: boolean;
  antibs: boolean;
  s: boolean;
  available: number[];
}

const runs = new WeakMap<PlayerSession, SurgeryRun>();
/** The malady a player would present with on a Hospital Bed (ReuGT `surgery_type`). */
const patientTypes = new WeakMap<PlayerSession, number>();

function newRun(): SurgeryRun {
  return {
    started: false, type: 0, person: "", display: "", world: "", name: "",
    pulse: 40, site: 0, sleep: 0, dirt: 0, broken: 0, shattered: 0, incisions: 0, bleeding: 0, incneeded: 0,
    heart: 0, temp: 98.6, fever: 0, pretext: "", fixtext: "", postext: "", scantext: "", tooltext: "", endtext: "",
    sounded: false, labworked: false, fixed: false, fixable: false, flu: false, antibs: false, s: true, available: [],
  };
}

function run(session: PlayerSession): SurgeryRun {
  let r = runs.get(session);
  if (!r) { r = newRun(); runs.set(session, r); }
  return r;
}

export function inSurgery(session: PlayerSession): boolean {
  return !!runs.get(session)?.started;
}

// -------------------------------------------------------------------- helpers

const rnd = (n: number): number => Math.floor(Math.random() * n);

function nameOf(ctx: ServerContext, id: number): string {
  return ctx.itemsDb.get(id)?.name ?? `Item ${id}`;
}

function hasMod(account: PlayerAccount, id: string): boolean {
  return activeMods(account).some((m) => m.id === id);
}

function isEquipped(account: PlayerAccount, itemId: number): boolean {
  return account.inventory.some((s) => s.itemId === itemId && s.equipped && s.count > 0);
}

function countOf(account: PlayerAccount, itemId: number): number {
  return account.inventory.find((s) => s.itemId === itemId)?.count ?? 0;
}

function addMod(ctx: ServerContext, session: PlayerSession, id: string, seconds: number): void {
  if (seconds <= 0) return;
  session.account.playmods ??= [];
  session.account.playmods = session.account.playmods.filter((m) => m.id !== id);
  session.account.playmods.push({ id, expiresAt: Date.now() + seconds * 1000 });
  ctx.dirty = true;
}

function fx(session: PlayerSession, particle: number): void {
  const world = session.world;
  if (!world) return;
  const pkt = makeVariantPacket(["OnParticleEffect", { type: "i32", value: particle }, { type: "vec2", x: session.x + 16, y: session.y + 16 }]);
  for (const viewer of world.peers) viewer.peer.sendPacket(0, pkt, true);
}

function sfx(session: PlayerSession, file: string): void {
  OnPlayPositioned(session, file);
}

function findPatient(session: PlayerSession, st: SurgeryRun): PlayerSession | undefined {
  if (!st.person || !session.world) return undefined;
  for (const p of session.world.peers) if (p.account.name === st.person) return p;
  return undefined;
}

/** Item hand-out: a full backpack drops the item on the floor instead (ReuGT WorldDrop). */
function grant(ctx: ServerContext, session: PlayerSession, itemId: number, qty: number): void {
  const added = ctx.giveInventoryItem(session, itemId, qty, true);
  if (added < qty && session.world) {
    spawnOrMergeWorldDrop(session.world, itemId, qty - added, session.x + rnd(17), session.y + rnd(17), session.netId);
    ctx.dirty = true;
  }
}

function giveGems(session: PlayerSession, gems: number): void {
  session.account.gems += gems;
  OnSetBux(session);
}

// ------------------------------------------------------------------ patient

/** `surgery_type`: a malady mod forces the matching illness (World.h 2252-2257). */
export function patientType(session: PlayerSession): number {
  const a = session.account;
  if (hasMod(a, "surg-lupus")) return 28;
  if (hasMod(a, "surg-moldy-guts")) return 25;
  if (hasMod(a, "surg-ecto-bones")) return 24;
  if (hasMod(a, "surg-chaos")) return 27;
  if (hasMod(a, "surg-fatty-liver")) return 26;
  if (hasMod(a, "surg-brainworms")) return 23;
  let t = patientTypes.get(session);
  if (t === undefined) { t = rnd(30); patientTypes.set(session, t); }
  return t;
}

export function onHospitalBed(ctx: ServerContext, session: PlayerSession): boolean {
  const world = session.world;
  if (!world) return false;
  const tx = Math.floor((session.x + 10) / 32), ty = Math.floor((session.y + 15) / 32);
  if (tx < 0 || ty < 0 || tx >= world.width || ty >= world.height) return false;
  const t = world.tiles[ty * world.width + tx];
  return !!t && (t.fg === 1256 || t.bg === 1256);
}

/** Extra lines of the player wrench popup (ReuGT `surgery` string). */
export function surgeryWrenchLines(ctx: ServerContext, viewer: PlayerSession, target: PlayerSession): string[] {
  if (!onHospitalBed(ctx, target)) return [];
  if (hasMod(target.account, "surg-recovering")) return ["add_spacer|small|", "add_textbox|Recovering from surgery...|left|"];
  return [
    "add_spacer|small|",
    "add_button|start_surg|`$Perform Surgery``|noflags|0|0|",
    `add_smalltext|Surgeon Skill: ${surgeon(viewer.account).skill}|left|`,
  ];
}

// -------------------------------------------------------------------- start

const say = (session: PlayerSession, text: string, overlay = true): void => OnTalkBubble(session, session.netId, text, 0, overlay);

function setstats(ctx: ServerContext, session: PlayerSession, type: number, person: string, display: string): boolean {
  const st = run(session);
  if (st.started) { endSurgery(ctx, session); return false; }
  if (hasMod(session.account, "surg-malpractice")) {
    say(session, person === ""
      ? "I know it's just a robot, but the authorities don't even trust you operating on that with your malpractice issues."
      : "You can't perform surgery right now.");
    return false;
  }
  if (type < 0 || type > 30) type = rnd(30);
  Object.assign(st, newRun());
  st.type = type;
  st.person = person;
  st.display = display;
  st.world = session.world?.name ?? "";
  st.started = true;
  st.tooltext = "Patient is prepped for surgery.";

  if (person === "") {
    // The Surg-E robot is consumed at the last wrenched tile.
    const world = session.world;
    const x = session.lastWrenchX ?? -1, y = session.lastWrenchY ?? -1;
    const tile = world && x >= 0 && y >= 0 && x < world.width && y < world.height ? world.tiles[y * world.width + x] : undefined;
    if (!world || !tile || (tile.fg !== 4296 && tile.fg !== 8558)) { st.started = false; return false; }
    tile.fg = 0;
    tile.extra = undefined;
    ctx.dirty = true;
    const upd = makeTileUpdatePacket(x, y, tile, Date.now());
    for (const viewer of world.peers) viewer.peer.sendPacket(0, upd, true);
  }

  const preset = SURGERY_CASES[type] ?? {};
  st.fixed = !!preset.fixed;
  st.flu = !!preset.flu;
  st.sounded = !!preset.sounded;
  st.fixable = !!preset.fixable;
  st.labworked = !!preset.labworked;
  st.bleeding = Number(preset.bleeding ?? 0);
  st.broken = Number(preset.broken ?? 0);
  st.shattered = Number(preset.shattered ?? 0);
  st.incneeded = Number(preset.incneeded ?? 0);
  st.temp = Number(preset.temp ?? 98.6);
  st.fever = Number(preset.fever ?? 0);
  st.dirt = Number(preset.dirt ?? 0);
  st.pulse = Number(preset.pulse ?? 40);
  st.sleep = Number(preset.sleep ?? 0);
  st.heart = Number(preset.heart ?? 0);
  st.site = Number(preset.site ?? 0);
  st.pretext = String(preset.pretext ?? "");
  st.fixtext = String(preset.fixtext ?? "");
  st.postext = String(preset.postext ?? "");
  st.scantext = String(preset.scantext ?? "");
  st.name = String(preset.surgery_name ?? "");

  const world = session.world;
  if (world) broadcastTalkBubble(world, session.netId, `\`7[\`\`${displayName(session)}\`\` is performing surgery on ${display}!\`7]\`\``, 0, false);
  loadSurgery(ctx, session, 0);
  return true;
}

/** Wrench on a Surg-E robot (4296 / 8558): confirm dialog (World.h 32211). */
export function openRobotSurgeryDialog(ctx: ServerContext, session: PlayerSession, tileId: number): void {
  if (hasMod(session.account, "surg-malpractice")) {
    OnTalkBubble(session, session.netId, "I know it's just a robot, but the authorities don't even trust you operating on that with your malpractice issues.", 0, true);
    return;
  }
  OnDialogRequest(
    session,
    `set_default_color|\`o\nadd_label_with_icon|big|\`9${nameOf(ctx, tileId)}\`\`|left|${tileId}|\nadd_spacer|small|\nadd_smalltext|Surgeon Skill: ${surgeon(session.account).skill}|left|\nadd_textbox|Are you sure you want to perform surgery on this robot? Whether you succeed or fail, the robot will be destroyed in the process.|left|\nend_dialog|surge|Cancel|Okay!|`
  );
}

/** `Perform Surgery` button on another player's wrench popup. */
export function startPlayerSurgery(ctx: ServerContext, session: PlayerSession, patient: PlayerSession | undefined): void {
  if (!patient || patient === session || patient.world !== session.world) return;
  if (!onHospitalBed(ctx, patient) || hasMod(patient.account, "surg-recovering")) return;
  if (!setstats(ctx, session, patientType(patient), patient.account.name, displayName(patient))) return;
  // The patient needs rest after being operated on (ReuGT mod 89).
  let seconds = 3600;
  if (isEquipped(patient.account, 8954)) seconds = 2700;
  addMod(ctx, patient, "surg-recovering", seconds);
  OnConsoleMessage(patient, "You are recovering from surgery. (`$Recovery`` mod added, `$1 hour`` left)");
  patientTypes.set(patient, rnd(30));
}

// ------------------------------------------------------------------- tools

function toolAvailable(ctx: ServerContext, session: PlayerSession, st: SurgeryRun, tool: number): boolean {
  const have = countOf(session.account, tool) > 0;
  if (st.dirt === 10 && tool !== 1258 && tool !== 0) return false;
  switch (tool) {
    case 1258: return have;
    case 1266: return have && st.labworked;
    case 1296: return st.fixable && !st.fixed;
    case 4316: return have && !st.sounded;
    case 4318: return have && !st.labworked;
    case 4312: return have && st.heart > 0;
    case 1268: return have && st.broken > 0;
    case 4308: return have && st.shattered > 0 && st.incisions > 0;
    case 4314: return have && st.incisions > 0 && st.bleeding > 0;
    default: return have;
  }
}

/** Tool buttons in ReuGT order: [id, label]. */
const TOOL_BUTTONS: ReadonlyArray<readonly [number, string]> = [
  [1258, "Sponge"], [1260, "Scalpel"], [1270, "Stitches"], [1266, "Antibiotics"], [1264, "Antiseptic"],
  [1296, "Fix it!"], [4316, "Ultrasound"], [4318, "Lab Kit"], [1262, "Anesthetic"], [1268, "Splint"],
  [4312, "Defibrillator"], [4308, "Pins"], [4314, "Clamp"], [4310, "Transfusion"],
];

const FORCED_SUCCESS_TYPES = new Set([21, 22, 19, 18, 28, 23, 26, 24, 25]);

function forcedSuccess(session: PlayerSession, st: SurgeryRun): boolean {
  return (isEquipped(session.account, 8536) && st.type === 27) || FORCED_SUCCESS_TYPES.has(st.type);
}

function loadSurgery(ctx: ServerContext, session: PlayerSession, tool: number): void {
  const st = run(session);
  const acct = session.account;
  const sg = surgeon(acct);
  if (!st.started || !session.world) return;

  if (tool !== 0 && tool !== 1296) {
    if (countOf(acct, tool) <= 0) { endSurgery(ctx, session); return; }
    // The Surgeon Hand (9068) saves the tool 10% of the time.
    if (!(isEquipped(acct, 9068) && rnd(100) < 10)) ctx.consumeInventoryItem(session, tool, 1, true, false);
  }
  if (tool !== 0 && !st.available.includes(tool)) {
    // ReuGT bans for "Using Surgery Hacks". A stale dialog click is not an exploit
    // on its own, so the click is ignored and the operation is shown again.
    showOperation(ctx, session, st);
    return;
  }

  let skill = sg.skill + 7;
  let cured = "";
  let failText = "";
  if (hasMod(acct, "surg-calm-nerves") || hasMod(acct, "surg-spicey")) skill *= 2;
  else {
    if (isEquipped(acct, 6252)) skill += 5;
    else if (isEquipped(acct, 9068)) skill += 5;
    if (isEquipped(acct, 3130)) skill *= 2;
  }
  if (skill >= 100) skill = 100;
  st.s = rnd(100) > 30 - Math.floor(skill / 4);
  if (st.type === 30) giveGems(session, 500);
  if (forcedSuccess(session, st)) st.s = true;
  if (tool === 999) st.endtext = "giveup";

  if (tool !== 0) {
    if (tool === 1258) {
      if (st.s) { st.dirt = 0; cured = "mopped up the operating site."; st.tooltext = "You mopped up the operating site."; }
      else st.tooltext = "You somehow managed to eat the sponge.";
    }
    if (tool === 1260) {
      if (st.sleep === 0) st.endtext = "You have cut the awake patient!";
      if (st.incisions === st.incneeded && st.shattered === 0) {
        st.tooltext = "You stabbed the patient in a vital organ!";
        st.bleeding += 1;
        st.s = false;
      } else {
        st.incisions += 1;
        st.tooltext = st.s ? "You've made a neat incision." : "This will leave a nasty scar, but you managed to cut the right place.";
      }
    }
    if (tool === 1270) {
      if (st.s) {
        if (st.incisions > 0) { cured = "stitched up an incision."; st.tooltext = "You stitched up an incision."; }
        else if (st.bleeding > 0) { cured = "bandaged some injuries."; st.tooltext = "You bandaged some injuries."; }
        else st.tooltext = "You tried to stitch your patient's mouth shut!.";
        if (st.bleeding > 0) st.bleeding -= 1;
        if (st.incisions > 0) st.incisions -= 1;
      } else st.tooltext = "You somehow tied yourself up in stitches!";
    }
    if (tool === 1264) {
      if (st.s) { st.site = Math.min(st.site + 20, 20); cured = "disinfected the operating site."; }
      else st.tooltext = "You spilled antiseptic on your shoes. They are very clean now.";
    }
    if (tool === 1266) {
      if (st.s) {
        st.fever -= 3;
        st.tooltext = "You used antibiotics to reduce the patient's infection.";
        cured = "cured you with antibiotics.";
        if (st.fever > -3) st.antibs = true;
      } else { st.fever += 1; st.tooltext = "This is the wrong medication! The bacteria like it."; }
    }
    if (tool === 1268) {
      if (st.s) { st.broken -= 1; cured = "splinted a broken bone."; st.tooltext = "You splinted a broken bone."; }
      else st.tooltext = "You ate a splint, good job!";
    }
    if (tool === 1262) {
      if (st.s) { st.sleep += 10; cured = "falls into a deep sleep."; st.tooltext = "The patient falls into a deep sleep."; }
      else st.tooltext = "You end up inhaling all the anesthetic yourself. You feel woozy.";
    }
    if (tool === 4318) {
      if (st.s) {
        cured = "used a lab kit to discover you are suffering from " + st.scantext;
        st.labworked = true;
        st.tooltext = st.flu
          ? "You performed lab work on the patient, and discovered they are suffering from " + st.scantext
          : "You performed lab work on the patient, and have antibiotics at the ready.";
      } else st.tooltext = "You contaminated the sample.";
    }
    if (tool === 4316) {
      if (st.s) {
        st.sounded = true;
        if (st.flu) st.tooltext = "You scanned the patient , but didn't find any abnormal masses.";
        else {
          cured = "used a ultrasound to discover you are suffering from " + st.scantext;
          st.tooltext = "You scanned the patient with ultrasound, discovering they are suffering from " + st.scantext;
        }
      } else st.tooltext = "You scanned the nurse with your ultrasound!";
    }
    if (tool === 4308) {
      if (st.s) {
        st.shattered -= 1; st.broken += 1;
        cured = "pinned a shattered bone together.";
        st.tooltext = "You pinned a shattered bone together. Don't forget to splint it!";
      } else { st.bleeding += 1; st.tooltext = "You jabbed the pin through the artery!"; }
    }
    if (tool === 4312) {
      if (st.s) { st.heart = 0; cured = "used a defibrillator and shocken your life back!"; st.tooltext = "You shocked the patient back to life!"; }
      else st.tooltext = "You electrocuted yourself!";
    }
    if (tool === 4310) {
      if (st.s) {
        st.pulse = Math.min(st.pulse + 15, 40);
        cured = "tranfused several pints of blood into patient.";
        st.tooltext = "You transfused several pints of blood into your patient.";
      } else st.tooltext = "You spilled all of it! Kind of gross.";
    }
    if (tool === 4314) {
      if (st.s) { st.bleeding -= 1; cured = "clamped up some blood vessels."; st.tooltext = "You clamped up some blood vessels."; }
      else st.tooltext = "The clamp fell out of your hand, oh well.";
    }
    if (tool === 1296) {
      if (st.s) { st.fixed = true; cured = st.postext; st.tooltext = st.postext; }
      else st.tooltext = "You screwed it up! Try again.";
    }
    const patient = findPatient(session, st);
    if (cured !== "") {
      if (patient) OnConsoleMessage(patient, `${displayName(session)}\`\` ${cured}`);
      OnConsoleMessage(session, cured);
    }
    failText = st.tooltext;
    // Making the Fix-it glove available.
    if (!st.fixable && st.incisions === st.incneeded && st.sounded) {
      st.fixable = true;
      st.tooltext += "\nadd_smalltext|`3" + st.fixtext + "``|left|";
    }
    // Bleeding, site, dirt.
    st.dirt += st.bleeding + st.incisions;
    if (st.dirt > 10) st.dirt = 10;
    st.site -= Math.floor(st.dirt / 3);
    if (st.site < -25) st.site = -25;
    if (st.sleep === 0 && st.incisions > 0) st.bleeding += 1;
    if (st.bleeding > 4) st.bleeding = 4;
    // Temperature, fever.
    if (st.fever < 0) {
      if (st.fever > -0.06) st.fever = 0;
      else if (!st.antibs) st.fever = (st.fever - 3) / 2;
    } else if ((st.site <= 2 && st.bleeding > 0) || (st.site <= 4 && st.incisions > 0)) st.fever += 0.06;
    st.temp += st.fever;
    st.temp = Math.round(st.temp * 100) / 100;
    if (st.temp < 98.6) st.temp = 98.6;
    st.antibs = false;
    // Status, heart stopping.
    if ((st.sleep > 0 && rnd(100) < 5) || st.heart > 0) st.heart += 1;
    else st.sleep = Math.max(st.sleep - 1, 0);
    // Pulse.
    st.pulse -= st.bleeding + Math.min(st.incisions, 1);
    // Fail / success checks.
    if (st.pulse < 1 && st.endtext === "") st.endtext = "Your patient bled out!";
    else if (st.temp >= 111) st.endtext = "Your patient succumbed to infection!";
    else if (st.heart === 3) st.endtext = "You failed to resucicate your patient in time!";
    else if (st.sleep > 15) st.endtext = "You put your patient to sleep. Permanently!";
    else if (st.incisions === 0 && st.broken === 0 && st.shattered === 0 && st.fixed && st.bleeding === 0 && st.temp < 101) st.endtext = "success";

    if (st.s) st.tooltext = "`3" + st.tooltext + "``";
    else {
      st.tooltext = "`3[```4Skill Fail (" + (30 - Math.floor(sg.skill / 4)) + "%)```3] `6" + st.tooltext + "``";
      if (patient) OnConsoleMessage(patient, "[`4Skill Fail (" + (30 - Math.floor(skill / 4)) + "%)``] `6" + failText + "``");
    }
  }

  if (st.endtext === "") { showOperation(ctx, session, st); return; }
  finishSurgery(ctx, session, st);
}

function showOperation(ctx: ServerContext, session: PlayerSession, st: SurgeryRun): void {
  const a = session.account;
  // Diagnosed
  let diagnosed = "";
  if ((!st.sounded && !st.flu) || (!st.labworked && st.flu)) diagnosed = "`4The patient has not been diagnosed.``";
  else if (!st.fixable || st.flu || st.incneeded === 0) diagnosed = st.pretext;
  else if (!st.fixed) diagnosed = st.fixtext;
  else diagnosed = st.postext;
  // Pulse
  let pulse = "Pulse: ";
  if (st.pulse < 11) pulse += "`4Extremely Weak``";
  else if (st.pulse < 21) pulse += "`6Weak``";
  else if (st.pulse < 31) pulse += "`3Steady``";
  else pulse += "`2Strong``";
  // Status
  let status = "Status: ";
  if (st.heart > 0) status += "`4Heart stopped!``";
  else if (st.sleep === 0) status += (st.fixed ? "`3" : "`4") + "Awake``";
  else if (st.sleep < 3) status += "`6Coming to``";
  else status += "`2Unconcsious``";
  // Temp
  let temp = "Temp: ";
  const tempStr = st.temp.toFixed(1);
  if (st.temp < 100) temp += "`2" + tempStr + "``";
  else if (st.temp < 104) temp += "`3" + tempStr + "``";
  else if (st.temp < 106) temp += "`6" + tempStr + "``";
  else temp += "`4" + tempStr + "``";
  // Operation site
  let operation = "Operation site: ";
  if (st.site < -3) operation += "`4Unsanitary``";
  else if (st.site < -1) operation += "`6Unclean``";
  else if (st.site < 1) operation += "`3Not sanitized``";
  else operation += "`2Clean``";
  // Dirt
  let dirt = "";
  if (st.dirt === 10) dirt = "`4You can't see what you are doing!";
  else if (st.dirt > 4) dirt = "`6It is becoming hard to see your work.";
  // Incisions
  const incisions = "Incisions: " + (st.incisions === 0 ? "`2" : "`3") + st.incisions + "``";
  // Bones
  let bones = "";
  if (st.broken + st.shattered > 0 && st.sounded) {
    bones += "Bones: ";
    if (st.broken > 0) bones += (st.broken > 2 ? "`4" : "`6") + st.broken + " broken``";
    if (st.broken > 0 && st.shattered > 0) bones += ", ";
    if (st.shattered > 0) bones += (st.shattered > 2 ? "`4" : "`6") + st.shattered + " shattered``";
  }
  // Bleeding
  let bleeding = "";
  if (st.bleeding > 0) {
    bleeding += "Patient is ";
    if (st.bleeding === 1) bleeding += "losing blood `3slowly.``";
    else if (st.bleeding === 4) bleeding += "losing blood `4Extremely Fast!``";
    else bleeding += "losing blood `6losing blood!``";
  }
  // Fever
  let fever = "";
  if (st.fever > 0 && st.temp > 100) {
    fever += "Patient's fever is ";
    if (st.fever < 0.5) fever += "`3slowly rising.``";
    else if (st.fever > 2) fever += "`4climbing fast!``";
    else fever += "`6climbing!``";
  }
  // Special: heart stop and cut awake
  let heartStopped = "";
  if (st.heart === 1) heartStopped = "`4The patient's heart has stopped!``";
  else if (st.incisions > 0 && st.sleep === 0) heartStopped = "`4The patient screams and flails!``";

  st.available = [];
  let tools = "";
  for (const [id, label] of TOOL_BUTTONS) {
    if (toolAvailable(ctx, session, st, id)) {
      const have = id === 1296 ? 1 : countOf(a, id);
      tools += `\nadd_button_with_icon|tool${id}|\`$${label}\`\`|noflags|${id}|${have}|`;
      st.available.push(id);
    } else tools += "\nadd_button_with_icon|tool0||noflags|4320||";
  }

  const title = st.person === "" ? "Surg-E" : st.display;
  OnDialogRequest(
    session,
    "set_default_color|`o\nadd_label_with_icon|big|`w" + title + "``|left|18|\nadd_smalltext|" + diagnosed + "|left|\nadd_smalltext|" + pulse + "    " + status +
      "|left|\nadd_smalltext|" + temp + "    " + operation + "|left|" + (dirt !== "" ? "\nadd_smalltext|" + dirt + "|left|" : "") +
      "\nadd_smalltext|" + incisions + "    " + bones + "|left|" + (fever !== "" ? "\nadd_smalltext|" + fever + "|left|" : "") +
      (bleeding !== "" ? "\nadd_smalltext|" + bleeding + "|left|" : "") + "\nadd_spacer|small|" +
      (st.tooltext !== "" ? "\nadd_smalltext|" + st.tooltext + "|left|" : "") +
      (heartStopped !== "" ? "\nadd_spacer|small|\nadd_smalltext|" + heartStopped + "|left|" : "") +
      "\ntext_scaling_string|Defibrillator|" + tools + "\nadd_button_with_icon||END_LIST|noflags|0||\nadd_button|tool999|Give up!|noflags|0|0|\nend_dialog|surgery|||"
  );
}

// ------------------------------------------------------------------- finish

const PRIZES = [
  1258, 1268, 1264, 1266, 1262, 1260, 1270, 4318, 4314, 4308, 4310, 4316, 4312, 1242, 1244, 1246, 1248, 1282, 1284, 1286, 1290, 1292, 1288, 1294, 1256,
  1258, 1268, 1264, 1266, 1262, 1260, 1270, 4318, 4314, 4308, 4310, 4316, 4312, 1242, 1244, 1246, 1248, 1282, 1284, 1286, 1290, 1292, 1288, 1294, 1256,
  2586, 782, 3536, 764, 4176,
];
const FIVE_PACK = new Set([1294, 1288, 1292, 1258, 1268, 1264, 1266, 1262, 1260, 1270, 4318, 4314, 4308, 4310, 4316, 4312]);

function finishSurgery(ctx: ServerContext, session: PlayerSession, st: SurgeryRun): void {
  if (forcedSuccess(session, st)) ctx.consumeInventoryItem(session, 8536, 1, true, false);
  if (st.endtext !== "success") { endSurgery(ctx, session); return; }

  const acct = session.account;
  const sg = surgeon(acct);
  const world = session.world;
  const person = st.person, display = st.display, surgeryName = st.name, type = st.type;
  const patient = findPatient(session, st);
  st.started = false;

  if (sg.skill < 100) sg.skill++;
  if (person !== "") addSurgeryXp(ctx, session, 1);
  sg.done++;
  addLegendaryProgress(acct, "surgery", 1);

  // Angel of Mercy / Dr. Title quest chain.
  if (isEquipped(acct, 8448) && isEquipped(acct, 8550) && isEquipped(acct, 8444) && isEquipped(acct, 8442) && isEquipped(acct, 8446) && isEquipped(acct, 8450)) sg.su1++;
  if (sg.su1 >= 2000 && isEquipped(acct, 8552)) sg.su2++;
  if (sg.su1 >= 2000 && !sg.mercy) {
    if (ctx.giveInventoryItem(session, 8552, 1, true) > 0) {
      sg.mercy = true;
      sfx(session, "audio/piano_nice.wav");
      OnTalkBubble(session, session.netId, "You received `2Angel of Mercy's Wings`` for completing 2,000 Surgeries while wearing Blinking Set!", 0, true);
      OnConsoleMessage(session, "You received `2Dr.Title`` for completing 3,000 Surgeries while wearing Angel Of Mercy Wings!");
      fx(session, 46);
    } else {
      OnTalkBubble(session, session.netId, "You have finished Angel of Mercy quest, but your inventory is full! Clear inventory and complete another surgery.", 0, true);
    }
  }
  if (sg.su2 >= 3000 && !sg.drtitle) {
    sg.drtitle = true;
    sfx(session, "audio/piano_nice.wav");
    OnTalkBubble(session, session.netId, "You received `2Dr.Title`` for completing 3,000 Surgeries while wearing Angel Of Mercy Wings!", 0, true);
    OnConsoleMessage(session, "You received `2Dr.Title`` for completing 3,000 Surgeries while wearing Angel Of Mercy Wings!");
    fx(session, 46);
  }

  // Prize pool (World.h 7480-7523).
  let list = PRIZES.slice();
  const maladyType = [27, 21, 22, 19, 18, 28, 23, 26, 24, 25].includes(type);
  if (maladyType) list.push(8534);
  const prizeToPatient = list[rnd(list.length)];
  if (currentDailyEvent().name === "Surgery Day" && rnd(250) < 1) list = [4334, 4330, 4326, 4328, 4324, 10570];
  if (rnd(200) < 1) list.push(3172, 4322, 10774, 11770);
  if (rnd(450) < 1) list = [4322, 2976, 4080, 11872, 3790, 4990, 8954, 1506, 1274, 1252, 2992, 3172, 10092, 11224, 9000, 10112, 10094];
  if (rnd(2) < 1) {
    if (type === 27) list.push(8442);
    if (type === 21) list.push(8482);
    if (type === 22) list.push(8486);
    if (type === 19) list.push(8480);
    if (type === 18) { list.push(8478); if (rnd(3) < 1) list.push(8488, 8452, 8454); }
    if (type === 28 && rnd(10) < 1) list.push(8466, 8468, 8494);
    if (type === 23) { list.push(8444); if (rnd(3) < 1) list.push(8492); }
    if (type === 26) { list.push(8448); if (rnd(3) < 1) list.push(8474, 8476, 8498); }
    if (type === 24) { list.push(8450); if (rnd(3) < 1) list.push(8470, 8472, 8496); }
    if (type === 25) { list.push(8550); if (rnd(3) < 1) list.push(8458, 8456, 8490); }
  }
  if (rnd(5000) < 1) list = [8284];
  const item = list[rnd(list.length)];
  let got = 1;
  if (item === 1290) got = 10;
  if (FIVE_PACK.has(item)) got = 5;
  const itemName = nameOf(ctx, item);

  OnConsoleMessage(
    session,
    person === ""
      ? `Hey, somebody left ${got} ${itemName} in this patient last time they operated!`
      : `\`w${display}\`\`'s parents are so glad you saved their child that they give you ${got} ${itemName}!`
  );
  OnConsoleMessage(session, "`2YOU SAVED YOUR PATIENT!`");
  OnConsoleMessage(session, `You got ${got} \`2${itemName}\`\` and a \`3Caduceus\`\`!`);

  if (person !== "" && world) {
    const cureText = `\`7[\`\`${displayName(session)}\`\` \`2cured\`\` \`0${display}\`\` of ${surgeryName}\`7]\`\``;
    if (patient) {
      grant(ctx, patient, prizeToPatient, 1);
      OnConsoleMessage(patient, `You are healed! Celebrate your good health with 100 Gems and 1 ${nameOf(ctx, prizeToPatient)}!`);
      giveGems(patient, 100);
    }
    broadcastTalkBubble(world, session.netId, cureText, 0, false);
    broadcastConsoleMessage(world, cureText);
  }

  grant(ctx, session, item, got);
  if (ctx.giveInventoryItem(session, 4298, 1, true) === 0) {
    // 200 Caduceus fold into one Golden Caduceus.
    if (countOf(acct, 4298) >= 200) {
      if (ctx.giveInventoryItem(session, 4300, 1, true) > 0) ctx.consumeInventoryItem(session, 4298, 199, true, false);
    }
  }
  st.person = "";
  st.display = "";
  ctx.dirty = true;
  ctx.savePlayersNow();
}

export function endSurgery(ctx: ServerContext, session: PlayerSession): void {
  const st = runs.get(session);
  if (!st || !st.started) return;
  const world = session.world;
  const patient = findPatient(session, st);
  if (world) {
    const line = `\`7[\`\`\`w${displayName(session)}\`\` \`4failed to save\`\` ${st.display} from ${st.name}!\`7]\`\``;
    for (const viewer of world.peers) OnConsoleMessage(viewer, line);
  }
  if (patient) ctx.respawnPlayer(patient, false);
  OnConsoleMessage(session, "`4The patient has succumbed to infection.`` `4YOUR MEDICAL LICENSE IS REVOKED!``");
  OnConsoleMessage(session, "You are not allowed to perform surgery for a while! (`$Malpractice`` mod added, `$1 hour`` left)");
  if (st.type !== 30) {
    let seconds = 3600;
    if (currentDailyEvent().name === "Surgery Day") seconds = 900;
    const briefs = isEquipped(session.account, 3172);
    if (briefs) seconds = 0;
    if (isEquipped(session.account, 8954)) seconds = Math.floor(seconds * 0.75);
    addMod(ctx, session, "surg-malpractice", seconds);
    if (briefs) {
      OnConsoleMessage(session, "`2Your briefs have stunned the judge!``");
      OnTalkBubble(session, session.netId, "`2Your briefs have stunned the judge!``", 0, true);
      ctx.consumeInventoryItem(session, 3172, 1, true, false);
    }
  }
  st.person = "";
  st.started = false;
  ctx.dirty = true;
}

// ---------------------------------------------------------------- surgeon xp

function addSurgeryXp(ctx: ServerContext, session: PlayerSession, amount: number): void {
  const sg = surgeon(session.account);
  sg.xp += amount;
  const required = 10 * (sg.lvl * sg.lvl + 2);
  if (sg.xp >= required) {
    sg.lvl++;
    sg.xp -= required;
    giveGems(session, 500);
    const text = `${displayName(session)}\`\` Surgeon is now level ${sg.lvl}!`;
    const world = session.world;
    if (world) {
      broadcastTalkBubble(world, session.netId, text, 0, false);
      broadcastConsoleMessage(world, text);
      fx(session, 46);
    }
  }
}

// ---------------------------------------------------------- stats / rewards

const REWARD_LIST = [6900, 6982, 6212, 3172, 9068, 6912, 10836, 5142, 3130, 8284];
const rewardCount = (id: number): number => (id === 6212 ? 50 : id === 3172 || id === 6912 ? 25 : id === 10836 ? 100 : id === 5142 ? 5 : 1);
const rewardPrefix = (id: number): string => (id === 6212 ? "50" : id === 3172 || id === 6912 ? "25" : id === 10836 ? "100" : id === 5142 ? "5" : "");

export function openSurgeryRewards(ctx: ServerContext, session: PlayerSession): void {
  const sg = surgeon(session.account);
  let prize = "";
  for (let i = 0, lvl = 0; i < REWARD_LIST.length; i++) {
    lvl += 5;
    const id = REWARD_LIST[i];
    const head = `\nadd_smalltext|\`w#${i + 1}: Reach Surgeon Level ${lvl} to claim this reward:\`\`|left|`;
    const label = `${rewardPrefix(id)} ${nameOf(ctx, id)}\`\`|left|${id}|`;
    if (sg.claimed.includes(lvl)) prize += `${head}\nadd_label_with_icon|small|\`r(Unlocked) ${label}\nadd_spacer|small|`;
    else if (sg.lvl >= lvl) prize += `${head}\nadd_label_with_icon|small|\`w(Unlocked) ${label}\nadd_small_font_button|s_claimreward${i + 1}|Claim Reward|noflags|0|0|`;
    else prize += `${head}\nadd_label_with_icon|small|\`s(Locked) ${label}`;
  }
  OnDialogRequest(
    session,
    "set_default_color|`o\nadd_label_with_icon|big|Surgeon Rewards|left|7068|\nadd_spacer|small|\nadd_textbox|`9Surgery is a feature in Growtopia that allows players to perform various types of surgeries on other players using various tools. It was first introduced in the Growtopia General Hospital update on November 21, 2013.`` `2Surgery XP is only added if the surgery was performed on a real pacient.``|left|" +
      prize + "\nadd_player_info|`oSurgeon``|" + sg.lvl + "|" + sg.xp + "|" + 10 * (sg.lvl * sg.lvl + 2) + "|\nadd_spacer|small|\nend_dialog|worlds_list||Back|\nadd_quick_exit|\n"
  );
}

export function openSurgeryStats(ctx: ServerContext, session: PlayerSession): void {
  const sg = surgeon(session.account);
  OnDialogRequest(
    session,
    "set_default_color|`o\nadd_label_with_icon|big|`wSurgery Stats``|left|1270|\nadd_spacer|small|\nadd_textbox|`oSurgery Skill:`` `2" + sg.skill +
      "\nadd_spacer|small|\nadd_textbox|`oRoad to Angel of Mercy:`` `2" + sg.su1 + "/2000``    `oRoad to Dr.Title:`` `2" + sg.su2 +
      "/3000``|left|\nadd_spacer|small|\nadd_button|surgery_reward|View Surgery Rewards|noflags|0|0|\nadd_button|close|`wThanks!``|noflags|0|0|end_dialog|generic|||"
  );
}

function claimReward(ctx: ServerContext, session: PlayerSession, reward: number): void {
  if (!Number.isInteger(reward) || reward <= 0 || reward > REWARD_LIST.length) return;
  const sg = surgeon(session.account);
  const lvl = reward * 5;
  const id = REWARD_LIST[reward - 1];
  if (sg.claimed.includes(lvl) || sg.lvl < lvl) return;
  if (ctx.giveInventoryItem(session, id, rewardCount(id), true) <= 0) {
    OnTalkBubble(session, session.netId, "You have full inventory space!", 0, false);
    return;
  }
  sg.claimed.push(lvl);
  sfx(session, "audio/piano_nice.wav");
  OnTalkBubble(session, session.netId, "Congratulations! You have received your Surgeon Reward!", 0, false);
  fx(session, 198);
  ctx.dirty = true;
  ctx.savePlayersNow();
  openSurgeryRewards(ctx, session);
}

// ----------------------------------------------------------- dialog routing

/** Returns true when the dialog belonged to surgery. */
export function handleSurgeryDialogReturn(ctx: ServerContext, session: PlayerSession, dlg: string, kv: Record<string, string>): boolean {
  const name = dlg.toLowerCase();
  const button = (kv.buttonClicked || "").trim();
  if (name === "surgery") {
    const st = runs.get(session);
    if (!st || !st.started) return true;
    const m = /^tool(\d+)$/.exec(button);
    if (!m) return true;
    const tool = parseInt(m[1], 10);
    if (tool === 999) { endSurgery(ctx, session); return true; }
    if (tool === 0) { showOperation(ctx, session, st); return true; }
    loadSurgery(ctx, session, tool);
    return true;
  }
  if (name === "surge") {
    // Only the cancel label is echoed back; the Okay! button sends nothing.
    if (button === "Cancel") return true;
    const world = session.world;
    const x = session.lastWrenchX ?? -1, y = session.lastWrenchY ?? -1;
    const tile = world && x >= 0 && y >= 0 && x < world.width && y < world.height ? world.tiles[y * world.width + x] : undefined;
    if (!tile || (tile.fg !== 4296 && tile.fg !== 8558)) return true;
    setstats(ctx, session, rnd(30), "", nameOf(ctx, tile.fg));
    return true;
  }
  if (name === "worlds_list") {
    if (button === "surgery_reward") { openSurgeryRewards(ctx, session); return true; }
    if (button.startsWith("s_claimreward")) { claimReward(ctx, session, parseInt(button.slice("s_claimreward".length), 10)); return true; }
    return false;
  }
  if (name === "generic" && button === "surgery_reward") { openSurgeryRewards(ctx, session); return true; }
  return false;
}
