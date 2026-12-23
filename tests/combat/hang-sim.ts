import { createBattle, intentSlots, livingEnemySlots, resolveRound } from '../../src/core/combat';
import type { BattleState, CombatPet, Fighter, GameData, PetCommand, Slot } from '../../src/core/combat';
import { SeededRng } from '../../src/core/rng';
import type { Rng } from '../../src/core/rng';

// T-137, T-154. Mô phỏng tất định trận hang để cân bằng: dùng đúng `createBattle`/`resolveRound`. Luật trận không có
// ngẫu nhiên; biến thiên chỉ đến từ chiến lược. Chiến lược nào có dùng rng (và vì vậy khác nhau theo seed):
// - `guardChance` 0 ("luôn đánh") hoặc 1 ("luôn phòng thủ"): không gọi rng, mọi seed cho cùng một trận.
// - `guardChance` trong (0, 1): mỗi lần bị đòn mạnh nhắm thì tung rng để quyết phòng thủ hay đánh, nên khác theo seed.
// - `swap` (T-154): luật đổi chỗ tất định (không rng); nếu đi kèm `guardChance` trong (0, 1) thì vẫn khác theo seed.

const SLOTS: readonly Slot[] = [0, 1, 2];
/** Khớp `src/core/combat/resolve.ts` (M6 §3.4, §3.5): phần trăm sát thương mỗi ô của đòn diện rộng, % HP mất vì Ô Gai. */
const AREA_PCT = { 'hai-o': 60, 'ca-hang': 40 } as const;
const SPIKE_HP_PCT = 10;
const GUARD_PCT = 50;
/** Ngưỡng "nguy": HP còn lại sau vòng ≤ 30% HP tối đa. */
const DANGER_PCT = 30;

export type Party = [CombatPet | null, CombatPet | null, CombatPet | null];

export interface SimOptions {
  /** Xác suất phòng thủ khi bị nhắm bởi đòn mạnh (power ≥ `heavy`). 0 = luôn đánh, 1 = luôn phòng thủ. */
  guardChance: number;
  /** Ngưỡng đòn mạnh. */
  heavy: number;
  maxRounds: number;
  /**
   * T-154: đổi chỗ có lý. Mỗi vòng, nếu một pet sẽ bị dồn đòn (ý định đã khóa vào ô nó, cộng Ô Gai trên ô) tới mức
   * phòng thủ tại chỗ vẫn không giữ nó trên 30% HP, thì nó đổi chỗ với pet còn chịu được đòn đó (đưa pet HP cao vào ô bị
   * nhắm, né ô có gai). Pet khởi xướng mất lệnh, pet kia giữ lệnh ở ô mới.
   */
  swap?: boolean;
}

export const DEFAULT_SIM: SimOptions = { guardChance: 0.6, heavy: 10, maxRounds: 40 };

export interface SimResult {
  phase: BattleState['phase'];
  /** Số vòng đã chơi (vòng cuối cùng tính). */
  rounds: number;
  /** HP còn lại theo uid. */
  hp: Record<string, number>;
  /** Số lần đổi chỗ đã dùng. */
  swaps: number;
}

/** Tổng sát thương các ý định đã khóa sẽ gây vào ô `slot` vòng này, chưa tính phòng thủ (choáng thì không đánh). */
export function incomingAt(b: BattleState, slot: Slot, data: GameData): number {
  let sum = 0;
  for (const s of livingEnemySlots(b.enemies)) {
    const e = b.enemies[s]!;
    const def = data.intents[e.intent.intentId];
    if (def === undefined || def.power <= 0 || !intentSlots(e.intent).includes(slot)) continue;
    const area = def.area ?? 'don';
    sum += area === 'don' ? def.power : Math.max(1, Math.floor((def.power * AREA_PCT[area]) / 100));
  }
  return sum;
}

const spikeAt = (b: BattleState, slot: Slot, f: Fighter): number =>
  b.spikes[slot] > 0 ? Math.max(1, Math.floor((f.maxHp * SPIKE_HP_PCT) / 100)) : 0;

/** Mức giảm tốt nhất pet tự có trong vòng này: Phòng thủ 50, hoặc kỹ năng phòng thủ theo cấp nếu đủ Tập trung. */
function bestGuardPct(f: Fighter, data: GameData): number {
  const sp = data.species[f.speciesId];
  const skill = sp?.skillId === undefined ? undefined : data.skills[sp.skillId];
  if (skill?.kind === 'guard' && f.focus >= 1 && skill.reductionPctByLevel) {
    const t = skill.reductionPctByLevel;
    return Math.max(GUARD_PCT, t[Math.min(f.level, t.length) - 1]!);
  }
  return GUARD_PCT;
}

