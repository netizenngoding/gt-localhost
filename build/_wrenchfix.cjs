const fs=require('fs');
const p='server/action/wrench.ts';
let s=fs.readFileSync(p,'utf8');
if(!s.includes("getClothingVector")) s=s.replace("import { isFrozen } from './hazards';", "import { isFrozen } from './hazards';\nimport { getClothingVector } from '../database/peer';");
const startMark='  // Dialog layout and button names follow the C++ player popup.';
const endMark='  dlg.addQuickExit();OnDialogRequest(session,dlg.endDialog("popup","","Continue"));\n}';
const a=s.indexOf(startMark), b=s.indexOf(endMark);
if(a<0||b<0){console.log('MARKER FAIL',a,b);process.exit(1);}
const NEW=[
"  // Player popup: border/bg colours, name banner, Role, Trade, the Battle Leash",
"  // line and the friend/clothes buttons. Gender, playtime and the guild block are",
"  // gone (requested layout).",
"  const level = progression(target.account).level;",
"  const rankLabel = hasPermission(target.account, \"debug\") ? \"Developer\"",
"    : hasPermission(target.account, \"moderate\") ? \"Moderator\" : \"Player\";",
"  const dlg = new DialogBuilder().embedData(\"netID\", target.netId)",
"    .raw(\"set_border_color|112,86,191,255\")",
"    .raw(\"set_bg_color|43,34,74,200\")",
"    .setDefaultColor(\"`o\")",
"    .addLabelWithIcon(\"big\", `\\`b${displayName(target)}\\`\\`\\`\\`\\`\\` \\`0(\\`\\`\\`2${level}\\`\\`\\`0)\\`\\``, 18)",
"    .addSmallText(`\\`sRole: \\`w${rankLabel}\\`\\`\\`\\``)",
"    .addSpacer(\"small\").addButton(\"trade\", \"`wTrade``\")",
"    .addTextbox(\"(No Battle Leash equipped)\");",
"  if(canWorldAct(session,target,world)) { dlg.addButton(\"kick\",\"`4Kick``\").addButton(\"pull\",\"`5Pull``\"); if(!hasPermission(target.account,\"moderate\"))dlg.addButton(\"worldban\",\"`4World Ban``\"); }",
"  if (hasPermission(session.account,\"moderate\") && target!==session && canModerate(session.account,target.account)) {",
"    if (!target.account.ridBanned) {",
"      dlg.addButton(\"ban_rid_public\",\"`4Public Ban RID``\");",
"      dlg.addButton(\"ban_rid_private\",\"`4Private Ban RID``\");",
"    }",
"    if (isFrozen(target)) dlg.addButton(\"freeze_cancel\",\"`oUnfreeze``\");",
"    else dlg.addButton(\"freeze_start\",\"`2Freeze``\");",
"    dlg.addButton(\"punish_view\",\"`5Punish/View``\");",
"  }",
"  const alreadyFriend = (session.account.friendIds||[]).includes(target.account.userId);",
"  if(!alreadyFriend) dlg.addButton(\"friend_add\",\"`wAdd as friend``\");",
"  if(alreadyFriend) {",
"    const fm = session.account.friendMeta?.[String(target.account.userId)];",
"    dlg.addButton(\"mute_player\", fm?.mute ? \"Unmute Player\" : \"Mute Player\");",
"    dlg.addButton(\"trade_block_player\", fm?.blockTrade ? \"Enable Trade\" : \"Disable Trade\");",
"  } else {",
"    dlg.addButton(\"ignore_player\", \"Ignore Player\");",
"  }",
"  dlg.addButton(\"view_worn_clothes\", \"`wView worn clothes``\");",
"  dlg.addQuickExit();OnDialogRequest(session,dlg.endDialog(\"popup\",\"\",\"Continue\"));",
"}",
].join('\n');
const add=[
"",
"/** \"View worn clothes\": the target's equipped items with their real icons. */",
"export function openWornClothes(ctx: ServerContext, session: PlayerSession, kv: Record<string, string>): boolean {",
"  const world = session.world;",
"  if (!world) return false;",
"  const netId = parseInt((kv.netid || kv.netId || \"0\").trim(), 10);",
"  const target = Array.from(world.peers).find((p) => p.netId === netId);",
"  if (!target) { OnConsoleMessage(session, \"`4Player not found!``\"); return false; }",
"  const worn = getClothingVector(target.account, ctx.itemsDb);",
"  const seen = new Set<number>();",
"  const dlg = new DialogBuilder().setDefaultColor(\"`o\")",
"    .addLabelWithIcon(\"big\", `\\`w\\`2${displayName(target)}\\`o's Clothes List\\`\\``, 1420)",
"    .addSpacer(\"small\");",
"  let shown = 0;",
"  for (const id of worn) {",
"    if (!id || seen.has(id)) continue;",
"    seen.add(id);",
"    const def = ctx.itemsDb.get(id);",
"    if (!def) continue;",
"    dlg.addLabelWithIcon(\"small\", `\\`o${def.name}\\`\\``, id);",
"    shown++;",
"  }",
"  if (shown === 0) dlg.addTextbox(\"`oNothing equipped.``\");",
"  dlg.embedData(\"netID\", netId).addSpacer(\"small\");",
"  OnDialogRequest(session, dlg.endDialog(\"wrench_clothes\", \"Back\", \"\"));",
"  return true;",
"}",
].join('\n');
s = s.slice(0,a) + NEW + s.slice(b + endMark.length);
s = s + '\n' + add + '\n';
fs.writeFileSync(p,s);
console.log('ok lines', s.split('\n').length);