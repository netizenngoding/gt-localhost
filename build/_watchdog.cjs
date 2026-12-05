const http = require('http');
const fs = require('fs');
const WebSocket = require('ws');
const LOG = 'logs/hang-stack.txt';
function ping() {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port: 3000, path: '/', timeout: 4000 }, (res) => { res.resume(); resolve(true); });
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.on('error', () => resolve(false));
  });
}
function dump() {
  return new Promise((resolve) => {
    http.get('http://127.0.0.1:9229/json/list', (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        let list = [];
        try { list = JSON.parse(body); } catch { return resolve('no inspector json'); }
        if (!list.length) return resolve('no targets');
        const ws = new WebSocket(list[0].webSocketDebuggerUrl, { perMessageDeflate: false });
        const urls = new Map();
        let id = 0;
        const send = (method, params) => ws.send(JSON.stringify({ id: ++id, method, params }));
        ws.on('open', () => { send('Debugger.enable'); setTimeout(() => send('Debugger.pause'), 600); });
        ws.on('message', (raw) => {
          const msg = JSON.parse(String(raw));
          if (msg.method === 'Debugger.scriptParsed') urls.set(msg.params.scriptId, msg.params.url);
          if (msg.method === 'Debugger.paused') {
            const out = [];
            out.push('=== HANG STACK ' + new Date().toISOString() + ' reason=' + msg.params.reason + ' ===');
            for (const f of msg.params.callFrames.slice(0, 25)) {
              const u = urls.get(f.location.scriptId) || ('script#' + f.location.scriptId);
              out.push((f.functionName || '(anon)') + '  ' + u + ':' + (f.location.lineNumber + 1) + ':' + (f.location.columnNumber + 1));
            }
            fs.appendFileSync(LOG, out.join('\n') + '\n');
            try { send('Debugger.resume'); } catch {}
            ws.close();
            return resolve(out.join('\n'));
          }
        });
        ws.on('error', (e) => resolve('ws error ' + e.message));
        setTimeout(() => resolve('debugger timeout'), 20000);
      });
    }).on('error', (e) => resolve('inspector unreachable ' + e.message));
  });
}
let fails = 0, lastDump = 0;
setInterval(async () => {
  const ok = await ping();
  if (ok) { fails = 0; return; }
  fails++;
  if (fails < 2) return;
  if (Date.now() - lastDump < 60000) return;
  lastDump = Date.now();
  const res = await dump();
  fs.appendFileSync('logs/watchdog.log', new Date().toISOString() + ' hang detected -> ' + res.split('\n')[0] + '\n');
}, 2000);
console.log('watchdog up');