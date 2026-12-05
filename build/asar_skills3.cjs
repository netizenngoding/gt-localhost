const fs=require('fs');
const p='C:/Users/User/AppData/Local/Programs/deepai-code-desktop/resources/server.asar';
const b=fs.readFileSync(p);
for (const needle of ['AGENTS.md','.ccode','skillDirectories','skillsRoot','registerSkill']) {
  const n=Buffer.from(needle); const hits=[]; let i=b.indexOf(n);
  while(i>=0 && hits.length<2){ hits.push(i); i=b.indexOf(n,i+1); }
  console.log('=== '+needle+' hits='+hits.length+' at '+hits.join(','));
  for (const h of hits) { console.log(b.subarray(Math.max(0,h-350), h+250).toString('latin1').replace(/\u0000/g,' ')); console.log('...'); }
}