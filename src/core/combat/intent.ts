import type { PetUid } from '../ids';
import { CHOANG_INTENT_ID } from '../data/intents';
import type { IntentDef, Slot } from '../data/types';
import type { BattleIntent, EnemyCombatant, Fighter } from './types';

const SLOTS: readonly Slot[] = [0, 1, 2];

export { CHOANG_INTENT_ID };
type Slots = readonly (PetUid | null)[];
type FighterTable = Readonly<Record<PetUid, Fighter>>;

/** Pet ở ô `slot` còn HP không. */
export function isSlotAlive(slots: Slots, fighters: FighterTable, slot: Slot): boolean {
  const uid = slots[slot];
  if (uid === null || uid === undefined) return false;
  const f = Object.hasOwn(fighters, uid) ? fighters[uid] : undefined;
  return f !== undefined && f.hp > 0;
}

/** Các ô địch còn HP, trái → phải. */
export function livingEnemySlots(enemies: readonly (EnemyCombatant | null)[]): Slot[] {
  return SLOTS.filter((s) => {
    const e = enemies[s];
    return e !== null && e !== undefined && e.hp > 0;
  });
}

/** Các ô ta mà ý định đã khóa sẽ đánh (một ô, hai ô hoặc cả hàng), tăng dần. */
export function intentSlots(intent: BattleIntent): Slot[] {
  if (intent.targetSlots !== undefined) return [...intent.targetSlots];
  return intent.targetSlot === null ? [] : [intent.targetSlot];
}

/**
 * Công bố ý định (ARCHITECTURE mục 6): `preferSlot` null → không nhắm ô; ô ưu tiên còn HP thì nhắm ô đó;
 * không thì nhắm ô còn HP đầu tiên từ trái. Không còn pet sống thì `targetSlot` null. Riêng Ô Gai một ô luôn khóa
 * đúng ô ưu tiên (M6 §3.5).
 * Ý định diện rộng (M6 §3.4) khóa thêm `targetSlots`: `hai-o` là ô ưu tiên cùng ô kề phải (ô phải thì lấy ô kề trái),
 * `ca-hang` là cả ba ô.
 */
export function announceIntent(slots: Slots, fighters: FighterTable, intent: IntentDef): BattleIntent {
  const area = intent.area ?? 'don';
  let targetSlot: Slot | null = null;
  if (intent.preferSlot !== null) {
    // Ô Gai một ô (M6 §3.5, T-147 G3) khóa đúng ô ưu tiên kể cả ô trống hay pet đã gục, để vòng gai tất định.
    // Gai ở ô đó không đâm ai: chỉ đổi chỗ được giữa hai pet còn HP. Ý định khác đổi sang ô còn HP đầu tiên từ trái.
    if (area === 'don' && intent.effect === 'o-gai') targetSlot = intent.preferSlot;
    else if (isSlotAlive(slots, fighters, intent.preferSlot)) targetSlot = intent.preferSlot;
    else targetSlot = SLOTS.find((s) => isSlotAlive(slots, fighters, s)) ?? null;
  }
  if (area === 'ca-hang') return { intentId: intent.id, targetSlot, targetSlots: [0, 1, 2] };
  if (area === 'hai-o') {
    const targetSlots: Slot[] = targetSlot === null ? [] : targetSlot === 2 ? [1, 2] : [targetSlot, (targetSlot + 1) as Slot];
    return { intentId: intent.id, targetSlot, targetSlots };
  }
  return { intentId: intent.id, targetSlot };
}
