const fs=require('fs');
function patch(p, fn){const s=fs.readFileSync(p,'utf8');const o=fn(s);if(o===s)throw new Error('no change '+p);fs.writeFileSync(p,o);console.log('patched',p);}

patch('server/gamePacket/tile_change_req.ts',(s)=>{
  const old=[
    '  // Right after entering/warping/respawning the avatar may sit on the door tile; the',
    '  // client fires an activation and the server would reload the world under the player.',
    '  if (session.doorGraceUntil && now < session.doorGraceUntil) return true;',
  ].join('\r\n');
  if (!s.includes(old)) throw new Error('grace block not found');
  const neu=[
    '  // Right after entering/warping/respawning the avatar sits on the white door and the',
    '  // client fires an activation; acting on it reloaded the world under the player.',
    '  if (tile.fg === 6 && session.doorGraceUntil && now < session.doorGraceUntil) return true;',
  ].join('\r\n');
  return s.replace(old, neu);
});

patch('server/gamePacket/tile_change_req.ts',(s)=>{
  const old=[
    '  if (!isPublic && !hasAccess) {',
    '    OnTalkBubble(session, session.netId, "The door is locked.", 0, true);',
    '    OnPlayPositioned(session, "audio/punch_locked.wav");',
    '    return true;',
    '  }',
  ].join('\r\n');
  if (!s.includes(old)) throw new Error('locked door block not found');
  const neu=[
    '  if (!isPublic && !hasAccess) {',
    '    OnTalkBubble(session, session.netId, "The door is locked.", 0, true);',
    '    OnPlayPositioned(session, "audio/punch_locked.wav");',
    '    // The client already showed its Entering world overlay for this door, so reply',
    '    // with the current state instead of leaving it waiting forever.',
    '    OnSetFreezeState(session, 0);',
    '    OnSetPos(session, session.x, session.y);',
    '    return true;',
    '  }',
  ].join('\r\n');
  return s.replace(old, neu);
});
