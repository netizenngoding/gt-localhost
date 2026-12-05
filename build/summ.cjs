const q = require('./legendary.json');
const fs = require('fs');
const lines = q.map(x => [x.id, x.title, x.icon, x.dialog, x.steps.length, x.steps[x.steps.length-1].step].join(' | '));
fs.writeFileSync('build/legendary_summary.txt', lines.join('\n'));