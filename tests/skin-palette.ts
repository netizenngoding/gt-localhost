// Run: npx esbuild tests/skin-palette.ts --bundle --platform=node --format=cjs --outfile=/tmp/skin-palette.cjs && node /tmp/skin-palette.cjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadRanks } from '../server/ranks/registry';
loadRanks(fs.mkdtempSync(path.join(os.tmpdir(), 'skin-ranks-')));
import { patchClient } from '../server/client/patch-client';
import { ALLOWLISTED_SKIN_COLORS } from '../server/proton/packet';
import { canUseSkin } from '../server/progression/skin';

const PALETTE = [
  0x515c78ff, 0x637297ff, 0x798ab5ff, 0x8295c4ff, 0x97abe1ff, 0xaac4ffff, 0xb3cefeff,
  0xc8e6ffff, 0xa3ddb2ff, 0xc6c241ff, 0x2a4bd7ff, 0x2a8941ff, 0xd551a9ff, 0xf0f0f0ff,
  0xd37a3dff, 0xefcbb1ff, 0x0b94ffff, 0x412ba3ff,
];

function main(): void {
  for (const color of PALETTE) {
    assert.ok((ALLOWLISTED_SKIN_COLORS as readonly number[]).includes(color), `allowlist covers 0x${color.toString(16)}`);
    assert.ok(canUseSkin({} as any, color), `plain player can pick 0x${color.toString(16)}`);
  }
  assert.equal(canUseSkin({} as any, 0x000000ff), false, 'transparent black stays blocked');

  const upstream = fs.readFileSync(path.resolve('data/client/upstream.wasm'));
  const patched = patchClient(upstream, true, 'Autofill', 'MagnoliaPS', path.resolve('public', 'cache'));
  assert.ok(WebAssembly.validate(patched), 'patched client is a valid wasm module');
  assert.equal(patched.indexOf(Buffer.from('41ff8389ae7c2001200220032004200b1035', 'hex')), -1, 'stock palette entry replaced');
  const IMMEDIATES = [
    '41fff1f18a05', '41ffafca9b06', '41ffebaacc07', '41ff89d79478', '41ffc3afbd79', '41ffff93d67a', '41fffdbb9e7b',
    '41ffff9bc77c', '41ffe5f69e7a', '41ff8389b67c', '41ffafafd202', '41ff83a5d402', '41ffd3c6aa7d', '41ffe1c3877f',
    '41fffbe89b7d', '41ffe3aefe7e', '41ffffd3dc00', '41ffc7ae8904',
  ];
  for (const hex of IMMEDIATES) {
    assert.ok(patched.indexOf(Buffer.from(hex, 'hex')) !== -1, `patched client carries palette color ${hex}`);
  }
  console.log('PASS: client skin palette matches the 7/7/4 swatch grid and the server accepts every tone');
}
main();