/** HP còn lại nếu pet `uid` đứng ở ô `slot` hết vòng này, có phòng thủ (`guardPct`) hay không. */
function hpLeft(b: BattleState, uid: string, slot: Slot, data: GameData, guardPct = 0): number {
  const f = b.fighters[uid]!;
  return f.hp - spikeAt(b, slot, f) - Math.floor((incomingAt(b, slot, data) * (100 - guardPct)) / 100);
}

const safe = (f: Fighter, left: number): boolean => left * 100 > f.maxHp * DANGER_PCT;

/**
 * Lệnh đổi chỗ theo `SimOptions.swap`, hoặc null. Pet cần cứu là pet mà phòng thủ tại chỗ vẫn không giữ được trên 30%
 * HP; đổi với pet ở ô khác nếu sau khi đổi pet kia vẫn an toàn mà không cần phòng thủ, và pet cần cứu khá hơn so với
 * phòng thủ tại chỗ. Nhiều cách thì chọn cách có tỉ lệ HP còn lại thấp nhất (của hai pet) cao nhất; hòa thì ô trái trước.
 */
export function chooseSwap(b: BattleState, data: GameData): { uid: string; withSlot: Slot } | null {
  const alive = SLOTS.filter((s) => { const u = b.slots[s]; return u !== null && b.fighters[u]!.hp > 0; });
  let best: { uid: string; withSlot: Slot; score: number } | null = null;
  for (const s of alive) {
    const p = b.slots[s]!;
    const fp = b.fighters[p]!;
    const stay = hpLeft(b, p, s, data, bestGuardPct(fp, data));
    if (safe(fp, stay)) continue;
    for (const u of alive) {
      if (u === s) continue;
      const q = b.slots[u]!;
      const fq = b.fighters[q]!;
      const pAfter = hpLeft(b, p, u, data); // pet khởi xướng mất lệnh: không phòng thủ được
      const qAfter = hpLeft(b, q, s, data);
      if (pAfter <= stay || pAfter <= 0 || !safe(fq, qAfter)) continue;
      const score = Math.min(pAfter / fp.maxHp, qAfter / fq.maxHp);
      if (best === null || score > best.score) best = { uid: p, withSlot: u, score };
    }
  }
  return best === null ? null : { uid: best.uid, withSlot: best.withSlot };
}

/** Lệnh cho một pet theo chiến lược đơn giản; `slot` là ô pet đứng sau bước đổi chỗ của vòng này. */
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
  const low = f.hp * 100 <= f.maxHp * DANGER_PCT;
  // Chỉ tung rng khi thật sự phải chọn (0 < guardChance < 1), để chiến lược 0 và 1 không phụ thuộc seed.
  const roll = (): boolean => (o.guardChance >= 1 ? true : o.guardChance <= 0 ? false : rng.next() < o.guardChance);
  if (threatened && (low || roll())) {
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
  let swaps = 0;
  while (b.phase === 'lap-lenh' && b.round <= o.maxRounds) {
    const commands: Record<string, PetCommand> = {};
    const swap = o.swap ? chooseSwap(b, data) : null;
    // Ô của từng pet sau bước đổi chỗ (để pet kia quyết lệnh theo ô mới).
    const after = [...b.slots];
    if (swap !== null) {
      const from = b.slots.indexOf(swap.uid);
      after[from] = b.slots[swap.withSlot]!;
      after[swap.withSlot] = swap.uid;
      commands[swap.uid] = { kind: 'doi-cho', withSlot: swap.withSlot };
      swaps++;
    }
    for (const s of SLOTS) {
      const uid = after[s];
      if (uid === null || uid === undefined || b.fighters[uid]!.hp <= 0 || commands[uid] !== undefined) continue;
      commands[uid] = commandFor(b, uid, s, data, rng, o);
    }
    const r = resolveRound(b, { round: b.round, commands }, data);
    if (!r.ok) throw new Error(r.reason);
    b = r.battle;
  }
  const hp: Record<string, number> = {};
  for (const [uid, f] of Object.entries(b.fighters)) hp[uid] = f.hp;
  return { phase: b.phase, rounds: b.round, hp, swaps };
}

