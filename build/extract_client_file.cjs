// Extract a file from the split client.data package:
//   node build/extract_client_file.cjs /interface/large/x.rttex out.rttex
const fs = require('fs'), path = require('path');
const js = fs.readFileSync('public/MagnoliaClient-1.50.js', 'utf8');
const name = process.argv[2];
const key = 'filename:"' + name + '",start:';
const k = js.indexOf(key);
const m = k < 0 ? null : js.slice(k + key.length, k + key.length + 40).match(/^(\d+),end:(\d+)/);
if (!m) throw Error('not found ' + name);
const start = +m[1], end = +m[2], PART = 20971520, out = Buffer.alloc(end - start);
for (let o = start; o < end;) {
  const i = Math.floor(o / PART), off = o - i * PART, n = Math.min(end - o, PART - off);
  const fd = fs.openSync(path.join('data/client/parts', 'part-' + String(i).padStart(3, '0') + '.bin'), 'r');
  fs.readSync(fd, out, o - start, n, off);
  fs.closeSync(fd);
  o += n;
}
fs.writeFileSync(process.argv[3], out);
console.log(name, out.length, out.subarray(0, 6).toString());
