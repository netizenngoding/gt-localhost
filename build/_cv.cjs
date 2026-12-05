const fs=require('fs');
for (const f of ['public/MagnoliaClient-1.50.js','public/WebLoaderData/RTLoader.js']) {
  const t=fs.readFileSync(f,'utf8');
  for (const key of ['updateCanvasDimensions','setCanvasSize','clientWidth']) {
    let i=t.indexOf(key); if(i<0) continue;
    console.log('### '+f+' :: '+key+'\n'+t.slice(Math.max(0,i-260), i+520).replace(/\s+/g,' '));
  }
}