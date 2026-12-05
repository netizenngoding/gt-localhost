const fs=require('fs');
const j=JSON.parse(fs.readFileSync('public/GameData/UI/rml-items.json','utf8'));
const arr=Array.isArray(j)?j:(j.items||Object.values(j));
console.log('count', arr.length);
for(const id of [858,756,6,1428,762,1682]){
  const it=Array.isArray(arr)?arr[id]:arr[String(id)];
  console.log(id, JSON.stringify(it).slice(0,200));
}
