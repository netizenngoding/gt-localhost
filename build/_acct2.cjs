const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data_store/players.json','utf8'));
const arr=Array.isArray(d)?d:(d.players||Object.values(d));
const a=arr.find(x=>x&&x.name==='magnolia2');
const g=arr.find(x=>x&&x.name==='PREVTEST1_137');
const pick=o=>({moderator:o.moderator,rank:o.rank,flag:o.flag,isGuest:o.isGuest,showLocation:o.showLocation,bgColor:o.bgColor,borderColor:o.borderColor,noteLen:(o.personalNote||'').length,billboard:o.billboard?Object.keys(o.billboard).length:0,mail:(o.mailbox||[]).length,friends:(o.friendIds||[]).length,inv:(o.inventory||[]).length,backpack:o.backpackSize,level:o.progression&&o.progression.level,gem:o.gems,spawnWorld:o.spawnWorld,recent0:(o.recentWorlds||[])[0],playmods:o.playmods,pendingFriends:(o.pendingFriendIds||[]).length,ignored:(o.ignoredIds||[]).length,discord:!!o.discordId});
console.log('magnolia2: '+JSON.stringify(pick(a)));
console.log('guest    : '+JSON.stringify(pick(g)));