const fs=require('fs');
const p='server/action/wrench.ts';
let s=fs.readFileSync(p,'utf8');
// 1) drop the Role line
const roleLine='    .addSmallText(`\\`sRole: \\`w${rankLabel}\\`\\`\\`\\``)\n';
if(s.includes(roleLine)){ s=s.replace(roleLine,''); console.log('role removed'); }
else { console.log('role line pattern not found'); }
// 2) remember the last wrench target per session (embedded netID is not always echoed back)
if(!s.includes('lastWrenchTarget')){
  s=s.replace("export function handleWrenchPlayer(", "/** Embedded netID is not always echoed back to dialog returns, so remember the last target. */\nconst lastWrenchTarget = new WeakMap<PlayerSession, number>();\n\nexport function handleWrenchPlayer(");
  s=s.replace('  const targetNetId = parseInt((kv.netid || "0").trim(), 10);\n  if (!targetNetId) return;', '  let targetNetId = parseInt((kv.netid || kv.netId || "0").trim(), 10);\n  if (!targetNetId) targetNetId = lastWrenchTarget.get(session) || 0;\n  if (!targetNetId) return;');
  s=s.replace('  const alreadyFriend =', '  lastWrenchTarget.set(session, target.netId);\n  const alreadyFriend =');
  s=s.replace('  const netId = parseInt((kv.netid || kv.netId || "0").trim(), 10);', '  let netId = parseInt((kv.netid || kv.netId || "0").trim(), 10);\n  if (!netId) netId = lastWrenchTarget.get(session) || 0;');
  fs.writeFileSync(p,s);
  console.log('target tracking added', s.includes('lastWrenchTarget.set'));
} else console.log('target tracking present');