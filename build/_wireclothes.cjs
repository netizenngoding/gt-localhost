const fs=require('fs');
const p='server/action/dialog_return/index.ts';
let s=fs.readFileSync(p,'utf8');
if(!s.includes("openWornClothes")){
  const anchor='  if (handleWorldExportDialogReturn(ctx, session, dlg, kv)) {';
  const insert=[
    '  if ((kv.buttonClicked || "") === "view_worn_clothes") {',
    '    openWornClothes(ctx, session, kv);',
    '    return;',
    '  }',
    '  if (dlg === "wrench_clothes") {',
    '    // "Back" on the clothes list returns to the player wrench popup.',
    '    handleWrenchPlayer(ctx, session, kv);',
    '    return;',
    '  }',
    '',
    anchor,
  ].join('\n');
  if(!s.includes(anchor)){console.log('ANCHOR FAIL');process.exit(1);}
  s=s.replace(anchor, insert);
  const imp='import { handleWrenchPlayer, openWornClothes } from "../wrench";';
  const firstImport=s.indexOf('import ');
  s=s.slice(0,firstImport)+imp+'\n'+s.slice(firstImport);
  fs.writeFileSync(p,s);
  console.log('wired');
} else console.log('already wired');