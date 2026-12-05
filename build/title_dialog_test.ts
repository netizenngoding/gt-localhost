import { loadRanks } from '../server/ranks/registry';
import { openTitleDialog, handleTitleDialogReturn } from '../server/action/dialog_return/titles';
loadRanks(process.cwd());
const sent: string[] = [];
const session: any = {
  netId: 42, invis: false,
  account: { name: 'Magnolia2', userId: 1, flag: 'id', rank: 'player', progression: { level: 130 }, titles: { owned: ['doctor','legend','grow4good','tiktok','santa'], active: ['doctor'] } },
  peer: { sendPacket: (_c: number, b: Buffer) => { sent.push(String(b)); }, userData: null },
  world: null,
};
openTitleDialog(session);
console.log('dialog:', String(sent[0]).split('\n').join(' / '));
const ctx: any = { dirty: false, requestPlayersSave: () => console.log('save requested'), sessions: new Set([session]) };
handleTitleDialogReturn(ctx, session, { dialog_name: 'title_edit', '1': '0', '6': '1', '9': '1' });
console.log('titles now:', JSON.stringify(session.account.titles));
console.log('packets after submit:', sent.length);