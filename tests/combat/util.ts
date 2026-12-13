import { expect } from 'vitest';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import type { GameData } from '../../src/core/data/game-data';
import { createBattle, GAME_DATA, announceIntent, resolveRound } from '../../src/core/combat';
import type {
  BattleEvent, BattleState, CombatPet, EnemyCombatant, PetCommand, ResolveResult, RoundPlan,
} from '../../src/core/combat';

export { GAME_DATA };
export const data = GAME_DATA;

export function deepFreeze<T>(o: T): T {
  if (typeof o === 'object' && o !== null && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

export function pet(uid: string, speciesId: string, level = 1, hp?: number): CombatPet {
  const maxHp = GAME_DATA.species[speciesId]!.hpByLevel[level - 1]!;
  return { uid, speciesId, level, hp: hp ?? maxHp };
}

export function start(
  encounterId: string,
  party: [CombatPet | null, CombatPet | null, CombatPet | null],
  d: GameData = GAME_DATA,
): BattleState {
  const r = createBattle(d.encounters[encounterId]!, party, d);
  if (!r.ok) throw new Error(r.reason);
  return r.battle;
}

/** Đặt trận ở vòng `round` (loopIndex theo chu kỳ), ý định công bố lại theo luật. */
export function atRound(b: BattleState, round: number): BattleState {
  const loop = ENCOUNTERS[b.encounterId]!.intentLoop;
  const loopIndex = (round - 1) % loop.length;
  const intent = announceIntent(b.slots, b.fighters, GAME_DATA.intents[loop[loopIndex]!]!);
  return { ...withFoe(b, { loopIndex, intent }), round };
}

/** Địch ở ô `slot` (mặc định ô giữa: trận một địch M1–M5). */
export function foe(b: BattleState, slot: 0 | 1 | 2 = 1): EnemyCombatant {
  const e = b.enemies[slot];
  if (e === null) throw new Error(`Ô địch ${slot} trống`);
  return e;
}

/** Bản sao `b` với địch ở ô `slot` (mặc định ô giữa) được vá thêm `patch`. */
export function withFoe(b: BattleState, patch: Partial<EnemyCombatant>, slot: 0 | 1 | 2 = 1): BattleState {
  const enemies = [...b.enemies] as BattleState['enemies'];
  enemies[slot] = { ...foe(b, slot), ...patch };
  return { ...b, enemies };
}

export const plan = (round: number, commands: Record<string, PetCommand>): RoundPlan => ({ round, commands });
export const ATK: PetCommand = { kind: 'danh-thuong' };
export const SKILL: PetCommand = { kind: 'ky-nang' };
export const GUARD: PetCommand = { kind: 'phong-thu' };
export const swapWith = (withSlot: 0 | 1 | 2): PetCommand => ({ kind: 'doi-cho', withSlot });

export function ok(r: ResolveResult): { battle: BattleState; events: BattleEvent[] } {
  if (!r.ok) throw new Error(`Bị từ chối: ${r.reason}`);
  return r;
}

/** Gọi resolveRound trên đầu vào đóng băng sâu; đảm bảo không đổi đầu vào dù thành công hay từ chối. */
export function resolveFrozen(b: BattleState, p: RoundPlan, d: GameData = GAME_DATA): ResolveResult {
  const bj = JSON.stringify(b);
  const pj = JSON.stringify(p);
  const r = resolveRound(deepFreeze(structuredClone(b)), deepFreeze(structuredClone(p)), deepFreeze(d));
  expect(JSON.stringify(b)).toBe(bj);
  expect(JSON.stringify(p)).toBe(pj);
  return r;
}

/** Bản sao `b` với Tập trung của một pet đặt sẵn (dựng tình huống giữa trận). */
export function withFocus(b: BattleState, uid: string, focus: 0 | 1 | 2): BattleState {
  return { ...b, fighters: { ...b.fighters, [uid]: { ...b.fighters[uid]!, focus } } };
}
