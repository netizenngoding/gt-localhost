const fs=require('fs');
// wrench.ts value import
let w=fs.readFileSync('server/action/wrench.ts','utf8');
if(!/^import \{ getClothingVector \}/m.test(w)){
  w=w.replace('import { isFrozen } from "./hazards";','import { isFrozen } from "./hazards";\nimport { getClothingVector } from "../database/peer";');
  fs.writeFileSync('server/action/wrench.ts',w);
  console.log('wrench value import', /^import \{ getClothingVector \}/m.test(w));
} else console.log('wrench value import present');
// dialog_return/index.ts
const p='server/action/dialog_return/index.ts';
let s=fs.readFileSync(p,'utf8');
const anchor='  if (dlg === "statsblock") {';
if(!s.includes('openWornClothes')){
  if(!s.includes(anchor)){console.log('statsblock anchor missing');process.exit(1);}
  const ins=['  if ((kv.buttonClicked || "") === "view_worn_clothes") {','    openWornClothes(ctx, session, kv);','    return;','  }','  if (dlg === "wrench_clothes") {','    // "Back" on the clothes list returns to the player wrench popup.','    handleWrenchPlayer(ctx, session, kv);','    return;','  }','  if (handleWorldExportDialogReturn(ctx, session, dlg, kv)) {','    return;','  }',''].join('\n');
  s=s.replace(anchor, ins+anchor);
  s='import { handleWrenchPlayer, openWornClothes } from "../wrench";\nimport { handleWorldExportDialogReturn } from "../../commands/world_file";\n'+s;
  fs.writeFileSync(p,s);
  console.log('index wired');
} else console.log('index already wired');