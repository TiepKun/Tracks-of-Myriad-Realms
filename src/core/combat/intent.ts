import type { PetUid } from '../ids';
import type { IntentDef, Slot } from '../data/types';
import type { BattleIntent, Fighter } from './types';

const SLOTS: readonly Slot[] = [0, 1, 2];

type Slots = readonly (PetUid | null)[];
type FighterTable = Readonly<Record<PetUid, Fighter>>;

/** Pet ở ô `slot` còn HP không. */
export function isSlotAlive(slots: Slots, fighters: FighterTable, slot: Slot): boolean {
  const uid = slots[slot];
  if (uid === null || uid === undefined) return false;
  const f = Object.hasOwn(fighters, uid) ? fighters[uid] : undefined;
  return f !== undefined && f.hp > 0;
}

/**
 * Công bố ý định (ARCHITECTURE mục 6): `preferSlot` null → không nhắm ô; ô ưu tiên còn HP thì nhắm ô đó;
 * không thì nhắm ô còn HP đầu tiên từ trái. Không còn pet sống thì `targetSlot` null.
 */
export function announceIntent(slots: Slots, fighters: FighterTable, intent: IntentDef): BattleIntent {
  if (intent.preferSlot === null) return { intentId: intent.id, targetSlot: null };
  if (isSlotAlive(slots, fighters, intent.preferSlot)) return { intentId: intent.id, targetSlot: intent.preferSlot };
  for (const s of SLOTS) {
    if (isSlotAlive(slots, fighters, s)) return { intentId: intent.id, targetSlot: s };
  }
  return { intentId: intent.id, targetSlot: null };
}
