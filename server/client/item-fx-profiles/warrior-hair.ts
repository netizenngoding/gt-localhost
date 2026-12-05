/**
 * Intergalactic Warrior Hair (item 6008) flame, ported 1:1 from the official Android client.
 *
 * Reverse-engineered from libgrowtopia.so (arm64, sha256 25082102...b7ad). VAs are file VAs.
 *
 * Trigger (avatar update, VA 0x10aa16c): while `clothing[7] == 6008` the avatar keeps its emitter
 * (VA 0x1862c6c) running with effect id 59 at `pos + offset`; the angle is 180 when facing left.
 * Emitter 59 emits 2 particles every frame. Effect 59 is a new-system particle (0x310 bytes, emit
 * VA 0x18674a4); its configuration is case 59 of init VA 0x18a4d74 (code at VA 0x18b6638).
 * Per particle `k` of an emit (`k` = 0, 1):
 *   sprite        particles.rttex cell (13,2) (the orange flame), centred, no flip
 *   colour        white (emitter colour 1,1,1)
 *   lifetime      0.75 s
 *   blend/alpha   1 in 3: blend 1 (SRC_ALPHA/ONE, additive) with alpha 0.5 -> 0; else blend 2
 *                 (premultiplied) with alpha 0.25 -> 0. Native renderer flag +0x5c is 1 at startup
 *                 (VA 0x1114fcc), so the sprite draw (VA 0x1193a8c) keeps blend 1 as additive.
 *   scale         (rand(.45,.55), rand(.45,.55)) -> (0, 1), linear over life
 *   rotation      rand(-75,-35) degrees, constant
 *   velocity      (r, -50) + (-(r + 37.5), -10) * age, r = rand(-50,-25)
 *   facing left   rotation, r and the x acceleration are mirrored
 *   spawn (k=0)   emitter + (rand(-12,12), rand(-36,-28)); drawn in the pass behind avatars
 *   spawn (k=1)   emitter + rotate((0,-1), th) * rand(10,14) + (0,-24), th = rand(-90,30) deg
 *                 (mirrored when facing left); drawn in the front pass
 */
import { Asm, F_COSF, F_SINF, ItemFxProfile, P_ALPHA, P_AX, P_AY, P_BACK, P_BLEND, P_ROT, P_VX, P_VY, P_X, P_Y, SpawnLocals } from "../item-fx";

export const warriorHair: ItemFxProfile = {
  name: "Intergalactic Warrior Hair",
  itemId: 6008,
  cell: [13, 2],
  lifetime: 0.75,
  perSpawn: 2,
  init(a: Asm, l: SpawnLocals) {
    const { p: P, k: K, left: LEFT, ex: EX, ey: EY, r: R, th: TH, m: M } = l;
    // 1 in 3: blend 1 with alpha 0.5, else blend 2 with alpha 0.25.
    a.rand(0, 3).f32(1).op(0x5d).ifElse(
      (x) => { x.puti(P, P_BLEND, (y) => y.i32(1)); x.putf(P, P_ALPHA, (y) => y.f32(0.5)); },
      (x) => { x.puti(P, P_BLEND, (y) => y.i32(2)); x.putf(P, P_ALPHA, (y) => y.f32(0.25)); },
    );
    a.putf(P, P_ROT, (x) => x.rand(-75, -35));
    a.rand(-50, -25).set(R);
    a.get(LEFT).ifElse(
      (x) => {
        x.putf(P, P_ROT, (y) => y.get(P).ldf(P_ROT).op(0x8c));
        x.putf(P, P_VX, (y) => y.get(R).op(0x8c));
        x.putf(P, P_AX, (y) => y.get(R).f32(37.5).op(0x92));
      },
      (x) => {
        x.putf(P, P_VX, (y) => y.get(R));
        x.putf(P, P_AX, (y) => y.get(R).f32(37.5).op(0x92).op(0x8c));
      },
    );
    a.putf(P, P_VY, (x) => x.f32(-50));
    a.putf(P, P_AY, (x) => x.f32(-10));
    a.get(K).ifElse(
      (x) => {
        // k = 1: rotate (0,-1) by th degrees, scale by rand(10,14), then add (0,-24).
        x.rand(-90, 30).set(TH);
        x.get(LEFT).ifThen((y) => y.get(TH).op(0x8c).set(TH));
        x.get(TH).f32(Math.PI / 180).op(0x94).set(TH);
        x.rand(10, 14).set(M);
        x.putf(P, P_X, (y) => y.get(EX).get(TH).call(F_SINF).get(M).op(0x94).op(0x92));
        x.putf(P, P_Y, (y) => y.get(EY).get(TH).call(F_COSF).get(M).op(0x94).op(0x93).f32(-24).op(0x92));
        x.puti(P, P_BACK, (y) => y.i32(0));
      },
      (x) => {
        x.putf(P, P_X, (y) => y.get(EX).rand(-12, 12).op(0x92));
        x.putf(P, P_Y, (y) => y.get(EY).rand(-36, -28).op(0x92));
        x.puti(P, P_BACK, (y) => y.i32(1));
      },
    );
  },
};
