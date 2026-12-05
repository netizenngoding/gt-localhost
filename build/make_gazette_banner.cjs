const fs = require('fs'), zlib = require('zlib'), path = require('path');
const { createCanvas, loadImage } = require(path.join(process.cwd(), 'node_modules', '@napi-rs', 'canvas'));

const dst = 'public/cache/interface/large/magnolia_gazette_banner.rttex';
const srcImg = 'C:/Users/User/.deepai-code/userdata/attachments/99da5a3b-950f-40d0-9cbc-28b67178b0b8-75d2f40e-6c99-44db-9194-da2afcd87a7b.jpg';
const stock = 'data/cache/interface/large/news_banner.rttex';
const PIX = 124;

// 1024x256: atlas width == image width, so every stride interpretation agrees
const W = 1024, H = 256;

const stockRaw = fs.readFileSync(stock);
const nat = zlib.inflateSync(stockRaw.subarray(32));

loadImage(srcImg).then((image) => {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;

  const hdr = Buffer.from(nat.subarray(0, PIX));
  hdr.writeInt32LE(H, 8);
  hdr.writeInt32LE(W, 12);
  hdr.writeInt32LE(5121, 16);
  hdr.writeInt32LE(H, 20);
  hdr.writeInt32LE(W, 24);

  const body = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) {
    const s = ((H - 1 - y) * W) * 4; // client stores rows bottom-up
    body.set(px.subarray(s, s + W * 4), y * W * 4);
  }

  const z = zlib.deflateSync(Buffer.concat([hdr, body]), { level: 9 });
  const outer = Buffer.from(stockRaw.subarray(0, 32));
  outer.writeUInt32LE(z.length, 8);
  fs.writeFileSync(dst, Buffer.concat([outer, z]));
  console.log('wrote', dst, fs.statSync(dst).size, 'bytes; atlas', W + 'x' + H);
});
