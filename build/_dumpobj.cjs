const fs = require('fs');
const bin = fs.readFileSync('C:/Users/User/Downloads/MagnoliaProxy/MagnoliaProxy/x64/Release/dump/world_TRADE.bin');
const start = 56872;
const count = bin.readUInt32LE(start);
const out = [];
for (let i = 0; i < count; i++) {
  const b = start + 8 + i * 16;
  out.push({ itemId: bin.readUInt16LE(b), x: Math.round(bin.readFloatLE(b + 2)), y: Math.round(bin.readFloatLE(b + 6)), cntWord: bin.readUInt16LE(b + 10), uid: bin.readUInt32LE(b + 12) });
}
console.log(JSON.stringify(out));
const tailOff = start + 8 + count * 16;
console.log('after objects', bin.subarray(tailOff, tailOff + 12).toString('hex'), 'size', bin.length);