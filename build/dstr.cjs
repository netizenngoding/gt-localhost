const fs=require('fs');
const buf=fs.readFileSync('data/client/upstream.wasm');
for (const s of ['OnCountryState','maxLevel','euphoriaTitle','ttBadge','ccBadge','donor','master','gui_wrench_title','OnSetRoleSkinsAndTitles']) {
  console.log(s+' -> '+buf.includes(Buffer.from(s, 'utf8')));
}