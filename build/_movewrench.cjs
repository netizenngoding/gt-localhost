const fs=require('fs');
const p='server/action/dialog_return/index.ts';
let s=fs.readFileSync(p,'utf8');
const blk=['  if ((kv.buttonClicked || "") === "view_worn_clothes") {','    openWornClothes(ctx, session, kv);','    return;','  }','  if (dlg === "wrench_clothes") {','    // "Back" on the clothes list returns to the player wrench popup.','    handleWrenchPlayer(ctx, session, kv);','    return;','  }',''].join('\n');
if(s.includes(blk)){ s=s.replace(blk,''); console.log('old block removed'); }
const anchor='  const dlgLower = dlg.toLowerCase();\n';
if(!s.includes(anchor)){ console.log('ANCHOR MISSING'); process.exit(1); }
const moved=['  // Wrench popup buttons are handled before every other router so a sidebar/auction','  // handler cannot swallow them.','  if ((kv.buttonClicked || "") === "view_worn_clothes") {','    openWornClothes(ctx, session, kv);','    return;','  }','  if (dlgLower === "wrench_clothes") {','    // "Back" on the clothes list returns to the player wrench popup.','    handleWrenchPlayer(ctx, session, kv);','    return;','  }',''].join('\n');
s=s.replace(anchor, anchor+moved);
fs.writeFileSync(p,s);
console.log('moved early', s.indexOf('view_worn_clothes') < s.indexOf('handleRolesDialog'));