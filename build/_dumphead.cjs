const fs = require('fs');
const bin = fs.readFileSync('C:/Users/User/Downloads/MagnoliaProxy/MagnoliaProxy/x64/Release/dump/world_TRADE.bin');
console.log('head', bin.subarray(0, 24).toString('hex'));
for (let off = 57384; off <= 57460; off += 4) {
  console.log(off, bin.subarray(off, off + 16).toString('hex'));
}