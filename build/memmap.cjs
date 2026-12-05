const fs = require('fs');
function uleb(b, p) { let r = 0, s = 0; while (true) { const x = b[p++]; r |= (x & 0x7f) << s; if (!(x & 0x80)) break; s += 7; } return [r >>> 0, p]; }

// Build full static memory image: data segments + destinations from memory.init
function buildMemory() {
  const b = fs.readFileSync('data/client/upstream.wasm');
  const segs = [];
  let p = 8;
  while (p < b.length) {
    const id = b[p++]; const [size, q] = uleb(b, p); const end = q + size;
    if (id === 11) {
      let [n, r] = uleb(b, q);
      for (let i = 0; i < n; i++) { r++; const [sz, rp2] = uleb(b, r); r = rp2; segs.push(b.slice(r, r + sz)); r += sz; }
    }
    p = end;
  }
  const dis = fs.readFileSync('build/upstream.dis', 'utf8');
  const dests = [];
  const re = /\(memory\.init \$(\d+)\s*\n\s*\(i32\.const (\d+)\)/g;
  let m;
  while ((m = re.exec(dis))) dests[parseInt(m[1], 10)] = parseInt(m[2], 10);
  const regions = [];
  for (let i = 0; i < segs.length; i++) {
    if (dests[i] === undefined) { console.error('no dest for seg', i); continue; }
    regions.push({ base: dests[i], data: segs[i] });
  }
  return regions;
}

const regions = buildMemory();
function strAt(a, maxLen = 60) {
  for (const r of regions) {
    if (a >= r.base && a < r.base + r.data.length) {
      const o = a - r.base; let e = o;
      while (e < r.data.length && r.data[e] >= 32 && r.data[e] < 127) e++;
      if (e - o < 2 || e - o > maxLen) return null;
      return r.data.slice(o, e).toString();
    }
  }
  return null;
}
function addrOf(str) {
  const needle = Buffer.from(str);
  for (const r of regions) {
    const o = r.data.indexOf(needle);
    if (o >= 0) return r.base + o;
  }
  return -1;
}
module.exports = { strAt, addrOf, regions };

if (require.main === module) {
  const mode = process.argv[2];
  if (mode === 'addr') { console.log(addrOf(process.argv[3])); }
  else if (mode === 'str') { console.log(strAt(parseInt(process.argv[3], 10), 200)); }
  else if (mode === 'scan') {
    const startLine = parseInt(process.argv[3], 10), endLine = parseInt(process.argv[4], 10);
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
      if (process.argv[5]) fs.writeFileSync(process.argv[5], out.join('\n')); else console.log(out.join('\n'));
      console.error('done ' + out.length);
    });
  }
}
