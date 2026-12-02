/** Dye / eye-drop / contact-lens consumable color rules from GTPS3 apply_dye. */
export type DyeKind = "hair" | "drops" | "lenses";

/** [target RGBA, red delta, green delta, blue delta, is cleaner] */
export type DyeSpec = readonly [number, number, number, number, boolean];

export const DYE_SPEC: Readonly<Record<number, DyeSpec>> = {
  3822: [0x0000ffff, 16, -16, -16, false],
  3824: [0x00ff00ff, -16, 16, -16, false],
  3826: [0xff0000ff, -16, -16, 16, false],
  3828: [0x000000ff, -16, -16, -16, false],
  3830: [0xffffffff, 32, 32, 32, true],
  5458: [0x0000ffff, 16, -16, -16, false],
  5460: [0x00ff00ff, -16, 16, -16, false],
  5462: [0xff0000ff, -16, -16, 16, false],
  5464: [0x000000ff, -16, -16, -16, false],
  5466: [0xffffffff, 32, 32, 32, true],
  6760: [0x0000ffff, 32, -16, -16, false],
  6762: [0x00ff00ff, -16, 32, -16, false],
  6764: [0xff0000ff, -16, -16, 32, false],
  6766: [0x000000ff, -32, -32, -32, false],
  6768: [0xffffffff, 32, 32, 32, true],
};

export interface DyeColorTransition {
  currentColor: number;
  targetColor: number;
  nextColor: number;
  alreadyAtTarget: boolean;
}

/**
 * Resolve the server-side color transition independently of inventory or packets.
 * Zero and missing colors use the game's default white tint, matching useDyeItem.
 */
export function resolveDyeColor(
  kind: DyeKind,
  currentColorRaw: number | undefined,
  spec: DyeSpec
): DyeColorTransition {
  const [targetColorRaw, baseDr, baseDg, baseDb, isCleaner] = spec;
  const targetColor = targetColorRaw >>> 0;
  const currentColor = (currentColorRaw && currentColorRaw !== 0 ? currentColorRaw : 0xffffffff) >>> 0;

  if (currentColor === targetColor) {
    return { currentColor, targetColor, nextColor: currentColor, alreadyAtTarget: true };
  }

  let dr = baseDr;
  let dg = baseDg;
  let db = baseDb;
  if (kind === "lenses" && !isCleaner && currentColor === 0xffffffff) {
    dr *= 9;
    dg *= 9;
    db *= 9;
  }

  // Little-endian uint32 colour: [0]=A, [1]=R, [2]=G, [3]=B.
  const a = currentColor & 0xff || 0xff;
  const r = Math.max(0, Math.min(255, ((currentColor >>> 8) & 0xff) + dr));
  const g = Math.max(0, Math.min(255, ((currentColor >>> 16) & 0xff) + dg));
  const b = Math.max(0, Math.min(255, ((currentColor >>> 24) & 0xff) + db));
  const nextColor = (((b << 24) | (g << 16) | (r << 8) | a) >>> 0);

  return { currentColor, targetColor, nextColor, alreadyAtTarget: false };
}
