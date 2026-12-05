const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const { createCanvas } = require(path.join(process.cwd(), 'node_modules', '@napi-rs', 'canvas'));

const W = 400, H = 260, AW = 512, AH = 512;

function draw() {
  const c = createCanvas(W, H);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#243b63');
  grad.addColorStop(0.55, '#16233c');
  grad.addColorStop(1, '#0d1526');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // soft diagonal sheen
  g.save();
  g.globalAlpha = 0.10;
  g.fillStyle = '#ffffff';
  for (let i = -H; i < W; i += 26) {
    g.beginPath();
    g.moveTo(i, H);
    g.lineTo(i + 12, H);
    g.lineTo(i + 12 + H, 0);
    g.lineTo(i + H, 0);
    g.closePath();
    g.fill();
  }
  g.restore();

  // gold frame
  g.strokeStyle = '#c9a557';
  g.lineWidth = 5;
  g.strokeRect(6, 6, W - 12, H - 12);
  g.strokeStyle = 'rgba(255,235,180,0.35)';
  g.lineWidth = 2;
  g.strokeRect(14, 14, W - 28, H - 28);

  // title text
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 74px Arial';
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillText('TITLE', W / 2 + 3, H / 2 - 19);
  const tg = g.createLinearGradient(0, H / 2 - 60, 0, H / 2 + 40);
  tg.addColorStop(0, '#fff6d6');
  tg.addColorStop(1, '#e2b455');
  g.fillStyle = tg;
  g.fillText('TITLE', W / 2, H / 2 - 22);

  // divider + subtitle
  g.strokeStyle = 'rgba(201,165,87,0.75)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(110, H / 2 + 42);
  g.lineTo(W - 110, H / 2 + 42);
  g.stroke();
  g.font = 'bold 22px Arial';
  g.fillStyle = '#9fb6d8';
  g.fillText('SELECT BADGE', W / 2, H / 2 + 74);
  return g.getImageData(0, 0, W, H).data;
}

const design = draw();
const atlas = Buffer.alloc(AW * AH * 4, 0);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const s = (y * W + x) * 4;
    const realRow = y;
    const storedRow = AH - 1 - realRow;
    const d = (storedRow * AW + x) * 4;
    atlas[d] = design[s];
    atlas[d + 1] = design[s + 1];
    atlas[d + 2] = design[s + 2];
    atlas[d + 3] = design[s + 3];
  }
}

const ref = fs.readFileSync('public/cache/interface/large/gui_wrench_auction.rttex');
const refInner = zlib.inflateSync(ref.subarray(32));
const header = Buffer.from(refInner.subarray(0, 124)); // real RTTEX header (124 bytes)
header.writeInt32LE(AH, 8);
header.writeInt32LE(AW, 12);
header.writeInt32LE(5121, 16);
header.writeInt32LE(H, 20);
header.writeInt32LE(W, 24);
header[28] = 1;

const payload = zlib.deflateSync(Buffer.concat([header, atlas]), { level: 9 });
const pack = Buffer.concat([Buffer.from(ref.subarray(0, 32)), payload]);
pack.writeInt32LE(payload.length, 8);
const out = 'public/cache/interface/large/gui_wrench_title.rttex';
fs.writeFileSync(out, pack);
console.log('wrote', out, pack.length, 'bytes; payload', payload.length);