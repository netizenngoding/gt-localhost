const fs=require('fs');
const players=JSON.parse(fs.readFileSync('data_store/players.json','utf8'));
const p=players.find(x=>/magnolia2/i.test(x.name||''));
if(!p){console.log('not found');process.exit(0);}
console.log(JSON.stringify({name:p.name,userId:p.userId,rank:p.rank,level:p.progression&&p.progression.level,titles:p.titles,flag:p.flag,pupilColor:p.pupilColor,eyeColor:p.eyeColor},null,1));