const fs = require('fs'), zlib = require('zlib'), path = require('path');
const { createCanvas } = require(path.join(process.cwd(), 'node_modules', '@napi-rs', 'canvas'));
const raw = fs.readFileSync('public/cache/interface/large/gui_wrench_title.rttex');
console.log('rtpack magic:', raw.subarray(0,6).toString('ascii'), 'declared payload:', raw.readInt32LE(8), 'actual:', raw.length - 32);
const t = zlib.inflateSync(raw.subarray(32));
const h = t.readInt32LE(8), w = t.readInt32LE(12), fmt = t.readInt32LE(16), oh = t.readInt32LE(20), ow = t.readInt32LE(24);
console.log('magic:', t.subarray(0,6).toString('ascii'), 'atlas', w + 'x' + h, 'orig', ow + 'x' + oh, 'fmt', fmt, 'len', t.length);
const c = createCanvas(ow, oh); const ctx = c.getContext('2d');
const img = ctx.createImageData(ow, oh);
for (let y = 0; y < oh; y++) { const s = 124 + ((h - 1 - y) * w) * 4; const d = y * ow * 4; t.copy(img.data, d, s, s + ow * 4); }
ctx.putImageData(img, 0, 0);
fs.writeFileSync('build/title_banner_preview.png', c.toBuffer('image/png'));
console.log('preview written');