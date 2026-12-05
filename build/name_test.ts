import { loadRanks } from '../server/ranks/registry';
import { displayName } from '../server/ranks';
loadRanks(process.cwd());
function mk(over: any) {
  return { netId: 1, invis: false, world: null, peer: { sendPacket: () => {} },
    account: Object.assign({ name: 'Destructo', userId: 1019, rank: 'player', flag: 'id', progression: { level: 130 }, titles: { owned: [], active: [] } }, over) } as any;
}
const dr = { owned: ['doctor','legend'], active: ['doctor','legend'] };
console.log('owner+dr+legend     :', displayName(mk({ rank: 'owner', titles: dr })));
console.log('owner+dr+nick       :', displayName(mk({ rank: 'owner', nickname: 'Bob Smith', titles: dr })));
console.log('player+legend only  :', displayName(mk({ titles: { owned: ['legend'], active: ['legend'] } })));
console.log('player+no title     :', displayName(mk({})));
console.log('player+nick+dr      :', displayName(mk({ nickname: 'Bob', titles: dr })));