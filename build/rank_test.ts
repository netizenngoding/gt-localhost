import { RANKS, rankOf, displayName } from '../server/ranks';
console.log('RANKS keys:', Object.keys(RANKS).join(','));
const session: any = { netId: 42, invis: false, account: { name: 'Magnolia2', userId: 1, flag: 'id', rank: 'player', progression: { level: 130 }, titles: { owned: ['doctor'], active: ['doctor'] } }, world: null, peer: { sendPacket: () => {} } };
console.log('rankOf:', rankOf(session.account));
console.log('name:', displayName(session));