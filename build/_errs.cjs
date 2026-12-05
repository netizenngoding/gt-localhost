const fs = require('fs');
const lines = fs.readFileSync('logs/client.err.log', 'utf8').split(/\r?\n/).filter(Boolean);
const errs = [];
for (const l of lines) {
  const sp = l.indexOf(' ');
  if (sp < 0) continue;
  let o; try { o = JSON.parse(l.slice(sp + 1)); } catch { continue; }
  if (o.kind !== 'error') continue;
  const stack = String(o.detail || '').split('\n').slice(0, 3).join(' | ');
  errs.push(l.slice(0, 24) + ' ' + String(o.message).slice(0, 60) + ' :: ' + stack.slice(0, 160));
}
console.log('errors', errs.length);
for (const e of errs.slice(-6)) console.log(e);