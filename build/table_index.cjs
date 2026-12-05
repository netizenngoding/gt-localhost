const fs = require('fs');
const lines = fs.readFileSync('build/upstream.dis', 'utf8').split('\n');
const target = process.argv[2] || '3246';
let idx = 0;
let base = 0;
for (const l of lines) {
  const m = l.match(/^ \(elem \$\d+ \(i32\.const (\d+)\) (.*)$/);
  if (!m) continue;
  base = parseInt(m[1], 10);
  const entries = m[2].trim().split(/\s+/);
  entries.forEach((e, i) => {
    if (e === '$' + target) console.log('table index', base + i);
  });
}
const fm = lines.find(l => l.startsWith(' (func $' + target + ' '));
console.log('signature:', fm);
