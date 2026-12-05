// Builds gui_wrench_record.rttex: the official wrench banner frame (taken from
// gui_wrench_auction, icon wiped) with a pixel-art camera and "Record" label in
// the same white + dark-teal shadow style as "Goals & Quests" / "Title".
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const { createCanvas, GlobalFonts } = require(path.join(process.cwd(), 'node_modules', '@napi-rs', 'canvas'));
GlobalFonts.registerFromPath('C:/Windows/Fonts/GOTHICB.TTF', 'GTGothic');

const AW = 512, AH = 512, W = 400, H = 260;
const ref = fs.readFileSync('public/cache/interface/large/gui_wrench_auction.rttex');
const inner = zlib.inflateSync(ref.subarray(32));
const header = Buffer.from(inner.subarray(0, 124));
const atlas = Buffer.from(inner.subarray(124, 124 + AW * AH * 4));
const at = (x, y) => ((AH - 1 - y) * AW + x) * 4; // rows are stored bottom-up

// 1) Base frame as an RGBA image (top-down).
const c = createCanvas(W, H), g = c.getContext('2d');
const img = g.createImageData(W, H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const s = at(x, y), d = (y * W + x) * 4;
  img.data[d] = atlas[s]; img.data[d + 1] = atlas[s + 1]; img.data[d + 2] = atlas[s + 2]; img.data[d + 3] = atlas[s + 3];
}
// 2) Wipe the Discord icon: the panel gradient is horizontal only, so every
// row between the top edge and the bottom band equals row 20 of the panel.
for (let y = 12; y <= 232; y++) for (let x = 17; x <= 382; x++) {
  const s = (20 * W + x) * 4, d = (y * W + x) * 4;
  for (let k = 0; k < 4; k++) img.data[d + k] = img.data[s + k];
}
g.putImageData(img, 0, 0);

// 3) Camera, drawn on a cell grid so it reads as pixel art like other banner icons.
const GW = 34, GH = 26, CELL = 4;
const grid = Array.from({ length: GH }, () => Array(GW).fill(null));
const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < GW && y < GH) grid[y][x] = col; };
const rect = (x0, y0, x1, y1, col) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, col); };
rect(5, 9, 28, 22, '#6b7380');          // body
rect(5, 9, 28, 10, '#9aa4b2');          // top light edge
rect(5, 21, 28, 22, '#4b525e');         // bottom shade
rect(9, 5, 15, 8, '#4b525e');           // viewfinder bump
rect(9, 5, 15, 5, '#6b7380');
rect(23, 11, 26, 13, '#e8303a');        // REC light
set(23, 11, '#ff9a9a');
const lens = (cx, cy) => {
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d <= 7.2) set(x, y, '#2f3540');
    if (d <= 5.9) set(x, y, '#c9d1db');
    if (d <= 4.7) set(x, y, '#1f5fa8');
    if (d <= 3.2) set(x, y, '#3f9be6');
  }
};
lens(16, 15.5);
set(14, 13, '#ffffff'); set(15, 13, '#ffffff'); set(14, 14, '#ffffff');
// Dark outline around everything drawn, then the white sticker border.
const filled = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && grid[y][x] && grid[y][x] !== '#ffffff_border';
const ring = (test, col) => {
  const add = [];
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (grid[y][x]) continue;
    let near = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && test(x + dx, y + dy)) near = true;
    if (near) add.push([x, y]);
  }
  for (const [x, y] of add) grid[y][x] = col;
};
ring(filled, '#1b1e26');
const isOutline = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && grid[y][x] === '#1b1e26';
ring(isOutline, '#ffffff');
const ox = Math.round(200 - (GW * CELL) / 2), oy = 40;
for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
  if (!grid[y][x]) continue;
  g.fillStyle = grid[y][x];
  g.fillRect(ox + x * CELL, oy + y * CELL, CELL, CELL);
}

// 4) Label: white with the dark teal drop shadow of the official banners.
g.font = '52px GTGothic';
g.textAlign = 'center';
g.textBaseline = 'alphabetic';
g.fillStyle = 'rgb(33,95,109)';
g.fillText('Record', 200, 218);
g.fillStyle = '#ffffff';
g.fillText('Record', 200, 214);

// 5) Back into the atlas (bottom-up rows) and pack exactly like the source file.
const out = g.getImageData(0, 0, W, H).data;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const s = (y * W + x) * 4, d = at(x, y);
  atlas[d] = out[s]; atlas[d + 1] = out[s + 1]; atlas[d + 2] = out[s + 2]; atlas[d + 3] = out[s + 3];
}
const payload = zlib.deflateSync(Buffer.concat([header, atlas]), { level: 9 });
const pack = Buffer.concat([Buffer.from(ref.subarray(0, 32)), payload]);
pack.writeInt32LE(payload.length, 8);
fs.writeFileSync('public/cache/interface/large/gui_wrench_record.rttex', pack);
fs.writeFileSync(process.argv[2] || 'build/record_banner_preview.png', c.toBuffer('image/png'));
console.log('wrote gui_wrench_record.rttex', pack.length, 'bytes');
