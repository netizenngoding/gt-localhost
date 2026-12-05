const fs = require('fs');
const lines = fs.readFileSync('logs/client.err.log','utf8').split(/\r?\n/).filter(Boolean);
for (const l of lines) {
  const ts = l.slice(0,24);
  if (ts < '2026-11-30T07:52:30' || ts > '2026-11-30T07:56:30') continue;
  const i = l.indexOf('{'); if (i<0) continue;
  let o; try { o = JSON.parse(l.slice(i)); } catch { continue; }
  console.log(ts.slice(11,23) + ' ' + o.kind + ' :: ' + String(o.message||'').slice(0,60) + ' || ' + String(o.detail||'').replace(/\s+/g,' ').slice(0,150));
}