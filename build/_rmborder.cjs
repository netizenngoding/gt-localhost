const fs=require('fs');
const p='server/action/wrench.ts';
let s=fs.readFileSync(p,'utf8');
const before=s;
s=s.replace('    .raw("set_border_color|112,86,191,255")\n','');
s=s.replace('    .raw("set_bg_color|43,34,74,200")\n','');
if(s===before) console.log('nothing removed');
fs.writeFileSync(p,s);
console.log('border left', s.includes('set_border_color'), 'bg left', s.includes('set_bg_color'));