const fs = require('fs');
const bin = fs.readFileSync('C:/Users/User/Downloads/MagnoliaProxy/MagnoliaProxy/x64/Release/dump/world_TRADE.bin');
for (let off = 56; off <= 100; off++) {
  const b = bin[off];
  const ch = b >= 32 && b < 127 ? String.fromCharCode(b) : '.';
  let s = off.toString().padStart(3) + '  ' + b.toString(16).padStart(2, '0') + '  ' + ch;
  if (off >= 84 && off <= 100) s += '   ' + bin.subarray(off, off + 8).toString('hex');
  console.log(s);
}