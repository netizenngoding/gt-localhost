/**
 * Generic item-effect patcher for the pinned WASM client.
 *
 * An item effect is an `ItemFxProfile` (see ./item-fx-profiles). This module owns everything the
 * effects share: the particle pool, a spawn dispatcher run from the avatar update ($1637), and one
 * per-frame update + draw run by the world renderer ($4721) in two passes (behind avatars, then in
 * front). A profile only says which particles one spawn writes and how they look.
 *
 * Function indices are defined-function indices (as in build/upstream.dis); absolute index =
 * function imports + defined index.
 */

export const POOL_SIZE = 1024;
export const STRIDE = 68;

// Client functions (defined indices).
export const F_DRAW_SPRITE = 14;     // (cam, tex, fx, fy, *pos, *scale, align, color, rot, *origin, flipX, flipY)
export const F_RAND = 3;             // (f32 lo, f32 hi) -> f32 uniform
export const F_APP = 4;              // () -> app; app+488 = frame delta in ms
export const F_CAMERA = 7;           // () -> renderer/camera passed to $14
export const F_SINF = 19;
export const F_COSF = 25;
export const F_MALLOC = 117;
export const F_OLD_PARTICLE_DRAW = 1115;
export const F_AVATAR_UPDATE = 1637;
export const F_WORLD_RENDER = 4721;

// Particle record layout (STRIDE bytes per particle).
export const P_ACTIVE = 0, P_AGE = 4, P_X = 8, P_Y = 12, P_VX = 16, P_AX = 20, P_ROT = 24,
  P_SX = 28, P_SY = 32, P_ALPHA = 36, P_BLEND = 40, P_BACK = 44, P_VY = 48, P_AY = 52,
  P_LIFE = 56, P_CX = 60, P_CY = 64;

/** Locals of the spawn function that a profile may use (indices into the function's locals). */
export interface SpawnLocals {
  p: number;     // particle pointer
  k: number;     // index of this particle within the spawn
  left: number; // 1 when the avatar faces left
  ex: number;   // emitter x (f32)
  ey: number;   // emitter y (f32)
  r: number;    // scratch f32
  th: number;   // scratch f32
  m: number;    // scratch f32
}

/**
 * One item effect. `init` runs once per particle of a spawn, after the engine has set the common
 * fields (active, age, scale, lifetime, sprite cell). It must set blend, alpha, rotation, velocity,
 * acceleration, position and P_BACK (1 = drawn in the back pass, behind avatars).
 */
export interface ItemFxProfile {
  name: string;
  /** Value of avatar clothing[7] that turns the effect on. Must be unique across profiles. */
  itemId: number;
  /** Sprite cell (x, y) in particles.rttex. */
  cell: [number, number];
  /** Seconds a particle lives. */
  lifetime: number;
  /** Particles written per spawn (per avatar, per frame). */
  perSpawn: number;
  init(a: Asm, l: SpawnLocals): void;
}

export type Section = { id: number; payload: Buffer };
export type Sig = { params: number[]; results: number[] };

export function readUleb(buf: Uint8Array, pos: number): [number, number] {
  let val = 0;
  let shift = 0;
  while (true) {
    const b = buf[pos++];
    val |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) return [val >>> 0, pos];
    shift += 7;
  }
}

export function uleb(val: number): number[] {
  const out: number[] = [];
  let v = val >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    out.push(b);
  } while (v !== 0);
  return out;
}

export function sleb(val: number): number[] {
  const out: number[] = [];
  let v = val | 0;
  while (true) {
    const b = v & 0x7f;
    v >>= 7;
    const done = (v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0);
    out.push(done ? b : b | 0x80);
    if (done) return out;
  }
}

export function f32(v: number): number[] {
  const b = Buffer.alloc(4);
  b.writeFloatLE(v, 0);
  return [...b];
}

function splitSections(wasm: Buffer): Section[] {
  const sections: Section[] = [];
  let pos = 8;
  while (pos < wasm.length) {
    const id = wasm[pos++];
    const [len, body] = readUleb(wasm, pos);
    sections.push({ id, payload: wasm.subarray(body, body + len) });
    pos = body + len;
  }
  return sections;
}

