import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import type { ItemDatabase } from "../database/items";
import { PART_SIZE } from "../client/data-package";

export interface RawItemSpriteMeta {
  id: number;
  name: string;
  flags: number;
  texture: string;
  tx: number;
  ty: number;
  spreadType: number;
  actionType: number;
  visualEffect: number;
  collisionType: number;
  clothingType: number;
  isSeed: boolean;
  seedBase: number;
  seedOverlay: number;
  treeBase: number;
  treeLeaves: number;
  seedColor: number;
  seedColor2: number;
  growTime: number;
  texture2: string;
}

export interface DecodedSheet {
  width: number;
  height: number;
  origWidth?: number;
  origHeight?: number;
  rgba: Buffer; // top-to-bottom RGBA8888
}

export interface RtFontGlyph {
  bmpX: number;
  bmpY: number;
  w: number;
  h: number;
  xOffset: number;
  yOffset: number;
  xAdvance: number;
}

export interface DecodedRtFont {
  lineHeight: number;
  lineSpacing: number;
  blankCharWidth: number;
  firstChar: number;
  lastChar: number;
  glyphs: Map<number, RtFontGlyph>;
  kerning: Map<number, number>; // key = (first << 16) | second
  colorStates: Map<string, string>; // e.g. "#" -> "#ff8ff3", "w" -> "#ffffff"
  atlas: DecodedSheet;
}

interface VfsSlice {
  start: number;
  end: number;
}

const SECRET_KEY = "PBG892FXX982ABC*";

