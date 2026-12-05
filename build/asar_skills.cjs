const fs=require('fs');
const p='C:/Users/User/AppData/Local/Programs/deepai-code-desktop/resources/server.asar';
const b=fs.readFileSync(p);
const needle=Buffer.from('Each root loads its own SKILL.md');
const i=b.indexOf(needle);
console.log('index',i);
if(i>0){console.log(b.subarray(Math.max(0,i-2500), i+1200).toString('latin1'));}