function joinSections(header: Buffer, sections: Section[]): Buffer {
  const parts: Buffer[] = [header];
  for (const s of sections) parts.push(Buffer.from([s.id, ...uleb(s.payload.length)]), s.payload);
  return Buffer.concat(parts);
}

/** Counts imported functions and imported globals. */
function countImports(sec: Buffer): { funcs: number; globals: number } {
  let [count, p] = readUleb(sec, 0);
  let funcs = 0, globals = 0;
  for (let i = 0; i < count; i++) {
    let n: number;
    [n, p] = readUleb(sec, p); p += n;
    [n, p] = readUleb(sec, p); p += n;
    const kind = sec[p++];
    if (kind === 0) { [, p] = readUleb(sec, p); funcs++; }
    else if (kind === 1) { p++; const [flags, q] = readUleb(sec, p); [, p] = readUleb(sec, q); if (flags & 1) [, p] = readUleb(sec, p); }
    else if (kind === 2) { const [flags, q] = readUleb(sec, p); [, p] = readUleb(sec, q); if (flags & 1) [, p] = readUleb(sec, p); }
    else if (kind === 3) { p += 2; globals++; }
    else throw new Error("Item FX: unknown import kind");
  }
  return { funcs, globals };
}

function readTypes(sec: Buffer): Sig[] {
  let [count, p] = readUleb(sec, 0);
  const types: Sig[] = [];
  for (let i = 0; i < count; i++) {
    if (sec[p++] !== 0x60) throw new Error("Item FX: unexpected type form");
    let n: number;
    [n, p] = readUleb(sec, p);
    const params = [...sec.subarray(p, p + n)]; p += n;
    [n, p] = readUleb(sec, p);
    const results = [...sec.subarray(p, p + n)]; p += n;
    types.push({ params, results });
  }
  return types;
}

function readFuncTypeIndices(sec: Buffer): number[] {
  let [count, p] = readUleb(sec, 0);
  const out: number[] = [];
  for (let i = 0; i < count; i++) { let t: number; [t, p] = readUleb(sec, p); out.push(t); }
  return out;
}

function readBodies(sec: Buffer): Buffer[] {
  let [count, p] = readUleb(sec, 0);
  const bodies: Buffer[] = [];
  for (let i = 0; i < count; i++) {
    const [len, q] = readUleb(sec, p);
    bodies.push(sec.subarray(q, q + len));
    p = q + len;
  }
  return bodies;
}

/** Byte offset just past a body's local declarations. */
function bodyCodeStart(body: Buffer): number {
  let [groups, p] = readUleb(body, 0);
  for (let i = 0; i < groups; i++) { [, p] = readUleb(body, p); p++; }
  return p;
}

function sameSig(t: Sig, params: number[], results: number[]): boolean {
  return t.params.length === params.length && t.results.length === results.length &&
    t.params.every((v, i) => v === params[i]) && t.results.every((v, i) => v === results[i]);
}

export const I32 = 0x7f, F32 = 0x7d;

/** Minimal WASM instruction emitter. */
export class Asm {
  readonly b: number[] = [];
  constructor(private readonly abs: (defined: number) => number) {}
  op(...x: number[]) { this.b.push(...x); return this; }
  get(l: number) { return this.op(0x20, ...uleb(l)); }
  set(l: number) { return this.op(0x21, ...uleb(l)); }
  tee(l: number) { return this.op(0x22, ...uleb(l)); }
  gget(g: number) { return this.op(0x23, ...uleb(g)); }
  gset(g: number) { return this.op(0x24, ...uleb(g)); }
  i32(v: number) { return this.op(0x41, ...sleb(v)); }
  f32(v: number) { return this.op(0x43, ...f32(v)); }
  /** Loads i32 from the address on the stack. */
  ldi(off: number) { return this.op(0x28, 0x02, ...uleb(off)); }
  /** Loads f32 from the address on the stack. */
  ldf(off: number) { return this.op(0x2a, 0x02, ...uleb(off)); }
  sti(off: number) { return this.op(0x36, 0x02, ...uleb(off)); }
  stf(off: number) { return this.op(0x38, 0x02, ...uleb(off)); }
  call(defined: number) { return this.op(0x10, ...uleb(this.abs(defined))); }
  callAbs(abs: number) { return this.op(0x10, ...uleb(abs)); }
  /** `local.get p; <value>; f32.store off` */
  putf(p: number, off: number, value: (a: Asm) => void) { this.get(p); value(this); return this.stf(off); }
  puti(p: number, off: number, value: (a: Asm) => void) { this.get(p); value(this); return this.sti(off); }
  rand(lo: number, hi: number) { return this.f32(lo).f32(hi).call(F_RAND); }
  ifThen(body: (a: Asm) => void) { this.op(0x04, 0x40); body(this); return this.op(0x0b); }
  ifElse(then: (a: Asm) => void, els: (a: Asm) => void) {
    this.op(0x04, 0x40); then(this); this.op(0x05); els(this); return this.op(0x0b);
  }
  bytes() { return Buffer.from(this.b); }
}

