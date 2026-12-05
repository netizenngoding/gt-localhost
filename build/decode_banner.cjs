const fs = require('fs');
const zlib = require('zlib');
const { createCanvas } = require('@napi-rs/canvas');
function decode(p, out) {
  const b = fs.readFileSync(p);
  let start = -1;
  for (let i = 12; i < 64; i++) if (b[i] === 0x78 && (b[i+1] === 0x9c || b[i+1] === 0x01)) { start = i; break; }
  const raw = zlib.inflateSync(b.subarray(start), { finishFlush: zlib.constants.Z_SYNC_FLUSH });
  const n = 512 * 512;
  const px = raw.subarray(raw.length - n * 4);
  const cv = createCanvas(512, 512);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(512, 512);
  for (let i = 0; i < n; i++) { img.data[i*4] = px[i*4+2]; img.data[i*4+1] = px[i*4+1]; img.data[i*4+2] = px[i*4]; img.data[i*4+3] = px[i*4+3]; }
  ctx.putImageData(img, 0, 0);
  fs.writeFileSync(out, cv.toBuffer('image/png'));
  return raw.length;
}
console.log('ours', decode('public/cache/interface/large/magnolia_gazette_banner.rttex', 'build/gazette_ours.png'));
console.log('native', decode('data/cache/interface/large/news_banner.rttex', 'build/gazette_native.png'));