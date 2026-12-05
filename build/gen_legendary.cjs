const fs = require('fs');
const q = JSON.parse(fs.readFileSync('build/legendary.json','utf8'));
const head = '/**\n * Legendary Wizard quest chains, generated 1:1 from ReuGT `World.h`\n * (`send_QuestView_*` -> `case N: quest_info / modify_inventory / quest_progress`).\n * Each chain has 20 steps; do not edit by hand.\n */\n\nexport interface LegendaryStep {\n  step: number;\n  text: string;\n  extra: string;\n  itemId: number | null;\n  count: number | null;\n  target: number | null;\n  deliverEmpty: string | null;\n  deliverReady: string | null;\n}\n\nexport interface LegendaryQuest {\n  id: string;\n  title: string;\n  icon: number;\n  dialog: string;\n  steps: LegendaryStep[];\n}\n\nexport const LEGENDARY_QUESTS: readonly LegendaryQuest[] = ';
const body = JSON.stringify(q.map(x => ({
  id: x.id,
  title: (x.title || '').trim(),
  icon: x.icon || 1790,
  dialog: x.dialog || 'legendary_wizard',
  steps: x.steps.map(s => ({
    step: s.step,
    text: s.text || '',
    extra: s.extra || '',
    itemId: s.itemId,
    count: s.count,
    target: s.target,
    deliverEmpty: s.deliverEmpty,
    deliverReady: s.deliverReady,
  })),
})), null, 1);
fs.writeFileSync('server/quests/legendary.ts', head + body + ';\n');
console.log('written', q.length);