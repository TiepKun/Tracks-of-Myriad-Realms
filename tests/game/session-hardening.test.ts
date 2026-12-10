import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY } from '../../src/core/save/types';
import { createInitialState } from '../../src/core/state/initial';
import type { GameCommand, GameState } from '../../src/core/state/types';
import { createSession, PENDING_REJECT_REASON, type Session, type SessionNotice } from '../../src/game/session';
import { MemoryStore } from '../helpers/memory-store';

const rng = { next: () => 0.5, int: () => 0 };
const inspect: GameCommand = { kind: 'InspectClue', clueId: 'rain-trail-01' };
const inspect2: GameCommand = { kind: 'InspectClue', clueId: 'rain-trail-02' };

function stateInLoiRe(): GameState {
  const s = createInitialState();
  return { ...s, persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau' }, regionId: 'loi-re' } };
}

function make(store: MemoryStore = new MemoryStore()) {
  let tick = 0;
  const session = createSession({ store, rng, now: () => `t${tick++}`, initial: stateInLoiRe() });
  const notices: SessionNotice[] = [];
  session.subscribe((n) => notices.push(n));
  return { store, session, notices };
}

afterEach(() => vi.restoreAllMocks());

describe('session: listener ném lỗi', () => {
  it('không chặn listener sau, không làm dispatch reject, state đã áp', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = new MemoryStore();
    const session = createSession({ store, rng, now: () => 't', initial: stateInLoiRe() });
    const seen: string[] = [];
    session.subscribe(() => { throw new Error('listener hỏng'); });
    session.subscribe((n) => seen.push(n.type));
    const out = await session.dispatch(inspect);
    expect(out.status).toBe('applied');
    expect(seen).toEqual(['applied']);
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
    expect(store.data.has(SAVE_KEY)).toBe(true);
    expect(err).toHaveBeenCalledTimes(1);
    // hàng đợi vẫn chạy bình thường sau đó
    expect((await session.dispatch(inspect2)).status).toBe('applied');
  });

  it('listener ném ở thông báo save-failed và rejected cũng không làm hỏng luồng', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = new MemoryStore();
    store.failNext = 1;
    const session = createSession({ store, rng, now: () => 't', initial: stateInLoiRe() });
    session.subscribe(() => { throw new Error('x'); });
    expect((await session.dispatch(inspect)).status).toBe('save-failed');
    expect((await session.dispatch(inspect2)).status).toBe('rejected');
    expect((await session.retrySave()).status).toBe('applied');
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
  });
});

describe('session: ghi rồi mới áp', () => {
  it('trong write() state vẫn là bản cũ và chưa có notice applied', async () => {
    const snapshots: Array<{ sameState: boolean; applied: number }> = [];
    let session!: Session;
    let before!: GameState;
    const notices: SessionNotice[] = [];
    class SpyStore extends MemoryStore {
      override write(key: string, json: string) {
        if (key === SAVE_KEY) {
          snapshots.push({
            sameState: session.getState() === before,
            applied: notices.filter((n) => n.type === 'applied').length,
          });
        }
        return super.write(key, json);
      }
    }
    session = createSession({ store: new SpyStore(), rng, now: () => 't', initial: stateInLoiRe() });
    session.subscribe((n) => notices.push(n));
    before = session.getState();
    await session.dispatch(inspect);
    expect(snapshots).toEqual([{ sameState: true, applied: 0 }]);
    expect(session.getState()).not.toBe(before);
    expect(notices.map((n) => n.type)).toEqual(['applied']);
  });
});

describe('session: chờ ghi lại', () => {
  it('discardPending rồi retrySave: bị từ chối, không ghi, state cũ', async () => {
    const store = new MemoryStore();
    store.failNext = 1;
    const { session } = make(store);
    const before = session.getState();
    await session.dispatch(inspect);
    session.discardPending();
    const out = await session.retrySave();
    expect(out.status).toBe('rejected');
    expect(session.getState()).toBe(before);
    expect(store.data.has(SAVE_KEY)).toBe(false);
    expect(store.writes).toHaveLength(1); // chỉ lần ghi lỗi đầu
  });

  it('hai retrySave song song: chỉ ghi và áp một lần', async () => {
    const store = new MemoryStore();
    store.failNext = 1;
    const { session, notices } = make(store);
    await session.dispatch(inspect);
    const [a, b] = await Promise.all([session.retrySave(), session.retrySave()]);
    expect([a.status, b.status]).toEqual(['applied', 'rejected']);
    expect(store.writes.filter((w) => w.ok)).toHaveLength(1);
    expect(notices.filter((n) => n.type === 'applied')).toHaveLength(1);
    expect(session.getState().persistent.inventory['hat-mua']).toBe(1);
  });

  it('dispatch từ listener khi đang pending bị từ chối', async () => {
    const store = new MemoryStore();
    store.failNext = 1;
    const { session } = make(store);
    let nested: Promise<unknown> | null = null;
    session.subscribe((n) => {
      if (n.type === 'save-failed') nested = session.dispatch(inspect2);
    });
    await session.dispatch(inspect);
    expect(await nested).toEqual({ status: 'rejected', reason: PENDING_REJECT_REASON });
    expect(session.getState().persistent.inventory['hat-mua']).toBe(0);
    expect(session.getPendingSave()?.command).toEqual(inspect);
  });

  it('retrySave đổi savedAt nhưng giữ nguyên phần bền', async () => {
    const store = new MemoryStore();
    store.failNext = 1;
    const { session } = make(store);
    await session.dispatch(inspect);
    await session.retrySave();
    const [failed, ok] = store.writes;
    expect(failed?.ok).toBe(false);
    expect(ok?.ok).toBe(true);
    const a = JSON.parse(failed?.json as string) as Record<string, unknown>;
    const b = JSON.parse(ok?.json as string) as Record<string, unknown>;
    expect(a.savedAt).not.toBe(b.savedAt);
    const { savedAt: _a, ...restA } = a;
    const { savedAt: _b, ...restB } = b;
    expect(restB).toEqual(restA);
  });
});
