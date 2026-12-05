const fs=require('fs');
const s=fs.readFileSync('gtps3_ref/World.h','utf8');
const i=s.indexOf('string open_ = (block_->open ? "1" : "0");');
const j=s.indexOf('p.Insert("set_default_color', i);
const k=s.indexOf('CreatePacket', j);
console.log(JSON.stringify(s.slice(j, k)).replace(/\\n/g,'\n'));
