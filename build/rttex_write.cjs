// Encodes RGBA pixels as a Growtopia RTPACK/RTTXTR texture (one mip, RGBA8,
// power-of-two atlas, rows stored bottom-up).
const zlib = require("zlib");

const pow2 = (n) => { let p = 1; while (p < n) p <<= 1; return p; };

function encodeRttex(rgba, w, h) {
  const AW = pow2(w), AH = pow2(h);
  const atlas = Buffer.alloc(AW * AH * 4);
  for (let y = 0; y < h; y++) {
    const src = y * w * 4;
    Buffer.from(rgba.buffer, rgba.byteOffset + src, w * 4).copy(atlas, (AH - 1 - y) * AW * 4);
  }
  const hd = Buffer.alloc(124);
  hd.write("RTTXTR", 0, "latin1");
  hd.writeInt32LE(AH, 8); hd.writeInt32LE(AW, 12);
  hd.writeInt32LE(5121, 16);            // GL_UNSIGNED_BYTE
  hd.writeInt32LE(h, 20); hd.writeInt32LE(w, 24);
  hd.writeInt32LE(1, 28); hd.writeInt32LE(1, 32);
  hd.writeInt32LE(AH, 100); hd.writeInt32LE(AW, 104); hd.writeInt32LE(atlas.length, 108);
  const inner = Buffer.concat([hd, atlas]);
  const payload = zlib.deflateSync(inner, { level: 9 });
  const pk = Buffer.alloc(32);
  pk.write("RTPACK", 0, "latin1");
  pk.writeInt32LE(payload.length, 8); pk.writeInt32LE(inner.length, 12);
  pk.writeUInt8(1, 16);                 // zlib
  return Buffer.concat([pk, payload]);
}

/** Encodes a @napi-rs/canvas Canvas. */
function canvasToRttex(canvas) {
  const d = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  return encodeRttex(Buffer.from(d.buffer, d.byteOffset, d.length), canvas.width, canvas.height);
}

module.exports = { encodeRttex, canvasToRttex };
