const fs=require('fs');
const p='public/index.html';
const lines=fs.readFileSync(p,'utf8').split('\n');
const marker=lines.findIndex(l=>l.includes('GT lays its menus out at fixed pixel positions'));
if(marker<0){console.log('marker not found');process.exit(1);}
let start=marker; while(start>0 && !/^\s*<script>\s*$/.test(lines[start])) start--;
let end=marker; while(end<lines.length-1 && !/^\s*<\/script>\s*$/.test(lines[end])) end++;
console.log('removing lines '+(start+1)+'..'+(end+1)+' ('+(end-start+1)+' lines)');
console.log('first: '+lines[start]+' | last: '+lines[end]);
lines.splice(start, end-start+1);
fs.writeFileSync(p, lines.join('\n'));
console.log('done');