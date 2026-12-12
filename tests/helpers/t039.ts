import { expect } from 'vitest';
import type { RoundPlan } from '../../src/core/combat';
import { SeededRng } from '../../src/core/rng';
import { applyCommand } from '../../src/core/state/apply';
import { createInitialState } from '../../src/core/state/initial';
import type { CommandContext, GameCommand, GameEvent, GameState, PetInstance } from '../../src/core/state/types';

export const ctx = { rng: new SeededRng(1) };
export const hasViet = (s: string): boolean => /[À-ỹ]/.test(s) || /\s/.test(s);

export type Ok = Extract<ReturnType<typeof applyCommand>, { ok: true }>;

export function deepFreeze<T>(o: T): T {
  if (typeof o === 'object' && o !== null && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

/** Chạy lệnh trên bản sao đóng băng sâu: lệnh mà đột biến đầu vào sẽ ném lỗi. */
export function run(state: GameState, cmd: GameCommand, c: CommandContext = ctx) {
  return applyCommand(deepFreeze(structuredClone(state)), deepFreeze(structuredClone(cmd)), c);
}

export function ok(state: GameState, cmd: GameCommand, c: CommandContext = ctx): Ok {
  const r = run(state, cmd, c);
  if (!r.ok) throw new Error(`Bị từ chối: ${r.reason}`);
  return r;
}

export function reason(state: GameState, cmd: GameCommand): string {
  const r = run(state, cmd);
  expect(r.ok).toBe(false);
  if (r.ok) return '';
  expect(hasViet(r.reason)).toBe(true);
  return r.reason;
}

export const loan = (n = 1, over: Partial<PetInstance> = {}): PetInstance => ({
  uid: `loan:bo-den-${n}`, speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true, ...over,
});

/** Đang đứng ở Lối Rễ, có hero và đội cho trước (mặc định một Bọ Đèn mượn ở ô trái). */
export function stateWith(
  pets: PetInstance[] = [loan()],
  over: Partial<GameState['persistent']> = {},
  calling: 'do-dau' | 'cham-thu' = 'do-dau',
): GameState {
  const s = createInitialState();
  const party: GameState['persistent']['party'] = [null, null, null];
  pets.slice(0, 3).forEach((p, i) => { party[i] = p.uid; });
  return {
    persistent: {
      ...s.persistent,
      hero: { body: 'nam', calling, outfit: 'nguoi-lang-thang' },
      regionId: 'loi-re',
      checkpointId: 'loi-re',
      pets,
      party,
      ...over,
    },
    session: { hero: { x: 20, z: 52 }, battle: null },
  };
}

export const attackAll = (state: GameState): RoundPlan => {
  const b = state.session.battle!;
  const commands: RoundPlan['commands'] = {};
  for (const uid of b.slots) {
    if (uid !== null && b.fighters[uid]!.hp > 0) commands[uid] = { kind: 'danh-thuong' };
  }
  return { round: b.round, commands };
};

export function start(state: GameState, encounterId: string, c: CommandContext = ctx): GameState {
  return ok(state, { kind: 'StartEncounter', encounterId }, c).state;
}

/** Đánh (đánh thường mọi pet còn sống) tới khi kết thúc. Trả state cuối và sự kiện của vòng cuối. */
export function playOut(state: GameState, maxRounds = 30, c: CommandContext = ctx): { state: GameState; last: Ok; rounds: number } {
  let s = state;
  for (let i = 1; i <= maxRounds; i++) {
    const r = ok(s, { kind: 'SubmitRound', plan: attackAll(s) }, c);
    s = r.state;
    if (s.session.battle === null) return { state: s, last: r, rounds: i };
  }
  throw new Error('Trận không kết thúc trong giới hạn vòng.');
}

export const kinds = (events: GameEvent[]): string[] => events.map((e) => e.kind);
