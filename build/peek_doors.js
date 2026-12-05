const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data_store/worlds.json','utf8'));
const list=Array.isArray(d)?d:(d.worlds||[]);
for(const w of list){
  if(w.name!=='STARTDS') continue;
  const W=w.width;
  for(const [x,y] of [[51,34],[50,29],[54,29],[61,25],[51,36],[49,36]]){
    const t=w.tiles[y*W+x];
    console.log(x+','+y, JSON.stringify(t));
  }
}
