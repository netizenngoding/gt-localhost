const fs = require('fs');
const p = process.argv[2];
const src = fs.readFileSync(p, 'utf8').split(/\r?\n/);
const out = [];
let cur = null, step = null;
for (let i = 0; i < src.length; i++) {
  const line = src[i].trim();
  const m = line.match(/^void send_QuestView_(\w+)\(/);
  if (m) { cur = { id: m[1], title: null, icon: null, dialog: null, steps: [] }; out.push(cur); step = null; continue; }
  if (!cur) continue;
  if (/^void send_QuestView_/.test(line)) { cur = null; continue; }
  if (/^void [A-Za-z_]+\(/.test(line) && !/send_QuestView/.test(line)) { cur = null; continue; }
  const cm = line.match(/^case (\d+):/);
  if (cm) { step = { step: Number(cm[1]), text: null, extra: '', itemId: null, count: null, target: null, deliverEmpty: null, deliverReady: null, deliverFull: null }; cur.steps.push(step); continue; }
  const t = line.match(/add_label_with_icon\|big\|`\w([^`|]+)``\|left\|(\d+)\|/);
  if (t && !cur.title) { cur.title = t[1]; cur.icon = Number(t[2]); }
  const d = line.match(/end_dialog\|([^|]+)\|/);
  if (d && !cur.dialog) cur.dialog = d[1];
  if (!step) continue;
  let q = line.match(/^quest_info = "(.*)";$/);
  if (q) { step.text = q[1]; continue; }
  let e = line.match(/^extra = "(.*)";$/);
  if (e) { step.extra = e[1]; continue; }
  let mi = line.match(/modify_inventory\(p_, (\d+), adaBrp\);/);
  if (mi) { step.itemId = Number(mi[1]); continue; }
  let mc = line.match(/> (\d+)\) adaBrp = (\d+) - pInfo/);
  if (mc) { step.count = Number(mc[1]); continue; }
  let mt = line.match(/quest_progress >= (\d+)\)/);
  if (mt) { step.target = Number(mt[1]); continue; }
  let de = line.match(/^deliver = "(.*)";$/);
  if (de) { if (!step.deliverEmpty) step.deliverEmpty = de[1]; else if (!step.deliverReady) step.deliverReady = de[1]; continue; }
}
const clean = out.filter(q => q.id && q.steps.length > 0);
require('fs').writeFileSync(process.argv[3], JSON.stringify(clean));