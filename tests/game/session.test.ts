import { describe, expect, it } from 'vitest';
import { loadGame } from '../../src/core/save/load';
import { SAVE_KEY } from '../../src/core/save/types';
import { createInitialState } from '../../src/core/state/initial';
import { applyCommand } from '../../src/core/state/apply';
import type { GameCommand, GameState } from '../../src/core/state/types';
import type { Rng } from '../../src/core/rng';
import { createSession, PENDING_REJECT_REASON, type SessionNotice } from '../../src/game/session';
import { MemoryStore } from '../helpers/memory-store';

class CountingRng implements Rng {
  calls = 0;
  next(): number {
    this.calls++;
    return 0.5;
  }
  int(n: number): number {
    this.calls++;
    return Math.floor(0.5 * n);
  }
}

function stateInLoiRe(): GameState {
  const s = createInitialState();
  return { ...s, persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau' }, regionId: 'loi-re', flags: ['nhan-bo-den'] } };
}

const inspect: GameCommand = { kind: 'InspectClue', clueId: 'rain-trail-01' };
let tick = 0;
const now = () => `2026-12-11T00:00:${String(tick++).padStart(2, '0')}.000Z`;

function setup(over: { failNext?: number } = {}) {
  const store = new MemoryStore();
  store.failNext = over.failNext ?? 0;
  const rng = new CountingRng();
  const session = createSession({ store, rng, now, initial: stateInLoiRe() });
  const notices: SessionNotice[] = [];
  session.subscribe((n) => notices.push(n));
  return { store, rng, session, notices };
}

describe('session: ghi thành công', () => {
  it('persist:true ghi store rồi mới áp state và phát sự kiện', async () => {
    const { store, session, notices } = setup();
    const out = await session.dispatch(inspect);
    expect(out.status).toBe('applied');
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
    expect(notices.map((n) => n.type)).toEqual(['applied']);
    const saved = JSON.parse(store.data.get(SAVE_KEY) as string);
    expect(saved.version).toBe(1);
    expect(saved.claimedRewardIds).toEqual(['rain-trail-01']);
    expect(saved.session).toBeUndefined();
  });

  it('tải lại từ store giữ vùng, Hạt Mưa, claimedRewardIds', async () => {
    const { store, session } = setup();
    await session.dispatch(inspect);
    const r = loadGame(store);
    expect(r.kind).toBe('da-nap');
    if (r.kind !== 'da-nap') return;
    expect(r.repaired).toEqual([]);
    expect(r.state.persistent.regionId).toBe('loi-re');
    expect(r.state.persistent.inventory['hat-mua']).toBe(1);
    expect(r.state.persistent.claimedRewardIds).toEqual(['rain-trail-01']);
    expect(r.state.persistent.quest.completedSteps).toEqual(['inspect:rain-trail-01']);
  });

  it('persist:false áp ngay và không ghi store', async () => {
    const { store, session, notices } = setup();
    await session.dispatch(inspect);
    const writes = store.writes.length;
    const out = await session.dispatch(inspect); // xem lại dấu đã nhận
    expect(out.status).toBe('applied');
    expect(store.writes.length).toBe(writes);
    expect(notices.map((n) => n.type)).toEqual(['applied', 'applied']);
  });

  it('lệnh bị luật từ chối phát rejected, state giữ nguyên', async () => {
    const { store, session, notices } = setup();
    const before = session.getState();
    const out = await session.dispatch({ kind: 'EnterRegion', regionId: 'khong-co', spawnId: 'x' });
    expect(out.status).toBe('rejected');
    expect(notices[0]).toMatchObject({ type: 'rejected' });
    expect(session.getState()).toBe(before);
    expect(store.writes).toEqual([]);
  });
});

describe('session: ghi lỗi và Thử lại', () => {
  it('lỗi ghi giữ state cũ, phát save-failed, chặn lệnh khác; retry áp đúng kết quả đã tính', async () => {
    const { store, rng, session, notices } = setup({ failNext: 1 });
    const before = session.getState();
    const expected = applyCommand(before, inspect, { rng });
    if (!expected.ok) throw new Error('lệnh mẫu phải hợp lệ');
    const rngCalls = rng.calls;

    const out = await session.dispatch(inspect);
    expect(out.status).toBe('save-failed');
    expect(session.getState()).toBe(before);
    expect(notices.map((n) => n.type)).toEqual(['save-failed']);
    expect(session.getPendingSave()?.command).toEqual(inspect);

    const blocked = await session.dispatch({ kind: 'EnterRegion', regionId: 'tram-giao-gioi', spawnId: 'tu-loi-re' });
    expect(blocked).toEqual({ status: 'rejected', reason: PENDING_REJECT_REASON });
    expect(session.getState()).toBe(before);

    const retry = await session.retrySave();
    expect(retry.status).toBe('applied');
    expect(session.getState().persistent).toEqual(expected.state.persistent);
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
    expect(session.getState().persistent.claimedRewardIds).toEqual(['rain-trail-01']);
    expect(session.getPendingSave()).toBeNull();
    expect(rng.calls).toBe(rngCalls); // retry không tính lại lệnh
    expect(notices.map((n) => n.type)).toEqual(['save-failed', 'rejected', 'applied']);
    expect(JSON.parse(store.data.get(SAVE_KEY) as string).inventory['hat-mua']).toBe(1);

    // sau khi xong, lệnh mới chạy lại bình thường
    expect((await session.dispatch(inspect)).status).toBe('applied');
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
  });

  it('Thử lại thất bại nhiều lần vẫn giữ nguyên kết quả, rồi thành công', async () => {
    const { store, session } = setup({ failNext: 3 });
    await session.dispatch(inspect);
    expect((await session.retrySave()).status).toBe('save-failed');
    expect((await session.retrySave()).status).toBe('save-failed');
    expect(store.data.has(SAVE_KEY)).toBe(false);
    expect((await session.retrySave()).status).toBe('applied');
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
  });

  it('retrySave khi không có gì chờ thì bị từ chối', async () => {
    const { session } = setup();
    expect((await session.retrySave()).status).toBe('rejected');
  });

  it('discardPending bỏ kết quả, state cũ, mở lại hàng đợi', async () => {
    const { session, notices } = setup({ failNext: 1 });
    const before = session.getState();
    await session.dispatch(inspect);
    session.discardPending();
    expect(session.getPendingSave()).toBeNull();
    expect(session.getState()).toBe(before);
    expect(notices.at(-1)?.type).toBe('pending-cleared');
    expect((await session.dispatch(inspect)).status).toBe('applied');
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
  });

  it('lệnh persist:false cũng bị chặn khi đang chờ ghi lại', async () => {
    const { session } = setup({ failNext: 1 });
    await session.dispatch(inspect);
    expect(await session.dispatch(inspect)).toEqual({ status: 'rejected', reason: PENDING_REJECT_REASON });
  });
});

describe('session: tuần tự và chống trùng', () => {
  it('10 lệnh InspectClue cùng dấu không await giữa chừng: Hạt Mưa vẫn 1, ghi store đúng 1 lần', async () => {
    const { store, session } = setup();
    const results = Array.from({ length: 10 }, () => session.dispatch(inspect));
    const outs = await Promise.all(results);
    expect(outs.every((o) => o.status === 'applied')).toBe(true);
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
    expect(session.getState().persistent.claimedRewardIds).toEqual(['rain-trail-01']);
    expect(store.writes.filter((w) => w.key === SAVE_KEY)).toHaveLength(1);
  });

  it('10 lệnh khi lần ghi đầu lỗi: không cộng hai lần, 9 lệnh sau bị chặn, retry xong còn 1', async () => {
    const { session } = setup({ failNext: 1 });
    const outs = await Promise.all(Array.from({ length: 10 }, () => session.dispatch(inspect)));
    expect(outs[0]?.status).toBe('save-failed');
    expect(outs.slice(1).every((o) => o.status === 'rejected')).toBe(true);
    await session.retrySave();
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
  });

  it('lệnh gửi từ trong listener chạy sau, không chồng lên', async () => {
    const { session } = setup();
    const order: string[] = [];
    let nested: Promise<unknown> | null = null;
    session.subscribe((n) => {
      if (n.type === 'applied' && n.command.kind === 'InspectClue' && n.command.clueId === 'rain-trail-02') {
        order.push('nested-applied');
      }
      if (n.type === 'applied' && n.command.kind === 'InspectClue' && nested === null) {
        order.push('listener-start');
        nested = session.dispatch({ kind: 'InspectClue', clueId: 'rain-trail-02' });
        order.push('listener-end');
      }
    });
    const first = session.dispatch(inspect);
    await first;
    await nested;
    expect(order).toEqual(['listener-start', 'listener-end', 'nested-applied']);
    expect(session.getState().persistent.inventory['hat-mua']).toBe(2);
  });

  it('listener hủy đăng ký thì không nhận nữa', async () => {
    const { session } = setup();
    let n = 0;
    const off = session.subscribe(() => n++);
    off();
    await session.dispatch(inspect);
    expect(n).toBe(0);
  });
});
