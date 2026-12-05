const fs=require('fs');
const p='C:/Users/User/AppData/Local/Programs/deepai-code-desktop/resources/server.asar';
const b=fs.readFileSync(p);
for (const needle of ['diagnose-windows-sandbox-acl','skillsDirectory','"skills"','skills/']) {
  const n=Buffer.from(needle); let i=b.indexOf(n), count=0;
  console.log('=== '+needle+' first='+i);
  while(i>=0 && count<3){ console.log('--- @'+i+' ---'); console.log(b.subarray(Math.max(0,i-600), i+400).toString('latin1')); i=b.indexOf(n,i+1); count++; }
}