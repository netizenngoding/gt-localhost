// Reads rttex files straight out of the packaged client.data and decodes them.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const js = fs.readFileSync('public/MagnoliaClient-1.50.js', 'utf8');
const PART = 20971520;
const index = new Map();
{ const re = /\{filename:"([^"]+)",start:(\d+),end:(\d+)\}/g; let m; while ((m = re.exec(js))) index.set(m[1], [+m[2], +m[3]]); }
function readRange(s, e) {
  const out = Buffer.alloc(e - s);
  for (let o = s; o < e;) {
    const i = Math.floor(o / PART), off = o - i * PART, n = Math.min(e - o, PART - off);
    const fd = fs.openSync(path.join('data/client/parts', 'part-' + String(i).padStart(3, '0') + '.bin'), 'r');
    fs.readSync(fd, out, o - s, n, off); fs.closeSync(fd); o += n;
  }
  return out;
}
function raw(name) { const r = index.get(name); if (!r) throw Error('not packaged: ' + name); return readRange(r[0], r[1]); }
function decode(buf) {
  let inner = buf;
  if (buf.subarray(0, 6).toString() === 'RTPACK') inner = zlib.inflateSync(buf.subarray(32));
  if (inner.subarray(0, 6).toString() !== 'RTTXTR') throw Error('not rttex');
  const H = inner.readInt32LE(8), W = inner.readInt32LE(12), oH = inner.readInt32LE(20), oW = inner.readInt32LE(24);
  const bpp = (inner.length - 124) / (W * H);
  const px = inner.subarray(124);
  const rgba = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = ((H - 1 - y) * W + x) * bpp, d = (y * W + x) * 4;
    rgba[d] = px[s]; rgba[d + 1] = px[s + 1]; rgba[d + 2] = px[s + 2]; rgba[d + 3] = bpp === 4 ? px[s + 3] : 255;
  }
  return { W, H, oW, oH, bpp, rgba };
}
module.exports = { index, raw, decode };
