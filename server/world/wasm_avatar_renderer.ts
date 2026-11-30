import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createCanvas, type Canvas } from "@napi-rs/canvas";
import { patchClient } from "../client/patch-client";
import type { ItemDatabase } from "../database/items";

function appendWasmExports(wasm: Buffer, extra: Record<string, number>): Buffer {
  const readUleb = (buf: Buffer, pos: number): [number, number] => {
    let val = 0;
    let shift = 0;
    while (true) {
      const b = buf[pos++];
      val |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) break;
      shift += 7;
    }
    return [val >>> 0, pos];
  };
  const writeUleb = (val: number): Buffer => {
    const out: number[] = [];
    let v = val >>> 0;
    do {
      let b = v & 0x7f;
      v >>>= 7;
      if (v > 0) b |= 0x80;
      out.push(b);
    } while (v > 0);
    return Buffer.from(out);
  };
  let pos = 8;
  let sec7LenStart = -1;
  let sec7BodyStart = -1;
  let sec7End = -1;
  while (pos < wasm.length) {
    const sid = wasm[pos++];
    const lenStart = pos;
    const [len, bodyStart] = readUleb(wasm, pos);
    const secEnd = bodyStart + len;
    if (sid === 7) {
      sec7LenStart = lenStart;
      sec7BodyStart = bodyStart;
      sec7End = secEnd;
      break;
    }
    pos = secEnd;
  }
  if (sec7LenStart < 0) throw new Error("WASM export section not found");
  const [cnt, afterCnt] = readUleb(wasm, sec7BodyStart);
  const entries: Buffer[] = [wasm.subarray(afterCnt, sec7End)];
  let added = 0;
  for (const [name, fid] of Object.entries(extra)) {
    const nb = Buffer.from(name, "utf8");
    entries.push(writeUleb(nb.length), nb, Buffer.from([0x00]), writeUleb(fid));
    added++;
  }
  const newBody = Buffer.concat([writeUleb(cnt + added), ...entries]);
  return Buffer.concat([wasm.subarray(0, sec7LenStart), writeUleb(newBody.length), newBody, wasm.subarray(sec7End)]);
}

export type WasmAvatarMode = "portrait" | "mannequin" | "player";

export interface WasmAvatarOptions {
  skinColor?: number;
  hairColor?: number;
  expression?: number;
  chatExpression?: number;
  pose?: number;
  flipX?: boolean;
  slots?: number[];
  hair?: number;
  shirt?: number;
  pants?: number;
  feet?: number;
  face?: number;
  hand?: number;
  back?: number;
  mask?: number;
  neck?: number;
  ances?: number;
}

export interface WasmAvatarSprite {
  canvas: Canvas;
  anchorX: number;
  anchorY: number;
}

interface SoftGLTexture {
  id: number;
  w: number;
  h: number;
  data: Uint8Array;
  minFilter: number;
  magFilter: number;
  wrapS: number;
  wrapT: number;
}

interface SoftGLFramebuffer {
  id: number;
  colorTexId: number;
  w: number;
  h: number;
  colorBuf: Uint8Array;
  depthBuf: Float32Array;
}

interface SoftGLProgram {
  id: number;
  shaders: Array<{ id: number; type: number; src: string }>;
  attribs: Record<string, number>;
  uniforms: Record<string, number[]>;
  usesTex: boolean;
  hasDiscard: boolean;
}

interface SoftGLVtxAttrib {
  bufId: number;
  size: number;
  type: number;
  norm: boolean;
  stride: number;
  offset: number;
}

interface RasterVertex {
  sx: number;
  sy: number;
  sz: number;
  invW: number;
  r: number;
  g: number;
  b: number;
  a: number;
  u: number;
  v: number;
}

