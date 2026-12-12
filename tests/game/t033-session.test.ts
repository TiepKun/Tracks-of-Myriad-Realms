import { describe, expect, it } from 'vitest';
import { loadGame } from '../../src/core/save/load';
import { SeededRng } from '../../src/core/rng';
import { createSession, type SessionNotice } from '../../src/game/session';
import { MemoryStore } from '../helpers/memory-store';

const now = () => '2026-12-11T00:00:00.000Z';

describe('T-033 ChooseHero qua session: một lần ghi', () => {
  it('ghi đúng một lần và bản lưu đã có vùng khởi đầu', async () => {
    const store = new MemoryStore();
    const session = createSession({ store, rng: new SeededRng(1), now });
    const out = await session.dispatch({ kind: 'ChooseHero', body: 'nam', calling: 'cham-thu' });
    expect(out.status).toBe('applied');
    expect(store.writes).toHaveLength(1);
    const r = loadGame(store);
    expect(r.kind).toBe('da-nap');
    if (r.kind === 'da-nap') {
      expect(r.state.persistent.hero).toEqual({ body: 'nam', calling: 'cham-thu', outfit: 'nguoi-lang-thang' });
      expect(r.state.persistent.regionId).toBe('tram-giao-gioi');
    }
  });
  it('ghi lỗi rồi bỏ: không phát applied, không có hero (màn chọn còn nguyên để chọn lại)', async () => {
    const store = new MemoryStore();
    store.failNext = 1;
    const session = createSession({ store, rng: new SeededRng(1), now });
    const notices: SessionNotice[] = [];
    session.subscribe((n) => notices.push(n));
    const out = await session.dispatch({ kind: 'ChooseHero', body: 'nu', calling: 'do-dau' });
    expect(out.status).toBe('save-failed');
    session.discardPending();
    await session.dispatch({ kind: 'ChooseHero', body: 'nu', calling: 'do-dau' });
    expect(notices.map((n) => n.type)).toEqual(['save-failed', 'pending-cleared', 'applied']);
    expect(session.getState().persistent.hero).toEqual({ body: 'nu', calling: 'do-dau', outfit: 'nguoi-lang-thang' });
  });
});
