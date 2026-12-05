const fs=require('fs');
const s=fs.readFileSync('server/database/context.ts','utf8');
const re1=/if \(!session\.invis\) \{\r?\n\s*session\.peer\.sendPacket\(0, makeVariantPacket\(\["OnPlayPositioned", "audio\/door_open\.wav"\]\), netId, doorDelay\), true\);\r?\n\s*\}/;
console.log('re1', re1.test(s));
const re2=/session\.x = x;\r?\n session\.y = y;\r?\n const netId = session\.netId;/;
console.log('re2', re2.test(s));
const i=s.indexOf('session.x = x;'); console.log(JSON.stringify(s.slice(i, i+120)));
