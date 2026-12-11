import { describe, expect, it } from 'vitest';
import { FixedRng } from '../../src/core/rng';
import { loadGame } from '../../src/core/save/load';
import { SAVE_KEY } from '../../src/core/save/types';
import { createSession } from '../../src/game/session';
import type { GameState } from '../../src/core/state/types';
import { MemoryStore } from '../helpers/memory-store';
import { atStation } from '../helpers/t078';

function setup(initial: GameState, rngValue = 0.69) {
  const store = new MemoryStore();
  const session = createSession({ store, rng: new FixedRng([rngValue]), now: () => '2026-12-11T00:00:00.000Z', initial });
  return { store, session };
}
const saves = (store: MemoryStore) => store.writes.filter((w) => w.key === SAVE_KEY);

describe('T-078 session: RollTrace chống bấm liên tiếp', () => {
  it.each([1, 3])('Promise.all nhiều RollTrace với %i vé: chỉ một lần trừ vé, một trace, một lần ghi', async (tickets) => {
    const { store, session } = setup(atStation(tickets));
    const out = await Promise.all([1, 2, 3, 4].map(() => session.dispatch({ kind: 'RollTrace' })));
    expect(out.map((o) => o.status)).toEqual(['applied', 'rejected', 'rejected', 'rejected']);
    expect(session.getState().persistent.inventory['ve-do-vet']).toBe(tickets - 1);
    expect(session.getState().persistent.traces).toHaveLength(1);
    expect(saves(store)).toHaveLength(1);
    const loaded = loadGame(store);
    if (loaded.kind !== 'da-nap') throw new Error('không nạp được');
    expect(loaded.repaired).toEqual([]);
    expect(loaded.state.persistent.traces).toEqual(session.getState().persistent.traces);
    expect(loaded.state.persistent.inventory['ve-do-vet']).toBe(tickets - 1);
  });

  it('ghi lỗi: giữ state cũ, lệnh khác bị chặn, Thử lại ghi đúng kết quả đã tính (không quay lại, không trừ thêm vé)', async () => {
    const { store, session } = setup(atStation(2));
    store.failNext = 1;
    const a = await session.dispatch({ kind: 'RollTrace' });
    expect(a.status).toBe('save-failed');
    expect(session.getState().persistent.traces).toHaveLength(0);
    expect(session.getState().persistent.inventory['ve-do-vet']).toBe(2);
    expect((await session.dispatch({ kind: 'RollTrace' })).status).toBe('rejected');
    expect((await session.retrySave()).status).toBe('applied');
    expect(session.getState().persistent.traces).toHaveLength(1);
    expect(session.getState().persistent.traces[0]!.quality).toBe('mo');
    expect(session.getState().persistent.inventory['ve-do-vet']).toBe(1);
    expect((await session.retrySave()).status).toBe('rejected');
    expect(session.getState().persistent.inventory['ve-do-vet']).toBe(1);
  });

  it('rng cho nhánh rõ (0.70) ghi dấu rõ mo-diem-gap và nạp lại giữ nguyên', async () => {
    const { store, session } = setup(atStation(1), 0.7);
    await session.dispatch({ kind: 'RollTrace' });
    expect(session.getState().persistent.traces[0]).toMatchObject({ quality: 'ro', status: 'mo-diem-gap' });
    const loaded = loadGame(store);
    if (loaded.kind !== 'da-nap') throw new Error('không nạp được');
    expect(loaded.state.persistent.traces).toEqual(session.getState().persistent.traces);
  });
});
