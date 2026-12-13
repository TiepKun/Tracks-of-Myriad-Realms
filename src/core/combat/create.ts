import type { EncounterDef, EncounterEnemyDef } from '../data/types';
import { enemyDefsOf } from '../data/enemies';
import type { PetUid } from '../ids';
import { announceIntent } from './intent';
import type {
  BattleState, CombatPet, CreateBattleResult, EnemyCombatant, EnemySlots, Fighter, GameData,
} from './types';

const own = <T>(rec: Readonly<Record<string, T>>, k: string): T | undefined =>
  Object.hasOwn(rec, k) ? rec[k] : undefined;

/** Kiểm một vòng ý định có đủ phần tử và mọi ý định có trong dữ liệu. Trả lý do hoặc null. */
function loopError(loop: readonly string[], data: GameData): string | null {
  if (loop.length === 0) return 'Điểm gặp chưa có chu kỳ ý định.';
  for (const id of loop) {
    if (own(data.intents, id) === undefined) return `Ý định "${id}" không có trong dữ liệu.`;
  }
  return null;
}

/**
 * Dựng trạng thái đầu trận: vòng 1, Tập trung 0, địch đủ HP, ý định vòng 1 đã công bố cho từng địch.
 * `party` là ba ô trái, giữa, phải; HP của pet lấy từ `hp` hiện tại (kẹp 0..maxHp), `maxHp` theo `hpByLevel`.
 * `encounter` phải có trong `data.encounters` vì `resolveRound` tra lại theo `encounterId`.
 * Trận một địch (không khai `enemies`) đặt địch ở ô giữa.
 */
export function createBattle(
  encounter: EncounterDef,
  party: readonly [CombatPet | null, CombatPet | null, CombatPet | null],
  data: GameData,
): CreateBattleResult {
  if (own(data.encounters, encounter.id) === undefined) {
    return { ok: false, reason: `Điểm gặp "${encounter.id}" không có trong dữ liệu.` };
  }
  const defs = enemyDefsOf(encounter);
  if (defs.every((d) => d === null)) return { ok: false, reason: 'Điểm gặp chưa có địch nào.' };
  for (const d of defs) {
    if (d === null) continue;
    if (own(data.species, d.speciesId) === undefined) {
      return { ok: false, reason: `Loài đối thủ "${d.speciesId}" không có trong dữ liệu.` };
    }
    if (!Number.isInteger(d.hp) || d.hp <= 0) return { ok: false, reason: 'HP đối thủ không hợp lệ.' };
    if (d.armor !== undefined && (!Number.isInteger(d.armor) || d.armor < 0)) {
      return { ok: false, reason: 'Giáp đối thủ không hợp lệ.' };
    }
    const err = loopError(d.intentLoop, data) ?? (d.phase2IntentLoop === undefined ? null : loopError(d.phase2IntentLoop, data));
    if (err !== null) return { ok: false, reason: err };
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

  const make = (d: EncounterEnemyDef | null): EnemyCombatant | null => {
    if (d === null) return null;
    const first = data.intents[d.intentLoop[0]!]!;
    const e: EnemyCombatant = {
      speciesId: d.speciesId, variant: d.variant ?? 'thuong', hp: d.hp, maxHp: d.hp,
      loopIndex: 0, playerDamagePct: 100, exposedPct: 100,
      intent: announceIntent(slots, fighters, first),
    };
    if (d.armor !== undefined) { e.armor = d.armor; e.exposedRounds = 0; }
    if (d.phase2IntentLoop !== undefined) e.phase = 1;
    return e;
  };
  const enemies: EnemySlots = [make(defs[0]), make(defs[1]), make(defs[2])];
  const battle: BattleState = {
    encounterId: encounter.id,
    round: 1,
    phase: 'lap-lenh',
    slots,
    fighters,
    enemies,
    spikes: { 0: 0, 1: 0, 2: 0 },
  };
  return { ok: true, battle };
}
