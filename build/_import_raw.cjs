"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// build/_import_raw.ts
var fs = __toESM(require("fs"));

// server/proton/packet.ts
var TILE_FLAG_HAS_EXTRA = 1;
var TILE_FLAG_LOCKED = 2;
var TILE_FLAG_SPLICED = 4;
var TILE_FLAG_SEED = 16;
var TILE_FLAG_OPEN = 64;
var TILE_FLAG_EXTRA_VISUAL = 64;
var TILE_FLAG_HAS_WLS = 512;
var TILE_FLAG_PUBLIC = 128;
var TILE_FLAG_PAINT_RED = 8192;
var TILE_FLAG_PAINT_YELLOW = 16384;
var TILE_FLAG_PAINT_BLUE = 32768;
var TILE_FLAG_PAINT_MASK = TILE_FLAG_PAINT_RED | TILE_FLAG_PAINT_YELLOW | TILE_FLAG_PAINT_BLUE;
var CHAR_STATE_NOCLIP = 1 << 0;
var CHAR_STATE_DOUBLE_JUMP = 1 << 1;
var CHAR_STATE_INVISIBLE = 1 << 2;
var CHAR_STATE_NO_HANDS = 1 << 3;
var CHAR_STATE_NO_EYES = 1 << 4;
var CHAR_STATE_NO_BODY = 1 << 5;
var CHAR_STATE_DEVIL_HORNS = 1 << 6;
var CHAR_STATE_GOLDEN_HALO = 1 << 7;
var CHAR_STATE_FROZEN = 1 << 11;
var CHAR_STATE_CURSED = 1 << 12;
var CHAR_STATE_DUCT_TAPE = 1 << 13;
var CHAR_STATE_CIGAR = 1 << 14;
var CHAR_STATE_SHINING = 1 << 15;
var CHAR_STATE_ZOMBIE = 1 << 16;
var CHAR_STATE_RED_BODY = 1 << 17;
var CHAR_STATE_HAUNTED = 1 << 18;
var CHAR_STATE_GEIGER = 1 << 19;
var CHAR_STATE_SPOTLIGHT = 1 << 20;
var CHAR_STATE_SUPPORTER = 1 << 24;
var DEFAULT_SKIN_COLOR = 2190853375 >>> 0;
var ALLOWLISTED_SKIN_COLORS = [
  1365014783 >>> 0,
  1668454399 >>> 0,
  2039133695 >>> 0,
  2190853375 >>> 0,
  2544624127 >>> 0,
  2865037311 >>> 0,
  3016687359 >>> 0,
  3370582015 >>> 0,
  2749215487 >>> 0,
  3334619647 >>> 0,
  709613567 >>> 0,
  713638399 >>> 0,
  3578898943 >>> 0,
  4042322175 >>> 0,
  3548003839 >>> 0,
  4023103999 >>> 0,
  194314239 >>> 0,
  1093379071 >>> 0,
  // Legacy palette values still saved on older accounts; accepted so re-picking keeps working.
  1348236543 >>> 0,
  1685230335 >>> 0,
  2022353151 >>> 0,
  2190853119 >>> 0,
  2527838207 >>> 0,
  2864831487 >>> 0,
  3033328383 >>> 0,
  3370254335 >>> 0,
  713704959 >>> 0,
  852123647 >>> 0,
  2749168127 >>> 0,
  726392831 >>> 0,
  1345523711 >>> 0,
  3317891071 >>> 0,
  3563862271 >>> 0,
  4006130431 >>> 0,
  8978431 >>> 0,
  924106384 >>> 0
];
var PROVIDER_FALLBACK_IDS = /* @__PURE__ */ new Set([
  866,
  872,
  928,
  1008,
  1044,
  1632,
  2798,
  3044,
  3888,
  4584,
  5116,
  5196,
  6212
]);
var WEATHER_BG_FALLBACK_IDS = /* @__PURE__ */ new Set([3694, 4892, 5e3, 5654, 5716, 6854]);
var WEATHER_STUFF_FALLBACK_IDS = /* @__PURE__ */ new Set([3832, 5958, 6280]);
var LOCK_FALLBACK_IDS = /* @__PURE__ */ new Set([202, 204, 206, 242, 1796, 4994, 5260, 7188, 11550, 12654]);
var DONATION_MAILBOX_IDS = /* @__PURE__ */ new Set([656, 1006, 1452, 10784]);
var BULLETIN_STORAGE_IDS = /* @__PURE__ */ new Set([658, 3524, 4516, 6286, 6288, 6290, 8878]);
var DISPLAY_SHELF_IDS = /* @__PURE__ */ new Set([3794, 10190, 10552]);
var MANNEQUIN_IDS = /* @__PURE__ */ new Set([1420]);
function defaultMannequinExpression(_itemId) {
  return 25;
}
var LEGACY_MANNEQUIN_EXPRESSION = {
  8: 25
};
function resolveMannequinExpression(itemId, stored) {
  const value = stored ?? defaultMannequinExpression(itemId);
  return LEGACY_MANNEQUIN_EXPRESSION[value] ?? value;
}
var MANNEQUIN_DEFAULT_SKIN = 3873892095;
function defaultMannequinSkin(_itemId) {
  return MANNEQUIN_DEFAULT_SKIN;
}
var CRYSTAL_BLOCK_IDS = /* @__PURE__ */ new Set([2242, 2244, 2246, 2248, 2250]);
var PORTRAIT_IDS = /* @__PURE__ */ new Set([3818, 11196, 15950]);
var PAINTING_EASEL_IDS = /* @__PURE__ */ new Set([3528]);
function serializeSingleTile(tile, nowMs) {
  if (tile.verbatim || tile.extra && tile.extra.kind === "raw") {
    const payload = Buffer.from(tile.extra && tile.extra.kind === "raw" ? tile.extra.hex : "", "hex");
    const verbatim = Buffer.allocUnsafe(8 + payload.length);
    verbatim.writeUInt16LE(tile.fg & 65535, 0);
    verbatim.writeUInt16LE(tile.bg & 65535, 2);
    verbatim.writeUInt16LE(tile.parentIndex & 65535, 4);
    verbatim.writeUInt16LE(tile.flags & 65535, 6);
    payload.copy(verbatim, 8);
    return verbatim;
  }
  let flags = tile.flags & ~(TILE_FLAG_HAS_EXTRA | TILE_FLAG_SEED | TILE_FLAG_HAS_WLS);
  let extraBuf = null;
  let omitExtraFlag = false;
  const badWeatherExtra = tile.extra?.kind === "weatherBg" && tile.fg !== 3694 && tile.fg !== 5e3 || tile.extra?.kind === "weatherStuff" && tile.fg !== 3832;
  if (tile.extra && !badWeatherExtra) {
    if (tile.extra.kind === "door") {
      const destination = String(tile.extra.destination || "").toUpperCase();
      const fallback = destination ? destination.includes(":") ? `${destination.split(":")[0]}...` : destination : "";
      const lb = Buffer.from(String(tile.extra.label || fallback), "utf8");
      extraBuf = Buffer.allocUnsafe(1 + 2 + lb.length + 1);
      extraBuf[0] = 1;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      extraBuf[3 + lb.length] = tile.fg === 6 || (tile.flags & TILE_FLAG_PUBLIC) !== 0 ? 0 : 8;
    } else if (tile.extra.kind === "sign") {
      const lb = Buffer.from(tile.extra.label, "utf8");
      extraBuf = Buffer.alloc(1 + 2 + lb.length + 4);
      extraBuf[0] = 2;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      extraBuf.writeUInt32LE(0, 3 + lb.length);
    } else if (tile.extra.kind === "lock") {
      flags &= ~TILE_FLAG_LOCKED;
      const admins = tile.extra.adminIds;
      extraBuf = Buffer.allocUnsafe(1 + 1 + 4 + 4 + admins.length * 4);
      extraBuf[0] = 3;
      extraBuf[1] = (tile.extra.settings | (tile.extra.buildOnly ? 64 : 0)) & 255;
      extraBuf.writeUInt32LE(tile.extra.ownerUserId >>> 0, 2);
      extraBuf.writeUInt32LE(admins.length, 6);
      for (let i = 0; i < admins.length; i++) {
        extraBuf.writeUInt32LE(admins[i] >>> 0, 10 + i * 4);
      }
    } else if (tile.extra.kind === "seed") {
      flags |= TILE_FLAG_SEED;
      if (tile.extra.spliced) flags |= TILE_FLAG_SPLICED;
      const ageSec = Math.max(0, Math.floor((nowMs - tile.extra.plantedAtMs) / 1e3));
      extraBuf = Buffer.allocUnsafe(6);
      extraBuf[0] = 4;
      extraBuf.writeUInt32LE(ageSec >>> 0, 1);
      extraBuf[5] = tile.extra.fruitCount & 255;
    } else if (tile.extra.kind === "vending") {
      flags &= ~(TILE_FLAG_EXTRA_VISUAL | TILE_FLAG_HAS_WLS);
      extraBuf = Buffer.allocUnsafe(9);
      extraBuf[0] = 24;
      const isNeg = tile.extra.price < 0;
      const vendItem = isNeg && tile.extra.itemId !== 0 && tile.extra.count < Math.abs(tile.extra.price) ? 0 : tile.extra.itemId;
      const vendPrice = isNeg && tile.extra.itemId !== 0 && tile.extra.count < Math.abs(tile.extra.price) ? 0 : tile.extra.price;
      extraBuf.writeUInt32LE(vendItem >>> 0, 1);
      extraBuf.writeInt32LE(vendPrice, 5);
      if (vendItem !== 0) flags |= TILE_FLAG_EXTRA_VISUAL;
      if (tile.extra.wl > 0) flags |= TILE_FLAG_HAS_WLS;
    } else if (tile.extra.kind === "sucker") {
      flags &= ~TILE_FLAG_EXTRA_VISUAL;
      extraBuf = Buffer.alloc(15);
      extraBuf[0] = 62;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
      extraBuf.writeUInt32LE(tile.extra.count >>> 0, 5);
      extraBuf[9] = tile.extra.enabled ? 1 : 0;
      extraBuf[10] = tile.extra.magnetron ? 1 : 0;
      if (tile.fg === 5638) {
        extraBuf.writeUInt16LE(5e3, 12);
      } else {
        extraBuf.writeUInt16LE(1500, 13);
      }
    } else if (tile.extra.kind === "provider") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 9;
      const ageSec = Math.max(0, Math.floor((nowMs - tile.extra.plantedAtMs) / 1e3));
      extraBuf.writeUInt32LE(ageSec >>> 0, 1);
    } else if (tile.extra.kind === "weatherBg") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 40;
      if (tile.fg === 3694 && tile.extra.r !== void 0) {
        const packed = ((tile.extra.b ?? 0) & 255) << 16 | ((tile.extra.g ?? 0) & 255) << 8 | (tile.extra.r ?? 0) & 255;
        extraBuf.writeInt32LE(packed, 1);
      } else {
        extraBuf.writeInt32LE((tile.extra.itemId || 14) | 0, 1);
      }
    } else if (tile.extra.kind === "weatherStuff") {
      extraBuf = Buffer.allocUnsafe(10);
      extraBuf[0] = 49;
      extraBuf.writeUInt32LE((tile.extra.itemId || 2) >>> 0, 1);
      extraBuf.writeInt32LE((tile.extra.gravity ?? 50) | 0, 5);
      extraBuf[9] = (tile.extra.spin ? 1 : 0) | (tile.extra.invert ? 2 : 0);
    } else if (tile.extra.kind === "growscan") {
      extraBuf = Buffer.allocUnsafe(2);
      extraBuf[0] = 66;
      extraBuf[1] = (tile.extra.mode ?? 0) & 255;
    } else if (tile.extra.kind === "weatherInf") {
      const ids = tile.extra.weatherIds || [];
      extraBuf = Buffer.allocUnsafe(9 + ids.length * 4);
      extraBuf[0] = 77;
      extraBuf.writeInt32LE((tile.extra.cycleSec ?? 0) | 0, 1);
      extraBuf.writeUInt32LE(ids.length >>> 0, 5);
      for (let i = 0; i < ids.length; i++) extraBuf.writeUInt32LE(ids[i] >>> 0, 9 + i * 4);
    } else if (tile.extra.kind === "xenonite") {
      omitExtraFlag = true;
      extraBuf = Buffer.from([0]);
    } else if (tile.extra.kind === "display") {
      extraBuf = Buffer.allocUnsafe(5);
      extraBuf[0] = 23;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
    } else if (tile.extra.kind === "displayShelf") {
      extraBuf = Buffer.allocUnsafe(17);
      extraBuf[0] = 43;
      extraBuf.writeUInt32LE(tile.extra.s1 >>> 0, 1);
      extraBuf.writeUInt32LE(tile.extra.s2 >>> 0, 5);
      extraBuf.writeUInt32LE(tile.extra.s3 >>> 0, 9);
      extraBuf.writeUInt32LE(tile.extra.s4 >>> 0, 13);
    } else if (tile.extra.kind === "donation" || tile.extra.kind === "mailbox") {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 12;
      if (tile.extra.kind === "donation" && tile.extra.donates.length > 0) {
        flags |= TILE_FLAG_EXTRA_VISUAL;
      }
    } else if (tile.extra.kind === "bulletin" || tile.extra.kind === "storage") {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 6;
    } else if (tile.extra.kind === "crystal") {
      extraBuf = Buffer.from([20, 0, 0]);
    } else if (tile.extra.kind === "mannequin") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.alloc(26 + lb.length);
      extraBuf[0] = 14;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      extraBuf[3 + lb.length] = resolveMannequinExpression(tile.fg, tile.extra.expression) & 255;
      const pose = (tile.extra.pose ?? 0) & 255;
      const skin = (defaultMannequinSkin(tile.fg) & 4294967040 | pose) >>> 0;
      extraBuf.writeUInt32LE(skin, 4 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.hair & 65535, 8 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.shirt & 65535, 10 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.pants & 65535, 12 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.feet & 65535, 14 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.face & 65535, 16 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.hand & 65535, 18 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.back & 65535, 20 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.mask & 65535, 22 + lb.length);
      extraBuf.writeUInt16LE(tile.extra.neck & 65535, 24 + lb.length);
    } else if (tile.extra.kind === "autoAction") {
      extraBuf = Buffer.alloc(13);
      extraBuf[0] = tile.fg === 6950 ? 70 : 69;
      extraBuf.writeUInt32LE(tile.extra.fuel > 0 ? 1 : 0, 1);
      extraBuf.writeUInt32LE(tile.extra.fuel >>> 0, 5);
      extraBuf.writeUInt32LE(tile.extra.targetItemId >>> 0, 9);
      if (tile.extra.enabled) flags |= TILE_FLAG_EXTRA_VISUAL;
    } else if (tile.extra.kind === "camera") {
      extraBuf = null;
    } else if (tile.extra.kind === "paintingEasel") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.allocUnsafe(7 + lb.length);
      extraBuf[0] = 35;
      extraBuf.writeUInt32LE(tile.extra.itemId >>> 0, 1);
      extraBuf.writeUInt16LE(lb.length, 5);
      lb.copy(extraBuf, 7);
    } else if (tile.extra.kind === "portrait") {
      const lb = Buffer.from(tile.extra.label || "", "utf8");
      extraBuf = Buffer.alloc(25 + lb.length);
      extraBuf[0] = 48;
      extraBuf.writeUInt16LE(lb.length, 1);
      lb.copy(extraBuf, 3);
      const isPainted = (tile.extra.skinColor ?? 0) !== 0 || tile.extra.face !== 0 || tile.extra.hair !== 0 || tile.extra.mask !== 0;
      if (isPainted) {
        extraBuf.writeUInt32LE((tile.extra.expression ?? 1) >>> 0, 3 + lb.length);
        extraBuf.writeUInt32LE((tile.extra.hairColor ?? 0) >>> 0, 11 + lb.length);
        extraBuf.writeUInt32LE((tile.extra.skinColor ?? 0) >>> 0, 15 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.face & 65535, 19 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.mask & 65535, 21 + lb.length);
        extraBuf.writeUInt16LE(tile.extra.hair & 65535, 23 + lb.length);
      }
    }
  }
  if (!extraBuf && tile.fg !== 0) {
    if (tile.fg === 3724) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 41;
    } else if (tile.fg === 2978 || tile.fg === 9268) {
      flags &= ~(TILE_FLAG_EXTRA_VISUAL | TILE_FLAG_HAS_WLS);
      extraBuf = Buffer.alloc(9);
      extraBuf[0] = 24;
    } else if (tile.fg === 5638 || tile.fg === 6948 || tile.fg === 6946) {
      flags &= ~TILE_FLAG_EXTRA_VISUAL;
      extraBuf = Buffer.alloc(15);
      extraBuf[0] = 62;
      const cap = tile.fg === 5638 ? 5e3 : 1500;
      extraBuf.writeUInt32LE(cap, 11);
    } else if (tile.fg === 6950 || tile.fg === 6952) {
      extraBuf = Buffer.alloc(13);
      extraBuf[0] = tile.fg === 6950 ? 70 : 69;
    } else if (tile.fg === 2946) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 23;
    } else if (DISPLAY_SHELF_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(17);
      extraBuf[0] = 43;
    } else if (DONATION_MAILBOX_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 12;
    } else if (BULLETIN_STORAGE_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(8);
      extraBuf[0] = 6;
    } else if (MANNEQUIN_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(26);
      extraBuf[0] = 14;
      extraBuf[3] = defaultMannequinExpression(tile.fg);
      extraBuf.writeUInt32LE(defaultMannequinSkin(tile.fg), 4);
    } else if (CRYSTAL_BLOCK_IDS.has(tile.fg)) {
      extraBuf = Buffer.from([20, 0, 0]);
    } else if (WEATHER_BG_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 40;
      extraBuf.writeInt32LE(14, 1);
    } else if (WEATHER_STUFF_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(10);
      extraBuf[0] = 49;
      extraBuf.writeUInt32LE(2, 1);
      extraBuf.writeInt32LE(50, 5);
    } else if (tile.fg === 6016) {
      extraBuf = Buffer.from([66, 0]);
    } else if (tile.fg === 10058) {
      extraBuf = Buffer.alloc(9);
      extraBuf[0] = 77;
    } else if (tile.fg === 2072) {
      omitExtraFlag = true;
      extraBuf = Buffer.from([0]);
    } else if (PROVIDER_FALLBACK_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(5);
      extraBuf[0] = 9;
    } else if (LOCK_FALLBACK_IDS.has(tile.fg)) {
      flags &= ~TILE_FLAG_LOCKED;
      extraBuf = Buffer.alloc(10);
      extraBuf[0] = 3;
    } else if (tile.fg === 6 || tile.fg === 12) {
      extraBuf = Buffer.from([1, 0, 0, 0]);
    } else if (tile.fg === 20) {
      extraBuf = Buffer.alloc(7);
      extraBuf[0] = 2;
    } else if (PORTRAIT_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(25);
      extraBuf[0] = 48;
    } else if (PAINTING_EASEL_IDS.has(tile.fg)) {
      extraBuf = Buffer.alloc(7);
      extraBuf[0] = 35;
    }
  }
  if (extraBuf && !omitExtraFlag) {
    flags |= TILE_FLAG_HAS_EXTRA;
  }
  const isChildLocked = (flags & TILE_FLAG_LOCKED) !== 0;
  const hdrLen = isChildLocked ? 10 : 8;
  const out = Buffer.allocUnsafe(hdrLen + (extraBuf ? extraBuf.length : 0));
  out.writeUInt16LE(tile.fg & 65535, 0);
  out.writeUInt16LE(tile.bg & 65535, 2);
  out.writeUInt16LE(tile.parentIndex & 65535, 4);
  let wireFlags = flags & 65535;
  if (tile.fg === 3286) {
    wireFlags = wireFlags & ~TILE_FLAG_OPEN | ((flags & 4194304) !== 0 ? TILE_FLAG_OPEN : 0);
  }
  out.writeUInt16LE(wireFlags, 6);
  if (isChildLocked) {
    out.writeUInt16LE(tile.parentIndex & 65535, 8);
  }
  if (extraBuf) {
    extraBuf.copy(out, hdrLen);
  }
  return out;
}

