import { createBattle, intentSlots, livingEnemySlots, resolveRound } from '../../src/core/combat';
import type { BattleState, CombatPet, GameData, PetCommand, Slot } from '../../src/core/combat';
import { SeededRng } from '../../src/core/rng';
import type { Rng } from '../../src/core/rng';

// T-137. Mô phỏng tất định trận hang để cân bằng: dùng đúng `createBattle`/`resolveRound`, chiến lược đơn giản có
// ngẫu nhiên theo seed (seed khác nhau cho lựa chọn khác nhau, cùng seed cho cùng kết quả).

export type Party = [CombatPet | null, CombatPet | null, CombatPet | null];

export interface SimOptions {
  /** Xác suất phòng thủ khi bị nhắm bởi đòn mạnh (power ≥ `heavy`). 0 = luôn đánh. */
  guardChance: number;
  /** Ngưỡng đòn mạnh. */
  heavy: number;
  maxRounds: number;
}

export const DEFAULT_SIM: SimOptions = { guardChance: 0.6, heavy: 10, maxRounds: 40 };

export interface SimResult {
  phase: BattleState['phase'];
  /** Số vòng đã chơi (vòng cuối cùng tính). */
  rounds: number;
  /** HP còn lại theo uid. */
  hp: Record<string, number>;
}

/** Lệnh cho một pet theo chiến lược đơn giản. */
function commandFor(b: BattleState, uid: string, slot: Slot, data: GameData, rng: Rng, o: SimOptions): PetCommand {
  const f = b.fighters[uid]!;
  const sp = data.species[f.speciesId]!;
  const skill = sp.skillId === undefined ? undefined : data.skills[sp.skillId];
  const alive = livingEnemySlots(b.enemies);
  // Mục tiêu: địch sống có HP thấp nhất (hòa thì trái nhất), để dọn bớt địch.
  const target = alive.reduce((best, s) => (b.enemies[s]!.hp < b.enemies[best]!.hp ? s : best), alive[0]!);
  const threatened = alive.some((s) => {
    const e = b.enemies[s]!;
    const def = data.intents[e.intent.intentId];
    if (!def || def.power < o.heavy) return false;
    return intentSlots(e.intent).includes(slot);
  });
  const low = f.hp * 100 <= f.maxHp * 30;
  if (threatened && (low || rng.next() < o.guardChance)) {
    if (skill?.kind === 'guard' && f.focus >= 1) return { kind: 'ky-nang' };
    return { kind: 'phong-thu' };
  }
  if (skill?.kind === 'damage' && f.focus >= 1) return { kind: 'ky-nang', targetEnemySlot: target };
  return { kind: 'danh-thuong', targetEnemySlot: target };
}

/** Chơi một trận tới khi kết thúc (hoặc hết `maxRounds`). */
export function simulate(encounterId: string, party: Party, data: GameData, seed: number, o: SimOptions = DEFAULT_SIM): SimResult {
  const made = createBattle(data.encounters[encounterId]!, party, data);
  if (!made.ok) throw new Error(made.reason);
  let b = made.battle;
  const rng = new SeededRng(seed);
  while (b.phase === 'lap-lenh' && b.round <= o.maxRounds) {
    const commands: Record<string, PetCommand> = {};
    for (const s of [0, 1, 2] as const) {
      const uid = b.slots[s];
      if (uid === null || b.fighters[uid]!.hp <= 0) continue;
      commands[uid] = commandFor(b, uid, s, data, rng, o);
    }
    const r = resolveRound(b, { round: b.round, commands }, data);
    if (!r.ok) throw new Error(r.reason);
    b = r.battle;
  }
  const hp: Record<string, number> = {};
  for (const [uid, f] of Object.entries(b.fighters)) hp[uid] = f.hp;
  return { phase: b.phase, rounds: b.round, hp };
}

export interface SimStats {
  wins: number;
  losses: number;
  n: number;
  avg: number;
  min: number;
  max: number;
}

/** Chạy nhiều seed; thống kê số vòng của các trận thắng. */
export function stats(encounterId: string, party: Party, data: GameData, seeds: readonly number[], o: SimOptions = DEFAULT_SIM): SimStats {
  const rounds: number[] = [];
  let losses = 0;
  for (const seed of seeds) {
    const r = simulate(encounterId, party, data, seed, o);
    if (r.phase === 'thang') rounds.push(r.rounds);
    else losses++;
  }
  const n = seeds.length;
  const avg = rounds.length === 0 ? 0 : rounds.reduce((a, x) => a + x, 0) / rounds.length;
  return { wins: rounds.length, losses, n, avg, min: rounds.length ? Math.min(...rounds) : 0, max: rounds.length ? Math.max(...rounds) : 0 };
}

export const SEEDS: readonly number[] = Array.from({ length: 50 }, (_, i) => 1000 + i * 7919);

export const pet = (uid: string, speciesId: string, level: number, data: GameData): CombatPet => ({
  uid, speciesId, level, hp: data.species[speciesId]!.hpByLevel[level - 1]!,
});
