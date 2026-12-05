// node build/rttex_sheet.cjs out.jpg cols cell name1 name2 ...  -> labelled contact sheet of rttex files
const fs = require('fs'), { createCanvas } = require('./../node_modules/@napi-rs/canvas');
const L = require('./rttex_lib.cjs');
const [out, cols, cell, ...names] = process.argv.slice(2);
const C = +cols, S = +cell, rows = Math.ceil(names.length / C);
const cv = createCanvas(C * S, rows * (S + 18)), g = cv.getContext('2d');
g.fillStyle = '#556'; g.fillRect(0, 0, cv.width, cv.height);
names.forEach((n, i) => {
  const x = (i % C) * S, y = Math.floor(i / C) * (S + 18);
  try {
    const t = L.decode(L.raw(n)); const c = createCanvas(t.W, t.H); const id = c.getContext('2d').createImageData(t.W, t.H); id.data.set(t.rgba); c.getContext('2d').putImageData(id, 0, 0);
    const w = t.oW || t.W, h = t.oH || t.H, k = Math.min(S / w, S / h);
    g.drawImage(c, 0, 0, w, h, x + (S - w * k) / 2, y + (S - h * k) / 2, w * k, h * k);
  } catch (e) { g.fillStyle = '#fff'; g.fillText('ERR ' + e.message, x + 4, y + 20); }
  g.fillStyle = '#000'; g.fillRect(x, y + S, S, 18); g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(n.split('/').pop().slice(0, 26), x + 3, y + S + 13);
});
fs.writeFileSync(out, cv.toBuffer('image/jpeg', 85));
