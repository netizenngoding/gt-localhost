const fs=require('fs'),zlib=require('zlib');
const b=fs.readFileSync('public/cache/interface/large/gui_wrench_auction.rttex');
const out=zlib.inflateSync(b.slice(32));
console.log('inflated',out.length);
console.log(out.slice(0,48).toString('hex').replace(/(..)/g,'$1 '));
console.log('ascii:',out.slice(0,12).toString('latin1'));