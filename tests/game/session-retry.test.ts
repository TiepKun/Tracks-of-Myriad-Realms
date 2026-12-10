import { describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../../src/core/state/initial';
import { createSession } from '../../src/game/session';
import { MemoryStore } from '../helpers/memory-store';
import { applyCommand } from '../../src/core/state/apply';

vi.mock('../../src/core/state/apply', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/core/state/apply')>();
  return { ...actual, applyCommand: vi.fn(actual.applyCommand) };
});

describe('session: Thử lại không tính lại lệnh', () => {
  it('applyCommand chỉ được gọi một lần dù Thử lại nhiều lần', async () => {
    const s = createInitialState();
    const initial = { ...s, persistent: { ...s.persistent, hero: { body: 'nam' as const, calling: 'do-dau' as const }, regionId: 'loi-re' } };
    const store = new MemoryStore();
    store.failNext = 2;
    const rng = { next: () => 0.5, int: () => 0 };
    const session = createSession({ store, rng, now: () => 't', initial });
    vi.mocked(applyCommand).mockClear();

    await session.dispatch({ kind: 'InspectClue', clueId: 'rain-trail-01' });
    await session.retrySave();
    await session.retrySave();
    expect(vi.mocked(applyCommand)).toHaveBeenCalledTimes(1);
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
  });
});
