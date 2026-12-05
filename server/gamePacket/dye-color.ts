/**
 * Hair Dye / Eye Drops / Contact Lens colour model, 1:1 with Growtopia.
 *
 * The per-use RGB steps below are the native dye table used by the Growtopia avatar
 * renderer. It was extracted from the setplannergt.com avatar draw wasm (func `niz32e`:
 * `rgb[idx] = clamp(rgb[idx] + step, 0, 255)`), which re-implements the game's renderer:
 *
 *   idx  step       dR    dG    dB
 *   0    r          +32   -16   -16
 *   1    g          -16   +32   -16
 *   2    b          -16   -16   +32
 *   3    k          -32   -32   -32
 *   4    clean      +32   +32   +32      (Shampoo / Eye Cleaning Solution)
 *   5    lensClean  -32   -32   -32      (Lens Cleaning Solution)
 *
 * One use applies exactly one step to the *current* colour, clamped per channel, so a
 * colour builds up over several uses ("may require multiple applications"). Hair and eye
 * whites start at white, pupils start at black, which is why the same table drives all
 * three channels. Channel order matters only through clamping, which is why the server
 * keeps the authoritative colour and only ships the result to the client.
 *
 * Colours use the game's wire layout: little-endian u32, byte 0 = A, 1 = R, 2 = G, 3 = B
 * (identical to the skin / hair colours this server already sends), i.e. white = 0xFFFFFFFF
 * and opaque black = 0x000000FF.
 */
export type DyeKind = "hair" | "drops" | "lenses";
export type DyeStep = "r" | "g" | "b" | "k" | "clean" | "lensClean";

/** Native per-use channel deltas, see the table in the header. */
export const DYE_STEPS: Readonly<Record<DyeStep, readonly [number, number, number]>> = {
  r: [32, -16, -16],
  g: [-16, 32, -16],
  b: [-16, -16, 32],
  k: [-32, -32, -32],
  clean: [32, 32, 32],
  lensClean: [-32, -32, -32],
};

/** itemId -> [channel it dyes, native step it applies]. */
export const DYE_SPEC: Readonly<Record<number, readonly [DyeKind, DyeStep]>> = {
  // Hair Dye (Bathtub 230 / 6158). 3830 = Shampoo.
  3822: ["hair", "r"],
  3824: ["hair", "g"],
  3826: ["hair", "b"],
  3828: ["hair", "k"],
  3830: ["hair", "clean"],
  // Eye Drops (Mirror 5468 / Dragon Mirror 7740). 5466 = Eye Cleaning Solution.
  5458: ["drops", "r"],
  5460: ["drops", "g"],
  5462: ["drops", "b"],
  5464: ["drops", "k"],
  5466: ["drops", "clean"],
  // Contact Lens (same mirrors). 6768 = Lens Cleaning Solution.
  6760: ["lenses", "r"],
  6762: ["lenses", "g"],
  6764: ["lenses", "b"],
  6766: ["lenses", "k"],
  6768: ["lenses", "lensClean"],
};

export const DYE_CLEANERS: ReadonlySet<number> = new Set([3830, 5466, 6768]);

/** Native starting colours: hair and eye whites are white, pupils are black. */
export const DYE_DEFAULT_COLOR: Readonly<Record<DyeKind, number>> = {
  hair: 0xffffffff,
  drops: 0xffffffff,
  lenses: 0x000000ff,
};

