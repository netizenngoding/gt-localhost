const fs = require('fs');
const { execSync } = require('child_process');

function loadSeg0() {
  const b = fs.readFileSync('data/client/upstream.wasm');
  function uleb(p) { let r = 0, s = 0; while (true) { const x = b[p++]; r |= (x & 0x7f) << s; if (!(x & 0x80)) break; s += 7; } return [r >>> 0, p]; }
  let p = 8, seg0 = null;
  while (p < b.length) {
    const id = b[p++];
    const [size, q] = uleb(p);
    const end = q + size;
    if (id === 11) {
      let [n, r] = uleb(q);
      for (let i = 0; i < n; i++) { r++; const [sz, rp2] = uleb(r); r = rp2; if (i === 0) seg0 = b.slice(r, r + sz); r += sz; }
    }
    p = end;
  }
  return seg0;
}

const seg0 = loadSeg0();
const needle = process.argv[2];
const off = seg0.indexOf(Buffer.from(needle));
if (off < 0) { console.log('not found in seg0'); process.exit(1); }
const addr = 1024 + off;
console.log('string', JSON.stringify(needle), 'addr', addr);
const lines = fs.readFileSync('build/upstream.dis', 'utf8').split('\n');
const hits = [];
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('(i32.const ' + addr + ')')) hits.push(i);
}
console.log('refs:', hits.length);
let lastFunc = '';
for (let i = 0; i < lines.length; i++) {
  const fm = lines[i].match(/^ \(func \$(\d+)/);
  if (fm) lastFunc = fm[1] + '@' + (i + 1);
  if (hits.includes(i)) console.log('line', i + 1, 'func', lastFunc);
}
