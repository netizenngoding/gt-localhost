// Builds the in-game HUD recording button from the official social-portal
// (FRIENDS) button texture: same white rounded tile, cyan border and drop
// shadow, with the smiley replaced by a cyan movie camera and a red REC dot.
// Also builds the red minutes badge that sits on the button's corner.
//   node build/make_record_button.cjs   (after extract_client_file.cjs friend_button)
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const { createCanvas } = require(path.join(process.cwd(), 'node_modules', '@napi-rs', 'canvas'));

const ref = fs.readFileSync('build/friend_button.rttex');
const inner = zlib.inflateSync(ref.subarray(32));
const header = Buffer.from(inner.subarray(0, 124));
const AW = inner.readInt32LE(12), AH = inner.readInt32LE(8);
const W = inner.readInt32LE(24), H = inner.readInt32LE(20);
const src = inner.subarray(124, 124 + AW * AH * 4);
const at = (x, y) => ((AH - 1 - y) * AW + x) * 4; // rows are stored bottom-up

function pack(atlas, origW, origH, file) {
  const h = Buffer.from(header);
  h.writeInt32LE(origH, 20);
  h.writeInt32LE(origW, 24);
  const payload = zlib.deflateSync(Buffer.concat([h, atlas]), { level: 9 });
  const out = Buffer.concat([Buffer.from(ref.subarray(0, 32)), payload]);
  out.writeInt32LE(payload.length, 8);
  fs.writeFileSync(file, out);
  console.log('wrote', file, out.length, 'bytes');
}
function toAtlas(canvas, w, h) {
  const atlas = Buffer.alloc(AW * AH * 4);
  const d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = (y * w + x) * 4, o = at(x, y);
    atlas[o] = d[s]; atlas[o + 1] = d[s + 1]; atlas[o + 2] = d[s + 2]; atlas[o + 3] = d[s + 3];
  }
  return atlas;
}

// ---- Button --------------------------------------------------------------
const c = createCanvas(W, H), g = c.getContext('2d');
const img = g.createImageData(W, H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const s = at(x, y), d = (y * W + x) * 4;
  for (let k = 0; k < 4; k++) img.data[d + k] = src[s + k];
}
// Cyan-family pixels (the border and the face, including anti-aliased edges).
const px = (x, y) => (y * W + x) * 4;
const cyan = (x, y) => { const i = px(x, y), D = img.data; return D[i + 3] > 0 && D[i] < 250 && D[i + 2] > 200; };
// Flood the border ring from a known border pixel; every other cyan pixel is the face.
const border = new Uint8Array(W * H);
const stack = [[20, 69]];
while (stack.length) {
  const [x, y] = stack.pop();
  if (x < 0 || y < 0 || x >= W || y >= H || border[y * W + x] || !cyan(x, y)) continue;
  border[y * W + x] = 1;
  stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
}
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (cyan(x, y) && !border[y * W + x]) { const i = px(x, y); img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = 255; }
}
g.putImageData(img, 0, 0);

// Movie camera in the border's cyan, centred in the white tile (x 22..110, y 23..107).
const CY = 'rgb(111,211,248)';
g.translate(0, 7);
const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
g.fillStyle = CY;
rr(30, 46, 52, 40, 9); g.fill();                         // body
g.beginPath(); g.moveTo(80, 62); g.lineTo(102, 49); g.lineTo(102, 83); g.lineTo(80, 70); g.closePath(); g.fill(); // lens hood
g.beginPath(); g.arc(44, 38, 9, 0, Math.PI * 2); g.fill();   // reels
g.beginPath(); g.arc(66, 38, 9, 0, Math.PI * 2); g.fill();
g.fillStyle = '#ffffff';
g.beginPath(); g.arc(44, 38, 3.5, 0, Math.PI * 2); g.fill();
g.beginPath(); g.arc(66, 38, 3.5, 0, Math.PI * 2); g.fill();
// Red REC dot on the body.
g.fillStyle = '#ffffff';
g.beginPath(); g.arc(46, 66, 10, 0, Math.PI * 2); g.fill();
g.fillStyle = 'rgb(235,48,58)';
g.beginPath(); g.arc(46, 66, 7.5, 0, Math.PI * 2); g.fill();
g.fillStyle = 'rgb(255,150,150)';
g.beginPath(); g.arc(43.5, 63.5, 2.2, 0, Math.PI * 2); g.fill();

g.setTransform(1, 0, 0, 1, 0, 0);
pack(toAtlas(c, W, H), W, H, 'public/cache/interface/large/gui_record_button.rttex');
fs.writeFileSync('build/record_button_preview.png', c.toBuffer('image/png'));

// ---- Badge ---------------------------------------------------------------
const B = 64, bc = createCanvas(B, B), bg = bc.getContext('2d');
bg.fillStyle = 'rgba(0,0,0,0.45)';
bg.beginPath(); bg.arc(B / 2 + 2, B / 2 + 3, 28, 0, Math.PI * 2); bg.fill();
bg.fillStyle = '#ffffff';
bg.beginPath(); bg.arc(B / 2, B / 2, 29, 0, Math.PI * 2); bg.fill();
bg.fillStyle = 'rgb(235,48,58)';
bg.beginPath(); bg.arc(B / 2, B / 2, 24, 0, Math.PI * 2); bg.fill();
pack(toAtlas(bc, B, B), B, B, 'public/cache/interface/large/gui_record_badge.rttex');
fs.writeFileSync('build/record_badge_preview.png', bc.toBuffer('image/png'));
