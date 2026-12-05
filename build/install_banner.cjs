const fs=require('fs'),zlib=require('zlib'),path=require('path');
const {createCanvas}=require(path.join(process.cwd(),'node_modules','@napi-rs','canvas'));
const p='C:/Users/User/.deepai-code/userdata/attachments/d1cd5349-5303-4b8e-a490-409f8902b969-bd6d4fcf-bde7-4bfc-b581-afa06283eab7-rttex.rttex';
const raw=fs.readFileSync(p);
const t=zlib.inflateSync(raw.subarray(32));
const h=t.readInt32LE(8),w=t.readInt32LE(12),oh=t.readInt32LE(20),ow=t.readInt32LE(24);
const c=createCanvas(ow,oh),ctx=c.getContext('2d'),img=ctx.createImageData(ow,oh);
for(let y=0;y<oh;y++){const s=124+((h-1-y)*w)*4;t.copy(img.data,y*ow*4,s,s+ow*4);}
ctx.putImageData(img,0,0);
fs.writeFileSync('build/user_banner_preview.png',c.toBuffer('image/png'));
const dst='public/cache/interface/large/gui_wrench_title.rttex';
fs.writeFileSync(dst,raw);
console.log('installed',dst,fs.statSync(dst).size,'bytes');