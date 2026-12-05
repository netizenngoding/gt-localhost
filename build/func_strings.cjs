const fs = require('fs');
function uleb(b, p) { let r = 0, s = 0; while (true) { const x = b[p++]; r |= (x & 0x7f) << s; if (!(x & 0x80)) break; s += 7; } return [r >>> 0, p]; }
function seg0() {
  const b = fs.readFileSync('data/client/upstream.wasm');
  let p = 8, s0 = null;
  while (p < b.length) {
    const id = b[p++]; const [size, q] = uleb(b, p); const end = q + size;
    if (id === 11) { let [n, r] = uleb(b, q); for (let i = 0; i < n; i++) { r++; const [sz, rp2] = uleb(b, r); r = rp2; if (i === 0) s0 = b.slice(r, r + sz); r += sz; } }
    p = end;
  }
  return s0;
}
const s0 = seg0();
function strAt(a) {
  if (a < 1024 || a >= 1024 + s0.length) return null;
  const o = a - 1024; let e = o;
  while (e < s0.length && s0[e] >= 32 && s0[e] < 127) e++;
  if (e - o < 2 || e - o > 60) return null;
  return s0.slice(o, e).toString();
}
const startLine = parseInt(process.argv[2], 10);
const endLine = parseInt(process.argv[3], 10);
const rl = require('readline').createInterface({ input: fs.createReadStream('build/upstream.dis') });
let ln = 0; const out = [];
rl.on('line', l => {
  ln++;
  if (ln < startLine) return;
  if (ln > endLine) { rl.close(); return; }
  const m = l.match(/\(i32\.const (\d+)\)/);
  if (!m) return;
  const s = strAt(+m[1]);
  if (s) out.push(ln + ' ' + JSON.stringify(s));
});
rl.on('close', () => {
  const dest = process.argv[4];
  if (dest) fs.writeFileSync(dest, out.join('\n')); else console.log(out.join('\n'));
  console.error('done ' + out.length);
});
