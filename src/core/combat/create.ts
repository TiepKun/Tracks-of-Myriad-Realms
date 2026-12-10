import type { EncounterDef } from '../data/types';
import type { PetUid } from '../ids';
import { announceIntent } from './intent';
import type { BattleState, CombatPet, CreateBattleResult, Fighter, GameData } from './types';

const own = <T>(rec: Readonly<Record<string, T>>, k: string): T | undefined =>
  Object.hasOwn(rec, k) ? rec[k] : undefined;

/**
 * Dựng trạng thái đầu trận: vòng 1, Tập trung 0, địch đủ HP, ý định vòng 1 đã công bố.
 * `party` là ba ô trái, giữa, phải; HP của pet lấy từ `hp` hiện tại (kẹp 0..maxHp), `maxHp` theo `hpByLevel`.
 * `encounter` phải có trong `data.encounters` vì `resolveRound` tra lại theo `encounterId`.
 */
export function createBattle(
  encounter: EncounterDef,
  party: readonly [CombatPet | null, CombatPet | null, CombatPet | null],
  data: GameData,
): CreateBattleResult {
  if (own(data.encounters, encounter.id) === undefined) {
    return { ok: false, reason: `Điểm gặp "${encounter.id}" không có trong dữ liệu.` };
  }
  if (own(data.species, encounter.speciesId) === undefined) {
    return { ok: false, reason: `Loài đối thủ "${encounter.speciesId}" không có trong dữ liệu.` };
  }
  if (!Number.isInteger(encounter.enemyHp) || encounter.enemyHp <= 0) {
    return { ok: false, reason: 'HP đối thủ không hợp lệ.' };
  }
  const firstIntentId = encounter.intentLoop[0];
  if (firstIntentId === undefined) return { ok: false, reason: 'Điểm gặp chưa có chu kỳ ý định.' };
  for (const id of encounter.intentLoop) {
    if (own(data.intents, id) === undefined) return { ok: false, reason: `Ý định "${id}" không có trong dữ liệu.` };
  }

  const slots: [PetUid | null, PetUid | null, PetUid | null] = [null, null, null];
  const fighters: Record<PetUid, Fighter> = {};
  let alive = 0;
  for (let i = 0; i < 3; i++) {
    const pet = party[i];
    if (pet === null || pet === undefined) continue;
    if (own(fighters, pet.uid) !== undefined) return { ok: false, reason: `Pet "${pet.uid}" đứng hai ô.` };
    const sp = own(data.species, pet.speciesId);
    if (sp === undefined) return { ok: false, reason: `Loài "${pet.speciesId}" không có trong dữ liệu.` };
    const maxHp = Number.isInteger(pet.level) && pet.level >= 1 ? sp.hpByLevel[pet.level - 1] : undefined;
    if (maxHp === undefined) return { ok: false, reason: `Loài "${pet.speciesId}" không có cấp ${pet.level}.` };
    const hp = Math.min(maxHp, Math.max(0, Math.trunc(pet.hp)));
    if (hp > 0) alive++;
    slots[i] = pet.uid;
    Object.defineProperty(fighters, pet.uid, {
      value: { speciesId: pet.speciesId, level: pet.level, hp, maxHp, focus: 0 } satisfies Fighter,
      writable: true, enumerable: true, configurable: true,
    });
  }
  if (alive === 0) return { ok: false, reason: 'Đội không còn pet nào còn HP.' };

  const intent = announceIntent(slots, fighters, data.intents[firstIntentId]!);
  const battle: BattleState = {
    encounterId: encounter.id,
    round: 1,
    phase: 'lap-lenh',
    slots,
    fighters,
    enemy: {
      speciesId: encounter.speciesId, hp: encounter.enemyHp, maxHp: encounter.enemyHp,
      loopIndex: 0, playerDamagePct: 100, exposedPct: 100,
    },
    intent,
  };
  return { ok: true, battle };
}