/**
 * Particle manager lookup, verbatim from $1637:
 * block { if (mgr = *(global1+48)) { if (mgr = *mgr) br 1; } mgr = *(*(*(393364)+1800)+144); }
 */
function emitMgrLookup(a: Asm, mgr: number) {
  a.op(0x02, 0x40);
  a.gget(1).ldi(48).tee(mgr);
  a.ifThen((x) => x.get(mgr).ldi(0).tee(mgr).op(0x0d, 0x01));
  a.i32(393364).ldi(0).ldi(1800).ldi(144).set(mgr);
  a.op(0x0b);
}

/**
 * `(param $avatar i32)`: for each profile, if the avatar wears its item, lazily allocate the pool and
 * write `perSpawn` particles into free slots at the emitter (pos + offset, mirrored when facing left).
 */
function buildSpawnBody(abs: (d: number) => number, pool: number, profiles: ItemFxProfile[]): Buffer {
  // locals: 0 avatar | 1 base i32, 2 p i32, 3 end i32, 4 k i32, 5 left i32 | 6 ex, 7 ey, 8 r, 9 th, 10 m f32
  const [AV, BASE, P, END, K, LEFT, EX, EY, R, TH, M] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const a = new Asm(abs);
  a.op(0x02, ...uleb(5), I32, ...uleb(5), F32);
  const locals: SpawnLocals = { p: P, k: K, left: LEFT, ex: EX, ey: EY, r: R, th: TH, m: M };

  for (const profile of profiles) {
    a.get(AV).op(0x2f, 0x01, ...uleb(14)).i32(profile.itemId).op(0x46).ifThen((x) => {
      // Lazily allocate the zeroed particle pool.
      x.gget(pool).tee(BASE).op(0x45).ifThen((y) => {
        y.i32(POOL_SIZE * STRIDE).call(F_MALLOC).tee(BASE).op(0x45).ifThen((z) => z.op(0x0f));
        y.get(BASE).set(P).get(BASE).i32(POOL_SIZE * STRIDE).op(0x6a).set(END);
        y.op(0x03, 0x40);
        y.get(P).i32(0).sti(0).get(P).i32(4).op(0x6a).tee(P).get(END).op(0x49).op(0x0d, 0x00);
        y.op(0x0b);
        y.get(BASE).gset(pool);
      });
      // Emitter = pos(+56,+60) + offset(+292,+296) with the client's facing sign; left = flags(+108) bit 0.
      x.get(AV).op(0x2d, 0x00, ...uleb(108)).i32(1).op(0x71).set(LEFT);
      x.get(AV).ldf(56).get(AV).ldf(292).i32(1).get(LEFT).i32(1).op(0x74).op(0x6b).op(0xb2).op(0x94).op(0x92).set(EX);
      x.get(AV).ldf(60).get(AV).ldf(296).op(0x92).set(EY);
      x.get(BASE).i32(POOL_SIZE * STRIDE).op(0x6a).set(END);
      x.i32(0).set(K);
      x.op(0x02, 0x40); // block (exit when the pool is full)
      x.op(0x03, 0x40); // loop over the profile's particles
      // Find a free slot.
      x.get(BASE).set(P);
      x.op(0x02, 0x40).op(0x03, 0x40);
      x.get(P).ldi(P_ACTIVE).op(0x45).op(0x0d, 0x01);
      x.get(P).i32(STRIDE).op(0x6a).tee(P).get(END).op(0x49).op(0x0d, 0x00);
      x.op(0x0c, 0x03); // pool full: leave the outer block
      x.op(0x0b).op(0x0b);
      // Common fields.
      x.puti(P, P_ACTIVE, (y) => y.i32(1));
      x.putf(P, P_AGE, (y) => y.f32(0));
      x.putf(P, P_SX, (y) => y.rand(0.45, 0.55));
      x.putf(P, P_SY, (y) => y.rand(0.45, 0.55));
      x.putf(P, P_LIFE, (y) => y.f32(profile.lifetime));
      x.puti(P, P_CX, (y) => y.i32(profile.cell[0]));
      x.puti(P, P_CY, (y) => y.i32(profile.cell[1]));
      profile.init(x, locals);
      // Next particle of this spawn.
      x.get(K).i32(1).op(0x6a).tee(K).i32(profile.perSpawn).op(0x48).op(0x0d, 0x00);
      x.op(0x0b).op(0x0b); // end loop, end block
    });
  }
  a.op(0x0b);
  return a.bytes();
}

