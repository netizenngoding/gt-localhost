const fs=require('fs');
const b=fs.readFileSync('public/cache/interface/large/gui_wrench_auction.rttex');
console.log('len',b.length);
console.log(b.slice(0,64).toString('hex').replace(/(..)/g,'$1 '));
const i=b.indexOf('RTTEX');
console.log('RTTEX at',i);
console.log(b.slice(i,i+32).toString('hex').replace(/(..)/g,'$1 '));