const fs=require('fs'),zlib=require('zlib');
const raw=fs.readFileSync('public/cache/interface/large/gui_wrench_auction.rttex');
const t=zlib.inflateSync(raw.subarray(32));
const h=t.readInt32LE(8), w=t.readInt32LE(12), origH=t.readInt32LE(20), origW=t.readInt32LE(24);
const px=124;
let minX=1e9,minY=1e9,maxX=-1,maxY=-1;
for(let y=0;y<h;y++){const srcRow=h-1-y;for(let x=0;x<w;x++){const a=t[px+(srcRow*w+x)*4+3];if(a>10){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}}
console.log('atlas',w+'x'+h,'orig',origW+'x'+origH,'bbox',minX,minY,maxX,maxY);