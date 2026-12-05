const http = require('http');
const WebSocket = require('ws');
http.get('http://127.0.0.1:9229/json/list', res => {
  let body='';
  res.on('data', c => body += c);
  res.on('end', () => {
    const list = JSON.parse(body);
    if (!list.length) { console.log('no targets'); process.exit(1); }
    const url = list[0].webSocketDebuggerUrl;
    const ws = new WebSocket(url, { perMessageDeflate: false });
    let id = 0;
    const send = (method, params) => ws.send(JSON.stringify({ id: ++id, method, params }));
    ws.on('open', () => { send('Debugger.enable'); setTimeout(() => send('Debugger.pause'), 400); });
    ws.on('message', raw => {
      const msg = JSON.parse(String(raw));
      if (msg.method === 'Debugger.paused') {
        console.log('PAUSED reason=' + msg.params.reason);
        for (const f of msg.params.callFrames.slice(0, 14)) {
          const loc = f.location;
          console.log(f.functionName + ' @ ' + (loc.scriptId) + ':' + (loc.lineNumber+1) + ':' + (loc.columnNumber+1));
        }
        ws.close(); process.exit(0);
      }
    });
    ws.on('error', e => { console.log('ws error ' + e.message); process.exit(1); });
    setTimeout(() => { console.log('timeout'); process.exit(1); }, 15000);
  });
});