function clampChannel(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Stored colours default to "unset" (undefined / 0). Hair and eye drops also treat
 * 0xFFFFFFFF (the old "no dye" sentinel) as white. Lenses treat both as black.
 */
export function normalizeDyeColor(kind: DyeKind, raw: number | undefined): number {
  if (raw === undefined || raw === 0 || raw === 0xffffffff) return DYE_DEFAULT_COLOR[kind];
  return raw >>> 0;
}

export interface DyeColorTransition {
  currentColor: number;
  nextColor: number;
  alreadyAtTarget: boolean;
}

/** Apply one native dye step to the current colour, independently of inventory/packets. */
export function resolveDyeColor(kind: DyeKind, currentColorRaw: number | undefined, step: DyeStep): DyeColorTransition {
  const currentColor = normalizeDyeColor(kind, currentColorRaw);
  const [dr, dg, db] = DYE_STEPS[step];
  const a = currentColor & 0xff;
  const r = clampChannel(((currentColor >>> 8) & 0xff) + dr);
  const g = clampChannel(((currentColor >>> 16) & 0xff) + dg);
  const b = clampChannel(((currentColor >>> 24) & 0xff) + db);
  const nextColor = ((b << 24) | (g << 16) | (r << 8) | a) >>> 0;
  // Every channel clamped: the colour cannot move further in this direction.
  return { currentColor, nextColor, alreadyAtTarget: nextColor === currentColor };
}

/**
 * Eye dye wire word for the character-state packet (the `flags` field, which the client
 * stores verbatim at NetAvatar+1692). Both eye colours live on the native 16-per-channel
 * grid, so each channel fits in 4 bits (`k = (255 - v) >> 4`, k = 15 renders as 0):
 *
 *   w = eye whites (Eye Drops)   kR | kG << 4 | kB << 8      (12 bits)
 *   p = pupils (Contact Lens)    kR | kG << 4 | kB << 8      (12 bits)
 *
 * The native client reads bits 10, 19 and 25 of this word (riding / sitting flags that
 * shift the avatar), so those three bits must stay clear. The two 12-bit fields are
 * therefore split around them:
 *
 *   bits  0.. 9  w[0..9]      bits 11..18  p[0..7]
 *   bits 20..23  p[8..11]     bits 26..27  w[10..11]
 *   bits 10, 19, 24, 25, 28..31  always zero
 *
 * The client patch (server/client/dye-appearance.ts) decodes this word in the eye renderer.
 */
export function packEyeDye(whitesRaw: number | undefined, pupilsRaw: number | undefined): number {
  const w = quantizeDyeColor(normalizeDyeColor("drops", whitesRaw));
  const p = quantizeDyeColor(normalizeDyeColor("lenses", pupilsRaw));
  return ((w & 0x3ff) | ((p & 0xff) << 11) | (((p >>> 8) & 0xf) << 20) | (((w >>> 10) & 0x3) << 26)) >>> 0;
}

function quantizeChannel(v: number): number {
  return (255 - (v & 0xff)) >> 4;
}

function quantizeDyeColor(c: number): number {
  return quantizeChannel(c >>> 8) | (quantizeChannel(c >>> 16) << 4) | (quantizeChannel(c >>> 24) << 8);
}

/**
 * Colour to persist after a dye step. Pure white pupils (0xFFFFFFFF) are stored as
 * 0xFEFEFEFF: both quantize to the same native k = 0 (white) on the wire, so 0xFFFFFFFF
 * stays reserved as the pre-v2 "unset" pupil sentinel (normalizes to black).
 */
export function persistDyeColor(kind: DyeKind, nextColor: number): number {
  return kind === "lenses" && (nextColor >>> 0) === 0xffffffff ? 0xfefefeff : nextColor >>> 0;
}

/** Inverse of packEyeDye: `[whites, pupils]` wire colours from the packed eye dye word. */
export function unpackEyeDye(word: number): [number, number] {
  const w = (word & 0x3ff) | (((word >>> 26) & 0x3) << 10);
  const p = ((word >>> 11) & 0xff) | (((word >>> 20) & 0xf) << 8);
  return [decodeField(w), decodeField(p)];
}

function decodeField(c12: number): number {
  const ch = (k: number) => (k === 15 ? 0 : 255 - (k << 4));
  return (0xff | (ch(c12 & 15) << 8) | (ch((c12 >> 4) & 15) << 16) | (ch((c12 >> 8) & 15) << 24)) >>> 0;
}
