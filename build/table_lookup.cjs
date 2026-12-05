const fs = require('fs');
const lines = fs.readFileSync('build/upstream.dis', 'utf8').split('\n');
const want = parseInt(process.argv[2], 10);
for (const l of lines) {
  const m = l.match(/^ \(elem \$\d+ \(i32\.const (\d+)\) (.*)$/);
  if (!m) continue;
  const base = parseInt(m[1], 10);
  const entries = m[2].trim().split(/\s+/);
  entries.forEach((e, i) => {
    if (base + i === want) console.log('table', want, '=', e);
  });
}