// Precomputed IEEE 802.3 CRC32 table for fast zero-dependency PNG encoding
const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.allocUnsafe(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  if (data.length > 0) data.copy(out, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

export function encodeRgbaPng(width: number, height: number, rgba: Buffer): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth 8
  ihdr[9] = 6; // color type 6 = RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const rawScanlines = Buffer.allocUnsafe((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const dstOff = y * (stride + 1);
    rawScanlines[dstOff] = 0; // Filter type 0 (None)
    rgba.copy(rawScanlines, dstOff + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(rawScanlines, { level: 6 });

  return Buffer.concat([
    sig,
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", compressed),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const TRANSPARENT_1X1_PNG = encodeRgbaPng(1, 1, Buffer.from([0, 0, 0, 0]));

export class ItemIconRenderer {
  private readonly rootDir: string;
  private readonly itemsDb: ItemDatabase;
  private initialized = false;
  private readonly itemMeta = new Map<number, RawItemSpriteMeta>();
  private readonly vfsIndex = new Map<string, VfsSlice>();
  private readonly sheetCache = new Map<string, DecodedSheet | null>();
  private readonly pngCache = new Map<number, Buffer>();
  private readonly rtfontCache = new Map<string, DecodedRtFont | null>();

  constructor(itemsDb: ItemDatabase, rootDir: string) {
    this.itemsDb = itemsDb;
    this.rootDir = rootDir;
  }

  private ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;

    try {
      this.parseItemsDat(this.itemsDb.rawItemsDat);
    } catch (err) {
      console.warn("[ItemIconRenderer] Failed to parse rawItemsDat:", err);
    }

    try {
      const loaderFile = path.join(this.rootDir, "public", "MagnoliaClient-1.50.js");
      if (fs.existsSync(loaderFile)) {
        const text = fs.readFileSync(loaderFile, "utf8");
        const re = /\{filename:"([^"]+)",start:(\d+),end:(\d+)\}/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(text)) !== null) {
          this.vfsIndex.set(m[1], {
            start: Number(m[2]),
            end: Number(m[3]),
          });
        }
      }
    } catch (err) {
      console.warn("[ItemIconRenderer] Failed to index VFS offsets:", err);
    }
  }

  private parseItemsDat(buf: Buffer): void {
    const version = buf.readUInt16LE(0);
    const count = buf.readUInt32LE(2);
    let pos = 6;

    const readStr = (): string => {
      const len = buf.readUInt16LE(pos);
      pos += 2;
      const s = buf.toString("latin1", pos, pos + len);
      pos += len;
      return s;
    };

    for (let idx = 0; idx < count && pos < buf.length; idx++) {
      const id = buf.readUInt32LE(pos);
      const flags = buf.readUInt16LE(pos + 4);
      const actionType = buf[pos + 6];
      pos += 8;

      const nameLen = buf.readUInt16LE(pos);
      pos += 2;
      const nameChars = Buffer.allocUnsafe(nameLen);
      for (let i = 0; i < nameLen; i++) {
        nameChars[i] = buf[pos + i] ^ SECRET_KEY.charCodeAt((i + id) % 16);
      }
      pos += nameLen;
      const name = nameChars.toString("utf8");

      const texture = readStr();
      const visualEffect = buf[pos + 4];
      const tx = buf[pos + 9];
      const ty = buf[pos + 10];
      const spreadType = buf[pos + 11];
      const collisionType = buf[pos + 13];
      const clothingType = buf[pos + 19];
      pos += 23;

      readStr(); // extraFile
      pos += 8; // extraFileHash(4) + audioVolume(4)
      readStr(); // petName
      readStr(); // petPrefix
      readStr(); // petSuffix
      readStr(); // petAbility

      const seedBase = buf[pos];
      const seedOverlay = buf[pos + 1];
      const treeBase = buf[pos + 2];
      const treeLeaves = buf[pos + 3];
      const seedColor = (0xff000000 | (buf.readUInt32BE(pos + 4) & 0xffffff)) >>> 0;
      const seedColor2 = (0xff000000 | (buf.readUInt32BE(pos + 8) & 0xffffff)) >>> 0;
      const growTime = buf.readUInt32LE(pos + 16);
      pos += 24;

      readStr(); // extraOptions
      const texture2 = readStr();
      readStr(); // extraOptions2
      pos += 80;

      if (version >= 11) readStr();
      if (version >= 12) pos += 13;
      if (version >= 13) pos += 4;
      if (version >= 14) pos += 4;
      if (version >= 15) {
        pos += 25;
        readStr();
      }
      if (version >= 16) readStr();
      if (version >= 17) pos += 4;
      if (version >= 18) pos += 4;

      const isSeed = (id % 2 === 1 && actionType === 19) || name.endsWith(" Seed");
      this.itemMeta.set(id, {
        id,
        name,
        flags,
        texture,
        tx,
        ty,
        spreadType,
        actionType,
        visualEffect,
        collisionType,
        clothingType,
        isSeed,
        seedBase,
        seedOverlay,
        treeBase,
        treeLeaves,
        seedColor,
        seedColor2,
        growTime,
        texture2,
      });
    }
  }

  public readVfsFile(vfsPath: string): Buffer | null {
    this.ensureInitialized();
    const norm = vfsPath.replace(/\\/g, "/");
    const rel = norm.replace(/^\/+/, "");
    const diskCandidates = [
      path.join(this.rootDir, "public", "cache", rel),
      path.join(this.rootDir, "public", rel),
      path.join(this.rootDir, "data", "cache", rel),
      path.join(this.rootDir, "tools", "gt", "Growtopia", rel),
    ];
    for (const full of diskCandidates) {
      if (fs.existsSync(full)) {
        try {
          return fs.readFileSync(full);
        } catch {
          // try next candidate
        }
      }
    }

    const candidates = [
      "/" + rel,
      rel.startsWith("game/") || rel.startsWith("interface/") || rel.startsWith("GameData/") ? "/" + rel : "/game/" + rel,
    ];
    let slice: VfsSlice | undefined;
    for (const k of candidates) {
      slice = this.vfsIndex.get(k);
      if (slice && slice.end > slice.start) break;
    }
    if (!slice || slice.end <= slice.start) return null;

    const partsDir = path.join(this.rootDir, "data", "client", "parts");
    const singleData = path.join(this.rootDir, "data", "client", "client.data");
    const totalLen = slice.end - slice.start;
    const out = Buffer.allocUnsafe(totalLen);

    try {
      if (fs.existsSync(partsDir)) {
        let cur = slice.start;
        let written = 0;
        while (cur < slice.end) {
          const partIdx = Math.floor(cur / PART_SIZE);
          const partOff = cur % PART_SIZE;
          const take = Math.min(slice.end - cur, PART_SIZE - partOff);
          const partFile = path.join(partsDir, `part-${String(partIdx).padStart(3, "0")}.bin`);
          const fd = fs.openSync(partFile, "r");
          try {
            fs.readSync(fd, out, written, take, partOff);
          } finally {
            fs.closeSync(fd);
          }
          cur += take;
          written += take;
        }
        return out;
      }
      if (fs.existsSync(singleData)) {
        const fd = fs.openSync(singleData, "r");
        try {
          fs.readSync(fd, out, 0, totalLen, slice.start);
        } finally {
          fs.closeSync(fd);
        }
        return out;
      }
    } catch {
      return null;
    }
    return null;
  }

  private readRawRttex(relGamePath: string): Buffer | null {
    const cleanRel = relGamePath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (cleanRel.startsWith("interface/") || cleanRel.startsWith("game/") || cleanRel.startsWith("GameData/")) {
      const direct = this.readVfsFile("/" + cleanRel);
      if (direct) return direct;
    }
    const stripped = cleanRel.replace(/^game\//i, "");
    const diskCandidates = [
      path.join(this.rootDir, "public", "cache", "game", stripped),
      path.join(this.rootDir, "public", "GameData", stripped),
      path.join(this.rootDir, "data", "cache", "game", stripped),
      path.join(this.rootDir, "tools", "gt", "Growtopia", "game", stripped),
    ];
    for (const full of diskCandidates) {
      if (fs.existsSync(full)) {
        try {
          return fs.readFileSync(full);
        } catch {
          // try next candidate
        }
      }
    }

    const vfsKey = stripped.startsWith("interface/") ? "/" + stripped : "/game/" + stripped;
    return this.readVfsFile(vfsKey);
  }

  public decodeRttexBuffer(raw: Buffer): DecodedSheet | null {
    if (!raw || raw.length < 6) return null;
    let rttxtr = raw;
    try {
      if (raw.subarray(0, 6).toString("ascii") === "RTPACK") {
        if (raw.length < 32) return null;
        rttxtr = zlib.inflateSync(raw.subarray(32));
      }
    } catch {
      return null;
    }

    if (rttxtr.length < 124 || rttxtr.subarray(0, 6).toString("ascii") !== "RTTXTR") {
      return null;
    }

    const height = rttxtr.readInt32LE(8);
    const width = rttxtr.readInt32LE(12);
    const format = rttxtr.readInt32LE(16);
    const rawOrigHeight = rttxtr.readInt32LE(20);
    const rawOrigWidth = rttxtr.readInt32LE(24);
    const usesAlpha = rttxtr[28] !== 0;
    const bpp = format === 5121 ? (usesAlpha ? 4 : 3) : 4;
    const pixelOffset = 124;

    if (width <= 0 || height <= 0 || width > 4096 || height > 4096 || pixelOffset + width * height * bpp > rttxtr.length) {
      return null;
    }

    const rgba = Buffer.allocUnsafe(width * height * 4);
    for (let y = 0; y < height; y++) {
      const srcRow = height - 1 - y; // RTTEX stores rows bottom-to-top
      const srcBase = pixelOffset + srcRow * width * bpp;
      const dstBase = y * width * 4;
      if (bpp === 4) {
        rttxtr.copy(rgba, dstBase, srcBase, srcBase + width * 4);
      } else {
        for (let x = 0; x < width; x++) {
          const s = srcBase + x * 3;
          const d = dstBase + x * 4;
          rgba[d] = rttxtr[s];
          rgba[d + 1] = rttxtr[s + 1];
          rgba[d + 2] = rttxtr[s + 2];
          rgba[d + 3] = 255;
        }
      }
    }

    const origWidth = rawOrigWidth > 0 && rawOrigWidth <= width ? rawOrigWidth : width;
    const origHeight = rawOrigHeight > 0 && rawOrigHeight <= height ? rawOrigHeight : height;

    return { width, height, origWidth, origHeight, rgba };
  }

  private getDecodedSheet(relGamePath: string): DecodedSheet | null {
    const key = relGamePath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (this.sheetCache.has(key)) {
      return this.sheetCache.get(key) || null;
    }

    const raw = this.readRawRttex(key);
    const decoded = raw ? this.decodeRttexBuffer(raw) : null;
    if (!decoded) {
      this.sheetCache.set(key, null);
      return null;
    }

    if (decoded.width * decoded.height > 1024 * 1024) {
      return decoded;
    }

    if (this.sheetCache.size >= 24) {
      const oldest = this.sheetCache.keys().next().value;
      if (oldest !== undefined) this.sheetCache.delete(oldest);
    }

    this.sheetCache.set(key, decoded);
    return decoded;
  }

  public getItemSpriteMeta(itemId: number): RawItemSpriteMeta | null {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id < 0) return null;
    this.ensureInitialized();
    return this.itemMeta.get(id) || null;
  }

  public getRtFont(vfsPath: string): DecodedRtFont | null {
    this.ensureInitialized();
    if (this.rtfontCache.has(vfsPath)) return this.rtfontCache.get(vfsPath) || null;
    const rawCompressed = this.readVfsFile(vfsPath);
    if (!rawCompressed || rawCompressed.length < 152) {
      this.rtfontCache.set(vfsPath, null);
      return null;
    }
    let raw = rawCompressed;
    try {
      if (raw.subarray(0, 6).toString("ascii") === "RTPACK") {
        raw = zlib.inflateSync(raw.subarray(32));
      }
    } catch {
      this.rtfontCache.set(vfsPath, null);
      return null;
    }
    if (raw.length < 152 || raw.subarray(0, 6).toString("ascii") !== "RTFONT") {
      this.rtfontCache.set(vfsPath, null);
      return null;
    }

    const lineHeight = raw.readUInt16LE(10);
    const lineSpacing = raw.readUInt16LE(12);
    const firstChar = raw.readInt16LE(18);
    const lastChar = raw.readInt16LE(20);
    const blankCharWidth = raw.readUInt16LE(22);
    const numStates = raw.readUInt16LE(24);
    const numKerning = raw.readUInt16LE(26);
    const charCount = Math.max(0, lastChar - firstChar);

    const glyphs = new Map<number, RtFontGlyph>();
    let off = 152;
    for (let i = 0; i < charCount && off + 32 <= raw.length; i++, off += 32) {
      const charCode = firstChar + i;
      glyphs.set(charCode, {
        bmpX: raw.readInt16LE(off + 0),
        bmpY: raw.readInt16LE(off + 2),
        w: raw.readInt16LE(off + 4),
        h: raw.readInt16LE(off + 6),
        xOffset: raw.readInt16LE(off + 8),
        yOffset: raw.readInt16LE(off + 10),
        xAdvance: raw.readInt16LE(off + 28),
      });
    }

    const colorStates = new Map<string, string>();
    for (let i = 0; i < numStates && off + 8 <= raw.length; i++, off += 8) {
      const r = raw[off + 1];
      const g = raw[off + 2];
      const b = raw[off + 3];
      const ch = String.fromCharCode(raw[off + 4]);
      colorStates.set(
        ch,
        `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`
      );
    }

    const kerning = new Map<number, number>();
    for (let i = 0; i < numKerning && off + 6 <= raw.length; i++, off += 6) {
      const first = raw.readInt16LE(off);
      const second = raw.readInt16LE(off + 2);
      const amount = raw.readInt16LE(off + 4);
      kerning.set((first << 16) | (second & 0xffff), amount);
    }

    const rttexIdx = raw.indexOf(Buffer.from("RTTXTR"), off);
    const atlas = rttexIdx !== -1 ? this.decodeRttexBuffer(raw.subarray(rttexIdx)) : null;
    if (!atlas) {
      this.rtfontCache.set(vfsPath, null);
      return null;
    }

    const parsed: DecodedRtFont = {
      lineHeight,
      lineSpacing,
      blankCharWidth,
      firstChar,
      lastChar,
      glyphs,
      kerning,
      colorStates,
      atlas,
    };
    this.rtfontCache.set(vfsPath, parsed);
    return parsed;
  }

  private cropTile32(sheet: DecodedSheet, tileX: number, tileY: number): Buffer | null {
    const pxX = tileX * 32;
    const pxY = tileY * 32;
    if (pxX < 0 || pxY < 0 || pxX + 32 > sheet.width || pxY + 32 > sheet.height) return null;

    const tile = Buffer.allocUnsafe(32 * 32 * 4);
    let nonEmpty = false;
    for (let row = 0; row < 32; row++) {
      const srcStart = ((pxY + row) * sheet.width + pxX) * 4;
      const dstStart = row * 32 * 4;
      sheet.rgba.copy(tile, dstStart, srcStart, srcStart + 32 * 4);
      if (!nonEmpty) {
        for (let a = dstStart + 3; a < dstStart + 128; a += 4) {
          if (tile[a] > 0) {
            nonEmpty = true;
            break;
          }
        }
      }
    }
    return nonEmpty ? tile : null;
  }

  /** Decodes any packed /game/*.rttex texture (avatar parts, skies, clouds...). */
  public getPackedTexture(relGamePath: string): DecodedSheet | null {
    this.ensureInitialized();
    return this.getDecodedSheet(relGamePath);
  }

  public getIconPng(itemId: number): Buffer {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id <= 0) return TRANSPARENT_1X1_PNG;

    const cached = this.pngCache.get(id);
    if (cached) return cached;

    const tile = this.getIconRgba(id);
    if (!tile) return TRANSPARENT_1X1_PNG;
    const png = encodeRgbaPng(32, 32, tile);
    if (this.pngCache.size >= 2048) {
      const oldest = this.pngCache.keys().next().value;
      if (oldest !== undefined) this.pngCache.delete(oldest);
    }
    this.pngCache.set(id, png);
    return png;
  }

  // Raw cell from the item's primary texture sheet (used by world rendering for
  // spread_type variants). Offsets are relative to items.dat texture_x/texture_y.
  public getSpriteCell(itemId: number, cellX: number, cellY: number): Buffer | null {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id <= 0) return null;

    this.ensureInitialized();
    const meta = this.itemMeta.get(id);
    if (!meta || meta.name === "Unavailable Item") return null;

    const cleanTex = meta.texture.replace(/\\/g, "/").replace(/^\/+/, "").replace(/^game\//i, "");
    const sheet = this.getDecodedSheet(cleanTex);
    if (!sheet) return null;
    return this.cropTile32(sheet, meta.tx + cellX, meta.ty + cellY);
  }

  public getSpreadType(itemId: number): number {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id <= 0) return 0;
    this.ensureInitialized();
    return this.itemMeta.get(id)?.spreadType ?? 0;
  }

  // Raw 32x32 RGBA sprite of an item, or null when it has no sprite.
  public getIconRgba(itemId: number): Buffer | null {
    const id = Math.floor(Number(itemId));
    if (!Number.isFinite(id) || id <= 0) return null;

    this.ensureInitialized();

    let meta = this.itemMeta.get(id);
    if (!meta || meta.name === "Unavailable Item") {
      return null;
    }

    // If a seed item uses generic seed sheet, prefer its parent item's icon with subtle seed badge or parent icon
    if (meta.isSeed && id > 0 && this.itemMeta.has(id - 1)) {
      const parentMeta = this.itemMeta.get(id - 1)!;
      if (parentMeta && parentMeta.name !== "Unavailable Item") {
        meta = parentMeta;
      }
    }

    const cleanTex = meta.texture.replace(/\\/g, "/").replace(/^\/+/, "").replace(/^game\//i, "");
    const candidates: string[] = [];
    if ((meta.actionType === 20 || meta.actionType === 107) && cleanTex.endsWith(".rttex") && !cleanTex.endsWith("_icon.rttex")) {
      candidates.push(cleanTex.slice(0, -6) + "_icon.rttex");
    }
    candidates.push(cleanTex);

    for (const cand of candidates) {
      const sheet = this.getDecodedSheet(cand);
      if (!sheet) continue;

      const isIconSheet = cand.endsWith("_icon.rttex");
      const isShoesIcon = isIconSheet && meta.actionType === 20 && meta.clothingType === 3;
      let ix = meta.tx;
      let iy = isShoesIcon ? meta.ty * 2 : meta.ty;
      if (!isIconSheet) {
        if (meta.spreadType === 2 || meta.spreadType === 5) {
          ix += 4;
          iy += 1;
        } else if (meta.spreadType === 3 || meta.spreadType === 9) {
          ix += 3;
        } else if (meta.spreadType === 4) {
          ix += 4;
        }
      }

      let tile = this.cropTile32(sheet, ix, iy);
      if (!tile && (ix !== meta.tx || iy !== meta.ty)) {
        tile = this.cropTile32(sheet, meta.tx, meta.ty);
      }
      if (tile) return tile;
    }

    return null;
  }
}
