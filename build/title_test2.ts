import { TITLES } from '../server/titles/catalog';
import { ownedTitleIds, titleDecoration, countryStateText } from '../server/titles/service';
const acct: any = { name: 'magnolia2', progression: { level: 130 }, titles: { owned: [], active: [] } };
console.log('titles:', TITLES.map(t => t.slot + ':' + t.label).join(' | '));
console.log('owned@130:', ownedTitleIds(acct).join(','));
acct.titles = { owned: ['doctor','legend','mentor'], active: ['doctor','legend','mentor'] };
console.log('deco doctor+legend:', JSON.stringify(titleDecoration(acct)));
console.log('country:', countryStateText(acct));
console.log('owned list order:', TITLES.map(t=>t.id).join(','));