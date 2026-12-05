const fs=require('fs');
const p='server/action/dialog_return/index.ts';
let s=fs.readFileSync(p,'utf8');
s=s.replace('import { handleWorldExportDialogReturn } from "../../commands/world_file";\n','');
fs.writeFileSync(p,s);
console.log('removed stale import:', !s.includes('handleWorldExportDialogReturn'));