const fs = require('fs');
const lines = fs.readFileSync('logs/client.err.log', 'utf8').split(/\r?\n/).filter(Boolean);
for (const l of lines) {
  if (!l.startsWith('2026-11-30T07:08:')) continue;
  const i = l.indexOf('{'); if (i < 0) continue;
  let o; try { o = JSON.parse(l.slice(i)); } catch { continue; }
  if (o.kind !== 'error') continue;
  console.log('--- ' + l.slice(0, 24));
  for (const k of Object.keys(o)) console.log('  ' + k + ' = ' + String(o[k]).slice(0, 400));
}