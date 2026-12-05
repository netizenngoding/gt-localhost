const fs = require('fs');
const lines = fs.readFileSync('logs/client.err.log', 'utf8').split(/\r?\n/).filter(Boolean);
console.log('total', lines.length);
for (const l of lines.slice(-5)) {
  const sp = l.indexOf(' ');
  let o; try { o = JSON.parse(l.slice(sp + 1)); } catch { console.log('RAW', l.slice(0, 160)); continue; }
  console.log('===', l.slice(0, 24), o.kind, '|', String(o.message).slice(0, 120));
  console.log(String(o.detail || '').slice(0, 1200));
}