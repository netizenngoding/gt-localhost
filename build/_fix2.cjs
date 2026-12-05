const fs=require('fs');
// 1) wrench.ts import
let w=fs.readFileSync('server/action/wrench.ts','utf8');
if(!w.includes("database/peer")){
  const m=w.match(/^import \{ isFrozen \} from '\.\/hazards';$/m);
  if(!m){console.log('hazards import not found');} else {
    w=w.replace(m[0], m[0]+'\n'+'import { getClothingVector } from \'../database/peer\';');
    fs.writeFileSync('server/action/wrench.ts',w);
    console.log('wrench import added');
  }
} else console.log('wrench import present');
// 2) dialog_return/index.ts wiring
const p='server/action/dialog_return/index.ts';
let s=fs.readFileSync(p,'utf8');
if(!s.includes('openWornClothes')){
  const k=s.indexOf('handleWorldExportDialogReturn(ctx, session, dlg, kv)');
  if(k<0){console.log('wiring anchor missing');} else {
    const lineStart=s.lastIndexOf('\n',k)+1;
    const ins=['  if ((kv.buttonClicked || "") === "view_worn_clothes") {','    openWornClothes(ctx, session, kv);','    return;','  }','  if (dlg === "wrench_clothes") {','    // "Back" on the clothes list returns to the player wrench popup.','    handleWrenchPlayer(ctx, session, kv);','    return;','  }',''].join('\n');
    s=s.slice(0,lineStart)+ins+s.slice(lineStart);
    s='import { handleWrenchPlayer, openWornClothes } from "../wrench";\n'+s;
    fs.writeFileSync(p,s);
    console.log('dialog wiring added');
  }
} else console.log('dialog wiring present');