/**
 * `(param $pass i32)`: pass 1 runs before the avatars are drawn (native back pass VA 0x18ed018,
 * which draws particles with +0x211 set) and first advances every live particle by the frame
 * delta; pass 0 runs after the avatars (native front pass VA 0x18eceb8).
 */
function buildFrameBody(abs: (d: number) => number, pool: number): Buffer {
  // locals: 0 pass | 1 p, 2 end, 3 mgr, 4 tex, 5 sp i32 | 6 dt, 7 age, 8 t f32
  const [PASS, P, END, MGR, TEX, SP, DT, AGE, T] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const a = new Asm(abs);
  a.op(0x02, ...uleb(5), I32, ...uleb(3), F32);
  a.gget(pool).tee(P).op(0x45).ifThen((x) => x.op(0x0f));
  a.get(P).i32(POOL_SIZE * STRIDE).op(0x6a).set(END);

  // Update once per frame (particle update VA 0x18f410c): age += dt; vel = v0 + accel * age; pos += vel * dt.
  a.get(PASS).ifThen((u) => {
    u.call(F_APP).ldi(488).op(0xb2).f32(1000).op(0x95).set(DT);
    u.op(0x03, 0x40);
    u.get(P).ldi(P_ACTIVE).ifThen((x) => {
      x.get(P).ldf(P_AGE).get(DT).op(0x92).tee(AGE).get(P).ldf(P_LIFE).op(0x60).ifElse(
        (y) => y.puti(P, P_ACTIVE, (z) => z.i32(0)),
        (y) => {
          y.putf(P, P_AGE, (z) => z.get(AGE));
          y.putf(P, P_X, (z) => z.get(P).ldf(P_X)
            .get(P).ldf(P_VX).get(P).ldf(P_AX).get(AGE).op(0x94).op(0x92).get(DT).op(0x94).op(0x92));
          y.putf(P, P_Y, (z) => z.get(P).ldf(P_Y)
            .get(P).ldf(P_VY).get(P).ldf(P_AY).get(AGE).op(0x94).op(0x92).get(DT).op(0x94).op(0x92));
        },
      );
    });
    u.get(P).i32(STRIDE).op(0x6a).tee(P).get(END).op(0x49).op(0x0d, 0x00);
    u.op(0x0b);
  });

  // Draw (particle render VA 0x18f5250) with the particle manager's texture.
  emitMgrLookup(a, MGR);
  a.get(MGR).op(0x45).ifThen((x) => x.op(0x0f));
  a.get(MGR).ldi(324).tee(TEX).op(0x45).ifThen((x) => x.op(0x0f));
  a.gget(0).i32(32).op(0x6b).tee(SP).gset(0);
  a.gget(pool).set(P);
  a.op(0x03, 0x40);
  a.get(P).ldi(P_ACTIVE).ifThen((x) => {
    x.get(P).ldi(P_BACK).get(PASS).op(0x46).ifThen((y) => {
      y.get(P).ldf(P_AGE).get(P).ldf(P_LIFE).op(0x95).set(T);
      y.putf(SP, 0, (z) => z.get(P).ldf(P_X));
      y.putf(SP, 4, (z) => z.get(P).ldf(P_Y));
      // scale = start + (end - start) * t, end = (0, 1)
      y.putf(SP, 8, (z) => z.get(P).ldf(P_SX).f32(1).get(T).op(0x93).op(0x94));
      y.putf(SP, 12, (z) => z.get(P).ldf(P_SY).f32(1).get(P).ldf(P_SY).op(0x93).get(T).op(0x94).op(0x92));
      y.putf(SP, 16, (z) => z.f32(0));
      y.putf(SP, 20, (z) => z.f32(0));
      y.puti(TEX, 48, (z) => z.get(P).ldi(P_BLEND));
      y.call(F_CAMERA).get(TEX).get(P).ldi(P_CX).get(P).ldi(P_CY).get(SP).get(SP).i32(8).op(0x6a).i32(1);
      // colour = white, alpha byte = floor(alpha * (1 - t) * 255)
      y.get(P).ldf(P_ALPHA).f32(1).get(T).op(0x93).op(0x94).f32(255).op(0x94).op(0xa8).i32(-256).op(0x72);
      y.get(P).ldf(P_ROT).get(SP).i32(16).op(0x6a).i32(0).i32(0).call(F_DRAW_SPRITE);
      y.puti(TEX, 48, (z) => z.i32(2));
    });
  });
  a.get(P).i32(STRIDE).op(0x6a).tee(P).get(END).op(0x49).op(0x0d, 0x00);
  a.op(0x0b);
  a.get(SP).i32(32).op(0x6a).gset(0);
  a.op(0x0b);
  return a.bytes();
}

