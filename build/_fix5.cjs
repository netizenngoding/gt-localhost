const fs=require('fs');
const p='server/action/dialog_return/index.ts';
let s=fs.readFileSync(p,'utf8');
const block=['  if (handleWorldExportDialogReturn(ctx, session, dlg, kv)) {','    return;','  }',''].join('\n');
if(s.includes(block)){ s=s.split(block).join(''); console.log('removed export block'); }
else {
  const i=s.indexOf('handleWorldExportDialogReturn(ctx, session, dlg, kv)');
  console.log('block not exact, idx', i);
  if(i>=0){ const st=s.lastIndexOf('  if (', i); let e=s.indexOf('  }', i); if(e>=0){ e=s.indexOf('\n', e)+1; s=s.slice(0,st)+s.slice(e); console.log('removed by index'); } }
}
fs.writeFileSync(p,s);
console.log('remaining refs', s.split('handleWorldExportDialogReturn').length-1);