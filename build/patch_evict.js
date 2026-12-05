const fs=require('fs');
const NL=String.fromCharCode(13,10);
const p='server/action/logon.ts';
let s=fs.readFileSync(p,'utf8');
const old=['  for (const existingSession of Array.from(ctx.sessions)) {',
  '    if (existingSession.account.userId === account.userId && existingSession.peer !== peer) {',
  '      ctx.leaveCurrentWorld(existingSession);',
  '      ctx.sessions.delete(existingSession);',
  '      liveSessions.delete(existingSession);',
  '      existingSession.peer.userData = null;',
  '      existingSession.peer.sendDisconnect();',
  '    }',
  '  }'].join(NL);
if(!s.includes(old)) throw new Error('logon eviction block missing');
const neu=['  // Reconnect safety: a reconnecting client can reuse the same ENet peer, so the old',
  '  // session has to be evicted even when the peer object is identical - otherwise its',
  '  // avatar stays in the world beside the new one as a second, unclothed twin.',
  '  for (const existingSession of Array.from(ctx.sessions)) {',
  '    if (existingSession.account.userId !== account.userId) continue;',
  '    ctx.leaveCurrentWorld(existingSession);',
  '    ctx.sessions.delete(existingSession);',
  '    liveSessions.delete(existingSession);',
  '    if (existingSession.peer !== peer) {',
  '      existingSession.peer.userData = null;',
  '      existingSession.peer.sendDisconnect();',
  '    }',
  '  }'].join(NL);
s=s.replace(old,neu);
fs.writeFileSync(p,s);
console.log('logon eviction fixed');
