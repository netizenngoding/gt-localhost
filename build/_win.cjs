const fs = require('fs');
const lines = fs.readFileSync('logs/client.err.log', 'utf8').split(/\r?\n/).filter(Boolean);
const out = [];
for (const l of lines) {
  const i = l.indexOf('{'); if (i < 0) continue;
  const ts = l.slice(0, 24);
  if (ts < '2026-11-30T08:55') continue;
  let o; try { o = JSON.parse(l.slice(i)); } catch { continue; }
  const d = String(o.detail || o.message || '').replace(/\s+/g, ' ').slice(0, 120);
  out.push(ts.slice(11, 19) + ' ' + o.kind + ' :: ' + d);
}
console.log(out.join('\n'));