// build/_import_raw.ts
var MAXID = 17720;
var BIN = "C:/Users/User/Downloads/MagnoliaProxy/MagnoliaProxy/x64/Release/dump/world_TRADE.bin";
var apply = process.argv.includes("--apply");
var bin = fs.readFileSync(BIN);
var src = JSON.parse(fs.readFileSync("build/world_TRADE_tiles.json", "utf8"));
var now = Date.now();
var mk = (t, blank) => {
  let fg = t.fg, bg = t.bg;
  const fl = t.flags >>> 0;
  let extra = t.extra;
  if (blank) {
    if (fg >= MAXID) {
      fg = 0;
      extra = null;
    }
    if (bg >= MAXID) bg = 0;
  }
  return { fg, bg, parentIndex: fl & 65535, flags: fl >>> 16 & 65535, verbatim: true, extra: extra ? { kind: "raw", hex: extra.hex } : void 0 };
};
var raw = src.tiles.map((t) => mk(t, false));
var wire = Buffer.concat(raw.map((t) => serializeSingleTile(t, now)));
var want = bin.subarray(90, 56866);
var diff = -1;
for (let i = 0; i < Math.min(wire.length, want.length); i++) if (wire[i] !== want[i]) {
  diff = i;
  break;
}
console.log("verbatim parity: wire", wire.length, "want", want.length, "firstDiff", diff, "extras", raw.filter((t) => t.extra).length);
if (diff !== -1) {
  console.log("ABORT");
  process.exit(1);
}
var tiles = src.tiles.map((t) => mk(t, true));
var blanked = tiles.filter((t, i) => t.fg !== src.tiles[i].fg || t.bg !== src.tiles[i].bg).length;
console.log("blanked", blanked, "extras kept", tiles.filter((t) => t.extra).length);
var CLIENT_MAX_ID = 17720;
var UNSUPPORTED_EXTRA = /* @__PURE__ */ new Set([11, 47, 128]);
var paintClamped = 0;
var unsupportedDropped = 0;
for (const t of tiles) {
  if (!t.extra || t.extra.kind !== "raw") continue;
  const b = Buffer.from(t.extra.hex, "hex");
  if (b.length >= 5 && b[0] === 35) {
    if (b.readUInt32LE(1) >= CLIENT_MAX_ID) {
      b.writeUInt32LE(0, 1);
      t.extra = { kind: "raw", hex: b.toString("hex") };
      paintClamped++;
    }
  } else if (UNSUPPORTED_EXTRA.has(b[0])) {
    t.fg = 0;
    t.bg = 0;
    t.flags = 0;
    t.parentIndex = 0;
    t.extra = void 0;
    unsupportedDropped++;
  }
}
console.log("paint ids clamped", paintClamped, "unsupported-extra tiles dropped", unsupportedDropped);
if (!apply) {
  console.log("dry run");
  process.exit(0);
}
var worlds = JSON.parse(fs.readFileSync("data_store/worlds.json", "utf8"));
var idx = worlds.findIndex((w2) => w2.name === "TRADE");
var w = worlds[idx];
w.tiles = tiles.map((t) => ({ ...t, damage: 0 }));
w.width = 100;
w.height = 60;
w.tileCount = 6e3;
w.spawnX = 1600;
w.spawnY = 960;
w.objects = [];
w.lastObjectUid = 1;
w.ownerUserId = 1004;
var json = JSON.stringify(worlds);
JSON.parse(json);
fs.writeFileSync("data_store/worlds.json", json);
console.log("applied world", idx, "bytes", json.length);
