import type { ItemFxProfile } from "./item-fx";
import { warriorHair } from "./item-fx-profiles/warrior-hair";

/**
 * Every item effect patched into the client. To add an item: write a profile in
 * item-fx-profiles/ (copy warrior-hair.ts), then list it here. Item ids must be unique.
 */
export const ITEM_FX_PROFILES: ItemFxProfile[] = [warriorHair];
