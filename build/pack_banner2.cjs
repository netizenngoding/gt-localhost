const fs = require('fs');
const zlib = require('zlib');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const js = fs.readFileSync('public/WebLoaderData/BrandingAssets.js', 'utf8');
const m = js.match(/^[^=]+=\s*(\{[\s\S]*\});?\s*$/);
const assets = JSON.parse(m[1]);
// Clean 124-byte RTTXTR header from the existing branded pack.
const old = Buffer.from(assets.banner, 'base64');
const oldRaw = zlib.inflateSync(old.subarray(32), { finishFlush: zlib.constants.Z_SYNC_FLUSH });
const hdr124 = oldRaw.subarray(0, 124);
const W = 1024, H = 256;
loadImage(fs.readFileSync(process.argv[2])).then((src) => {
  const cv = createCanvas(W, H);
  const x = cv.getContext('2d');
  x.drawImage(src, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data;
  const px = Buffer.alloc(W * H * 4);
  // Growtopia RTTEX: RGBA, stored bottom-up.
  for (let row = 0; row < H; row++) {
    const srcRow = H - 1 - row;
    for (let col = 0; col < W; col++) {
      const s = (srcRow * W + col) * 4;
      const t = (row * W + col) * 4;
      px[t] = d[s]; px[t+1] = d[s+1]; px[t+2] = d[s+2]; px[t+3] = d[s+3];
    }
  }
  const body = Buffer.concat([hdr124, px]);
  const comp = zlib.deflateSync(body, { level: 9 });
  const head = Buffer.alloc(32);
  head.write('RTPACK\0\0', 0, 'latin1');
  head.writeUInt32LE(comp.length, 8);
  head.writeUInt32LE(body.length, 12);
  head.writeUInt32LE(1, 16);
  const out = Buffer.concat([head, comp]);
  fs.writeFileSync('build/branding_banner_fixed.rttex', out);
  fs.writeFileSync('build/branding_banner_fixed.b64.txt', out.toString('base64'));
  // Simulate Growtopia's read path to prove orientation/order.
  const back = zlib.inflateSync(out.subarray(32), { finishFlush: zlib.constants.Z_SYNC_FLUSH });
  const bpx = back.subarray(back.length - W*H*4);
  const c2 = createCanvas(W, H);
  const x2 = c2.getContext('2d');
  const img = x2.createImageData(W, H);
  for (let row = 0; row < H; row++) { const sr = H - 1 - row; for (let c = 0; c < W; c++) { const s=(sr*W+c)*4, t=(row*W+c)*4; img.data[t]=bpx[s]; img.data[t+1]=bpx[s+1]; img.data[t+2]=bpx[s+2]; img.data[t+3]=bpx[s+3]; } }
  x2.putImageData(img, 0, 0);
  fs.writeFileSync('build/banner_roundtrip.png', c2.toBuffer('image/png'));
  console.log('rttex', out.length, 'hdr', [...head.subarray(8,20)].join(','));
});