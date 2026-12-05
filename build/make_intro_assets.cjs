// Copies the original Growtopia rttex (and sound) files the intro uses out of the
// packaged client.data into public/intro-assets/, byte for byte.
const fs = require('fs'), path = require('path');
const L = require('./rttex_lib.cjs');
const files = [
  '/interface/particle/star.rttex', '/interface/large/btn_logo_gt.rttex', '/game/gui_box_glow_yellow.rttex',
  '/game/bk_wglow.rttex', '/game/stars.rttex',
  '/game/bg_SP_globe.rttex', '/game/bg_FK_fg.rttex', '/game/bg_FK_bg.rttex', '/game/bg_NWM_castle.rttex',
  '/game/bg_NWM_bg.rttex', '/game/bg_pc_city.rttex', '/game/bg_pc_island.rttex', '/game/bg_acwm_laye03.rttex',
  '/game/bg_nb_layer3.rttex',
  '/audio/swoosh.wav', '/audio/magic.wav', '/audio/levelup.wav', '/audio/bigboom.wav', '/audio/boom.wav', '/audio/splash.wav',
];
const out = 'public/intro-assets';
let total = 0;
for (const f of files) {
  const dst = path.join(out, f.replace(/^\//, ''));
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const b = L.raw(f); fs.writeFileSync(dst, b); total += b.length;
  console.log(String(b.length).padStart(8), f);
}
console.log('total', (total / 1048576).toFixed(1), 'MB');
