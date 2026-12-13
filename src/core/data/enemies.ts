import type { EncounterDef, EncounterEnemyDef } from './types';

export type EnemyDefs = [EncounterEnemyDef | null, EncounterEnemyDef | null, EncounterEnemyDef | null];

/**
 * Danh sách địch theo ô của một điểm gặp (M6 §3.1). Điểm gặp không khai `enemies` là trận một địch:
 * địch đứng ô giữa, dựng từ `speciesId`, `enemyHp`, `intentLoop` (trận M1–M5).
 */
export function enemyDefsOf(enc: EncounterDef): EnemyDefs {
  if (enc.enemies !== undefined) return [enc.enemies[0] ?? null, enc.enemies[1] ?? null, enc.enemies[2] ?? null];
  return [null, { speciesId: enc.speciesId, hp: enc.enemyHp, intentLoop: enc.intentLoop }, null];
}