function makeSoftGL(initW = 1024, initH = 768) {
  let nextId = 1;
  const shaders: Array<{ id: number; type: number; src: string }> = [];
  const programs: SoftGLProgram[] = [];
  const buffers = new Map<number, Uint8Array>();
  const textures = new Map<number, SoftGLTexture>();
  const fbos = new Map<number, SoftGLFramebuffer>();
  const rbos = new Map<number, { id: number; w: number; h: number }>();

  const defaultFb: SoftGLFramebuffer = {
    id: 0,
    colorTexId: 0,
    w: initW,
    h: initH,
    colorBuf: new Uint8Array(initW * initH * 4),
    depthBuf: new Float32Array(initW * initH).fill(1),
  };

  const state = {
    boundArrayBuf: null as { id: number } | null,
    boundElemBuf: null as { id: number } | null,
    activeTexUnit: 0,
    boundTex2D: [0, 0, 0, 0],
    boundFbo: 0,
    boundRbo: 0,
    currentProgram: null as SoftGLProgram | null,
    viewport: [0, 0, initW, initH] as [number, number, number, number],
    scissor: [0, 0, initW, initH] as [number, number, number, number],
    scissorEnabled: false,
    blendEnabled: false,
    depthEnabled: false,
    cullEnabled: false,
    blendSrcRgb: 1,
    blendDstRgb: 0,
    blendSrcA: 1,
    blendDstA: 0,
    depthFunc: 513,
    depthMask: true,
    colorMask: [true, true, true, true] as [boolean, boolean, boolean, boolean],
    clearColor: [0, 0, 0, 0] as [number, number, number, number],
    clearDepth: 1,
    unpackFlipY: false,
    enabledVAA: new Array<boolean>(16).fill(false),
    vtxPtr: new Array<SoftGLVtxAttrib | null>(16).fill(null),
    constAttrib: Array.from({ length: 16 }, (): [number, number, number, number] => [0, 0, 0, 1]),
  };

  function getActiveFb(): SoftGLFramebuffer {
    if (state.boundFbo && fbos.has(state.boundFbo)) return fbos.get(state.boundFbo)!;
    return defaultFb;
  }

  function mat4MulVec(
    m: Float32Array | number[],
    x: number,
    y: number,
    z: number,
    w: number
  ): [number, number, number, number] {
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12] * w,
      m[1] * x + m[5] * y + m[9] * z + m[13] * w,
      m[2] * x + m[6] * y + m[10] * z + m[14] * w,
      m[3] * x + m[7] * y + m[11] * z + m[15] * w,
    ];
  }

  function readAttrib(idx: number, vIdx: number, out: [number, number, number, number]): void {
    if (state.enabledVAA[idx] && state.vtxPtr[idx]) {
      const p = state.vtxPtr[idx]!;
      const buf = buffers.get(p.bufId);
      if (buf) {
        const compBytes = p.type === 5126 ? 4 : p.type === 5121 || p.type === 5120 ? 1 : 2;
        const stride = p.stride || p.size * compBytes;
        const base = p.offset + vIdx * stride;
        const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
        out[0] = 0;
        out[1] = 0;
        out[2] = 0;
        out[3] = 1;
        for (let c = 0; c < p.size; c++) {
          const o = base + c * compBytes;
          if (o + compBytes > buf.byteLength) continue;
          let v = 0;
          if (p.type === 5126) v = dv.getFloat32(o, true);
          else if (p.type === 5121) {
            v = buf[o];
            if (p.norm) v /= 255;
          } else if (p.type === 5123) {
            v = dv.getUint16(o, true);
            if (p.norm) v /= 65535;
          } else if (p.type === 5122) {
            v = dv.getInt16(o, true);
            if (p.norm) v /= 32767;
          }
          out[c] = v;
        }
        return;
      }
    }
    const ca = state.constAttrib[idx];
    out[0] = ca[0];
    out[1] = ca[1];
    out[2] = ca[2];
    out[3] = ca[3];
  }

  function blendFactor(
    factor: number,
    sr: number,
    sg: number,
    sb: number,
    sa: number,
    dr: number,
    dg: number,
    db: number,
    da: number
  ): [number, number, number, number] {
    switch (factor) {
      case 0:
        return [0, 0, 0, 0];
      case 1:
        return [1, 1, 1, 1];
      case 770:
        return [sa, sa, sa, sa];
      case 771:
        return [1 - sa, 1 - sa, 1 - sa, 1 - sa];
      case 772:
        return [da, da, da, da];
      case 773:
        return [1 - da, 1 - da, 1 - da, 1 - da];
      case 768:
        return [sr, sg, sb, sa];
      case 769:
        return [1 - sr, 1 - sg, 1 - sb, 1 - sa];
      case 774:
        return [dr, dg, db, da];
      case 775:
        return [1 - dr, 1 - dg, 1 - db, 1 - da];
      default:
        return [1, 1, 1, 1];
    }
  }

  function wrapCoord(v: number, size: number, mode: number): number {
    if (mode === 10497) {
      const x = v - Math.floor(v);
      const ix = Math.floor(x * size);
      return ix >= size ? size - 1 : ix < 0 ? 0 : ix;
    }
    const ix = Math.floor(Math.max(0, Math.min(0.999999, v)) * size);
    return Math.max(0, Math.min(size - 1, ix));
  }

  function sampleTex(tex: SoftGLTexture, u: number, v: number): [number, number, number, number] {
    if (!tex.w || !tex.h) return [1, 1, 1, 1];
    const isLinear = tex.magFilter === 9729;
    if (!isLinear) {
      const x = wrapCoord(u, tex.w, tex.wrapS);
      const y = wrapCoord(v, tex.h, tex.wrapT);
      const i = (y * tex.w + x) * 4;
      return [tex.data[i] / 255, tex.data[i + 1] / 255, tex.data[i + 2] / 255, tex.data[i + 3] / 255];
    }
    const fu =
      tex.wrapS === 10497 ? (u - Math.floor(u)) * tex.w - 0.5 : Math.max(0, Math.min(1, u)) * tex.w - 0.5;
    const fv =
      tex.wrapT === 10497 ? (v - Math.floor(v)) * tex.h - 0.5 : Math.max(0, Math.min(1, v)) * tex.h - 0.5;
    const x0 = Math.floor(fu);
    const y0 = Math.floor(fv);
    const fx = fu - x0;
    const fy = fv - y0;
    const cx = (x: number) =>
      tex.wrapS === 10497 ? ((x % tex.w) + tex.w) % tex.w : Math.max(0, Math.min(tex.w - 1, x));
    const cy = (y: number) =>
      tex.wrapT === 10497 ? ((y % tex.h) + tex.h) % tex.h : Math.max(0, Math.min(tex.h - 1, y));
    const ix0 = cx(x0);
    const ix1 = cx(x0 + 1);
    const iy0 = cy(y0);
    const iy1 = cy(y0 + 1);
    const i00 = (iy0 * tex.w + ix0) * 4;
    const i10 = (iy0 * tex.w + ix1) * 4;
    const i01 = (iy1 * tex.w + ix0) * 4;
    const i11 = (iy1 * tex.w + ix1) * 4;
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    const d = tex.data;
    return [
      (d[i00] * w00 + d[i10] * w10 + d[i01] * w01 + d[i11] * w11) / 255,
      (d[i00 + 1] * w00 + d[i10 + 1] * w10 + d[i01 + 1] * w01 + d[i11 + 1] * w11) / 255,
      (d[i00 + 2] * w00 + d[i10 + 2] * w10 + d[i01 + 2] * w01 + d[i11 + 2] * w11) / 255,
      (d[i00 + 3] * w00 + d[i10 + 3] * w10 + d[i01 + 3] * w01 + d[i11 + 3] * w11) / 255,
    ];
  }

  function rasterizeTri(
    v0: RasterVertex,
    v1: RasterVertex,
    v2: RasterVertex,
    fb: SoftGLFramebuffer,
    tex: SoftGLTexture | null,
    useTex: boolean,
    alphaTestRef: number | null
  ): void {
    let minX = Math.max(0, Math.floor(Math.min(v0.sx, v1.sx, v2.sx)));
    let maxX = Math.min(fb.w - 1, Math.ceil(Math.max(v0.sx, v1.sx, v2.sx)));
    let minY = Math.max(0, Math.floor(Math.min(v0.sy, v1.sy, v2.sy)));
    let maxY = Math.min(fb.h - 1, Math.ceil(Math.max(v0.sy, v1.sy, v2.sy)));
    if (state.scissorEnabled) {
      minX = Math.max(minX, state.scissor[0]);
      minY = Math.max(minY, state.scissor[1]);
      maxX = Math.min(maxX, state.scissor[0] + state.scissor[2] - 1);
      maxY = Math.min(maxY, state.scissor[1] + state.scissor[3] - 1);
    }
    if (minX > maxX || minY > maxY) return;
    const va = v0;
    let vb = v1;
    let vc = v2;
    let area = (vb.sx - va.sx) * (vc.sy - va.sy) - (vc.sx - va.sx) * (vb.sy - va.sy);
    if (Math.abs(area) < 1e-6) return;
    if (area < 0) {
      const tmp = vb;
      vb = vc;
      vc = tmp;
      area = -area;
    }
    const invArea = 1 / area;
    const tl0 = vc.sy === vb.sy ? vc.sx < vb.sx : vc.sy < vb.sy;
    const tl1 = va.sy === vc.sy ? va.sx < vc.sx : va.sy < vc.sy;
    const tl2 = vb.sy === va.sy ? vb.sx < va.sx : vb.sy < va.sy;

    for (let py = minY; py <= maxY; py++) {
      const y = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const x = px + 0.5;
        let w0 = ((vb.sx - x) * (vc.sy - y) - (vc.sx - x) * (vb.sy - y)) * invArea;
        let w1 = ((vc.sx - x) * (va.sy - y) - (va.sx - x) * (vc.sy - y)) * invArea;
        let w2 = ((va.sx - x) * (vb.sy - y) - (vb.sx - x) * (va.sy - y)) * invArea;
        if (Math.abs(w0) < 1e-6) w0 = 0;
        if (Math.abs(w1) < 1e-6) w1 = 0;
        if (Math.abs(w2) < 1e-6) w2 = 0;
        if ((w0 < 0 || (w0 === 0 && !tl0)) || (w1 < 0 || (w1 === 0 && !tl1)) || (w2 < 0 || (w2 === 0 && !tl2))) {
          continue;
        }

        const pz = (w0 * va.sz + w1 * vb.sz + w2 * vc.sz) * 0.5 + 0.5;
        const pIdx = py * fb.w + px;
        if (state.depthEnabled) {
          const curZ = fb.depthBuf[pIdx];
          let pass = true;
          if (state.depthFunc === 513) pass = pz < curZ;
          else if (state.depthFunc === 515) pass = pz <= curZ;
          else if (state.depthFunc === 516) pass = pz > curZ;
          else if (state.depthFunc === 518) pass = pz >= curZ;
          else if (state.depthFunc === 514) pass = pz === curZ;
          else if (state.depthFunc === 512) pass = false;
          if (!pass) continue;
        }

        let sr = w0 * va.r + w1 * vb.r + w2 * vc.r;
        let sg = w0 * va.g + w1 * vb.g + w2 * vc.g;
        let sb = w0 * va.b + w1 * vb.b + w2 * vc.b;
        let sa = w0 * va.a + w1 * vb.a + w2 * vc.a;
        if (useTex && tex) {
          const u = w0 * va.u + w1 * vb.u + w2 * vc.u;
          const v = w0 * va.v + w1 * vb.v + w2 * vc.v;
          const [tr, tg, tb, ta] = sampleTex(tex, u, v);
          sr *= tr;
          sg *= tg;
          sb *= tb;
          sa *= ta;
        }
        if (alphaTestRef !== null && sa <= alphaTestRef) continue;
        if (state.depthEnabled && state.depthMask) fb.depthBuf[pIdx] = pz;

        const off = pIdx * 4;
        if (state.blendEnabled) {
          const dr = fb.colorBuf[off] / 255;
          const dg = fb.colorBuf[off + 1] / 255;
          const db = fb.colorBuf[off + 2] / 255;
          const da = fb.colorBuf[off + 3] / 255;
          const [srF, sgF, sbF] = blendFactor(state.blendSrcRgb, sr, sg, sb, sa, dr, dg, db, da);
          const [drF, dgF, dbF] = blendFactor(state.blendDstRgb, sr, sg, sb, sa, dr, dg, db, da);
          const [, , , saF] = blendFactor(state.blendSrcA, sr, sg, sb, sa, dr, dg, db, da);
          const [, , , daF] = blendFactor(state.blendDstA, sr, sg, sb, sa, dr, dg, db, da);
          sr = Math.min(1, Math.max(0, sr * srF + dr * drF));
          sg = Math.min(1, Math.max(0, sg * sgF + dg * dgF));
          sb = Math.min(1, Math.max(0, sb * sbF + db * dbF));
          sa = Math.min(1, Math.max(0, sa * saF + da * daF));
        }
        if (state.colorMask[0]) fb.colorBuf[off] = Math.round(sr * 255);
        if (state.colorMask[1]) fb.colorBuf[off + 1] = Math.round(sg * 255);
        if (state.colorMask[2]) fb.colorBuf[off + 2] = Math.round(sb * 255);
        if (state.colorMask[3]) fb.colorBuf[off + 3] = Math.round(sa * 255);
      }
    }
  }

  function submitDraw(mode: number, indices: number[]): void {
    if (gl.skipDraw) return;
    const prog = state.currentProgram;
    if (!prog) return;
    const fb = getActiveFb();
    const mv = prog.uniforms["u_modelView"] || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const proj = prog.uniforms["u_projection"] || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const texMat = prog.uniforms["u_textureMatrix0"] || null;
    const texUnit = prog.uniforms["u_texUnit0"] ? Math.round(prog.uniforms["u_texUnit0"][0]) : 0;
    const useTex = !!prog.usesTex;
    const tex = useTex ? textures.get(state.boundTex2D[texUnit]) || null : null;
    const alphaTestRef =
      prog.hasDiscard && prog.uniforms["u_alphaTestRef"] ? prog.uniforms["u_alphaTestRef"][0] : null;
    const posIdx = prog.attribs["a_position"] ?? 0;
    const colIdx = prog.attribs["a_color"] ?? 2;
    const uvIdx = prog.attribs["a_texCoord0"] ?? 3;

    const verts: RasterVertex[] = indices.map((vi) => {
      const p: [number, number, number, number] = [0, 0, 0, 1];
      const c: [number, number, number, number] = [1, 1, 1, 1];
      const t: [number, number, number, number] = [0, 0, 0, 1];
      readAttrib(posIdx, vi, p);
      readAttrib(colIdx, vi, c);
      readAttrib(uvIdx, vi, t);
      if (texMat) {
        const tm = mat4MulVec(texMat, t[0], t[1], t[2], t[3]);
        t[0] = tm[0];
        t[1] = tm[1];
      }
      const ec = mat4MulVec(mv, p[0], p[1], p[2], p[3]);
      const clip = mat4MulVec(proj, ec[0], ec[1], ec[2], ec[3]);
      const invW = clip[3] ? 1 / clip[3] : 1;
      const nx = clip[0] * invW;
      const ny = clip[1] * invW;
      const nz = clip[2] * invW;
      return {
        sx: state.viewport[0] + (nx * 0.5 + 0.5) * state.viewport[2],
        sy: state.viewport[1] + (ny * 0.5 + 0.5) * state.viewport[3],
        sz: nz,
        invW,
        r: c[0],
        g: c[1],
        b: c[2],
        a: c[3],
        u: t[0],
        v: t[1],
      };
    });

    if (mode === 4) {
      for (let i = 0; i + 2 < verts.length; i += 3) {
        rasterizeTri(verts[i], verts[i + 1], verts[i + 2], fb, tex, useTex, alphaTestRef);
      }
    } else if (mode === 5) {
      for (let i = 0; i + 2 < verts.length; i++) {
        if (i % 2 === 0) rasterizeTri(verts[i], verts[i + 1], verts[i + 2], fb, tex, useTex, alphaTestRef);
        else rasterizeTri(verts[i + 1], verts[i], verts[i + 2], fb, tex, useTex, alphaTestRef);
      }
    } else if (mode === 6) {
      for (let i = 1; i + 1 < verts.length; i++) {
        rasterizeTri(verts[0], verts[i], verts[i + 1], fb, tex, useTex, alphaTestRef);
      }
    }
  }

  class WebGLRenderingContext {}
  const gl: Record<string, any> = Object.create(WebGLRenderingContext.prototype);
  Object.assign(gl, {
    skipDraw: false,
    drawingBufferWidth: initW,
    drawingBufferHeight: initH,
    canvas: null as any,
    ARRAY_BUFFER: 34962,
    ELEMENT_ARRAY_BUFFER: 34963,
    TEXTURE_2D: 3553,
    RGBA: 6408,
    RGB: 6407,
    ALPHA: 6406,
    LUMINANCE: 6409,
    LUMINANCE_ALPHA: 6410,
    UNSIGNED_BYTE: 5121,
    UNSIGNED_SHORT: 5123,
    FLOAT: 5126,
    NEAREST: 9728,
    LINEAR: 9729,
    CLAMP_TO_EDGE: 33071,
    REPEAT: 10497,
    TEXTURE_MIN_FILTER: 10241,
    TEXTURE_MAG_FILTER: 10240,
    TEXTURE_WRAP_S: 10242,
    TEXTURE_WRAP_T: 10243,
    FRAMEBUFFER: 36160,
    RENDERBUFFER: 36161,
    COLOR_ATTACHMENT0: 36064,
    DEPTH_ATTACHMENT: 36096,
    FRAMEBUFFER_COMPLETE: 36053,
    DEPTH_COMPONENT16: 33189,
    BLEND: 3042,
    DEPTH_TEST: 2929,
    SCISSOR_TEST: 3089,
    CULL_FACE: 2884,
    COLOR_BUFFER_BIT: 16384,
    DEPTH_BUFFER_BIT: 256,
    POINTS: 0,
    LINES: 1,
    LINE_LOOP: 2,
    LINE_STRIP: 3,
    TRIANGLES: 4,
    TRIANGLE_STRIP: 5,
    TRIANGLE_FAN: 6,
    ZERO: 0,
    ONE: 1,
    SRC_ALPHA: 770,
    ONE_MINUS_SRC_ALPHA: 771,
    LEQUAL: 515,
    LESS: 513,
    PACK_ALIGNMENT: 3333,
    UNPACK_ALIGNMENT: 3317,
    UNPACK_FLIP_Y_WEBGL: 37440,
    MAX_TEXTURE_IMAGE_UNITS: 34930,
    MAX_VERTEX_TEXTURE_IMAGE_UNITS: 35660,
    MAX_TEXTURE_SIZE: 3379,
    MAX_VERTEX_ATTRIBS: 34921,
    VIEWPORT: 2978,
    COLOR_CLEAR_VALUE: 3106,
    DEPTH_CLEAR_VALUE: 2931,
    DEPTH_WRITEMASK: 2930,
    DEPTH_FUNC: 2932,
    FRAMEBUFFER_BINDING: 36006,
    RENDERBUFFER_BINDING: 36007,
    TEXTURE_BINDING_2D: 32873,
    ARRAY_BUFFER_BINDING: 34964,
    ELEMENT_ARRAY_BUFFER_BINDING: 34965,
    CURRENT_PROGRAM: 35725,
    RENDERER: 7937,
    VERSION: 7938,

    getSupportedExtensions() {
      return [];
    },
    getExtension() {
      return null;
    },
    getContextAttributes() {
      return { alpha: true, depth: true, antialias: false };
    },
    getShaderPrecisionFormat() {
      return { rangeMin: 127, rangeMax: 127, precision: 23 };
    },
    isContextLost() {
      return false;
    },
    getError() {
      return 0;
    },
    getParameter(p: number) {
      switch (p) {
        case 34930:
          return 4;
        case 35660:
          return 0;
        case 3379:
          return 4096;
        case 34921:
          return 16;
        case 2978:
          return new Int32Array(state.viewport);
        case 3106:
          return new Float32Array(state.clearColor);
        case 2931:
          return state.clearDepth;
        case 2930:
          return state.depthMask;
        case 2932:
          return state.depthFunc;
        case 36006:
          return state.boundFbo ? { id: state.boundFbo } : null;
        case 36007:
          return state.boundRbo ? { id: state.boundRbo } : null;
        case 32873: {
          const tid = state.boundTex2D[state.activeTexUnit];
          return tid ? textures.get(tid) || null : null;
        }
        case 34964:
          return state.boundArrayBuf;
        case 34965:
          return state.boundElemBuf;
        case 35725:
          return state.currentProgram;
        case 7937:
          return "NodeSoftGL";
        case 7938:
          return "WebGL 1.0";
        default:
          return 0;
      }
    },
    isEnabled(cap: number) {
      if (cap === 3042) return state.blendEnabled;
      if (cap === 2929) return state.depthEnabled;
      if (cap === 3089) return state.scissorEnabled;
      if (cap === 2884) return state.cullEnabled;
      return false;
    },
    enable(cap: number) {
      if (cap === 3042) state.blendEnabled = true;
      else if (cap === 2929) state.depthEnabled = true;
      else if (cap === 3089) state.scissorEnabled = true;
      else if (cap === 2884) state.cullEnabled = true;
    },
    disable(cap: number) {
      if (cap === 3042) state.blendEnabled = false;
      else if (cap === 2929) state.depthEnabled = false;
      else if (cap === 3089) state.scissorEnabled = false;
      else if (cap === 2884) state.cullEnabled = false;
    },
    blendFunc(s: number, d: number) {
      state.blendSrcRgb = state.blendSrcA = s;
      state.blendDstRgb = state.blendDstA = d;
    },
    blendFuncSeparate(sr: number, dr: number, sa: number, da: number) {
      state.blendSrcRgb = sr;
      state.blendDstRgb = dr;
      state.blendSrcA = sa;
      state.blendDstA = da;
    },
    blendEquation() {},
    depthFunc(f: number) {
      state.depthFunc = f;
    },
    depthMask(m: boolean) {
      state.depthMask = !!m;
    },
    colorMask(r: boolean, g: boolean, b: boolean, a: boolean) {
      state.colorMask = [!!r, !!g, !!b, !!a];
    },
    cullFace() {},
    frontFace() {},
    viewport(x: number, y: number, w: number, h: number) {
      state.viewport = [x, y, w, h];
    },
    scissor(x: number, y: number, w: number, h: number) {
      state.scissor = [x, y, w, h];
    },
    clearColor(r: number, g: number, b: number, a: number) {
      state.clearColor = [r, g, b, a];
    },
    clearDepth(d: number) {
      state.clearDepth = d;
    },
    clear(mask: number) {
      const fb = getActiveFb();
      if (mask & 16384) {
        const r = Math.round(Math.min(1, Math.max(0, state.clearColor[0])) * 255);
        const g = Math.round(Math.min(1, Math.max(0, state.clearColor[1])) * 255);
        const b = Math.round(Math.min(1, Math.max(0, state.clearColor[2])) * 255);
        const a = Math.round(Math.min(1, Math.max(0, state.clearColor[3])) * 255);
        for (let i = 0; i < fb.colorBuf.length; i += 4) {
          fb.colorBuf[i] = r;
          fb.colorBuf[i + 1] = g;
          fb.colorBuf[i + 2] = b;
          fb.colorBuf[i + 3] = a;
        }
      }
      if (mask & 256) fb.depthBuf.fill(state.clearDepth);
    },
    createShader(type: number) {
      const s = { id: nextId++, type, src: "" };
      shaders.push(s);
      return s;
    },
    shaderSource(s: { src: string }, src: string) {
      s.src = src;
    },
    compileShader() {},
    deleteShader() {},
    getShaderParameter(s: { type: number }, p: number) {
      return p === 35663 ? s.type : true;
    },
    getShaderInfoLog() {
      return "";
    },
    createProgram(): SoftGLProgram {
      const p: SoftGLProgram = {
        id: nextId++,
        shaders: [],
        attribs: {},
        uniforms: {},
        usesTex: false,
        hasDiscard: false,
      };
      programs.push(p);
      return p;
    },
    attachShader(p: SoftGLProgram, s: { id: number; type: number; src: string }) {
      p.shaders.push(s);
      if (s.src.includes("texture2D")) p.usesTex = true;
      if (s.src.includes("discard")) p.hasDiscard = true;
    },
    bindAttribLocation(p: SoftGLProgram, idx: number, name: string) {
      p.attribs[name] = idx;
    },
    linkProgram() {},
    deleteProgram() {},
    getProgramParameter() {
      return true;
    },
    getProgramInfoLog() {
      return "";
    },
    useProgram(p: SoftGLProgram | null) {
      state.currentProgram = p;
    },
    getAttribLocation(p: SoftGLProgram | null, name: string) {
      if (p?.attribs && name in p.attribs) return p.attribs[name];
      if (name === "a_position") return 0;
      if (name === "a_normal") return 1;
      if (name === "a_color") return 2;
      if (name.startsWith("a_texCoord")) return 3 + Number(name.slice(10) || 0);
      return -1;
    },
    getUniformLocation(p: SoftGLProgram | null, name: string) {
      return { prog: p, name };
    },
    uniformMatrix4fv(loc: { prog: SoftGLProgram | null; name: string } | null, _tr: boolean, v: Iterable<number>) {
      if (loc?.prog) loc.prog.uniforms[loc.name] = Array.from(v);
    },
    uniformMatrix3fv(loc: { prog: SoftGLProgram | null; name: string } | null, _tr: boolean, v: Iterable<number>) {
      if (loc?.prog) loc.prog.uniforms[loc.name] = Array.from(v);
    },
    uniform4fv(loc: { prog: SoftGLProgram | null; name: string } | null, v: Iterable<number>) {
      if (loc?.prog) loc.prog.uniforms[loc.name] = Array.from(v);
    },
    uniform4f(
      loc: { prog: SoftGLProgram | null; name: string } | null,
      a: number,
      b: number,
      c: number,
      d: number
    ) {
      if (loc?.prog) loc.prog.uniforms[loc.name] = [a, b, c, d];
    },
    uniform3fv(loc: { prog: SoftGLProgram | null; name: string } | null, v: Iterable<number>) {
      if (loc?.prog) loc.prog.uniforms[loc.name] = Array.from(v);
    },
    uniform2fv(loc: { prog: SoftGLProgram | null; name: string } | null, v: Iterable<number>) {
      if (loc?.prog) loc.prog.uniforms[loc.name] = Array.from(v);
    },
    uniform1f(loc: { prog: SoftGLProgram | null; name: string } | null, v: number) {
      if (loc?.prog) loc.prog.uniforms[loc.name] = [v];
    },
    uniform1i(loc: { prog: SoftGLProgram | null; name: string } | null, v: number) {
      if (loc?.prog) loc.prog.uniforms[loc.name] = [v];
    },

    createBuffer() {
      return { id: nextId++ };
    },
    deleteBuffer(b: { id?: number } | null) {
      if (b?.id) buffers.delete(b.id);
    },
    bindBuffer(t: number, b: { id: number } | null) {
      if (t === 34962) state.boundArrayBuf = b;
      else if (t === 34963) state.boundElemBuf = b;
    },
    bufferData(t: number, dataOrSize: number | ArrayBufferView | null) {
      const b = t === 34962 ? state.boundArrayBuf : state.boundElemBuf;
      if (!b) return;
      if (typeof dataOrSize === "number") {
        buffers.set(b.id, new Uint8Array(dataOrSize));
      } else if (dataOrSize) {
        buffers.set(b.id, new Uint8Array(dataOrSize.buffer, dataOrSize.byteOffset, dataOrSize.byteLength).slice());
      }
    },
    bufferSubData(t: number, off: number, data: ArrayBufferView | null) {
      const b = t === 34962 ? state.boundArrayBuf : state.boundElemBuf;
      if (!b || !data) return;
      let dst = buffers.get(b.id);
      const src = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      if (!dst || off + src.byteLength > dst.byteLength) {
        const n = new Uint8Array(Math.max(dst?.byteLength || 0, off + src.byteLength));
        if (dst) n.set(dst);
        dst = n;
        buffers.set(b.id, dst);
      }
      dst.set(src, off);
    },

    enableVertexAttribArray(i: number) {
      state.enabledVAA[i] = true;
    },
    disableVertexAttribArray(i: number) {
      state.enabledVAA[i] = false;
    },
    vertexAttribPointer(idx: number, size: number, type: number, norm: boolean, stride: number, offset: number) {
      state.vtxPtr[idx] = { bufId: state.boundArrayBuf?.id || 0, size, type, norm: !!norm, stride, offset };
    },
    vertexAttrib4f(idx: number, a: number, b: number, c: number, d: number) {
      state.constAttrib[idx] = [a, b, c, d];
    },
    vertexAttrib4fv(idx: number, v: ArrayLike<number>) {
      state.constAttrib[idx] = [v[0], v[1], v[2], v[3]];
    },

    activeTexture(u: number) {
      state.activeTexUnit = Math.max(0, Math.min(3, u - 33984));
    },
    pixelStorei(p: number, v: number) {
      if (p === 37440) state.unpackFlipY = !!v;
    },
    createTexture() {
      const id = nextId++;
      const t: SoftGLTexture = {
        id,
        w: 0,
        h: 0,
        data: new Uint8Array(0),
        minFilter: 9729,
        magFilter: 9729,
        wrapS: 33071,
        wrapT: 33071,
      };
      textures.set(id, t);
      return t;
    },
    deleteTexture(t: { id?: number } | null) {
      if (t?.id) textures.delete(t.id);
    },
    bindTexture(_target: number, t: { id?: number } | null) {
      state.boundTex2D[state.activeTexUnit] = t?.id || 0;
    },
    texParameteri(_target: number, p: number, v: number) {
      const t = textures.get(state.boundTex2D[state.activeTexUnit]);
      if (!t) return;
      if (p === 10241) t.minFilter = v;
      else if (p === 10240) t.magFilter = v;
      else if (p === 10242) t.wrapS = v;
      else if (p === 10243) t.wrapT = v;
    },
    texImage2D(
      _t: number,
      lvl: number,
      _int: number,
      w: number,
      h: number,
      _b: number,
      fmt: number,
      _type: number,
      pixels: ArrayBufferView | null
    ) {
      if (lvl !== 0) return;
      const t = textures.get(state.boundTex2D[state.activeTexUnit]);
      if (!t) return;
      t.w = w;
      t.h = h;
      t.data = new Uint8Array(w * h * 4);
      if (!pixels) return;
      const src = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
      if (fmt === 6408) {
        if (!state.unpackFlipY) t.data.set(src.subarray(0, w * h * 4));
        else {
          for (let y = 0; y < h; y++) {
            t.data.set(src.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
          }
        }
      } else if (fmt === 6407) {
        for (let i = 0, j = 0; i < w * h * 4; i += 4, j += 3) {
          t.data[i] = src[j];
          t.data[i + 1] = src[j + 1];
          t.data[i + 2] = src[j + 2];
          t.data[i + 3] = 255;
        }
      } else if (fmt === 6406) {
        for (let i = 0, j = 0; i < w * h * 4; i += 4, j++) {
          t.data[i] = 255;
          t.data[i + 1] = 255;
          t.data[i + 2] = 255;
          t.data[i + 3] = src[j];
        }
      } else if (fmt === 6410) {
        for (let i = 0, j = 0; i < w * h * 4; i += 4, j += 2) {
          t.data[i] = t.data[i + 1] = t.data[i + 2] = src[j];
          t.data[i + 3] = src[j + 1];
        }
      }
    },
    texSubImage2D(
      _t: number,
      lvl: number,
      xoff: number,
      yoff: number,
      w: number,
      h: number,
      fmt: number,
      _type: number,
      pixels: ArrayBufferView | null
    ) {
      if (lvl !== 0 || !pixels) return;
      const t = textures.get(state.boundTex2D[state.activeTexUnit]);
      if (!t) return;
      const src = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
      const bpp = fmt === 6408 ? 4 : fmt === 6407 ? 3 : fmt === 6410 ? 2 : 1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const si = (y * w + x) * bpp;
          const di = ((yoff + y) * t.w + (xoff + x)) * 4;
          if (bpp === 4) {
            t.data[di] = src[si];
            t.data[di + 1] = src[si + 1];
            t.data[di + 2] = src[si + 2];
            t.data[di + 3] = src[si + 3];
          } else if (bpp === 3) {
            t.data[di] = src[si];
            t.data[di + 1] = src[si + 1];
            t.data[di + 2] = src[si + 2];
            t.data[di + 3] = 255;
          } else if (bpp === 2) {
            t.data[di] = t.data[di + 1] = t.data[di + 2] = src[si];
            t.data[di + 3] = src[si + 1];
          } else {
            t.data[di] = 255;
            t.data[di + 1] = 255;
            t.data[di + 2] = 255;
            t.data[di + 3] = src[si];
          }
        }
      }
    },

    createFramebuffer() {
      return { id: nextId++ };
    },
    deleteFramebuffer(f: { id?: number } | null) {
      if (f?.id) fbos.delete(f.id);
    },
    bindFramebuffer(_t: number, f: { id?: number } | null) {
      state.boundFbo = f?.id || 0;
    },
    framebufferTexture2D(_t: number, att: number, _tt: number, tex: { id: number } | null) {
      if (att !== 36064 || !state.boundFbo || !tex) return;
      const t = textures.get(tex.id);
      if (!t) return;
      fbos.set(state.boundFbo, {
        id: state.boundFbo,
        colorTexId: t.id,
        w: t.w,
        h: t.h,
        colorBuf: t.data,
        depthBuf: new Float32Array(t.w * t.h).fill(1),
      });
    },
    createRenderbuffer() {
      return { id: nextId++ };
    },
    deleteRenderbuffer(r: { id?: number } | null) {
      if (r?.id) rbos.delete(r.id);
    },
    bindRenderbuffer(_t: number, r: { id?: number } | null) {
      state.boundRbo = r?.id || 0;
    },
    renderbufferStorage(_t: number, _f: number, w: number, h: number) {
      if (state.boundRbo) rbos.set(state.boundRbo, { id: state.boundRbo, w, h });
    },
    framebufferRenderbuffer() {},
    checkFramebufferStatus() {
      return 36053;
    },

    drawArrays(mode: number, first: number, count: number) {
      const idx: number[] = [];
      for (let i = 0; i < count; i++) idx.push(first + i);
      submitDraw(mode, idx);
    },
    drawElements(mode: number, count: number, type: number, offset: number) {
      if (!state.boundElemBuf) return;
      const eb = buffers.get(state.boundElemBuf.id);
      if (!eb) return;
      const dv = new DataView(eb.buffer, eb.byteOffset, eb.byteLength);
      const idx: number[] = [];
      for (let i = 0; i < count; i++) {
        if (type === 5123) idx.push(dv.getUint16(offset + i * 2, true));
        else idx.push(eb[offset + i]);
      }
      submitDraw(mode, idx);
    },
    readPixels(x: number, y: number, w: number, h: number, _fmt: number, _type: number, out: Uint8Array) {
      const fb = getActiveFb();
      for (let r = 0; r < h; r++) {
        const sy = y + r;
        if (sy < 0 || sy >= fb.h) continue;
        const srcStart = (sy * fb.w + x) * 4;
        out.set(fb.colorBuf.subarray(srcStart, srcStart + w * 4), r * w * 4);
      }
    },
    finish() {},
    flush() {},
  });

  return { gl, WebGLRenderingContext };
}

