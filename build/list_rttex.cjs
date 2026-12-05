// Lists rttex files packed in client.data with their pixel size, biggest first.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const js = fs.readFileSync('public/MagnoliaClient-1.50.js', 'utf8');
const re = /\{filename:"([^"]+\.rttex)",start:(\d+),end:(\d+)\}/g;
const PART = 20971520;
function read(start, end) {
  const out = Buffer.alloc(end - start);
  for (let o = start; o < end;) {
    const i = Math.floor(o / PART), off = o - i * PART, n = Math.min(end - o, PART - off);
    const fd = fs.openSync(path.join('data/client/parts', 'part-' + String(i).padStart(3, '0') + '.bin'), 'r');
    fs.readSync(fd, out, o - start, n, off); fs.closeSync(fd); o += n;
  }
  return out;
}
const all = []; let m;
while ((m = re.exec(js))) all.push({ f: m[1], s: +m[2], e: +m[3], size: +m[3] - +m[2] });
console.error('total rttex', all.length);
const filter = process.argv[2] ? new RegExp(process.argv[2]) : null;
const rows = all.filter(x => !filter || filter.test(x.f)).sort((a, b) => b.size - a.size).slice(0, +process.argv[3] || 60);
for (const r of rows) {
  let dim = '?';
  try {
    const b = read(r.s, Math.min(r.e, r.s + 4096 * 4));
    if (b.subarray(0, 6).toString() === 'RTPACK') {
      const inner = zlib.inflateSync(read(r.s, r.e).subarray(32));
      dim = inner.readInt32LE(24) + 'x' + inner.readInt32LE(20) + ' (atlas ' + inner.readInt32LE(12) + 'x' + inner.readInt32LE(8) + ')';
    } else if (b.subarray(0, 6).toString() === 'RTTXTR') dim = b.readInt32LE(24) + 'x' + b.readInt32LE(20) + ' raw';
  } catch (e) { dim = 'err'; }
  console.log(String(r.size).padStart(8), dim.padEnd(26), r.f);
}
