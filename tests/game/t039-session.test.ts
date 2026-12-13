import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../src/core/rng';
import { loadGame } from '../../src/core/save/load';
import { SAVE_KEY } from '../../src/core/save/types';
import type { GameState } from '../../src/core/state/types';
import { createSession } from '../../src/game/session';
import { MemoryStore } from '../helpers/memory-store';
import { attackAll, loan, stateWith } from '../helpers/t039';

// T-039 qua session: ghi đúng lúc, chống trùng bằng hàng đợi, tải lại giữa trận.
function setup(initial: GameState = stateWith([loan()])) {
  const store = new MemoryStore();
  const session = createSession({ store, rng: new SeededRng(1), now: () => '2026-12-11T00:00:00.000Z', initial });
  return { store, session };
}

async function fightToWin(session: ReturnType<typeof setup>['session']): Promise<void> {
  for (let i = 0; i < 30 && session.getState().session.battle; i++) {
    await session.dispatch({ kind: 'SubmitRound', plan: attackAll(session.getState()) });
  }
}

describe('T-039 session', () => {
  it('StartEncounter và vòng chưa kết thúc không ghi; vòng thắng ghi đúng một lần', async () => {
    const { store, session } = setup();
    await session.dispatch({ kind: 'StartEncounter', encounterId: 'gap-nam-o' });
    expect(store.writes).toHaveLength(0);
    await session.dispatch({ kind: 'SubmitRound', plan: attackAll(session.getState()) });
    expect(store.writes).toHaveLength(0);
    await fightToWin(session);
    expect(store.writes.filter((w) => w.key === SAVE_KEY)).toHaveLength(1);
    const loaded = loadGame(store);
    if (loaded.kind !== 'da-nap') throw new Error('không nạp được');
    expect(loaded.state.persistent.pendingTaming?.encounterId).toBe('gap-nam-o');
    expect(loaded.state.session.battle).toBeNull();
  });

  it('gửi hai SubmitRound giống hệt cùng lúc ở vòng thắng: một cái được, một cái bị từ chối, một pendingTaming', async () => {
    const { store, session } = setup();
    await session.dispatch({ kind: 'StartEncounter', encounterId: 'gap-nam-o' });
    // Đưa tới ngay trước vòng thắng.
    for (let i = 0; i < 30; i++) {
      const b = session.getState().session.battle!;
      if (b.enemies[1]!.hp <= 7) break;
      await session.dispatch({ kind: 'SubmitRound', plan: attackAll(session.getState()) });
    }
    const plan = attackAll(session.getState());
    const outcomes = await Promise.all([
      session.dispatch({ kind: 'SubmitRound', plan }),
      session.dispatch({ kind: 'SubmitRound', plan }),
    ]);
    // Nấm Ô 30 HP, Bọ Đèn đánh 7/3 xen kẽ: hết vòng 5 còn 3 HP, vòng 6 chắc chắn thắng.
    expect(outcomes.map((o) => o.status)).toEqual(['applied', 'rejected']);
    expect(session.getState().persistent.pendingTaming).toEqual({ encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 });
    expect(session.getState().session.battle).toBeNull();
    expect(store.writes.filter((w) => w.key === SAVE_KEY)).toHaveLength(1);
  });

  it('ChooseTamingAction đúng gửi hai lần cùng lúc chỉ thêm một pet, ghi một lần', async () => {
    const { store, session } = setup();
    await session.dispatch({ kind: 'StartEncounter', encounterId: 'gap-nam-o' });
    await fightToWin(session);
    const writesBefore = store.writes.length;
    const [a, b] = await Promise.all([
      session.dispatch({ kind: 'ChooseTamingAction', actionId: 'che-bang-la' }),
      session.dispatch({ kind: 'ChooseTamingAction', actionId: 'che-bang-la' }),
    ]);
    expect([a.status, b.status].sort()).toEqual(['applied', 'rejected']);
    expect(session.getState().persistent.pets.filter((p) => p.uid === 'pet:gap-nam-o')).toHaveLength(1);
    expect(store.writes.length - writesBefore).toBe(1);
  });

  it('ghi lỗi ở vòng thắng: giữ state cũ (còn battle), Thử lại ghi đúng kết quả, không đánh lại', async () => {
    const { store, session } = setup();
    await session.dispatch({ kind: 'StartEncounter', encounterId: 'gap-nam-o' });
    for (let i = 0; i < 30; i++) {
      if (session.getState().session.battle!.enemies[1]!.hp <= 7) break;
      await session.dispatch({ kind: 'SubmitRound', plan: attackAll(session.getState()) });
    }
    store.failNext = 1;
    const out = await session.dispatch({ kind: 'SubmitRound', plan: attackAll(session.getState()) });
    expect(out.status).toBe('save-failed');
    expect(session.getState().session.battle).not.toBeNull();
    expect(session.getState().persistent.pendingTaming).toBeNull();
    const retry = await session.retrySave();
    expect(retry.status).toBe('applied');
    expect(session.getState().session.battle).toBeNull();
    expect(session.getState().persistent.pendingTaming?.encounterId).toBe('gap-nam-o');
  });
});