const FBO_SIZE = 256;
const ANCHOR_X = 128;
const ANCHOR_Y = 128;

function extractCroppedSprite(
  pixels: Uint8Array,
  mode: WasmAvatarMode
): WasmAvatarSprite {
  let minX = FBO_SIZE;
  let minY = FBO_SIZE;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < FBO_SIZE; y++) {
    const sy = FBO_SIZE - 1 - y;
    const rowOff = sy * FBO_SIZE * 4;
    for (let x = 0; x < FBO_SIZE; x++) {
      if (pixels[rowOff + x * 4 + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { canvas: createCanvas(1, 1), anchorX: 0, anchorY: 0 };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const canvas = createCanvas(cropW, cropH);
  const g = canvas.getContext("2d");
  const img = g.createImageData(cropW, cropH);
  for (let y = minY; y <= maxY; y++) {
    const sy = FBO_SIZE - 1 - y;
    const dstY = y - minY;
    for (let x = minX; x <= maxX; x++) {
      const si = (sy * FBO_SIZE + x) * 4;
      const di = (dstY * cropW + (x - minX)) * 4;
      const a = pixels[si + 3];
      if (a > 0 && a < 255) {
        img.data[di] = Math.min(255, Math.round((pixels[si] * 255) / a));
        img.data[di + 1] = Math.min(255, Math.round((pixels[si + 1] * 255) / a));
        img.data[di + 2] = Math.min(255, Math.round((pixels[si + 2] * 255) / a));
        img.data[di + 3] = a;
      } else {
        img.data[di] = pixels[si];
        img.data[di + 1] = pixels[si + 1];
        img.data[di + 2] = pixels[si + 2];
        img.data[di + 3] = a;
      }
    }
  }
  g.putImageData(img, 0, 0);

  // Mannequin/player bare feet sit at y = 129 in the 256x256 FBO;
  // Portrait wall bust (tbl[3263], scale=0.5) centers head around (128, 114).
  const rawAnchorY = mode === "portrait" ? 114 : 129;
  return {
    canvas,
    anchorX: ANCHOR_X - minX,
    anchorY: rawAnchorY - minY,
  };
}

export class WasmAvatarRenderer {
  private readonly itemsDb: ItemDatabase;
  private readonly gl: Record<string, any>;
  private readonly fbo: { id: number };
  private readonly moduleObj: any;
  private readonly ex: any;
  private readonly tbl: WebAssembly.Table;
  private readonly appPtr: number;
  private readonly pixBuf = new Uint8Array(FBO_SIZE * FBO_SIZE * 4);
  private readonly cache = new Map<string, WasmAvatarSprite>();

  private constructor(
    itemsDb: ItemDatabase,
    gl: Record<string, any>,
    fbo: { id: number },
    moduleObj: any,
    ex: any,
    tbl: WebAssembly.Table,
    appPtr: number
  ) {
    this.itemsDb = itemsDb;
    this.gl = gl;
    this.fbo = fbo;
    this.moduleObj = moduleObj;
    this.ex = ex;
    this.tbl = tbl;
    this.appPtr = appPtr;
  }

  public static async create(rootDir: string, itemsDb: ItemDatabase): Promise<WasmAvatarRenderer> {
    const manifestPath = path.join(rootDir, "data/client/parts/manifest.json");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const partSize: number = manifest.partSize;
    const partPaths: string[] = manifest.parts.map((p: { file: string }) =>
      path.join(rootDir, "data/client/parts", p.file)
    );
    const partFds = partPaths.map((p) => fs.openSync(p, "r"));

    const readPkgSlice = (start: number, end: number): Uint8Array => {
      const len = end - start;
      const out = new Uint8Array(len);
      let off = 0;
      let cur = start;
      while (off < len) {
        const pIdx = Math.floor(cur / partSize);
        const pOff = cur % partSize;
        const chunk = Math.min(len - off, partSize - pOff);
        fs.readSync(partFds[pIdx], out, off, chunk, pOff);
        off += chunk;
        cur += chunk;
      }
      return out;
    };

    const { gl, WebGLRenderingContext } = makeSoftGL(1024, 768);
    const canvasEl = {
      width: 1024,
      height: 768,
      clientWidth: 1024,
      clientHeight: 768,
      style: { removeProperty() {}, setProperty() {} },
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect() {
        return { left: 0, top: 0, width: 1024, height: 768 };
      },
      getContext(kind: string) {
        return kind === "webgl" || kind === "webgl2" ? gl : null;
      },
    };
    gl.canvas = canvasEl;

    let jsCode = fs.readFileSync(path.join(rootDir, "public/MagnoliaClient-1.50.js"), "utf8");
    jsCode = jsCode.replace(
      /async function processPackageData\(arrayBuffer\)\{[\s\S]*?Module\["removeRunDependency"\]\("datafile_client\.data"\)\}/,
      `async function processPackageData(_unused){
        var files = metadata["files"];
        for (var i = 0; i < files.length; i++) {
          var f = files[i], name = f["filename"], start = f["start"], end = f["end"];
          if (name.startsWith("/audio/")) {
            Module["FS_createDataFile"](name, null, new Uint8Array(0), true, true, true);
            continue;
          }
          var lastSlash = name.lastIndexOf("/");
          var parentPath = lastSlash > 0 ? name.slice(0, lastSlash) : "/";
          var parentNode = FS.lookupPath(parentPath, { parent: false }).node;
          var node = MEMFS.createNode(parentNode, name.slice(lastSlash + 1), 33206, 0);
          node.usedBytes = end - start;
          node._pkgStart = start;
          node._pkgEnd = end;
        }
        Module["removeRunDependency"]("datafile_client.data");
      }`
    );
    jsCode = jsCode.replace(
      /if\(Module\["lowMemoryPreload"\]\)\{await processPackageData\(await fetchRemotePackage\(REMOTE_PACKAGE_NAME,REMOTE_PACKAGE_SIZE\)\);/,
      `if(Module["lowMemoryPreload"]){await processPackageData(null);`
    );
    jsCode = jsCode.replace(
      /stream_ops:\{read\(stream,buffer,offset,length,position\)\{var contents=stream\.node\.contents;/,
      `stream_ops:{read(stream,buffer,offset,length,position){if(!stream.node._loaded){if(stream.node._pkgEnd){stream.node.contents=globalThis.__readPkgSlice(stream.node._pkgStart,stream.node._pkgEnd);stream.node._loaded=true;}else if(stream.node._diskPath){stream.node.contents=globalThis.__readDiskFile(stream.node._diskPath);stream.node._loaded=true;}}var contents=stream.node.contents;`
    );

    const upstreamWasm = fs.readFileSync(path.join(rootDir, "data/client/upstream.wasm"));
    const patchedWasm = appendWasmExports(
      patchClient(upstreamWasm, true, "Autofill", "MagnoliaPS", path.join(rootDir, "public/cache")),
      { avatarUpdate: 1945 }
    );

    let moduleObj: any;
    const ctxObj: Record<string, any> = {
      console: {
        log() {},
        info() {},
        warn() {},
        error: console.error.bind(console),
      },
      Buffer,
      Uint8Array,
      Int8Array,
      Int16Array,
      Uint16Array,
      Int32Array,
      Uint32Array,
      Float32Array,
      Float64Array,
      BigInt64Array,
      DataView,
      ArrayBuffer,
      Math,
      JSON,
      Date,
      Promise,
      Error,
      TypeError,
      RangeError,
      RegExp,
      Map,
      Set,
      Object,
      Array,
      Number,
      String,
      Boolean,
      Symbol,
      Proxy,
      Reflect,
      TextEncoder,
      TextDecoder,
      URL: Object.assign(URL, { createObjectURL: () => "blob:0", revokeObjectURL() {} }),
      Blob: class {
        get size() {
          return 0;
        }
      },
      Audio: class {
        src = "";
        loop = false;
        volume = 1;
        currentTime = 0;
        play() {
          return Promise.resolve();
        }
        pause() {}
        addEventListener() {}
        load() {}
        cloneNode() {
          return this;
        }
      },
      WebAssembly,
      WebGLRenderingContext,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      queueMicrotask,
      require,
      process,
      __dirname: path.join(rootDir, "public"),
      __filename: path.join(rootDir, "public/MagnoliaClient-1.50.js"),
      __readPkgSlice: readPkgSlice,
      __readDiskFile: (p: string) => new Uint8Array(fs.readFileSync(p)),
      performance: { now: () => performance.now(), timeOrigin: performance.timeOrigin },
      requestAnimationFrame() {
        return 1;
      },
      cancelAnimationFrame() {},
      addEventListener() {},
      removeEventListener() {},
      window: null,
      self: null,
      document: {
        URL: "http://localhost/",
        createElement(tag: string) {
          return tag === "canvas" ? canvasEl : { style: {}, addEventListener() {} };
        },
        getElementById(id: string) {
          return id === "canvas" ? canvasEl : null;
        },
        querySelector(sel: string) {
          return sel.includes("canvas") ? canvasEl : null;
        },
        querySelectorAll(sel: string) {
          return sel.includes("canvas") ? [canvasEl] : [];
        },
        addEventListener() {},
        removeEventListener() {},
        hidden: false,
        body: { appendChild() {}, style: {} },
      },
      navigator: { userAgent: "Node", hardwareConcurrency: 4, platform: "Linux" },
      location: { href: "http://localhost/", pathname: "/", search: "", hash: "" },
      screen: { width: 1024, height: 768 },
      devicePixelRatio: 1,
      innerWidth: 1024,
      innerHeight: 768,
      Module: null,
    };
    ctxObj.window = ctxObj;
    ctxObj.self = ctxObj;
    ctxObj.globalThis = ctxObj;

    let onRT!: () => void;
    let onRTErr!: (err: unknown) => void;
    const rtPromise = new Promise<void>((res, rej) => {
      onRT = res;
      onRTErr = rej;
    });

    moduleObj = {
      canvas: canvasEl,
      lowMemoryPreload: true,
      noAudioDecoding: true,
      noImageDecoding: true,
      getRandomValue: () => (Math.random() * 0x100000000) >>> 0,
      instantiateWasm(imports: WebAssembly.Imports, done: (inst: WebAssembly.Instance, mod: WebAssembly.Module) => void) {
        WebAssembly.compile(new Uint8Array(patchedWasm))
          .then((mod) =>
            WebAssembly.instantiate(mod, imports).then((inst) => {
              moduleObj._wasmExports = inst.exports;
              done(inst, mod);
            })
          )
          .catch(onRTErr);
        return {};
      },
      print() {},
      printErr() {},
      onRuntimeInitialized() {
        try {
          try {
            ctxObj.FS.mkdir("/cache");
          } catch {}
          try {
            ctxObj.FS.unlink("/cache/items.dat");
          } catch {}
          ctxObj.FS.writeFile("/cache/items.dat", new Uint8Array(itemsDb.rawItemsDat));
          try {
            ctxObj.FS.unlink("/items.dat");
          } catch {}
          ctxObj.FS.writeFile("/items.dat", new Uint8Array(itemsDb.rawItemsDat));

          const overlayDir = (baseDir: string, vfsPrefix: string) => {
            if (!fs.existsSync(baseDir)) return;
            for (const ent of fs.readdirSync(baseDir, { withFileTypes: true })) {
              const full = path.join(baseDir, ent.name);
              const rel = vfsPrefix ? `${vfsPrefix}/${ent.name}` : ent.name;
              if (ent.isDirectory()) {
                if (rel === "audio" || rel.startsWith("audio/")) continue;
                try {
                  ctxObj.FS.mkdir(`/${rel}`);
                } catch {}
                try {
                  ctxObj.FS.mkdir(`/cache/${rel}`);
                } catch {}
                overlayDir(full, rel);
              } else if (ent.isFile() && !rel.endsWith("items.dat") && !rel.endsWith(".json")) {
                const st = fs.statSync(full);
                for (const dst of [`/${rel}`, `/cache/${rel}`]) {
                  try {
                    ctxObj.FS.unlink(dst);
                  } catch {}
                  try {
                    const lastSlash = dst.lastIndexOf("/");
                    const parentPath = lastSlash > 0 ? dst.slice(0, lastSlash) : "/";
                    const name = dst.slice(lastSlash + 1);
                    ctxObj.FS.createDataFile(parentPath, name, new Uint8Array(0), true, true, true);
                    const node = ctxObj.FS.lookupPath(dst, { parent: false }).node;
                    node.usedBytes = st.size;
                    node._diskPath = full;
                  } catch {}
                }
              }
            }
          };
          overlayDir(path.join(rootDir, "data/cache"), "");
          overlayDir(path.join(rootDir, "public/cache"), "");
          onRT();
        } catch (err) {
          onRTErr(err);
        }
      },
    };
    ctxObj.Module = moduleObj;
    const vmCtx = vm.createContext(ctxObj);
    vm.runInContext(jsCode, vmCtx);
    await rtPromise;

    gl.skipDraw = true;
    try {
      moduleObj.ccall("mainf", null, [], []);
    } catch (e) {
      if (e !== "unwind") throw e;
    }
    for (let i = 0; i < 3; i++) {
      try {
        vmCtx.MainLoop.func();
      } catch {}
    }

    const ex = moduleObj._wasmExports;
    const tbl: WebAssembly.Table = moduleObj.wasmTable || vmCtx.wasmTable;
    const appPtr = moduleObj.HEAP32[393364 >> 2];
    const glcPtr = moduleObj.HEAP32[(appPtr + 1800) >> 2];
    const itemsMgr = appPtr + 1804;

    const sBuf = ex.Pe(64);
    const sErr = ex.Pe(16);
    const strData = ex.Pe(32);
    try {
      moduleObj.HEAPU8.fill(0, sBuf, sBuf + 64);
      moduleObj.HEAPU8.fill(0, sErr, sErr + 16);
      const pathStr = "/cache/items.dat";
      moduleObj.HEAPU8.set(Buffer.from(pathStr + "\0"), strData);
      const dv0 = new DataView(moduleObj.HEAPU8.buffer);
      dv0.setUint32(sBuf, strData, true);
      dv0.setUint32(sBuf + 4, pathStr.length, true);
      dv0.setUint32(sBuf + 8, (0x80000000 | 32) >>> 0, true);
      const bufPtr = (tbl.get(1216) as Function)(393176, sBuf, sErr, 0, 0);
      (tbl.get(1760) as Function)(itemsMgr, bufPtr, 0);
      ex.Qe(bufPtr);
    } finally {
      ex.Qe(strData);
      ex.Qe(sBuf);
      ex.Qe(sErr);
    }

    const fakeWr = ex.Pe(128);
    moduleObj.HEAPU8.fill(0, fakeWr, fakeWr + 128);
    moduleObj.HEAPF32[(fakeWr + 12 + 20) >> 2] = 1.0;
    moduleObj.HEAPF32[(fakeWr + 12 + 24) >> 2] = 1.0;
    moduleObj.HEAP32[(glcPtr + 144) >> 2] = fakeWr;

    gl.skipDraw = false;
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, FBO_SIZE, FBO_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    return new WasmAvatarRenderer(itemsDb, gl, fbo, moduleObj, ex, tbl, appPtr);
  }

  private resolveSlots(opts: WasmAvatarOptions): number[] {
    const slots = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (opts.slots && opts.slots.length > 0) {
      for (let i = 0; i < Math.min(10, opts.slots.length); i++) {
        slots[i] = opts.slots[i] || 0;
      }
      return slots;
    }
    const candidates = [
      opts.mask,
      opts.shirt,
      opts.pants,
      opts.feet,
      opts.face,
      opts.hand,
      opts.back,
      opts.hair,
      opts.neck,
      opts.ances,
    ];
    for (const id of candidates) {
      if (!id) continue;
      const def = this.itemsDb.get(id);
      if (!def) continue;
      const cType = def.actionType === 107 ? 9 : def.clothingType;
      if (cType !== undefined && cType >= 0 && cType < 10) {
        slots[cType] = id;
      }
    }
    return slots;
  }

  public render(opts: WasmAvatarOptions, mode: WasmAvatarMode): WasmAvatarSprite {
    const isPortrait = mode === "portrait";
    const defaultSkin = mode === "mannequin" ? 0xe6e6e6ff : 0x8295c3ff;
    const skin = (opts.skinColor && opts.skinColor !== 0 ? opts.skinColor : defaultSkin) >>> 0;
    const hairColor =
      mode === "mannequin"
        ? 0xffffffff
        : opts.hairColor && (opts.hairColor & 0xff) !== 0
          ? opts.hairColor >>> 0
          : 0xffffffff;
    const expr = isPortrait ? Math.max(0, (opts.expression ?? 1) - 1) : (opts.expression ?? 0) & 0xff;
    const chatExpr = isPortrait ? expr : (opts.chatExpression ?? 0) & 0xff;
    const pose = isPortrait ? 0 : (opts.pose ?? 0) & 0xff;
    const facing = isPortrait ? 0 : opts.flipX ? 1 : 0;
    const slots = this.resolveSlots(opts);

    const key = `${mode}|${skin}|${hairColor}|${expr}|${chatExpr}|${pose}|${facing}|${slots.join(",")}`;
    const hit = this.cache.get(key);
    if (hit) return hit;

    const ex = this.ex;
    const mod = this.moduleObj;
    const fake = ex.Pe(2048);
    const state = ex.Pe(1056);
    const scale = ex.Pe(8);
    const dv = new DataView(mod.HEAPU8.buffer);
    const origT460 = dv.getUint32(this.appPtr + 460, true);
    const origT468 = dv.getUint32(this.appPtr + 468, true);

    try {
      mod.HEAPU8.fill(0, fake, fake + 2048);
      mod.HEAPU8.fill(0, state, state + 1056);

      dv.setUint32(fake + 1572, skin, true);
      dv.setFloat32(fake + 0, ANCHOR_X, true);
      dv.setFloat32(fake + 4, ANCHOR_Y, true);
      dv.setFloat32(fake + 292, 250, true);
      dv.setUint8(fake + 141, facing);
      for (let i = 0; i < 10; i++) {
        dv.setUint16(fake + 1576 + i * 2, slots[i] || 0, true);
      }

      (this.tbl.get(3088) as Function)(state, fake);
      dv.setUint32(state + 860, fake, true);
      mod.HEAPU8[state + 101] = 0;
      ex.portraitApply(state, fake);

      dv.setUint32(state + 40, skin, true);
      dv.setUint32(state + 44, mode === "mannequin" ? 0xffffffff : skin, true);
      dv.setUint32(state + 48, hairColor, true);
      dv.setFloat32(state + 56, ANCHOR_X, true);
      dv.setFloat32(state + 60, ANCHOR_Y, true);
      dv.setFloat32(state + 240, ANCHOR_X - 7 + (facing ? 14 : 0), true);
      dv.setFloat32(state + 244, ANCHOR_Y - 12, true);
      dv.setFloat32(state + 276, 1, true);
      dv.setFloat32(state + 280, 1, true);
      dv.setFloat32(state + 908, -1, true);
      dv.setFloat32(state + 912, -1, true);
      mod.HEAPU8[state + 108] = facing;

      if (isPortrait) {
        mod.HEAPU8[state + 184] = 0;
        mod.HEAPU8[state + 309] = expr;
      } else {
        // Exact pose initializers & peak keyframe ticks from Func 4600 / 1947 / 2870..2881 / 5480..5492
        const POSE_SIM_CFG: Record<
          number,
          { ticks: number; p160?: number; p168?: number; p185?: number; p186?: number; p132?: number; p156?: number; p164?: number; e184?: number }
        > = {
          7: { ticks: 18 },
          8: { ticks: 36, p160: 1, p168: -2 },
          9: { ticks: 18, p160: -1, p168: -1 },
          10: { ticks: 12 },
          11: { ticks: 12 },
          12: { ticks: 18, p160: 1, p168: 1 },
          13: { ticks: 24, p160: 1, p168: 1 },
          15: { ticks: 16 },
          16: { ticks: 16 },
          18: { ticks: 14 },
          21: { ticks: 16 },
          22: { ticks: 1, p160: 1, p168: -1, e184: 12 },
          23: { ticks: 18, p132: 0.25 },
          24: { ticks: 16 },
          25: { ticks: 42, p160: 1, p168: 1 },
          26: { ticks: 24, p160: 1, p168: 1 },
          27: { ticks: 16 },
          28: { ticks: 36, p160: 1, p168: 1, p186: 1 },
          29: { ticks: 30, p160: -2, p168: 0, p156: -2, p164: 0, p186: 1 },
          30: { ticks: 16 },
          31: { ticks: 12 },
          32: { ticks: 12 },
          33: { ticks: 30 },
          34: { ticks: 16, e184: 12 },
          35: { ticks: 20, e184: 17 },
          36: { ticks: 20, e184: 9 },
        };
        const cfg = pose > 0 ? POSE_SIM_CFG[pose] : undefined;
        mod.HEAPU8[state + 184] = expr > 0 ? expr : (cfg?.e184 ?? 0);
        mod.HEAPU8[state + 309] = chatExpr;
        mod.HEAPU8[state + 124] = pose;

        if (pose > 0) {
          mod.HEAPU8[state + 185] = cfg?.p185 ?? 0;
          mod.HEAPU8[state + 186] = cfg?.p186 ?? 0;
          if (cfg?.p132 !== undefined) dv.setFloat32(state + 132, cfg.p132, true);
          if (cfg?.p156 !== undefined) dv.setFloat32(state + 156, cfg.p156, true);
          if (cfg?.p160 !== undefined) dv.setFloat32(state + 160, cfg.p160, true);
          if (cfg?.p164 !== undefined) dv.setFloat32(state + 164, cfg.p164, true);
          if (cfg?.p168 !== undefined) dv.setFloat32(state + 168, cfg.p168, true);

          const ticks = cfg?.ticks ?? 12;
          mod.HEAPU8[state + 109] = 1; // Suppress world particle spawning in headless simulation
          dv.setInt32(this.appPtr + 488, 33, true);
          for (let t = 0; t < ticks; t++) {
            if (mod.HEAPU8[state + 124] === 0) {
              mod.HEAPU8[state + 124] = pose;
            }
            ex.avatarUpdate(state);
          }
          mod.HEAPU8[state + 109] = 0;
          if (expr > 0) {
            mod.HEAPU8[state + 184] = expr;
          }
          mod.HEAPU8[state + 309] = chatExpr;
        }
        // Keep all wings in resting/non-flapping pose (Func 4402: state+103=1, (time/200)&1=1; Func 1941/2619: state+868=3.0)
        mod.HEAPU8[state + 103] = 1;
        dv.setFloat32(state + 868, 3.0, true);
        dv.setUint32(this.appPtr + 460, 200, true);
        dv.setUint32(this.appPtr + 468, 200, true);
      }

      dv.setFloat32(scale, 1, true);
      dv.setFloat32(scale + 4, 1, true);

      this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.fbo);
      this.gl.viewport(0, FBO_SIZE - 768, 1024, 768);
      this.gl.depthMask(true);
      this.gl.clearDepth(1);
      this.gl.clearColor(0, 0, 0, 0);
      this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);

      const res = ex.portraitResources();
      if (isPortrait) {
        (this.tbl.get(3263) as Function)(res, state, 0);
      } else {
        ex.portraitDraw(res, state, 0, 0, 0, scale);
      }
      (this.tbl.get(1336) as Function)(392580, 0);

      this.gl.readPixels(0, 0, FBO_SIZE, FBO_SIZE, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.pixBuf);
      const sprite = extractCroppedSprite(this.pixBuf, mode);

      if (this.cache.size >= 512) {
        const firstKey = this.cache.keys().next().value;
        if (firstKey !== undefined) this.cache.delete(firstKey);
      }
      this.cache.set(key, sprite);
      return sprite;
    } finally {
      dv.setUint32(this.appPtr + 460, origT460, true);
      dv.setUint32(this.appPtr + 468, origT468, true);
      ex.portraitDestroy(state);
      ex.Qe(fake);
      ex.Qe(state);
      ex.Qe(scale);
    }
  }
}

let singletonPromise: Promise<WasmAvatarRenderer> | null = null;
let singletonRoot: string | null = null;

export function getWasmAvatarRenderer(rootDir: string, itemsDb: ItemDatabase): Promise<WasmAvatarRenderer> {
  if (!singletonPromise || singletonRoot !== rootDir) {
    singletonRoot = rootDir;
    singletonPromise = WasmAvatarRenderer.create(rootDir, itemsDb).catch((err) => {
      singletonPromise = null;
      throw err;
    });
  }
  return singletonPromise;
}