export interface SimStats {
  wins: number;
  losses: number;
  n: number;
  avg: number;
  min: number;
  max: number;
  /** Số kết quả khác nhau (thắng/thua và số vòng) trên các seed: 1 nghĩa là chiến lược không đổi theo seed. */
  distinct: number;
  /** Tổng số lần đổi chỗ trên mọi seed. */
  swaps: number;
}

/** Chạy nhiều seed; thống kê số vòng của các trận thắng. */
export function stats(encounterId: string, party: Party, data: GameData, seeds: readonly number[], o: SimOptions = DEFAULT_SIM): SimStats {
  const rounds: number[] = [];
  const outcomes = new Set<string>();
  let losses = 0;
  let swaps = 0;
  for (const seed of seeds) {
    const r = simulate(encounterId, party, data, seed, o);
    outcomes.add(`${r.phase}:${r.rounds}`);
    swaps += r.swaps;
    if (r.phase === 'thang') rounds.push(r.rounds);
    else losses++;
  }
  const n = seeds.length;
  const avg = rounds.length === 0 ? 0 : rounds.reduce((a, x) => a + x, 0) / rounds.length;
  return {
    wins: rounds.length, losses, n, avg,
    min: rounds.length ? Math.min(...rounds) : 0, max: rounds.length ? Math.max(...rounds) : 0,
    distinct: outcomes.size, swaps,
  };
}

export const SEEDS: readonly number[] = Array.from({ length: 50 }, (_, i) => 1000 + i * 7919);

export const pet = (uid: string, speciesId: string, level: number, data: GameData): CombatPet => ({
  uid, speciesId, level, hp: data.species[speciesId]!.hpByLevel[level - 1]!,
});

/**
 * T-154. Cận trên cho người chơi giỏi ở trận **một địch** (boss): tìm kiếm chùm trên mọi tổ hợp lệnh (đánh thường, kỹ
 * năng, phòng thủ, đổi chỗ), giữ `width` trạng thái tốt nhất mỗi vòng theo điểm "HP địch còn − 0,8 × HP đội còn".
 * Tất định (không rng, sắp xếp ổn định). Không dùng cho trận nhiều địch: điểm theo tổng HP không biết dồn hạ từng địch,
 * nên chùm bỏ sót đường thắng mà chiến lược đơn giản tìm được.
 */
export function beamSearch(encounterId: string, party: Party, data: GameData, width: number, maxRounds = 25): { win: boolean; rounds: number } {
  const made = createBattle(data.encounters[encounterId]!, party, data);
  if (!made.ok) throw new Error(made.reason);
  const options = (b: BattleState, uid: string): PetCommand[] => {
    const f = b.fighters[uid]!;
    const out: PetCommand[] = [{ kind: 'phong-thu' }];
    for (const t of livingEnemySlots(b.enemies)) {
      out.push({ kind: 'danh-thuong', targetEnemySlot: t });
      if (f.focus >= 1 && data.species[f.speciesId]?.skillId !== undefined) out.push({ kind: 'ky-nang', targetEnemySlot: t });
    }
    const mine = b.slots.indexOf(uid);
    for (const w of SLOTS) {
      const p = b.slots[w];
      if (w !== mine && p !== null && b.fighters[p]!.hp > 0) out.push({ kind: 'doi-cho', withSlot: w });
    }
    return out;
  };
  const score = (b: BattleState): number => {
    const foes = b.enemies.reduce((a, e) => a + (e !== null && e.hp > 0 ? e.hp : 0), 0);
    const ours = Object.values(b.fighters).reduce((a, f) => a + f.hp, 0);
    return foes - ours * 0.8;
  };
  let front: BattleState[] = [made.battle];
  for (let r = 1; r <= maxRounds && front.length > 0; r++) {
    const next: BattleState[] = [];
    for (const b of front) {
      const uids = SLOTS.map((s) => b.slots[s]).filter((u): u is string => u !== null && b.fighters[u]!.hp > 0);
      let combos: Array<Record<string, PetCommand>> = [{}];
      for (const u of uids) combos = combos.flatMap((c) => options(b, u).map((o) => ({ ...c, [u]: o })));
      for (const commands of combos) {
        const res = resolveRound(b, { round: b.round, commands }, data);
        if (!res.ok) continue; // ví dụ hai lệnh đổi chỗ cùng vòng
        if (res.battle.phase === 'thang') return { win: true, rounds: r };
        if (res.battle.phase === 'lap-lenh') next.push(res.battle);
      }
    }
    next.sort((a, b) => score(a) - score(b));
    front = next.slice(0, width);
  }
  return { win: false, rounds: maxRounds };
}