/** Patches the client so every profile's item effect runs. Deterministic for the same inputs. */
export function patchItemFx(input: Buffer, profiles: ItemFxProfile[]): Buffer {
  if (profiles.length === 0) throw new Error("Item FX: no profiles");
  if (new Set(profiles.map((p) => p.itemId)).size !== profiles.length) throw new Error("Item FX: duplicate item id");
  for (const p of profiles) {
    if (p.perSpawn < 1 || p.lifetime <= 0) throw new Error(`Item FX: ${p.name} has invalid timing`);
  }

  const header = input.subarray(0, 8);
  const sections = splitSections(input);
  const get = (id: number) => {
    const s = sections.find((x) => x.id === id);
    if (!s) throw new Error(`Item FX: section ${id} missing`);
    return s;
  };
  const typeSec = get(1), importSec = get(2), funcSec = get(3), globalSec = get(6), codeSec = get(10);
  const imports = countImports(importSec.payload);
  const types = readTypes(typeSec.payload);
  const funcTypes = readFuncTypeIndices(funcSec.payload);
  const bodies = readBodies(codeSec.payload);
  if (funcTypes.length !== bodies.length) throw new Error("Item FX: function/code count mismatch");
  const abs = (defined: number) => imports.funcs + defined;
  const sigOf = (defined: number) => types[funcTypes[defined]];

  // Validate every client function we depend on before touching anything.
  const expect: [number, number[], number[], string][] = [
    [F_DRAW_SPRITE, [I32, I32, I32, I32, I32, I32, I32, I32, F32, I32, I32, I32], [], "sprite draw"],
    [F_RAND, [F32, F32], [F32], "random"],
    [F_APP, [], [I32], "app"],
    [F_CAMERA, [], [I32], "camera"],
    [F_SINF, [F32], [F32], "sinf"],
    [F_COSF, [F32], [F32], "cosf"],
    [F_MALLOC, [I32], [I32], "malloc"],
    [F_OLD_PARTICLE_DRAW, [I32, I32, I32], [], "particle draw"],
    [F_AVATAR_UPDATE, [I32], [], "avatar update"],
    [F_WORLD_RENDER, [I32, I32], [], "world render"],
  ];
  for (const [fn, params, results, name] of expect) {
    if (!sameSig(sigOf(fn), params, results)) throw new Error(`Item FX: ${name} signature changed`);
  }
  const update = bodies[F_AVATAR_UPDATE];
  if (update.indexOf(Buffer.from([0x41, ...sleb(1518)])) < 0 ||
      update.indexOf(Buffer.from([0x41, ...sleb(1780)])) < 0) {
    throw new Error("Item FX: avatar update body changed");
  }

  // Hook point in the world renderer: `i32.const 0; local.set 1; loop` that starts the old
  // particle draw loop (the only `call $1115` in $4721).
  const render = bodies[F_WORLD_RENDER];
  const callOld = Buffer.from([0x10, ...uleb(abs(F_OLD_PARTICLE_DRAW))]);
  const callAt = render.indexOf(callOld);
  if (callAt < 0 || render.indexOf(callOld, callAt + 1) >= 0) throw new Error("Item FX: particle draw call not unique");
  const loopStart = render.subarray(Math.max(0, callAt - 96), callAt).lastIndexOf(Buffer.from([0x41, 0x00, 0x21, 0x01, 0x03, 0x40]));
  if (loopStart < 0) throw new Error("Item FX: particle draw loop not found");
  const renderHookAt = Math.max(0, callAt - 96) + loopStart;
  // Back-pass hook: just before `if (gameLogic+168 != gameLogic+172) loop { draw avatar }`.
  const avatarLoop = Buffer.from([0x41, ...sleb(393364), 0x28, 0x02, 0x00, 0x28, 0x02, ...uleb(1800), 0x22, 0x01,
    0x28, 0x02, ...uleb(168), 0x22, 0x02, 0x20, 0x01, 0x28, 0x02, ...uleb(172), 0x22, 0x0f, 0x47, 0x04, 0x40]);
  const backHookAt = render.indexOf(avatarLoop);
  if (backHookAt < 0 || render.indexOf(avatarLoop, backHookAt + 1) >= 0 || backHookAt > renderHookAt) {
    throw new Error("Item FX: avatar draw loop not found");
  }

  const voidI32Type = types.findIndex((t) => sameSig(t, [I32], []));
  if (voidI32Type < 0) throw new Error("Item FX: helper types missing");

  // New mutable i32 global holding the particle pool pointer.
  let [globalCount, gp] = readUleb(globalSec.payload, 0);
  const poolGlobal = imports.globals + globalCount;
  globalSec.payload = Buffer.concat([
    Buffer.from(uleb(globalCount + 1)),
    globalSec.payload.subarray(gp),
    Buffer.from([I32, 0x01, 0x41, 0x00, 0x0b]),
  ]);

  const spawnDefined = bodies.length;
  const frameDefined = bodies.length + 1;

  const cs = bodyCodeStart(update);
  const newUpdate = Buffer.concat([update.subarray(0, cs), Buffer.from([0x20, 0x00, 0x10, ...uleb(abs(spawnDefined))]), update.subarray(cs)]);
  const callFrame = (pass: number) => Buffer.from([0x41, pass, 0x10, ...uleb(abs(frameDefined))]);
  const newRender = Buffer.concat([
    render.subarray(0, backHookAt), callFrame(1),
    render.subarray(backHookAt, renderHookAt), callFrame(0),
    render.subarray(renderHookAt),
  ]);

  const newBodies = bodies.map((b, i) => (i === F_AVATAR_UPDATE ? newUpdate : i === F_WORLD_RENDER ? newRender : b));
  newBodies.push(buildSpawnBody(abs, poolGlobal, profiles), buildFrameBody(abs, poolGlobal));
  codeSec.payload = Buffer.concat([
    Buffer.from(uleb(newBodies.length)),
    ...newBodies.flatMap((b) => [Buffer.from(uleb(b.length)), b]),
  ]);
  funcSec.payload = Buffer.from([
    ...uleb(funcTypes.length + 2), ...funcTypes.flatMap((t) => uleb(t)), ...uleb(voidI32Type), ...uleb(voidI32Type),
  ]);
  return joinSections(header, sections);
}
