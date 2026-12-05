const fs = require('fs');
const good = JSON.parse(fs.readFileSync('build/world_TRADE_tiles.json', 'utf8')).tiles;
const bad = JSON.parse(fs.readFileSync('C:/Users/User/Downloads/MagnoliaProxy/MagnoliaProxy/x64/Release/worlds/TRADE.json', 'utf8'))[0].tiles;
let first = -1;
for (let i = 0; i < good.length; i++) { if (good[i].fg !== bad[i].fg || good[i].bg !== bad[i].bg) { first = i; break; } }
console.log('first divergent tile', first);
if (first >= 0) {
  for (let i = Math.max(0, first - 2); i < Math.min(good.length, first + 3); i++) {
    console.log(i, 'good', JSON.stringify(good[i]).slice(0, 120), '| bad', JSON.stringify({ fg: bad[i].fg, bg: bad[i].bg, p: bad[i].parentIndex, f: bad[i].flags, e: bad[i].extra && bad[i].extra.type }));
  }
}