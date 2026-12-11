import { ENCOUNTERS } from '../../src/core/data/encounters';
import { GAME_DATA, type GameData } from '../../src/core/data/game-data';
import type { HuntDef } from '../../src/core/data/traces';
import { FixedRng, type Rng } from '../../src/core/rng';
import type { CommandContext, GameState, TraceState } from '../../src/core/state/types';
import { loan, stateWith } from './t039';

/**
 * Dữ liệu cho test T-078, vì tests cần Cú 10 HP và vùng Lối Rễ: điểm gặp Cú mượn vật neo `gap-nam-o` của Lối Rễ,
 * hai manh mối mượn hai vật `clue` rain-trail-01/02 của Lối Rễ. Cú 10 HP để thắng nhanh.
 */
export const CLUE_1 = 'cu-manh-moi-1';
export const CLUE_2 = 'cu-manh-moi-2';
export const HUNT: HuntDef = {
  id: 'san-cu-la-ban', speciesId: 'cu-la-ban', encounterId: 'gap-cu-la-ban',
  clues: [{ id: CLUE_1, anchorId: 'rain-trail-01' }, { id: CLUE_2, anchorId: 'rain-trail-02' }],
};
export const dataWith = (enemyHp: number): GameData => ({
  ...GAME_DATA,
  encounters: { ...GAME_DATA.encounters, 'gap-cu-la-ban': { ...ENCOUNTERS['gap-cu-la-ban']!, regionId: 'loi-re', anchorId: 'gap-nam-o', enemyHp } },
  hunts: { [HUNT.id]: HUNT },
});
export const EASY = dataWith(10);
export const HARD = dataWith(72);

/** Nhắm rng: giá trị `next()` cho `int(100)` ra đúng `n`. */
export const rngFor = (n: number): FixedRng => new FixedRng([n / 100]);
export const MO_RNG = 69;
export const RO_RNG = 70;

/** Đếm số lần rng được gọi. */
export class CountingRng implements Rng {
  calls = 0;
  constructor(private readonly inner: Rng) {}
  next(): number { this.calls++; return this.inner.next(); }
  int(n: number): number { this.calls++; return this.inner.int(n); }
}

export const cx = (data: GameData, n: number = MO_RNG): CommandContext => ({ rng: rngFor(n), data });

/** Đứng ở Trạm với `tickets` vé, đội ba Bọ Đèn mượn, đã qua đủ cờ để vào Lối Rễ. */
export function atStation(tickets = 1, over: Partial<GameState['persistent']> = {}): GameState {
  const s = stateWith([loan(1), loan(2), loan(3)], {
    regionId: 'tram-giao-gioi', checkpointId: 'tram-giao-gioi',
    flags: ['nhan-bo-den'],
    inventory: { 'hat-mua': 0, 'khau-phan': 0, 've-do-vet': tickets },
    ...over,
  });
  return s;
}

export const traceOf = (s: GameState, id = HUNT.id): TraceState | undefined => s.persistent.traces.find((t) => t.id === id);
