import { own } from '../combat/formulas';
import type { CombatPet, Fighter } from '../combat/types';
import { enemyDefsOf } from '../data/enemies';
import type { GameData } from '../data/game-data';
import type { EncounterDef, EncounterEnemyDef } from '../data/types';
import type { PetUid } from '../ids';
import { DUEL_RULES } from './rules';
import type { DuelRules } from './rules';
import type { CreateDuelResult, DuelFoe } from './types';

export const TEAM_MAX = 3;

/** Địch của điểm gặp theo thứ tự ra sân: trái, giữa, phải, bỏ ô trống. */
export const foeDefsOf = (enc: EncounterDef): EncounterEnemyDef[] =>
  enemyDefsOf(enc).filter((d): d is EncounterEnemyDef => d !== null);

/**
 * Dựng trận 1v1: lượt 1, Tập trung 0, địch đầu tiên đứng sân. `team` là 1–3 pet người chơi chọn; pet đầu tiên còn HP
 * vào sân trước. HP lấy từ `hp` hiện tại (kẹp 0..maxHp).
 */
export function createDuel(
  encounter: EncounterDef, team: readonly CombatPet[], data: GameData, rules: DuelRules = DUEL_RULES,
): CreateDuelResult {
  const fail = (reason: string): CreateDuelResult => ({ ok: false, reason });
  if (own(data.encounters, encounter.id) === undefined) return fail(`Điểm gặp "${encounter.id}" không có trong dữ liệu.`);
  const defs = foeDefsOf(encounter);
  if (defs.length === 0) return fail('Điểm gặp chưa có địch nào.');
  for (const d of defs) {
    if (own(data.species, d.speciesId) === undefined) return fail(`Loài đối thủ "${d.speciesId}" không có trong dữ liệu.`);
    if (!Number.isInteger(d.hp) || d.hp <= 0) return fail('HP đối thủ không hợp lệ.');
    if (d.armor !== undefined && (!Number.isInteger(d.armor) || d.armor < 0)) return fail('Giáp đối thủ không hợp lệ.');
    for (const loop of [d.intentLoop, d.phase2IntentLoop]) {
      if (loop === undefined) continue;
      if (loop.length === 0) return fail('Điểm gặp chưa có chu kỳ ý định.');
      const missing = loop.find((id) => own(data.intents, id) === undefined);
      if (missing !== undefined) return fail(`Ý định "${missing}" không có trong dữ liệu.`);
    }
  }
  if (team.length === 0) return fail('Hãy chọn ít nhất một pet.');
  if (team.length > TEAM_MAX) return fail(`Chỉ được mang tối đa ${TEAM_MAX} pet vào trận.`);

  const fighters: Record<PetUid, Fighter> = {};
  for (const pet of team) {
    if (own(fighters, pet.uid) !== undefined) return fail(`Pet "${pet.uid}" được chọn hai lần.`);
    const sp = own(data.species, pet.speciesId);
    if (sp === undefined) return fail(`Loài "${pet.speciesId}" không có trong dữ liệu.`);
    const maxHp = Number.isInteger(pet.level) && pet.level >= 1 ? sp.hpByLevel[pet.level - 1] : undefined;
    if (maxHp === undefined) return fail(`Loài "${pet.speciesId}" không có cấp ${pet.level}.`);
    const hp = Math.min(maxHp, Math.max(0, Math.trunc(pet.hp)));
    // defineProperty để uid lạ như "__proto__" vẫn là khóa thường.
    Object.defineProperty(fighters, pet.uid, {
      value: { speciesId: pet.speciesId, level: pet.level, hp, maxHp, focus: 0 } satisfies Fighter,
      writable: true, enumerable: true, configurable: true,
    });
  }
  const lead = team.find((p) => own(fighters, p.uid)!.hp > 0);
  if (lead === undefined) return fail('Đội không còn pet nào còn HP.');

  const foes = defs.map((d): DuelFoe => {
    const variant = d.variant ?? 'thuong';
    const hp = Math.max(1, Math.floor((d.hp * rules.foeHpPct[variant]) / 100));
    return {
      speciesId: d.speciesId, variant, hp, maxHp: hp, loopIndex: 0,
      intentId: d.intentLoop[0]!, playerDamagePct: 100, exposedPct: 100, exposedTurns: 0,
      ...(d.armor === undefined ? {} : { armor: d.armor }),
      ...(d.phase2IntentLoop === undefined ? {} : { phase: 1 as const }),
    };
  });
  return {
    ok: true,
    duel: {
      encounterId: encounter.id, turn: 1, phase: 'lap-lenh', team: team.map((p) => p.uid), active: lead.uid,
      fighters, foes, foeIndex: 0, spikes: 0,
    },
  };
}
