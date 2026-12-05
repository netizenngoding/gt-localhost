const fs=require('fs'),zlib=require('zlib');
const p='C:/Users/User/.deepai-code/userdata/attachments/d1cd5349-5303-4b8e-a490-409f8902b969-bd6d4fcf-bde7-4bfc-b581-afa06283eab7-rttex.rttex';
const raw=fs.readFileSync(p);
console.log('size',raw.length,'magic',raw.subarray(0,6).toString('ascii'));
let t=raw;
if(raw.subarray(0,6).toString('ascii')==='RTPACK'){console.log('packed, decl',raw.readInt32LE(8),'actual',raw.length-32);t=zlib.inflateSync(raw.subarray(32));}
console.log('inner magic',t.subarray(0,6).toString('ascii'),'len',t.length);
const h=t.readInt32LE(8),w=t.readInt32LE(12),fmt=t.readInt32LE(16),oh=t.readInt32LE(20),ow=t.readInt32LE(24);
console.log('atlas',w+'x'+h,'orig',ow+'x'+oh,'fmt',fmt,'alpha',t[28],'expected px bytes',w*h*4,'have',t.length-124);