const fs = require('fs');
const lines = fs.readFileSync('logs/client.err.log', 'utf8').split(/\r?\n/).filter(Boolean);
const cut = new Date(Date.now() - 12 * 60000).toISOString().slice(0, 19);
const recent = lines.filter((l) => l.slice(0, 19) >= cut);
console.log('cut', cut, 'entries', recent.length);
const kinds = {};
const errs = [];
for (const l of recent) {
  let o; try { o = JSON.parse(l.slice(l.indexOf(' ') + 1)); } catch { continue; }
  kinds[o.kind] = (kinds[o.kind] || 0) + 1;
  if (o.kind === 'error') errs.push(o);
}
console.log('kinds', JSON.stringify(kinds));
console.log('oob', errs.filter((e) => String(e.detail).includes('out of bounds')).length);
for (const e of errs.slice(-2)) console.log('---', e.t, String(e.message).slice(0, 100), '\n', String(e.detail).slice(0, 600));