import { ENCOUNTERS } from '../core/data/encounters';
import { INTENTS } from '../core/data/intents';
import { SPECIES } from '../core/data/species';
import type { PersistentState } from '../core/state/types';

export const SLOT_NAMES = ['Trái', 'Giữa', 'Phải'] as const;

export interface IntentPreview {
  name: string;
  power: number;
  target: string;
}

export interface EncounterPreview {
  encounterId: string;
  speciesName: string;
  enemyHp: number;
  intent: IntentPreview | null;
  slots: Array<{ slot: string; pet: string }>;
  note: string | null;
}

/** Dữ liệu xem trước cho màn trận tạm. Thuần: chỉ đọc dữ liệu tĩnh và `party`. */
export function buildEncounterPreview(
  encounterId: string,
  persistent: Pick<PersistentState, 'party' | 'pets'>,
): EncounterPreview | null {
  const enc = ENCOUNTERS[encounterId];
  if (!enc) return null;
  const species = SPECIES[enc.speciesId];
  const first = enc.intentLoop[0];
  const def = first !== undefined ? INTENTS[first] : undefined;
  const intent: IntentPreview | null = def
    ? { name: def.name, power: def.power, target: def.preferSlot === null ? 'Không nhắm ô' : `Nhắm ô ${SLOT_NAMES[def.preferSlot]}` }
    : null;
  const slots = SLOT_NAMES.map((slot, i) => {
    const uid = persistent.party[i];
    const pet = uid ? persistent.pets.find((p) => p.uid === uid) : undefined;
    const name = pet ? (SPECIES[pet.speciesId]?.name ?? pet.speciesId) : 'Trống';
    return { slot, pet: name };
  });
  const empty = slots.every((s) => s.pet === 'Trống');
  return {
    encounterId,
    speciesName: species?.name ?? enc.speciesId,
    enemyHp: enc.enemyHp,
    intent,
    slots,
    note: empty ? 'Diệp sẽ cho mượn Bọ Đèn ở M2' : null,
  };
}
