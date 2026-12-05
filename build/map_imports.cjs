const fs = require('fs');
const s = fs.readFileSync('public/MagnoliaClient-1.50.js', 'utf8');
const i = s.indexOf('function assignWasmImports()');
const start = s.indexOf('{', i);
let depth = 0, j = start;
for (; j < s.length; j++) { if (s[j] === '{') depth++; else if (s[j] === '}') { depth--; if (!depth) break; } }
const obj = s.slice(start + 1, j);
const re = /(?:^|,)(["']?)([A-Za-z_$][\w$]*)\1:([^,]+)/g;
let m; const map = {};
while ((m = re.exec(obj))) map[m[2]] = m[3];
const lines = fs.readFileSync('build/upstream.dis', 'utf8').split('\n');
const out = [];
for (const l of lines) {
  const mm = l.match(/\(import "a" "([^"]+)" \(func \$(fimport\$\d+)(.*)$/);
  if (mm) out.push(mm[2] + ' field=' + mm[1] + ' js=' + map[mm[1]] + mm[3]);
}
fs.writeFileSync('build/imports_map.txt', out.join('\n'));
console.log(out.length + ' imports');
console.log(out.filter(x => /pthread_create|asm_const/.test(x)).join('\n'));
